// Waterfall: how a starting total becomes an ending total through increases and decreases.
// Totals in neutral ink, increases and decreases in a CVD-safe pair, signed value labels, connectors.
import { g, text, line, path, bar as barPath } from '../svg.mjs';
import { measure, wrap } from '../text.mjs';
import { band, linear, niceDomain } from '../scales.mjs';
import { axisSpec, formatter, standardLayout, tip, highlightSet } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, drawBandAxisX } from '../axes.mjs';
import { catValue } from './bar.mjs';
import { resolveColor } from '../theme.mjs';
import { mix } from '../color.mjs';
import { SpecError, resolveField } from '../data.mjs';

export function renderWaterfall(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const { cat, valFields, valAs } = catValue(ctx, false);
  const vf = valFields[0];
  const typeField = spec.kind ? resolveField(spec.kind, columns, 'kind') : columns.find((c) => /^(type|kind|role)$/i.test(c.name))?.name ?? null;
  const totalsSet = new Set((spec.totals ?? []).map(String));
  const steps = [];
  for (const r of rows) {
    const name = String(r[cat] ?? '');
    if (!name || !Number.isFinite(r[vf])) continue;
    const isTotal = totalsSet.has(name) || (typeField && /^(total|subtotal|start|end)$/i.test(String(r[typeField])));
    steps.push({ name, value: r[vf], isTotal });
  }
  if (!steps.length) throw new SpecError('No steps to draw.');
  if (spec.start !== false && !steps[0].isTotal && spec.startAt == null && (spec.totals == null && !typeField)) steps[0].isTotal = true;
  if (spec.total || spec.end) steps.push({ name: typeof (spec.total ?? spec.end) === 'string' ? (spec.total ?? spec.end) : 'Total', value: null, isTotal: true, computed: true });
  let run = spec.startAt ?? 0;
  for (const s of steps) {
    if (s.isTotal) {
      if (s.computed) s.value = run;
      s.from = 0;
      s.to = s.value;
      run = s.value;
    } else {
      s.from = run;
      s.to = run + s.value;
      run = s.to;
    }
  }
  const lo = Math.min(0, ...steps.map((s) => Math.min(s.from, s.to)));
  const hi = Math.max(0, ...steps.map((s) => Math.max(s.from, s.to)));
  const ys = axisSpec(spec.y ?? valAs);
  // When the changes are small next to the totals, start the axis near the action and draw the
  // total bars broken (a zigzag cut), instead of slivers on a zero-based axis.
  const deltaLevels = steps.filter((s) => !s.isTotal).flatMap((s) => [s.from, s.to]);
  const totals = steps.filter((s) => s.isTotal).map((s) => s.to);
  const levels = [...deltaLevels, ...totals];
  const span = deltaLevels.length ? Math.max(...deltaLevels) - Math.min(...deltaLevels) : 0;
  const minLevel = Math.min(...levels);
  const broken = spec.baseline !== 'zero' && ys.zero !== true && totals.length > 0 && totals.every((t) => t > 0) && minLevel > 0 && span > 0 && span < minLevel * 0.3;
  const yDom = broken ? niceDomain(Math.max(0, minLevel - (Math.max(...levels) - minLevel) * 0.55), Math.max(...levels), 5) : niceDomain(lo, hi, 5);
  if (broken) ctx.warn('CT112', `The axis starts at ${yDom[0]}, not zero, so the changes are readable; total bars are drawn with a break. Set "baseline": "zero" to keep zero.`, 'info');
  if (ys.min != null) yDom[0] = ys.min;
  if (ys.max != null) yDom[1] = ys.max;
  const yTicks = linear(yDom, [1, 0]).ticks(5);
  const yFmt = formatter(ctx, ys, vf, { kind: 'tick', ticks: yTicks });
  const yLabels = yTickLabels(yTicks, yFmt, ys.unit);
  const valFmt = formatter(ctx, ys, vf, { kind: 'value' });
  const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + valFmt(Math.abs(v));
  const leftW = yAxisWidth(yLabels, ts);
  const inner = ctx.size.width - 2 * ts.pad - leftW;
  const step = inner / steps.length;
  const lines = steps.map((s) => wrap(s.name, Math.max(step - 6 * ts.s, 40 * ts.s), ts.tick, s.isTotal ? 700 : 400, 3));
  const nLines = Math.max(...lines.map((l) => l.length));
  const { frame, plot, width, height } = standardLayout(ctx, {
    margin: { left: leftW, top: ts.value * 1.6, bottom: 8 * ts.s + ts.tick * 1.2 * nLines + 4 * ts.s },
    preferredPlotHeight: (w) => Math.min(w * 0.52, 400 * ts.s),
  });
  const xs = band(steps.map((s, i) => `${i}`), [plot.x, plot.x + plot.w], { paddingInner: 0.28, paddingOuter: 0.12 });
  const yScale = linear(yDom, [plot.y + plot.h, plot.y]);
  const colors = spec.colors || {};
  const cUp = resolveColor(colors.increase ?? colors.up, theme, theme.diverging[0]);
  const cDown = resolveColor(colors.decrease ?? colors.down, theme, theme.diverging[1]);
  const cTotal = resolveColor(colors.total, theme, theme.dark ? mix(theme.ink2, theme.bg, 0.15) : mix(theme.ink2, theme.ink, 0.25));
  const hl = highlightSet(spec);
  const parts = [];
  parts.push(drawYAxis({ scale: yScale, ticks: yTicks, labels: yLabels, plot, theme, ts }));
  const marks = [], labels = [], conns = [];
  steps.forEach((s, i) => {
    const x = xs(`${i}`), bw = xs.bandwidth;
    const yA = s.isTotal && broken ? plot.y + plot.h : yScale(s.from), yB = yScale(s.to);
    const top = Math.min(yA, yB), h = Math.max(1, Math.abs(yA - yB));
    const up = s.to >= s.from;
    const fill = s.isTotal ? cTotal : up ? cUp : cDown;
    const dim = hl.size && !hl.has(s.name);
    const r = Math.min(3 * ts.s, bw / 4);
    marks.push(barPath(x, top, bw, h, s.isTotal ? r : 1 * ts.s, s.isTotal ? (s.to >= 0 ? 'up' : 'down') : up ? 'up' : 'down', { fill: dim ? mix(fill, theme.bg, 0.55) : fill, ...tip(`${s.name}: ${s.isTotal ? valFmt(s.to) : signed(s.value)}${s.isTotal ? '' : ` (→ ${valFmt(s.to)})`}`) }));
    if (s.isTotal && broken) {
      // break marker: two slanted cuts near the bottom of the bar
      const yb = plot.y + plot.h - 14 * ts.s;
      const d = 4 * ts.s;
      for (const off of [0, 5 * ts.s]) marks.push(path(`M${(x - 1).toFixed(2)},${(yb - off + d / 2).toFixed(2)}L${(x + bw + 1).toFixed(2)},${(yb - off - d / 2).toFixed(2)}`, { stroke: theme.bg, strokeWidth: 2.25 * ts.s, fill: 'none' }));
    }
    const label = s.isTotal ? valFmt(s.to) : signed(s.value);
    const above = s.isTotal ? s.to >= 0 : up;
    const ly = above ? top - 6 * ts.s : top + h + 6 * ts.s + ts.value * 0.75;
    labels.push(text(x + bw / 2, ly, label, { fill: s.isTotal ? theme.ink : theme.ink2, fontSize: ts.value, fontWeight: s.isTotal || hl.has(s.name) ? 700 : 500, textAnchor: 'middle', class: 'ct-num ct-value' }));
    if (i < steps.length - 1) {
      const next = steps[i + 1];
      const level = s.to;
      if (!next.isTotal || Math.abs(next.to - level) < 1e-9) {
        const y = yScale(level);
        conns.push(line(x + bw, y, xs(`${i + 1}`), y, { stroke: theme.ink3, strokeWidth: 1 * ts.s, strokeDasharray: `${2 * ts.s} ${2 * ts.s}` }));
      }
    }
  });
  parts.push(g({ class: 'ct-connectors' }, conns));
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-values' }, labels));
  const bold = new Set(steps.map((s, i) => (s.isTotal ? `${i}` : null)).filter(Boolean));
  parts.push(drawBandAxisX({ scale: xs, domain: steps.map((s, i) => `${i}`), lines, plot, theme, ts, highlight: bold }));
  ctx.table = { columns: ['', 'Change', 'Running total'], rows: steps.map((s) => [s.name, s.isTotal ? '' : signed(s.value), valFmt(s.to)]) };
  Object.assign(ctx.meta, { steps: steps.length, end: run });
  void measure;
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const waterfall = { name: 'waterfall', render: renderWaterfall };
