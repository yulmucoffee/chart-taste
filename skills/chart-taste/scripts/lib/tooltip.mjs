// Hover tooltips for chart marks (elements with data-tip inside a .ct chart), shared by the HTML
// output and the project site. Keyboard and screen-reader users get the same values from the data
// table under the chart. The function is also inlined into HTML pages as source text, so it must
// not use anything from this module's scope.
export function attachTooltips(tip) {
  if (!tip) return;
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
    tip.style.transform = 'translate(' + Math.max(8, left) + 'px,' + Math.max(8, top) + 'px)';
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
    const el = e.target.closest && e.target.closest('.ct [data-tip]');
    if (el) show(el, e.clientX, e.clientY);
    else if (current) hide();
  });
  // a tooltip left behind by scrolling would point at nothing
  addEventListener('scroll', hide, { passive: true, capture: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
