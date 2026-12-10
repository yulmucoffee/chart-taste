#!/usr/bin/env node
// chart-taste command line. Node 18+, no dependencies.
//   chart-taste render chart.json -o chart.svg|.html|.png
//   chart-taste check chart.json        chart-taste inspect data.csv
//   chart-taste types                   chart-taste example line
//   chart-taste palette "#hex,#hex"     chart-taste gallery specs/ -o gallery.html
import fs from 'node:fs';
import path from 'node:path';
import {
  render, renderHTML, darkVariant, CATALOG, FACET_EXAMPLE, catalogEntry, ALIASES, CHARTS, normalizeType,
  checkPalette, PALETTE_LIGHT, PALETTE_DARK, THEMES, SIZES, SpecError, loadData,
  suggest, withYearRanges, inspectText, starterSpec, galleryHTML, parseSpecText, VERSION,
} from './lib/index.mjs';
import { svgToPng } from './lib/png.mjs';

class UsageError extends Error {}
class NotASpec extends SpecError {}

const SPEC_EXT = /\.(json5?|jsonc)$/i;
const FORMATS = { svg: 'svg', html: 'html', htm: 'html', png: 'png' };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

const USAGE = {
  main: `chart-taste ${VERSION}: editorial charts from a JSON spec.

Usage
  chart-taste render <spec.json|-> [-o out.svg|.html|.png] [options]
  chart-taste check <spec.json...> [--strict] [--json]
  chart-taste inspect <data.csv|.tsv|.json> [--spec] [-o starter.json] [--json]
  chart-taste types [--json]
  chart-taste example <type|facet> [-o spec.json]
  chart-taste palette ["#hex,#hex,..."] [--mode light|dark] [--surface #hex] [--pairs adjacent|all]
  chart-taste gallery <dir|spec.json...> -o gallery.html [--title "..."]
  chart-taste themes

Run "chart-taste help <command>" for the options of one command.
Exit status: 0 done, 1 a spec has errors (or warnings, with --strict), 2 the command line is
wrong, 70 a bug in chart-taste (please report it).
Docs: https://github.com/yulmucoffee/chart-taste`,
  render: `chart-taste render <spec.json|-> [more specs] [options]

Renders a spec to SVG (default), a self-contained HTML page, or PNG.
Without -o, writes next to the spec (chart.json -> chart.svg); "-" reads the spec from stdin
and writes SVG to stdout.

Options
  -o, --out <file|dir>   output file; the extension picks the format (.svg .html .png).
                         A name without an extension, or ending in /, is a folder.
  -f, --format <fmt>     svg | html | png, when -o is a folder or omitted
  -t, --theme <name>     paper | white | dark | auto (HTML: light + dark versions)
  -s, --size <preset|WxH> ${Object.keys(SIZES).join(' | ')} | 960x540
  -w, --width <px>       width in pixels (height follows the content unless set)
      --height <px>
      --scale <n>        PNG pixel density (default 2)
      --no-dark          HTML: only the light version
      --strict           exit 1 when there are warnings
      --json             print a JSON summary (file, size, warnings)
  -q, --quiet            print nothing but errors`,
  check: `chart-taste check <spec.json...> [--strict] [--json]

Renders without writing and prints the editorial checks: label-like titles, missing source or
subtitle, dual axes, percent mix-ups, too many series, text that did not fit. Exits 1 on errors
(and on warnings with --strict).`,
  inspect: `chart-taste inspect <data.csv|.tsv|.json> [--spec] [-o starter.json] [--json]

Describes each column (type, range, distinct values, missing) and suggests charts that fit
the data, each with a spec fragment.
  --spec          print a starter spec for the first suggestion
  -o <file>       write that starter spec to a file (data path made relative to it)
  --json          machine-readable output`,
  types: `chart-taste types [--json]

Lists the chart types: what each is for and the data it wants.`,
  example: `chart-taste example <type|facet> [-o spec.json]

Prints a complete, working spec for a chart type. Render it to see the type, then replace the
data, title, subtitle and source.`,
  palette: `chart-taste palette ["#hex,#hex,..."] [--mode light|dark] [--surface #hex] [--pairs adjacent|all] [--json]

Checks a categorical palette: lightness band, chroma floor, colorblind separation (protanopia,
deuteranopia) of neighboring colors, normal-vision floor, and contrast against the surface.
Without colors, checks the built-in palettes. Exits 1 if a check fails.`,
  gallery: `chart-taste gallery <dir|spec.json...> -o gallery.html [--title "..."] [--no-dark]

Renders every spec into one HTML contact sheet, light and dark, each with its spec.`,
  themes: `chart-taste themes

Lists the themes and the size presets.`,
};

