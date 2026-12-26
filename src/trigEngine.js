/**
 * Uni+ 3D 三角宇宙 — Zero-DOM Single Source of Truth (SSOT) 3D Trigonometry Engine
 * All internal calculations execute at full IEEE-754 double precision.
 * Display formatting helpers are strictly output-only per PRECISION_POLICY.
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const EPS = 1e-9;

export const PRECISION_POLICY = Object.freeze({
  angleDp: 1,
  lengthSf: 4,
  lengthDp: 2,
  coordDp: 2,
});

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function vec3(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function lerpVec(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function lenSq(a) {
  return a.x * a.x + a.y * a.y + a.z * a.z;
}

export function len(a) {
  return Math.sqrt(lenSq(a));
}

export function dist(a, b) {
  return len(sub(a, b));
}

export function norm(a) {
  const l = len(a);
  if (l < EPS) return { x: 0, y: 0, z: 0 };
  return { x: a.x / l, y: a.y / l, z: a.z / l };
}

export function angleBetweenDeg(u, v) {
  const lu = len(u);
  const lv = len(v);
  if (lu < EPS || lv < EPS) return NaN;
  const c = clamp(dot(u, v) / (lu * lv), -1, 1);
  return Math.acos(c) * RAD2DEG;
}

export function projectPointToPlaneY0(P) {
  return { x: P.x, y: 0, z: P.z };
}

export function projectPointToLine(P, A, B) {
  const AB = sub(B, A);
  const ab2 = lenSq(AB);
  if (ab2 < EPS) {
    return {
      foot: { x: A.x, y: A.y, z: A.z },
      t: 0,
      clampedFoot: { x: A.x, y: A.y, z: A.z },
      clampedT: 0,
      distToLine: dist(P, A),
      distToSegment: dist(P, A),
      isFootOnSegment: true,
    };
  }
  const t = dot(sub(P, A), AB) / ab2;
  const clampedT = clamp(t, 0, 1);
  const foot = add(A, scale(AB, t));
  const clampedFoot = add(A, scale(AB, clampedT));
  return {
    foot,
    t,
    clampedFoot,
    clampedT,
    distToLine: dist(P, foot),
    distToSegment: dist(P, clampedFoot),
    isFootOnSegment: t >= -1e-6 && t <= 1 + 1e-6,
  };
}

export function fmtNum(v, dp = PRECISION_POLICY.lengthDp) {
  if (!Number.isFinite(v)) return '—';
  const cleaned = Math.abs(v) < 1e-9 ? 0 : v;
  return cleaned.toFixed(dp).replace(/\.?0+$/, '');
}

export function fmtFix(v, dp = PRECISION_POLICY.lengthDp) {
  if (!Number.isFinite(v)) return '—';
  const cleaned = Math.abs(v) < 1e-9 ? 0 : v;
  return cleaned.toFixed(dp);
}

export function fmtDeg(v, dp = PRECISION_POLICY.angleDp) {
  if (!Number.isFinite(v)) return '—';
  const cleaned = Math.abs(v) < 1e-9 ? 0 : v;
  return `${cleaned.toFixed(dp)}°`;
}

export function fmtCoord(P, dp = 1) {
  return `(${fmtNum(P.x, dp)}, ${fmtNum(P.y, dp)}, ${fmtNum(P.z, dp)})`;
}

/**
 * Computes orthonormal local basis { e1, e2 } for a 3D right-angle bracket at vertex V
 * pointing along rays V->U and V->W.
 */
export function rightAngleBasis(V, U, W) {
  const e1 = norm(sub(U, V));
  const e2 = norm(sub(W, V));
  return { e1, e2, orthoError: Math.abs(dot(e1, e2)) };
}

/**
 * Default canonical asymmetric folding paper parameters.
 * BC = 8.0 along Z-axis; D = (8, 0, 1); N = (0, 0, -1.5); hA = 6.0.
 * Exact rigid edge AB = sqrt(6^2 + 2.5^2) = 6.5 (clean Pythagorean triple!).
 * At phi = 60 deg: H = (3, 0, -1.5) sits strictly inside △BCD with R = (4, 0, -1.5).
 */
export const DEFAULT_FOLD_PARAMS = Object.freeze({
  foldPhiDeg: 60,
  hA: 6.0,
  zN: -1.5,
  baseX: 8.0,
  baseZ: 1.0,
  halfCrease: 4.0,
  pEdge: 'BD',
  pParam: 0.35,
});

