/**
 * Uni+ 3D 三角宇宙 — Main Application Controller
 * Connects SSOT Math Engine, Three.js 3D Scene, Equal-Aspect 2D Cutaway,
 * Continuous Story Tour, Bilingual i18n, SessionStateStack, Quiz & Handbook.
 */

import {
  clamp,
  fmtDeg,
  fmtFix,
  fmtNum,
  solveCuboidDiagonal,
  solveFoldingPaper,
  solveInclinedSlope,
  solveSquarePyramid,
} from './trigEngine.js';
import { tUi } from './i18n.js';
import {
  ALLOWED_SPEEDS,
  SessionStateStack,
  buildDefaultState,
  loadPersistedProgress,
  parseDeepLink,
  savePersistedProgress,
} from './stateManager.js';
import {
  GLOSSARY_TERMS,
  QUIZ_LQ,
  QUIZ_MC,
  STATION_NOTES,
  TRAP_CARDS,
} from './curriculumData.js';
import { TrigScene3D } from './scene3d.js';
import { Cutaway2D } from './cutaway2d.js';
import { AUDIO_STATES, TourAudioEngine } from './tourAudioEngine.js';
import {
  applyAudioManifestTimings,
  getBeatAtMs,
  getStationFromMs,
  getStationStartMs,
  getTotalTourMs,
  getTourScriptManifest,
} from './storyTour.js';

const MASCOT_SRC = Object.freeze({
  idle: './assets/mascot/darwin_idle.webp',
  think: './assets/mascot/darwin_think.webp',
  warn: './assets/mascot/darwin_warn.webp',
  fly: './assets/mascot/darwin_fly.webp',
  happy: './assets/mascot/darwin_happy.webp',
  victory: './assets/mascot/darwin_victory.webp',
});

