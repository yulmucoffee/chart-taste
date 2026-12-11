// The renderer's building blocks: color and theme input, number formats, dates, text wrapping,
// data parsing, and the errors and warnings a bad spec gets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render, renderHTML } from '../skills/chart-taste/scripts/lib/index.mjs';
import { parseColor, normalizeColor } from '../skills/chart-taste/scripts/lib/color.mjs';
import { resolveTheme, resolveColor, resolveSize } from '../skills/chart-taste/scripts/lib/theme.mjs';
import { makeFormat, precisionFor } from '../skills/chart-taste/scripts/lib/format.mjs';
import { parseNumber, parseDate, loadData, extent } from '../skills/chart-taste/scripts/lib/data.mjs';
import { wrap, measure } from '../skills/chart-taste/scripts/lib/text.mjs';
import { esc } from '../skills/chart-taste/scripts/lib/svg.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rows = [{ year: 2020, v: 10 }, { year: 2021, v: 14 }, { year: 2022, v: 12 }, { year: 2023, v: 19 }];
const base = { type: 'line', title: 'Sales rose in 2023', subtitle: 'Units sold, thousands', source: 'Illustrative data', data: rows, x: 'year', y: 'v' };
const specError = (re) => (e) => e.name === 'SpecError' && re.test(e.message);
const codes = (spec) => render(spec).warnings.map((w) => w.code);

