# Recharts recipe

The chart-taste look in Recharts 3, for React apps and for React artifacts in Claude or
ChatGPT. The title, subtitle and source are HTML around the chart (they wrap, can be selected
and are read by screen readers); Recharts draws only the plot. One small component,
`EndLabels`, adds what Recharts lacks: labels at the ends of lines that never overlap.

Every example is a complete module that imports only from `react` and `recharts`: paste it
into a React artifact, or save it as a `.jsx` file and render its default export.

## Frame and tokens

The parts every chart shares. They are repeated inside each full example below.

```js
const T = {  // chart-taste tokens, paper theme (dark: see style.md)
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],     // in the order of what you highlight
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],  // the same, dark enough for text
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const S = {  // inline styles, so the module needs no CSS file
  figure: { maxWidth: 680, margin: 0, padding: 22, boxSizing: "border-box",
    background: T.bg, color: T.ink, fontFamily: T.font },
  title: { fontSize: 22, lineHeight: 1.18, fontWeight: 700, letterSpacing: "-0.015em",
    margin: "0 0 6px", textWrap: "balance" },
  subtitle: { fontSize: 15, lineHeight: 1.36, color: T.ink2, margin: "0 0 18px" },
  source: { fontSize: 11, lineHeight: 1.42, color: T.ink3, marginTop: 16 },
  plot: { fontVariantNumeric: "tabular-nums" },
  tick: { fill: T.ink2, fontSize: 12 },
  tooltip: { backgroundColor: T.ink, border: "none", borderRadius: 4, padding: "6px 9px", fontSize: 12.5 },
  tooltipLabel: { color: "#fff", fontWeight: 700 },
  tooltipItem: { color: "#fff", paddingTop: 2, paddingBottom: 0 },
};

function Frame({ title, subtitle, source, children }) {
  return (
    <figure style={S.figure}>
      <h2 style={S.title}>{title}</h2>
      <p style={S.subtitle}>{subtitle}</p>
      {children}
      <figcaption style={S.source}>Source: {source}</figcaption>
    </figure>
  );
}
```

The charts have a fixed `width={636}` (680 minus the padding), which suits artifacts. In an
app, let the chart follow its container: wrap it in `<ResponsiveContainer width="100%"
height={380}>`, or give it `responsive` and `width="100%"`; the end labels follow too.

## Line chart: highlight + gray context + direct labels

