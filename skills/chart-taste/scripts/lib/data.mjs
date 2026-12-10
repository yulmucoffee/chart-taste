// Data loading and shaping: CSV/TSV/JSON parsing, type inference, field lookup, wide->long.

export class SpecError extends Error {
  constructor(message, hint) {
    super(message);
    this.name = 'SpecError';
    this.hint = hint;
  }
}

export function parseCSV(text, delimiter) {
  text = String(text).replace(/^﻿/, '');
  if (!delimiter) {
    const first = text.split(/\r?\n/, 1)[0] || '';
    const counts = [',', '\t', ';', '|'].map((d) => [d, first.split(d).length]);
    counts.sort((a, b) => b[1] - a[1]);
    delimiter = counts[0][1] > 1 ? counts[0][0] : ',';
  }
  const rows = [];
  let row = [], field = '', inQuotes = false, i = 0;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"' && field === '') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === delimiter) {
      row.push(field);
      field = '';
      i++;
      continue;
    }
    if (c === '\r') {
      i++;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
      continue;
    }
    field += c;
    i++;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!nonEmpty.length) return [];
  const header = nonEmpty[0].map((h, j) => h.trim() || `column${j + 1}`);
  return nonEmpty.slice(1).map((r) => {
    const o = {};
    header.forEach((h, j) => (o[h] = r[j] != null ? r[j].trim() : ''));
    return o;
  });
}

// Thousands may be grouped with commas (1,234) or spaces (1 234, also no-break and narrow no-break).
const NUM_RE = /^[+\-−]?\(?[$€£¥₩₹]?\s*[+\-−]?(\d{1,3}(?:,\d{3})+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)?(\.\d+)?([eE][+-]?\d+)?\s*%?\)?\s*[kKmMbB]?$/;

// "1,5", "12,75", "1.234,5" and "1 234,5" use a decimal comma (European style): rewrite them as
// "1.5", "12.75" and "1234.5". A comma followed by exactly three digits stays a thousands separator.
function decimalComma(s) {
  const grouped = /^(.*?\d)((?:[. \u00a0\u202f]\d{3})+),(\d+)(\D*)$/.exec(s);
  if (grouped && !/[.,]/.test(grouped[1].replace(/^\D*/, ''))) return grouped[1] + grouped[2].replace(/[. \u00a0\u202f]/g, '') + '.' + grouped[3] + grouped[4];
  const single = /^(\D*\d+),(\d{1,2}|\d{4,})(\D*)$/.exec(s);
  return single ? `${single[1]}.${single[2]}${single[3]}` : s;
}

export function parseNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  let s = String(v).trim();
  if (s === '' || /^(na|n\/a|nan|null|none|-|—|–)$/i.test(s)) return null;
  // "02134" or "007" is a code (a ZIP code, an ID), not a number: the leading zero would be lost
  if (/^0\d+$/.test(s)) return null;
  s = decimalComma(s);
  if (!NUM_RE.test(s) || !/\d/.test(s)) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/−/g, '-').replace(/[$€£¥₩₹%\s,]/g, '');
  let mult = 1;
  const suf = s.slice(-1).toLowerCase();
  if (suf === 'k') mult = 1e3;
  else if (suf === 'm') mult = 1e6;
  else if (suf === 'b') mult = 1e9;
  if (mult !== 1) s = s.slice(0, -1);
  const n = Number(s) * mult;
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

const DATE_RE = /^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/;
const QUARTER_RE = /^(\d{4})[-\s]?Q([1-4])$/i;
const QUARTER_RE2 = /^Q([1-4])[-\s]?(\d{4})$/i;
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_LONG = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// 0-11 for "Mar", "March" or "Sept"; -1 for any other word ("Market" is not March).
function monthIndex(word) {
  const w = word.toLowerCase();
  const i = MONTH_NAMES.indexOf(w);
  if (i >= 0) return i;
  return w === 'sept' ? 8 : MONTH_LONG.indexOf(w);
}

