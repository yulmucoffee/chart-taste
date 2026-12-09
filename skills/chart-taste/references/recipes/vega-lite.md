# Vega-Lite recipe

The chart-taste look in Vega-Lite 6, for web pages and HTML artifacts, rendered with
vega-embed. The title, subtitle and source are HTML around the chart (they wrap, can be
selected and are read by screen readers); Vega-Lite draws only the plot. One `config` object
holds the look, so a spec stays short. [Altair](#altair-python) compiles to Vega-Lite, so the
same config works in Python: see the end of this page.

Every web example is a complete page: save it as `.html` and open it.

## Frame and tokens

The parts every chart shares. They are repeated inside each full example below.

```css
.chart { max-width: 680px; margin: 0; padding: 22px; box-sizing: border-box;
  background: #faf8f3; color: #1b1a17;
  font-family: Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif; }
.chart h2 { font-size: 22px; line-height: 1.18; font-weight: 700; letter-spacing: -0.015em;
  margin: 0 0 6px; text-wrap: balance; }
.chart p { font-size: 15px; line-height: 1.36; color: #57534b; margin: 0 0 18px; }
.chart figcaption { font-size: 11px; line-height: 1.42; color: #86817a; margin-top: 16px; }
.chart .plot { position: relative; font-variant-numeric: tabular-nums; }
/* the tooltip, for vegaEmbed(..., { tooltip: { theme: "custom" } }) */
#vg-tooltip-element.custom-theme { background: #1b1a17; color: #fff; border: 0; border-radius: 4px;
  box-shadow: none; padding: 6px 8px; font: 12.5px/1.36 Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-variant-numeric: tabular-nums; }
#vg-tooltip-element.custom-theme h2 { font-size: 12.5px; margin: 0 0 2px; }
#vg-tooltip-element.custom-theme td.key { color: #fff; padding: 0 6px 0 0; text-align: left; }
#vg-tooltip-element.custom-theme td.value { padding: 0; text-align: right; }
```

```js
const T = {  // chart-taste tokens, paper theme (dark: see style.md)
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],     // in the order of what you highlight
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],  // the same, dark enough for text
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const config = {
  font: T.font,
  background: T.bg,
  padding: 0,                                       // the page's frame has the padding
  view: { stroke: null },                           // no box around the plot
  legend: { disable: true },                        // label the data instead
  axis: {
    title: null, domain: false, ticks: false, grid: false,
    labelColor: T.ink2, labelFontSize: 12, labelPadding: 8,
    tickColor: T.tick, tickSize: 5, gridColor: T.grid, gridWidth: 1,
  },
  axisX: { ticks: true, labelPadding: 3, labelFlush: false },
  axisY: {                                          // hairlines; the zero line is dark
    grid: true,
    gridColor: { condition: { test: "datum.value === 0", value: T.axis }, value: T.grid },
    gridWidth: { condition: { test: "datum.value === 0", value: 1.25 }, value: 1 },
  },
  axisYBand: { grid: false, labelFontSize: 13 },    // category labels of horizontal bars
  line: { strokeWidth: 1.5, strokeCap: "round", strokeJoin: "round" },
  point: { filled: true, size: 41, stroke: T.bg, strokeWidth: 2, opacity: 1 },
  bar: { cornerRadiusEnd: 2 },                      // rounded at the data end only
  text: { fontSize: 13 },
};
// vegaEmbed(el, spec, { config, renderer: "svg", actions: false, tooltip: { theme: "custom" } });
```

## Line chart: highlight + gray context + direct labels

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Solar overtook wind for the first time in 2025</title>
<script src="https://cdn.jsdelivr.net/npm/vega@6"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-lite@6"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-embed@7"></script>
<style>
  body { margin: 0; }
  .chart { max-width: 680px; margin: 0; padding: 22px; box-sizing: border-box;
    background: #faf8f3; color: #1b1a17;
    font-family: Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif; }
  .chart h2 { font-size: 22px; line-height: 1.18; font-weight: 700; letter-spacing: -0.015em;
    margin: 0 0 6px; text-wrap: balance; }
  .chart p { font-size: 15px; line-height: 1.36; color: #57534b; margin: 0 0 18px; }
  .chart figcaption { font-size: 11px; line-height: 1.42; color: #86817a; margin-top: 16px; }
  .chart .plot { position: relative; font-variant-numeric: tabular-nums; }
  #vg-tooltip-element.custom-theme { background: #1b1a17; color: #fff; border: 0; border-radius: 4px;
    box-shadow: none; padding: 6px 8px; font: 12.5px/1.36 Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-variant-numeric: tabular-nums; }
  #vg-tooltip-element.custom-theme h2 { font-size: 12.5px; margin: 0 0 2px; }
  #vg-tooltip-element.custom-theme td.key { color: #fff; padding: 0 6px 0 0; text-align: left; }
  #vg-tooltip-element.custom-theme td.value { padding: 0; text-align: right; }
</style>
</head>
<body>
<figure class="chart">
  <h2>Solar overtook wind for the first time in 2025</h2>
  <p>World electricity generation by source, terawatt-hours</p>
  <div class="plot" role="img" aria-label="Line chart. Solar reached 2,779 TWh in 2025, ahead of wind at 2,713 TWh."></div>
  <figcaption>Source: Ember; Energy Institute Statistical Review of World Energy, via Our World in Data</figcaption>
</figure>
<script>
const T = {
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const config = {
  font: T.font,
  background: T.bg,
  padding: 0,
  view: { stroke: null },
  legend: { disable: true },
  axis: {
    title: null, domain: false, ticks: false, grid: false,
    labelColor: T.ink2, labelFontSize: 12, labelPadding: 8,
    tickColor: T.tick, tickSize: 5, gridColor: T.grid, gridWidth: 1,
  },
  axisX: { ticks: true, labelPadding: 3, labelFlush: false },
  axisY: {
    grid: true,
    gridColor: { condition: { test: "datum.value === 0", value: T.axis }, value: T.grid },
    gridWidth: { condition: { test: "datum.value === 0", value: 1.25 }, value: 1 },
  },
  axisYBand: { grid: false, labelFontSize: 13 },
  line: { strokeWidth: 1.5, strokeCap: "round", strokeJoin: "round" },
  point: { filled: true, size: 41, stroke: T.bg, strokeWidth: 2, opacity: 1 },
  bar: { cornerRadiusEnd: 2 },
  text: { fontSize: 13 },
};

const years = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const series = {
  Solar:   [32, 64, 97, 132, 198, 256, 327, 445, 575, 698, 853, 1054, 1333, 1664, 2143, 2779],
  Wind:    [346, 440, 529, 634, 706, 830, 960, 1139, 1268, 1421, 1591, 1857, 2108, 2319, 2510, 2713],
  Nuclear: [2726, 2610, 2432, 2449, 2499, 2533, 2571, 2594, 2659, 2754, 2648, 2762, 2640, 2698, 2777, 2812],
  Hydro:   [3428, 3488, 3660, 3791, 3871, 3882, 4015, 4054, 4177, 4228, 4347, 4289, 4324, 4240, 4434, 4435],
};
const highlight = ["Solar", "Wind"];  // what the title is about, in color order
const unit = "TWh";
const fmt = (v) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });
const yMax = 5000, height = 355;      // height of the plot in px, also used to place the labels
const last = years.length - 1;
const names = Object.keys(series);

// Vega-Lite takes tidy data: one row per point.
const rows = names.flatMap((source) => series[source].map((twh, i) => ({ source, year: years[i], twh })));

// Label positions (px, y down) moved apart to at least `gap`, as little as possible: labels
// that would collide are stacked and centered on the points they label; the rest stay put.
function spread(ys, gap) {
  const runs = [];                                 // { idx, top }, from the top down
  for (const i of ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b])) {
    runs.push({ idx: [i], top: ys[i] });
    while (runs.length > 1) {
      const [a, b] = runs.slice(-2);
      if (a.top + gap * a.idx.length <= b.top) break;
      a.idx.push(...b.idx);                        // overlaps the run above: merge, recenter
      a.top = a.idx.reduce((s, j) => s + ys[j], 0) / a.idx.length - (gap * (a.idx.length - 1)) / 2;
      runs.pop();
    }
  }
  const out = [];
  for (const { idx, top } of runs) idx.forEach((i, k) => { out[i] = top + k * gap; });
  return out;
}

