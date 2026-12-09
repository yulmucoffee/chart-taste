// Editorial lint: the checks a graphics editor would make before publishing. Each finding has a
// code, a level (error | warn | info) and a message that says what to do instead.

const VERBS = new Set(('is are was were be been being has have had do does did can will would could should may might must ' +
  'grew grow grows growing rose rise rises rising fell fall falls falling doubled tripled halved peaked dropped drops jumped jumps ' +
  'surged surges slipped slips passed passes overtook overtakes beat beats lead leads led lags lagged outpaced outpace outnumber outnumbers ' +
  'remain remains remained stay stays stayed keep keeps kept show shows showed make makes made get gets got take takes took came come comes ' +
  'run runs ran emit emits emitted use uses used live lives lived spend spends spent earn earns earned cost costs pay pays paid win wins won lose loses lost ' +
  'climb climbs climbed slide slides slid shrink shrinks shrank expand expands expanded hit hits reach reaches reached top tops topped ' +
  'dominate dominates dominated trail trails trailed account accounts accounted drive drives drove cut cuts need needs needed ' +
  'than more less fewer most least never still already now').split(' '));

const LABEL_PATTERNS = [/\b(by|vs\.?|versus|per|over time)\b/i, /^(number|share|percentage|percent|proportion|total|count|distribution|breakdown|overview|comparison|monthly|annual|daily|weekly|quarterly|yearly)\b/i, /\b(trends?|overview|breakdown|statistics|metrics|dashboard)$/i];
const KO_LABEL_END = /(현황|추이|비교|분포|비중|순위|규모|통계|데이터|추세|변화량|실적)$/;

function hasVerb(title) {
  const words = title.toLowerCase().replace(/[^\p{L}\p{N}'\s-]/gu, ' ').split(/\s+/).filter(Boolean);
  return words.some((w) => VERBS.has(w) || (w.length > 4 && /ed$/.test(w)) || /^\d/.test(w));
}

export function lintSpec(spec, ctx) {
  const out = [];
  const add = (code, level, message) => out.push({ code, level, message });
  const title = spec.title ? String(spec.title).trim() : '';
  const type = spec.type;
  const isTable = type === 'table' || type === 'kpi';
  if (!title) add('CT001', 'warn', 'No title. Write the takeaway as a sentence: "Solar overtook wind in 2025", not "Electricity by source".');
  else {
    const korean = /[ㄱ-힝]/.test(title);
    if (korean) {
      if (KO_LABEL_END.test(title.replace(/[.!?]$/, ''))) add('CT002', 'warn', `Title "${title}" reads like a label. 독자가 무엇을 봐야 하는지 한 문장으로: "태양광, 처음으로 풍력 추월" / "Solar passed wind".`);
      else if (/^\S+별\s/.test(title) && !/[,，]/.test(title)) add('CT002', 'info', `Title "${title}" may be a label ("…별 …" = "… by …"). 발견을 쓰세요: "중국 배출량, 2~6위 합보다 많아".`);
    } else if (!hasVerb(title)) {
      const words = title.split(/\s+/).length;
      if (LABEL_PATTERNS.some((p) => p.test(title))) add('CT002', 'warn', `Title "${title}" reads like a label. State what the reader should see: "Revenue doubled after launch" beats "Revenue by month".`);
      else if (words <= 4 && !isTable) add('CT002', 'info', `Title "${title}" may be a label rather than a takeaway. If there is a finding, say it: "Spain leads on solar".`);
    }
    if (title.length > 90) add('CT003', 'warn', `Title is ${title.length} characters. Keep it under ~90 (one or two lines); move detail to the subtitle.`);
  }
  const placeholder = /\b(TODO|TBD|FIXME|XXX|lorem ipsum)\b/i;
  for (const k of ['title', 'subtitle', 'source', 'note', 'notes']) {
    if (typeof spec[k] === 'string' && placeholder.test(spec[k])) add('CT007', 'warn', `"${k}" still has a placeholder: "${spec[k]}". Replace it before sharing the chart.`);
  }
  if (!spec.source && !isTable) add('CT004', 'info', 'No source. Credit the data ("source": "Ember via Our World in Data"), or say "Illustrative data".');
  if (!spec.subtitle && !['kpi'].includes(type)) add('CT005', 'info', 'No subtitle. Say what is measured and in what unit: "Share of electricity generation, %".');
  if (spec.y2 != null || spec.secondaryAxis || spec.dualAxis || (spec.y && typeof spec.y === 'object' && !Array.isArray(spec.y) && spec.y.secondary)) {
    add('CT006', 'error', 'Dual axes are not supported: two scales on one chart invite false comparisons. Make two charts, use small multiples ("facet"), or index both series to 100.');
  }
  // percent format on values that are already percentages
  const cols = ctx?.data?.columns ?? [];
  const fieldFmt = [];
  for (const k of ['x', 'y', 'value']) {
    const a = spec[k];
    if (a && typeof a === 'object' && !Array.isArray(a) && a.format) fieldFmt.push([a.field, a.format]);
  }
  if (spec.format) fieldFmt.push([typeof spec.value === 'string' ? spec.value : null, spec.format]);
  for (const [f, fmt] of fieldFmt) {
    if (fmt !== 'percent' && !(typeof fmt === 'string' && /%$/.test(fmt) && !/^\+?[,.0-9~]*p/.test(fmt))) continue;
    const c = cols.find((cc) => cc.name === f) ?? null;
    if (c && c.type === 'number' && Math.max(Math.abs(c.min ?? 0), Math.abs(c.max ?? 0)) > 1.5) add('CT301', 'warn', `"${f}" looks like it is already in percent (max ${c.max}), but format "${fmt}" multiplies by 100. Use "format": "points" or "suffix": "%".`);
  }
  const m = ctx?.meta ?? {};
  if ((type === 'bar' || type === 'column') && m.categories > 25) add('CT304', 'info', `${m.categories} categories. Show the top 10-15 ("limit": 12) and say so in a note, or use a table.`);
  if ((type === 'line' || type === 'area') && m.seriesCount > 5 && !spec.highlight && !spec.facet) add('CT305', 'info', `${m.seriesCount} lines and nothing highlighted. Highlight the 1-3 that carry the story ("highlight") or split them into small multiples ("facet").`);
  if (type === 'pie' && m.parts > 3) add('CT307', 'info', 'Pies with more than three slices are hard to compare. A sorted bar chart, or a donut with the key share in the center, reads better.');
  return out;
}
