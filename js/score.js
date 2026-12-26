import { clamp, parsePitch } from './utils.js';

/* ===================== разбор текстового формата ===================== */
function parseVoice(str, hand, out, errors) {
  let t = 0, lastDur = 1;
  const ties = new Map();
  const tokens = String(str).replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
  for (const tok of tokens) {
    const m = /^([^\/*~]+)(?:\/(\d+)(\.*)|\*([\d.]+))?(~)?$/.exec(tok);
    if (!m) { errors.push(`${hand === 'L' ? 'Левая' : 'Правая'}: не понял «${tok}»`); continue; }
    let dur = lastDur;
    if (m[2]) {
      dur = 4 / parseInt(m[2], 10);
      let add = dur / 2;
      for (let i = 0; i < m[3].length; i++) { dur += add; add /= 2; }
    } else if (m[4]) dur = parseFloat(m[4]);
    lastDur = dur;
    const head = m[1];
    if (head === 'r' || head === 'R' || head === '-') { t += dur; continue; }
    const pitches = head.split('+').map(parsePitch);
    if (pitches.some(p => p == null)) { errors.push(`${hand === 'L' ? 'Левая' : 'Правая'}: неизвестная нота «${tok}»`); t += dur; continue; }
    for (const p of pitches) {
      const open = ties.get(p);
      if (open) { (open.splits ??= []).push(t); open.d += dur; if (!m[5]) ties.delete(p); continue; }
      const n = { midi: p, t, d: dur, hand };
      out.push(n);
      if (m[5]) ties.set(p, n);
    }
    t += dur;
  }
  return t;
}

function buildSong(def) {
  const time = Array.isArray(def.time) ? def.time.map(Number) : String(def.time || '4/4').split('/').map(Number);
  if (!(time[0] > 0 && time[1] > 0)) time.splice(0, 2, 4, 4);
  const notes = [], errors = [];
  if (Array.isArray(def.notes)) {
    for (const n of def.notes) {
      const [midi, t, d, hand] = Array.isArray(n) ? n : [n.midi, n.t, n.d, n.hand];
      if (midi >= 0 && midi <= 127 && t >= 0 && d > 0) notes.push({ midi, t, d, hand: hand === 'L' ? 'L' : 'R' });
    }
  } else {
    if (def.right) parseVoice(def.right, 'R', notes, errors);
    if (def.left) parseVoice(def.left, 'L', notes, errors);
  }
  if (!notes.length) errors.push('В песне нет ни одной ноты');
  notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  notes.forEach((n, i) => { n.id = i; n.state = null; });
  const mlen = time[0] * 4 / time[1];
  const pickup = +def.pickup || 0;
  const noteEnd = notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
  const measures = Math.max(1, Math.ceil((noteEnd - pickup) / mlen - 1e-6));
  let min = 127, max = 0;
  for (const n of notes) { min = Math.min(min, n.midi); max = Math.max(max, n.midi); }
  return {
    hasOriginal: !!def.hasOriginal, fifths: clamp(Math.trunc(+def.fifths || 0), -7, 7),
    id: def.id, title: def.title || 'Без названия', composer: def.composer || '',
    bpm: +def.bpm || 80, time, mlen, pickup, notes, measures,
    end: pickup + measures * mlen, min, max,
    hasL: notes.some(n => n.hand === 'L'), hasR: notes.some(n => n.hand === 'R'),
    flats: def.flats != null ? !!def.flats : /[A-G](b|♭)-?\d/.test((def.right || '') + ' ' + (def.left || '')),
    builtin: !!def.builtin, errors
  };
}
const barTime = (s, k) => s.pickup + (k - 1) * s.mlen;
const measureAt = (s, t) => t < s.pickup - 1e-6 ? 0 : clamp(Math.floor((t - s.pickup) / s.mlen + 1e-6) + 1, 1, s.measures);
const isBarStart = (s, t) => { const x = (t - s.pickup) / s.mlen; return Math.abs(x - Math.round(x)) < 1e-4; };

export { buildSong, barTime, measureAt, isBarStart };
