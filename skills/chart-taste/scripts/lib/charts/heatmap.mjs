// Heatmap (rows x columns colored by value) and calendar (one cell per day, weeks as columns).
// Classed sequential colors with round thresholds; diverging when the data straddles a midpoint.
import { g, rect, text } from '../svg.mjs';
import { measure, truncate } from '../text.mjs';
import { axisSpec, formatter, standardLayout, tip, highlightSet, periodFormatter, inferX, extent, warnUnmatchedHighlight } from '../chartkit.mjs';
import { classedScale } from '../colorscale.mjs';
import { textOn } from '../color.mjs';
import { resolveColor } from '../theme.mjs';
import { formatDate, datePatterns } from '../format.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';

const humanize = (s) => String(s).replace(/[_]+/g, ' ');

function heatData(ctx) {
  const { spec } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  const valueRef = spec.value ?? spec.z ?? (typeof spec.color === 'string' && columns.some((c) => c.name === spec.color) ? spec.color : null);
  const numeric = columns.filter((c) => c.type === 'number' && !c.year);
  const wide = valueRef == null && (Array.isArray(xs.field) || (xs.field == null && numeric.length >= 3));
  if (wide) {
    const fields = Array.isArray(xs.field) ? xs.field.map((f) => resolveField(f, columns, 'x')) : numeric.map((c) => c.name).filter((n) => n !== ys.field);
    const yField = ys.field != null ? resolveField(ys.field, columns, 'y') : columns.find((c) => c.type === 'string' || c.year)?.name;
    if (!yField) throw new SpecError('Heatmap rows need a label column.', 'Set "y" to the column that names each row.');
    const xDom = fields;
    const yDom = [...new Set(rows.map((r) => String(r[yField])))];
    const cells = new Map();
    for (const r of rows) for (const f of fields) if (Number.isFinite(r[f])) cells.set(`${r[yField]}\u0000${f}`, r[f]);
    return { xDom, yDom, cells, xLabel: (v) => spec.seriesLabels?.[v] ?? v, valueField: fields[0], xField: null, yField };
  }
  const xField = inferX(ctx, xs);
  const yField = ys.field != null ? resolveField(ys.field, columns, 'y') : columns.find((c) => (c.type === 'string' || c.year) && c.name !== xField)?.name;
  if (!yField) throw new SpecError('A heatmap needs a row field.', 'Set "y" to the column for rows and "x" for columns.');
  const vf = valueRef != null ? resolveField(valueRef, columns, 'value') : numeric.find((c) => c.name !== xField && c.name !== yField)?.name;
  if (!vf) throw new SpecError('A heatmap needs a numeric value column.', 'Set "value" to the numeric column that colors the cells.');
  const xc = colInfo(columns, xField);
  let xDom = [...new Set(rows.map((r) => r[xField]))];
  let xLabel = (v) => String(v);
  if (xc.type === 'date') {
    xDom.sort((a, b) => a - b);
    xLabel = periodFormatter(ctx, xDom, xs.format);
  } else if (xc.type === 'number') xDom.sort((a, b) => a - b);
  const yDom = [...new Set(rows.map((r) => String(r[yField])))];
  const cells = new Map();
  for (const r of rows) if (Number.isFinite(r[vf])) cells.set(`${r[yField]}\u0000${r[xField]}`, (cells.get(`${r[yField]}\u0000${r[xField]}`) ?? 0) + r[vf]);
  return { xDom, yDom, cells, xLabel, valueField: vf, xField, yField };
}

function colorScaleFor(ctx, values, valueField, extra = {}) {
  const { spec, theme } = ctx;
  const legendSpec = typeof spec.legend === 'object' && spec.legend ? spec.legend : {};
  const as = spec.value && typeof spec.value === 'object' ? spec.value : { format: spec.format, prefix: spec.prefix, suffix: spec.suffix, decimals: spec.decimals };
  const formatBounds = (bounds) => {
    const f = formatter(ctx, as, valueField, { kind: 'tick', ticks: bounds });
    // class breaks keep the decimals they were given (1, 2.5, 5), the ends use the tick format
    const places = (b) => { const t = String(+Number(b).toFixed(6)); const i = t.indexOf('.'); return i < 0 ? 0 : Math.min(2, t.length - i - 1); };
    return bounds.map((b, i) => {
      const p = i > 0 && i < bounds.length - 1 && as.decimals == null ? places(b) : 0;
      return p ? formatter(ctx, { ...as, decimals: p }, valueField, { kind: 'tick', ticks: bounds })(b) : f(b);
    });
  };
  const scheme = spec.scheme ? resolveColor(spec.scheme, theme) : undefined;
  const cs = classedScale(values, { theme, classes: spec.classes ?? 5, diverging: spec.diverging, midpoint: spec.midpoint ?? 0, domain: spec.domain, thresholds: spec.thresholds, scheme, formatBounds, ...extra });
  return { cs, legendTitle: legendSpec.title ?? spec.unit ?? null };
}

