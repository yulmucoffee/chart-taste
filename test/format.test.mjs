import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeFormat, formatDate, localeInfo } from '../skills/chart-taste/scripts/lib/format.mjs';

const fmt = (f, v, ctx) => makeFormat(f, ctx)(v);
const march = new Date(Date.UTC(2025, 2, 1));

test('presets round for the reader', () => {
  assert.equal(fmt('compact', 2413551), '2.41M');
  assert.equal(fmt('percent', 0.2073), '21%');
  assert.equal(fmt('points', 20.73), '20.7%');
  assert.equal(fmt('currency', 1234.5), '$1,234.50');
  assert.equal(fmt('integer', 12.6), '13');
  assert.equal(fmt('year', 2025), '2025');
});

test('d3-format specifiers', () => {
  assert.equal(fmt(',.2f', 1234.567), '1,234.57');
  assert.equal(fmt('+.0%', 0.123), '+12%');
  assert.equal(fmt('.2s', 2413551), '2.4M');
  assert.equal(fmt('$,.0f', -1234), '−$1,234', 'a real minus sign, before the currency');
});

test('no negative zero', () => {
  assert.equal(fmt('.1f', -0.04), '0.0');
});

test('format objects add a prefix and suffix', () => {
  assert.equal(fmt({ format: ',.1f', prefix: '~', suffix: ' t' }, 1234.56), '~1,234.6 t');
});

test('locales: separators and compact units', () => {
  assert.equal(fmt(',.1f', 1234.5, { locale: 'de-DE' }), '1.234,5');
  assert.equal(fmt('compact', 123456789, { locale: 'ko-KR' }), '1.23억');
  assert.equal(fmt('compact', 3.2e12, { locale: 'ko-KR' }), '3.2조');
  assert.equal(fmt('compact', 12345678, { locale: 'ja-JP' }), '1,235万');
  assert.equal(localeInfo('ko-KR').currency, '₩');
});

test('dates', () => {
  assert.equal(formatDate(march, '%b %Y'), 'Mar 2025');
  assert.equal(formatDate(march, '%B', 'ko-KR'), '3월');
  assert.equal(formatDate(new Date(Date.UTC(2025, 4, 1)), '%q %Y'), 'Q2 2025');
});
