# ECharts recipe

The chart-taste look in Apache ECharts 6, for web pages and HTML artifacts. The title, subtitle
and source are HTML around the chart (they wrap, can be selected and are read by screen
readers); ECharts draws only the plot. A theme holds the shared look, and a short function
places the labels at the ends of lines, which ECharts can't do on its own.

Every example is a complete page: save it as `.html` and open it. Both use the SVG renderer:
its text stays sharp when zoomed or printed and takes the page's tabular figures, which canvas
text can't; canvas only pays off with many thousands of points.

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
echarts.registerTheme("chart-taste", {
  animation: false,                                 // a chart that moves is read later
  textStyle: { fontFamily: T.font, fontSize: 12, color: T.ink2 },
  valueAxis: {                                      // hairline grid; each chart turns on the rest
    axisLine: { show: false, lineStyle: { color: T.axis, width: 1.25 } },  // the zero line
    axisTick: { show: false, length: 5, lineStyle: { color: T.tick } },
    axisLabel: { color: T.ink2, fontSize: 12 },
    splitLine: { lineStyle: { color: T.grid, width: 1 } },
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: T.axis, width: 1.25 } },
    axisTick: { show: false },
    axisLabel: { color: T.ink2, fontSize: 13 },
  },
  tooltip: {
    backgroundColor: T.ink, borderWidth: 0, borderRadius: 4, padding: [6, 8], transitionDuration: 0,
    textStyle: { color: "#fff", fontFamily: T.font, fontSize: 12.5, lineHeight: 17 },
    extraCssText: "box-shadow: none; font-variant-numeric: tabular-nums;",
  },
});
// then, for each chart: echarts.init(element, "chart-taste", { renderer: "svg" })
```

## Line chart: highlight + gray context + direct labels

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Solar overtook wind for the first time in 2025</title>
<script src="https://cdn.jsdelivr.net/npm/echarts@6"></script>
<style>
  body { margin: 0; }
  .chart { max-width: 680px; margin: 0; padding: 22px; box-sizing: border-box;
    background: #faf8f3; color: #1b1a17;
    font-family: Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif; }
  .chart h2 { font-size: 22px; line-height: 1.18; font-weight: 700; letter-spacing: -0.015em;
    margin: 0 0 6px; text-wrap: balance; }
  .chart p { font-size: 15px; line-height: 1.36; color: #57534b; margin: 0 0 18px; }
  .chart figcaption { font-size: 11px; line-height: 1.42; color: #86817a; margin-top: 16px; }
  .chart .plot { position: relative; height: 380px; font-variant-numeric: tabular-nums; }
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
echarts.registerTheme("chart-taste", {
  animation: false,
  textStyle: { fontFamily: T.font, fontSize: 12, color: T.ink2 },
  valueAxis: {
    axisLine: { show: false, lineStyle: { color: T.axis, width: 1.25 } },
    axisTick: { show: false, length: 5, lineStyle: { color: T.tick } },
    axisLabel: { color: T.ink2, fontSize: 12 },
    splitLine: { lineStyle: { color: T.grid, width: 1 } },
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: T.axis, width: 1.25 } },
    axisTick: { show: false },
    axisLabel: { color: T.ink2, fontSize: 13 },
  },
  tooltip: {
    backgroundColor: T.ink, borderWidth: 0, borderRadius: 4, padding: [6, 8], transitionDuration: 0,
    textStyle: { color: "#fff", fontFamily: T.font, fontSize: 12.5, lineHeight: 17 },
    extraCssText: "box-shadow: none; font-variant-numeric: tabular-nums;",
  },
});

const years = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const series = {
  Solar:   [32, 64, 97, 132, 198, 256, 327, 445, 575, 698, 853, 1054, 1333, 1664, 2143, 2779],
  Wind:    [346, 440, 529, 634, 706, 830, 960, 1139, 1268, 1421, 1591, 1857, 2108, 2319, 2510, 2713],
  Nuclear: [2726, 2610, 2432, 2449, 2499, 2533, 2571, 2594, 2659, 2754, 2648, 2762, 2640, 2698, 2777, 2812],
  Hydro:   [3428, 3488, 3660, 3791, 3871, 3882, 4015, 4054, 4177, 4228, 4347, 4289, 4324, 4240, 4434, 4435],
};
const highlight = ["Solar", "Wind"];  // what the title is about, in color order
const unit = "TWh";
const yMax = 5000;
const fmt = (v) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });
const last = years.length - 1;

const chart = echarts.init(document.querySelector(".chart .plot"), "chart-taste", { renderer: "svg" });
chart.setOption({
  // ECharts 6 moves the plot in until the axis labels fit; the right margin is for the end labels.
  grid: { left: 0, top: 0, bottom: 0, right: 72 },
  xAxis: {
    type: "value", min: years[0], max: years[last], interval: 5,
    axisLabel: { formatter: String },             // 2010, not 2,010
    axisLine: { show: true },                     // the zero line (the y axis starts at 0)
    axisTick: { show: true },                     // 5 px tick marks on the time axis only
    splitLine: { show: false },                   // no vertical gridlines
  },
  yAxis: {
    type: "value", min: 0, max: yMax, interval: 1000,
    axisLabel: { formatter: (v) => (v === yMax ? `${fmt(v)} ${unit}` : fmt(v)) },  // unit once, on top
  },
  tooltip: {
    trigger: "axis",
    axisPointer: { lineStyle: { color: T.tick, width: 1, type: "solid" } },
    formatter: (items) => `<b>${items[0].value[0]}</b><br>` + items
      .sort((a, b) => b.value[1] - a.value[1])     // largest first
      .map((it) => `${it.marker}${it.seriesName}: ${fmt(it.value[1])} ${unit}`).join("<br>"),
  },
  series: Object.entries(series).map(([name, values]) => {
    const h = highlight.indexOf(name);
    const color = h >= 0 ? T.highlight[h] : T.context;
    return {
      id: name, name, type: "line", color,
      z: h >= 0 ? 4 - h : 2,                      // highlights on top, the first one topmost
      clip: false,                                // don't cut the thick lines at the plot's edges
      emphasis: { disabled: true, scale: false }, // hovering shows the tooltip; lines and dots stay put
      lineStyle: { width: h >= 0 ? 2.75 : 1.5, cap: "round", join: "round" },
      symbol: "circle", symbolSize: 0,            // no dots on the points...
      label: { formatter: name, padding: [0, 0, 0, 2], fontSize: 13, fontWeight: h >= 0 ? 700 : 500,
        color: h >= 0 ? T.highlightInk[h] : T.contextInk },
      labelLine: { show: false, lineStyle: { color: T.tick, width: 1 } },  // leaders: see placeLabels
      data: values.map((y, i) => (i < last ? [years[i], y] : {
        value: [years[i], y],
        label: { show: true },                    // ...the last point carries the direct label,
        symbolSize: h >= 0 ? 7.2 : 0,             // an end dot on highlights (radius 3.6)
        itemStyle: { borderColor: T.bg, borderWidth: 2 },  // with a 2 px ring,
        symbolOffset: h >= 0 ? 0 : [5, 0],        // and on gray lines a leader starts 5 px out
      })),
    };
  }),
});

// Labels closer than `gap` px are stacked `gap` px apart, each stack centered on its lines' ends.
function dodge(items, gap = 16) {                 // items: [{ py }] sorted top to bottom; sets .y
  const stacks = [];
  for (const item of items) {
    stacks.push({ items: [item] });
    for (;;) {                                    // merge with the stack above while they overlap
      const s = stacks.at(-1), above = stacks.at(-2);
      s.top = s.items.reduce((sum, it) => sum + it.py, 0) / s.items.length - (s.items.length - 1) * gap / 2;
      if (!above || above.top + above.items.length * gap <= s.top) break;
      stacks.splice(-2, 2, { items: [...above.items, ...s.items] });
    }
  }
  for (const s of stacks) s.items.forEach((it, i) => { it.y = s.top + i * gap; });
}

// Direct labels at the line ends, nudged apart, with a leader where one had to move. ECharts'
// labelLayout.moveOverlap only pushes labels down and can't say which moved, so place them here.
function placeLabels() {
  const x = chart.convertToPixel({ xAxisIndex: 0 }, years[last]) + 11;  // text starts 13 px out
  const ends = Object.entries(series)
    .map(([name, v]) => ({ name, py: chart.convertToPixel({ yAxisIndex: 0 }, v[last]) }))
    .sort((a, b) => a.py - b.py);
  dodge(ends);
  chart.setOption({
    series: ends.map(({ name, py, y }) => ({
      id: name,
      labelLayout: { x, y, align: "left", verticalAlign: "middle" },  // in pixels
      labelLine: { show: Math.abs(y - py) > 2 },
    })),
  });
}
placeLabels();
addEventListener("resize", () => { chart.resize(); placeLabels(); });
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
<script src="https://cdn.jsdelivr.net/npm/echarts@6"></script>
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
echarts.registerTheme("chart-taste", {
  animation: false,
  textStyle: { fontFamily: T.font, fontSize: 12, color: T.ink2 },
  valueAxis: {
    axisLine: { show: false, lineStyle: { color: T.axis, width: 1.25 } },
    axisTick: { show: false, length: 5, lineStyle: { color: T.tick } },
    axisLabel: { color: T.ink2, fontSize: 12 },
    splitLine: { lineStyle: { color: T.grid, width: 1 } },
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: T.axis, width: 1.25 } },
    axisTick: { show: false },
    axisLabel: { color: T.ink2, fontSize: 13 },
  },
  tooltip: {
    backgroundColor: T.ink, borderWidth: 0, borderRadius: 4, padding: [6, 8], transitionDuration: 0,
    textStyle: { color: "#fff", fontFamily: T.font, fontSize: 12.5, lineHeight: 17 },
    extraCssText: "box-shadow: none; font-variant-numeric: tabular-nums;",
  },
});

const rows = [
  ["Spain", 20.7], ["Netherlands", 17.8], ["Australia", 17.8], ["Germany", 14.9], ["Brazil", 9.6],
  ["Japan", 9.5], ["China", 8.3], ["India", 7.0], ["United States", 6.9], ["France", 4.4],
].sort((a, b) => b[1] - a[1]);                 // largest first
const highlight = "Spain";
const fmt = (v) => `${v.toFixed(1)}%`;         // one precision for every label

const el = document.querySelector(".chart .plot");
el.style.height = `${rows.length * 28}px`;     // 20 px bars, 8 px gaps
const chart = echarts.init(el, "chart-taste", { renderer: "svg" });
chart.setOption({
  grid: { left: 0, top: 0, bottom: 0, right: 48 },          // room on the right for the values
  xAxis: { type: "value", min: 0, max: rows[0][1], show: false },  // from zero; the longest bar fills the width
  yAxis: {
    type: "category", inverse: true,           // the first row on top
    data: rows.map((r) => r[0]),               // its axis line is the zero line
    axisLabel: { formatter: (name) => (name === highlight ? `{hl|${name}}` : name),
      rich: { hl: { fontWeight: 700, color: T.ink } } },
  },
  tooltip: { trigger: "item", formatter: (p) => `<b>${p.name}</b><br>${fmt(p.value)}` },
  series: [{
    type: "bar", barWidth: 20,
    itemStyle: { borderRadius: [0, 2, 2, 0] },  // rounded at the data end only
    label: { show: true, position: "right", distance: 6, formatter: (p) => fmt(p.value),
      color: T.ink, fontSize: 12, fontWeight: 500 },
    data: rows.map(([name, v]) => {
      const h = name === highlight;
      return {
        value: v,
        itemStyle: { color: h ? T.highlight[0] : T.barContext },
        emphasis: { itemStyle: { color: h ? "#c94a24" : "#a8a397" } },  // darker on hover
        label: { fontWeight: h ? 700 : 500 },
      };
    }),
  }],
});
addEventListener("resize", () => chart.resize());
</script>
</body>
</html>
```

