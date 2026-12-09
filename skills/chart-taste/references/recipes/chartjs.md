# Chart.js recipe

The chart-taste look in Chart.js 4, for web pages and HTML artifacts. The title, subtitle and
source are HTML around the canvas (they wrap, can be selected and are read by screen
readers); Chart.js draws only the plot. Two small plugins add what Chart.js lacks: labels at
the ends of lines and values at the ends of bars.

Every example is a complete page: save it as `.html` and open it.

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
Chart.defaults.font.family = T.font;
Chart.defaults.font.size = 12;
Chart.defaults.color = T.ink2;
Chart.defaults.animation = false;
Chart.defaults.plugins.legend.display = false;      // label the data instead
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: T.ink, titleColor: "#fff", bodyColor: "#fff", padding: 8, cornerRadius: 4,
  titleFont: { weight: 700, size: 12.5 }, bodyFont: { size: 12.5 }, boxPadding: 4,
});
```

## Line chart: highlight + gray context + direct labels

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Solar overtook wind for the first time in 2025</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4"></script>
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
  <div class="plot"><canvas role="img" aria-label="Line chart. Solar reached 2,779 TWh in 2025, ahead of wind at 2,713 TWh."></canvas></div>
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
Chart.defaults.font.family = T.font;
Chart.defaults.font.size = 12;
Chart.defaults.color = T.ink2;
Chart.defaults.animation = false;
Chart.defaults.plugins.legend.display = false;
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: T.ink, titleColor: "#fff", bodyColor: "#fff", padding: 8, cornerRadius: 4,
  titleFont: { weight: 700, size: 12.5 }, bodyFont: { size: 12.5 }, boxPadding: 4,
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
const fmt = (v) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });

const datasets = Object.entries(series).map(([name, values]) => {
  const h = highlight.indexOf(name);
  const color = h >= 0 ? T.highlight[h] : T.context;
  const last = values.length - 1;
  return {
    label: name,
    data: values.map((y, i) => ({ x: years[i], y })),
    borderColor: color,
    borderWidth: h >= 0 ? 2.75 : 1.5,
    order: h >= 0 ? 0 : 1,                       // highlights drawn last, on top
    pointRadius: (c) => (h >= 0 && c.dataIndex === last ? 3.6 : 0),
    pointBackgroundColor: color, pointBorderColor: T.bg, pointBorderWidth: 2,
    pointHoverRadius: 4,
    clip: false,                                 // don't cut the end dots at the edge
    labelColor: h >= 0 ? T.highlightInk[h] : T.contextInk,
    labelBold: h >= 0,
  };
});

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

// Direct labels at the ends of the lines, nudged apart so they never overlap.
const endLabels = {
  id: "endLabels",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const ends = chart.data.datasets.map((ds, i) => chart.getDatasetMeta(i).data.at(-1));
    const labelY = spread(ends.map((pt) => pt.y), 16);
    ctx.save();
    ctx.textBaseline = "middle";
    chart.data.datasets.forEach((ds, i) => {
      const { x, y } = ends[i];
      if (Math.abs(labelY[i] - y) > 2) {           // a leader when a label had to move
        ctx.strokeStyle = T.tick; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + 11, labelY[i]); ctx.stroke();
      }
      ctx.font = `${ds.labelBold ? 700 : 500} 13px ${T.font}`;
      ctx.fillStyle = ds.labelColor;
      ctx.fillText(ds.label, x + 13, labelY[i]);
    });
    ctx.restore();
  },
};

new Chart(document.querySelector(".chart canvas"), {
  type: "line",
  data: { datasets },
  plugins: [endLabels],
  options: {
    maintainAspectRatio: false,
    layout: { padding: { right: 72 } },           // room for the end labels
    interaction: { mode: "index", intersect: false },
    elements: { line: { borderCapStyle: "round", borderJoinStyle: "round", tension: 0 } },
    scales: {
      x: {
        type: "linear", min: years[0], max: years.at(-1),
        ticks: { stepSize: 5, callback: (v) => String(v), maxRotation: 0, color: T.ink2 },
        grid: { drawOnChartArea: false, drawTicks: true, tickLength: 5, color: T.tick },
        border: { display: false },
      },
      y: {
        min: 0, max: 5000,
        ticks: {                                  // unit once, on the top tick
          stepSize: 1000, padding: 8,
          callback: (v, i, ticks) => (i === ticks.length - 1 ? `${fmt(v)} ${unit}` : fmt(v)),
        },
        grid: {                                   // hairlines; the zero line is dark
          color: (c) => (c.tick.value === 0 ? T.axis : T.grid),
          lineWidth: (c) => (c.tick.value === 0 ? 1.25 : 1),
          drawTicks: false,
        },
        border: { display: false },
      },
    },
    plugins: {
      tooltip: {
        itemSort: (a, b) => b.parsed.y - a.parsed.y,
        callbacks: {
          title: (items) => String(items[0].parsed.x),
          label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)} ${unit}`,
        },
      },
    },
  },
});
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
<script src="https://cdn.jsdelivr.net/npm/chart.js@4"></script>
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
  <div class="plot"><canvas role="img" aria-label="Bar chart. Spain 20.7%, the highest of ten countries; France lowest at 4.4%."></canvas></div>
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
Chart.defaults.font.family = T.font;
Chart.defaults.font.size = 12;
Chart.defaults.color = T.ink2;
Chart.defaults.animation = false;
Chart.defaults.plugins.legend.display = false;
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: T.ink, titleColor: "#fff", bodyColor: "#fff", padding: 8, cornerRadius: 4,
  titleFont: { weight: 700, size: 12.5 }, bodyFont: { size: 12.5 }, boxPadding: 4,
});

