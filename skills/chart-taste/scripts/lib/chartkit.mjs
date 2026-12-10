// Shared helpers for chart modules: spec normalization, field inference, series shaping,
// color assignment, formatting and the standard frame layout.
import { SpecError, resolveField, column, parseDate, extent, timeValue } from './data.mjs';
import { layoutFrame } from './frame.mjs';
import { makeFormat, formatDate, datePatterns } from './format.mjs';
import { resolveColor } from './theme.mjs';
import { mix } from './color.mjs';

export function axisSpec(v) {
  if (v == null) return {};
  if (typeof v === 'string') return { field: v };
  if (Array.isArray(v)) return { field: v };
  if (typeof v === 'object') return { ...v };
  throw new SpecError(`Axis must be a field name or an object, got ${JSON.stringify(v)}.`);
}

export const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function highlightSet(spec) {
  return new Set(asList(spec.highlight).map(String));
}

// Pick the x field: explicit, else first date/year column, else first string column, else first column.
export function inferX(ctx, xs) {
  const { columns } = ctx.data;
  if (xs.field != null) return resolveField(xs.field, columns, 'x');
  const pick = columns.find((c) => c.type === 'date') || columns.find((c) => c.year) || columns.find((c) => c.type === 'string') || columns[0];
  if (!pick) throw new SpecError('The data has no columns.');
  return pick.name;
}

export function xKindOf(ctx, xs, xField) {
  const t = xs.type && String(xs.type).toLowerCase();
  if (t === 'time' || t === 'date' || t === 'temporal') return 'time';
  if (t === 'year') return 'year';
  if (t === 'linear' || t === 'quantitative' || t === 'number') return 'linear';
  if (t === 'band' || t === 'category' || t === 'categorical' || t === 'ordinal' || t === 'nominal') return 'band';
  const c = column(ctx.data.columns, xField);
  if (c.type === 'date') return 'time';
  if (c.year) return 'year';
  if (c.type === 'number') return 'linear';
  return 'band';
}

// x value for a row, as a number for continuous kinds.
export function xValue(row, field, kind) {
  const v = row[field];
  if (kind === 'time') return typeof v === 'number' ? v : parseDate(v, { allowYear: true });
  if (kind === 'year' || kind === 'linear') return typeof v === 'number' ? v : Number(v);
  return v == null ? '' : String(v);
}

// Build series for x/y charts. Supports long format (y + series) and wide format (y: [fields]).
export function shapeSeries(ctx, { xField, xKind, ys, seriesSpec }) {
  const { rows, columns } = ctx.data;
  let yFields;
  if (Array.isArray(ys.field)) yFields = ys.field.map((f) => resolveField(f, columns, 'y'));
  else if (ys.field != null) yFields = [resolveField(ys.field, columns, 'y')];
  else {
    yFields = columns.filter((c) => c.type === 'number' && c.name !== xField && !c.year).map((c) => c.name);
    if (!yFields.length) throw new SpecError('No numeric column found for y.', 'Set "y": "<numeric column>".');
  }
  for (const f of yFields) {
    const c = column(columns, f);
    if (!c.count) throw new SpecError(`y field "${f}" has no values.`, 'Every row is empty in this column. Check the column name and the data.');
    if (c.type !== 'number') throw new SpecError(`y field "${f}" is not numeric (looks like ${c.type}).`, 'Pick a numeric column for y, or clean the values (e.g. remove text like "n/a").');
  }
  let seriesField = seriesSpec?.field ?? (typeof seriesSpec === 'string' ? seriesSpec : null);
  if (seriesField) seriesField = resolveField(seriesField, columns, 'series');
  else if (yFields.length === 1 && ys.field != null) {
    // auto-detect long format: repeated x values + a string column
    const xs = rows.map((r) => String(r[xField]));
    if (new Set(xs).size < xs.length) {
      const cand = columns.find((c) => c.type === 'string' && c.name !== xField && c.distinct > 1 && c.distinct < rows.length);
      if (cand) seriesField = cand.name;
    }
  }
  const labels = (seriesSpec && typeof seriesSpec === 'object' && seriesSpec.labels) || ctx.spec.seriesLabels || {};
  const series = [];
  const byName = new Map();
  const get = (name) => {
    if (!byName.has(name)) {
      const s = { name, label: labels[name] ?? name, values: [] };
      byName.set(name, s);
      series.push(s);
    }
    return byName.get(name);
  };
  for (const row of rows) {
    const x = xValue(row, xField, xKind);
    if (xKind !== 'band' && !Number.isFinite(x)) continue;
    if (seriesField) {
      const y = row[yFields[0]];
      get(String(row[seriesField])).values.push({ x, y: Number.isFinite(y) ? y : null, row });
    } else {
      for (const f of yFields) {
        const y = row[f];
        get(f).values.push({ x, y: Number.isFinite(y) ? y : null, row });
      }
    }
  }
  if (xKind !== 'band') for (const s of series) s.values.sort((a, b) => a.x - b.x);
  if (seriesSpec && typeof seriesSpec === 'object' && Array.isArray(seriesSpec.order)) {
    const order = seriesSpec.order.map(String);
    series.sort((a, b) => (order.indexOf(a.name) + 1 || 999) - (order.indexOf(b.name) + 1 || 999));
  }
  return { series, yFields, seriesField };
}

