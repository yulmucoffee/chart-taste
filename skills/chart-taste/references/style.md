# Style tokens

The exact values the renderer uses, so the same look can be rebuilt in any tool. Sizes are
for a 680 px wide chart; multiply by `s = clamp(sqrt(width / 680), 0.88, 1.5)` at other widths.

## Layout

| Token | Value |
|---|---|
| Outer padding | 22 px on all sides |
| Title → subtitle | 6 px gap |
| Header → plot | 18 px |
| Plot → footer | 16 px |
| Corner radius of the chart | 0 (the page decides) |
| Default width / height | 680 px / follows the content (plot height ≈ 0.56 × plot width, at most 420 px, for time series) |

Reading order, top to bottom: kicker (optional) · title · subtitle · legend (only if needed)
· plot · source and notes · credit (right).

## Type

One sans-serif family; Inter first, then system UI fonts, then CJK fonts.
`Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Pretendard", "Apple SD
Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Noto Sans JP", sans-serif`

| Role | Size | Weight | Color | Notes |
|---|---|---|---|---|
| Title | 22 | 700 | ink | line height 1.18, letter-spacing −1.5%, balanced lines |
| Subtitle | 15 | 400 | ink 2 | line height 1.36 |
| Kicker | 11.5 | 700 | accent | uppercase, +0.9 px tracking |
| Direct labels | 13 | 500 (highlight 700) | ink / series color | |
| Value labels | 12 | 500–700 | ink | tabular figures |
| Tick labels | 12 | 400 | ink 2 | tabular figures |
| Legend | 12.5 | 400 | ink 2 | |
| Annotations | 12.5 | 400 (title 700) | ink | |
| Source, notes | 11 | 400 | ink 3 | line height 1.42 |
| Big numbers (KPI, donut center) | 46 | 700 | ink | letter-spacing −2% |

Numbers always use tabular figures (`font-variant-numeric: tabular-nums`) so columns align.

## Color

### Themes

| Token | paper | white | dark |
|---|---|---|---|
| background | `#faf8f3` | `#ffffff` | `#121417` |
| page (around the chart) | `#efece4` | `#f3f3f1` | `#0b0c0e` |
| ink (titles, values) | `#1b1a17` | `#171717` | `#eeece7` |
| ink 2 (subtitle, ticks) | `#57534b` | `#555555` | `#aaa69d` |
| ink 3 (source) | `#86817a` | `#858585` | `#7f7b73` |
| grid | `#e4e0d6` | `#e6e6e6` | `#272a2f` |
| axis / zero line | `#1b1a17` | `#171717` | `#d6d2c9` |
| context (gray marks) | `#cdc7ba` | `#cfcfcf` | `#454850` |
| context text | `#8c867b` | `#8a8a8a` | `#8a867e` |
| accent | `#e4572e` | `#e4572e` | `#ef6640` |
| sequential base | `#2d6bb4` | `#2d6bb4` | `#5596e0` |
| good / bad | `#2f8a3b` / `#d93f3f` | same | `#4aa243` / `#ec5b5b` |

### Categorical palette (fixed order)

| Slot | Light | Dark |
|---|---|---|
| 1 blue | `#2d6bb4` | `#5596e0` |
| 2 vermilion | `#e4572e` | `#ef6640` |
| 3 teal | `#13a087` | `#16a185` |
| 4 saffron | `#d4930a` | `#c9921c` |
| 5 magenta | `#c2559c` | `#dc6aae` |
| 6 green | `#3f8f3a` | `#4aa243` |
| 7 violet | `#7458c4` | `#9580ea` |
| 8 red | `#d93f3f` | `#ec5b5b` |

Checked in this order: neighboring colors stay apart for protanopia and deuteranopia
(OKLab ΔE ≥ 10) and for normal vision (ΔE ≥ 19); lightness within a band so no color
dominates. Saffron is below 3:1 contrast on light backgrounds, so it is never used for
text without darkening (labels in a series color are darkened to 4.5:1 automatically).

### Roles

- **Highlight**: the accent (vermilion), then blue, teal… in the order of `highlight`.
- **Single series, nothing highlighted**: sequential blue.
- **Context**: everything not highlighted, in context gray, drawn first (behind).
- **Sequential scales** (heatmaps): one hue, light to dark, 5 classes at round breaks.
- **Diverging scales**: blue ↔ vermilion with a near-neutral middle at the midpoint.
- **Status**: good/bad colors only with ▲/▼ or +/− signs.

## Marks

| Mark | Spec |
|---|---|
| Line | 2.25 px (highlight 2.75, context 1.5), round joins and caps, 2.5 px background halo where lines cross |
| End dot | radius 3.6 with a 2 px background ring |
| Point (scatter) | radius 5, 1 px background ring; bubbles: area ∝ value, max radius 26 |
| Bar | 20 px thick (horizontal), 2 px rounded data end, square at the baseline |
| Gap between bars / stacked segments | 2 px of background |
| Gridlines | 1 px, value axis only, `grid` color, crisp edges |
| Zero line | 1.25 px, `axis` color |
| Tick marks | only on time/category axes, 5 px |
| Annotation leader | 1 px `ink 2`; ranges as 5.5% ink tint |
| Heatmap cell gap | 2 px |

No borders around the plot, no background fills in the plot, no drop shadows, no gradients,
no 3D.

## Interaction (HTML output)

- Tooltips on every mark (`data-tip`), shown on hover; dark ink box, 12.5 px, tabular figures.
  Marks are not tab stops: keyboard and screen-reader users get the same values from the data
  table.
- Hovered mark darkens slightly (`brightness(0.92)`).
- Light and dark versions follow `prefers-color-scheme`, with a toggle.
- A "Data" disclosure holds the full table; numeric columns right-aligned with equal decimals.
