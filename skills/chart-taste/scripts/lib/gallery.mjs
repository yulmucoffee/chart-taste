// A contact sheet of rendered charts: every chart in light and dark, with its spec one click away.
// `chart-taste gallery specs/ -o gallery.html` writes one; the project's docs page is built on it.
import { esc } from './svg.mjs';
import { TIP_SCRIPT, tipCSS, variantCSS } from './html.mjs';

// JSON with one row per line, long data cut to a few rows: readable, and copyable as a starting point.
export function specPreview(spec, { maxRows = 4 } = {}) {
  const lines = ['{'];
  const keys = Object.keys(spec);
  keys.forEach((k, i) => {
    const comma = i < keys.length - 1 ? ',' : '';
    const v = spec[k];
    if (k === 'data' && Array.isArray(v)) {
      const shown = v.slice(0, maxRows).map((r) => `    ${JSON.stringify(r)}`);
      const more = v.length - shown.length;
      lines.push(`  "data": [`);
      lines.push(shown.join(',\n') + (more > 0 ? `,\n    "… ${more} more row${more === 1 ? '' : 's'}"` : ''));
      lines.push(`  ]${comma}`);
    } else if (k === 'items' && Array.isArray(v)) {
      lines.push(`  "items": [`);
      lines.push(v.map((r) => `    ${JSON.stringify(r)}`).join(',\n'));
      lines.push(`  ]${comma}`);
    } else lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)}${comma}`);
  });
  lines.push('}');
  return lines.join('\n');
}

// items: [{ name, type, light: { svg, theme, width, height }, dark?, spec?, note? }]
export function galleryHTML(items, { title = 'chart-taste gallery', intro = '', lang = 'en', header = '', footer = '', columns = 2 } = {}) {
  const first = items[0];
  if (!first) throw new Error('The gallery has no charts.');
  const A = first.light.theme, B = items.find((i) => i.dark)?.dark.theme;
  const both = !!B;
  const css = `
*{box-sizing:border-box}
html{background:${A.page};color:${A.ink};font:15px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;-webkit-font-smoothing:antialiased}
body{margin:0}
.wrap{max-width:1480px;margin:0 auto;padding:clamp(16px,4vw,48px) clamp(12px,3vw,40px)}
header.top{display:flex;gap:16px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;margin-bottom:28px}
header.top h1{font-size:clamp(26px,3.2vw,38px);line-height:1.1;letter-spacing:-.02em;margin:0 0 6px}
header.top p{margin:0;max-width:64ch;opacity:.8}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,${columns === 1 ? 900 : 560}px),1fr));gap:clamp(16px,2vw,28px);align-items:start}
figure.card{margin:0;min-width:0}
.ct-variant svg{display:block;width:100%;height:auto;border-radius:6px;box-shadow:0 1px 2px rgba(0,0,0,.05),0 6px 20px rgba(0,0,0,.05)}
figcaption{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:9px 2px 0;font-size:13px;opacity:.85}
.badge{font:600 11.5px/1 "JetBrains Mono","SF Mono",Menlo,Consolas,monospace;letter-spacing:.02em;border:1px solid currentColor;border-radius:999px;padding:4px 8px;opacity:.8}
.name{font-family:"JetBrains Mono","SF Mono",Menlo,Consolas,monospace;font-size:12px;opacity:.7}
.note{flex-basis:100%;font-size:12.5px;opacity:.75}
details.spec{margin-left:auto}
details.spec summary{cursor:pointer;font-size:12.5px;list-style:none;border:1px solid currentColor;border-radius:999px;padding:2px 10px;opacity:.75}
details.spec summary::-webkit-details-marker{display:none}
details.spec[open]{flex-basis:100%;margin-left:0}
details.spec pre{margin:8px 0 0;padding:12px 14px;border-radius:6px;background:rgba(127,127,127,.1);overflow:auto;max-height:420px;font:12px/1.5 "JetBrains Mono","SF Mono",Menlo,Consolas,monospace;white-space:pre}
button.theme{font:inherit;font-size:13px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:999px;padding:5px 13px;cursor:pointer;opacity:.8}
footer.bottom{margin-top:40px;font-size:13px;opacity:.7}
footer.bottom a,header.top a{color:inherit}
${tipCSS(A)}
${both ? variantCSS(A.page, A.ink, B.page, B.ink) : '.ct-dark{display:none}'}`;
  const card = (it) => `<figure class="card" id="${esc(it.name)}">
<div class="ct-variant ct-light">${it.light.svg}</div>${it.dark ? `\n<div class="ct-variant ct-dark">${it.dark.svg}</div>` : ''}
<figcaption><span class="badge">${esc(it.type)}</span><span class="name">${esc(it.name)}</span>${it.spec ? `<details class="spec"><summary>Spec</summary><pre>${esc(specPreview(it.spec))}</pre></details>` : ''}${it.note ? `<span class="note">${esc(it.note)}</span>` : ''}</figcaption>
</figure>`;
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="generator" content="chart-taste">
<style>${css}</style>
</head>
<body>
<div class="wrap">
${header || `<header class="top"><div><h1>${esc(title)}</h1>${intro ? `<p>${intro}</p>` : ''}</div>${both ? '<button class="theme" id="ct-theme" type="button">Light / dark</button>' : ''}</header>`}
<main class="grid">
${items.map(card).join('\n')}
</main>
${footer ? `<footer class="bottom">${footer}</footer>` : ''}
</div>
<div id="ct-tip" role="tooltip" hidden></div>
<script>${TIP_SCRIPT}</script>
</body>
</html>
`;
}
