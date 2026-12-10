// The project site's behavior. The page works without it (every chart is inline SVG, and the
// controls that need a script are hidden); with it, the playground renders specs in the browser
// with the same renderer the CLI uses, and gallery charts are redrawn at the width they are shown
// at, so their text stays readable on phones.
import { render, darkVariant } from './lib/index.mjs';
import { attachTooltips } from './lib/tooltip.mjs';

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const SPECS = JSON.parse($('#specs').textContent);
const SITE = JSON.parse($('#site').textContent);
const root = document.documentElement;
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// A spec as people write it: one data row per line.
function specText(spec) {
  const keys = Object.keys(spec);
  const lines = keys.map((k, i) => {
    const comma = i < keys.length - 1 ? ',' : '';
    const v = spec[k];
    if ((k === 'data' || k === 'items') && Array.isArray(v) && v.length) {
      return `  ${JSON.stringify(k)}: [\n${v.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]${comma}`;
    }
    return `  ${JSON.stringify(k)}: ${JSON.stringify(v)}${comma}`;
  });
  return `{\n${lines.join('\n')}\n}`;
}

const hasSize = (spec) => spec.size != null || spec.width != null || spec.height != null;

// "Copied" for a moment, then the button's own label again, also after quick repeated clicks.
const copyTimers = new WeakMap();
async function copyText(text, button) {
  button.dataset.label ??= button.textContent;
  clearTimeout(copyTimers.get(button));
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Select and copy';
  }
  copyTimers.set(button, setTimeout(() => { button.textContent = button.dataset.label; }, 1600));
}

function download(text, filename, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---- Theme ---- */

const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : darkQuery.matches);
const themeButton = $('#theme');
const syncTheme = () => themeButton.setAttribute('aria-pressed', String(isDark()));
themeButton.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('ct-theme', root.dataset.theme); } catch { /* private mode */ }
  syncTheme();
  playground.render();
});
darkQuery.addEventListener('change', () => { syncTheme(); playground.render(); });
syncTheme();

/* ---- Copy buttons ---- */

for (const button of $$('[data-copy]')) {
  button.addEventListener('click', () => {
    const target = button.dataset.copy ? $(button.dataset.copy) : button.parentElement.querySelector('code');
    copyText(target.textContent, button);
  });
}

/* ---- The makeover: one rule at a time ---- */

const makeover = (() => {
  const frames = $$('.frames img');
  const steps = $$('.steps [data-step]');
  const live = $('#step-live');
  let timer = null;
  let io = null;
  let touched = false; // once the reader picks a step, the page no longer plays on its own
  const show = (i, announce) => {
    frames.forEach((img, k) => {
      const on = k === i;
      img.classList.toggle('on', on);
      img.alt = on ? img.dataset.alt : '';
      if (on) img.removeAttribute('aria-hidden'); else img.setAttribute('aria-hidden', 'true');
      if (on) img.loading = 'eager';
    });
    steps.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    if (announce) live.textContent = `Step ${i + 1} of ${steps.length}: ${steps[i].textContent}`;
  };
  const stop = () => { clearTimeout(timer); timer = null; };
  const takeOver = () => { touched = true; io?.disconnect(); stop(); };
  const play = () => {
    stop();
    frames.forEach((img) => { img.loading = 'eager'; });
    let i = 0;
    show(0);
    const next = () => {
      i += 1;
      if (i >= steps.length) return stop();
      show(i);
      timer = setTimeout(next, i === steps.length - 1 ? 0 : 1900);
    };
    timer = setTimeout(next, 2300);
  };
  steps.forEach((b, i) => b.addEventListener('click', () => { takeOver(); show(i, true); }));
  $('#replay').addEventListener('click', () => { takeOver(); play(); });
  // The one moment of motion on the page: the edit plays once when it first comes into view.
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      if (!touched && entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.6 });
    io.observe($('.frames'));
  }
  return { stop };
})();

/* ---- Playground ---- */

