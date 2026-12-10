// Part-to-whole: donut (and pie), waffle, a single segmented bar ("parts") and treemap.
// Few parts, sorted, small ones folded into "Other", direct labels instead of a legend where they fit.
import { g, rect, text, path, arc, circle } from '../svg.mjs';
import { measure, wrap, truncate } from '../text.mjs';
import { formatter, standardLayout, tip, highlightSet, axisSpec, extent, orderBy, warnUnmatchedHighlight } from '../chartkit.mjs';
import { catValue } from './bar.mjs';
import { dodge } from '../labels.mjs';
import { textOn, mix } from '../color.mjs';
import { resolveColor } from '../theme.mjs';
import { SpecError, resolveField } from '../data.mjs';

// Extract [{ name, value, row }] for part-to-whole charts; sorts and folds into "Other".
export function partsData(ctx, { maxParts = 6, sortDefault = 'desc' } = {}) {
  const { spec } = ctx;
  const { cat, valFields } = catValue(ctx, false);
  const vf = valFields[0];
  const byName = new Map();
  for (const r of ctx.data.rows) {
    const n = String(r[cat] ?? '');
    if (!n) continue;
    const v = r[vf];
    if (!Number.isFinite(v)) continue;
    if (v < 0) throw new SpecError(`Part-to-whole charts need non-negative values ("${n}" is ${v}).`, 'Use a bar chart for values that can be negative.');
    byName.set(n, (byName.get(n) ?? 0) + v);
  }
  let items = [...byName].map(([name, value]) => ({ name, value }));
  if (!items.length) throw new SpecError('No values to draw.');
  const otherName = spec.otherLabel ?? 'Other';
  let other = items.find((it) => it.name.toLowerCase() === otherName.toLowerCase());
  if (other) items = items.filter((it) => it !== other);
  const sort = spec.sort ?? sortDefault;
  if (sort === 'desc' || sort === true) items.sort((a, b) => b.value - a.value);
  else if (sort === 'asc') items.sort((a, b) => a.value - b.value);
  else if (Array.isArray(sort)) orderBy(items, sort, (it) => it.name);
  const limit = spec.maxParts ?? spec.limit ?? maxParts;
  const hl = highlightSet(spec);
  if (items.length + (other ? 1 : 0) > limit) {
    const keep = [], fold = [];
    const hlCount = items.filter((it) => hl.has(it.name)).length;
    const ranked = [...items].filter((it) => !hl.has(it.name)).sort((a, b) => b.value - a.value);
    const keepSet = new Set(ranked.slice(0, Math.max(0, limit - 1 - hlCount)).map((it) => it.name));
    for (const it of items) (keepSet.has(it.name) || hl.has(it.name) ? keep : fold).push(it);
    if (fold.length) {
      ctx.warn('CT140', `${items.length + (other ? 1 : 0)} parts is too many to compare; folded ${fold.length} into "${otherName}" (${fold.map((f) => f.name).slice(0, 6).join(', ')}${fold.length > 6 ? ', …' : ''}). Set "maxParts" to change.`, 'info');
      const v = fold.reduce((a, f) => a + f.value, 0) + (other?.value ?? 0);
      other = { name: otherName, value: v, folded: fold };
    }
    items = keep;
  }
  if (other) items.push({ ...other, isOther: true });
  const total = items.reduce((a, it) => a + it.value, 0);
  if (!(total > 0)) throw new SpecError('The parts add up to zero.');
  for (const it of items) it.share = it.value / total;
  return { items, total, cat, vf };
}

function partColors(ctx, items, { shadeContext = false } = {}) {
  const { spec, theme } = ctx;
  let ci = 0;
  const hl = highlightSet(spec);
  const anyHl = items.some((it) => hl.has(it.name));
  const explicit = spec.colors || {};
  let k = 0;
  const hlList = (Array.isArray(spec.highlight) ? spec.highlight : [spec.highlight]).map(String);
  const accentSeq = [theme.accent, ...theme.palette.filter((c) => c.toLowerCase() !== theme.accent.toLowerCase())];
  if (!anyHl) warnUnmatchedHighlight(ctx, items.flatMap((it) => [it.name, ...(it.folded ?? []).map((f) => f.name)]));
  for (const it of items) {
    if (explicit[it.name] != null) it.color = resolveColor(explicit[it.name], theme);
    else if (it.isOther) it.color = anyHl ? mix(theme.context, theme.bg, 0.4) : theme.context;
    // gray parts alternate two tones where they would otherwise merge (waffle squares)
    else if (anyHl) it.color = hl.has(it.name) ? accentSeq[Math.max(0, hlList.indexOf(it.name)) % accentSeq.length] : shadeContext && ci++ % 2 ? mix(theme.context, theme.bg, 0.5) : theme.context;
    else it.color = theme.palette[k++ % theme.palette.length];
    it.role = anyHl ? (hl.has(it.name) ? 'highlight' : 'context') : 'normal';
  }
  return anyHl;
}

