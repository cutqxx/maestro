import { bindSheet, drawSheet } from './sheet.js';
import { initTheme } from './theme.js';
import { metro, connectAudio } from './audio.js';
import { midi, connectMidi } from './midi.js';
import { engine, connectEngine } from './engine.js';
import { view } from './canvas.js';
import { loadSongs } from './library.js';
import { ui } from './ui.js';
import { bind } from './controls.js';

/* ===================== старт ===================== */
// One static paper texture shared by all painted surfaces.
(function paper(){
  const tile = document.createElement('canvas');
  tile.width=tile.height=180;
  const ctx=tile.getContext('2d'), noise=ctx.createImageData(180,180);
  for(let n=0;n<noise.data.length;n+=4) {
    noise.data[n]=noise.data[n+1]=noise.data[n+2]=Math.random()*255;
    noise.data[n+3]=180;
  }
  ctx.putImageData(noise,0,0);
  document.body.style.setProperty('--grain','url('+tile.toDataURL()+')');
})();
initTheme();
connectAudio({ midi, engine, ui });
connectMidi({ ui });
connectEngine({ ui });
loadSongs();
view.init();
bind();
bindSheet();
ui.renderLibrary();
ui.updateMidi();
midi.init();
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.max(0, (ts - lastTs) / 1000); lastTs = ts;
  engine.tick(dt);
  metro.sync();
  if (ui.inPlayer()) { view.draw(); drawSheet(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
