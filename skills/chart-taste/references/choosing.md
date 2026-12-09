# Choosing the form

Pick the chart by the job the reader needs done, not by the shape of the data or for variety.
Ask: *what comparison does the title ask the reader to make?* That comparison picks the form.

## First: is it a chart at all?

| Situation | Better than a chart |
|---|---|
| One number, or two to compare | A sentence ("Solar grew 30% to 2,779 TWh") or a `kpi` tile. |
| Three to five numbers with no trend | A short table, or `kpi` tiles. |
| People will look up exact values | A `table` (with inline bars if ranking matters). |
| The data is too thin to show a pattern | Say so in text. Don't chart three points as a "trend". |

## The job, then the form

### Change over time

| The point | Form | Notes |
|---|---|---|
| One to four series trending | `line` | The default. Highlight the series in the title. |
| Five or more series | `line` with 1–3 highlighted, or small multiples (`facet`) | Never eight colored lines. |
| Values per period that should be read individually | `column` | Monthly sales, yearly counts. ≤ ~24 bars. |
| A total and how its parts changed | `area` with `"stack": true` | Only the bottom layer is easy to read; put the main part there. |
| Shares of a total over time | `area` with `"stack": "normalize"`, or `line` of shares | Lines are easier to compare than stacked layers. |
| Daily data over a year | `calendar` | Weekly rhythms and streaks show up. |
| Before vs after, many items | `slope` (two moments) or `dumbbell` | Two time points don't need a line chart. |
| Rank changes | `bump` | Only when rank itself is the story. |

### Comparing categories

| The point | Form | Notes |
|---|---|---|
| Which is biggest, ranked | `bar`, sorted | The most reliable chart there is. Horizontal so labels read. |
| Few categories with a natural order (quarters, age bands) | `column` | Keep the natural order; don't sort. |
| Values where zero is meaningless (scores, life expectancy) | `dot` | Bars would exaggerate small differences only if truncated; dots don't need zero. |
| Two values per category | `dumbbell` (gap or change) or grouped `bar` (two series) | Dumbbells show the difference itself. |
| Two groups mirrored | `pyramid` | Population by age and sex; survey answers by party. |
| Many categories, exact values | `table` with `bar` cells | Past ~15 rows a chart stops being glanceable. |

### Part of a whole

| The point | Form | Notes |
|---|---|---|
| One part's share ("a fifth") | `donut` with one part highlighted, or `waffle` | The center states the share. |
| Two to five parts | `parts` (one 100% bar) or `donut` | Sorted, largest first. |
| Shares people should count ("3 in 10") | `waffle` | Squares are countable; angles are not. |
| Many parts, maybe nested | `treemap` | Labels fit only in the larger boxes. |
| Parts across several groups | stacked `bar` with `"stack": "normalize"` | One bar per group, parts in the same order. |
| How a total got from A to B | `waterfall` | Increases and decreases, start and end totals. |

Pies: two or three slices at most. Never 3D, never exploded.

### Distribution

| The point | Form | Notes |
|---|---|---|
| The shape: skew, peaks, spread | `histogram` | Mark the median when it matters. |
| Every item visible and nameable | `beeswarm` | Countries, players, products; label the few the story is about. |
| Spread per group | `beeswarm` or `strip` with rows | With medians (`"median": true`). |
| A range per item (min to max, low to high) | `range` | Temperature ranges, salary bands. |

### Relationship

| The point | Form | Notes |
|---|---|---|
| Does A go with B | `scatter` | Label the outliers and the points in the title. Use `log` for wealth, population. |
| And a third measure | `bubble` | Size is read poorly: only for rough magnitude (population). |
| Two measures over time | Two `line` charts or indexed lines | Never a dual axis. |

### Patterns

| The point | Form |
|---|---|
| Rows × columns (country × year, hour × weekday) | `heatmap`, rows sorted by mean |
| Values per day | `calendar` |

## Too much data

- **Too many series**: highlight the 1–3 in the title; the rest go gray. Or small multiples.
- **Too many categories**: top 10–15 (`"limit": 12`) and say so in a note ("Top 12 of 54").
- **Too many points to label**: label only highlighted and extreme points (automatic).
- **Too long a period**: start where the story starts, and say so in the subtitle.

## Common mismatches

| They asked for | They probably need |
|---|---|
| A pie with 8 slices | A sorted `bar`. |
| A line chart of categories (no time) | A `bar` or `dot`. |
| A bar chart of a time series with 200 points | A `line`. |
| Stacked bars to compare the middle segments | Grouped bars or small multiples. |
| Two y axes | Two charts side by side, or both series indexed to 100. |
| A "dashboard" of 12 charts | Two or three charts that answer the question, plus `kpi` tiles. |
