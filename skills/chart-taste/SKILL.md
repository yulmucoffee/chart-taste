---
name: chart-taste
description: >-
  Make charts that look like a newsroom graphics desk made them: a headline that states the
  finding, the series that matters highlighted against gray context, direct labels instead of
  legends, hairline grids, a source line. Use whenever the user wants a chart, graph, plot,
  figure or data visualization; turns a CSV, spreadsheet or query result into an image; asks to
  restyle, fix or review a chart; or adds charts to a README, report, slide, blog post, social
  post or dashboard. Includes a zero-dependency renderer (JSON spec to SVG, PNG or HTML; Node 18+)
  with 26 chart types and an editorial linter, plus style recipes for matplotlib, Plotly,
  Chart.js, ECharts, Vega-Lite (and Altair), D3, Observable Plot and Recharts when the chart has
  to live in the user's code.
license: MIT
metadata:
  version: 0.1.0
  homepage: https://github.com/yulmucoffee/chart-taste
---

# chart-taste

A default chart answers "what is in the data?". A good chart answers "what should I see?".
This skill makes the second kind: it decides what the chart is *for* first, then draws it
the way a graphics editor would.

Paths below are relative to this skill's directory (the folder holding this file).

## Choose how to draw it

| The chart will live in… | Do this |
|---|---|
| An image or a page: README, report, doc, slide, chat reply, social post, issue, PR | Write a JSON spec and render it with `scripts/chart-taste.mjs` (below). The renderer applies every rule in this file for you. |
| The user's code: a React dashboard, a notebook, an app screen, an existing plotting script | Use their library. Apply the rules below with the recipe in `references/recipes/<library>.md`. |
| Someone else's chart that needs a review or fix | Walk the checklist in `references/review.md` and say what to change, worst problem first. |

If Node 18+ is not available, use a recipe instead of the renderer.

## The procedure

1. **Find the finding.** Before picking a chart, write the one sentence the reader should
   leave with. That sentence is the title: "Solar overtook wind for the first time in 2025",
   not "Electricity generation by source". If there is no finding yet, look at the data first
   (`inspect`, below). If the user's request already states the point, use it.
2. **Pick the form for the job**, not for variety: see the table below and
   `references/choosing.md`. Sometimes the answer is a number in a sentence or a table.
3. **Cut the data to the story.** Keep the rows that carry the finding plus the context that
   makes it mean something. At most ~8 named series, ~15 bars. Never invent or "fill in"
   numbers; illustrative data must say so in the source line.
4. **Write the spec**: type, title, subtitle (what is measured, in what unit), source, data,
   fields, and `highlight` — the thing the title is about.
5. **Render, then read the warnings.** They are an editor's notes: a label-like title, a
   missing source, too many series, text that did not fit. Fix the spec and render again.
6. **Look at the result** when you can view images (render a PNG). Does the eye land on what
   the title says? Is the highlighted series the one named in the title? Any collisions?
7. **Deliver** the image with alt text (the title plus one sentence about the data), and keep
   the spec next to it so the chart can be regenerated when the data changes.

## Render

```bash
node scripts/chart-taste.mjs inspect data.csv            # columns, ranges, suggested charts
node scripts/chart-taste.mjs inspect data.csv -o chart.json   # starter spec to edit
node scripts/chart-taste.mjs render chart.json -o chart.svg   # or .png (2x) or .html
node scripts/chart-taste.mjs check chart.json            # editorial lint only
node scripts/chart-taste.mjs example slope               # a working spec for any type
node scripts/chart-taste.mjs types                       # every type and what it is for
```

The same CLI is published on npm: `npx chart-taste render chart.json -o chart.png`.

- **SVG** for READMEs, docs and the web: crisp, small, text stays text.
- **PNG** (`-o chart.png`, 2x) for slides, chat and social posts. Uses Playwright or a local
  Chrome/Chromium/Edge if present; if neither exists, deliver SVG or HTML instead.
- **HTML** for a self-contained page: hover tooltips, light and dark versions that follow the
  reader's system, a data table, and download buttons.

Data paths in a spec are relative to the spec file. CSV, TSV and JSON are read directly;
dates, years, `%`, currency symbols and thousands separators are recognized.

## A spec

```json
{
  "type": "line",
  "title": "Solar overtook wind for the first time in 2025",
  "subtitle": "World electricity generation, terawatt-hours",
  "source": "Ember; Energy Institute via Our World in Data",
  "data": [
    { "year": 2021, "source": "Solar", "twh": 1054 },
    { "year": 2021, "source": "Wind", "twh": 1857 },
    { "year": 2022, "source": "Solar", "twh": 1333 },
    { "year": 2022, "source": "Wind", "twh": 2108 },
    { "year": 2023, "source": "Solar", "twh": 1664 },
    { "year": 2023, "source": "Wind", "twh": 2319 },
    { "year": 2024, "source": "Solar", "twh": 2143 },
    { "year": 2024, "source": "Wind", "twh": 2510 },
    { "year": 2025, "source": "Solar", "twh": 2779 },
    { "year": 2025, "source": "Wind", "twh": 2713 }
  ],
  "x": "year",
  "y": { "field": "twh", "unit": "TWh" },
  "series": "source",
  "highlight": "Solar"
}
```

Everything else is optional and has an editorial default. The fields every chart shares:

| Field | Meaning |
|---|---|
| `type` | Chart type (table below). Aliases work: `slopegraph`, `small-multiples`, `doughnut`… |
| `title` | The finding, as a sentence. Wrapped and balanced automatically. |
| `subtitle` | What is measured, where, when, and the unit. |
| `source`, `notes`, `credit` | Footer: who collected the data; caveats; your byline. |
| `data` | Rows (`[{…}]`), a file path (`"data.csv"`), or `{ "columns": { "year": […] } }`. |
| `highlight` | Category or series name(s) the title is about. Colored in the order listed; the rest gray. |
| `annotations` | Notes on the chart: `{ "x": 2020, "y": 41, "text": "…" }`, ranges, reference lines. |
| `theme` | `paper` (default), `white`, `dark`, or `{ "base": "white", "accent": "#0a7cff" }`. |
| `size` | `default` (680 wide), `wide`, `square`, `x`, `social`, `slide`, `mobile`, or `{ "width", "height" }`. |
| `locale` | Number and date formats: `"ko-KR"`, `"de-DE"`, `"ja-JP"`… (default `en-US`). |

Axis fields (`x`, `y`) take a column name or an object:
`{ "field": "share", "unit": "%", "min": 0, "max": 50, "log": true, "format": "points", "label": "Share" }`.
The full reference, per chart type, is `references/spec.md`.

## Chart types by job

| The job | Types |
|---|---|
| Change over time | `line` (few series), `area` (a total or its parts), `column` (per period), `facet` small multiples (many series) |
| Rank or compare categories | `bar` (the default), `dot` (zero not meaningful), `lollipop`, `table` (exact values) |
| Change between two points | `slope` (2 moments, many items), `dumbbell` (gap or change per row), `bump` (rank over time) |
| Distribution | `histogram`, `beeswarm` (every item, labeled), `strip`, `range` (min to max) |
| Relationship | `scatter`, `bubble` (third measure as size) |
| Part of a whole | `parts` (one 100% bar), `waffle` (counts people understand), `donut` (2–5 parts), `treemap` (many, nested) |
| Patterns in a grid | `heatmap` (rows × columns), `calendar` (one cell per day) |
| How a total changed | `waterfall` |
| Two groups back to back | `pyramid` |
| A headline number | `kpi` (number, delta with ▲▼, sparkline) |

When unsure: a sorted `bar` for categories, a `line` for time. See `references/choosing.md`.

## The rules

The renderer applies these. In any other tool, apply them by hand.

1. **The title states the finding** — a sentence with a verb. The subtitle carries the measure
   and unit; the footer credits the source ("Illustrative data" when it is made up).
2. **Highlight what the title is about; everything else is gray context.** Color is spent on
   meaning, not decoration. Highlight colors follow the order of the `highlight` list, so the
   same entity keeps its color across charts.
3. **Label directly.** Names at line ends, values at bar ends. A legend only when labels cannot fit.
4. **One axis.** Never a dual-axis chart. Two measures: two charts, small multiples, or both
   indexed to 100.
5. **Bars start at zero; lines need not.** A bar's length is its value.
6. **Sort by value** unless the categories have their own order (time, age bands, scales).
7. **Recede the scaffolding**: hairline gridlines on the value axis only, a dark zero baseline,
   no borders, boxes, 3D, shadows or gradients. Write the unit once, on the top tick.
8. **Round for the reader**: "21%", not "20.73%"; "2.4M", not "2,413,551" — unless the exact
   value is the point.
9. **Few colors, fixed order.** Categorical colors are assigned in palette order, never cycled.
   Past 8 series: highlight a few, fold the rest into "Other", or use small multiples.
10. **Status needs a sign, not just a color**: "▲ 12%", not a green number.
11. **Accessible by default**: alt text, a data table (HTML), palettes checked for color
    blindness, text at least 11px, contrast checked against the background.

## Writing the words

- **Title**: the finding in ≤ 90 characters, sentence case, no period. Prefer specific and
  verifiable: "China emits more CO₂ than the next five countries combined".
- **Subtitle**: "Share of electricity from solar, 2024, %". Units and period belong here, not
  in the title.
- **Annotations**: one or two, where the story happens ("Lockdowns begin"). Not a caption for
  every point.
- **Numbers in text match the chart**: if the title says "a fifth", the chart shows ~20%.

More in `references/writing.md`, including headline patterns and Korean/Japanese notes.

## Checks before you deliver

- [ ] The title is a sentence that is true of the data shown (check the numbers it claims).
- [ ] The highlighted item is the one the title names.
- [ ] Source line present; units present; no placeholder text ("TODO").
- [ ] `render` printed no warnings, or each remaining one is a deliberate choice.
- [ ] You looked at the image: no overlaps, nothing cut off, the eye goes to the point.

## Reference files

| File | Read it when |
|---|---|
| `references/spec.md` | Writing a spec: every chart type and option, with examples. |
| `references/choosing.md` | Unsure which chart fits; or whether it should be a chart at all. |
| `references/writing.md` | Writing titles, subtitles, annotations, sources, number formats. |
| `references/style.md` | Reproducing the look elsewhere: type scale, colors, spacing, marks. |
| `references/review.md` | Reviewing or fixing an existing chart. |
| `references/recipes/<library>.md` | The chart must be code in the user's library: `matplotlib`, `plotly` (Python and JS), `chartjs`, `echarts`, `vega-lite` (also Altair), `d3`, `observable-plot` or `recharts`. Each has the tokens, a setup block and complete line and bar examples. |
