# matplotlib recipe

The chart-taste look in matplotlib (3.6+), for notebooks, scripts and papers. Paste the setup
once, then use the two helpers: `frame()` for the title, subtitle and source, and
`label_ends()` for direct labels that don't collide. Works with pandas or plain lists.

## Setup

```python
import matplotlib as mpl
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

# chart-taste tokens (paper theme). Dark theme: see style.md.
INK, INK2, INK3 = "#1b1a17", "#57534b", "#86817a"
BG, GRID, AXIS, TICK = "#faf8f3", "#e4e0d6", "#1b1a17", "#a9a398"
CONTEXT, CONTEXT_INK, BAR_CONTEXT = "#cdc7ba", "#8c867b", "#bbb6aa"
PALETTE = ["#2d6bb4", "#e4572e", "#13a087", "#d4930a", "#c2559c", "#3f8f3a", "#7458c4", "#d93f3f"]
HIGHLIGHT = ["#e4572e", "#2d6bb4", "#13a087"]  # colors in the order of what you highlight
HIGHLIGHT_INK = ["#ca4116", "#2d6bb4", "#177e6a"]  # the same, dark enough for text (4.5:1)
PX = 72 / 100  # sizes below are in px at 100 dpi; matplotlib wants points

plt.rcParams.update({
    "figure.dpi": 100, "savefig.dpi": 200, "figure.figsize": (6.8, 4.5),
    "font.family": "sans-serif",
    # add "Noto Sans CJK KR" or "AppleGothic" first for Korean text
    "font.sans-serif": ["Inter", "Helvetica Neue", "Arial", "DejaVu Sans"],
    "font.size": 12 * PX, "text.color": INK,
    "figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG,
    "axes.prop_cycle": mpl.cycler(color=PALETTE),
    "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False,
    "axes.edgecolor": AXIS, "axes.linewidth": 1.25 * PX,
    "axes.grid": True, "axes.grid.axis": "y", "axes.axisbelow": True,
    "grid.color": GRID, "grid.linewidth": 1 * PX,
    "xtick.color": TICK, "xtick.labelcolor": INK2, "ytick.labelcolor": INK2,
    "xtick.labelsize": 12 * PX, "ytick.labelsize": 12 * PX,
    "xtick.major.size": 5 * PX, "xtick.major.width": 1 * PX, "ytick.major.size": 0,
    "xtick.major.pad": 4, "ytick.major.pad": 6,
    "lines.linewidth": 2.25 * PX, "lines.solid_capstyle": "round", "lines.solid_joinstyle": "round",
    "legend.frameon": False, "axes.titlelocation": "left",
})


def frame(fig, title, subtitle=None, source=None, *, right=22):
    """Title, subtitle and source on the figure's left edge, like a newsroom chart; the plot
    fills the space between, with its tick labels lined up on the same left edge.
    Call it after plotting. `right` is the space (px) kept free for end labels."""
    W, H = fig.get_size_inches() * fig.dpi
    pad, y = 22, H - 22
    for text, size, weight, color, gap in ((title, 22, "bold", INK, 6),
                                           (subtitle, 15, "normal", INK2, 0)):
        if text:
            t = fig.text(pad / W, y / H, text, fontsize=size * PX, fontweight=weight,
                         color=color, va="top", wrap=True)
            y -= t.get_window_extent().height + gap
    bottom = pad
    if source:
        fig.text(pad / W, pad / H, f"Source: {source}", fontsize=11 * PX, color=INK3, va="bottom")
        bottom += 11 * 1.42 + 16
    fig.subplots_adjust(left=0.15, right=1 - right / W, top=(y - 18) / H, bottom=bottom / H)
    fig.canvas.draw()                       # measure the tick labels, then line them up
    ax = fig.axes[0]
    box = ax.get_window_extent()
    ticks = [t.get_window_extent() for axis in (ax.xaxis, ax.yaxis) if axis.get_visible()
             for t in axis.get_ticklabels() if t.get_visible() and t.get_text()]
    x0 = min([b.x0 for b in ticks] + [box.x0])
    y0 = min([b.y0 for b in ticks] + [box.y0])
    fig.subplots_adjust(left=(pad + box.x0 - x0) / W, bottom=(bottom + box.y0 - y0) / H)


def spread(ys, gap):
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


def label_ends(ax, items, gap=16):
    """Direct labels at the right end of lines, nudged apart so they never overlap, with a
    leader where a label had to move. items: (x, y, text, color, bold) for each line's last
    point. Call it after frame(): it places the labels in pixels."""
    to_px, to_data = ax.transData.transform, ax.transData.inverted().transform
    pts = [to_px((x, y)) for x, y, *_ in items]
    ly = [-v for v in spread([-py for _, py in pts], gap)]  # display y grows upward
    for (x, y, text, color, bold), (px, py), l in zip(items, pts, ly):
        if abs(l - py) > 2:             # a leader from 5 to 11 px past the point
            (x0, y0), (x1, y1) = to_data((px + 5, py)), to_data((px + 11, l))
            ax.plot([x0, x1], [y0, y1], color=TICK, lw=1 * PX, clip_on=False, zorder=5)
        ax.text(*to_data((px + 13, l)), text, va="center_baseline", ha="left",
                fontsize=13 * PX, color=color, fontweight="bold" if bold else "normal",
                clip_on=False)


def unit_on_top(ax, unit, fmt="{:,.0f}"):
    """Write the unit once, on the top tick: 0, 1,000 ... 5,000 TWh."""
    lo, hi = ax.get_ylim()
    top = max(t for t in ax.get_yticks() if t <= hi + 1e-9)
    sep = "" if unit in ("%", "°") else " "
    ax.yaxis.set_major_formatter(FuncFormatter(
        lambda v, _: fmt.format(v) + (sep + unit if abs(v - top) < 1e-9 else "")))
```