function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function initApp() {
  const state = loadPersistedProgress(parseDeepLink(window.location.search, buildDefaultState()));
  const stack = new SessionStateStack();
  const $ = (id) => document.getElementById(id);

  let activeModal = null;
  let lastOpener = null;
  let lastBeatIndex = -1;
  let tourLastFrameMs = 0;
  let currentSolved = null;
  let dirty3D = true;
  let dirtyUI = true;
  let rafId = null;

  if (state.preferences.voiceEnabled === undefined) state.preferences.voiceEnabled = true;

  const tourAudio = new TourAudioEngine();
  let activeAudioStation = -1;
  let audioAdvancePending = false;

  function syncAudioStatusChip() {
    const chip = $('audio-status');
    if (!chip) return;
    const L = state.preferences.lang;
    chip.classList.remove('err');
    if (!state.learning.tourActive || !state.preferences.voiceEnabled) {
      chip.hidden = true;
      return;
    }
    if (tourAudio.autoplayBlocked) {
      chip.textContent = tUi(L, 'audioTapUnlock');
      chip.hidden = false;
    } else if (tourAudio.state === AUDIO_STATES.ERROR) {
      chip.textContent = tUi(L, 'audioErrorFallback');
      chip.classList.add('err');
      chip.hidden = false;
    } else if (tourAudio.waitFrozen) {
      chip.textContent = tUi(L, 'audioLoading');
      chip.hidden = false;
    } else {
      chip.hidden = true;
    }
  }

  function updateVoiceBtn() {
    const L = state.preferences.lang;
    const btn = $('btn-voice');
    if (!btn) return;
    const on = Boolean(state.preferences.voiceEnabled);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', tUi(L, 'btnVoiceTip'));
    btn.classList.toggle('voice-on', on);
    const lbl = $('btn-voice-lbl');
    if (lbl) lbl.textContent = tUi(L, on ? 'btnVoiceOn' : 'btnVoiceOff');
  }

  tourAudio.setCallbacks({
    onStateChange: () => syncAudioStatusChip(),
    onAutoplayBlocked: () => syncAudioStatusChip(),
    onEnded: (finishedStation) => {
      if (!state.learning.tourActive || state.learning.tourPaused || !state.preferences.voiceEnabled) return;
      if (finishedStation < 5 && !audioAdvancePending) {
        audioAdvancePending = true;
        const nextSt = finishedStation + 1;
        activeAudioStation = nextSt;
        tourAudio.preloadStation(state.preferences.lang, nextSt + 1);
        tourAudio
          .playStation({ stationIdx: nextSt, lang: state.preferences.lang, startSec: 0, autoPlay: true })
          .finally(() => {
            audioAdvancePending = false;
          });
      } else if (finishedStation >= 5) {
        // Non-looping completion state -> Replay button
        const totalMs = getTotalTourMs(state.preferences.lang);
        state.learning.tourElapsedMs = totalMs;
        applyTourFrame(totalMs);
        state.learning.tourPaused = true;
        updatePlayBtn();
        syncAudioStatusChip();
      }
    },
  });

  // Non-blocking manifest hydration so window.__ready never stalls
  tourAudio.loadManifest('./audio/manifest.json').then((manifestData) => {
    if (manifestData && applyAudioManifestTimings(manifestData)) {
      const totalSec = getTotalTourMs(state.preferences.lang) / 1000;
      $('scrub-time').textContent = `${formatClock(state.learning.tourElapsedMs / 1000)} / ${formatClock(totalSec)}`;
      tourAudio.preloadStation(state.preferences.lang, 0);
      tourAudio.preloadStation(state.preferences.lang, 1);
    }
  });

  const scene3d = new TrigScene3D($('screen3d'), $('labels-layer'), {
    onError: () => {
      const errEl = $('webgl-err');
      errEl.textContent = tUi(state.preferences.lang, 'webglFallback');
      errEl.classList.add('show');
    },
    onUserOrbit: () => {
      // Clear preset active highlight when user manually orbits
      document.querySelectorAll('.cam-btn').forEach((b) => b.classList.remove('active'));
    },
  });

  const cutaway = new Cutaway2D($('cutaway2d'));

  // ResizeObserver for synced 2D cutaway canvas
  const cutBox = $('cutaway2d').parentElement;
  if (cutBox && window.ResizeObserver) {
    new ResizeObserver(() => {
      if (currentSolved) renderCutaway();
    }).observe(cutBox);
  }

  function solveActive() {
    const sc = state.scientific;
    if (sc.station === 5) {
      if (sc.mode === 'cuboid') {
        return solveCuboidDiagonal({ length: sc.cubL, width: sc.cubW, height: sc.cubH });
      }
      if (sc.mode === 'slope') {
        return solveInclinedSlope({ slopeDeg: sc.slopeDeg, runLen: 8, slopeWidth: 7, slopeT: sc.slopeT });
      }
      return solveSquarePyramid({ baseSide: sc.pyrSide, height: sc.pyrH });
    }
    return solveFoldingPaper({
      foldPhiDeg: sc.foldPhi,
      hA: sc.hA,
      zN: sc.zN,
      baseX: sc.baseX,
      baseZ: sc.baseZ,
      halfCrease: sc.halfCrease,
      pEdge: sc.pEdge,
      pParam: sc.pParam,
    });
  }

  function setMascot(mood) {
    const img = $('mascot-img');
    const src = MASCOT_SRC[mood] || MASCOT_SRC.idle;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }

  function updateStaticI18n() {
    const L = state.preferences.lang;
    document.documentElement.lang = L;
    document.title = `${tUi(L, 'appTitle')}｜${tUi(L, 'appSubtitle')}`;

    $('app-title').textContent = tUi(L, 'appTitle');
    $('app-subtitle').textContent = tUi(L, 'appSubtitle');
    $('screen3d').setAttribute('aria-label', tUi(L, 'canvasAria'));
    $('cutaway2d').setAttribute('aria-label', tUi(L, 'cutawayAria'));
    $('footer-text').textContent = tUi(L, 'footerText');

    const mapBtn = [
      ['btn-tour', 'btnTour', 'btnTourTip'],
      ['btn-handbook', 'btnHandbook', 'btnHandbookTip'],
      ['btn-quiz', 'btnQuiz', 'btnQuizTip'],
      ['btn-xray', 'btnXray', 'btnXrayTip'],
      ['btn-labels', 'btnLabels', 'btnLabelsTip'],
      ['btn-drawer', 'btnDrawerToggle', 'btnDrawerToggleTip'],
      ['btn-lang', 'btnLang', 'btnLangTip'],
      ['btn-theatre', 'btnTheatre', 'btnTheatreTip'],
    ];
    for (const [id, lblKey, tipKey] of mapBtn) {
      const btn = $(id);
      if (!btn) continue;
      const lbl = btn.querySelector('.lbl');
      if (lbl) lbl.textContent = tUi(L, lblKey);
      btn.setAttribute('data-tip', tUi(L, tipKey));
      btn.setAttribute('aria-label', tUi(L, tipKey));
    }

    $('btn-theatre-exit').textContent = tUi(L, 'btnTheatreExit');
    $('btn-theatre-exit').setAttribute('aria-label', tUi(L, 'btnTheatreExit'));
    $('cam-iso').textContent = tUi(L, 'camIso');
    $('cam-top').textContent = tUi(L, 'camTop');
    $('cam-crease').textContent = tUi(L, 'camCrease');
    $('orbit-hint').textContent = tUi(L, 'tourHintClick');
    $('ins-cutaway-title').textContent = tUi(L, 'inspectorCutawayTitle');
    $('ins-steps-title').textContent = tUi(L, 'inspectorStepsTitle');
    $('dock-tag-1').textContent = tUi(L, 'dockTagStations');
    $('dock-tag-2').textContent = tUi(L, 'dockTagModes');
    $('tour-scrub').setAttribute('aria-label', tUi(L, 'tourProgressAria'));
    $('btn-prev-station').setAttribute('aria-label', tUi(L, 'btnPrevScene'));
    $('btn-next-station').setAttribute('aria-label', tUi(L, 'btnNextScene'));
    $('btn-replay').setAttribute('aria-label', tUi(L, 'btnReplay'));
    $('btn-speed').setAttribute('aria-label', tUi(L, 'btnSpeed'));
    $('btn-console-toggle').setAttribute(
      'aria-label',
      tUi(L, state.presentation.consoleCollapsed ? 'btnConsoleExpand' : 'btnConsoleCollapse')
    );

    $('quiz-title').textContent = tUi(L, 'quizTitle');
    $('btn-quiz-close').textContent = tUi(L, 'quizCloseBtn');
    $('btn-quiz-reset').textContent = tUi(L, 'quizResetBtn');
    $('hb-title').textContent = tUi(L, 'hbTitle');
    $('btn-hb-close').textContent = tUi(L, 'hbCloseBtn');
    updateVoiceBtn();
    updatePlayBtn();
    syncAudioStatusChip();
  }

  function updatePlayBtn() {
    const L = state.preferences.lang;
    const isPlaying = state.learning.tourActive && !state.learning.tourPaused;
    $('btn-play-lbl').textContent = isPlaying ? tUi(L, 'btnPause') : state.learning.tourActive ? tUi(L, 'btnPlay') : tUi(L, 'btnTour');
    $('btn-play').setAttribute('aria-label', isPlaying ? tUi(L, 'btnPause') : tUi(L, 'btnPlay'));
    $('btn-tour').classList.toggle('active', state.learning.tourActive);
    const svg = $('btn-play').querySelector('svg');
    if (svg) {
      svg.innerHTML = isPlaying
        ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
        : '<polygon points="5 3 19 12 5 21 5 3"/>';
    }
  }

  function renderStationPills() {
    const L = state.preferences.lang;
    const wrap = $('station-pills');
    wrap.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill${state.scientific.station === i ? ' active' : ''}`;
      btn.dataset.station = String(i);
      btn.textContent = tUi(L, `s${i}Short`);
      btn.addEventListener('click', () => switchStation(i, { fromUser: true }));
      wrap.appendChild(btn);
    }
  }

  function renderModePills() {
    const L = state.preferences.lang;
    const sc = state.scientific;
    const pr = state.presentation;
    const wrap = $('mode-pills');
    wrap.innerHTML = '';

    const addPill = (label, active, onClick, extraCls = '') => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill${extraCls ? ' ' + extraCls : ''}${active ? ' active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      wrap.appendChild(btn);
    };

    if (sc.station === 0) {
      addPill(tUi(L, 'modeFlat'), Math.abs(sc.foldPhi - 180) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 180;
        markDirty(true);
      });
      addPill(tUi(L, 'modeCheckRigid'), Math.abs(sc.foldPhi - 60) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 60;
        markDirty(true);
      });
    } else if (sc.station === 1 || sc.station === 2) {
      addPill(tUi(L, 'modeAcute60'), Math.abs(sc.foldPhi - 60) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 60;
        markDirty(true);
      });
      addPill(tUi(L, 'modeRight90'), Math.abs(sc.foldPhi - 90) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 90;
        markDirty(true);
      });
      addPill(tUi(L, 'modeObtuse125'), Math.abs(sc.foldPhi - 125) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 125;
        markDirty(true);
      });
      if (sc.station === 2) {
        addPill(
          tUi(L, pr.showSunRays ? 'modeRaysOn' : 'modeRaysOff'),
          pr.showSunRays,
          () => {
            pr.showSunRays = !pr.showSunRays;
            markDirty(true);
          },
          'trap-pill'
        );
      }
    } else if (sc.station === 3) {
      addPill(tUi(L, 'modeTrapAll'), pr.showTrap, () => {
        pr.showTrap = !pr.showTrap;
        markDirty(true);
      }, 'trap-pill');
      addPill(tUi(L, 'modeAcute60'), Math.abs(sc.foldPhi - 60) < 1 && Math.abs(sc.zN - -1.5) < 0.05, () => {
        exitTourIfRunning();
        sc.foldPhi = 60;
        sc.zN = -1.5;
        markDirty(true);
      });
      addPill(tUi(L, 'modeObtuse125'), Math.abs(sc.foldPhi - 125) < 1, () => {
        exitTourIfRunning();
        sc.foldPhi = 125;
        sc.zN = -1.5;
        markDirty(true);
      });
      addPill(tUi(L, 'modeTrapSym'), Math.abs(sc.zN - sc.baseZ) < 0.05, () => {
        exitTourIfRunning();
        sc.zN = sc.baseZ;
        sc.foldPhi = 60;
        markDirty(true);
      });
    } else if (sc.station === 4) {
      addPill(tUi(L, 'modeEdgeBD'), sc.pEdge === 'BD', () => {
        exitTourIfRunning();
        sc.pEdge = 'BD';
        markDirty(true);
      });
      addPill(tUi(L, 'modeEdgeCD'), sc.pEdge === 'CD', () => {
        exitTourIfRunning();
        sc.pEdge = 'CD';
        markDirty(true);
      });
      addPill(tUi(L, 'modeSnapOpt'), currentSolved?.meta?.isAtOptimal, () => {
        exitTourIfRunning();
        if (currentSolved?.meta) {
          sc.pParam = clamp(currentSolved.meta.tStar, 0, 1);
          markDirty(true);
        }
      }, 'trap-pill');
    } else if (sc.station === 5) {
      addPill(tUi(L, 'modePyramid'), sc.mode === 'pyramid', () => switchS5Mode('pyramid'));
      addPill(tUi(L, 'modeCuboid'), sc.mode === 'cuboid', () => switchS5Mode('cuboid'));
      addPill(tUi(L, 'modeSlope'), sc.mode === 'slope', () => switchS5Mode('slope'));
    }
  }

  function renderSliders() {
    const L = state.preferences.lang;
    const sc = state.scientific;
    const wrap = $('sliders-bar');
    wrap.innerHTML = '';

    const addSlider = (id, label, min, max, step, val, fmt, onInput) => {
      const box = document.createElement('div');
      box.className = 'slider-item';
      const head = document.createElement('div');
      head.className = 'slider-head';
      const lblEl = document.createElement('label');
      lblEl.htmlFor = id;
      lblEl.textContent = label;
      const valEl = document.createElement('span');
      valEl.className = 'slider-val';
      valEl.id = `${id}-val`;
      valEl.textContent = fmt(val);
      head.append(lblEl, valEl);

      const inp = document.createElement('input');
      inp.type = 'range';
      inp.id = id;
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(val);
      inp.addEventListener('input', () => {
        exitTourIfRunning();
        const nv = Number(inp.value);
        valEl.textContent = fmt(nv);
        onInput(nv);
        markDirty(false);
      });
      box.append(head, inp);
      wrap.appendChild(box);
    };

    if (sc.station <= 4) {
      addSlider('sl-phi', tUi(L, 'lblFoldPhi'), 15, 180, 1, sc.foldPhi, (v) => fmtDeg(v, 0), (v) => {
        sc.foldPhi = v;
      });
      if (sc.station === 0 || sc.station === 1) {
        addSlider('sl-ha', tUi(L, 'lblHeightA'), 3.5, 7.5, 0.1, sc.hA, (v) => fmtFix(v, 1), (v) => {
          sc.hA = v;
        });
      }
      if (sc.station === 3) {
        addSlider('sl-zn', tUi(L, 'lblFootZN'), -3.0, 3.0, 0.1, sc.zN, (v) => fmtFix(v, 1), (v) => {
          sc.zN = v;
        });
      }
      if (sc.station === 4) {
        addSlider('sl-p', tUi(L, 'lblPParam'), 0, 1, 0.01, sc.pParam, (v) => fmtFix(v, 2), (v) => {
          sc.pParam = v;
        });
      }
    } else if (sc.mode === 'pyramid') {
      addSlider('sl-pside', tUi(L, 'lblPyrSide'), 4, 9, 0.5, sc.pyrSide, (v) => fmtFix(v, 1), (v) => {
        sc.pyrSide = v;
      });
      addSlider('sl-ph', tUi(L, 'lblPyrHeight'), 2.5, 9, 0.1, sc.pyrH, (v) => fmtFix(v, 1), (v) => {
        sc.pyrH = v;
      });
    } else if (sc.mode === 'cuboid') {
      addSlider('sl-cl', tUi(L, 'lblCubL'), 4, 11, 0.5, sc.cubL, (v) => fmtFix(v, 1), (v) => {
        sc.cubL = v;
      });
      addSlider('sl-cw', tUi(L, 'lblCubW'), 4, 9, 0.5, sc.cubW, (v) => fmtFix(v, 1), (v) => {
        sc.cubW = v;
      });
      addSlider('sl-ch', tUi(L, 'lblCubH'), 2.5, 8, 0.5, sc.cubH, (v) => fmtFix(v, 1), (v) => {
        sc.cubH = v;
      });
    } else {
      addSlider('sl-sdeg', tUi(L, 'lblSlopeDeg'), 15, 55, 1, sc.slopeDeg, (v) => fmtDeg(v, 0), (v) => {
        sc.slopeDeg = v;
      });
      addSlider('sl-st', tUi(L, 'lblSlopeT'), 0, 1, 0.01, sc.slopeT, (v) => fmtFix(v, 2), (v) => {
        sc.slopeT = v;
      });
    }
  }

  function renderInspector(solved) {
    const L = state.preferences.lang;
    const sc = state.scientific;
    const kpi = $('kpi-strip');
    const stepsEl = $('steps-list');
    kpi.innerHTML = '';
    stepsEl.innerHTML = '';

    const pushKpi = (lbl, val, cls = '') => {
      const div = document.createElement('div');
      div.className = `kpi${cls ? ' ' + cls : ''}`;
      div.innerHTML = `<div class="kpi-lbl">${lbl}</div><div class="kpi-val">${val}</div>`;
      kpi.appendChild(div);
    };

    let activeSteps = [];
    if (sc.station <= 4) {
      if (sc.station === 0) {
        pushKpi('BC', fmtNum(solved.lengths.BC, 1), 'gold');
        pushKpi('AB', fmtNum(solved.lengths.AB, 2), 'cyan');
        pushKpi('AN', fmtNum(solved.lengths.AN, 1), 'green');
        activeSteps = solved.steps.flat;
      } else if (sc.station === 1) {
        pushKpi('φ', fmtDeg(solved.angles.trueDihedralDeg), 'green');
        pushKpi('AH', fmtNum(solved.lengths.AH, 2), 'cyan');
        pushKpi('AB', fmtNum(solved.lengths.AB, 2), 'gold');
        activeSteps = solved.steps.fold;
      } else if (sc.station === 2) {
        pushKpi('AH', fmtNum(solved.lengths.AH, 2), 'cyan');
        pushKpi('∠ABH', fmtDeg(solved.angles.linePlaneAngleABH), 'cyan');
        pushKpi('φ', fmtDeg(solved.angles.trueDihedralDeg), 'green');
        activeSteps = solved.steps.proj;
      } else if (sc.station === 3) {
        pushKpi(`✓ ∠ANR`, fmtDeg(solved.angles.trueDihedralDeg), 'green');
        pushKpi(`✗ ∠ABD`, fmtDeg(solved.angles.trapVertexABD), 'red');
        pushKpi(`⚠ ∠AND`, fmtDeg(solved.angles.trapSinglePerpAND), 'gold');
        activeSteps = solved.steps.dihedral;
      } else {
        pushKpi(tUi(L, 'inspectorReadoutElev'), fmtDeg(solved.angles.elevDeg), 'gold');
        pushKpi(tUi(L, 'inspectorReadoutMax'), fmtDeg(solved.angles.maxElevDeg), 'green');
        pushKpi('HP', fmtNum(solved.lengths.HP, 2), 'cyan');
        activeSteps = solved.steps.moving;
      }
    } else if (solved.subtype === 'pyramid') {
      pushKpi('∠VMO', fmtDeg(solved.angles.trueFaceAngle), 'green');
      pushKpi('∠VBO', fmtDeg(solved.angles.trapEdgeAngle), 'red');
      pushKpi('Δ', fmtDeg(solved.angles.diffDeg), 'gold');
      activeSteps = solved.steps;
    } else if (solved.subtype === 'cuboid') {
      pushKpi('AC', fmtNum(solved.lengths.AC, 2), 'cyan');
      pushKpi('AG', fmtNum(solved.lengths.AG, 2), 'gold');
      pushKpi('∠GAC', fmtDeg(solved.angles.baseAngleGAC), 'green');
      activeSteps = solved.steps;
    } else {
      pushKpi('AF (α)', fmtDeg(solved.angles.maxSlopeDeg), 'green');
      pushKpi('∠PAQ', fmtDeg(solved.angles.walkAnglePAQ), 'gold');
      pushKpi('AQ', fmtNum(solved.lengths.AQ, 2), 'cyan');
      activeSteps = solved.steps;
    }

    for (const st of activeSteps) {
      const lk = L === 'en' ? 'en' : 'zh';
      const exprText = st.expr && typeof st.expr === 'object' ? st.expr[lk] : st.expr;
      const row = document.createElement('div');
      row.className = 'step-row';
      row.innerHTML =
        `<div class="step-lbl">${st.label[lk]}</div>` +
        `<div class="step-expr">${exprText}</div>` +
        `<div class="step-note">${st.note[lk]}</div>`;
      stepsEl.appendChild(row);
    }

    // Status pill inside stage
    const pill = $('region-pill');
    pill.className = 'region-pill';
    if (sc.station <= 4) {
      if (sc.station === 4 && solved.meta.isThreePerpActive && solved.meta.isAtOptimal) {
        pill.textContent = tUi(L, 'badgeThreePerp');
        pill.classList.add('ok');
      } else if (solved.meta.projectionRegion === 'outside-neg') {
        pill.textContent = tUi(L, 'badgeRegionOutside');
        pill.classList.add('warn');
      } else if (solved.meta.projectionRegion === 'on-crease') {
        pill.textContent = tUi(L, 'badgeRegionCrease');
        pill.classList.add('ok');
      } else if (solved.meta.projectionRegion === 'flat') {
        pill.textContent = tUi(L, 'badgeRegionFlat');
      } else if (solved.meta.projectionRegion === 'outside-side') {
        pill.textContent = tUi(L, 'badgeRegionOutsideSide');
      } else {
        pill.textContent = tUi(L, 'badgeRegionInside');
        pill.classList.add('ok');
      }
    } else if (solved.subtype === 'pyramid') {
      pill.textContent = `∠VMO ${fmtDeg(solved.angles.trueFaceAngle)} > ∠VBO ${fmtDeg(solved.angles.trapEdgeAngle)}`;
      pill.classList.add('ok');
    } else if (solved.subtype === 'cuboid') {
      pill.textContent = `AG = ${fmtNum(solved.lengths.AG, 2)} · ∠GAC = ${fmtDeg(solved.angles.baseAngleGAC)}`;
      pill.classList.add('ok');
    } else {
      pill.textContent = `α = ${fmtDeg(solved.angles.maxSlopeDeg)} vs ∠PAQ = ${fmtDeg(solved.angles.walkAnglePAQ)}`;
      if (solved.angles.dropDeg < 0.2) pill.classList.add('ok');
    }

    // Screen-reader summary (plain math text, no raw markup)
    $('sr-summary').textContent = `${tUi(L, `s${sc.station}Title`)}. ${pill.textContent}`;
  }

  function renderCutaway() {
    if (!currentSolved) return;
    if (state.scientific.station === 5) cutaway.renderSolid(currentSolved, state.preferences.lang);
    else cutaway.renderFolding(currentSolved, state.scientific.station, state.preferences.lang);
  }

  function updateHud() {
    const L = state.preferences.lang;
    const s = state.scientific.station;
    $('hud-kicker').textContent = tUi(L, `s${s}Kicker`);
    $('hud-title').textContent = tUi(L, `s${s}Title`);
    $('hud-sub').textContent = tUi(L, `s${s}Sub`);
  }

  function renderAll(rebuildControls = false) {
    currentSolved = solveActive();
    if (state.scientific.station === 5) {
      scene3d.updateSolidScene(currentSolved);
    } else {
      scene3d.updateFoldingScene(currentSolved, {
        station: state.scientific.station,
        showSunRays: state.presentation.showSunRays,
        showTrap: state.presentation.showTrap,
      });
    }
    renderCutaway();
    renderInspector(currentSolved);
    updateHud();
    if (!state.learning.tourActive) {
      const reg = currentSolved?.meta?.projectionRegion;
      if (reg === 'outside-neg' || state.scientific.station === 3) setMascot('warn');
      else if (state.scientific.station === 4) setMascot('fly');
      else if (state.scientific.station === 5) setMascot('happy');
      else setMascot('idle');
    }
    if (rebuildControls) {
      renderStationPills();
      renderModePills();
      renderSliders();
    } else {
      // Keep active preset pills synced when sliders move!
      renderModePills();
    }
    dirty3D = false;
    dirtyUI = false;
  }

  function markDirty(rebuildControls = false) {
    dirty3D = true;
    if (rebuildControls) dirtyUI = true;
  }

  function switchStation(idx, { fromUser = false, keepCam = false } = {}) {
    if (fromUser) exitTourIfRunning();
    const clamped = clamp(idx, 0, 5);
    state.scientific.station = clamped;
    if (fromUser && clamped === 0) state.scientific.foldPhi = 180;
    else if (fromUser && clamped >= 1 && clamped <= 4 && state.scientific.foldPhi > 175) state.scientific.foldPhi = 60;
    if (fromUser) setMascot(clamped === 3 ? 'warn' : clamped === 4 ? 'fly' : clamped === 5 ? 'happy' : 'idle');
    if (!keepCam) {
      state.presentation.cameraPreset = 'iso';
      scene3d.applyCameraPreset('iso', clamped, state.scientific.mode);
      document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === 'iso'));
    }
    renderAll(true);
  }

  function switchS5Mode(mode) {
    exitTourIfRunning();
    state.scientific.mode = mode;
    scene3d.applyCameraPreset(state.presentation.cameraPreset, 5, mode);
    renderAll(true);
  }

  // --- Continuous Story Tour Engine (Audio-Master + Silent Fallback) ---
  function startTour() {
    const L = state.preferences.lang;
    const totalMs = getTotalTourMs(L);
    if (state.learning.tourActive) {
      if (!state.learning.tourPaused) {
        state.learning.tourPaused = true;
        if (state.preferences.voiceEnabled) tourAudio.pause();
      } else {
        // Restart cleanly if already at end of tour
        if (state.learning.tourElapsedMs >= totalMs - 100) {
          state.learning.tourElapsedMs = 0;
          lastBeatIndex = -1;
          applyTourFrame(0);
        }
        state.learning.tourPaused = false;
        tourLastFrameMs = performance.now();
        if (state.preferences.voiceEnabled && tourAudio.manifestLoaded) {
          const { stationIdx, localSec } = getStationFromMs(state.learning.tourElapsedMs, L);
          activeAudioStation = stationIdx;
          tourAudio.setPlaybackRate(state.preferences.speed);
          tourAudio.preloadStation(L, stationIdx + 1);
          tourAudio.playStation({ stationIdx, lang: L, startSec: localSec, autoPlay: true });
        }
      }
      updatePlayBtn();
      syncAudioStatusChip();
      return;
    }
    stack.push(state, 'tour');
    state.learning.tourActive = true;
    state.learning.tourPaused = false;
    state.learning.tourElapsedMs = 0;
    lastBeatIndex = -1;
    tourLastFrameMs = performance.now();
    $('subtitle').classList.add('show');
    applyTourFrame(0);
    if (state.preferences.voiceEnabled && tourAudio.manifestLoaded) {
      activeAudioStation = 0;
      tourAudio.setPlaybackRate(state.preferences.speed);
      tourAudio.preloadStation(L, 1);
      tourAudio.playStation({ stationIdx: 0, lang: L, startSec: 0, autoPlay: true });
    }
    updatePlayBtn();
    syncAudioStatusChip();
  }

  function exitTourIfRunning(restoreSnapshot = false) {
    if (!state.learning.tourActive) return;
    state.learning.tourActive = false;
    state.learning.tourPaused = false;
    activeAudioStation = -1;
    tourAudio.stop();
    lastBeatIndex = -1;
    $('subtitle').classList.remove('show');
    if (restoreSnapshot) {
      stack.pop(state, 'tour');
      scene3d.applyXray(state.presentation.xray);
      scene3d.setShowLabels(state.presentation.showLabels);
      scene3d.applyCameraPreset(state.presentation.cameraPreset, state.scientific.station, state.scientific.mode);
      renderAll(true);
    } else {
      const reg = currentSolved?.meta?.projectionRegion;
      if (reg === 'outside-neg' || state.scientific.station === 3) setMascot('warn');
      else if (state.scientific.station === 4) setMascot('fly');
      else if (state.scientific.station === 5) setMascot('happy');
      else setMascot('idle');
    }
    updatePlayBtn();
    syncAudioStatusChip();
  }

  function applyTourFrame(elapsedMs) {
    const L = state.preferences.lang;
    const totalMs = getTotalTourMs(L);
    const info = getBeatAtMs(elapsedMs, L);
    const { beat, index, ease } = info;
    const sc = state.scientific;

    const stationChanged = sc.station !== beat.station || (beat.mode && sc.mode !== beat.mode);
    sc.station = beat.station;
    if (beat.mode) sc.mode = beat.mode;
    if (beat.showSunRays !== undefined) state.presentation.showSunRays = beat.showSunRays;
    if (beat.showTrap !== undefined) state.presentation.showTrap = beat.showTrap;

    // Interpolate numeric parameters smoothly across each beat
    const lerpKey = (key) => {
      if (beat.from && beat.from[key] !== undefined && beat.to && beat.to[key] !== undefined) {
        sc[key] = beat.from[key] + (beat.to[key] - beat.from[key]) * ease;
      } else if (beat.from && beat.from[key] !== undefined) {
        sc[key] = beat.from[key];
      }
    };
    for (const k of ['foldPhi', 'zN', 'pParam', 'pyrSide', 'pyrH', 'cubL', 'cubW', 'cubH', 'slopeDeg', 'slopeT']) {
      lerpKey(k);
    }
    if (beat.from?.pEdge) sc.pEdge = beat.from.pEdge;

    $('subtitle').textContent = beat.sub[L === 'en' ? 'en' : 'zh'];
    setMascot(beat.mascot);

    if (index !== lastBeatIndex) {
      lastBeatIndex = index;
      state.learning.tourBeat = index;
      if (beat.cam) {
        state.presentation.cameraPreset = beat.cam;
        scene3d.applyCameraPreset(beat.cam, sc.station, sc.mode);
        document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === beat.cam));
      }
      renderAll(true);
    } else if (stationChanged) {
      renderAll(true);
    } else {
      renderAll(false);
      // Sync live slider readout values cleanly without rebuilding DOM inputs
      const phiInp = $('sl-phi');
      if (phiInp) {
        phiInp.value = String(sc.foldPhi);
        const v = $('sl-phi-val');
        if (v) v.textContent = fmtDeg(sc.foldPhi, 0);
      }
      const pInp = $('sl-p');
      if (pInp) {
        pInp.value = String(sc.pParam);
        const v = $('sl-p-val');
        if (v) v.textContent = fmtFix(sc.pParam, 2);
      }
      const sInp = $('sl-st');
      if (sInp) {
        sInp.value = String(sc.slopeT);
        const v = $('sl-st-val');
        if (v) v.textContent = fmtFix(sc.slopeT, 2);
      }
    }

    const pct = totalMs > 0 ? (elapsedMs / totalMs) * 100 : 0;
    $('tour-scrub').value = String(clamp(pct, 0, 100).toFixed(1));
    $('scrub-time').textContent = `${formatClock(elapsedMs / 1000)} / ${formatClock(totalMs / 1000)}`;
  }

  // --- Accessible Modals (WebKit-safe opener capture BEFORE open/render) ---
  function openModal(modalId, openerEl, renderFn) {
    lastOpener = openerEl || document.activeElement;
    activeModal = modalId;
    const modal = $(modalId);
    renderFn();
    $('app').setAttribute('inert', '');
    modal.setAttribute('aria-hidden', 'false');
    modal.classList.add('open');
    const closeBtn = modal.querySelector(modalId === 'quiz-modal' ? '#btn-quiz-close' : '#btn-hb-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    if (!activeModal) return;
    const modal = $(activeModal);
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    $('app').removeAttribute('inert');
    activeModal = null;
    if (lastOpener && typeof lastOpener.focus === 'function') {
      lastOpener.focus();
    }
    lastOpener = null;
  }

  function renderQuizModal() {
    const L = state.preferences.lang;
    const tabs = $('quiz-tabs');
    const body = $('quiz-body');
    tabs.innerHTML = '';
    body.innerHTML = '';

    const correctCount = QUIZ_MC.filter((q) => state.learning.quizAnswers[q.id] === q.answer).length;
    $('quiz-score').textContent = tUi(L, 'quizScoreFmt', { ok: correctCount, total: QUIZ_MC.length });

    for (const [key, lblKey] of [['all', 'quizFilterAll'], ['mc', 'quizFilterMC'], ['lq', 'quizFilterLQ']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pill${state.learning.quizFilter === key ? ' active' : ''}`;
      b.textContent = tUi(L, lblKey);
      b.addEventListener('click', () => {
        state.learning.quizFilter = key;
        renderQuizModal();
      });
      tabs.appendChild(b);
    }

    const lk = L === 'en' ? 'en' : 'zh';
    if (state.learning.quizFilter !== 'lq') {
      QUIZ_MC.forEach((q, idx) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        const chosen = state.learning.quizAnswers[q.id];
        const prompt = document.createElement('div');
        prompt.className = 'q-prompt';
        prompt.textContent = `MC ${idx + 1}. ${q.prompt[lk]}`;
        card.appendChild(prompt);

        const opts = document.createElement('div');
        opts.className = 'q-opts';
        q.options.forEach((opt, oi) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'q-opt';
          if (chosen !== undefined) {
            if (oi === q.answer) btn.classList.add('correct');
            else if (oi === chosen) btn.classList.add('wrong');
          }
          btn.textContent = `${String.fromCharCode(65 + oi)}. ${opt[lk]}`;
          btn.addEventListener('click', () => {
            state.learning.quizAnswers[q.id] = oi;
            savePersistedProgress(state);
            renderQuizModal();
          });
          opts.appendChild(btn);
        });
        card.appendChild(opts);

        const meta = document.createElement('div');
        meta.className = 'q-meta';
        const hintBtn = document.createElement('button');
        hintBtn.type = 'button';
        hintBtn.className = 'pbtn';
        hintBtn.textContent = tUi(L, 'quizHintBtn');
        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'pbtn';
        jumpBtn.textContent = tUi(L, 'quizJumpLab');
        jumpBtn.addEventListener('click', () => jumpToLab(q.jump));
        meta.append(hintBtn, jumpBtn);
        card.appendChild(meta);

        const exp = document.createElement('div');
        exp.className = 'q-explain';
        exp.hidden = chosen === undefined;
        exp.textContent =
          chosen !== undefined
            ? `${chosen === q.answer ? tUi(L, 'quizCorrect') : tUi(L, 'quizWrong')} ${q.explain[lk]}`
            : q.hint[lk];
        hintBtn.addEventListener('click', () => {
          exp.hidden = false;
          if (chosen === undefined) exp.textContent = q.hint[lk];
        });
        card.appendChild(exp);
        body.appendChild(card);
      });
    }

    if (state.learning.quizFilter !== 'mc') {
      QUIZ_LQ.forEach((q) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        const title = document.createElement('div');
        title.style.fontWeight = '700';
        title.style.color = 'var(--gold)';
        title.textContent = q.title[lk];
        const prompt = document.createElement('div');
        prompt.className = 'q-prompt';
        prompt.textContent = q.prompt[lk];
        const stepsBox = document.createElement('div');
        stepsBox.className = 'q-marking';
        stepsBox.hidden = true;
        stepsBox.textContent = `${tUi(L, 'quizMarkingLbl')}\n${q.steps[lk].join('\n')}`;

        const meta = document.createElement('div');
        meta.className = 'q-meta';
        const togBtn = document.createElement('button');
        togBtn.type = 'button';
        togBtn.className = 'pbtn';
        togBtn.textContent = tUi(L, 'quizShowSteps');
        togBtn.addEventListener('click', () => {
          stepsBox.hidden = !stepsBox.hidden;
          togBtn.textContent = tUi(L, stepsBox.hidden ? 'quizShowSteps' : 'quizHideSteps');
        });
        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'pbtn';
        jumpBtn.textContent = tUi(L, 'quizJumpLab');
        jumpBtn.addEventListener('click', () => jumpToLab(q.jump));
        meta.append(togBtn, jumpBtn);
        card.append(title, prompt, meta, stepsBox);
        body.appendChild(card);
      });
    }
  }

  function renderHandbookModal() {
    const L = state.preferences.lang;
    const lk = L === 'en' ? 'en' : 'zh';
    const tabs = $('hb-tabs');
    const body = $('hb-body');
    tabs.innerHTML = '';
    body.innerHTML = '';

    for (const [key, lblKey] of [
      ['notes', 'hbTabNotes'],
      ['traps', 'hbTabTraps'],
      ['glossary', 'hbTabGlossary'],
      ['script', 'hbTabScript'],
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pill${state.learning.hbTab === key ? ' active' : ''}`;
      b.textContent = tUi(L, lblKey);
      b.addEventListener('click', () => {
        state.learning.hbTab = key;
        renderHandbookModal();
      });
      tabs.appendChild(b);
    }

    if (state.learning.hbTab === 'notes') {
      STATION_NOTES.forEach((n) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        card.innerHTML =
          `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">` +
          `<strong style="color:var(--gold);">${n.title[lk]}</strong>` +
          `<span class="pill" style="padding:2px 8px;min-height:auto;font-size:11px;">${n.tag}</span></div>` +
          `<div class="q-prompt">${n.summary[lk]}</div>` +
          `<ul style="margin:0;padding-left:18px;color:var(--ink);font-size:12.5px;line-height:1.55;">` +
          n.points[lk].map((pt) => `<li>${pt}</li>`).join('') +
          `</ul>`;
        const jump = document.createElement('button');
        jump.type = 'button';
        jump.className = 'pbtn';
        jump.style.alignSelf = 'flex-start';
        jump.textContent = tUi(L, 'hbJumpStation');
        jump.addEventListener('click', () => jumpToLab({ station: n.station }));
        card.appendChild(jump);
        body.appendChild(card);
      });
    } else if (state.learning.hbTab === 'traps') {
      TRAP_CARDS.forEach((tc) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        card.innerHTML =
          `<strong style="color:var(--red);">⚠ ${tc.title[lk]}</strong>` +
          `<div style="font-size:12.5px;color:var(--ink);"><b>${tUi(L, 'hbTrapWhy')}</b> ${tc.why[lk]}</div>` +
          `<div class="q-explain"><b>${tUi(L, 'hbTrapFix')}：</b>${tc.fix[lk]}</div>`;
        const jump = document.createElement('button');
        jump.type = 'button';
        jump.className = 'pbtn';
        jump.style.alignSelf = 'flex-start';
        jump.textContent = tUi(L, 'quizJumpLab');
        jump.addEventListener('click', () => jumpToLab(tc.jump));
        card.appendChild(jump);
        body.appendChild(card);
      });
    } else if (state.learning.hbTab === 'glossary') {
      GLOSSARY_TERMS.forEach((g) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        card.innerHTML =
          `<strong style="color:var(--gold);">${g.zh} · ${g.en}</strong>` +
          `<div style="font-size:12.5px;color:var(--ink);line-height:1.5;">${g.desc[lk]}</div>`;
        body.appendChild(card);
      });
    } else {
      const note = document.createElement('div');
      note.style.cssText = 'font-size:12px;color:var(--dim);';
      note.textContent = tUi(L, 'hbScriptNote');
      body.appendChild(note);
      getTourScriptManifest().forEach((row) => {
        const card = document.createElement('div');
        card.className = 'q-card';
        card.innerHTML =
          `<div style="font-size:11px;color:var(--gold);font-weight:700;">#${row.index + 1} · ${row.id} · S${row.station} (${row.durationSec}s · ${row.mascot})</div>` +
          `<div style="font-size:13px;color:var(--cream);">${row.zhHK}</div>` +
          `<div style="font-size:12px;color:var(--dim);">${row.en}</div>`;
        body.appendChild(card);
      });
    }
  }

  function jumpToLab(target) {
    closeModal();
    exitTourIfRunning();
    if (!target) return;
    if (target.foldPhi !== undefined) state.scientific.foldPhi = clamp(target.foldPhi, 15, 180);
    if (target.zn !== undefined) state.scientific.zN = clamp(target.zn, -3, 3);
    if (target.edge) state.scientific.pEdge = target.edge;
    if (target.t !== undefined) {
      state.scientific.pParam = clamp(target.t, 0, 1);
      state.scientific.slopeT = clamp(target.t, 0, 1);
    }
    if (target.mode) state.scientific.mode = target.mode;
    switchStation(target.station ?? 0, { fromUser: false });
  }

  // --- Event Wiring ---
  $('btn-tour').addEventListener('click', startTour);
  $('btn-play').addEventListener('click', startTour);
  $('btn-replay').addEventListener('click', () => {
    const L = state.preferences.lang;
    if (state.learning.tourActive) {
      state.learning.tourElapsedMs = 0;
      state.learning.tourPaused = false;
      lastBeatIndex = -1;
      tourLastFrameMs = performance.now();
      applyTourFrame(0);
      if (state.preferences.voiceEnabled && tourAudio.manifestLoaded) {
        activeAudioStation = 0;
        tourAudio.setPlaybackRate(state.preferences.speed);
        tourAudio.playStation({ stationIdx: 0, lang: L, startSec: 0, autoPlay: true });
      }
      updatePlayBtn();
      syncAudioStatusChip();
    } else {
      startTour();
    }
  });
  $('btn-voice').addEventListener('click', () => {
    state.preferences.voiceEnabled = !state.preferences.voiceEnabled;
    updateVoiceBtn();
    if (state.learning.tourActive) {
      if (!state.preferences.voiceEnabled) {
        tourAudio.pause();
        tourLastFrameMs = performance.now();
      } else if (!state.learning.tourPaused && tourAudio.manifestLoaded) {
        const L = state.preferences.lang;
        const { stationIdx, localSec } = getStationFromMs(state.learning.tourElapsedMs, L);
        activeAudioStation = stationIdx;
        tourAudio.playStation({ stationIdx, lang: L, startSec: localSec, autoPlay: true });
      }
    }
    syncAudioStatusChip();
  });
  $('audio-status').addEventListener('click', () => {
    if (tourAudio.autoplayBlocked) {
      tourAudio.resume().then((ok) => {
        if (ok) {
          state.learning.tourPaused = false;
          updatePlayBtn();
        }
        syncAudioStatusChip();
      });
    }
  });
  $('btn-prev-station').addEventListener('click', () => switchStation(state.scientific.station - 1, { fromUser: true }));
  $('btn-next-station').addEventListener('click', () => switchStation(state.scientific.station + 1, { fromUser: true }));
  $('btn-speed').addEventListener('click', () => {
    const idx = ALLOWED_SPEEDS.indexOf(state.preferences.speed);
    state.preferences.speed = ALLOWED_SPEEDS[(idx + 1) % ALLOWED_SPEEDS.length];
    tourAudio.setPlaybackRate(state.preferences.speed);
    $('btn-speed').textContent = `${state.preferences.speed}×`;
  });

  $('tour-scrub').addEventListener('input', () => {
    const L = state.preferences.lang;
    const totalMs = getTotalTourMs(L);
    const pct = Number($('tour-scrub').value);
    const ms = (clamp(pct, 0, 100) / 100) * totalMs;
    if (!state.learning.tourActive) {
      stack.push(state, 'tour');
      state.learning.tourActive = true;
      state.learning.tourPaused = true;
      $('subtitle').classList.add('show');
    }
    state.learning.tourElapsedMs = ms;
    lastBeatIndex = -1;
    applyTourFrame(ms);
    if (state.preferences.voiceEnabled && tourAudio.manifestLoaded) {
      const { stationIdx, localSec } = getStationFromMs(ms, L);
      activeAudioStation = stationIdx;
      tourAudio.playStation({
        stationIdx,
        lang: L,
        startSec: localSec,
        autoPlay: !state.learning.tourPaused,
      });
    }
    updatePlayBtn();
    syncAudioStatusChip();
  });

  $('btn-xray').addEventListener('click', () => {
    state.presentation.xray = !state.presentation.xray;
    $('btn-xray').setAttribute('aria-pressed', String(state.presentation.xray));
    $('btn-xray').classList.toggle('active', state.presentation.xray);
    scene3d.applyXray(state.presentation.xray);
  });

  $('btn-labels').addEventListener('click', () => {
    state.presentation.showLabels = !state.presentation.showLabels;
    $('btn-labels').setAttribute('aria-pressed', String(state.presentation.showLabels));
    $('btn-labels').classList.toggle('active', state.presentation.showLabels);
    scene3d.setShowLabels(state.presentation.showLabels);
  });

  $('btn-drawer').addEventListener('click', () => {
    state.presentation.drawerOpen = !state.presentation.drawerOpen;
    document.body.classList.toggle('drawer-open', state.presentation.drawerOpen);
    $('btn-drawer').setAttribute('aria-expanded', String(state.presentation.drawerOpen));
    $('btn-drawer').classList.toggle('active', state.presentation.drawerOpen);
    if (state.presentation.drawerOpen) setTimeout(() => renderCutaway(), 40);
  });

  $('btn-console-toggle').addEventListener('click', () => {
    state.presentation.consoleCollapsed = !state.presentation.consoleCollapsed;
    $('console-deck').classList.toggle('collapsed', state.presentation.consoleCollapsed);
    $('btn-console-toggle').setAttribute('aria-expanded', String(!state.presentation.consoleCollapsed));
    $('btn-console-toggle').setAttribute(
      'aria-label',
      tUi(state.preferences.lang, state.presentation.consoleCollapsed ? 'btnConsoleExpand' : 'btnConsoleCollapse')
    );
    scene3d.resize();
  });

  $('btn-lang').addEventListener('click', () => {
    // Language toggle NEVER modifies scientific parameters!
    const prevLang = state.preferences.lang;
    const prevInfo = state.learning.tourActive ? getBeatAtMs(state.learning.tourElapsedMs, prevLang) : null;
    const nextLang = prevLang === 'zh-HK' ? 'en' : 'zh-HK';
    state.preferences.lang = nextLang;
    savePersistedProgress(state);
    updateStaticI18n();
    renderAll(true);
    if (state.learning.tourActive && prevInfo) {
      // Preserve exact beat position across language timelines and swap MP3 cleanly
      const beatIndex = prevInfo.index;
      const newTlBeat = getBeatAtMs(0, nextLang);
      const stIdx = prevInfo.beat.station;
      const newStart = getStationStartMs(stIdx, nextLang);
      // Use proportional offset within current station
      const prevStart = getStationStartMs(stIdx, prevLang);
      const prevEnd = stIdx < 5 ? getStationStartMs(stIdx + 1, prevLang) : getTotalTourMs(prevLang);
      const newEnd = stIdx < 5 ? getStationStartMs(stIdx + 1, nextLang) : getTotalTourMs(nextLang);
      const frac = prevEnd > prevStart ? clamp((state.learning.tourElapsedMs - prevStart) / (prevEnd - prevStart), 0, 1) : 0;
      const mappedMs = newStart + frac * (newEnd - newStart);
      state.learning.tourElapsedMs = mappedMs;
      const info = getBeatAtMs(mappedMs, nextLang);
      $('subtitle').textContent = (info?.beat || newTlBeat.beat).sub[nextLang === 'en' ? 'en' : 'zh'];
      $('scrub-time').textContent = `${formatClock(mappedMs / 1000)} / ${formatClock(getTotalTourMs(nextLang) / 1000)}`;
      void beatIndex;
      if (state.preferences.voiceEnabled && tourAudio.manifestLoaded) {
        activeAudioStation = stIdx;
        tourAudio.playStation({
          stationIdx: stIdx,
          lang: nextLang,
          startSec: (mappedMs - newStart) / 1000,
          autoPlay: !state.learning.tourPaused,
        });
      }
    } else {
      $('scrub-time').textContent = `0:00 / ${formatClock(getTotalTourMs(nextLang) / 1000)}`;
    }
    if (activeModal === 'quiz-modal') renderQuizModal();
    if (activeModal === 'handbook-modal') renderHandbookModal();
  });

  function setTheatre(on) {
    state.presentation.theatre = Boolean(on);
    document.body.classList.toggle('theatre', state.presentation.theatre);
    $('btn-theatre').setAttribute('aria-pressed', String(state.presentation.theatre));
    $('btn-theatre').classList.toggle('active', state.presentation.theatre);
    setTimeout(() => {
      scene3d.resize();
      scene3d.applyCameraPreset(state.presentation.cameraPreset, state.scientific.station, state.scientific.mode);
    }, 50);
  }
  $('btn-theatre').addEventListener('click', () => setTheatre(!state.presentation.theatre));
  $('btn-theatre-exit').addEventListener('click', () => setTheatre(false));

  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.cam;
      state.presentation.cameraPreset = preset;
      document.querySelectorAll('.cam-btn').forEach((b) => b.classList.toggle('active', b === btn));
      scene3d.applyCameraPreset(preset, state.scientific.station, state.scientific.mode);
    });
  });

  $('btn-quiz').addEventListener('click', (e) => openModal('quiz-modal', e.currentTarget, renderQuizModal));
  $('btn-quiz-close').addEventListener('click', closeModal);
  $('btn-quiz-reset').addEventListener('click', () => {
    state.learning.quizAnswers = {};
    savePersistedProgress(state);
    renderQuizModal();
  });
  $('quiz-modal').addEventListener('click', (e) => {
    if (e.target === $('quiz-modal')) closeModal();
  });

  $('btn-handbook').addEventListener('click', (e) => openModal('handbook-modal', e.currentTarget, renderHandbookModal));
  $('btn-hb-close').addEventListener('click', closeModal);
  $('handbook-modal').addEventListener('click', (e) => {
    if (e.target === $('handbook-modal')) closeModal();
  });

  // Keyboard shortcuts + modal focus trap + Escape snapshot restore
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activeModal) {
        e.preventDefault();
        closeModal();
        return;
      }
      if (state.learning.tourActive) {
        e.preventDefault();
        exitTourIfRunning(true);
        return;
      }
      if (state.presentation.theatre) {
        e.preventDefault();
        setTheatre(false);
        return;
      }
    }
    if (activeModal && e.key === 'Tab') {
      const modal = $(activeModal);
      const focusables = [...modal.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"]), input')].filter(
        (el) => el.offsetParent !== null
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Pause rendering when tab is hidden & re-frame on portrait/landscape aspect shifts
  document.addEventListener('visibilitychange', () => {
    scene3d.setPaused(document.hidden);
    if (!document.hidden && state.learning.tourActive && !state.learning.tourPaused) {
      tourLastFrameMs = performance.now();
    }
  });
  let lastAspectRatio = window.innerWidth / Math.max(1, window.innerHeight);
  window.addEventListener('resize', () => {
    const ratio = window.innerWidth / Math.max(1, window.innerHeight);
    if (Math.abs(ratio - lastAspectRatio) > 0.12) {
      lastAspectRatio = ratio;
      scene3d.resize();
      scene3d.applyCameraPreset(state.presentation.cameraPreset, state.scientific.station, state.scientific.mode);
    }
  });

  // Main animation loop: Audio-Master clock when voiced, monotonic performance.now() silent fallback
  function loop(nowMs) {
    if (state.learning.tourActive && !state.learning.tourPaused) {
      const L = state.preferences.lang;
      const totalMs = getTotalTourMs(L);
      const useAudioClock =
        state.preferences.voiceEnabled &&
        tourAudio.manifestLoaded &&
        tourAudio.state !== AUDIO_STATES.ERROR &&
        activeAudioStation >= 0;

      if (useAudioClock) {
        tourLastFrameMs = nowMs;
        if (tourAudio.autoplayBlocked) {
          // Wait cleanly for user tap to unlock iOS audio
        } else if (tourAudio.waitFrozen) {
          // Red-Line Rule 7: freeze visual progress while audio is LOADING/BUFFERING
        } else if (tourAudio.state === AUDIO_STATES.PLAYING) {
          const stStart = getStationStartMs(activeAudioStation, L);
          const audioMs = stStart + tourAudio.getCurrentTimeSec() * 1000;
          state.learning.tourElapsedMs = clamp(audioMs, 0, totalMs);
          applyTourFrame(state.learning.tourElapsedMs);
        }
      } else {
        const delta = Math.max(0, Math.min(250, nowMs - tourLastFrameMs));
        tourLastFrameMs = nowMs;
        state.learning.tourElapsedMs += delta * state.preferences.speed;
        if (state.learning.tourElapsedMs >= totalMs) {
          state.learning.tourElapsedMs = totalMs;
          applyTourFrame(totalMs);
          state.learning.tourPaused = true;
          updatePlayBtn();
        } else {
          applyTourFrame(state.learning.tourElapsedMs);
        }
      }
    } else if (dirty3D) {
      renderAll(dirtyUI);
    }
    scene3d.tick(nowMs);
    rafId = window.requestAnimationFrame(loop);
  }

  // Initial render
  updateStaticI18n();
  $('scrub-time').textContent = `0:00 / ${formatClock(getTotalTourMs(state.preferences.lang) / 1000)}`;
  scene3d.applyCameraPreset('iso', state.scientific.station, state.scientific.mode);
  renderAll(true);

  // Public inspection API (mutating QA helpers strictly gated behind ?debug=1)
  const simApi = {
    getState: () => ({
      scientific: { ...state.scientific },
      presentation: { ...state.presentation },
      learning: {
        tourActive: state.learning.tourActive,
        tourPaused: state.learning.tourPaused,
        tourBeat: state.learning.tourBeat,
        tourElapsedMs: Math.round(state.learning.tourElapsedMs),
        answeredCount: Object.keys(state.learning.quizAnswers).length,
      },
      preferences: { ...state.preferences },
    }),
    getAudioState: () => tourAudio.getAudioState(),
    getSceneMetrics: () => ({
      ...scene3d.getMetrics(),
      cutawayScale: { ...cutaway.lastScale },
    }),
    getSolvedSummary: () => ({
      station: state.scientific.station,
      mode: state.scientific.mode,
      angles: currentSolved?.angles ? { ...currentSolved.angles } : null,
      lengths: currentSolved?.lengths ? { ...currentSolved.lengths } : null,
      region: currentSolved?.meta?.projectionRegion ?? null,
    }),
    getTourScriptManifest,
  };
  if (state.meta.debug) {
    simApi.__debugSet = (patch = {}) => {
      if (patch.station !== undefined) state.scientific.station = clamp(patch.station, 0, 5);
      if (patch.mode) state.scientific.mode = patch.mode;
      if (patch.foldPhi !== undefined) state.scientific.foldPhi = clamp(patch.foldPhi, 15, 180);
      if (patch.pParam !== undefined) state.scientific.pParam = clamp(patch.pParam, 0, 1);
      if (patch.slopeT !== undefined) state.scientific.slopeT = clamp(patch.slopeT, 0, 1);
      if (patch.zN !== undefined) state.scientific.zN = clamp(patch.zN, -3, 3);
      renderAll(true);
    };
  }
  window.__sim = simApi;
  window.__ready = true;
  rafId = window.requestAnimationFrame(loop);

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    tourAudio.dispose();
    scene3d.dispose();
  };
}
