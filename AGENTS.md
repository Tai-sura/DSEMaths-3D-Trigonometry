# Uni+ 3D 三角宇宙 (`DSEMaths-3D-Trigonometry`) — Workspace Rules

Inherits Uni+ Interactive STEM Learning Engine V2.1 guardrails:

- All 3D trigonometric computations, feet of perpendiculars, projections, dihedral angles, trap comparisons, and moving-point extrema MUST derive from `src/trigEngine.js` (zero-DOM SSOT) using full IEEE-754 precision internally (display formatting only at output).
- All 2D geometric cutaway plots (`src/cutaway2d.js`) MUST maintain equal aspect ratio `sx === sy`.
- Support `zh-HK` and `en` seamlessly via `SessionStateStack`: language toggles MUST preserve all scientific sliders, station, and mode while updating `<html lang>` and dynamic `aria-label`s.
- Validate internal Deep Links via explicit allowlist (`src/stateManager.js`) — NEVER use unvalidated `JSON.parse`.
- **No Share / Embed UI & Brand/Code Protection**: Do NOT add any public Share / Embed buttons, modals, `<iframe>` copy generators, internal worksheet filenames (`SM16`), third-party reference brand names, AI watermark strings, or GitHub / repo / personal-owner links in shipped web files (`index.html`, `src/*.js`). Enforce zero leakage via `scripts/verify_content_regression.mjs`.
- Material ghosting / X-Ray overrides MUST save and restore `{ transparent, opacity, depthWrite, colorHex }` via `WeakMap`.
- Camera transitions and story tour playback MUST run on monotonic `performance.now()` (never clamped `dt`).
- Mobile (`< 768px`) MUST never overlay floating formula panels onto the 3D stage; reserve `76px` bottom-right WhatsApp safe zone, `>= 44×44` touch targets, `width: 100%` (never `100vw`), and `>= 68%` clear canvas in Theatre Mode.
