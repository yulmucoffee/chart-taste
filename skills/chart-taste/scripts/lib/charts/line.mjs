// Line chart (also area via options). Direct end labels instead of a legend, highlight + gray
// context, optional points, step curves, log scale, annotations.
import { g, path, circle, text, textLines, rect, linePath, areaPath, line as svgLine } from '../svg.mjs';
import { measure, wrap } from '../text.mjs';
import { linear, logScale, niceDomain, niceLogDomain, timeScale, point as pointScale } from '../scales.mjs';
import { axisSpec, inferX, xKindOf, shapeSeries, assignColors, formatter, formatX, standardLayout, tip, extent, specTime, checkLogAxis, runsOf } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, continuousXTicks, drawContinuousAxisX, xAxisHeight, drawBandAxisX } from '../axes.mjs';
import { dodge } from '../labels.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError } from '../data.mjs';

export function renderLine(ctx, opts = {}) {
  const { spec, theme, ts } = ctx;
  const area = opts.area || spec.type === 'area';
  const stacked = area && (spec.stack === true || spec.stack === 'stack' || spec.stack === 'normalize' || spec.stack === 'percent' || spec.stack === 'expand');
  const normalize = area && (spec.stack === 'normalize' || spec.stack === 'percent' || spec.stack === 'expand');
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  const xField = inferX(ctx, xs);
  let xKind = xKindOf(ctx, xs, xField);
  if (xKind === 'band') xKind = 'point';
  const { series, yFields, seriesField } = shapeSeries(ctx, { xField, xKind: xKind === 'point' ? 'band' : xKind, ys, seriesSpec: spec.series });
  if (!series.length) throw new SpecError('No data points to draw.');
  ctx.meta.series = series.map((s) => s.name);

  // point x domain (categorical x for lines)
  const pointDomain = xKind === 'point' ? [...new Set(series.flatMap((s) => s.values.map((v) => v.x)))] : null;

  // stacking
  if (stacked) {
    for (const s of series) {
      const v = s.values.find((q) => q.y != null && q.y < 0);
      if (v) throw new SpecError(`Stacked areas need values of zero or more; "${s.label}" has ${v.y}.`, 'Drop "stack" to draw lines, or use a stacked "column" chart, which stacks negative values below zero.');
    }
    const xsAll = [...new Set(series.flatMap((s) => s.values.map((v) => v.x)))].sort((a, b) => (xKind === 'point' ? 0 : a - b));
    const totals = new Map(xsAll.map((x) => [x, 0]));
    if (normalize) for (const s of series) for (const v of s.values) totals.set(v.x, totals.get(v.x) + Math.max(0, v.y ?? 0));
    const acc = new Map(xsAll.map((x) => [x, 0]));
    for (const s of series) {
      const map = new Map(s.values.map((v) => [v.x, v]));
      s.values = xsAll.map((x) => {
        const v = map.get(x);
        let y = Math.max(0, v?.y ?? 0);
        if (normalize) y = totals.get(x) ? y / totals.get(x) : 0;
        const y0 = acc.get(x);
        acc.set(x, y0 + y);
        return { x, y: y0 + y, y0, raw: v?.y ?? null, row: v?.row };
      });
    }
  }

  const colors = assignColors(series.map((s) => s.name), ctx);
  for (const s of series) Object.assign(s, colors.get(String(s.name)));

  // y domain
  const allY = series.flatMap((s) => s.values.flatMap((v) => (v.y0 != null ? [v.y, v.y0] : [v.y]))).filter((v) => v != null);
  if (!allY.length) throw new SpecError('All y values are empty.');
  const [allYMin, allYMax] = extent(allY);
  let yMin = ys.min ?? allYMin, yMax = ys.max ?? allYMax;
  for (const a of ctx.annotationsY || []) {
    yMin = Math.min(yMin, a);
    yMax = Math.max(yMax, a);
  }
  const log = ys.log || ys.scale === 'log';
  if (log) checkLogAxis(allY, ys, 'y');
  const wantZero = ys.zero ?? (area || (yMin >= 0 && yMin <= yMax * 0.4) || (yMax <= 0));
  if (!log && wantZero) {
    yMin = Math.min(0, yMin);
    yMax = Math.max(0, yMax);
  }
  let yDomain = log ? niceLogDomain(yMin, yMax) : niceDomain(yMin, yMax, ys.ticks && typeof ys.ticks === 'number' ? ys.ticks : 5);
  if (ys.min != null) yDomain[0] = ys.min;
  if (ys.max != null) yDomain[1] = ys.max;
  if (normalize) yDomain = [0, 1];

  const yTicksFor = (sc) => (Array.isArray(ys.ticks) ? ys.ticks : sc.ticks(typeof ys.ticks === 'number' ? ys.ticks : 5));
  const tmpScale = log ? logScale(yDomain, [1, 0]) : linear(yDomain, [1, 0]);
  const yTicks = yTicksFor(tmpScale);
  const yFmt = normalize ? formatter(ctx, { format: ys.format ?? 'percent' }, null, { kind: 'tick', ticks: yTicks.map((t) => t) }) : formatter(ctx, ys, yFields.length === 1 ? yFields[0] : null, { kind: 'tick', ticks: yTicks });
  const yLabels = yTickLabels(yTicks, yFmt, ys.unit);
  const valueFmt = normalize ? formatter(ctx, { format: 'percent' }, null, { kind: 'value' }) : formatter(ctx, ys, yFields.length === 1 ? yFields[0] : null, { kind: 'value' });

  // end labels
  const labelMode = spec.labels === false ? 'none' : spec.labels ?? (series.length === 1 ? 'value' : 'name');
  const lastPoint = (s) => [...s.values].reverse().find((v) => v.y != null);
  const endLabelText = (s) => {
    const lp = lastPoint(s);
    if (!lp) return '';
    const val = normalize ? valueFmt(lp.y - lp.y0) : valueFmt(stacked ? lp.y - lp.y0 : lp.y);
    if (labelMode === 'value') return val;
    if (labelMode === 'name+value' || labelMode === 'both') return `${s.label} ${val}`;
    return String(s.label);
  };
  const useEnd = labelMode !== 'none' && labelMode !== 'legend' && series.length <= 12;
  const endWeights = (s) => (s.role === 'highlight' ? 700 : s.role === 'context' ? 400 : 600);
  // a label wider than the margin allows wraps to a second line, then ends in "…"
  const endMax = ctx.size.width * 0.32;
  const endLines = new Map(useEnd ? series.map((s) => [s, wrap(endLabelText(s), endMax, ts.label, endWeights(s), 2)]) : []);
  const endWidth = useEnd ? Math.min(endMax, extent(series.map((s) => Math.max(0, ...endLines.get(s).map((l) => measure(l, ts.label, endWeights(s))))))[1]) + 12 * ts.s : 0;
  const legend = !useEnd && series.length > 1 && labelMode !== 'none' ? { items: series.filter((s) => s.role !== 'context').map((s) => ({ label: s.label, color: s.color })), swatch: area ? 'square' : 'line' } : null;

  // x scale + axis lines (measured with a provisional width)
  const xFmt = formatX(ctx, xs, xField, xKind);
  const allX = series.flatMap((s) => s.values.map((v) => v.x));
  const leftW = yAxisWidth(yLabels, ts);
  const provisional = standardLayout(ctx, { legend, margin: { left: leftW, right: endWidth, bottom: 40 * ts.s } });
  const [allXMin, allXMax] = xKind === 'point' ? [0, 1] : extent(allX);
  const lo = xs.min != null ? (xKind === 'time' ? specTime(xs.min, 'x.min') : xs.min) : allXMin;
  const hi = xs.max != null ? (xKind === 'time' ? specTime(xs.max, 'x.max') : xs.max) : allXMax;
  const makeX = (plot) => {
    if (xKind === 'point') return pointScale(pointDomain, [plot.x, plot.x + plot.w], { padding: 0.3 });
    return xKind === 'time' ? timeScale([lo, hi], [plot.x, plot.x + plot.w]) : linear([lo, hi === lo ? lo + 1 : hi], [plot.x, plot.x + plot.w]);
  };
  const tickInfo = (plot, xScale) =>
    xKind === 'point'
      ? { values: pointDomain, lines: pointDomain.map((d) => [String(d)]) }
      : continuousXTicks({ scale: xScale, kind: xKind === 'year' ? 'year' : xKind, fmt: xFmt, ts, locale: ctx.locale, explicit: Array.isArray(xs.ticks) ? xs.ticks : null, count: typeof xs.ticks === 'number' ? xs.ticks : 7, plotW: plot.w });
  const ti0 = tickInfo(provisional.plot, makeX(provisional.plot));
  const bottom = xAxisHeight(ti0.lines, ts);
  const { frame, plot, width, height } = standardLayout(ctx, {
    legend,
    margin: { left: leftW, right: endWidth, bottom, top: 6 * ts.s },
    preferredPlotHeight: (w) => Math.min(w * 0.56, 420 * ts.s),
  });
  const xScale = makeX(plot);
  const ti = xKind === 'point' ? ti0 : tickInfo(plot, xScale);
  const yScale = log ? logScale(yDomain, [plot.y + plot.h, plot.y]) : linear(yDomain, [plot.y + plot.h, plot.y]);
  const X = (v) => (xKind === 'point' ? xScale(v) : xScale(v));
  ctx.frameLeft = frame.pad;
  ctx.frameRight = width - frame.pad;

  const parts = [];
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind, plot }, 'under'));
  parts.push(drawYAxis({ scale: yScale, ticks: yTicks, labels: yLabels, plot, theme, ts, zero: !log }));
  if (xKind === 'point') {
    const lines = pointDomain.map((d) => [String(d)]);
    const fakeBand = Object.assign((v) => xScale(v), { center: (v) => xScale(v) });
    parts.push(drawBandAxisX({ scale: fakeBand, domain: pointDomain, lines, plot, theme, ts, every: Math.max(1, Math.ceil(pointDomain.length / Math.max(2, Math.floor(plot.w / (70 * ts.s))))) }));
  } else {
    parts.push(drawContinuousAxisX({ scale: xScale, values: ti.values, lines: ti.lines, plot, theme, ts, baseline: !(yDomain[0] <= 0 && yDomain[1] >= 0) || log, frameLeft: frame.pad, frameRight: width - frame.pad }));
  }

  // draw order: context, normal, highlight
  const order = [...series].sort((a, b) => ({ context: 0, normal: 1, highlight: 2 })[a.role] - ({ context: 0, normal: 1, highlight: 2 })[b.role]);
  const marks = [];
  const pts = (s) => s.values.map((v) => (v.y == null ? null : [X(v.x), yScale(v.y)]));
  if (area) {
    // areas first (stacked: draw in series order so lower layers sit under)
    for (const s of stacked ? series : order) {
      const fillOpacity = stacked ? (s.role === 'context' ? 0.5 : 0.88) : series.length === 1 ? 0.16 : 0.12;
      // a missing value breaks the area like it breaks the line
      for (const run of runsOf(s.values)) {
        const upper = run.map((v) => [X(v.x), yScale(v.y)]);
        const lower = run.map((v) => [X(v.x), yScale(stacked ? v.y0 : Math.max(yDomain[0], 0))]);
        marks.push(path(areaPath(upper, lower), { fill: s.color, fillOpacity, class: 'ct-area' }));
        if (stacked) marks.push(path(linePath(upper), { fill: 'none', stroke: theme.bg, strokeWidth: 1.25 * ts.s, strokeLinejoin: 'round' }));
      }
    }
  }
  if (!stacked) {
    for (const s of order) {
      const sw = s.role === 'highlight' ? ts.lineStrong : s.role === 'context' ? ts.lineContext : ts.line;
      const d = linePath(pts(s), { step: spec.curve === 'step' });
      // halo keeps crossings legible
      if (series.length > 1) marks.push(path(d, { fill: 'none', stroke: theme.bg, strokeWidth: sw + 2.5 * ts.s, strokeLinejoin: 'round', strokeLinecap: 'round', opacity: 0.9 }));
      marks.push(path(d, { fill: 'none', stroke: s.color, strokeWidth: sw, strokeLinejoin: 'round', strokeLinecap: 'round', strokeDasharray: s.dash || null, class: 'ct-line', 'data-series': s.name }));
      if (spec.points || (s.values.length <= 2 && s.values.length > 0)) {
        for (const v of s.values) if (v.y != null) marks.push(circle(X(v.x), yScale(v.y), ts.dot * 0.85, { fill: s.color, stroke: theme.bg, strokeWidth: 1.5 * ts.s }));
      }
    }
  }
  // end dots
  if (spec.endDots !== false && !stacked) {
    for (const s of order) {
      if (s.role === 'context') continue;
      const lp = lastPoint(s);
      if (lp) marks.push(circle(X(lp.x), yScale(lp.y), ts.dot, { fill: s.color, stroke: theme.bg, strokeWidth: 2 * ts.s, class: 'ct-enddot' }));
    }
  }
  parts.push(g({ class: 'ct-marks' }, marks));

  // end labels with dodging
  if (useEnd) {
    const lh = ts.label * 1.22;
    const items = series.map((s) => {
      const lp = lastPoint(s);
      const yv = lp ? (stacked ? (lp.y + lp.y0) / 2 : lp.y) : null;
      return { s, lp, y: yv == null ? plot.y : yScale(yv), h: lh * Math.max(1, endLines.get(s).length) };
    });
    const ys2 = dodge(items, { min: plot.y - ts.label * 0.5, max: plot.y + plot.h + ts.label * 0.5 });
    const labels = [];
    const anyMoved = items.some((it, i) => it.lp && Math.abs(ys2[i] - it.y) > lh * 0.45);
    items.forEach((it, i) => {
      if (!it.lp) return;
      const x0 = X(it.lp.x);
      const lx = plot.x + plot.w + (anyMoved ? 16 : 8) * ts.s;
      const moved = Math.abs(ys2[i] - it.y) > lh * 0.45;
      if (moved || x0 < plot.x + plot.w - 1) {
        const sx = x0 + ts.dot + 2 * ts.s;
        labels.push(path(`M${sx},${it.y}L${lx - 9 * ts.s},${it.y}L${lx - 3 * ts.s},${ys2[i]}`.replace(/(\d+\.\d{3,})/g, (m) => (+m).toFixed(2)), { fill: 'none', stroke: it.s.role === 'context' ? theme.context : theme.tick, strokeWidth: 1, strokeLinejoin: 'round' }));
      }
      const color = it.s.role === 'context' ? theme.contextInk : theme.labelInk(it.s.color);
      const attrs = { fill: color, fontSize: ts.label, fontWeight: endWeights(it.s), dominantBaseline: 'central', class: 'ct-endlabel ct-num' };
      const ls = endLines.get(it.s);
      labels.push(ls.length > 1 ? textLines(lx, ys2[i] - ((ls.length - 1) * lh) / 2, ls, lh, attrs) : text(lx, ys2[i], endLabelText(it.s), attrs));
    });
    parts.push(g({ class: 'ct-endlabels' }, labels));
  }

  // hover targets (one column per x)
  const xsUnique = [...new Set(series.flatMap((s) => s.values.map((v) => v.x)))];
  if (xKind !== 'point') xsUnique.sort((a, b) => a - b);
  const hover = [];
  const showX = (x) => (xKind === 'time' ? xFmt(x) : String(xKind === 'point' ? x : xFmt(x)));
  // each series' first point at an x, looked up once instead of a scan per x
  const at = new Map(series.map((s) => {
    const m = new Map();
    for (const q of s.values) if (!m.has(q.x)) m.set(q.x, q);
    return [s, m];
  }));
  xsUnique.forEach((x, i) => {
    const px = X(x);
    const prev = i > 0 ? X(xsUnique[i - 1]) : plot.x;
    const next = i < xsUnique.length - 1 ? X(xsUnique[i + 1]) : plot.x + plot.w;
    const x0 = i > 0 ? (prev + px) / 2 : plot.x, x1 = i < xsUnique.length - 1 ? (px + next) / 2 : plot.x + plot.w;
    const vals = series.filter((s) => s.role !== 'context' || series.length <= 4).map((s) => {
      const v = at.get(s).get(x);
      if (!v || v.y == null) return null;
      return `${s.label}: ${valueFmt(stacked ? (normalize ? v.y - v.y0 : v.y - v.y0) : v.y)}`;
    }).filter(Boolean);
    hover.push(rect(x0, plot.y, Math.max(1, x1 - x0), plot.h, { fill: 'transparent', class: 'ct-hit', 'data-x': px, ...tip(`${showX(x)}\n${vals.join('\n')}`) }));
  });
  parts.push(g({ class: 'ct-hover' }, hover));
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind, plot, yAt: (name, xv) => {
    const s = series.find((q) => String(q.name) === name || String(q.label) === name);
    if (!s) throw new SpecError(`Annotation series "${name}" not found.`, `Series: ${series.map((q) => q.name).join(', ')}`);
    const xv2 = xKind === 'time' ? specTime(xv, 'Annotation x') : xKind === 'point' ? String(xv) : Number(xv);
    const v = s.values.find((q) => q.x === xv2) || null;
    if (!v) throw new SpecError(`Annotation x ${JSON.stringify(xv)} not found in series "${name}".`);
    return v.y;
  } }, 'over'));

  // data table for accessibility
  ctx.table = {
    columns: [xField, ...series.map((s) => String(s.label))],
    rows: xsUnique.map((x) => [showX(x), ...series.map((s) => {
      const v = at.get(s).get(x);
      return v && v.y != null ? valueFmt(stacked ? v.y - v.y0 : v.y) : '';
    })]),
  };
  ctx.meta.xKind = xKind;
  ctx.meta.yDomain = yDomain;
  ctx.meta.endLabels = useEnd;
  ctx.meta.seriesCount = series.length;
  ctx.meta.colored = series.filter((s) => s.role !== 'context').length;
  void seriesField;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export default { name: 'line', render: (ctx) => renderLine(ctx) };
export const area = { name: 'area', render: (ctx) => renderLine(ctx, { area: true }) };
