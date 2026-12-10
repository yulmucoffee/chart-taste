// Self-contained HTML page for a rendered chart: responsive inline SVG, hover/focus tooltips,
// SVG/PNG download, an accessible data table, and an optional dark variant chosen by the reader's
// color scheme (each theme is designed and validated separately, never an automatic flip).
import { esc } from './svg.mjs';

const NUM_CELL = /^([−\-+]?)([$€£¥₩]?)(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d+))?([%KMBTkmb]?)$/;

// Numeric columns: right-aligned, same number of decimals in every row so digits line up.
function alignColumn(values) {
  const parsed = values.map((v) => (v == null || v === '' ? null : NUM_CELL.exec(String(v).trim())));
  const filled = parsed.filter((m, i) => values[i] != null && values[i] !== '');
  if (!filled.length || filled.some((m) => !m)) return { numeric: false, values };
  const decimals = Math.min(2, Math.max(...filled.map((m) => (m[4] ? m[4].length : 0))));
  return {
    numeric: true,
    values: parsed.map((m, i) => {
      if (!m) return values[i];
      const frac = (m[4] ?? '').padEnd(decimals, '0').slice(0, Math.max(decimals, (m[4] ?? '').length));
      return `${m[1]}${m[2]}${m[3]}${frac ? '.' + frac : ''}${m[5]}`;
    }),
  };
}

function tableHTML(table, caption) {
  if (!table || !table.columns || !table.rows) return '';
  const cols = table.columns.map((_, j) => (j === 0 ? { numeric: false, values: table.rows.map((r) => r[j]) } : alignColumn(table.rows.map((r) => r[j]))));
  const head = table.columns.map((c, j) => `<th scope="col"${cols[j].numeric ? ' class="n"' : ''}>${esc(c ?? '')}</th>`).join('');
  const rows = table.rows.map((r, i) => `<tr>${r.map((_, j) => {
    const v = cols[j].values[i];
    return j === 0 ? `<th scope="row">${esc(v ?? '')}</th>` : `<td${cols[j].numeric ? ' class="n"' : ''}>${esc(v ?? '')}</td>`;
  }).join('')}</tr>`).join('\n');
  return `<details class="ct-data"><summary>Data</summary><div class="ct-scroll"><table><caption>${esc(caption || 'Chart data')}</caption><thead><tr>${head}</tr></thead><tbody>\n${rows}\n</tbody></table></div></details>`;
}

// Hover and keyboard-focus tooltips for every element with data-tip inside a .ct chart.
export const TIP_SCRIPT = `
(() => {
  const tip = document.getElementById('ct-tip');
  if (!tip) return;
  let current = null;
  const show = (el, x, y) => {
    const t = el.getAttribute('data-tip');
    if (!t) return;
    tip.textContent = t;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > innerHeight - 8) top = y - r.height - 14;
    tip.style.transform = 'translate(' + Math.max(8, left) + 'px,' + Math.max(8, top) + 'px)';
    if (current && current !== el) current.classList.remove('ct-hover');
    current = el;
    el.classList.add('ct-hover');
  };
  const hide = () => { tip.hidden = true; if (current) current.classList.remove('ct-hover'); current = null; };
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest && e.target.closest('.ct [data-tip]');
    if (el) show(el, e.clientX, e.clientY); else hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest('.ct [data-tip]');
    if (el) { const b = el.getBoundingClientRect(); show(el, b.left + b.width / 2, b.top); }
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  const tbtn = document.getElementById('ct-theme');
  if (tbtn) tbtn.onclick = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
  };
})();`;

export const tipCSS = (theme) => `.ct [data-tip]{cursor:default;outline:none}
.ct [data-tip]:focus-visible{outline:2px solid ${theme.accent};outline-offset:2px}
.ct .ct-hover{filter:brightness(0.92) saturate(1.1)}
#ct-tip{position:fixed;left:0;top:0;z-index:10;pointer-events:none;max-width:280px;white-space:pre-line;background:${theme.ink};color:${theme.bg};font-size:12.5px;line-height:1.4;padding:6px 9px;border-radius:5px;box-shadow:0 4px 14px rgba(0,0,0,.18);font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:no-preference){#ct-tip{transition:transform 40ms linear}}`;