```jsx
import React from "react";
import {
  CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, Tooltip, XAxis, YAxis,
  useXAxisScale, useYAxisScale,
} from "recharts";

const T = {
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const S = {
  figure: { maxWidth: 680, margin: 0, padding: 22, boxSizing: "border-box",
    background: T.bg, color: T.ink, fontFamily: T.font },
  title: { fontSize: 22, lineHeight: 1.18, fontWeight: 700, letterSpacing: "-0.015em",
    margin: "0 0 6px", textWrap: "balance" },
  subtitle: { fontSize: 15, lineHeight: 1.36, color: T.ink2, margin: "0 0 18px" },
  source: { fontSize: 11, lineHeight: 1.42, color: T.ink3, marginTop: 16 },
  plot: { fontVariantNumeric: "tabular-nums" },
  tick: { fill: T.ink2, fontSize: 12 },
  tooltip: { backgroundColor: T.ink, border: "none", borderRadius: 4, padding: "6px 9px", fontSize: 12.5 },
  tooltipLabel: { color: "#fff", fontWeight: 700 },
  tooltipItem: { color: "#fff", paddingTop: 2, paddingBottom: 0 },
};

function Frame({ title, subtitle, source, children }) {
  return (
    <figure style={S.figure}>
      <h2 style={S.title}>{title}</h2>
      <p style={S.subtitle}>{subtitle}</p>
      {children}
      <figcaption style={S.source}>Source: {source}</figcaption>
    </figure>
  );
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
const yTicks = [0, 1000, 2000, 3000, 4000, 5000];
const fmt = (v) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });

// Recharts wants one object per x value: { year: 2010, Solar: 32, Wind: 346, ... }
const data = years.map((year, i) => {
  const row = { year };
  for (const [name, values] of Object.entries(series)) row[name] = values[i];
  return row;
});
const last = data.at(-1);
// Context lines first, highlights last: later lines are drawn on top, so the first highlight
// goes last of all.
const lines = [...Object.keys(series).filter((n) => !highlight.includes(n)), ...[...highlight].reverse()].map((name) => {
  const h = highlight.indexOf(name);
  return { name, hl: h >= 0, color: h >= 0 ? T.highlight[h] : T.context, ink: h >= 0 ? T.highlightInk[h] : T.contextInk };
});

// Label positions (px, y down) moved apart to at least `gap`, as little as possible:
// labels that would collide are stacked and centered on the points they label.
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
// items: { x, y, text, color, bold } for each line's last point. Render it inside the
// chart: the axis scale hooks turn data values into pixels.
function EndLabels({ items, gap = 16 }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  if (!xScale || !yScale) return null;            // the axes are measured after the first render
  const py = items.map((it) => yScale(it.y));
  const ly = spread(py, gap);
  return items.map((it, i) => {
    const px = xScale(it.x);
    return (
      <g key={it.text}>
        {Math.abs(ly[i] - py[i]) > 2 && (           // a leader when a label had to move
          <line x1={px + 5} y1={py[i]} x2={px + 11} y2={ly[i]} stroke={T.tick} />
        )}
        <text x={px + 13} y={ly[i]} dy="0.35em" fontSize={13} fontWeight={it.bold ? 700 : 500} fill={it.color}>
          {it.text}
        </text>
      </g>
    );
  });
}

export default function EnergyChart() {
  return (
    <Frame
      title="Solar overtook wind for the first time in 2025"
      subtitle="World electricity generation by source, terawatt-hours"
      source="Ember; Energy Institute Statistical Review of World Energy, via Our World in Data"
    >
      <LineChart
        width={636} height={380} data={data} style={S.plot}
        margin={{ top: 8, right: 72, bottom: 0, left: 0 }}  // right: room for the end labels
        title="Line chart" desc="Solar reached 2,779 TWh in 2025, ahead of wind at 2,713 TWh."
      >
        <CartesianGrid vertical={false} stroke={T.grid} />
        <XAxis
          dataKey="year" type="number" domain={[years[0], years.at(-1)]} ticks={[2010, 2015, 2020, 2025]}
          axisLine={false} tickLine={{ stroke: T.tick }} tickSize={5} tickMargin={3} height={24} tick={S.tick}
        />
        <YAxis
          domain={[yTicks[0], yTicks.at(-1)]} ticks={yTicks} width="auto"
          axisLine={false} tickLine={false} tickSize={0} tickMargin={8} tick={S.tick}
          tickFormatter={(v) => (v === yTicks.at(-1) ? `${fmt(v)} ${unit}` : fmt(v))}  // unit once, on the top tick
        />
        <ReferenceLine y={0} stroke={T.axis} strokeWidth={1.25} />
        <Tooltip
          isAnimationActive={false} cursor={{ stroke: T.tick }}
          contentStyle={S.tooltip} labelStyle={S.tooltipLabel} itemStyle={S.tooltipItem}
          separator=": " formatter={(v) => `${fmt(v)} ${unit}`}
          itemSorter={(item) => -item.value}       // largest first, in the order of the lines
        />
        {lines.map((l) => (
          <Line
            key={l.name} dataKey={l.name} stroke={l.color} strokeWidth={l.hl ? 2.75 : 1.5}
            dot={false} activeDot={{ r: 4, stroke: T.bg, strokeWidth: 2 }} isAnimationActive={false}
          />
        ))}
        {/* one dot, at the end of each highlighted line */}
        {lines.filter((l) => l.hl).map((l) => (
          <ReferenceDot key={l.name} x={last.year} y={last[l.name]} r={3.6} fill={l.color} stroke={T.bg} strokeWidth={2} />
        ))}
        <EndLabels items={lines.map((l) => ({ x: last.year, y: last[l.name], text: l.name, color: l.ink, bold: l.hl }))} />
      </LineChart>
    </Frame>
  );
}
```

