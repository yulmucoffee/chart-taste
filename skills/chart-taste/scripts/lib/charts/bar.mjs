// Bars: "column" (vertical) and "bar" (horizontal). Single, grouped, stacked, 100% stacked.
// Sorted by value for nominal categories, values printed at the bar end, highlight + gray.
import { g, rect, text, textLines, bar as barPath, line } from '../svg.mjs';
import { measure, wrap, truncate } from '../text.mjs';
import { band, linear, niceDomain } from '../scales.mjs';
import { axisSpec, asList, assignColors, highlightSet, formatter, periodFormatter, standardLayout, tip, barContextColor, extent, orderBy, warnUnmatchedHighlight } from '../chartkit.mjs';
import { yTickLabels, yAxisWidth, drawYAxis, drawXValueAxis, xAxisHeight, unitOnMax } from '../axes.mjs';
import { drawAnnotations } from '../annotate.mjs';
import { SpecError, resolveField, column as colInfo, parseDate } from '../data.mjs';
import { resolveColor } from '../theme.mjs';
import { textOn, mix } from '../color.mjs';

// Figure out which field holds categories and which holds values.
export function catValue(ctx, horizontal) {
  const { spec } = ctx;
  const { columns } = ctx.data;
  const xs = axisSpec(spec.x), ys = axisSpec(spec.y);
  let cat = spec.category ?? null, val = spec.value ?? null;
  let catAs = axisSpec(spec.category), valAs = axisSpec(spec.value);
  const isNum = (f) => !Array.isArray(f) && f != null && colInfo(columns, resolveField(f, columns))?.type === 'number' && !colInfo(columns, resolveField(f, columns))?.year;
  if (cat == null && val == null) {
    const xf = xs.field, yf = ys.field;
    if (horizontal && xf != null && yf != null && (Array.isArray(xf) || (isNum(xf) && !isNum(yf)))) {
      cat = yf; val = xf; catAs = ys; valAs = xs;
    } else if (xf != null && yf != null && !Array.isArray(xf) && isNum(xf) && !isNum(yf) && !Array.isArray(yf)) {
      cat = yf; val = xf; catAs = ys; valAs = xs;
    } else {
      cat = xf; val = yf; catAs = xs; valAs = ys;
    }
  } else {
    catAs = { ...catAs, field: catAs.field ?? cat };
    valAs = { ...valAs, field: valAs.field ?? val };
    cat = catAs.field;
    val = valAs.field;
  }
  if (cat == null) {
    const c = columns.find((c) => c.type === 'string') || columns.find((c) => c.type === 'date') || columns.find((c) => c.year) || columns[0];
    cat = c.name;
  }
  cat = resolveField(Array.isArray(cat) ? cat[0] : cat, columns, 'category');
  let valFields;
  if (val == null) valFields = columns.filter((c) => c.type === 'number' && c.name !== cat && !c.year).map((c) => c.name).slice(0, 1);
  else valFields = asList(val).map((f) => resolveField(f, columns, 'value'));
  if (!valFields.length) throw new SpecError('No numeric value column found.', 'Set "y" (or "value") to a numeric column.');
  for (const f of valFields) if (colInfo(columns, f).type !== 'number') throw new SpecError(`Value field "${f}" is not numeric.`);
  return { cat, catAs, valFields, valAs: { ...valAs, field: valFields.length === 1 ? valFields[0] : valFields } };
}

