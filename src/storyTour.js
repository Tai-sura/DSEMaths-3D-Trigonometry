/**
 * Uni+ 3D 三角宇宙 — 6-Station Continuous One-Take Story Tour Timeline
 * Runs strictly on monotonic performance.now() time (never clamped dt).
 * Exports structured bilingual narration script manifest for Stage 4 TTS sign-off.
 * No paid TTS MP3 files are synthesized in this prototype phase.
 */

export const TOUR_BEATS = Object.freeze([
  // Station 1 — Flat 2D Paper Card
  {
    id: 'b0-1', station: 0, dur: 4.6, mascot: 'idle', cam: 'iso',
    from: { foldPhi: 180, pParam: 0.35, zN: -1.5, pEdge: 'BD' },
    to: { foldPhi: 180 },
    sub: {
      zh: '歡迎嚟到 Uni+ 3D 三角宇宙！一切由一張完全攤平嘅 2D 紙卡開始。',
      en: 'Welcome to Uni+ 3D Trig Universe! Everything begins with one flat 2D paper card.',
    },
  },
  {
    id: 'b0-2', station: 0, dur: 4.8, mascot: 'think', cam: 'top',
    from: { foldPhi: 180 },
    to: { foldPhi: 180 },
    sub: {
      zh: '先鎖實剛體邊長：摺痕 BC = 8，垂足 N 使 AN ⊥ BC，AB = 6.5 永遠唔變！',
      en: 'Lock rigid lengths first: crease BC = 8, AN ⊥ BC at N, and AB = 6.5 stays fixed forever!',
    },
  },
  {
    id: 'b0-3', station: 0, dur: 4.2, mascot: 'fly', cam: 'iso',
    from: { foldPhi: 180 },
    to: { foldPhi: 165 },
    sub: {
      zh: '而家捉實頂點 A，沿住金色摺痕 BC 慢慢摺入立體空間！',
      en: 'Now lift vertex A gently along the golden crease BC into 3D space!',
    },
  },

  // Station 2 — Folding into 3D
  {
    id: 'b1-1', station: 1, dur: 5.2, mascot: 'happy', cam: 'iso',
    from: { foldPhi: 165 },
    to: { foldPhi: 90 },
    sub: {
      zh: '睇住條虛線軌跡：A 永遠繞住 N 畫圓弧，到 90° 正好企喺摺痕正上方！',
      en: 'Watch the dashed trail: A sweeps a circular arc around N, standing right above BC at 90°!',
    },
  },
  {
    id: 'b1-2', station: 1, dur: 5.0, mascot: 'fly', cam: 'crease',
    from: { foldPhi: 90 },
    to: { foldPhi: 60 },
    sub: {
      zh: '轉去沿摺痕視角睇：3D 複雜立體，其實只係平面 z = zN 入面一個直角三角形！',
      en: 'Look straight down the crease: the 3D fold reduces to one right triangle in plane z = zN!',
    },
  },
  {
    id: 'b1-3', station: 1, dur: 4.6, mascot: 'idle', cam: 'iso',
    from: { foldPhi: 60 },
    to: { foldPhi: 60 },
    sub: {
      zh: '高度 AH = 6 sin φ ≈ 5.20，水平位移 NH = 6 cos φ = 3.00，全部一秒讀晒。',
      en: 'Height AH = 6 sin φ ≈ 5.20 and horizontal shift NH = 6 cos φ = 3.00 update instantly.',
    },
  },

  // Station 3 — Sunlight Projection
  {
    id: 'b2-1', station: 2, dur: 4.8, mascot: 'happy', cam: 'iso',
    showSunRays: true,
    from: { foldPhi: 60 },
    to: { foldPhi: 60 },
    sub: {
      zh: '開燈！垂直陽光由頂照落，A 嘅影子就係垂足 H，BH 就係 AB 嘅投影。',
      en: 'Lights on! Vertical sunlight casts A straight down to foot H; BH is the shadow of AB.',
    },
  },
  {
    id: 'b2-2', station: 2, dur: 5.0, mascot: 'think', cam: 'iso',
    showSunRays: true,
    from: { foldPhi: 60 },
    to: { foldPhi: 60 },
    sub: {
      zh: '線面夾角唔係 60°，而係直角 △AHB 入面嘅 ∠ABH = sin⁻¹(AH / AB) ≈ 53.1°！',
      en: 'Line-plane angle is NOT 60° — in right △AHB, ∠ABH = sin⁻¹(AH / AB) ≈ 53.1°!',
    },
  },
  {
    id: 'b2-3', station: 2, dur: 5.2, mascot: 'warn', cam: 'iso',
    showSunRays: true,
    from: { foldPhi: 60 },
    to: { foldPhi: 125 },
    sub: {
      zh: '大伏位預警：鈍角摺到 125°，影子 H 會跌出底面外，但線面角 ∠ABH 依然係銳角 49.1°！',
      en: 'Big trap alert! At obtuse 125°, foot H drops outside the base, yet ∠ABH stays acute 49.1°!',
    },
  },

  // Station 4 — Dihedral Angle Trap Buster
  {
    id: 'b3-1', station: 3, dur: 5.0, mascot: 'warn', cam: 'iso',
    showTrap: true,
    from: { foldPhi: 125, zN: -1.5 },
    to: { foldPhi: 60, zN: -1.5 },
    sub: {
      zh: '乙部頭號失分陷阱！睇紅色角 ∠ABD — 兩條邊都冇垂直 BC，絕對唔係兩平面夾角！',
      en: 'Top Section B killer trap! Red angle ∠ABD has neither ray ⊥ BC — NEVER the dihedral angle!',
    },
  },
  {
    id: 'b3-2', station: 3, dur: 5.0, mascot: 'warn', cam: 'iso',
    showTrap: true,
    from: { foldPhi: 60, zN: -1.5 },
    to: { foldPhi: 60, zN: -1.5 },
    sub: {
      zh: '橙色角 ∠AND 都唔得！雖然 AN ⊥ BC，但 ND 唔成 90°，照樣差咗 1.5°！',
      en: 'Amber ∠AND fails too! AN ⊥ BC, yet skewed ND misses 90° and drifts by 1.5°!',
    },
  },
  {
    id: 'b3-3', station: 3, dur: 5.2, mascot: 'victory', cam: 'iso',
    showTrap: true,
    from: { foldPhi: 60, zN: -1.5 },
    to: { foldPhi: 60, zN: -1.5 },
    sub: {
      zh: '唯有綠色 ∠ANR：喺公共邊 BC 同一點 N 同時成兩個 90°，先係真正夾角 60.0°！',
      en: 'Only green ∠ANR has BOTH rays hitting BC at N at 90° — exact true dihedral 60.0°!',
    },
  },
  {
    id: 'b3-4', station: 3, dur: 5.0, mascot: 'think', cam: 'iso',
    showTrap: true,
    from: { foldPhi: 60, zN: -1.5 },
    to: { foldPhi: 60, zN: 1.0 },
    sub: {
      zh: '將 N 推去同 D 對齊（zN = 1.0），∠AND 先會湊巧重合。唔對稱就一定要搵 R！',
      en: 'Sliding N to match D (zN = 1.0) aligns ∠AND only by coincidence. Always construct R!',
    },
  },

  // Station 5 — Moving Point P(t) & Three-Perpendiculars
  {
    id: 'b4-1', station: 4, dur: 4.8, mascot: 'fly', cam: 'iso',
    from: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.05 },
    to: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.92 },
    sub: {
      zh: '而家放一粒動點 P 沿邊 BD 滑行：AH 高度固定，仰角 θ 跟住距離 HP 上落！',
      en: 'Now glide point P along edge BD: with fixed AH, elevation θ rises and falls with run HP!',
    },
  },
  {
    id: 'b4-2', station: 4, dur: 5.4, mascot: 'victory', cam: 'iso',
    from: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.92 },
    to: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.41 },
    sub: {
      zh: '停喺綠色垂足 P*（t* = 0.41）：HP* ⊥ BD 同 AP* ⊥ BD 同時成立，仰角衝上 84.2° 峰值！',
      en: 'Lock on green foot P* (t* = 0.41): HP* ⊥ BD and AP* ⊥ BD simultaneously — peak 84.2°!',
    },
  },
  {
    id: 'b4-3', station: 4, dur: 4.4, mascot: 'happy', cam: 'top',
    from: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.41 },
    to: { foldPhi: 60, zN: -1.5, pEdge: 'BD', pParam: 0.41 },
    sub: {
      zh: '高空頂視最清楚：由 H 出發最短路線就係垂線 HP*，唔係邊緣中點！',
      en: 'Top view makes it crystal clear: shortest path from H is perpendicular HP*, NOT midpoint!',
    },
  },

  // Station 6 — Classic Section B Solids
  {
    id: 'b5-1', station: 5, mode: 'pyramid', dur: 5.4, mascot: 'think', cam: 'iso',
    from: { pyrSide: 6, pyrH: 5 },
    to: { pyrSide: 6, pyrH: 5 },
    sub: {
      zh: '同一套三步法殺入考場！正四角錐體：面角 ∠VMO（59.0°）永遠大過稜角 ∠VBO（49.7°）。',
      en: 'Same 3-step engine for exams! Square pyramid face angle ∠VMO (59.0°) beats edge ∠VBO (49.7°).',
    },
  },
  {
    id: 'b5-2', station: 5, mode: 'cuboid', dur: 5.0, mascot: 'happy', cam: 'iso',
    from: { cubL: 8, cubW: 6, cubH: 5 },
    to: { cubL: 8, cubW: 6, cubH: 5 },
    sub: {
      zh: '長方體體對角線：先計底面 AC = 10，抽出直角 △ACG 一秒求出 ∠GAC = 26.6°。',
      en: 'Cuboid diagonal: get base AC = 10 first, then right △ACG yields ∠GAC = 26.6° instantly.',
    },
  },
  {
    id: 'b5-3', station: 5, mode: 'slope', dur: 5.2, mascot: 'fly', cam: 'iso',
    from: { slopeDeg: 30, slopeT: 0.95 },
    to: { slopeDeg: 30, slopeT: 0.0 },
    sub: {
      zh: '最後係斜坡最大傾角：沿斜路 AP 行一定平緩啲，只有直衝最大斜率線 AF 先達到 30.0°！',
      en: 'Finally, inclined slopes: diagonal path AP is gentler — only straight AF hits full 30.0°!',
    },
  },
  {
    id: 'b5-4', station: 5, mode: 'slope', dur: 4.4, mascot: 'victory', cam: 'iso',
    from: { slopeDeg: 30, slopeT: 0.0 },
    to: { slopeDeg: 30, slopeT: 0.0 },
    sub: {
      zh: '恭喜你完成旅程！記實三字訣：搵垂足、抽剖面、代三角比。而家自由轉動 3D 或試小測啦！',
      en: 'Journey complete! Remember: Foot → Cutaway → Trig Ratio. Now orbit freely or try the quiz!',
    },
  },
]);

