// Scales and tick generation: linear, log, sqrt, time (UTC), band, point.
import { SpecError } from './data.mjs';

const E10 = Math.sqrt(50), E5 = Math.sqrt(10), E2 = Math.sqrt(2);

export function tickStep(start, stop, count) {
  const span = Math.abs(stop - start);
  if (span === 0 || !Number.isFinite(span)) return 1;
  const step0 = span / Math.max(1, count);
  const power = Math.floor(Math.log10(step0));
  const error = step0 / 10 ** power;
  const factor = error >= E10 ? 10 : error >= E5 ? 5 : error >= E2 ? 2 : 1;
  return factor * 10 ** power;
}

const roundTo = (v, step) => {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 2);
  return +v.toFixed(Math.min(15, decimals));
};

export function ticks(start, stop, count = 5) {
  if (start === stop) return [start];
  const reverse = stop < start;
  if (reverse) [start, stop] = [stop, start];
  const step = tickStep(start, stop, count);
  const i0 = Math.ceil(start / step - 1e-9), i1 = Math.floor(stop / step + 1e-9);
  const out = [];
  for (let i = i0; i <= i1; i++) out.push(roundTo(i * step, step));
  return reverse ? out.reverse() : out;
}

export function niceDomain(lo, hi, count = 5) {
  if (lo === hi) {
    if (lo === 0) return [0, 1];
    const pad = Math.abs(lo) * 0.1;
    return [lo - pad, hi + pad];
  }
  // Try nearby tick counts and keep the domain whose ends are ticks, with the least empty
  // headroom and about count + 1 ticks. The step travels with the domain so the axis draws
  // exactly those ticks (0-15 by 5, not 0-15 with ticks stopping at 14).
  let best = null;
  for (let c = Math.max(2, count - 2); c <= count + 2; c++) {
    const s = tickStep(lo, hi, c);
    const a = roundTo(Math.floor(lo / s + 1e-9) * s, s), b = roundTo(Math.ceil(hi / s - 1e-9) * s, s);
    const n = Math.round((b - a) / s) + 1;
    if (n < 3 || n > 10) continue;
    const score = (4 * (b - a - (hi - lo))) / (hi - lo) + 0.25 * Math.abs(n - (count + 1)) + 0.5 * Math.max(0, n - (count + 2));
    if (!best || score < best.score - 1e-9) best = { a, b, s, score };
  }
  if (!best) {
    const s = tickStep(lo, hi, count);
    best = { a: roundTo(Math.floor(lo / s) * s, s), b: roundTo(Math.ceil(hi / s) * s, s), s };
  }
  const d = [best.a, best.b];
  Object.defineProperty(d, 'step', { value: best.s, enumerable: false, writable: true });
  Object.defineProperty(d, 'count', { value: count, enumerable: false, writable: true });
  return d;
}

// Ticks at multiples of a fixed step inside [d0, d1].
function stepTicks(d0, d1, step) {
  const out = [];
  const i0 = Math.ceil(d0 / step - 1e-9), i1 = Math.floor(d1 / step + 1e-9);
  for (let i = i0; i <= i1; i++) out.push(roundTo(i * step, step));
  return out;
}

