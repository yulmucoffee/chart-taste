// Scatter and bubble charts: two measures, optional size and group, labeled points,
// highlight + gray, trend line, log axes.
import { g, circle, text, line, rect } from '../svg.mjs';
import { measure } from '../text.mjs';
import { linear, logScale, niceDomain, niceLogDomain, sqrtScale, timeScale } from '../scales.mjs';
import { axisSpec, assignColors, highlightSet, formatter, standardLayout, tip, extent, specTime, checkLogAxis, warnUnmatchedHighlight } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, continuousXTicks, drawContinuousAxisX, xAxisHeight, unitOnMax } from '../axes.mjs';
import { placePointLabels, nearestOnBox } from '../labels.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError, resolveField, column } from '../data.mjs';

const humanize = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/, (c) => c.toUpperCase());

export function renderScatter(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  const nums = columns.filter((c) => c.type === 'number' || c.type === 'date');
  const xField = xs.field != null ? resolveField(xs.field, columns, 'x') : nums[0]?.name;
  const yField = ys.field != null ? resolveField(ys.field, columns, 'y') : nums.find((c) => c.name !== xField)?.name;
  if (!xField || !yField) throw new SpecError('Scatter needs two numeric fields.', 'Set "x" and "y" to numeric columns.');
  const xCol = column(columns, xField);
  const isTime = xCol.type === 'date';
  const sizeRef = spec.r ?? spec.sizeField ?? spec.bubble ?? null;
  const sizeField = sizeRef ? resolveField(sizeRef, columns, 'r (bubble size)') : null;
  const labelField = spec.label ? resolveField(spec.label, columns, 'label') : columns.find((c) => c.type === 'string')?.name ?? null;
  const groupField = spec.series || spec.color ? resolveField(spec.series || spec.color, columns, 'series') : null;

  const pts = rows
    .map((r) => ({ x: r[xField], y: r[yField], size: sizeField ? r[sizeField] : null, label: labelField ? String(r[labelField] ?? '') : '', group: groupField ? String(r[groupField]) : null, row: r }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) throw new SpecError('No points with numeric x and y.');
  const hl = highlightSet(spec);
  const groups = groupField ? [...new Set(pts.map((p) => p.group))] : [];
  const colors = groupField ? assignColors(groups, ctx, { quiet: true }) : null;
  if (groups.length > 4 && !hl.size) ctx.warn('CT120', `${groups.length} color groups in a scatter plot. Any two dots can sit side by side, so more than 3-4 colors become hard to tell apart; highlight one group or facet.`);
  const anyHl = pts.some((p) => hl.has(p.label) || (p.group && hl.has(p.group)));
  if (!anyHl) warnUnmatchedHighlight(ctx, [...groups, ...pts.map((p) => p.label).filter(Boolean)]);
  for (const p of pts) {
    const isHl = hl.has(p.label) || (p.group != null && hl.has(p.group));
    p.role = anyHl ? (isHl ? 'highlight' : 'context') : 'normal';
    if (groupField) {
      const c = colors.get(p.group);
      p.color = p.role === 'context' && c.role !== 'highlight' ? theme.context : c.color;
      if (c.role === 'highlight') p.role = 'highlight';
    } else p.color = p.role === 'context' ? theme.context : p.role === 'highlight' ? theme.accent : theme.palette[0];
  }

  // scales
  const xLog = xs.log || xs.scale === 'log', yLog = ys.log || ys.scale === 'log';
  if (xLog) checkLogAxis(pts.map((p) => p.x), xs, 'x');
  if (yLog) checkLogAxis(pts.map((p) => p.y), ys, 'y');
  const [x0, x1] = extent(pts.map((p) => p.x));
  const [y0, y1] = extent(pts.map((p) => p.y));
  const xDom = xLog ? niceLogDomain(x0, x1) : isTime ? [x0, x1] : niceDomain(xs.zero ? Math.min(0, x0) : x0, x1, 5);
  const yDom = yLog ? niceLogDomain(y0, y1) : niceDomain(ys.zero ? Math.min(0, y0) : y0, y1, 5);
  if (xs.min != null) xDom[0] = isTime ? specTime(xs.min, 'x.min') : xs.min;
  if (xs.max != null) xDom[1] = isTime ? specTime(xs.max, 'x.max') : xs.max;
  if (ys.min != null) yDom[0] = ys.min;
  if (ys.max != null) yDom[1] = ys.max;
  const yTmp = yLog ? logScale(yDom, [1, 0]) : linear(yDom, [1, 0]);
  const yTicks = Array.isArray(ys.ticks) ? ys.ticks : yTmp.ticks(5);
  const yFmt = formatter(ctx, ys, yField, { kind: 'tick', ticks: yTicks });
  const yLabels = yTickLabels(yTicks, yFmt, ys.unit);
  const xValFmt = formatter(ctx, xs, xField, { kind: 'value' });
  const yValFmt = formatter(ctx, ys, yField, { kind: 'value' });
  const xTitle = xs.label ?? xs.title ?? humanize(xField);
  const yTitle = ys.label ?? ys.title ?? humanize(yField);

  const legend = groupField && groups.length > 1 && spec.legend !== false ? { items: groups.filter((gname) => colors.get(gname).role !== 'context').map((gname) => ({ label: gname, color: colors.get(gname).color })), swatch: 'dot' } : null;
  const leftW = yAxisWidth(yLabels, ts);
  const bottom = 9 * ts.s + ts.tick * 1.3 + 6 * ts.s + ts.tick * 1.2;
  const { frame, plot, width, height } = standardLayout(ctx, {
    legend,
    margin: { left: leftW, right: 10 * ts.s, top: ts.tick * 1.8, bottom },
    preferredPlotHeight: (w) => Math.min(w * 0.62, 460 * ts.s),
  });
  const xScale = xLog ? logScale(xDom, [plot.x, plot.x + plot.w]) : isTime ? timeScale(xDom, [plot.x, plot.x + plot.w]) : linear(xDom, [plot.x, plot.x + plot.w]);
  const yScale = yLog ? logScale(yDom, [plot.y + plot.h, plot.y]) : linear(yDom, [plot.y + plot.h, plot.y]);
  const rMax = (spec.maxRadius ?? (sizeField ? 26 : 5)) * ts.s;
  const sizes = sizeField ? pts.map((p) => p.size).filter(Number.isFinite) : [];
  const rScale = sizeField ? sqrtScale([0, Math.max(extent(sizes)[1], 1)], [0, rMax]) : null;
  for (const p of pts) {
    p.px = xScale(p.x);
    p.py = yScale(p.y);
    p.r = rScale ? Math.max(2.5 * ts.s, rScale(Math.max(0, p.size ?? 0))) : (spec.radius ?? 4.5) * ts.s;
  }
  ctx.frameLeft = frame.pad;
  ctx.frameRight = width - frame.pad;

  const parts = [];
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind: isTime ? 'time' : 'linear', plot }, 'under'));
  parts.push(drawYAxis({ scale: yScale, ticks: yTicks, labels: yLabels, plot, theme, ts, zero: !yLog }));
  // vertical gridlines + x labels
  const xFmtTick = formatter(ctx, xs, xField, { kind: 'tick', ticks: xLog ? [] : xScale.ticks ? xScale.ticks(6) : [] });
  const ti = continuousXTicks({ scale: xScale, kind: isTime ? 'time' : 'linear', fmt: xFmtTick, ts, locale: ctx.locale, explicit: Array.isArray(xs.ticks) ? xs.ticks : null, count: 6, plotW: plot.w });
  ti.lines = unitOnMax(ti.values, ti.lines, xs.unit);
  const vgrid = ti.values.map((v) => line(xScale(v), plot.y, xScale(v), plot.y + plot.h, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
  parts.push(g({ class: 'ct-grid-x' }, vgrid));
  parts.push(drawContinuousAxisX({ scale: xScale, values: ti.values, lines: ti.lines, plot, theme, ts, baseline: false, frameLeft: frame.pad, frameRight: width - frame.pad, tickMarks: false }));
  // axis titles
  parts.push(text(plot.x + plot.w, plot.y + plot.h + 9 * ts.s + ts.tick * 1.3 + 6 * ts.s + ts.tick * 0.9, xTitle + ' →', { fill: theme.ink2, fontSize: ts.tick, fontWeight: 600, textAnchor: 'end', class: 'ct-axis-title' }));
  parts.push(text(plot.x - leftW, plot.y - ts.tick * 1.0, '↑ ' + yTitle, { fill: theme.ink2, fontSize: ts.tick, fontWeight: 600, class: 'ct-axis-title' }));

  // trend line
  if (spec.trend) {
    const n = pts.length;
    const tx = (v) => (xLog ? Math.log10(v) : v), ty = (v) => (yLog ? Math.log10(v) : v);
    const mx = pts.reduce((a, p) => a + tx(p.x), 0) / n, my = pts.reduce((a, p) => a + ty(p.y), 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (const p of pts) {
      sxy += (tx(p.x) - mx) * (ty(p.y) - my);
      sxx += (tx(p.x) - mx) ** 2;
      syy += (ty(p.y) - my) ** 2;
    }
    const b = sxx ? sxy / sxx : 0, a = my - b * mx;
    const r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
    const inv = (v) => (yLog ? 10 ** v : v);
    const xa = xLog ? Math.log10(xDom[0]) : xDom[0], xb = xLog ? Math.log10(xDom[1]) : xDom[1];
    let ya = inv(a + b * xa), yb2 = inv(a + b * xb);
    const X = (v) => xScale(xLog ? 10 ** v : v);
    const clampY = (v) => Math.max(plot.y, Math.min(plot.y + plot.h, yScale(v)));
    parts.push(line(X(xa), clampY(ya), X(xb), clampY(yb2), { stroke: theme.ink2, strokeWidth: 1.5 * ts.s, strokeDasharray: `${5 * ts.s} ${4 * ts.s}`, class: 'ct-trend' }));
    ctx.meta.trend = { slope: b, intercept: a, r2 };
  }

  // points: big first
  const order = [...pts].sort((a, b) => ({ context: 0, normal: 1, highlight: 2 })[a.role] - ({ context: 0, normal: 1, highlight: 2 })[b.role] || b.r - a.r);
  const marks = order.map((p) => circle(p.px, p.py, p.r, {
    fill: p.color,
    fillOpacity: sizeField ? (p.role === 'context' ? 0.55 : 0.78) : p.role === 'context' ? 0.75 : 0.92,
    stroke: theme.bg,
    strokeWidth: (sizeField ? 1 : 1.25) * ts.s,
    class: 'ct-dot',
    ...tip(`${p.label ? p.label + '\n' : ''}${xTitle}: ${isTime ? new Date(p.x).toISOString().slice(0, 10) : xValFmt(p.x)}\n${yTitle}: ${yValFmt(p.y)}${sizeField ? `\n${humanize(sizeField)}: ${formatter(ctx, {}, sizeField, { kind: 'value' })(p.size)}` : ''}`),
  }));
  parts.push(g({ class: 'ct-marks' }, marks));

  // labels
  const mode = spec.labels ?? 'auto';
  if (labelField && mode !== false && mode !== 'none') {
    // With many points and nothing highlighted, label the notable ones: the extremes and the
    // points farthest from the crowd. Highlights or "labelPoints" replace this choice.
    const notable = new Set();
    if (mode === 'auto' && pts.length > 30 && !anyHl && !Array.isArray(spec.labelPoints)) {
      const named = pts.filter((p) => p.label);
      const med = (a) => [...a].sort((u, v) => u - v)[Math.floor(a.length / 2)];
      const cx = med(named.map((p) => p.px)), cy = med(named.map((p) => p.py));
      const by = (f) => [...named].sort((a, b) => f(b) - f(a))[0];
      const far = [...named].sort((a, b) => Math.hypot(b.px - cx, b.py - cy) - Math.hypot(a.px - cx, a.py - cy));
      for (const p of [by((q) => q.px), by((q) => -q.py), ...far]) {
        if (notable.size >= (spec.labelCount ?? 6)) break;
        if (p) notable.add(p);
      }
    }
    const want = pts.filter((p) => p.label && (mode === 'all' || p.role === 'highlight' || notable.has(p) || (mode === 'auto' && (pts.length <= 30 || (Array.isArray(spec.labelPoints) && spec.labelPoints.includes(p.label))))));
    const extra = Array.isArray(spec.labelPoints) ? pts.filter((p) => spec.labelPoints.map(String).includes(p.label)) : [];
    const list = [...new Set([...want, ...extra])];
    const placed = placePointLabels(
      list.map((p) => ({ ...p, x: p.px, y: p.py, w: measure(p.label, ts.label * 0.95, p.role === 'highlight' ? 700 : 500), h: ts.label * 1.1, priority: (p.role === 'highlight' ? 1000 : notable.has(p) ? 500 : 0) + p.r, important: p.role === 'highlight' })),
      { bounds: { x: frame.pad, y: plot.y - 4, w: width - frame.pad * 2, h: plot.h + 8 }, avoid: pts.map((p) => ({ x: p.px, y: p.py, r: p.r + 1, hard: p.role === 'highlight' })) },
    );
    const texts = [];
    let dropped = 0;
    for (const p of placed) {
      if (!p.placed) {
        dropped++;
        continue;
      }
      const tx = p.anchor === 'end' ? p.bx + p.w : p.anchor === 'middle' ? p.bx + p.w / 2 : p.bx;
      if (p.leader) {
        // a thin leader from the edge of the point to the label that had to move away
        const [ex, ey] = nearestOnBox(p.x, p.y, { x: p.bx - 2, y: p.by, w: p.w + 4, h: p.h });
        const dist = Math.hypot(ex - p.x, ey - p.y);
        if (dist > p.r + 3) {
          const ux = (ex - p.x) / dist, uy = (ey - p.y) / dist;
          texts.push(line(p.x + ux * (p.r + 1.5 * ts.s), p.y + uy * (p.r + 1.5 * ts.s), ex, ey, { stroke: p.role === 'highlight' ? theme.ink2 : theme.tick, strokeWidth: 0.9 * ts.s }));
        }
      }
      texts.push(text(tx, p.by + p.h / 2, p.label, { fill: p.role === 'context' ? theme.contextInk : theme.ink, fontSize: ts.label * 0.95, fontWeight: p.role === 'highlight' ? 700 : 500, textAnchor: p.anchor, dominantBaseline: 'central', class: 'ct-pointlabel', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3 * ts.s, strokeLinejoin: 'round' }));
    }
    if (dropped && list.some((p) => p.role === 'highlight' && !placed.find((q) => q.label === p.label && q.placed))) ctx.warn('CT121', `Some highlighted labels could not be placed without overlap (${dropped} dropped). Reduce highlighted points or enlarge the chart.`);
    parts.push(g({ class: 'ct-labels' }, texts));
  }
  parts.push(drawAnnotations(ctx, { xScale, yScale, xKind: isTime ? 'time' : 'linear', plot }, 'over'));
  ctx.table = {
    columns: [labelField, xField, yField, sizeField, groupField].filter(Boolean),
    rows: pts.map((p) => [labelField ? p.label : null, isTime ? new Date(p.x).toISOString().slice(0, 10) : xValFmt(p.x), yValFmt(p.y), sizeField ? p.size : null, groupField ? p.group : null].filter((v, i) => [labelField, xField, yField, sizeField, groupField][i])),
  };
  ctx.meta.points = pts.length;
  ctx.meta.groups = groups.length;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export default { name: 'scatter', render: renderScatter };
export const bubble = { name: 'bubble', render: renderScatter };
void rect;
