// Minimal SVG string builder.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Escape for text and attribute values. Control characters and noncharacters are dropped: XML
// does not allow them, and one would make the whole SVG unreadable.
export function esc(s) {
  return String(s ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// Round to 2 decimals and drop trailing zeros. Throws on non-finite input so bugs surface early.
export function num(v) {
  if (!Number.isFinite(v)) throw new Error(`chart-taste internal: non-finite coordinate (${v})`);
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

// SVG attributes that are camelCase in the spec itself; everything else is kebab-cased.
const CAMEL = new Set(['viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform', 'patternUnits', 'patternContentUnits',
  'patternTransform', 'clipPathUnits', 'maskUnits', 'maskContentUnits', 'markerWidth', 'markerHeight', 'markerUnits', 'refX', 'refY',
  'textLength', 'lengthAdjust', 'startOffset', 'spreadMethod', 'stdDeviation', 'pathLength', 'baseFrequency', 'numOctaves']);

export function attrs(a) {
  let out = '';
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    const key = CAMEL.has(k) ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
    if (v === true) out += ` ${key}`;
    else out += ` ${key}="${typeof v === 'number' ? num(v) : esc(v)}"`;
  }
  return out;
}

export function el(tag, a, children) {
  const body = Array.isArray(children) ? children.filter(Boolean).join('') : children;
  if (body == null || body === '') return `<${tag}${attrs(a)}/>`;
  return `<${tag}${attrs(a)}>${body}</${tag}>`;
}

export const g = (a, children) => el('g', a, children);

export function text(x, y, content, a = {}) {
  return el('text', { x, y, ...a }, esc(content));
}

// Multi-line text using tspans. `lines` is an array of strings, `lh` the line height in px.
export function textLines(x, y, lines, lh, a = {}) {
  if (!lines.length) return '';
  const spans = lines.map((l, i) => el('tspan', { x, dy: i === 0 ? 0 : lh }, esc(l))).join('');
  return el('text', { x, y, ...a }, spans);
}

export function line(x1, y1, x2, y2, a = {}) {
  return el('line', { x1, y1, x2, y2, ...a });
}

export function rect(x, y, w, h, a = {}) {
  return el('rect', { x, y, width: Math.max(0, w), height: Math.max(0, h), ...a });
}

export function circle(cx, cy, r, a = {}) {
  return el('circle', { cx, cy, r, ...a });
}

export function path(d, a = {}) {
  return el('path', { d, ...a });
}

// Polyline path through points; null/undefined points break the line into segments.
export function linePath(points, { step = false } = {}) {
  let d = '';
  let pen = false;
  let prev = null;
  for (const p of points) {
    if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      pen = false;
      prev = null;
      continue;
    }
    if (!pen) {
      d += `M${num(p[0])},${num(p[1])}`;
      pen = true;
    } else if (step && prev) {
      d += `H${num(p[0])}V${num(p[1])}`;
    } else d += `L${num(p[0])},${num(p[1])}`;
    prev = p;
  }
  return d;
}

// Closed area between an upper line and a lower line (arrays of [x,y]).
export function areaPath(upper, lower) {
  if (!upper.length) return '';
  let d = `M${num(upper[0][0])},${num(upper[0][1])}`;
  for (let i = 1; i < upper.length; i++) d += `L${num(upper[i][0])},${num(upper[i][1])}`;
  for (let i = lower.length - 1; i >= 0; i--) d += `L${num(lower[i][0])},${num(lower[i][1])}`;
  return d + 'Z';
}

// A bar with rounded corners only at its data end.
// dir: 'up' | 'down' | 'right' | 'left' (direction the bar grows from its baseline)
export function bar(x, y, w, h, r, dir, a = {}) {
  w = Math.max(0, w);
  h = Math.max(0, h);
  r = Math.max(0, Math.min(r, dir === 'up' || dir === 'down' ? w / 2 : h / 2, dir === 'up' || dir === 'down' ? h : w));
  if (r < 0.5 || w < 1 || h < 1) return rect(x, y, w, h, a);
  const X = num(x), Y = num(y), X2 = num(x + w), Y2 = num(y + h);
  let d;
  if (dir === 'up') d = `M${X},${Y2}V${num(y + r)}Q${X},${Y} ${num(x + r)},${Y}H${num(x + w - r)}Q${X2},${Y} ${X2},${num(y + r)}V${Y2}Z`;
  else if (dir === 'down') d = `M${X},${Y}V${num(y + h - r)}Q${X},${Y2} ${num(x + r)},${Y2}H${num(x + w - r)}Q${X2},${Y2} ${X2},${num(y + h - r)}V${Y}Z`;
  else if (dir === 'right') d = `M${X},${Y}H${num(x + w - r)}Q${X2},${Y} ${X2},${num(y + r)}V${num(y + h - r)}Q${X2},${Y2} ${num(x + w - r)},${Y2}H${X}Z`;
  else d = `M${X2},${Y}H${num(x + r)}Q${X},${Y} ${X},${num(y + r)}V${num(y + h - r)}Q${X},${Y2} ${num(x + r)},${Y2}H${X2}Z`;
  return path(d, a);
}

// Arc segment for donuts. Angles in radians, 0 = 12 o'clock, clockwise.
export function arc(cx, cy, r0, r1, a0, a1, a = {}) {
  const p = (r, ang) => [cx + r * Math.sin(ang), cy - r * Math.cos(ang)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  if (a1 - a0 >= Math.PI * 2 - 1e-6) {
    // full ring: two half arcs
    const m = a0 + Math.PI;
    const [mx, my] = p(r1, m), [mx0, my0] = p(r0, m);
    const d = `M${num(x0)},${num(y0)}A${num(r1)},${num(r1)} 0 1 1 ${num(mx)},${num(my)}A${num(r1)},${num(r1)} 0 1 1 ${num(x0)},${num(y0)}Z` +
      `M${num(x3)},${num(y3)}A${num(r0)},${num(r0)} 0 1 0 ${num(mx0)},${num(my0)}A${num(r0)},${num(r0)} 0 1 0 ${num(x3)},${num(y3)}Z`;
    return path(d, { ...a, fillRule: 'evenodd' });
  }
  const d = `M${num(x0)},${num(y0)}A${num(r1)},${num(r1)} 0 ${large} 1 ${num(x1)},${num(y1)}L${num(x2)},${num(y2)}A${num(r0)},${num(r0)} 0 ${large} 0 ${num(x3)},${num(y3)}Z`;
  return path(d, a);
}
