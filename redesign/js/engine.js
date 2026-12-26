import { clamp, WIN_SEC, lowerBound } from './utils.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { barTime, measureAt, isBarStart } from './score.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { store, S, progressOf } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { audio } from './audio.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

let ui;
export function connectEngine(services) {
  ({ ui } = services);
}

/* ===================== движок тренировки ===================== */
const engine = {
  song: null, pos: 0, playing: false, countUntil: -Infinity,
  groups: [], gi: 0, autoIdx: 0, judgeIdx: 0, metroNext: 0, active: [],
  stats: { ok: 0, bad: 0, miss: 0 }, pass: { ok: 0, bad: 0, miss: 0 },
  tempo: 1, loop: { on: false, a: 1, b: 4 }, practiceSec: 0, lastBar: -1, wl: null,

  load(song) {
    this.pause();
    this.song = song;
    const pr = progressOf(song.id);
    this.tempo = pr.tempo || 1;
    const b = clamp(pr.loopB || Math.min(4, song.measures), 1, song.measures);
    this.loop = { on: false, a: clamp(pr.loopA || 1, 1, b), b };
    if (!song.hasL && S.hands !== 'R') S.hands = 'R';
    if (!song.hasR && S.hands !== 'L') S.hands = 'L';
    this.resetStats();
    this.seek(0);
  },
  savePrefs() {
    if (!this.song) return;
    const pr = progressOf(this.song.id);
    pr.tempo = this.tempo; pr.loopA = this.loop.a; pr.loopB = this.loop.b;
    store.save();
  },
  saveTime() {
    if (!this.song || this.practiceSec < 1) return;
    const pr = progressOf(this.song.id);
    pr.sec = (pr.sec || 0) + this.practiceSec; this.practiceSec = 0;
    store.save();
  },
  practiced(n) { return S.mode !== 'listen' && (S.hands === 'both' || n.hand === S.hands); },
  bps() { return this.song.bpm * this.tempo / 60; },
  beatLen() { return 4 / this.song.time[1]; },
  rangeStart() { return this.loop.on ? (this.loop.a <= 1 ? 0 : barTime(this.song, this.loop.a)) : 0; },
  rangeEnd() { return this.loop.on ? barTime(this.song, this.loop.b + 1) : this.song.end; },
  resetStats() { this.stats = { ok: 0, bad: 0, miss: 0 }; this.pass = { ok: 0, bad: 0, miss: 0 }; ui.updateHud(); },
  count(kind) { this.stats[kind]++; this.pass[kind]++; ui.updateHud(); },

  buildGroups() {
    const a = this.rangeStart(), b = this.rangeEnd(), gs = [];
    for (const n of this.song.notes) {
      if (!this.practiced(n) || n.t < a - 1e-6 || n.t >= b - 1e-6) continue;
      const last = gs[gs.length - 1];
      if (last && Math.abs(last.t - n.t) < 0.03) { last.notes.push(n); last.need.add(n.midi); }
      else gs.push({ t: n.t, notes: [n], need: new Set([n.midi]), got: new Set() });
    }
    this.groups = gs;
  },
  seek(p) {
    const s = this.song; if (!s) return;
    audio.allAuto(); this.active = [];
    this.pos = p; this.countUntil = -Infinity;
    for (const n of s.notes) if (n.t >= p - 1e-6) n.state = null;
    this.buildGroups();
    this.gi = this.groups.findIndex(g => g.t >= p - 1e-6);
    if (this.gi < 0) this.gi = this.groups.length;
    this.autoIdx = lowerBound(s.notes, p); this.judgeIdx = this.autoIdx;
    const bl = this.beatLen();
    this.metroNext = s.pickup + Math.ceil((p - s.pickup) / bl - 1e-6) * bl;
    this.lastBar = -1;
    ui.updateHud();
  },
  restart() { const was = this.playing; this.pause(); this.resetStats(); this.seek(this.rangeStart()); if (was) this.play(); },
  play() {
    const s = this.song; if (!s || this.playing) return;
    audio.ensure();
    if (this.pos >= this.rangeEnd() - 1e-6 || this.pos < this.rangeStart() - 1e-6) { this.resetStats(); this.seek(this.rangeStart()); }
    if (S.mode === 'tempo' && S.countIn) {
      this.countUntil = this.pos;
      this.pos -= s.mlen;
      this.metroNext = this.pos;
    }
    this.playing = true;
    if ('wakeLock' in navigator && !this.wl) navigator.wakeLock.request('screen').then(l => { this.wl = l; l.addEventListener('release', () => { this.wl = null; }); }).catch(() => {});
    ui.updatePlay();
  },
  pause() {
    if (!this.playing) { ui.updatePlay(); return; }
    this.playing = false;
    audio.allAuto(); this.active = [];
    if (this.pos < this.countUntil) this.seek(this.countUntil);
    this.countUntil = -Infinity;
    this.saveTime();
    ui.updatePlay();
  },
  toggle() { this.playing ? this.pause() : this.play(); },

  tick(dt) {
    const s = this.song; if (!s || !this.playing) return;
    dt = Math.min(dt, 0.1);
    this.practiceSec += dt;
    const bps = this.bps();
    let next = this.pos + dt * bps;
    let limit = Infinity;
    if (S.mode === 'wait' && this.gi < this.groups.length) {
      const g = this.groups[this.gi];
      if (next >= g.t) next = Math.max(this.pos, g.t);
      limit = g.t - 1e-6;
    }
    const rEnd = this.rangeEnd();
    // автоаккомпанемент / прослушивание
    while (this.autoIdx < s.notes.length) {
      const n = s.notes[this.autoIdx];
      if (n.t > next + 1e-9 || n.t > limit || n.t >= rEnd - 1e-6) break;
      this.autoIdx++;
      if (!this.practiced(n) && (S.mode === 'listen' || S.otherHand)) { audio.noteOn(n.midi, 0.6, 'a' + n.id); this.active.push(n); }
    }
    if (this.active.length) this.active = this.active.filter(n => {
      if (next >= n.t + n.d - 0.02) { audio.noteOff('a' + n.id); return false; }
      return true;
    });
    // метроном и отсчёт
    const bl = this.beatLen();
    while (this.metroNext <= next + 1e-9) {
      const t = this.metroNext;
      if (t < this.countUntil - 1e-6 || (S.metronome && S.mode !== 'wait')) audio.click(isBarStart(s, t) || t < this.countUntil - 1e-6 && Math.abs(t - (this.countUntil - s.mlen)) < 1e-6);
      this.metroNext += bl;
    }
    // пропуски в режиме «В темпе»
    if (S.mode === 'tempo') {
      const jp = next - S.latency / 1000 * bps, win = WIN_SEC * bps;
      while (this.judgeIdx < s.notes.length) {
        const n = s.notes[this.judgeIdx];
        if (n.t + win > jp) break;
        this.judgeIdx++;
        if (this.practiced(n) && !n.state && n.t >= this.rangeStart() - 1e-6 && n.t < rEnd - 1e-6) { n.state = 'miss'; this.count('miss'); }
      }
    }
    this.pos = next;
    const bar = measureAt(s, Math.max(0, this.pos));
    if (bar !== this.lastBar) { this.lastBar = bar; ui.updateHud(); }
    if (this.pos >= rEnd - 1e-9) {
      if (S.mode === 'tempo') for (const n of s.notes) if (this.practiced(n) && !n.state && n.t >= this.rangeStart() - 1e-6 && n.t < rEnd - 1e-6) { n.state = 'miss'; this.count('miss'); }
      if (this.loop.on) this.loopPass(); else this.finish();
    }
  },
  loopPass() {
    const p = this.pass, tot = p.ok + p.bad + p.miss, acc = tot ? p.ok / tot : 1;
    let msg = S.mode === 'listen' ? 'Ещё раз' : `Проход: ${Math.round(acc * 100)}%`;
    if (S.autoSpeed && S.mode !== 'listen' && tot > 0 && acc >= 0.95 && this.tempo < 1 - 1e-6) {
      this.tempo = Math.min(1, Math.round((this.tempo + 0.05) * 100) / 100);
      msg += ` · темп ${Math.round(this.tempo * 100)}%`;
      this.savePrefs(); ui.updateTempo();
    }
    ui.toast(msg);
    this.pass = { ok: 0, bad: 0, miss: 0 };
    this.seek(this.rangeStart());
  },
  finish() {
    this.playing = false;
    audio.allAuto(); this.active = [];
    this.saveTime();
    ui.updatePlay();
    const st = this.stats, tot = st.ok + st.bad + st.miss;
    const acc = tot && S.mode !== 'listen' ? st.ok / tot : null;
    const pr = progressOf(this.song.id);
    pr.plays = (pr.plays || 0) + 1; pr.last = Date.now();
    let record = false;
    if (acc != null) {
      pr.best = pr.best || {};
      const prev = pr.best[S.mode];
      const score = { acc, tempo: this.tempo, hands: S.hands };
      const rank = x => x.acc * 0.7 + Math.min(1, x.tempo) * 0.2 + (x.hands === 'both' ? 0.1 : 0);
      if (!prev || rank(score) > rank(prev)) { pr.best[S.mode] = score; record = !!prev; }
    }
    store.save();
    ui.showResults(acc, st, record);
  },

  onUserNote(m) {
    const s = this.song;
    if (!s || !ui.inPlayer() || S.mode === 'listen') return 'free';
    // ноты второй руки рядом с текущим местом не считаем ошибкой
    const otherHand = () => {
      const i0 = lowerBound(s.notes, this.pos - 1);
      for (let i = i0; i < s.notes.length && s.notes[i].t <= this.pos + 1; i++) { const n = s.notes[i]; if (n.midi === m && !this.practiced(n)) return true; }
      return false;
    };
    if (S.mode === 'wait') {
      const g = this.groups[this.gi];
      if (!g) return 'free';
      if (g.need.has(m)) {
        if (!g.got.has(m)) {
          g.got.add(m);
          for (const n of g.notes) if (n.midi === m) n.state = 'hit';
          this.count('ok');
          if (g.got.size >= g.need.size) this.gi++;
        }
        if (!this.playing) this.play();
        return 'ok';
      }
      if (!this.playing || otherHand()) return 'free';
      this.count('bad'); return 'bad';
    }
    if (!this.playing || this.pos < this.countUntil - WIN_SEC * this.bps()) return 'free';
    const bps = this.bps(), jp = this.pos - S.latency / 1000 * bps, win = WIN_SEC * bps;
    let best = null, bd = Infinity;
    for (let i = this.judgeIdx; i < s.notes.length; i++) {
      const n = s.notes[i];
      if (n.t > jp + win) break;
      if (n.midi !== m || n.state || !this.practiced(n)) continue;
      const d = Math.abs(n.t - jp);
      if (d <= win && d < bd) { bd = d; best = n; }
    }
    if (best) { best.state = 'hit'; this.count('ok'); return 'ok'; }
    if (otherHand()) return 'free';
    this.count('bad'); return 'bad';
  }
};

export { engine };
