/**
 * Uni+ 3D 三角宇宙 — Synced Equal-Aspect 2D Cutaway PiP Renderer
 * Strictly guarantees sx === sy on all geometric cutaway figures (AGENTS.md).
 */

import { fmtDeg, fmtNum } from './trigEngine.js';
import { tUi } from './i18n.js';

export class Cutaway2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lastScale = { sx: 1, sy: 1 };
  }

  _prep() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(180, Math.round(rect.width || 320));
    const h = Math.max(140, Math.round(rect.height || 200));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Subtle chalkboard-slate card backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#14110c');
    bg.addColorStop(1, '#0d0b08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    return { ctx, w, h };
  }

  _makeEqualMapper(xs, ys, box) {
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(0.1, maxX - minX);
    const spanY = Math.max(0.1, maxY - minY);
    const s = Math.min((box.w - box.pad * 2) / spanX, (box.h - box.pad * 2) / spanY);
    // Strict equal aspect ratio sx === sy!
    const sx = s;
    const sy = s;
    this.lastScale = { sx, sy };
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const px = (x) => box.x + box.w / 2 + (x - cx) * sx;
    const py = (y) => box.y + box.h / 2 - (y - cy) * sy;
    return { px, py, sx, sy };
  }

  _drawRightMark(ctx, vx, vy, ux, uy, wx, wy, size = 10, color = '#4ae39e') {
    const ul = Math.hypot(ux, uy) || 1;
    const wl = Math.hypot(wx, wy) || 1;
    const e1x = (ux / ul) * size;
    const e1y = (uy / ul) * size;
    const e2x = (wx / wl) * size;
    const e2y = (wy / wl) * size;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(vx + e1x, vy + e1y);
    ctx.lineTo(vx + e1x + e2x, vy + e1y + e2y);
    ctx.lineTo(vx + e2x, vy + e2y);
    ctx.stroke();
    ctx.restore();
  }

  _drawLabel(ctx, text, x, y, color = '#f6e7cc', align = 'center', size = 11) {
    ctx.save();
    ctx.font = `600 ${size}px "PingFang HK", "Noto Sans TC", system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  _drawHeader(ctx, title) {
    ctx.save();
    ctx.font = '600 11px "PingFang HK", "Noto Sans TC", system-ui, sans-serif';
    ctx.fillStyle = '#ffd58a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 10, 8);
    ctx.restore();
  }

  renderFolding(solved, station, lang) {
    const { ctx, w, h } = this._prep();

    if (station === 0) {
      // 2D Flat Net of △ABC and △BCD (exact coordinates x, z)
      const { A_flat, B, C, D, N } = solved.points;
      const box = { x: 0, y: 20, w, h: h - 22, pad: 24 };
      const map = this._makeEqualMapper([A_flat.x, B.x, C.x, D.x], [B.z, C.z, D.z, A_flat.z], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS0'));

      // △ABC fill
      ctx.fillStyle = 'rgba(255, 213, 138, 0.22)';
      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(map.px(A_flat.x), map.py(A_flat.z));
      ctx.lineTo(map.px(B.x), map.py(B.z));
      ctx.lineTo(map.px(C.x), map.py(C.z));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // △BCD fill
      ctx.fillStyle = 'rgba(130, 185, 255, 0.20)';
      ctx.strokeStyle = '#8cc2ff';
      ctx.beginPath();
      ctx.moveTo(map.px(B.x), map.py(B.z));
      ctx.lineTo(map.px(D.x), map.py(D.z));
      ctx.lineTo(map.px(C.x), map.py(C.z));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // AN altitude
      ctx.strokeStyle = '#4ae39e';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(map.px(A_flat.x), map.py(A_flat.z));
      ctx.lineTo(map.px(N.x), map.py(N.z));
      ctx.stroke();
      ctx.setLineDash([]);
      this._drawRightMark(
        ctx,
        map.px(N.x), map.py(N.z),
        map.px(A_flat.x) - map.px(N.x), map.py(A_flat.z) - map.py(N.z),
        map.px(C.x) - map.px(N.x), map.py(C.z) - map.py(N.z),
        9
      );

      this._drawLabel(ctx, 'A', map.px(A_flat.x) - 10, map.py(A_flat.z), '#ffd58a');
      this._drawLabel(ctx, 'B', map.px(B.x), map.py(B.z) + 12, '#9cc9ff');
      this._drawLabel(ctx, 'C', map.px(C.x), map.py(C.z) - 12, '#9cc9ff');
      this._drawLabel(ctx, 'D', map.px(D.x) + 10, map.py(D.z), '#9cc9ff');
      this._drawLabel(ctx, 'N', map.px(N.x) + 11, map.py(N.z) - 2, '#4ae39e');
      this._drawLabel(ctx, `AN=${fmtNum(solved.lengths.AN, 1)}`, (map.px(A_flat.x) + map.px(N.x)) / 2, map.py(N.z) - 10, '#4ae39e', 'center', 10);
      this._drawLabel(ctx, `AB=${fmtNum(solved.lengths.AB, 1)}`, (map.px(A_flat.x) + map.px(B.x)) / 2 - 14, (map.py(A_flat.z) + map.py(B.z)) / 2 + 8, '#ffd58a', 'center', 10);
      return;
    }

    if (station === 1) {
      // Cross-section z = zN circular fold arc
      const r = solved.params.hA;
      const phi = (solved.params.foldPhiDeg * Math.PI) / 180;
      const ax = r * Math.cos(phi);
      const ay = r * Math.sin(phi);
      const box = { x: 0, y: 22, w, h: h - 24, pad: 24 };
      const map = this._makeEqualMapper([-r - 0.5, r + 1.0], [-0.4, r + 0.6], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS1'));

      // Ground line
      ctx.strokeStyle = '#8cc2ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(map.px(-r - 0.3), map.py(0));
      ctx.lineTo(map.px(r + 0.7), map.py(0));
      ctx.stroke();

      // Semicircle arc
      ctx.strokeStyle = 'rgba(255, 213, 138, 0.38)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(map.px(0), map.py(0), r * map.sx, Math.PI, 0, false);
      ctx.stroke();
      ctx.setLineDash([]);

      // Triangle △ANH
      ctx.fillStyle = 'rgba(92, 225, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(ax), map.py(ay));
      ctx.lineTo(map.px(ax), map.py(0));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(ax), map.py(ay));
      ctx.stroke();

      if (ay > 0.25) {
        ctx.strokeStyle = '#76e8ff';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(map.px(ax), map.py(ay));
        ctx.lineTo(map.px(ax), map.py(0));
        ctx.stroke();
        ctx.setLineDash([]);
        this._drawRightMark(ctx, map.px(ax), map.py(0), 0, -1, -Math.sign(ax || 1), 0, 8, '#76e8ff');
      }

      // Angle arc φ at N
      ctx.strokeStyle = '#4ae39e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(map.px(0), map.py(0), 20, -phi, 0, false);
      ctx.stroke();

      this._drawLabel(ctx, 'A', map.px(ax), map.py(ay) - 11, '#ffd58a');
      this._drawLabel(ctx, 'N', map.px(0), map.py(0) + 12, '#4ae39e');
      if (Math.abs(ax) > 0.4) this._drawLabel(ctx, 'H', map.px(ax), map.py(0) + 12, '#76e8ff');
      const phiLblX = solved.params.foldPhiDeg < 75 ? map.px(0) - 8 : map.px(0) + 26;
      const phiLblAlign = solved.params.foldPhiDeg < 75 ? 'right' : 'left';
      this._drawLabel(ctx, `φ=${fmtDeg(solved.params.foldPhiDeg)}`, phiLblX, map.py(0) - 18, '#4ae39e', phiLblAlign, 10);
      this._drawLabel(ctx, `AH=${fmtNum(ay, 2)}`, map.px(ax) + (ax >= 0 ? 7 : -7), map.py(ay * 0.52), '#76e8ff', ax >= 0 ? 'left' : 'right', 10);
      return;
    }

    if (station === 2) {
      // Extracted right triangle △AHB
      const { AH, BH, AB } = solved.lengths;
      const box = { x: 0, y: 24, w, h: h - 26, pad: 26 };
      const map = this._makeEqualMapper([0, Math.max(BH, 2)], [0, Math.max(AH, 2)], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS2'));

      ctx.fillStyle = 'rgba(92, 225, 255, 0.18)';
      ctx.strokeStyle = '#76e8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(BH), map.py(0));
      ctx.lineTo(map.px(BH), map.py(AH));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlight hypotenuse AB in gold
      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(BH), map.py(AH));
      ctx.stroke();

      this._drawRightMark(ctx, map.px(BH), map.py(0), -1, 0, 0, -1, 10, '#76e8ff');
      const ang = (solved.angles.linePlaneAngleABH * Math.PI) / 180;
      ctx.strokeStyle = '#76e8ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(map.px(0), map.py(0), 22, -ang, 0, false);
      ctx.stroke();

      this._drawLabel(ctx, 'B', map.px(0) - 10, map.py(0) + 2, '#9cc9ff');
      this._drawLabel(ctx, 'H', map.px(BH) + 10, map.py(0) + 2, '#76e8ff');
      this._drawLabel(ctx, 'A', map.px(BH) + 8, map.py(AH) - 8, '#ffd58a');
      this._drawLabel(ctx, `AB=${fmtNum(AB, 1)}`, map.px(BH * 0.45) - 14, map.py(AH * 0.56), '#ffd58a', 'right', 10);
      this._drawLabel(ctx, `AH=${fmtNum(AH, 2)}`, map.px(BH) + 8, map.py(AH * 0.5), '#76e8ff', 'left', 10);
      this._drawLabel(ctx, fmtDeg(solved.angles.linePlaneAngleABH), map.px(0) + 34, map.py(0) - 11, '#76e8ff', 'left', 10);
      return;
    }

    if (station === 3) {
      // Equal-aspect bar & △ANR cutaway comparing True ∠ANR vs Traps ∠ABD & ∠AND
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS3'));
      const rows = [
        { label: tUi(lang, 'labelTrueDihedral'), val: solved.angles.trueDihedralDeg, col: '#4ae39e' },
        { label: tUi(lang, 'labelTrapABD'), val: solved.angles.trapVertexABD, col: '#ff7070' },
        { label: tUi(lang, 'labelTrapAND'), val: solved.angles.trapSinglePerpAND, col: '#f7b84b' },
      ];
      const barX = 12;
      const barW = w - 24;
      let y = 34;
      for (const r of rows) {
        this._drawLabel(ctx, r.label, barX, y, r.col, 'left', 11);
        this._drawLabel(ctx, fmtDeg(r.val), w - 12, y, r.col, 'right', 11);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(barX, y + 9, barW, 8);
        ctx.fillStyle = r.col;
        ctx.fillRect(barX, y + 9, Math.max(4, (r.val / 180) * barW), 8);
        y += 32;
      }

      // Small equal-aspect triangle indicator for true φ at bottom
      const r = 36;
      const cx = w * 0.28;
      const cy = h - 18;
      const phi = (solved.angles.trueDihedralDeg * Math.PI) / 180;
      ctx.strokeStyle = '#8cc2ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 32, cy);
      ctx.lineTo(cx + 46, cy);
      ctx.stroke();
      ctx.strokeStyle = '#4ae39e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r * Math.cos(phi), cy - r * Math.sin(phi));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 16, -phi, 0, false);
      ctx.stroke();
      this.lastScale = { sx: 1, sy: 1 };
      this._drawLabel(ctx, `N: AN⊥BC & RN⊥BC`, w * 0.56, h - 22, '#4ae39e', 'left', 10);
      return;
    }

    if (station === 4) {
      // Split: Top = Equal-aspect △AHP, Bottom = θ(t) curve with P* peak beacon
      const topH = Math.round(h * 0.55);
      const { AH, HP } = solved.lengths;
      const box = { x: 0, y: 20, w, h: topH - 20, pad: 16 };
      const map = this._makeEqualMapper([0, Math.max(HP, 3.5)], [0, Math.max(AH, 2.5)], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS4'));

      ctx.fillStyle = 'rgba(255, 213, 138, 0.16)';
      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(HP), map.py(0));
      ctx.lineTo(map.px(0), map.py(AH));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this._drawRightMark(ctx, map.px(0), map.py(0), 1, 0, 0, -1, 8, '#76e8ff');
      this._drawLabel(ctx, 'H', map.px(0) - 9, map.py(0), '#76e8ff', 'center', 10);
      this._drawLabel(ctx, 'A', map.px(0) - 9, map.py(AH), '#ffd58a', 'center', 10);
      this._drawLabel(ctx, `P  ${fmtDeg(solved.angles.elevDeg)}`, map.px(HP) + 6, map.py(0) - 6, '#ffd58a', 'left', 10);

      // Bottom θ(t) curve chart
      const cx0 = 32;
      const cx1 = w - 14;
      const cy0 = topH + 14;
      const cy1 = h - 18;
      ctx.strokeStyle = 'rgba(255, 213, 138, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0, cy1);
      ctx.lineTo(cx1, cy1);
      ctx.stroke();

      const maxY = Math.max(90, solved.angles.maxElevDeg + 4);
      const tx = (t) => cx0 + t * (cx1 - cx0);
      const ty = (deg) => cy1 - (deg / maxY) * (cy1 - cy0);

      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      solved.curveSamples.forEach((s, i) => {
        if (i === 0) ctx.moveTo(tx(s.t), ty(s.elevDeg));
        else ctx.lineTo(tx(s.t), ty(s.elevDeg));
      });
      ctx.stroke();

      // Optimal P* marker
      ctx.fillStyle = '#4ae39e';
      ctx.beginPath();
      ctx.arc(tx(solved.meta.tStar), ty(solved.angles.maxElevDeg), 4.5, 0, Math.PI * 2);
      ctx.fill();
      this._drawLabel(
        ctx,
        `${tUi(lang, 'cutawayPeakLbl')} ${fmtDeg(solved.angles.maxElevDeg)}`,
        Math.min(cx1 - 38, Math.max(cx0 + 38, tx(solved.meta.tStar))),
        Math.max(cy0 + 8, ty(solved.angles.maxElevDeg) - 10),
        '#4ae39e',
        'center',
        9.5
      );

      // Live P(t) dot
      ctx.fillStyle = '#ffd58a';
      ctx.strokeStyle = '#0c0a08';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx(solved.params.pParam), ty(solved.angles.elevDeg), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this._drawLabel(ctx, 't=0', cx0, cy1 + 9, '#b9a88c', 'center', 9);
      this._drawLabel(ctx, 't=1', cx1 - 6, cy1 + 9, '#b9a88c', 'center', 9);
    }
  }

  renderSolid(solved, lang) {
    const { ctx, w, h } = this._prep();

    if (solved.subtype === 'pyramid') {
      const { OM, OB, height } = solved.lengths;
      const box = { x: 0, y: 24, w, h: h - 26, pad: 24 };
      const map = this._makeEqualMapper([0, OB * 1.28], [0, height], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS5Pyr'));

      // Outer △VBO (coral red)
      ctx.fillStyle = 'rgba(255, 112, 112, 0.14)';
      ctx.strokeStyle = '#ff7070';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(OB), map.py(0));
      ctx.lineTo(map.px(0), map.py(height));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner △VMO (emerald)
      ctx.fillStyle = 'rgba(74, 227, 158, 0.22)';
      ctx.strokeStyle = '#4ae39e';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(OM), map.py(0));
      ctx.lineTo(map.px(0), map.py(height));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      this._drawRightMark(ctx, map.px(0), map.py(0), 1, 0, 0, -1, 9, '#4ae39e');
      this._drawLabel(ctx, 'O', map.px(0) - 9, map.py(0), '#76e8ff', 'center', 10);
      this._drawLabel(ctx, 'V', map.px(0) - 9, map.py(height), '#ffd58a', 'center', 10);
      this._drawLabel(ctx, `M ${fmtDeg(solved.angles.trueFaceAngle)}`, map.px(OM) + 4, map.py(0) + 12, '#4ae39e', 'right', 10);
      this._drawLabel(ctx, `B ${fmtDeg(solved.angles.trapEdgeAngle)}`, map.px(OB) + 6, map.py(0) + 12, '#ff7070', 'left', 10);
    } else if (solved.subtype === 'cuboid') {
      const { AC, height, AG } = solved.lengths;
      const box = { x: 0, y: 24, w, h: h - 26, pad: 24 };
      const map = this._makeEqualMapper([0, AC], [0, height], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS5Cub'));

      ctx.fillStyle = 'rgba(92, 225, 255, 0.16)';
      ctx.strokeStyle = '#76e8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(AC), map.py(0));
      ctx.lineTo(map.px(AC), map.py(height));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(AC), map.py(height));
      ctx.stroke();

      this._drawRightMark(ctx, map.px(AC), map.py(0), -1, 0, 0, -1, 10, '#4ae39e');
      this._drawLabel(ctx, 'A', map.px(0) - 9, map.py(0), '#ffd58a', 'center', 10);
      this._drawLabel(ctx, 'C', map.px(AC) + 9, map.py(0), '#76e8ff', 'center', 10);
      this._drawLabel(ctx, 'G', map.px(AC) + 9, map.py(height), '#ffd58a', 'center', 10);
      this._drawLabel(ctx, `AG=${fmtNum(AG, 2)}`, map.px(AC * 0.45) - 6, map.py(height * 0.56), '#ffd58a', 'right', 10);
      this._drawLabel(ctx, `AC=${fmtNum(AC, 1)}`, map.px(AC * 0.5), map.py(0) + 12, '#76e8ff', 'center', 10);
      this._drawLabel(ctx, fmtDeg(solved.angles.baseAngleGAC), map.px(0) + 34, map.py(0) - 10, '#ffd58a', 'left', 10);
    } else if (solved.subtype === 'slope') {
      const { runLen, AQ, H } = solved.lengths;
      const box = { x: 0, y: 24, w, h: h - 26, pad: 24 };
      const map = this._makeEqualMapper([0, Math.max(runLen, AQ)], [0, H], box);
      this._drawHeader(ctx, tUi(lang, 'cutawayTitleS5Slope'));

      // Oblique path △APQ (gold)
      ctx.fillStyle = 'rgba(255, 213, 138, 0.14)';
      ctx.strokeStyle = '#ffd58a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(AQ), map.py(0));
      ctx.lineTo(map.px(AQ), map.py(H));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Max slope △AFB (emerald)
      ctx.fillStyle = 'rgba(74, 227, 158, 0.18)';
      ctx.strokeStyle = '#4ae39e';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(map.px(0), map.py(0));
      ctx.lineTo(map.px(runLen), map.py(0));
      ctx.lineTo(map.px(runLen), map.py(H));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      this._drawLabel(ctx, 'A', map.px(0) - 9, map.py(0), '#ffd58a', 'center', 10);
      this._drawLabel(ctx, `${tUi(lang, 'cutawayMaxSlopeLbl')} ${fmtDeg(solved.angles.maxSlopeDeg)}`, map.px(runLen), map.py(H) - 10, '#4ae39e', 'right', 9.5);
      this._drawLabel(ctx, `${tUi(lang, 'cutawayWalkLbl')} ${fmtDeg(solved.angles.walkAnglePAQ)}`, map.px(AQ), map.py(0) + 12, '#ffd58a', 'right', 9.5);
    }
  }
}