export const TOTAL_TOUR_SEC = TOUR_BEATS.reduce((acc, b) => acc + b.dur, 0);
export const TOTAL_TOUR_MS = TOTAL_TOUR_SEC * 1000;

export function getBeatAtMs(elapsedMs) {
  const clampedMs = Math.max(0, Math.min(TOTAL_TOUR_MS, elapsedMs));
  let cursor = 0;
  for (let i = 0; i < TOUR_BEATS.length; i++) {
    const b = TOUR_BEATS[i];
    const startMs = cursor * 1000;
    const endMs = (cursor + b.dur) * 1000;
    if (clampedMs <= endMs || i === TOUR_BEATS.length - 1) {
      const localU = Math.max(0, Math.min(1, (clampedMs - startMs) / (b.dur * 1000)));
      // Smoothstep easing for cinematic motion
      const ease = localU * localU * (3 - 2 * localU);
      return { index: i, beat: b, startMs, endMs, localU, ease };
    }
    cursor += b.dur;
  }
  return { index: 0, beat: TOUR_BEATS[0], startMs: 0, endMs: TOUR_BEATS[0].dur * 1000, localU: 0, ease: 0 };
}

export function getBeatStartMs(index) {
  const idx = Math.max(0, Math.min(TOUR_BEATS.length - 1, index));
  let cursor = 0;
  for (let i = 0; i < idx; i++) cursor += TOUR_BEATS[i].dur;
  return cursor * 1000;
}

export function getTourScriptManifest() {
  return TOUR_BEATS.map((b, i) => ({
    index: i,
    id: b.id,
    station: b.station + 1,
    durationSec: b.dur,
    mascot: b.mascot,
    zhHK: b.sub.zh,
    en: b.sub.en,
  }));
}