## Bar chart: sorted, values at the bar ends, one bar highlighted

```jsx
import React from "react";
import { Bar, BarChart, LabelList, Rectangle, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";

const T = {
  ink: "#1b1a17", ink2: "#57534b", ink3: "#86817a", bg: "#faf8f3",
  grid: "#e4e0d6", axis: "#1b1a17", tick: "#a9a398",
  context: "#cdc7ba", contextInk: "#8c867b", barContext: "#bbb6aa",
  highlight: ["#e4572e", "#2d6bb4", "#13a087"],
  highlightInk: ["#ca4116", "#2d6bb4", "#177e6a"],
  font: 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif',
};
const S = {
  figure: { maxWidth: 680, margin: 0, padding: 22, boxSizing: "border-box",
    background: T.bg, color: T.ink, fontFamily: T.font },
  title: { fontSize: 22, lineHeight: 1.18, fontWeight: 700, letterSpacing: "-0.015em",
    margin: "0 0 6px", textWrap: "balance" },
  subtitle: { fontSize: 15, lineHeight: 1.36, color: T.ink2, margin: "0 0 18px" },
  source: { fontSize: 11, lineHeight: 1.42, color: T.ink3, marginTop: 16 },
  plot: { fontVariantNumeric: "tabular-nums" },
  tick: { fill: T.ink2, fontSize: 12 },
  tooltip: { backgroundColor: T.ink, border: "none", borderRadius: 4, padding: "6px 9px", fontSize: 12.5 },
  tooltipLabel: { color: "#fff", fontWeight: 700 },
  tooltipItem: { color: "#fff", paddingTop: 2, paddingBottom: 0 },
};

function Frame({ title, subtitle, source, children }) {
  return (
    <figure style={S.figure}>
      <h2 style={S.title}>{title}</h2>
      <p style={S.subtitle}>{subtitle}</p>
      {children}
      <figcaption style={S.source}>Source: {source}</figcaption>
    </figure>
  );
}

const rows = [
  { country: "Spain", share: 20.7 }, { country: "Netherlands", share: 17.8 },
  { country: "Australia", share: 17.8 }, { country: "Germany", share: 14.9 },
  { country: "Brazil", share: 9.6 }, { country: "Japan", share: 9.5 },
  { country: "China", share: 8.3 }, { country: "India", share: 7.0 },
  { country: "United States", share: 6.9 }, { country: "France", share: 4.4 },
].sort((a, b) => b.share - a.share);           // largest first
const highlight = "Spain";
const fmt = (v) => `${v.toFixed(1)}%`;         // one precision for every label

// The highlighted bar in color, the rest gray. (`shape` replaces <Cell>, deprecated in Recharts 3.)
const BarShape = (props) => (
  <Rectangle {...props} fill={props.payload.country === highlight ? T.highlight[0] : T.barContext} />
);

// Values at the ends of the bars; the highlighted one in bold. `viewBox` is the bar's box.
const BarValue = ({ viewBox: b, value, index }) => (
  <text x={b.x + b.width + 6} y={b.y + b.height / 2} dy="0.35em" fontSize={12} fill={T.ink}
    fontWeight={rows[index].country === highlight ? 700 : 500}>
    {fmt(value)}
  </text>
);

// Category labels; the highlighted one in bold ink. Keep `className`: width="auto" measures
// the labels by it.
const CountryTick = ({ x, y, payload, className }) => {
  const hl = payload.value === highlight;
  return (
    <text x={x} y={y} dy="0.35em" textAnchor="end" className={className}
      fontSize={13} fontWeight={hl ? 700 : 400} fill={hl ? T.ink : T.ink2}>
      {payload.value}
    </text>
  );
};

export default function SolarShareChart() {
  return (
    <Frame
      title="Spain gets a fifth of its electricity from the sun"
      subtitle="Solar share of electricity generation, 2024"
      source="Ember via Our World in Data"
    >
      <BarChart
        layout="vertical" width={636} height={rows.length * 28} data={rows} style={S.plot}  // 20 px bars, 8 px gaps
        margin={{ top: 0, right: 48, bottom: 0, left: 0 }}  // right: room for the values
        title="Bar chart" desc="Spain 20.7%, the highest of ten countries; France lowest at 4.4%."
      >
        {/* from zero; the longest bar fills the width */}
        <XAxis type="number" domain={[0, rows[0].share]} hide />
        <YAxis
          type="category" dataKey="country" width="auto" interval={0}
          axisLine={false} tickLine={false} tickSize={0} tickMargin={8} tick={CountryTick}
        />
        <Tooltip
          isAnimationActive={false} cursor={{ fill: T.grid, fillOpacity: 0.5 }}
          contentStyle={S.tooltip} labelStyle={S.tooltipLabel} itemStyle={S.tooltipItem}
          separator=": " formatter={fmt}
        />
        <Bar
          dataKey="share" name="Solar share" barSize={20} shape={BarShape}
          radius={[0, 2, 2, 0]}                    // rounded at the data end only
          isAnimationActive={false}
        >
          <LabelList content={BarValue} />
        </Bar>
        {/* the zero line, drawn over the bars */}
        <ReferenceLine x={0} stroke={T.axis} strokeWidth={1.25} />
      </BarChart>
    </Frame>
  );
}
```