// Direct labels at the line ends. Vega-Lite can't keep text apart, so the positions are worked
// out here in px and turned back into TWh.
const py = names.map((name) => height * (1 - series[name][last] / yMax));
const ly = spread(py, 16);
const ends = names.map((source, i) => {
  const h = highlight.indexOf(source);
  return {
    source, year: years[last], twh: series[source][last],
    labelTwh: yMax * (1 - ly[i] / height),
    moved: Math.abs(ly[i] - py[i]) > 2,            // these get a leader
    ink: h >= 0 ? T.highlightInk[h] : T.contextInk,
    weight: h >= 0 ? 700 : 500,
  };
});

// For the hover: one row per year. The tooltip shows an object's keys and values;
// a "title" key becomes its heading.
const tips = years.map((year, i) => ({
  year,
  tip: Object.fromEntries([["title", String(year)], ...[...names]
    .sort((a, b) => series[b][i] - series[a][i])   // largest first
    .map((name) => [name, `${fmt(series[name][i])} ${unit}`])]),
}));

const x = { field: "year", type: "quantitative",
  scale: { domain: [years[0], years[last]], nice: false, zero: false },
  axis: { values: [2010, 2015, 2020, 2025], format: "d" } };      // years as years, not 2,010
const y = { field: "twh", type: "quantitative",
  scale: { domain: [0, yMax], nice: false },                       // round ticks you choose
  axis: { values: [0, 1000, 2000, 3000, 4000, 5000],               // the unit once, on the top tick
    labelExpr: `datum.value === ${yMax} ? datum.label + " ${unit}" : datum.label` } };