/**
 * Solves the entire Folding Paper Tetrahedron (Stations 1-5) from pure 3D coordinates.
 * Right-handed Y-up coordinate system: horizontal base plane BCD lies on y = 0.
 * foldPhiDeg in [15, 180]:
 *   180 deg => completely unfolded flat on the -X side of crease BC
 *    90 deg => vertical wall directly above crease BC (H coincides with N)
 *  < 90 deg => folded acutely over the +X base triangle BCD (H has x > 0)
 *  > 90 deg => folded obtusely away from BCD (H lies outside on x < 0)
 */
export function solveFoldingPaper(rawParams = {}) {
  const halfCrease = clamp(Number(rawParams.halfCrease ?? DEFAULT_FOLD_PARAMS.halfCrease), 2.5, 6.0);
  const hA = clamp(Number(rawParams.hA ?? DEFAULT_FOLD_PARAMS.hA), 3.0, 8.0);
  const zN = clamp(Number(rawParams.zN ?? DEFAULT_FOLD_PARAMS.zN), -halfCrease + 0.5, halfCrease - 0.5);
  const baseX = clamp(Number(rawParams.baseX ?? DEFAULT_FOLD_PARAMS.baseX), 3.5, 8.5);
  const baseZ = clamp(Number(rawParams.baseZ ?? DEFAULT_FOLD_PARAMS.baseZ), -halfCrease + 0.6, halfCrease - 0.6);
  const foldPhiDeg = clamp(Number(rawParams.foldPhiDeg ?? DEFAULT_FOLD_PARAMS.foldPhiDeg), 15, 180);
  const pEdge = rawParams.pEdge === 'CD' ? 'CD' : 'BD';
  const pParam = clamp(Number(rawParams.pParam ?? DEFAULT_FOLD_PARAMS.pParam), 0, 1);

  const phiRad = foldPhiDeg * DEG2RAD;
  const B = vec3(0, 0, -halfCrease);
  const C = vec3(0, 0, halfCrease);
  const D = vec3(baseX, 0, baseZ);
  const N = vec3(0, 0, zN);

  const Ax = hA * Math.cos(phiRad);
  const Ay = hA * Math.sin(phiRad);
  const A = vec3(Ax, Math.abs(Ay) < 1e-12 ? 0 : Ay, zN);
  const H = projectPointToPlaneY0(A);
  const AH = A.y;

  // Flat reference position (phi = 180 deg) for visual net & fold arc
  const A_flat = vec3(-hA, 0, zN);

  // Intersection R of ray N + s*(+1, 0, 0) with edge BD (if zN <= baseZ) or CD (if zN > baseZ)
  let rEdge = 'BD';
  let rParam = 0;
  let R;
  if (zN <= baseZ) {
    rEdge = 'BD';
    const denom = baseZ - B.z;
    rParam = Math.abs(denom) < EPS ? 0.5 : (zN - B.z) / denom;
    R = vec3(B.x + rParam * (D.x - B.x), 0, zN);
  } else {
    rEdge = 'CD';
    const denom = C.z - baseZ;
    rParam = Math.abs(denom) < EPS ? 0.5 : (C.z - zN) / denom;
    R = vec3(C.x + rParam * (D.x - C.x), 0, zN);
  }

  // Exact rigid side lengths (invariant across all foldPhiDeg)
  const BC = dist(B, C);
  const AB = dist(A, B);
  const AC = dist(A, C);
  const BD = dist(B, D);
  const CD = dist(C, D);
  const AN = dist(A, N);
  const NB = dist(N, B);
  const NC = dist(N, C);
  const NR = dist(N, R);
  const ND = dist(N, D);
  const AD = dist(A, D);
  const AR = dist(A, R);

  const BH = dist(B, H);
  const CH = dist(C, H);
  const DH = dist(D, H);
  const NH = Math.abs(H.x);

  // Projection region classification
  let projectionRegion = 'inside-pos';
  if (Math.abs(foldPhiDeg - 180) < 1e-4) {
    projectionRegion = 'flat';
  } else if (Math.abs(foldPhiDeg - 90) < 1e-4) {
    projectionRegion = 'on-crease';
  } else if (foldPhiDeg > 90) {
    projectionRegion = 'outside-neg';
  } else {
    // Check if H lies strictly inside △BCD using 2D barycentric / cross signs on (x, z)
    const cross2 = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
    const s1 = cross2(B, C, H);
    const s2 = cross2(C, D, H);
    const s3 = cross2(D, B, H);
    const allPos = s1 >= -EPS && s2 >= -EPS && s3 >= -EPS;
    const allNeg = s1 <= EPS && s2 <= EPS && s3 <= EPS;
    projectionRegion = allPos || allNeg ? 'inside-base' : 'outside-side';
  }

  // Exact angles from 3D vectors (full IEEE-754 precision)
  const trueDihedralDeg = angleBetweenDeg(sub(A, N), sub(R, N));
  const trapVertexABD = angleBetweenDeg(sub(A, B), sub(D, B));
  const trapSinglePerpAND = angleBetweenDeg(sub(A, N), sub(D, N));
  const linePlaneAngleABH = Math.asin(clamp(AH / Math.max(AB, EPS), 0, 1)) * RAD2DEG;
  const linePlaneAngleACH = Math.asin(clamp(AH / Math.max(AC, EPS), 0, 1)) * RAD2DEG;
  const linePlaneAngleADH = Math.asin(clamp(AH / Math.max(AD, EPS), 0, 1)) * RAD2DEG;

  // Orthogonality diagnostics
  const isSymmetric = Math.abs(zN - baseZ) < 1e-4;
  const angleNDB = angleBetweenDeg(sub(N, D), sub(B, D));
  const angleRNC = angleBetweenDeg(sub(R, N), sub(C, N));
  const angleANC = angleBetweenDeg(sub(A, N), sub(C, N));
  const angleDNC = angleBetweenDeg(sub(D, N), sub(C, N));
  const angleDBC = angleBetweenDeg(sub(D, B), sub(C, B));
  const angleABC = angleBetweenDeg(sub(A, B), sub(C, B));

  const dihedralDiffABD = trapVertexABD - trueDihedralDeg;
  const dihedralDiffAND = trapSinglePerpAND - trueDihedralDeg;

  // Moving Point P(t) along BD or CD (Station 5)
  const edgeStart = pEdge === 'CD' ? C : B;
  const edgeEnd = D;
  const P = lerpVec(edgeStart, edgeEnd, pParam);
  const edgeDir = norm(sub(edgeEnd, edgeStart));
  const projP = projectPointToLine(H, edgeStart, edgeEnd);
  const PStar = projP.clampedFoot;
  const tStar = projP.clampedT;
  const unboundedFoot = projP.foot;
  const unboundedT = projP.t;

  const HP = dist(H, P);
  const AP = dist(A, P);
  const elevDeg = Math.atan2(AH, Math.max(HP, 0)) * RAD2DEG;

  const HPStar = dist(H, PStar);
  const APStar = dist(A, PStar);
  const maxElevDeg = Math.atan2(AH, Math.max(HPStar, 0)) * RAD2DEG;

  const angleHPEdge = angleBetweenDeg(sub(H, P), sub(edgeEnd, edgeStart));
  const angleAPEdge = angleBetweenDeg(sub(A, P), sub(edgeEnd, edgeStart));
  const angleHPStarEdge = Math.abs(dot(norm(sub(H, PStar)), edgeDir));
  const angleAPStarEdge = Math.abs(dot(norm(sub(A, PStar)), edgeDir));

  const isAtOptimal = Math.abs(pParam - tStar) < 0.015;
  const isThreePerpActive =
    AH > 1e-4 && projP.isFootOnSegment && HPStar > 1e-4 && angleHPStarEdge < 1e-4 && angleAPStarEdge < 1e-4;

  // 41-point sampled elevation curve θ(t) for synced 2D plot
  const curveSamples = [];
  const sampleCount = 41;
  for (let i = 0; i < sampleCount; i++) {
    const t = i / (sampleCount - 1);
    const Pt = lerpVec(edgeStart, edgeEnd, t);
    const hpt = dist(H, Pt);
    const apt = dist(A, Pt);
    const theta = AH < 1e-9 ? 0 : Math.atan2(AH, Math.max(hpt, 0)) * RAD2DEG;
    curveSamples.push({ t, hp: hpt, ap: apt, elevDeg: theta });
  }

  return {
    params: { foldPhiDeg, hA, zN, baseX, baseZ, halfCrease, pEdge, pParam },
    points: { A, A_flat, B, C, D, N, H, R, P, PStar, unboundedFoot, edgeStart, edgeEnd },
    lengths: { BC, AB, AC, BD, CD, AN, NB, NC, NR, ND, AD, AR, AH, BH, CH, DH, NH, HP, AP, HPStar, APStar },
    angles: {
      trueDihedralDeg,
      trapVertexABD,
      trapSinglePerpAND,
      linePlaneAngleABH,
      linePlaneAngleACH,
      linePlaneAngleADH,
      angleRNC,
      angleANC,
      angleDNC,
      angleDBC,
      angleABC,
      angleNDB,
      elevDeg,
      maxElevDeg,
      angleHPEdge,
      angleAPEdge,
      dihedralDiffABD,
      dihedralDiffAND,
    },
    meta: {
      rEdge,
      rParam,
      pEdge,
      tStar,
      unboundedT,
      isFootOnSegment: projP.isFootOnSegment,
      projectionRegion,
      isSymmetric,
      isAtOptimal,
      isThreePerpActive,
      angleHPStarEdgeDot: angleHPStarEdge,
      angleAPStarEdgeDot: angleAPStarEdge,
      // Area of △ABC and △BCD (rigid invariant)
      areaABC: 0.5 * BC * hA,
      areaBCD: 0.5 * BC * baseX,
      // Volume of tetrahedron ABCD
      volumeABCD: (1 / 3) * (0.5 * BC * baseX) * AH,
    },
    curveSamples,
    steps: buildFoldStepDerivations({
      foldPhiDeg,
      hA,
      zN,
      baseX,
      baseZ,
      BC,
      AB,
      AC,
      NB,
      NC,
      AN,
      AH,
      BH,
      NH,
      NR,
      ND,
      R,
      trueDihedralDeg,
      trapVertexABD,
      trapSinglePerpAND,
      linePlaneAngleABH,
      angleDNC,
      angleDBC,
      angleABC,
      projectionRegion,
      pEdge,
      pParam,
      tStar,
      HP,
      AP,
      elevDeg,
      HPStar,
      APStar,
      maxElevDeg,
      isFootOnSegment: projP.isFootOnSegment,
      isSymmetric,
    }),
  };
}

