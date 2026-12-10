# Spec reference

A spec is one JSON object. Only `type` and `data` are required; everything else has an
editorial default. Every complete example in this file renders as is
(`chart-taste example <type>` prints more).

Contents: [Shared fields](#shared-fields) · [Data](#data) · [Axes](#axes) ·
[Number formats](#number-formats) · [Highlight and color](#highlight-and-color) ·
[Annotations](#annotations) · [Themes and sizes](#themes-and-sizes) · [Chart types](#chart-types) ·
[Warnings](#warnings)

## Shared fields

| Field | Type | Default | Notes |
|---|---|---|---|
| `type` | string | — | A chart type or alias (see [Chart types](#chart-types)). |
| `title` | string | — | The finding, as a sentence. Wraps to balanced lines. |
| `subtitle` | string | — | Measure, place, period, unit. |
| `kicker` | string | — | Small label above the title ("ENERGY"). Use sparingly. |
| `source` | string | — | Prefixed with "Source:" (or the locale's word) unless it already starts with one. |
| `notes` / `note` | string or array | — | Footer notes, each prefixed with "Note:". |
| `credit` | string | — | Byline at the bottom right ("@yourname"). |
| `data` | array, string, object | — | See [Data](#data). |
| `highlight` | string, number or array | — | What the title is about. Everything else becomes gray context. |
| `annotations` | array | `[]` | See [Annotations](#annotations). |
| `theme` | string or object | `"paper"` | See [Themes and sizes](#themes-and-sizes). |
| `size` | string or object | `"default"` | Width 680; height follows the content unless set. |
| `width`, `height` | number | — | Shorthand for `"size": { "width", "height" }`. |
| `locale` | string | `"en-US"` | Number/date formatting and footer words: `"ko-KR"`, `"ja-JP"`, `"de-DE"`… |
| `alt` | string | title + subtitle | Text alternative written into the SVG's `<title>`/`<desc>`. |
| `labels` | varies | auto | Per type: which direct labels to draw; `false` turns them off. |
| `legend` | boolean | auto | Legends appear only when direct labels cannot do the job; `false` hides them. |
| `sort` | string | per type | `"desc"`, `"asc"`, `"none"`, or an explicit array of categories. |
| `limit` | number | — | Keep the first N categories after sorting (say so in a note). |
| `colors` | object | — | Fixed colors per name: `{ "Solar": "#e4572e", "Wind": "teal" }`. |
| `seriesLabels` | object | — | Display names: `{ "solar_twh": "Solar" }`. |
| `scale` | number | auto | Text scale. `1` is the size used at 680 px wide; `1.2` is 20% larger. |

## Data

Rows of objects (the usual), a file path, or columns:

```jsonc
"data": [{ "year": 2024, "share": 20.7 }, { "year": 2025, "share": 21.8 }]
"data": "solar.csv"                       // relative to the spec file; .csv .tsv .json
"data": { "columns": { "year": [2024, 2025], "share": [20.7, 21.8] } }
"data": [["year", "share"], [2024, 20.7], [2025, 21.8]]   // header row first
```

Column types are inferred:

- **number**: `1,234.5`, `$1.2M`, `(12)` (negative), `45%`, `₩3,000`, `1.5k`. A `%` in the
  data makes `%` the unit; a currency symbol makes it the prefix.
- **year**: integers 1000–2999 in a column named like year/yr/년, or a sorted run of years.
  Years are labeled `2024`, never `2,024`.
- **date**: `2024-03-15`, `2024-03`, `2024/3/15`, `2024-Q1`, `Mar 2024`, `15 Mar 2024`,
  `2024년 3월`, ISO timestamps.
- **string**: everything else.

**Long vs wide.** For several series, give either a long table with a `series` column
(`{ "year", "source", "twh" }`) or a wide one with `"y": ["Solar", "Wind"]`. Both work for
`line`, `area`, `column`, `bar`.

**Repeated rows.** Rows that repeat a category (and series) are added up in `column`, `bar`,
`pyramid`, `heatmap`, `calendar`, the part-to-whole charts and `treemap`. `dot`, `lollipop`,
`dumbbell`, `range`, `slope` and `bump` show one value per mark: they keep one row and warn
(CT106).

Field names are matched forgivingly (case, spaces, `_`, `-`). An unknown field is an error
that lists the available columns.

## Axes

`x` and `y` take a column name, a list of column names (wide data), or an object:

| Key | Meaning |
|---|---|
| `field` | Column name (or list). |
| `label` / `title` | Axis title (scatter, beeswarm, histogram). Others put the measure in the subtitle. |
| `unit` | Written once, on the largest tick: `"%"` → `30%`, `"TWh"` → `3,000 TWh`. |
| `format`, `prefix`, `suffix`, `decimals` | See [Number formats](#number-formats). |
| `min`, `max` | Force the domain ends. |
| `zero` | `true` / `false`: force or drop zero (bars always keep zero). |
| `log` | `true` for a log scale (positive values only); ticks at 1-2-5 steps. |
| `ticks` | A number (about how many) or an explicit array of values. |

## Number formats

`format` goes on an axis object (`"y": { "field": "v", "format": "compact" }`) or at the top
level for types with one measure (`donut`, `heatmap`, `kpi`…).

| `format` | 1234.5 → | Use for |
|---|---|---|
| (auto) | `1,235` on labels, `1K` steps on ticks past 10,000 | Almost everything. |
| `"compact"` | `1.2K`, `3.4M`, `5.6B` | Big counts, money. |
| `"integer"` | `1,235` | Counts. |
| `"number"` | `1,234.5` | Fixed decimals with `decimals`. |
| `"points"` | `25` → `25%` | Values already in percent (0–100). |
| `"percent"` | `0.25` → `25%` | Fractions (0–1). |
| `"currency"` | `$1,234.50` (locale's symbol) | Money. `"format": { "currency": "EUR" }` picks the symbol. |
| `"year"` | `2024` | Years in number columns. |
| d3-style string | `",.1f"`, `"+.0%"`, `"$,.2s"` | Anything else. |

`prefix`, `suffix` and `decimals` combine with any format: `{ "format": "compact", "prefix": "$" }` → `$3.4M`.
Negative numbers use a true minus sign (−12).

## Highlight and color

- `highlight` names categories, series, points or rows. Highlighted marks get palette
  colors **in the order listed**; everything else turns gray. With nothing highlighted, a
  single series is blue and several series take palette colors in order.
- Keep highlights to 1–3. The title should be about the highlighted item.
- A `highlight` that matches nothing is reported (CT105) with the names it could match.
- `colors` pins a color to a name. Values may be hex (`"#0a7cff"`) or a palette slot:
  `blue`, `vermilion`, `teal`, `saffron`, `magenta`, `green`, `violet`, `red`, `accent`,
  `gray`/`context`.
- The palettes are colorblind-checked in order. A ninth series never gets a ninth color:
  highlight, fold into "Other", or use small multiples.

## Annotations

```jsonc
"annotations": [
  { "x": 2020, "y": 41, "text": "Lockdowns begin" },                  // point note + leader line
  { "x": 2025, "series": "Solar", "text": "2,779 TWh" },             // snaps to the series value
  { "x": [2008, 2009], "text": "Financial crisis" },                 // shaded range (x or y)
  { "y": 2, "text": "2% target" },                                   // reference line
  { "x": "2024-06-01", "text": "Launch", "dx": -40, "dy": -30, "align": "left" }
]
```

| Key | Meaning |
|---|---|
| `x`, `y` | Position in data units. A two-item array makes a range. Only `y` (or only `x`) makes a reference line. |
| `series` | Put the note at that series' value at `x`. |
| `text` | The note. Short: a few words, one fact. |
| `title` | Optional bold first line. |
| `dx`, `dy` | Offset of the text from the point, in px. Default: away from the data. |
| `align` | `"left"` or `"right"` of the point. |
| `width` | Wrap width in px (default ~150). |
| `marker` | `false` hides the dot at the point; `connector: false` hides the leader line. |
| `type` | Force `"point"`, `"range"` or `"line"`. |

Annotations work on `line`, `area`, `column`, `bar`, `dot`/`lollipop`/`dumbbell`/`range`, `scatter`,
`bubble`, `beeswarm`, `strip` and `histogram`. On horizontal charts, `x` is the value.

## Themes and sizes

| Theme | Look |
|---|---|
| `paper` | Warm off-white (#faf8f3), dark ink. The default; reads like print. |
| `white` | Pure white, for slides and white documents. |
| `dark` | Designed dark theme (#121417) with its own palette, not an inversion. |

Customize with an object: `{ "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans",
"titleFont": "serif", "background": "transparent", "palette": ["#…", …] }`. Colors are hex
(`"#0a7cff"`), `rgb(…)` or a basic CSS name; fonts are a comma-separated list of names. A custom
palette is not checked automatically: run `chart-taste palette "#…,#…"` on it.

HTML output (`-o chart.html`) contains the light and dark versions and follows the
reader's system setting.

| Size | Pixels | For |
|---|---|---|
| `default` | 680 × auto | Docs, READMEs, articles. |
| `doc` | 640 × auto | Narrow columns. |
| `small` | 480 × auto | Sidebars, cards. |
| `mobile` | 390 × auto | Phone-first pages. |
| `wide` | 960 × 540 | Wide pages. |
| `square` | 680 × 680 | Feeds. |
| `x` / `twitter` | 800 × 450 | X/Twitter posts (16:9). |
| `social` / `linkedin` / `instagram` | 720 × 900 | Portrait feeds (4:5). |
| `portrait` | 640 × 800 | Portrait feeds (4:5), smaller type than `social`. |
| `slide` | 1280 × 720 | Presentations. |

A custom size is `{ "width": 720, "height": 480 }`: width 200 to 4096 px, height 120 to 4096 px or
left out. Text scales with width (`size` 1280 has larger type than 680). PNGs are written at 2× by
default.

At a fixed height the chart is fitted to the frame. KPI tiles take the arrangement that gives
the biggest numbers. A table too long for the frame shows the rows that fit and a "+N more
rows" line, with warning CT202; use `limit` or the default size, which grows to fit.

## Chart types

### line

Change over time. Lines end in direct labels; with `highlight`, other lines turn gray.

| Option | Default | Meaning |
|---|---|---|
| `x` | first date/year column | Time (or numbers). |
| `y` | first numeric column | One field, or a list of fields (wide data). |
| `series` | — | Column that splits rows into lines (long data). |
| `labels` | `"name"` (one line: `"value"`) | `"name"`, `"value"`, `"both"`, `false`. |
| `points` | `false` | Dots on every point (few points only). |
| `curve` | `"linear"` | `"step"` for values that jump (prices, rates). |
| `endDots` | `true` | Dot at the end of each labeled line. |
| `facet` | — | One small panel per value of a column. See [facet](#small-multiples-facet). |

```json
{
  "type": "line",
  "title": "Unemployment fell back to its pre-pandemic low",
  "subtitle": "Unemployment rate, %",
  "source": "Illustrative data",
  "data": [
    { "month": "2019-12", "rate": 3.6 }, { "month": "2020-04", "rate": 14.8 },
    { "month": "2020-08", "rate": 8.4 }, { "month": "2021-01", "rate": 6.4 },
    { "month": "2021-08", "rate": 5.2 }, { "month": "2022-03", "rate": 3.6 },
    { "month": "2023-01", "rate": 3.4 }
  ],
  "x": "month",
  "y": { "field": "rate", "unit": "%" },
  "annotations": [{ "x": "2020-04", "y": 14.8, "text": "Lockdowns", "dx": 24, "dy": 6 }]
}
```

### area

A total over time, or its composition: `"stack": true` stacks series, `"stack": "normalize"`
shows shares of 100%. Same options as `line`. Stacked areas need values of zero or more (use
a stacked `column` for negative values). A missing value breaks the area, as it breaks a line.

### column

Vertical bars: values per period, or up to ~12 categories. Values print on the bars
(`"labels": false` to hide). `series` + `"stack": true` stacks; without `stack`, groups.
Negative values stack below zero, and the label on a stack is its net total. `"normalize"`
needs values of zero or more. Dates and years are drawn in time order.

| Option | Default | Meaning |
|---|---|---|
| `x` | category or date | Categories or periods. |
| `y` | numeric | Value field(s). |
| `series` | — | Grouped (default) or stacked (`"stack": true`, `"normalize"`). |
| `labels` | auto | `true`/`"value"`, `false`. Shown when there are ≤ 16 bars. |
| `colorBySign` | `false` | Negative bars in the second palette color. |

```json
{
  "type": "column",
  "title": "Sales peaked in the fourth quarter",
  "subtitle": "Units sold, thousands",
  "source": "Illustrative data",
  "data": [{ "q": "Q1", "units": 42 }, { "q": "Q2", "units": 48 }, { "q": "Q3", "units": 51 }, { "q": "Q4", "units": 67 }],
  "x": "q", "y": "units", "highlight": "Q4"
}
```

### bar

Horizontal bars: the default for comparing named categories. Sorted by value (largest on
top) unless the data has an order; long labels wrap.

| Option | Default | Meaning |
|---|---|---|
| `x` | numeric | Value field (`y` holds the categories). Swapping x/y is detected. |
| `y` | string | Category field. |
| `series`, `stack` | — | Grouped or stacked bars, like `column`. |
| `sort` | `"desc"` | `"asc"`, `"none"`, or an explicit order. Dates and years keep time order. |
| `limit` | — | Top N after sorting. |
| `labels` | values at bar ends | `"inside"`, `false`. |
| `barHeight` | 20 | Bar thickness in px. |

```json
{
  "type": "bar",
  "title": "Spain gets a fifth of its electricity from the sun",
  "subtitle": "Solar share of electricity generation, 2024",
  "source": "Ember via Our World in Data",
  "data": [
    { "country": "Spain", "share": 20.7 }, { "country": "Netherlands", "share": 17.8 },
    { "country": "Australia", "share": 17.8 }, { "country": "Germany", "share": 14.9 },
    { "country": "Japan", "share": 9.5 }, { "country": "United States", "share": 6.9 }
  ],
  "x": { "field": "share", "format": "points" },
  "y": "country",
  "highlight": "Spain"
}
```

### dot, lollipop, dumbbell, range

Row charts on a shared value axis. `dot` when zero is not meaningful (scores, life
expectancy); `lollipop` when it is but bars would be heavy; `dumbbell` for two values per
row (before/after, men/women); `range` for low–high spans.

| Option | Types | Meaning |
|---|---|---|
| `y` / `category` | all | Row labels. |
| `x` / `value` | dot, lollipop | Value field, or several fields (one dot each). |
| `from`, `to` | dumbbell | The two value fields (`from` gray, `to` accent). |
| `series` | dot, dumbbell | Long data: a column whose values become the dots. |
| `low`, `high`, `mid` | range | Fields for the span and an optional middle mark. |
| `sort` | all | `"desc"` (default), `"asc"`, `"none"`. |
| `sortBy` | dumbbell | `"change"` sorts by to − from. |
| `labels` | all | `false` hides the value labels. |

```json
{
  "type": "dumbbell",
  "title": "Coal's share fell in every major economy except India",
  "subtitle": "Share of electricity from coal, %",
  "source": "Illustrative data",
  "data": [
    { "country": "United Kingdom", "y2010": 28, "y2024": 1 },
    { "country": "Germany", "y2010": 42, "y2024": 22 },
    { "country": "United States", "y2010": 45, "y2024": 16 },
    { "country": "China", "y2010": 77, "y2024": 58 },
    { "country": "India", "y2010": 68, "y2024": 74 }
  ],
  "y": "country", "from": "y2010", "to": "y2024",
  "seriesLabels": { "y2010": "2010", "y2024": "2024" },
  "highlight": "India"
}
```

### slope

Two moments, many items: who rose, who fell, who passed whom. Values are labeled at both
ends; with many items, only highlighted ones are labeled on a crowded side.

| Option | Meaning |
|---|---|
| `x` + `y` + `series` | Long data: the first and last `x` values become the two columns. |
| `from`, `to` (+ `category`) | Wide data: two value fields. |
| `labels` | `"auto"`, `"all"`, `"highlight"`, `"end"`, `"none"`. |

```json
{
  "type": "slope",
  "title": "Spain and the Netherlands leapfrogged Germany",
  "subtitle": "Solar share of electricity, %",
  "source": "Illustrative data",
  "data": [
    { "country": "Spain", "y2015": 5.0, "y2024": 20.7 },
    { "country": "Netherlands", "y2015": 1.0, "y2024": 17.8 },
    { "country": "Germany", "y2015": 5.9, "y2024": 14.9 },
    { "country": "Japan", "y2015": 3.5, "y2024": 9.5 }
  ],
  "category": "country", "from": "y2015", "to": "y2024",
  "seriesLabels": { "y2015": "2015", "y2024": "2024" },
  "y": { "suffix": "%" },
  "highlight": ["Spain", "Netherlands"]
}
```

### bump

Rank over time. Give a rank field (`"rank"` or a column named like rank) or values; values
are ranked per period, largest first. `top` limits the ranks shown.

### scatter, bubble

Two measures; `bubble` adds size (`r`). Points are labeled when there are ≤ 30, otherwise
the highlighted and the most extreme ones.

| Option | Meaning |
|---|---|
| `x`, `y` | Numeric fields (objects allow `log`, `unit`, `label`). |
| `label` | Field with point names. |
| `r` | Size field (bubble). Area is proportional to the value. |
| `series` / `color` | Group field: one color per group (≤ 8). |
| `labels` | `"auto"`, `"all"`, `"none"`; `labelPoints: [names]` adds specific ones. |
| `trend` | `true` draws a least-squares trend line. |

```json
{
  "type": "scatter",
  "title": "Richer countries emit more, but not all of them",
  "subtitle": "GDP per person vs CO₂ per person, 2022",
  "source": "Illustrative data",
  "data": [
    { "country": "Qatar", "gdp": 95000, "co2": 37.6 }, { "country": "United States", "gdp": 65000, "co2": 14.9 },
    { "country": "Switzerland", "gdp": 71000, "co2": 4.0 }, { "country": "Germany", "gdp": 53000, "co2": 8.0 },
    { "country": "China", "gdp": 18000, "co2": 8.0 }, { "country": "France", "gdp": 47000, "co2": 4.6 },
    { "country": "India", "gdp": 7000, "co2": 2.0 }, { "country": "Nigeria", "gdp": 5000, "co2": 0.6 }
  ],
  "x": { "field": "gdp", "log": true, "label": "GDP per person, $", "format": "compact", "prefix": "$" },
  "y": { "field": "co2", "label": "CO₂ per person, tonnes" },
  "label": "country",
  "highlight": ["Switzerland", "Qatar"]
}
```

### histogram

The distribution of one numeric field, binned at round edges.

| Option | Meaning |
|---|---|
| `x` | The numeric field. |
| `bins` / `binWidth` | About how many bins, or the exact width (above zero). At most 200 bins. |
| `normalize` | `true`: y in % of all values. |
| `mean`, `median` | `true` draws a labeled rule. |
| `highlight` | A range `[low, high]` to color (`null` = open end). |

### beeswarm, strip

Every item as a dot along one axis, optionally in rows by group. A beeswarm never overlaps
dots; a strip keeps them on one line. Good when individual items matter (countries, players).
A beeswarm takes up to 10,000 values; past that, or when the dots no longer fit (CT122), use a
histogram.

| Option | Meaning |
|---|---|
| `x` | Value field. |
| `y` / `group` | Optional row groups. |
| `label` | Name field, for labels and tooltips. |
| `color` / `series` | A field to color by. |
| `sort` | Rows by `"median"`, `"desc"`, `"asc"`, or an array. |
| `median` | `true` marks each row's median. |

### heatmap

Rows × columns colored by value, with classed (stepped) colors and a legend.

| Option | Meaning |
|---|---|
| `x`, `y`, `value` | Long data. Wide data: `y` is the row label, other numeric columns are columns. |
| `classes` | Number of color steps (default 5); `0` for continuous. |
| `thresholds` | Explicit class breaks. |
| `diverging` | `true` for values around `midpoint` (default 0): two hues, neutral middle. |
| `sort` | Rows by mean: `"desc"` / `"asc"`. |
| `labels` | Values in cells when they fit; `true` / `false` to force. |
| `legend` | `{ "title": "°C" }` or `false`. |

### calendar

One cell per day, weeks as columns, months labeled: activity, sales per day, streaks.
`x` (or `date`) is the date field, `value` the measure. Zero days are drawn empty.
`weekStart` is Sunday for en-US, ko, ja; Monday elsewhere (override with `0` or `1`).

### donut, pie

Part of a whole with 2–5 parts. The center shows the highlighted share (or the total).
Small parts fold into "Other" past `maxParts` (6).

| Option | Meaning |
|---|---|
| `x` / `category`, `y` / `value` | Name and value fields. |
| `center` | `{ "value": "17%", "label": "wind and solar" }` or `false`. |
| `maxParts`, `otherLabel` | Folding. |
| `show` | `"percent"` (default), `"value"`, `"both"`. |
| `labels` | `"auto"`, `"legend"`, `false`. `"auto"` uses a legend when the labels don't fit beside the ring. |

### waffle

A 10 × 10 grid: shares as countable squares. Parts mode (one grid, several parts) or
`"mode": "percent"` (one small grid per row, each showing value out of 100).

### parts

One 100% bar split into parts, labeled above and below. The compact part-to-whole.

### treemap

Many parts, optionally nested (`group`), as rectangles sized by value. Labels appear where
they fit.

### waterfall

How a start becomes an end through increases and decreases. The first row is the start
total unless `totals` names the totals (or a `type` column says `total`). `"total": "2025"`
appends the computed end. Small changes on big totals switch to a broken axis automatically
(`"baseline": "zero"` to keep zero).

```json
{
  "type": "waterfall",
  "title": "Solar added more than everything else combined",
  "subtitle": "Change in world electricity generation, 2024 to 2025, TWh",
  "source": "Illustrative data",
  "data": [
    { "step": "2024", "twh": 30930 }, { "step": "Solar", "twh": 636 }, { "step": "Wind", "twh": 203 },
    { "step": "Gas", "twh": 120 }, { "step": "Hydro", "twh": 1 }, { "step": "Coal", "twh": -118 }
  ],
  "x": "step", "y": "twh", "total": "2025"
}
```

### pyramid

Two groups back to back over the same categories (population by age and sex, answers by
party). `left` and `right` name the two value fields, or `series` has exactly two values.

### kpi

Headline numbers as tiles: label, value, delta with ▲/▼, optional sparkline.

```json
{
  "type": "kpi",
  "title": "Solar is now the fastest-growing source",
  "items": [
    { "label": "Solar generation, 2025", "value": 2779, "suffix": " TWh", "previous": 2143, "spark": [1054, 1333, 1664, 2143, 2779] },
    { "label": "Share of world electricity", "value": 8.7, "format": "number", "decimals": 1, "suffix": "%", "delta": 1.8, "deltaFormat": "points" },
    { "label": "Coal generation", "value": 10544, "suffix": " TWh", "previous": 10662, "good": "down" }
  ],
  "source": "Illustrative data"
}
```

Item keys: `label`, `value`, `previous` (delta computed as % change; with `"deltaFormat": "points"` or a number format, as the difference) or `delta`,
`deltaFormat` (`"percent"`, `"points"`), `deltaLabel` ("vs 2024"), `good` (`"up"`,
`"down"`, `"neutral"`), `format`, `prefix`, `suffix`, `decimals`, `spark` (array or
"1 2 3"), `note`. Items can also come from data rows with those column names. `columns` sets
the tiles per row; without it the width decides (at a fixed size, the biggest numbers that fit).

### table

An editorial table: right-aligned tabular numbers, hairline rules, optional bars, heat
cells and sparklines inside cells.

| Option | Meaning |
|---|---|
| `columns` | Names or `{ "field", "label", "format", "bar": true, "heat": true, "spark": true, "align" }`. |
| `sort` | `"-share"` (descending) or `{ "field", "order" }`. |
| `limit`, `rank` | Top N; a rank column (`"rank": "#"`). |
| `highlight` | Row keys to emphasize; `key` names the key column. |

### Small multiples (facet)

Add `facet` to a `line`, `area` or `column` chart: one panel per value, shared scales. In
line panels every other series sits behind in gray, so each panel reads against the field.

```json
{
  "type": "line",
  "facet": { "field": "country", "columns": 3 },
  "title": "Solar grew everywhere, fastest in the Netherlands",
  "subtitle": "Solar share of electricity, %",
  "source": "Illustrative data",
  "data": [
    { "country": "Netherlands", "year": 2015, "share": 1.0 }, { "country": "Netherlands", "year": 2020, "share": 7.8 }, { "country": "Netherlands", "year": 2024, "share": 17.8 },
    { "country": "Spain", "year": 2015, "share": 5.0 }, { "country": "Spain", "year": 2020, "share": 7.9 }, { "country": "Spain", "year": 2024, "share": 20.7 },
    { "country": "Germany", "year": 2015, "share": 5.9 }, { "country": "Germany", "year": 2020, "share": 8.9 }, { "country": "Germany", "year": 2024, "share": 14.9 }
  ],
  "x": "year", "y": { "field": "share", "unit": "%" },
  "highlight": "Netherlands"
}
```

`facet` keys: `field`, `columns`, `sort` (`"desc"` by last value), `limit`, `height` (per panel).
Each panel draws one series: `y` names one field, and `series` can't be combined with `facet`.

## Warnings

`render` and `check` print findings with a code. Fix warnings; notes are judgment calls.

| Code | Level | Means |
|---|---|---|
| CT001 | warn | No title. |
| CT002 | warn/note | The title reads like a label ("Revenue by month"), not a finding. |
| CT003 | warn | Title longer than ~90 characters. |
| CT004 | note | No source. |
| CT005 | note | No subtitle (measure and unit). |
| CT006 | error | Dual axis requested. Not supported, on purpose. |
| CT007 | warn | A placeholder ("TODO") is still in the text. |
| CT102 | warn | More colored series than the palette can keep apart. |
| CT105 | warn | `highlight` matched nothing. |
| CT106 | warn | Several rows give a value for a mark that can show one; one row is used. |
| CT1xx | warn/note | Layout: labels dropped or shortened, parts folded into "Other", axis not at zero… |
| CT180 | warn | An annotation was left out: it is outside the axes, or its `type` is unknown. |
| CT181 | warn | Two annotations overlap. Move one with `dx` and `dy`. |
| CT2xx | warn | The chart does not fit its size: cramped plot, panels, cells or tiles; table rows left out. |
| CT203 | warn | The title, subtitle or a footer line was cut short with "…". |
| CT301 | warn | `percent` format on values that are already percentages. |
| CT304 | note | More than 25 categories. |
| CT305 | note | More than 5 lines and nothing highlighted. |
| CT307 | note | A pie with more than 3 slices. |
