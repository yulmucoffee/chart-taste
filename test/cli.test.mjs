import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'skills/chart-taste/scripts/chart-taste.mjs');
const run = (args, { input, cwd } = {}) => spawnSync(process.execPath, [cli, ...args], { input, cwd, encoding: 'utf8' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chart-taste-'));
const write = (name, data) => {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  return file;
};

test('--version', () => {
  const r = run(['--version']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^\d+\.\d+\.\d+/);
});

test('types --json lists every type', () => {
  const types = JSON.parse(run(['types', '--json']).stdout).map((t) => t.type);
  for (const t of ['line', 'bar', 'slope', 'scatter', 'waffle', 'kpi', 'table']) assert.ok(types.includes(t), t);
});

test('example | render - writes SVG to stdout and status to stderr', () => {
  const spec = run(['example', 'bar']).stdout;
  JSON.parse(spec);
  const r = run(['render', '-'], { input: spec });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^<svg [\s\S]*<\/svg>\s*$/);
});

test('render to SVG and HTML files', () => {
  const spec = write('chart.json', JSON.parse(run(['example', 'line']).stdout));
  let r = run(['render', spec, '-o', path.join(tmp, 'chart.svg')]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(tmp, 'chart.svg'), 'utf8'), /^<svg /);
  r = run(['render', spec, '-o', path.join(tmp, 'chart.html')]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(tmp, 'chart.html'), 'utf8'), /^<!doctype html>/i);
});

test('data paths are relative to the spec', () => {
  write('energy.csv', 'year,solar,wind\n2023,1640,2330\n2024,2130,2500\n2025,2779,2713\n');
  const spec = write('energy.json', {
    type: 'line', title: 'Solar overtook wind in 2025', subtitle: 'World electricity generation, TWh',
    source: 'Ember via Our World in Data', data: 'energy.csv', x: 'year', y: ['solar', 'wind'], highlight: 'solar',
  });
  const r = run(['render', spec, '-o', path.join(tmp, 'energy.svg'), '--strict']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
});

test('check: exit 1 on errors, and on warnings with --strict', () => {
  const rows = [{ m: 1, v: 2, w: 5 }, { m: 2, v: 3, w: 6 }];
  const dual = write('dual.json', { type: 'line', title: 'Revenue rose', data: rows, x: 'm', y: 'v', y2: 'w' });
  assert.equal(run(['check', dual]).status, 1);
  const label = write('label.json', { type: 'line', title: 'Revenue by month', data: rows, x: 'm', y: 'v' });
  assert.equal(run(['check', label]).status, 0);
  assert.equal(run(['check', label, '--strict']).status, 1);
});

test('inspect suggests charts and writes a starter spec that renders', () => {
  const csv = write('inspect.csv', 'year,solar,wind\n2023,1640,2330\n2024,2130,2500\n2025,2779,2713\n');
  const info = JSON.parse(run(['inspect', csv, '--json']).stdout);
  assert.deepEqual(info.columns.map((c) => c.name), ['year', 'solar', 'wind']);
  const out = path.join(tmp, 'starter.json');
  assert.equal(run(['inspect', csv, '-o', out]).status, 0);
  assert.equal(run(['render', out, '-o', path.join(tmp, 'starter.svg')]).status, 0);
});

test('palette: built-ins pass, red/green fails', () => {
  assert.equal(run(['palette']).status, 0);
  assert.equal(run(['palette', '#d62728,#2ca02c']).status, 1);
});

test('gallery puts many specs on one page', () => {
  const dir = path.join(root, 'skills/chart-taste/assets/examples');
  const out = path.join(tmp, 'gallery.html');
  const r = run(['gallery', path.join(dir, 'bar-solar-share.json'), path.join(dir, 'kpi-2025.json'), '-o', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok((fs.readFileSync(out, 'utf8').match(/<svg /g) || []).length >= 2);
});

test('a broken spec fails with a hint, not a stack trace', () => {
  const bad = write('bad.json', { type: 'bar', title: 'x', data: [{ country: 'A', share: 1 }], x: 'shares', y: 'country' });
  const r = run(['render', bad]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /shares/);
  assert.doesNotMatch(r.stderr, /at .*\.mjs:\d+/);
});
