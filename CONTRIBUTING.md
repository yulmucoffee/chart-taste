# Contributing

Thanks for helping. chart-taste is small on purpose: one skill, one renderer with no
dependencies, and docs that are tested like code. This page explains how the pieces fit and
what each kind of change needs.

## Layout

```
skills/chart-taste/            what ships (the skill folder agents install)
  SKILL.md                     the procedure and the rules
  references/                  spec, choosing, writing, style, review, recipes/<library>.md
  scripts/chart-taste.mjs      the CLI
  scripts/lib/                 the renderer: pure ES modules, no file system, no DOM
  scripts/lib/charts/          one module per chart family
  assets/examples/             35 example specs (generated, see below)
scripts/                       maintainer tools, not shipped
  examples/build.py            writes the examples from Our World in Data and checks every headline
  build-gallery.mjs            builds the site in docs/ (and README PNGs with --png)
  site/                        the site's page template, styles and script
  recipes/                     renders every code block in references/recipes/*.md
  readme/                      the README's before/after, social images and the site's makeover frames
  build-skill-zip.mjs          dist/chart-taste.zip for claude.ai and the desktop app
test/                          node:test suites (npm test)
docs/                          the GitHub Pages site (generated: don't edit by hand)
```

## Ground rules

- **No runtime dependencies.** `skills/chart-taste/scripts` must run on a bare Node 18. Code in
  `scripts/lib/` must also run in a browser: no `node:` imports there except in `png.mjs`.
- **Deterministic output.** The same spec gives the same SVG on every machine. Text is measured
  with built-in font metrics, never with a browser.
- **The docs are tested.** Every ` ```json ` block in `SKILL.md`, `references/*.md` and both
  READMEs is a complete spec and must render with no warnings (`test/docs.test.mjs`).
- **Charts tell the truth.** Example data is real and sourced, or the source line says
  "Illustrative data". Every headline in `assets/examples` is checked against the numbers by
  `scripts/examples/build.py`; a new example needs a `check()` for its claim.
- **Write plainly.** Short sentences, concrete words, no marketing language. The skill teaches
  agents to write; its own text should be the example.

## Running things

```bash
npm test                                   # all unit, render, CLI and docs tests
node skills/chart-taste/scripts/chart-taste.mjs check my-spec.json --strict
npm run gallery                            # rebuild docs/ from the examples
node scripts/build-gallery.mjs --png       # also the README PNGs (needs Playwright or Chrome)
python3 scripts/optimize-png.py docs/img   # shrink them
python3 scripts/examples/build.py          # regenerate the examples (downloads OWID CSVs once)
```

Recipe tests need Chromium through Playwright, and Python with matplotlib, pandas, plotly and
altair (set `PYTHON` to use another interpreter than `python3`):

```bash
npm install --prefix scripts/recipes
npx --prefix scripts/recipes playwright install chromium
pip install matplotlib pandas plotly altair
node scripts/recipes/run-recipes.mjs       # renders every block; PNGs land in scripts/recipes/out
```

Look at the PNGs, not just the exit code: the harness proves the code runs, your eyes prove it
looks right.

## Adding a chart type

1. `scripts/lib/charts/<type>.mjs`, registered in `charts/index.mjs` (with any aliases).
2. A catalog entry in `scripts/lib/catalog.mjs`: the job, when to use it, the data shape and a
   working example spec. `chart-taste example <type>` and the tests use it.
3. A section in `references/spec.md`, a row in the tables in `SKILL.md` and both READMEs, and a
   line in `references/choosing.md` saying when to pick it over its neighbors.
4. A real-data example in `scripts/examples/build.py` with a checked headline, then
   `npm run gallery`. Add it to `ORDER` in `scripts/build-gallery.mjs`.
5. Update the type count wherever it appears (`npm test` checks `SKILL.md`) and the CHANGELOG.

## Adding a recipe

A recipe teaches the look in a library people already use. Copy the structure of
`references/recipes/chartjs.md`:

1. **Frame and tokens**: the colors, type sizes and the title/subtitle/source frame.
2. **Line chart**: highlight plus gray context, direct labels at the line ends, unit on the top tick.
3. **Bar chart**: sorted, values at the bar ends, one bar highlighted, a zero line.
4. **Rules in <library> terms**: a table mapping each rule to the library's options.
5. **Common fixes**: what to delete from a default chart.

Every full example must be a complete, runnable block (` ```html ` page, ` ```jsx ` component
with a default export, or ` ```python ` script) using the same data as the other recipes. Add
a JavaScript library to `scripts/recipes/package.json` (a Python one to the `pip install` lines
here and in `.github/workflows/ci.yml`), run the harness, compare your PNGs with the
renderer's output for the same data, and list the recipe in `SKILL.md` and both READMEs.

Wanted: ggplot2, seaborn, Bokeh, Swift Charts, Jetpack Compose, Flutter (fl_chart),
Excel and Google Sheets.

## Reporting a bad chart

Open an issue with the spec (or the smallest spec that shows the problem), the PNG or SVG it
produced, and what you expected. "This label overlaps that one" with a spec is easy to fix;
"it looks off" without one usually isn't.

## Pull requests

- One change per PR, with a line in `CHANGELOG.md` under "Unreleased".
- `npm test` passes, and `npm run gallery` leaves `docs/` unchanged (or the PR includes the
  rebuilt files).
- For visual changes, attach before and after PNGs.

By contributing you agree that your work is released under the [MIT License](LICENSE).