## Rules in ECharts terms

| Rule | ECharts |
|---|---|
| Title states the finding, left-aligned | An HTML `<h2>` above the chart, not the `title` component (drawn inside the chart, can't be selected, doesn't wrap). |
| Highlight + gray | Context series in `T.context` at `lineStyle.width: 1.5`; highlights in `T.highlight` order at 2.75 with a higher `z`, so they draw on top. |
| Direct labels, no legend | No `legend` component, and a `label` on each line's last point placed by `placeLabels()`: stacks centered on the line ends and leaders only where a label moved, as in the reference. Built in, `endLabel` with `labelLayout: { moveOverlap: "shiftY" }` keeps end labels apart too, but only by pushing them down, and without leaders. On point labels the shift is lost unless `labelLayout` also sets `x`. |
| One axis | Never a second `yAxis`. Two measures: two charts, or index both to 100. |
| Bars start at zero | `min: 0` on the value axis; never `scale: true`, which starts the axis near the data. |
| Hairline grid, value axis only | `splitLine` comes from the theme's `valueAxis`; the x axis of a line chart turns it off. The dark zero line is `xAxis.axisLine`, which sits at y = 0. |
| Unit once | `axisLabel.formatter` adds the unit when `v === yMax`. |
| Round ticks | Set `min`, `max` and `interval` yourself (0–5,000 by 1,000). |
| Years as years | A `value` x axis with `axisLabel.formatter: String` (otherwise 2,010) and `interval: 5`. |
| Labels fit | ECharts 6 moves the plot in until the axis labels fit (`grid.outerBoundsMode: "auto"`, the default), so `left`, `top` and `bottom` can be 0. On ECharts 5, add `containLabel: true`. |
| Consistent decimals | One `fmt` for value labels and tooltips: `v.toFixed(1) + "%"`. |
| No animation | `animation: false` in the theme: a chart that moves is read later. |
| Alt text | `role="img"` and an `aria-label` with the finding on the chart's container. ECharts' own `aria` option stays off. |

Common fixes for default ECharts charts: delete the `legend` and `title` components and label
the lines; turn off `animation`; set `symbolSize: 0` instead of the default hollow dot on every
point, and keep one end dot; drop `smooth: true` and `areaStyle`; replace the default
nine-color palette with gray plus one or two highlight colors; set the `grid` margins yourself
(the default leaves 15% on the left and 80 px at the bottom); use a `value` axis for years
instead of a `category` axis that labels every year; and set the tooltip's colors, border and
shadow, since the default is a white box with a drop shadow.
