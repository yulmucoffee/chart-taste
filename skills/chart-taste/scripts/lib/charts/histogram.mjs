// Histogram: the distribution of one numeric field. Round bin edges, bars that touch with a hairline
// surface gap, optional mean/median rules and a highlighted range.
import { g, text, line, bar as barPath } from '../svg.mjs';
import { measure } from '../text.mjs';
import { linear, niceDomain, tickStep } from '../scales.mjs';
import { axisSpec, formatter, standardLayout, tip, extent as valueExtent } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, drawContinuousAxisX, unitOnMax } from '../axes.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';

export function quantile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

// More bins than this are thinner than a pixel or two at any size, and too many to compute.
const MAX_BINS = 200;

export function binThresholds(values, { bins, binWidth, extent } = {}) {
  if (Array.isArray(bins)) return [...bins].map(Number).sort((a, b) => a - b);
  if (binWidth != null && !(binWidth > 0)) throw new SpecError(`"binWidth" must be a number above zero, got ${JSON.stringify(binWidth)}.`, 'e.g. "binWidth": 10, or leave it out to choose bins automatically.');
  const [min, max] = valueExtent(values);
  const lo = extent?.[0] ?? min, hi = extent?.[1] ?? max;
  let step = binWidth;
  if (!step) {
    let n = typeof bins === 'number' ? bins : null;
    if (!n) {
      const sorted = [...values].sort((a, b) => a - b);
      const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
      const fd = iqr > 0 ? Math.ceil((hi - lo) / (2 * iqr * Math.cbrt(values.length))) : 0;
      n = Math.max(6, Math.min(36, fd || Math.ceil(Math.log2(values.length) + 1)));
    }
    step = tickStep(lo, hi, n);
  }
  const start = Math.floor(lo / step + 1e-9) * step;
  let end = Math.ceil(hi / step - 1e-9) * step;
  if (end <= start) end = start + step;
  const n = Math.round((end - start) / step);
  if (!(n <= MAX_BINS)) {
    throw new SpecError(`${binWidth ? `"binWidth": ${binWidth}` : `"bins": ${bins}`} makes ${Number.isFinite(n) ? n.toLocaleString('en-US') : 'too many'} bins between ${lo} and ${hi}; a histogram draws at most ${MAX_BINS}.`,
      `Use a "binWidth" of at least ${+tickStep(lo, hi, MAX_BINS / 2).toPrecision(6)}, or set "bins" to a count such as 30.`);
  }
  const out = [];
  for (let k = 0; start + k * step <= end + step * 1e-9; k++) out.push(+(start + k * step).toPrecision(12));
  return out;
}

