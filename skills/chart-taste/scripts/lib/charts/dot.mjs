// Row-based dot charts: dot plot (Cleveland), dumbbell (before -> after), lollipop, range.
import { g, circle, text, textLines, line, rect, el } from '../svg.mjs';
import { measure, wrap } from '../text.mjs';
import { band, linear, niceDomain } from '../scales.mjs';
import { axisSpec, asList, assignColors, highlightSet, formatter, standardLayout, tip, barContextColor, extent, orderBy, warnUnmatchedHighlight, warnRepeatedRows } from '../chartkit.mjs';
import { drawXValueAxis, unitOnMax } from '../axes.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';

function shape(ctx, kind) {
  const { spec } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  // category: explicit "category", else the string field among x/y, else first string column
  let catRef = spec.category ?? null;
  let valRef = spec.value ?? null;
  const isStr = (f) => f != null && !Array.isArray(f) && colInfo(columns, resolveField(f, columns))?.type === 'string';
  if (catRef == null) {
    if (isStr(ys.field)) {
      catRef = ys.field;
      valRef = valRef ?? xs.field;
    } else if (isStr(xs.field)) {
      catRef = xs.field;
      valRef = valRef ?? ys.field;
    } else catRef = columns.find((c) => c.type === 'string')?.name;
  }
  if (catRef == null) throw new SpecError('No category column found.', 'Set "category" (or "y") to a text column.');
  const cat = resolveField(catRef, columns, 'category');
  // keep the axis object (unit, format…) when the value field came from "x" or "y"
  const valObj = valRef != null && valRef === xs.field ? spec.x : valRef != null && valRef === ys.field ? spec.y : null;
  const valAs = axisSpec(valObj && typeof valObj === 'object' ? valObj : valRef ?? (isStr(ys.field) ? spec.x : spec.y));
  if (valRef == null && valAs.field == null) valRef = null;
  let fields;
  const seriesRef = spec.series ? (typeof spec.series === 'object' ? spec.series.field : spec.series) : null;
  if (kind === 'range') {
    const lo = spec.low ?? spec.min ?? (Array.isArray(valAs.field) ? valAs.field[0] : null);
    const hi = spec.high ?? spec.max ?? (Array.isArray(valAs.field) ? valAs.field[1] : null);
    if (lo == null || hi == null) throw new SpecError('Range charts need "low" and "high" fields.', 'e.g. "low": "min_temp", "high": "max_temp" (optional "mid").');
    fields = [resolveField(lo, columns, 'low'), resolveField(hi, columns, 'high')];
    const mid = spec.mid ? resolveField(spec.mid, columns, 'mid') : null;
    return { cat, fields, mid, valAs, long: false };
  }
  if (kind === 'dumbbell' && (spec.from || spec.to)) {
    fields = [resolveField(spec.from, columns, 'from'), resolveField(spec.to, columns, 'to')];
    return { cat, fields, valAs, long: false };
  }
  if (seriesRef) {
    const sf = resolveField(seriesRef, columns, 'series');
    const vf = resolveField(Array.isArray(valAs.field) ? valAs.field[0] : valAs.field ?? columns.find((c) => c.type === 'number')?.name, columns, 'value');
    const names = [...new Set(rows.map((r) => String(r[sf])))];
    if (spec.series && typeof spec.series === 'object' && Array.isArray(spec.series.order)) orderBy(names, spec.series.order);
    const map = new Map();
    for (const r of rows) {
      const c = String(r[cat]);
      if (!map.has(c)) map.set(c, {});
      map.get(c)[String(r[sf])] = r[vf];
    }
    warnRepeatedRows(ctx, rows.map((r) => `${r[cat]} · ${r[sf]}`), 'last');
    return { cat, fields: names, valAs: { ...valAs, field: vf }, long: true, map };
  }
  fields = valAs.field != null ? asList(valAs.field).map((f) => resolveField(f, columns, 'value')) : columns.filter((c) => c.type === 'number' && !c.year).map((c) => c.name);
  if (kind === 'dumbbell' && fields.length !== 2) throw new SpecError(`Dumbbell needs exactly two values per row (got ${fields.length}).`, 'Use "y": ["before_field", "after_field"], or "from"/"to", or a "series" with two values.');
  if (kind === 'lollipop') fields = fields.slice(0, 1);
  return { cat, fields, valAs: { ...valAs, field: fields.length === 1 ? fields[0] : fields }, long: false };
}

