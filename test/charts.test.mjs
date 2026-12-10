// Chart-module regressions: each test renders a small spec that once crashed, drew in the wrong
// place or dropped data, and checks the behavior (positions, colors, warnings, errors), not the
// exact SVG.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { render } from '../skills/chart-taste/scripts/lib/index.mjs';
import { measure } from '../skills/chart-taste/scripts/lib/text.mjs';
import { extent, orderBy } from '../skills/chart-taste/scripts/lib/chartkit.mjs';

const frame = { title: 'A finding in plain words', subtitle: 'Measure, unit', source: 'Illustrative data' };
const draw = (spec) => render({ ...frame, ...spec });
const codes = (res) => res.warnings.map((w) => w.code);
const specError = (re) => (e) => e.name === 'SpecError' && re.test(e.message);
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// Every <text>: its content and box, measured with the renderer's own metrics.
function texts(svg) {
  const out = [];
  for (const [, a, body] of svg.matchAll(/<text\b([^>]*)>(.*?)<\/text>/gs)) {
    const attr = (name) => new RegExp(`\\s${name}="([^"]*)"`).exec(a)?.[1];
    const spans = [...body.matchAll(/<tspan\b([^>]*)>([^<]*)<\/tspan>/g)];
    const lines = (spans.length ? spans.map((m) => m[2]) : [body]).map(unescape);
    const size = Number(attr('font-size')), cls = attr('class') ?? '';
    const w = Math.max(...lines.map((l) => measure(l, size, Number(attr('font-weight') ?? 400), { tabular: /ct-num/.test(cls) })));
    const x = Number(attr('x')), y = Number(attr('y')), anchor = attr('text-anchor') ?? 'start';
    const dy = spans.length > 1 ? Number(/dy="([\d.]+)"/.exec(spans[1][1])[1]) : 0;
    const top = attr('dominant-baseline') === 'central' ? y - size / 2 : y - size * 0.75;
    const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    out.push({ text: lines.join(' '), lines, cls, x0, x1: x0 + w, y0: top, y1: top + size + dy * (lines.length - 1) });
  }
  return out;
}
const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function assertApart(list, label = '') {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) assert.ok(!overlaps(list[i], list[j]), `${label} "${list[i].text}" overlaps "${list[j].text}"`);
  }
}
const sourceTop = (res) => texts(res.svg).find((t) => /ct-source/.test(t.cls))?.y0 ?? res.height;

test('extent and orderBy', () => {
  assert.deepEqual(extent([3, null, '9', NaN, -2, Infinity, 7, undefined]), [-2, 7]);
  assert.deepEqual(extent([]), [Infinity, -Infinity]);
  assert.deepEqual(extent(Array.from({ length: 200000 }, (_, i) => i)), [0, 199999]);
  assert.deepEqual(orderBy(['A', 'B', 'C', 'D'], ['C', 'A']), ['C', 'A', 'B', 'D']);
  assert.deepEqual(orderBy([{ n: 1 }, { n: 2 }], [2], (d) => d.n).map((d) => d.n), [2, 1]);
});

