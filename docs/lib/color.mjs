// Color math: parsing, OKLab/OKLCH, contrast, CVD simulation, ramps.
// Zero dependencies. All public functions take and return hex strings unless noted.

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Accepts #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba() and a few CSS names. Alpha is ignored.
// Anything else is null: a bare "beef" or "decade" is a word, not a color.
const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/;
const RGB_RE = /^rgba?\(\s*(\d+(?:\.\d+)?)(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)\s*(?:[,/]\s*\d*\.?\d+%?\s*)?\)$/;

export function parseColor(input) {
  if (input == null) return null;
  const s = String(input).trim().toLowerCase();
  if (Object.hasOwn(NAMED, s)) return parseColor(NAMED[s]);
  const hex = HEX_RE.exec(s);
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1].slice(0, 3)].map((c) => c + c).join('') : hex[1];
    const n = parseInt(h.slice(0, 6), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const rgb = RGB_RE.exec(s);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((v) => clamp01(Number(v) / 255));
  return null;
}

const NAMED = {
  black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff',
  gray: '#808080', grey: '#808080', orange: '#ffa500', yellow: '#ffff00', purple: '#800080',
  teal: '#008080', navy: '#000080', pink: '#ffc0cb', brown: '#a52a2a',
};

// The color as #rrggbb, or null when it is not a color.
export function normalizeColor(input) {
  const rgb = parseColor(input);
  return rgb ? toHex(rgb) : null;
}

export function isColor(input) {
  return parseColor(input) != null;
}

export function toHex(rgb) {
  return '#' + rgb.map((v) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')).join('');
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab([r, g, b]) {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function toOklch(hex) {
  const [L, a, b] = rgbToOklab(parseColor(hex));
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}

function inGamut(rgb) {
  return rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
}

// OKLCH -> hex with chroma reduction to stay inside sRGB.
export function fromOklch(L, C, H) {
  const h = (H * Math.PI) / 180;
  let c = C;
  for (let i = 0; i < 40; i++) {
    const rgb = oklabToRgb([L, c * Math.cos(h), c * Math.sin(h)]);
    if (inGamut(rgb)) return toHex(rgb);
    c *= 0.94;
  }
  return toHex(oklabToRgb([L, 0, 0]));
}

export function luminance(hex) {
  const [r, g, b] = parseColor(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// Mix two colors in OKLab. t=0 -> a, t=1 -> b.
export function mix(a, b, t) {
  const A = rgbToOklab(parseColor(a)), B = rgbToOklab(parseColor(b));
  return toHex(oklabToRgb([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]));
}

// Darken (or lighten on dark backgrounds) a color until it reaches `min` contrast on `bg`.
// Used for text that carries a series identity (e.g. line end labels).
export function ensureContrast(color, bg, min = 4.5) {
  if (contrast(color, bg) >= min) return color;
  const [L, C, H] = toOklch(color);
  const darkBg = luminance(bg) < 0.2;
  for (let i = 1; i <= 50; i++) {
    const L2 = darkBg ? Math.min(0.99, L + i * 0.01) : Math.max(0.05, L - i * 0.01);
    const out = fromOklch(L2, C * (darkBg ? 1 : 0.98), H);
    if (contrast(out, bg) >= min) return out;
  }
  return darkBg ? '#ffffff' : '#000000';
}

// Text color to place on top of a filled mark.
export function textOn(fill, light = '#ffffff', dark = '#141414') {
  return contrast(fill, light) >= 3.2 ? light : dark;
}

// Sequential ramp from a base color: n steps light -> dark (or dark -> light on dark bg).
export function sequentialRamp(base, n, { dark = false } = {}) {
  const [, C, H] = toOklch(base);
  const out = [];
  const L0 = dark ? 0.32 : 0.95, L1 = dark ? 0.86 : 0.34;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 1 : i / (n - 1);
    const L = L0 + (L1 - L0) * t;
    const c = 0.02 + (C - 0.02) * Math.min(1, t * 1.25);
    out.push(fromOklch(L, c, H));
  }
  return out;
}

// Continuous interpolation along a list of hex stops.
export function interpolateStops(stops, t) {
  if (stops.length === 1) return stops[0];
  const x = clamp01(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}

// ---- Color-vision-deficiency simulation (Machado, Oliveira & Fernandes 2009, severity 1.0) ----
const CVD = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulate(hex, type) {
  const m = CVD[type];
  const lin = parseColor(hex).map(toLinear);
  const out = m.map((row) => clamp01(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]));
  return toHex(out.map(toGamma));
}

export function deltaE(a, b) {
  const A = rgbToOklab(parseColor(a)), B = rgbToOklab(parseColor(b));
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * 100;
}

// Checks a categorical palette the way chart-taste's own palettes are checked.
export function checkPalette(colors, { surface = '#ffffff', mode = 'light', pairs = 'adjacent' } = {}) {
  const results = [];
  const band = mode === 'dark' ? [0.48, 0.7] : [0.43, 0.78];
  const outBand = colors.filter((c) => {
    const L = toOklch(c)[0];
    return L < band[0] - 0.005 || L > band[1] + 0.005;
  });
  results.push({ check: 'lightness band', ok: outBand.length === 0, detail: outBand.length ? `outside L ${band[0]}-${band[1]}: ${outBand.join(', ')}` : `all inside L ${band[0]}-${band[1]}` });
  const gray = colors.filter((c) => toOklch(c)[1] < 0.1);
  results.push({ check: 'chroma floor', ok: gray.length === 0, detail: gray.length ? `reads as gray (C < 0.10): ${gray.join(', ')}` : 'all C >= 0.10' });
  const pairList = [];
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      if (pairs === 'all' || j === i + 1) pairList.push([colors[i], colors[j]]);
    }
  }
  let worstCvd = { d: Infinity }, worstNormal = { d: Infinity };
  for (const [a, b] of pairList) {
    for (const t of ['protan', 'deutan']) {
      const d = deltaE(simulate(a, t), simulate(b, t));
      if (d < worstCvd.d) worstCvd = { d, a, b, t };
    }
    const d = deltaE(a, b);
    if (d < worstNormal.d) worstNormal = { d, a, b };
  }
  if (pairList.length) {
    results.push({ check: 'CVD separation', ok: worstCvd.d >= 8, warn: worstCvd.d >= 6 && worstCvd.d < 8, detail: `worst ${pairs} pair ${worstCvd.a} / ${worstCvd.b} dE ${worstCvd.d.toFixed(1)} (${worstCvd.t}); target >= 8` });
    results.push({ check: 'normal-vision floor', ok: worstNormal.d >= 15, detail: `worst ${pairs} pair ${worstNormal.a} / ${worstNormal.b} dE ${worstNormal.d.toFixed(1)}; floor >= 15` });
  }
  const low = colors.map((c) => [c, contrast(c, surface)]).filter(([, r]) => r < 3);
  results.push({ check: 'contrast vs surface', ok: true, warn: low.length > 0, detail: low.length ? `below 3:1 (needs direct labels or a data table): ${low.map(([c, r]) => `${c} ${r.toFixed(2)}`).join(', ')}` : 'all >= 3:1' });
  return results;
}