function buildFoldStepDerivations(d) {
  const flatSteps = [
    {
      label: { zh: '摺痕長度 BC', en: 'Crease length BC' },
      expr: `BC = ${fmtNum(d.BC, 2)}`,
      note: { zh: '摺痕沿 z 軸固定不變', en: 'Crease stays fixed along the z-axis' },
    },
    {
      label: { zh: '垂足 N 分割', en: 'Perp. foot N on BC' },
      expr: `NB = ${fmtNum(d.NB, 2)},  NC = ${fmtNum(d.NC, 2)}`,
      note: { zh: 'AN ⊥ BC（真正垂足）', en: 'AN ⊥ BC (true perpendicular foot)' },
    },
    {
      label: { zh: '剛體斜邊 AB', en: 'Rigid slant edge AB' },
      expr: `AB = √(${fmtNum(d.hA, 2)}² + ${fmtNum(d.NB, 2)}²) = ${fmtNum(d.AB, 3)}`,
      note: { zh: '不論摺到幾度，AB 永遠不變！', en: 'AB never changes at any fold angle!' },
    },
    {
      label: { zh: '平面 △ABC 面積', en: 'Area of △ABC' },
      expr: `Area = ½ × ${fmtNum(d.BC, 2)} × ${fmtNum(d.hA, 2)} = ${fmtNum(0.5 * d.BC * d.hA, 2)}`,
      note: { zh: '摺紙屬於剛體變換，面積與邊長守恆', en: 'Folding is rigid — lengths and area are conserved' },
    },
  ];

  const foldSteps = [
    {
      label: { zh: '摺疊平面', en: 'Cross-section plane' },
      expr: `A ∈ plane z = ${fmtNum(d.zN, 2)}`,
      note: { zh: 'A 永遠繞住 N 畫圓弧', en: 'A orbits around N in a circular arc' },
    },
    {
      label: { zh: '目前摺角 φ', en: 'Current fold angle φ' },
      expr: `φ = ∠ANR = ${fmtDeg(d.trueDihedralDeg)}`,
      note:
        d.projectionRegion === 'outside-neg'
          ? { zh: '鈍角摺疊：A 飛到摺痕另一邊！', en: 'Obtuse fold: A leans past the crease!' }
          : d.projectionRegion === 'on-crease'
            ? { zh: '垂直狀態：A 剛好喺 N 正上方', en: 'Vertical wall: A sits right above N' }
            : d.projectionRegion === 'flat'
              ? { zh: '完全攤平：2D 紙卡狀態', en: 'Completely flat 2D net' }
              : { zh: '銳角摺疊：A 懸浮喺底面 +x 側', en: 'Acute fold: A hovers above +x side' },
    },
    {
      label: { zh: '垂直高度 AH', en: 'Vertical height AH' },
      expr: `AH = ${fmtNum(d.hA, 2)} sin ${fmtDeg(d.foldPhiDeg)} = ${fmtNum(d.AH, 2)}`,
      note: { zh: 'AH ⊥ 水平底面 BCD', en: 'AH ⊥ horizontal base BCD' },
    },
    {
      label: { zh: '水平位移 NH', en: 'Horizontal shift NH' },
      expr: `NH = |${fmtNum(d.hA, 2)} cos ${fmtDeg(d.foldPhiDeg)}| = ${fmtNum(d.NH, 2)}`,
      note: { zh: `H 坐標 = (${fmtNum(d.hA * Math.cos(d.foldPhiDeg * DEG2RAD), 2)}, 0, ${fmtNum(d.zN, 2)})`, en: `H = (${fmtNum(d.hA * Math.cos(d.foldPhiDeg * DEG2RAD), 2)}, 0, ${fmtNum(d.zN, 2)})` },
    },
  ];

  const projSteps = [
    {
      label: { zh: 'Step 1 · 搵垂足 H', en: 'Step 1 · Drop perp. to H' },
      expr: `AH = AN sin φ = ${fmtNum(d.AH, 2)}`,
      note: { zh: '垂直投影先有直角 ∠AHB = 90°', en: 'Vertical shadow creates ∠AHB = 90°' },
    },
    {
      label: { zh: 'Step 2 · 抽出 △AHB', en: 'Step 2 · Extract △AHB' },
      expr: `AB = ${fmtNum(d.AB, 3)},  BH = ${fmtNum(d.BH, 3)}`,
      note:
        d.projectionRegion === 'outside-neg'
          ? { zh: '小心！H 跌咗出底面外面，但 △AHB 依然成立！', en: 'Note: H lies outside the base, yet △AHB is still right-angled!' }
          : { zh: '由 3D 一秒還原做 2D 直角三角形', en: 'Instantly reduce 3D to a 2D right triangle' },
    },
    {
      label: { zh: 'Step 3 · 線面夾角', en: 'Step 3 · Line-plane angle' },
      expr: `∠ABH = sin⁻¹(AH / AB) = ${fmtDeg(d.linePlaneAngleABH)}`,
      note: { zh: `對比：線面角 ${fmtDeg(d.linePlaneAngleABH)} ≠ 兩平面角 ${fmtDeg(d.trueDihedralDeg)}`, en: `Compare: line-plane ${fmtDeg(d.linePlaneAngleABH)} ≠ dihedral ${fmtDeg(d.trueDihedralDeg)}` },
    },
  ];

  const dihedralSteps = [
    {
      label: { zh: '✓ 真夾角 ∠ANR', en: '✓ True dihedral ∠ANR' },
      expr: {
        zh: `∠ANR = ${fmtDeg(d.trueDihedralDeg)}  (AN ⊥ BC 且 RN ⊥ BC)`,
        en: `∠ANR = ${fmtDeg(d.trueDihedralDeg)}  (AN ⊥ BC & RN ⊥ BC)`,
      },
      note: { zh: '兩條線喺公共邊同一點 N 同時成 90°！', en: 'Both rays meet common edge BC at N at 90°!' },
    },
    {
      label: { zh: '✗ 陷阱 ∠ABD', en: '✗ Trap ∠ABD' },
      expr: {
        zh: `∠ABD = ${fmtDeg(d.trapVertexABD)}  (差 ${fmtDeg(Math.abs(d.trapVertexABD - d.trueDihedralDeg))})`,
        en: `∠ABD = ${fmtDeg(d.trapVertexABD)}  (off by ${fmtDeg(Math.abs(d.trapVertexABD - d.trueDihedralDeg))})`,
      },
      note: {
        zh: `∠ABC=${fmtDeg(d.angleABC)}, ∠DBC=${fmtDeg(d.angleDBC)}，兩條都唔垂直 BC`,
        en: `∠ABC=${fmtDeg(d.angleABC)}, ∠DBC=${fmtDeg(d.angleDBC)} — neither is ⊥ BC`,
      },
    },
    {
      label: { zh: '⚠ 單直角 ∠AND', en: '⚠ Single-perp ∠AND' },
      expr: {
        zh: `∠AND = ${fmtDeg(d.trapSinglePerpAND)}  (差 ${fmtDeg(Math.abs(d.trapSinglePerpAND - d.trueDihedralDeg))})`,
        en: `∠AND = ${fmtDeg(d.trapSinglePerpAND)}  (off by ${fmtDeg(Math.abs(d.trapSinglePerpAND - d.trueDihedralDeg))})`,
      },
      note: d.isSymmetric
        ? { zh: '只係湊巧對稱 (zN = zD) 先重合，一般情況唔啱！', en: 'Matches ONLY by coincidence when zN = zD!' }
        : { zh: `AN ⊥ BC，但 ∠DNC = ${fmtDeg(d.angleDNC)} ≠ 90°！`, en: `AN ⊥ BC, but ∠DNC = ${fmtDeg(d.angleDNC)} ≠ 90°!` },
    },
  ];

  const movingSteps = [
    {
      label: { zh: `動點 P ∈ ${d.pEdge}`, en: `Moving point P ∈ ${d.pEdge}` },
      expr: `t = ${fmtFix(d.pParam, 2)}  ⇒  HP = ${fmtNum(d.HP, 2)},  AP = ${fmtNum(d.AP, 2)}`,
      note: { zh: 'AH 固定不變，HP 越短 ⇒ 仰角越高', en: 'AH is constant: shorter HP ⇒ steeper elevation' },
    },
    {
      label: { zh: '目前仰角 ∠APH', en: 'Current elevation ∠APH' },
      expr: `θ(t) = tan⁻¹(AH / HP) = ${fmtDeg(d.elevDeg)}`,
      note: { zh: `距最大值差 ${fmtDeg(Math.max(0, d.maxElevDeg - d.elevDeg))}`, en: `${fmtDeg(Math.max(0, d.maxElevDeg - d.elevDeg))} below maximum` },
    },
    {
      label: { zh: '★ 最優垂足 P*', en: '★ Optimal foot P*' },
      expr: `t* = ${fmtFix(d.tStar, 2)}  ⇒  max θ = ${fmtDeg(d.maxElevDeg)},  min AP = ${fmtNum(d.APStar, 2)}`,
      note: d.isFootOnSegment
        ? { zh: '三垂線定理：HP* ⊥ 邊 ⇒ AP* ⊥ 邊！', en: 'Three-Perpendiculars: HP* ⊥ edge ⇒ AP* ⊥ edge!' }
        : { zh: '垂足跌出線段外，極值鎖定於最近端點', en: 'Foot lies outside segment — clamped to nearest endpoint' },
    },
  ];

  return { flat: flatSteps, fold: foldSteps, proj: projSteps, dihedral: dihedralSteps, moving: movingSteps };
}

