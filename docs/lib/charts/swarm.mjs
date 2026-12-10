// Beeswarm and strip plots: every observation as a dot along one value axis, optionally in rows by
// group. Dots never overlap in a beeswarm; a strip keeps them on one line with transparency.
import { g, circle, text, line } from '../svg.mjs';
import { measure, wrap } from '../text.mjs';
import { linear, niceDomain, logScale, niceLogDomain } from '../scales.mjs';
import { axisSpec, assignColors, formatter, standardLayout, tip, highlightSet, extent, orderBy, checkLogAxis } from '../chartkit.mjs';
import { continuousXTicks, drawContinuousAxisX, unitOnMax } from '../axes.mjs';
import { placePointLabels, dodge } from '../labels.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError, resolveField, column as colInfo } from '../data.mjs';
import { quantile } from './histogram.mjs';

// Place circles of radius r at pixel positions xs with no overlaps, as close to the center line as
// possible. Returns y offsets. side: 'both' | 'up'.
export function swarm(xs, r, { side = 'both', pad = 0.6 } = {}) {
  const idx = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const placed = [];
  const ys = new Array(xs.length).fill(0);
  const dmin = 2 * r + pad;
  const d2 = dmin * dmin;
  let head = 0;
  for (const i of idx) {
    const x = xs[i];
    while (head < placed.length && x - placed[head].x > dmin) head++;
    const near = placed.slice(head);
    const cands = [0];
    for (const q of near) {
      const dy = Math.sqrt(Math.max(0, d2 - (x - q.x) ** 2));
      cands.push(q.y + dy + 1e-3, q.y - dy - 1e-3);
    }
    cands.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    let y = 0;
    for (const c of cands) {
      if (side === 'up' && c < -1e-6) continue;
      if (near.every((q) => (x - q.x) ** 2 + (c - q.y) ** 2 >= d2 - 1e-3)) {
        y = c;
        break;
      }
    }
    ys[i] = y;
    placed.push({ x, y });
  }
  return ys;
}

const MAX_SWARM = 10000;