// ---- small helpers --------------------------------------------------------------------------

// Messages go to both streams, so color only when both are terminals.
const useColor = process.stdout.isTTY && process.stderr.isTTY && !process.env.NO_COLOR && process.env.TERM !== 'dumb';
const paint = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const dim = paint('2'), bold = paint('1'), red = paint('31'), yellow = paint('33'), green = paint('32'), cyan = paint('36');
const LEVEL = { error: red('error'), warn: yellow('warn '), info: cyan('note ') };

function parseArgs(argv, { strings = [], booleans = [], aliases = {} } = {}) {
  const opts = {}, pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      pos.push(...argv.slice(i + 1));
      break;
    }
    if (a.length > 1 && a.startsWith('-') && !/^-\d/.test(a)) {
      let key, val;
      if (a.startsWith('--')) {
        const eq = a.indexOf('=');
        key = eq >= 0 ? a.slice(2, eq) : a.slice(2);
        val = eq >= 0 ? a.slice(eq + 1) : undefined;
      } else key = a.slice(1);
      key = Object.hasOwn(aliases, key) ? aliases[key] : key;
      if (key.startsWith('no-') && booleans.includes(key.slice(3))) {
        opts[key.slice(3)] = false;
        continue;
      }
      if (booleans.includes(key)) {
        opts[key] = val == null ? true : !/^(false|0|no|off)$/i.test(val);
        continue;
      }
      if (strings.includes(key)) {
        if (val == null) {
          val = argv[++i];
          if (val == null) throw new UsageError(`${a} needs a value.`);
        }
        opts[key] = val;
        continue;
      }
      throw new UsageError(`Unknown option ${a}.`);
    }
    pos.push(a);
  }
  return { opts, pos };
}