const playground = (() => {
  const select = $('#pg-example');
  const input = $('#pg-spec');
  const out = $('#pg-chart');
  const notes = $('#pg-notes');
  const svgButton = $('#pg-svg');
  let lastSvg = '';
  let pending = 0;
  let errorTimer = 0;
  let shownNotes = null; // what the live region says now, so an unchanged list is not announced again

  const setNotes = (list) => {
    const key = list.map(([text, cls]) => `${cls}|${text}`).join('\n');
    if (key === shownNotes) return;
    shownNotes = key;
    notes.replaceChildren(...list.map(([text, cls]) => {
      const li = document.createElement('li');
      li.textContent = text;
      if (cls) li.className = cls;
      return li;
    }));
  };
  const setStale = (stale) => {
    out.classList.toggle('stale', stale);
    svgButton.disabled = stale || !lastSvg;
  };
  // A half-typed spec is an error for a moment: dim the chart at once, but say why only once the
  // typing pauses.
  const fail = (message, typing) => {
    setStale(true);
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => setNotes([[message, 'error']]), typing ? 900 : 0);
  };

  const draw = (typing = false) => {
    let spec;
    try {
      spec = JSON.parse(input.value);
    } catch (e) {
      return fail(`The spec isn't valid JSON: ${e.message}`, typing);
    }
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return fail('The spec must be a JSON object, like { "type": "bar", "data": [ ... ] }.', typing);
    try {
      const width = Math.max(320, Math.min(960, Math.round(out.clientWidth || 680)));
      const sized = hasSize(spec) ? spec : { ...spec, size: { width } };
      const res = render(isDark() ? darkVariant(sized) ?? sized : sized, { id: 'pg' });
      clearTimeout(errorTimer);
      out.innerHTML = res.svg;
      lastSvg = res.svg;
      setStale(false);
      setNotes(res.warnings.length ? res.warnings.map((w) => [w.message, w.level === 'info' ? 'info' : '']) : [['No notes. This chart follows the rules.', 'ok']]);
    } catch (e) {
      fail(`${e.message}${e.hint ? ` ${e.hint}` : ''}`, typing);
    }
  };

  const load = (name) => {
    if (!SPECS[name]) return;
    select.value = name;
    input.value = specText(SPECS[name]);
    draw();
  };

  input.addEventListener('input', () => {
    clearTimeout(pending);
    pending = setTimeout(() => draw(true), 140);
  });
  select.addEventListener('change', () => load(select.value));
  $('#pg-reset').addEventListener('click', () => load(select.value));
  $('#pg-copy').addEventListener('click', (e) => copyText(input.value, e.currentTarget));
  svgButton.addEventListener('click', () => {
    if (lastSvg && !svgButton.disabled) download(lastSvg, `${select.value || 'chart'}.svg`, 'image/svg+xml');
  });
  // Redraw when the column changes width. The observer's first report is the width the first
  // drawing already used.
  let width = Math.round(out.clientWidth);
  new ResizeObserver(() => {
    const w = Math.round(out.clientWidth);
    if (Math.abs(w - width) > 8) { width = w; if (input.value) draw(); }
  }).observe(out);

  load(SITE.playground);
  return { render: () => { if (input.value) draw(); }, load };
})();

/* ---- Gallery: filters, specs, and charts drawn at the width they're shown at ---- */

const figures = $$('#grid > figure');
const filterStatus = $('#filter-status');

for (const button of $$('[data-filter]')) {
  button.addEventListener('click', () => {
    const job = button.dataset.filter;
    $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    let shown = 0;
    for (const fig of figures) {
      fig.hidden = job !== 'all' && fig.dataset.job !== job;
      if (!fig.hidden) shown++;
    }
    filterStatus.textContent = `Showing ${shown} chart${shown === 1 ? '' : 's'}: ${button.dataset.label}.`;
  });
}

const dialog = $('#spec-dialog');
for (const button of $$('[data-spec]')) {
  button.addEventListener('click', () => {
    const name = button.dataset.spec;
    $('#spec-title').textContent = SPECS[name].title ?? name;
    $('#spec-code').textContent = specText(SPECS[name]);
    dialog.dataset.name = name;
    dialog.showModal();
  });
}
$('#spec-close').addEventListener('click', () => dialog.close());
// A click on the backdrop closes the dialog; a text selection that ends there does not.
const outsideDialog = (e) => {
  const r = dialog.getBoundingClientRect();
  return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
};
let pressedOutside = false;
dialog.addEventListener('pointerdown', (e) => { pressedOutside = outsideDialog(e); });
dialog.addEventListener('click', (e) => {
  if (pressedOutside && outsideDialog(e)) dialog.close();
  pressedOutside = false;
});
$('#spec-copy').addEventListener('click', (e) => copyText($('#spec-code').textContent, e.currentTarget));

const editInPlayground = (name) => {
  playground.load(name);
  $('#try').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  $('#pg-spec').focus({ preventScroll: true });
};
$('#spec-edit').addEventListener('click', () => { dialog.close(); editInPlayground(dialog.dataset.name); });
for (const button of $$('[data-edit]')) button.addEventListener('click', () => editInPlayground(button.dataset.edit));

// The static SVGs are drawn at the width of a gallery column on a desktop screen. A column more
// than a few pixels narrower or wider gets a fresh render at its own width (the type scale and the
// label layout adapt); back at the drawn width, the static drawing returns.
const fitted = new Map();
function fit(fig) {
  const box = fig.querySelector('.chart-box');
  const spec = SPECS[fig.dataset.name];
  const w = Math.round(box.clientWidth);
  if (!w || !spec || hasSize(spec)) return;
  let state = fitted.get(fig);
  if (!state) {
    const drawn = Number(box.querySelector('svg')?.getAttribute('width')) || 680;
    state = { original: box.innerHTML, drawn, width: drawn };
    fitted.set(fig, state);
  }
  if (Math.abs(w - state.drawn) <= 24) {
    if (state.width !== state.drawn) { box.innerHTML = state.original; state.width = state.drawn; }
    return;
  }
  if (Math.abs(w - state.width) < 8) return;
  try {
    const light = { ...spec, size: { width: w } };
    const dark = darkVariant(light);
    const a = render(light, { id: `g-${fig.dataset.name}-l` });
    const b = dark ? render(dark, { id: `g-${fig.dataset.name}-d` }) : null;
    box.innerHTML = `<div class="ct-variant ct-light">${a.svg}</div>${b ? `<div class="ct-variant ct-dark">${b.svg}</div>` : ''}`;
    state.width = w;
  } catch {
    /* keep the drawing there is */
  }
}

// Only charts on or near the screen are fitted; the rest are fitted when they come near.
const near = new Set();
const nearObserver = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) { near.add(e.target); fit(e.target); } else near.delete(e.target);
  }
}, { rootMargin: '600px 0px' });
figures.forEach((fig) => nearObserver.observe(fig));
let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => near.forEach(fit), 160);
});

/* ---- Tooltips on chart marks ---- */

attachTooltips($('#ct-tip'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') makeover.stop(); });
