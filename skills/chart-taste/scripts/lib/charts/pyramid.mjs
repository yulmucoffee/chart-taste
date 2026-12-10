// Pyramid / butterfly: two groups compared back to back across the same categories
// (population by age and sex, survey answers by party). Category labels sit in the center gutter.
import { g, text, textLines, line, rect, bar as barPath } from '../svg.mjs';
import { measure, wrap } from '../text.mjs';
import { linear, niceDomain } from '../scales.mjs';
import { axisSpec, asList, formatter, standardLayout, tip, highlightSet, extent, warnUnmatchedHighlight } from '../chartkit.mjs';
import { resolveColor } from '../theme.mjs';
import { SpecError, resolveField } from '../data.mjs';

// Rows that repeat a category and side are summed, as in bar charts.
const add = (a, b) => (Number.isFinite(a) ? (Number.isFinite(b) ? a + b : a) : b);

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
      const cur = vals.get(c) ?? [null, null];
      vals.set(c, [add(cur[0], r[left]), add(cur[1], r[right])]);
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
      const k = String(r[sf]) === leftName ? 0 : 1;
      cur[k] = add(cur[k], r[vf]);
      vals.set(c, cur);
    }
    left = right = vf;
  }
  if (spec.reverse) cats.reverse();
  const all = [...vals.values()].flat().filter(Number.isFinite);
  if (!all.length) throw new SpecError('No values to draw.');
  if (all.some((v) => v < 0)) throw new SpecError('Pyramid values must be non-negative.', 'Each side grows outward from the center.');
  const max = niceDomain(0, extent(all)[1], 4)[1];
  const valFmt = formatter(ctx, xs, left, { kind: 'value' });
  const tickFmt = formatter(ctx, xs, left, { kind: 'tick', ticks: linear([0, max], [0, 1]).ticks(4) });
  const hl = highlightSet(spec);
  const anyHl = cats.some((c) => hl.has(c));
  warnUnmatchedHighlight(ctx, cats);
  // the center gutter takes at most about a third of the width; longer names wrap to two lines
  const weight = (c) => (hl.has(c) ? 700 : 500);
  const catLines = new Map(cats.map((c) => [c, wrap(c, (ctx.size.width - 2 * ts.pad) * 0.35 - 20 * ts.s, ts.label, weight(c), 2)]));
  const lh = ts.label * 1.15;
  const gutter = extent(cats.map((c) => Math.max(...catLines.get(c).map((l) => measure(l, ts.label, weight(c))))))[1] + 20 * ts.s;
  const showValues = spec.labels ?? cats.length <= 14;
  const valW = showValues ? extent(all.map((v) => measure(valFmt(v), ts.value, 500, { tabular: true })))[1] + 8 * ts.s : 4 * ts.s;
  const twoLines = cats.some((c) => catLines.get(c).length > 1);
  const bandH = Math.max(twoLines ? lh * 2 + 10 * ts.s : 18 * ts.s, Math.min(30 * ts.s, (spec.barHeight ?? 26) * ts.s));
  const cL = resolveColor(spec.colors?.[leftName] ?? spec.colors?.left, theme, theme.palette[0]);
  const cR = resolveColor(spec.colors?.[rightName] ?? spec.colors?.right, theme, theme.palette[1]);
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { top: ts.label * 2, bottom: 9 * ts.s + ts.tick * 1.4 },
    preferredPlotHeight: () => cats.length * bandH,
    minPlotHeight: 40,
  });
  const half = (plot.w - gutter) / 2;
  if (half - valW < 60 * ts.s) ctx.warn('CT201', `Each side of the pyramid has only ${Math.round(Math.max(0, half - valW))}px for its bars. Shorten the category names or use a wider size.`);
  const cx = plot.x + half + gutter / 2;
  const sL = linear([0, max], [cx - gutter / 2, cx - gutter / 2 - (half - valW)]);
  const sR = linear([0, max], [cx + gutter / 2, cx + gutter / 2 + (half - valW)]);
  const step = plot.h / cats.length;
  const bh = Math.max(4, step * (spec.padding != null ? 1 - spec.padding : 0.72));
  const parts = [];
  // gridlines + ticks on both sides
  // drop ticks (keeping the outermost) until their labels stop touching
  const all4 = linear([0, max], [0, 1]).ticks(4).filter((t) => t > 0);
  let tks;
  for (let k = 1; ; k++) {
    tks = all4.filter((_, i) => (all4.length - 1 - i) % k === 0);
    const ws = tks.map((t) => measure(tickFmt(t), ts.tick));
    if (tks.length <= 1 || tks.every((t, i) => i === 0 || sR(t) - sR(tks[i - 1]) >= (ws[i] + ws[i - 1]) / 2 + 6 * ts.s)) break;
  }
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
    const dim = anyHl && !hl.has(c);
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
    const ls = catLines.get(c);
    const attrs = { fill: hl.has(c) ? theme.ink : theme.ink2, fontSize: ts.label, fontWeight: weight(c), textAnchor: 'middle', dominantBaseline: 'central' };
    labels.push(ls.length > 1 ? textLines(cx, y + bh / 2 - ((ls.length - 1) * lh) / 2, ls, lh, attrs) : text(cx, y + bh / 2, c, attrs));
  });
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-labels' }, labels));
  ctx.table = { columns: [cat, leftName, rightName], rows: cats.map((c) => [c, valFmt(vals.get(c)?.[0]), valFmt(vals.get(c)?.[1])]) };
  Object.assign(ctx.meta, { categories: cats.length });
  void asList;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const pyramid = { name: 'pyramid', render: renderPyramid };
