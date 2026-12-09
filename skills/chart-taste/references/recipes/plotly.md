# Plotly recipe

The chart-taste look in Plotly for Python (tested with Plotly 7.2), for notebooks, scripts and
dashboards. Paste the setup once: it registers a `chart_taste` template and adds three
helpers. `frame()` puts the title, subtitle and source inside the figure, because a Plotly
figure is often exported on its own; `unit_on_top()` writes the unit once; `label_ends()` adds
direct labels that don't collide. Works with pandas or plain lists, and with Plotly Express.

## Setup

```python
import re
import plotly.graph_objects as go
import plotly.io as pio

# chart-taste tokens (paper theme). Dark theme: see style.md.
INK, INK2, INK3 = "#1b1a17", "#57534b", "#86817a"
BG, GRID, AXIS, TICK = "#faf8f3", "#e4e0d6", "#1b1a17", "#a9a398"
CONTEXT, CONTEXT_INK, BAR_CONTEXT = "#cdc7ba", "#8c867b", "#bbb6aa"
PALETTE = ["#2d6bb4", "#e4572e", "#13a087", "#d4930a", "#c2559c", "#3f8f3a", "#7458c4", "#d93f3f"]
HIGHLIGHT = ["#e4572e", "#2d6bb4", "#13a087"]  # colors in the order of what you highlight
HIGHLIGHT_INK = ["#ca4116", "#2d6bb4", "#177e6a"]  # the same, dark enough for text (4.5:1)
FONT = 'Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans KR", sans-serif'
PAD = 22                                # outer padding, px
CONFIG = {"displayModeBar": False}      # for fig.show(config=CONFIG) and fig.write_html()

axis_base = dict(showline=False, automargin=True, gridcolor=GRID, gridwidth=1,
                 zerolinecolor=AXIS, zerolinewidth=1.25,
                 fixedrange=True)       # no zoom: the labels are placed for the ranges you set
pio.templates["chart_taste"] = go.layout.Template(
    layout=dict(
        font=dict(family=FONT, size=12, color=INK2),
        paper_bgcolor=BG, plot_bgcolor=BG, colorway=PALETTE,
        showlegend=False,               # label the data instead
        hovermode="x unified", hoversort="value descending",
        hoverlabel=dict(bgcolor=INK, bordercolor=INK, namelength=-1,
                        font=dict(family=FONT, size=12.5, color="#fff")),
        xaxis=dict(axis_base, showgrid=False, zeroline=False, ticks="outside", ticklen=5,
                   tickwidth=1, tickcolor=TICK, spikecolor=TICK, spikethickness=1, spikedash="solid"),
        yaxis=dict(axis_base, showgrid=True, zeroline=True, ticks="", ticklabelstandoff=7),
        barcornerradius=2,              # rounds the data end only
        annotationdefaults=dict(showarrow=False, borderpad=0, borderwidth=0),
    ),
    data=dict(scatter=[go.Scatter(mode="lines", line=dict(width=2.25))]),
)
pio.templates.default = "chart_taste"


def text_width(text, size=12):
    """Rough width of a label in px, for Inter or a similar sans. Plotly measures text only in
    the browser, so frame() uses this to leave room for the y tick labels."""
    em = {**dict.fromkeys(" ,.:;'!|ijlI", 0.28), **dict.fromkeys("1frt()[]/-", 0.38),
          **dict.fromkeys("%@mwMW", 0.92)}
    text = re.sub(r"<[^>]+>", "", str(text))         # ignore <b>, <span ...>
    return size * sum(em.get(c, 0.62 if c.isdigit() else 0.68 if c.isupper() else 0.57) for c in text)


def frame(fig, title, subtitle=None, source=None, *, width=680, plot_height=340, right=PAD):
    """Title, subtitle and source on the figure's left edge, like a newsroom chart, with the
    y tick labels lined up on the same edge. Sets the size and margins around a plot area
    `plot_height` px tall; `right` is the space (px) kept free for end labels.
    Call it after the axes are set up. Plotly doesn't wrap text: break a long title with <br>."""
    ya, xa = fig.layout.yaxis, fig.layout.xaxis
    labels = ya.ticktext or [v for t in fig.data for v in (t.y if t.y is not None else [])
                             if isinstance(v, str)]
    left = PAD + max((text_width(s, ya.tickfont.size or 12) for s in labels), default=40) + 8
    title_h = 26 + 28.6 * title.count("<br>")
    top = PAD + title_h + (6 + 20 if subtitle else 0) + 18
    x_labels = xa.visible is not False and xa.showticklabels is not False
    bottom = (24 if x_labels else 0) + (16 + 16 if source else 0) + PAD
    fig.update_layout(width=width, height=round(top + plot_height + bottom),
                      margin=dict(l=left, r=right, t=top, b=bottom))
    edge = dict(xref="paper", yref="paper", x=0, xanchor="left", xshift=PAD - left)  # frame's left edge
    fig.add_annotation(edge, text=title, y=1, yanchor="top", yshift=top - PAD,
                       font=dict(size=22, weight=700, color=INK))
    if subtitle:
        fig.add_annotation(edge, text=subtitle, y=1, yanchor="top", yshift=top - PAD - title_h - 7,
                           font=dict(size=15, color=INK2))
    if source:
        fig.add_annotation(edge, text=f"Source: {source}", y=0, yanchor="bottom",
                           yshift=PAD + 1 - bottom, font=dict(size=11, color=INK3))


def unit_on_top(fig, ticks, unit, fmt="{:,.0f}"):
    """Y ticks at `ticks`, the range from the first to the last, and the unit written once,
    on the top tick: 0, 1,000 ... 5,000 TWh."""
    ticks = list(ticks)
    text = [fmt.format(v) for v in ticks]
    text[-1] += ("" if unit in ("%", "°") else " ") + unit
    top = ticks[-1] + (ticks[-1] - ticks[0]) * 0.01  # a hair above: Plotly drops a gridline on the edge
    fig.update_yaxes(range=[ticks[0], top], tickvals=ticks, ticktext=text)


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


def label_ends(fig, items, gap=16):
    """Direct labels at the right end of lines, nudged apart so they never overlap, with a
    leader to each label that had to move. items: (x, y, text, color, bold) for each line's
    last point. Call it after frame(), which fixes the plot's height in px."""
    lo, hi = fig.layout.yaxis.range
    h = fig.layout.height - fig.layout.margin.t - fig.layout.margin.b
    py = [(hi - y) / (hi - lo) * h for _, y, *_ in items]   # px below the top of the plot
    for (x, y, text, color, bold), p, q in zip(items, py, spread(py, gap)):
        moved = bool(abs(q - p) > 2)    # bool(): Plotly rejects numpy booleans
        fig.add_annotation(x=x, y=y, text=text, xanchor="left", yanchor="middle",
                           font=dict(size=13, color=color, weight=700 if bold else 500),
                           xshift=0 if moved else 13, showarrow=moved, ax=13, ay=q - p,
                           arrowhead=0, arrowwidth=1, arrowcolor=TICK, standoff=5)
```

