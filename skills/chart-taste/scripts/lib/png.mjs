// PNG export without bundling a browser: Playwright if the project has it, else a local
// Chrome / Chromium / Edge in headless mode, else rsvg-convert. Node built-ins only.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function which(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() || null : null;
}

export function findChrome() {
  const env = process.env.CHART_TASTE_CHROME || process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env && fs.existsSync(env)) return env;
  const cands = [];
  if (process.platform === 'darwin') {
    cands.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
  } else if (process.platform === 'win32') {
    const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    for (const base of pf) cands.push(path.join(base, 'Google/Chrome/Application/chrome.exe'), path.join(base, 'Microsoft/Edge/Application/msedge.exe'), path.join(base, 'Chromium/Application/chrome.exe'));
  } else {
    for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']) {
      const p = which(c);
      if (p) cands.push(p);
    }
    cands.push('/opt/google/chrome/chrome', '/snap/bin/chromium');
    try {
      for (const d of fs.readdirSync('/opt/pw-browsers')) if (d.startsWith('chromium')) cands.push(`/opt/pw-browsers/${d}/chrome-linux/chrome`, `/opt/pw-browsers/${d}/chrome-linux64/chrome`);
    } catch { /* none */ }
    cands.push('/opt/pw-browsers/chromium');
  }
  return cands.find((p) => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  }) ?? null;
}

function loadPlaywright() {
  for (const base of [path.join(process.cwd(), 'noop.js'), import.meta.url]) {
    try {
      return createRequire(base)('playwright');
    } catch { /* try next */ }
  }
  return null;
}

const page = (svg, w, h) => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head><body style="width:${w}px;height:${h}px">${svg}</body></html>`;

// Returns the method used. Throws with a helpful message when nothing can rasterize.
export async function svgToPng(svg, { width, height, scale = 2, out }) {
  const w = Math.round(width), h = Math.round(height);
  const pw = process.env.CHART_TASTE_NO_PLAYWRIGHT ? null : loadPlaywright();
  if (pw?.chromium) {
    let browser;
    try {
      try {
        browser = await pw.chromium.launch();
      } catch (e) {
        // Playwright is installed but its own browser is not: use the system Chrome.
        const exe = findChrome();
        if (!exe) throw e;
        browser = await pw.chromium.launch({ executablePath: exe });
      }
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
      const p = await ctx.newPage();
      await p.setContent(page(svg, w, h));
      await p.evaluate(() => document.fonts && document.fonts.ready);
      await p.locator('svg').first().screenshot({ path: out, omitBackground: true });
      await browser.close();
      return 'playwright';
    } catch (e) {
      if (browser) await browser.close().catch(() => {});
      if (!findChrome()) throw e;
    }
  }
  const chrome = findChrome();
  if (chrome) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chart-taste-'));
    const htmlPath = path.join(dir, 'chart.html');
    fs.writeFileSync(htmlPath, page(svg, w, h));
    const args = (headless) => [headless, '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
      `--user-data-dir=${path.join(dir, 'profile')}`, `--force-device-scale-factor=${scale}`, `--window-size=${w},${h}`, '--default-background-color=00000000',
      `--screenshot=${path.resolve(out)}`, pathToFileURL(htmlPath).href];
    for (const headless of ['--headless=new', '--headless']) {
      const r = spawnSync(chrome, args(headless), { encoding: 'utf8', timeout: 60000 });
      if (r.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 0) {
        fs.rmSync(dir, { recursive: true, force: true });
        return 'chrome';
      }
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const rsvg = which('rsvg-convert');
  if (rsvg) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chart-taste-'));
    const svgPath = path.join(dir, 'chart.svg');
    fs.writeFileSync(svgPath, svg);
    const r = spawnSync(rsvg, ['-z', String(scale), '-o', out, svgPath], { encoding: 'utf8' });
    fs.rmSync(dir, { recursive: true, force: true });
    if (r.status === 0) return 'rsvg-convert';
  }
  throw new Error('PNG export needs Chrome, Chromium, Edge, Playwright or rsvg-convert, and none was found. Write .svg or .html instead (both open in any browser), or set CHART_TASTE_CHROME to a Chrome binary.');
}