test('colors: only real colors, always written back as hex', () => {
  for (const c of ['decade', 'beef', 'fade', '2d6bb4', 'rgb(1,2,3)</style><script>', 'rgb(1,2,3) x', 'transparent', 'red; x']) assert.equal(parseColor(c), null, c);
  assert.equal(normalizeColor('#ABC'), '#aabbcc');
  assert.equal(normalizeColor('rgb(45, 107, 180)'), '#2d6bb4');
  assert.equal(normalizeColor('rgba(45 107 180 / 50%)'), '#2d6bb4');
  assert.equal(normalizeColor('Teal'), '#008080');
  const theme = resolveTheme({});
  assert.equal(resolveColor('rgb(228,87,46)', theme), '#e4572e');
  assert.throws(() => resolveColor('2d6bb4', theme), (e) => e.name === 'SpecError' && /#2d6bb4/.test(e.hint));
});

test('theme fonts and colors cannot break out of the SVG <style>', () => {
  const evil = '</style><script>alert(1)</script>';
  for (const theme of [{ font: `Inter${evil}` }, { titleFont: `x}${evil}` }, { background: `rgb(1,2,3)${evil}` }, { accent: `#fff${evil}` }, { palette: ['#2d6bb4', `red${evil}`] }]) {
    assert.throws(() => render({ ...base, theme }), (e) => e.name === 'SpecError', JSON.stringify(theme));
  }
  const { svg } = render({ ...base, theme: { font: "Source Serif 4, 'Noto Serif KR', serif", background: 'rgb(255, 255, 255)' } });
  assert.match(svg, /<style>\.ct text\{font-family:"Source Serif 4", "Noto Serif KR", serif;/);
  assert.match(svg, /fill="#ffffff"/);
  assert.equal(render({ ...base, theme: { background: 'transparent' } }).theme.transparent, true);
});

test('size and text scale are checked', () => {
  assert.deepEqual(resolveSize({ width: '720', height: 480 }), { width: 720, height: 480 });
  for (const size of [{ width: 'abc' }, { width: 0 }, { width: 99999 }, { height: 10 }, [1, 2]]) {
    assert.throws(() => render({ ...base, size }), (e) => e.name === 'SpecError', JSON.stringify(size));
  }
  assert.throws(() => render({ ...base, scale: 'big' }), specError(/"scale"/));
});

test('ticks share one unit: 0.2M ... 1.2M, not 200K ... 1.2M', () => {
  const ticks = [0, 2e5, 4e5, 6e5, 8e5, 1e6, 1.2e6];
  assert.deepEqual(ticks.map(makeFormat(undefined, { kind: 'tick', ticks })), ['0', '0.2M', '0.4M', '0.6M', '0.8M', '1.0M', '1.2M']);
  assert.deepEqual([0, 2e6, 4e6].map(makeFormat(undefined, { kind: 'tick', ticks: [0, 2e6, 4e6] })), ['0', '2M', '4M']);
  assert.deepEqual([-2e5, 0, 2e5, 4e5, 1e6].map(makeFormat(undefined, { kind: 'tick', ticks: [-2e5, 0, 2e5, 4e5, 6e5, 8e5, 1e6] })), ['−0.2M', '0', '0.2M', '0.4M', '1.0M']);
});

test('no "−0" and no tiny value printed as 0', () => {
  const auto = makeFormat();
  assert.equal(auto(0.0004), '0.0004');
  assert.equal(auto(0.00046), '0.00046');
  assert.equal(auto(-0.001), '−0.001');
  assert.equal(makeFormat('.1f')(-0.01), '0.0');
  assert.equal(makeFormat(undefined, { kind: 'tick', ticks: [-0.5, 0, 0.5] })(-0.0001), '0.0');
  assert.equal(makeFormat('number')(0.04), '0.04');
  assert.equal(makeFormat('percent')(0.004), '0.4%');
  assert.equal(makeFormat('integer')(-0.2), '0');
  assert.equal(precisionFor(0.0000123), 7);
  assert.equal(precisionFor(0.1 + 0.2), 1);
});

test('d3 formats: SI prefixes, locale decimals, unknown types refused', () => {
  const s2 = makeFormat('.2s');
  assert.deepEqual([1234567, 0.5, 512, 999.7, -42000].map(s2), ['1.2M', '500m', '510', '1.0k', '−42k']);
  assert.equal(makeFormat('.3p', { locale: 'de-DE' })(0.1234), '12,3%');
  assert.equal(makeFormat('.2s', { locale: 'de-DE' })(1234567), '1,2M');
  for (const f of ['.2q', 'X', ',.0z']) assert.throws(() => makeFormat(f), specError(/Unknown format/), f);
  assert.throws(() => makeFormat({ format: 'number', decimals: 'x' }), specError(/decimals/));
  assert.throws(() => makeFormat(42), specError(/Unsupported format/));
});

test('numbers: grouping by comma or space, decimal commas, codes stay text', () => {
  const cases = { '3 4': null, '10 000': 10000, '1 234,5': 1234.5, '1 234,5': 1234.5, '1.234,5': 1234.5, '1,234': 1234, '12,75': 12.75, '02134': null, '007': null, '0': 0, '(12)': -12, '−3': -3, '1.5k': 1500, '₹1,200': 1200 };
  for (const [s, n] of Object.entries(cases)) assert.equal(parseNumber(s), n, s);
});

test('dates: month names are whole words, impossible days are refused', () => {
  const day = (s) => (parseDate(s) == null ? null : new Date(parseDate(s)).toISOString().slice(0, 10));
  assert.equal(day('Market 2024'), null);
  assert.equal(day('Mayday 2024'), null);
  assert.equal(day('Feb 30, 2024'), null);
  assert.equal(day('30 Feb 2024'), null);
  assert.equal(day('2024년 2월 30일'), null);
  assert.equal(day('March 2024'), '2024-03-01');
  assert.equal(day('Sept 2024'), '2024-09-01');
  assert.equal(day('15 Mar 2024'), '2024-03-15');
});

test('output does not depend on the time zone', () => {
  const script = `
    import { render } from ${JSON.stringify(pathToFileURL(path.join(root, 'skills/chart-taste/scripts/lib/index.mjs')).href)};
    const data = [{ d: '2024-01-01', v: 3 }, { d: '2024-04-01', v: 5 }, { d: '2024-07-01', v: 4 }, { d: '2024-10-01', v: 6 }];
    const spec = { type: 'line', title: 'Steady growth through 2024', source: 'Illustrative data', data, x: { field: 'd', ticks: ['2024-01-01T00:00', '2024-07-01', 'Oct 1, 2024'] }, y: 'v', annotations: [{ x: 'April 2024', y: 5, text: 'Launch' }] };
    process.stdout.write(render(spec).svg);`;
  const out = (tz) => execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
  const utc = out('UTC');
  assert.match(utc, />Jul</);
  for (const tz of ['America/Los_Angeles', 'Asia/Seoul', 'Pacific/Kiritimati']) assert.equal(out(tz), utc, tz);
});

test('wrap breaks a word wider than the line wherever it sits', () => {
  const text = 'Source: https://example.org/a-very-long-path/that-does-not-fit-on-one-line-at-all';
  const lines = wrap(text, 160, 11);
  assert.ok(lines.length > 2);
  for (const l of lines) assert.ok(measure(l, 11) <= 160.01, l);
  assert.equal(lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
  // closing CJK punctuation never starts a line
  for (const l of wrap('太陽光発電は、2024年に世界の電力の7%を占めた。風力を上回った。', 100, 13)) assert.doesNotMatch(l, /^[、。]/);
});

test('control characters never reach the SVG', () => {
  assert.equal(esc('a\u0000b\u0007c\u001fd￿'), 'abcd');
  const { svg } = render({ ...base, title: 'Sales\u0001 rose\u0008 in 2023' });
  assert.doesNotMatch(svg, /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/);
  assert.match(svg, /Sales rose in 2023/);
});

test('large data: no stack overflow in the data layer', () => {
  const big = Array.from({ length: 300000 }, (_, i) => ({ x: i, y: i % 7 }));
  const { columns } = loadData({ data: big });
  assert.deepEqual(columns.map((c) => [c.min, c.max]), [[0, 299999], [0, 6]]);
  assert.deepEqual(extent([3, null, NaN, -2, Infinity, '9', 5]), [-2, 5]);
  assert.deepEqual(extent([]), [Infinity, -Infinity]);
});

test('bad data gets a SpecError that says what to fix', () => {
  assert.throws(() => render({ ...base, data: [] }), specError(/no rows/));
  assert.throws(() => render({ ...base, data: [null] }), specError(/Row 1 .* not an object/));
  assert.throws(() => render({ ...base, data: [...rows, 5] }), specError(/Row 5/));
  assert.throws(() => render({ ...base, data: { columns: { year: 2020 } } }), specError(/must be a list/));
  assert.throws(() => render({ ...base, data: 'x.json' }, { readFile: () => '{oops' }), specError(/not valid JSON/));
  assert.throws(() => render({ ...base, data: rows.map((r) => ({ ...r, v: null })) }), specError(/has no values/));
  assert.throws(() => render({ ...base, y: { field: 'v', log: true }, data: [...rows, { year: 2024, v: 0 }] }), specError(/log scale/));
  assert.throws(() => render({ ...base, annotations: [{ x: 2021, y: 'abc', text: 'Peak' }] }), specError(/not a number/));
  assert.doesNotThrow(() => render({ ...base, y: { field: 'v', unit: 5 } }));
  assert.throws(() => render([base]), specError(/JSON object/));
});

test('annotations that cannot be drawn are reported, not dropped silently', () => {
  assert.ok(codes({ ...base, annotations: [{ x: 1990, y: 12, text: 'Before the data' }] }).includes('CT180'));
  assert.ok(codes({ ...base, annotations: [{ type: 'arrow', x: 2021, y: 14, text: 'Up' }] }).includes('CT180'));
  assert.ok(codes({ ...base, annotations: [{ y: 400, text: 'Target' }] }).includes('CT180'));
  const pair = [{ x: 2021, y: 14, text: 'First note here', dx: 20, dy: -20 }, { x: 2021, y: 14, text: 'Second note here', dx: 20, dy: -20 }];
  assert.ok(codes({ ...base, annotations: pair }).includes('CT181'));
  assert.deepEqual(codes({ ...base, annotations: [{ x: 2021, y: 14, text: 'Fine' }] }), []);
});

test('text cut to fit is reported', () => {
  const long = 'This subtitle goes on and on about the measure, the unit, the method and every caveat there is. '.repeat(4);
  assert.ok(codes({ ...base, subtitle: long }).includes('CT203'));
  assert.ok(codes({ ...base, source: long.repeat(2) }).includes('CT203'));
  assert.deepEqual(codes(base), []);
});

test('the HTML data table aligns numbers in the chart locale', () => {
  const { html } = renderHTML({ type: 'bar', title: 'Sales rose', source: 'Illustrative data', locale: 'de-DE', data: [{ k: 'a', v: 1234.5 }, { k: 'b', v: 22.25 }], x: 'v', y: 'k' });
  assert.match(html, /<td class="n">1\.235<\/td>/);
});

test('years in long data are years, whatever the column is called', () => {
  const long = [2015, 2017, 2019, 2021].flatMap((when, i) => ['A', 'B'].map((c, j) => ({ when, c, v: i * 3 + j })));
  const { svg } = render({ ...base, data: long, x: 'when', y: 'v', series: 'c' });
  assert.doesNotMatch(svg, />2,0\d\d</);
  assert.match(svg, />2016</);
  // Values that only happen to sit in the range of years stay numbers.
  const cols = loadData({ data: [{ price: 1999 }, { price: 2049 }, { price: 1950 }] }).columns;
  assert.equal(cols[0].year, false);
});

test('a beeswarm too large to place dot by dot asks for a histogram', () => {
  const data = Array.from({ length: 10001 }, (_, i) => ({ v: i % 97 }));
  assert.throws(() => render({ ...base, type: 'beeswarm', data, x: 'v' }), (e) => e.name === 'SpecError' && /histogram/.test(e.hint));
});

test('"size" on a bubble chart points at "r"', () => {
  const data = [{ a: 1, b: 2, p: 3 }, { a: 2, b: 3, p: 4 }];
  assert.throws(() => render({ ...base, type: 'bubble', data, x: 'a', y: 'b', size: 'p' }), (e) => e.name === 'SpecError' && /"r": "p"/.test(e.hint));
});
