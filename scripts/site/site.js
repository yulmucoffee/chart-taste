// The project site's behavior. The page works without it (every chart is inline SVG); with it,
// the playground renders specs in the browser with the same renderer the CLI uses, and gallery
// charts are redrawn at the width they are shown at, so their text stays readable on phones.
import { render, darkVariant } from './lib/index.mjs';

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

// The gallery and the playground render light specs; dark mode uses each spec's dark version.
const lightOf = (spec) => (!spec.theme || spec.theme === 'auto' ? { ...spec, theme: 'paper' } : spec);
const hasSize = (spec) => spec.size != null || spec.width != null || spec.height != null;

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const was = button.textContent;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = was; }, 1600);
  } catch {
    button.textContent = 'Select and copy';
  }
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
  steps.forEach((b, i) => b.addEventListener('click', () => { stop(); show(i, true); }));
  $('#replay').addEventListener('click', play);
  // The one moment of motion on the page: the edit plays once when it first comes into view.
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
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
  let lastSvg = '';
  let pending = 0;

  const note = (text, cls) => {
    const li = document.createElement('li');
    li.textContent = text;
    if (cls) li.className = cls;
    return li;
  };

  const draw = () => {
    let spec;
    try {
      spec = JSON.parse(input.value);
    } catch (e) {
      out.classList.add('stale');
      notes.replaceChildren(note(`The spec isn't valid JSON: ${e.message}`, 'error'));
      return;
    }
    try {
      const width = Math.max(320, Math.min(960, Math.round(out.clientWidth || 680)));
      const sized = spec && typeof spec === 'object' && !hasSize(spec) ? { ...spec, size: { width } } : spec;
      const light = lightOf(sized);
      const shown = isDark() ? darkVariant(light) ?? light : light;
      const res = render(shown, { id: 'pg' });
      out.innerHTML = res.svg;
      out.classList.remove('stale');
      lastSvg = res.svg;
      const items = res.warnings.map((w) => note(w.message, w.level === 'info' ? 'info' : ''));
      notes.replaceChildren(...(items.length ? items : [note('No notes. This chart follows the rules.', 'ok')]));
    } catch (e) {
      out.classList.add('stale');
      notes.replaceChildren(note(`${e.message}${e.hint ? ` ${e.hint}` : ''}`, 'error'));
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
    pending = setTimeout(draw, 140);
  });
  select.addEventListener('change', () => load(select.value));
  $('#pg-reset').addEventListener('click', () => load(select.value));
  $('#pg-copy').addEventListener('click', (e) => copyText(input.value, e.currentTarget));
  $('#pg-svg').addEventListener('click', () => {
    if (lastSvg) download(lastSvg, `${select.value || 'chart'}.svg`, 'image/svg+xml');
  });
  let width = 0;
  new ResizeObserver(() => {
    const w = Math.round(out.clientWidth);
    if (Math.abs(w - width) > 8) { width = w; if (input.value) draw(); }
  }).observe(out);

  load(SITE.playground);
  return { render: () => { if (input.value) draw(); }, load };
})();

/* ---- Gallery: filters, specs, and charts drawn at the width they're shown at ---- */

const figures = $$('#grid > figure');

for (const button of $$('[data-filter]')) {
  button.addEventListener('click', () => {
    const job = button.dataset.filter;
    $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    for (const fig of figures) fig.hidden = job !== 'all' && fig.dataset.job !== job;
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
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
$('#spec-copy').addEventListener('click', (e) => copyText($('#spec-code').textContent, e.currentTarget));

const editInPlayground = (name) => {
  playground.load(name);
  $('#try').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
  $('#pg-spec').focus({ preventScroll: true });
};
$('#spec-edit').addEventListener('click', () => { dialog.close(); editInPlayground(dialog.dataset.name); });
for (const button of $$('[data-edit]')) button.addEventListener('click', () => editInPlayground(button.dataset.edit));

// The static SVGs are drawn 680 px wide. Narrower columns get a fresh render at their own width
// (the type scale and label layout adapt); wider ones keep the static drawing.
const fitted = new Map();
function fit(fig) {
  const box = fig.querySelector('.chart-box');
  const w = Math.round(box.clientWidth);
  const spec = SPECS[fig.dataset.name];
  if (!w || !spec || hasSize(spec)) return;
  const state = fitted.get(fig) ?? { original: box.innerHTML, width: 680 };
  if (w >= 640) {
    if (state.width !== 680) { box.innerHTML = state.original; state.width = 680; fitted.set(fig, state); }
    return;
  }
  if (Math.abs(w - state.width) < 8) return;
  try {
    const light = lightOf({ ...spec, size: { width: w } });
    const dark = darkVariant(light);
    const a = render(light, { id: `g-${fig.dataset.name}-l` });
    const b = dark ? render(dark, { id: `g-${fig.dataset.name}-d` }) : null;
    box.innerHTML = `<div class="ct-variant ct-light">${a.svg}</div>${b ? `<div class="ct-variant ct-dark">${b.svg}</div>` : ''}`;
    state.width = w;
    fitted.set(fig, state);
  } catch {
    /* keep the static drawing */
  }
}

const seen = new Set();
const near = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { seen.add(e.target); fit(e.target); }
}, { rootMargin: '600px 0px' });
figures.forEach((fig) => near.observe(fig));
let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => seen.forEach(fit), 160);
});

/* ---- Tooltips on chart marks ---- */

(() => {
  const tip = $('#ct-tip');
  let current = null;
  const show = (el, x, y) => {
    const text = el.getAttribute('data-tip');
    if (!text) return;
    tip.textContent = text;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > innerHeight - 8) top = y - r.height - 14;
    tip.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
    if (current && current !== el) current.classList.remove('ct-hover');
    current = el;
    el.classList.add('ct-hover');
  };
  const hide = () => {
    tip.hidden = true;
    if (current) current.classList.remove('ct-hover');
    current = null;
  };
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.ct [data-tip]');
    if (el) show(el, e.clientX, e.clientY); else if (current) hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest?.('.ct [data-tip]');
    if (el) { const b = el.getBoundingClientRect(); show(el, b.left + b.width / 2, b.top); }
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hide(); makeover.stop(); } });
})();