function readFileForSpec(p, base) {
  const full = path.resolve(base || process.cwd(), p);
  try {
    return fs.readFileSync(full, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') throw new SpecError(`Data file "${p}" was not found (looked for ${full}).`, 'Paths in "data" are relative to the spec file.');
    if (e.code === 'EISDIR') throw new SpecError(`Data path "${p}" is a folder (${full}).`, 'Point "data" at a .csv, .tsv or .json file.');
    throw new SpecError(`Could not read data file "${p}": ${e.message}`);
  }
}

function readSpec(file) {
  const text = file === '-' ? fs.readFileSync(0, 'utf8') : (() => {
    try {
      return fs.readFileSync(file, 'utf8');
    } catch (e) {
      if (e.code === 'ENOENT') throw new UsageError('no such file.');
      if (e.code === 'EISDIR') throw new UsageError('is a folder, not a spec file.');
      throw new UsageError(e.message);
    }
  })();
  const { spec, lenient } = parseSpecText(text, { file: 'The spec' });
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new NotASpec(`${file === '-' ? 'stdin' : file} must hold one JSON object (a spec).`, 'See "chart-taste example line".');
  return { spec, lenient, baseDir: file === '-' ? process.cwd() : path.dirname(path.resolve(file)) };
}

function applyOverrides(spec, opts) {
  const s = { ...spec };
  if (opts.theme) s.theme = opts.theme;
  const pixels = (v, name, min) => {
    const n = Number(v);
    if (!(Number.isFinite(n) && n >= min && n <= 4096)) throw new UsageError(`${name} must be a number of pixels from ${min} to 4096, got "${v}".`);
    return n;
  };
  if (opts.size) {
    const m = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(opts.size);
    if (!m && !Object.hasOwn(SIZES, opts.size.toLowerCase())) throw new UsageError(`Unknown --size "${opts.size}". Use one of: ${Object.keys(SIZES).join(', ')}, or WIDTHxHEIGHT like 800x450.`);
    s.size = m ? { width: pixels(m[1], 'The --size width', 200), height: pixels(m[2], 'The --size height', 120) } : opts.size;
    delete s.width;
    delete s.height;
  }
  if (opts.width || opts.height) {
    if (opts.width) pixels(opts.width, '--width', 200);
    if (opts.height) pixels(opts.height, '--height', 120);
    const base = typeof s.size === 'object' && s.size ? s.size : typeof s.size === 'string' ? { preset: s.size } : {};
    s.size = { ...base, ...(opts.width ? { width: +opts.width } : {}), ...(opts.height ? { height: +opts.height } : {}) };
  }
  return s;
}

const fmtFinding = (w) => `  ${LEVEL[w.level] ?? w.level}  ${dim(w.code)}  ${w.message}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function summarize(warnings) {
  const c = { error: 0, warn: 0, info: 0 };
  for (const w of warnings) c[w.level] = (c[w.level] ?? 0) + 1;
  const parts = [];
  if (c.error) parts.push(red(plural(c.error, 'error')));
  if (c.warn) parts.push(yellow(plural(c.warn, 'warning')));
  if (c.info) parts.push(plural(c.info, 'note'));
  return parts.length ? parts.join(', ') : green('ok');
}

const order = { error: 0, warn: 1, info: 2 };
const sortFindings = (ws) => [...ws].sort((a, b) => (order[a.level] ?? 3) - (order[b.level] ?? 3));

// ---- commands -------------------------------------------------------------------------------

async function cmdRender(argv) {
  const { opts, pos } = parseArgs(argv, {
    strings: ['out', 'format', 'theme', 'size', 'width', 'height', 'scale', 'lang'],
    booleans: ['json', 'quiet', 'dark', 'strict', 'help'],
    aliases: { o: 'out', f: 'format', t: 'theme', s: 'size', w: 'width', q: 'quiet', h: 'help' },
  });
  if (opts.help) return console.log(USAGE.render), 0;
  if (!pos.length) throw new UsageError('render needs a spec file (or "-" for stdin).');
  // Where each chart goes: stdout, one file, or a folder (named with a trailing slash, an
  // existing folder, or a name with no extension).
  const allToStdout = opts.out === '-';
  const outExt = opts.out && !allToStdout ? path.extname(opts.out).slice(1).toLowerCase() : '';
  const outIsDir = Boolean(opts.out) && !allToStdout
    && (opts.out.endsWith('/') || opts.out.endsWith(path.sep) || isDir(opts.out) || !outExt);
  if (outIsDir && fs.existsSync(opts.out) && !isDir(opts.out)) throw new UsageError(`-o ${opts.out} is a file without an extension. Name the output chart.svg, chart.html or chart.png.`);
  if (opts.out && !allToStdout && !outIsDir && !FORMATS[outExt]) throw new UsageError(`-o ${opts.out}: ".${outExt}" is not an output format. Use .svg, .html or .png.`);
  if (opts.format && !FORMATS[opts.format.toLowerCase()]) throw new UsageError(`Unknown format "${opts.format}". Use svg, html or png.`);
  const flagFormat = opts.format ? FORMATS[opts.format.toLowerCase()] : null;
  const extFormat = opts.out && !allToStdout && !outIsDir ? FORMATS[outExt] : null;
  if (flagFormat && extFormat && flagFormat !== extFormat) throw new UsageError(`-f ${opts.format} does not match ${opts.out}. Drop -f, or change the extension.`);
  const format = flagFormat ?? extFormat ?? 'svg';
  if (pos.length > 1 && opts.out && !outIsDir) throw new UsageError('With several specs, -o must be a folder.');
  if (allToStdout && format === 'png') throw new UsageError('PNG cannot go to stdout; give a file name.');
  const toStdout = (file) => allToStdout || (file === '-' && !opts.out);
  if (opts.json && pos.some(toStdout)) throw new UsageError('--json prints a summary to stdout, where the chart is going. Write the chart to a file with -o.');
  const scale = opts.scale ? Number(opts.scale) : 2;
  if (!(scale > 0 && scale <= 8)) throw new UsageError('--scale must be a number between 0 and 8.');
  applyOverrides({}, opts); // a bad --size, --width or --height is a usage error, before any spec is read
  const outFor = (file) => {
    if (toStdout(file)) return null;
    if (opts.out && !outIsDir) return opts.out;
    const name = file === '-' ? 'chart' : path.basename(file).replace(SPEC_EXT, '');
    return path.join(outIsDir ? opts.out : path.dirname(file), `${name}.${format}`);
  };
  const claimed = new Map();
  for (const file of pos) {
    const out = outFor(file);
    if (!out) continue;
    const key = path.resolve(out);
    if (claimed.has(key)) throw new UsageError(`${claimed.get(key)} and ${file} would both be written to ${out}. Render them into different folders.`);
    claimed.set(key, file);
  }
  const results = [];
  let failed = 0;
  for (const file of pos) {
    const log = (...a) => !opts.quiet && !opts.json && (toStdout(file) ? console.error : console.log)(...a);
    try {
      const { spec: raw, lenient, baseDir } = readSpec(file);
      const spec = applyOverrides(raw, opts);
      const name = file === '-' ? 'chart' : path.basename(file).replace(SPEC_EXT, '');
      const outFile = outFor(file);
      if (outFile) fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
      const ropts = { readFile: readFileForSpec, baseDir };
      let res, written = '';
      if (format === 'html') {
        const r = renderHTML(spec, { ...ropts, dark: opts.dark !== false, name, lang: opts.lang });
        res = r;
        if (!outFile) process.stdout.write(r.html);
        else fs.writeFileSync(outFile, r.html);
        written = `${r.width}×${r.height}${opts.dark !== false && darkVariant(spec) ? ', light + dark' : ''}`;
      } else {
        const r = render(spec, ropts); // "auto" renders as paper; HTML output adds the dark version
        res = r;
        if (format === 'svg') {
          if (!outFile) process.stdout.write(r.svg + '\n');
          else fs.writeFileSync(outFile, r.svg);
          written = `${r.width}×${r.height}`;
        } else {
          const how = await svgToPng(r.svg, { width: r.width, height: r.height, scale, out: outFile });
          written = `${Math.round(r.width * scale)}×${Math.round(r.height * scale)} px (${r.width}×${r.height} @${scale}x, via ${how})`;
        }
      }
      const warnings = sortFindings(res.warnings);
      if (lenient) warnings.unshift({ code: 'CT000', level: 'info', message: 'The spec is not strict JSON (comments, trailing commas or unquoted keys); it was read leniently.' });
      results.push({ spec: file, file: outFile ?? '-', format, width: res.width, height: res.height, warnings });
      log(`${green('wrote')} ${outFile ?? 'stdout'}  ${dim(written)}`);
      for (const w of warnings) log(fmtFinding(w));
      if (opts.strict && warnings.some((w) => w.level !== 'info')) failed++;
    } catch (e) {
      if (!(e instanceof SpecError) && !(e instanceof UsageError) && !/PNG export needs/.test(e.message)) throw e;
      failed++;
      results.push({ spec: file, error: e.message, hint: e.hint });
      if (!opts.json) {
        console.error(`${red('error')} ${file === '-' ? 'stdin' : file}: ${e.message}`);
        if (e.hint) console.error(`  ${dim('hint:')} ${e.hint}`);
      }
    }
  }
  if (opts.json) console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  return failed ? 1 : 0;
}

async function cmdCheck(argv) {
  const { opts, pos } = parseArgs(argv, { strings: ['theme', 'size'], booleans: ['json', 'strict', 'help'], aliases: { h: 'help' } });
  if (opts.help) return console.log(USAGE.check), 0;
  if (!pos.length) throw new UsageError('check needs at least one spec file.');
  const all = [];
  let failed = 0;
  for (const file of pos) {
    let warnings;
    try {
      const { spec, lenient, baseDir } = readSpec(file);
      const r = render(applyOverrides(spec, opts), { readFile: readFileForSpec, baseDir });
      warnings = sortFindings(r.warnings);
      if (lenient) warnings.unshift({ code: 'CT000', level: 'info', message: 'The spec is not strict JSON; it was read leniently.' });
    } catch (e) {
      if (!(e instanceof SpecError) && !(e instanceof UsageError)) throw e;
      warnings = [{ code: 'CT900', level: 'error', message: e.message + (e.hint ? ` ${e.hint}` : '') }];
    }
    const bad = warnings.some((w) => w.level === 'error' || (opts.strict && w.level === 'warn'));
    if (bad) failed++;
    all.push({ spec: file, ok: !bad, findings: warnings });
    if (!opts.json) {
      console.log(`${file}: ${summarize(warnings)}`);
      for (const w of warnings) console.log(fmtFinding(w));
    }
  }
  if (opts.json) console.log(JSON.stringify(all.length === 1 ? all[0] : all, null, 2));
  return failed ? 1 : 0;
}

async function cmdInspect(argv) {
  const { opts, pos } = parseArgs(argv, { strings: ['out', 'rows'], booleans: ['json', 'spec', 'help'], aliases: { o: 'out', h: 'help' } });
  if (opts.help) return console.log(USAGE.inspect), 0;
  const [file] = pos;
  if (!file) throw new UsageError('inspect needs a data file (.csv, .tsv or .json).');
  if (!fs.existsSync(file)) throw new UsageError(`${file}: no such file.`);
  const data = loadData({ data: path.basename(file) }, { readFile: readFileForSpec, baseDir: path.dirname(path.resolve(file)) });
  const result = withYearRanges(suggest(data), data);
  const n = Math.max(0, Math.min(Number(opts.rows ?? 3) || 0, 20));
  const sample = data.rows.slice(0, n).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => {
    const c = data.columns.find((cc) => cc.name === k);
    return [k, c?.type === 'date' && Number.isFinite(v) ? new Date(v).toISOString().slice(0, 10) : v];
  })));
  const dataRefFor = (specPath) => path.relative(path.dirname(path.resolve(specPath)), path.resolve(file)).split(path.sep).join('/');
  if (opts.out) {
    const starter = starterSpec(result, dataRefFor(opts.out));
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(starter, null, 2) + '\n');
  }
  if (opts.json) {
    console.log(JSON.stringify({ file, ...result, sample, starter: starterSpec(result, opts.out ? dataRefFor(opts.out) : file) }, null, 2));
    return 0;
  }
  if (opts.spec && !opts.out) {
    console.log(JSON.stringify(starterSpec(result, file), null, 2));
    return 0;
  }
  console.log(inspectText(result, { file }));
  if (sample.length) {
    console.log(`\nFirst ${plural(sample.length, 'row')}:`);
    for (const r of sample) {
      const e = Object.entries(r);
      const cut = e.length > 12 ? JSON.stringify(Object.fromEntries(e.slice(0, 12))).replace(/}$/, `, … ${e.length - 12} more}`) : JSON.stringify(r);
      console.log(`  ${cut}`);
    }
  }
  if (opts.out) console.log(`\n${green('wrote')} ${opts.out}  ${dim('starter spec: fill in the title, subtitle and source, then render it')}`);
  else console.log(dim(`\nStarter spec: chart-taste inspect ${file} -o chart.json`));
  return 0;
}

function cmdTypes(argv) {
  const { opts } = parseArgs(argv, { booleans: ['json', 'help'], aliases: { h: 'help' } });
  if (opts.help) return console.log(USAGE.types), 0;
  if (opts.json) {
    const aliases = {};
    for (const [a, t] of Object.entries(ALIASES)) (aliases[t] ??= []).push(a);
    console.log(JSON.stringify(CATALOG.map(({ type, job, use, shape }) => ({ type, job, use, shape, aliases: aliases[type] ?? [] })), null, 2));
    return 0;
  }
  const w = Math.max(...CATALOG.map((c) => c.type.length)) + 2;
  console.log(`Chart types. ${dim('"chart-taste example <type>" prints a working spec.')}\n`);
  for (const c of CATALOG) {
    console.log(`  ${bold(c.type.padEnd(w))}${c.job}`);
    console.log(`  ${' '.repeat(w)}${dim(c.use)}`);
  }
  const more = Object.keys(CHARTS).filter((t) => !CATALOG.some((c) => c.type === t));
  if (more.length) console.log(`\n  Also: ${more.join(', ')} (variants of the types above).`);
  console.log(`  Small multiples: add "facet": "<column>" to a line, area or column chart ("chart-taste example facet").`);
  return 0;
}

function cmdExample(argv) {
  const { opts, pos } = parseArgs(argv, { strings: ['out'], booleans: ['help'], aliases: { o: 'out', h: 'help' } });
  if (opts.help || !pos.length) {
    console.log(USAGE.example);
    console.log(`\nTypes: ${CATALOG.map((c) => c.type).join(', ')}, facet`);
    return pos.length ? 0 : 2;
  }
  const want = pos[0].toLowerCase();
  let spec;
  if (['facet', 'facets', 'small-multiples', 'smallmultiples'].includes(want)) spec = FACET_EXAMPLE;
  else {
    let type;
    try {
      type = normalizeType(want);
    } catch {
      throw new UsageError(`No chart type "${pos[0]}". Types: ${CATALOG.map((c) => c.type).join(', ')}, facet.`);
    }
    const entry = catalogEntry(type) ?? CATALOG.find((c) => c.example.type === type);
    if (!entry) {
      const base = { bubble: 'scatter', pie: 'donut', strip: 'beeswarm' }[type];
      spec = base ? { ...catalogEntry(base).example, type } : null;
      if (!spec) throw new UsageError(`No example for "${type}" yet.`);
    } else spec = entry.example;
  }
  const text = JSON.stringify(spec, null, 2) + '\n';
  if (opts.out) {
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    fs.writeFileSync(opts.out, text);
    console.log(`${green('wrote')} ${opts.out}`);
  } else process.stdout.write(text);
  return 0;
}

function parseColors(s) {
  const list = String(s).split(/[\s,;]+/).filter(Boolean).map((c) => (/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c) ? '#' + c : c));
  for (const c of list) if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) throw new UsageError(`"${c}" is not a hex color like #2d6bb4.`);
  return list.map((c) => (c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c).toLowerCase());
}

