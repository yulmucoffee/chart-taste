#!/usr/bin/env node
// Builds the README's composite images in docs/img from chart PNGs: before-after.png,
// before-after-ko.png and social.png (the 1280×640 repository preview). Needs Playwright.
//
//   python3 scripts/readme/before.py owid-energy-data.csv /tmp/before.png
//   python3 scripts/readme/before.py owid-energy-data.csv /tmp/before-ko.png --ko
//   node scripts/build-gallery.mjs --png          # the "after" charts in docs/img
//   node scripts/readme/compose.mjs /tmp/before.png /tmp/before-ko.png
//   python3 scripts/optimize-png.py --colors 256 docs/img/before-after.png docs/img/before-after-ko.png docs/img/social.png
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const img = path.join(root, 'docs/img');
const [before, beforeKo] = process.argv.slice(2);
if (!before || !beforeKo) {
  console.error('usage: node scripts/readme/compose.mjs <before.png> <before-ko.png>');
  process.exit(2);
}

function playwright() {
  for (const base of [path.join(process.cwd(), 'noop.js'), import.meta.url]) {
    try { return createRequire(base)('playwright'); } catch { /* next */ }
  }
  console.error('Playwright is needed: npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const uri = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
const FONT = 'Inter, Pretendard, "Helvetica Neue", Arial, sans-serif';

const beforeAfter = ({ before, after, labels }) => `<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; background: #fff; }
body { font-family: ${FONT}; color: #1b1a17; -webkit-font-smoothing: antialiased; }
.wrap { display: inline-grid; grid-template-columns: 680px 680px; column-gap: 36px; row-gap: 14px; padding: 32px 36px 36px; background: #fff; }
.cap { display: flex; align-items: baseline; gap: 10px; font-size: 15px; }
.cap b { font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.cap span { color: #6b665d; }
.before b { color: #86817a; } .after b { color: #ca4116; }
.card { border-radius: 10px; overflow: hidden; box-shadow: 0 0 0 1px #e4e0d6, 0 6px 24px rgba(40, 32, 20, .07); align-self: start; }
.card img { display: block; width: 680px; }
</style></head><body><div class="wrap" id="shot">
<div class="cap before"><b>Before</b><span>${labels[0]}</span></div>
<div class="cap after"><b>After</b><span>${labels[1]}</span></div>
<div class="card"><img src="${uri(before)}"></div>
<div class="card"><img src="${uri(after)}"></div>
</div></body></html>`;

const social = ({ chart }) => `<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; }
body { font-family: ${FONT}; -webkit-font-smoothing: antialiased; }
.card { width: 1280px; height: 640px; box-sizing: border-box; background: #faf8f3; color: #1b1a17; display: grid;
  grid-template-columns: 500px 1fr; align-items: center; padding: 0 56px 0 72px; gap: 40px; position: relative; overflow: hidden; }
.card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 10px; background: #e4572e; }
h1 { font-size: 72px; line-height: 1; letter-spacing: -0.025em; margin: 0 0 22px; font-weight: 800; }
.tag { font-size: 36px; line-height: 1.18; font-weight: 700; margin: 0 0 22px; letter-spacing: -0.01em; }
.tag em { font-style: normal; color: #ca4116; }
.sub { font-size: 21px; line-height: 1.45; color: #57534b; margin: 0 0 34px; }
code { font: 500 19px/1 "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace; background: #efebe2; padding: 10px 14px; border-radius: 8px; display: inline-block; }
.chart { justify-self: end; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px #e4e0d6, 0 18px 50px rgba(40, 32, 20, .12); }
.chart img { display: block; width: 640px; }
</style></head><body><div class="card" id="shot">
<div>
<h1>chart-taste</h1>
<p class="tag">Charts that <em>state the finding.</em></p>
<p class="sub">An Agent Skill and a zero-dependency renderer that give Claude Code, Codex, Cursor and other agents a newsroom's chart taste.</p>
<code>npx skills add yulmucoffee/chart-taste</code>
</div>
<div class="chart"><img src="${uri(chart)}"></div>
</div></body></html>`;

const jobs = [
  { out: 'before-after.png', scale: 2, html: beforeAfter({ before, after: path.join(img, 'line-solar-overtakes-wind.png'), labels: ['the default chart an agent draws', 'the same data, with chart-taste'] }) },
  { out: 'before-after-ko.png', scale: 2, html: beforeAfter({ before: beforeKo, after: path.join(img, 'column-korea-solar-ko.png'), labels: ['에이전트가 그리는 기본 차트', '같은 데이터, chart-taste로'] }) },
  { out: 'social.png', scale: 1, html: social({ chart: path.join(img, 'line-solar-overtakes-wind.png') }) },
];

const { chromium } = playwright();
const browser = await chromium.launch();
for (const job of jobs) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: job.scale });
  await page.setContent(job.html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await (await page.$('#shot')).screenshot({ path: path.join(img, job.out) });
  await page.close();
  console.log(`wrote docs/img/${job.out}`);
}
await browser.close();
