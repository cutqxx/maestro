/* =====================================================================
   ПЕСНИ
   Формат «right»/«left»: нота + октава + длительность.
     C4 = до первой октавы, C#4 / Db4 — диезы/бемоли.
     /1 целая, /2 половинная, /4 четверть, /8, /16; точка — с точкой (/4.).
     /12 — восьмая триоль, /6 — четвертная триоль.
     Аккорд: C4+E4+G4/2.  Пауза: r/4.  Лига: C4/2~ C4/4.
     Длительность можно не писать — берётся предыдущая.  «|» — тактовая черта (для читаемости).
   ===================================================================== */
const BUILTIN_SONGS = [
  {
    id: 'bad-habit', title: 'Bad Habit', composer: 'Steve Lacy · арр. Jiri van den Assem', bpm: 83, fifths: -4, time: '4/4',
    right: `r/8 Ab5/8 C6 Db6 Eb6 Db6 G4/8 G4/16 Ab4/16~ |
            Ab4/8 Eb4 C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16~ |
            Ab4/8 Eb4 C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16~ |
            Ab4/8 C5/16 Db5 F5/4 C5/8 Db5/16 Eb5 F5/8 Eb5 |
            r/8 Eb5/16 C5 F5/8 r/8 C5/16 Db5 Eb5 C5 F5/8 Eb5~ |
            Eb5/8 C5/16 Db5 F5/4 C5/8 Db5/16 Eb5 F5/8 Eb5 |
            r/4 C5/16 Db5 F5/8 Db5 C5/16 Db5 F5/8 Eb5 |
            r/2. r/8 Ab4/8 |
            Bb4/8 Bb4 Bb4 Bb4/16 Ab4 C5/4 Bb4/16 Ab4 r/8 |
            r/2. r/8 Ab4/8 |
            Bb4/8 Bb4 Bb4 Bb4/16 Ab4 C5/4 Bb4/16 Ab4 r/8 |
            Ab4/8 C5/16 Ab4~ Ab4/8 C5/16 Ab4 C5 Ab4 r/16 Ab4/8 r/16 r/8 |
            Ab4/16 Ab4 C5 r/16 Ab4/16 r/16 C5/16 Ab4 C5 Ab4 r/16 Ab4/16 r/4 |
            F5/8 Ab4 Ab4 F5 F5/16 Ab4 r/16 Ab4/16 r/4 |
            F5/8 Ab4 Ab4 F5 F5/16 Ab4 r/16 Ab4/16 r/8 C5/8 |
            Bb4/8 C5~ C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16~ |
            Ab4/8 Eb4 C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16~ |
            Ab4/8 Ab4 C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16~ |
            Ab4/8 Eb4 C5 Db5 Eb5/4 r/4 |
            r/8 Ab4/8 C5 Db5 Eb5 Db5 G4/8 G4/16 Ab4/16`,
    left:  `r/8 Db4/8~ Db4/2. |
            Ab2/2. C3/4 |
            Db3/2. G2/4 |
            Ab2/2. C3/4 |
            Db3/2. Eb3/4 |
            Ab2/2. C3/4 |
            Db3/2. G2/4 |
            Ab2/2. C3/4 |
            Db3/2. Eb3/4 |
            Db3/8 Db3 Db3 Db3 Db3 Db3 Ab2 Ab2 |
            Bb2/8 r/8 r/2 C3/8 r/8 |
            Db3/8 Db3 Db3 Db3 Db3 Db3 C3 Ab2 |
            Bb2/8 r/8 r/2 C3/4 |
            Db3/2. Ab2/4 |
            Bb2/2. C3/4 |
            Db3/2. Ab2/4 |
            Bb2/2. C3/4 |
            Bb2/8 Ab2 Ab2 Ab2 Ab2 Ab2 C3 C3 |
            Db3/8 Db3 Db3 Db3 Db3 Db3 G2 G2 |
            Ab2/8 Ab2 Ab2 Ab2 Ab2 Ab2 C3 C3 |
            Db3/8 Db3 Db3 Db3 Db3 Db3 G2 G2 |
            Ab2/8 Ab2 Ab2 Ab2 Ab2 Ab2 C3 C3 |
            Db3/8 Db3 Db3 Db3 Db3 Db3 G2 G2 |
            Ab2/8 Ab2 Ab2 Ab2 Ab2 Ab2 C3 C3 |
            Db3/8 r/8 r/4 r/4 G2/8 r/8`
  },
  {
    id: 'c-major-scale', title: 'Гамма до мажор', composer: 'Разминка', bpm: 80, time: '4/4',
    right: `C4/4 D4 E4 F4 | G4 A4 B4 C5 | B4 A4 G4 F4 | E4 D4 C4/2`,
    left:  `C3/4 D3 E3 F3 | G3 A3 B3 C4 | B3 A3 G3 F3 | E3 D3 C3/2`
  },
  {
    id: 'ode-to-joy', title: 'Ода к радости', composer: 'Л. ван Бетховен', bpm: 100, time: '4/4',
    right: `E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4/4. D4/8 D4/2 |
            E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/4. C4/8 C4/2 |
            D4/4 D4 E4 C4 | D4 E4/8 F4 E4/4 C4 | D4 E4/8 F4 E4/4 D4 | C4 D4 G3/2 |
            E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/4. C4/8 C4/2`,
    left:  `C3/1 | G2 | C3 | G2 | C3 | G2 | C3 | G2/2 C3 |
            G2/1 | G2/2 C3 | G2/1 | C3/2 G2 | C3/1 | G2 | C3 | G2/2 C3`
  },
  {
    id: 'fur-elise', title: 'К Элизе (начало)', composer: 'Л. ван Бетховен', bpm: 60, time: '3/8', pickup: 0.5,
    right: `E5/16 D#5 | E5 D#5 E5 B4 D5 C5 | A4/8 r/16 C4 E4 A4 | B4/8 r/16 E4 G#4 B4 | C5/8 r/16 E4 E5 D#5 |
            E5 D#5 E5 B4 D5 C5 | A4/8 r/16 C4 E4 A4 | B4/8 r/16 E4 C5 B4 | A4/4 r/8`,
    left:  `r/8 | r/4. | A2/16 E3 A3 r/16 r/8 | E2/16 E3 G#3 r/16 r/8 | A2/16 E3 A3 r/16 r/8 |
            r/4. | A2/16 E3 A3 r/16 r/8 | E2/16 E3 G#3 r/16 r/8 | A2/16 E3 A3 r/16 r/8`
  }
];

export { BUILTIN_SONGS };
