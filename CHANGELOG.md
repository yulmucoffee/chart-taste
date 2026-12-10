# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-09

First release.

- The `chart-taste` Agent Skill: a procedure for charts that state the finding, the rules, and
  references for choosing a form, writing titles, the visual style and reviewing charts.
- A zero-dependency renderer (Node 18+, Deno, Bun, browsers): JSON spec to SVG, 2x PNG or a
  self-contained HTML page with light and dark versions, tooltips and a data table.
- 26 chart types: line, area, column, bar, dot, lollipop, dumbbell, range, slope, bump, scatter,
  bubble, histogram, beeswarm, strip, heatmap, calendar, donut, pie, waffle, parts, treemap,
  waterfall, pyramid, kpi and table, plus small multiples for line, area and column.
- An editorial linter (`chart-taste check`) and a palette checker for color blindness and
  contrast (`chart-taste palette`). The renderer also says when it had to leave something out:
  an annotation outside the chart or on top of another, or a title cut short to fit.
- The same spec gives the same SVG, byte for byte, from run to run and in any time zone, so
  charts diff cleanly in git.
- `chart-taste inspect` describes a data file and suggests charts with starter specs.
- Data from CSV, TSV (or `;` and `|` separated) and JSON files, or inline rows. Numbers may
  carry thousands separators, decimal commas (`1,5`, `1.234,5`), currency and percent signs;
  dates may be ISO, US (`3/1/2025`), day-first (`13/01/2025`, `01.03.2025`) or Korean
  (`2025. 3. 1.`).
- Locales for numbers and dates, including Korean, Japanese and Chinese units (만, 억, 조).
- Size presets for posts and slides (`x`, `square`, `social`, `portrait`, `slide`, `mobile`…).
  At a fixed size every chart fits the frame: KPI tiles take the arrangement with the biggest
  numbers, and a long table says how many rows it left out.
- Recipes for matplotlib, Plotly, Chart.js, ECharts, Vega-Lite (and Altair), D3, Observable
  Plot and Recharts, each tested by rendering its code.
- 35 examples on Our World in Data, each headline checked against the data.
- Plugin manifests for Claude Code, Codex and GitHub Copilot.

[0.1.0]: https://github.com/yulmucoffee/chart-taste/releases/tag/v0.1.0
