// Slope chart (two points in time) and bump chart (rank over time).
import { g, circle, text, line, path, linePath } from '../svg.mjs';
import { measure, truncate } from '../text.mjs';
import { linear, niceDomain, point as pointScale } from '../scales.mjs';
import { axisSpec, assignColors, formatter, standardLayout, tip, inferX, xKindOf, xValue, periodFormatter, extent, warnRepeatedRows, warnRepeatedMarks } from '../chartkit.mjs';
import { dodge } from '../labels.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';
import { formatDate, datePatterns } from '../format.mjs';

// Returns { names, a: Map name->value, b: Map, labelA, labelB, valueField }
function slopeData(ctx) {
  const { spec } = ctx;
  const { rows, columns } = ctx.data;
  const ys = axisSpec(spec.y);
  const catRef = spec.category ?? (spec.series && typeof spec.series === 'string' && !spec.x ? spec.series : null) ?? columns.find((c) => c.type === 'string')?.name;
  if (Array.isArray(ys.field) || spec.from) {
    const [fa, fb] = spec.from ? [spec.from, spec.to] : ys.field;
    const A = resolveField(fa, columns, 'from'), B = resolveField(fb, columns, 'to');
    const cat = resolveField(catRef, columns, 'category');
    const a = new Map(), b = new Map();
    for (const r of rows) {
      a.set(String(r[cat]), r[A]);
      b.set(String(r[cat]), r[B]);
    }
    warnRepeatedRows(ctx, rows.map((r) => r[cat]), 'last');
    return { names: [...a.keys()], a, b, labelA: spec.seriesLabels?.[A] ?? A, labelB: spec.seriesLabels?.[B] ?? B, valueField: A };
  }
  // long: x has two periods
  const xs = axisSpec(spec.x);
  const xField = inferX(ctx, xs);
  const kind = xKindOf(ctx, xs, xField);
  const sRef = spec.series ?? spec.category ?? columns.find((c) => c.type === 'string' && c.name !== xField)?.name;
  const sf = resolveField(typeof sRef === 'object' ? sRef.field : sRef, columns, 'series');
  const vf = resolveField(ys.field ?? columns.find((c) => c.type === 'number' && !c.year && c.name !== xField)?.name, columns, 'y');
  const periods = [...new Set(rows.map((r) => xValue(r, xField, kind === 'time' ? 'time' : kind === 'band' ? 'band' : 'linear')))].sort((p, q) => (typeof p === 'number' ? p - q : 0));
  if (periods.length < 2) throw new SpecError('A slope chart needs two periods.');
  const pa = periods[0], pb = periods[periods.length - 1];
  // dates name the year when every period starts a year, else the month or the day
  const on = (f) => periods.every((p) => f(new Date(p)));
  const pattern = on((t) => t.getUTCMonth() === 0 && t.getUTCDate() === 1) ? '%Y' : on((t) => t.getUTCDate() === 1) ? datePatterns(ctx.locale).monthYear : datePatterns(ctx.locale).full;
  const lab = (p) => (kind === 'time' ? formatDate(p, pattern, ctx.locale) : String(p));
  if (periods.length > 2) ctx.warn('CT130', `Slope chart uses the first and last of ${periods.length} periods (${lab(pa)} -> ${lab(pb)}). Use a line chart to show the path in between.`, 'info');
  const a = new Map(), b = new Map();
  const keys = [];
  for (const r of rows) {
    const p = xValue(r, xField, kind === 'time' ? 'time' : kind === 'band' ? 'band' : 'linear');
    if (p === pa) a.set(String(r[sf]), r[vf]);
    if (p === pb) b.set(String(r[sf]), r[vf]);
    if (p === pa || p === pb) keys.push(`${r[sf]} · ${lab(p)}`);
  }
  warnRepeatedRows(ctx, keys, 'last');
  return { names: [...new Set([...a.keys(), ...b.keys()])], a, b, labelA: lab(pa), labelB: lab(pb), valueField: vf };
}