const spec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  width: "container", height,
  data: { values: rows },
  layer: [
    // Context lines first, highlights on top: layers draw in order.
    { transform: [{ filter: { not: { field: "source", oneOf: highlight } } }],
      mark: { type: "line", color: T.context }, encoding: { x, y, detail: { field: "source" } } },
    ...highlight.map((name, h) => ({
      transform: [{ filter: { field: "source", equal: name } }],
      encoding: { x, y },
      layer: [
        { mark: { type: "line", color: T.highlight[h], strokeWidth: 2.75 } },
        { transform: [{ filter: { field: "year", equal: years[last] } }],   // the end dot
          mark: { type: "point", color: T.highlight[h] } },
      ],
    })).reverse(),                                 // the first highlight drawn last, on top
    // Leaders from 5 to 11 px past the point, for the labels that moved.
    { data: { values: ends.filter((e) => e.moved) },
      mark: { type: "rule", color: T.tick, strokeWidth: 1, xOffset: 5, x2Offset: 11 },
      encoding: { x, x2: { field: "year" }, y, y2: { field: "labelTwh" } } },
    { data: { values: ends },
      mark: { type: "text", align: "left", baseline: "middle", dx: 13, fontWeight: { expr: "datum.weight" } },
      encoding: { x, y: { ...y, field: "labelTwh" }, text: { field: "source" },
        color: { field: "ink", scale: null } } },  // scale: null uses the colors as given
    // Hover: a rule at the nearest year and a tooltip with every value.
    { data: { values: tips },
      mark: { type: "rule", color: T.tick, strokeWidth: 1 },
      params: [{ name: "hover",
        select: { type: "point", fields: ["year"], nearest: true, on: "pointerover", clear: "pointerout" } }],
      encoding: { x, tooltip: { field: "tip" },
        opacity: { condition: { param: "hover", empty: false, value: 1 }, value: 0 } } },
  ],
};
vegaEmbed(".chart .plot", spec, { config, renderer: "svg", actions: false, tooltip: { theme: "custom" } });
</script>
</body>
</html>
```

## Bar chart: sorted, values at the bar ends, one bar highlighted

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Spain gets a fifth of its electricity from the sun</title>
<script src="https://cdn.jsdelivr.net/npm/vega@6"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-lite@6"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-embed@7"></script>
<style>
  body { margin: 0; }
  .chart { max-width: 680px; margin: 0; padding: 22px; box-sizing: border-box;
    background: #faf8f3; color: #1b1a17;
    font-family: Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif; }
  .chart h2 { font-size: 22px; line-height: 1.18; font-weight: 700; letter-spacing: -0.015em;
    margin: 0 0 6px; text-wrap: balance; }
  .chart p { font-size: 15px; line-height: 1.36; color: #57534b; margin: 0 0 18px; }
  .chart figcaption { font-size: 11px; line-height: 1.42; color: #86817a; margin-top: 16px; }
  .chart .plot { position: relative; font-variant-numeric: tabular-nums; }
  .chart .mark-rect path:hover { filter: brightness(0.92); }
  #vg-tooltip-element.custom-theme { background: #1b1a17; color: #fff; border: 0; border-radius: 4px;
    box-shadow: none; padding: 6px 8px; font: 12.5px/1.36 Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    font-variant-numeric: tabular-nums; }
  #vg-tooltip-element.custom-theme h2 { font-size: 12.5px; margin: 0 0 2px; }
  #vg-tooltip-element.custom-theme td.key { color: #fff; padding: 0 6px 0 0; text-align: left; }
  #vg-tooltip-element.custom-theme td.value { padding: 0; text-align: right; }
</style>
</head>
<body>
<figure class="chart">
  <h2>Spain gets a fifth of its electricity from the sun</h2>
  <p>Solar share of electricity generation, 2024</p>
  <div class="plot" role="img" aria-label="Bar chart. Spain 20.7%, the highest of ten countries; France lowest at 4.4%."></div>
  <figcaption>Source: Ember via Our World in Data</figcaption>
</figure>
<script>
const T = {
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const config = {
  font: T.font,
  background: T.bg,
  padding: 0,
  view: { stroke: null },
  legend: { disable: true },
  axis: {
    title: null, domain: false, ticks: false, grid: false,
    labelColor: T.ink2, labelFontSize: 12, labelPadding: 8,
    tickColor: T.tick, tickSize: 5, gridColor: T.grid, gridWidth: 1,
  },
  axisX: { ticks: true, labelPadding: 3, labelFlush: false },
  axisY: {
    grid: true,
    gridColor: { condition: { test: "datum.value === 0", value: T.axis }, value: T.grid },
    gridWidth: { condition: { test: "datum.value === 0", value: 1.25 }, value: 1 },
  },
  axisYBand: { grid: false, labelFontSize: 13 },
  line: { strokeWidth: 1.5, strokeCap: "round", strokeJoin: "round" },
  point: { filled: true, size: 41, stroke: T.bg, strokeWidth: 2, opacity: 1 },
  bar: { cornerRadiusEnd: 2 },
  text: { fontSize: 13 },
};

const rows = [
  ["Spain", 20.7], ["Netherlands", 17.8], ["Australia", 17.8], ["Germany", 14.9], ["Brazil", 9.6],
  ["Japan", 9.5], ["China", 8.3], ["India", 7.0], ["United States", 6.9], ["France", 4.4],
].sort((a, b) => b[1] - a[1]);                 // largest first
const highlight = "Spain";
const fmt = (v) => `${v.toFixed(1)}%`;         // one precision for every label
const isHighlight = `datum.country === ${JSON.stringify(highlight)}`;    // a Vega expression
const isHighlightLabel = `datum.value === ${JSON.stringify(highlight)}`; // the same, on the axis

const x = { field: "share", type: "quantitative", axis: null,          // the values are on the bars
  scale: { domain: [0, rows[0][1]], nice: false } };                     // from zero; the longest bar fills the width
const y = { field: "country", type: "nominal", sort: null, axis: {     // sort: null keeps the row order
  labelFontWeight: { condition: { test: isHighlightLabel, value: 700 }, value: 400 },
  labelColor: { condition: { test: isHighlightLabel, value: T.ink }, value: T.ink2 } } };

const spec = {
  $schema: "https://vega.github.io/schema/vega-lite/v6.json",
  width: "container",
  height: { step: 28 },                        // 20 px bars, 8 px gaps
  data: { values: rows.map(([country, share]) => ({ country, share, label: fmt(share),
    tip: { title: country, "Solar share": fmt(share) } })) },
  layer: [
    { mark: { type: "bar", size: 20 },
      encoding: { x, y, tooltip: { field: "tip" },
        color: { condition: { test: isHighlight, value: T.highlight[0] }, value: T.barContext } } },
    { mark: { type: "text", align: "left", baseline: "middle", dx: 6, fontSize: 12, color: T.ink,
        fontWeight: { expr: `${isHighlight} ? 700 : 500` } },
      encoding: { x, y, text: { field: "label" } } },
    // The zero line, drawn over the bars' flat ends.
    { data: { values: [{}] }, mark: { type: "rule", color: T.axis, strokeWidth: 1.25 },
      encoding: { x: { datum: 0 } } },
  ],
};
vegaEmbed(".chart .plot", spec, { config, renderer: "svg", actions: false, tooltip: { theme: "custom" } });
</script>
</body>
</html>
```

