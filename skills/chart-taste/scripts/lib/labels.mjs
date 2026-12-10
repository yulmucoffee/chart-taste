// Label placement: 1-D dodging for end labels, greedy 2-D placement for scatter labels.

// Move labels apart vertically with the least total displacement. items: [{ y, h }].
// Overlapping labels are merged into clusters centered on their wanted positions.
export function dodge(items, { min = -Infinity, max = Infinity } = {}) {
  const sorted = items.map((it, i) => ({ i, y: it.y, h: it.h })).sort((a, b) => a.y - b.y);
  let clusters = sorted.map((it) => ({ items: [it], top: it.y - it.h / 2, height: it.h }));
  const place = (c) => {
    const wanted = c.items.reduce((s, it) => s + it.y, 0) / c.items.length;
    c.top = Math.max(min, Math.min(max - c.height, wanted - c.height / 2));
  };
  clusters.forEach(place);
  // Each pass merges two neighbours, so n - 1 passes always suffice. A stack taller than
  // max - min starts at min and runs past max: callers make room for their labels first.
  for (let guard = 0; guard < sorted.length; guard++) {
    let merged = false;
    for (let k = 0; k < clusters.length - 1; k++) {
      const a = clusters[k], b = clusters[k + 1];
      if (a.top + a.height > b.top + 0.01) {
        a.items.push(...b.items);
        a.height += b.height;
        clusters.splice(k + 1, 1);
        place(a);
        merged = true;
        break;
      }
    }
    if (!merged) break;
  }
  const out = new Array(items.length);
  for (const c of clusters) {
    let y = c.top;
    for (const it of c.items) {
      out[it.i] = y + it.h / 2;
      y += it.h;
    }
  }
  return out;
}

const overlaps = (a, b, pad = 0) => a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

function circleHitsRect(c, r) {
  const cx = Math.max(r.x, Math.min(c.x, r.x + r.w));
  const cy = Math.max(r.y, Math.min(c.y, r.y + r.h));
  return (c.x - cx) ** 2 + (c.y - cy) ** 2 < c.r * c.r;
}

// Greedy placement of point labels. points: [{ x, y, r, w, h, priority, text, important }]
// Returns [{ ...point, bx, by, anchor, placed, leader }] with the label box top-left in (bx, by).
// Every label first tries the eight spots around its point. An important label (a highlighted
// point) that still has no room moves farther out with a leader line, and as a last resort may
// sit over gray points (its halo keeps it readable) but never over another label or a point
// marked hard.
export function placePointLabels(points, { bounds, avoid = [], gap = 4 }) {
  const order = points.map((p, i) => i).sort((a, b) => (points[b].priority ?? 0) - (points[a].priority ?? 0));
  const placed = [];
  const result = points.map((p) => ({ ...p, placed: false }));
  const fits = (box, hardOnly) => {
    if (bounds && (box.x < bounds.x || box.y < bounds.y || box.x + box.w > bounds.x + bounds.w || box.y + box.h > bounds.y + bounds.h)) return false;
    if (placed.some((q) => overlaps(box, q, 2))) return false;
    return !avoid.some((a) => (hardOnly && !a.hard ? false : a.r != null ? circleHitsRect(a, box) : overlaps(box, a)));
  };
  const around = (p, o) => [
    { bx: p.x + o, by: p.y - p.h / 2, anchor: 'start' },
    { bx: p.x - o - p.w, by: p.y - p.h / 2, anchor: 'end' },
    { bx: p.x - p.w / 2, by: p.y - o - p.h, anchor: 'middle' },
    { bx: p.x - p.w / 2, by: p.y + o, anchor: 'middle' },
    { bx: p.x + o * 0.7, by: p.y - o * 0.7 - p.h, anchor: 'start' },
    { bx: p.x + o * 0.7, by: p.y + o * 0.7, anchor: 'start' },
    { bx: p.x - o * 0.7 - p.w, by: p.y - o * 0.7 - p.h, anchor: 'end' },
    { bx: p.x - o * 0.7 - p.w, by: p.y + o * 0.7, anchor: 'end' },
  ];
  for (const i of order) {
    const p = points[i];
    const o = (p.r ?? 3) + gap;
    const tiers = [{ cands: around(p, o), hardOnly: false, leader: false }];
    if (p.important) {
      for (const d of [14, 24, 36, 52]) tiers.push({ cands: around(p, o + d), hardOnly: false, leader: true });
      tiers.push({ cands: around(p, o), hardOnly: true, leader: false });
      for (const d of [14, 24]) tiers.push({ cands: around(p, o + d), hardOnly: true, leader: true });
    }
    search: for (const t of tiers) {
      for (const c of t.cands) {
        const box = { x: c.bx, y: c.by, w: p.w, h: p.h };
        if (!fits(box, t.hardOnly)) continue;
        placed.push(box);
        result[i] = { ...p, placed: true, bx: c.bx, by: c.by, anchor: c.anchor, leader: t.leader };
        break search;
      }
    }
  }
  return result;
}

// The point on a box's edge closest to (x, y): where a leader line from a point should end.
export function nearestOnBox(x, y, box) {
  return [Math.max(box.x, Math.min(x, box.x + box.w)), Math.max(box.y, Math.min(y, box.y + box.h))];
}
