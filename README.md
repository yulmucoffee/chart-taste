# chart-taste

**Charts that state the finding.** An Agent Skill that gives Claude Code, Codex, Cursor and
other coding agents a newsroom graphics desk's taste in charts, plus a zero-dependency renderer
that turns a short JSON spec into a publication-ready SVG, PNG or HTML chart.

[![License: MIT](https://img.shields.io/badge/license-MIT-1b1a17)](LICENSE)
[![Dependencies: 0](https://img.shields.io/badge/dependencies-0-1b1a17)](package.json)
[![Node 18+](https://img.shields.io/badge/node-18%2B-1b1a17)](package.json)
[![CI](https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml/badge.svg)](https://github.com/yulmucoffee/chart-taste/actions/workflows/ci.yml)

![Before: a default matplotlib chart titled "Electricity Generation by Source (2000-2025)" with a legend, markers and four bright colors. After: the same data titled "Solar overtook wind for the first time in 2025", with solar and wind in color, the other sources in gray, and labels at the line ends.](docs/img/before-after.png)

```bash
npx skills add yulmucoffee/chart-taste
```

Then ask your agent for a chart. That's it.

**[Try it in your browser](https://yulmucoffee.github.io/chart-taste/#try)** ·
[Gallery](https://yulmucoffee.github.io/chart-taste/#gallery) ·
[Install](#install) ·
[What it does](#what-it-does) ·
[The rules](#the-rules) ·
[Chart types](#chart-types) ·
[In your own code](#in-your-own-code) ·
[CLI and API](#cli-and-api) ·
[한국어](README.ko.md)

## The problem

Ask an agent to chart some data and you get the library's defaults: a title that names the
axes, a legend to decode, a bright color for every series, a marker on every point, gridlines
in both directions. The chart shows the data. It doesn't say anything.

A graphics editor works the other way round. They decide what the reader should see, write it
down as the headline, color the thing the headline is about, push everything else back to gray
and put the labels on the data. chart-taste turns that habit into a procedure an agent follows,
and gives it a renderer that applies the rules by construction.

## What it does

- **Finds the finding first.** Before drawing anything, the agent writes the sentence the reader
  should leave with, and that sentence becomes the title: "Solar overtook wind for the first time
  in 2025", not "Electricity generation by source".
- **Draws it the way a newsroom would.** Highlight plus gray context, direct labels instead of
  legends, one axis, bars from zero, hairline grids, the unit written once, the source in the
  footer. Light and dark themes, and a palette checked for color blindness.
- **Computes, never guesses.** The agent writes a JSON spec; the renderer computes every
  coordinate from the data. Bars are exactly as long as their values, labels are pushed apart
  so they don't collide, and long titles are wrapped and balanced.
- **Edits like an editor.** Every render comes with notes: a title that reads like a label, a
  missing source, a dual axis, too many colors, a label that didn't fit. The agent fixes them
  before you see the chart.
- **Works where the chart lives.** SVG for READMEs and docs, 2x PNG for slides and posts, a
  self-contained HTML page with tooltips, a data table and light/dark. When the chart belongs in
  your code, recipes carry the same look into matplotlib, Plotly, Chart.js, ECharts, Vega-Lite,
  Altair, D3, Observable Plot and Recharts.

## Try it

Once it's installed, ask for charts the way you normally would:

> Chart how solar and wind generation changed since 2000. The data is in owid-energy.csv.

> Here are our Q3 numbers. Make the chart for the board deck. What's the story?

> Restyle the charts in analysis.ipynb so they look like they came from a newspaper.

> Review the charts in this report and fix the worst one.

The agent looks at the data, writes the headline, picks the form, renders, reads the notes,
looks at the image and hands you the chart with its spec, so it can be regenerated when the
data changes.

## A spec, and what it renders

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

Everything the spec leaves out has an editorial default: sort order, number format, colors,
label placement, size. Data can also be a CSV, TSV or JSON file next to the spec. The full
reference is [`references/spec.md`](skills/chart-taste/references/spec.md).

## Gallery

Thirty-five charts on real data from Our World in Data, every headline checked against the
numbers before it was written ([`scripts/examples/build.py`](scripts/examples/build.py)).
**[See them all, light and dark, with their specs →](https://yulmucoffee.github.io/chart-taste/)**

<table>
<tr>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#scatter-gdp-co2"><img src="docs/img/scatter-gdp-co2.png" alt="Scatter plot: rich Sweden and Switzerland emit less than half as much CO2 per person as China"></a></td>
<td width="50%"><a href="https://yulmucoffee.github.io/chart-taste/#slope-netherlands-solar"><img src="docs/img/slope-netherlands-solar.png" alt="Slope chart: the Netherlands went from 1% solar power to over a fifth in ten years"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#kpi-2025"><img src="docs/img/kpi-2025.png" alt="Headline numbers: solar grew 30% in 2025 while coal slipped"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#waterfall-2025"><img src="docs/img/waterfall-2025.png" alt="Waterfall chart: solar covered three-quarters of the rise in world electricity in 2025"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#facet-solar"><img src="docs/img/facet-solar.png" alt="Small multiples: solar's share rose in all nine countries, at very different speeds"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#dumbbell-co2-2005"><img src="docs/img/dumbbell-co2-2005.png" alt="Dumbbell chart: US emissions fell by a fifth since 2005; China's more than doubled"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#treemap-co2"><img src="docs/img/treemap-co2.png" alt="Treemap: China emits more CO2 than the next five countries combined"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#table-solar"><img src="docs/img/table-solar.png" alt="Table with inline bars: Spain leads the big producers on solar share, China on volume"></a></td>
</tr>
<tr>
<td><a href="https://yulmucoffee.github.io/chart-taste/#beeswarm-solar"><img src="docs/img/beeswarm-solar.png" alt="Beeswarm: five countries already get over a fifth of their power from the sun"></a></td>
<td><a href="https://yulmucoffee.github.io/chart-taste/#line-solar-overtakes-wind"><img src="docs/img/line-solar-overtakes-wind-dark.png" alt="The solar and wind line chart in the dark theme"></a></td>
</tr>
</table>

## Install

**Any agent** ([skills CLI](https://github.com/vercel-labs/skills): Claude Code, Codex, Cursor,
GitHub Copilot, Gemini CLI, OpenCode and more):

```bash
npx skills add yulmucoffee/chart-taste
```

**Claude Code plugin:**

```
/plugin marketplace add yulmucoffee/chart-taste
/plugin install chart-taste@chart-taste
```

**Codex plugin:**

```bash
codex plugin marketplace add yulmucoffee/chart-taste
codex plugin add chart-taste@chart-taste
```

**GitHub Copilot CLI:**

```bash
copilot plugin marketplace add yulmucoffee/chart-taste
copilot plugin install chart-taste@chart-taste
```

**Gemini CLI:**

```bash
gemini skills install https://github.com/yulmucoffee/chart-taste.git --path skills/chart-taste
```

**Claude apps (claude.ai, desktop):** download `chart-taste.zip` from
[Releases](https://github.com/yulmucoffee/chart-taste/releases) and upload it as a skill.

**By hand:** copy [`skills/chart-taste`](skills/chart-taste) into your agent's skills folder,
for example `~/.claude/skills/` (Claude Code) or `~/.agents/skills/` (Codex and other agents
that read it).

The renderer needs Node 18 or newer. Without Node, the skill still works: the agent uses a
recipe for whichever plotting library you have.

## The rules

The renderer applies these for you. With any other tool, the skill applies them by hand. Here
is the same chart, one rule at a time:

![A default matplotlib chart becomes a chart-taste chart in five steps: strip the markers and box, write the finding as the title, color solar and wind and gray the rest, label the lines instead of using a legend, then add the unit, the zero line and the source.](docs/img/makeover.gif)

1. **The title states the finding.** A sentence with a verb. The subtitle carries the measure
   and the unit; the footer credits the source.
2. **Color what the title is about; the rest is gray.** Color is spent on meaning, not
   decoration, and a highlighted entity keeps its color from chart to chart.
3. **Label directly.** Names at line ends, values at bar ends. A legend only when labels can't fit.
4. **One axis.** Never a dual-axis chart. Two measures: two charts, or both indexed to 100.
5. **Bars start at zero.** Lines don't have to.
6. **Sort by value**, unless the categories have their own order (time, age, a scale).
7. **Quiet scaffolding.** A hairline grid on the value axis only, a dark zero line, no boxes,
   3D or gradients. The unit once, on the top tick.
8. **Round for the reader.** "21%", not "20.73%"; "2.4M", not "2,413,551".
9. **Few colors, in a fixed order.** Past eight series: highlight a few, fold the rest into
   "Other", or use small multiples.
10. **Accessible by default.** Alt text, a data table in HTML output, contrast checks, and
    palettes tested for color blindness.

The reasoning behind each, and the exceptions, are in [`SKILL.md`](skills/chart-taste/SKILL.md)
and [`references/`](skills/chart-taste/references).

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
with a recipe: the tokens, a setup block and complete line and bar examples. Each recipe's code
is run and rendered in CI, so what you copy works.

| Library | Recipe |
|---|---|
| matplotlib | [`recipes/matplotlib.md`](skills/chart-taste/references/recipes/matplotlib.md) |
| Plotly (Python and JS) | [`recipes/plotly.md`](skills/chart-taste/references/recipes/plotly.md) |
| Chart.js | [`recipes/chartjs.md`](skills/chart-taste/references/recipes/chartjs.md) |
| ECharts | [`recipes/echarts.md`](skills/chart-taste/references/recipes/echarts.md) |
| Vega-Lite and Altair | [`recipes/vega-lite.md`](skills/chart-taste/references/recipes/vega-lite.md) |
| D3 | [`recipes/d3.md`](skills/chart-taste/references/recipes/d3.md) |
| Observable Plot | [`recipes/observable-plot.md`](skills/chart-taste/references/recipes/observable-plot.md) |
| Recharts | [`recipes/recharts.md`](skills/chart-taste/references/recipes/recharts.md) |

## CLI and API

```bash
npx chart-taste inspect data.csv                 # columns, ranges, suggested charts
npx chart-taste inspect data.csv -o chart.json   # a starter spec to edit
npx chart-taste render chart.json -o chart.svg   # or .png (2x) or .html
npx chart-taste check chart.json                 # the editor's notes only
npx chart-taste example slope                    # a working spec for any type
npx chart-taste palette "#2d6bb4,#e4572e,#13a087"   # color-blindness and contrast check
npx chart-taste gallery charts/ -o gallery.html  # many specs on one page
```

From a clone, run `node skills/chart-taste/scripts/chart-taste.mjs` instead of
`npx chart-taste`.

```js
import { render, renderHTML } from 'chart-taste';
import { svgToPng } from 'chart-taste/png';

const { svg, width, height, warnings } = render(spec);   // pure: no file system, no DOM
const { html } = renderHTML(spec);                       // light and dark, tooltips, data table
await svgToPng(svg, { width, height, out: 'chart.png' }); // Node only
```

`render` runs in Node, Deno, Bun and the browser. PNG output uses Playwright, a local Chrome,
Chromium or Edge, or `rsvg-convert`, whichever is installed.

## FAQ

**Which agents does it work with?** Any agent that reads Agent Skills (`SKILL.md`): Claude Code
and the Claude apps, Codex, Cursor, GitHub Copilot, Gemini CLI, OpenCode and others. The
renderer is plain Node and works without an agent too.

**Does it need the network or an API key?** No. There are no dependencies and nothing is
downloaded when a chart renders.

**Why a JSON spec instead of letting the agent write SVG?** Models are good at deciding what a
chart should say and unreliable at turning numbers into coordinates by hand: bars end up the
wrong length and labels land on top of each other. The spec keeps the judgment with the agent
and the arithmetic with code.

**Can I use my own colors and fonts?** Yes:
`"theme": { "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans" }`, or a full
`palette` (check it with `chart-taste palette`).

**Korean, Japanese, Chinese?** Yes. CJK text is measured and wrapped properly, and
`"locale": "ko-KR"` writes numbers as 1.2억 or 3조 and dates as 2025년 3월. See the Korean
examples in the [gallery](https://yulmucoffee.github.io/chart-taste/#column-korea-solar-ko).

## Contributing

Recipes for more libraries (ggplot2, seaborn, Bokeh, Swift Charts…), new examples with checked
headlines, bug reports with the spec that broke, and translations are all welcome. See
[CONTRIBUTING.md](CONTRIBUTING.md). `npm test` runs the test suite.

## Credits

Example data: [Our World in Data](https://ourworldindata.org) (CC BY 4.0), from Ember, the
Energy Institute Statistical Review of World Energy, the Global Carbon Budget and the Maddison
Project Database. Text is measured with the metrics of [Inter](https://rsms.me/inter/); no
font is bundled.

## License

[MIT](LICENSE)
