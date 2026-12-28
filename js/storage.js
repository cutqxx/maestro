/* ===================== хранилище ===================== */
const DEFAULTS = {
  notation: false, sheetKeys: false, sheetHints: false, sheetColors: false, sheetLabels: 'none', sheetZoom: 1,
  theme: 'auto', compactMenu: false,
  mode: 'wait', hands: 'both', labels: 'ru', range: 'auto', zoom: 1, otherHand: true, countIn: true,
  autoSpeed: false, mySound: false, volume: 0.7, latency: 0, metronome: false, midiInput: 'all',
  soundOut: 'auto', midiOutput: '', midiChannel: 1, metroOut: 'piano'
};
const store = {
  key: 'klavishi-v1',
  data: { settings: {}, imported: [], progress: {} },
  load() { try { const s = localStorage.getItem(this.key); if (s) Object.assign(this.data, JSON.parse(s)); } catch (e) {} },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} }
};
store.load();
const S = Object.assign({}, DEFAULTS, store.data.settings);
function saveSettings() { store.data.settings = S; store.save(); }
function progressOf(id) { return store.data.progress[id] || (store.data.progress[id] = {}); }

export { store, S, saveSettings, progressOf };