## Rules in Recharts terms

| Rule | Recharts |
|---|---|
| Title states the finding, left-aligned | `Frame` puts an `<h2>` above the chart; Recharts has no title component. |
| Highlight + gray | One `<Line>` per series: context first in `T.context` at 1.5 px, highlights last at 2.75 px, the first highlight last of all. Later children draw on top. |
| Direct labels, no legend | No `<Legend>`. `<EndLabels>`, inside the chart, places the names with `spread()` and draws a leader where a label moved. A `<LabelList>` on the last point can't keep labels apart. |
| One axis | Never a second `<YAxis yAxisId="right">`. Two measures: two charts, or index both to 100. |
| Bars start at zero | Number axes start at 0 by default (`domain={[0, "auto"]}`); give the value axis `domain={[0, max]}` and never a minimum above 0. |
| Hairline grid, value axis only | `<CartesianGrid vertical={false} stroke={T.grid} />`, `axisLine={false}` on both axes, tick marks on the time axis only, and a `<ReferenceLine y={0}>` in `T.axis` for the zero line. |
| Unit once | `tickFormatter` adds the unit when the value is the top tick. |
| Round ticks | Pass `ticks` and a `domain` that ends on the last tick; on the year axis, `type="number"` with `ticks={[2010, 2015, 2020, 2025]}`. |
| Highlighted bar | `shape` with a `<Rectangle>` that picks the fill (`<Cell>` is deprecated in Recharts 3), and a custom `tick` for the bold category label. |
| Consistent decimals | One `fmt` for value labels, ticks and the tooltip `formatter`. |
| No animation | `isAnimationActive={false}` on every `<Line>`, `<Bar>` and `<Tooltip>`. |
| Alt text | `title` and `desc` on the chart, which Recharts writes into the SVG; the finding goes in `desc`. |

Common fixes for default Recharts charts: remove `<Legend>` and label the lines; drop the
dashed grid (`strokeDasharray="3 3"`) and its vertical lines; replace the stock colors
(`#8884d8`, `#82ca9d`) with gray plus one or two highlight colors; set `dot={false}` and keep
one end dot; hide the axis lines; turn off animation; and give the y axis `width="auto"` so
long tick labels aren't cut off.
