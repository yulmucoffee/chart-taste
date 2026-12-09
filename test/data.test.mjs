import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, parseNumber, parseDate, inferColumns, loadData } from '../skills/chart-taste/scripts/lib/data.mjs';
import { render } from '../skills/chart-taste/scripts/lib/index.mjs';

const iso = (v) => { const t = parseDate(v); return t == null ? null : new Date(t).toISOString().slice(0, 10); };

test('CSV: quotes, delimiters', () => {
  assert.deepEqual(parseCSV('name,value\n"Smith, J",1\nLee,"2,345"\n'), [{ name: 'Smith, J', value: '1' }, { name: 'Lee', value: '2,345' }]);
  assert.deepEqual(parseCSV('a\tb\n1\t2\n'), [{ a: '1', b: '2' }]);
  assert.deepEqual(parseCSV('a;b\n1,5;2\n'), [{ a: '1,5', b: '2' }]);
});

test('numbers as people write them', () => {
  const cases = {
    '$1,234.50': 1234.5, '12%': 12, '(45)': -45, '1.2k': 1200, '₩3,000': 3000, '−5': -5, '3.2M': 3200000,
    '1e3': 1000, '2,345': 2345, '1,234,567': 1234567,
    '1,5': 1.5, '12,75': 12.75, '1.234,5': 1234.5, '12,5%': 12.5, '(1,5)': -1.5,
    'n/a': null, '': null, '—': null, 'abc': null,
  };
  for (const [input, want] of Object.entries(cases)) assert.equal(parseNumber(input), want, input);
});

test('dates as people write them', () => {
  const cases = {
    '2025-03-01': '2025-03-01', '2025-03': '2025-03-01', 'Q2 2025': '2025-04-01', '2025Q2': '2025-04-01',
    'Mar 2025': '2025-03-01', 'March 1, 2025': '2025-03-01', '2024년 3월': '2024-03-01', '2025. 3. 1.': '2025-03-01',
    '2025/03/01': '2025-03-01', '3/1/2025': '2025-03-01', '13/01/2025': '2025-01-13', '01.03.2025': '2025-03-01',
    '2025-02-29': null, '02/30/2025': null, '2025': null, 'soon': null,
  };
  for (const [input, want] of Object.entries(cases)) assert.equal(iso(input), want, input);
  assert.equal(parseDate('2025', { allowYear: true }), Date.UTC(2025, 0, 1));
});

test('column types are inferred', () => {
  const cols = inferColumns([
    { year: 2020, share: '12%', name: 'A', when: '2024-01-01' },
    { year: 2021, share: '13%', name: 'B', when: '2024-02-01' },
  ]);
  const by = Object.fromEntries(cols.map((c) => [c.name, c]));
  assert.equal(by.year.type, 'number');
  assert.equal(by.year.year, true);
  assert.equal(by.share.percent, true);
  assert.equal(by.name.type, 'string');
  assert.equal(by.when.type, 'date');
});

test('data from columns or a file', () => {
  const fromColumns = loadData({ data: { columns: { year: [2024, 2025], twh: [1, 2] } } });
  assert.equal(fromColumns.rows.length, 2);
  const fromFile = loadData({ data: 'energy.csv' }, { readFile: () => 'year,twh\n2024,1\n2025,2\n' });
  assert.equal(fromFile.rows.length, 2);
  assert.equal(fromFile.rows[1].twh, 2);
});

test('a wrong field name says what the columns are', () => {
  assert.throws(
    () => render({ type: 'bar', title: 'x', data: [{ country: 'A', share: 1 }], x: 'shares', y: 'country' }),
    (e) => e.name === 'SpecError' && /shares/.test(e.message) && /share/.test(e.hint),
  );
});