/**
 * Station 6A: Right Square Pyramid V-ABCD
 * Base ABCD centered at origin O = (0,0,0), side length a, height h.
 * Compares face-base dihedral angle ∠VMO (M = midpoint of BC) vs slant-edge angle ∠VBO.
 */
export function solveSquarePyramid(rawParams = {}) {
  const baseSide = clamp(Number(rawParams.baseSide ?? 6.0), 3.0, 10.0);
  const height = clamp(Number(rawParams.height ?? 5.0), 2.0, 10.0);
  const half = baseSide / 2;

  const O = vec3(0, 0, 0);
  const V = vec3(0, height, 0);
  const A = vec3(-half, 0, -half);
  const B = vec3(half, 0, half);
  const C = vec3(half, 0, -half);
  const D = vec3(-half, 0, half);
  const M = vec3(half, 0, 0); // Midpoint of BC

  const OM = half;
  const OB = Math.sqrt(2) * half;
  const VM = Math.hypot(height, OM);
  const VB = Math.hypot(height, OB);

  const angleVMO = Math.atan2(height, OM) * RAD2DEG;
  const angleVBO = Math.atan2(height, OB) * RAD2DEG;

  return {
    subtype: 'pyramid',
    params: { baseSide, height },
    points: { O, V, A, B, C, D, M },
    lengths: { baseSide, height, OM, OB, VM, VB },
    angles: { trueFaceAngle: angleVMO, trapEdgeAngle: angleVBO, diffDeg: angleVMO - angleVBO },
    steps: [
      {
        label: { zh: '底面垂足 O', en: 'Apex projection O' },
        expr: `OM = a/2 = ${fmtNum(OM, 2)},  OB = a√2/2 = ${fmtNum(OB, 2)}`,
        note: { zh: '留意 OB = √2 · OM（斜角投影更長！）', en: 'Note OB = √2 · OM (corner diagonal is longer!)' },
      },
      {
        label: { zh: '✓ 側面與底面夾角', en: '✓ Face–base angle' },
        expr: `∠VMO = tan⁻¹(${fmtNum(height, 2)} / ${fmtNum(OM, 2)}) = ${fmtDeg(angleVMO)}`,
        note: { zh: 'VM ⊥ BC 且 OM ⊥ BC（真正垂足 M！）', en: 'VM ⊥ BC and OM ⊥ BC at midpoint M!' },
      },
      {
        label: { zh: '✗ 側稜與底面夾角', en: '✗ Slant-edge angle' },
        expr: `∠VBO = tan⁻¹(${fmtNum(height, 2)} / ${fmtNum(OB, 2)}) = ${fmtDeg(angleVBO)}`,
        note: { zh: `永遠細過面角（細 ${fmtDeg(angleVMO - angleVBO)}），唔好混淆！`, en: `Always smaller than face angle by ${fmtDeg(angleVMO - angleVBO)}!` },
      },
    ],
  };
}