function cmdPalette(argv) {
  const { opts, pos } = parseArgs(argv, { strings: ['mode', 'surface', 'pairs'], booleans: ['json', 'help'], aliases: { h: 'help', m: 'mode' } });
  if (opts.help) return console.log(USAGE.palette), 0;
  const mode = opts.mode ?? 'light';
  if (!['light', 'dark'].includes(mode)) throw new UsageError('--mode must be light or dark.');
  const pairs = opts.pairs ?? 'adjacent';
  if (!['adjacent', 'all'].includes(pairs)) throw new UsageError('--pairs must be adjacent or all.');
  const runs = pos.length
    ? [{ name: 'palette', colors: parseColors(pos.join(',')), mode, surface: opts.surface ? parseColors(opts.surface)[0] : mode === 'dark' ? '#121417' : '#ffffff' }]
    : [
      { name: 'built-in light on paper', colors: PALETTE_LIGHT, mode: 'light', surface: '#faf8f3' },
      { name: 'built-in light on white', colors: PALETTE_LIGHT, mode: 'light', surface: '#ffffff' },
      { name: 'built-in dark', colors: PALETTE_DARK, mode: 'dark', surface: '#121417' },
    ];
  let failed = 0;
  const out = [];
  for (const r of runs) {
    const checks = checkPalette(r.colors, { surface: r.surface, mode: r.mode, pairs });
    if (checks.some((c) => !c.ok)) failed++;
    out.push({ ...r, pairs, checks });
    if (opts.json) continue;
    console.log(`${bold(r.name)}: ${r.colors.join(' ')}  ${dim(`(${r.mode}, on ${r.surface}, ${pairs} pairs)`)}`);
    for (const c of checks) {
      const tag = !c.ok ? red('FAIL') : c.warn ? yellow('WARN') : green('PASS');
      console.log(`  ${tag}  ${c.check.padEnd(20)} ${dim(c.detail)}`);
    }
    console.log('');
  }
  if (opts.json) console.log(JSON.stringify(out.length === 1 ? out[0] : out, null, 2));
  else if (!failed && pos.length) console.log(dim('Fixed order matters: assign these to series in this order, never cycled. A 9th series goes to "Other" or small multiples.'));
  return failed ? 1 : 0;
}

