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
    id: 'jingle-bells', title: 'Jingle Bells', composer: 'J. S. Pierpont · арр. Peter Edvinsson', bpm: 100, time: '4/4',
    print: {
      commonTime: true,
      harmony: { 1:'C', 5:'F', 6:'C', 7:'D7', 8:'G7', 9:'C', 13:'F', 14:'C', 15:'G7', 16:'C' }
    },
    right: `E4/4 E4 E4/2 | E4/4 E4 E4/2 | E4/4 G4 C4 D4 | E4/1 |
            F4/4 F4 F4 F4 | F4 E4 E4 E4 | E4 D4 D4 E4 | D4/2 G4 |
            E4/4 E4 E4/2 | E4/4 E4 E4/2 | E4/4 G4 C4 D4 | E4/1 |
            F4/4 F4 F4 F4 | F4 E4 E4 E4 | G4 G4 F4 D4 | C4/1`,
    left:  `C3/1 | C3 | C3 | C3 | F3 | C3 | D3 | G3 |
            C3 | C3 | C3 | C3 | F3 | C3 | G3 | C3`
  },
  {
    id: 'we-wish-you-a-merry-christmas', title: 'We Wish You a Merry Christmas',
    composer: 'Народная · арр. Christopher Pennington', bpm: 96, time: '3/4', pickup: 1, fifths: -1,
    // Syllables by measure, starting with the pickup.
    print: {
      lyrics: ['We', 'wish you a mer- ry', 'Christ- mas, we', 'wish you a mer- ry', 'Christ- mas, we',
        'wish you a mer- ry', 'Christ- mas, and a', 'hap- py new', 'year! Glad', 'tid- ings we',
        'bring, to', 'you and your', 'kin, we', 'wish you a mer- ry', 'Christ- mas, and a',
        'hap- py new', 'year!']
    },
    right: `C4/4 |
            F4/4 F4/8 G4 F4 E4 | D4/4 D4 D4 | G4/4 G4/8 A4 G4 F4 | E4/4 C4 C4 |
            A4/4 A4/8 Bb4 A4 G4 | F4/4 D4 C4/8 C4 | D4/4 G4 E4 | F4/2 C4/4 | F4/4 F4 F4 |
            E4/2 E4/4 | F4/4 E4 D4 | C4/2 G4/4 | A4/4 G4/8 G4 F4 F4 | C5/4 C4 C4/8 C4 |
            D4/4 G4 E4 | F4/2 r/4`,
    left:  `r/4 |
            F3/2. | Bb3 | G3 | C3 |
            G3/2. | D3 | Bb3/2 C3/4 | F3/2. | F3 |
            C3/2. | G3 | C3 | F3 | C3 |
            Bb3/2 C3/4 | F3/2.`
  },
  {
    id: 'brass-fanfare', title: 'Brass Fanfare', composer: 'Phillip Keveren', bpm: 110, time: '4/4',
    print: {
      dynamics: { 1:'f', 5:'mf', 9:'f', 11:'ff' },
      wedges: { 5:'crescendo', 8:'stop', 10:'crescendo', 11:'stop' },
      staccato: { L:[2, 4], R:[9, 10] }
    },
    right: `C4/4 D4 E4 F4 | G4/1 | C4/4 D4 E4 F4 | G4/1 |
            r/1 | r/1 | E4/4 C4 E4 C4 | D4/1 |
            C4/4 C4+D4 C4+E4 C4+F4 | C4 C4+D4 C4+E4 C4+F4 | C4+G4/2 r/2 | C4+E4/2 r/2`,
    left:  `r/1 | G3/4 F3+G3 E3+G3 D3+G3 | C3+G3/1 | G3/4 F3+G3 E3+G3 D3+G3 |
            C3/2 G3 | F3/4 D3 F3 D3 | G3 E3 G3 E3 | F3/1 |
            G3/1 | G3 | r/2 F3+G3/2 | C3+G3/2 r/2`
  },
  {
    id: 'ode-to-joy-op125', title: 'Ode to Joy', composer: 'Ludwig van Beethoven · Симфония № 9', bpm: 100, time: '4/4',
    right: `E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4 D4 D4/2 |
            E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4/2 |
            D4/4 D4 E4 C4 | D4 E4/8 F4 E4/4 C4 | D4 E4/8 F4 E4/4 D4 | C4 D4 r/2 |
            E4/4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4 C4 C4/2`,
    left:  `C3/1 | G3 | C3 | G3 | C3 | G3 | C3 | G3 |
            G3 | G3 | G3 | r/2 G3/2 | C3/1 | G3 | C3 | G3/2 C3+E3+G3/2`
  }
];

export { BUILTIN_SONGS };
