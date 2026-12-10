// Data inspection for agents: column types and ranges, the shape of the data, and chart
// suggestions with starter specs. `chart-taste inspect data.csv` prints this.

const fmtNum = (v) => {
  const a = Math.abs(v);
  for (const [k, sfx] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M']]) if (a >= k) return `${+(v / k).toFixed(2)}${sfx}`;
  return Number.isInteger(v) ? String(v) : String(+v.toFixed(3));
};

// series names ordered by their latest value, largest first
function leaders(rows, time, series, y) {
  const last = new Map();
  for (const r of rows) {
    const t = r[time], v = r[y], k = r[series];
    if (t == null || !Number.isFinite(v) || k == null || k === '') continue;
    const cur = last.get(k);
    if (!cur || t > cur.t) last.set(k, { t, v });
  }
  const maxT = Math.max(...[...last.values()].map((d) => d.t));
  return [...last.entries()].filter(([, d]) => d.t === maxT).sort((a, b) => b[1].v - a[1].v).map(([k]) => k);
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);

export function describeColumns({ rows, columns }) {
  return columns.map((c) => {
    const vals = rows.map((r) => r[c.name]).filter((v) => v != null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v)));
    const missing = rows.length - vals.length;
    const d = { name: c.name, type: c.year ? 'year' : c.type, distinct: new Set(vals.map(String)).size, missing };
    if (c.type === 'number') {
      d.min = Math.min(...vals);
      d.max = Math.max(...vals);
      if (c.percent) d.percent = true;
      if (c.currency) d.currency = c.currency;
      if (!c.year && d.min >= 0 && d.max <= 100 && /share|pct|percent|rate|%/i.test(c.name)) d.percentLike = true;
    } else if (c.type === 'date') {
      d.min = iso(Math.min(...vals));
      d.max = iso(Math.max(...vals));
      const sorted = [...new Set(vals)].sort((a, b) => a - b);
      const gaps = sorted.slice(1).map((t, i) => t - sorted[i]).sort((a, b) => a - b);
      const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
      d.step = med <= 864e5 * 1.5 ? 'day' : med <= 864e5 * 8 ? 'week' : med <= 864e5 * 32 ? 'month' : med <= 864e5 * 95 ? 'quarter' : 'year';
    } else d.examples = [...new Set(vals.map(String))].slice(0, 4);
    return d;
  });
}

export function suggest({ rows, columns }) {
  const desc = describeColumns({ rows, columns });
  const time = desc.find((d) => d.type === 'date') ?? desc.find((d) => d.type === 'year');
  const nums = desc.filter((d) => d.type === 'number');
  const strs = desc.filter((d) => d.type === 'string');
  const n = rows.length;
  const out = [];
  const add = (why, spec) => out.push({ why, spec });
  // percent-like value columns get their unit on the axis: { "field": "share", "unit": "%" }
  const pct = new Set(desc.filter((d) => d.percentLike && !d.percent).map((d) => d.name));
  const val = (name) => (pct.has(name) ? { field: name, unit: '%' } : name);
  if (time && nums.length) {
    const repeated = time.distinct < n;
    const series = strs.find((s) => s.distinct >= 2 && s.distinct <= n / 2);
    const y = nums[0].name;
    if (repeated && series) {
      const top = leaders(rows, time.name, series.name, y);
      if (series.distinct <= 6) add(`${series.distinct} series over time; highlight the one the story is about`, { type: 'line', x: time.name, y: val(y), series: series.name, highlight: top[0] });
      else {
        add(`${series.distinct} series is too many lines; highlight a few`, { type: 'line', x: time.name, y: val(y), series: series.name, highlight: top.slice(0, 2) });
        if (series.distinct <= 24) add(`one small panel per ${series.name}`, { type: 'line', facet: series.name, x: time.name, y: val(y) });
      }
      if (time.distinct <= 40 && series.distinct <= 30) add(`${series.name} × ${time.name} grid`, { type: 'heatmap', x: time.name, y: series.name, value: y });
      if (series.distinct >= 3 && series.distinct <= 12 && time.distinct >= 3 && time.distinct <= 12) add('how rankings changed', { type: 'bump', x: time.name, y, series: series.name });
      if (time.distinct >= 2) add('first vs last period', { type: 'slope', x: time.name, y, series: series.name });
    } else {
      if (time.type === 'date' && time.step === 'day' && time.distinct >= 60) add('daily values', { type: 'calendar', x: time.name, value: y });
      add(nums.length > 1 ? `${Math.min(nums.length, 6)} measures over time` : 'a trend over time', { type: 'line', x: time.name, y: nums.length > 1 ? nums.slice(0, 6).map((d) => d.name) : val(y) });
      if (time.distinct <= 16) add('values per period', { type: 'column', x: time.name, y: val(y) });
    }
  } else if (strs.length && nums.length) {
    const label = strs.find((s) => s.distinct === n) ?? strs[0];
    const other = strs.find((s) => s !== label && s.distinct <= 30);
    const v = nums[0];
    if (other && label.distinct < n) add(`${label.name} × ${other.name} grid`, { type: 'heatmap', x: other.name, y: label.name, value: v.name });
    if (nums.length >= 2) {
      const [a, b] = nums;
      const sameUnit = a.max > 0 && b.max > 0 && Math.max(a.max, b.max) / Math.min(a.max, b.max) < 5 && /\d{4}|before|after|from|to|start|end|old|new|prev|current|then|now/i.test(a.name + ' ' + b.name);
      if (sameUnit) add('change between two columns', { type: 'dumbbell', y: label.name, from: a.name, to: b.name });
      add(`relationship between ${a.name} and ${b.name}`, { type: 'scatter', x: val(a.name), y: val(b.name), label: label.name });
    }
    if (n <= 6 && v.min >= 0) add('part-to-whole with few parts', { type: 'donut', x: label.name, y: v.name });
    if (n <= 40) add('compare and rank categories', { type: 'bar', x: v.name, y: label.name, ...(n > 15 ? { limit: 15 } : {}) });
    else {
      add('every item along one axis', { type: 'beeswarm', x: val(v.name), label: label.name });
      add(`the top 15 of ${n}`, { type: 'bar', x: v.name, y: label.name, limit: 15 });
    }
    if (n > 40) add('the distribution', { type: 'histogram', x: val(v.name) });
    if (n <= 30 && desc.length >= 3) add('exact values to look up', { type: 'table' });
  } else if (nums.length) {
    add('the distribution', { type: 'histogram', x: nums[0].name, median: true });
    if (nums.length >= 2) add('relationship between two measures', { type: 'scatter', x: nums[0].name, y: nums[1].name });
  }
  for (const s of out) for (const k of Object.keys(s.spec)) if (s.spec[k] === undefined) delete s.spec[k];
  return { columns: desc, rows: n, suggestions: out };
}

