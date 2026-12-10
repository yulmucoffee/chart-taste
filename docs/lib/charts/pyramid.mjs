// Pyramid / butterfly: two groups compared back to back across the same categories
// (population by age and sex, survey answers by party). Category labels sit in the center gutter.
import { g, text, line, rect, bar as barPath } from '../svg.mjs';
import { measure } from '../text.mjs';
import { linear, niceDomain } from '../scales.mjs';
import { axisSpec, asList, formatter, standardLayout, tip, highlightSet } from '../chartkit.mjs';
import { resolveColor } from '../theme.mjs';
import { SpecError, resolveField } from '../data.mjs';

export function renderPyramid(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const catRef = spec.category ?? axisSpec(spec.y).field ?? columns.find((c) => c.type === 'string')?.name;
  const cat = resolveField(catRef, columns, 'category');
  let left, right, leftName, rightName;
  const vals = new Map();
  const cats = [];
  const xs = axisSpec(spec.x ?? spec.value);
  const fields = spec.left && spec.right ? [spec.left, spec.right] : Array.isArray(xs.field) ? xs.field : null;
  if (fields) {
    [left, right] = fields.map((f) => resolveField(f, columns, 'value'));
    leftName = spec.seriesLabels?.[left] ?? left;
    rightName = spec.seriesLabels?.[right] ?? right;
    for (const r of rows) {
      const c = String(r[cat]);
      if (!cats.includes(c)) cats.push(c);
      vals.set(c, [r[left], r[right]]);
    }
  } else {
    const sf = resolveField(spec.series ?? columns.find((c) => c.type === 'string' && c.name !== cat)?.name, columns, 'series');
    const vf = resolveField(xs.field ?? columns.find((c) => c.type === 'number' && !c.year)?.name, columns, 'value');
    const groups = [...new Set(rows.map((r) => String(r[sf])))];
    if (groups.length !== 2) throw new SpecError(`A pyramid compares exactly two groups; "${sf}" has ${groups.length}.`, 'Filter the data to two groups, or set "left" and "right" to two numeric columns.');
    [leftName, rightName] = groups;
    for (const r of rows) {
      const c = String(r[cat]);
      if (!cats.includes(c)) cats.push(c);
      const cur = vals.get(c) ?? [null, null];
      cur[String(r[sf]) === leftName ? 0 : 1] = r[vf];
      vals.set(c, cur);
    }
    left = right = vf;
  }
  if (spec.reverse) cats.reverse();
  const all = [...vals.values()].flat().filter(Number.isFinite);
  if (!all.length) throw new SpecError('No values to draw.');
  if (all.some((v) => v < 0)) throw new SpecError('Pyramid values must be non-negative.', 'Each side grows outward from the center.');
  const max = niceDomain(0, Math.max(...all), 4)[1];
  const valFmt = formatter(ctx, xs, left, { kind: 'value' });
  const tickFmt = formatter(ctx, xs, left, { kind: 'tick', ticks: linear([0, max], [0, 1]).ticks(4) });
  const hl = highlightSet(spec);
  const gutter = Math.max(...cats.map((c) => measure(c, ts.label, hl.has(c) ? 700 : 500))) + 20 * ts.s;
  const showValues = spec.labels ?? cats.length <= 14;
  const valW = showValues ? Math.max(...all.map((v) => measure(valFmt(v), ts.value, 500, { tabular: true }))) + 8 * ts.s : 4 * ts.s;
  const bandH = Math.max(18 * ts.s, Math.min(30 * ts.s, (spec.barHeight ?? 26) * ts.s));
  const cL = resolveColor(spec.colors?.[leftName] ?? spec.colors?.left, theme, theme.palette[0]);
  const cR = resolveColor(spec.colors?.[rightName] ?? spec.colors?.right, theme, theme.palette[1]);
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { top: ts.label * 2, bottom: 9 * ts.s + ts.tick * 1.4 },
    preferredPlotHeight: () => cats.length * bandH,
    minPlotHeight: 40,
  });
  const half = (plot.w - gutter) / 2;
  const cx = plot.x + half + gutter / 2;
  const sL = linear([0, max], [cx - gutter / 2, cx - gutter / 2 - (half - valW)]);
  const sR = linear([0, max], [cx + gutter / 2, cx + gutter / 2 + (half - valW)]);
  const step = plot.h / cats.length;
  const bh = Math.max(4, step * (spec.padding != null ? 1 - spec.padding : 0.72));
  const parts = [];
  // gridlines + ticks on both sides
  const tks = linear([0, max], [0, 1]).ticks(4);
  for (const t of tks) {
    for (const [s, side] of [[sL, 'l'], [sR, 'r']]) {
      const x = s(t);
      if (t > 0) parts.push(line(x, plot.y, x, plot.y + plot.h, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
      if (t > 0) parts.push(text(x, plot.y + plot.h + 9 * ts.s + ts.tick * 0.8, tickFmt(t), { fill: theme.ink2, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-num ct-tick' }));
    }
  }
  // side headers
  const sw = 10 * ts.s;
  parts.push(rect(cx - gutter / 2 - sw, plot.y - ts.label * 1.5 - sw / 2 + ts.label * 0.1, sw, sw, { fill: cL, rx: 2 * ts.s }));
  parts.push(text(cx - gutter / 2 - sw - 6 * ts.s, plot.y - ts.label * 1.1, leftName, { fill: theme.ink, fontSize: ts.label, fontWeight: 700, textAnchor: 'end' }));
  parts.push(rect(cx + gutter / 2, plot.y - ts.label * 1.5 - sw / 2 + ts.label * 0.1, sw, sw, { fill: cR, rx: 2 * ts.s }));
  parts.push(text(cx + gutter / 2 + sw + 6 * ts.s, plot.y - ts.label * 1.1, rightName, { fill: theme.ink, fontSize: ts.label, fontWeight: 700 }));
  const marks = [], labels = [];
  cats.forEach((c, i) => {
    const [a, b] = vals.get(c) ?? [null, null];
    const y = plot.y + i * step + (step - bh) / 2;
    const dim = hl.size && !hl.has(c);
    const r = Math.min(2.5 * ts.s, bh / 3);
    if (Number.isFinite(a)) {
      const x1 = sL(a);
      marks.push(barPath(x1, y, cx - gutter / 2 - x1, bh, r, 'left', { fill: cL, fillOpacity: dim ? 0.45 : 1, ...tip(`${c} · ${leftName}: ${valFmt(a)}`) }));
      if (showValues) labels.push(text(x1 - 5 * ts.s, y + bh / 2, valFmt(a), { fill: theme.ink2, fontSize: ts.value, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-num' }));
    }
    if (Number.isFinite(b)) {
      const x1 = sR(b);
      marks.push(barPath(cx + gutter / 2, y, x1 - (cx + gutter / 2), bh, r, 'right', { fill: cR, fillOpacity: dim ? 0.45 : 1, ...tip(`${c} · ${rightName}: ${valFmt(b)}`) }));
      if (showValues) labels.push(text(x1 + 5 * ts.s, y + bh / 2, valFmt(b), { fill: theme.ink2, fontSize: ts.value, dominantBaseline: 'central', class: 'ct-num' }));
    }
    labels.push(text(cx, y + bh / 2, c, { fill: hl.has(c) ? theme.ink : theme.ink2, fontSize: ts.label, fontWeight: hl.has(c) ? 700 : 500, textAnchor: 'middle', dominantBaseline: 'central' }));
  });
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-labels' }, labels));
  ctx.table = { columns: [cat, leftName, rightName], rows: cats.map((c) => [c, valFmt(vals.get(c)?.[0]), valFmt(vals.get(c)?.[1])]) };
  Object.assign(ctx.meta, { categories: cats.length });
  void asList;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const pyramid = { name: 'pyramid', render: renderPyramid };