// Epoch ms for a calendar date, or null when the day doesn't exist (Feb 30).
function ymd(y, mo, d) {
  const t = Date.UTC(y, mo - 1, d);
  return mo >= 1 && mo <= 12 && new Date(t).getUTCDate() === d ? t : null;
}

// Returns epoch ms (UTC) or null. Plain 4-digit years are NOT dates unless `allowYear`.
export function parseDate(v, { allowYear = false } = {}) {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number') return allowYear && v >= 1000 && v <= 9999 && Number.isInteger(v) ? Date.UTC(v, 0, 1) : null;
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  let m = DATE_RE.exec(s);
  if (m) {
    if (!m[2] && !allowYear) return null;
    const [, Y, Mo = '1', D = '1', h = '0', mi = '0', sec = '0', tz] = m;
    const mo = +Mo, d = +D;
    if (ymd(+Y, mo, d) == null) return null;
    let t = Date.UTC(+Y, mo - 1, d, +h, +mi, +sec);
    if (tz && tz !== 'Z') {
      const sign = tz[0] === '-' ? -1 : 1;
      const [hh, mm] = tz.slice(1).replace(':', '').match(/(\d{2})(\d{2})/).slice(1);
      t -= sign * (+hh * 60 + +mm) * 60e3;
    }
    return t;
  }
  m = QUARTER_RE.exec(s) || null;
  if (m) return Date.UTC(+m[1], (+m[2] - 1) * 3, 1);
  m = QUARTER_RE2.exec(s);
  if (m) return Date.UTC(+m[2], (+m[1] - 1) * 3, 1);
  // "Mar 2024", "March 2024", "15 Mar 2024", "Mar 15, 2024"
  m = /^([a-z]{3,9})\.?\s+(\d{4})$/i.exec(s);
  if (m) {
    const mi = monthIndex(m[1]);
    if (mi >= 0) return Date.UTC(+m[2], mi, 1);
  }
  m = /^(\d{1,2})\s+([a-z]{3,9})\.?\s+(\d{4})$/i.exec(s);
  if (m) {
    const mi = monthIndex(m[2]);
    if (mi >= 0) return ymd(+m[3], mi + 1, +m[1]);
  }
  m = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(s);
  if (m) {
    const mi = monthIndex(m[1]);
    if (mi >= 0) return ymd(+m[3], mi + 1, +m[2]);
  }
  // 3/1/2025 (US: month first, unless the first number can only be a day) and 01.03.2025 (day first)
  m = /^(\d{1,2})([/.])(\d{1,2})\2(\d{4})$/.exec(s);
  if (m) {
    const [a, b] = [+m[1], +m[3]];
    const dayFirst = m[2] === '.' || a > 12;
    const [mo, d] = dayFirst ? [b, a] : [a, b];
    return ymd(+m[4], mo, d);
  }
  // Korean: 2025. 3. 1.
  m = /^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?$/.exec(s);
  if (m) return ymd(+m[1], +m[2], +m[3]);
  // Korean: 2024년 3월, 2024년 3월 15일
  m = /^(\d{4})년\s*(\d{1,2})월(?:\s*(\d{1,2})일)?$/.exec(s);
  if (m) return ymd(+m[1], +m[2], m[3] ? +m[3] : 1);
  return null;
}

// A time from the spec (an explicit tick, an annotation): a year such as 2024, epoch milliseconds,
// or a date string. Always UTC, so the chart does not depend on the machine's time zone.
export function timeValue(v) {
  if (typeof v === 'number' && Math.abs(v) > 9999) return v;
  return parseDate(v, { allowYear: true });
}

// Digits after the decimal point as written ("5.0" -> 1, 2.75 -> 2, "1,234" -> 0).
function writtenDecimals(v) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || Number.isInteger(v)) return 0;
    const s = String(v);
    const e = /e-(\d+)$/.exec(s);
    if (e) return Math.min(6, +e[1] + ((s.split('e')[0].split('.')[1] || '').length));
    return (s.split('.')[1] || '').length;
  }
  const m = /\.(\d+)/.exec(String(v).replace(/,/g, ''));
  return m ? m[1].length : 0;
}

