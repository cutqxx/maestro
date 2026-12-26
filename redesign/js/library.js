import { BUILTIN_SONGS } from './songs.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { buildSong } from './score.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { store } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

/* ===================== интерфейс ===================== */
const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>'
};
let SONGS = [];
function loadSongs() {
  SONGS = BUILTIN_SONGS.map(d => buildSong(Object.assign({ builtin: true }, d)))
    .concat(store.data.imported.map(d => buildSong(d)).filter(s => !s.errors.length));
}


export { ICON, SONGS, loadSongs };
