/**
 * Uni+ 3D 三角宇宙 — Three.js r169 Interactive 3D Renderer
 * Follows Uni+ 3D Engine Contracts:
 *  - WeakMap reversible X-Ray material overrides ({ transparent, opacity, depthWrite, colorHex })
 *  - Monotonic performance.now() camera fly-to transitions yielding to OrbitControls
 *  - ResizeObserver + visibilitychange frame pause + WebGL fallback
 *  - Zero hardcoded math: consumes strictly SSOT outputs from src/trigEngine.js
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  add,
  dist,
  fmtDeg,
  len,
  norm,
  rightAngleBasis,
  scale,
  sub,
} from './trigEngine.js';

const V = (p) => new THREE.Vector3(p.x, p.y, p.z);
const UP = new THREE.Vector3(0, 1, 0);

function makePaperTexture(baseHex, grainHex, lineHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle architectural drafting lines
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  // Deterministic pseudo-random paper fibre flecks (no flickering noise)
  ctx.fillStyle = grainHex;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 5;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.fillRect(x, y, w, 1);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTriGeometry(p1, p2, p3) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    p1.x, p1.y, p1.z,
    p2.x, p2.y, p2.z,
    p3.x, p3.y, p3.z,
  ]);
  const uv = new Float32Array([0, 0, 1, 0, 0.5, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

function makeQuadGeometry(p1, p2, p3, p4) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    p1.x, p1.y, p1.z,
    p2.x, p2.y, p2.z,
    p3.x, p3.y, p3.z,
    p1.x, p1.y, p1.z,
    p3.x, p3.y, p3.z,
    p4.x, p4.y, p4.z,
  ]);
  const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

function makeRod(a, b, radius, colorHex, opacity = 1, emissiveHex = null, emissiveInt = 0.25) {
  const va = V(a);
  const vb = V(b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const length = dir.length();
  if (length < 1e-5) return new THREE.Group();
  const geo = new THREE.CylinderGeometry(radius, radius, length, 10, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.25,
    transparent: opacity < 1,
    opacity,
    emissive: emissiveHex ?? colorHex,
    emissiveIntensity: emissiveInt,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.addVectors(va, vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.userData.xrayRole = 'rod';
  return mesh;
}

function makeDashedLine(a, b, colorHex, dash = 0.22, gap = 0.14, opacity = 0.92) {
  const geo = new THREE.BufferGeometry().setFromPoints([V(a), V(b)]);
  const mat = new THREE.LineDashedMaterial({
    color: colorHex,
    dashSize: dash,
    gapSize: gap,
    transparent: opacity < 1,
    opacity,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  return line;
}

function makeSphere(p, radius, colorHex, emissiveInt = 0.55) {
  const geo = new THREE.SphereGeometry(radius, 18, 18);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.25,
    metalness: 0.15,
    emissive: colorHex,
    emissiveIntensity: emissiveInt,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(p.x, p.y, p.z);
  return mesh;
}

function makeRightAngleBracket(vertex, towardsU, towardsW, size, colorHex) {
  const { e1, e2 } = rightAngleBasis(vertex, towardsU, towardsW);
  if (len(e1) < 1e-4 || len(e2) < 1e-4) return new THREE.Group();
  const p1 = add(vertex, scale(e1, size));
  const p2 = add(p1, scale(e2, size));
  const p3 = add(vertex, scale(e2, size));
  const grp = new THREE.Group();
  grp.add(makeRod(p1, p2, 0.036, colorHex, 0.98, colorHex, 0.65));
  grp.add(makeRod(p2, p3, 0.036, colorHex, 0.98, colorHex, 0.65));
  return grp;
}

function makeAngleArc(vertex, towardsU, towardsW, radius, colorHex, fillOpacity = 0.2) {
  const u = norm(sub(towardsU, vertex));
  const w = norm(sub(towardsW, vertex));
  if (len(u) < 1e-4 || len(w) < 1e-4) return { group: new THREE.Group(), mid: vertex };

  const cosT = Math.max(-1, Math.min(1, u.x * w.x + u.y * w.y + u.z * w.z));
  const theta = Math.acos(cosT);
  if (theta < 0.02) return { group: new THREE.Group(), mid: add(vertex, scale(u, radius)) };

  // Orthonormal tangent in plane of u, w
  const dotUW = cosT;
  let perp = { x: w.x - u.x * dotUW, y: w.y - u.y * dotUW, z: w.z - u.z * dotUW };
  if (len(perp) < 1e-5) {
    perp = Math.abs(u.y) < 0.9 ? { x: -u.z, y: 0, z: u.x } : { x: 1, y: 0, z: 0 };
  }
  const e2 = norm(perp);

  const segs = 28;
  const pts = [];
  const positions = [];
  for (let i = 0; i <= segs; i++) {
    const a = (theta * i) / segs;
    const p = {
      x: vertex.x + radius * (Math.cos(a) * u.x + Math.sin(a) * e2.x),
      y: vertex.y + radius * (Math.cos(a) * u.y + Math.sin(a) * e2.y),
      z: vertex.z + radius * (Math.cos(a) * u.z + Math.sin(a) * e2.z),
    };
    pts.push(V(p));
    if (i > 0) {
      const prev = pts[i - 1];
      positions.push(vertex.x, vertex.y, vertex.z, prev.x, prev.y, prev.z, p.x, p.y, p.z);
    }
  }

  const grp = new THREE.Group();
  const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const arcMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.96 });
  grp.add(new THREE.Line(arcGeo, arcMat));

  // Thicker luminous ribbon tube for unmistakable clarity on mobile
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.045, 6, false);
  const tubeMat = new THREE.MeshBasicMaterial({ color: colorHex });
  grp.add(new THREE.Mesh(tubeGeo, tubeMat));

  const wedgeGeo = new THREE.BufferGeometry();
  wedgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wedgeGeo.computeVertexNormals();
  const wedgeMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: fillOpacity,
    depthWrite: false,
  });
  grp.add(new THREE.Mesh(wedgeGeo, wedgeMat));

  const midAngle = theta * 0.5;
  const mid = {
    x: vertex.x + (radius + 0.55) * (Math.cos(midAngle) * u.x + Math.sin(midAngle) * e2.x),
    y: vertex.y + (radius + 0.55) * (Math.cos(midAngle) * u.y + Math.sin(midAngle) * e2.y),
    z: vertex.z + (radius + 0.55) * (Math.cos(midAngle) * u.z + Math.sin(midAngle) * e2.z),
  };
  return { group: grp, mid };
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export class TrigScene3D {
  constructor(canvas, labelsLayer, options = {}) {
    this.canvas = canvas;
    this.labelsLayer = labelsLayer;
    this.onError = options.onError || (() => {});
    this.onUserOrbit = options.onUserOrbit || (() => {});
    this.xrayOverrides = new WeakMap(); // Red-Line Rule 17: reversible material backup
    this.currentLabels = [];
    this.labelElements = new Map();
    this.showLabels = true;
    this.xrayActive = false;
    this.paused = false;
    this.reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    // Camera transition state (monotonic performance.now())
    this.camAnim = null;
    this.renderCount = 0;
    this.lastRenderTime = 0;
    this.ready = false;

    try {
      this._initThree();
      this.ready = true;
    } catch (err) {
      console.error('WebGL init failed:', err);
      this.onError(err);
    }
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Reliable screenshot inspection
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0a08');
    this.scene.fog = new THREE.Fog('#0c0a08', 26, 62);

    this.camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 120);
    this.camera.position.set(12.5, 9.8, 12.2);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.set(2.2, 1.8, -0.3);
    this.controls.addEventListener('start', () => {
      this.camAnim = null; // User drag immediately takes over camera
      this.onUserOrbit();
    });

    // Studio warm-key / cool-fill architectural lighting
    const hemi = new THREE.HemisphereLight('#c8dcff', '#3a2c1c', 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff0d2', 1.35);
    key.position.set(10, 18, 10);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#6da8e0', 0.65);
    rim.position.set(-14, 9, -12);
    this.scene.add(rim);

    // Subtle ground grid + architectural reference mat
    const grid = new THREE.GridHelper(28, 28, '#4a3d2b', '#221c15');
    grid.position.y = -0.025;
    this.scene.add(grid);

    // Procedural cardstock textures (reused, zero per-frame allocations)
    this.baseTex = makePaperTexture('#253c56', '#72a3d4', 'rgba(156, 201, 255, 0.16)');
    this.flapTex = makePaperTexture('#bd8a3c', '#ffe4ab', 'rgba(255, 232, 178, 0.22)');

    // Root dynamic content group
    this.modelGroup = new THREE.Group();
    this.scene.add(this.modelGroup);

    // Ambient luminous ground ring for subtle studio polish
    const ringGeo = new THREE.RingGeometry(11.6, 11.72, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd58a',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.12,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(2, -0.02, 0);
    this.scene.add(ring);

    // ResizeObserver on stage container
    const host = this.canvas.parentElement || this.canvas;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  resize() {
    if (!this.renderer || !this.camera) return;
    const host = this.canvas.parentElement || this.canvas;
    const w = Math.max(120, host.clientWidth);
    const h = Math.max(120, host.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this._renderOnce();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
  }

  flyTo(pos, target, durationMs = 560) {
    if (!this.camera || !this.controls) return;
    if (this.reducedMotion || durationMs <= 0) {
      this.camAnim = null;
      this.camera.position.set(pos[0], pos[1], pos[2]);
      this.controls.target.set(target[0], target[1], target[2]);
      this.controls.update();
      return;
    }
    this.camAnim = {
      startMs: performance.now(),
      durationMs,
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(pos[0], pos[1], pos[2]),
      fromTgt: this.controls.target.clone(),
      toTgt: new THREE.Vector3(target[0], target[1], target[2]),
    };
  }

  applyCameraPreset(preset, station, mode = 'pyramid') {
    const aspect = this.camera ? Math.max(0.42, this.camera.aspect || 1.5) : 1.5;
    // Pull back proportionally on portrait viewports so D & A stay clear of edges and cam-bar
    const pull = aspect < 0.72 ? 2.25 : aspect < 1.0 ? 1.72 : aspect < 1.3 ? 1.18 : 1.0;
    const flyScaled = (pos, target) => {
      const dx = (pos[0] - target[0]) * pull;
      const dy = (pos[1] - target[1]) * (aspect < 1.0 ? 1.0 + (pull - 1) * 0.65 : 1.0);
      const dz = (pos[2] - target[2]) * pull;
      return this.flyTo([target[0] + dx, target[1] + dy, target[2] + dz], target);
    };

    if (station === 5) {
      if (preset === 'top') return flyScaled([0.2, 18.5, 0.2], [0, 0, 0]);
      if (preset === 'crease') return flyScaled([0, 4.5, 16.5], [0, 2.2, 0]);
      if (mode === 'cuboid') {
        return flyScaled([-10.8, 8.8, 13.8], [0, 2.1, 0]);
      }
      if (mode === 'slope') return flyScaled([9.6, 8.4, 13.4], [0, 1.8, 0]);
      return flyScaled([11.2, 8.4, 11.4], [0, 1.9, 0]);
    }
    if (preset === 'top') {
      return flyScaled([1.8, 20.5, 0.3], [1.8, 0, -0.2]);
    }
    if (preset === 'crease') {
      return flyScaled([1.5, 3.3, -15.5], [1.5, 1.9, -0.5]);
    }
    if (station === 0) {
      return flyScaled([0.6, 15.8, 12.6], [0.6, 0, -0.1]);
    }
    if (station === 3) {
      return flyScaled([9.8, 8.5, -13.6], aspect < 1.0 ? [2.1, 2.1, -0.6] : [1.8, 1.8, -0.7]);
    }
    if (station === 4) {
      return flyScaled([12.2, 7.8, -10.5], [2.4, 1.8, -0.9]);
    }
    return flyScaled([11.8, 9.6, -12.6], [1.6, 1.9, -0.5]);
  }

  _registerFaceMat(mesh, baseOpacity, colorHex) {
    mesh.userData.xrayRole = 'face';
    this.xrayOverrides.set(mesh, {
      transparent: mesh.material.transparent,
      opacity: baseOpacity,
      depthWrite: mesh.material.depthWrite,
      colorHex,
    });
  }

  applyXray(active) {
    this.xrayActive = Boolean(active);
    this.modelGroup.traverse((obj) => {
      if (!obj.isMesh || obj.userData.xrayRole !== 'face') return;
      const saved = this.xrayOverrides.get(obj);
      if (!saved) return;
      if (this.xrayActive) {
        obj.material.transparent = true;
        obj.material.opacity = Math.min(saved.opacity, 0.24);
        obj.material.depthWrite = false;
      } else {
        obj.material.transparent = saved.transparent;
        obj.material.opacity = saved.opacity;
        obj.material.depthWrite = saved.depthWrite;
        if (saved.colorHex !== undefined) obj.material.color.setHex(saved.colorHex);
      }
      obj.material.needsUpdate = true;
    });
  }

  setShowLabels(show) {
    this.showLabels = Boolean(show);
    if (this.labelsLayer) {
      this.labelsLayer.style.display = this.showLabels ? 'block' : 'none';
    }
  }

  updateFoldingScene(solved, opts = {}) {
    if (!this.modelGroup) return;
    disposeGroup(this.modelGroup);
    this.currentLabels = [];
    this.pulseRings = [];

    const { station = 1, showSunRays = true, showTrap = true } = opts;
    const { A, A_flat, B, C, D, N, H, R, P, PStar, edgeStart, edgeEnd } = solved.points;
    const { trueDihedralDeg, trapVertexABD, trapSinglePerpAND, linePlaneAngleABH, elevDeg } = solved.angles;

    // 1. Base Triangle Card △BCD (cool slate-blue cardstock)
    const baseMat = new THREE.MeshStandardMaterial({
      map: this.baseTex,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: station === 3 || station === 4 ? 0.86 : 0.94,
    });
    const baseMesh = new THREE.Mesh(makeTriGeometry(B, C, D), baseMat);
    this._registerFaceMat(baseMesh, baseMat.opacity, 0xffffff);
    this.modelGroup.add(baseMesh);

    // Base edges
    this.modelGroup.add(makeRod(B, D, 0.055, 0x8cc2ff, 0.95, 0x5894d6, 0.22));
    this.modelGroup.add(makeRod(C, D, 0.055, 0x8cc2ff, 0.95, 0x5894d6, 0.22));

    // 2. Folding Flap Triangle Card △ABC (warm parchment-gold cardstock)
    const flapMat = new THREE.MeshStandardMaterial({
      map: this.flapTex,
      roughness: 0.65,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: station === 3 || station === 4 ? 0.84 : 0.95,
    });
    const flapMesh = new THREE.Mesh(makeTriGeometry(A, B, C), flapMat);
    this._registerFaceMat(flapMesh, flapMat.opacity, 0xffffff);
    this.modelGroup.add(flapMesh);

    // Flap outer edges
    this.modelGroup.add(makeRod(A, B, 0.06, 0xffd58a, 1, 0xe0a34a, 0.35));
    this.modelGroup.add(makeRod(A, C, 0.06, 0xffd58a, 1, 0xe0a34a, 0.35));

    // 3. Crease Hinge Rod BC (luminous gold) + subtle collar rings at B and C
    this.modelGroup.add(makeRod(B, C, 0.09, 0xffe4a1, 1, 0xffb84d, 0.65));
    for (const endPt of [B, C]) {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.028, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0xffe4a1, transparent: true, opacity: 0.65 })
      );
      collar.position.set(endPt.x, endPt.y, endPt.z);
      this.modelGroup.add(collar);
    }

    // 4. Flat ghost reference silhouette on Station 1 (Fold Arc awareness)
    if (station === 1 || station === 0) {
      if (station === 1 && solved.params.foldPhiDeg < 179) {
        this.modelGroup.add(makeDashedLine(A_flat, B, 0xffd58a, 0.25, 0.18, 0.4));
        this.modelGroup.add(makeDashedLine(A_flat, C, 0xffd58a, 0.25, 0.18, 0.4));
        this.modelGroup.add(makeDashedLine(A_flat, N, 0xffd58a, 0.2, 0.16, 0.45));
      }
      // Circular fold arc in vertical plane z = zN
      const rArc = solved.params.hA;
      const segs = 48;
      const arcPts = [];
      const curPhi = (solved.params.foldPhiDeg * Math.PI) / 180;
      for (let i = 0; i <= segs; i++) {
        const a = (Math.PI * i) / segs;
        arcPts.push(new THREE.Vector3(rArc * Math.cos(a), rArc * Math.sin(a), N.z));
      }
      const rail = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arcPts),
        new THREE.LineDashedMaterial({ color: 0xffe19c, dashSize: 0.26, gapSize: 0.16, transparent: true, opacity: 0.65 })
      );
      rail.computeLineDistances();
      this.modelGroup.add(rail);

      // Swept arc from flat (pi) to current phi
      if (curPhi < Math.PI - 0.02) {
        const sweptPts = [];
        for (let i = 0; i <= 32; i++) {
          const a = curPhi + ((Math.PI - curPhi) * i) / 32;
          sweptPts.push(new THREE.Vector3(rArc * Math.cos(a), rArc * Math.sin(a), N.z));
        }
        const curve = new THREE.CatmullRomCurve3(sweptPts);
        this.modelGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curve, 32, 0.04, 6, false),
            new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.85 })
          )
        );
      }
    }

    // Altitude AN on flap + right angle bracket at N (AN ⊥ BC)
    this.modelGroup.add(makeRod(A, N, 0.055, 0x56ebb0, 0.96, 0x35c78f, 0.45));
    this.modelGroup.add(makeRightAngleBracket(N, A, C, 0.48, 0x56ebb0));

    // Extended ghost ground outline when obtuse fold puts H outside base (-X)
    if (solved.meta.projectionRegion === 'outside-neg') {
      const extGeo = new THREE.BufferGeometry().setFromPoints([
        V({ x: -7.5, y: 0.005, z: -4.2 }),
        V({ x: 0, y: 0.005, z: -4.2 }),
        V({ x: 0, y: 0.005, z: 4.2 }),
        V({ x: -7.5, y: 0.005, z: 4.2 }),
      ]);
      this.modelGroup.add(
        new THREE.LineLoop(extGeo, new THREE.LineBasicMaterial({ color: 0xff8c72, transparent: true, opacity: 0.45 }))
      );
      const extPlane = new THREE.Mesh(
        makeQuadGeometry(
          { x: -7.5, y: 0.004, z: -4.2 },
          { x: 0, y: 0.004, z: -4.2 },
          { x: 0, y: 0.004, z: 4.2 },
          { x: -7.5, y: 0.004, z: 4.2 }
        ),
        new THREE.MeshBasicMaterial({ color: 0xff8c72, side: THREE.DoubleSide, transparent: true, opacity: 0.06, depthWrite: false })
      );
      this.modelGroup.add(extPlane);
    }

    // 5. Vertical Projection & Sunlight Rays (Stations 1, 2, 3, 4)
    if (station >= 1 && solved.lengths.AH > 0.05) {
      // Plumb line AH ⊥ base
      this.modelGroup.add(makeDashedLine(A, H, 0x9beeff, 0.24, 0.14, 0.98));
      this.modelGroup.add(makeRod(A, H, 0.04, 0x9beeff, 0.9, 0x55d8f0, 0.45));
      this.modelGroup.add(makeSphere(H, 0.17, 0x9beeff, 0.65));
      this.currentLabels.push({ id: 'H', text: 'H', pos: { x: H.x, y: 0.45, z: H.z }, cls: 'lbl-cyan' });

      // Right angle bracket at H inside △AHB (AH ⊥ HB)
      if (solved.lengths.BH > 0.35) {
        this.modelGroup.add(makeRightAngleBracket(H, A, B, 0.45, 0x9beeff));
      }

      if (station === 2) {
        // Highlight projection wedge △AHB
        const wedge = new THREE.Mesh(
          makeTriGeometry(A, H, B),
          new THREE.MeshBasicMaterial({ color: 0x5ce1ff, side: THREE.DoubleSide, transparent: true, opacity: 0.24, depthWrite: false })
        );
        this.modelGroup.add(wedge);
        this.modelGroup.add(makeRod(B, H, 0.065, 0x76e8ff, 1, 0x3ec4e6, 0.55));
        const arcABH = makeAngleArc(B, A, H, 1.45, 0x76e8ff, 0.24);
        this.modelGroup.add(arcABH.group);
        this.currentLabels.push({
          id: 'angABH',
          text: `∠ABH ${fmtDeg(linePlaneAngleABH)}`,
          pos: arcABH.mid,
          cls: 'lbl-cyan',
        });

        // Vertical sunlight beams descending onto H
        if (showSunRays) {
          const rayOffsets = [
            [0, 0],
            [-0.45, -0.3],
            [0.45, 0.3],
          ];
          for (const [ox, oz] of rayOffsets) {
            const top = { x: A.x + ox * 0.5, y: Math.max(A.y + 3.2, 8.2), z: A.z + oz * 0.5 };
            const bot = { x: H.x + ox * 0.5, y: 0.02, z: H.z + oz * 0.5 };
            this.modelGroup.add(makeDashedLine(top, bot, 0xfff0b3, 0.3, 0.25, ox === 0 ? 0.58 : 0.25));
          }
          // Glowing shadow spot on ground
          const spot = new THREE.Mesh(
            new THREE.RingGeometry(0.18, 0.56, 32),
            new THREE.MeshBasicMaterial({ color: 0x76e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
          );
          spot.rotation.x = -Math.PI / 2;
          spot.position.set(H.x, 0.025, H.z);
          this.modelGroup.add(spot);

          // Subtle vertical sunlight beam cone descending from top to ground around A -> H
          const coneH = Math.max(A.y + 3.2, 8.2);
          const beamCone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.68, coneH, 20, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xffeaa8,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.085,
              depthWrite: false,
            })
          );
          beamCone.position.set(H.x, coneH * 0.5, H.z);
          this.modelGroup.add(beamCone);
        }
      }
    }

    // 6. Station 4: True Dihedral Angle ∠ANR vs Traps ∠ABD & ∠AND
    if (station === 3) {
      // True ray NR ⊥ BC in base plane
      this.modelGroup.add(makeRod(N, R, 0.068, 0x56ebb0, 1, 0x2ecc8c, 0.55));
      this.modelGroup.add(makeRightAngleBracket(N, R, C, 0.5, 0x56ebb0));
      this.modelGroup.add(makeSphere(R, 0.16, 0x56ebb0, 0.65));
      this.currentLabels.push({ id: 'R', text: 'R', pos: { x: R.x, y: 0.42, z: R.z }, cls: 'lbl-green' });

      // True dihedral translucent wedge △ANR
      this.modelGroup.add(
        new THREE.Mesh(
          makeTriGeometry(A, N, R),
          new THREE.MeshBasicMaterial({ color: 0x4ae39e, side: THREE.DoubleSide, transparent: true, opacity: 0.26, depthWrite: false })
        )
      );
      const trueArc = makeAngleArc(N, A, R, 1.55, 0x4ae39e, 0.28);
      this.modelGroup.add(trueArc.group);
      this.currentLabels.push({
        id: 'angTrue',
        text: `✓ ∠ANR ${fmtDeg(trueDihedralDeg)}`,
        pos: add(trueArc.mid, { x: 0.45, y: 0.95, z: 0.25 }),
        cls: 'lbl-green',
        priority: 2,
      });

      if (showTrap) {
        // Trap 1: Vertex angle ∠ABD (Coral Red)
        const trap1Arc = makeAngleArc(B, A, D, 1.7, 0xff7070, 0.22);
        this.modelGroup.add(trap1Arc.group);
        this.currentLabels.push({
          id: 'angTrapABD',
          text: `✗ ∠ABD ${fmtDeg(trapVertexABD)}`,
          pos: add(B, { x: 1.5, y: 0.48, z: -0.9 }),
          cls: 'lbl-red',
          priority: 2,
        });

        // Trap 2: Single-perp angle ∠AND (Amber)
        this.modelGroup.add(makeDashedLine(N, D, 0xf7b84b, 0.26, 0.16, 0.9));
        if (!solved.meta.isSymmetric) {
          const trap2Arc = makeAngleArc(N, A, D, 2.25, 0xf7b84b, 0.16);
          this.modelGroup.add(trap2Arc.group);
          this.currentLabels.push({
            id: 'angTrapAND',
            text: `⚠ ∠AND ${fmtDeg(trapSinglePerpAND)}`,
            pos: add(trap2Arc.mid, { x: 1.85, y: 0.35, z: 1.15 }),
            cls: 'lbl-amber',
            priority: 2,
          });
        }
      }
    }

    // 7. Station 5: Moving Point P(t), Optimal Foot P* & Three-Perpendiculars
    if (station === 4) {
      // Highlight active edge (BD or CD)
      this.modelGroup.add(makeRod(edgeStart, edgeEnd, 0.085, 0xffc864, 0.95, 0xe8a838, 0.45));

      // Moving right-triangle cutaway △AHP
      if (solved.lengths.AH > 0.05) {
        this.modelGroup.add(
          new THREE.Mesh(
            makeTriGeometry(A, H, P),
            new THREE.MeshBasicMaterial({ color: 0xffd58a, side: THREE.DoubleSide, transparent: true, opacity: 0.28, depthWrite: false })
          )
        );
      }
      this.modelGroup.add(makeRod(H, P, 0.06, 0xffd58a, 1, 0xe8a838, 0.45));
      this.modelGroup.add(makeRod(A, P, 0.065, 0xffe2a0, 1, 0xffb84d, 0.55));
      this.modelGroup.add(makeSphere(P, 0.24, 0xffd58a, 0.85));
      const pHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd58a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      pHalo.rotation.x = -Math.PI / 2;
      pHalo.position.set(P.x, 0.03, P.z);
      this.modelGroup.add(pHalo);

      const arcP = makeAngleArc(P, A, H, Math.min(1.5, Math.max(0.65, dist(H, P) * 0.48)), 0xffd58a, 0.26);
      this.modelGroup.add(arcP.group);
      this.currentLabels.push({
        id: 'P',
        text: `P (θ=${fmtDeg(elevDeg)})`,
        pos: { x: P.x, y: 0.72, z: P.z },
        cls: 'lbl-gold',
        priority: 2,
      });

      // Optimal foot P* beacon + halo ring + Three-Perpendiculars double brackets
      this.modelGroup.add(makeSphere(PStar, 0.2, 0x4ae39e, 0.85));
      const optHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.52, 32),
        new THREE.MeshBasicMaterial({ color: 0x4ae39e, side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
      );
      optHalo.rotation.x = -Math.PI / 2;
      optHalo.position.set(PStar.x, 0.025, PStar.z);
      this.modelGroup.add(optHalo);
      this.pulseRings = this.pulseRings || [];
      this.pulseRings.push(optHalo);
      this.modelGroup.add(makeDashedLine(H, PStar, 0x4ae39e, 0.2, 0.14, 0.95));
      this.modelGroup.add(makeDashedLine(A, PStar, 0x4ae39e, 0.24, 0.16, 0.72));
      if (solved.meta.isThreePerpActive) {
        const edgeRef = solved.meta.tStar > 0.5 ? edgeStart : edgeEnd;
        this.modelGroup.add(makeRightAngleBracket(PStar, H, edgeRef, 0.44, 0x4ae39e));
        this.modelGroup.add(makeRightAngleBracket(PStar, A, edgeRef, 0.48, 0x4ae39e));
      }
      this.currentLabels.push({
        id: 'PStar',
        text: `★ P* (max ${fmtDeg(solved.angles.maxElevDeg)})`,
        pos: { x: PStar.x, y: -0.62, z: PStar.z },
        cls: 'lbl-green',
        priority: 2,
      });
    }

    // 8. Core Vertex Spheres & Labels (always crisp & unmistakable)
    this.modelGroup.add(makeSphere(A, 0.21, 0xffd58a, 0.75));
    this.modelGroup.add(makeSphere(B, 0.18, 0x9cc9ff, 0.5));
    this.modelGroup.add(makeSphere(C, 0.18, 0x9cc9ff, 0.5));
    this.modelGroup.add(makeSphere(D, 0.19, 0x9cc9ff, 0.5));
    this.modelGroup.add(makeSphere(N, 0.16, 0x4ae39e, 0.6));

    this.currentLabels.push(
      { id: 'A', text: 'A', pos: { x: A.x, y: A.y + 0.55, z: A.z }, cls: 'lbl-gold' },
      { id: 'B', text: 'B', pos: { x: B.x - 0.35, y: 0.42, z: B.z - 0.3 }, cls: 'lbl-blue' },
      { id: 'C', text: 'C', pos: { x: C.x - 0.35, y: 0.42, z: C.z + 0.35 }, cls: 'lbl-blue' },
      { id: 'D', text: 'D', pos: { x: D.x + 0.45, y: 0.42, z: D.z + 0.1 }, cls: 'lbl-blue' },
      { id: 'N', text: 'N', pos: { x: N.x - 0.42, y: 0.42, z: N.z }, cls: 'lbl-green' }
    );

    if (this.xrayActive) this.applyXray(true);
    this._syncLabelElements();
    this._renderOnce();
  }

  updateSolidScene(solved) {
    if (!this.modelGroup) return;
    disposeGroup(this.modelGroup);
    this.currentLabels = [];
    this.pulseRings = [];

    if (solved.subtype === 'pyramid') {
      const { O, V: apex, A, B, C, D, M } = solved.points;
      // Base square
      const baseMesh = new THREE.Mesh(
        makeQuadGeometry(A, C, B, D),
        new THREE.MeshStandardMaterial({
          map: this.baseTex,
          side: THREE.DoubleSide,
          roughness: 0.72,
          transparent: true,
          opacity: 0.88,
        })
      );
      this._registerFaceMat(baseMesh, 0.88, 0xffffff);
      this.modelGroup.add(baseMesh);

      // 4 translucent gold lateral faces
      const facePairs = [[A, C], [C, B], [B, D], [D, A]];
      for (const [p1, p2] of facePairs) {
        const f = new THREE.Mesh(
          makeTriGeometry(apex, p1, p2),
          new THREE.MeshStandardMaterial({
            color: 0xd9a24e,
            side: THREE.DoubleSide,
            roughness: 0.55,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
          })
        );
        this._registerFaceMat(f, 0.24, 0xd9a24e);
        this.modelGroup.add(f);
        this.modelGroup.add(makeRod(p1, p2, 0.055, 0x8cc2ff, 0.95));
        this.modelGroup.add(makeRod(apex, p1, 0.05, 0xffd58a, 0.9));
      }

      // Vertical height VO
      this.modelGroup.add(makeRod(apex, O, 0.055, 0x9beeff, 0.95, 0x55d8f0, 0.5));
      // True face cutaway △VMO (Emerald)
      this.modelGroup.add(
        new THREE.Mesh(
          makeTriGeometry(apex, M, O),
          new THREE.MeshBasicMaterial({ color: 0x4ae39e, side: THREE.DoubleSide, transparent: true, opacity: 0.34, depthWrite: false })
        )
      );
      this.modelGroup.add(makeRod(apex, M, 0.075, 0x4ae39e, 1, 0x2ecc8c, 0.55));
      this.modelGroup.add(makeRod(O, M, 0.07, 0x4ae39e, 1, 0x2ecc8c, 0.55));
      this.modelGroup.add(makeRightAngleBracket(O, apex, M, 0.44, 0x4ae39e));
      this.modelGroup.add(makeRightAngleBracket(M, apex, B, 0.42, 0x4ae39e));
      const arcVMO = makeAngleArc(M, apex, O, 1.15, 0x4ae39e, 0.28);
      this.modelGroup.add(arcVMO.group);

      // Slant edge cutaway △VBO (Coral Red contrast)
      this.modelGroup.add(makeRod(O, B, 0.065, 0xff7070, 0.96, 0xe04848, 0.45));
      this.modelGroup.add(makeRod(apex, B, 0.07, 0xff7070, 0.96, 0xe04848, 0.45));
      const arcVBO = makeAngleArc(B, apex, O, 1.35, 0xff7070, 0.22);
      this.modelGroup.add(arcVBO.group);

      for (const [pt, col] of [[apex, 0xffd58a], [O, 0x9beeff], [M, 0x4ae39e], [B, 0xff7070], [A, 0x9cc9ff], [C, 0x9cc9ff], [D, 0x9cc9ff]]) {
        this.modelGroup.add(makeSphere(pt, 0.17, col, 0.65));
      }
      this.currentLabels.push(
        { id: 'V', text: 'V', pos: { x: apex.x, y: apex.y + 0.55, z: apex.z }, cls: 'lbl-gold' },
        { id: 'O', text: 'O', pos: { x: O.x - 0.35, y: 0.38, z: O.z }, cls: 'lbl-cyan' },
        { id: 'C', text: 'C', pos: { x: C.x + 0.42, y: 0.4, z: C.z - 0.42 }, cls: 'lbl-blue' },
        { id: 'M', text: `M · ∠VMO ${fmtDeg(solved.angles.trueFaceAngle)}`, pos: { x: M.x + 0.95, y: 0.48, z: M.z }, cls: 'lbl-green', priority: 2 },
        { id: 'B', text: `B · ∠VBO ${fmtDeg(solved.angles.trapEdgeAngle)}`, pos: { x: B.x + 0.78, y: 0.45, z: B.z + 0.52 }, cls: 'lbl-red', priority: 2 }
      );
    } else if (solved.subtype === 'cuboid') {
      const { length, width, height } = solved.params;
      const off = { x: -length / 2, y: 0, z: -width / 2 };
      const sh = (p) => add(p, off);
      const pts = Object.fromEntries(Object.entries(solved.points).map(([k, v]) => [k, sh(v)]));
      const { A, B, C, D, E, F, G, H } = pts;

      // Translucent architectural box faces
      const boxMesh = new THREE.Mesh(
        new THREE.BoxGeometry(length, height, width),
        new THREE.MeshStandardMaterial({
          color: 0x3b608a,
          transparent: true,
          opacity: 0.16,
          roughness: 0.4,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      boxMesh.position.set(0, height / 2, 0);
      this._registerFaceMat(boxMesh, 0.16, 0x3b608a);
      this.modelGroup.add(boxMesh);

      const edges = [
        [A, B], [B, C], [C, D], [D, A],
        [E, F], [F, G], [G, H], [H, E],
        [A, E], [B, F], [C, G], [D, H],
      ];
      for (const [p1, p2] of edges) {
        this.modelGroup.add(makeRod(p1, p2, 0.045, 0x8dbce8, 0.85, 0x4573a8, 0.25));
      }

      // Highlighted cutaway right triangle △ACG
      this.modelGroup.add(
        new THREE.Mesh(
          makeTriGeometry(A, C, G),
          new THREE.MeshBasicMaterial({ color: 0x5ce1ff, side: THREE.DoubleSide, transparent: true, opacity: 0.28, depthWrite: false })
        )
      );
      this.modelGroup.add(makeRod(A, C, 0.075, 0x76e8ff, 1, 0x3cc8eb, 0.55));
      this.modelGroup.add(makeRod(C, G, 0.075, 0x4ae39e, 1, 0x2ecc8c, 0.55));
      this.modelGroup.add(makeRod(A, G, 0.085, 0xffd58a, 1, 0xe8a838, 0.65));
      this.modelGroup.add(makeRightAngleBracket(C, A, G, 0.52, 0x4ae39e));
      const arcGAC = makeAngleArc(A, C, G, 1.85, 0xffd58a, 0.26);
      this.modelGroup.add(arcGAC.group);

      for (const [k, col] of [['A', 0xffd58a], ['B', 0x9cc9ff], ['C', 0x76e8ff], ['E', 0x9cc9ff], ['G', 0xffd58a], ['F', 0x9cc9ff]]) {
        this.modelGroup.add(makeSphere(pts[k], 0.18, col, 0.65));
      }
      this.currentLabels.push(
        { id: 'A', text: 'A', pos: { x: A.x - 0.42, y: 0.42, z: A.z - 0.35 }, cls: 'lbl-gold' },
        { id: 'B', text: 'B', pos: { x: B.x + 0.4, y: 0.35, z: B.z - 0.35 }, cls: 'lbl-blue' },
        { id: 'C', text: 'C', pos: { x: C.x + 0.42, y: 0.42, z: C.z + 0.35 }, cls: 'lbl-cyan' },
        { id: 'E', text: 'E', pos: { x: E.x - 0.4, y: E.y + 0.35, z: E.z - 0.35 }, cls: 'lbl-blue' },
        { id: 'G', text: 'G', pos: { x: G.x + 0.42, y: G.y + 0.42, z: G.z + 0.35 }, cls: 'lbl-gold' },
        { id: 'F', text: 'F', pos: { x: F.x + 0.4, y: F.y + 0.35, z: F.z - 0.35 }, cls: 'lbl-blue' },
        { id: 'angGAC', text: `∠GAC ${fmtDeg(solved.angles.baseAngleGAC)}`, pos: add(arcGAC.mid, { x: 0, y: 0.55, z: 0.55 }), cls: 'lbl-gold', priority: 2 }
      );
    } else if (solved.subtype === 'slope') {
      const { runLen, slopeWidth } = solved.params;
      const off = { x: -runLen / 2, y: 0, z: -slopeWidth / 2 };
      const sh = (p) => add(p, off);
      const pts = Object.fromEntries(Object.entries(solved.points).map(([k, v]) => [k, sh(v)]));
      const { A, B, C, D, E, F, P, Q } = pts;

      // Ground plane ABCD
      const gMesh = new THREE.Mesh(
        makeQuadGeometry(A, B, C, D),
        new THREE.MeshStandardMaterial({ map: this.baseTex, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      this._registerFaceMat(gMesh, 0.88, 0xffffff);
      this.modelGroup.add(gMesh);

      // Inclined plane ADEF
      const sMesh = new THREE.Mesh(
        makeQuadGeometry(A, F, E, D),
        new THREE.MeshStandardMaterial({ map: this.flapTex, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
      );
      this._registerFaceMat(sMesh, 0.82, 0xffffff);
      this.modelGroup.add(sMesh);

      // Back vertical wall BCEF
      this.modelGroup.add(
        new THREE.Mesh(
          makeQuadGeometry(B, C, E, F),
          new THREE.MeshBasicMaterial({ color: 0x3b608a, side: THREE.DoubleSide, transparent: true, opacity: 0.25, depthWrite: false })
        )
      );

      // Outer rods
      for (const [p1, p2] of [[F, E], [A, D], [B, C], [B, F], [C, E], [A, B], [D, C]]) {
        this.modelGroup.add(makeRod(p1, p2, 0.048, 0x8dbce8, 0.85));
      }

      // Greatest Slope Line AF (Emerald)
      this.modelGroup.add(makeRod(A, F, 0.08, 0x4ae39e, 1, 0x2ecc8c, 0.6));
      const arcAF = makeAngleArc(A, B, F, 1.8, 0x4ae39e, 0.24);
      this.modelGroup.add(arcAF.group);
      this.modelGroup.add(makeRightAngleBracket(B, A, F, 0.45, 0x4ae39e));

      // Moving oblique path AP (Gold) & projection AQ
      this.modelGroup.add(makeRod(A, P, 0.08, 0xffd58a, 1, 0xe8a838, 0.55));
      this.modelGroup.add(makeRod(A, Q, 0.06, 0x76e8ff, 0.95));
      this.modelGroup.add(makeDashedLine(P, Q, 0xffd58a, 0.22, 0.14, 0.95));
      this.modelGroup.add(makeRightAngleBracket(Q, A, P, 0.44, 0xffd58a));
      const arcAPQ = makeAngleArc(A, Q, P, 2.5, 0xffd58a, 0.2);
      this.modelGroup.add(arcAPQ.group);

      for (const [pt, col] of [[A, 0xffd58a], [F, 0x4ae39e], [P, 0xffd58a], [Q, 0x76e8ff], [B, 0x9cc9ff]]) {
        this.modelGroup.add(makeSphere(pt, 0.18, col, 0.7));
      }
      this.currentLabels.push(
        { id: 'A', text: 'A', pos: { x: A.x - 0.38, y: 0.42, z: A.z - 0.28 }, cls: 'lbl-gold' },
        { id: 'B', text: 'B', pos: { x: B.x + 0.45, y: 0.35, z: B.z - 0.35 }, cls: 'lbl-blue' },
        { id: 'F', text: `F · max ${fmtDeg(solved.angles.maxSlopeDeg)}`, pos: { x: F.x + 0.55, y: F.y + 0.5, z: F.z - 0.3 }, cls: 'lbl-green', priority: 2 },
        { id: 'P', text: `P · ∠PAQ ${fmtDeg(solved.angles.walkAnglePAQ)}`, pos: { x: P.x + 0.55, y: P.y + 0.55, z: P.z + 0.3 }, cls: 'lbl-gold', priority: 2 },
        { id: 'Q', text: 'Q', pos: { x: Q.x + 0.45, y: 0.4, z: Q.z + 0.3 }, cls: 'lbl-cyan' }
      );
    }

    if (this.xrayActive) this.applyXray(true);
    this._syncLabelElements();
    this._renderOnce();
  }

  _syncLabelElements() {
    if (!this.labelsLayer) return;
    const activeIds = new Set(this.currentLabels.map((l) => l.id));
    for (const [id, el] of this.labelElements.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.labelElements.delete(id);
      }
    }
    for (const item of this.currentLabels) {
      let el = this.labelElements.get(item.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `lbl-3d ${item.cls || ''}`;
        this.labelsLayer.appendChild(el);
        this.labelElements.set(item.id, el);
      }
      el.className = `lbl-3d ${item.cls || ''}`;
      el.textContent = item.text;
    }
  }

  _projectLabels() {
    if (!this.labelsLayer || !this.showLabels || !this.camera) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const v = new THREE.Vector3();

    // Sort priority: short vertex badges anchor first (priority 1), longer angle pills repel cleanly (priority 2)
    const entries = this.currentLabels
      .map((item) => {
        const el = this.labelElements.get(item.id);
        if (!el) return null;
        v.set(item.pos.x, item.pos.y, item.pos.z).project(this.camera);
        if (v.z > 1 || v.z < -1 || v.x < -1.08 || v.x > 1.08 || v.y < -1.08 || v.y > 1.08) {
          el.style.opacity = '0';
          return null;
        }
        const x = (v.x * 0.5 + 0.5) * w;
        const y = (-v.y * 0.5 + 0.5) * h;
        const lw = Math.max(24, el.offsetWidth || item.text.length * 7.2 + 14);
        const lh = Math.max(20, el.offsetHeight || 22);
        return { item, el, x, y, lw, lh, prio: item.priority || 1 };
      })
      .filter(Boolean)
      .sort((a, b) => a.prio - b.prio);

    const placed = [];
    const overlaps = (ax, ay, aw, ah, b) =>
      Math.abs(ax - b.x) < (aw + b.lw) / 2 + 4 && Math.abs(ay - b.y) < (ah + b.lh) / 2 + 3;

    const offsets = [
      [0, 0],
      [0, -24], [0, 24], [38, -18], [-38, -18], [38, 18], [-38, 18],
      [0, -48], [0, 48], [62, 0], [-62, 0], [56, -34], [-56, 34],
    ];

    const subEl = document.getElementById('subtitle');
    const subVisible = subEl && subEl.classList.contains('show');
    const subReserve = subVisible ? Math.max(96, (subEl.offsetHeight || 48) + 52) : 34;
    const minBandY = Math.min(h * 0.28, 82);
    const maxBandY = Math.max(minBandY + 40, h - subReserve);

    for (const entry of entries) {
      let bestX = entry.x;
      let bestY = Math.max(minBandY + entry.lh / 2, Math.min(maxBandY - entry.lh / 2, entry.y));
      if (entry.prio >= 2 || placed.some((b) => overlaps(bestX, bestY, entry.lw, entry.lh, b))) {
        for (const [ox, oy] of offsets) {
          const cx = Math.max(entry.lw / 2 + 8, Math.min(w - entry.lw / 2 - 8, entry.x + ox));
          const cy = Math.max(minBandY + entry.lh / 2, Math.min(maxBandY - entry.lh / 2, entry.y + oy));
          if (!placed.some((b) => overlaps(cx, cy, entry.lw, entry.lh, b))) {
            bestX = cx;
            bestY = cy;
            break;
          }
        }
      }
      bestX = Math.max(entry.lw / 2 + 6, Math.min(w - entry.lw / 2 - 6, bestX));
      bestY = Math.max(minBandY + entry.lh / 2, Math.min(maxBandY - entry.lh / 2, bestY));
      placed.push({ x: bestX, y: bestY, lw: entry.lw, lh: entry.lh });
      entry.el.style.opacity = '1';
      entry.el.style.transform = `translate(-50%, -50%) translate(${bestX.toFixed(1)}px, ${bestY.toFixed(1)}px)`;
    }
  }

  _renderOnce() {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.renderer.render(this.scene, this.camera);
    this._projectLabels();
    this.renderCount++;
  }

  tick(nowMs) {
    if (this.paused || !this.ready) return;
    if (this.camAnim) {
      const u = Math.min(1, (nowMs - this.camAnim.startMs) / this.camAnim.durationMs);
      const ease = 1 - Math.pow(1 - u, 3);
      this.camera.position.lerpVectors(this.camAnim.fromPos, this.camAnim.toPos, ease);
      this.controls.target.lerpVectors(this.camAnim.fromTgt, this.camAnim.toTgt, ease);
      if (u >= 1) this.camAnim = null;
    }
    if (!this.reducedMotion && this.pulseRings && this.pulseRings.length > 0) {
      const s = 1 + 0.16 * Math.sin(nowMs * 0.0045);
      const op = 0.52 + 0.24 * Math.sin(nowMs * 0.0045);
      for (const ring of this.pulseRings) {
        ring.scale.set(s, s, 1);
        if (ring.material) ring.material.opacity = op;
      }
    }
    this.controls.update();
    this._renderOnce();
    this.lastRenderTime = nowMs;
  }

  getMetrics() {
    return {
      ready: this.ready,
      renderCount: this.renderCount,
      width: this.canvas.width,
      height: this.canvas.height,
      clientWidth: this.canvas.clientWidth,
      clientHeight: this.canvas.clientHeight,
      cameraPos: this.camera
        ? [Number(this.camera.position.x.toFixed(2)), Number(this.camera.position.y.toFixed(2)), Number(this.camera.position.z.toFixed(2))]
        : null,
      xray: this.xrayActive,
    };
  }

  dispose() {
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.modelGroup) disposeGroup(this.modelGroup);
    if (this.baseTex) this.baseTex.dispose();
    if (this.flapTex) this.flapTex.dispose();
    if (this.renderer) this.renderer.dispose();
  }
}
