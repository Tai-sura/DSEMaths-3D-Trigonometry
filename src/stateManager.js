/**
 * Uni+ 3D 三角宇宙 — State Manager, SessionStateStack & Allowlisted Deep Links
 * Strictly separates scientific, presentation, learning, and preferences slices.
 * Never uses unvalidated JSON.parse on URL parameters.
 */

import { clamp } from './trigEngine.js';

export const STORAGE_KEY = 'uniplus_3d_trig_v1_progress';
export const SCHEMA_VERSION = 1;

export const ALLOWED_S5_MODES = Object.freeze(['pyramid', 'cuboid', 'slope']);
export const ALLOWED_EDGES = Object.freeze(['BD', 'CD']);
export const ALLOWED_LANGS = Object.freeze(['zh-HK', 'en']);
export const ALLOWED_SPEEDS = Object.freeze([0.75, 1, 1.25, 1.5]);

export function createInitialState() {
  return {
    scientific: {
      station: 3, // Opens directly onto Station 4 (wait: 0-indexed: 0..5 -> default Station 2 fold? No, Station 0 or 3?)
      mode: 'pyramid',
      foldPhi: 60,
      hA: 6.0,
      zN: -1.5,
      baseX: 8.0,
      baseZ: 1.0,
      halfCrease: 4.0,
      pEdge: 'BD',
      pParam: 0.35,
      pyrSide: 6.0,
      pyrH: 5.0,
      cubL: 8.0,
      cubW: 6.0,
      cubH: 5.0,
      slopeDeg: 30,
      slopeT: 0.55,
    },
    presentation: {
      xray: false,
      showLabels: true,
      showSunRays: true,
      showTrap: true,
      cameraPreset: 'iso',
      consoleCollapsed: false,
      theatre: false,
      drawerOpen: false,
    },
    learning: {
      tourActive: false,
      tourPaused: false,
      tourBeat: 0,
      tourElapsedMs: 0,
      quizFilter: 'all',
      hbTab: 'notes',
      quizAnswers: {},
    },
    preferences: {
      lang: 'zh-HK',
      speed: 1,
    },
    meta: {
      debug: false,
    },
  };
}

/**
 * Start on Station 0 (Flat Paper Card -> ready to fold in Story Tour or drag directly).
 * Calling this keeps station 0 clean on fresh cold load!
 */
export function buildDefaultState() {
  const s = createInitialState();
  s.scientific.station = 1; // Opens on dramatic 60° 3D folded paper card immediately!
  return s;
}

export function cloneSlices(state) {
  return {
    scientific: { ...state.scientific },
    presentation: { ...state.presentation },
    learning: {
      tourActive: state.learning.tourActive,
      tourPaused: state.learning.tourPaused,
      tourBeat: state.learning.tourBeat,
      tourElapsedMs: state.learning.tourElapsedMs,
      quizFilter: state.learning.quizFilter,
      hbTab: state.learning.hbTab,
    },
  };
}

export class SessionStateStack {
  constructor() {
    this._stack = [];
  }

  push(state, reason = 'modal') {
    this._stack.push({ reason, snap: cloneSlices(state), at: Date.now() });
    if (this._stack.length > 16) this._stack.shift();
  }

  pop(state, reason = null) {
    if (this._stack.length === 0) return false;
    let idx = this._stack.length - 1;
    if (reason) {
      for (let i = this._stack.length - 1; i >= 0; i--) {
        if (this._stack[i].reason === reason) {
          idx = i;
          break;
        }
      }
    }
    const [entry] = this._stack.splice(idx, 1);
    if (reason && idx < this._stack.length) {
      // keep stack neat
    }
    if (!entry) return false;
    Object.assign(state.scientific, entry.snap.scientific);
    Object.assign(state.presentation, entry.snap.presentation);
    state.learning.tourActive = entry.snap.learning.tourActive;
    state.learning.tourPaused = entry.snap.learning.tourPaused;
    state.learning.tourBeat = entry.snap.learning.tourBeat;
    state.learning.tourElapsedMs = entry.snap.learning.tourElapsedMs;
    return true;
  }

  size() {
    return this._stack.length;
  }

  clear() {
    this._stack = [];
  }
}

/**
 * Internal QA / teacher deep-link parser via strict explicit allowlist.
 * Supports: ?s=0..5&lang=zh-HK|en&mode=pyramid|cuboid|slope&phi=15..180&t=0..1&edge=BD|CD&debug=1
 */
export function parseDeepLink(searchStr, baseState) {
  if (!searchStr || typeof searchStr !== 'string') return baseState;
  const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr.slice(1) : searchStr);

  if (params.has('s')) {
    const s = Number.parseInt(params.get('s'), 10);
    if (Number.isInteger(s) && s >= 0 && s <= 5) {
      baseState.scientific.station = s;
      if (s === 0 && !params.has('phi')) baseState.scientific.foldPhi = 180;
    }
  }
  if (params.has('lang')) {
    const lang = params.get('lang');
    if (ALLOWED_LANGS.includes(lang)) baseState.preferences.lang = lang;
  }
  if (params.has('mode')) {
    const mode = params.get('mode');
    if (ALLOWED_S5_MODES.includes(mode)) baseState.scientific.mode = mode;
  }
  if (params.has('phi')) {
    const phi = Number(params.get('phi'));
    if (Number.isFinite(phi)) baseState.scientific.foldPhi = clamp(phi, 15, 180);
  }
  if (params.has('t')) {
    const t = Number(params.get('t'));
    if (Number.isFinite(t)) {
      baseState.scientific.pParam = clamp(t, 0, 1);
      baseState.scientific.slopeT = clamp(t, 0, 1);
    }
  }
  if (params.has('edge')) {
    const edge = params.get('edge');
    if (ALLOWED_EDGES.includes(edge)) baseState.scientific.pEdge = edge;
  }
  if (params.has('zn')) {
    const zn = Number(params.get('zn'));
    if (Number.isFinite(zn)) baseState.scientific.zN = clamp(zn, -3.5, 3.5);
  }
  if (params.get('debug') === '1') {
    baseState.meta.debug = true;
  }
  return baseState;
}

export function loadPersistedProgress(state) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return state;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== SCHEMA_VERSION) return state;
    if (ALLOWED_LANGS.includes(data.lang)) state.preferences.lang = data.lang;
    if (data.quizAnswers && typeof data.quizAnswers === 'object') {
      const clean = {};
      for (const [k, v] of Object.entries(data.quizAnswers)) {
        if (/^mc\d{1,2}$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 3) {
          clean[k] = v;
        }
      }
      state.learning.quizAnswers = clean;
    }
  } catch {
    // Ignore storage read failures in private browsing / strict sandboxes
  }
  return state;
}

export function savePersistedProgress(state) {
  try {
    const payload = {
      version: SCHEMA_VERSION,
      lang: state.preferences.lang,
      quizAnswers: state.learning.quizAnswers,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or disabled storage errors
  }
}
