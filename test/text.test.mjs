import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure, wrap, truncate } from '../skills/chart-taste/scripts/lib/text.mjs';
import { dodge } from '../skills/chart-taste/scripts/lib/labels.mjs';
import { contrast, ensureContrast, checkPalette } from '../skills/chart-taste/scripts/lib/color.mjs';
import { PALETTE_LIGHT, PALETTE_DARK } from '../skills/chart-taste/scripts/lib/theme.mjs';

test('text width scales with size and weight', () => {
  const a = measure('Hello', 16);
  assert.ok(Math.abs(measure('Hello', 32) - 2 * a) < 1e-9);
  assert.ok(measure('Hello', 16, 700) > a);
  assert.ok(measure('한국어', 16) > measure('abc', 16), 'Hangul is wider than Latin');
});

test('wrapped lines fit and keep every word', () => {
  const title = 'Solar overtook wind for the first time in 2025';
  const lines = wrap(title, 200, 22, 700);
  assert.ok(lines.length > 1);
  for (const l of lines) assert.ok(measure(l, 22, 700) <= 200, l);
  assert.equal(lines.join(' '), title);
  for (const l of wrap('한국 태양광 발전량, 10년 새 9배로 늘었다는 아주 긴 제목', 180, 22, 700)) assert.ok(measure(l, 22, 700) <= 180, l);
});

test('truncation ends with an ellipsis and fits', () => {
  const t = truncate('A very long label that will not fit', 100, 12);
  assert.ok(t.endsWith('…'));
  assert.ok(measure(t, 12) <= 100);
});

test('dodge pushes labels apart and keeps them centered', () => {
  const ys = dodge([{ y: 100, h: 16 }, { y: 104, h: 16 }, { y: 106, h: 16 }]);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 16 - 1e-9);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  assert.ok(Math.abs(mean(ys) - mean([100, 104, 106])) < 1e-9);
});

test('contrast', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  const ink = ensureContrast('#e4572e', '#faf8f3');
  assert.equal(ink, '#ca4116');
  assert.ok(contrast(ink, '#faf8f3') >= 4.5);
});

test('the built-in palettes pass their own checks', () => {
  for (const r of checkPalette(PALETTE_LIGHT, { surface: '#faf8f3', mode: 'light' })) assert.ok(r.ok, `light: ${r.check}: ${r.detail}`);
  for (const r of checkPalette(PALETTE_DARK, { surface: '#121417', mode: 'dark' })) assert.ok(r.ok, `dark: ${r.check}: ${r.detail}`);
});

test('red next to green fails the color-blindness check', () => {
  const cvd = checkPalette(['#d62728', '#2ca02c']).find((r) => r.check === 'CVD separation');
  assert.equal(cvd.ok, false);
});
