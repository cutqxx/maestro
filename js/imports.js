import { STEP } from './utils.js';

/* ===================== импорт MIDI ===================== */
function parseMidiFile(buf) {
  const dv = new DataView(buf); let p = 0;
  const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(dv.getUint8(p + i)); p += n; return s; };
  const u32 = () => { const v = dv.getUint32(p); p += 4; return v; };
  const u16 = () => { const v = dv.getUint16(p); p += 2; return v; };
  if (str(4) !== 'MThd') throw new Error('Это не MIDI-файл');
  const hlen = u32(); u16(); const ntr = u16(); const div = u16(); p = 8 + hlen;
  if (div & 0x8000) throw new Error('Этот MIDI-файл использует SMPTE-тайминг — не поддерживается');
  let fifths = 0, tempo = null, ts = null, name = '';
  const tracks = [];
  for (let ti = 0; ti < ntr && p + 8 <= buf.byteLength; ti++) {
    const id = str(4); const len = u32(); const end = Math.min(p + len, buf.byteLength);
    if (id !== 'MTrk') { p = end; continue; }
    let tick = 0, run = 0; const open = {}; const notes = [];
    const vlq = () => { let v = 0, b; do { b = dv.getUint8(p++); v = (v << 7) | (b & 0x7f); } while (b & 0x80 && p < end); return v; };
    while (p < end) {
      tick += vlq();
      const b = dv.getUint8(p);
      if (b === 0xFF) {
        p++; const type = dv.getUint8(p++); const l = vlq();
        if (type === 0x59 && l >= 2) fifths = dv.getInt8(p);
        else if (type === 0x51 && tempo == null) tempo = 60000000 / ((dv.getUint8(p) << 16) | (dv.getUint8(p + 1) << 8) | dv.getUint8(p + 2));
        else if (type === 0x58 && !ts) ts = [dv.getUint8(p), 2 ** dv.getUint8(p + 1)];
        else if (type === 0x03 && !name && ti === 0) { let s = ''; for (let i = 0; i < l; i++) s += String.fromCharCode(dv.getUint8(p + i)); name = s.trim(); }
        p += l; continue;
      }
      if (b === 0xF0 || b === 0xF7) { p++; const l = vlq(); p += l; continue; }
      if (b & 0x80) { run = b; p++; }
      const st = run >> 4, ch = run & 15;
      const d1 = dv.getUint8(p++);
      const d2 = (st === 0xC || st === 0xD) ? 0 : dv.getUint8(p++);
      if (ch === 9) continue; // ударные
      const k = ch * 128 + d1;
      if (st === 0x9 && d2 > 0) (open[k] = open[k] || []).push({ tick, vel: d2 });
      else if (st === 0x8 || (st === 0x9 && d2 === 0)) {
        const arr = open[k];
        if (arr && arr.length) { const s = arr.shift(); if (tick > s.tick) notes.push({ midi: d1, t: s.tick, d: tick - s.tick }); }
      }
    }
    p = end;
    if (notes.length) tracks.push(notes);
  }
  if (!tracks.length) throw new Error('В файле не нашлось нот');
  const avg = tr => tr.reduce((s, n) => s + n.midi, 0) / tr.length;
  const out = [];
  if (tracks.length >= 2) {
    const top = tracks.slice().sort((a, b) => b.length - a.length).slice(0, 2).sort((a, b) => avg(b) - avg(a));
    top[0].forEach(n => out.push([n.midi, n.t, n.d, 'R']));
    top[1].forEach(n => out.push([n.midi, n.t, n.d, 'L']));
  } else {
    tracks[0].forEach(n => out.push([n.midi, n.t, n.d, n.midi < 60 ? 'L' : 'R']));
  }
  const q = v => Math.round(v / div * 96) / 96;
  return {
    fifths, flats: fifths < 0, title: name || 'MIDI-файл', composer: '', bpm: Math.round(tempo || 100),
    time: ts ? ts.join('/') : '4/4', pickup: 0,
    notes: out.map(([m, t, d, h]) => [m, q(t), Math.max(1 / 96, q(d)), h])
  };
}

/* ===================== импорт MusicXML ===================== */
async function unzipMusicXML(buf) {
  const dv = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Повреждённый .mxl');
  const count = dv.getUint16(e + 10, true); let cd = dv.getUint32(e + 16, true);
  const dec = new TextDecoder(); const entries = [];
  for (let i = 0; i < count; i++) {
    const method = dv.getUint16(cd + 10, true), csize = dv.getUint32(cd + 20, true);
    const nlen = dv.getUint16(cd + 28, true), xlen = dv.getUint16(cd + 30, true), clen = dv.getUint16(cd + 32, true);
    const off = dv.getUint32(cd + 42, true);
    entries.push({ name: dec.decode(new Uint8Array(buf, cd + 46, nlen)), method, csize, off });
    cd += 46 + nlen + xlen + clen;
  }
  const read = async en => {
    const start = en.off + 30 + dv.getUint16(en.off + 26, true) + dv.getUint16(en.off + 28, true);
    const data = new Uint8Array(buf, start, en.csize);
    if (en.method === 0) return dec.decode(data);
    if (en.method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('Этот браузер не распаковывает .mxl — экспортируйте несжатый .musicxml');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    throw new Error('Неизвестное сжатие в .mxl');
  };
  let target = null;
  const cont = entries.find(x => x.name === 'META-INF/container.xml');
  if (cont) { const m = /full-path="([^"]+)"/.exec(await read(cont)); if (m) target = entries.find(x => x.name === m[1]); }
  if (!target) target = entries.find(x => /\.(xml|musicxml)$/i.test(x.name) && !x.name.startsWith('META-INF'));
  if (!target) throw new Error('В .mxl не найден файл нот');
  return read(target);
}