async function cmdGallery(argv) {
  const { opts, pos } = parseArgs(argv, { strings: ['out', 'title', 'intro', 'theme'], booleans: ['dark', 'help'], aliases: { o: 'out', h: 'help', t: 'theme' } });
  if (opts.help) return console.log(USAGE.gallery), 0;
  if (!pos.length) throw new UsageError('gallery needs a directory of specs or spec files.');
  // Files named on the command line must be specs. In a folder, JSON that is not a spec (data
  // kept next to the specs, say) is skipped with a note.
  const files = [];
  for (const p of pos) {
    if (isDir(p)) {
      for (const f of fs.readdirSync(p).sort()) if (SPEC_EXT.test(f)) files.push({ file: path.join(p, f), inFolder: true });
    } else files.push({ file: p, inFolder: false });
  }
  if (!files.length) throw new UsageError('No .json specs found.');
  const out = opts.out ?? 'gallery.html';
  const items = [], skipped = [];
  let failed = 0;
  for (const { file, inFolder } of files) {
    try {
      const { spec: raw, baseDir } = readSpec(file);
      const spec = applyOverrides(raw, opts);
      if (inFolder && !spec.type) {
        skipped.push(file);
        continue;
      }
      const ropts = { readFile: readFileForSpec, baseDir };
      const light = render(spec, ropts);
      const dspec = opts.dark !== false ? darkVariant(spec) : null;
      const dark = dspec ? render(dspec, ropts) : null;
      items.push({ name: path.basename(file).replace(SPEC_EXT, ''), type: light.meta.type, light, dark, spec: raw });
      const noisy = light.warnings.filter((w) => w.level !== 'info');
      if (noisy.length) {
        console.log(`${file}: ${summarize(light.warnings)}`);
        for (const w of noisy) console.log(fmtFinding(w));
      }
    } catch (e) {
      if (inFolder && e instanceof NotASpec) {
        skipped.push(file);
        continue;
      }
      if (!(e instanceof SpecError) && !(e instanceof UsageError)) throw e;
      failed++;
      console.error(`${red('error')} ${file}: ${e.message}${e.hint ? `\n  ${dim('hint:')} ${e.hint}` : ''}`);
    }
  }
  if (skipped.length) console.error(dim(`skipped ${plural(skipped.length, 'file')} that ${skipped.length === 1 ? 'is' : 'are'} not a chart spec: ${skipped.map((f) => path.basename(f)).join(', ')}`));
  if (!items.length) throw new UsageError('Nothing rendered.');
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, galleryHTML(items, { title: opts.title ?? 'Charts', intro: opts.intro ?? '' }));
  console.log(`${green('wrote')} ${out}  ${dim(`${plural(items.length, 'chart')}${failed ? `, ${failed} failed` : ''}`)}`);
  return failed ? 1 : 0;
}

