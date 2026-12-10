// The chart catalog: what each type is for, the data shape it wants, and a minimal working spec.
// Used by `chart-taste types`, `chart-taste example <type>`, data inspection and the docs.

const years = [2019, 2020, 2021, 2022, 2023, 2024];

export const CATALOG = [
  {
    type: 'line', job: 'change over time',
    use: 'A trend over time for one to a few series. Highlight the one that matters; the rest go gray.',
    shape: 'x: date or year; y: number; optional series (long) or y: [columns] (wide)',
    example: {
      type: 'line', title: 'Solar overtook wind for the first time',
      subtitle: 'World electricity generation, terawatt-hours',
      data: years.map((year, i) => ({ year, Solar: [700, 850, 1030, 1290, 1640, 2130][i], Wind: [1420, 1590, 1850, 2100, 2330, 2500][i] })),
      x: 'year', y: ['Solar', 'Wind'], highlight: 'Solar', source: 'Illustrative data',
    },
  },
  {
    type: 'area', job: 'change over time (volume or composition)',
    use: 'A total over time, or how a total splits into parts over time ("stack": true or "normalize").',
    shape: 'like line; series stack in data order',
    example: {
      type: 'area', title: 'Renewables grew while the total barely moved', subtitle: 'Electricity generation, TWh',
      data: years.flatMap((year, i) => [{ year, source: 'Fossil', twh: [800, 780, 790, 760, 740, 700][i] }, { year, source: 'Renewable', twh: [200, 240, 270, 320, 380, 450][i] }]),
      x: 'year', y: 'twh', series: 'source', stack: true, source: 'Illustrative data',
    },
  },
  {
    type: 'column', job: 'magnitude by period or few categories',
    use: 'Values for periods (months, years) or up to ~12 categories. Values print on the bars.',
    shape: 'x: category or period; y: number; optional series + stack',
    example: {
      type: 'column', title: 'Sales peaked in the fourth quarter', subtitle: 'Units sold, thousands',
      data: [{ q: 'Q1', units: 42 }, { q: 'Q2', units: 48 }, { q: 'Q3', units: 51 }, { q: 'Q4', units: 67 }],
      x: 'q', y: 'units', highlight: 'Q4', source: 'Illustrative data',
    },
  },
  {
    type: 'bar', job: 'ranking / comparing categories',
    use: 'Comparing named categories, sorted, with long labels. The default for "which is biggest".',
    shape: 'category (string) + value (number); optional series for grouped/stacked',
    example: {
      type: 'bar', title: 'Python is the most used language', subtitle: 'Share of respondents, %',
      data: [{ language: 'Python', share: 51 }, { language: 'JavaScript', share: 46 }, { language: 'TypeScript', share: 38 }, { language: 'Java', share: 30 }, { language: 'Rust', share: 14 }],
      x: 'share', y: 'language', highlight: 'Python', source: 'Illustrative data',
    },
  },
  {
    type: 'dot', job: 'comparing categories when zero is not meaningful',
    use: 'Values on a common scale where bars would waste space (life expectancy, scores).',
    shape: 'category + value; optional series for 2-3 dots per row',
    example: {
      type: 'dot', title: 'Japan lives longest', subtitle: 'Life expectancy at birth, years',
      data: [{ country: 'Japan', years: 84.5 }, { country: 'Korea', years: 83.6 }, { country: 'France', years: 82.3 }, { country: 'US', years: 77.4 }],
      x: 'years', y: 'country', highlight: 'Japan', source: 'Illustrative data',
    },
  },
  {
    type: 'dumbbell', job: 'before / after per category',
    use: 'Change between two moments for many categories. Shows direction and size at once.',
    shape: 'category + two numeric columns ("from" and "to"), or long data with exactly two periods',
    example: {
      type: 'dumbbell', title: 'Every country cut emissions except one', subtitle: 'CO₂ per person, tonnes',
      data: [{ country: 'US', y2005: 19.6, y2024: 14.3 }, { country: 'Germany', y2005: 10.4, y2024: 6.9 }, { country: 'China', y2005: 4.5, y2024: 8.9 }],
      y: 'country', from: 'y2005', to: 'y2024', seriesLabels: { y2005: '2005', y2024: '2024' }, highlight: 'China', source: 'Illustrative data',
    },
  },
  {
    type: 'lollipop', job: 'ranking, lighter than bars',
    use: 'A sorted ranking with many rows, where heavy bars would dominate.',
    shape: 'category + value',
    example: {
      type: 'lollipop', title: 'Three teams shipped most of the fixes', subtitle: 'Bugs fixed in March',
      data: [{ team: 'Core', bugs: 41 }, { team: 'Web', bugs: 35 }, { team: 'API', bugs: 30 }, { team: 'Mobile', bugs: 12 }, { team: 'Data', bugs: 7 }],
      x: 'bugs', y: 'team', source: 'Illustrative data',
    },
  },
  {
    type: 'range', job: 'spread per category',
    use: 'Low-high ranges (min/max, forecast intervals, salary bands) with an optional middle mark.',
    shape: 'category + low + high (+ mid)',
    example: {
      type: 'range', title: 'Senior pay varies the most', subtitle: 'Salary range, thousands of dollars',
      data: [{ level: 'Junior', low: 60, high: 85, mid: 72 }, { level: 'Mid', low: 80, high: 120, mid: 98 }, { level: 'Senior', low: 110, high: 190, mid: 140 }],
      y: 'level', low: 'low', high: 'high', mid: 'mid', source: 'Illustrative data',
    },
  },
  {
    type: 'slope', job: 'change between two points in time, for ranking shifts',
    use: 'Who rose and who fell between two dates. Best with 3-15 items.',
    shape: 'category + two numeric columns, or long data with two periods',
    example: {
      type: 'slope', title: 'Spain leapfrogged Germany', subtitle: 'Solar share of electricity, %',
      data: [{ country: 'Spain', a: 5, b: 20.7 }, { country: 'Germany', a: 6, b: 14.9 }, { country: 'Japan', a: 3.4, b: 9.5 }],
      y: ['a', 'b'], category: 'country', seriesLabels: { a: '2015', b: '2024' }, highlight: 'Spain', source: 'Illustrative data',
    },
  },
  {
    type: 'bump', job: 'rank over time',
    use: 'How rankings change over several periods. Values are ranked per period automatically.',
    shape: 'x: period; series: name; y: value (or rank)',
    example: {
      type: 'bump', title: 'Rust climbed to third', subtitle: 'Rank by new repositories',
      data: [2022, 2023, 2024].flatMap((year, i) => [{ year, lang: 'Python', n: [90, 95, 99][i] }, { year, lang: 'Go', n: [50, 52, 55][i] }, { year, lang: 'Rust', n: [30, 51, 60][i] }]),
      x: 'year', series: 'lang', y: 'n', highlight: 'Rust', source: 'Illustrative data',
    },
  },
  {
    type: 'scatter', job: 'relationship between two measures',
    use: 'Correlation, clusters and outliers. Label the points that matter; add "trend": true for a fit line.',
    shape: 'x: number; y: number; optional label, series (color), r (bubble size)',
    example: {
      type: 'scatter', title: 'Richer countries emit more', subtitle: 'GDP per person vs CO₂ per person',
      data: [{ c: 'A', gdp: 2, co2: 0.5 }, { c: 'B', gdp: 10, co2: 3 }, { c: 'C', gdp: 30, co2: 8 }, { c: 'D', gdp: 55, co2: 15 }, { c: 'E', gdp: 40, co2: 5 }],
      x: { field: 'gdp', label: 'GDP per person ($K)' }, y: { field: 'co2', label: 'CO₂ (t)' }, label: 'c', highlight: 'E', source: 'Illustrative data',
    },
  },
  {
    type: 'histogram', job: 'distribution of one measure',
    use: 'How values are spread: skew, peaks, outliers. Add "median": true.',
    shape: 'one numeric column (one row per observation)',
    example: {
      type: 'histogram', title: 'Most requests finish in under 200 ms', subtitle: 'Response time, ms',
      data: [120, 95, 180, 210, 160, 140, 130, 450, 170, 150, 110, 190, 230, 125, 145, 165, 175, 98, 105, 320].map((ms) => ({ ms })),
      x: 'ms', median: true, source: 'Illustrative data',
    },
  },
  {
    type: 'beeswarm', job: 'distribution with identity',
    use: 'Every item as a dot along one axis (countries, people), optionally in rows by group. Highlight a few.',
    shape: 'value (number) + label; optional group (rows) or color field',
    example: {
      type: 'beeswarm', title: 'Two teams ship much faster than the rest', subtitle: 'Median days from PR to merge',
      data: [['Core', 1.2], ['Web', 0.8], ['API', 2.5], ['Mobile', 4.1], ['Data', 3.3], ['Infra', 2.9], ['Docs', 1.9], ['ML', 5.2]].map(([team, days]) => ({ team, days })),
      x: 'days', label: 'team', highlight: ['Core', 'Web'], source: 'Illustrative data',
    },
  },
  {
    type: 'heatmap', job: 'two categories × a value',
    use: 'Patterns across a grid (country × year, weekday × hour). Classed colors with round thresholds.',
    shape: 'x + y + value (long), or one row per y with numeric columns (wide)',
    example: {
      type: 'heatmap', title: 'Traffic peaks on weekday mornings', subtitle: 'Visits, thousands',
      data: ['Mon', 'Tue', 'Wed'].flatMap((day, i) => ['9am', '12pm', '3pm', '6pm'].map((hour, j) => ({ day, hour, visits: [12, 8, 7, 5][j] + i }))),
      x: 'hour', y: 'day', value: 'visits', source: 'Illustrative data',
    },
  },
  {
    type: 'calendar', job: 'daily activity over a year',
    use: 'A contributions-style grid of days. Zero days stay neutral.',
    shape: 'date (daily) + value',
    example: {
      type: 'calendar', title: 'Activity picked up in spring', subtitle: 'Commits per day',
      data: Array.from({ length: 120 }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), commits: (i * 7) % 11 > 6 ? 0 : ((i * 13) % 9) + Math.floor(i / 20) })),
      x: 'date', value: 'commits', source: 'Illustrative data',
    },
  },
  {
    type: 'donut', job: 'part-to-whole, few parts',
    use: 'Two to five parts of one whole, with the headline share in the center. Prefer bar for comparing parts.',
    shape: 'category + value (non-negative)',
    example: {
      type: 'donut', title: 'Mobile is now most of the traffic', subtitle: 'Share of visits',
      data: [{ device: 'Mobile', visits: 62 }, { device: 'Desktop', visits: 33 }, { device: 'Tablet', visits: 5 }],
      x: 'device', y: 'visits', highlight: 'Mobile', source: 'Illustrative data',
    },
  },
  {
    type: 'waffle', job: 'part-to-whole as countable units',
    use: '"7 in 10" stories. One 10×10 grid of parts, or "mode": "percent" for one grid per row.',
    shape: 'category + value; percent mode: category + percent (0-100)',
    example: {
      type: 'waffle', mode: 'percent', title: 'Seven in ten developers use AI tools daily', subtitle: 'Share of respondents, %',
      data: [{ group: 'Daily', share: 70 }, { group: 'Weekly', share: 18 }, { group: 'Never', share: 12 }],
      x: 'group', y: 'share', highlight: 'Daily', source: 'Illustrative data',
    },
  },
  {
    type: 'parts', job: 'part-to-whole in one bar',
    use: 'A single 100% bar with labeled segments. Compact; good for 2-7 parts in a set order.',
    shape: 'category + value',
    example: {
      type: 'parts', title: 'Fossil fuels still make most of the power', subtitle: 'Electricity generation by source',
      data: [{ s: 'Fossil', twh: 60 }, { s: 'Nuclear', twh: 9 }, { s: 'Hydro', twh: 14 }, { s: 'Wind & solar', twh: 17 }],
      x: 's', y: 'twh', sort: 'none', highlight: 'Wind & solar', source: 'Illustrative data',
    },
  },
  {
    type: 'treemap', job: 'part-to-whole with many parts',
    use: 'Sizes of many parts (budgets, disk usage, market share), optionally grouped.',
    shape: 'category + value; optional group',
    example: {
      type: 'treemap', title: 'Three folders take half the disk', subtitle: 'Size, GB',
      data: [{ dir: 'node_modules', gb: 12 }, { dir: 'videos', gb: 9 }, { dir: 'photos', gb: 7 }, { dir: 'docs', gb: 3 }, { dir: 'code', gb: 2 }, { dir: 'other', gb: 6 }],
      x: 'dir', y: 'gb', highlight: 'node_modules', source: 'Illustrative data',
    },
  },
  {
    type: 'waterfall', job: 'how a total changed, step by step',
    use: 'Start total → increases and decreases → end total (P&L bridges, budget changes).',
    shape: 'step + value; first row is the starting total; "total": "End" adds the computed end',
    example: {
      type: 'waterfall', title: 'Price increases covered the cost of new hires', subtitle: 'Profit bridge, $K',
      data: [{ step: '2025', v: 500 }, { step: 'Price', v: 120 }, { step: 'Volume', v: 40 }, { step: 'Hiring', v: -110 }, { step: 'Cloud', v: -30 }],
      x: 'step', y: 'v', total: '2026', source: 'Illustrative data',
    },
  },
  {
    type: 'pyramid', job: 'two groups back to back',
    use: 'Population pyramids, or any two-group comparison across the same categories.',
    shape: 'category + left value + right value (or a series column with exactly two groups)',
    example: {
      type: 'pyramid', title: 'Women outnumber men after 70', subtitle: 'Population, millions',
      data: [{ age: '80+', men: 0.9, women: 1.6 }, { age: '60-79', men: 4.1, women: 4.6 }, { age: '40-59', men: 6.2, women: 6.1 }, { age: '20-39', men: 5.9, women: 5.6 }, { age: '0-19', men: 4.8, women: 4.5 }],
      category: 'age', left: 'men', right: 'women', seriesLabels: { men: 'Men', women: 'Women' }, source: 'Illustrative data',
    },
  },
  {
    type: 'kpi', job: 'the number is the story',
    use: 'One to eight headline numbers with change and an optional sparkline. Not a chart: a stat row.',
    shape: '"items": [{ label, value, previous | delta, spark: [..] }]',
    example: {
      type: 'kpi', title: 'Revenue grew while churn fell', subtitle: 'March 2026 vs February',
      items: [
        { label: 'Revenue', value: 1.24e6, prefix: '$', previous: 1.1e6, deltaLabel: 'vs Feb', spark: [0.8, 0.9, 0.95, 1.0, 1.1, 1.24] },
        { label: 'Active users', value: 48200, format: 'integer', previous: 45100, deltaLabel: 'vs Feb' },
        { label: 'Churn', value: 2.1, suffix: '%', delta: -0.4, deltaFormat: 'points', good: 'down' },
      ],
      source: 'Illustrative data',
    },
  },
  {
    type: 'table', job: 'exact values, many measures',
    use: 'When readers look things up. Right-aligned numbers, inline bars ("bar": true), heat cells, sparklines.',
    shape: 'rows; columns picked with "columns"',
    example: {
      type: 'table', title: 'Spain leads on solar, Germany on volume', subtitle: 'Solar electricity, 2024',
      data: [{ country: 'Spain', share: 20.7, twh: 58.3 }, { country: 'Germany', share: 14.9, twh: 74.1 }, { country: 'Japan', share: 9.5, twh: 96.5 }],
      columns: ['country', { field: 'share', label: 'Share, %', bar: true }, { field: 'twh', label: 'TWh' }], highlight: 'Spain', source: 'Illustrative data',
    },
  },
];

// Small multiples are a mode of line/area/column, documented separately.
export const FACET_EXAMPLE = {
  type: 'line', facet: 'country', title: 'Every country rose, Spain fastest', subtitle: 'Solar share of electricity, %',
  data: ['Spain', 'Germany', 'Japan', 'Korea'].flatMap((country, k) => years.map((year, i) => ({ country, year, share: +(1 + i * [3.1, 1.6, 1.1, 0.8][k] + k * 0.3).toFixed(1) }))),
  x: 'year', y: 'share', highlight: 'Spain', source: 'Illustrative data',
};

export function catalogEntry(type) {
  return CATALOG.find((c) => c.type === type) ?? null;
}