// Light/dark switching for pages that hold .ct-light and .ct-dark variants.
export const variantCSS = (pageA, inkA, pageB, inkB) => `.ct-dark{display:none}
@media (prefers-color-scheme:dark){html:not([data-theme=light]){background:${pageB};color:${inkB}}html:not([data-theme=light]) .ct-light{display:none}html:not([data-theme=light]) .ct-dark{display:block}}
html[data-theme=dark]{background:${pageB};color:${inkB}}html[data-theme=dark] .ct-light{display:none}html[data-theme=dark] .ct-dark{display:block}`;

const DOWNLOAD_SCRIPT = `
(() => {
  const visible = () => [...document.querySelectorAll('.ct-variant')].find((v) => getComputedStyle(v).display !== 'none').querySelector('svg');
  const name = document.body.dataset.name || 'chart';
  const save = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + '.' + ext; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const svgText = () => new XMLSerializer().serializeToString(visible());
  document.getElementById('ct-svg').onclick = () => save(new Blob([svgText()], { type: 'image/svg+xml' }), 'svg');
  document.getElementById('ct-png').onclick = () => {
    const svg = visible();
    const w = +svg.getAttribute('width'), h = +svg.getAttribute('height'), k = 2;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w * k; c.height = h * k;
      const g = c.getContext('2d');
      g.scale(k, k);
      g.drawImage(img, 0, 0, w, h);
      c.toBlob((b) => save(b, 'png'));
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText());
  };
})();`;

// variants: [{ svg, theme, width, height, table }] — first is the light (default) variant.
export function toHTML({ variants, title, lang = 'en', name = 'chart' }) {
  const [a, b] = variants;
  const both = !!b;
  const pageA = a.theme.page, pageB = b?.theme.page;
  const inkA = a.theme.ink2, inkB = b?.theme.ink2;
  const css = `
*{box-sizing:border-box}
html{background:${pageA};color:${inkA};font:14px/1.45 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif}
body{margin:0;padding:clamp(12px,4vw,40px) clamp(8px,3vw,32px)}
main{max-width:${Math.round(a.width)}px;margin:0 auto}
.ct-variant svg{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.06)}
${tipCSS(a.theme)}
${both ? variantCSS(pageA, inkA, pageB, inkB) : '.ct-dark{display:none}'}
nav{display:flex;gap:6px;justify-content:flex-end;margin:10px 0 0;flex-wrap:wrap}
button,summary{font:inherit;font-size:12.5px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:999px;padding:3px 11px;cursor:pointer;opacity:.75}
button:hover,summary:hover{opacity:1}
.ct-data{margin-top:10px}
.ct-data summary{display:inline-block;list-style:none}
.ct-data summary::-webkit-details-marker{display:none}
.ct-scroll{overflow-x:auto;margin-top:10px}
table{border-collapse:collapse;font-size:13px;width:100%;font-variant-numeric:tabular-nums}
caption{text-align:left;font-weight:600;padding:0 0 6px}
th,td{padding:5px 10px;border-bottom:1px solid rgba(127,127,127,.25);text-align:left;white-space:nowrap}
td.n,th.n{text-align:right}
thead th{border-bottom:1.5px solid currentColor}
@media print{nav,.ct-data,#ct-tip{display:none}.ct-variant svg{box-shadow:none}}`;
  const fig = (v, cls) => `<div class="ct-variant ${cls}">${v.svg}</div>`;
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title || 'Chart')}</title>
<meta name="generator" content="chart-taste">
<style>${css}</style>
</head>
<body data-name="${esc(name)}">
<main>
${fig(a, 'ct-light')}
${both ? fig(b, 'ct-dark') : ''}
<nav aria-label="Chart actions">${both ? '<button id="ct-theme" type="button">Light / dark</button>' : ''}<button id="ct-svg" type="button">Download SVG</button><button id="ct-png" type="button">Download PNG</button></nav>
${tableHTML(a.table, title)}
</main>
<div id="ct-tip" role="tooltip" hidden></div>
<script>${TIP_SCRIPT}${DOWNLOAD_SCRIPT}</script>
</body>
</html>
`;
}