const rows = [
  ["Spain", 20.7], ["Netherlands", 17.8], ["Australia", 17.8], ["Germany", 14.9], ["Brazil", 9.6],
  ["Japan", 9.5], ["China", 8.3], ["India", 7.0], ["United States", 6.9], ["France", 4.4],
].sort((a, b) => b[1] - a[1]);                 // largest first
const highlight = "Spain";
const fmt = (v) => `${v.toFixed(1)}%`;         // one precision for every label

// Values at the ends of the bars; the highlighted one in bold.
const barValues = {
  id: "barValues",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.textBaseline = "middle";
    chart.getDatasetMeta(0).data.forEach((bar, i) => {
      const [name, v] = rows[i];
      ctx.font = `${name === highlight ? 700 : 500} 12px ${T.font}`;
      ctx.fillStyle = T.ink;
      ctx.fillText(fmt(v), bar.x + 6, bar.y);
    });
    ctx.restore();
  },
};

const canvas = document.querySelector(".chart canvas");
canvas.parentElement.style.height = `${rows.length * 28}px`;   // 20 px bars, 8 px gaps

new Chart(canvas, {
  type: "bar",
  data: {
    labels: rows.map((r) => r[0]),
    datasets: [{
      data: rows.map((r) => r[1]),
      backgroundColor: rows.map((r) => (r[0] === highlight ? T.highlight[0] : T.barContext)),
      hoverBackgroundColor: rows.map((r) => (r[0] === highlight ? "#c94a24" : "#a8a397")),
      barThickness: 20,
      borderRadius: 2, borderSkipped: "start",  // rounded at the data end only
    }],
  },
  plugins: [barValues],
  options: {
    indexAxis: "y",
    maintainAspectRatio: false,
    layout: { padding: { right: 48 } },         // room for the value labels
    scales: {
      x: { min: 0, max: rows[0][1], display: false },  // from zero; the longest bar fills the width
      y: {
        grid: { display: false },
        border: { display: true, color: T.axis, width: 1.25 },   // the zero line
        ticks: {
          padding: 8,
          font: (c) => ({ size: 13, weight: c.index === rows.findIndex((r) => r[0] === highlight) ? 700 : 400 }),
          color: (c) => (rows[c.index]?.[0] === highlight ? T.ink : T.ink2),
        },
      },
    },
    plugins: {
      tooltip: { callbacks: { label: (c) => ` ${fmt(c.parsed.x)}` } },
    },
  },
});
</script>
</body>
</html>
```

## Rules in Chart.js terms

| Rule | Chart.js |
|---|---|
| Title states the finding, left-aligned | An HTML `<h2>` above the canvas, not `plugins.title` (small, centered, not selectable). |
| Highlight + gray | Context datasets in `T.context`, `borderWidth: 1.5`, `order: 1`; highlights in `T.highlight` order with `order: 0` so they draw on top. |
| Direct labels, no legend | `Chart.defaults.plugins.legend.display = false` and the `endLabels` plugin. |
| One axis | Never a second `y1` scale. Two measures: two charts, or index both to 100. |
| Bars start at zero | `scales.x.min: 0` (or `beginAtZero: true`); never a `min` above zero for bars. |
| Hairline grid, value axis only | `grid.drawOnChartArea: false` on the category/time axis; `grid.color: T.grid` on the value axis; `border.display: false`. |
| Unit once | The tick `callback` adds the unit when `i === ticks.length - 1`. |
| Round ticks | Set `min`, `max` and `ticks.stepSize` yourself (0–5,000 by 1,000); Chart.js picks odd steps on its own. |
| Years as years | `ticks.callback: (v) => String(v)` (otherwise 2,010). |
| Consistent decimals | One `fmt` for value labels and tooltips: `v.toFixed(1) + "%"`. |
| No animation | `Chart.defaults.animation = false`: a chart that moves is read later. |
| Alt text | `role="img"` and an `aria-label` with the finding on the `<canvas>`. |

Common fixes for default Chart.js charts: turn off the legend and label the lines; move the
title out of `plugins.title` into HTML; drop `fill: true` on line charts; remove the vertical
gridlines; set `pointRadius: 0` (dots on every point are noise) and keep one end dot; replace
the default palette with gray plus one or two highlight colors; and set
`maintainAspectRatio: false` with a height on the wrapper so the chart doesn't grow with the
page.
