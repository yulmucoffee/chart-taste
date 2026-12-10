// Small multiples: one panel per value of a facet field with shared scales. In line panels every
// other panel's line sits behind in gray, so each panel is read against the whole field.
import { g, text, line, path, linePath, areaPath, circle, bar as barPath } from '../svg.mjs';
import { measure, truncate } from '../text.mjs';
import { linear, niceDomain, band, timeScale } from '../scales.mjs';
import { axisSpec, xKindOf, xValue, formatter, formatX, periodFormatter, standardLayout, tip, highlightSet, extent, orderBy, warnUnmatchedHighlight, runsOf } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth } from '../axes.mjs';
import { mix } from '../color.mjs';
import { formatDate, datePatterns } from '../format.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';

export const FACETABLE = new Set(['line', 'area', 'column']);

export function renderFacets(ctx, type) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const fs = typeof spec.facet === 'string' ? { field: spec.facet } : { ...spec.facet };
  const facetField = resolveField(fs.field, columns, 'facet');
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  const xField = xs.field != null
    ? resolveField(xs.field, columns, 'x')
    : (columns.find((c) => c.type === 'date' && c.name !== facetField) || columns.find((c) => c.year && c.name !== facetField) || columns.find((c) => c.type === 'string' && c.name !== facetField))?.name;
  if (!xField) throw new SpecError('Small multiples need an x field.', 'Set "x".');
  let xKind = xKindOf(ctx, xs, xField);
  if (type === 'column') xKind = 'band';
  // one line or one set of columns per panel: a second series or y field has no place to go
  if (Array.isArray(ys.field) && ys.field.length > 1) throw new SpecError(`Small multiples show one y field per panel; "y" lists ${ys.field.length}.`, 'Set "y" to one field, or reshape the data so one column names the measure and facet by that column.');
  const seriesRef = spec.series && typeof spec.series === 'object' ? spec.series.field : spec.series;
  if (seriesRef != null && resolveField(seriesRef, columns, 'series') !== facetField) {
    throw new SpecError('Small multiples draw one series per panel, so "series" cannot be used with "facet".', `Facet by the series field instead ("facet": "${seriesRef}"), filter the data to one series, or drop "facet" to draw every series in one chart.`);
  }
  const yRef = Array.isArray(ys.field) ? ys.field[0] : ys.field;
  const yField = yRef != null ? resolveField(yRef, columns, 'y') : columns.find((c) => c.type === 'number' && !c.year && c.name !== xField && c.name !== facetField)?.name;
  if (!yField) throw new SpecError('Small multiples need a numeric y field.', 'Set "y".');
  let facets = [...new Set(rows.map((r) => String(r[facetField])))];
  const data = new Map(facets.map((f) => [f, []]));
  const xc = colInfo(columns, xField);
  for (const r of rows) {
    const x = xKind === 'band' ? (xc.type === 'date' || xc.type === 'number' ? r[xField] : String(r[xField])) : xValue(r, xField, xKind);
    if (xKind !== 'band' && !Number.isFinite(x)) continue;
    const y = r[yField];
    data.get(String(r[facetField])).push({ x, y: Number.isFinite(y) ? y : null });
  }
  for (const v of data.values()) if (xKind !== 'band' || typeof v[0]?.x === 'number') v.sort((a, b) => a.x - b.x);
  const lastVal = (f) => [...data.get(f)].reverse().find((p) => p.y != null)?.y ?? -Infinity;
  const sort = fs.sort ?? spec.sort;
  if (sort === 'desc' || sort === 'asc') facets.sort((a, b) => (sort === 'desc' ? lastVal(b) - lastVal(a) : lastVal(a) - lastVal(b)));
  else if (Array.isArray(sort)) orderBy(facets, sort);
  if (fs.limit) facets = facets.slice(0, fs.limit);
  warnUnmatchedHighlight(ctx, facets);
  const n = facets.length;
  if (n > 36) ctx.warn('CT170', `${n} panels is a lot; consider "limit" in "facet".`);
  const allY = facets.flatMap((f) => data.get(f).map((p) => p.y)).filter(Number.isFinite);
  if (!allY.length) throw new SpecError(`No numeric values in "${yField}".`);
  const [yMin, yMax] = extent(allY);
  const zero = ys.zero ?? (type !== 'line' || (yMin >= 0 && yMin <= yMax * 0.4) || yMax <= 0);
  const yDom = niceDomain(zero ? Math.min(0, yMin) : yMin, zero ? Math.max(0, yMax) : yMax, 3);
  if (ys.min != null) yDom[0] = ys.min;
  if (ys.max != null) yDom[1] = ys.max;
  const yTicks = linear(yDom, [1, 0]).ticks(3);
  const yFmt = formatter(ctx, ys, yField, { kind: 'tick', ticks: yTicks });
  const yLabels = yTickLabels(yTicks, yFmt, ys.unit);
  const valFmt = formatter(ctx, ys, yField, { kind: 'value' });

  // x domain
  let xDom, bandDom, xLabelOf;
  if (xKind === 'band') {
    const seen = [];
    for (const f of facets) for (const p of data.get(f)) if (!seen.some((s) => String(s) === String(p.x))) seen.push(p.x);
    if (typeof seen[0] === 'number') seen.sort((a, b) => a - b);
    bandDom = seen.map(String);
    xLabelOf = xc.type === 'date' ? ((pf) => (v) => pf(+v))(periodFormatter(ctx, seen)) : (v) => String(v);
  } else {
    const allX = facets.flatMap((f) => data.get(f).map((p) => p.x));
    xDom = extent(allX);
    xLabelOf = xKind === 'time' ? (v) => formatDate(v, xs.format ?? (xDom[1] - xDom[0] > 3 * 365 * 864e5 ? '%Y' : datePatterns(ctx.locale).monthYear), ctx.locale) : formatX(ctx, xs, xField, xKind);
  }

  const inner = ctx.size.width - 2 * ts.pad;
  const yLabelW = yAxisWidth(yLabels, ts);
  let cols = Math.max(1, Math.min(n, fs.columns ?? Math.round((inner - yLabelW) / (205 * ts.s))));
  const gapX = 18 * ts.s, gapY = 14 * ts.s;
  const titleH = ts.label * 1.75;
  const xAxisH = ts.small * 1.5 + 6 * ts.s;
  const widthOf = (c) => (inner - yLabelW - gapX * (c - 1)) / c;
  const prefPanelH = fs.height ? fs.height * ts.s : Math.max(64 * ts.s, Math.min(widthOf(cols) * 0.55, 150 * ts.s));
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { top: 0 },
    preferredPlotHeight: () => Math.ceil(n / cols) * (titleH + prefPanelH + xAxisH) + (Math.ceil(n / cols) - 1) * gapY,
    minPlotHeight: 40,
  });
  const heightOf = (c) => (plot.h - (Math.ceil(n / c) - 1) * gapY) / Math.ceil(n / c) - titleH - xAxisH;
  // At a fixed height, take the column count that gives the biggest panels (no flatter than 4:3).
  if (ctx.size.height && fs.columns == null) {
    const size = (c) => Math.min(heightOf(c), widthOf(c) * 0.75);
    for (let c = 1; c <= n; c++) if (size(c) > size(cols) + 0.5) cols = c;
  }
  const rowsN = Math.ceil(n / cols);
  const panelW = widthOf(cols);
  const panelH = heightOf(cols);
  if (panelH < 30 * ts.s || panelW < 60 * ts.s) ctx.warn('CT201', `${n} panels leave each one ${Math.round(Math.max(0, panelW))}×${Math.round(Math.max(0, panelH))}px at this size. Set "limit" or "columns" in "facet", or use a bigger size.`);
  // the first and last x labels, or only the last where the two would touch
  const bothEnds = (x0, x1, a, b) => measure(a, ts.small, 400, { tabular: true }) + measure(b, ts.small, 400, { tabular: true }) + 6 * ts.s <= x1 - x0;
  // tick labels that would touch keep only the lowest and highest
  const yLabelAt = (k) => panelH / Math.max(1, yTicks.length - 1) >= ts.small * 1.15 || k === 0 || k === yTicks.length - 1;
  const hl = highlightSet(spec);
  const anyHl = facets.some((f) => hl.has(f));
  const baseColor = spec.color ? spec.color : theme.seq;
  const showContext = type === 'line' && fs.context !== false;
  const parts = [];
  const pathsFor = (f, xScale, yScale) => {
    const pts = data.get(f).map((p) => (p.y == null ? null : [xScale(p.x), yScale(p.y)]));
    return pts;
  };
  facets.forEach((f, i) => {
    const r = Math.floor(i / cols), c = i % cols;
    const px = plot.x + yLabelW + c * (panelW + gapX);
    const py = plot.y + r * (titleH + panelH + xAxisH + gapY);
    const pp = { x: px, y: py + titleH, w: panelW, h: panelH };
    const isHl = hl.has(f);
    const color = anyHl ? (isHl ? theme.accent : mix(theme.ink2, theme.bg, 0.1)) : baseColor;
    parts.push(text(px, py + ts.label * 1.05, truncate(f, panelW, ts.label, 700), { fill: isHl ? theme.labelInk(theme.accent) : theme.ink, fontSize: ts.label, fontWeight: 700, class: 'ct-facet-title' }));
    const yScale = linear(yDom, [pp.y + pp.h, pp.y]);
    const out = [];
    for (let k = 0; k < yTicks.length; k++) {
      const t = yTicks[k];
      const y = yScale(t);
      const isZero = t === 0;
      out.push(line(pp.x, y, pp.x + pp.w, y, { stroke: isZero ? theme.axis : theme.grid, strokeWidth: isZero ? 1.1 * ts.s : 1, shapeRendering: 'crispEdges' }));
      if (c === 0 && yLabelAt(k)) out.push(text(pp.x - 6 * ts.s, y, yLabels[k], { fill: theme.ink2, fontSize: ts.small, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-num ct-tick' }));
    }
    const showX = i + cols >= n;
    if (xKind === 'band') {
      const xb = band(bandDom, [pp.x, pp.x + pp.w], { paddingInner: bandDom.length > 24 ? 0.1 : 0.22, paddingOuter: 0.05 });
      const y0 = yScale(Math.max(yDom[0], Math.min(yDom[1], 0)));
      for (const p of data.get(f)) {
        if (p.y == null) continue;
        const x = xb(String(p.x));
        const y = yScale(p.y);
        out.push(barPath(x, Math.min(y, y0), xb.bandwidth, Math.abs(y0 - y), Math.min(2 * ts.s, xb.bandwidth / 3), p.y >= 0 ? 'up' : 'down', { fill: color, ...tip(`${f} · ${xLabelOf(p.x)}: ${valFmt(p.y)}`) }));
      }
      if (showX) {
        const first = bandDom[0], last = bandDom[bandDom.length - 1];
        if (last === first || bothEnds(xb.center(first), xb.center(last), xLabelOf(first), xLabelOf(last))) out.push(text(xb.center(first), pp.y + pp.h + ts.small * 1.25 + 2 * ts.s, xLabelOf(first), { fill: theme.ink3, fontSize: ts.small, textAnchor: 'start', class: 'ct-num' }));
        if (last !== first) out.push(text(xb.center(last), pp.y + pp.h + ts.small * 1.25 + 2 * ts.s, xLabelOf(last), { fill: theme.ink3, fontSize: ts.small, textAnchor: 'end', class: 'ct-num' }));
      }
    } else {
      const xScale = xKind === 'time' ? timeScale(xDom, [pp.x, pp.x + pp.w]) : linear(xDom, [pp.x, pp.x + pp.w]);
      if (showContext) {
        for (const o of facets) {
          if (o === f) continue;
          out.push(path(linePath(pathsFor(o, xScale, yScale)), { fill: 'none', stroke: theme.context, strokeWidth: 1 * ts.s, strokeLinejoin: 'round', strokeOpacity: 0.9 }));
        }
      }
      const pts = pathsFor(f, xScale, yScale);
      if (type === 'area') {
        // a missing value breaks the area like it breaks the line
        for (const run of runsOf(pts, Boolean)) {
          if (run.length > 1) out.push(path(areaPath(run, run.map(([x]) => [x, yScale(Math.max(yDom[0], 0))])), { fill: mix(color, theme.bg, 0.72), stroke: 'none' }));
        }
      }
      out.push(path(linePath(pts), { fill: 'none', stroke: theme.bg, strokeWidth: ts.line + 2.5 * ts.s, strokeLinejoin: 'round', strokeLinecap: 'round' }));
      out.push(path(linePath(pts), { fill: 'none', stroke: color, strokeWidth: ts.line, strokeLinejoin: 'round', strokeLinecap: 'round', ...tip(`${f}`) }));
      const lastP = [...data.get(f)].reverse().find((p) => p.y != null);
      if (lastP) {
        const lx = xScale(lastP.x), ly = yScale(lastP.y);
        out.push(circle(lx, ly, 3 * ts.s, { fill: color, stroke: theme.bg, strokeWidth: 1.25 * ts.s }));
        if (fs.labels !== false) {
          const s = valFmt(lastP.y);
          const w = measure(s, ts.small, 700);
          const above = ly - pp.y > ts.small * 1.6;
          out.push(text(Math.min(lx, pp.x + pp.w) - (lx + w / 2 > pp.x + pp.w ? w / 2 : 0), above ? ly - 7 * ts.s : ly + ts.small * 1.4, s, { fill: theme.labelInk(color), fontSize: ts.small, fontWeight: 700, textAnchor: 'middle', class: 'ct-num', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3 * ts.s, strokeLinejoin: 'round' }));
        }
      }
      // invisible hover targets per x
      for (const p of data.get(f)) if (p.y != null) out.push(circle(xScale(p.x), yScale(p.y), 5 * ts.s, { fill: 'transparent', ...tip(`${f} · ${xLabelOf(p.x)}: ${valFmt(p.y)}`) }));
      if (showX) {
        if (bothEnds(pp.x, pp.x + pp.w, xLabelOf(xDom[0]), xLabelOf(xDom[1]))) out.push(text(pp.x, pp.y + pp.h + ts.small * 1.25 + 2 * ts.s, xLabelOf(xDom[0]), { fill: theme.ink3, fontSize: ts.small, textAnchor: 'start', class: 'ct-num' }));
        out.push(text(pp.x + pp.w, pp.y + pp.h + ts.small * 1.25 + 2 * ts.s, xLabelOf(xDom[1]), { fill: theme.ink3, fontSize: ts.small, textAnchor: 'end', class: 'ct-num' }));
      }
    }
    parts.push(g({ class: 'ct-facet' }, out));
  });
  ctx.table = { columns: [facetField, xField, yField], rows: facets.flatMap((f) => data.get(f).map((p) => [f, xLabelOf(p.x), p.y == null ? '' : valFmt(p.y)])) };
  Object.assign(ctx.meta, { facets: n, columns: cols, rows: rowsN });
  return { body: g({ class: 'ct-plot ct-facets' }, parts), frame, plot, width, height };
}
