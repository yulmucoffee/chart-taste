// Number and date formatting. Supports d3-format style strings (",.0f", ".1%", "$,.2s", "+.1f", "~s"),
// named presets ("compact", "integer", "percent", "year", "currency") and objects
// ({ format, prefix, suffix, decimals }). Locale-aware separators, currency symbols and
// East-Asian compact units (만/억/조, 万/億/兆).
import { SpecError } from './data.mjs';

const LOCALE_CACHE = new Map();

export function localeInfo(locale = 'en-US') {
  if (LOCALE_CACHE.has(locale)) return LOCALE_CACHE.get(locale);
  let decimal = '.', group = ',';
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
    decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
    group = parts.find((p) => p.type === 'group')?.value ?? ',';
  } catch {
    /* unknown locale: fall back to en */
  }
  const lang = String(locale).slice(0, 2).toLowerCase();
  const currency = { ko: '₩', ja: '¥', zh: '¥', en: String(locale).toLowerCase().endsWith('gb') ? '£' : '$', de: '€', fr: '€', es: '€', it: '€', nl: '€', pt: String(locale).toLowerCase().endsWith('br') ? 'R$' : '€', in: '₹', hi: '₹' }[lang] ?? '$';
  const compact = {
    ko: [[1e12, '조'], [1e8, '억'], [1e4, '만']],
    ja: [[1e12, '兆'], [1e8, '億'], [1e4, '万']],
    zh: [[1e12, '万亿'], [1e8, '亿'], [1e4, '万']],
  }[lang] ?? [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const info = { locale, lang, decimal, group, currency, compact };
  LOCALE_CACHE.set(locale, info);
  return info;
}

