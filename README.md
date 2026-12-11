<div align="center">
  <img src="assets/logo.svg" width="84" alt="">
  <h1>chart-taste</h1>
  <p><strong>Charts that state the finding.</strong></p>
  <p>An Agent Skill that gives Claude Code, Codex, Cursor and other coding agents a newsroom
  graphics desk's taste in charts, with a zero-dependency renderer that turns a short JSON spec
  into SVG, PNG or HTML.</p>
  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1b1a17" alt="License: MIT"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/dependencies-0-1b1a17" alt="No dependencies"></a>
    <a href="package.json"><img src="https://img.shields.io/badge/node-18%2B-1b1a17" alt="Node 18+"></a>
    <a href="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml"><img src="https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  </p>
  <p><strong>English</strong> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a></p>
</div>

![Left, the default chart an agent draws: a title naming the axes, a legend, a marker on every point, four bright colors, a full grid. Right, the same data with chart-taste: the title reads "Solar overtook wind for the first time in 2025", solar and wind are in color, hydro and nuclear in gray, the lines are named at their ends, and the source sits in the footer.](docs/img/before-after.png)

```bash
npx skills add yulmucoffee/chart-taste
```

That is the whole install. Then ask for charts the way you already do, and the agent writes a
JSON spec, renders it, reads the editor's notes and hands back the image with the spec beside it.

