// The editorial frame around every chart: kicker, headline, dek (subtitle), legend,
// plot area, and footer (source, notes, credit).
import { el, g, rect, text, textLines, line, esc } from './svg.mjs';
import { measure, wrap } from './text.mjs';

// Wrap into the same number of lines as a greedy wrap, but with lines as even as possible, so a
// headline never ends on a lonely word.
export function balancedWrap(text, maxWidth, size, weight, maxLines) {
  const greedy = wrap(text, maxWidth, size, weight, maxLines);
  if (greedy.length < 2 || greedy.some((l) => l.endsWith('…'))) return greedy;
  let lo = maxWidth * 0.5, hi = maxWidth, best = greedy;
  for (let k = 0; k < 14; k++) {
    const mid = (lo + hi) / 2;
    const w = wrap(text, mid, size, weight, Infinity);
    if (w.length <= greedy.length) {
      best = w;
      hi = mid;
    } else lo = mid;
  }
  return best;
}

// Lay out the header and footer for a given width. Returns sizes so the caller can decide the
// plot height, then `draw(totalHeight)` to emit SVG. Text cut to fit is reported through `warn`.
export function layoutFrame({ spec, theme, ts, width, legend, warn }) {
  const pad = ts.pad;
  const inner = width - pad * 2;
  const header = [];
  let y = pad;
  const cutShort = (what, text, maxWidth, size, weight, maxLines) => {
    if (warn && wrap(text, maxWidth, size, weight).length > maxLines) {
      warn('CT203', `The ${what} was cut short to fit in ${maxLines} lines. Shorten it or use a wider size.`);
    }
  };

  const kicker = spec.kicker ? String(spec.kicker).toUpperCase() : null;
  if (kicker) {
    y += ts.kicker;
    header.push({ kind: 'kicker', y, text: kicker });
    y += ts.kicker * 0.75;
  }
  const titleLines = spec.title ? balancedWrap(String(spec.title), inner, ts.title, 700, 3) : [];
  if (spec.title) cutShort('title', String(spec.title), inner, ts.title, 700, 3);
  const titleLH = ts.title * 1.18;
  if (titleLines.length) {
    y += ts.title * 0.92;
    header.push({ kind: 'title', y, lines: titleLines, lh: titleLH });
    y += titleLH * (titleLines.length - 1) + ts.title * 0.3;
  }
  const subLines = spec.subtitle ? wrap(String(spec.subtitle), inner, ts.subtitle, 400, 4) : [];
  if (spec.subtitle) cutShort('subtitle', String(spec.subtitle), inner, ts.subtitle, 400, 4);
  const subLH = ts.subtitle * 1.36;
  if (subLines.length) {
    y += (titleLines.length ? 6 * ts.s : 0) + ts.subtitle * 0.95;
    header.push({ kind: 'subtitle', y, lines: subLines, lh: subLH });
    y += subLH * (subLines.length - 1) + ts.subtitle * 0.35;
  }

  // Legend (rows of swatch + label)
  let legendRows = [];
  if (legend && legend.kind === 'ramp' && legend.colors?.length) {
    // Stepped color legend for heatmaps and choropleth-like charts: [title] [■■■■■] with boundary labels.
    const n = legend.colors.length + (legend.lead ? 1 : 0);
    const titleW = legend.title ? measure(legend.title, ts.legend, 600) + 12 * ts.s : 0;
    const sw = Math.min(40 * ts.s, Math.max(18 * ts.s, (inner - titleW) / (n + 1)));
    y += 14 * ts.s;
    header.push({ kind: 'ramp', y, sw, titleW, ...legend });
    y += 10 * ts.s + 5 * ts.s + ts.tick * 1.05;
  } else if (legend && legend.items && legend.items.length) {
    const gap = 16 * ts.s;
    const sw = legend.swatch === 'line' ? 16 * ts.s : 10 * ts.s;
    let row = [], rowW = 0;
    for (const it of legend.items) {
      const w = sw + 6 * ts.s + measure(it.label, ts.legend, 500);
      if (row.length && rowW + gap + w > inner) {
        legendRows.push(row);
        row = [];
        rowW = 0;
      }
      row.push({ ...it, w });
      rowW += (row.length > 1 ? gap : 0) + w;
    }
    if (row.length) legendRows.push(row);
    y += 14 * ts.s;
    const legendTop = y;
    y += legendRows.length * ts.legend * 1.6;
    header.push({ kind: 'legend', y: legendTop, rows: legendRows, sw, gap, swatch: legend.swatch || 'square' });
  }
  y += (header.length ? 18 : 4) * ts.s;
  const headerHeight = y;

  // Footer
  const footParts = [];
  const lang = String(spec.locale || 'en').slice(0, 2).toLowerCase();
  const words = { ko: ['출처: ', '주: '], ja: ['出典: ', '注: '], zh: ['来源：', '注：'], de: ['Quelle: ', 'Hinweis: '], fr: ['Source : ', 'Note : '], es: ['Fuente: ', 'Nota: '] }[lang] ?? ['Source: ', 'Note: '];
  if (spec.source) footParts.push((/^(source|sources|data|출처|자료|出典|来源|quelle|fuente)\s*[:：]/i.test(spec.source) ? '' : words[0]) + spec.source);
  const notes = (Array.isArray(spec.notes) ? spec.notes : spec.notes ? [spec.notes] : spec.note ? [spec.note] : []).map(String);
  for (const n of notes) footParts.push((/^(note|notes|주|참고|注|hinweis|nota)\s*[:：]/i.test(n) ? '' : words[1]) + n);
  const credit = spec.credit ? String(spec.credit) : null;
  const creditW = credit ? measure(credit, ts.small, 600) + 16 * ts.s : 0;
  const footLines = [];
  footParts.forEach((p, i) => {
    const maxWidth = inner - (i === 0 ? creditW : 0);
    footLines.push(...wrap(p, maxWidth, ts.small, 400, 3));
    cutShort(i === 0 && spec.source ? 'source line' : 'note', p, maxWidth, ts.small, 400, 3);
  });
  const footLH = ts.small * 1.42;
  const footerHeight = footLines.length || credit ? 16 * ts.s + Math.max(1, footLines.length) * footLH + pad * 0.6 : pad;

  return {
    pad, inner, headerHeight, footerHeight,
    draw(totalHeight) {
      const out = [];
      for (const h of header) {
        if (h.kind === 'kicker') out.push(text(pad, h.y, h.text, { fill: theme.accent, fontSize: ts.kicker, fontWeight: 700, letterSpacing: 0.9 * ts.s, class: 'ct-kicker' }));
        else if (h.kind === 'title') out.push(textLines(pad, h.y, h.lines, h.lh, { fill: theme.ink, fontSize: ts.title, fontWeight: 700, letterSpacing: -0.015 * ts.title, fontFamily: theme.fonts.title, class: 'ct-title' }));
        else if (h.kind === 'subtitle') out.push(textLines(pad, h.y, h.lines, h.lh, { fill: theme.ink2, fontSize: ts.subtitle, class: 'ct-subtitle' }));
        else if (h.kind === 'ramp') {
          const items = [];
          const sh = 10 * ts.s;
          if (h.title) items.push(text(pad, h.y + sh * 0.5, h.title, { fill: theme.ink2, fontSize: ts.legend, fontWeight: 600, dominantBaseline: 'central' }));
          let x0 = pad + h.titleW;
          if (h.lead) {
            items.push(rect(x0, h.y, h.sw - 1, sh, { fill: h.lead.color }));
            items.push(text(x0 + h.sw / 2, h.y + sh + 5 * ts.s + ts.tick * 0.8, h.lead.label, { fill: theme.ink2, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-num' }));
            x0 += h.sw + 6 * ts.s;
          }
          h.colors.forEach((c, i) => items.push(rect(x0 + i * h.sw, h.y, h.sw - 1, sh, { fill: c })));
          const labels = h.labels || [];
          const centered = labels.length === h.colors.length;
          labels.forEach((l, i) => {
            if (l == null || l === '' || (h.lead && i === 0 && String(l) === String(h.lead.label))) return;
            const lx = centered ? x0 + (i + 0.5) * h.sw : x0 + i * h.sw;
            items.push(text(lx, h.y + sh + 5 * ts.s + ts.tick * 0.8, l, { fill: theme.ink2, fontSize: ts.tick, textAnchor: !centered && i === 0 ? 'start' : 'middle', class: 'ct-num' }));
          });
          out.push(g({ class: 'ct-legend ct-legend-ramp' }, items));
        } else if (h.kind === 'legend') {
          let ly = h.y;
          for (const row of h.rows) {
            let lx = pad;
            const cy = ly + ts.legend * 0.55;
            const items = [];
            for (const it of row) {
              if (h.swatch === 'line') items.push(line(lx, cy, lx + h.sw, cy, { stroke: it.color, strokeWidth: (it.strokeWidth || 2.5) * ts.s, strokeLinecap: 'round', strokeDasharray: it.dash || null }));
              else if (h.swatch === 'dot') items.push(el('circle', { cx: lx + h.sw / 2, cy, r: h.sw / 2, fill: it.color }));
              else items.push(rect(lx, cy - h.sw / 2, h.sw, h.sw, { fill: it.color, rx: 2 * ts.s }));
              items.push(text(lx + h.sw + 6 * ts.s, cy, it.label, { fill: theme.ink2, fontSize: ts.legend, fontWeight: 500, dominantBaseline: 'central' }));
              lx += it.w + h.gap;
            }
            out.push(g({ class: 'ct-legend-row' }, items));
            ly += ts.legend * 1.6;
          }
        }
      }
      // footer
      const fy0 = totalHeight - this.footerHeight + 16 * ts.s + ts.small * 0.9;
      if (footLines.length) out.push(textLines(pad, fy0, footLines, footLH, { fill: theme.ink3, fontSize: ts.small, class: 'ct-source' }));
      if (credit) out.push(text(width - pad, fy0, credit, { fill: theme.ink3, fontSize: ts.small, fontWeight: 600, textAnchor: 'end', class: 'ct-credit' }));
      return g({ class: 'ct-frame' }, out);
    },
  };
}

export function svgDocument({ width, height, theme, body, title, desc, id }) {
  const bg = theme.transparent ? '' : rect(0, 0, width, height, { fill: theme.bg });
  const css = `.ct text{font-family:${theme.fonts.sans};font-kerning:normal}.ct .ct-num{font-variant-numeric:tabular-nums}.ct .ct-title{font-family:${theme.fonts.title}}`;
  return el('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 0 ${Math.round(width)} ${Math.round(height)}`,
    width: Math.round(width),
    height: Math.round(height),
    role: 'img',
    'aria-labelledby': `${id}-t ${id}-d`,
    class: 'ct',
    fontFamily: theme.fonts.sans,
    style: 'font-family:' + theme.fonts.sans.replace(/"/g, "'"),
  }, [
    el('title', { id: `${id}-t` }, esc(title || 'Chart')),
    el('desc', { id: `${id}-d` }, esc(desc || '')),
    el('style', {}, css),
    bg,
    body,
  ]);
}
