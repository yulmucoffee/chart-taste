// Axes and gridlines in the editorial style: hairline gridlines, no axis lines except a
// dark zero baseline, ticks only on the category/time axis, unit shown once on the top tick.
import { g, line, text, textLines } from './svg.mjs';
import { measure, wrap } from './text.mjs';
import { formatDate, datePatterns } from './format.mjs';
import { DURATIONS } from './scales.mjs';
import { timeValue, SpecError } from './data.mjs';

// ---------- vertical value axis (line, area, column, scatter y) ----------

// "25" + "%" -> "25%", "5,000" + "TWh" -> "5,000 TWh". A leading space in the unit forces a space.
export function withUnit(s, unit) {
  if (unit == null || unit === '') return s;
  const u = String(unit);
  return /^(%|‰|°|′|″|×|x$)/.test(u) ? s + u : `${s} ${u.trim()}`;
}

// The unit is written once, on the largest tick.
export function unitOnMax(ticks, labels, unit) {
  if (!unit || !ticks.length) return labels;
  const max = Math.max(...ticks);
  return labels.map((l, i) => (ticks[i] === max ? (Array.isArray(l) ? [withUnit(l[0], unit), ...l.slice(1)] : withUnit(l, unit)) : l));
}

export function yTickLabels(ticks, fmt, unit) {
  const allPlain = ticks.every((t) => /^[−-]?[\d.,]+$/.test(fmt(t)));
  return unitOnMax(ticks, ticks.map((t) => (t === 0 && !allPlain ? '0' : fmt(t))), unit);
}

export function yAxisWidth(labels, ts) {
  return labels.length ? Math.max(...labels.map((l) => measure(l, ts.tick, 400, { tabular: true }))) + 8 * ts.s : 0;
}