// [min, max] of the finite numbers in `values`; [Infinity, -Infinity] when there are none, like
// Math.min() and Math.max(). A loop, because spreading 130,000 values into Math.min overflows the stack.
export function extent(values) {
  let lo = Infinity, hi = -Infinity;
  for (const v of values) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

// Decimals for value labels: one precision for the whole column, so 5.0 and 20.7 line up.
// Bigger numbers get fewer decimals; more are kept only when rounding would merge values.
function labelDecimals(nums, written) {
  if (!nums.length || written === 0) return 0;
  const [lo, hi] = extent(nums);
  const maxAbs = Math.max(Math.abs(lo), Math.abs(hi));
  let d = maxAbs >= 100 ? 0 : maxAbs >= 10 ? Math.min(written, 1) : Math.min(written, 2);
  const distinct = [...new Set(nums)];
  if (distinct.length <= 60) {
    while (d < Math.min(written, 3)) {
      const k = 10 ** d;
      if (new Set(distinct.map((n) => Math.round(n * k))).size === distinct.length) break;
      d++;
    }
  }
  return d;
}

export function inferColumns(rows) {
  const names = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!names.includes(k)) names.push(k);
  return names.map((name) => {
    const vals = rows.map((r) => r[name]).filter((v) => v != null && String(v).trim() !== '');
    let numeric = 0, dates = 0, percent = 0, currency = null, ints = 0;
    for (const v of vals) {
      const n = parseNumber(v);
      if (n != null) {
        numeric++;
        if (Number.isInteger(n)) ints++;
        if (typeof v === 'string' && v.includes('%')) percent++;
        const cm = typeof v === 'string' && v.match(/[$€£¥₩]/);
        if (cm) currency = cm[0];
      } else if (parseDate(v) != null) dates++;
    }
    const total = vals.length || 1;
    let type = 'string';
    if (vals.length && numeric === vals.length) type = 'number';
    else if (vals.length && dates + numeric === vals.length && dates > 0 && numeric === 0) type = 'date';
    else if (vals.length && dates / total >= 0.9) type = 'date';
    const nums = type === 'number' ? vals.map(parseNumber) : [];
    const [lo, hi] = extent(nums);
    const written = type === 'number' ? vals.reduce((m, v) => Math.max(m, writtenDecimals(v)), 0) : null;
    // Years in time order: each value is new and later than the last new one, or seen before.
    // That holds in long data too, where every year repeats once per series.
    const firsts = [...new Set(nums)];
    const increasing = firsts.length > 1 && firsts.every((n, i) => i === 0 || n > firsts[i - 1]);
    const yearLike = type === 'number' && ints === vals.length && nums.every((n) => n >= 1000 && n <= 2999) &&
      (/year|yr|년|年|season|cohort|vintage/i.test(name) || (increasing && nums.every((n) => n >= 1800 && n <= 2100)));
    const distinct = new Set(vals.map(String)).size;
    return {
      name,
      type,
      percent: percent > 0 && percent >= numeric * 0.5,
      currency,
      year: yearLike,
      distinct,
      count: vals.length,
      decimals: written,
      labelDecimals: type === 'number' ? labelDecimals(nums, written) : null,
      min: nums.length ? lo : null,
      max: nums.length ? hi : null,
    };
  });
}

export function coerce(rows, columns) {
  return rows.map((r) => {
    const o = {};
    for (const c of columns) {
      const v = r[c.name];
      if (c.type === 'number') o[c.name] = parseNumber(v);
      else if (c.type === 'date') {
        const t = v instanceof Date ? v.getTime() : parseDate(v);
        o[c.name] = t;
      } else o[c.name] = v == null ? '' : String(v);
    }
    return o;
  });
}

const norm = (s) => String(s).toLowerCase().replace(/[\s_\-./()%]+/g, '');