`hoversort` and `unifiedhovertitle` (used below) are recent options; if an older Plotly
rejects them, delete them.

## Line chart: highlight + gray context + direct labels

```python
import pandas as pd

df = pd.read_csv("energy.csv")          # columns: year, source, twh
highlight = ["Solar", "Wind"]           # what the title is about, in color order

fig = go.Figure()
ends = []
for name, g in df.groupby("source"):    # context first, so it is drawn underneath
    if name in highlight:
        continue
    fig.add_scatter(x=g.year, y=g.twh, name=name, line=dict(color=CONTEXT, width=1.5),
                    hovertemplate="%{y:,.0f} TWh")
    ends.append((g.year.iloc[-1], g.twh.iloc[-1], name, CONTEXT_INK, False))
for i, name in reversed(list(enumerate(highlight))):  # the first highlight drawn last, on top
    g = df[df.source == name]
    fig.add_scatter(x=g.year, y=g.twh, name=name, line=dict(color=HIGHLIGHT[i], width=2.75),
                    hovertemplate="%{y:,.0f} TWh")
    fig.add_scatter(x=g.year.iloc[-1:], y=g.twh.iloc[-1:], mode="markers", hoverinfo="skip",
                    cliponaxis=False,   # the end dot sits on the edge of the plot
                    marker=dict(size=7.2, color=HIGHLIGHT[i], line=dict(width=2, color=BG)))
    ends.append((g.year.iloc[-1], g.twh.iloc[-1], name, HIGHLIGHT_INK[i], True))

fig.update_xaxes(range=[df.year.min(), df.year.max()], dtick=5,
                 unifiedhovertitle_text="<b>%{x}</b>")    # the year, bold, atop the tooltip
unit_on_top(fig, range(0, 5001, 1000), "TWh")
frame(fig, "Solar overtook wind for the first time in 2025",
      "World electricity generation by source, terawatt-hours",
      "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data", right=90)
label_ends(fig, ends)
fig.write_html("line.html", include_plotlyjs="cdn", config=CONFIG)
```

For a PNG or SVG, `fig.write_image("line.png", scale=2)` works after `pip install kaleido`
(it also needs Chrome; `plotly_get_chrome` installs one).

## Bar chart: sorted, values at the bar ends, one bar highlighted