/**
 * Station 6B: Cuboid Body Diagonal ABCDEFGH
 * A=(0,0,0), B=(l,0,0), C=(l,0,w), D=(0,0,w), E=(0,h,0), F=(l,h,0), G=(l,h,w), H=(0,h,w).
 * Centers cuboid around origin visually inside renderer using offset, while SSOT keeps clean A=(0,0,0).
 */
export function solveCuboidDiagonal(rawParams = {}) {
  const length = clamp(Number(rawParams.length ?? 8.0), 3.0, 12.0);
  const width = clamp(Number(rawParams.width ?? 6.0), 3.0, 10.0);
  const height = clamp(Number(rawParams.height ?? 5.0), 2.0, 9.0);

  const A = vec3(0, 0, 0);
  const B = vec3(length, 0, 0);
  const C = vec3(length, 0, width);
  const D = vec3(0, 0, width);
  const E = vec3(0, height, 0);
  const F = vec3(length, height, 0);
  const G = vec3(length, height, width);
  const H = vec3(0, height, width);

  const AC = Math.hypot(length, width);
  const AF = Math.hypot(length, height);
  const AG = Math.sqrt(length * length + width * width + height * height);

  const angleGAC = Math.atan2(height, AC) * RAD2DEG;
  const angleGAF = Math.atan2(width, AF) * RAD2DEG;

  return {
    subtype: 'cuboid',
    params: { length, width, height },
    points: { A, B, C, D, E, F, G, H },
    lengths: { length, width, height, AC, AF, AG },
    angles: { baseAngleGAC: angleGAC, faceAngleGAF: angleGAF },
    steps: [
      {
        label: { zh: 'Step 1 · 底面對角線', en: 'Step 1 · Base diagonal' },
        expr: `AC = √(${fmtNum(length, 1)}² + ${fmtNum(width, 1)}²) = ${fmtNum(AC, 2)}`,
        note: { zh: 'G 垂直投影到 C ⇒ AC 係投影', en: 'G projects straight down to C ⇒ AC is shadow' },
      },
      {
        label: { zh: 'Step 2 · 體對角線 AG', en: 'Step 2 · Body diagonal AG' },
        expr: `AG = √(${fmtNum(length, 1)}² + ${fmtNum(width, 1)}² + ${fmtNum(height, 1)}²) = ${fmtNum(AG, 2)}`,
        note: { zh: '抽出直角三角形 △ACG（∠ACG = 90°）', en: 'Extract right triangle △ACG (∠ACG = 90°)' },
      },
      {
        label: { zh: 'Step 3 · 體對角線傾角', en: 'Step 3 · Line–base angle' },
        expr: `∠GAC = tan⁻¹(${fmtNum(height, 1)} / ${fmtNum(AC, 2)}) = ${fmtDeg(angleGAC)}`,
        note: { zh: `另：對側面 ABFE 夾角 ∠GAF = ${fmtDeg(angleGAF)}`, en: `Side-face angle ∠GAF = ${fmtDeg(angleGAF)}` },
      },
    ],
  };
}

