// Annotations: the sentences that tell the reader what to see.
//   { "x": 2020, "y": 41, "text": "Lockdowns begin" }            point note with a leader line
//   { "x": 2020, "series": "Solar", "text": "..." }              snap y to a series value
//   { "type": "range", "x": [2008, 2009], "text": "Recession" }   shaded band
//   { "type": "line", "y": 2, "text": "2% target" }              dashed reference line
import { g, line, rect, circle, textLines, text } from './svg.mjs';
import { measure, wrap } from './text.mjs';
import { parseDate, SpecError } from './data.mjs';

function toX(v, xKind, xScale) {
  if (v == null) return null;
  if (xKind === 'time') {
    const t = typeof v === 'number' && v > 3000 ? v : parseDate(v, { allowYear: true });
    if (t == null) throw new SpecError(`Annotation x "${v}" is not a date.`, 'Use the same date format as the data, e.g. "2024-03-01".');
    return xScale(t);
  }
  if (xKind === 'band' || xKind === 'point') {
    const p = xScale.center ? xScale.center(String(v)) : xScale(String(v));
    if (!Number.isFinite(p)) throw new SpecError(`Annotation x "${v}" is not one of the categories.`);
    return p;
  }
  return xScale(Number(v));
}

export function annotationList(spec) {
  const a = spec.annotations ?? spec.annotate ?? [];
  if (!Array.isArray(a)) throw new SpecError('"annotations" must be an array.');
  return a.map((x) => (typeof x === 'string' ? { text: x } : x));
}

function kindOf(a) {
  if (a.type) return String(a.type).toLowerCase();
  if (Array.isArray(a.x) || Array.isArray(a.y)) return 'range';
  if (a.x != null && a.y == null && a.series == null && a.value == null) return 'line';
  if (a.y != null && a.x == null) return 'line';
  return 'point';
}

