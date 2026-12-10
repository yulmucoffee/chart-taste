// The project site's HTML: a landing page, a playground and the gallery, built by
// scripts/build-gallery.mjs into docs/index.html. Styles come from site.css (inlined), behavior
// from site.js (a module that runs the renderer in the browser, from docs/lib/).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const REPO = 'https://github.com/yulmucoffee/chart-taste';
const SITE = 'https://yulmucoffee.github.io/chart-taste/';

export const KIND = {
  line: 'Line', area: 'Area', column: 'Column', bar: 'Bar', dot: 'Dot plot', lollipop: 'Lollipop',
  dumbbell: 'Dumbbell', range: 'Range', slope: 'Slope', bump: 'Bump', scatter: 'Scatter', bubble: 'Bubble',
  histogram: 'Histogram', beeswarm: 'Beeswarm', strip: 'Strip plot', heatmap: 'Heatmap', calendar: 'Calendar',
  donut: 'Donut', pie: 'Pie', waffle: 'Waffle', parts: 'Parts', treemap: 'Treemap', waterfall: 'Waterfall',
  pyramid: 'Pyramid', kpi: 'KPI tiles', table: 'Table',
};

// Gallery filters, by the job the chart does (README "Chart types", folded into seven groups).
export const JOBS = [
  ['time', 'Change over time', ['line', 'area', 'column', 'heatmap', 'calendar']],
  ['rank', 'Ranking', ['bar', 'dot', 'lollipop', 'pyramid']],
  ['change', 'Before and after', ['slope', 'dumbbell', 'bump', 'waterfall']],
  ['dist', 'Distribution', ['histogram', 'beeswarm', 'strip', 'range']],
  ['rel', 'Relationship', ['scatter', 'bubble']],
  ['parts', 'Part of a whole', ['parts', 'waffle', 'donut', 'pie', 'treemap']],
  ['numbers', 'Numbers and tables', ['kpi', 'table']],
];
export const jobOf = (type) => JOBS.find(([, , types]) => types.includes(type))?.[0] ?? 'time';

// The makeover frames (scripts/readme/makeover.py --frames) and what each step changes.
const STEPS = [
  ['The default chart', 'A default matplotlib line chart titled "Electricity Generation by Source (2000-2025)", with a marker on every point, a legend, a box, a full grid and four bright colors.'],
  ['Strip the scaffolding: no markers, no box, a light grid', 'The same chart without markers or a box, on a light horizontal grid.'],
  ['Make the title say what happened', 'The title now reads "Solar overtook wind for the first time in 2025", with the measure and unit in a subtitle.'],
  ['Color what the title is about; the rest goes gray', 'Solar and wind in color; nuclear and hydro in gray.'],
  ['Label the lines and drop the legend', 'The legend is gone; each line is named at its end.'],
  ['Write the unit once, draw the zero line, credit the source', 'The finished chart, with the unit on the top tick, a dark zero line and the source at the bottom.'],
];

const RULES = [
  ['The title states the finding.', 'A sentence with a verb. The subtitle carries the measure and the unit; the footer credits the source.'],
  ['Color what the title is about.', 'Everything else is gray. A highlighted entity keeps its color from chart to chart.'],
  ['Label directly.', 'Names at line ends, values at bar ends. A legend only when labels can\'t fit.'],
  ['One axis.', 'Never a dual-axis chart. Two measures get two charts, or both are indexed to 100.'],
  ['Bars start at zero.', 'Lines don\'t have to.'],
  ['Sort by value,', 'unless the categories have their own order: time, age, a scale.'],
  ['Quiet scaffolding.', 'A hairline grid on the value axis only, a dark zero line, no boxes, 3D or gradients. The unit once, on the top tick.'],
  ['Round for the reader.', '"21%", not "20.73%"; "2.4M", not "2,413,551".'],
  ['Few colors, in a fixed order.', 'Past eight series, highlight a few, fold the rest into "Other", or use small multiples.'],
  ['Accessible by default.', 'Alt text, a data table in HTML output, contrast checks and palettes tested for color blindness.'],
];

const WAYS = [
  ['Any agent', ['npx skills add yulmucoffee/chart-taste'], 'With the skills CLI: Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, OpenCode and more.'],
  ['Claude Code', ['/plugin marketplace add yulmucoffee/chart-taste', '/plugin install chart-taste@chart-taste']],
  ['Codex', ['codex plugin marketplace add yulmucoffee/chart-taste', 'codex plugin add chart-taste@chart-taste']],
  ['GitHub Copilot CLI', ['copilot plugin marketplace add yulmucoffee/chart-taste', 'copilot plugin install chart-taste@chart-taste']],
  ['Gemini CLI', ['gemini skills install https://github.com/yulmucoffee/chart-taste.git --path skills/chart-taste']],
  ['Claude apps', null, `Download <code>chart-taste.zip</code> from the <a href="${REPO}/releases">latest release</a> and upload it as a skill.`],
  ['Only the renderer', ['npx chart-taste render chart.json -o chart.svg'], 'Node 18 or newer. Also <code>.png</code> and <code>.html</code>.'],
];

