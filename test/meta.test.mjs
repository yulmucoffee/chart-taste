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
  const said = new RegExp(`\\b${n} chart types\\b`);
  assert.match(description, said, 'SKILL.md description');
  assert.match(json('.claude-plugin/plugin.json').description, said, 'plugin description');
  assert.match(json('.codex-plugin/plugin.json').interface.longDescription, said, 'Codex longDescription');
  assert.match(read('CHANGELOG.md'), said, 'CHANGELOG.md');
  const words = { 26: 'Twenty-six' };
  assert.ok(words[n], `add the word for ${n} to test/meta.test.mjs`);
  assert.match(read('README.md'), new RegExp(`^${words[n]} types, `, 'm'), 'README.md');
  assert.match(read('README.ko.md'), new RegExp(`${n}가지`), 'README.ko.md');
  assert.match(read('README.ja.md'), new RegExp(`${n}種類`), 'README.ja.md');
});

test('every chart type is documented', () => {
  const section = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
  const spec = section(read('skills/chart-taste/references/spec.md'), '## Chart types', '## Warnings');
  const headings = [...spec.matchAll(/^### (.+)$/gm)].map((m) => m[1]).join(', ');
  const en = section(read('README.md'), '## Chart types', '## In your own code');
  const ko = read('README.ko.md');
  const ja = read('README.ja.md');
  for (const type of Object.keys(CHARTS)) {
    assert.match(headings, new RegExp(`(^|, )${type}(,|$)`), `### ${type} in references/spec.md`);
    assert.ok(en.includes(`\`${type}\``), `${type} in the README chart types table`);
    assert.ok(ko.includes(`\`${type}\``), `${type} in README.ko.md`);
    assert.ok(ja.includes(`\`${type}\``), `${type} in README.ja.md`);
  }
});

test('every recipe is listed in SKILL.md and both READMEs', () => {
  const names = { chartjs: 'Chart.js', d3: 'D3', echarts: 'ECharts', matplotlib: 'matplotlib', 'observable-plot': 'Observable Plot', plotly: 'Plotly', recharts: 'Recharts', 'vega-lite': 'Vega-Lite' };
  const files = fs.readdirSync(path.join(root, 'skills/chart-taste/references/recipes')).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    const lib = f.slice(0, -3);
    assert.ok(names[lib], `add ${lib} to the names in test/meta.test.mjs`);
    assert.ok(description.includes(names[lib]), `${names[lib]} in SKILL.md description`);
    assert.ok(skill.includes(`\`${lib}\``), `\`${lib}\` in the recipes row of SKILL.md's reference table`);
    for (const doc of ['README.md', 'README.ko.md', 'README.ja.md']) {
      assert.ok(read(doc).includes(`recipes/${f}`), `recipes/${f} linked from ${doc}`);
    }
  }
});

test('files the docs point at exist', () => {
  for (const doc of ['README.md', 'README.ko.md', 'README.ja.md', 'CONTRIBUTING.md', 'skills/chart-taste/SKILL.md']) {
    const base = path.dirname(path.join(root, doc));
    for (const [, link, src] of read(doc).matchAll(/\]\(((?!https?:|#|mailto:)[^)\s]+)\)|src="((?!https?:)[^"]+)"/g)) {
      const target = link ?? src;
      assert.ok(fs.existsSync(path.resolve(base, target.split('#')[0])), `${doc} links to ${target}`);
    }
  }
});