// ctx: chart ctx; geo: { xScale, yScale, xKind, plot, yAt(seriesName, xValue) -> y value, frameRight }
export function drawAnnotations(ctx, geo, layer) {
  const { theme, ts } = ctx;
  const { xScale, yScale, xKind, plot } = geo;
  const list = annotationList(ctx.spec);
  const out = [];
  const boxes = [];
  for (const a of list) {
    const kind = kindOf(a);
    const label = a.text ?? a.label ?? '';
    if (kind === 'range' && layer === 'under') {
      if (Array.isArray(a.x)) {
        let x0 = toX(a.x[0], xKind, xScale), x1 = toX(a.x[1], xKind, xScale);
        if (xKind === 'band' && xScale.bandwidth) {
          x0 -= xScale.bandwidth / 2 + (xScale.step - xScale.bandwidth) / 2;
          x1 += xScale.bandwidth / 2 + (xScale.step - xScale.bandwidth) / 2;
        }
        const [l, r] = [Math.max(plot.x, Math.min(x0, x1)), Math.min(plot.x + plot.w, Math.max(x0, x1))];
        out.push(rect(l, plot.y, r - l, plot.h, { fill: theme.band, fillOpacity: theme.bandOpacity, class: 'ct-band' }));
        if (label) {
          const lines = wrap(label, Math.max(r - l - 8 * ts.s, 90 * ts.s), ts.annotation * 0.92, 500, 3);
          const fits = r - l - 8 * ts.s >= Math.max(...lines.map((s) => measure(s, ts.annotation * 0.92, 500)));
          const tx = fits ? l + 6 * ts.s : r + 6 * ts.s;
          out.push(textLines(tx, plot.y + ts.annotation, lines, ts.annotation * 1.15, { fill: theme.ink2, fontSize: ts.annotation * 0.92, fontWeight: 500, class: 'ct-annotation' }));
        }
      } else if (Array.isArray(a.y) && yScale) {
        const y0 = yScale(a.y[0]), y1 = yScale(a.y[1]);
        const [t, b] = [Math.max(plot.y, Math.min(y0, y1)), Math.min(plot.y + plot.h, Math.max(y0, y1))];
        out.push(rect(plot.x, t, plot.w, b - t, { fill: theme.band, fillOpacity: theme.bandOpacity, class: 'ct-band' }));
        if (label) out.push(text(plot.x + plot.w - 6 * ts.s, t + ts.annotation * 1.05, label, { fill: theme.ink2, fontSize: ts.annotation * 0.92, fontWeight: 500, textAnchor: 'end', class: 'ct-annotation' }));
      }
    } else if (kind === 'line' && layer === 'under') {
      const dash = `${4 * ts.s} ${3 * ts.s}`;
      if (a.y != null && yScale) {
        const y = yScale(Number(a.y));
        if (!Number.isFinite(y)) continue;
        out.push(line(plot.x, y, plot.x + plot.w, y, { stroke: theme.ink2, strokeWidth: 1.1 * ts.s, strokeDasharray: dash, class: 'ct-refline' }));
        if (label) {
          const right = a.align !== 'left';
          out.push(text(right ? plot.x + plot.w : plot.x + 4 * ts.s, y - 5 * ts.s, label, { fill: theme.ink2, fontSize: ts.annotation * 0.92, fontWeight: 600, textAnchor: right ? 'end' : 'start', class: 'ct-annotation', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3 * ts.s, strokeLinejoin: 'round' }));
        }
      } else if (a.x != null) {
        const x = toX(a.x, xKind, xScale);
        if (!Number.isFinite(x)) continue;
        out.push(line(x, plot.y, x, plot.y + plot.h, { stroke: theme.ink2, strokeWidth: 1.1 * ts.s, strokeDasharray: dash, class: 'ct-refline' }));
        if (label) {
          const lines = wrap(label, 130 * ts.s, ts.annotation * 0.92, 600, 3);
          const w = Math.max(...lines.map((s) => measure(s, ts.annotation * 0.92, 600)));
          const leftSide = a.align === 'left' || x + 6 * ts.s + w > plot.x + plot.w;
          out.push(textLines(leftSide ? x - 6 * ts.s : x + 6 * ts.s, plot.y + ts.annotation * 0.9, lines, ts.annotation * 1.12, { fill: theme.ink2, fontSize: ts.annotation * 0.92, fontWeight: 600, textAnchor: leftSide ? 'end' : 'start', class: 'ct-annotation', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3 * ts.s, strokeLinejoin: 'round' }));
        }
      }
    } else if (kind === 'point' && layer === 'over') {
      let px, py;
      if (geo.project) {
        const p = geo.project(a);
        if (!p) continue;
        [px, py] = p;
      } else {
        px = toX(a.x, xKind, xScale);
        let yv = a.y;
        if (yv == null && a.series != null && geo.yAt) yv = geo.yAt(String(a.series), a.x);
        if (yv == null) throw new SpecError(`Annotation "${label}" needs "y" (or "series" to snap to a line).`);
        py = yScale(Number(yv));
      }
      if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      const fs = ts.annotation;
      const maxW = (a.width ?? 150) * ts.s;
      const titleLines = a.title ? wrap(a.title, maxW, fs, 700, 2) : [];
      const bodyLines = label ? wrap(label, maxW, fs, 400, 5) : [];
      const all = [...titleLines, ...bodyLines];
      const lh = fs * 1.25;
      const w = Math.max(0, ...titleLines.map((s) => measure(s, fs, 700)), ...bodyLines.map((s) => measure(s, fs, 400)));
      const h = all.length * lh;
      const autoDx = px > plot.x + plot.w * 0.62 ? -1 : 1;
      const autoDy = py < plot.y + plot.h * 0.4 ? 1 : -1;
      const dx = (a.dx ?? autoDx * 26) * ts.s;
      const dy = (a.dy ?? autoDy * 30) * ts.s;
      let anchor = dx < 0 ? 'end' : dx > 0 ? 'start' : 'middle';
      let tx = px + dx;
      let boxX = anchor === 'end' ? tx - w : anchor === 'middle' ? tx - w / 2 : tx;
      // keep inside the frame horizontally
      const left = ctx.frameLeft ?? plot.x, right = ctx.frameRight ?? plot.x + plot.w;
      if (boxX < left) {
        tx += left - boxX;
        boxX = left;
      }
      if (boxX + w > right) {
        tx -= boxX + w - right;
        boxX = right - w;
      }
      let boxY = dy < 0 ? py + dy - h : py + dy;
      boxY = Math.max(plot.y - 4 * ts.s, Math.min(plot.y + plot.h - h, boxY));
      // leader line from the point to the nearest edge of the text box
      const cx = Math.max(boxX, Math.min(px, boxX + w));
      const cy = Math.max(boxY, Math.min(py, boxY + h));
      const dist = Math.hypot(cx - px, cy - py);
      const r = 4 * ts.s;
      if (a.connector !== false && dist > r + 6 * ts.s) {
        const ux = (cx - px) / dist, uy = (cy - py) / dist;
        out.push(line(px + ux * (r + 2 * ts.s), py + uy * (r + 2 * ts.s), cx - ux * 3 * ts.s, cy - uy * 3 * ts.s, { stroke: theme.ink2, strokeWidth: 1 * ts.s, class: 'ct-leader' }));
      }
      if (a.marker !== false) out.push(circle(px, py, r, { fill: 'none', stroke: theme.ink, strokeWidth: 1.4 * ts.s, class: 'ct-marker' }));
      const textAttrs = { fontSize: fs, textAnchor: anchor, class: 'ct-annotation', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 4 * ts.s, strokeLinejoin: 'round' };
      let yy = boxY + fs * 0.95;
      if (titleLines.length) {
        out.push(textLines(tx, yy, titleLines, lh, { ...textAttrs, fill: theme.ink, fontWeight: 700 }));
        yy += titleLines.length * lh;
      }
      if (bodyLines.length) out.push(textLines(tx, yy, bodyLines, lh, { ...textAttrs, fill: theme.ink2 }));
      boxes.push({ x: boxX, y: boxY, w, h });
    }
  }
  return g({ class: `ct-annotations ct-annotations-${layer}` }, out);
}