export function renderDots(ctx, kind) {
  const { spec, theme, ts } = ctx;
  const { rows } = ctx.data;
  const sh = shape(ctx, kind);
  const { cat, fields, valAs } = sh;
  const get = (r, f) => (sh.long ? sh.map.get(String(r[cat]))?.[f] : r[f]);
  // one row per category
  if (!sh.long) warnRepeatedRows(ctx, rows.map((r) => r[cat]));
  const seen = new Set();
  let items = [];
  for (const r of rows) {
    const c = String(r[cat]);
    if (seen.has(c)) continue;
    seen.add(c);
    items.push({ cat: c, vals: fields.map((f) => (Number.isFinite(get(r, f)) ? get(r, f) : null)), mid: sh.mid ? r[sh.mid] : null });
  }
  if (!items.length) throw new SpecError('No rows to draw.');
  let sort = spec.sort ?? 'desc';
  const sortKey = (it) => (kind === 'dumbbell' && spec.sortBy === 'change' ? (it.vals[1] ?? 0) - (it.vals[0] ?? 0) : it.vals[it.vals.length - 1] ?? -Infinity);
  if (sort === 'desc' || sort === true) items.sort((a, b) => sortKey(b) - sortKey(a));
  else if (sort === 'asc') items.sort((a, b) => sortKey(a) - sortKey(b));
  else if (Array.isArray(sort)) orderBy(items, sort, (it) => it.cat);
  if (spec.limit) items = items.slice(0, spec.limit);

  const hl = highlightSet(spec);
  const anyHl = items.some((it) => hl.has(it.cat));
  // a dot plot can also highlight one of its value fields
  if (!anyHl) warnUnmatchedHighlight(ctx, [...items.map((it) => it.cat), ...(kind === 'dot' ? fields : [])]);
  let [lo, hi] = extent(items.flatMap((it) => it.vals));
  if (lo > hi) throw new SpecError(`No numbers to draw: ${fields.map((f) => `"${f}"`).join(', ')} ${fields.length > 1 ? 'are' : 'is'} empty in every row.`, 'Check the field names and that the values are numbers.');
  if (kind === 'lollipop' || valAs.zero) lo = Math.min(0, lo);
  if (kind === 'lollipop') hi = Math.max(0, hi);
  const domain = niceDomain(valAs.min ?? lo, valAs.max ?? hi, 5);
  if (valAs.min != null) domain[0] = valAs.min;
  if (valAs.max != null) domain[1] = valAs.max;
  const vf = Array.isArray(valAs.field) ? valAs.field[0] : valAs.field;
  const ticks = linear(domain, [0, 1]).ticks(5);
  const tickFmt = formatter(ctx, valAs, vf, { kind: 'tick', ticks });
  const valueFmt = formatter(ctx, valAs, vf, { kind: 'value' });
  const labels = spec.seriesLabels || {};
  const nameOf = (f) => labels[f] ?? f;

  // colors per series (dot plot / dumbbell)
  let colors;
  if (kind === 'dumbbell') {
    const fromC = spec.colors?.[fields[0]] ?? (theme.dark ? '#8f8b83' : '#9c968a');
    colors = [fromC, spec.colors?.[fields[1]] ?? theme.accent];
  } else if (kind === 'range') colors = [theme.palette[0], theme.palette[0]];
  else {
    const map = assignColors(fields, ctx, { quiet: true });
    colors = fields.map((f) => map.get(f).color);
  }
  const legend = (kind === 'dot' && fields.length > 1) || kind === 'dumbbell'
    ? { items: fields.map((f, i) => ({ label: nameOf(f), color: colors[i] })), swatch: 'dot' }
    : null;

  const maxCatW = (ctx.size.width - 2 * ts.pad) * 0.34;
  const catLines = items.map((it) => wrap(it.cat, maxCatW, ts.label, 400, 2));
  const catW = Math.min(maxCatW, extent(catLines.map((ls) => Math.max(...ls.map((l) => measure(l, ts.label, 600)))))[1]) + 12 * ts.s;
  const rowStep = (spec.rowHeight ?? (catLines.some((l) => l.length > 1) ? 36 : 28)) * ts.s;
  const valueSpace = kind === 'dot' ? 0 : extent(items.map((it) => measure(valueFmt(extent(it.vals)[1]), ts.value, 600)))[1] + 12 * ts.s;
  const r = (spec.radius ?? 5.5) * ts.s;
  // Value labels sit left or right of their mark. Widen the margins where one would run into
  // the row labels or off the chart (a negative lollipop, a range that starts at the axis
  // minimum). On the right a label may use half the frame padding, as the last tick label does.
  const sideLabels = [];
  if (spec.labels !== false) {
    for (const it of items) {
      const [a, b] = it.vals;
      const weight = hl.has(it.cat) ? 700 : kind === 'dot' ? 500 : 600;
      const add = (v, side, off, size, wt) => v != null && sideLabels.push({ v, side, off, w: measure(valueFmt(v), size, wt) });
      if (kind === 'lollipop') add(a, a >= 0 ? 1 : -1, r + 6 * ts.s, ts.value, weight);
      else if (kind === 'dot' && fields.length === 1) add(a, 1, r + 6 * ts.s, ts.value, weight);
      else if (a != null && b != null && kind === 'range') {
        add(a, -1, 9 * ts.s, ts.value * 0.92, 400);
        add(b, 1, 9 * ts.s, ts.value * 0.92, 400);
      } else if (a != null && b != null && kind === 'dumbbell') {
        add(b, b >= a ? 1 : -1, r + 6 * ts.s, ts.value, 700);
        if (spec.labels === 'both' || spec.labels == null) add(a, b >= a ? -1 : 1, r + 6 * ts.s, ts.value, 400);
      }
    }
  }
  let left = catW + (kind === 'dumbbell' ? valueSpace * 0.9 : 0), right = valueSpace;
  for (let k = 0; k < 3; k++) {
    const w = ctx.size.width - 2 * ts.pad - left - right;
    for (const l of sideLabels) {
      const t = (l.v - domain[0]) / (domain[1] - domain[0] || 1);
      if (l.side < 0) left = Math.max(left, catW - 6 * ts.s + l.off + l.w - t * w);
      else right = Math.max(right, l.off + l.w - (1 - t) * w - ts.pad / 2);
    }
  }
  const { frame, plot, width, height } = standardLayout(ctx, {
    legend,
    margin: { left, right, bottom: 26 * ts.s, top: 4 * ts.s },
    preferredPlotHeight: () => items.length * rowStep,
    minPlotHeight: 40,
  });
  const yb = band(items.map((it) => it.cat), [plot.y, plot.y + plot.h], { paddingInner: 0, paddingOuter: 0 });
  const xsc = linear(domain, [plot.x, plot.x + plot.w]);
  ctx.frameLeft = frame.pad;
  ctx.frameRight = width - frame.pad;
  // on a narrow chart, drop every other tick until the tick labels stop touching
  let shown, tickLabels;
  for (let k = 1; ; k++) {
    shown = ticks.filter((_, i) => i % k === 0);
    tickLabels = unitOnMax(shown, shown.map(tickFmt), valAs.unit ?? spec.unit);
    const ws = tickLabels.map((l) => measure(l, ts.tick));
    if (shown.length <= 2 || shown.every((t, i) => i === 0 || xsc(t) - xsc(shown[i - 1]) >= (ws[i] + ws[i - 1]) / 2 + 6 * ts.s)) break;
  }
  const parts = [];
  parts.push(drawXValueAxis({ scale: xsc, ticks: shown, labels: tickLabels, plot, theme, ts, zero: kind === 'lollipop' }));
  const marks = [], texts = [];
  items.forEach((it, i) => {
    const cy = yb.center(it.cat);
    const isHl = hl.has(it.cat);
    const dim = anyHl && !isHl;
    texts.push(textLines(frame.pad + catW - 12 * ts.s, cy - ((catLines[i].length - 1) * ts.label * 1.15) / 2, catLines[i], ts.label * 1.15, { fill: dim ? theme.ink2 : theme.ink, fontWeight: isHl ? 700 : 400, fontSize: ts.label, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-cat' }));
    // row guide
    if (kind === 'dot') marks.push(line(plot.x, cy, plot.x + plot.w, cy, { stroke: theme.grid, strokeWidth: 1, strokeDasharray: `${1 * ts.s} ${3 * ts.s}`, strokeLinecap: 'round' }));
    const vs = it.vals;
    const op = dim ? 0.35 : 1;
    if (kind === 'lollipop') {
      const v = vs[0];
      if (v == null) return;
      const color = anyHl ? (isHl ? theme.accent : barContextColor(theme)) : theme.palette[0];
      marks.push(line(xsc(0), cy, xsc(v), cy, { stroke: color, strokeWidth: 2 * ts.s }));
      marks.push(circle(xsc(v), cy, r, { fill: color, stroke: theme.bg, strokeWidth: 1.5 * ts.s, ...tip(`${it.cat}: ${valueFmt(v)}`) }));
      if (spec.labels !== false) texts.push(text(xsc(v) + (v >= 0 ? r + 6 * ts.s : -r - 6 * ts.s), cy, valueFmt(v), { fill: isHl ? theme.ink : theme.ink2, fontSize: ts.value, fontWeight: isHl ? 700 : 600, textAnchor: v >= 0 ? 'start' : 'end', dominantBaseline: 'central', class: 'ct-value ct-num' }));
    } else if (kind === 'dumbbell') {
      const [a, b] = vs;
      if (a == null || b == null) return;
      const up = b >= a;
      marks.push(line(xsc(a), cy, xsc(b), cy, { stroke: dim ? theme.context : theme.dark ? '#5a5d63' : '#d6d0c4', strokeWidth: 4 * ts.s, strokeLinecap: 'round', opacity: dim ? 0.6 : 1 }));
      marks.push(circle(xsc(a), cy, r * 0.85, { fill: colors[0], stroke: theme.bg, strokeWidth: 1.5 * ts.s, opacity: op, ...tip(`${it.cat} · ${nameOf(fields[0])}: ${valueFmt(a)}`) }));
      marks.push(circle(xsc(b), cy, r, { fill: colors[1], stroke: theme.bg, strokeWidth: 1.5 * ts.s, opacity: op, ...tip(`${it.cat} · ${nameOf(fields[1])}: ${valueFmt(b)}`) }));
      // labels: "to" on its outer side, "from" on the other side
      const outer = (v, side, weight, fill) => text(xsc(v) + side * (r + 6 * ts.s), cy, valueFmt(v), { fill, fontSize: ts.value, fontWeight: weight, textAnchor: side > 0 ? 'start' : 'end', dominantBaseline: 'central', class: 'ct-value ct-num' });
      if (spec.labels !== false) {
        texts.push(outer(b, up ? 1 : -1, 700, dim ? theme.ink3 : theme.ink));
        if (spec.labels === 'both' || spec.labels == null) texts.push(outer(a, up ? -1 : 1, 400, theme.ink3));
      }
    } else if (kind === 'range') {
      const [a, b] = vs;
      if (a == null || b == null) return;
      const color = anyHl ? (isHl ? theme.accent : barContextColor(theme)) : theme.palette[0];
      marks.push(line(xsc(a), cy, xsc(b), cy, { stroke: color, strokeWidth: 7 * ts.s, strokeLinecap: 'round', opacity: 0.9, ...tip(`${it.cat}: ${valueFmt(a)} – ${valueFmt(b)}`) }));
      if (it.mid != null && Number.isFinite(it.mid)) marks.push(circle(xsc(it.mid), cy, 4.5 * ts.s, { fill: theme.bg, stroke: theme.ink, strokeWidth: 1.8 * ts.s }));
      if (spec.labels !== false) {
        texts.push(text(xsc(a) - 9 * ts.s, cy, valueFmt(a), { fill: theme.ink2, fontSize: ts.value * 0.92, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-value ct-num' }));
        texts.push(text(xsc(b) + 9 * ts.s, cy, valueFmt(b), { fill: theme.ink2, fontSize: ts.value * 0.92, dominantBaseline: 'central', class: 'ct-value ct-num' }));
      }
    } else {
      vs.forEach((v, k) => {
        if (v == null) return;
        // highlighted rows take the accent, like bars; with several dots per row, the series colors
        const color = anyHl && !isHl ? theme.context : anyHl && fields.length === 1 ? theme.accent : colors[k];
        marks.push(circle(xsc(v), cy, r, { fill: color, stroke: theme.bg, strokeWidth: 1.5 * ts.s, ...tip(`${it.cat}${fields.length > 1 ? ` · ${nameOf(fields[k])}` : ''}: ${valueFmt(v)}`) }));
      });
      if (fields.length === 1 && spec.labels !== false) texts.push(text(xsc(vs[0]) + r + 6 * ts.s, cy, valueFmt(vs[0]), { fill: isHl ? theme.ink : theme.ink2, fontSize: ts.value, fontWeight: isHl ? 700 : 500, dominantBaseline: 'central', class: 'ct-value ct-num' }));
    }
  });
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-labels' }, texts));
  parts.push(drawAnnotations(ctx, { xScale: xsc, yScale: null, xKind: 'linear', plot, project: (a) => {
    const it = items.find((q) => q.cat === String(a.category ?? a.y));
    if (!it) return null;
    const v = a.value ?? a.x ?? extent(it.vals)[1];
    return [xsc(v), yb.center(it.cat)];
  } }, 'over'));
  ctx.table = { columns: [cat, ...fields.map(nameOf)], rows: items.map((it) => [it.cat, ...it.vals.map((v) => (v == null ? '' : valueFmt(v)))]) };
  ctx.meta.rows = items.length;
  void rect; void el; void colInfo;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const dot = { name: 'dot', render: (ctx) => renderDots(ctx, 'dot') };
export const dumbbell = { name: 'dumbbell', render: (ctx) => renderDots(ctx, 'dumbbell') };
export const lollipop = { name: 'lollipop', render: (ctx) => renderDots(ctx, 'lollipop') };
export const range = { name: 'range', render: (ctx) => renderDots(ctx, 'range') };