function cmdThemes(argv) {
  const { opts } = parseArgs(argv, { booleans: ['help', 'json'], aliases: { h: 'help' } });
  if (opts.help) return console.log(USAGE.themes), 0;
  const info = {
    paper: 'warm off-white, the default; reads like print',
    white: 'pure white, for slides and documents with white pages',
    dark: 'designed dark version (its own palette, not an inverted light theme)',
    auto: 'paper, plus the dark version in HTML output (follows the reader\'s system setting)',
  };
  if (opts.json) return console.log(JSON.stringify({ themes: [...THEMES, 'auto'], sizes: SIZES }, null, 2)), 0;
  console.log('Themes ("theme": "<name>" or { "base": "white", "accent": "#0a7cff", "font": "IBM Plex Sans" })\n');
  for (const t of [...THEMES, 'auto']) console.log(`  ${bold(t.padEnd(7))} ${info[t] ?? ''}`);
  console.log('\nSizes ("size": "<preset>" or { "width": 720, "height": 480 }; height is automatic when empty)\n');
  for (const [k, v] of Object.entries(SIZES)) console.log(`  ${bold(k.padEnd(10))} ${v.width}${v.height ? `×${v.height}` : ' wide'}`);
  return 0;
}

// ---- main -------------------------------------------------------------------------------------

