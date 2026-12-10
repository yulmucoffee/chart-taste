// KPI tiles: the number is the chart. Label, big value, a delta with an arrow (never color alone),
// and an optional sparkline. Tiles are separated by hairlines, not boxed.
import { g, text, line, path, circle, linePath } from '../svg.mjs';
import { measure, wrap, truncate } from '../text.mjs';
import { linear } from '../scales.mjs';
import { standardLayout, highlightSet, extent, warnUnmatchedHighlight } from '../chartkit.mjs';
import { makeFormat } from '../format.mjs';
import { resolveColor } from '../theme.mjs';
import { SpecError, resolveField } from '../data.mjs';

// A number, or null for anything that is not one ("n/a", "", NaN): no delta is drawn for it.
const toNum = (v) => {
  const n = typeof v === 'number' ? v : v == null || v === '' ? null : Number(String(v).replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const sparkOf = (v) => (Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : typeof v === 'string' ? v.split(/[\s,;|]+/).map(Number).filter(Number.isFinite) : null);

function itemsFrom(ctx) {
  const { spec } = ctx;
  if (Array.isArray(spec.items) && spec.items.length) return spec.items;
  const { rows, columns } = ctx.data;
  if (!rows.length) throw new SpecError('A kpi chart needs "items" (or data rows).', 'Example: "items": [{ "label": "Revenue", "value": 4.2e9, "prefix": "$", "delta": 0.12, "deltaFormat": "percent" }]');
  const f = (names) => columns.find((c) => names.some((n) => c.name.toLowerCase() === n))?.name;
  const lf = spec.label ? resolveField(spec.label, columns) : f(['label', 'name', 'metric', 'kpi', 'title']) ?? columns.find((c) => c.type === 'string')?.name;
  const vf = spec.value ? resolveField(spec.value, columns) : f(['value', 'current', 'now']) ?? columns.find((c) => c.type === 'number')?.name;
  const df = spec.delta ? resolveField(spec.delta, columns) : f(['delta', 'change', 'diff']);
  const pf = f(['previous', 'prev', 'prior', 'before', 'baseline']);
  const sf = f(['spark', 'sparkline', 'trend', 'history']);
  return rows.map((r) => ({ label: r[lf], value: r[vf], delta: df ? r[df] : undefined, previous: pf ? r[pf] : undefined, spark: sf ? r[sf] : undefined }));
}

export function renderKpi(ctx) {
  const { spec, theme, ts } = ctx;
  const items = itemsFrom(ctx).map((it) => ({ ...it }));
  const hl = highlightSet(spec);
  warnUnmatchedHighlight(ctx, items.map((it) => it.label));
  const n = items.length;
  const inner = ctx.size.width - 2 * ts.pad;
  const gapX = 28 * ts.s;
  const rowGap = 24 * ts.s;
  // per item text
  for (const it of items) {
    const base = it.format ?? spec.format ?? null;
    const fmt = makeFormat({ format: base, prefix: it.prefix ?? spec.prefix ?? '', suffix: it.suffix ?? spec.suffix ?? '', decimals: it.decimals ?? spec.decimals }, { locale: ctx.locale, kind: 'value' });
    const v = toNum(it.value);
    it.valueText = it.valueText ?? (v == null || !Number.isFinite(v) ? String(it.value ?? '—') : fmt(v));
    let delta = toNum(it.delta);
    const prev = toNum(it.previous);
    let deltaFormat = it.deltaFormat ?? spec.deltaFormat;
    if (delta == null && prev != null && v != null) {
      // relative change by default; the plain difference for points (57.4% vs 59.1% → −1.7 pts)
      // or when a number format is asked for
      const relative = deltaFormat == null || deltaFormat === 'percent' || deltaFormat === '%';
      delta = relative ? (prev !== 0 ? (v - prev) / Math.abs(prev) : null) : v - prev;
      deltaFormat = deltaFormat ?? 'percent';
    }
    if (delta != null) {
      const dfmt = deltaFormat === 'percent' || deltaFormat === '%' ? makeFormat('+.1%', { locale: ctx.locale }) : deltaFormat === 'points' || deltaFormat === 'pp' ? (d) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(1)} pts` : makeFormat(deltaFormat ?? '+,~r', { locale: ctx.locale });
      const goodDir = it.good ?? spec.good ?? 'up';
      const isGood = goodDir === 'neutral' ? null : goodDir === 'down' ? delta < 0 : delta > 0;
      it.deltaText = (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '● ') + dfmt(delta).replace(/^\+/, '+');
      it.deltaColor = delta === 0 || isGood == null ? theme.ink2 : isGood ? theme.labelInk(theme.good) : theme.labelInk(theme.bad);
      it.deltaNote = it.deltaLabel ?? it.comparison ?? spec.deltaLabel ?? null;
    }
    it.sparkVals = sparkOf(it.spark);
  }
  const anyDelta = items.some((it) => it.deltaText), anyNote = items.some((it) => it.note);
  const anySpark = items.some((it) => it.sparkVals?.length > 1);
  const sparkBase = 26 * ts.s;
  // The tile grid for a number of columns: tile size, the big number's size, total height.
  const grid = (cols, { spark = anySpark, big, sparkH = sparkBase } = {}) => {
    const tileW = (inner - gapX * (cols - 1)) / cols;
    big = big ?? Math.min(ts.big * (cols >= 4 ? 0.86 : 1), tileW / 4.2);
    const labelLines = Math.max(1, ...items.map((it) => wrap(String(it.label ?? ''), tileW, ts.label, 600, 2).length));
    const rest = ts.label * 1.25 * labelLines + 8 * ts.s + (anyDelta ? ts.label * 1.9 : 0) + (spark ? 12 * ts.s + sparkH : 0) + (anyNote ? ts.small * 1.8 : 0) + 6 * ts.s;
    const rowsN = Math.ceil(n / cols);
    return { cols, rowsN, tileW, big, spark, sparkH, rest, tileH: rest + big, total: rowsN * (rest + big) + (rowsN - 1) * rowGap };
  };
  let L = grid(Math.max(1, Math.min(n, spec.columns ?? (inner >= 860 ? 4 : inner >= 560 ? Math.min(3, n === 4 ? 2 : 3) : n === 1 ? 1 : 2))));
  const margin = { top: 2 * ts.s };
  let layout, offsetY = 0;
  if (ctx.size.height) {
    // A fixed frame: take the tiles per row that give the biggest numbers that fit (all tiles at
    // one size; full rows and fewer rows preferred), leaving out the sparklines only when nothing
    // fits with them. Height left over goes to taller sparklines, then above and below the tiles.
    layout = standardLayout(ctx, { margin, minPlotHeight: 40 });
    const avail = layout.plot.h;
    const minBig = ts.label * 1.8;
    const widest = Math.max(1e-6, ...items.map((it) => measure(it.valueText, 1, 700, { tabular: true })));
    const colsList = spec.columns != null ? [L.cols] : Array.from({ length: n }, (_, i) => n - i).filter((c) => c === 1 || (inner - gapX * (c - 1)) / c >= 150 * ts.s);
    let best = null, bestScore = 0;
    for (const spark of anySpark ? [true, false] : [false]) {
      for (const c of colsList) {
        const G = grid(c, { spark });
        const big = Math.min(ts.big * 1.75, (G.tileW / widest) * 0.97, (avail - (G.rowsN - 1) * rowGap) / G.rowsN - G.rest);
        if (big < minBig) continue;
        const score = big * (G.rowsN > 1 && n % c ? 0.92 : 1);
        if (score > bestScore * 1.05) { best = grid(c, { spark, big }); bestScore = score; }   // more rows only for clearly bigger numbers
      }
      if (best) break;
    }
    if (best) {
      L = best;
      if (anySpark && !L.spark) ctx.warn('CT201', 'The tiles don\'t fit at this size, so the sparklines were left out. Use a taller size or fewer tiles.');
    } else {
      // Nothing fits: the most tiles per row, the smallest number, no sparklines, and a warning.
      for (let c = L.cols + 1; spec.columns == null && L.total > avail && c <= n; c++) {
        const next = grid(c);
        if (next.tileW < 150 * ts.s) break;
        L = next;
      }
      const shrink = (G) => (G.total <= avail ? G : grid(G.cols, { spark: G.spark, big: Math.max(minBig, Math.min(G.big, (avail - (G.rowsN - 1) * rowGap) / G.rowsN - G.rest)) }));
      L = shrink(L);
      if (L.total > avail && L.spark) {
        L = shrink(grid(L.cols, { spark: false }));
        ctx.warn('CT201', 'The tiles don\'t fit at this size, so the sparklines were left out. Use a taller size or fewer tiles.');
      }
      if (L.total > avail + 1) ctx.warn('CT201', `The tiles don't fit at this size (${Math.round(L.total)}px needed, ${Math.round(avail)}px available). Use a taller size or fewer tiles.`);
    }
    if (L.total < avail) {
      if (L.spark) L = grid(L.cols, { spark: true, big: L.big, sparkH: sparkBase + Math.min(sparkBase, ((avail - L.total) * 0.5) / L.rowsN) });
      offsetY = Math.max(0, (avail - L.total) * 0.45);
    }
  } else {
    layout = standardLayout(ctx, { margin, preferredPlotHeight: () => L.total, minPlotHeight: 40 });
  }
  const { frame, plot, width, height } = layout;
  const { cols, tileW, tileH, big } = L;
  const parts = [];
  items.forEach((it, i) => {
    const r = Math.floor(i / cols), c = i % cols;
    const x0 = plot.x + c * (tileW + gapX), y0 = plot.y + offsetY + r * (tileH + rowGap);
    if (c > 0) parts.push(line(x0 - gapX / 2, y0, x0 - gapX / 2, y0 + tileH - 4 * ts.s, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
    if (r > 0 && c === 0) parts.push(line(plot.x, y0 - rowGap / 2, plot.x + plot.w, y0 - rowGap / 2, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
    const isHl = hl.has(String(it.label));
    const out = [];
    let y = y0 + ts.label * 0.95;
    wrap(String(it.label ?? ''), tileW, ts.label, 600, 2).forEach((l) => {
      out.push(text(x0, y, l, { fill: isHl ? theme.accent : theme.ink2, fontSize: ts.label, fontWeight: 600 }));
      y += ts.label * 1.25;
    });
    y += 8 * ts.s + big * 0.62;
    const vSize = Math.min(big, (tileW / Math.max(1, measure(it.valueText, big, 700, { tabular: true }))) * big);
    out.push(text(x0, y, it.valueText, { fill: isHl ? theme.labelInk(theme.accent) : theme.ink, fontSize: vSize, fontWeight: 700, letterSpacing: -0.02 * vSize, class: 'ct-num ct-kpi-value' }));
    y += big * 0.38;
    if (it.deltaText) {
      y += ts.label * 1.35;
      out.push(text(x0, y, it.deltaText, { fill: it.deltaColor, fontSize: ts.label, fontWeight: 700, class: 'ct-num' }));
      const dw = measure(it.deltaText, ts.label, 700, { tabular: true });   // drawn as .ct-num
      if (it.deltaNote) out.push(text(x0 + dw + 6 * ts.s, y, truncate(String(it.deltaNote), tileW - dw - 6 * ts.s, ts.label), { fill: theme.ink3, fontSize: ts.label }));
      y += ts.label * 0.55;
    }
    if (L.spark && it.sparkVals && it.sparkVals.length > 1) {
      const sv = it.sparkVals;
      const sy0 = y + 10 * ts.s, sh = L.sparkH;
      const [lo, hi] = extent(sv);
      const sx = linear([0, sv.length - 1], [x0 + 1, x0 + Math.min(tileW, Math.max(220 * ts.s, big * 4)) - 4 * ts.s]);
      const syy = linear([lo, hi === lo ? lo + 1 : hi], [sy0 + sh, sy0]);
      const pts = sv.map((v, k) => [sx(k), syy(v)]);
      const color = resolveColor(it.color ?? spec.sparkColor, theme, isHl ? theme.accent : theme.ink2);
      out.push(path(linePath(pts), { fill: 'none', stroke: color, strokeWidth: 1.75 * ts.s, strokeLinejoin: 'round', strokeLinecap: 'round', class: 'ct-spark' }));
      const [lx, ly] = pts[pts.length - 1];
      out.push(circle(lx, ly, 2.75 * ts.s, { fill: color, stroke: theme.bg, strokeWidth: 1.25 * ts.s }));
      y = sy0 + sh;
    }
    if (it.note) out.push(text(x0, y + ts.small * 1.5, truncate(String(it.note), tileW, ts.small), { fill: theme.ink3, fontSize: ts.small }));
    parts.push(g({ class: 'ct-kpi', 'data-tip': `${it.label}: ${it.valueText}${it.deltaText ? ` (${it.deltaText.replace(/^[▲▼●] /, '')}${it.deltaNote ? ' ' + it.deltaNote : ''})` : ''}` }, out));
  });
  ctx.table = { columns: ['Metric', 'Value', 'Change'], rows: items.map((it) => [String(it.label ?? ''), it.valueText, it.deltaText ? it.deltaText.replace(/^[▲▼●] /, '') + (it.deltaNote ? ' ' + it.deltaNote : '') : '']) };
  Object.assign(ctx.meta, { tiles: n, columns: cols });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const kpi = { name: 'kpi', render: renderKpi, noData: true };