const RECIPES = [
  ['matplotlib', 'matplotlib'], ['Plotly', 'plotly'], ['Chart.js', 'chartjs'], ['ECharts', 'echarts'],
  ['Vega-Lite and Altair', 'vega-lite'], ['D3', 'd3'], ['Observable Plot', 'observable-plot'], ['Recharts', 'recharts'],
];

// JSON inside <script type="application/json">: "<" escaped so no "</script>" can end it early.
const jsonScript = (id, value) => `<script type="application/json" id="${id}">${JSON.stringify(value).replace(/</g, '\\u003c')}</script>`;

const code = (cmd) => `<div class="code"><pre><code>${esc(cmd)}</code></pre><button type="button" data-copy data-js>Copy</button></div>`;

// items: [{ name, type, facet, light: { svg }, dark: { svg } | null, note }]
// specs: { name: spec } (complete, data inline); playground: the name the playground opens with.
export function sitePage({ items, specs, version, css, playground }) {
  const count = (job) => items.filter((it) => it.job === job).length;
  const listJoin = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  const figure = (it) => `<figure id="${esc(it.name)}" data-job="${it.job}" data-name="${esc(it.name)}">
<div class="chart-box"><div class="ct-variant ct-light">${it.light.svg}</div>${it.dark ? `<div class="ct-variant ct-dark">${it.dark.svg}</div>` : ''}</div>
<figcaption><span class="kind">${esc(it.kind)}</span><button type="button" data-spec="${esc(it.name)}" data-js>Spec</button><button type="button" data-edit="${esc(it.name)}" data-js>Edit</button>${it.note ? `<span class="note">${esc(it.note)}</span>` : ''}</figcaption>
</figure>`;
  const options = items.map((it) => `<option value="${esc(it.name)}"${it.name === playground ? ' selected' : ''}>${esc(it.kind)}: ${esc(specs[it.name].title ?? it.name)}</option>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>chart-taste: charts that state the finding</title>
<meta name="description" content="An Agent Skill that gives Claude Code, Codex, Cursor and other coding agents a newsroom graphics desk's taste in charts, plus a zero-dependency renderer.">
<meta name="generator" content="chart-taste">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="chart-taste: charts that state the finding">
<meta property="og:description" content="An Agent Skill and a zero-dependency renderer that make coding agents chart like a newsroom.">
<meta property="og:image" content="${SITE}img/social.png">
<meta property="og:url" content="${SITE}">
<meta name="twitter:card" content="summary_large_image">
<link rel="modulepreload" href="lib/index.mjs">
<script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('ct-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}</script>
<style>
${css}</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="wrap">
<header class="bar">
<a class="mark" href="#main">chart-taste</a>
<nav aria-label="Sections"><a href="#try">Try it</a><a href="#gallery">Gallery</a><a href="#rules">Rules</a><a href="#install">Install</a><a class="keep" href="${REPO}">GitHub</a></nav>
<button type="button" id="theme" aria-pressed="false" data-js>Dark theme</button>
</header>

<main id="main">
<section class="hero" aria-labelledby="edit">
<h1 class="edit" id="edit"><span class="vh">Not </span><del>Electricity generation by source, 2000–2025</del><span class="vh">, but </span><ins>Solar overtook wind for the first time in 2025</ins></h1>
<p class="lead">A newsroom graphics editor's first edit is the title: say what the chart shows. <strong>chart-taste</strong> teaches that edit, and the rest of the desk's rules, to Claude Code, Codex, Cursor and other coding agents. It comes with a renderer that has no dependencies and draws the chart to match.</p>
<div class="install">
<div class="cmd"><code id="cmd">npx skills add yulmucoffee/chart-taste</code><button type="button" data-copy="#cmd" data-js>Copy</button></div>
<p>Works with any agent that reads SKILL.md. <a href="#install">Other ways to install</a></p>
</div>

<figure class="makeover" aria-label="The same chart, one rule at a time">
<div class="frames">
${STEPS.map(([, alt], i) => `<img src="img/makeover-${i}.webp" width="1120" height="576" alt="${i === STEPS.length - 1 ? esc(alt) : ''}" data-alt="${esc(alt)}"${i === STEPS.length - 1 ? ' class="on"' : ' aria-hidden="true"'}${i ? ' loading="lazy"' : ''} decoding="async">`).join('\n')}
</div>
<figcaption>
<ol class="steps">
${STEPS.map(([label], i) => `<li><button type="button" data-step="${i}"${i === STEPS.length - 1 ? ' aria-current="step"' : ''}>${esc(label)}</button></li>`).join('\n')}
</ol>
<button type="button" class="replay" id="replay" data-js>Play the edit again</button>
<p class="vh" aria-live="polite" id="step-live"></p>
</figcaption>
</figure>
</section>

<section class="block" id="try" aria-labelledby="try-h">
<h2 id="try-h">Try it</h2>
<p class="intro">Edit the spec and the chart redraws. The notes under it are the ones your agent reads, and fixes, before it shows you a chart.</p>
<noscript><p class="intro">The playground needs JavaScript. Every chart in the gallery below is on the page as an image, and its spec is in the repository.</p></noscript>
<div class="pg" data-js>
<div>
<div class="pg-controls"><label for="pg-example">Example</label><select id="pg-example">
${options}
</select><button type="button" id="pg-reset">Reset</button></div>
<textarea id="pg-spec" wrap="off" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Chart spec, JSON" aria-describedby="pg-hint"></textarea>
<p class="hint" id="pg-hint">Try a title that only names the data, like "Solar share by country", and read the notes.</p>
</div>
<div>
<div class="pg-chart" id="pg-chart"></div>
<div class="notes" aria-live="polite"><h3>Editor's notes</h3><ul id="pg-notes"></ul></div>
<div class="pg-actions"><button type="button" id="pg-copy">Copy spec</button><button type="button" id="pg-svg">Download SVG</button></div>
</div>
</div>
</section>

<section class="block" id="rules" aria-labelledby="rules-h">
<h2 id="rules-h">The rules</h2>
<p class="intro">The renderer applies them for you. With any other plotting library, the skill has your agent apply them by hand.</p>
<ul class="rules">
${RULES.map(([rule, why]) => `<li><strong>${esc(rule)}</strong>${esc(why)}</li>`).join('\n')}
</ul>
</section>

<section class="block" id="gallery" aria-labelledby="gallery-h">
<h2 id="gallery-h">Gallery</h2>
<p class="intro">Every chart here is a JSON spec rendered by chart-taste, most of them on real data from Our World in Data. A script checked each headline against the numbers before it was written. Open a spec to copy it, or edit it in the playground.</p>
<div class="filters" role="group" aria-label="Show charts by job" data-js>
${[['all', 'All', items.length], ...JOBS.filter(([job]) => count(job)).map(([job, label]) => [job, label, count(job)])].map(([job, label, n], i) => `<button type="button" data-filter="${job}" data-label="${esc(label)}" aria-label="${esc(label)}, ${n} charts" aria-pressed="${i === 0}">${esc(label)}<span class="n" aria-hidden="true">${n}</span></button>`).join('\n')}
</div>
<p class="vh" role="status" id="filter-status"></p>
<div class="grid" id="grid">
${items.map(figure).join('\n')}
</div>
</section>

<section class="block" id="install" aria-labelledby="install-h">
<h2 id="install-h">Install</h2>
<p class="intro">Then ask your agent for a chart the way you normally would. It looks at the data, writes the headline, renders, reads the notes and hands you the chart with its spec.</p>
<dl class="ways">
${WAYS.map(([who, cmds, note]) => `<dt>${esc(who)}</dt><dd>${(cmds ?? []).map(code).join('\n')}${note ? `<p>${note}</p>` : ''}</dd>`).join('\n')}
</dl>
</section>

<section class="block" id="code" aria-labelledby="code-h">
<h2 id="code-h">In your own code</h2>
<p class="libs">When the chart belongs in your app, notebook or dashboard, your agent writes it in your library with a recipe: ${listJoin(RECIPES.map(([name, file]) => `<a href="${REPO}/blob/main/skills/chart-taste/references/recipes/${file}.md">${esc(name)}</a>`))}. Each recipe's code is run and rendered in CI, so what you copy works.</p>
</section>
</main>

<footer class="end">
<p>Data from <a href="https://ourworldindata.org">Our World in Data</a> (CC BY 4.0), from Ember, the Energy Institute Statistical Review of World Energy, the Global Carbon Budget and the Maddison Project Database. Charts marked "Illustrative data" use made-up numbers.</p>
<p>chart-taste ${esc(version)} is MIT licensed. The source, the skill and the issue tracker are on <a href="${REPO}">GitHub</a>.</p>
</footer>
</div>

<dialog id="spec-dialog" aria-labelledby="spec-title">
<div class="head"><h3 id="spec-title"></h3><button type="button" id="spec-close">Close</button></div>
<pre><code id="spec-code"></code></pre>
<div class="actions"><button type="button" id="spec-copy">Copy spec</button><button type="button" id="spec-edit">Edit in the playground</button></div>
</dialog>
<div id="ct-tip" role="tooltip" hidden></div>
${jsonScript('specs', specs)}
${jsonScript('site', { playground })}
<script type="module" src="site.js"></script>
</body>
</html>
`;
}
