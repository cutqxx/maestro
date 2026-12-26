import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSong } from '../js/score.js';
import { toMusicXML } from '../js/notation.js';
import { loadSongs, SONGS } from '../js/library.js';
import { sticker } from '../js/art.js';
import { BUILTIN_SONGS } from '../js/songs.js';
import { parseMidiFile } from '../js/imports.js';

test('printed ties preserve one attack per note, including inside a bar', () => {
  const song = buildSong({right:'C4/4~ C4/2~ C4/4~ | C4/4'});
  assert.equal(song.notes.length, 1);
  assert.equal(song.notes[0].d, 5);
  const xml = toMusicXML(song);
  assert.equal(xml.match(/<tie type="start"/g).length, 3);
  assert.equal(xml.match(/<tie type="stop"/g).length, 3);
});

test('each staff and voice fills its bar, including the pickup', () => {
  for (const def of BUILTIN_SONGS) {
    const s = { ...buildSong(def), builtin: true, print: def.print };
    assert.deepEqual(s.errors, []);
    const bars = [...toMusicXML(s).matchAll(/<measure number="(\d+)"[^>]*>([\s\S]*?)<\/measure>/g)];
    assert.equal(bars.length, s.measures + Number(!!s.pickup));
    for (const [, k, bar] of bars) {
      const voices = bar.split(/<backup>.*?<\/backup>/);
      assert.equal(voices.length, 2);
      for (const voice of voices) {
        // Additional pitches of a chord do not advance the MusicXML cursor.
        const attacks = voice.replace(/<note><chord\/>.*?<\/note>/g, '');
        const duration = [...attacks.matchAll(/<duration>(\d+)/g)].reduce((sum,m) => sum + Number(m[1]),0);
        assert.equal(duration, (+k ? s.mlen : s.pickup)*8);
      }
    }
  }
});

test('MIDI flats, chord grouping and independent durations', () => {
  const midi = new Uint8Array([
    77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,0,34,
    0,255,89,2,252,0, 0,144,61,64,0,144,65,64,0,144,68,64,
    48,128,65,0,48,128,61,0,0,128,68,0,0,255,47,0
  ]);
  const song = buildSong(parseMidiFile(midi.buffer));
  const xml = toMusicXML(song);
  assert.match(xml, /<fifths>-4<\/fifths>/);
  assert.match(xml, /<alter>-1<\/alter>/);
  assert.match(xml, /<chord\/>/);
  assert.equal(xml.match(/<backup>/g).length, 2);
});

test('printing a loose MIDI performance leaves the actual times intact', () => {
  const s = buildSong({notes:[[60,0.03,0.484,'R'],[62,0.517,0.35,'R']]});
  const before = structuredClone(s.notes);
  toMusicXML(s);
  assert.deepEqual(s.notes,before);
});

test('practice library matches the two-hand arrangements', () => {
  loadSongs();
  const builtins = SONGS.filter(s => s.builtin);
  const expected = [
    ['Bad Habit', 25], ['Jingle Bells', 16], ['We Wish You a Merry Christmas', 16],
    ['Brass Fanfare', 12], ['Ode to Joy', 16]
  ];
  assert.deepEqual(builtins.map(s => [s.title, s.measures]), expected);
  for (const song of builtins) {
    assert.ok(song.hasL && song.hasR);
    assert.match(sticker(song), /<path/);
  }
  const [, bells, wish, brass, ode] = builtins;
  const pitches = (s, time, hand) => s.notes.filter(n => n.t === time && n.hand === hand).map(n => n.midi);
  assert.equal(toMusicXML(bells).match(/<harmony>/g).length, 10);
  assert.equal(wish.pickup, 1);
  assert.deepEqual(pitches(wish, 0, 'L'), []);
  assert.equal(toMusicXML(wish).match(/<lyric>/g).length, wish.notes.filter(n => n.hand === 'R').length);
  assert.deepEqual(pitches(brass, 5, 'L'), [53, 55]);
  assert.deepEqual(pitches(brass, 40, 'R'), [60, 67]);
  assert.deepEqual(pitches(ode, 46, 'R'), []);
  assert.deepEqual(pitches(ode, 46, 'L'), [55]);
  assert.deepEqual(pitches(ode, 62, 'L'), [48, 52, 55]);
});