// Assign colors. Highlighted names take the accent sequence; others go to context gray when a
// highlight is present. Explicit spec.colors always win.
export function assignColors(names, ctx, { contextWhenHighlight = true, quiet = false } = {}) {
  const { spec, theme } = ctx;
  const hl = highlightSet(spec);
  const hlList = asList(spec.highlight).map(String);
  const explicit = spec.colors || {};
  const hasHl = names.some((n) => hl.has(String(n)));
  const palette = theme.palette;
  const accentSeq = [theme.accent, ...palette.filter((c) => c.toLowerCase() !== theme.accent.toLowerCase())];
  const out = new Map();
  let k = 0, h = 0;
  for (const n of names) {
    const key = String(n);
    let color, role = 'normal';
    if (explicit[key] != null) color = resolveColor(explicit[key], theme);
    if (hasHl) {
      if (hl.has(key)) {
        role = 'highlight';
        color = color ?? accentSeq[Math.max(0, hlList.indexOf(key)) % accentSeq.length];
        h++;
      } else if (contextWhenHighlight) {
        role = 'context';
        color = color ?? theme.context;
      }
    }
    if (!color) color = palette[k % palette.length];
    if (role === 'normal') k++;
    out.set(key, { color, role });
  }
  if (!hasHl && hl.size && ctx.warn && !quiet) ctx.warn('CT105', `highlight ${JSON.stringify([...hl])} matched nothing. Available: ${names.slice(0, 12).map((n) => JSON.stringify(String(n))).join(', ')}`);
  if (names.length > palette.length && !hasHl) ctx.warn?.('CT102', `${names.length} colored series is more than the palette's ${palette.length} distinguishable colors. Highlight the series that matter ("highlight") or split into small multiples ("facet").`);
  return out;
}

export function barContextColor(theme) {
  return theme.dark ? mix(theme.context, theme.ink, 0.12) : mix(theme.context, theme.ink, 0.1);
}

// Formatter for an axis or value labels, taking column hints (%, currency, year) into account.
export function formatter(ctx, as, colName, extra = {}) {
  const col = colName ? column(ctx.data.columns, colName) : null;
  let fmt = as?.format;
  if (fmt == null && col) {
    if (col.percent) fmt = { suffix: '%', ...(as?.prefix ? { prefix: as.prefix } : {}) };
    else if (col.currency) fmt = { prefix: col.currency };
  }
  // value labels share one precision per column (5.0%, 20.7%), unless a format says otherwise
  const autoDecimals = extra.kind === 'value' && col && col.type === 'number' && !col.year && col.labelDecimals != null && as?.decimals == null &&
    Math.max(Math.abs(col.min ?? 0), Math.abs(col.max ?? 0)) < 1e6 && (fmt == null || (typeof fmt === 'object' && fmt.decimals == null && fmt.format == null) || fmt === 'points' || fmt === 'number')
    ? col.labelDecimals : null;
  if (as && (as.prefix || as.suffix) && (fmt == null || typeof fmt === 'string')) fmt = { format: fmt, prefix: as.prefix, suffix: as.suffix, decimals: as.decimals ?? autoDecimals ?? undefined };
  else if (as && as.decimals != null && fmt == null) fmt = { decimals: as.decimals };
  else if (autoDecimals != null) fmt = typeof fmt === 'object' && fmt ? { ...fmt, decimals: autoDecimals } : { format: fmt ?? undefined, decimals: autoDecimals };
  return makeFormat(fmt, { locale: ctx.locale, year: col?.year && extra.kind !== 'value' && !as?.format, ...extra });
}

export function formatX(ctx, xs, xField, kind) {
  if (kind === 'time') {
    const pattern = xs.format;
    const p = datePatterns(ctx.locale);
    return (v) => formatDate(v, pattern || p.full, ctx.locale);
  }
  if (kind === 'year') return xs.format ? makeFormat(xs.format, { locale: ctx.locale }) : (v) => String(v);
  if (kind === 'linear') return formatter(ctx, xs, xField, { kind: 'value' });
  return (v) => String(v);
}

// Format dates for band (period) axes: month/quarter/year granularity guessed from spacing.
export function periodFormatter(ctx, values, pattern) {
  const p = datePatterns(ctx.locale);
  if (pattern) return (v) => formatDate(v, pattern, ctx.locale);
  const sorted = [...values].sort((a, b) => a - b);
  const d = sorted.length > 1 ? sorted[1] - sorted[0] : 365 * 864e5;
  const DAY = 864e5;
  if (d >= 360 * DAY) return (v) => formatDate(v, p.year, ctx.locale);
  if (d >= 88 * DAY) return (v) => formatDate(v, '%q %Y', ctx.locale);
  if (d >= 27 * DAY) {
    const years = new Set(sorted.map((t) => new Date(t).getUTCFullYear()));
    return years.size > 1 ? (v) => formatDate(v, p.monthYear, ctx.locale) : (v) => formatDate(v, p.month, ctx.locale);
  }
  return (v) => formatDate(v, p.day, ctx.locale);
}