const COMMANDS = { render: cmdRender, check: cmdCheck, lint: cmdCheck, inspect: cmdInspect, types: cmdTypes, example: cmdExample, palette: cmdPalette, gallery: cmdGallery, themes: cmdThemes };

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '-h' || cmd === '--help') return console.log(USAGE.main), cmd ? 0 : 2;
  if (cmd === '-v' || cmd === '--version' || cmd === 'version') return console.log(VERSION), 0;
  if (cmd === 'help') {
    const topic = rest[0] === 'lint' ? 'check' : rest[0];
    console.log(USAGE[topic] ?? USAGE.main);
    return 0;
  }
  const fn = COMMANDS[cmd];
  if (!fn) {
    // "chart-taste chart.json" is a common shorthand for render
    if (SPEC_EXT.test(cmd) || cmd === '-') return cmdRender(argv);
    throw new UsageError(`Unknown command "${cmd}".`);
  }
  return fn(rest);
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code ?? 0;
  },
  (e) => {
    if (e instanceof UsageError) {
      console.error(`${red('error')} ${e.message}\n${dim('Run "chart-taste help" for usage.')}`);
      process.exitCode = 2;
    } else if (e instanceof SpecError) {
      console.error(`${red('error')} ${e.message}`);
      if (e.hint) console.error(`  ${dim('hint:')} ${e.hint}`);
      process.exitCode = 1;
    } else {
      console.error(`${red('error')} ${e.message}`);
      if (process.env.CHART_TASTE_DEBUG) console.error(e.stack);
      else console.error(dim('Set CHART_TASTE_DEBUG=1 for the stack trace. Please report it: https://github.com/yulmucoffee/chart-taste/issues'));
      process.exitCode = 70;
    }
  },
);
