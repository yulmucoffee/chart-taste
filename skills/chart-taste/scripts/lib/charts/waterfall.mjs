// Waterfall: how a starting total becomes an ending total through increases and decreases.
// Totals in neutral ink, increases and decreases in a CVD-safe pair, signed value labels, connectors.
import { g, text, line, path, bar as barPath } from '../svg.mjs';
import { measure, wrap, truncate } from '../text.mjs';
import { band, linear, niceDomain } from '../scales.mjs';
import { axisSpec, asList, formatter, standardLayout, tip, highlightSet, extent, warnUnmatchedHighlight } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, drawBandAxisX } from '../axes.mjs';
import { catValue } from './bar.mjs';
import { resolveColor } from '../theme.mjs';
import { mix, textOn } from '../color.mjs';
import { SpecError, resolveField } from '../data.mjs';

export function renderWaterfall(ctx) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const { cat, valFields, valAs } = catValue(ctx, false);
  const vf = valFields[0];
  const typeField = spec.kind ? resolveField(spec.kind, columns, 'kind') : columns.find((c) => /^(type|kind|role)$/i.test(c.name))?.name ?? null;
  const totalsSet = new Set(asList(spec.totals).map(String));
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
  const [lo0, hi0] = extent(steps.flatMap((s) => [s.from, s.to]));
  const lo = Math.min(0, lo0), hi = Math.max(0, hi0);
  const ys = axisSpec(spec.y ?? valAs);
  // When the changes are small next to the totals, start the axis near the action and draw the
  // total bars broken (a zigzag cut), instead of slivers on a zero-based axis.
  const deltaLevels = steps.filter((s) => !s.isTotal).flatMap((s) => [s.from, s.to]);
  const totals = steps.filter((s) => s.isTotal).map((s) => s.to);
  const levels = [...deltaLevels, ...totals];
  const [dLo, dHi] = extent(deltaLevels);
  const span = deltaLevels.length ? dHi - dLo : 0;
  const [minLevel, maxLevel] = extent(levels);
  const broken = spec.baseline !== 'zero' && ys.zero !== true && totals.length > 0 && totals.every((t) => t > 0) && minLevel > 0 && span > 0 && span < minLevel * 0.3;
  const yDom = broken ? niceDomain(Math.max(0, minLevel - (maxLevel - minLevel) * 0.55), maxLevel, 5) : niceDomain(lo, hi, 5);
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
  const weightOf = (s) => (s.isTotal ? 700 : 400);
  let lines = steps.map((s) => wrap(s.name, Math.max(step - 6 * ts.s, 40 * ts.s), ts.tick, weightOf(s), 3));
  const fit = step - 4 * ts.s;
  // names are centered under their steps: line k of a name collides with line k of the next
  const widths = lines.map((ls, i) => ls.map((l) => measure(l, ts.tick, weightOf(steps[i]))));
  if (widths.some((ws, i) => i > 0 && ws.some((w, k) => k < widths[i - 1].length && (w + widths[i - 1][k]) / 2 > fit))) {
    // Narrow steps: fill lines word by word within the step, so names never overlap. A word
    // wider than the step ends in "…" rather than breaking into pieces.
    lines = steps.map((s) => {
      const out = [];
      for (const word of s.name.split(/\s+/).filter(Boolean)) {
        const last = out[out.length - 1];
        if (last != null && measure(`${last} ${word}`, ts.tick, weightOf(s)) <= fit) out[out.length - 1] = `${last} ${word}`;
        else out.push(truncate(word, fit, ts.tick, weightOf(s)));
      }
      if (out.length > 3) out.splice(2, out.length, truncate(`${out[2]}…`, fit, ts.tick, weightOf(s)));
      return out;
    });
    const cut = steps.filter((s, i) => lines[i].some((l) => l.endsWith('…') && !s.name.includes('…'))).length;
    if (cut) ctx.warn('CT111', `${cut} of ${steps.length} step names do not fit under the bars and are shortened. Use shorter names, fewer steps or a wider size.`);
  }
  const nLines = extent(lines.map((l) => l.length))[1];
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
  const anyHl = steps.some((s) => hl.has(s.name));
  warnUnmatchedHighlight(ctx, steps.map((s) => s.name));
  const parts = [];
  parts.push(drawYAxis({ scale: yScale, ticks: yTicks, labels: yLabels, plot, theme, ts }));
  const marks = [], labels = [], conns = [], valueBoxes = [];
  steps.forEach((s, i) => {
    const x = xs(`${i}`), bw = xs.bandwidth;
    const yA = s.isTotal && broken ? plot.y + plot.h : yScale(s.from), yB = yScale(s.to);
    const top = Math.min(yA, yB), h = Math.max(1, Math.abs(yA - yB));
    const up = s.to >= s.from;
    const fill = s.isTotal ? cTotal : up ? cUp : cDown;
    const dim = anyHl && !hl.has(s.name);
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
    let ly = above ? top - 6 * ts.s : top + h + 6 * ts.s + ts.value * 0.75;
    let ink = s.isTotal ? theme.ink : theme.ink2;
    // a bar that ends at the bottom of the axis has no room below it for its label, which would
    // land on the step names: put it inside the bar's end, or above the bar when the bar is short
    if (!above && ly > plot.y + plot.h) {
      if (h >= ts.value * 1.7) {
        ly = top + h - 6 * ts.s;
        ink = textOn(dim ? mix(fill, theme.bg, 0.55) : fill);
      } else ly = top - 6 * ts.s;
    }
    labels.push(text(x + bw / 2, ly, label, { fill: ink, fontSize: ts.value, fontWeight: s.isTotal || hl.has(s.name) ? 700 : 500, textAnchor: 'middle', class: 'ct-num ct-value' }));
    valueBoxes.push({ x0: x + bw / 2 - measure(label, ts.value, 700) / 2, x1: x + bw / 2 + measure(label, ts.value, 700) / 2, y0: ly - ts.value * 0.8, y1: ly + ts.value * 0.2 });
    if (i < steps.length - 1) {
      const next = steps[i + 1];
      const level = s.to;
      if (!next.isTotal || Math.abs(next.to - level) < 1e-9) {
        const y = yScale(level);
        conns.push(line(x + bw, y, xs(`${i + 1}`), y, { stroke: theme.ink3, strokeWidth: 1 * ts.s, strokeDasharray: `${2 * ts.s} ${2 * ts.s}` }));
      }
    }
  });
  const touching = valueBoxes.filter((b, i) => i > 0 && b.x0 < valueBoxes[i - 1].x1 && b.y0 < valueBoxes[i - 1].y1 && valueBoxes[i - 1].y0 < b.y1).length;
  if (touching) ctx.warn('CT111', `${touching} value labels overlap their neighbours: the steps are too narrow for them. Use fewer steps or a wider size.`);
  parts.push(g({ class: 'ct-connectors' }, conns));
  parts.push(g({ class: 'ct-marks' }, marks));
  parts.push(g({ class: 'ct-values' }, labels));
  const bold = new Set(steps.map((s, i) => (s.isTotal ? `${i}` : null)).filter(Boolean));
  parts.push(drawBandAxisX({ scale: xs, domain: steps.map((s, i) => `${i}`), lines, plot, theme, ts, highlight: bold }));
  ctx.table = { columns: ['', 'Change', 'Running total'], rows: steps.map((s) => [s.name, s.isTotal ? '' : signed(s.value), valFmt(s.to)]) };
  Object.assign(ctx.meta, { steps: steps.length, end: run });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const waterfall = { name: 'waterfall', render: renderWaterfall };
