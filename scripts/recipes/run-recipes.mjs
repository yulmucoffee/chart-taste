#!/usr/bin/env node
// Runs the code in every recipe (skills/chart-taste/references/recipes/*.md) and saves a PNG
// of each chart, so the code in the docs is known to work and can be looked at.
//
//   node scripts/recipes/run-recipes.mjs [recipe.md...] [-o outdir] [--scale 2]
//
// ```html and ```jsx blocks render in Chromium (run-html.mjs). The ```python blocks of a
// recipe run in order as one script, in a scratch directory with the datasets
// (run-python.py); the PNGs it saves are kept and the HTML pages it writes are rendered.
// Python is `python3`, or $PYTHON. PNGs land in scripts/recipes/out. Exits 1 if anything fails.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pagesFromRecipe, parseArgs, renderPages, report } from './run-html.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const recipeDir = path.join(here, '..', '..', 'skills', 'chart-taste', 'references', 'recipes');

function runPython(recipe, lib, out) {
  const work = path.join(out, `${lib}-python`);
  fs.rmSync(work, { recursive: true, force: true });
  const python = process.env.PYTHON || 'python3';
  const r = spawnSync(python, [path.join(here, 'run-python.py'), recipe, work], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    const err = (r.stderr || String(r.error || '')).trim().split('\n');
    const missing = /ModuleNotFoundError: No module named '([^']+)'/.exec(r.stderr || '');
    const hint = missing ? [`python module "${missing[1]}" is missing: pip install matplotlib pandas plotly altair`] : [];
    return { failed: { name: `${lib}-python`, png: '', problems: [...hint, ...err.slice(-6)] }, pngs: [], pages: [] };
  }
  const files = fs.readdirSync(work).sort();
  const pngs = [];
  for (const f of files.filter((f) => f.endsWith('.png'))) {
    const png = path.join(out, `${lib}-${f}`);
    fs.copyFileSync(path.join(work, f), png);
    pngs.push({ name: `${lib}-${path.basename(f, '.png')}`, png, problems: [] });
  }
  const pages = files.filter((f) => f.endsWith('.html'))
    .map((f) => ({ html: path.join(work, f), name: `${lib}-${path.basename(f, '.html')}` }));
  return { pngs, pages };
}

async function main(argv) {
  const opts = parseArgs(argv);
  const recipes = opts.files.length ? opts.files.map((f) => path.resolve(f))
    : fs.readdirSync(recipeDir).filter((f) => f.endsWith('.md')).sort().map((f) => path.join(recipeDir, f));
  fs.mkdirSync(opts.out, { recursive: true });
  const pages = [], results = [];
  for (const recipe of recipes) {
    const lib = path.basename(recipe, '.md');
    const own = await pagesFromRecipe(recipe, opts.out);
    let outputs = own.length;
    pages.push(...own);
    if (/^```python$/m.test(fs.readFileSync(recipe, 'utf8'))) {
      const py = runPython(recipe, lib, opts.out);
      if (py.failed) results.push(py.failed);
      results.push(...py.pngs);
      pages.push(...py.pages);
      outputs += py.pngs.length + py.pages.length + (py.failed ? 1 : 0);
    }
    // A recipe whose code fences stopped matching (```py, ```tsx) would otherwise pass unseen.
    if (!outputs) results.push({ name: lib, png: '', problems: ['no chart came out of this recipe: no ```html, ```jsx or ```python block, or the Python wrote no PNG or HTML'] });
  }
  results.push(...await renderPages(pages, opts));
  results.sort((a, b) => a.name.localeCompare(b.name));
  const failed = report(results);
  console.log(`\n${results.length - failed} ok, ${failed} failed`);
  return failed ? 1 : 0;
}

main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e); process.exit(1); });