const pct = (share, decimals = 0) => {
  const v = share * 100;
  if (v > 0 && v < 1 && decimals === 0) return '<1%';
  return `${v.toFixed(decimals)}%`;
};

function valueText(ctx, it, mode, fmt) {
  const d = ctx.spec.decimals ?? (it.share < 0.1 && it.share >= 0.01 ? 0 : 0);
  if (mode === 'value') return fmt(it.value);
  if (mode === 'both') return `${pct(it.share, d)} · ${fmt(it.value)}`;
  return pct(it.share, d);
}

// ---------- donut / pie ----------
export function renderDonut(ctx, { pie = false } = {}) {
  const { spec, theme, ts } = ctx;
  const { items, total, vf } = partsData(ctx, { maxParts: spec.maxParts ?? 6 });
  const anyHl = partColors(ctx, items);
  const fmt = formatter(ctx, axisSpec(spec.y ?? spec.value), vf, { kind: 'value' });
  const show = spec.show ?? spec.values ?? 'percent';
  const inner = ctx.size.width - 2 * ts.pad;
  const labelMode = spec.labels === false ? 'none' : spec.labels ?? 'auto';
  const lab = items.map((it) => ({ name: it.name, val: valueText(ctx, it, show, fmt) }));
  const labelW = extent(lab.map((l) => Math.max(measure(l.name, ts.label, 600), measure(l.val, ts.label, 400, { tabular: true }))))[1] + 4 * ts.s;
  let a = 0;
  const slices = [];
  for (const it of items) {
    const a1 = a + it.share * Math.PI * 2;
    slices.push({ ...it, a0: a, a1, mid: (a + a1) / 2 });
    a = a1;
  }
  // Outside labels stack on each side of the ring, one row of lh each.
  const lh = ts.label * 2.5;
  const stackH = lh * Math.max(...[true, false].map((right) => slices.filter((sl) => (Math.sin(sl.mid) >= 0) === right).length));
  const margin = { top: 10 * ts.s, bottom: 10 * ts.s };
  const plan = (useLegend) => {
    const R = Math.min(useLegend || labelMode === 'none' ? inner / 2 : (inner - 2 * (labelW + 30 * ts.s)) / 2, (spec.radius ?? 150) * ts.s);
    const legend = useLegend ? { items: items.map((it, i) => ({ label: `${it.name} ${lab[i].val}`, color: it.color })), swatch: 'square' } : null;
    const outside = !useLegend && labelMode !== 'none';
    return { useLegend, outside, R, legend, preferredPlotHeight: () => Math.max(2 * R + (useLegend ? 0 : 16 * ts.s), outside ? stackH : 0) };
  };
  let P = plan(labelMode === 'legend' || (labelMode === 'auto' && inner - 2 * (labelW + 30 * ts.s) < 150 * ts.s));
  // Too many parts on one side to label beside the ring at this size: list them in a legend.
  if (P.outside && labelMode === 'auto') {
    const room = standardLayout({ ...ctx, warn: () => {} }, { margin, preferredPlotHeight: () => 2 * P.R + 16 * ts.s }).plot.h;
    if (stackH > room) P = plan(true);
  }
  const { useLegend, R, legend } = P;
  const { frame, plot, width, height } = standardLayout(ctx, { legend, margin, preferredPlotHeight: P.preferredPlotHeight });
  if (P.outside && stackH > plot.h + 1) ctx.warn('CT201', `The labels of ${items.length} parts do not fit beside the ${pie ? 'pie' : 'donut'} at this size. Use "labels": "legend", fewer parts or a taller size.`);
  const cx = plot.x + plot.w / 2, cy = plot.y + plot.h / 2;
  const r1 = Math.min(R, plot.h / 2 - (useLegend ? 0 : 8 * ts.s));
  const r0 = pie ? 0 : r1 * (spec.innerRadius ?? 0.6);
  const parts = [];
  const marks = slices.map((sl) => arc(cx, cy, r0, r1, sl.a0, sl.a1, { fill: sl.color, stroke: theme.bg, strokeWidth: (items.length > 1 ? 2 : 0) * ts.s, strokeLinejoin: 'round', ...tip(`${sl.name}: ${fmt(sl.value)} (${pct(sl.share, 1)})`) }));
  parts.push(g({ class: 'ct-marks' }, marks));
  // center text
  const hlItems = items.filter((it) => it.role === 'highlight');
  let center = spec.center;
  if (center == null && !pie) center = hlItems.length === 1 ? { value: pct(hlItems[0].share), label: hlItems[0].name } : { value: fmt(total), label: spec.centerLabel ?? 'Total' };
  if (center && !pie) {
    const c = typeof center === 'string' ? { value: center } : center;
    const big = Math.min(ts.big * 0.78, r0 * 0.62);
    const maxW = r0 * 1.6;
    if (c.value != null) parts.push(text(cx, cy + (c.label ? -big * 0.12 : big * 0.35), String(c.value), { fill: theme.ink, fontSize: Math.min(big, (maxW / Math.max(1, measure(String(c.value), big, 700))) * big), fontWeight: 700, textAnchor: 'middle', class: 'ct-num ct-center', letterSpacing: -0.02 * big }));
    if (c.label) wrap(String(c.label), maxW, ts.label, 500, 2).forEach((l, i) => parts.push(text(cx, cy + big * 0.42 + ts.label * (0.9 + i * 1.2), l, { fill: theme.ink2, fontSize: ts.label, fontWeight: 500, textAnchor: 'middle' })));
  }
  // outside labels with leader lines
  if (P.outside) {
    for (const side of ['right', 'left']) {
      const list = slices.filter((sl) => (side === 'right' ? Math.sin(sl.mid) >= 0 : Math.sin(sl.mid) < 0));
      const items2 = list.map((sl) => ({ sl, y: cy - Math.cos(sl.mid) * (r1 + 14 * ts.s), h: lh }));
      const pos = dodge(items2, { min: plot.y, max: plot.y + plot.h });
      items2.forEach((it, i) => {
        const { sl } = it;
        const dir = side === 'right' ? 1 : -1;
        const ex = cx + Math.sin(sl.mid) * (r1 + 3 * ts.s), ey = cy - Math.cos(sl.mid) * (r1 + 3 * ts.s);
        const kx = cx + Math.sin(sl.mid) * (r1 + 14 * ts.s);
        const ly = pos[i];
        const tx = cx + dir * (r1 + 24 * ts.s);
        parts.push(path(`M${ex.toFixed(2)},${ey.toFixed(2)}L${kx.toFixed(2)},${ly.toFixed(2)}L${(tx - dir * 5 * ts.s).toFixed(2)},${ly.toFixed(2)}`, { fill: 'none', stroke: theme.tick, strokeWidth: 1 * ts.s }));
        const isHl = sl.role === 'highlight';
        parts.push(text(tx, ly - ts.label * 0.28, sl.name, { fill: sl.role === 'context' ? theme.ink2 : theme.ink, fontSize: ts.label, fontWeight: isHl ? 700 : 600, textAnchor: side === 'right' ? 'start' : 'end' }));
        parts.push(text(tx, ly + ts.label * 0.98, valueText(ctx, sl, show, fmt), { fill: isHl ? theme.labelInk(sl.color) : theme.ink2, fontSize: ts.label, fontWeight: isHl ? 700 : 400, textAnchor: side === 'right' ? 'start' : 'end', class: 'ct-num' }));
      });
    }
  }
  if (items.length > 6) ctx.warn('CT141', `${items.length} slices are hard to compare in a ${pie ? 'pie' : 'donut'}. A sorted bar chart reads better.`);
  ctx.table = { columns: ['', vf, 'Share'], rows: items.map((it) => [it.name, fmt(it.value), pct(it.share, 1)]) };
  Object.assign(ctx.meta, { parts: items.length, total });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

// ---------- waffle ----------
function largestRemainder(shares, cells) {
  const raw = shares.map((s) => s * cells);
  const out = raw.map(Math.floor);
  let rest = cells - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < order.length && rest > 0; k++, rest--) out[order[k][1]]++;
  return out;
}

