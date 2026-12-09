// Things that must stay in step across the repository: versions, plugin descriptions, the type
// count, the skill's frontmatter and the list of recipes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHARTS, VERSION } from '../skills/chart-taste/scripts/lib/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const skill = read('skills/chart-taste/SKILL.md');
const front = skill.match(/^---\n([\s\S]*?)\n---\n/)[1];
const description = front.match(/description: >-\n((?: {2}.*\n?)+)/)[1].split('\n').map((l) => l.trim()).filter(Boolean).join(' ');

test('versions match', () => {
  const want = json('package.json').version;
  assert.equal(VERSION, want, 'scripts/lib/version.mjs');
  assert.match(front, new RegExp(`version: ${want.replace(/\./g, '\\.')}\\b`), 'SKILL.md metadata');
  assert.equal(json('.claude-plugin/plugin.json').version, want, '.claude-plugin/plugin.json');
  assert.equal(json('.codex-plugin/plugin.json').version, want, '.codex-plugin/plugin.json');
});

test('plugin descriptions match', () => {
  const d = json('.claude-plugin/plugin.json').description;
  assert.equal(json('.codex-plugin/plugin.json').description, d);
  assert.equal(json('.claude-plugin/marketplace.json').metadata.description, d);
});

test('SKILL.md frontmatter follows the Agent Skills format', () => {
  assert.match(front, /^name: chart-taste$/m);
  assert.ok(description.length > 0 && description.length <= 1024, `description is ${description.length} characters`);
  assert.doesNotMatch(description, /[<>]/);
});

test('the type count in the docs is the real one', () => {
  const n = Object.keys(CHARTS).length;
  assert.match(description, new RegExp(`\\b${n} chart types\\b`), 'SKILL.md description');
  assert.match(json('.claude-plugin/plugin.json').description, new RegExp(`\\b${n} chart types\\b`), 'plugin description');
});

test('every recipe is listed in SKILL.md and both READMEs', () => {
  const names = { chartjs: 'Chart.js', d3: 'D3', echarts: 'ECharts', matplotlib: 'matplotlib', 'observable-plot': 'Observable Plot', plotly: 'Plotly', recharts: 'Recharts', 'vega-lite': 'Vega-Lite' };
  const files = fs.readdirSync(path.join(root, 'skills/chart-taste/references/recipes')).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    const lib = f.slice(0, -3);
    assert.ok(names[lib], `add ${lib} to the names in test/meta.test.mjs`);
    assert.ok(description.includes(names[lib]), `${names[lib]} in SKILL.md description`);
    for (const doc of ['skills/chart-taste/SKILL.md', 'README.md', 'README.ko.md']) {
      assert.ok(read(doc).includes(`recipes/${f}`) || doc.endsWith('SKILL.md'), `recipes/${f} linked from ${doc}`);
    }
  }
});

test('files the docs point at exist', () => {
  for (const doc of ['README.md', 'README.ko.md', 'CONTRIBUTING.md', 'skills/chart-taste/SKILL.md']) {
    const base = path.dirname(path.join(root, doc));
    for (const [, target] of read(doc).matchAll(/\]\(((?!https?:|#|mailto:)[^)\s]+)\)|src="((?!https?:)[^"]+)"/g)) {
      if (!target) continue;
      assert.ok(fs.existsSync(path.resolve(base, target.split('#')[0])), `${doc} links to ${target}`);
    }
  }
});