[Try it in your browser](https://yulmucoffee.github.io/chart-taste/#try) — edit a spec and watch
the chart redraw. There is a [gallery](https://yulmucoffee.github.io/chart-taste/#gallery) too.

## Why

Ask an agent to chart data and you get the library's defaults: a title naming the axes, a legend,
a bright color for every series, a marker on every point. The chart shows the data and says
nothing. A graphics editor works the other way round: decide what the reader should see, make that
the headline, color what the headline is about, gray the rest and put the labels on the data.
chart-taste turns that habit into a procedure an agent follows, with a renderer that keeps the
rules by construction.

## What it does

- **Finds the finding first.** Before drawing, the agent writes the sentence the reader should
  leave with. That sentence becomes the title: "Solar overtook wind for the first time in 2025",
  not "Electricity generation by source".
- **Draws it the way a newsroom would.** Highlight and gray context, labels on the data instead of
  a legend, one axis, bars from zero, hairline grids, the unit once, the source in the footer,
  light and dark themes, palettes checked for color blindness.
- **Computes, never guesses.** The agent writes a spec; the renderer computes every coordinate
  from the data, so bars end exactly at their values and labels push apart instead of colliding.
  Each render returns notes — a label-like title, a missing source — that the agent fixes before
  you see the chart.
- **Goes where the chart lives.** SVG for docs, 2x PNG for slides and posts, a self-contained
  HTML page with tooltips and a data table; recipes carry the same look into your own library.

## A spec, and what it draws

```json
{
  "type": "bar",
  "title": "Spain and the Netherlands now get a fifth of their electricity from the sun",
  "subtitle": "Solar share of electricity generation, 2025, countries generating over 100 TWh a year",
  "x": {"field": "solar_share", "format": "points"},
  "y": "country",
  "highlight": ["Spain", "Netherlands"],
  "source": "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data",
  "notes": "Top 12 of the 32 countries with 2025 data.",
  "data": [
    {"country": "Spain", "solar_share": 21.8},
    {"country": "Netherlands", "solar_share": 21.1},
    {"country": "Australia", "solar_share": 19.6},
    {"country": "Pakistan", "solar_share": 18.8},
    {"country": "Germany", "solar_share": 17.9},
    {"country": "Italy", "solar_share": 16.9},
    {"country": "Brazil", "solar_share": 11.8},
    {"country": "Poland", "solar_share": 11.3},
    {"country": "China", "solar_share": 11.1},
    {"country": "Turkey", "solar_share": 10.5},
    {"country": "Japan", "solar_share": 9.8},
    {"country": "India", "solar_share": 9.4}
  ]
}
```

<img src="docs/img/bar-solar-share.png" width="680" alt="Horizontal bar chart titled 'Spain and the Netherlands now get a fifth of their electricity from the sun'. Spain (21.8%) and the Netherlands (21.1%) are in orange; ten other countries, from Australia (19.6%) to India (9.4%), are in gray.">

Everything the spec leaves out has an editorial default: order, number format, colors, label
placement, size. Data can be a CSV, TSV or JSON file next to the spec. The full reference is
[`references/spec.md`](skills/chart-taste/references/spec.md).

## Gallery

Thirty-five charts on real data from Our World in Data, every headline checked against the
numbers before it was written.

<table>
<tr>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#scatter-gdp-co2"><img src="docs/img/scatter-gdp-co2.png" alt="Scatter plot: rich Sweden and Switzerland emit less than half as much CO2 per person as China"></a></td>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#slope-netherlands-solar"><img src="docs/img/slope-netherlands-solar.png" alt="Slope chart: the Netherlands went from 1% solar power to over a fifth in ten years"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#kpi-2025"><img src="docs/img/kpi-2025.png" alt="Headline numbers: solar grew 30% in 2025 while coal slipped"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#waterfall-2025"><img src="docs/img/waterfall-2025.png" alt="Waterfall chart: solar covered three-quarters of the rise in world electricity in 2025"></a></td>
</tr>
</table>

**[All thirty-five, light and dark, with their specs →](https://yulmucoffee.github.io/chart-taste/#gallery)**

## The rules

The same chart, one rule at a time:

![A default matplotlib chart becomes a chart-taste chart in five steps: strip the markers and box, write the finding as the title, color solar and wind and gray the rest, label the lines instead of using a legend, then add the unit, the zero line and the source.](docs/img/makeover.gif)

1. **The title states the finding.** A sentence with a verb. The subtitle carries the measure and
   the unit; the footer credits the source.
2. **Color what the title is about; the rest is gray.** A highlighted entity keeps its color from
   chart to chart.
3. **Label directly.** Names at line ends, values at bar ends. A legend only when labels can't fit.
4. **One axis.** Never a dual axis. Two measures: two charts, or both indexed to 100.
5. **Bars start at zero.** Lines don't have to.
6. **Sort by value**, unless the categories have their own order: time, age, a scale.
7. **Quiet scaffolding.** A hairline grid on the value axis only, a dark zero line, no boxes, 3D
   or gradients. The unit once, on the top tick.
8. **Round for the reader.** "21%", not "20.73%"; "2.4M", not "2,413,551".
9. **Few colors, in a fixed order.** Past eight series: highlight a few, fold the rest into
   "Other", or use small multiples.
10. **Accessible by default.** Alt text, a data table in HTML output, contrast checks, and palettes
    tested for color blindness.

The reasoning and the exceptions are in [`SKILL.md`](skills/chart-taste/SKILL.md) and
[`references/`](skills/chart-taste/references).

## Chart types

Twenty-six types, chosen by the job the chart does:

| The job | Types |
|---|---|
| Change over time | `line`, `area`, `column`, small multiples (`facet`) |
| Rank or compare | `bar`, `dot`, `lollipop`, `table` |
| Change between two points | `slope`, `dumbbell`, `bump` (rank over time) |
| Distribution | `histogram`, `beeswarm`, `strip`, `range` |
| Relationship | `scatter`, `bubble` |
| Part of a whole | `parts`, `waffle`, `donut`, `pie`, `treemap` |
| Patterns in a grid | `heatmap`, `calendar` |
| How a total changed | `waterfall` |
| Two groups back to back | `pyramid` |
| The number is the story | `kpi` (big number, change, sparkline) |

`chart-taste types` describes each one; `chart-taste example <type>` prints a working spec.

## In your own code

When the chart belongs in your app, notebook or dashboard, the agent writes it in your library
with a recipe: the tokens, a setup block and complete examples.

[matplotlib](skills/chart-taste/references/recipes/matplotlib.md) ·
[Plotly](skills/chart-taste/references/recipes/plotly.md) ·
[Chart.js](skills/chart-taste/references/recipes/chartjs.md) ·
[ECharts](skills/chart-taste/references/recipes/echarts.md) ·
[Vega-Lite and Altair](skills/chart-taste/references/recipes/vega-lite.md) ·
[D3](skills/chart-taste/references/recipes/d3.md) ·
[Observable Plot](skills/chart-taste/references/recipes/observable-plot.md) ·
[Recharts](skills/chart-taste/references/recipes/recharts.md)

Every recipe's code is run and rendered in CI, so what you copy works.

## Install

**Any agent** ([skills CLI](https://github.com/vercel-labs/skills): Claude Code, Codex, Cursor,
GitHub Copilot, Gemini CLI, OpenCode and more):

```bash
npx skills add yulmucoffee/chart-taste
```

<details>
<summary>Claude Code · Codex · Copilot CLI · Gemini CLI · Claude apps · by hand</summary>

**Claude Code plugin**

```
/plugin marketplace add yulmucoffee/chart-taste
/plugin install chart-taste@chart-taste
```

**Codex plugin**

```bash
codex plugin marketplace add yulmucoffee/chart-taste
codex plugin add chart-taste@chart-taste
```

**GitHub Copilot CLI**

```bash
copilot plugin marketplace add yulmucoffee/chart-taste
copilot plugin install chart-taste@chart-taste
```

**Gemini CLI**

```bash
gemini skills install https://github.com/yulmucoffee/chart-taste.git --path skills/chart-taste
```

**Claude apps (claude.ai, desktop):** download `chart-taste.zip` from
[Releases](https://github.com/yulmucoffee/chart-taste/releases) and upload it as a skill.

**By hand:** copy [`skills/chart-taste`](skills/chart-taste) into your agent's skills folder, for
example `~/.claude/skills/` (Claude Code) or `~/.agents/skills/` (Codex and other agents that
read it).

</details>

The renderer needs Node 18+. Without Node the skill still works: the agent uses a recipe for
whichever plotting library you have.

## CLI and API

From a clone, run `node skills/chart-taste/scripts/chart-taste.mjs` (the same CLI is packaged for
npm as `npx chart-taste`):

```bash
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv     # columns, ranges, suggested charts
node skills/chart-taste/scripts/chart-taste.mjs inspect data.csv -o chart.json  # a starter spec
node skills/chart-taste/scripts/chart-taste.mjs render chart.json -o chart.svg # .png (2x) or .html
node skills/chart-taste/scripts/chart-taste.mjs check chart.json     # the editor's notes only
node skills/chart-taste/scripts/chart-taste.mjs example slope        # a working spec for any type
node skills/chart-taste/scripts/chart-taste.mjs palette "#2d6bb4,#e4572e,#13a087"  # contrast, color blindness
```

```js
import { render, renderHTML } from 'chart-taste';
import { svgToPng } from 'chart-taste/png';

const { svg, width, height, warnings } = render(spec);   // pure: no file system, no DOM
const { html } = renderHTML(spec);                       // light and dark, tooltips, data table
await svgToPng(svg, { width, height, out: 'chart.png' }); // Node only
```

`render` runs in Node, Deno, Bun and the browser. PNG output uses Playwright, a local Chrome,
Chromium or Edge, or `rsvg-convert`, whichever is installed.

## Questions

<details>
<summary>Which agents does it work with? Does it need the network or an API key?</summary>

Any agent that reads Agent Skills (`SKILL.md`): Claude Code and the Claude apps, Codex, Cursor,
GitHub Copilot, Gemini CLI, OpenCode and others. The renderer is plain Node and works without an
agent too. No network, no API key: nothing is downloaded when a chart renders.
</details>

<details>
<summary>Why a JSON spec instead of letting the agent write SVG?</summary>

Models are good at deciding what a chart should say and unreliable at turning numbers into
coordinates by hand: bars end up the wrong length and labels land on top of each other. The spec
keeps the judgment with the agent and the arithmetic with code.
</details>

<details>
<summary>Can I use my own colors, fonts and languages?</summary>

Yes. `"theme": { "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans" }`, or a full
`palette`, which `chart-taste palette` will check. Korean, Japanese and Chinese are measured and
wrapped properly, and `"locale": "ko-KR"` writes numbers as 1.2억 or 3조 and dates as 2025년 3월.
</details>

## Contributing

Recipes for more libraries (ggplot2, seaborn, Bokeh, Swift Charts…), examples with checked
headlines, bug reports with the spec that broke, and translations are welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md); `npm test` runs the suite.

Example data: [Our World in Data](https://ourworldindata.org) (CC BY 4.0), from Ember, the Energy
Institute Statistical Review of World Energy, the Global Carbon Budget and the Maddison Project
Database. Text is measured with the metrics of [Inter](https://rsms.me/inter/); no font is
bundled.

<div align="center">
  <p><a href="LICENSE">MIT</a> © yulmucoffee</p>
  <p><a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="https://yulmucoffee.github.io/chart-taste/">Site</a></p>
</div>