## Altair (Python)

Altair (5.5 or later; tested with 6.4) writes Vega-Lite, so the look is the same config,
registered once as a theme. A chart in a notebook or an exported file has no page around it,
so `frame()` puts the title, subtitle and source in the chart. `spread()` is the label
spacing from the Plotly and matplotlib recipes.

```python
import altair as alt
import pandas as pd

# chart-taste tokens (paper theme). Dark theme: see style.md.
INK, INK2, INK3 = "#1b1a17", "#57534b", "#86817a"
BG, GRID, AXIS, TICK = "#faf8f3", "#e4e0d6", "#1b1a17", "#a9a398"
CONTEXT, CONTEXT_INK, BAR_CONTEXT = "#cdc7ba", "#8c867b", "#bbb6aa"
HIGHLIGHT = ["#e4572e", "#2d6bb4", "#13a087"]  # colors in the order of what you highlight
HIGHLIGHT_INK = ["#ca4116", "#2d6bb4", "#177e6a"]  # the same, dark enough for text (4.5:1)
FONT = 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif'
EMBED = {"renderer": "svg", "actions": False, "tooltip": {"theme": "dark"}}


@alt.theme.register("chart_taste", enable=True)
def chart_taste():
    zero = "datum.value === 0"
    return {"config": {
        "font": FONT, "background": BG, "padding": 22,
        "view": {"stroke": None},
        "title": {"anchor": "start", "frame": "bounds", "offset": 18, "color": INK,
                  "fontSize": 22, "fontWeight": 700, "subtitleColor": INK2,
                  "subtitleFontSize": 15, "subtitlePadding": 6},
        "legend": {"disable": True},
        "axis": {"title": None, "domain": False, "ticks": False, "grid": False,
                 "labelColor": INK2, "labelFontSize": 12, "labelPadding": 8,
                 "tickColor": TICK, "tickSize": 5, "gridColor": GRID, "gridWidth": 1},
        "axisX": {"ticks": True, "labelPadding": 3, "labelFlush": False},
        "axisY": {"grid": True,
                  "gridColor": {"condition": {"test": zero, "value": AXIS}, "value": GRID},
                  "gridWidth": {"condition": {"test": zero, "value": 1.25}, "value": 1}},
        "axisYBand": {"grid": False, "labelFontSize": 13},
        "line": {"strokeWidth": 1.5, "strokeCap": "round", "strokeJoin": "round"},
        "point": {"filled": True, "size": 41, "stroke": BG, "strokeWidth": 2, "opacity": 1},
        "bar": {"cornerRadiusEnd": 2},
        "text": {"fontSize": 13},
    }}


alt.renderers.set_embed_options(**EMBED)       # for charts shown in a notebook


def frame(chart, title, subtitle, source):
    """Title and subtitle above the chart, the source below it, all on its left edge."""
    source = alt.Title(f"Source: {source}", orient="bottom", anchor="start", offset=16,
                       fontSize=11, fontWeight=400, color=INK3)
    return alt.vconcat(chart.properties(title=source), title=alt.Title(title, subtitle=subtitle))


def spread(ys, gap=16):
    """Label positions (px, y down) moved apart to at least `gap`, as little as possible:
    labels that would collide are stacked and centered on the points they label."""
    runs = []                           # [indices, top], from the top down
    for i in sorted(range(len(ys)), key=lambda i: ys[i]):
        runs.append([[i], ys[i]])
        while len(runs) > 1 and runs[-2][1] + gap * len(runs[-2][0]) > runs[-1][1]:
            idx = runs.pop()[0]         # overlaps the run above: merge them and recenter
            run = runs[-1]
            run[0] += idx
            run[1] = sum(ys[j] for j in run[0]) / len(run[0]) - gap * (len(run[0]) - 1) / 2
    out = [0.0] * len(ys)
    for idx, top in runs:
        for k, i in enumerate(idx):
            out[i] = top + k * gap
    return out
```