function parseMusicXML(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Не удалось прочитать MusicXML');
  const kid = (el, tag) => { for (const c of el.children) if (c.tagName === tag) return c; return null; };
  const kids = (el, tag) => [...el.children].filter(c => c.tagName === tag);
  const txt = (el, tag) => { const c = el && el.getElementsByTagName(tag)[0]; return c ? c.textContent.trim() : ''; };
  const fifths = +txt(doc, 'fifths') || 0;
  const title = txt(doc, 'work-title') || txt(doc, 'movement-title') || 'Без названия';
  let composer = '';
  for (const c of doc.getElementsByTagName('creator')) if (c.getAttribute('type') === 'composer') composer = c.textContent.trim();
  const allParts = [...doc.getElementsByTagName('part')].filter(p => p.parentElement && p.parentElement.tagName === 'score-partwise');
  if (!allParts.length) throw new Error('Поддерживается только MusicXML в формате score-partwise');
  const stavesOf = part => { const s = part.getElementsByTagName('staves')[0]; return s ? +s.textContent : 1; };
  const piano = allParts.find(p => stavesOf(p) >= 2);
  const parts = piano ? [piano] : allParts.slice(0, 2);
  let bpm = null, time = null, pickup = 0;
  const notes = [];
  const unit = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 };
  parts.forEach((part, pi) => {
    const multi = stavesOf(part) >= 2;
    let divisions = 1, mStart = 0;
    const ties = {};
    kids(part, 'measure').forEach((meas, mi) => {
      let cur = 0, maxCur = 0, lastStart = 0;
      for (const el of meas.children) {
        const tag = el.tagName;
        if (tag === 'attributes') {
          const dvs = kid(el, 'divisions'); if (dvs) divisions = +dvs.textContent || 1;
          const tm = kid(el, 'time');
          if (tm && !time) { const b = txt(tm, 'beats'), bt = txt(tm, 'beat-type'); if (b && bt) time = [parseInt(b, 10), parseInt(bt, 10)]; }
        } else if (tag === 'direction' || tag === 'sound') {
          const snd = tag === 'sound' ? el : el.getElementsByTagName('sound')[0];
          if (!bpm && snd && snd.getAttribute('tempo')) bpm = +snd.getAttribute('tempo');
          if (!bpm) { const pm = txt(el, 'per-minute'), bu = txt(el, 'beat-unit'); if (pm && +pm) bpm = +pm * (unit[bu] || 1) * (el.getElementsByTagName('beat-unit-dot').length ? 1.5 : 1); }
        } else if (tag === 'backup') { cur -= (+txt(el, 'duration') || 0) / divisions; }
        else if (tag === 'forward') { cur += (+txt(el, 'duration') || 0) / divisions; maxCur = Math.max(maxCur, cur); }
        else if (tag === 'note') {
          if (kid(el, 'grace')) continue;
          const isChord = !!kid(el, 'chord');
          const durEl = kid(el, 'duration');
          const dur = durEl ? (+durEl.textContent || 0) / divisions : 0;
          const start = isChord ? lastStart : cur;
          if (!isChord) { lastStart = cur; cur += dur; }
          maxCur = Math.max(maxCur, cur);
          if (kid(el, 'rest')) continue;
          const pitch = kid(el, 'pitch'); if (!pitch || dur <= 0) continue;
          const midi = (parseInt(txt(pitch, 'octave'), 10) + 1) * 12 + STEP[txt(pitch, 'step')] + Math.round(+txt(pitch, 'alter') || 0);
          const stEl = kid(el, 'staff'); const staff = stEl ? +stEl.textContent : 1;
          const hand = multi ? (staff >= 2 ? 'L' : 'R') : (parts.length > 1 ? (pi === 0 ? 'R' : 'L') : 'R');
          const tieTypes = kids(el, 'tie').map(x => x.getAttribute('type'));
          const key = hand + midi;
          if (tieTypes.includes('stop') && ties[key]) { ties[key].d += dur; if (!tieTypes.includes('start')) delete ties[key]; continue; }
          const n = [midi, mStart + start, dur, hand];
          notes.push(n);
          if (tieTypes.includes('start')) ties[key] = { get d() { return n[2]; }, set d(v) { n[2] = v; } };
        }
      }
      const nominal = time ? time[0] * 4 / time[1] : 4;
      if (mi === 0 && pi === 0 && maxCur > 0 && (meas.getAttribute('implicit') === 'yes' || maxCur < nominal - 1e-6)) pickup = maxCur;
      mStart += maxCur > 1e-6 ? maxCur : nominal;
    });
  });
  if (!notes.length) throw new Error('В файле не нашлось нот');
  const q = v => Math.round(v * 96) / 96;
  return {
    title, composer, fifths, flats: fifths < 0, bpm: Math.round(bpm || 90), time: (time || [4, 4]).join('/'), pickup: q(pickup),
    notes: notes.map(([m, t, d, h]) => [m, q(t), Math.max(1 / 96, q(d)), h])
  };
}

export { parseMidiFile, unzipMusicXML, parseMusicXML };
