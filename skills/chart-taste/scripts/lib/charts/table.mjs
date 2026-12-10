// Editorial table: right-aligned tabular numbers, hairline rules, a strong header rule, highlighted
// rows, and optional inline bars, heat-shaded cells and sparklines.
import { g, rect, text, line, path, circle, linePath } from '../svg.mjs';
import { measure, truncate } from '../text.mjs';
import { linear } from '../scales.mjs';
import { formatter, standardLayout, highlightSet, asList, barContextColor, extent, warnUnmatchedHighlight } from '../chartkit.mjs';
import { classedScale } from '../colorscale.mjs';
import { textOn, mix } from '../color.mjs';
import { formatDate, datePatterns } from '../format.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';

const sparkOf = (v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : typeof v === 'string' ? v.split(/[\s,;|]+/).map(Number).filter(Number.isFinite) : null);

export function renderTable(ctx) {
  const { spec, theme, ts } = ctx;
  const { columns } = ctx.data;
  let rows = ctx.data.rows.map((r, i) => ({ ...r, __i: i }));   // __i: the row in the raw data
  const raw = ctx.data.raw ?? null;
  const barSet = new Set(asList(spec.bars ?? spec.bar).map((f) => resolveField(f, columns, 'bars')));
  const heatSet = new Set(asList(spec.heat).map((f) => resolveField(f, columns, 'heat')));
  const sparkSet = new Set(asList(spec.spark ?? spec.sparklines).map((f) => resolveField(f, columns, 'spark')));
  let cols = (spec.columns ?? columns.map((c) => c.name)).map((c) => (typeof c === 'string' ? { field: c } : { ...c }));
  for (const c of cols) {
    c.field = resolveField(c.field, columns, 'column');
    c.info = colInfo(columns, c.field);
    c.label = c.label ?? c.title ?? c.field;
    c.bar = c.bar ?? barSet.has(c.field);
    c.heat = c.heat ?? heatSet.has(c.field);
    c.spark = c.spark ?? sparkSet.has(c.field);
    c.numeric = c.info.type === 'number' && !c.info.year;
    c.align = c.align ?? (c.numeric || c.info.year ? 'right' : 'left');
    if (c.numeric) c.fmt = formatter(ctx, c, c.field, { kind: 'value' });
    else if (c.info.type === 'date') c.fmt = (v) => (Number.isFinite(v) ? formatDate(v, c.format ?? datePatterns(ctx.locale).full, ctx.locale) : '');
    else c.fmt = (v) => (v == null ? '' : String(v));
  }
  // sort
  if (spec.sort) {
    const s = typeof spec.sort === 'string' ? { field: spec.sort.replace(/^-/, ''), order: spec.sort.startsWith('-') ? 'desc' : 'asc' } : spec.sort;
    const f = resolveField(s.field, columns, 'sort');
    const dir = (s.order ?? 'desc') === 'desc' ? -1 : 1;
    rows.sort((a, b) => {
      const va = a[f], vb = b[f];
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }
  if (spec.limit) rows = rows.slice(0, spec.limit);
  if (!rows.length) throw new SpecError('The table has no rows.');
  const keyField = spec.key ? resolveField(spec.key, columns, 'key') : cols.find((c) => !c.numeric)?.field ?? cols[0].field;
  const hl = highlightSet(spec);
  const anyHl = rows.some((r) => hl.has(String(r[keyField])));
  if (!anyHl) warnUnmatchedHighlight(ctx, rows.map((r) => r[keyField]));
  const rank = spec.rank ? { field: '__rank', label: typeof spec.rank === 'string' ? spec.rank : '#', align: 'right', numeric: false, fmt: (v) => String(v), info: {} } : null;
  if (rank) cols = [rank, ...cols];
  rows.forEach((r, i) => (r.__rank = i + 1));

  // per-column scales
  for (const c of cols) {
    if (c.bar && c.numeric) {
      const vals = rows.map((r) => r[c.field]).filter(Number.isFinite);
      c.max = Math.max(extent(vals.map(Math.abs))[1], 1e-9);
      c.signed = vals.some((v) => v < 0) && vals.some((v) => v > 0);
    }
    if (c.heat && c.numeric) c.cs = classedScale(rows.map((r) => r[c.field]), { theme, classes: c.classes ?? 5, diverging: c.diverging, midpoint: c.midpoint ?? 0 });
  }
  // widths, measured in the weight each cell is drawn in: highlighted rows bold, the key column
  // semibold
  const padX = 10 * ts.s;
  const fsz = ts.label;
  const keyCol = cols.find((c) => c.field === keyField);
  const weightOf = (c, r) => (hl.has(String(r[keyField])) ? 700 : c === keyCol ? 600 : 400);
  for (const c of cols) {
    const head = measure(String(c.label), ts.small, 600);
    const cells = rows.map((r) => measure(c.spark ? '' : c.fmt(r[c.field]), fsz, weightOf(c, r), { tabular: c.numeric }));
    c.textW = Math.max(extent(cells)[1], 0);
    c.headW = head + padX * 2;
    c.w = Math.max(head, c.textW) + padX * 2;
    if (c.bar) {
      c.barW = 90 * ts.s;
      c.w = Math.max(head + padX * 2, c.textW + padX * 2 + 8 * ts.s + c.barW);
    }
    if (c.spark) c.w = Math.max(head + padX * 2, 96 * ts.s);
  }
  const inner = ctx.size.width - 2 * ts.pad;
  let total = cols.reduce((a, c) => a + c.w, 0);
  if (total < inner) {
    let slack = inner - total;
    const barCols = cols.filter((c) => c.bar);
    for (const c of barCols) {
      const add = Math.min(slack / barCols.length, 200 * ts.s - c.barW);
      if (add > 0) {
        c.barW += add;
        c.w += add;
      }
    }
    total = cols.reduce((a, c) => a + c.w, 0);
    slack = inner - total;
    const first = cols.find((c) => !c.numeric && c !== rank) ?? cols[0];
    if (slack > 0) first.w += slack;
  } else if (total > inner) {
    // Too wide: shorten the bars first, since a shorter bar still reads; then narrow the text
    // columns (their text is shortened with "…"), then the bars and sparklines to their
    // minimums, each no narrower than its header.
    let over = total - inner;
    const bars = cols.filter((c) => c.bar && c.numeric);
    const shrinkBar = (min) => [bars, (c) => Math.min(c.barW - min * ts.s, c.w - c.headW), (c, d) => { c.barW -= d; c.w -= d; }];
    const steps = [
      shrinkBar(60),
      [cols.filter((c) => !c.numeric && !c.spark && c !== rank), (c) => c.w - 70 * ts.s, (c, d) => { c.w -= d; }],
      shrinkBar(36),
      [cols.filter((c) => c.spark), (c) => c.w - Math.max(56 * ts.s, c.headW), (c, d) => { c.w -= d; }],
    ];
    for (const [list, room, take] of steps) {
      const slackTotal = list.reduce((a, c) => a + Math.max(0, room(c)), 0);
      if (over <= 0 || slackTotal <= 0) continue;
      const cut = Math.min(over, slackTotal);
      for (const c of list) take(c, (Math.max(0, room(c)) / slackTotal) * cut);
      over -= cut;
    }
    if (over > 0.5) ctx.warn('CT160', 'The table is wider than the chart. Drop columns or use a wider size.');
  }
  let rowH = (spec.rowHeight ?? 34) * ts.s;
  const headH = ts.small * 2.6;
  const moreH = ts.small * 2.4;
  const allRows = rows;
  let layout;
  if (ctx.size.height) {
    // A fixed frame: tighten the rows to fit, down to a readable minimum; past that, show the
    // rows that fit and say how many more there are.
    layout = standardLayout(ctx, { margin: { top: 0 }, minPlotHeight: 20 });
    const avail = layout.plot.h - headH - 2 * ts.s;
    if (rows.length * rowH > avail && spec.rowHeight == null) rowH = Math.max(Math.max(ts.label * 1.75, 22 * ts.s), avail / rows.length);
    if (rows.length * rowH > avail + 0.5) {
      const fit = Math.max(1, Math.floor((avail - moreH) / rowH));
      rows = rows.slice(0, fit);
      ctx.warn('CT202', `${allRows.length - fit} of ${allRows.length} table rows don't fit at this size and are left out. Use "limit", a taller size or the default size, which grows to fit.`);
    }
  } else {
    layout = standardLayout(ctx, { margin: { top: 0 }, preferredPlotHeight: () => headH + rows.length * rowH + 2 * ts.s, minPlotHeight: 20 });
  }
  const { frame, plot, width, height } = layout;
  const parts = [];
  // header
  let x = plot.x;
  for (const c of cols) {
    const tx = c.align === 'right' ? x + c.w - padX : c.align === 'center' ? x + c.w / 2 : x + padX;
    const hx = c.bar && c.align === 'right' ? x + padX + c.textW : tx;
    parts.push(text(c.bar ? (c.align === 'right' ? hx : x + padX) : tx, plot.y + headH - ts.small * 0.85, truncate(String(c.label), c.w - padX * 2, ts.small, 600), { fill: theme.ink2, fontSize: ts.small, fontWeight: 600, textAnchor: c.bar ? (c.align === 'right' ? 'end' : 'start') : c.align === 'right' ? 'end' : c.align === 'center' ? 'middle' : 'start', class: 'ct-th' }));
    x += c.w;
  }
  parts.push(line(plot.x, plot.y + headH, plot.x + plot.w, plot.y + headH, { stroke: theme.axis, strokeWidth: 1.25 * ts.s }));
  const body = [];
  const shortened = new Set(); // columns with a value cut to fit
  rows.forEach((r, i) => {
    const y0 = plot.y + headH + i * rowH;
    const cy = y0 + rowH / 2;
    const isHl = hl.has(String(r[keyField]));
    if (isHl) body.push(rect(plot.x, y0 + 1, plot.w, rowH - 1, { fill: mix(theme.accent, theme.bg, theme.dark ? 0.86 : 0.9) }));
    let cx = plot.x;
    for (const c of cols) {
      const v = r[c.field];
      if (c.heat && c.cs && Number.isFinite(v)) body.push(rect(cx + 2 * ts.s, y0 + 3 * ts.s, c.w - 4 * ts.s, rowH - 6 * ts.s, { fill: c.cs.color(v), rx: 2 * ts.s }));
      const ink = c.heat && c.cs && Number.isFinite(v) ? textOn(c.cs.color(v), '#ffffff', theme.dark ? '#121417' : theme.ink) : c === rank ? theme.ink3 : isHl ? theme.ink : c.numeric ? theme.ink : theme.ink;
      const weight = weightOf(c, r);
      if (c.spark) {
        const sv = sparkOf(raw ? raw[r.__i]?.[c.field] : v) ?? sparkOf(v);
        if (sv && sv.length > 1) {
          const sx = linear([0, sv.length - 1], [cx + padX, cx + c.w - padX - 3 * ts.s]);
          const [lo, hi] = extent(sv);
          const sy = linear([lo, hi === lo ? lo + 1 : hi], [cy + rowH * 0.28, cy - rowH * 0.28]);
          const pts = sv.map((vv, k) => [sx(k), sy(vv)]);
          const color = isHl ? theme.accent : theme.ink2;
          body.push(path(linePath(pts), { fill: 'none', stroke: color, strokeWidth: 1.5 * ts.s, strokeLinejoin: 'round' }));
          body.push(circle(pts[pts.length - 1][0], pts[pts.length - 1][1], 2.25 * ts.s, { fill: color }));
        }
      } else if (c.bar && c.numeric) {
        const txt = c.fmt(v);
        const tx = cx + padX + c.textW;
        body.push(text(tx, cy, txt, { fill: ink, fontSize: fsz, fontWeight: weight, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-num' }));
        if (Number.isFinite(v)) {
          const bx = tx + 8 * ts.s;
          const bh = Math.min(12 * ts.s, rowH * 0.4);
          // with a highlighted row, the other bars step back to gray
          const color = isHl ? theme.accent : c.color ?? (c.signed && v < 0 ? theme.diverging[1] : anyHl ? barContextColor(theme) : theme.seq);
          if (c.signed) {
            const mid = bx + c.barW / 2;
            const len = (Math.abs(v) / c.max) * (c.barW / 2);
            body.push(rect(v >= 0 ? mid : mid - len, cy - bh / 2, Math.max(1, len), bh, { fill: color, rx: 1.5 * ts.s }));
            body.push(line(mid, cy - rowH * 0.32, mid, cy + rowH * 0.32, { stroke: theme.ink3, strokeWidth: 1 }));
          } else body.push(rect(bx, cy - bh / 2, Math.max(1, (Math.abs(v) / c.max) * c.barW), bh, { fill: color, rx: 1.5 * ts.s }));
        }
      } else {
        const full = c.fmt(v);
        const txt = truncate(full, c.w - padX * 2, fsz, weight);
        if (txt !== full) shortened.add(String(c.label));
        const tx = c.align === 'right' ? cx + c.w - padX : c.align === 'center' ? cx + c.w / 2 : cx + padX;
        body.push(text(tx, cy, txt, { fill: ink, fontSize: fsz, fontWeight: weight, textAnchor: c.align === 'right' ? 'end' : c.align === 'center' ? 'middle' : 'start', dominantBaseline: 'central', class: c.numeric || c === rank ? 'ct-num' : null }));
      }
      cx += c.w;
    }
    if (i < rows.length - 1) body.push(line(plot.x, y0 + rowH, plot.x + plot.w, y0 + rowH, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
  });
  if (shortened.size) ctx.warn('CT111', `Some values in ${[...shortened].map((l) => JSON.stringify(l)).join(', ')} are shortened with "…" to fit. Use fewer columns or a wider size.`);
  const hidden = allRows.length - rows.length;
  if (hidden > 0) {
    const lang = String(spec.locale || 'en').slice(0, 2).toLowerCase();
    const more = { ko: `외 ${hidden}개 행`, ja: `ほか${hidden}行`, zh: `另有${hidden}行`, de: `+${hidden} weitere Zeilen`, fr: `+${hidden} autres lignes`, es: `+${hidden} filas más` }[lang] ?? `+${hidden} more ${hidden === 1 ? 'row' : 'rows'}`;
    body.push(line(plot.x, plot.y + headH + rows.length * rowH, plot.x + plot.w, plot.y + headH + rows.length * rowH, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
    body.push(text(plot.x + padX, plot.y + headH + rows.length * rowH + moreH * 0.62, more, { fill: theme.ink3, fontSize: ts.small, class: 'ct-more' }));
  }
  parts.push(g({ class: 'ct-rows' }, body));
  ctx.table = { columns: cols.map((c) => String(c.label)), rows: allRows.map((r) => cols.map((c) => (c.spark ? '' : c.fmt(r[c.field])))) };
  Object.assign(ctx.meta, { rows: allRows.length, shown: rows.length, columns: cols.length });
  return { body: g({ class: 'ct-plot ct-table' }, parts), frame, plot, width, height };
}

export const table = { name: 'table', render: renderTable };