export function renderHeatmap(ctx) {
  const { spec, theme, ts } = ctx;
  const d = heatData(ctx);
  let { yDom } = d;
  const { xDom, cells } = d;
  const values = [...cells.values()];
  if (!values.length) throw new SpecError('The heatmap has no numeric cells.');
  if (spec.sort === 'desc' || spec.sort === 'asc') {
    const mean = (y) => {
      const v = xDom.map((x) => cells.get(`${y}\u0000${x}`)).filter(Number.isFinite);
      return v.reduce((a, b) => a + b, 0) / (v.length || 1);
    };
    yDom = [...yDom].sort((a, b) => (spec.sort === 'asc' ? mean(a) - mean(b) : mean(b) - mean(a)));
  }
  const limit = spec.limit ?? null;
  if (limit) yDom = yDom.slice(0, limit);
  const { cs, legendTitle } = colorScaleFor(ctx, values, d.valueField);
  const valFmt = formatter(ctx, { format: spec.format, prefix: spec.prefix, suffix: spec.suffix, decimals: spec.decimals }, d.valueField, { kind: 'value' });
  const hl = highlightSet(spec);
  warnUnmatchedHighlight(ctx, yDom);
  const inner = ctx.size.width - 2 * ts.pad;
  const labelW = Math.min(inner * 0.32, extent(yDom.map((y) => measure(y, ts.label, hl.has(y) ? 700 : 500)))[1] + 10 * ts.s);
  const plotW = inner - labelW;
  const cw = plotW / xDom.length;
  const xLabels = xDom.map((x) => d.xLabel(x));
  // x labels on top, thinned when they would collide
  const maxXL = extent(xLabels.map((l) => measure(l, ts.tick)))[1];
  let every = 1;
  while (every < xDom.length && maxXL + 6 * ts.s > cw * every) every++;
  if (every > 1 && d.xField && colInfo(ctx.data.columns, d.xField)?.year) every = [2, 5, 10, 20, 25, 50].find((k) => k >= every) ?? every;
  const ch = spec.cellHeight ? spec.cellHeight * ts.s : Math.min(Math.max(cw * 0.92, 20 * ts.s), 34 * ts.s);
  const legend = spec.legend === false ? null : { kind: 'ramp', colors: cs.legend.colors, labels: cs.legend.labels, title: legendTitle };
  const { frame, plot, width, height } = standardLayout(ctx, {
    legend,
    margin: { left: labelW, top: ts.tick * 1.6, bottom: 2 * ts.s },
    preferredPlotHeight: () => yDom.length * ch,
    minPlotHeight: 20,
  });
  const rh = plot.h / yDom.length;
  const gap = cw > 10 * ts.s && rh > 10 * ts.s ? 2 * ts.s : 1;
  const parts = [];
  xDom.forEach((x, i) => {
    if (i % every !== 0) return;
    parts.push(text(plot.x + (i + 0.5) * cw, plot.y - ts.tick * 0.7, xLabels[i], { fill: theme.ink2, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-tick ct-num' }));
  });
  const cellsOut = [];
  const maxLabelW = extent(values.map((v) => measure(valFmt(v), ts.small, 500, { tabular: true })))[1];
  const showValues = spec.labels === true || (spec.labels !== false && cw - gap >= maxLabelW + 8 * ts.s && rh - gap >= ts.small * 1.5 && xDom.length * yDom.length <= 400);
  yDom.forEach((y, j) => {
    const isHl = hl.has(y);
    parts.push(text(plot.x - 10 * ts.s, plot.y + (j + 0.5) * rh, truncate(y, labelW - 10 * ts.s, ts.label, isHl ? 700 : 500), { fill: isHl ? theme.ink : theme.ink2, fontSize: ts.label, fontWeight: isHl ? 700 : 500, textAnchor: 'end', dominantBaseline: 'central' }));
    xDom.forEach((x, i) => {
      const v = cells.get(`${y}\u0000${x}`);
      const fill = cs.color(v);
      const cx = plot.x + i * cw + gap / 2, cy = plot.y + j * rh + gap / 2;
      cellsOut.push(rect(cx, cy, Math.max(0.5, cw - gap), Math.max(0.5, rh - gap), { fill, rx: Math.min(2 * ts.s, cw / 6), ...tip(`${y} · ${xLabels[i]}: ${Number.isFinite(v) ? valFmt(v) : 'no data'}`) }));
      if (showValues && Number.isFinite(v)) cellsOut.push(text(cx + (cw - gap) / 2, cy + (rh - gap) / 2, valFmt(v), { fill: textOn(fill, '#ffffff', theme.dark ? '#121417' : theme.ink), fontSize: ts.small, fontWeight: 500, textAnchor: 'middle', dominantBaseline: 'central', class: 'ct-num', pointerEvents: 'none' }));
    });
  });
  parts.push(g({ class: 'ct-marks' }, cellsOut));
  if (values.length < xDom.length * yDom.length) ctx.meta.missing = xDom.length * yDom.length - values.length;
  ctx.table = { columns: ['', ...xLabels], rows: yDom.map((y) => [y, ...xDom.map((x) => (Number.isFinite(cells.get(`${y}\u0000${x}`)) ? valFmt(cells.get(`${y}\u0000${x}`)) : ''))]) };
  Object.assign(ctx.meta, { rows: yDom.length, columns: xDom.length, thresholds: cs.thresholds });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

// ---------- calendar ----------
const DAY = 864e5;

export function renderCalendar(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x ?? spec.date);
  const dField = xs.field != null ? resolveField(xs.field, columns, 'date') : columns.find((c) => c.type === 'date')?.name;
  if (!dField || colInfo(columns, dField).type !== 'date') throw new SpecError('A calendar needs a date column.', 'Set "x" (or "date") to a column of dates like 2024-03-05.');
  const vRef = spec.value ?? axisSpec(spec.y).field;
  const vField = vRef != null ? resolveField(vRef, columns, 'value') : columns.find((c) => c.type === 'number' && !c.year)?.name;
  if (!vField) throw new SpecError('A calendar needs a numeric value column.');
  const byDay = new Map();
  for (const r of rows) {
    if (!Number.isFinite(r[dField])) continue;
    const day = Math.floor(r[dField] / DAY) * DAY;
    if (Number.isFinite(r[vField])) byDay.set(day, (byDay.get(day) ?? 0) + r[vField]);
  }
  if (!byDay.size) throw new SpecError('No dated values to draw.');
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const lang = String(ctx.locale).slice(0, 2);
  const weekStart = spec.weekStart ?? (ctx.locale === 'en-US' || lang === 'ja' || lang === 'ko' ? 0 : 1);
  const first = days[0], last = days[days.length - 1];
  // blocks: one rolling block when the data fits in ~a year, else one block per calendar year
  const blocks = [];
  if (last - first <= 371 * DAY) blocks.push({ start: first, end: last, title: null });
  else {
    const y0 = new Date(first).getUTCFullYear(), y1 = new Date(last).getUTCFullYear();
    for (let y = y0; y <= y1; y++) blocks.push({ start: Math.max(first, Date.UTC(y, 0, 1)), end: Math.min(last, Date.UTC(y, 11, 31)), title: String(y) });
  }
  const values = [...byDay.values()];
  const { cs, legendTitle } = colorScaleFor(ctx, values, vField, { zeroIsEmpty: true });
  const valFmt = formatter(ctx, { format: spec.format, prefix: spec.prefix, suffix: spec.suffix, decimals: spec.decimals }, vField, { kind: 'value' });
  const p = datePatterns(ctx.locale);
  const dayNames = [0, 1, 2, 3, 4, 5, 6].map((k) => formatDate(Date.UTC(2023, 0, 1 + k), '%a', ctx.locale)); // 2023-01-01 is a Sunday
  const dayLabelW = Math.max(...dayNames.map((n) => measure(n, ts.small))) + 8 * ts.s;
  const weekIndex = (t, start) => {
    const s0 = start - (((new Date(start).getUTCDay() - weekStart) + 7) % 7) * DAY;
    return Math.floor((t - s0) / (7 * DAY));
  };
  const maxWeeks = Math.max(...blocks.map((b) => weekIndex(b.end, b.start) + 1));
  const inner = ctx.size.width - 2 * ts.pad;
  let left = dayLabelW;
  let cell = Math.min(spec.cellSize ? spec.cellSize * ts.s : 18 * ts.s, (inner - left) / maxWeeks);
  const monthRow = ts.small * 1.7;
  let titleRow = blocks.some((b) => b.title) ? ts.label * 1.8 : 0;
  const blockGap = 14 * ts.s;
  const legend = spec.legend === false ? null : { kind: 'ramp', lead: { color: theme.neutral, label: '0' }, colors: cs.legend.colors, labels: cs.legend.labels, title: legendTitle };
  const layout = () => standardLayout(ctx, {
    legend,
    margin: { left, bottom: 0 },
    preferredPlotHeight: () => blocks.length * (titleRow + monthRow + 7 * cell) + (blocks.length - 1) * blockGap,
    minPlotHeight: 20,
  });
  let L = layout();
  // At a fixed height the cells shrink until every block fits. Several years then put the year
  // beside the month names instead of on a row of its own.
  const fitCell = () => (L.plot.h - blocks.length * (titleRow + monthRow) - (blocks.length - 1) * blockGap) / (7 * blocks.length);
  let compact = false;
  if (ctx.size.height && fitCell() < cell) {
    if (titleRow) {
      compact = true;
      titleRow = 0;
      left = Math.max(dayLabelW, measure('0000', ts.label, 700) + 10 * ts.s);
      L = layout();
    }
    cell = Math.max(1, Math.min(cell, (inner - left) / maxWeeks, fitCell()));
    if (cell < 5) ctx.warn('CT201', `The calendar is cramped: ${blocks.length > 1 ? `${blocks.length} years` : 'the dates'} at this size leave ${cell.toFixed(1)}px per day. Use a taller size or fewer dates.`);
  }
  const { frame, plot, width, height } = L;
  const blockH = titleRow + monthRow + 7 * cell;
  const parts = [];
  const gap = Math.max(1, cell * 0.16);
  // day names on every other row, or fewer when the rows are too thin for them
  const dayRows = 2 * cell >= ts.small * 1.05 ? [1, 3, 5] : 4 * cell >= ts.small * 1.05 ? [1, 5] : [];
  blocks.forEach((b, bi) => {
    const top = plot.y + bi * (blockH + blockGap);
    const gy = top + titleRow + monthRow;
    if (b.title && compact) parts.push(text(frame.pad, gy - monthRow * 0.35, b.title, { fill: theme.ink, fontSize: ts.label, fontWeight: 700 }));
    else if (b.title) parts.push(text(frame.pad, top + ts.label * 0.95, b.title, { fill: theme.ink, fontSize: ts.label, fontWeight: 700 }));
    dayRows.forEach((k) => {
      const row = (k - weekStart + 7) % 7;
      parts.push(text(plot.x - 8 * ts.s, gy + (row + 0.5) * cell, dayNames[k], { fill: theme.ink3, fontSize: ts.small, textAnchor: 'end', dominantBaseline: 'central' }));
    });
    const cellsOut = [];
    let labelRight = -Infinity;
    for (let t = b.start; t <= b.end; t += DAY) {
      const dt = new Date(t);
      const w = weekIndex(t, b.start);
      const row = (dt.getUTCDay() - weekStart + 7) % 7;
      const v = byDay.get(t);
      const x = plot.x + w * cell, y = gy + row * cell;
      cellsOut.push(rect(x + gap / 2, y + gap / 2, cell - gap, cell - gap, { fill: Number.isFinite(v) ? cs.color(v) : theme.neutral, rx: Math.min(2.5 * ts.s, cell / 5), ...tip(`${formatDate(t, p.full, ctx.locale)}: ${Number.isFinite(v) ? valFmt(v) : 'no data'}`) }));
      // month label over the first full week of each month
      if (dt.getUTCDate() === 1 || t === b.start) {
        const col = row === 0 || t === b.start ? w : w + 1;
        const label = formatDate(t, '%b', ctx.locale);
        const lx = plot.x + col * cell;
        const lw = measure(label, ts.small);
        if (lx > labelRight + 4 * ts.s && lx + lw <= plot.x + maxWeeks * cell + 2) {
          parts.push(text(lx, gy - monthRow * 0.35, label, { fill: theme.ink2, fontSize: ts.small }));
          labelRight = lx + lw;
        }
      }
    }
    parts.push(g({ class: 'ct-marks' }, cellsOut));
  });
  const total = values.reduce((a, v) => a + v, 0);
  ctx.table = { columns: ['Date', vField], rows: days.map((t) => [new Date(t).toISOString().slice(0, 10), valFmt(byDay.get(t))]) };
  Object.assign(ctx.meta, { days: days.length, total, max: extent(values)[1], thresholds: cs.thresholds });
  void humanize;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const heatmap = { name: 'heatmap', render: renderHeatmap };
export const calendar = { name: 'calendar', render: renderCalendar };
