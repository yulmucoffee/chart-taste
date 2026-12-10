// Public API. Everything here runs in Node 18+, Deno, Bun and the browser: no dependencies,
// no file system access (pass `readFile` when the spec points at a data file).
import { render, normalizeType } from './render.mjs';
import { toHTML } from './html.mjs';
import { ensureContrast, isColor } from './color.mjs';

export { render, normalizeType };
export { toHTML };
export { CHARTS, ALIASES } from './charts/index.mjs';
export { CATALOG, FACET_EXAMPLE, catalogEntry } from './catalog.mjs';
export { lintSpec } from './lint.mjs';
export { describeColumns, suggest, inspectText, starterSpec, withYearRanges } from './inspect.mjs';
export { checkPalette, contrast, deltaE, simulate, ensureContrast, mix } from './color.mjs';
export { SpecError, parseCSV, loadData, inferColumns } from './data.mjs';
export { THEMES, SIZES, PALETTE_LIGHT, PALETTE_DARK, SLOT_NAMES } from './theme.mjs';
export { galleryHTML } from './gallery.mjs';
export { parseSpecText } from './spec-text.mjs';
export { VERSION } from './version.mjs';

const LIGHT = new Set(['paper', 'white', 'light', 'auto']);
const DARK_BG = '#121417';

// The dark counterpart of a light spec, or null when the spec is already dark or uses a custom
// background/palette that has no designed dark version.
export function darkVariant(spec) {
  const t = spec.theme;
  if (t == null || (typeof t === 'string' && LIGHT.has(t.toLowerCase()))) return { ...spec, theme: 'dark' };
  if (t && typeof t === 'object' && (!t.base || LIGHT.has(String(t.base).toLowerCase())) && !t.palette && !t.background && !t.bg) {
    const { base, grid, context, text, ink, muted, page, ...rest } = t;
    const out = { ...rest, base: 'dark' };
    if (isColor(out.accent)) out.accent = ensureContrast(out.accent, DARK_BG, 3);
    return { ...spec, theme: out };
  }
  return null;
}

// Render a spec to a self-contained HTML page. With `dark` (default true) a light spec also gets
// its dark version, shown when the reader's system is in dark mode or the toggle is pressed.
export function renderHTML(spec, { dark = true, lang, name, ...opts } = {}) {
  const light = render(spec, opts);
  const variants = [light];
  const dspec = dark ? darkVariant(spec) : null;
  if (dspec) variants.push(render(dspec, opts));
  const html = toHTML({
    variants: variants.map((r) => ({ svg: r.svg, theme: r.theme, width: r.width, height: r.height, table: r.table })),
    title: spec.title, lang: lang ?? spec.lang ?? (/[ㄱ-힝]/.test(spec.title ?? '') ? 'ko' : 'en'), name, locale: spec.locale || 'en-US',
  });
  return { html, width: light.width, height: light.height, warnings: light.warnings, table: light.table, meta: light.meta };
}