export function renderWaffle(ctx) {
  const { spec, theme, ts } = ctx;
  const cols = spec.columns ?? 10, rowsN = spec.rows ?? 10;
  const cells = cols * rowsN;
  const inner = ctx.size.width - 2 * ts.pad;
  const fmt = (v) => String(v);
  // percent mode: one waffle per row, each showing value out of 100 (or out of spec.max)
  const percentMode = spec.mode === 'percent' || spec.percent === true;
  if (percentMode) {
    const { cat, valFields } = catValue(ctx, false);
    const vf = valFields[0];
    const max = spec.max ?? 100;
    const list = ctx.data.rows.filter((r) => Number.isFinite(r[vf])).map((r) => ({ name: String(r[cat]), value: r[vf] }));
    if (spec.sort === 'desc' || spec.sort === true) list.sort((a, b) => b.value - a.value);
    else if (spec.sort === 'asc') list.sort((a, b) => a.value - b.value);
    else if (Array.isArray(spec.sort)) orderBy(list, spec.sort, (it) => it.name);
    const hl = highlightSet(spec);
    const anyHl = list.some((it) => hl.has(it.name));
    if (!anyHl) warnUnmatchedHighlight(ctx, list.map((it) => it.name));
    const n = list.length;
    const gapX = 24 * ts.s, gapY = 22 * ts.s;
    const titleH = ts.label * 2.8 + ts.big * 0.7;
    // Waffles per row, and how big each can be: as wide as the row allows, and in a fixed
    // frame no taller than its share of the height.
    const fitPer = (per, availH = Infinity) => {
      const nRows = Math.ceil(n / per);
      const slotW = (inner - gapX * (per - 1)) / per;
      const byHeight = ((availH - (nRows - 1) * gapY) / nRows - titleH) * (cols / rowsN);
      const wW = Math.min(170 * ts.s, slotW, byHeight);
      return { per, nRows, slotW, wW, cell: wW / cols, blockH: titleH + rowsN * (wW / cols) };
    };
    let W = fitPer(spec.perRow ?? Math.min(n, inner >= 600 ? 4 : 3));
    const margin = { top: 4 * ts.s };
    let layout;
    if (ctx.size.height) {
      layout = standardLayout(ctx, { margin, minPlotHeight: 40 });
      const avail = layout.plot.h;
      W = fitPer(W.per, avail);
      // a wide, short frame holds more waffles per row: take the layout with the biggest ones
      for (let per = W.per + 1; spec.perRow == null && per <= n; per++) {
        const next = fitPer(per, avail);
        if (next.wW > W.wW) W = next;
      }
      if (W.wW < 50 * ts.s) ctx.warn('CT201', `The waffles are too small at this size (${Math.round(W.wW)}px wide). Use a taller size or fewer rows of data.`);
      W.wW = Math.max(W.wW, 10 * cols * 0.4);
      W.cell = W.wW / cols;
      W.blockH = titleH + rowsN * W.cell;
    } else {
      layout = standardLayout(ctx, { margin, preferredPlotHeight: () => W.nRows * W.blockH + (W.nRows - 1) * gapY, minPlotHeight: 40 });
    }
    const { frame, plot, width, height } = layout;
    const { per, slotW, cell, blockH } = W;
    const bigSize = Math.min(ts.big * 0.72, slotW * 0.4);
    const parts = [];
    const valFmt = formatter(ctx, axisSpec(spec.y ?? spec.value), vf, { kind: 'value' });
    list.forEach((it, i) => {
      const r = Math.floor(i / per), c = i % per;
      const x0 = plot.x + c * (slotW + gapX), y0 = plot.y + r * (blockH + gapY);
      const filled = Math.round(Math.max(0, Math.min(1, it.value / max)) * cells);
      const color = anyHl && !hl.has(it.name) ? mix(theme.context, theme.ink, 0.25) : theme.accent;
      parts.push(text(x0, y0 + ts.big * 0.7, max === 100 && !spec.format ? `${+it.value.toFixed(spec.decimals ?? 0)}%` : valFmt(it.value), { fill: theme.labelInk(color), fontSize: bigSize, fontWeight: 700, class: 'ct-num', letterSpacing: -0.02 * bigSize }));
      wrap(it.name, slotW, ts.label, 600, 2).forEach((l, k) => parts.push(text(x0, y0 + ts.big * 0.7 + ts.label * (1.5 + k * 1.2), l, { fill: theme.ink2, fontSize: ts.label, fontWeight: 600 })));
      const sq = [];
      for (let k = 0; k < cells; k++) {
        const cc = Math.floor(k / rowsN), rr = rowsN - 1 - (k % rowsN);
        sq.push(rect(x0 + cc * cell + 1, y0 + titleH + rr * cell + 1, cell - 2, cell - 2, { fill: k < filled ? color : theme.neutral, rx: Math.min(2 * ts.s, cell / 5) }));
      }
      parts.push(g({ class: 'ct-marks', ...tip(`${it.name}: ${valFmt(it.value)}`) }, sq));
    });
    ctx.table = { columns: [cat, vf], rows: list.map((it) => [it.name, valFmt(it.value)]) };
    Object.assign(ctx.meta, { waffles: n });
    void fmt;
    return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
  }
  const { items, total, vf } = partsData(ctx, { maxParts: spec.maxParts ?? 7 });
  partColors(ctx, items, { shadeContext: true });
  const counts = largestRemainder(items.map((it) => it.share), cells);
  const valFmt = formatter(ctx, axisSpec(spec.y ?? spec.value), vf, { kind: 'value' });
  const show = spec.show ?? 'percent';
  const side = Math.min(inner, 360 * ts.s);
  const labelLines = (it) => [it.name, valueText(ctx, it, show, valFmt)];
  const labelW = extent(items.map((it) => Math.max(...labelLines(it).map((l, i) => measure(l, ts.label, i === 0 ? 600 : 400)))))[1] + 18 * ts.s;
  const legendSpec = { items: items.map((it) => ({ label: `${it.name} ${valueText(ctx, it, show, valFmt)}`, color: it.color })), swatch: 'square' };
  const margin = { top: 4 * ts.s };
  // The cell size, the labels beside the grid or a legend above it, and the layout. In a fixed
  // frame the grid is also no taller than the plot.
  const plan = (legend) => {
    const layout = ctx.size.height ? standardLayout(ctx, { legend, margin, minPlotHeight: 40 }) : null;
    let cell = Math.min(side / cols, (spec.cellSize ?? 30) * ts.s);
    if (layout) cell = Math.max(4 * ts.s, Math.min(cell, layout.plot.h / rowsN));
    const direct = spec.labels !== false && inner - cols * cell - 26 * ts.s >= Math.min(labelW, 150 * ts.s) && items.length * ts.label * 2.7 <= rowsN * cell + ts.label * 2;
    return { layout, cell, direct };
  };
  let P = plan(null);
  if (!P.direct) {
    P = plan(legendSpec);
    P.direct = false;
  }
  const { cell, direct } = P;
  const gridW = cols * cell;
  const legend = direct ? null : legendSpec;
  const { frame, plot, width, height } = P.layout ?? standardLayout(ctx, { legend, margin, preferredPlotHeight: () => rowsN * cell, minPlotHeight: 40 });
  const parts = [];
  const x0 = plot.x, y0 = plot.y;
  const fillCols = spec.fill !== 'rows';
  let k = 0;
  items.forEach((it, idx) => {
    const sq = [];
    for (let j = 0; j < counts[idx]; j++, k++) {
      const cc = fillCols ? Math.floor(k / rowsN) : k % cols;
      const rr = fillCols ? k % rowsN : Math.floor(k / cols);
      sq.push(rect(x0 + cc * cell + 1, y0 + rr * cell + 1, cell - 2, cell - 2, { fill: it.color, rx: Math.min(2.5 * ts.s, cell / 5) }));
    }
    parts.push(g({ class: 'ct-marks', ...tip(`${it.name}: ${valFmt(it.value)} (${pct(it.share, 1)})`) }, sq));
  });
  if (direct) {
    // a side legend in fill order, aligned to the top of the grid; a long name takes a second
    // line when the grid is tall enough for it, and is shortened only when it is not
    const lx = x0 + gridW + 26 * ts.s;
    const room = plot.x + plot.w - lx - 20 * ts.s;
    const lh = ts.label * 1.3;
    const step = Math.min(ts.label * 3, (rowsN * cell) / items.length);
    const weight = (it) => (it.role === 'highlight' ? 700 : 600);
    let names = items.map((it) => wrap(it.name, room, ts.label, weight(it), 2));
    if (items.length * step + names.reduce((a, n) => a + (n.length - 1) * lh, 0) > rowsN * cell + ts.label) {
      names = items.map((it) => [truncate(it.name, room, ts.label, weight(it))]);
    }
    let y = y0 + ts.label * 0.9;
    items.forEach((it, i) => {
      const isHl = it.role === 'highlight';
      parts.push(rect(lx, y - ts.label * 0.78, 10 * ts.s, 10 * ts.s, { fill: it.color, rx: 2 * ts.s }));
      names[i].forEach((l, k) => parts.push(text(lx + 17 * ts.s, y + k * lh, l, { fill: theme.ink, fontSize: ts.label, fontWeight: weight(it) })));
      const vy = y + names[i].length * lh;
      parts.push(text(lx + 17 * ts.s, vy, valueText(ctx, it, show, valFmt), { fill: isHl ? theme.labelInk(it.color) : theme.ink2, fontSize: ts.label, fontWeight: isHl ? 700 : 400, class: 'ct-num' }));
      y += step + (names[i].length - 1) * lh;
    });
  }
  ctx.table = { columns: ['', vf, 'Share', 'Squares'], rows: items.map((it, i) => [it.name, valFmt(it.value), pct(it.share, 1), counts[i]]) };
  Object.assign(ctx.meta, { parts: items.length, total, cells });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

// ---------- parts: one segmented 100% bar ----------
export function renderParts(ctx) {
  const { spec, theme, ts } = ctx;
  const { items, total, vf } = partsData(ctx, { maxParts: spec.maxParts ?? 7, sortDefault: spec.sort ?? 'none' });
  partColors(ctx, items);
  const valFmt = formatter(ctx, axisSpec(spec.y ?? spec.value), vf, { kind: 'value' });
  const show = spec.show ?? 'percent';
  const barH = (spec.barHeight ?? 34) * ts.s;
  const inner = ctx.size.width - 2 * ts.pad;
  const gap = 2 * ts.s;
  let x = 0;
  const segs = items.map((it, i) => {
    const w = it.share * inner;
    const s = { it, x0: x, w, drawW: Math.max(0.5, w - (i === items.length - 1 ? 0 : gap)) };
    x += w;
    return s;
  });
  // Label rows above the bar, row 0 on top. A label starts at its segment's start, or ends at
  // the segment's end when it would run past the bar. Its tick runs down through every row
  // below it, so it must not cross a label there; rows can be added at any depth.
  const lblH = ts.label * 2.5;
  const placed = [];
  let nRows = 0;
  const free = (c, row, newRow) => placed.every((p) => {
    if (p.row === row && !newRow) return p.x1 + 10 * ts.s <= c.x0 || c.x1 + 10 * ts.s <= p.x0;
    const [tick, box] = p.row < row ? [p.tick, c] : [c.tick, p];
    return tick < box.x0 - 3 * ts.s || tick > box.x1 + 3 * ts.s;
  });
  for (const s of segs) {
    const w = Math.max(measure(s.it.name, ts.label, 700), measure(valueText(ctx, s.it, show, valFmt), ts.label, 400, { tabular: true }));
    const end = s.x0 + s.drawW;
    let lx = s.x0 + 1;
    if (lx + w > inner) lx = Math.max(0, inner - w);
    // shifted left past its own tick: end it at the segment's end instead, where it fits
    const c = lx + 5 * ts.s > s.x0 + 0.5 || end - 1 - 5 * ts.s - w < 0
      ? { lx, tick: s.x0 + 0.5, x0: lx + 5 * ts.s, x1: lx + 5 * ts.s + w }
      : { end: true, tick: end - 0.5, x0: end - 1 - 5 * ts.s - w, x1: end - 1 - 5 * ts.s };
    let row = 0;
    while (row < nRows && !free(c, row, false)) row++;
    if (row === nRows) {
      while (row > 0 && !free(c, row, true)) row--;
      if (!free(c, row, true)) row = nRows;
      for (const p of placed) if (p.row >= row) p.row++;
      nRows++;
    }
    c.row = row;
    placed.push(c);
    s.label = c;
  }
  nRows = Math.max(1, nRows);
  const { frame, plot, width, height } = standardLayout(ctx, { margin: { top: nRows * lblH + 6 * ts.s }, preferredPlotHeight: () => barH, minPlotHeight: 10 });
  const parts = [];
  const top = plot.y;
  for (const s of segs) {
    const sx = plot.x + s.x0;
    const w = s.drawW;
    const isFirst = s === segs[0], isLast = s === segs[segs.length - 1];
    const r = 3 * ts.s;
    const d = `M${(sx + (isFirst ? r : 0)).toFixed(2)},${top.toFixed(2)}H${(sx + w - (isLast ? r : 0)).toFixed(2)}${isLast ? `Q${(sx + w).toFixed(2)},${top.toFixed(2)} ${(sx + w).toFixed(2)},${(top + r).toFixed(2)}V${(top + barH - r).toFixed(2)}Q${(sx + w).toFixed(2)},${(top + barH).toFixed(2)} ${(sx + w - r).toFixed(2)},${(top + barH).toFixed(2)}` : `V${(top + barH).toFixed(2)}`}H${(sx + (isFirst ? r : 0)).toFixed(2)}${isFirst ? `Q${sx.toFixed(2)},${(top + barH).toFixed(2)} ${sx.toFixed(2)},${(top + barH - r).toFixed(2)}V${(top + r).toFixed(2)}Q${sx.toFixed(2)},${top.toFixed(2)} ${(sx + r).toFixed(2)},${top.toFixed(2)}` : `V${top.toFixed(2)}`}Z`;
    parts.push(path(d, { fill: s.it.color, ...tip(`${s.it.name}: ${valFmt(s.it.value)} (${pct(s.it.share, 1)})`) }));
    const { lx, row, end } = s.label;
    const ly = top - 6 * ts.s - (nRows - 1 - row) * lblH;
    // tick from label to segment; the text starts right of it, or ends left of it at the segment's end
    const tickX = end ? sx + w - 0.5 : sx + 0.5;
    const tx = end ? tickX - 0.5 - 5 * ts.s : plot.x + lx + 5 * ts.s;
    const anchor = end ? 'end' : null;
    parts.push(path(`M${tickX.toFixed(2)},${(top - 1).toFixed(2)}V${(ly - lblH + ts.label * 0.25).toFixed(2)}`, { stroke: s.it.role === 'context' ? theme.tick : s.it.color, strokeWidth: 1.25 * ts.s, fill: 'none' }));
    const isHl = s.it.role === 'highlight';
    parts.push(text(tx, ly - lblH + ts.label * 1.0, s.it.name, { fill: theme.ink, fontSize: ts.label, fontWeight: isHl ? 700 : 600, textAnchor: anchor }));
    parts.push(text(tx, ly - lblH + ts.label * 2.15, valueText(ctx, s.it, show, valFmt), { fill: isHl ? theme.labelInk(s.it.color) : theme.ink2, fontSize: ts.label, fontWeight: isHl ? 700 : 400, class: 'ct-num', textAnchor: anchor }));
  }
  ctx.table = { columns: ['', vf, 'Share'], rows: items.map((it) => [it.name, valFmt(it.value), pct(it.share, 1)]) };
  Object.assign(ctx.meta, { parts: items.length, total });
  void textOn;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

// ---------- treemap ----------
function worst(areas, side) {
  const s = areas.reduce((a, b) => a + b, 0);
  const [mn, mx] = extent(areas);
  return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
}

export function squarify(items, x, y, w, h) {
  const total = items.reduce((a, it) => a + it.value, 0);
  if (!(total > 0) || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  let rest = items.filter((it) => it.value > 0).map((it) => ({ ...it, area: it.value * scale }));
  const out = [];
  while (rest.length) {
    const side = Math.min(w, h);
    let row = [rest[0]];
    let best = worst([rest[0].area], side);
    let i = 1;
    while (i < rest.length) {
      const cand = [...row, rest[i]];
      const wv = worst(cand.map((r) => r.area), side);
      if (wv > best) break;
      row = cand;
      best = wv;
      i++;
    }
    const rowArea = row.reduce((a, r) => a + r.area, 0);
    if (w >= h) {
      const sw = rowArea / h;
      let cy = y;
      for (const r of row) {
        const rh = r.area / sw;
        out.push({ ...r, x, y: cy, w: sw, h: rh });
        cy += rh;
      }
      x += sw;
      w -= sw;
    } else {
      const sh = rowArea / w;
      let cx = x;
      for (const r of row) {
        const rw = r.area / sh;
        out.push({ ...r, x: cx, y, w: rw, h: sh });
        cx += rw;
      }
      y += sh;
      h -= sh;
    }
    rest = rest.slice(row.length);
  }
  return out;
}

export function renderTreemap(ctx) {
  const { spec, theme, ts } = ctx;
  const { columns, rows } = ctx.data;
  const { cat, valFields } = catValue(ctx, false);
  const vf = valFields[0];
  const groupField = spec.group ? resolveField(spec.group, columns, 'group') : spec.series ? resolveField(spec.series, columns, 'series') : null;
  const hl = highlightSet(spec);
  // rows naming the same leaf are summed into one rectangle, as bar and parts charts sum them
  const byLeaf = new Map();
  for (const r of rows) {
    if (!(Number.isFinite(r[vf]) && r[vf] > 0)) continue;
    const l = { name: String(r[cat]), value: r[vf], group: groupField ? String(r[groupField]) : null };
    const key = JSON.stringify([l.group, l.name]);
    if (byLeaf.has(key)) byLeaf.get(key).value += l.value;
    else byLeaf.set(key, l);
  }
  const leaves = [...byLeaf.values()];
  if (!leaves.length) throw new SpecError('A treemap needs positive values.');
  leaves.sort((a, b) => b.value - a.value);
  const total = leaves.reduce((a, l) => a + l.value, 0);
  const valFmt = formatter(ctx, axisSpec(spec.y ?? spec.value), vf, { kind: 'value' });
  let groups = groupField ? [...new Set(leaves.map((l) => l.group))] : [];
  const gTotal = new Map(groups.map((gname) => [gname, leaves.filter((l) => l.group === gname).reduce((a, l) => a + l.value, 0)]));
  groups.sort((a, b) => gTotal.get(b) - gTotal.get(a));
  const gColor = new Map();
  const anyHl = leaves.some((l) => hl.has(l.name) || (l.group && hl.has(l.group)));
  if (!anyHl) warnUnmatchedHighlight(ctx, [...leaves.map((l) => l.name), ...groups]);
  groups.forEach((gname, i) => gColor.set(gname, spec.colors?.[gname] ? resolveColor(spec.colors[gname], theme) : theme.palette[i % theme.palette.length]));
  for (const l of leaves) {
    const isHl = hl.has(l.name) || (l.group && hl.has(l.group));
    l.role = anyHl ? (isHl ? 'highlight' : 'context') : 'normal';
    l.color = anyHl ? (isHl ? (l.group && !hl.has(l.name) ? gColor.get(l.group) : theme.accent) : mix(theme.context, theme.bg, 0.15)) : l.group ? gColor.get(l.group) : theme.seq;
  }
  const legend = groups.length > 1 && spec.legend !== false ? { items: groups.map((gname) => ({ label: gname, color: anyHl && !hl.has(gname) ? theme.context : gColor.get(gname) })), swatch: 'square' } : null;
  const { frame, plot, width, height } = standardLayout(ctx, { legend, preferredPlotHeight: (w) => Math.min(w * 0.62, 480 * ts.s) });
  const gap = 2 * ts.s;
  let rects;
  if (groups.length) {
    const gRects = squarify(groups.map((gname) => ({ name: gname, value: gTotal.get(gname) })), plot.x, plot.y, plot.w, plot.h);
    rects = gRects.flatMap((gr) => squarify(leaves.filter((l) => l.group === gr.name), gr.x + gap, gr.y + gap, gr.w - 2 * gap, gr.h - 2 * gap));
  } else rects = squarify(leaves, plot.x, plot.y, plot.w, plot.h);
  const parts = [];
  const cellsOut = [];
  for (const r of rects) {
    const x = r.x + gap / 2, y = r.y + gap / 2, w = Math.max(0.5, r.w - gap), h = Math.max(0.5, r.h - gap);
    cellsOut.push(rect(x, y, w, h, { fill: r.color, rx: Math.min(2 * ts.s, w / 4, h / 4), ...tip(`${r.group ? r.group + ' · ' : ''}${r.name}: ${valFmt(r.value)} (${pct(r.value / total, 1)})`) }));
    const ink = textOn(r.color, '#ffffff', theme.dark ? '#121417' : theme.ink);
    const pad = 6 * ts.s;
    let nameSize = Math.min(ts.label * 1.15, Math.max(ts.small, Math.sqrt(w * h) / 9));
    const fitsAt = (fs) => String(r.name).split(/\s+/).every((wd) => measure(wd, fs, 600) <= w - 2 * pad);
    for (const fs of [nameSize, ts.small, ts.small * 0.9]) if (fitsAt(fs)) { nameSize = fs; break; }
    const nameLines = wrap(r.name, w - 2 * pad, nameSize, 600, 3);
    const valStr = spec.show === 'value' ? valFmt(r.value) : spec.show === 'both' ? `${valFmt(r.value)} · ${pct(r.value / total)}` : pct(r.value / total);
    const needH = nameLines.length * nameSize * 1.15 + ts.small * 1.5 + pad;
    const wordsFit = String(r.name).split(/\s+/).every((wd) => measure(wd, nameSize, 600) <= w - 2 * pad);
    const fitsName = wordsFit && nameLines.every((l) => !l.endsWith('…')) && w >= Math.max(...nameLines.map((l) => measure(l, nameSize, 600))) + 2 * pad && h >= nameLines.length * nameSize * 1.15 + pad * 1.2;
    if (fitsName) {
      nameLines.forEach((l, i) => cellsOut.push(text(x + pad, y + pad + nameSize * (0.85 + i * 1.15), l, { fill: ink, fontSize: nameSize, fontWeight: 600, pointerEvents: 'none' })));
      if (h >= needH && w >= measure(valStr, ts.small) + 2 * pad) cellsOut.push(text(x + pad, y + pad + nameSize * (nameLines.length * 1.15) + ts.small * 0.95, valStr, { fill: ink, fillOpacity: 0.85, fontSize: ts.small, class: 'ct-num', pointerEvents: 'none' }));
    }
  }
  parts.push(g({ class: 'ct-marks' }, cellsOut));
  ctx.table = { columns: [groupField, cat, vf, 'Share'].filter(Boolean), rows: leaves.map((l) => [groupField ? l.group : null, l.name, valFmt(l.value), pct(l.value / total, 1)].filter((_, i) => i > 0 || groupField)) };
  Object.assign(ctx.meta, { leaves: leaves.length, groups: groups.length, total });
  void circle;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const donut = { name: 'donut', render: (ctx) => renderDonut(ctx) };
export const pie = { name: 'pie', render: (ctx) => renderDonut(ctx, { pie: true }) };
export const waffle = { name: 'waffle', render: renderWaffle };
export const parts = { name: 'parts', render: renderParts };
export const treemap = { name: 'treemap', render: renderTreemap };
