'use strict';
/* Regression tests for the 2026-12-16 screenshot: background removal ate
   the forehead/hair and left ragged edges on a close-up portrait.
   Run: node test/bg-refine.test.js */
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const pure = src.split(/PURE-START.*\n/)[1].split(/\/\* =+ PURE-END/)[0];
const api = new Function(pure +
  '\nreturn { computeBgAlpha, refineAiAlpha, sampleCornerColor, isSkinTone };')();

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('ok -', name); }
  else { failed++; console.log('FAIL -', name); }
}
function makeImage(w, h, fill) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const [r, g, b] = fill(x, y);
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  }
  return data;
}
const SKIN = [176, 118, 84], HAIR = [28, 22, 20], WALL = [205, 198, 188];

/* 1. Fallback must not eat a skin face against a light wall, even though
      skin is within the old tolerance-30 threshold (~55) of the wall. */
{
  const w = 200, h = 260;
  const data = makeImage(w, h, (x, y) => {
    const dx = (x - 100) / 62, dy = (y - 120) / 85;
    if (dx * dx + dy * dy < 1) return y < 62 ? HAIR : SKIN; /* hair cap + face */
    return WALL;
  });
  const sample = api.sampleCornerColor(data, w, h);
  const alpha = api.computeBgAlpha(data, w, h, sample, 30, 3);
  check('fallback keeps forehead skin opaque', alpha[80 * w + 100] > 200);
  check('fallback keeps hair cap opaque', alpha[45 * w + 100] > 200);
  check('fallback clears wall corner', alpha[5 * w + 5] < 40);
  check('fallback clears wall beside face', alpha[120 * w + 8] < 40);
}

/* 2. AI refine fills a transparent hole punched in the forehead. */
{
  const w = 200, h = 260;
  const rgb = makeImage(w, h, (x, y) => {
    const dx = (x - 100) / 62, dy = (y - 120) / 85;
    if (dx * dx + dy * dy < 1) return y < 62 ? HAIR : SKIN;
    return WALL;
  });
  const alphaIn = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - 100) / 62, dy = (y - 120) / 85;
    alphaIn[y * w + x] = dx * dx + dy * dy < 1 ? 255 : 0;
  }
  /* punch the forehead hole + shave the hairline, like the screenshot */
  for (let y = 38; y < 92; y++) for (let x = 72; x < 128; x++) alphaIn[y * w + x] = 0;
  const out = api.refineAiAlpha(rgb, alphaIn, w, h);
  check('refine fills forehead hole', out[80 * w + 100] > 200);
  check('refine rescues shaved hairline', out[48 * w + 100] > 200);
  check('refine keeps wall transparent', out[10 * w + 10] < 40);
  check('refine keeps face opaque', out[140 * w + 100] > 200);
}

/* 3. Speckles in the background are removed; a real ear-sized island stays. */
{
  const w = 200, h = 200;
  const rgb = makeImage(w, h, () => WALL);
  const alphaIn = new Uint8ClampedArray(w * h);
  for (let y = 60; y < 160; y++) for (let x = 60; x < 140; x++) alphaIn[y * w + x] = 255;
  alphaIn[10 * w + 10] = 255; alphaIn[10 * w + 11] = 255; /* speckle */
  for (let y = 90; y < 118; y++) for (let x = 30; x < 44; x++) alphaIn[y * w + x] = 255; /* ear */
  const out = api.refineAiAlpha(rgb, alphaIn, w, h);
  check('refine removes speckle', out[10 * w + 10] < 40);
  check('refine keeps ear-sized island', out[104 * w + 37] > 200);
  check('refine keeps subject', out[110 * w + 100] > 200);
}

/* 4. Faint halo fringe is killed, firm subject stays firm. */
{
  const w = 120, h = 120;
  const rgb = makeImage(w, h, () => WALL);
  const alphaIn = new Uint8ClampedArray(w * h).fill(10); /* halo everywhere */
  for (let y = 30; y < 90; y++) for (let x = 30; x < 90; x++) alphaIn[y * w + x] = 250;
  const out = api.refineAiAlpha(rgb, alphaIn, w, h);
  check('refine kills halo', out[5 * w + 5] < 10);
  check('refine keeps firm subject', out[60 * w + 60] > 240);
}

/* 5. Pale forehead against a white wall survives the fallback. */
{
  const w = 200, h = 260;
  const data = makeImage(w, h, (x, y) => {
    const dx = (x - 100) / 62, dy = (y - 120) / 85;
    return dx * dx + dy * dy < 1 ? [250, 235, 225] : [255, 255, 255];
  });
  const sample = api.sampleCornerColor(data, w, h);
  const alpha = api.computeBgAlpha(data, w, h, sample, 30, 3);
  check('fallback keeps pale forehead', alpha[100 * w + 100] > 200);
  check('fallback clears white wall', alpha[5 * w + 5] < 40);
}

/* 6. Refine does not rescue wall-colored pixels: enclosed wall patch
      (arm loop) and beige-wall fringe stay transparent. */
{
  const w = 200, h = 200;
  const WALL2 = [214, 178, 148]; /* beige: passes skin tests */
  const rgb = makeImage(w, h, () => WALL2);
  const alphaIn = new Uint8ClampedArray(w * h);
  /* subject block with an enclosed wall hole */
  for (let y = 40; y < 170; y++) for (let x = 50; x < 150; x++) alphaIn[y * w + x] = 255;
  for (let y = 90; y < 120; y++) for (let x = 85; x < 115; x++) alphaIn[y * w + x] = 0;
  const sample = { r: WALL2[0], g: WALL2[1], b: WALL2[2] };
  const out = api.refineAiAlpha(rgb, alphaIn, w, h, sample);
  check('refine keeps enclosed wall hole transparent', out[105 * w + 100] < 40);
  check('refine grows no beige fringe', out[100 * w + 44] < 40);
  check('refine keeps subject block', out[60 * w + 100] > 200);
}

/* 7. Corner sample: hair/shoulder corners do not poison the wall color. */
{
  const w = 200, h = 200;
  const data = makeImage(w, h, (x, y) => {
    if (x < 30 && y < 30) return HAIR;          /* hair top-left */
    if (x > 170 && y > 170) return [60, 60, 140]; /* shirt bottom-right */
    return WALL;
  });
  const sample = api.sampleCornerColor(data, w, h);
  const d = Math.hypot(sample.r - WALL[0], sample.g - WALL[1], sample.b - WALL[2]);
  check('corner sample is the wall color', d < 12);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
