/**
 * Layer 1 Content, i18n Parity, License Manifest & Rule 31 Zero-Leakage Regression Gate
 * Windows-safe ESM dynamic imports via pathToFileURL.
 * Run: node scripts/verify_content_regression.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const failures = [];
const fail = (msg) => failures.push(msg);

// 1. Load modules safely via pathToFileURL
const i18nUrl = pathToFileURL(path.join(ROOT, 'src', 'i18n.js')).href;
const currUrl = pathToFileURL(path.join(ROOT, 'src', 'curriculumData.js')).href;
const tourUrl = pathToFileURL(path.join(ROOT, 'src', 'storyTour.js')).href;

const { UI_TEXT } = await import(i18nUrl);
const { STATION_NOTES, TRAP_CARDS, GLOSSARY_TERMS, QUIZ_MC, QUIZ_LQ } = await import(currUrl);
const { TOUR_BEATS } = await import(tourUrl);

// 2. Strict 1:1 zh-HK / en UI_TEXT parity
const zhKeys = new Set(Object.keys(UI_TEXT['zh-HK']));
const enKeys = new Set(Object.keys(UI_TEXT.en));
for (const k of zhKeys) {
  if (!enKeys.has(k)) fail(`Missing EN i18n key: ${k}`);
}
for (const k of enKeys) {
  if (!zhKeys.has(k)) fail(`Missing zh-HK i18n key: ${k}`);
}

// 3. Static scan every tUi(..., 'key') call across src/*.js
const srcDir = path.join(ROOT, 'src');
const srcFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js'));
const tUiRegex = /tUi\([^,]+,\s*['"]([A-Za-z0-9_]+)['"]/g;
let tUiCallsChecked = 0;
for (const f of srcFiles) {
  const txt = fs.readFileSync(path.join(srcDir, f), 'utf8');
  let m;
  while ((m = tUiRegex.exec(txt)) !== null) {
    tUiCallsChecked++;
    const key = m[1];
    if (!zhKeys.has(key) || !enKeys.has(key)) {
      fail(`Undefined tUi key "${key}" referenced in src/${f}`);
    }
  }
}

// 4. Rule 31 zero-leakage scan on shipped runtime files (index.html + src/*.js)
const bannedPatterns = [
  { name: 'share-btn', re: /btn-share|share-modal/i },
  { name: 'iframe-copy', re: /<iframe/i },
  { name: 'third-party-brand', re: /\bMathVow\b|\bFacebook\b/i },
  { name: 'ai-watermark', re: /豆包/ },
  { name: 'internal-worksheet', re: /\bSM16\b/i },
  { name: 'repo-leak', re: /github\.com|Tai-sura|UniplusMathsmap/i },
  { name: 'unsafe-json-url', re: /Object\.assign\([^)]*JSON\.parse/i },
];
const runtimeFiles = ['index.html', 'voice-review.html', ...srcFiles.map((f) => path.join('src', f))].filter((rel) =>
  fs.existsSync(path.join(ROOT, rel))
);
for (const rel of runtimeFiles) {
  const full = path.join(ROOT, rel);
  const content = fs.readFileSync(full, 'utf8');
  for (const bp of bannedPatterns) {
    if (bp.re.test(content)) {
      fail(`Rule 31 / Safety leak (${bp.name}) found in ${rel}`);
    }
  }
  // No external CDN URLs in runtime HTML/JS
  if (/https?:\/\/(cdn\.|unpkg\.com|cdnjs\.cloudflare|fonts\.googleapis)/i.test(content)) {
    fail(`External CDN reference found in ${rel} (must be 100% offline self-hosted)`);
  }
}

// 5. Verify curriculum bilingual completeness
for (const n of STATION_NOTES) {
  if (!n.title.zh || !n.title.en || !n.summary.zh || !n.summary.en) fail(`Incomplete note S${n.station}`);
}
for (const tc of TRAP_CARDS) {
  if (!tc.title.zh || !tc.title.en || !tc.why.zh || !tc.fix.en) fail(`Incomplete trap card ${tc.id}`);
}
for (const g of GLOSSARY_TERMS) {
  if (!g.zh || !g.en || !g.desc.zh || !g.desc.en) fail(`Incomplete glossary term ${g.en}`);
}
for (const q of QUIZ_MC) {
  if (q.options.length !== 4 || q.answer < 0 || q.answer > 3) fail(`Invalid MC item ${q.id}`);
  if (!q.prompt.zh || !q.prompt.en || !q.explain.zh || !q.explain.en) fail(`Incomplete MC bilingual ${q.id}`);
}
for (const lq of QUIZ_LQ) {
  if (!lq.prompt.zh || !lq.prompt.en || !lq.steps.zh.length || !lq.steps.en.length) fail(`Incomplete LQ ${lq.id}`);
}
for (const b of TOUR_BEATS) {
  if (!b.sub.zh || !b.sub.en || b.dur <= 0 || b.dur > 30) fail(`Invalid tour beat ${b.id}`);
}

// 5b. Verify mastered bilingual audio manifest and all 12 MP3 files
let audioTracksChecked = 0;
const audioManifestPath = path.join(ROOT, 'audio', 'manifest.json');
if (!fs.existsSync(audioManifestPath)) {
  fail('Missing audio/manifest.json');
} else {
  const am = JSON.parse(fs.readFileSync(audioManifestPath, 'utf8'));
  const tracks = Array.isArray(am.tracks) ? am.tracks : [];
  if (tracks.length !== 12) fail(`Expected 12 tracks in audio/manifest.json, got ${tracks.length}`);
  const beatCountByStation = [0, 0, 0, 0, 0, 0];
  for (const b of TOUR_BEATS) beatCountByStation[b.station]++;
  for (const tr of tracks) {
    audioTracksChecked++;
    const fp = path.join(ROOT, tr.outFile || '');
    if (!fs.existsSync(fp) || fs.statSync(fp).size < 10000) fail(`Missing or tiny MP3: ${tr.outFile}`);
    if (typeof tr.lufs !== 'number' || tr.lufs < -21.2 || tr.lufs > -19.8) {
      fail(`${tr.id}: LUFS ${tr.lufs} outside [-21.2, -19.8]`);
    }
    if (typeof tr.peakDbfs !== 'number' || tr.peakDbfs > -1.0) {
      fail(`${tr.id}: peakDbfs ${tr.peakDbfs} exceeds -1.0`);
    }
    const cueLen = Array.isArray(tr.cuesTiming) ? tr.cuesTiming.length : 0;
    if (cueLen !== beatCountByStation[tr.sceneIdx]) {
      fail(`${tr.id}: cuesTiming length ${cueLen} != station beats ${beatCountByStation[tr.sceneIdx]}`);
    }
  }
}

// 6. Verify ASSET-LICENSE-MANIFEST.json and required files exist
const manifestPath = path.join(ROOT, 'ASSET-LICENSE-MANIFEST.json');
if (!fs.existsSync(manifestPath)) {
  fail('Missing ASSET-LICENSE-MANIFEST.json');
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.assets) || manifest.assets.length < 7) {
    fail('ASSET-LICENSE-MANIFEST.json incomplete');
  }
}

for (const reqFile of [
  'vendor/three/three.module.js',
  'vendor/three/addons/controls/OrbitControls.js',
  'assets/fonts/caveat.woff2',
  'assets/logo/Uniplus_Edu_Logo_transparent.png',
  'assets/mascot/darwin_idle.webp',
  'assets/mascot/darwin_warn.webp',
  'assets/mascot/darwin_victory.webp',
  'voice-review.html',
]) {
  if (!fs.existsSync(path.join(ROOT, reqFile))) fail(`Missing offline asset: ${reqFile}`);
}

const summary = {
  ok: failures.length === 0,
  filesChecked: runtimeFiles.length,
  i18nKeysZh: zhKeys.size,
  i18nKeysEn: enKeys.size,
  tUiCallsChecked,
  notes: STATION_NOTES.length,
  trapCards: TRAP_CARDS.length,
  glossaryTerms: GLOSSARY_TERMS.length,
  quizMC: QUIZ_MC.length,
  quizLQ: QUIZ_LQ.length,
  tourBeats: TOUR_BEATS.length,
  audioTracksChecked,
  failures: failures.length,
};

console.log(JSON.stringify(summary, null, 2));
if (failures.length > 0) {
  for (const f of failures) console.error('FAIL:', f);
  process.exit(1);
}
