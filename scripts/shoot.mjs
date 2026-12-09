#!/usr/bin/env node
// Dev tool: render spec files and screenshot them with Playwright (dev dependency only).
// usage: node scripts/shoot.mjs out-dir spec1.json [spec2.json ...] [--scale 2] [--theme dark]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, basename, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { render } from '../skills/chart-taste/scripts/lib/render.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const opt = (name, d) => {
  const i = args.indexOf(name);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const scale = Number(opt('--scale', 2));
const theme = opt('--theme', null);
const [outDir, ...files] = args;
mkdirSync(outDir, { recursive: true });
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: scale });
for (const f of files) {
  const spec = JSON.parse(readFileSync(f, 'utf8'));
  if (theme) spec.theme = theme;
  let res;
  try {
    res = render(spec, { readFile: (p, base) => readFileSync(resolve(base || '.', p), 'utf8'), baseDir: dirname(resolve(f)) });
  } catch (e) {
    console.error(`${f}: ${e.message}${e.hint ? ' — ' + e.hint : ''}`);
    if (!e.hint) console.error(e.stack);
    continue;
  }
  const name = basename(f).replace(/\.json$/, '') + (theme ? `-${theme}` : '');
  writeFileSync(`${outDir}/${name}.svg`, res.svg);
  await page.setViewportSize({ width: res.width, height: res.height });
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#fff}svg{display:block}</style></head><body>${res.svg}</body></html>`);
  await page.waitForTimeout(50);
  await page.screenshot({ path: `${outDir}/${name}.png`, clip: { x: 0, y: 0, width: res.width, height: res.height } });
  const w = res.warnings.map((w) => `  [${w.code}] ${w.message}`).join('\n');
  console.log(`${name}: ${res.width}x${res.height}${w ? '\n' + w : ''}`);
}
await browser.close();
