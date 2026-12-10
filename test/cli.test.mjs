import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHARTS, render } from '../skills/chart-taste/scripts/lib/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'skills/chart-taste/scripts/chart-taste.mjs');
const run = (args, { input, cwd, env } = {}) => spawnSync(process.execPath, [cli, ...args], { input, cwd, env: { ...process.env, NO_COLOR: '1', ...env }, encoding: 'utf8' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chart-taste-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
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
  assert.match(r.stderr, /wrote stdout/);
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

test('example prints a spec for every chart type that renders without warnings', () => {
  for (const type of [...Object.keys(CHARTS), 'facet']) {
    const r = run(['example', type]);
    assert.equal(r.status, 0, `${type}: ${r.stderr}`);
    const res = render(JSON.parse(r.stdout));
    const noisy = res.warnings.filter((w) => w.level !== 'info');
    assert.deepEqual(noisy.map((w) => `${w.code} ${w.message}`), [], type);
  }
});

test('a wrong command line exits 2 and says how to get help', () => {
  const spec = write('ok.json', JSON.parse(run(['example', 'bar']).stdout));
  const cases = [
    [],
    ['bogus'],
    ['render'],
    ['render', spec, '--nope'],
    ['render', spec, '-o'],
    ['render', spec, '-s', '0x0'],
    ['render', spec, '-s', 'bogus'],
    ['render', spec, '--width', '50'],
    ['render', spec, '--height', 'abc'],
    ['render', spec, '-o', path.join(tmp, 'out.txt')],
    ['render', spec, '-f', 'gif'],
    ['render', spec, '-f', 'png', '-o', path.join(tmp, 'x.svg')],
    ['render', spec, '--scale', '0'],
    ['render', spec, '-o', '-', '-f', 'png'],
    ['render', spec, spec, '-o', path.join(tmp, 'one.svg')],
    ['check'],
    ['inspect', path.join(tmp, 'missing.csv')],
    ['example', 'nope'],
    ['palette', '#zz0000'],
    ['palette', '--mode', 'sepia'],
    ['gallery'],
  ];
  for (const args of cases) {
    const r = run(args);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`);
    if (args.length) assert.match(r.stderr, /^error .+\nRun "chart-taste help" for usage\.\n$/, args.join(' '));
  }
  assert.equal(run(['render', '-', '--json'], { input: fs.readFileSync(spec, 'utf8') }).status, 2);
});

test('sizes inside the limits render', () => {
  const spec = write('sized.json', JSON.parse(run(['example', 'line']).stdout));
  for (const size of [['-s', '800x450'], ['-s', 'WIDE'], ['-s', '960×540'], ['--width', '720'], ['--width', '720', '--height', '400']]) {
    const r = run(['render', spec, ...size, '-o', path.join(tmp, 'sized.svg')]);
    assert.equal(r.status, 0, `${size.join(' ')}: ${r.stderr}`);
  }
  const svg = fs.readFileSync(path.join(tmp, 'sized.svg'), 'utf8');
  assert.match(svg, /^<svg [^>]*width="720" height="400"/);
});

test('--json summaries for render and check', () => {
  const spec = write('summary.json', JSON.parse(run(['example', 'bar']).stdout));
  const out = path.join(tmp, 'summary.svg');
  const r = run(['render', spec, '-o', out, '--json']);
  assert.equal(r.status, 0, r.stderr);
  const info = JSON.parse(r.stdout);
  assert.equal(info.file, out);
  assert.equal(info.format, 'svg');
  assert.ok(info.width > 0 && info.height > 0);
  assert.deepEqual(info.warnings, []);

  const dual = write('dual2.json', { type: 'line', title: 'Revenue rose', data: [{ m: 1, v: 2, w: 5 }, { m: 2, v: 3, w: 6 }], x: 'm', y: 'v', y2: 'w' });
  const c = run(['check', dual, '--json']);
  assert.equal(c.status, 1);
  const found = JSON.parse(c.stdout);
  assert.equal(found.ok, false);
  assert.ok(found.findings.some((f) => f.code === 'CT006' && f.level === 'error'));
  assert.match(run(['check', dual]).stdout, /CT006/);
});

test('several specs render into a folder, in the format asked for', () => {
  const a = write('fa.json', JSON.parse(run(['example', 'bar']).stdout));
  const b = write('fb.json', JSON.parse(run(['example', 'kpi']).stdout));
  const dir = path.join(tmp, 'charts');
  assert.equal(run(['render', a, b, '-o', dir]).status, 0);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['fa.svg', 'fb.svg']);
  const html = path.join(tmp, 'pages') + path.sep;
  assert.equal(run(['render', a, b, '-o', html, '-f', 'html']).status, 0);
  assert.deepEqual(fs.readdirSync(html).sort(), ['fa.html', 'fb.html']);
  // Two specs with the same name would overwrite each other.
  fs.mkdirSync(path.join(tmp, 'other'), { recursive: true });
  const a2 = path.join(tmp, 'other', 'fa.json');
  fs.copyFileSync(a, a2);
  assert.equal(run(['render', a, a2, '-o', dir]).status, 2);
});

test('one bad spec among several: the rest are written, exit 1', () => {
  const good = write('good.json', JSON.parse(run(['example', 'bar']).stdout));
  const dir = path.join(tmp, 'mixed');
  const r = run(['render', good, path.join(tmp, 'absent.json'), '-o', dir]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /absent\.json: no such file/);
  assert.ok(fs.existsSync(path.join(dir, 'good.svg')));
});

test('PNG export: a PNG at the asked scale, or a clear message without a browser', () => {
  const spec = write('png.json', JSON.parse(run(['example', 'bar']).stdout));
  const out = path.join(tmp, 'chart.png');
  const r = run(['render', spec, '-o', out, '--scale', '1.5', '--json']);
  if (r.status !== 0) {
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /PNG export needs/);
    return;
  }
  const info = JSON.parse(r.stdout);
  const png = fs.readFileSync(out);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), Math.round(info.width * 1.5));
  assert.equal(png.readUInt32BE(20), Math.round(info.height * 1.5));
});