The line chart, with the same layers as the web version:

```python
df = pd.read_csv("energy.csv")              # columns: year, source, twh
highlight = ["Solar", "Wind"]               # what the title is about, in color order
unit, y_max, height = "TWh", 5000, 355      # height of the plot in px, to place the labels


def Y(field):                               # every layer shares the y scale and axis
    return alt.Y(f"{field}:Q", scale=alt.Scale(domain=[0, y_max], nice=False),
                 axis=alt.Axis(values=list(range(0, y_max + 1, 1000)),
                               labelExpr=f'datum.value === {y_max} ? datum.label + " {unit}" : datum.label'))


x = alt.X("year:Q", scale=alt.Scale(domain=[2010, 2025], nice=False, zero=False),
          axis=alt.Axis(values=[2010, 2015, 2020, 2025], format="d"))

# Direct labels: positions worked out in px with spread(), then turned back into TWh.
ends = df[df.year == df.year.max()].reset_index(drop=True)
py = [height * (1 - v / y_max) for v in ends.twh]
ly = spread(py)
ends["label_twh"] = [y_max * (1 - v / height) for v in ly]
ends["moved"] = [abs(a - b) > 2 for a, b in zip(ly, py)]
ends["ink"] = [HIGHLIGHT_INK[highlight.index(s)] if s in highlight else CONTEXT_INK for s in ends.source]
ends["weight"] = [700 if s in highlight else 500 for s in ends.source]

# For the hover: one row per year; a "title" key becomes the tooltip's heading.
wide = df.pivot(index="year", columns="source", values="twh")
tips = pd.DataFrame({"year": wide.index, "tip": [
    {"title": str(year), **{name: f"{v:,.0f} {unit}" for name, v in row.sort_values(ascending=False).items()}}
    for year, row in wide.iterrows()]})
hover = alt.selection_point(fields=["year"], nearest=True, on="pointerover", clear="pointerout", empty=False)

base = alt.Chart(df).encode(x=x, y=Y("twh"))
context = (base.transform_filter(~alt.FieldOneOfPredicate("source", highlight))
           .mark_line(color=CONTEXT).encode(detail="source"))
highlights = []
for i, name in reversed(list(enumerate(highlight))):   # the first highlight drawn last, on top
    line = base.transform_filter(alt.datum.source == name)
    highlights += [line.mark_line(color=HIGHLIGHT[i], strokeWidth=2.75),
                   line.transform_filter(alt.datum.year == 2025).mark_point(color=HIGHLIGHT[i])]
leaders = (alt.Chart(ends[ends.moved]).mark_rule(color=TICK, strokeWidth=1, xOffset=5, x2Offset=11)
           .encode(x=x, x2="year", y=Y("twh"), y2="label_twh"))
labels = (alt.Chart(ends).mark_text(align="left", baseline="middle", dx=13,
                                    fontWeight=alt.ExprRef("datum.weight"))
          .encode(x=x, y=Y("label_twh"), text="source", color=alt.Color("ink:N", scale=None)))
rule = (alt.Chart(tips).mark_rule(color=TICK, strokeWidth=1).add_params(hover)
        .encode(x=x, tooltip=alt.Tooltip("tip"),
                opacity=alt.when(hover).then(alt.value(1)).otherwise(alt.value(0))))

chart = alt.layer(context, *highlights, leaders, labels, rule).properties(width=500, height=height)
frame(chart, "Solar overtook wind for the first time in 2025",
      "World electricity generation by source, terawatt-hours",
      "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data",
      ).save("altair-line.html", embed_options=EMBED)
```