/**
 * Station 6C: Inclined Slope — Line of Greatest Slope AF vs Oblique Path AP(t)
 * Bottom horizontal edge AD along Z (width W).
 * Top horizontal edge FE at (runLen, H, z) where H = runLen * tan(slopeDeg).
 * Ground projection of FE is BC at (runLen, 0, z).
 * P(t) slides along FE: t = 0 => P = F (steepest!), t > 0 => oblique path AP.
 */
export function solveInclinedSlope(rawParams = {}) {
  const slopeDeg = clamp(Number(rawParams.slopeDeg ?? 30), 10, 60);
  const runLen = clamp(Number(rawParams.runLen ?? 8.0), 4.0, 12.0);
  const slopeWidth = clamp(Number(rawParams.slopeWidth ?? 7.0), 4.0, 10.0);
  const slopeT = clamp(Number(rawParams.slopeT ?? 0.55), 0, 1);

  const H = runLen * Math.tan(slopeDeg * DEG2RAD);
  const A = vec3(0, 0, 0);
  const D = vec3(0, 0, slopeWidth);
  const B = vec3(runLen, 0, 0);
  const C = vec3(runLen, 0, slopeWidth);
  const F = vec3(runLen, H, 0);
  const E = vec3(runLen, H, slopeWidth);

  const P = lerpVec(F, E, slopeT);
  const Q = vec3(runLen, 0, P.z);

  const AF = dist(A, F);
  const AQ = dist(A, Q);
  const AP = dist(A, P);
  const maxSlopeDeg = Math.atan2(H, runLen) * RAD2DEG;
  const walkAnglePAQ = Math.atan2(H, AQ) * RAD2DEG;
  const deviationBeta = Math.atan2(P.z, runLen) * RAD2DEG;
  // Verify identity: tan(∠PAQ) = tan(α_max) * cos(β_horiz)
  const identityDiff = Math.abs(
    Math.tan(walkAnglePAQ * DEG2RAD) - Math.tan(maxSlopeDeg * DEG2RAD) * Math.cos(deviationBeta * DEG2RAD)
  );

  const curveSamples = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const z = t * slopeWidth;
    const aq = Math.hypot(runLen, z);
    curveSamples.push({ t, angleDeg: Math.atan2(H, aq) * RAD2DEG });
  }

  return {
    subtype: 'slope',
    params: { slopeDeg, runLen, slopeWidth, slopeT },
    points: { A, B, C, D, E, F, P, Q },
    lengths: { H, runLen, slopeWidth, AF, AQ, AP },
    angles: { maxSlopeDeg, walkAnglePAQ, deviationBeta, dropDeg: maxSlopeDeg - walkAnglePAQ },
    meta: { identityDiff },
    curveSamples,
    steps: [
      {
        label: { zh: '★ 最大斜率線 AF', en: '★ Greatest slope line AF' },
        expr: `∠FAB = ${fmtDeg(maxSlopeDeg)}  (H = ${fmtNum(H, 2)}, run = ${fmtNum(runLen, 1)})`,
        note: { zh: '垂直等高線直衝上去 ⇒ 路徑最短、斜度最大！', en: 'Perpendicular to contours ⇒ shortest run, steepest angle!' },
      },
      {
        label: { zh: '斜走路線 AP', en: 'Oblique path AP' },
        expr: `β = ${fmtDeg(deviationBeta)}  ⇒  AQ = ${fmtNum(AQ, 2)} (> ${fmtNum(runLen, 1)})`,
        note: { zh: '行斜咗令水平投影 AQ 拉長咗', en: 'Walking diagonally lengthens horizontal run AQ' },
      },
      {
        label: { zh: '實際行山傾角 ∠PAQ', en: 'Actual elevation ∠PAQ' },
        expr: `tan ∠PAQ = tan ${fmtDeg(maxSlopeDeg)} · cos ${fmtDeg(deviationBeta)}  ⇒  ${fmtDeg(walkAnglePAQ)}`,
        note: { zh: `比最大斜率細 ${fmtDeg(maxSlopeDeg - walkAnglePAQ)}！`, en: `${fmtDeg(maxSlopeDeg - walkAnglePAQ)} gentler than max slope!` },
      },
    ],
  };
}