// Lay out frame + plot. margin: extra space around the plot inside the frame.
export function standardLayout(ctx, { legend, margin = {}, preferredPlotHeight, minPlotHeight = 120 }) {
  const { spec, theme, ts, size } = ctx;
  const width = size.width;
  const frame = layoutFrame({ spec, theme, ts, width, legend, warn: ctx.warn });
  const m = { left: 0, right: 0, top: 0, bottom: 0, ...margin };
  const plotX = frame.pad + m.left;
  const plotW = Math.max(40, width - frame.pad * 2 - m.left - m.right);
  let plotH;
  let height;
  if (size.height) {
    plotH = size.height - frame.headerHeight - frame.footerHeight - m.top - m.bottom;
    if (plotH < minPlotHeight * 0.6) ctx.warn('CT201', `The chart is cramped (${Math.round(plotH)}px of plot height). Shorten the title/subtitle/notes or use a taller size.`);
    plotH = Math.max(minPlotHeight * 0.6, plotH);
    height = size.height;
  } else {
    const pref = typeof preferredPlotHeight === 'function' ? preferredPlotHeight(plotW) : preferredPlotHeight ?? plotW * 0.56;
    plotH = Math.max(minPlotHeight, pref);
    height = frame.headerHeight + m.top + plotH + m.bottom + frame.footerHeight;
  }
  const plot = { x: plotX, y: frame.headerHeight + m.top, w: plotW, h: plotH };
  return { frame, plot, width, height };
}

// Hover text for a mark. Marks are not keyboard stops: a chart can have hundreds of them, and the
// data table carries the same values for keyboard and screen-reader users.
export function tip(text) {
  return { 'data-tip': text };
}

// [min, max] of the finite numbers in values, in a loop: Math.min(...values) overflows the call
// stack past ~120k values. Defined in data.mjs; charts import it from here with the other helpers.
export { extent };

// Sort items in place by an explicit list ("sort": ["B", "A"]): listed keys first, in list
// order; the rest follow in their current order.
export function orderBy(items, order, key = (d) => d) {
  const list = asList(order).map(String);
  const rank = new Map();
  list.forEach((k, i) => { if (!rank.has(k)) rank.set(k, i); });
  const at = (d) => rank.get(String(key(d))) ?? list.length;
  return items.sort((a, b) => at(a) - at(b));
}

// CT105 when "highlight" names nothing on the chart: usually a typo or a value of another field.
export function warnUnmatchedHighlight(ctx, names) {
  const hl = highlightSet(ctx.spec);
  if (!hl.size) return;
  const shown = [];
  for (const n of names) {
    const s = String(n);
    if (hl.has(s)) return;
    if (shown.length < 12 && !shown.includes(s)) shown.push(s);
  }
  ctx.warn('CT105', `highlight ${JSON.stringify([...hl])} matched nothing. Available: ${shown.map((n) => JSON.stringify(n)).join(', ')}`);
}

// A date given in the spec for a time axis ("min", an annotation's "x"): parsed in UTC like the
// data, never in the machine's time zone (timeValue in data.mjs, shared with axes and annotations).
export function specTime(v, what) {
  const t = timeValue(v);
  if (!Number.isFinite(t)) throw new SpecError(`${what} ${JSON.stringify(v)} is not a date.`, 'Use the same date format as the data, e.g. "2024-03-01", "2024-03" or "2024-Q1".');
  return t;
}

// Split points into runs of consecutive defined ones, so an area breaks at a gap like its line.
export function runsOf(points, defined = (p) => p.y != null) {
  const runs = [];
  let run = [];
  for (const p of points) {
    if (defined(p)) run.push(p);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

// A log axis needs values above zero: name the value that breaks it instead of drawing NaN.
export function checkLogAxis(values, as, axis) {
  const lo = Math.min(extent(values)[0], as.min ?? Infinity);
  if (lo <= 0) {
    throw new SpecError(`"${axis}" uses a log scale, but ${as.min != null && as.min <= 0 ? `its "min" is ${as.min}` : `the data has ${lo}`}. A log scale needs values above zero.`,
      `Remove "log" from "${axis}" to use a linear scale, or leave out the zero and negative values.`);
  }
}

// CT106 when several rows give a value for one mark that can show only one of them (two rows
// for "Spain" in a dot plot). keys: one per row. Charts that sum such rows don't call this.
export function warnRepeatedRows(ctx, keys, kept = 'first') {
  const seen = new Set(), repeated = new Set();
  for (const k of keys) {
    const s = String(k);
    if (seen.has(s)) repeated.add(s);
    seen.add(s);
  }
  warnRepeatedMarks(ctx, [...repeated], kept);
}

// The CT106 warning for a chart that found its repeated marks itself; names are as shown.
export function warnRepeatedMarks(ctx, names, kept = 'first') {
  if (!names.length) return;
  ctx.warn('CT106', `More than one row gives a value for ${names.slice(0, 5).map((k) => JSON.stringify(k)).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''}; the chart uses the ${kept} of them. Sum or filter the rows first.`);
}