The bar chart:

```python
s = pd.read_csv("solar-share.csv").sort_values("solar_share_elec", ascending=False, kind="stable")
highlight = "Spain"
s["label"] = [f"{v:.1f}%" for v in s.solar_share_elec]   # one precision for every label
is_highlight = alt.datum.country == highlight

x = alt.X("solar_share_elec:Q", axis=None,                # the values are on the bars
          scale=alt.Scale(domain=[0, s.solar_share_elec.max()], nice=False))
y = alt.Y("country:N", sort=None, axis=alt.Axis(          # sort=None keeps the row order
    labelFontWeight=alt.when(alt.datum.value == highlight).then(alt.value(700)).otherwise(alt.value(400)),
    labelColor=alt.when(alt.datum.value == highlight).then(alt.value(INK)).otherwise(alt.value(INK2))))

bars = alt.Chart(s).mark_bar(size=20).encode(
    x=x, y=y, color=alt.when(is_highlight).then(alt.value(HIGHLIGHT[0])).otherwise(alt.value(BAR_CONTEXT)),
    tooltip=[alt.Tooltip("country", title="title"), alt.Tooltip("label", title="Solar share")])
values = alt.Chart(s).mark_text(
    align="left", baseline="middle", dx=6, fontSize=12, color=INK,
    fontWeight=alt.ExprRef(f"datum.country === '{highlight}' ? 700 : 500")).encode(x=x, y=y, text="label")
zero = alt.Chart(alt.Data(values=[{}])).mark_rule(color=AXIS, strokeWidth=1.25).encode(x=alt.datum(0))

chart = alt.layer(bars, values, zero).properties(width=500, height=alt.Step(28))   # 20 px bars, 8 px gaps
frame(chart, "Spain gets a fifth of its electricity from the sun",
      "Solar share of electricity generation, 2024", "Ember via Our World in Data",
      ).save("altair-bar.html", embed_options=EMBED)
```

