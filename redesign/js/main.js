import { initTheme } from './theme.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { metro, connectAudio } from './audio.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { midi, connectMidi } from './midi.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { engine, connectEngine } from './engine.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { view } from './canvas.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { loadSongs } from './library.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { ui } from './ui.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { bind } from './controls.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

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
ui.renderLibrary();
ui.updateMidi();
midi.init();
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.max(0, (ts - lastTs) / 1000); lastTs = ts;
  engine.tick(dt);
  metro.sync();
  if (ui.inPlayer()) view.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
