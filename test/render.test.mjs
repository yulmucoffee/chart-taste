// Every example and every catalog spec renders cleanly, light and dark; the editor's notes fire
// when they should; errors explain themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, renderHTML, darkVariant, CATALOG, FACET_EXAMPLE } from '../skills/chart-taste/scripts/lib/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = path.join(root, 'skills/chart-taste/assets/examples');
const readFile = (p) => fs.readFileSync(path.resolve(examples, p), 'utf8');

function assertClean(res, label) {
  assert.match(res.svg, /^<svg /, label);
  assert.doesNotMatch(res.svg, /NaN|undefined|Infinity|\[object Object\]/, label);
  assert.match(res.svg, /<title[ >]/, `${label}: has an accessible title`);
  assert.ok(res.width > 0 && res.height > 0, label);
  const loud = res.warnings.filter((w) => w.level !== 'info');
  assert.deepEqual(loud.map((w) => `${w.code} ${w.message}`), [], label);
}

for (const file of fs.readdirSync(examples).filter((f) => f.endsWith('.json'))) {
  test(`example ${file}`, () => {
    const spec = JSON.parse(readFile(file));
    assertClean(render(spec, { readFile, baseDir: examples }), file);
    const dark = darkVariant(spec);
    if (dark) assertClean(render(dark, { readFile, baseDir: examples }), `${file} (dark)`);
  });
}

for (const entry of CATALOG) {
  test(`catalog example: ${entry.type}`, () => {
    const res = render(entry.example);
    assert.match(res.svg, /^<svg /);
    assert.doesNotMatch(res.svg, /NaN|undefined|Infinity/);
    assert.deepEqual(res.warnings.filter((w) => w.level === 'error'), []);
  });
}

test('small multiples example', () => {
  const res = render(FACET_EXAMPLE);
  assert.doesNotMatch(res.svg, /NaN|undefined/);
});

test('rendering is deterministic: the same spec gives the same SVG, ids come from the spec', () => {
  const spec = JSON.parse(readFile('line-solar-overtakes-wind.json'));
  const a = render(spec, { readFile }).svg;
  assert.equal(render(spec, { readFile }).svg, a);
  const id = (svg) => /<title id="([^"]+)-t"/.exec(svg)[1];
  assert.notEqual(id(render({ ...spec, title: 'Another title' }, { readFile }).svg), id(a));
  assert.equal(id(render(spec, { readFile, id: 'chart' }).svg), 'chart');
  assert.equal(id(render(spec, { readFile, id: 'a b"<c' }).svg), 'a-b--c');
});

test('every size preset renders', () => {
  const spec = JSON.parse(readFile('bar-solar-share.json'));
  for (const size of ['default', 'doc', 'small', 'mobile', 'wide', 'square', 'x', 'social', 'slide']) {
    const res = render({ ...spec, size });
    assert.doesNotMatch(res.svg, /NaN|undefined/, size);
  }
});