```python
s = pd.read_csv("solar-share.csv").sort_values("solar_share_elec", ascending=False, kind="stable")
highlight = "Spain"

hl = s.country == highlight
fig = go.Figure(go.Bar(x=s.solar_share_elec, y=s.country, orientation="h",
                       marker_color=[HIGHLIGHT[0] if h else BAR_CONTEXT for h in hl],
                       customdata=s.country,    # %{y} would show the styled tick label
                       hovertemplate="%{customdata}: %{x:.1f}%<extra></extra>"))
for c, v, h in zip(s.country, s.solar_share_elec, hl):     # values at the bar ends
    fig.add_annotation(x=v, y=c, text=f"{v:.1f}%", xanchor="left", xshift=6,
                       font=dict(size=12, color=INK, weight=700 if h else 500))
fig.update_layout(bargap=8 / 28, hovermode="closest")      # 20 px bars, 8 px gaps
fig.update_xaxes(range=[0, s.solar_share_elec.max()],      # from zero; the longest bar fills the width
                 zeroline=True, showticklabels=False, ticks="")
fig.update_yaxes(autorange="reversed", showgrid=False, zeroline=False, tickfont_size=13,
                 tickvals=s.country,                       # the highlighted name in bold ink
                 ticktext=[f"<span style='color:{INK}'><b>{c}</b></span>" if h else c
                           for c, h in zip(s.country, hl)])
frame(fig, "Spain gets a fifth of its electricity from the sun",
      "Solar share of electricity generation, 2024", "Ember via Our World in Data",
      plot_height=28 * len(s), right=66)
fig.write_html("bar.html", include_plotlyjs="cdn", config=CONFIG)
```

`plot_height=28 * len(s)` with `bargap=8 / 28` makes every bar 20 px thick, whatever the
number of rows.

## The same look in plotly.js

The template and the layout the helpers build are plain JSON, so they work unchanged in
plotly.js. Export them from Python:

```python
import json

with open("chart_taste.json", "w") as f:   # the template
    json.dump(pio.templates["chart_taste"].to_plotly_json(), f)
fig.write_json("bar.json")                  # a whole figure: data, layout, frame and labels
```

Then pass them to `Plotly.newPlot`:

```js
// Your own traces and layout, in the chart-taste template
const template = await fetch("chart_taste.json").then((r) => r.json());
Plotly.newPlot("chart", data, { ...layout, template }, { displayModeBar: false });

// Or a whole figure made in Python
const fig = await fetch("bar.json").then((r) => r.json());
Plotly.newPlot("chart", fig.data, fig.layout, { displayModeBar: false });
```

`frame()`, `unit_on_top()` and `label_ends()` only compute layout values: the height and
margins, tick values and labels, and annotations for the title, subtitle, source and end
labels. To build charts in JavaScript, port them line by line.

## Rules in Plotly terms

| Rule | Plotly |
|---|---|
| Title states the finding, left-aligned | `frame()` writes it as an annotation on the frame's left edge. `title=` can't line up with the tick labels, and `title.subtitle` sits a line too far below it. |
| Highlight + gray | Add context traces first in `CONTEXT`, `width=1.5`; highlights last, in `HIGHLIGHT` colors, the first highlight last of all. Later traces draw on top. |
| Direct labels, no legend | `showlegend=False` (in the template) and `label_ends()`; bar values as annotations. |
| One axis | Never `secondary_y=True` or a `yaxis2`. Two measures: `make_subplots(rows=2, shared_xaxes=True)`, or index both to 100. |
| Bars start at zero | `range=[0, …]` on the value axis; never a range that starts above zero. |
| Hairline grid, value axis only | In the template: no x grid, 1 px `GRID` lines on y, no axis lines. Horizontal bars: `showgrid=False` on y and `zeroline=True` on x. |
| Unit once | `unit_on_top(fig, ticks, "TWh")`: `tickvals` plus `ticktext` with the unit on the last label. |
| Round ticks | Pass the ticks to `unit_on_top()` (0–5,000 by 1,000) and use `dtick=5` for years, rather than Plotly's automatic ones. |
| Set the x range | `range=[first, last]`: otherwise Plotly pads the axis to fit the end labels, which are anchored to the data. |
| Consistent decimals | One format for labels and tooltips: `f"{v:.1f}%"` and `"%{x:.1f}%"`. |
| Highlighted category label | `ticktext` with `<b>` and a `<span style='color:…'>`. Tooltips format `%{y}` through the tick text too, so take the name from `customdata`. |
| Tooltips | `hovermode="x unified"` with `hoversort` in the template; a `hovertemplate` with the unit on each trace; `hoverinfo="skip"` on helper traces such as end dots. |
| No zoom, no toolbar | `fixedrange=True` (in the template) and `config=CONFIG`. |

Common fixes for default Plotly charts: replace the `plotly` template (blue-gray plot area,
white grid on both axes) with `chart_taste`; hide the legend and label the lines; replace
`title=` with `frame()`; set `mode="lines"` (Plotly puts a marker on every point of a short
series); hide the modebar; and stop Plotly Express from coloring every series: pass
`category_orders={"source": context + highlight}` (context drawn first) and
`color_discrete_map` with `CONTEXT` for the context series, then set widths and the
`hovertemplate` with `fig.update_traces()`.
