// Themes, palettes, size presets and the type scale.
import { normalizeColor, ensureContrast, mix } from './color.mjs';
import { SpecError } from './data.mjs';

// Categorical palettes. Order is part of the design: adjacent slots stay distinguishable under
// protanopia/deuteranopia (OKLab dE >= 10) and for normal vision (dE >= 19). Validated against
// the paper, white and dark surfaces with `chart-taste palette`.
export const PALETTE_LIGHT = ['#2d6bb4', '#e4572e', '#13a087', '#d4930a', '#c2559c', '#3f8f3a', '#7458c4', '#d93f3f'];
export const PALETTE_DARK = ['#5596e0', '#ef6640', '#16a185', '#c9921c', '#dc6aae', '#4aa243', '#9580ea', '#ec5b5b'];
export const SLOT_NAMES = ['blue', 'vermilion', 'teal', 'saffron', 'magenta', 'green', 'violet', 'red'];

export const SANS = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "Hiragino Sans", "Noto Sans JP", "Microsoft YaHei", sans-serif';
const SERIF = '"Iowan Old Style", Charter, "Bitstream Charter", "Source Serif 4", Georgia, "Noto Serif KR", "Noto Serif CJK KR", serif';
const MONO = '"JetBrains Mono", "SF Mono", Menlo, Consolas, monospace';

const BASE = {
  paper: {
    name: 'paper', dark: false,
    bg: '#faf8f3', page: '#efece4',
    ink: '#1b1a17', ink2: '#57534b', ink3: '#86817a',
    grid: '#e4e0d6', axis: '#1b1a17', tick: '#a9a398',
    context: '#cdc7ba', contextInk: '#8c867b',
    accent: '#e4572e', palette: PALETTE_LIGHT,
    seq: '#2d6bb4', diverging: ['#2d6bb4', '#e4572e'], neutral: '#ebe7de',
    band: '#1b1a17', bandOpacity: 0.055,
    good: '#2f8a3b', bad: '#d93f3f',
  },
  white: {
    name: 'white', dark: false,
    bg: '#ffffff', page: '#f3f3f1',
    ink: '#171717', ink2: '#555555', ink3: '#858585',
    grid: '#e6e6e6', axis: '#171717', tick: '#a8a8a8',
    context: '#cfcfcf', contextInk: '#8a8a8a',
    accent: '#e4572e', palette: PALETTE_LIGHT,
    seq: '#2d6bb4', diverging: ['#2d6bb4', '#e4572e'], neutral: '#ececec',
    band: '#171717', bandOpacity: 0.05,
    good: '#2f8a3b', bad: '#d93f3f',
  },
  dark: {
    name: 'dark', dark: true,
    bg: '#121417', page: '#0b0c0e',
    ink: '#eeece7', ink2: '#aaa69d', ink3: '#7f7b73',
    grid: '#272a2f', axis: '#d6d2c9', tick: '#5d5a55',
    context: '#454850', contextInk: '#8a867e',
    accent: '#ef6640', palette: PALETTE_DARK,
    seq: '#5596e0', diverging: ['#5596e0', '#ef6640'], neutral: '#34373c',
    band: '#ffffff', bandOpacity: 0.06,
    good: '#4aa243', bad: '#ec5b5b',
  },
};
BASE.light = BASE.white;
BASE.auto = BASE.paper;
BASE.ink = BASE.dark;
BASE.night = BASE.dark;

export const THEMES = ['paper', 'white', 'dark'];

export const SIZES = {
  default: { width: 680, height: null },
  doc: { width: 640, height: null },
  wide: { width: 960, height: 540 },
  square: { width: 680, height: 680 },
  portrait: { width: 640, height: 800 },
  x: { width: 800, height: 450 },
  twitter: { width: 800, height: 450 },
  social: { width: 720, height: 900 },
  linkedin: { width: 720, height: 900 },
  instagram: { width: 720, height: 900 },
  slide: { width: 1280, height: 720 },
  mobile: { width: 390, height: null },
  small: { width: 480, height: null },
};

// Width 200-4096 px, height 120-4096 px (or null: the chart picks a height for its content).
function dimension(v, name, min, base) {
  if (v == null) return base;
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > 4096) {
    throw new SpecError(`size.${name} must be a number of pixels from ${min} to 4096, got ${JSON.stringify(v)}.`, 'For example { "width": 720, "height": 480 }, or a preset such as "wide".');
  }
  return Math.round(n);
}

export function resolveSize(size) {
  if (size == null) return { ...SIZES.default };
  if (typeof size === 'string') {
    const s = Object.hasOwn(SIZES, size.toLowerCase()) ? SIZES[size.toLowerCase()] : null;
    if (!s) throw new SpecError(`Unknown size "${size}".`, `Use one of: ${Object.keys(SIZES).join(', ')}, or { "width": 720, "height": 480 }.`);
    return { ...s };
  }
  if (typeof size === 'object' && !Array.isArray(size)) {
    const base = size.preset ? resolveSize(String(size.preset)) : { ...SIZES.default };
    return { width: dimension(size.width, 'width', 200, base.width), height: dimension(size.height, 'height', 120, base.height ?? null) };
  }
  throw new SpecError('"size" must be a preset name or { width, height }.');
}

export function typeScale(width, override) {
  if (override != null && !(typeof override === 'number' && override >= 0.5 && override <= 3)) {
    throw new SpecError(`"scale" must be a number from 0.5 to 3, got ${JSON.stringify(override)}.`, '1 is the text size used at 680 px wide; 1.2 is 20% larger.');
  }
  const s = override ?? Math.min(1.5, Math.max(0.88, Math.sqrt(width / 680)));
  return {
    s,
    title: 22 * s, subtitle: 15 * s, kicker: 11.5 * s,
    label: 13 * s, tick: 12 * s, small: 11 * s, note: 11.5 * s,
    annotation: 12.5 * s, legend: 12.5 * s, value: 12 * s, big: 46 * s,
    pad: 22 * s, line: 2.25 * s, lineStrong: 2.75 * s, lineContext: 1.5 * s,
    dot: 3.6 * s,
  };
}

