/**
 * Layer 1 Automated Unit & Curriculum Verification Suite
 * Zero-DOM pure Node test covering src/trigEngine.js & src/curriculumData.js.
 * Run: node scripts/test_trig_engine.mjs
 */

import assert from 'node:assert/strict';
import {
  DEFAULT_FOLD_PARAMS,
  add,
  angleBetweenDeg,
  dist,
  dot,
  solveCuboidDiagonal,
  solveFoldingPaper,
  solveInclinedSlope,
  solveSquarePyramid,
  sub,
} from '../src/trigEngine.js';
import { QUIZ_LQ, QUIZ_MC, STATION_NOTES, TRAP_CARDS, GLOSSARY_TERMS } from '../src/curriculumData.js';

let passed = 0;
function test(id, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error(`FAIL [${id}]:`, err.message);
    process.exitCode = 1;
  }
}

function approx(actual, expected, tol = 1e-6, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`
  );
}

// --- 1. Core Rigid Invariance & Folding Geometry ---
const baseFold = solveFoldingPaper({ foldPhiDeg: 180 });
for (const phi of [15, 30, 45, 60, 75, 90, 110, 125, 150, 180]) {
  test(`TRIG-RIGID-${phi}`, () => {
    const s = solveFoldingPaper({ foldPhiDeg: phi });
    approx(s.lengths.AB, 6.5, 1e-9, `AB at ${phi}`);
    approx(s.lengths.AC, baseFold.lengths.AC, 1e-9, `AC at ${phi}`);
    approx(s.lengths.BC, 8.0, 1e-9, `BC at ${phi}`);
    approx(s.lengths.AN, 6.0, 1e-9, `AN at ${phi}`);
    approx(s.meta.areaABC, 24.0, 1e-9, `areaABC at ${phi}`);
    approx(s.meta.areaBCD, 32.0, 1e-9, `areaBCD at ${phi}`);
  });
}

// --- 2. True Dihedral Angle Accuracy Across Acute / Vertical / Obtuse ---
for (const phi of [15, 35, 60, 89.5, 90, 90.5, 125, 165, 179.9]) {
  test(`TRIG-DIHEDRAL-${phi}`, () => {
    const s = solveFoldingPaper({ foldPhiDeg: phi });
    approx(s.angles.trueDihedralDeg, phi, 1e-6, `trueDihedral at ${phi}`);
    // Verify BOTH rays strictly perpendicular to crease BC
    const CB = sub(s.points.C, s.points.B);
    approx(dot(sub(s.points.A, s.points.N), CB), 0, 1e-9, 'AN ⊥ BC');
    approx(dot(sub(s.points.R, s.points.N), CB), 0, 1e-9, 'RN ⊥ BC');
  });
}

// --- 3. Classic Traps vs Symmetric Coincidence ---
test('TRIG-TRAP-ASYM-60', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 60, zN: -1.5 });
  assert.equal(s.meta.isSymmetric, false);
  assert.equal(s.meta.projectionRegion, 'inside-base');
  assert.ok(Math.abs(s.angles.trapVertexABD - s.angles.trueDihedralDeg) > 5.0, '∠ABD must differ > 5° from 60°');
  assert.ok(Math.abs(s.angles.trapSinglePerpAND - s.angles.trueDihedralDeg) > 1.0, '∠AND must differ > 1° from 60°');
  assert.ok(Math.abs(s.angles.linePlaneAngleABH - s.angles.trapVertexABD) > 0.2, '∠ABH ≠ ∠ABD when H is strictly inside base');
});

test('TRIG-TRAP-SYMMETRIC-COINCIDENCE', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 60, zN: 1.0 });
  assert.equal(s.meta.isSymmetric, true);
  approx(s.angles.trapSinglePerpAND, 60.0, 1e-6, '∠AND coincides ONLY when zN = zD');
  assert.ok(Math.abs(s.angles.trapVertexABD - 60.0) > 8.0, '∠ABD STILL wrong even when symmetric!');
});

test('TRIG-OBTUSE-125-OUTSIDE', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 125 });
  assert.equal(s.meta.projectionRegion, 'outside-neg');
  assert.ok(s.points.H.x < 0, 'H must lie on -X outside base');
  approx(s.lengths.AH, 6 * Math.sin((125 * Math.PI) / 180), 1e-9, 'AH on obtuse fold');
  assert.ok(s.angles.linePlaneAngleABH > 0 && s.angles.linePlaneAngleABH < 90, 'line-plane angle remains acute');
  assert.ok(Math.abs(s.angles.trapVertexABD - 125.0) > 20.0, '∠ABD off by > 20° on obtuse fold');
});

test('TRIG-DEGEN-90-VERTICAL', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 90 });
  assert.equal(s.meta.projectionRegion, 'on-crease');
  approx(s.points.H.x, 0, 1e-9, 'H.x = 0');
  approx(s.lengths.NH, 0, 1e-9, 'NH = 0');
  approx(s.lengths.AH, 6, 1e-9, 'AH = hA');
});

test('TRIG-DEGEN-180-FLAT', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 180 });
  assert.equal(s.meta.projectionRegion, 'flat');
  approx(s.lengths.AH, 0, 1e-9, 'AH = 0');
  approx(s.angles.linePlaneAngleABH, 0, 1e-9, '∠ABH = 0');
  approx(s.meta.volumeABCD, 0, 1e-9, 'volume = 0');
});

// --- 4. Moving Point P(t), Three-Perpendiculars & Segment Clamping ---
test('TRIG-THREE-PERP-BD', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 60, pEdge: 'BD', pParam: 0.41 });
  assert.equal(s.meta.isFootOnSegment, true);
  assert.equal(s.meta.isThreePerpActive, true);
  assert.ok(s.meta.angleHPStarEdgeDot < 1e-9, 'HP* ⊥ BD');
  assert.ok(s.meta.angleAPStarEdgeDot < 1e-9, 'AP* ⊥ BD');
  for (let i = 0; i <= 40; i++) {
    const sample = solveFoldingPaper({ foldPhiDeg: 60, pEdge: 'BD', pParam: i / 40 });
    assert.ok(sample.angles.elevDeg <= s.angles.maxElevDeg + 1e-7, `elev <= max at t=${i / 40}`);
    assert.ok(sample.lengths.AP >= s.lengths.APStar - 1e-7, `AP >= minAP at t=${i / 40}`);
  }
});

test('TRIG-THREE-PERP-CD', () => {
  const s = solveFoldingPaper({ foldPhiDeg: 60, pEdge: 'CD', pParam: 0.55 });
  assert.equal(s.meta.isFootOnSegment, true);
  assert.equal(s.meta.isThreePerpActive, true);
  assert.ok(s.meta.angleHPStarEdgeDot < 1e-9, 'HP* ⊥ CD');
  assert.ok(s.meta.angleAPStarEdgeDot < 1e-9, 'AP* ⊥ CD');
});

test('TRIG-CLAMPING-OBTUSE-FOOT', () => {
  // At phi=125°, H.x < 0, so foot on BD projects outside segment before B (t < 0)!
  const s = solveFoldingPaper({ foldPhiDeg: 125, pEdge: 'BD', pParam: 0 });
  assert.equal(s.meta.isFootOnSegment, false);
  assert.ok(s.meta.unboundedT < 0, 'unbounded foot should be < 0');
  approx(s.meta.tStar, 0, 1e-9, 'clamped t* should be 0 (endpoint B)');
  approx(s.angles.maxElevDeg, s.angles.linePlaneAngleABH, 1e-6, 'max elev occurs at B');
});

test('TRIG-CD-REdge-CROSSING', () => {
  // When zN > baseZ (1.0), R must intersect edge CD, not BD!
  const s = solveFoldingPaper({ foldPhiDeg: 55, zN: 2.5 });
  assert.equal(s.meta.rEdge, 'CD');
  approx(s.angles.trueDihedralDeg, 55, 1e-6, 'dihedral still 55° when R on CD');
  approx(dot(sub(s.points.R, s.points.N), sub(s.points.C, s.points.B)), 0, 1e-9, 'RN ⊥ BC on CD');
});

// --- 5. Station 6 Solids ---
test('TRIG-PYRAMID-DEFAULT', () => {
  const p = solveSquarePyramid({ baseSide: 6, height: 5 });
  approx(p.lengths.OM, 3, 1e-9);
  approx(p.lengths.OB, 3 * Math.SQRT2, 1e-9);
  assert.ok(p.angles.trueFaceAngle > p.angles.trapEdgeAngle, '∠VMO > ∠VBO');
  approx(p.angles.trueFaceAngle, (Math.atan(5 / 3) * 180) / Math.PI, 1e-6);
  approx(p.angles.trapEdgeAngle, (Math.atan(5 / (3 * Math.SQRT2)) * 180) / Math.PI, 1e-6);
});

test('TRIG-CUBOID-6-8-10', () => {
  const c = solveCuboidDiagonal({ length: 8, width: 6, height: 5 });
  approx(c.lengths.AC, 10, 1e-9);
  approx(c.lengths.AG, Math.sqrt(125), 1e-9);
  approx(c.angles.baseAngleGAC, (Math.atan(0.5) * 180) / Math.PI, 1e-6);
  approx(c.angles.baseAngleGAC, 26.565, 1e-3);
});

test('TRIG-SLOPE-IDENTITY', () => {
  for (const t of [0, 0.25, 0.55, 0.8, 1.0]) {
    const sl = solveInclinedSlope({ slopeDeg: 30, runLen: 8, slopeWidth: 7, slopeT: t });
    assert.ok(sl.meta.identityDiff < 1e-9, `tan identity holds at t=${t}`);
    assert.ok(sl.angles.walkAnglePAQ <= sl.angles.maxSlopeDeg + 1e-9, `walk <= max at t=${t}`);
  }
  const s0 = solveInclinedSlope({ slopeDeg: 30, runLen: 8, slopeWidth: 7, slopeT: 0 });
  approx(s0.angles.walkAnglePAQ, 30.0, 1e-9);
  const s1 = solveInclinedSlope({ slopeDeg: 30, runLen: 8, slopeWidth: 7, slopeT: 1 });
  const expectedSlope1 = (Math.atan((8 * Math.tan(Math.PI / 6)) / Math.sqrt(8 * 8 + 7 * 7)) * 180) / Math.PI;
  approx(s1.angles.walkAnglePAQ, expectedSlope1, 1e-6);
});

// --- 6. Cross-Verify Curriculum Data & Quiz Answers ---
test('CURRICULUM-STRUCTURE', () => {
  assert.equal(STATION_NOTES.length, 6);
  assert.equal(TRAP_CARDS.length, 6);
  assert.equal(GLOSSARY_TERMS.length, 12);
  assert.equal(QUIZ_MC.length, 12);
  assert.equal(QUIZ_LQ.length, 3);
});

test('QUIZ-MC-VERIFIED-MATH', () => {
  const f60 = solveFoldingPaper({ foldPhiDeg: 60 });
  const f90 = solveFoldingPaper({ foldPhiDeg: 90 });
  const f125 = solveFoldingPaper({ foldPhiDeg: 125 });
  const fCD = solveFoldingPaper({ foldPhiDeg: 60, pEdge: 'CD', pParam: 0.55 });
  const pyr = solveSquarePyramid({ baseSide: 6, height: 5 });
  const cub = solveCuboidDiagonal({ length: 8, width: 6, height: 5 });
  const slp1 = solveInclinedSlope({ slopeDeg: 30, runLen: 8, slopeWidth: 7, slopeT: 1.0 });

  approx(f60.lengths.AB, 6.5, 1e-2);
  assert.equal(QUIZ_MC[0].answer, 1);
  approx(f60.lengths.AH, 5.2, 0.01);
  assert.equal(QUIZ_MC[1].answer, 1);
  assert.equal(f90.meta.projectionRegion, 'on-crease');
  assert.equal(QUIZ_MC[2].answer, 1);
  approx(f60.angles.linePlaneAngleABH, 53.1, 0.06);
  assert.equal(QUIZ_MC[3].answer, 1);
  approx(f125.angles.linePlaneAngleABH, 49.1, 0.06);
  assert.equal(QUIZ_MC[4].answer, 2);
  assert.ok(Math.abs(f60.angles.trapSinglePerpAND - 60.0) > 1.0);
  assert.equal(QUIZ_MC[6].answer, 1);
  approx(fCD.angles.maxElevDeg, 51.8, 0.08);
  assert.equal(QUIZ_MC[8].answer, 2);
  approx(pyr.angles.diffDeg, 9.356, 0.05);
  assert.equal(QUIZ_MC[9].answer, 1);
  approx(cub.angles.baseAngleGAC, 26.6, 0.06);
  assert.equal(QUIZ_MC[10].answer, 2);
  approx(slp1.angles.walkAnglePAQ, 23.5, 0.06);
  assert.equal(QUIZ_MC[11].answer, 2);
});

test('TRIG-DEFAULT-EXPORTS-CLEAN', () => {
  const s = solveFoldingPaper(DEFAULT_FOLD_PARAMS);
  assert.equal(s.curveSamples.length, 41);
  assert.ok(s.steps.flat.length >= 3);
  assert.ok(s.steps.fold.length >= 3);
  assert.ok(s.steps.proj.length >= 3);
  assert.ok(s.steps.dihedral.length >= 3);
  assert.ok(s.steps.moving.length >= 3);
  // Ensure angleBetweenDeg works consistently with dist / law of cosines
  const u = sub(s.points.A, s.points.B);
  const v = sub(s.points.D, s.points.B);
  const a1 = angleBetweenDeg(u, v);
  approx(a1, s.angles.trapVertexABD, 1e-9);
  approx(dist(add(s.points.B, u), s.points.A), 0, 1e-9);
});

if (process.exitCode) {
  console.error(`\nTEST SUITE FAILED (${passed} passed before failure).`);
  process.exit(1);
}
console.log(`ALL TRIG ENGINE & QUIZ TESTS PASSED: ${passed}/${passed}`);
