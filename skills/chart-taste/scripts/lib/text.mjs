// Text measurement without a DOM. Widths are Inter advance widths (em/100) measured in
// Chromium, used as a conservative estimate for the system sans stack (SF Pro, Segoe UI,
// Roboto and Arial all run narrower or equal). CJK and Hangul are estimated at ~1em.

const W400 = [28,29,47,63,64,98,64,30,36,36,50,66,29,46,29,36,63,41,61,62,65,61,62,57,62,62,29,30,66,66,66,51,97,69,65,73,72,60,59,75,74,27,57,67,57,90,75,76,64,76,64,64,65,74,69,99,68,68,63,36,36,36,47,46,32,56,61,57,61,58,37,61,59,24,24,55,24,88,59,60,61,61,38,53,33,59,56,82,55,56,55,43,33,43,66];
const W600 = [25,32,52,64,65,100,66,33,37,37,54,67,32,47,32,38,66,42,62,64,67,63,64,58,64,64,32,33,67,67,67,54,100,73,66,74,72,61,59,75,75,28,58,70,57,92,76,77,65,77,65,65,66,74,73,102,72,71,65,37,38,37,48,47,35,57,62,58,62,59,39,63,61,26,26,57,26,90,61,61,62,62,40,55,35,61,59,84,57,59,57,45,36,45,67];
const W700 = [24,34,55,65,65,102,67,34,38,38,56,68,33,47,33,39,67,43,63,65,68,64,65,58,65,65,33,34,68,68,68,56,102,75,66,74,72,61,59,75,75,28,58,72,57,93,76,77,65,78,66,65,67,73,75,104,74,73,66,38,39,38,49,48,37,58,63,59,63,60,40,63,62,27,27,58,27,91,62,61,63,63,41,56,37,62,60,85,58,60,57,47,37,47,68];
const EXTRA = {'–':50,'—':100,'…':86,'·':29,'•':56,'“':44,'”':44,'‘':26,'’':26,'€':67,'£':61,'¥':55,'₩':95,'°':46,'±':66,'×':66,'÷':66,'→':95,'←':95,'↑':83,'↓':83,'▲':101,'▼':101,'‰':134,'§':55,'©':91,'®':67,'™':61,'¢':57,'µ':59,'¶':60};
const TABULAR_DIGIT = { 400: 63, 600: 66, 700: 67 };

function table(weight) {
  if (weight >= 650) return W700;
  if (weight >= 550) return W600;
  return W400;
}

function charWidth(ch, weight, tabular) {
  const code = ch.codePointAt(0);
  if (tabular && code >= 48 && code <= 57) return TABULAR_DIGIT[weight >= 650 ? 700 : weight >= 550 ? 600 : 400] / 100;
  if (code >= 32 && code < 127) return table(weight)[code - 32] / 100;
  if (EXTRA[ch] != null) return (EXTRA[ch] / 100) * (weight >= 650 ? 1.03 : 1);
  if (code >= 0xac00 && code <= 0xd7a3) return 0.94; // Hangul syllables
  if ((code >= 0x1100 && code <= 0x11ff) || (code >= 0x3130 && code <= 0x318f)) return 0.94; // Jamo
  if ((code >= 0x3000 && code <= 0x30ff) || (code >= 0x3400 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff) || (code >= 0xff00 && code <= 0xff60)) return 1.0;
  if (code >= 0x1f300 && code <= 0x1faff) return 1.2; // emoji
  if (code >= 0x00c0 && code <= 0x024f) return 0.62; // Latin extended
  if (code >= 0x0370 && code <= 0x04ff) return 0.62; // Greek, Cyrillic
  return 0.62;
}

export function measure(text, size, weight = 400, { tabular = false } = {}) {
  let w = 0;
  for (const ch of String(text ?? '')) w += charWidth(ch, weight, tabular);
  return w * size;
}

const isCjk = (ch) => {
  const code = ch.codePointAt(0);
  return (code >= 0x3000 && code <= 0x30ff) || (code >= 0x3400 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff);
};

// Break text into tokens that may wrap: words (keeping trailing spaces) and single CJK ideographs.
function tokens(text) {
  const out = [];
  let cur = '';
  for (const ch of String(text)) {
    if (ch === '\n') {
      if (cur) out.push(cur);
      out.push('\n');
      cur = '';
    } else if (ch === ' ') {
      cur += ch;
      out.push(cur);
      cur = '';
    } else if (isCjk(ch)) {
      if (cur) out.push(cur);
      out.push(ch);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

// Wrap text into lines no wider than maxWidth. Words longer than a line are broken by character.
export function wrap(text, maxWidth, size, weight = 400, maxLines = Infinity) {
  if (text == null || text === '') return [];
  const lines = [];
  let line = '';
  const push = () => {
    lines.push(line.trimEnd());
    line = '';
  };
  for (const tok of tokens(text)) {
    if (tok === '\n') {
      push();
      continue;
    }
    const candidate = line + tok;
    if (measure(candidate.trimEnd(), size, weight) <= maxWidth + 0.01 || line === '') {
      if (line === '' && measure(tok.trimEnd(), size, weight) > maxWidth + 0.01) {
        // hard-break a very long word
        for (const ch of tok) {
          if (measure((line + ch).trimEnd(), size, weight) > maxWidth + 0.01 && line) push();
          line += ch;
        }
      } else line = candidate;
    } else {
      push();
      line = tok;
    }
  }
  if (line.trim() !== '') push();
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = truncate(lines.slice(maxLines - 1).join(' '), maxWidth, size, weight);
    return kept;
  }
  return lines;
}

export function truncate(text, maxWidth, size, weight = 400) {
  const s = String(text ?? '');
  if (measure(s, size, weight) <= maxWidth + 0.01) return s;
  let out = '';
  for (const ch of s) {
    if (measure(out + ch + '…', size, weight) > maxWidth) break;
    out += ch;
  }
  return out.trimEnd() + '…';
}
