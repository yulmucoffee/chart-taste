# Observable Plot recipe

The chart-taste look in Observable Plot 0.6, for notebooks and web pages. The title, subtitle
and source are HTML around the plot (they wrap, can be selected and are read by screen
readers); Plot draws only the plot. Most of the look is marks and options: an explicit grid,
axes and zero line, the unit in `tickFormat`, and `Plot.text` for the labels. Two things take
a few lines of your own: end labels that don't collide (worked out before plotting, in data
units) and margins that fit the labels (measured before plotting).

Every example is a complete page: save it as `.html` and open it. The UMD build of Plot needs
D3 loaded first.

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
.chart .tip { color: #fff; }  /* Plot draws tip text in currentColor */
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
// For Plot.plot: the page font at 12 px, tick labels (currentColor) in ink 2, and nothing cut
// off at the edge of the SVG (a long end label can reach into the frame's padding).
const style = { fontFamily: T.font, fontSize: "12px", color: T.ink2, background: T.bg, overflow: "visible" };
// For Plot.tip and tip: a dark box, white 12.5 px text (the .tip class above), no shadow.
const tipStyle = { className: "tip", fill: T.ink, stroke: "none", pathFilter: "none",
  fontSize: 12.5, lineHeight: 1.45, textPadding: 8, pointerSize: 8 };
// Plot doesn't size its margins to the labels: measure them as SVG text in the plot box, so
// the font and the tabular figures are the ones the labels will have.
function textWidth(text, size, weight = 400) {
  const svg = d3.select(".chart .plot").append("svg");
  const width = svg.append("text").attr("font-size", size).attr("font-weight", weight).text(text)
    .node().getComputedTextLength();
  svg.remove();
  return width;
}
```

## Line chart: highlight + gray context + direct labels

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Solar overtook wind for the first time in 2025</title>
<script src="https://cdn.jsdelivr.net/npm/d3@7"></script>
<script src="https://cdn.jsdelivr.net/npm/@observablehq/plot@0.6"></script>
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
  .chart .tip { color: #fff; }
</style>
</head>
<body>
<figure class="chart">
  <h2>Solar overtook wind for the first time in 2025</h2>
  <p>World electricity generation by source, terawatt-hours</p>
  <div class="plot"></div>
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
const style = { fontFamily: T.font, fontSize: "12px", color: T.ink2, background: T.bg, overflow: "visible" };
const tipStyle = { className: "tip", fill: T.ink, stroke: "none", pathFilter: "none",
  fontSize: 12.5, lineHeight: 1.45, textPadding: 8, pointerSize: 8 };
function textWidth(text, size, weight = 400) {
  const svg = d3.select(".chart .plot").append("svg");
  const width = svg.append("text").attr("font-size", size).attr("font-weight", weight).text(text)
    .node().getComputedTextLength();
  svg.remove();
  return width;
}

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

// Plot takes tidy data: one row per point. Lines are drawn in the order of the rows, so the
// highlights come last and the first highlight last of all, on top.
const order = [...Object.keys(series).filter((n) => !highlight.includes(n)), ...[...highlight].reverse()];
const data = order.flatMap((name) => series[name].map((value, i) => ({ name, year: years[i], value })));
const isHighlight = (d) => highlight.includes(d.name);
const color = (d) => T.highlight[highlight.indexOf(d.name)];
const labelColor = (d) => T.highlightInk[highlight.indexOf(d.name)];

const plot = document.querySelector(".chart .plot");
const width = plot.clientWidth, height = 380;
const yMax = 5000, yTicks = d3.ticks(0, yMax, 5);                   // round ticks: 0, 1,000 … 5,000
const yLabel = (v) => (v === yMax ? `${fmt(v)} ${unit}` : fmt(v));  // unit once, on the top tick
const margin = {
  top: 10, right: 72, bottom: 26,                                    // right: room for the end labels
  left: 8 + d3.max(yTicks, (v) => textWidth(yLabel(v), 12)),       // the widest tick label
};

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

// Direct labels at the line ends, nudged apart so they never overlap. Plot places text in data
// units, so spread() gets the values negated (it works top-down) and a gap converted to TWh.
// `ly` is the label's position.
const pxY = yMax / (height - margin.top - margin.bottom);                      // TWh per px
const pxX = (years.at(-1) - years[0]) / (width - margin.left - margin.right);  // years per px
const last = data.filter((d) => d.year === years.at(-1));
const ly = spread(last.map((d) => -d.value), 16 * pxY);
const ends = last.map((d, i) => ({ ...d, ly: -ly[i] }));
const moved = ends.filter((d) => Math.abs(d.ly - d.value) > 2 * pxY);         // these get a leader

// For the hover: one row per year, with every value, largest first.
const byYear = years.map((year, i) => ({
  year,
  text: [year, ...Object.keys(series)
    .sort((a, b) => series[b][i] - series[a][i])
    .map((name) => `${name}: ${fmt(series[name][i])} ${unit}`)].join("\n"),
}));

const label = { x: "year", y: "ly", text: "name", dx: 13, textAnchor: "start", fontSize: 13 };
const chart = Plot.plot({
  width, height,
  marginTop: margin.top, marginRight: margin.right, marginBottom: margin.bottom, marginLeft: margin.left,
  style,
  ariaLabel: "Line chart. Solar reached 2,779 TWh in 2025, ahead of wind at 2,713 TWh.",
  x: { domain: [years[0], years.at(-1)] },   // fixed, so the leaders past 2025 don't widen it
  y: { domain: [0, yMax] },
  marks: [
    // Hairline grid and a dark zero line on the value axis; tick marks on the time axis only.
    Plot.gridY({ ticks: yTicks, stroke: T.grid, strokeOpacity: 1, shapeRendering: "crispEdges" }),
    Plot.axisY({ ticks: yTicks, tickFormat: yLabel, tickSize: 0, tickPadding: 8, label: null }),
    Plot.axisX({ ticks: d3.range(years[0], years.at(-1) + 1, 5), tickSize: 5, tickPadding: 4,
      stroke: T.tick, label: null }),
    Plot.ruleY([0], { stroke: T.axis, strokeWidth: 1.25 }),
    // Context lines first, highlights on top; end dots with a ring in the background color.
    Plot.lineY(data, { filter: (d) => !isHighlight(d), x: "year", y: "value", z: "name",
      stroke: T.context, strokeWidth: 1.5 }),
    Plot.lineY(data, { filter: isHighlight, x: "year", y: "value", z: "name",
      stroke: color, strokeWidth: 2.75 }),
    Plot.dot(ends, { filter: isHighlight, x: "year", y: "value", r: 3.6,
      fill: color, stroke: T.bg, strokeWidth: 2 }),
    // Direct labels: a leader from 5 to 11 px past the point for each label that moved.
    Plot.link(moved, { x1: (d) => d.year + 5 * pxX, y1: "value",
      x2: (d) => d.year + 11 * pxX, y2: "ly", stroke: T.tick }),
    Plot.text(ends, { ...label, filter: (d) => !isHighlight(d), fill: T.contextInk, fontWeight: 500 }),
    Plot.text(ends, { ...label, filter: isHighlight, fill: labelColor, fontWeight: 700 }),
    // Hover: a rule at the nearest year and a tooltip with every value.
    Plot.ruleX(byYear, Plot.pointerX({ x: "year", stroke: T.ink3 })),
    Plot.tip(byYear, Plot.pointerX({ x: "year", title: "text", preferredAnchor: "left", ...tipStyle })),
  ],
});
chart.setAttribute("role", "img");
plot.append(chart);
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
<script src="https://cdn.jsdelivr.net/npm/d3@7"></script>
<script src="https://cdn.jsdelivr.net/npm/@observablehq/plot@0.6"></script>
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
  .chart .tip { color: #fff; }
</style>
</head>
<body>
<figure class="chart">
  <h2>Spain gets a fifth of its electricity from the sun</h2>
  <p>Solar share of electricity generation, 2024</p>
  <div class="plot"></div>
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
const style = { fontFamily: T.font, fontSize: "12px", color: T.ink2, background: T.bg, overflow: "visible" };
const tipStyle = { className: "tip", fill: T.ink, stroke: "none", pathFilter: "none",
  fontSize: 12.5, lineHeight: 1.45, textPadding: 8, pointerSize: 8 };
function textWidth(text, size, weight = 400) {
  const svg = d3.select(".chart .plot").append("svg");
  const width = svg.append("text").attr("font-size", size).attr("font-weight", weight).text(text)
    .node().getComputedTextLength();
  svg.remove();
  return width;
}

const rows = [
  ["Spain", 20.7], ["Netherlands", 17.8], ["Australia", 17.8], ["Germany", 14.9], ["Brazil", 9.6],
  ["Japan", 9.5], ["China", 8.3], ["India", 7.0], ["United States", 6.9], ["France", 4.4],
].map(([name, value]) => ({ name, value }))
  .sort((a, b) => b.value - a.value);          // largest first
const highlight = "Spain";
const fmt = (v) => `${v.toFixed(1)}%`;         // one precision for every label
const isHighlight = (d) => d.name === highlight;

// Plot sets the font weight per mark, so the highlight gets its own axis and value marks.
const names = rows.map((d) => d.name);
const axis = { tickSize: 0, tickPadding: 8, fontSize: 13, label: null };
const values = { x: "value", y: "name", text: (d) => fmt(d.value), dx: 6, textAnchor: "start",
  fontSize: 12, fill: T.ink };

const plot = document.querySelector(".chart .plot");
const chart = Plot.plot({
  width: plot.clientWidth,
  height: rows.length * 28,                    // 20 px bars, 8 px gaps
  marginTop: 0, marginBottom: 0,
  marginRight: 48,                             // room for the value labels
  marginLeft: 8 + d3.max(rows, (d) => textWidth(d.name, 13, isHighlight(d) ? 700 : 400)),  // the widest name
  style,
  ariaLabel: "Bar chart. Spain 20.7%, the highest of ten countries; France lowest at 4.4%.",
  x: { domain: [0, rows[0].value], axis: null },  // from zero; the longest bar fills the width
  y: { domain: names, paddingInner: 8 / 28, paddingOuter: 4 / 28 },
  marks: [
    Plot.barX(rows, {
      x: "value", y: "name", rx2: 2,           // 2 px rounded at the data end, square at zero
      fill: (d) => (isHighlight(d) ? T.highlight[0] : T.barContext),
      title: (d) => `${d.name}\n${fmt(d.value)}`, tip: { pointer: "y", ...tipStyle },
    }),
    Plot.axisY({ ...axis, ticks: names.filter((n) => n !== highlight) }),
    Plot.axisY({ ...axis, ticks: [highlight], fontWeight: 700, color: T.ink }),
    Plot.text(rows, { ...values, filter: (d) => !isHighlight(d), fontWeight: 500 }),
    Plot.text(rows, { ...values, filter: isHighlight, fontWeight: 700 }),
    Plot.ruleX([0], { stroke: T.axis, strokeWidth: 1.25 }),  // the zero line, over the bars
  ],
});
chart.setAttribute("role", "img");
plot.append(chart);
</script>
</body>
</html>
```

## Rules in Observable Plot terms

| Rule | Observable Plot |
|---|---|
| Title states the finding, left-aligned | An HTML `<h2>` above the plot. Plot's `title`, `subtitle` and `caption` options also write HTML (`<h2>`, `<h3>`, `<figcaption>`); either way, not text marks in the SVG. |
| Highlight + gray | Two `Plot.lineY` marks on the same data: context first (`filter`, `T.context`, 1.5 px), highlights last (`T.highlight` colors, 2.75 px). Marks draw in the order listed, and lines within a mark in the order of the rows, so the rows put the first highlight last. |
| Direct labels, no legend | `Plot.text` at the last point with `dx: 13`, at positions from `spread()`; `Plot.link` leaders in `T.tick` for labels that moved more than 2 px. Plot has no collision avoidance for text, so the dodging is done before plotting, in data units. |
| One axis | Never a second `axisY({anchor: "right"})` with another measure. Two measures: two charts, or index both to 100. |
| Bars start at zero | `Plot.barX` stacks from zero; with an explicit `x.domain`, start it at 0. |
| Hairline grid, value axis only | `Plot.gridY({stroke: T.grid, strokeOpacity: 1})`. The shorthand `y: {grid: true}` draws `currentColor` at 10% opacity, close to `T.grid` but not equal. `Plot.ruleY([0])` for the zero line; `tickSize: 0` on the value axis, 5 on the time axis. |
| Unit once | `tickFormat` adds the unit when `v === yMax`. |
| Round ticks | Pass the ticks (`d3.ticks(0, 5000, 5)`) and the domain; Plot picks its own tick count from the size. |
| Years as years | Automatic: Plot writes integers between 1500 and 2500 without a thousands separator. |
| Labels fit | Plot doesn't size margins to text (the default `marginLeft` is 40 px, too narrow for "5,000 TWh"). `textWidth()` measures the labels before plotting; `marginRight` is set by hand. |
| Font weight per label | Weight is per mark, not per datum: a second axis or text mark with `filter` for the highlight. |
| Tooltips | `Plot.tip` with `Plot.pointerX` and a `Plot.ruleX` for the line; `tip: {pointer: "y"}` for the bars; both with `tipStyle`. Colors, size and padding match the other recipes; the box has square corners and a pointer, and a `title` tip is plain text (no bold year, no color keys). |
| Consistent decimals | One `fmt` for value labels and tooltips: `v.toFixed(1) + "%"`. |
| Alt text | `ariaLabel` with the finding, and `role="img"` set on the returned `<svg>`. |

Common fixes for default Plot charts: replace `y: {grid: true}` with a `Plot.gridY` in
`T.grid`; drop the axis labels Plot infers from field names (`label: null`) and put the unit
on the top tick instead; remove the `color: {legend: true}` legend and label the lines; set
`marginLeft` so long tick labels aren't cut off; and use `T.context` gray plus one or two
highlight colors instead of the default categorical scheme.