test('dates in the spec are read in UTC, whatever the time zone', () => {
  const tz = process.env.TZ;
  process.env.TZ = 'Asia/Seoul';
  try {
    const data = [{ d: 'Feb 2024', v: 3 }, { d: 'Mar 2024', v: 5 }, { d: 'Apr 2024', v: 4 }];
    const res = draw({ type: 'line', data, x: 'd', y: 'v', annotations: [{ x: 'Mar 2024', series: 'v', text: 'peak' }] });
    assert.ok(texts(res.svg).some((t) => t.text === 'peak'));
    assert.doesNotMatch(draw({ type: 'line', data, x: { field: 'd', min: '2023-Q1' }, y: 'v' }).svg, /NaN/);
    assert.doesNotMatch(draw({ type: 'scatter', data, x: { field: 'd', min: '2024-01', max: '2024-06' }, y: 'v' }).svg, /NaN/);
    assert.throws(() => draw({ type: 'line', data, x: { field: 'd', min: 'soon' }, y: 'v' }), specError(/x\.min "soon" is not a date/));
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});

test('stacked bars stack negative values past zero and label the net total', () => {
  const data = [{ c: 'A', s: 'x', v: 10 }, { c: 'A', s: 'y', v: -4 }, { c: 'B', s: 'x', v: 6 }, { c: 'B', s: 'y', v: -8 }];
  for (const [type, x, y] of [['bar', 'v', 'c'], ['column', 'c', 'v']]) {
    const res = draw({ type, stack: true, series: 's', x, y, data });
    assert.equal((res.svg.match(/class="ct-bar"/g) || []).length, 4, `${type}: every segment is drawn`);
    assert.deepEqual(texts(res.svg).filter((t) => /ct-value/.test(t.cls)).map((t) => t.text).sort(), ['6', '−2'].sort(), type);
  }
  assert.throws(() => draw({ type: 'column', stack: 'normalize', series: 's', x: 'c', y: 'v', data }), specError(/100% stack needs values of zero or more/));
});

test('per-category colors apply to single-series bars and columns', () => {
  const data = [{ c: 'Spain', v: 20 }, { c: 'Germany', v: 15 }];
  assert.match(draw({ type: 'bar', data, x: 'v', y: 'c', colors: { Spain: '#ff0000' } }).svg, /#ff0000/i);
  assert.match(draw({ type: 'column', data, x: 'c', y: 'v', colors: { Spain: '#ff0000' } }).svg, /#ff0000/i);
});

test('bump period labels are thinned for monthly dates', () => {
  const months = Array.from({ length: 24 }, (_, i) => `${2023 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
  const data = months.flatMap((m, i) => ['A', 'B', 'C'].map((s, k) => ({ m, s, v: ((i + k) % 3) + 1 })));
  const ticks = texts(draw({ type: 'bump', data, x: 'm', y: 'v', series: 's' }).svg).filter((t) => /ct-tick/.test(t.cls));
  assert.ok(ticks.length > 1 && ticks.length < 24, `${ticks.length} period labels`);
  assertApart(ticks);
});

test('date categories are drawn in time order', () => {
  const data = [{ m: '2024-03', v: 5 }, { m: '2024-01', v: 3 }, { m: '2024-02', v: 4 }];
  const col = texts(draw({ type: 'column', data, x: 'm', y: 'v' }).svg).filter((t) => /ct-tick/.test(t.cls));
  assert.deepEqual(col.sort((a, b) => a.x0 - b.x0).map((t) => t.text), ['Jan', 'Feb', 'Mar']);
  const bar = texts(draw({ type: 'bar', data, x: 'v', y: 'm' }).svg).filter((t) => /ct-cat/.test(t.cls));
  assert.deepEqual(bar.sort((a, b) => a.y0 - b.y0).map((t) => t.text), ['Jan', 'Feb', 'Mar']);
});

test('value labels left of a dot or stick get room of their own', () => {
  const lollipop = draw({ type: 'lollipop', data: [{ c: 'Alphabet Incorporated', v: -100 }, { c: 'B', v: 20 }, { c: 'C', v: -30 }], x: 'v', y: 'c' });
  assertApart(texts(lollipop.svg).filter((t) => /ct-cat|ct-value/.test(t.cls)), 'lollipop');
  const range = draw({ type: 'range', y: 'level', low: 'low', high: 'high', size: 'mobile', data: [{ level: 'Junior', low: 10000, high: 30000 }, { level: 'Senior engineer', low: 25000, high: 90000 }] });
  assertApart(texts(range.svg).filter((t) => /ct-cat|ct-value/.test(t.cls)), 'range');
});

test('long end labels stay on the canvas', () => {
  const names = ['A series name that is far too long to fit beside the line at the end', '서울특별시 강남구 역삼동 주민센터 앞 대기오염 측정소 연평균 농도'];
  const rows = names.flatMap((s, k) => [2020, 2022, 2024].map((t, i) => ({ s, t, v: 10 + i * (k ? 2 : 3) })));
  for (const type of ['line', 'slope', 'bump']) {
    const res = draw({ type, data: rows, x: 't', y: 'v', series: 's' });
    for (const t of texts(res.svg)) assert.ok(t.x0 >= -1 && t.x1 <= res.width + 1, `${type}: "${t.text}" spans ${t.x0.toFixed(0)}..${t.x1.toFixed(0)} of ${res.width}`);
  }
});

test('a very long pyramid category leaves room for the bars', () => {
  const long = 'An extremely long category name that would take most of the width of the chart by itself';
  const data = [long, '20–29', '30–39'].flatMap((a) => [{ a, s: 'Men', v: 10 }, { a, s: 'Women', v: 12 }]);
  const res = draw({ type: 'pyramid', data, category: 'a', series: 's', x: 'v' });
  assert.ok(!codes(res).includes('CT201'));
  const label = texts(res.svg).find((t) => t.text.startsWith('An extremely'));
  assert.ok(label.lines.length <= 2 && label.x1 - label.x0 <= res.width * 0.36, `gutter ${(label.x1 - label.x0).toFixed(0)}px`);
  const bar = /<path d="M([\d.]+),[\d.]+H([\d.]+)[^"]*"[^>]*data-tip="An extremely[^"]*Men: 10"/.exec(res.svg);
  assert.ok(Math.abs(bar[1] - bar[2]) > 100, 'the bars keep most of their width');
});

test('a three-year calendar fits a fixed size', () => {
  const data = [];
  for (let t = Date.UTC(2022, 0, 1); t <= Date.UTC(2024, 11, 31); t += 864e5) data.push({ d: new Date(t).toISOString().slice(0, 10), v: (t / 864e5) % 7 });
  const res = draw({ type: 'calendar', data, x: 'd', value: 'v', size: 'x' });
  const plot = res.svg.slice(res.svg.indexOf('<g class="ct-plot'));
  const bottom = Math.max(...[...plot.matchAll(/<rect\b[^>]*\sy="([\d.]+)"[^>]*\sheight="([\d.]+)"/g)].map((m) => Number(m[1]) + Number(m[2])));
  assert.ok(bottom <= sourceTop(res) + 1, `cells end at ${bottom.toFixed(0)}, the source starts at ${sourceTop(res).toFixed(0)}`);
  for (const year of ['2022', '2023', '2024']) assert.ok(texts(res.svg).some((t) => t.text === year && t.y1 <= sourceTop(res)), year);
});

test('small multiples fit a fixed size and warn when the panels get too small', () => {
  const facets = (n) => Array.from({ length: n }, (_, c) => [2015, 2020, 2024].map((year) => ({ c: `Country ${c + 1}`, year, v: (year - 2015) * (c + 1) }))).flat();
  const twelve = draw({ type: 'line', facet: 'c', data: facets(12), x: 'year', y: 'v', size: 'x' });
  assert.ok(!codes(twelve).includes('CT201'));
  assertApart(texts(twelve.svg).filter((t) => /ct-num/.test(t.cls)), 'tick labels');
  assert.ok(codes(draw({ type: 'line', facet: 'c', data: facets(40), x: 'year', y: 'v', size: 'x' })).includes('CT201'));
});

test('small multiples refuse a series or several y fields', () => {
  const data = [{ c: 'A', s: 'x', t: 2020, v: 1, w: 2 }, { c: 'A', s: 'y', t: 2021, v: 2, w: 3 }];
  assert.throws(() => draw({ type: 'line', facet: 'c', series: 's', data, x: 't', y: 'v' }), specError(/"series" cannot be used with "facet"/));
  assert.throws(() => draw({ type: 'line', facet: 'c', data, x: 't', y: ['v', 'w'] }), specError(/one y field per panel/));
});

test('waterfall: totals as text, a label at the floor, crowded steps', () => {
  assert.doesNotThrow(() => draw({ type: 'waterfall', data: [{ s: '2023', v: 100 }, { s: 'A', v: 20 }, { s: '2024', v: 120 }], x: 's', y: 'v', totals: '2024' }));
  const floor = draw({ type: 'waterfall', data: [{ s: 'Start', v: 100 }, { s: 'A', v: -60 }, { s: 'B', v: -40 }], x: 's', y: 'v', total: 'End' });
  assertApart(texts(floor.svg).filter((t) => /ct-value|ct-tick/.test(t.cls) && !/ct-num ct-tick/.test(t.cls)), 'floor');
  const steps = Array.from({ length: 20 }, (_, i) => ({ s: i ? `Step number ${i}` : 'Start of the year', v: i ? 5 - (i % 9) : 100 }));
  assert.ok(codes(draw({ type: 'waterfall', data: steps, x: 's', y: 'v' })).includes('CT111'));
});

test('out-of-range options are spec errors, not crashes or hangs', () => {
  const values = Array.from({ length: 200 }, (_, i) => ({ v: 1 + i * 5000 }));
  assert.throws(() => draw({ type: 'histogram', data: values, x: 'v', binWidth: 0.001 }), specError(/at most 200/));
  assert.throws(() => draw({ type: 'histogram', data: values, x: 'v', binWidth: -1 }), specError(/"binWidth" must be a number above zero/));
  const signed = [{ a: -5, b: 2 }, { a: 3, b: 4 }];
  assert.throws(() => draw({ type: 'scatter', data: signed, x: { field: 'a', log: true }, y: 'b' }), specError(/log scale/));
  assert.throws(() => draw({ type: 'line', data: [{ t: 1, v: -1 }, { t: 2, v: 5 }], x: 't', y: { field: 'v', log: true } }), specError(/log scale/));
  assert.throws(() => draw({ type: 'dot', data: [{ c: 'A', v: null }, { c: 'B', v: null }], x: 'v', y: 'c' }), specError(/No numbers to draw/));
});

test('an area breaks at a gap; a stacked area refuses negative values', () => {
  const gap = draw({ type: 'area', data: [{ t: 2020, v: 1 }, { t: 2021, v: 2 }, { t: 2022, v: null }, { t: 2023, v: 3 }, { t: 2024, v: 4 }], x: 't', y: 'v' });
  assert.equal((gap.svg.match(/class="ct-area"/g) || []).length, 2);
  const signed = [{ t: 2020, s: 'a', v: 1 }, { t: 2021, s: 'a', v: 2 }, { t: 2020, s: 'b', v: -1 }, { t: 2021, s: 'b', v: 2 }];
  assert.throws(() => draw({ type: 'area', stack: true, series: 's', data: signed, x: 't', y: 'v' }), specError(/Stacked areas need values of zero or more/));
});

test('a part label never sits across another label’s tick', () => {
  const data = [['Coal', 50], ['Natural gas', 30], ['Hydro', 3], ['Wind', 2], ['Solar', 2], ['Geothermal sources', 13]].map(([s, v]) => ({ s, v }));
  for (const size of [undefined, 'mobile']) {
    const res = draw({ type: 'parts', sort: 'none', data, x: 's', y: 'v', size });
    const ticks = [...res.svg.matchAll(/<path d="M([\d.]+),([\d.]+)V([\d.]+)"/g)].map(([, x, a, b]) => ({ x: Number(x), y0: Math.min(a, b), y1: Math.max(a, b) }));
    const labels = texts(res.svg).filter((t) => t.y1 < ticks[0].y1);
    assert.equal(ticks.length, data.length);
    for (const tick of ticks) {
      for (const l of labels) assert.ok(!(tick.x > l.x0 - 1 && tick.x < l.x1 + 1 && tick.y0 < l.y1 && tick.y1 > l.y0), `${size ?? 'default'}: a tick at x=${tick.x} crosses "${l.text}"`);
    }
    assertApart(labels, size);
  }
});

test('an explicit sort list puts listed items first, then the rest in data order', () => {
  const data = [{ c: 'A', v: 1 }, { c: 'B', v: 2 }, { c: 'C', v: 3 }];
  for (const type of ['dot', 'bar']) {
    const cats = texts(draw({ type, data, x: 'v', y: 'c', sort: ['B'] }).svg).filter((t) => /ct-cat/.test(t.cls));
    assert.deepEqual(cats.sort((a, b) => a.y0 - b.y0).map((t) => t.text), ['B', 'A', 'C'], type);
  }
});

test('a highlight that matches nothing is reported', () => {
  const cats = [{ c: 'A', g: 'x', v: 1, w: 2 }, { c: 'B', g: 'y', v: 2, w: 3 }];
  const cases = {
    column: { type: 'column', data: cats, x: 'c', y: 'v' },
    dot: { type: 'dot', data: cats, x: 'v', y: 'c' },
    table: { type: 'table', data: cats },
    pyramid: { type: 'pyramid', data: cats, category: 'c', x: ['v', 'w'] },
    facet: { type: 'line', facet: 'c', data: [{ c: 'A', t: 1, v: 1 }, { c: 'A', t: 2, v: 2 }, { c: 'B', t: 1, v: 2 }, { c: 'B', t: 2, v: 1 }], x: 't', y: 'v' },
    waterfall: { type: 'waterfall', data: cats, x: 'c', y: 'v' },
    parts: { type: 'parts', data: cats, x: 'c', y: 'v' },
    treemap: { type: 'treemap', data: cats, x: 'c', y: 'v' },
    heatmap: { type: 'heatmap', data: cats, x: 'g', y: 'c', value: 'v' },
    scatter: { type: 'scatter', data: cats, x: 'v', y: 'w', label: 'c' },
    kpi: { type: 'kpi', items: [{ label: 'Revenue', value: 3 }] },
  };
  for (const [name, spec] of Object.entries(cases)) assert.ok(codes(draw({ ...spec, highlight: 'Zzz' })).includes('CT105'), name);
});

test('donut: "labels": false hides the labels; many parts move to a legend', () => {
  const four = [['Coal', 35], ['Gas', 33], ['Oil', 20], ['Other', 12]].map(([s, v]) => ({ s, v }));
  assert.ok(!texts(draw({ type: 'donut', data: four, x: 's', y: 'v', labels: false }).svg).some((t) => t.text === 'Coal'));
  const twelve = 'ABCDEFGHIJKL'.split('').map((s, i) => ({ s: `Part ${s}`, v: 30 - 2 * i }));
  for (const size of [undefined, 'x']) {
    const res = draw({ type: 'donut', data: twelve, x: 's', y: 'v', maxParts: 12, size });
    for (const t of texts(res.svg).filter((tt) => !/ct-source/.test(tt.cls))) assert.ok(t.y1 <= sourceTop(res) + 1, `${size ?? 'default'}: "${t.text}" ends at ${t.y1.toFixed(0)}`);
  }
});

test('smaller fixes: CT130 names dates, a KPI "n/a" delta draws nothing, phone-size dumbbell ticks', () => {
  const data = ['2024-01', '2024-06', '2024-12'].flatMap((m, i) => [{ m, s: 'A', v: i }, { m, s: 'B', v: 2 - i }]);
  assert.match(draw({ type: 'slope', data, x: 'm', y: 'v', series: 's' }).warnings.find((w) => w.code === 'CT130').message, /Jan 2024 -> Dec 2024/);
  assert.doesNotMatch(draw({ type: 'kpi', items: [{ label: 'Churn', value: 3, delta: 'n/a' }, { label: 'Users', value: 9, previous: 'n/a' }] }).svg, /●/);
  const emissions = [['China', 5914, 12401], ['United States', 6125, 4912], ['India', 1182, 3176], ['Japan', 1285, 970]].map(([c, a, b]) => ({ c, a, b }));
  const res = draw({ type: 'dumbbell', data: emissions, y: 'c', from: 'a', to: 'b', x: { unit: 'Mt' }, size: 'mobile' });
  assertApart(texts(res.svg).filter((t) => /ct-tick/.test(t.cls)), 'ticks');
});

test('repeated rows are summed where marks add up and reported where a mark shows one value', () => {
  const twice = [{ c: 'Spain', v: 3 }, { c: 'Spain', v: 5 }, { c: 'France', v: 2 }];
  assert.ok(codes(draw({ type: 'dot', data: twice, x: 'v', y: 'c' })).includes('CT106'));
  const slope = [{ c: 'Spain', t: 2020, v: 3 }, { c: 'Spain', t: 2020, v: 4 }, { c: 'Spain', t: 2024, v: 5 }, { c: 'France', t: 2020, v: 2 }, { c: 'France', t: 2024, v: 3 }];
  assert.ok(codes(draw({ type: 'slope', data: slope, x: 't', y: 'v', series: 'c' })).includes('CT106'));
  // in a bump chart the second row of a series must not take a rank and push the others down
  const sales = [{ t: 2020, c: 'A', v: 9 }, { t: 2020, c: 'B', v: 8 }, { t: 2020, c: 'C', v: 7 }, { t: 2021, c: 'A', v: 10 }, { t: 2021, c: 'A', v: 5 }, { t: 2021, c: 'B', v: 7 }, { t: 2021, c: 'C', v: 3 }];
  const bump = draw({ type: 'bump', data: sales, x: 't', y: 'v', series: 'c' });
  assert.ok(codes(bump).includes('CT106'));
  assert.deepEqual(bump.table.rows, [['A', 1, 1], ['B', 2, 2], ['C', 3, 3]]);
  assert.deepEqual(draw({ type: 'treemap', data: twice, x: 'c', y: 'v' }).table.rows.map((r) => r.slice(0, 2)), [['Spain', '8'], ['France', '2']]);
  const ages = [{ a: '0–9', s: 'M', v: 3 }, { a: '0–9', s: 'M', v: 4 }, { a: '0–9', s: 'F', v: 5 }, { a: '10–19', s: 'M', v: 2 }, { a: '10–19', s: 'F', v: 3 }];
  assert.deepEqual(draw({ type: 'pyramid', data: ages, category: 'a', series: 's', x: 'v' }).table.rows[0], ['0–9', '7', '5']);
});

test('table: the key column is measured in the weight it is drawn in', () => {
  // The gallery's table, with a rank, a bar, a number and a sparkline next to the names.
  const example = JSON.parse(fs.readFileSync(new URL('../skills/chart-taste/assets/examples/table-solar.json', import.meta.url), 'utf8'));
  for (const width of [440, 540, 680]) {
    const res = render({ ...example, size: { width } });
    assert.doesNotMatch(res.svg, /…/, `${width}px`);
  }
  const data = [{ country: 'Spain', share: 21.8 }, { country: 'Netherlands', share: 21.1 }, { country: 'Australia', share: 19.6 }];
  // Cut text is reported.
  const tight = draw({ type: 'table', data: data.map((d) => ({ ...d, country: `${d.country} and its many neighbouring regions` })), columns: ['country', { field: 'share', bar: true }], size: { width: 300 } });
  assert.ok(codes(tight).includes('CT111'));
});

test('waffle: a long legend name wraps before it is shortened', () => {
  const data = [{ k: 'Fossil fuels', v: 57 }, { k: 'Hydro, nuclear and other low-carbon', v: 25 }, { k: 'Wind and solar', v: 17 }];
  const res = draw({ type: 'waffle', data, x: 'k', y: 'v', size: { width: 540 } });
  assert.doesNotMatch(res.svg, /…/);
  assert.match(res.svg, />low-carbon</);
});
