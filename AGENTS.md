# Notes for coding agents

This repository is the chart-taste Agent Skill and its renderer. Read
[CONTRIBUTING.md](CONTRIBUTING.md) first: it has the layout, the ground rules and what each
kind of change needs. The points below are the ones agents tend to miss.

## Commands

```bash
npm test                                   # must pass before you finish
node skills/chart-taste/scripts/chart-taste.mjs render spec.json -o out.png   # look at your change
node skills/chart-taste/scripts/chart-taste.mjs check spec.json --strict
npm run gallery                            # after any change to rendering
```

## Invariants

- `skills/chart-taste/scripts/` has no dependencies, and `scripts/lib/` stays browser-safe
  (no `node:` imports outside `png.mjs`). Don't add packages to the root `package.json`.
- Rendering is deterministic. Don't measure text with a browser or read the clock.
- `docs/` and `skills/chart-taste/assets/examples/` are generated. Change the generator
  (`scripts/build-gallery.mjs`, `scripts/examples/build.py`), then regenerate.
- Every ` ```json ` block in `SKILL.md`, `references/*.md` and the READMEs (`README.md`,
  `README.ko.md`, `README.ja.md`) must render without warnings. If you change the spec format, update those blocks.
- Never invent data for an example. Real data needs a source; anything else says
  "Illustrative data" in the source line.
- After a rendering change, render a PNG and look at it. Tests catch NaN and warnings; they
  don't catch a label sitting on top of a line.

## Keep in step

- **Version**: `package.json`, `skills/chart-taste/scripts/lib/version.mjs`, the `metadata`
  in `SKILL.md`, `.claude-plugin/plugin.json` and `.codex-plugin/plugin.json`
  (`test/meta.test.mjs` checks them).
- **Type count** ("26 chart types"): `SKILL.md`'s description, the READMEs, the plugin
  descriptions and `CHANGELOG.md`.
- **Plugin descriptions**: identical in `.claude-plugin/plugin.json`,
  `.claude-plugin/marketplace.json` and `.codex-plugin/plugin.json`.
- **Recipes**: a new recipe is listed in `SKILL.md`'s description and reference table, and in
  the READMEs.

## Writing

The skill teaches agents to write chart titles that state a finding in plain words. Hold the
repository's own prose to the same standard: short sentences, concrete nouns, no hype.