// Generic CSS families are written bare; every other name is quoted.
const GENERIC_FONTS = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', '-apple-system', 'blinkmacsystemfont']);

// A font list from the spec, rebuilt from its names. The list ends up inside a <style> element, so
// anything beyond letters, digits, spaces, dots, hyphens and underscores in a name is refused.
function fontList(value, key) {
  const names = typeof value === 'string' ? value.split(',').map((n) => n.trim().replace(/^(["'])(.*)\1$/, '$2').trim()).filter(Boolean) : [];
  if (!names.length || names.some((n) => !/^[\p{L}\p{N} ._-]+$/u.test(n))) {
    throw new SpecError(`theme.${key} must be a list of font names, got ${JSON.stringify(value)}.`, 'For example "Georgia, serif" or "Source Serif 4, Georgia, serif".');
  }
  return names.map((n) => (GENERIC_FONTS.has(n.toLowerCase()) || /^[a-z][a-z-]*$/i.test(n) ? n : `"${n}"`)).join(', ');
}

function themeColor(value, key) {
  const hex = normalizeColor(value);
  if (!hex) throw new SpecError(`theme.${key} must be a color, got ${JSON.stringify(value)}.`, 'Use a hex color such as "#0a7cff".');
  return hex;
}

export function resolveTheme(spec) {
  const t = spec.theme;
  let base, over = {};
  if (t == null) base = BASE.paper;
  else if (typeof t === 'string') {
    base = Object.hasOwn(BASE, t.toLowerCase()) ? BASE[t.toLowerCase()] : null;
    if (!base) throw new SpecError(`Unknown theme "${t}".`, `Use one of: ${THEMES.join(', ')}, or an object like { "base": "white", "accent": "#0a7cff" }.`);
  } else if (typeof t === 'object' && !Array.isArray(t)) {
    const name = String(t.base || 'paper').toLowerCase();
    base = Object.hasOwn(BASE, name) ? BASE[name] : null;
    if (!base) throw new SpecError(`Unknown base theme "${t.base}".`, `Use one of: ${THEMES.join(', ')}.`);
    over = t;
  } else throw new SpecError('"theme" must be a name or an object.');
  const theme = { ...base, fonts: { sans: SANS, serif: SERIF, mono: MONO, title: SANS } };
  const map = { background: 'bg', bg: 'bg', text: 'ink', ink: 'ink', muted: 'ink2', grid: 'grid', accent: 'accent', context: 'context', page: 'page' };
  for (const [k, v] of Object.entries(over)) {
    if (!Object.hasOwn(map, k) || v == null) continue;
    if ((k === 'background' || k === 'bg') && String(v).trim().toLowerCase() === 'transparent') {
      theme.transparent = true;
      theme.bg = base.bg;
    } else theme[map[k]] = themeColor(v, k);
  }
  if (over.palette != null) {
    if (!Array.isArray(over.palette) || !over.palette.length) throw new SpecError('theme.palette must be a list of colors.', 'For example ["#2d6bb4", "#e4572e", "#13a087"].');
    const bad = over.palette.filter((c) => !normalizeColor(c));
    if (bad.length) throw new SpecError(`theme.palette has invalid colors: ${bad.map((c) => JSON.stringify(c)).join(', ')}.`, 'Use hex colors such as "#2d6bb4".');
    theme.palette = over.palette.map(normalizeColor);
    theme.customPalette = true;
  }
  if (over.accent && !over.palette) theme.customAccent = true;
  if (over.font != null) {
    const font = fontList(over.font, 'font');
    theme.fonts = { ...theme.fonts, sans: font, title: font };
  }
  if (over.titleFont != null) theme.fonts.title = over.titleFont === 'serif' ? SERIF : fontList(over.titleFont, 'titleFont');
  if (over.serif === true) theme.fonts.title = SERIF;
  theme.labelInk = (c) => ensureContrast(c, theme.bg, 4.5);
  theme.soft = (c, t = 0.85) => mix(c, theme.bg, t);
  return theme;
}

// Resolve a color reference: hex, 'accent', 'context'|'gray', slot number/name ('2', 'slot2', 'teal').
export function resolveColor(ref, theme, fallback) {
  if (ref == null) return fallback;
  const r = String(ref).trim().toLowerCase();
  if (r === 'accent' || r === 'highlight') return theme.accent;
  if (r === 'context' || r === 'gray' || r === 'grey' || r === 'muted') return theme.context;
  if (r === 'ink' || r === 'text') return theme.ink;
  if (r === 'good' || r === 'positive') return theme.good;
  if (r === 'bad' || r === 'negative') return theme.bad;
  const slot = r.match(/^(?:slot)?\s*([1-8])$/);
  if (slot) return theme.palette[(+slot[1] - 1) % theme.palette.length];
  const named = SLOT_NAMES.indexOf(r);
  if (named >= 0 && !theme.customPalette) return theme.palette[named];
  const hex = normalizeColor(ref);
  if (hex) return hex;
  const hint = /^([0-9a-f]{3}|[0-9a-f]{6})$/.test(r) ? `Hex colors start with #: "#${r}".` : `Use a hex color, "accent", "gray", a slot 1-8, or a palette name: ${SLOT_NAMES.join(', ')}.`;
  throw new SpecError(`Unknown color "${ref}".`, hint);
}
