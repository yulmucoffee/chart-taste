// The project site (scripts/site/): its colors stay in step and readable, and the page it builds
// hides script-only controls and keeps spec JSON from ending its own <script> element.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrast } from '../skills/chart-taste/scripts/lib/color.mjs';
import { sitePage } from '../scripts/site/page.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(root, 'scripts/site/site.css'), 'utf8');

// The custom properties declared in the first rule whose selector matches, as { name: value }.
function vars(selector) {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `site.css has a "${selector}" rule`);
  const body = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const light = vars(':root');
const dark = vars('html[data-theme="dark"]');
const osDark = vars('  html:not([data-theme="light"])');
const print = vars('  html:root');

test('site: the dark theme and the OS dark mode use the same colors', () => {
  assert.ok(Object.keys(dark).length >= 9);
  assert.deepEqual(osDark, dark);
});

test('site: print uses the light colors on white', () => {
  assert.equal(print['--paper'], '#ffffff');
  for (const [name, value] of Object.entries(print)) {
    if (name !== '--paper') assert.equal(value, light[name], `${name} in print`);
  }
  for (const name of ['--ink', '--ink-2', '--ink-3', '--control', '--rule', '--wash', '--pen', '--pen-text']) {
    assert.ok(name in print, `print sets ${name}`);
  }
});

for (const [theme, colors] of [['light', light], ['dark', dark], ['print', { ...light, ...print }]]) {
  test(`site: ${theme} text and controls are readable`, () => {
    for (const bg of ['--paper', '--wash']) {
      for (const text of ['--ink', '--ink-2', '--ink-3', '--pen-text']) {
        const ratio = contrast(colors[text], colors[bg]);
        assert.ok(ratio >= 4.5, `${text} on ${bg}: ${ratio.toFixed(2)}:1`);
      }
      const ratio = contrast(colors['--control'], colors[bg]);
      assert.ok(ratio >= 3, `--control on ${bg}: ${ratio.toFixed(2)}:1`);
    }
  });
}

function page(specs = { a: { type: 'bar', title: 'A', data: [] } }) {
  const items = Object.keys(specs).map((name) => ({
    name, type: 'bar', kind: 'Bar', job: 'rank', light: { svg: '<svg></svg>' }, dark: { svg: '<svg></svg>' }, note: '',
  }));
  return sitePage({ items, specs, version: '0.0.0', css: '', playground: Object.keys(specs)[0] });
}

test('site: every control that needs the script is hidden without it', () => {
  const html = page();
  assert.match(html, /<div class="pg" data-js>/);
  assert.match(html, /<div class="filters"[^>]* data-js>/);
  assert.match(html, /classList\.add\('js'\)/);
  // Buttons inside the playground, the filters and the dialog are covered by their container;
  // the makeover's step buttons stay as its caption. Every other button carries data-js.
  const covered = /data-step=|data-filter=|id="(pg-reset|pg-copy|pg-svg|spec-close|spec-copy|spec-edit)"/;
  const bare = [...html.matchAll(/<button\b[^>]*>/g)].map((m) => m[0]).filter((b) => !b.includes('data-js') && !covered.test(b));
  assert.deepEqual(bare, []);
});

test('site: spec text cannot close the JSON script element', () => {
  const html = page({ x: { type: 'bar', title: '</script><script>alert(1)</script>', data: [] } });
  const json = html.slice(html.indexOf('<script type="application/json" id="specs">'));
  const body = json.slice(json.indexOf('>') + 1, json.indexOf('</script>'));
  assert.equal(JSON.parse(body).x.title, '</script><script>alert(1)</script>');
  assert.doesNotMatch(html, /alert\(1\)<\/script>/);
});