export function resolveField(name, columns, role = 'field') {
  if (name == null) return null;
  const names = columns.map((c) => c.name);
  if (names.includes(name)) return name;
  const lower = names.find((n) => n.toLowerCase() === String(name).toLowerCase());
  if (lower) return lower;
  const nn = names.find((n) => norm(n) === norm(name));
  if (nn) return nn;
  const close = names.filter((n) => norm(n).includes(norm(name)) || norm(name).includes(norm(n)));
  throw new SpecError(
    `${role} "${name}" is not a column in the data.`,
    `Available columns: ${names.map((n) => JSON.stringify(n)).join(', ')}${close.length ? `. Did you mean ${close.map((n) => JSON.stringify(n)).join(' or ')}?` : ''}`,
  );
}

export function column(columns, name) {
  return columns.find((c) => c.name === name);
}

// Normalize spec.data into { rows, columns }. readFile(path) -> string is injected by the caller.
export function loadData(spec, { readFile, baseDir } = {}) {
  let raw = spec.data;
  if (raw == null) throw new SpecError('The spec has no "data".', 'Add "data": [ {...}, ... ] or "data": "file.csv" (path relative to the spec file).');
  if (typeof raw === 'string') {
    if (!readFile) throw new SpecError('"data" is a file path, but no file reader is available here.', 'Inline the rows as an array of objects.');
    const path = raw;
    const content = readFile(path, baseDir);
    if (/\.json$/i.test(path)) {
      try {
        raw = JSON.parse(content);
      } catch (e) {
        throw new SpecError(`${path} is not valid JSON: ${e.message}`, 'Check it with a JSON validator, or save the data as CSV.');
      }
    } else raw = parseCSV(content, /\.tsv$/i.test(path) ? '\t' : undefined);
  }
  // a JSON file may hold the same shapes as inline data
  if (raw && !Array.isArray(raw) && typeof raw === 'object') {
    if (Array.isArray(raw.values)) raw = raw.values;
    else if (typeof raw.csv === 'string') raw = parseCSV(raw.csv);
    else if (raw.columns && typeof raw.columns === 'object') {
      // column-oriented: { columns: { year: [...], value: [...] } }
      const cols = raw.columns;
      const keys = Object.keys(cols);
      const notList = keys.find((k) => !Array.isArray(cols[k]));
      if (notList != null) throw new SpecError(`data.columns.${notList} must be a list of values.`, 'For example { "columns": { "year": [2023, 2024], "value": [12, 15] } }.');
      const n = keys.reduce((m, k) => Math.max(m, cols[k].length), 0);
      raw = Array.from({ length: n }, (_, i) => Object.fromEntries(keys.map((k) => [k, cols[k][i]])));
    } else throw new SpecError('"data" must be an array of row objects, a file path, or { values: [...] }.');
  }
  if (!Array.isArray(raw)) throw new SpecError('"data" must be an array of row objects.');
  if (raw.length && Array.isArray(raw[0])) {
    // array of arrays with header row
    const [head, ...body] = raw;
    const bad = body.findIndex((r) => !Array.isArray(r));
    if (bad >= 0) throw new SpecError(`Row ${bad + 2} of "data" is not a list like the header row.`, 'With a header row, every row is a list: [["year", "value"], [2024, 12]].');
    raw = body.map((r) => Object.fromEntries(head.map((h, i) => [String(h), r[i]])));
  }
  const bad = raw.findIndex((r) => typeof r !== 'object' || r === null || Array.isArray(r));
  if (bad >= 0) throw new SpecError(`Row ${bad + 1} of "data" is ${JSON.stringify(raw[bad]) ?? String(raw[bad])}, not an object.`, 'Rows look like {"year": 2024, "value": 12}.');
  if (!raw.length) throw new SpecError('The data has no rows.', 'Add at least one row, like {"year": 2024, "value": 12}.');
  const columns = inferColumns(raw);
  const rows = coerce(raw, columns);
  return { rows, columns };
}