`width=500` is the plot alone. With the axis labels, end labels and padding, each chart comes
to about 680 px, the width of the web versions. For a PNG or SVG,
`pip install vl-convert-python`, then save to `.png` (with `scale_factor=2`) or `.svg`.

## Rules in Vega-Lite terms

| Rule | Vega-Lite |
|---|---|
| Title states the finding, left-aligned | An HTML `<h2>` above the chart on a web page. On its own (a notebook, an exported image), `title` with `anchor: "start"` and `frame: "bounds"`, as in the Altair theme, so it lines up with the tick labels. |
| Highlight + gray | A layer for the context lines in `T.context`, then one per highlight, the first highlight last: layers draw in order. Fixed colors go in `mark.color`; a `color` encoding would add a scale and a legend. |
| Direct labels, no legend | `legend: { disable: true }` in the config; a `text` layer at the line ends, placed with `spread()`; a `rule` layer with `xOffset` and `x2Offset` for leaders. Vega-Lite has no collision avoidance for text. |
| One axis | Never `resolve: { scale: { y: "independent" } }` on a layer: that is a dual axis. Two measures: `vconcat`, or index both to 100. |
| Bars start at zero | `scale.zero` is on by default for bars; a `domain` you set must start at 0. |
| Hairline grid, value axis only | `axis.grid: false`, `axisY.grid: true` and `axisYBand.grid: false` in the config. `gridColor` and `gridWidth` with a `condition` on `datum.value === 0` make the zero line dark. |
| Unit once | `axis.labelExpr`: `datum.value === 5000 ? datum.label + " TWh" : datum.label`. |
| Round ticks | `axis.values` and `scale: { domain, nice: false }`. Without them the scale is padded to "nice" numbers past the data. |
| Years as years | `axis.format: "d"` (otherwise 2,010). |
| Consistent decimals | One `fmt` for value labels and tooltips; put the formatted strings in the data. |
| Tooltips | A `rule` layer with a `nearest` point selection on `pointerover`, hidden until hovered, and `tooltip` set to an object field: its keys become rows, and a `title` key the heading. Style it with `tooltip: { theme: "custom" }` and the CSS above. |
| No toolbar, crisp text | `actions: false` and `renderer: "svg"` in `vegaEmbed`. |
| Alt text | `role="img"` and an `aria-label` with the finding on the container. |

Common fixes for default Vega-Lite charts: drop the `color` encoding that makes a legend and
label the lines instead; turn off axis titles (`axis.title: null`) and write the unit once on
the top tick; remove the x grid and the box around the view (`view.stroke: null`); set
`nice: false` with your own `domain` and `values`, so the axis ends where the data does; set
`labelFlush: false` so the first and last years sit under their ticks; and sort bars with
`sort: "-x"` (or sort the rows and use `sort: null`) instead of the default alphabetical
order.
