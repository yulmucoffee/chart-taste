// Themes, palettes, size presets and the type scale.
import { isColor, ensureContrast, mix } from './color.mjs';
import { SpecError } from './data.mjs';

// Categorical palettes. Order is part of the design: adjacent slots stay distinguishable under
// protanopia/deuteranopia (OKLab dE >= 10) and for normal vision (dE >= 19). Validated against
// the paper, white and dark surfaces with `chart-taste palette`.
export const PALETTE_LIGHT = ['#2d6bb4', '#e4572e', '#13a087', '#d4930a', '#c2559c', '#3f8f3a', '#7458c4', '#d93f3f'];
export const PALETTE_DARK = ['#5596e0', '#ef6640', '#16a185', '#c9921c', '#dc6aae', '#4aa243', '#9580ea', '#ec5b5b'];
export const SLOT_NAMES = ['blue', 'vermilion', 'teal', 'saffron', 'magenta', 'green', 'violet', 'red'];

const SANS = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "Hiragino Sans", "Noto Sans JP", "Microsoft YaHei", sans-serif';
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

export function resolveSize(size) {
  if (size == null) return { ...SIZES.default };
  if (typeof size === 'string') {
    const s = SIZES[size.toLowerCase()];
    if (!s) throw new SpecError(`Unknown size "${size}".`, `Use one of: ${Object.keys(SIZES).join(', ')}, or { "width": 720, "height": 480 }.`);
    return { ...s };
  }
  if (typeof size === 'object') {
    const base = size.preset ? resolveSize(size.preset) : { ...SIZES.default };
    return { width: size.width ?? base.width, height: size.height ?? base.height ?? null };
  }
  throw new SpecError('"size" must be a preset name or { width, height }.');
}

export function typeScale(width, override) {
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

export function resolveTheme(spec) {
  let t = spec.theme;
  let base, over = {};
  if (t == null) base = BASE.paper;
  else if (typeof t === 'string') {
    base = BASE[t.toLowerCase()];
    if (!base) throw new SpecError(`Unknown theme "${t}".`, `Use one of: ${THEMES.join(', ')}, or an object like { "base": "white", "accent": "#0a7cff" }.`);
  } else if (typeof t === 'object') {
    base = BASE[(t.base || 'paper').toLowerCase()];
    if (!base) throw new SpecError(`Unknown base theme "${t.base}".`, `Use one of: ${THEMES.join(', ')}.`);
    over = t;
  } else throw new SpecError('"theme" must be a name or an object.');
  const theme = { ...base, fonts: { sans: SANS, serif: SERIF, mono: MONO, title: SANS } };
  const map = { background: 'bg', bg: 'bg', text: 'ink', ink: 'ink', muted: 'ink2', grid: 'grid', accent: 'accent', context: 'context', page: 'page' };
  for (const [k, v] of Object.entries(over)) {
    if (map[k] && v != null) {
      if (k !== 'background' && k !== 'bg' && !isColor(v)) throw new SpecError(`theme.${k} must be a color, got ${JSON.stringify(v)}.`);
      theme[map[k]] = v;
    }
  }
  if (over.background === 'transparent' || over.bg === 'transparent') {
    theme.transparent = true;
    theme.bg = base.bg;
  }
  if (Array.isArray(over.palette)) {
    const bad = over.palette.filter((c) => !isColor(c));
    if (bad.length) throw new SpecError(`theme.palette has invalid colors: ${bad.join(', ')}`);
    theme.palette = over.palette;
    theme.customPalette = true;
  }
  if (over.accent && !over.palette) theme.customAccent = true;
  if (over.font) theme.fonts = { ...theme.fonts, sans: over.font, title: over.font };
  if (over.titleFont) theme.fonts.title = over.titleFont === 'serif' ? SERIF : over.titleFont;
  if (over.serif === true || over.titleFont === 'serif') theme.fonts.title = SERIF;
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
  if (isColor(ref)) return String(ref);
  throw new SpecError(`Unknown color "${ref}".`, `Use a hex color, "accent", "gray", a slot 1-8, or a palette name: ${SLOT_NAMES.join(', ')}.`);
}
