// Only the printed copy is quantized. The trainer keeps the original MIDI times.
import { noteName } from './utils.js';
import { barTime } from './score.js';

const ticks = beats => Math.round(beats * 8);
const values = [[32,'whole'], [24,'half'], [16,'half'], [12,'quarter'], [8,'quarter'],
  [6,'eighth'], [4,'eighth'], [3,'16th'], [2,'16th'], [1,'32nd']];

function pitch(midi, flats) {
  const [step, accidental] = noteName(midi, 'en', false, flats);
  const alter = accidental ? '<alter>' + (flats ? -1 : 1) + '</alter>' : '';
  return `<pitch><step>${step}</step>${alter}<octave>${Math.floor(midi / 12) - 1}</octave></pitch>`;
}

// Merge matching intervals into chords, put independent overlapping lines in separate voices.
function voices(events) {
  const lines = [[]];
  for (const event of events) {
    const chord = lines.find(line => line.at(-1)?.start === event.start && line.at(-1).end === event.end);
    if (chord) { chord.at(-1).notes.push(event); continue; }
    let line = lines.find(line => !line.length || line.at(-1).end <= event.start);
    if (!line) lines.push(line = []);
    line.push({ start: event.start, end: event.end, notes: [event] });
  }
  return lines;
}

function writeVoice(line, start, end, voice, staff, flats) {
  let xml = '', t = start;
  function span(to, notes) {
    while (t < to) {
      const [length, type] = values.find(([d]) =>
        d <= to - t && (notes || (t-start) % Math.min(8,d) === 0 || d === 1));
      const dot = [3,6,12,24].includes(length) ? '<dot/>' : '';
      for (const [i, n] of (notes || [null]).entries()) {
        const ties = [];
        if (n && n.from < t) ties.push('stop');
        if (n && n.to > t + length) ties.push('start');
        const marks = tag => ties.map(x => `<${tag} type="${x}"/>`).join('');
        xml += '<note>' + (i ? '<chord/>' : '') + (n ? pitch(n.midi, flats) : '<rest/>') +
          `<duration>${length}</duration>` + marks('tie') +
          `<voice>${voice}</voice><type>${type}</type>${dot}<staff>${staff}</staff>` +
          (ties.length ? '<notations>' + marks('tied') + '</notations>' : '') + '</note>';
      }
      t += length;
    }
  }
  for (const group of line) {
    span(group.start);
    span(group.end, group.notes);
  }
  span(end);
  return xml;
}

export function toMusicXML(song) {
  if (song.measures > 2000 || ticks(song.mlen) < 1 || song.mlen > 64) throw Error('Слишком большая партитура');
  const [beats, unit] = song.time;
  const bars = [];
  for (let k = song.pickup ? 0 : 1; k <= song.measures; k++) {
    const start = k ? ticks(barTime(song, k)) : 0, end = ticks(barTime(song, k + 1));
    bars.push({ k, start, end, R: [], L: [] });
  }
  let first = 0;
  for (const n of song.notes) {
    const from = ticks(n.t), to = Math.max(from + 1, ticks(n.t + n.d));
    while (bars[first]?.end <= from) first++;
    for (let j = first; j < bars.length && bars[j].start < to; j++) {
      const bar = bars[j], end = Math.min(bar.end, to);
      let start = Math.max(bar.start, from);
      for (const stop of [...(n.splits || []).map(ticks), end]) {
        if (stop <= start || stop > end) continue;
        bar[n.hand].push({ midi: n.midi, from, to, start, end: stop });
        start = stop;
      }
    }
  }
  let xml = '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">';
  for (const bar of bars) {
    const { k, start, end } = bar;
    xml += `<measure number="${k}"${k ? '' : ' implicit="yes"'}>`;
    if (bar === bars[0]) xml += `<attributes><divisions>8</divisions><key><fifths>${song.fifths}</fifths></key>
      <time><beats>${beats}</beats><beat-type>${unit}</beat-type></time><staves>2</staves>
      <clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
    let voice = 0;
    for (const hand of ['R', 'L']) {
      for (const line of voices(bar[hand].sort((a,b) => a.start - b.start))) {
        if (voice) xml += `<backup><duration>${end - start}</duration></backup>`;
        xml += writeVoice(line, start, end, ++voice, hand === 'R' ? 1 : 2, song.flats);
      }
    }
    xml += '</measure>';
  }
  return xml + '</part></score-partwise>';
}