function groupDigits(intStr, sep) {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function fixed(v, decimals, { grouping = true, trim = false, loc }) {
  let s = Math.abs(v).toFixed(Math.max(0, Math.min(20, decimals)));
  if (trim && s.includes('.')) s = s.replace(/\.?0+$/, '');
  let [i, f] = s.split('.');
  if (grouping) i = groupDigits(i, loc.group);
  return f ? i + loc.decimal + f : i;
}

// Swap in the locale's decimal mark and, with grouping, its thousands separator.
function localize(s, grouping, loc) {
  if (s.includes('e')) return s.replace('.', loc.decimal);
  const [i, f] = s.split('.');
  return (grouping ? groupDigits(i, loc.group) : i) + (f != null ? loc.decimal + f : '');
}

// A minus sign only when the printed number is not zero: -0.001 at one decimal is "0.0".
const signed = (v, body) => (v < 0 && /[1-9]/.test(body) ? '−' : '') + body;

// Decimals that keep `sig` significant digits of a number below 1, so 0.0004 does not print as 0.
const smallDecimals = (a, sig) => (a > 0 ? Math.min(12, Math.max(0, sig - 1 - Math.floor(Math.log10(a)))) : 0);

// Smallest number of decimals that shows `step` exactly (d3's precisionFixed).
export function precisionFor(step) {
  if (!Number.isFinite(step) || step === 0) return 0;
  const s = Math.abs(step);
  for (let d = 0; d <= 12; d++) {
    const x = s * 10 ** d;
    if (Math.abs(Math.round(x) - x) < 1e-9 * Math.max(1, x)) return d;
  }
  return 12;
}

function compactParts(v, loc) {
  const a = Math.abs(v);
  for (const [k, sym] of loc.compact) if (a >= k * 0.9995) return [v / k, sym, k];
  return [v, '', 1];
}

// Compact with a fixed number of decimals (null = automatic: 3 significant digits, trimmed).
function compact(v, decimals, loc) {
  const [x, sym] = compactParts(v, loc);
  let d = decimals;
  if (d == null) {
    const ax = Math.abs(x);
    d = ax >= 100 ? 0 : ax >= 10 ? 1 : 2;
    const s = fixed(x, d, { grouping: true, trim: true, loc });
    return s + sym;
  }
  return fixed(x, d, { grouping: true, trim: false, loc }) + sym;
}

const SI = ['y', 'z', 'a', 'f', 'p', 'n', 'µ', 'm', '', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y'];

function parseD3(fmt) {
  const m = /^(?:(.)?([<>=^]))?([+\-( ])?([$#])?(0)?(\d+)?(,)?(\.\d+)?(~)?([cdefgnprs%])?$/.exec(fmt);
  if (!m) return null;
  return {
    sign: m[3] || '-',
    symbol: m[4] || '',
    width: m[6] ? +m[6] : 0,
    comma: !!m[7],
    precision: m[8] ? +m[8].slice(1) : null,
    trim: !!m[9],
    type: m[10] || '',
  };
}

function d3Formatter(fmt, loc) {
  const p = parseD3(fmt);
  if (!p) throw new SpecError(`Unknown format "${fmt}".`, 'Use a d3-format string like ",.0f", ".1%", "$,.2s" or a preset: compact, integer, number, percent, points, currency, year.');
  const { trim, symbol, sign, precision } = p;
  const type = p.type === 'n' ? 'g' : p.type;
  const comma = p.comma || p.type === 'n';
  return (v) => {
    if (v == null || !Number.isFinite(+v)) return '';
    v = +v;
    const neg = v < 0 || Object.is(v, -0);
    let body;
    let suffix = '';
    switch (type) {
      case 'f':
        body = fixed(v, precision ?? 6, { grouping: comma, trim, loc });
        break;
      case 'd':
        body = fixed(Math.round(v), 0, { grouping: comma, loc });
        break;
      case '%':
        body = fixed(v * 100, precision ?? 6, { grouping: comma, trim, loc });
        suffix = '%';
        break;
      case 'p': {
        const s = Math.abs(v * 100).toPrecision(precision ?? 6);
        body = localize(trim ? String(+s) : s, comma, loc);
        suffix = '%';
        break;
      }
      case 's': {
        // round to the significant digits first, then pick the SI prefix: 0.5 is 500m, 999.7 is 1.00k
        const p = Math.max(1, precision ?? 6);
        const r = +Math.abs(v).toPrecision(p);
        const e = r === 0 ? 0 : Math.max(-8, Math.min(8, Math.floor(Math.log10(r) / 3)));
        const x = e >= 0 ? r / 10 ** (e * 3) : r * 10 ** (-e * 3);
        const intDigits = x >= 1 ? Math.floor(Math.log10(x)) + 1 : 1;
        let s = p >= intDigits ? x.toFixed(p - intDigits) : String(Math.round(x));
        if (trim || precision == null) s = String(+s);
        body = localize(s, false, loc) + SI[e + 8];
        break;
      }
      case 'e':
        body = localize(Math.abs(v).toExponential(precision ?? 6), false, loc);
        break;
      case 'g':
      case 'r': {
        const s = Math.abs(v).toPrecision(precision ?? 6);
        body = localize(trim ? String(+s) : s, comma, loc);
        break;
      }
      case 'c':
        body = String(v);
        break;
      default: {
        // no type: like g with trimming, plus optional grouping
        const s = precision != null ? String(+Math.abs(v).toPrecision(precision)) : String(Math.abs(v));
        body = localize(s, comma, loc);
      }
    }
    const isZero = !/[1-9]/.test(body);
    const negative = neg && !isZero;
    const sym = symbol === '$' ? loc.currency : '';
    let out = sym + body + suffix;
    if (negative) out = sign === '(' ? `(${out})` : '−' + out;
    else if (sign === '+') out = (isZero ? '' : '+') + out;
    else if (sign === ' ') out = ' ' + out;
    return out;
  };
}

// Build a formatter. `fmt` may be a string, an object, or undefined (auto from context).
// ctx: { locale, ticks, step, kind: 'tick'|'value', year }
export function makeFormat(fmt, ctx = {}) {
  const loc = localeInfo(ctx.locale || 'en-US');
  let prefix = '', suffix = '', base = fmt;
  let decimals = null;
  if (fmt && typeof fmt === 'object') {
    prefix = fmt.prefix ?? '';
    suffix = fmt.suffix ?? '';
    decimals = fmt.decimals ?? null;
    if (decimals != null && !(Number.isInteger(decimals) && decimals >= 0 && decimals <= 12)) {
      throw new SpecError(`"decimals" must be a whole number from 0 to 12, got ${JSON.stringify(fmt.decimals)}.`);
    }
    base = fmt.format ?? (fmt.currency ? 'currency' : undefined);
    if (fmt.currency && typeof fmt.currency === 'string' && fmt.currency.length === 3) {
      try {
        const sym = new Intl.NumberFormat(loc.locale, { style: 'currency', currency: fmt.currency }).formatToParts(1).find((p) => p.type === 'currency')?.value;
        if (sym) prefix = prefix || sym;
      } catch { /* ignore */ }
    }
  }
  const wrapFix = (f) => (v) => {
    if (v == null || !Number.isFinite(+v)) return '';
    const s = f(+v);
    if (!prefix && !suffix) return s;
    if (s.startsWith('−')) return '−' + prefix + s.slice(1) + suffix;
    if (s.startsWith('+')) return '+' + prefix + s.slice(1) + suffix;
    return prefix + s + suffix;
  };

  const ticks = ctx.ticks;
  const step = ctx.step ?? (ticks && ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : null);
  const maxAbs = ticks && ticks.length ? ticks.reduce((m, t) => Math.max(m, Math.abs(t)), 0) : null;

  if (base == null || base === 'auto') {
    if (ctx.year) return wrapFix((v) => String(Math.round(v)));
    if (ctx.kind === 'tick' && ticks) {
      // compact ticks from a million (1.5M); Chinese, Japanese and Korean count in 万/만 from 10,000
      // Every tick uses the unit of the largest one, so an axis reads 0.2M ... 1.2M, not 200K ... 1.2M.
      if (maxAbs >= 1e6 || (['ko', 'ja', 'zh'].includes(loc.lang) && maxAbs >= 1e4)) {
        const [, sym, unit] = compactParts(maxAbs, loc);
        const d = Math.min(decimals ?? precisionFor(step / unit), 2);
        return wrapFix((v) => (v === 0 ? '0' : signed(v, fixed(v / unit, d, { grouping: true, loc }) + sym)));
      }
      const d = decimals ?? precisionFor(step);
      return wrapFix((v) => signed(v, fixed(v, d, { grouping: true, loc })));
    }
    // value labels: two significant digits below 1, so 0.0004 is not printed as 0
    return wrapFix((v) => {
      const a = Math.abs(v);
      if (a >= 1e6) return signed(v, compact(a, decimals, loc));
      const d = decimals ?? (Number.isInteger(v) || a >= 1e4 ? 0 : a < 1 ? Math.max(2, smallDecimals(a, 2)) : 1);
      return signed(v, fixed(v, d, { grouping: true, trim: decimals == null, loc }));
    });
  }

  if (typeof base === 'string') {
    const name = base.toLowerCase();
    if (name === 'compact') {
      return wrapFix((v) => signed(v, Math.abs(v) < 1e3 && loc.lang === 'en' ? fixed(Math.abs(v), decimals ?? (Number.isInteger(v) ? 0 : Math.max(1, smallDecimals(Math.abs(v), 1))), { grouping: true, trim: decimals == null, loc }) : compact(Math.abs(v), decimals, loc)));
    }
    if (name === 'integer' || name === 'int') return wrapFix((v) => signed(v, fixed(Math.round(Math.abs(v)), 0, { grouping: true, loc })));
    if (name === 'year') return wrapFix((v) => String(Math.round(v)));
    // one decimal, or one significant digit below 1 (0.04, not 0.0)
    const plain = (a) => (Number.isInteger(a) ? 0 : a < 1 ? Math.max(1, smallDecimals(a, 1)) : 1);
    if (name === 'number' || name === 'decimal') {
      return wrapFix((v) => signed(v, fixed(Math.abs(v), decimals ?? (step != null ? precisionFor(step) : plain(Math.abs(v))), { grouping: true, loc })));
    }
    if (name === 'percent') {
      // values are fractions (0.25 -> 25%)
      return wrapFix((v) => {
        const pct = Math.abs(v) * 100;
        return signed(v, fixed(pct, decimals ?? (step != null ? precisionFor(step * 100) : pct >= 1 ? 0 : smallDecimals(pct, 1)), { grouping: true, loc }) + '%');
      });
    }
    if (name === 'points' || name === 'pct' || name === 'percent-points') {
      // values already in percent (25 -> 25%)
      return wrapFix((v) => signed(v, fixed(Math.abs(v), decimals ?? (step != null ? precisionFor(step) : plain(Math.abs(v))), { grouping: true, loc }) + '%'));
    }
    if (name === 'currency') {
      const sym = prefix ? '' : loc.currency;
      return wrapFix((v) => {
        const a = Math.abs(v);
        const s = a >= 1e6 ? compact(a, decimals, loc) : fixed(a, decimals ?? (Number.isInteger(v) || a >= 1e4 ? 0 : 2), { grouping: true, loc });
        return signed(v, sym + s);
      });
    }
    return wrapFix(d3Formatter(base, loc));
  }
  throw new SpecError(`Unsupported format: ${JSON.stringify(fmt)}.`, 'Use a d3-format string such as ",.0f", a preset name, or { "format": "percent", "decimals": 1 }.');
}

// ---------------- Dates ----------------

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  enLong: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const DAYS = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ko: ['일', '월', '화', '수', '목', '금', '토'], ja: ['日', '月', '火', '水', '木', '金', '土'] };

function monthName(m, lang, long) {
  if (lang === 'ko') return `${m + 1}월`;
  if (lang === 'ja' || lang === 'zh') return `${m + 1}月`;
  if (lang !== 'en') {
    try {
      return new Intl.DateTimeFormat(lang, { month: long ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, m, 1)));
    } catch { /* fall through */ }
  }
  return (long ? MONTHS.enLong : MONTHS.en)[m];
}

// strftime-style: %Y %y %m %b %B %d %e %H %M %S %a %q (quarter) %%
export function formatDate(date, pattern, locale = 'en-US') {
  const d = date instanceof Date ? date : new Date(date);
  const lang = String(locale).slice(0, 2).toLowerCase();
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return pattern.replace(/%([YymbBdeHMSaq%])/g, (_, k) => {
    switch (k) {
      case 'Y': return String(d.getUTCFullYear());
      case 'y': return pad(d.getUTCFullYear() % 100);
      case 'm': return pad(d.getUTCMonth() + 1);
      case 'b': return monthName(d.getUTCMonth(), lang, false);
      case 'B': return monthName(d.getUTCMonth(), lang, true);
      case 'd': return pad(d.getUTCDate());
      case 'e': return String(d.getUTCDate());
      case 'H': return pad(d.getUTCHours());
      case 'M': return pad(d.getUTCMinutes());
      case 'S': return pad(d.getUTCSeconds());
      case 'a': return (DAYS[lang] ?? DAYS.en)[d.getUTCDay()];
      case 'q': return 'Q' + (Math.floor(d.getUTCMonth() / 3) + 1);
      default: return '%';
    }
  });
}

// Localized date patterns for automatic axis labels.
export function datePatterns(locale = 'en-US') {
  const lang = String(locale).slice(0, 2).toLowerCase();
  if (lang === 'ko') return { year: '%Y년', month: '%b', monthYear: '%Y년 %b', day: '%b %e일', dayShort: '%e일', time: '%H:%M', quarter: '%q', full: '%Y년 %b %e일' };
  if (lang === 'ja' || lang === 'zh') return { year: '%Y年', month: '%b', monthYear: '%Y年%b', day: '%b%e日', dayShort: '%e日', time: '%H:%M', quarter: '%q', full: '%Y年%b%e日' };
  return { year: '%Y', month: '%b', monthYear: '%b %Y', day: '%b %e', dayShort: '%e', time: '%H:%M', quarter: '%q', full: '%b %e, %Y' };
}