export function renderHistogram(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x ?? spec.value ?? spec.field);
  const field = xs.field != null
    ? resolveField(xs.field, columns, 'x')
    : (columns.find((c) => c.type === 'number' && !c.year) ?? columns.find((c) => c.type === 'number'))?.name;
  if (!field) throw new SpecError('A histogram needs a numeric column.', 'Set "x" to the numeric column to bin.');
  if (colInfo(columns, field).type !== 'number') throw new SpecError(`"${field}" is not numeric.`, 'A histogram bins numbers. For counts per category use a column or bar chart.');
  const values = rows.map((r) => r[field]).filter(Number.isFinite);
  if (values.length < 2) throw new SpecError('A histogram needs at least 2 numeric values.');
  const th = binThresholds(values, { bins: spec.bins, binWidth: spec.binWidth ?? spec.step, extent: xs.domain });
  const nb = th.length - 1;
  const counts = new Array(nb).fill(0);
  let outside = 0;
  for (const v of values) {
    if (v < th[0] || v > th[nb]) {
      outside++;
      continue;
    }
    let i = 0;
    while (i < nb - 1 && v >= th[i + 1]) i++;
    counts[i]++;
  }
  if (outside) ctx.warn('CT150', `${outside} value(s) fall outside the bins and are not shown.`, 'info');
  const total = values.length;
  const normalize = !!(spec.normalize || spec.percent);
  const yv = counts.map((c) => (normalize ? (c / total) * 100 : c));
  const ys0 = axisSpec(spec.y);
  const ys = normalize ? { suffix: '%', ...ys0 } : ys0;
  const yDom = niceDomain(0, Math.max(...yv, 1), 5);
  const yTicks = linear(yDom, [1, 0]).ticks(5);
  const yFmt = formatter(ctx, ys, null, { kind: 'tick', ticks: yTicks });
  const yLabels = yTickLabels(yTicks, yFmt, ys.unit);
  const xFmt = formatter(ctx, xs, field, { kind: 'tick', ticks: th });
  const xValFmt = formatter(ctx, xs, field, { kind: 'value' });
  const leftW = yAxisWidth(yLabels, ts);
  const xTitle = xs.label ?? xs.title ?? null;
  const bottom = 9 * ts.s + ts.tick * 1.3 + (xTitle ? ts.tick * 1.6 : 0);
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { left: leftW, right: 6 * ts.s, top: (spec.mean || spec.median) ? ts.small * 2.2 : 4 * ts.s, bottom },
    preferredPlotHeight: (w) => Math.min(w * 0.5, 380 * ts.s),
  });
  const xScale = linear([th[0], th[nb]], [plot.x, plot.x + plot.w]);
  const yScale = linear(yDom, [plot.y + plot.h, plot.y]);

  // highlight: [a, b] range of x values
  const hl = Array.isArray(spec.highlight) && spec.highlight.length === 2 && spec.highlight.every((v) => v == null || Number.isFinite(+v))
    ? [spec.highlight[0] == null ? -Infinity : +spec.highlight[0], spec.highlight[1] == null ? Infinity : +spec.highlight[1]] : null;
  const base = spec.color ? spec.color : theme.seq;
  const parts = [];
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind: 'linear', plot }, 'under'));
  parts.push(drawYAxis({ scale: yScale, ticks: yTicks, labels: yLabels, plot, theme, ts }));
  const gap = Math.max(1, 1.5 * ts.s);
  const bars = [];
  for (let i = 0; i < nb; i++) {
    if (!yv[i]) continue;
    const x0 = xScale(th[i]) + gap / 2, x1 = xScale(th[i + 1]) - gap / 2;
    const y = yScale(yv[i]);
    const mid = (th[i] + th[i + 1]) / 2;
    const inHl = hl && mid >= hl[0] && mid <= hl[1];
    const fill = hl ? (inHl ? theme.accent : theme.context) : base;
    const pct = ((counts[i] / total) * 100).toFixed(1);
    bars.push(barPath(x0, y, Math.max(0.5, x1 - x0), plot.y + plot.h - y, Math.min(2 * ts.s, (x1 - x0) / 3), 'up', { fill, ...tip(`${xValFmt(th[i])}–${xValFmt(th[i + 1])}: ${counts[i]} (${pct}%)`) }));
  }
  parts.push(g({ class: 'ct-marks' }, bars));

  // x ticks at bin edges, thinned until labels fit
  const minGap = 12 * ts.s;
  let ticksX = th;
  for (const k of [1, 2, 4, 5, 10, 20, 25, 50]) {
    const stepK = (th[1] - th[0]) * k;
    const cand = th.filter((t) => Math.abs(t / stepK - Math.round(t / stepK)) < 1e-6);
    if (cand.length < 2) continue;
    const ok = cand.every((t, i) => i === 0 || xScale(t) - xScale(cand[i - 1]) >= (measure(xFmt(t), ts.tick) + measure(xFmt(cand[i - 1]), ts.tick)) / 2 + minGap);
    ticksX = cand;
    if (ok) break;
  }
  if (Array.isArray(xs.ticks)) ticksX = xs.ticks;
  parts.push(drawContinuousAxisX({ scale: xScale, values: ticksX, lines: unitOnMax(ticksX, ticksX.map((t) => [xFmt(t)]), xs.unit ?? spec.unit), plot, theme, ts, frameLeft: frame.pad, frameRight: width - frame.pad }));
  if (xTitle) parts.push(text(plot.x + plot.w, plot.y + plot.h + 9 * ts.s + ts.tick * 2.5, xTitle + ' →', { fill: theme.ink2, fontSize: ts.tick, fontWeight: 600, textAnchor: 'end', class: 'ct-axis-title' }));

  // mean / median rules
  const sorted = [...values].sort((a, b) => a - b);
  const stats = { mean: values.reduce((a, b) => a + b, 0) / total, median: quantile(sorted, 0.5) };
  const rules = ['median', 'mean'].filter((k) => spec[k]).map((k) => ({ k, v: stats[k], label: `${typeof spec[k] === 'string' ? spec[k] : k === 'mean' ? 'Average' : 'Median'} ${xValFmt(stats[k])}` }));
  rules.sort((a, b) => a.v - b.v);
  rules.forEach((r, i) => {
    const x = xScale(r.v);
    const anchor = rules.length === 2 ? (i === 0 ? 'end' : 'start') : x > plot.x + plot.w * 0.8 ? 'end' : 'start';
    parts.push(line(x, plot.y - ts.small * 1.2, x, plot.y + plot.h, { stroke: theme.ink, strokeWidth: 1.25 * ts.s, strokeDasharray: `${3 * ts.s} ${3 * ts.s}`, class: 'ct-rule' }));
    parts.push(text(x + (anchor === 'start' ? 5 : -5) * ts.s, plot.y - ts.small * 0.75, r.label, { fill: theme.ink, fontSize: ts.small, fontWeight: 600, textAnchor: anchor, class: 'ct-num ct-rule-label', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3 * ts.s, strokeLinejoin: 'round' }));
  });
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind: 'linear', plot }, 'over'));

  ctx.table = { columns: ['Bin', normalize ? 'Share' : 'Count'], rows: counts.map((c, i) => [`${xValFmt(th[i])}–${xValFmt(th[i + 1])}`, normalize ? `${yv[i].toFixed(1)}%` : c]) };
  Object.assign(ctx.meta, { n: total, bins: nb, binWidth: th[1] - th[0], mean: stats.mean, median: stats.median });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const histogram = { name: 'histogram', render: renderHistogram };