export function renderSlope(ctx) {
  const { spec, theme, ts } = ctx;
  const d = slopeData(ctx);
  const names = d.names.filter((n) => Number.isFinite(d.a.get(n)) && Number.isFinite(d.b.get(n)));
  if (!names.length) throw new SpecError('No rows have both values.');
  const colors = assignColors(names, ctx);
  const ys = axisSpec(spec.y);
  const [lo, hi] = extent(names.flatMap((n) => [d.a.get(n), d.b.get(n)]));
  const domain = niceDomain(ys.zero ? Math.min(0, lo) : lo, hi, 5);
  const valueFmt = formatter(ctx, ys, d.valueField, { kind: 'value' });
  const lab = (n, v, side) => (side === 'left' ? `${n}  ${valueFmt(v)}` : `${valueFmt(v)}  ${n}`);
  const weight = (n) => (colors.get(n).role === 'highlight' ? 700 : colors.get(n).role === 'context' ? 400 : 600);
  const val = (n, side) => (side === 'left' ? d.a.get(n) : d.b.get(n));
  const lh = ts.label * 1.25;
  const mode = spec.labels ?? 'auto';
  const hasHl = names.some((n) => colors.get(n).role === 'highlight');
  const maxSide = (ctx.size.width - ts.pad * 2) * 0.34;
  // A label wider than its side (and half the frame padding) keeps the value and shortens the
  // name to end in "…".
  const fitLab = (n, side, max) => {
    const full = lab(n, val(n, side), side);
    if (measure(full, ts.label, weight(n)) <= max) return full;
    const v = valueFmt(val(n, side));
    const name = truncate(n, max - measure(`${v}  `, ts.label, weight(n)), ts.label, weight(n));
    return side === 'left' ? `${name}  ${v}` : `${v}  ${name}`;
  };
  const prefH = () => Math.max(240 * ts.s, Math.min(names.length * ts.label * 1.5, 520 * ts.s));
  // Plan labels per side: dodge them; when the start side is crowded and something is highlighted,
  // label only the highlighted lines there (readers follow the gray lines to their end labels).
  const plan = (ysc, plot) => {
    const out = {};
    for (const side of ['left', 'right']) {
      let shown = mode === 'none' ? [] : mode === 'highlight' ? names.filter((n) => colors.get(n).role !== 'context') : mode === 'end' && side === 'left' ? names.filter((n) => colors.get(n).role === 'highlight') : names;
      const place = (list) => {
        const items = list.map((n) => ({ n, y: ysc(val(n, side)), h: lh }));
        const pos = dodge(items, { min: plot.y - lh / 2, max: plot.y + plot.h + lh / 2 });
        return { items, pos, disp: Math.max(0, ...items.map((it, i) => Math.abs(pos[i] - it.y))) };
      };
      let p = place(shown);
      if (mode === 'auto' && side === 'left' && hasHl && p.disp > lh * 1.5) {
        shown = names.filter((n) => colors.get(n).role !== 'context');
        p = place(shown);
      }
      const lead = p.disp > 1.5 ? 16 * ts.s : 0;
      const w = shown.length ? extent(shown.map((n) => measure(lab(n, val(n, side), side), ts.label, weight(n))))[1] + 12 * ts.s + lead : 12 * ts.s;
      out[side] = { ...p, shown, lead, w: Math.min(w, maxSide) };
    }
    return out;
  };
  const layoutWith = (l, r) => standardLayout(ctx, { margin: { left: l, right: r, top: ts.label * 2.2, bottom: 6 * ts.s }, preferredPlotHeight: prefH });
  let L = layoutWith(maxSide, maxSide);
  let P = plan(linear(domain, [L.plot.y + L.plot.h, L.plot.y]), L.plot);
  L = layoutWith(P.left.w, P.right.w);
  const { frame, plot, width, height } = L;
  const ysc = linear(domain, [plot.y + plot.h, plot.y]);
  P = plan(ysc, plot);
  const xA = plot.x, xB = plot.x + plot.w;
  const parts = [];
  // period headers + axis rules
  parts.push(text(xA, plot.y - ts.label * 1.3, d.labelA, { fill: theme.ink, fontSize: ts.label, fontWeight: 700, textAnchor: 'middle' }));
  parts.push(text(xB, plot.y - ts.label * 1.3, d.labelB, { fill: theme.ink, fontSize: ts.label, fontWeight: 700, textAnchor: 'middle' }));
  parts.push(line(xA, plot.y - 4 * ts.s, xA, plot.y + plot.h, { stroke: theme.grid, strokeWidth: 1.25 * ts.s }));
  parts.push(line(xB, plot.y - 4 * ts.s, xB, plot.y + plot.h, { stroke: theme.grid, strokeWidth: 1.25 * ts.s }));
  const rank = { context: 0, normal: 1, highlight: 2 };
  const order = [...names].sort((p, q) => rank[colors.get(p).role] - rank[colors.get(q).role]);
  const marks = [];
  for (const n of order) {
    const { color, role } = colors.get(n);
    const y1 = ysc(d.a.get(n)), y2 = ysc(d.b.get(n));
    marks.push(line(xA, y1, xB, y2, { stroke: color, strokeWidth: role === 'highlight' ? ts.lineStrong : role === 'context' ? ts.lineContext : ts.line, strokeLinecap: 'round', ...tip(`${n}: ${valueFmt(d.a.get(n))} → ${valueFmt(d.b.get(n))}`) }));
    for (const [x, y] of [[xA, y1], [xB, y2]]) marks.push(circle(x, y, role === 'context' ? ts.dot * 0.75 : ts.dot, { fill: color, stroke: theme.bg, strokeWidth: 1.5 * ts.s }));
  }
  parts.push(g({ class: 'ct-marks' }, marks));
  for (const side of ['left', 'right']) {
    const { items, pos, lead } = P[side];
    const dir = side === 'left' ? -1 : 1;
    const x0 = side === 'left' ? xA : xB;
    const lx = x0 + dir * (10 * ts.s + lead);
    const out = [];
    items.forEach((it, i) => {
      const { color, role } = colors.get(it.n);
      if (lead && Math.abs(pos[i] - it.y) > 1.5) {
        out.push(path(`M${(x0 + dir * (ts.dot + 3 * ts.s)).toFixed(2)},${it.y.toFixed(2)}L${(lx - dir * 4 * ts.s).toFixed(2)},${pos[i].toFixed(2)}`, { fill: 'none', stroke: role === 'context' ? theme.tick : color, strokeWidth: 0.9 * ts.s, strokeOpacity: role === 'context' ? 0.8 : 0.6 }));
      }
      out.push(text(lx, pos[i], fitLab(it.n, side, maxSide - 12 * ts.s - lead + ts.pad / 2), { fill: role === 'context' ? theme.contextInk : theme.labelInk(color), fontSize: ts.label, fontWeight: weight(it.n), textAnchor: side === 'left' ? 'end' : 'start', dominantBaseline: 'central', class: 'ct-endlabel ct-num' }));
    });
    parts.push(g({ class: 'ct-labels' }, out));
  }
  ctx.table = { columns: ['', d.labelA, d.labelB], rows: names.map((n) => [n, valueFmt(d.a.get(n)), valueFmt(d.b.get(n))]) };
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export function renderBump(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  const xField = inferX(ctx, xs);
  const kind = xKindOf(ctx, xs, xField);
  const sRef = spec.series ?? columns.find((c) => c.type === 'string' && c.name !== xField)?.name;
  const sf = resolveField(typeof sRef === 'object' ? sRef.field : sRef, columns, 'series');
  const vf = resolveField(ys.field ?? spec.rank ?? columns.find((c) => c.type === 'number' && c.name !== xField && !c.year)?.name, columns, 'y');
  const isRank = spec.rank != null || /rank|순위/i.test(vf);
  const xk = kind === 'time' ? 'time' : kind === 'band' ? 'band' : 'linear';
  const periods = [...new Set(rows.map((r) => xValue(r, xField, xk)))];
  if (xk !== 'band') periods.sort((a, b) => a - b);
  const names = [...new Set(rows.map((r) => String(r[sf])))];
  const pFmt = kind === 'time' ? periodFormatter(ctx, periods) : (v) => String(v);
  // rank per period. A second row for a series in the same period is left out (CT106), so it
  // can't take a rank of its own and push the other series down.
  const rank = new Map(names.map((n) => [n, new Map()]));
  const repeated = new Set();
  for (const p of periods) {
    const here = [], seen = new Set();
    for (const r of rows) {
      if (xValue(r, xField, xk) !== p || !Number.isFinite(r[vf])) continue;
      const n = String(r[sf]);
      if (seen.has(n)) repeated.add(`${n} · ${pFmt(p)}`);
      else {
        seen.add(n);
        here.push(r);
      }
    }
    here.sort((a, b) => (isRank ? a[vf] - b[vf] : b[vf] - a[vf]));
    here.forEach((r, i) => rank.get(String(r[sf])).set(p, isRank ? r[vf] : i + 1));
  }
  warnRepeatedMarks(ctx, [...repeated]);
  const maxRank = extent([...rank.values()].flatMap((m) => [...m.values()]))[1];
  const top = spec.top ?? maxRank;
  const colors = assignColors(names, ctx);
  const nameW = Math.min((ctx.size.width - 2 * ts.pad) * 0.3, extent(names.map((n) => measure(n, ts.label, 700)))[1] + 14 * ts.s);
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { left: nameW + ts.label * 1.6, right: nameW, top: ts.tick * 2, bottom: 4 * ts.s },
    preferredPlotHeight: () => Math.min(top, maxRank) * 30 * ts.s,
  });
  const xsc = pointScale(periods.map(String), [plot.x, plot.x + plot.w], { padding: 0 });
  const ysc = linear([1, Math.min(top, maxRank)], [plot.y + 8 * ts.s, plot.y + plot.h - 8 * ts.s]);
  const parts = [];
  // period labels: every one if they fit, else every 2nd, 5th, 10th… (2010, 2015, 2020)
  const labelW = extent(periods.map((p) => measure(pFmt(p), ts.tick)))[1];
  const gapPx = periods.length > 1 ? plot.w / (periods.length - 1) : plot.w;
  const steps = [1, 2, 5, 10, 20, 25, 50, 100];
  // years thin on round numbers (2010, 2015); dates are timestamps, so they thin by position
  const numeric = kind !== 'time' && periods.every((p) => Number.isInteger(p));
  const minStep = steps.find((k) => gapPx * k >= labelW + 10 * ts.s) ?? 100;
  // prefer a step that also lands on the last period (2010 2015 2020 2025 over 2010 2012 … 2024)
  const span = numeric ? periods[periods.length - 1] - periods[0] : periods.length - 1;
  const every = steps.find((k) => k >= minStep && k <= minStep * 2.5 && span % k === 0) ?? minStep;
  const shown = periods.map((p, i) => every === 1 || (numeric ? p % every === 0 : i % every === 0));
  const last = periods.length - 1;
  if (!shown[last]) {
    shown[last] = true;
    for (let i = last - 1; i >= 0 && (last - i) * gapPx < labelW + 10 * ts.s; i--) shown[i] = false;
  }
  if (!shown[0] && shown.indexOf(true) * gapPx >= labelW + 10 * ts.s) shown[0] = true;
  periods.forEach((p, i) => {
    if (shown[i]) parts.push(text(xsc(String(p)), plot.y - ts.tick * 0.9, pFmt(p), { fill: theme.ink2, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-tick' }));
  });
  for (let k = 1; k <= Math.min(top, maxRank); k++) parts.push(text(plot.x - nameW - ts.label * 1.4, ysc(k), String(k), { fill: theme.ink3, fontSize: ts.tick, textAnchor: 'start', dominantBaseline: 'central', class: 'ct-num' }));
  const order = [...names].sort((a, b) => ({ context: 0, normal: 1, highlight: 2 })[colors.get(a).role] - ({ context: 0, normal: 1, highlight: 2 })[colors.get(b).role]);
  const marks = [], texts = [];
  for (const n of order) {
    const { color, role } = colors.get(n);
    const pts = periods.map((p) => {
      const r = rank.get(n).get(p);
      return r != null && r <= top ? [xsc(String(p)), ysc(r)] : null;
    });
    const sw = role === 'highlight' ? 3.5 * ts.s : role === 'context' ? 2 * ts.s : 3 * ts.s;
    marks.push(path(linePath(pts), { fill: 'none', stroke: theme.bg, strokeWidth: sw + 3 * ts.s, strokeLinejoin: 'round', strokeLinecap: 'round' }));
    marks.push(path(linePath(pts), { fill: 'none', stroke: color, strokeWidth: sw, strokeLinejoin: 'round', strokeLinecap: 'round' }));
    pts.forEach((p, i) => {
      if (p) marks.push(circle(p[0], p[1], (role === 'context' ? 3.5 : 5) * ts.s, { fill: color, stroke: theme.bg, strokeWidth: 1.5 * ts.s, ...tip(`${n} · ${pFmt(periods[i])}: #${rank.get(n).get(periods[i])}`) }));
    });
    const first = pts.find(Boolean), last = [...pts].reverse().find(Boolean);
    const ink = role === 'context' ? theme.contextInk : theme.labelInk(color);
    const w = role === 'highlight' ? 700 : role === 'context' ? 400 : 600;
    const name = truncate(n, nameW - 14 * ts.s, ts.label, w);
    if (first) texts.push(text(first[0] - 10 * ts.s, first[1], name, { fill: ink, fontSize: ts.label, fontWeight: w, textAnchor: 'end', dominantBaseline: 'central' }));
    if (last) texts.push(text(last[0] + 10 * ts.s, last[1], name, { fill: ink, fontSize: ts.label, fontWeight: w, dominantBaseline: 'central' }));
  }
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-labels' }, texts));
  ctx.table = { columns: [sf, ...periods.map(pFmt)], rows: names.map((n) => [n, ...periods.map((p) => rank.get(n).get(p) ?? '')]) };
  void colInfo;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const slope = { name: 'slope', render: renderSlope };
export const bump = { name: 'bump', render: renderBump };