export function inspectText(result, { file } = {}) {
  const lines = [];
  lines.push(`${file ?? 'data'}: ${result.rows} rows × ${result.columns.length} columns`);
  const MAX = 60;
  const shown = result.columns.slice(0, MAX);
  const w = Math.max(...shown.map((c) => c.name.length), 4);
  for (const c of shown) {
    let info = '';
    if (c.type === 'number') info = `${fmtNum(c.min)} … ${fmtNum(c.max)}${c.percent ? '  (written with %)' : c.percentLike ? '  (looks like a percent, 0-100)' : ''}${c.currency ? `  (currency ${c.currency})` : ''}`;
    else if (c.type === 'year') info = `${c.min ?? ''}${c.min != null ? ' … ' : ''}${c.max ?? ''}`;
    else if (c.type === 'date') info = `${c.min} … ${c.max}, by ${c.step}`;
    else info = c.examples.map((e) => JSON.stringify(e)).join(', ') + (c.distinct > 4 ? ', …' : '');
    lines.push(`  ${c.name.padEnd(w)}  ${c.type.padEnd(6)}  ${String(c.distinct).padStart(5)} distinct${c.missing ? `, ${c.missing} missing` : ''}  ${info}`);
  }
  if (result.columns.length > MAX) lines.push(`  … ${result.columns.length - MAX} more columns (--json lists them all)`);
  const strs = result.columns.filter((c) => c.type === 'string');
  if (strs.some((c) => c.distinct > 30) && result.rows > 500) lines.push('', `Tip: filter the rows first (one year, a few ${strs[0].name} values). A chart shows a selection, not the whole table.`);
  if (result.suggestions.length) {
    lines.push('', 'Suggested charts:');
    for (const s of result.suggestions) lines.push(`  ${s.spec.type.padEnd(9)} ${s.why}: ${JSON.stringify(Object.fromEntries(Object.entries(s.spec).filter(([k]) => k !== 'type')))}`);
  }
  return lines.join('\n');
}

export function starterSpec(result, dataRef) {
  const first = result.suggestions[0]?.spec ?? { type: 'bar' };
  return {
    type: first.type,
    title: 'TODO: the takeaway, as one sentence',
    subtitle: 'TODO: what is measured, and the unit',
    data: dataRef,
    ...Object.fromEntries(Object.entries(first).filter(([k]) => k !== 'type')),
    source: 'TODO: who collected the data',
  };
}

// year columns report min/max from the numeric values
export function withYearRanges(result, data) {
  for (const c of result.columns) {
    if (c.type !== 'year') continue;
    const vals = data.rows.map((r) => r[c.name]).filter(Number.isFinite);
    c.min = Math.min(...vals);
    c.max = Math.max(...vals);
  }
  return result;
}
