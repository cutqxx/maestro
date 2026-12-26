import { clamp } from './utils.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { S } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

let midi, engine, ui;
export function connectAudio(services) {
  ({ midi, engine, ui } = services);
}

/* ===================== звук ===================== */
const audio = {
  ctx: null, master: null, voices: new Map(), mvoices: new Map(),
  // Куда идёт звук приложения: MIDI-выход (в пианино) или динамик iPad
  outPort() {
    if (S.soundOut === 'ipad' || !midi.outputs.length) return null;
    const chosen = midi.outputs.find(o => o.id === S.midiOutput);
    if (chosen) return chosen;
    return midi.autoOut();
  },
  sendErr: false,
  midiSend(port, data) {
    try { port.send(data); }
    catch (e) {
      if (!this.sendErr) { this.sendErr = true; ui.toast('MIDI-выход не принимает ноты: ' + (e && e.message || e)); setTimeout(() => { this.sendErr = false; }, 5000); }
    }
  },
  midiOff(key) {
    const v = this.mvoices.get(key); if (!v) return;
    this.mvoices.delete(key);
    this.midiSend(v.port, [0x80 | v.ch, v.midi, 0]);
  },
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = S.volume;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  setVolume(v) { if (this.master) this.master.gain.value = v; },
  noteOn(midi, vel, key, localOnly) {
    this.noteOff(key);
    const port = localOnly ? null : this.outPort();
    if (port) {
      const ch = clamp((S.midiChannel | 0) - 1, 0, 15);
      const v = clamp(Math.round(vel * 127 * (0.25 + 0.75 * S.volume)), 1, 127);
      this.midiSend(port, [0x90 | ch, midi, v]);
      this.mvoices.set(key, { port, ch, midi });
      return;
    }
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime, f = 440 * 2 ** ((midi - 69) / 12);
    const g = ctx.createGain();
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = Math.min(14000, f * (3 + vel * 9));
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    o1.connect(flt); o2.connect(g2); g2.connect(flt); flt.connect(g); g.connect(this.master);
    const peak = 0.32 * (0.35 + 0.65 * vel), len = clamp(5 - (midi - 48) / 18, 1.2, 6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o1.start(t); o2.start(t); o1.stop(t + len + 0.05); o2.stop(t + len + 0.05);
    this.voices.set(key, { g, o1, o2 });
  },
  noteOff(key) {
    this.midiOff(key);
    const v = this.voices.get(key); if (!v) return;
    this.voices.delete(key);
    const t = this.ctx.currentTime;
    try {
      if (v.g.gain.cancelAndHoldAtTime) v.g.gain.cancelAndHoldAtTime(t);
      else { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(Math.max(v.g.gain.value, 0.0001), t); }
      v.g.gain.setTargetAtTime(0, t, 0.05);
      v.o1.stop(t + 0.4); v.o2.stop(t + 0.4);
    } catch (e) {}
  },
  allAuto() { for (const k of [...this.voices.keys(), ...this.mvoices.keys()]) if (k[0] === 'a') this.noteOff(k); },
  allOff() { for (const k of [...this.voices.keys(), ...this.mvoices.keys()]) this.noteOff(k); },
  click(accent, delayMs = 0) {
    const port = S.metroOut === 'piano' ? this.outPort() : null;
    if (port) { // GM-ударные, 10-й канал: деревянная коробочка
      const n = accent ? 76 : 77;
      setTimeout(() => {
        this.midiSend(port, [0x99, n, accent ? 110 : 80]);
        setTimeout(() => this.midiSend(port, [0x89, n, 0]), 60);
      }, delayMs);
      return;
    }
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime + delayMs / 1000, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = accent ? 1760 : 1100;
    g.gain.setValueAtTime(accent ? 0.55 : 0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.06);
  }
};

/* ===================== отдельный метроном (без дорожек) =====================
   Щёлкает в темпе трека, когда ноты не играют. Во время игры «В темпе»/«Слушать»
   метроном ведёт движок — синхронно с нотами. */
const metro = {
  timer: null, next: 0, beat: 0, flashes: [],
  shouldRun() { return S.metronome && !!engine.song && ui.inPlayer() && !document.hidden && !(engine.playing && S.mode !== 'wait'); },
  sync() { const run = this.shouldRun(); if (run && !this.timer) this.start(); else if (!run && this.timer) this.stop(); },
  interval() { const s = engine.song; return (4 / s.time[1]) / (s.bpm * engine.tempo / 60) * 1000; },
  start() { audio.ensure(); this.beat = 0; this.flashes = []; this.next = performance.now() + 80; this.timer = setInterval(() => this.pump(), 20); this.pump(); },
  stop() { clearInterval(this.timer); this.timer = null; this.flashes = []; },
  restart() { if (this.timer) { this.stop(); this.start(); } },
  pump() {
    const now = performance.now(), n = engine.song.time[0];
    if (this.next < now - 150) this.next = now + 20; // после «сна» не догоняем пачкой щелчков
    while (this.next < now + 100) {
      const b = this.beat % n;
      audio.click(b === 0, Math.max(0, this.next - now));
      this.flashes.push({ t: this.next, b });
      this.beat++; this.next += this.interval();
    }
    if (this.flashes.length > 8) this.flashes.splice(0, this.flashes.length - 8);
  },
  current() { const now = performance.now(); let cur = null; for (const f of this.flashes) if (f.t <= now) cur = f; return cur; }
};

export { audio, metro };
