import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticks, niceDomain, linear, band, timeTicks, logScale } from '../skills/chart-taste/scripts/lib/scales.mjs';

test('ticks land on round numbers', () => {
  assert.deepEqual(ticks(0, 5000, 5), [0, 1000, 2000, 3000, 4000, 5000]);
  assert.deepEqual(ticks(0, 1, 5), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(ticks(-3, 7, 5), [-2, 0, 2, 4, 6]);
});

test('nice domains', () => {
  assert.deepEqual(niceDomain(3.2, 97), [0, 100]);
  assert.deepEqual(niceDomain(0, 4440), [0, 5000]);
});

test('linear scale and its inverse', () => {
  const s = linear([0, 10], [0, 100]);
  assert.equal(s(5), 50);
  assert.equal(s.invert(25), 2.5);
});

test('band scale', () => {
  const s = band(['a', 'b', 'c'], [0, 300]);
  assert.equal(s('a'), 10);
  assert.equal(s.bandwidth, 80);
  assert.equal(s.step, 100);
  assert.ok(Number.isNaN(s('zzz')));
});

test('time ticks pick a calendar interval', () => {
  const years = timeTicks(Date.UTC(2000, 0, 1), Date.UTC(2025, 0, 1));
  assert.equal(years.unit, 'year');
  assert.equal(years.every, 5);
  assert.deepEqual(years.ticks.map((t) => new Date(t).getUTCFullYear()), [2000, 2005, 2010, 2015, 2020, 2025]);
  const months = timeTicks(Date.UTC(2025, 0, 1), Date.UTC(2025, 5, 30));
  assert.equal(months.unit, 'month');
  assert.equal(months.ticks.length, 6);
});

test('log scale', () => {
  const s = logScale([1, 1000], [0, 300]);
  assert.equal(s(10), 100);
  assert.deepEqual(s.ticks(), [1, 10, 100, 1000]);
});
