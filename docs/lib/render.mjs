// Entry point: spec -> SVG string (+ warnings, data table, metadata).
import { loadData, SpecError } from './data.mjs';
import { resolveTheme, resolveSize, typeScale } from './theme.mjs';
import { svgDocument } from './frame.mjs';
import { CHARTS, ALIASES } from './charts/index.mjs';
import { lintSpec } from './lint.mjs';
import { renderFacets, FACETABLE } from './charts/facet.mjs';

let idCounter = 0;

export function normalizeType(type) {
  if (!type) throw new SpecError('The spec has no "type".', `Pick one of: ${Object.keys(CHARTS).join(', ')}.`);
  const t = String(type).toLowerCase().trim();
  const name = ALIASES[t] ?? t;
  if (!CHARTS[name]) throw new SpecError(`Unknown chart type "${type}".`, `Pick one of: ${Object.keys(CHARTS).join(', ')}.`);
  return name;
}

export function render(specIn, { readFile, baseDir, id } = {}) {
  if (!specIn || typeof specIn !== 'object') throw new SpecError('The spec must be a JSON object.');
  const spec = { ...specIn };
  const type = normalizeType(spec.type);
  spec.type = type;
  const chart = CHARTS[type];
  const theme = resolveTheme(spec);
  const size = resolveSize(spec.size ?? (spec.width || spec.height ? { width: spec.width, height: spec.height } : undefined));
  const ts = typeScale(size.width, spec.scale);
  const data = chart.noData && spec.data == null ? { rows: [], columns: [] } : loadData(spec, { readFile, baseDir });
  const warnings = [];
  const seen = new Set();
  const ctx = {
    spec, theme, size, ts, data,
    locale: spec.locale || 'en-US',
    meta: { type },
    table: null,
    warn(code, message, level = 'warn') {
      const key = code + message;
      if (seen.has(key)) return;
      seen.add(key);
      warnings.push({ code, level, message });
    },
  };
  let out;
  if (spec.facet != null && spec.facet !== false) {
    if (!FACETABLE.has(type)) throw new SpecError(`"facet" works with ${[...FACETABLE].join(', ')} charts, not "${type}".`, 'Remove "facet" or switch the type.');
    out = renderFacets(ctx, type);
  } else out = chart.render(ctx);
  const uid = id || `ct${(++idCounter).toString(36)}`;
  const desc = [spec.subtitle, spec.source ? `Source: ${spec.source}` : null].filter(Boolean).join('. ');
  const svg = svgDocument({ width: out.width, height: out.height, theme, ts, body: [out.frame.draw(out.plot, out.height), out.body].join(''), title: spec.title || spec.alt || `${type} chart`, desc: spec.alt || desc, id: uid });
  for (const w of lintSpec(spec, ctx)) ctx.warn(w.code, w.message, w.level);
  return { svg, width: Math.round(out.width), height: Math.round(out.height), warnings, table: ctx.table, meta: ctx.meta, theme, spec };
}
