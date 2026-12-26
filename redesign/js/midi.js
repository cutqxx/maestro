import { S } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { audio } from './audio.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { engine } from './engine.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

let ui;
export function connectMidi(services) {
  ({ ui } = services);
}

/* ===================== ввод: MIDI, экран, клавиатура ===================== */
const input = {
  held: new Map(),
  noteOn(m, vel, src) {
    if (src !== 'midi' || S.mySound) audio.noteOn(m, vel, 'u' + m, src === 'midi');
    const res = engine.onUserNote(m);
    this.held.set(m, res);
  },
  noteOff(m, src) {
    this.held.delete(m);
    if (src !== 'midi' || S.mySound) audio.noteOff('u' + m);
  }
};

const midi = {
  access: null, inputs: [], outputs: [], status: 'wait', lastOut: null,
  async init() {
    if (!navigator.requestMIDIAccess) { this.status = 'unsupported'; ui.updateMidi(); return; }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => this.refresh();
      this.refresh();
    } catch (e) { this.status = 'denied'; ui.updateMidi(); }
  },
  refresh() {
    let ins = this.access.inputs;
    if (typeof ins === 'function') ins = ins();
    const list = [];
    if (ins && ins.forEach) ins.forEach(i => list.push(i)); else if (Array.isArray(ins)) list.push(...ins);
    this.inputs = list.filter(i => !i.state || i.state === 'connected');
    for (const i of this.inputs) i.onmidimessage = e => this.onMsg(e, i);
    let outs = this.access.outputs;
    if (typeof outs === 'function') outs = outs();
    const ol = [];
    if (outs && outs.forEach) outs.forEach(o => ol.push(o)); else if (Array.isArray(outs)) ol.push(...outs);
    const prev = this.outputs.length;
    this.outputs = ol.filter(o => !o.state || o.state === 'connected');
    const port = audio.outPort();
    const name = port ? (port.name || 'пианино') : null;
    if (name && name !== this.lastOut) ui.toast(`Звук приложения → ${name}`);
    else if (!name && this.lastOut && prev) ui.toast('Звук приложения → iPad');
    this.lastOut = name;
    this.status = this.inputs.length ? 'on' : 'none';
    ui.updateMidi();
  },
  // Служебные выходы iOS («Network Session 1» и т.п.) — не пианино
  isService(o) { return /network|session|сеанс|сетев|iac|through|loopback/i.test(o.name || ''); },
  autoOut() {
    const real = this.outputs.filter(o => !this.isService(o));
    const norm = n => (n || '').toLowerCase().replace(/\b(in|out|input|output|port|midi)\b|[^a-zа-я0-9]/gi, '');
    const inNames = this.inputs.filter(i => !this.isService(i)).map(i => norm(i.name));
    return real.find(o => inNames.includes(norm(o.name)))
      || real.find(o => inNames.some(n => n && (norm(o.name).includes(n) || n.includes(norm(o.name)))))
      || real[0] || null;
  },
  onMsg(e, src) {
    if (S.midiInput !== 'all' && src.id !== S.midiInput) return;
    const d = e.data; const st = d[0] & 0xf0;
    if (st === 0x90 && d[2] > 0) { input.noteOn(d[1], d[2] / 127, 'midi'); ui.blinkMidi(); }
    else if (st === 0x80 || (st === 0x90 && d[2] === 0)) input.noteOff(d[1], 'midi');
  }
};

export { input, midi };
