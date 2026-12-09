// Every ```json block in the skill's docs is a complete spec and must render without errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../skills/chart-taste/scripts/lib/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = [
  'skills/chart-taste/SKILL.md',
  ...fs.readdirSync(path.join(root, 'skills/chart-taste/references')).filter((f) => f.endsWith('.md')).map((f) => `skills/chart-taste/references/${f}`),
  'README.md',
  'README.ko.md',
].filter((f) => fs.existsSync(path.join(root, f)));

for (const file of docs) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const blocks = [...text.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]);
  blocks.forEach((src, i) => {
    test(`${file} example ${i + 1} renders`, () => {
      const spec = JSON.parse(src);
      const res = render(spec);
      assert.match(res.svg, /^<svg /);
      assert.doesNotMatch(res.svg, /NaN|undefined|Infinity/);
      const errors = res.warnings.filter((w) => w.level === 'error');
      assert.deepEqual(errors, []);
      const noisy = res.warnings.filter((w) => w.level === 'warn');
      assert.deepEqual(noisy, [], `${file} example ${i + 1}: ${noisy.map((w) => w.code + ' ' + w.message).join('; ')}`);
    });
  });
}