export function linear(domain, range) {
  let [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  const s = (v) => r0 + ((v - d0) / span) * (r1 - r0);
  s.invert = (px) => d0 + ((px - r0) / (r1 - r0)) * span;
  s.domain = [d0, d1];
  s.range = [r0, r1];
  const pref = domain.step, prefCount = domain.count;
  s.ticks = (count = 5) => {
    if (pref && Math.abs(count - (prefCount ?? 5)) <= 1) {
      const t = stepTicks(Math.min(d0, d1), Math.max(d0, d1), pref);
      if (t.length >= 3 && t.length <= 11) return d0 > d1 ? t.reverse() : t;
    }
    return ticks(d0, d1, count);
  };
  s.kind = 'linear';
  return s;
}

export function sqrtScale(domain, range) {
  const [d0, d1] = domain, [r0, r1] = range;
  const a = Math.sqrt(Math.max(0, d0)), b = Math.sqrt(Math.max(0, d1));
  const s = (v) => r0 + ((Math.sqrt(Math.max(0, v)) - a) / (b - a || 1)) * (r1 - r0);
  s.domain = domain;
  s.range = range;
  s.kind = 'sqrt';
  return s;
}

export function logScale(domain, range) {
  let [d0, d1] = domain;
  if (!(d0 > 0 && d1 > 0)) throw new SpecError('A log scale needs values above zero.', 'Remove zeros and negative values, or use a linear scale.');
  const [r0, r1] = range;
  const l0 = Math.log10(d0), l1 = Math.log10(d1);
  const s = (v) => r0 + ((Math.log10(Math.max(v, 1e-300)) - l0) / (l1 - l0 || 1)) * (r1 - r0);
  s.domain = [d0, d1];
  s.range = range;
  s.kind = 'log';
  s.ticks = (count = 5) => {
    const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
    const p0 = Math.floor(Math.log10(lo) + 1e-9), p1 = Math.ceil(Math.log10(hi) - 1e-9);
    const gen = (mult, every = 1) => {
      const out = [];
      for (let p = p0; p <= p1; p += every) for (const m of mult) {
        const v = +(m * 10 ** p).toPrecision(12);
        if (v >= lo * 0.9999 && v <= hi * 1.0001) out.push(v);
      }
      return out;
    };
    for (const mult of [[1, 2, 3, 5, 7], [1, 2, 5], [1, 3], [1]]) {
      const t = gen(mult);
      if (t.length <= count + 1 && t.length >= 2) return t;
    }
    const t1 = gen([1]);
    if (t1.length <= count + 1) return t1.length >= 2 ? t1 : gen([1, 2, 5]);
    return gen([1], Math.ceil((p1 - p0) / count));
  };
  return s;
}

// Round a log domain outward to 1-2-5 steps (500..100,000 rather than 100..100,000).
export function niceLogDomain(lo, hi) {
  const pow = (v) => 10 ** Math.floor(Math.log10(v) + 1e-9);
  const down = (v) => { const p = pow(v), m = v / p; return +((m >= 5 ? 5 : m >= 2 ? 2 : 1) * p).toPrecision(12); };
  const up = (v) => { const p = pow(v), m = v / p; return +((m <= 1 + 1e-9 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p).toPrecision(12); };
  return [down(lo), up(hi)];
}

// ---------- time (all UTC) ----------
const MIN = 60e3, HOUR = 36e5, DAY = 864e5, WEEK = 7 * DAY, MONTH = 30.44 * DAY, YEAR = 365.25 * DAY;

const INTERVALS = [
  ['minute', 1, MIN], ['minute', 5, 5 * MIN], ['minute', 15, 15 * MIN], ['minute', 30, 30 * MIN],
  ['hour', 1, HOUR], ['hour', 3, 3 * HOUR], ['hour', 6, 6 * HOUR], ['hour', 12, 12 * HOUR],
  ['day', 1, DAY], ['day', 2, 2 * DAY], ['week', 1, WEEK], ['week', 2, 2 * WEEK],
  ['month', 1, MONTH], ['month', 2, 2 * MONTH], ['month', 3, 3 * MONTH], ['month', 6, 6 * MONTH],
  ['year', 1, YEAR], ['year', 2, 2 * YEAR], ['year', 5, 5 * YEAR], ['year', 10, 10 * YEAR],
  ['year', 20, 20 * YEAR], ['year', 25, 25 * YEAR], ['year', 50, 50 * YEAR], ['year', 100, 100 * YEAR],
];

function floorTo(t, unit, every) {
  const d = new Date(t);
  switch (unit) {
    case 'minute': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), Math.floor(d.getUTCMinutes() / every) * every);
    case 'hour': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), Math.floor(d.getUTCHours() / every) * every);
    case 'day': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    case 'week': {
      const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      const dow = (new Date(day).getUTCDay() + 6) % 7; // Monday start
      return day - dow * DAY;
    }
    case 'month': return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / every) * every, 1);
    case 'year': return Date.UTC(Math.floor(d.getUTCFullYear() / every) * every, 0, 1);
    default: return t;
  }
}

function addTo(t, unit, every) {
  const d = new Date(t);
  switch (unit) {
    case 'minute': return t + every * MIN;
    case 'hour': return t + every * HOUR;
    case 'day': return t + every * DAY;
    case 'week': return t + every * WEEK;
    case 'month': return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + every, 1);
    case 'year': return Date.UTC(d.getUTCFullYear() + every, 0, 1);
    default: return t + every;
  }
}

export function timeTicks(t0, t1, count = 6) {
  const span = Math.abs(t1 - t0);
  let pick = INTERVALS[INTERVALS.length - 1];
  for (const iv of INTERVALS) {
    if (span / iv[2] <= count) {
      pick = iv;
      break;
    }
  }
  const [unit, every] = pick;
  const out = [];
  let t = floorTo(Math.min(t0, t1), unit, every);
  if (t < Math.min(t0, t1)) t = addTo(t, unit, every);
  let guard = 0;
  while (t <= Math.max(t0, t1) + 1 && guard++ < 1000) {
    out.push(t);
    t = addTo(t, unit, every);
  }
  return { ticks: out, unit, every };
}

export function timeScale(domain, range) {
  const [d0, d1] = domain;
  const s = linear([d0, d1], range);
  s.kind = 'time';
  s.timeTicks = (count = 6) => timeTicks(d0, d1, count);
  return s;
}

// ---------- categorical ----------
export function band(domain, range, { paddingInner = 0.2, paddingOuter = 0.1, align = 0.5 } = {}) {
  const n = domain.length;
  const [r0, r1] = range;
  const span = r1 - r0;
  const step = span / Math.max(1, n - paddingInner + paddingOuter * 2);
  const bw = step * (1 - paddingInner);
  const start = r0 + (span - step * (n - paddingInner)) * align;
  const index = new Map(domain.map((d, i) => [String(d), i]));
  const s = (v) => {
    const i = index.get(String(v));
    return i == null ? NaN : start + i * step;
  };
  s.bandwidth = bw;
  s.step = step;
  s.domain = domain;
  s.range = range;
  s.center = (v) => s(v) + bw / 2;
  s.kind = 'band';
  return s;
}

export function point(domain, range, { padding = 0.5 } = {}) {
  const n = domain.length;
  const [r0, r1] = range;
  const step = n <= 1 ? 0 : (r1 - r0) / (n - 1 + padding * 2);
  const index = new Map(domain.map((d, i) => [String(d), i]));
  const s = (v) => {
    const i = index.get(String(v));
    if (i == null) return NaN;
    return n <= 1 ? (r0 + r1) / 2 : r0 + (i + padding) * step;
  };
  s.step = step;
  s.domain = domain;
  s.kind = 'point';
  s.center = s;
  s.bandwidth = 0;
  return s;
}

export const DURATIONS = { MIN, HOUR, DAY, WEEK, MONTH, YEAR };