export function renderBars(ctx, { horizontal }) {
  const { spec, theme, ts } = ctx;
  const { rows, columns } = ctx.data;
  const { cat, catAs, valFields, valAs } = catValue(ctx, horizontal);
  const catCol = colInfo(columns, cat);
  let seriesField = spec.series ? resolveField(typeof spec.series === 'object' ? spec.series.field : spec.series, columns, 'series') : null;
  const stackMode = spec.stack === 'normalize' || spec.stack === 'percent' || spec.stack === 'expand' ? 'normalize' : spec.stack ? 'stack' : 'group';

  // categories in data order; series names
  const cats = [];
  const catSeen = new Set();
  const seriesNames = [];
  const cell = new Map(); // `${cat}\u0000${series}` -> value
  const rowFor = new Map();
  for (const r of rows) {
    const c = catCol.type === 'date' ? r[cat] : String(r[cat] ?? '');
    if (c === '' || c == null) continue;
    if (!catSeen.has(String(c))) {
      catSeen.add(String(c));
      cats.push(c);
    }
    if (seriesField) {
      const s = String(r[seriesField]);
      if (!seriesNames.includes(s)) seriesNames.push(s);
      const v = r[valFields[0]];
      if (v != null) cell.set(`${c}\u0000${s}`, (cell.get(`${c}\u0000${s}`) ?? 0) + v);
      rowFor.set(`${c}\u0000${s}`, r);
    } else {
      for (const f of valFields) {
        if (!seriesNames.includes(f)) seriesNames.push(f);
        const v = r[f];
        if (v != null) cell.set(`${c}\u0000${f}`, (cell.get(`${c}\u0000${f}`) ?? 0) + v);
        rowFor.set(`${c}\u0000${f}`, r);
      }
    }
  }
  if (!cats.length) throw new SpecError('No categories to draw.');
  const labelsMap = spec.seriesLabels || {};
  const nSeries = seriesNames.length;
  const multi = nSeries > 1;
  const val = (c, s) => cell.get(`${c}\u0000${s}`) ?? null;
  // net sum: a stack with negative parts is labeled and sorted by what its parts add up to
  const total = (c) => seriesNames.reduce((a, s) => a + (val(c, s) ?? 0), 0);
  // Date categories are timestamps. "highlight", "sort" and "colors" name them as written in
  // the data ("2024-03"), so compare parsed dates.
  const isDate = catCol.type === 'date';
  const catKey = (v) => (isDate ? String(parseDate(v, { allowYear: true }) ?? v) : String(v));
  const catName = (c) => (isDate ? new Date(c).toISOString().slice(0, 10) : String(c));
  if (stackMode === 'normalize') {
    for (const c of cats) for (const s of seriesNames) {
      if (val(c, s) < 0) throw new SpecError(`A 100% stack needs values of zero or more; "${s}" is ${val(c, s)} for "${catName(c)}".`, 'Use "stack": true to stack negative values below zero, or leave the negative values out.');
    }
  }

  // sorting: nominal bars by value, dates and years in time order, otherwise as given
  const nominal = catCol.type === 'string' && !catCol.year;
  let sort = spec.sort ?? (nominal && horizontal ? 'desc' : isDate || catCol.year ? 'time' : 'none');
  if (sort === true) sort = 'desc';
  if (sort === 'desc' || sort === 'asc') {
    const key = (c) => (multi ? (stackMode === 'group' ? val(c, seriesNames[seriesNames.length - 1]) ?? 0 : total(c)) : val(c, seriesNames[0]) ?? 0);
    cats.sort((a, b) => (sort === 'desc' ? key(b) - key(a) : key(a) - key(b)));
  } else if (sort === 'time') cats.sort((a, b) => Number(a) - Number(b));
  else if (Array.isArray(sort)) orderBy(cats, sort.map(catKey));
  if (spec.limit && cats.length > spec.limit) cats.splice(spec.limit);

  // colors
  const hl = new Set([...highlightSet(spec)].map(catKey));
  const catHighlight = !multi && cats.some((c) => hl.has(String(c)));
  const seriesColors = assignColors(seriesNames, ctx, { contextWhenHighlight: true, quiet: true });
  if (!catHighlight && !seriesNames.some((s) => highlightSet(spec).has(s))) warnUnmatchedHighlight(ctx, multi ? seriesNames : cats.map(catName));
  const catColors = new Map();
  if (!multi && spec.colors) for (const [k, v] of Object.entries(spec.colors)) catColors.set(catKey(k), resolveColor(v, theme));
  const ctxBar = barContextColor(theme);
  // gray series alternate two tones when stacked, so neighbouring gray segments stay apart
  const ctxTone = new Map();
  let ci = 0;
  for (const s of seriesNames) if (seriesColors.get(s).role === 'context') ctxTone.set(s, stackMode !== 'group' && ci++ % 2 ? mix(ctxBar, theme.bg, 0.45) : ctxBar);
  const colorFor = (c, s) => {
    if (catHighlight) return hl.has(String(c)) ? theme.accent : ctxBar;
    if (catColors.get(String(c))) return catColors.get(String(c));
    if (!multi && spec.colorBySign) return (val(c, s) ?? 0) < 0 ? theme.palette[1] : theme.palette[0];
    const sc = seriesColors.get(s);
    return sc.role === 'context' ? ctxTone.get(s) ?? ctxBar : sc.color;
  };

  // value domain
  let lo = 0, hi = 0;
  for (const c of cats) {
    if (stackMode === 'group') for (const s of seriesNames) {
      const v = val(c, s);
      if (v != null) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    } else {
      let pos = 0, neg = 0;
      for (const s of seriesNames) {
        const v = val(c, s) ?? 0;
        if (v >= 0) pos += v;
        else neg += v;
      }
      lo = Math.min(lo, neg);
      hi = Math.max(hi, pos);
    }
  }
  if (stackMode === 'normalize') {
    lo = 0;
    hi = 1;
  }
  if (valAs.min != null) lo = valAs.min;
  if (valAs.max != null) hi = valAs.max;
  if (lo > 0 && valAs.min == null) lo = 0;
  let domain = stackMode === 'normalize' ? [0, 1] : niceDomain(lo, hi, 5);
  if (valAs.min != null) domain[0] = valAs.min;
  if (valAs.max != null) domain[1] = valAs.max;
  if (domain[0] > 0) ctx.warn('CT110', `Bars start at ${domain[0]} instead of zero. Bar length must encode the value; remove "min" or use a dot plot.`, 'error');

  const vfField = valFields.length === 1 ? valFields[0] : null;
  const tickVals = linear(domain, [0, 1]).ticks(horizontal ? 5 : 5);
  const tickFmt = stackMode === 'normalize' ? formatter(ctx, { format: 'percent' }, null, { kind: 'tick', ticks: tickVals }) : formatter(ctx, valAs, vfField, { kind: 'tick', ticks: tickVals });
  const valueFmt = stackMode === 'normalize' ? formatter(ctx, { format: 'percent' }, null, { kind: 'value' }) : formatter(ctx, valAs, vfField, { kind: 'value' });
  const catFmt = catCol.type === 'date' ? periodFormatter(ctx, cats, catAs.format) : (v) => String(v);
  const catLabel = (c) => (spec.categoryLabels && spec.categoryLabels[String(c)]) || catFmt(c);

  const labelsOpt = spec.labels;
  // the legend names every series, gray ones included, so the reader knows what the gray is
  const legend = multi && spec.legend !== false ? { items: seriesNames.map((s) => ({ label: labelsMap[s] ?? s, color: seriesColors.get(s).role === 'context' ? ctxTone.get(s) ?? ctxBar : seriesColors.get(s).color })), swatch: 'square' } : null;

  ctx.table = {
    columns: [cat, ...seriesNames.map((s) => labelsMap[s] ?? s)],
    rows: cats.map((c) => [catLabel(c), ...seriesNames.map((s) => (val(c, s) == null ? '' : formatter(ctx, valAs, vfField, { kind: 'value' })(val(c, s))))]),
  };
  ctx.meta.categories = cats.length;
  ctx.meta.series = seriesNames;
  ctx.meta.stack = stackMode;

  return horizontal
    ? drawHorizontal()
    : drawVertical();

  // ---------------- vertical (column) ----------------
  function drawVertical() {
    const showValues = labelsOpt === true || labelsOpt === 'value' || (labelsOpt == null && ((!multi && cats.length <= 16) || (multi && stackMode === 'stack' && cats.length <= 12)));
    const showAxis = spec.axis ?? (!showValues || domain[0] < 0 || multi);
    const yLabels = yTickLabels(tickVals, tickFmt, valAs.unit);
    const leftW = showAxis ? yAxisWidth(yLabels, ts) : 0;
    // category label lines: provisional width per category
    const prov = standardLayout(ctx, { legend, margin: { left: leftW, bottom: 30 * ts.s } });
    const step0 = prov.plot.w / cats.length;
    const maxLines = 2;
    let lines = cats.map((c) => wrap(catLabel(c), Math.max(step0 * 0.98, 24 * ts.s), ts.tick, 400, maxLines));
    let every = 1;
    const widest = extent(lines.map((ls) => Math.max(...ls.map((l) => measure(l, ts.tick)))))[1];
    if (widest > step0 * 0.98) {
      every = Math.ceil((widest + 10 * ts.s) / step0);
      lines = cats.map((c) => [truncate(catLabel(c), step0 * every * 0.95, ts.tick)]);
      if (nominal) ctx.warn('CT111', `${cats.length} category labels do not fit under the columns. Use a horizontal "bar" chart for long or many category names.`);
    }
    const bottom = xAxisHeight(lines, ts);
    const top = showValues ? ts.value * 1.5 : 6 * ts.s;
    const { frame, plot, width, height } = standardLayout(ctx, { legend, margin: { left: leftW, bottom, top }, preferredPlotHeight: (w) => Math.min(w * 0.52, 380 * ts.s) });
    const xb = band(cats.map(String), [plot.x, plot.x + plot.w], { paddingInner: multi && stackMode === 'group' ? 0.22 : 0.28, paddingOuter: 0.12 });
    const ys = linear(domain, [plot.y + plot.h, plot.y]);
    const parts = [];
    ctx.frameLeft = frame.pad;
    ctx.frameRight = width - frame.pad;
    parts.push(drawAnnotations(ctx, { xScale: xb, yScale: ys, xKind: 'band', plot }, 'under'));
    if (showAxis) parts.push(drawYAxis({ scale: ys, ticks: tickVals, labels: yLabels, plot, theme, ts }));
    else parts.push(line(plot.x, ys(0), plot.x + plot.w, ys(0), { stroke: theme.axis, strokeWidth: 1.25 * ts.s, class: 'ct-baseline' }));
    const marks = [], vlabels = [];
    const r = 2 * ts.s;
    const gap = 2 * ts.s;
    const cap = multi && stackMode === 'group' ? 30 * ts.s : 64 * ts.s;
    // a label under a negative bar that would run into the category labels goes to the other end
    const below = (yEnd, other) => (yEnd + ts.value * 1.05 <= plot.y + plot.h ? yEnd + ts.value * 1.05 : other);
    for (const c of cats) {
      const x0 = xb(String(c));
      const bw = xb.bandwidth;
      if (stackMode === 'group') {
        const inner = multi ? Math.min(cap, (bw - gap * (nSeries - 1)) / nSeries) : Math.min(cap, bw);
        const groupW = inner * nSeries + gap * (nSeries - 1);
        let x = x0 + (bw - groupW) / 2;
        for (const s of seriesNames) {
          const v = val(c, s);
          if (v != null) {
            const y1 = ys(v), y0 = ys(0);
            const fill = colorFor(c, s);
            marks.push(barPath(x, Math.min(y0, y1), inner, Math.abs(y1 - y0), r, v >= 0 ? 'up' : 'down', { fill, class: 'ct-bar', ...tip(`${catLabel(c)}${multi ? ` · ${labelsMap[s] ?? s}` : ''}: ${valueFmt(v)}`) }));
            if (showValues && (!multi || inner >= measure(valueFmt(v), ts.value * 0.9) * 0.9)) {
              const ty = v >= 0 ? y1 - 5 * ts.s : below(y1, y0 - 5 * ts.s);
              const hlCat = catHighlight && hl.has(String(c));
              vlabels.push(text(x + inner / 2, ty, valueFmt(v), { fill: hlCat ? theme.ink : theme.ink2, fontWeight: hlCat ? 700 : 500, fontSize: multi ? ts.value * 0.9 : ts.value, textAnchor: 'middle', class: 'ct-value ct-num' }));
            }
          }
          x += inner + gap;
        }
      } else {
        const inner = Math.min(cap, bw);
        const x = x0 + (bw - inner) / 2;
        const tot = total(c);
        let pos = 0, neg = 0;
        seriesNames.forEach((s, si) => {
          let v = val(c, s);
          if (v == null || v === 0) return;
          if (stackMode === 'normalize') v = tot ? Math.max(0, v) / tot : 0;
          const base = v >= 0 ? pos : neg;
          const top = base + v;
          if (v >= 0) pos = top;
          else neg = top;
          const yA = ys(base), yB = ys(top);
          const isLast = seriesNames.slice(si + 1).every((s2) => !(val(c, s2) > 0));
          const h = Math.abs(yB - yA) - (isLast ? 0 : gap);
          const fill = colorFor(c, s);
          marks.push(barPath(x, Math.min(yA, yB) + (isLast || v < 0 ? 0 : gap), inner, Math.max(0.5, h), isLast ? r : 0, v >= 0 ? 'up' : 'down', { fill, class: 'ct-bar', ...tip(`${catLabel(c)} · ${labelsMap[s] ?? s}: ${stackMode === 'normalize' ? valueFmt(v) : valueFmt(val(c, s))}`) }));
          if (stackMode === 'normalize' && h > ts.value * 1.4 && inner > measure(valueFmt(v), ts.value * 0.9) + 6 * ts.s) {
            vlabels.push(text(x + inner / 2, (yA + yB) / 2, valueFmt(v), { fill: textOn(fill), fontSize: ts.value * 0.9, fontWeight: 600, textAnchor: 'middle', dominantBaseline: 'central', class: 'ct-value ct-num' }));
          }
        });
        if (showValues && stackMode === 'stack') vlabels.push(text(x + inner / 2, tot >= 0 ? ys(pos) - 5 * ts.s : below(ys(neg), ys(pos) - 5 * ts.s), valueFmt(tot), { fill: theme.ink2, fontWeight: 600, fontSize: ts.value, textAnchor: 'middle', class: 'ct-value ct-num' }));
      }
    }
    parts.push(g({ class: 'ct-marks' }, marks));
    parts.push(g({ class: 'ct-values' }, vlabels));
    // category labels
    const catTexts = [];
    const y0 = plot.y + plot.h + 9 * ts.s + ts.tick * 0.8;
    cats.forEach((c, i) => {
      if (i % every !== 0) return;
      const hlCat = catHighlight && hl.has(String(c));
      catTexts.push(textLines(xb.center(String(c)), y0, lines[i], ts.tick * 1.2, { fill: hlCat ? theme.ink : theme.ink2, fontWeight: hlCat ? 700 : 400, fontSize: ts.tick, textAnchor: 'middle', class: 'ct-tick' }));
    });
    parts.push(g({ class: 'ct-axis ct-axis-x' }, catTexts));
    parts.push(drawAnnotations(ctx, { xScale: xb, yScale: ys, xKind: 'band', plot, project: (a) => {
      const c = cats.find((q) => String(q) === String(a.x ?? a.category));
      if (c == null) return null;
      const v = a.y ?? (multi ? null : val(c, seriesNames[0]));
      return [xb.center(String(c)), ys(v ?? 0) - (a.y == null && showValues ? ts.value * 1.6 : 0)];
    } }, 'over'));
    return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
  }

  // ---------------- horizontal (bar) ----------------
  function drawHorizontal() {
    const showValues = labelsOpt !== false && labelsOpt !== 'none' && !(multi && stackMode === 'group' && nSeries > 3);
    const inside = labelsOpt === 'inside';
    const showAxis = spec.axis ?? !showValues;
    const thick = (spec.barHeight ?? (multi && stackMode === 'group' ? 13 : 20)) * ts.s;
    const gap = 2 * ts.s;
    const rowGap = (multi && stackMode === 'group' ? 12 : 9) * ts.s;
    const groupH = stackMode === 'group' ? thick * nSeries + gap * (nSeries - 1) : thick;
    const rowStep = groupH + rowGap;
    const inner = ctx.size.width - 2 * typeScaleLeftPad();
    const maxCatW = inner * 0.36;
    const catLines = cats.map((c) => wrap(catLabel(c), maxCatW, ts.label, 400, 2));
    const catW = Math.min(maxCatW, extent(catLines.map((ls) => Math.max(...ls.map((l) => measure(l, ts.label, 600)))))[1]) + 10 * ts.s;
    const valueW = showValues && !inside ? Math.max(extent(cats.flatMap((c) => (stackMode === 'stack' ? [valueFmt(total(c))] : stackMode === 'normalize' ? [] : seriesNames.map((s) => (val(c, s) == null ? '' : valueFmt(val(c, s)))))).map((t) => measure(t, ts.value, 600)))[1], 0) + 8 * ts.s : 0;
    const negW = domain[0] < 0 && showValues ? valueW : 0;
    const bottom = showAxis ? 26 * ts.s : 4 * ts.s;
    const { frame, plot, width, height } = standardLayout(ctx, {
      legend,
      margin: { left: catW + negW, right: valueW, bottom, top: 2 * ts.s },
      preferredPlotHeight: () => cats.length * rowStep - rowGap + 2 * ts.s,
      minPlotHeight: 40,
    });
    const yb = band(cats.map(String), [plot.y, plot.y + plot.h], { paddingInner: rowGap / rowStep, paddingOuter: 0 });
    const xsc = linear(domain, [plot.x, plot.x + plot.w]);
    const parts = [];
    ctx.frameLeft = frame.pad;
    ctx.frameRight = width - frame.pad;
    const tickLabels = unitOnMax(tickVals, tickVals.map((t) => tickFmt(t)), valAs.unit ?? spec.unit);
    if (showAxis) parts.push(drawXValueAxis({ scale: xsc, ticks: tickVals, labels: tickLabels, plot, theme, ts }));
    const marks = [], texts = [];
    const r = 2 * ts.s;
    const actualThick = Math.min(thick, (yb.bandwidth - (stackMode === 'group' ? gap * (nSeries - 1) : 0)) / (stackMode === 'group' ? nSeries : 1));
    for (const c of cats) {
      const yTop = yb(String(c));
      const bh = yb.bandwidth;
      const hlCat = catHighlight && hl.has(String(c));
      // category label
      texts.push(textLines(plot.x - negW - 10 * ts.s, yTop + bh / 2 - ((catLines[cats.indexOf(c)].length - 1) * ts.label * 1.15) / 2, catLines[cats.indexOf(c)], ts.label * 1.15, { fill: hlCat ? theme.ink : theme.ink, fontWeight: hlCat ? 700 : 400, fontSize: ts.label, textAnchor: 'end', dominantBaseline: 'central', class: 'ct-cat' }));
      if (stackMode === 'group') {
        let y = yTop + (bh - (actualThick * nSeries + gap * (nSeries - 1))) / 2;
        for (const s of seriesNames) {
          const v = val(c, s);
          if (v != null) {
            const x0 = xsc(0), x1 = xsc(v);
            const fill = colorFor(c, s);
            marks.push(barPath(Math.min(x0, x1), y, Math.abs(x1 - x0), actualThick, r, v >= 0 ? 'right' : 'left', { fill, class: 'ct-bar', ...tip(`${catLabel(c)}${multi ? ` · ${labelsMap[s] ?? s}` : ''}: ${valueFmt(v)}`) }));
            if (showValues) {
              const t = valueFmt(v);
              const tw = measure(t, ts.value, 600);
              if (inside && Math.abs(x1 - x0) > tw + 12 * ts.s) texts.push(text(v >= 0 ? x1 - 6 * ts.s : x1 + 6 * ts.s, y + actualThick / 2, t, { fill: textOn(fill), fontSize: ts.value, fontWeight: 600, textAnchor: v >= 0 ? 'end' : 'start', dominantBaseline: 'central', class: 'ct-value ct-num' }));
              else texts.push(text(v >= 0 ? x1 + 6 * ts.s : x1 - 6 * ts.s, y + actualThick / 2, t, { fill: hlCat ? theme.ink : theme.ink2, fontSize: ts.value, fontWeight: hlCat ? 700 : 600, textAnchor: v >= 0 ? 'start' : 'end', dominantBaseline: 'central', class: 'ct-value ct-num' }));
            }
          }
          y += actualThick + gap;
        }
      } else {
        const y = yTop + (bh - actualThick) / 2;
        const tot = total(c);
        // positive parts stack right from zero, negative parts left, as in columns
        let pos = 0, neg = 0;
        seriesNames.forEach((s, si) => {
          let v = val(c, s);
          if (v == null || v === 0) return;
          if (stackMode === 'normalize') v = tot ? v / tot : 0;
          const base = v > 0 ? pos : neg;
          if (v > 0) pos += v;
          else neg += v;
          const xA = xsc(Math.min(base, base + v)), xB = xsc(Math.max(base, base + v));
          const isLast = seriesNames.slice(si + 1).every((s2) => !(Math.sign(val(c, s2) ?? 0) === Math.sign(v)));
          const w = xB - xA - (isLast ? 0 : gap);
          const fill = colorFor(c, s);
          marks.push(barPath(v > 0 || isLast ? xA : xA + gap, y, Math.max(0.5, w), actualThick, isLast ? r : 0, v > 0 ? 'right' : 'left', { fill, class: 'ct-bar', ...tip(`${catLabel(c)} · ${labelsMap[s] ?? s}: ${stackMode === 'normalize' ? valueFmt(v) : valueFmt(val(c, s))}`) }));
          const t = valueFmt(stackMode === 'normalize' ? v : val(c, s));
          if ((stackMode === 'normalize' || inside) && w > measure(t, ts.value * 0.92, 600) + 10 * ts.s && actualThick >= ts.value * 1.1) {
            texts.push(text((v > 0 || isLast ? xA : xA + gap) + 6 * ts.s, y + actualThick / 2, t, { fill: textOn(fill), fontSize: ts.value * 0.92, fontWeight: 600, dominantBaseline: 'central', class: 'ct-value ct-num' }));
          }
        });
        if (showValues && stackMode === 'stack') texts.push(text(tot >= 0 ? xsc(pos) + 6 * ts.s : xsc(neg) - 6 * ts.s, y + actualThick / 2, valueFmt(tot), { fill: theme.ink2, fontSize: ts.value, fontWeight: 600, textAnchor: tot >= 0 ? null : 'end', dominantBaseline: 'central', class: 'ct-value ct-num' }));
      }
    }
    if (!showAxis || !tickVals.includes(0)) parts.push(line(xsc(Math.max(domain[0], 0)), plot.y - 2 * ts.s, xsc(Math.max(domain[0], 0)), plot.y + plot.h + 2 * ts.s, { stroke: theme.axis, strokeWidth: 1.25 * ts.s, class: 'ct-baseline' }));
    parts.push(g({ class: 'ct-marks' }, marks));
    parts.push(g({ class: 'ct-labels' }, texts));
    parts.push(drawAnnotations(ctx, { xScale: xsc, yScale: null, xKind: 'linear', plot, project: (a) => {
      const c = cats.find((q) => String(q) === String(a.category ?? a.y ?? a.x));
      if (c == null) return null;
      // a stack is annotated past its right end, and past its total when that is printed there
      const stacked = multi && stackMode !== 'group';
      const end = stackMode === 'normalize' ? 1 : seriesNames.reduce((acc, s) => acc + Math.max(0, val(c, s) ?? 0), 0);
      const v = a.value ?? (stacked ? end : multi ? total(c) : val(c, seriesNames[0]));
      const t = valueFmt(stacked && a.value == null ? total(c) : v);
      const labeled = showValues && !(stacked && (stackMode === 'normalize' || total(c) < 0));
      return [xsc(v ?? 0) + (labeled ? measure(t, ts.value, 600) + 12 * ts.s : 4 * ts.s), yb.center(String(c))];
    } }, 'over'));
    return { body: g({ class: 'ct-plot' }, parts), frame, plot, width, height };
  }

  function typeScaleLeftPad() {
    return ts.pad;
  }
}

export const column = { name: 'column', render: (ctx) => renderBars(ctx, { horizontal: false }) };
export const barChart = { name: 'bar', render: (ctx) => renderBars(ctx, { horizontal: true }) };
