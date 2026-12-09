// Spec parsing that forgives what people and agents commonly type: comments and trailing commas.
// Strict JSON is tried first; the lenient pass only runs when that fails.
import { SpecError } from './data.mjs';

function stripLoose(text) {
  let out = '';
  let i = 0;
  const n = text.length;
  const lastSignificant = () => {
    for (let k = out.length - 1; k >= 0; k--) if (!/\s/.test(out[k])) return out[k];
    return '';
  };
  while (i < n) {
    const c = text[i];
    if (c === '"' || c === "'") {
      // copy a string literal (single quotes become double quotes)
      let j = i + 1, body = '';
      while (j < n && text[j] !== c) {
        if (text[j] === '\\') {
          const nx = text[j + 1] ?? '';
          body += c === "'" && nx === "'" ? "'" : '\\' + nx;
          j += 2;
          continue;
        }
        body += c === "'" && text[j] === '"' ? '\\"' : text[j];
        j++;
      }
      out += '"' + body + '"';
      i = j + 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      while (i < n && text[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (c === '}' || c === ']') {
      // drop a trailing comma
      const trimmed = out.replace(/\s+$/, '');
      if (trimmed.endsWith(',')) out = trimmed.slice(0, -1);
      out += c;
      i++;
      continue;
    }
    if (/[A-Za-z_$]/.test(c) && (lastSignificant() === '{' || lastSignificant() === ',')) {
      // an unquoted key: { type: "line" }
      const m = /^[A-Za-z_$][\w$-]*(?=\s*:)/.exec(text.slice(i));
      if (m) {
        out += JSON.stringify(m[0]);
        i += m[0].length;
        continue;
      }
    }
    out += c;
    i++;
  }
  return out;
}

function position(text, err) {
  const m = /position (\d+)/.exec(err.message) || /at (\d+)/.exec(err.message);
  const lc = /line (\d+) column (\d+)/.exec(err.message);
  if (lc) return { line: +lc[1], column: +lc[2] };
  if (!m) return null;
  const pos = +m[1];
  const before = text.slice(0, pos).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

// Returns { spec, lenient } or throws a SpecError that points at the line.
export function parseSpecText(text, { file = 'spec' } = {}) {
  const src = String(text).replace(/^﻿/, '');
  try {
    return { spec: JSON.parse(src), lenient: false };
  } catch (strictErr) {
    try {
      return { spec: JSON.parse(stripLoose(src)), lenient: true };
    } catch {
      const p = position(src, strictErr);
      const pos = /position (\d+)/.exec(strictErr.message);
      if ((pos && +pos[1] >= src.trimEnd().length) || /end of (JSON|data) input/i.test(strictErr.message)) {
        throw new SpecError(`${file} is not valid JSON: it ends before it is complete.`, 'A closing } or ] (or a quote) is missing at the end.');
      }
      const line = p ? src.split('\n')[p.line - 1] : null;
      const where = p ? ` at line ${p.line}, column ${p.column}` : '';
      const detail = strictErr.message.replace(/^(Unexpected|Expected)/, (m) => m.toLowerCase()).replace(/ in JSON at position \d+.*$/, '');
      throw new SpecError(`${file} is not valid JSON${where}: ${detail}.`, line != null ? `${p.line} | ${line.trim().slice(0, 120)}` : 'Check for a missing comma or quote.');
    }
  }
}