export function renderSwarm(ctx, kind = 'beeswarm') {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const xs = axisSpec(spec.x ?? spec.value);
  const xField = xs.field != null ? resolveField(xs.field, columns, 'x') : columns.find((c) => c.type === 'number' && !c.year)?.name;
  if (!xField) throw new SpecError(`A ${kind} needs a numeric column.`, 'Set "x" to the numeric column.');
  if (colInfo(columns, xField).type !== 'number') throw new SpecError(`"${xField}" is not numeric.`);
  const ys = axisSpec(spec.y ?? spec.group ?? spec.category);
  const groupField = ys.field != null ? resolveField(ys.field, columns, 'group') : null;
  const colorField = spec.color && typeof spec.color === 'string' && columns.some((c) => c.name === spec.color) ? spec.color : spec.series ? resolveField(spec.series, columns, 'series') : null;
  const labelField = spec.label ? resolveField(spec.label, columns, 'label') : columns.find((c) => c.type === 'string' && c.name !== groupField && c.name !== colorField)?.name ?? null;
  const hl = highlightSet(spec);

  const pts = rows.filter((r) => Number.isFinite(r[xField])).map((r) => ({
    x: r[xField], group: groupField ? String(r[groupField]) : '', cgroup: colorField ? String(r[colorField]) : null,
    label: labelField != null && r[labelField] != null ? String(r[labelField]) : null, row: r,
  }));
  if (!pts.length) throw new SpecError(`No numeric values in "${xField}".`);
  // A beeswarm places every point apart from the others; past this many it is a solid band, and
  // placing them takes seconds.
  if (kind === 'beeswarm' && pts.length > MAX_SWARM) {
    throw new SpecError(`A beeswarm shows each value as its own dot, and ${pts.length.toLocaleString('en-US')} values are too many to tell apart.`,
      `Use "type": "histogram" for the shape of this many values, or "strip". A beeswarm takes up to ${MAX_SWARM.toLocaleString('en-US')}.`);
  }
  let groups = [...new Set(pts.map((p) => p.group))];
  if (spec.sort === 'median' || spec.sort === 'desc' || spec.sort === 'asc') {
    const med = new Map(groups.map((gname) => [gname, quantile(pts.filter((p) => p.group === gname).map((p) => p.x).sort((a, b) => a - b), 0.5)]));
    groups.sort((a, b) => (spec.sort === 'asc' ? med.get(a) - med.get(b) : med.get(b) - med.get(a)));
  } else if (Array.isArray(spec.sort)) orderBy(groups, spec.sort);

  // colors: highlight by point label or group; or color groups; else one hue
  const anyHl = pts.some((p) => hl.has(p.label) || hl.has(p.group) || (p.cgroup && hl.has(p.cgroup)));
  const cgroups = colorField ? [...new Set(pts.map((p) => p.cgroup))] : [];
  const cmap = colorField ? assignColors(cgroups, ctx, { quiet: true }) : null;
  if (cgroups.length > 5) ctx.warn('CT120', `${cgroups.length} color groups is a lot for one swarm. Highlight the ones that matter or split by "y".`);
  for (const p of pts) {
    const isHl = hl.has(p.label) || hl.has(p.group) || (p.cgroup && hl.has(p.cgroup));
    p.role = anyHl ? (isHl ? 'highlight' : 'context') : 'normal';
    if (cmap) {
      const c = cmap.get(p.cgroup);
      p.color = c.role === 'context' && !isHl ? theme.context : c.color;
      if (c.role === 'highlight') p.role = 'highlight';
    } else p.color = p.role === 'highlight' ? theme.accent : p.role === 'context' ? theme.context : spec.color && !colorField ? spec.color : theme.seq;
  }
  if (hl.size && !anyHl) ctx.warn('CT105', `highlight ${JSON.stringify([...hl])} matched no point label${labelField ? ` (field "${labelField}")` : ''} or group.`);

  const xLog = xs.log || xs.scale === 'log';
  const [vMin, vMax] = extent(pts.map((p) => p.x));
  if (xLog) checkLogAxis([vMin], xs, 'x');
  let xDom = xLog ? niceLogDomain(vMin, vMax) : niceDomain(xs.zero ? Math.min(0, vMin) : vMin, vMax, 5);
  if (xs.min != null) xDom[0] = xs.min;
  if (xs.max != null) xDom[1] = xs.max;
  const xValFmt = formatter(ctx, xs, xField, { kind: 'value' });

  const labelW = groupField ? Math.min((ctx.size.width - 2 * ts.pad) * 0.3, extent(groups.map((gname) => Math.max(...wrap(gname, 150 * ts.s, ts.label, 600, 2).map((l) => measure(l, ts.label, 600)))))[1]) + 12 * ts.s : 0;
  const legend = cmap && cgroups.length > 1 && spec.legend !== false ? { items: cgroups.filter((c) => cmap.get(c).role !== 'context').map((c) => ({ label: c, color: cmap.get(c).color })), swatch: 'dot' } : null;
  const innerW = ctx.size.width - 2 * ts.pad - labelW - 8 * ts.s;
  const xScale0 = xLog ? logScale(xDom, [0, innerW]) : linear(xDom, [0, innerW]);

  // radius: shrink until the tallest swarm fits its row
  const maxRowH = (groupField ? (groups.length > 6 ? 70 : 110) : 220) * ts.s;
  const byGroup = new Map(groups.map((gname) => [gname, pts.filter((p) => p.group === gname)]));
  let r = (spec.radius ?? (pts.length > 600 ? 2.6 : pts.length > 250 ? 3.4 : 4.5)) * ts.s;
  let offsets;
  const side = spec.side === 'up' ? 'up' : 'both';
  for (let guard = 0; guard < 12; guard++) {
    offsets = new Map();
    let worst = 0;
    for (const [gname, list] of byGroup) {
      if (kind === 'strip') {
        offsets.set(gname, list.map(() => 0));
        continue;
      }
      const off = swarm(list.map((p) => xScale0(p.x)), r, { side });
      offsets.set(gname, off);
      const ext = side === 'up' ? extent(off)[1] + r : 2 * extent(off.map(Math.abs))[1] + 2 * r;
      worst = Math.max(worst, ext);
    }
    if (kind === 'strip' || worst <= maxRowH || r <= 1.6 * ts.s || spec.radius) {
      if (kind !== 'strip' && !spec.radius && worst > maxRowH * 1.5) {
        ctx.warn('CT122', `The swarm is too crowded to fit its row even with the smallest dots (${pts.length.toLocaleString('en-US')} values). A histogram shows the shape better.`);
      }
      break;
    }
    r = Math.max(1.6 * ts.s, r * Math.sqrt(maxRowH / worst) * 0.98);
  }
  const rowH = new Map();
  for (const [gname, off] of offsets) {
    const ext = kind === 'strip' ? 2 * r + 14 * ts.s : side === 'up' ? Math.max(0, extent(off)[1]) + r * 2 : 2 * Math.max(0, extent(off.map(Math.abs))[1]) + 2 * r;
    rowH.set(gname, Math.max(ext + 14 * ts.s, groupField ? ts.label * 2.6 : 60 * ts.s));
  }
  const needLabels = !!(labelField && anyHl);
  // single-row swarms get label lanes above and below the dots; rows use free placement
  const lanes = needLabels && !groupField;
  const laneH = ts.label * 1.3 + 14 * ts.s;
  if (lanes) rowH.set(groups[0], rowH.get(groups[0]) + 2 * laneH);
  const topPad = needLabels && !lanes ? ts.label * 1.5 : 0;
  const totalRows = groups.reduce((a, gname) => a + rowH.get(gname), 0) + topPad;
  const bottom = 9 * ts.s + ts.tick * 1.3 + ((xs.label ?? xs.title) ? ts.tick * 1.6 : 0);
  const { frame, plot, width, height } = standardLayout(ctx, {
    legend,
    margin: { left: labelW, right: 8 * ts.s, top: needLabels && !lanes ? ts.label * 0.5 : 0, bottom },
    preferredPlotHeight: () => totalRows,
    minPlotHeight: 40,
  });
  const xScale = xLog ? logScale(xDom, [plot.x, plot.x + plot.w]) : linear(xDom, [plot.x, plot.x + plot.w]);
  const scaleY = plot.h / totalRows;
  let yCursor = plot.y + topPad * scaleY;
  const centers = new Map();
  for (const gname of groups) {
    const h = rowH.get(gname) * scaleY;
    centers.set(gname, side === 'up' ? yCursor + h - 8 * ts.s - r : yCursor + h / 2);
    yCursor += h;
  }

  const parts = [];
  parts.push(drawAnnotations(ctx, { xScale, yScale: () => plot.y, xKind: 'linear', plot }, 'under'));
  const ti = continuousXTicks({ scale: xScale, kind: 'linear', fmt: formatter(ctx, xs, xField, { kind: 'tick', ticks: xLog ? [] : xScale.ticks(6) }), ts, locale: ctx.locale, explicit: Array.isArray(xs.ticks) ? xs.ticks : null, count: 6, plotW: plot.w });
  ti.lines = unitOnMax(ti.values, ti.lines, xs.unit ?? spec.unit);
  parts.push(g({ class: 'ct-grid-x' }, ti.values.map((v) => line(xScale(v), plot.y, xScale(v), plot.y + plot.h, { stroke: v === 0 && !xLog ? theme.axis : theme.grid, strokeWidth: v === 0 && !xLog ? 1.25 * ts.s : 1, shapeRendering: 'crispEdges' }))));
  parts.push(drawContinuousAxisX({ scale: xScale, values: ti.values, lines: ti.lines, plot, theme, ts, frameLeft: frame.pad, frameRight: width - frame.pad, tickMarks: false }));
  if (xs.label ?? xs.title) parts.push(text(plot.x + plot.w, plot.y + plot.h + 9 * ts.s + ts.tick * 2.5, (xs.label ?? xs.title) + ' →', { fill: theme.ink2, fontSize: ts.tick, fontWeight: 600, textAnchor: 'end', class: 'ct-axis-title' }));

  // group labels + row rules
  if (groupField) {
    let yy = plot.y + topPad * scaleY;
    groups.forEach((gname, i) => {
      const h = rowH.get(gname) * scaleY;
      if (i > 0) parts.push(line(plot.x - labelW, yy, plot.x + plot.w, yy, { stroke: theme.grid, strokeWidth: 1, shapeRendering: 'crispEdges' }));
      const isHl = hl.has(gname);
      const lines = wrap(gname, labelW - 12 * ts.s, ts.label, 600, 2);
      const cy = centers.get(gname);
      lines.forEach((l, k) => parts.push(text(plot.x - labelW, cy + (k - (lines.length - 1) / 2) * ts.label * 1.2, l, { fill: isHl ? theme.ink : theme.ink2, fontSize: ts.label, fontWeight: isHl ? 700 : 600, dominantBaseline: 'central' })));
      yy += h;
    });
  }

  // dots: context first
  const rank = { context: 0, normal: 1, highlight: 2 };
  const all = [];
  for (const gname of groups) {
    const list = byGroup.get(gname), off = offsets.get(gname);
    list.forEach((p, i) => {
      p.px = xScale(p.x);
      p.py = centers.get(gname) - (side === 'up' ? off[i] : off[i]) * (side === 'up' ? 1 : 1);
      p.r = r;
      all.push(p);
    });
  }
  all.sort((a, b) => rank[a.role] - rank[b.role]);
  const strip = kind === 'strip';
  parts.push(g({ class: 'ct-marks' }, all.map((p) => circle(p.px, p.py, p.role === 'highlight' ? r * (strip ? 1.15 : 1.08) : r, {
    fill: p.color,
    fillOpacity: strip ? (p.role === 'highlight' ? 1 : 0.42) : p.role === 'context' ? 0.9 : 0.95,
    stroke: strip && p.role !== 'highlight' ? 'none' : theme.bg,
    strokeWidth: 0.9 * ts.s,
    class: 'ct-dot',
    ...tip(`${p.label ? p.label + '\n' : ''}${groupField ? p.group + ' · ' : ''}${xValFmt(p.x)}`),
  }))));

  // medians
  if (spec.median) {
    for (const gname of groups) {
      const v = quantile(byGroup.get(gname).map((p) => p.x).sort((a, b) => a - b), 0.5);
      const x = xScale(v), h = rowH.get(gname) * scaleY;
      const cy = centers.get(gname);
      parts.push(line(x, cy - h * 0.38, x, cy + h * 0.38, { stroke: theme.ink, strokeWidth: 2 * ts.s, strokeLinecap: 'round', class: 'ct-median', ...tip(`Median ${xValFmt(v)}`) }));
    }
  }

  // labels for highlighted points
  if (lanes) {
    const list = all.filter((p) => p.role === 'highlight' && p.label && hl.has(p.label)).sort((a, b) => a.px - b.px);
    const cy = centers.get(groups[0]);
    const ext = extent(all.map((p) => Math.abs(p.py - cy)))[1] + r;
    const fs = ts.label * 0.95;
    const texts = [];
    const ups = [], downs = [];
    // alternate lanes left to right so neighbours do not fight for the same lane
    list.forEach((p, i) => ((p.py < cy - 0.5 ? true : p.py > cy + 0.5 ? false : i % 2 === 0) ? ups : downs).push(p));
    for (const [lane, L2] of [['up', ups], ['down', downs]]) {
      const items = L2.map((p) => ({ y: p.px, h: measure(p.label, fs, 700) + 12 * ts.s }));
      const pos = dodge(items, { min: frame.pad, max: width - frame.pad });
      L2.forEach((p, i) => {
        const half = items[i].h / 2 + r;
        const near = all.filter((q) => Math.abs(q.px - pos[i]) <= half || Math.abs(q.px - p.px) <= r * 2);
        const local = Math.max(r, extent(near.map((q) => (lane === 'up' ? cy - q.py : q.py - cy) + q.r))[1]);
        const ly = lane === 'up' ? cy - Math.min(ext, local) - 14 * ts.s : cy + Math.min(ext, local) + 14 * ts.s + fs * 0.8;
        const y1 = lane === 'up' ? p.py - p.r - 1 : p.py + p.r + 1;
        const y2 = lane === 'up' ? ly + 4 * ts.s : ly - fs * 0.95;
        texts.push(line(p.px, y1, pos[i], y2, { stroke: theme.ink3, strokeWidth: 1 * ts.s }));
        texts.push(text(pos[i], ly, p.label, { fill: theme.ink, fontSize: fs, fontWeight: 700, textAnchor: 'middle', class: 'ct-pointlabel' }));
      });
    }
    parts.push(g({ class: 'ct-labels' }, texts));
  } else if (needLabels) {
    const list = all.filter((p) => p.role === 'highlight' && p.label && hl.has(p.label));
    const placed = placePointLabels(
      list.map((p) => ({ ...p, x: p.px, y: p.py, w: measure(p.label, ts.label * 0.95, 700), h: ts.label * 1.1, priority: 1 })),
      { bounds: { x: frame.pad, y: plot.y - 2, w: width - frame.pad * 2, h: plot.h + 4 }, avoid: all.filter((p) => p.role === 'highlight').map((p) => ({ x: p.px, y: p.py, r: p.r + 1 })), gap: 5 * ts.s },
    );
    const texts = [];
    for (const p of placed) {
      if (!p.placed) continue;
      const tx = p.anchor === 'end' ? p.bx + p.w : p.anchor === 'middle' ? p.bx + p.w / 2 : p.bx;
      texts.push(text(tx, p.by + p.h / 2, p.label, { fill: theme.ink, fontSize: ts.label * 0.95, fontWeight: 700, textAnchor: p.anchor, dominantBaseline: 'central', paintOrder: 'stroke', stroke: theme.bg, strokeWidth: 3.5 * ts.s, strokeLinejoin: 'round', class: 'ct-pointlabel' }));
    }
    if (placed.some((p) => !p.placed)) ctx.warn('CT121', 'Some highlighted labels could not be placed without overlap.');
    parts.push(g({ class: 'ct-labels' }, texts));
  }
  parts.push(drawAnnotations(ctx, { xScale, yScale: () => plot.y, xKind: 'linear', plot }, 'over'));
  ctx.table = { columns: [labelField, groupField, xField].filter(Boolean), rows: pts.map((p) => [labelField ? p.label : null, groupField ? p.group : null, xValFmt(p.x)].filter((_, i) => [labelField, groupField, xField][i])) };
  Object.assign(ctx.meta, { points: pts.length, groups: groups.length, radius: r });
  return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
}

export const beeswarm = { name: 'beeswarm', render: (ctx) => renderSwarm(ctx, 'beeswarm') };
export const strip = { name: 'strip', render: (ctx) => renderSwarm(ctx, 'strip') };