export function drawYAxis({ scale, ticks, labels, plot, theme, ts, side = 'left', zero = true, grid = true, baselineAt }) {
  const out = [];
  ticks.forEach((t, i) => {
    const y = scale(t);
    if (!Number.isFinite(y)) return;
    const isZero = t === 0 && zero;
    if (grid && !isZero) out.push(line(plot.x, y, plot.x + plot.w, y, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
    const lx = side === 'right' ? plot.x + plot.w + 8 * ts.s : plot.x - 8 * ts.s;
    out.push(text(lx, y, labels[i], { fill: theme.ink2, fontSize: ts.tick, textAnchor: side === 'right' ? 'start' : 'end', dominantBaseline: 'central', class: 'ct-num ct-tick' }));
  });
  const base = baselineAt ?? (ticks.includes(0) && zero ? 0 : null);
  if (base != null) {
    const y = scale(base);
    if (Number.isFinite(y) && y >= plot.y - 0.5 && y <= plot.y + plot.h + 0.5) out.push(line(plot.x, y, plot.x + plot.w, y, { stroke: theme.axis, strokeWidth: 1.25 * ts.s, class: 'ct-baseline' }));
  }
  return g({ class: 'ct-axis ct-axis-y' }, out);
}

// ---------- horizontal value axis (bar, scatter x) ----------

export function drawXValueAxis({ scale, ticks, labels, plot, theme, ts, grid = true, zero = true, showLabels = true }) {
  const out = [];
  const y = plot.y + plot.h;
  ticks.forEach((t, i) => {
    const x = scale(t);
    if (!Number.isFinite(x)) return;
    const isZero = t === 0 && zero;
    if (grid && !isZero) out.push(line(x, plot.y, x, y, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
    if (showLabels) out.push(text(x, y + 8 * ts.s + ts.tick * 0.8, labels[i], { fill: theme.ink2, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-num ct-tick' }));
  });
  if (ticks.includes(0) && zero) {
    const x = scale(0);
    out.push(line(x, plot.y, x, y, { stroke: theme.axis, strokeWidth: 1.25 * ts.s, class: 'ct-baseline' }));
  }
  return g({ class: 'ct-axis ct-axis-x' }, out);
}

// ---------- category axis below (column charts) ----------

export function bandLabelLines(domain, labelFor, maxWidth, ts, maxLines = 3) {
  return domain.map((d) => wrap(labelFor(d), maxWidth, ts.tick, 400, maxLines));
}

export function drawBandAxisX({ scale, domain, lines, plot, theme, ts, every = 1, highlight }) {
  const out = [];
  const y0 = plot.y + plot.h + 8 * ts.s + ts.tick * 0.8;
  domain.forEach((d, i) => {
    if (i % every !== 0) return;
    const x = scale.center(d);
    const hl = highlight && highlight.has(String(d));
    out.push(textLines(x, y0, lines[i], ts.tick * 1.2, { fill: hl ? theme.ink : theme.ink2, fontWeight: hl ? 700 : 400, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-tick' }));
  });
  return g({ class: 'ct-axis ct-axis-x' }, out);
}

// ---------- continuous x axis (time / linear / year) ----------

function timeLabelLines(ticks, unit, locale, every) {
  const p = datePatterns(locale);
  let prevYear = null;
  return ticks.map((t, i) => {
    const d = new Date(t);
    const yr = d.getUTCFullYear();
    let lines;
    if (unit === 'year') lines = [formatDate(d, p.year, locale)];
    else if (unit === 'month') {
      lines = [formatDate(d, every === 3 ? p.quarter : p.month, locale), i === 0 || yr !== prevYear ? formatDate(d, p.year, locale) : ''];
    } else if (unit === 'week' || unit === 'day') {
      lines = [formatDate(d, p.day, locale), i === 0 || yr !== prevYear ? formatDate(d, p.year, locale) : ''];
    } else {
      lines = [formatDate(d, p.time, locale), i === 0 || d.getUTCDate() !== new Date(ticks[i - 1]).getUTCDate() ? formatDate(d, p.day, locale) : ''];
    }
    prevYear = yr;
    return lines.filter((l, j) => j === 0 || l);
  });
}

// Choose ticks for a continuous x axis so labels never collide.
export function continuousXTicks({ scale, kind, fmt, ts, locale, explicit, count = 7, plotW }) {
  const minGap = 14 * ts.s;
  const tryCount = (n) => {
    let values, lines;
    if (kind === 'time') {
      const tt = scale.timeTicks(n);
      values = tt.ticks;
      lines = timeLabelLines(values, tt.unit, locale, tt.every);
    } else {
      values = scale.ticks(n);
      if (kind === 'year') values = values.filter((v) => Number.isInteger(v));
      lines = values.map((v) => [fmt(v)]);
    }
    return { values, lines };
  };
  if (explicit) {
    const values = explicit.map((v) => {
      if (kind !== 'time') return v;
      const t = timeValue(v);
      if (t == null) throw new SpecError(`The tick ${JSON.stringify(v)} is not a date.`, 'Write ticks on a time axis like the data: "2024-03-01", "2024-03" or 2024.');
      return t;
    });
    const lines = kind === 'time' ? timeLabelLines(values, guessUnit(values), locale, 1) : values.map((v) => [fmt(v)]);
    return { values, lines };
  }
  let n = Math.max(2, Math.min(count, Math.floor(plotW / (60 * ts.s))));
  for (; n >= 2; n--) {
    const res = tryCount(n);
    const ok = res.values.every((v, i) => {
      if (i === 0) return true;
      const w0 = Math.max(...res.lines[i - 1].map((l) => measure(l, ts.tick))), w1 = Math.max(...res.lines[i].map((l) => measure(l, ts.tick)));
      return scale(v) - scale(res.values[i - 1]) >= (w0 + w1) / 2 + minGap;
    });
    if (ok && res.values.length) return res;
  }
  return tryCount(2);
}

function guessUnit(values) {
  if (values.length < 2) return 'year';
  const d = Math.abs(values[1] - values[0]);
  if (d >= DURATIONS.YEAR * 0.9) return 'year';
  if (d >= DURATIONS.MONTH * 0.9) return 'month';
  if (d >= DURATIONS.DAY * 0.9) return 'day';
  return 'hour';
}

export function drawContinuousAxisX({ scale, values, lines, plot, theme, ts, baseline = false, frameLeft, frameRight, tickMarks = true }) {
  const out = [];
  const y = plot.y + plot.h;
  if (baseline) out.push(line(plot.x, y, plot.x + plot.w, y, { stroke: theme.axis, strokeWidth: 1.25 * ts.s, class: 'ct-baseline' }));
  values.forEach((v, i) => {
    const x = scale(v);
    if (!Number.isFinite(x) || x < plot.x - 1 || x > plot.x + plot.w + 1) return;
    if (tickMarks) out.push(line(x, y, x, y + 5 * ts.s, { stroke: theme.tick, strokeWidth: 1 }));
    const w = Math.max(...lines[i].map((l) => measure(l, ts.tick)));
    let anchor = 'middle', lx = x;
    if (frameLeft != null && x - w / 2 < frameLeft) {
      anchor = 'start';
      lx = Math.max(frameLeft, x - 4 * ts.s);
    } else if (frameRight != null && x + w / 2 > frameRight) {
      anchor = 'end';
      lx = Math.min(frameRight, x + 4 * ts.s);
    }
    out.push(textLines(lx, y + 9 * ts.s + ts.tick * 0.8, lines[i], ts.tick * 1.22, { fill: theme.ink2, fontSize: ts.tick, textAnchor: anchor, class: 'ct-num ct-tick' }));
  });
  return g({ class: 'ct-axis ct-axis-x' }, out);
}

export function xAxisHeight(lines, ts) {
  const n = lines.length ? Math.max(...lines.map((l) => l.length)) : 1;
  return 9 * ts.s + ts.tick * 1.22 * n + 2 * ts.s;
}
