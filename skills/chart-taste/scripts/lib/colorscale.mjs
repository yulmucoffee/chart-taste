// Classed color scales for heatmaps, calendars and tables. Sequential = one hue, light -> dark.
// Diverging = two hues meeting at a near-neutral midpoint. Thresholds land on round numbers so
// the legend reads "0  10  20  30" rather than "0  9.73  19.46".
import { sequentialRamp, interpolateStops } from './color.mjs';
import { extent } from './data.mjs';

const NICE = [1, 2, 2.5, 5];

function niceSteps(minStep) {
  if (!(minStep > 0)) return [1];
  const p = Math.floor(Math.log10(minStep));
  const out = [];
  for (let k = p - 1; k <= p + 1; k++) for (const m of NICE) out.push(+(m * 10 ** k).toPrecision(12));
  return out.filter((s) => s >= minStep * 0.999).sort((a, b) => a - b);
}

// Smallest nice step that covers [lo, hi] in at most `classes` classes.
function pickStep(lo, hi, classes) {
  for (const s of niceSteps((hi - lo) / classes)) {
    const b0 = Math.floor(lo / s + 1e-9) * s;
    if (b0 + classes * s >= hi - 1e-9) return { s, b0: +b0.toPrecision(12) };
  }
  const s = (hi - lo) / classes || 1;
  return { s, b0: lo };
}

// values: numbers (non-finite ignored). Returns { color(v), legend: { colors, labels }, thresholds, diverging }.
export function classedScale(values, { theme, classes = 5, diverging, midpoint = 0, domain, thresholds, scheme, fmt = String, formatBounds, zeroIsEmpty = false } = {}) {
  const labelsFor = (bounds) => (formatBounds ? formatBounds(bounds) : bounds.map(fmt));
  const vals = values.filter(Number.isFinite);
  const [vlo, vhi] = vals.length ? extent(vals) : [0, 1];
  const lo0 = domain?.[0] ?? vlo;
  const hi0 = domain?.[1] ?? vhi;
  const dark = !!theme.dark;
  const isDiv = diverging ?? (lo0 < midpoint && hi0 > midpoint);
  const seqBase = scheme && !Array.isArray(scheme) ? scheme : theme.seq;

  if (classes === 'continuous' || classes === 0) {
    const stops = isDiv
      ? [...sequentialRamp(theme.diverging[0], 5, { dark }).reverse().slice(0, 4), theme.neutral, ...sequentialRamp(theme.diverging[1], 5, { dark }).slice(1)]
      : sequentialRamp(seqBase, 7, { dark });
    const lo = isDiv ? midpoint - Math.max(midpoint - lo0, hi0 - midpoint) : lo0;
    const hi = isDiv ? midpoint + Math.max(midpoint - lo0, hi0 - midpoint) : hi0;
    const color = (v) => (Number.isFinite(v) ? interpolateStops(stops, (v - lo) / (hi - lo || 1)) : theme.neutral);
    const legendColors = Array.from({ length: 7 }, (_, i) => interpolateStops(stops, i / 6));
    return { color, legend: { colors: legendColors, labels: [fmt(lo), '', '', '', '', '', '', fmt(hi)] }, thresholds: [], diverging: isDiv };
  }

  let th;
  let colors;
  if (Array.isArray(thresholds) && thresholds.length) {
    th = [...thresholds].map(Number).sort((a, b) => a - b);
    const n = th.length + 1;
    if (isDiv) {
      const below = th.filter((t) => t <= midpoint).length;
      const left = sequentialRamp(theme.diverging[0], below + 1, { dark }).reverse().slice(0, below);
      const right = sequentialRamp(theme.diverging[1], n - below + 1, { dark }).slice(1);
      colors = [...left, ...right];
    } else colors = sequentialRamp(seqBase, n + 1, { dark }).slice(1);
    return finish(th, colors, labelsFor([lo0, ...th, hi0]));
  }

  if (isDiv) {
    const k = Math.max(2, Math.round(classes / 2));
    const m = Math.max(midpoint - lo0, hi0 - midpoint);
    const { s } = pickStep(0, m, k);
    th = [];
    for (let i = -(k - 1); i <= k - 1; i++) th.push(+(midpoint + i * s).toPrecision(12));
    const left = sequentialRamp(theme.diverging[0], k + 1, { dark }).reverse().slice(0, k);
    const right = sequentialRamp(theme.diverging[1], k + 1, { dark }).slice(1);
    colors = [...left, ...right];
    return finish(th, colors, labelsFor([+(midpoint - k * s).toPrecision(12), ...th, +(midpoint + k * s).toPrecision(12)]));
  }

  let lo = lo0, hi = hi0;
  if (zeroIsEmpty) lo = Math.min(extent(vals.filter((v) => v > 0))[0], hi);
  if (lo === hi) hi = lo + 1;
  const baseLo = lo >= 0 && lo < (hi - lo) * 0.5 && !zeroIsEmpty ? 0 : lo;
  const { s, b0 } = pickStep(baseLo, hi, classes);
  const used = Math.max(2, Math.min(classes, Math.ceil((hi - b0) / s - 1e-9)));
  th = [];
  for (let i = 1; i < used; i++) th.push(+(b0 + i * s).toPrecision(12));
  colors = sequentialRamp(seqBase, used + (dark ? 0 : 1), { dark }).slice(dark ? 0 : 1);
  return finish(th, colors, labelsFor([b0, ...th, +(b0 + used * s).toPrecision(12)]));

  function finish(th2, cols, labels) {
    const color = (v) => {
      if (!Number.isFinite(v)) return theme.neutral;
      if (zeroIsEmpty && v <= 0) return theme.neutral;
      let i = 0;
      while (i < th2.length && v >= th2[i]) i++;
      return cols[Math.min(i, cols.length - 1)];
    };
    return { color, legend: { colors: cols, labels }, thresholds: th2, diverging: isDiv };
  }
}