## Line chart: highlight + gray context + direct labels

```python
import pandas as pd

df = pd.read_csv("energy.csv")          # columns: year, source, twh
highlight = ["Solar", "Wind"]           # what the title is about, in color order

fig, ax = plt.subplots(figsize=(6.8, 4.6))
ends = []
for name, g in df.groupby("source"):
    if name in highlight:
        continue
    ax.plot(g.year, g.twh, color=CONTEXT, lw=1.5 * PX, zorder=1)
    ends.append((g.year.iloc[-1], g.twh.iloc[-1], name, CONTEXT_INK, False))
for i, name in reversed(list(enumerate(highlight))):  # the first highlight drawn last, on top
    g = df[df.source == name]
    color = HIGHLIGHT[i]
    ax.plot(g.year, g.twh, color=color, lw=2.75 * PX, zorder=3)
    ax.plot(g.year.iloc[-1], g.twh.iloc[-1], "o", ms=7.2 * PX, color=color, mec=BG, mew=2 * PX,
            zorder=4, clip_on=False)            # the end dot sits on the edge of the plot
    ends.append((g.year.iloc[-1], g.twh.iloc[-1], name, HIGHLIGHT_INK[i], True))

ax.set_xlim(df.year.min(), df.year.max())
ax.set_ylim(0, 5000)
ax.set_xticks(range(2010, 2026, 5))
ax.spines["bottom"].set_position(("data", 0))     # dark zero baseline
unit_on_top(ax, "TWh")
frame(fig, "Solar overtook wind for the first time in 2025",
      "World electricity generation by source, terawatt-hours",
      "Ember; Energy Institute Statistical Review of World Energy, via Our World in Data", right=90)
label_ends(ax, ends)
fig.savefig("line.png")
```

## Bar chart: sorted, values at the bar ends, one bar highlighted

```python
s = (pd.read_csv("solar-share.csv")
     .sort_values("solar_share_elec", ascending=False, kind="stable")  # largest first, ties in order
     .iloc[::-1])                                                       # barh draws the first row at the bottom
highlight = "Spain"

fig, ax = plt.subplots(figsize=(6.8, (150 + 28 * len(s)) / 100))  # ~28 px per bar
colors = [HIGHLIGHT[0] if c == highlight else BAR_CONTEXT for c in s.country]
bars = ax.barh(s.country, s.solar_share_elec, color=colors, height=0.66)
for bar, (c, v) in zip(bars, zip(s.country, s.solar_share_elec)):
    ax.text(bar.get_width() + 0.3, bar.get_y() + bar.get_height() / 2, f"{v:.1f}%",
            va="center", fontsize=12 * PX, color=INK, fontweight="bold" if c == highlight else "medium")
for label in ax.get_yticklabels():
    if label.get_text() == highlight:
        label.set_fontweight("bold")
        label.set_color(INK)
ax.grid(False)
ax.xaxis.set_visible(False)                          # values are on the bars
ax.spines["bottom"].set_visible(False)
ax.spines["left"].set_visible(True)                  # the zero line
ax.tick_params(axis="y", length=0, labelsize=13 * PX)
ax.set_xlim(0, s.solar_share_elec.max() * 1.12)
ax.set_ylim(-0.5, len(s) - 0.5)                      # zero line only as tall as the bars
frame(fig, "Spain gets a fifth of its electricity from the sun",
      "Solar share of electricity generation, 2024", "Ember via Our World in Data")
fig.savefig("bar.png")
```

## Rules in matplotlib terms

| Rule | matplotlib |
|---|---|
| Title states the finding, left-aligned | `frame()` puts it on the figure, not `ax.set_title()` (which centers on the axes). |
| Highlight + gray | Plot context first in `CONTEXT` at `1.5 * PX`, highlights last in `HIGHLIGHT` order. |
| Direct labels, no legend | `label_ends()`; never `ax.legend()` for ≤ 5 lines. |
| One axis | Never `ax.twinx()`. Two charts: `fig, (a, b) = plt.subplots(1, 2, sharex=True)`. |
| Bars start at zero | `ax.set_xlim(0, …)`; don't pass `left=` to `barh`. |
| Hairline grid, no box | In the rcParams above: y grid only, no top/right/left spines. |
| Unit once | `unit_on_top(ax, "TWh")` after setting limits. |
| Thousands separators | `FuncFormatter(lambda v, _: f"{v:,.0f}")`. Years: plain ints (`ax.set_xticks(range(...))`). |
| Small multiples | `plt.subplots(2, 3, sharey=True)`; draw every series in `CONTEXT` in each panel, then the panel's own on top. |
| Save crisp | `fig.savefig("chart.png")` (200 dpi from rcParams) or `.svg`. Don't use `bbox_inches="tight"`: it moves the frame. |

Common fixes for default matplotlib charts: remove `plt.legend()` and label lines; replace
`plt.title()` with `frame()`; delete `plt.grid(True)` on both axes; stop rotating tick labels
(use horizontal bars); and drop `plt.style.use("ggplot")` or `seaborn` themes.