// The lowest edge of the plot's visible marks: rects, lines, circles and text baselines.
function plotBottom(svg) {
  const plot = svg.slice(svg.indexOf('<g class="ct-plot'));
  const num = (tag, name) => Number((new RegExp(`\\s${name}="(-?[\\d.]+)"`).exec(tag) || [])[1] ?? NaN);
  let bottom = 0;
  for (const [tag] of plot.matchAll(/<(rect|line|circle|text)\b[^>]*>/g)) {
    if (/fill="(transparent|none)"/.test(tag) && !/stroke="#/.test(tag) || /opacity="0"/.test(tag)) continue;
    const b = tag.startsWith('<rect') ? num(tag, 'y') + num(tag, 'height')
      : tag.startsWith('<line') ? Math.max(num(tag, 'y1'), num(tag, 'y2'))
      : tag.startsWith('<circle') ? num(tag, 'cy') + num(tag, 'r')
      : num(tag, 'y') + 0.25 * (num(tag, 'font-size') || 12);
    if (Number.isFinite(b)) bottom = Math.max(bottom, b);
  }
  return bottom;
}

test('at fixed sizes the plot stays above the source line', () => {
  for (const file of fs.readdirSync(examples).filter((f) => f.endsWith('.json'))) {
    const spec = JSON.parse(readFile(file));
    for (const size of ['x', 'wide', 'slide', 'square', 'portrait']) {
      const res = render({ ...spec, size }, { readFile, baseDir: examples });
      const source = /<text[^>]*\sy="([\d.]+)"[^>]*font-size="([\d.]+)"[^>]*class="ct-source"/.exec(res.svg);
      const top = source ? Number(source[1]) - Number(source[2]) : res.height;
      assert.ok(plotBottom(res.svg) <= top + 1, `${file} @${size}: plot ends at ${plotBottom(res.svg).toFixed(0)}, source starts at ${top.toFixed(0)}`);
    }
  }
});

test('a table too long for a fixed size says how many rows are left out', () => {
  const data = Array.from({ length: 40 }, (_, i) => ({ name: `Item ${i + 1}`, value: 100 - i }));
  const res = render({ type: 'table', title: 'Forty rows do not fit in a post', data, size: 'x' });
  assert.ok(res.meta.shown < 40 && res.meta.rows === 40, `shown ${res.meta.shown} of ${res.meta.rows}`);
  assert.match(res.svg, new RegExp(`\\+${40 - res.meta.shown} more rows`));
  assert.ok(res.warnings.some((w) => w.code === 'CT202'));
  assert.equal(res.table.rows.length, 40, 'the data table keeps every row');
});

test('kpi tiles fill a fixed frame, all numbers at one size', () => {
  const spec = JSON.parse(readFile('kpi-2025.json'));
  const sizes = (svg) => [...svg.matchAll(/<text[^>]*font-size="([\d.]+)"[^>]*class="ct-num ct-kpi-value"/g)].map((m) => +m[1]);
  const plain = render(spec), slide = render({ ...spec, size: 'slide' });
  assert.equal(plain.meta.columns, 2);
  assert.equal(new Set(sizes(slide.svg)).size, 1);
  assert.ok(sizes(slide.svg)[0] > Math.max(...sizes(plain.svg)) * 1.5, 'a slide has room for bigger numbers');
  assert.equal(render({ ...spec, size: 'portrait' }).meta.columns, 1);
  for (const size of ['x', 'wide', 'square', 'social']) assert.deepEqual(render({ ...spec, size }).warnings, [], size);
});

test('text is escaped', () => {
  const res = render({ type: 'bar', title: 'A <script>alert(1)</script> & "B" grew', data: [{ k: '<b>', v: 1 }, { k: 'c', v: 2 }], x: 'v', y: 'k' });
  assert.doesNotMatch(res.svg, /<script>|<b>/);
  assert.match(res.svg, /&lt;script&gt;/);
});

test('HTML output has both themes and a data table', () => {
  const spec = JSON.parse(readFile('bar-solar-share.json'));
  const { html } = renderHTML(spec);
  assert.match(html, /^<!doctype html>/i);
  assert.equal((html.match(/<svg /g) || []).length, 2);
  assert.match(html, /<table/);
  assert.match(html, /prefers-color-scheme/);
});

test('editorial notes', () => {
  const codes = (spec) => render(spec).warnings.map((w) => `${w.code}:${w.level}`);
  const rows = [{ m: 1, v: 2, w: 5 }, { m: 2, v: 3, w: 6 }];
  assert.ok(codes({ type: 'line', title: 'Revenue by month', data: rows, x: 'm', y: 'v' }).includes('CT002:warn'), 'label-like title');
  assert.ok(codes({ type: 'line', title: 'Revenue rose', data: rows, x: 'm', y: 'v', y2: 'w' }).includes('CT006:error'), 'dual axis');
  assert.ok(codes({ type: 'line', title: 'TODO', data: rows, x: 'm', y: 'v' }).includes('CT007:warn'), 'placeholder');
  assert.ok(codes({ type: 'line', data: rows, x: 'm', y: 'v' }).includes('CT001:warn'), 'no title');
  const clean = codes({ type: 'line', title: 'Revenue doubled in a month', subtitle: 'Revenue, $M', source: 'Company filings', data: rows, x: 'm', y: 'v' });
  assert.deepEqual(clean.filter((c) => !c.endsWith(':info')), []);
});

test('an unknown type lists the real ones', () => {
  assert.throws(() => render({ type: 'radar', data: [] }), (e) => e.name === 'SpecError' && /bar/.test(e.hint) && /slope/.test(e.hint));
});

test('aliases resolve', () => {
  const rows = [{ k: 'a', t: 2020, v: 1 }, { k: 'a', t: 2025, v: 2 }, { k: 'b', t: 2020, v: 2 }, { k: 'b', t: 2025, v: 1 }];
  const res = render({ type: 'slopegraph', title: 'B fell while A rose', data: rows, x: 't', y: 'v', series: 'k' });
  assert.equal(res.meta.type, 'slope');
});
