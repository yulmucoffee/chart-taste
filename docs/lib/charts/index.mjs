// Chart registry. Each chart: { name, render(ctx) -> { body, frame, plot, width, height }, noData? }.
import line, { area } from './line.mjs';
import { column, barChart } from './bar.mjs';
import scatter, { bubble } from './scatter.mjs';
import { dot, dumbbell, lollipop, range } from './dot.mjs';
import { slope, bump } from './slope.mjs';
import { histogram } from './histogram.mjs';
import { beeswarm, strip } from './swarm.mjs';
import { heatmap, calendar } from './heatmap.mjs';
import { donut, pie, waffle, parts, treemap } from './parts.mjs';
import { waterfall } from './waterfall.mjs';
import { kpi } from './kpi.mjs';
import { table } from './table.mjs';
import { pyramid } from './pyramid.mjs';

export const CHARTS = {
  line, area, column, bar: barChart, scatter, bubble, dot, dumbbell, lollipop, range, slope, bump,
  histogram, beeswarm, strip, heatmap, calendar, donut, pie, waffle, parts, treemap, waterfall, kpi, table, pyramid,
};

export const ALIASES = {
  'line-chart': 'line', linechart: 'line', timeseries: 'line', 'time-series': 'line',
  'area-chart': 'area', stackedarea: 'area', 'stacked-area': 'area',
  columns: 'column', 'column-chart': 'column', 'vertical-bar': 'column', vbar: 'column', 'stacked-column': 'column',
  bars: 'bar', 'bar-chart': 'bar', 'horizontal-bar': 'bar', hbar: 'bar', 'stacked-bar': 'bar',
  'scatter-plot': 'scatter', scatterplot: 'scatter', points: 'scatter', 'bubble-chart': 'bubble',
  'dot-plot': 'dot', dotplot: 'dot', cleveland: 'dot',
  'dumbbell-chart': 'dumbbell', 'before-after': 'dumbbell', 'connected-dot': 'dumbbell',
  'lollipop-chart': 'lollipop', 'range-plot': 'range', 'min-max': 'range', 'floating-bar': 'range',
  'slope-chart': 'slope', slopegraph: 'slope', 'slope-graph': 'slope',
  'bump-chart': 'bump', ranking: 'bump', rank: 'bump',
  hist: 'histogram', distribution: 'histogram',
  swarm: 'beeswarm', 'bee-swarm': 'beeswarm', 'strip-plot': 'strip', stripplot: 'strip', jitter: 'strip',
  'heat-map': 'heatmap', matrix: 'heatmap', 'calendar-heatmap': 'calendar', contributions: 'calendar',
  doughnut: 'donut', ring: 'donut', 'pie-chart': 'pie',
  'waffle-chart': 'waffle', 'unit-chart': 'waffle', 'part-to-whole': 'parts', 'segmented-bar': 'parts', 'stacked-100': 'parts', composition: 'parts',
  'tree-map': 'treemap', 'bridge': 'waterfall', 'waterfall-chart': 'waterfall',
  stat: 'kpi', stats: 'kpi', 'big-number': 'kpi', scorecard: 'kpi', metrics: 'kpi', tiles: 'kpi',
  'data-table': 'table', grid: 'table',
  'population-pyramid': 'pyramid', butterfly: 'pyramid', tornado: 'pyramid', 'back-to-back': 'pyramid',
  'small-multiples': 'line', sparklines: 'line',
};
