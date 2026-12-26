/* ===================== утилиты ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES_EN = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const NAMES_RU = ['До','До♯','Ре','Ре♯','Ми','Фа','Фа♯','Соль','Соль♯','Ля','Ля♯','Си'];
const NAMES_EN_FLAT = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const NAMES_RU_FLAT = ['До','Ре♭','Ре','Ми♭','Ми','Фа','Соль♭','Соль','Ля♭','Ля','Си♭','Си'];
const isBlack = m => [1,3,6,8,10].includes(((m % 12) + 12) % 12);
const COL = { R: '#4fb8f0', L: '#f5a54a', ok: '#5ccf7a', bad: '#ef5a5a', free: '#9aa6c4', miss: '#7a3b3b' };
const WIN_SEC = 0.2;

function noteName(m, mode, withOct, flat) {
  if (mode === 'ru') return (flat ? NAMES_RU_FLAT : NAMES_RU)[m % 12];
  if (mode === 'en') return (flat ? NAMES_EN_FLAT : NAMES_EN)[m % 12] + (withOct ? (Math.floor(m / 12) - 1) : '');
  return '';
}
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
function lowerBound(notes, t) {
  let lo = 0, hi = notes.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (notes[mid].t < t - 1e-6) lo = mid + 1; else hi = mid; }
  return lo;
}
function parsePitch(s) {
  const m = /^([A-Ga-g])(##|bb|#|b|♯|♭)?(-?\d)$/.exec(s);
  if (!m) return null;
  let v = STEP[m[1].toUpperCase()];
  const acc = m[2] || '';
  if (acc === '#' || acc === '♯') v += 1; else if (acc === '##') v += 2;
  else if (acc === 'b' || acc === '♭') v -= 1; else if (acc === 'bb') v -= 2;
  return (parseInt(m[3], 10) + 1) * 12 + v;
}

export { $, $$, clamp, STEP, isBlack, COL, WIN_SEC, noteName, plural, lowerBound, parsePitch };
