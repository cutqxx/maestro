import { saveOriginal } from './originals.js';
import { $, $$, clamp } from './utils.js';
import { applyTheme } from './theme.js';
import { buildSong, barTime, measureAt } from './score.js';
import { parseMidiFile, unzipMusicXML, parseMusicXML } from './imports.js';
import { store, S, saveSettings } from './storage.js';
import { audio } from './audio.js';
import { input, midi } from './midi.js';
import { engine } from './engine.js';
import { view } from './canvas.js';
import { SONGS, loadSongs } from './library.js';
import { ui, openModal, closeModal } from './ui.js';

/* ===================== привязка событий ===================== */
function bind() {
  $$('.modal').forEach(m => {
    m.addEventListener('pointerdown', e => { if (e.target === m) closeModal(m.id); });
    $$('[data-close]', m).forEach(b => b.onclick = () => closeModal(m.id));
  });

  $('#backBtn').onclick = () => { engine.pause(); engine.saveTime(); ui.show('library'); };
  $('#menuToggle').onclick = () => { S.compactMenu = !S.compactMenu; saveSettings(); ui.updateMenu(); };
  ui.updateMenu();
  $('#playBtn').onclick = () => engine.toggle();
  $('#restartBtn').onclick = () => engine.restart();

  $$('#modeSeg button').forEach(b => b.onclick = () => {
    engine.pause(); S.mode = b.dataset.v; saveSettings(); engine.resetStats(); engine.seek(engine.rangeStart()); ui.syncControls();
  });
  $$('#handSeg button').forEach(b => b.onclick = () => {
    if (b.disabled) return;
    engine.pause(); S.hands = b.dataset.v; saveSettings(); engine.resetStats(); engine.seek(engine.rangeStart()); ui.syncControls();
  });
  const setTempo = d => { engine.tempo = clamp(Math.round((engine.tempo + d) * 100) / 100, 0.2, 1.5); engine.savePrefs(); ui.updateTempo(); };
  $('#tempoMinus').onclick = () => setTempo(-0.05);
  $('#tempoPlus').onclick = () => setTempo(0.05);
  $('#metroBtn').onclick = () => {
    audio.ensure();
    S.metronome = !S.metronome; saveSettings(); ui.syncControls();
    const s = engine.song;
    if (S.metronome && s && !(engine.playing && S.mode !== 'wait')) ui.toast(`Метроном: ♩ = ${Math.round(s.bpm * engine.tempo)}, ${s.time.join('/')}`);
  };
  $('#outBtn').onclick = () => {
    audio.allOff();
    S.soundOut = S.soundOut === 'ipad' ? 'auto' : 'ipad'; saveSettings(); ui.syncControls(); ui.updateMidi();
    const port = audio.outPort();
    ui.toast(S.soundOut === 'ipad' ? 'Звук приложения → iPad' : port ? `Звук приложения → ${port.name || 'пианино'}` : 'MIDI-выход не найден — пока звук из iPad');
  };
  $('#loopBtn').onclick = () => {
    engine.loop.on = !engine.loop.on; engine.savePrefs(); ui.updateLoop();
    const was = engine.playing; engine.pause(); engine.resetStats(); engine.seek(engine.rangeStart()); if (was) engine.play();
  };
  $$('[data-loop]').forEach(b => b.onclick = () => {
    const s = engine.song, L = engine.loop, v = b.dataset.loop;
    if (v === 'a-') L.a = Math.max(1, L.a - 1);
    if (v === 'a+') L.a = Math.min(s.measures, L.a + 1);
    if (v === 'b-') L.b = Math.max(1, L.b - 1);
    if (v === 'b+') L.b = Math.min(s.measures, L.b + 1);
    if (v[0] === 'a' && L.b < L.a) L.b = L.a;
    if (v[0] === 'b' && L.a > L.b) L.a = L.b;
    L.on = true; engine.savePrefs(); ui.updateLoop();
    const was = engine.playing; engine.pause(); engine.resetStats(); engine.seek(engine.rangeStart()); if (was) engine.play();
  });

  // настройки
  $$('#settingsBtn,#libSettings,[data-midi]').forEach(b => b.onclick = () => {
    $('#resetProgressBtn').closest('.row').style.display = ui.inPlayer() ? '' : 'none';
    syncSettingsUI(); openModal('settingsModal');
  });
  $$('#settingsModal [data-set]').forEach(el => {
    const key = el.dataset.set;
    if (el.classList.contains('seg')) $$('button', el).forEach(b => b.onclick = () => { S[key] = b.dataset.v; applySetting(key); });
    else if (el.classList.contains('switch')) el.onclick = () => { S[key] = !S[key]; applySetting(key); };
    else el.oninput = () => { S[key] = +el.value; applySetting(key); };
  });
  $('#midiSelect').onchange = e => { S.midiInput = e.target.value; saveSettings(); };
  $('#midiOutSelect').onchange = e => { audio.allOff(); S.midiOutput = e.target.value; if (S.soundOut === 'ipad') S.soundOut = 'auto'; saveSettings(); syncSettingsUI(); ui.updateMidi(); };
  const cs = $('#midiChanSelect');
  for (let c = 1; c <= 16; c++) { const o = document.createElement('option'); o.value = c; o.textContent = c === 10 ? '10 (ударные)' : String(c); cs.appendChild(o); }
  cs.onchange = e => { audio.allOff(); S.midiChannel = +e.target.value; saveSettings(); };
  $('#testSoundBtn').onclick = () => {
    audio.ensure();
    const port = audio.outPort();
    ui.toast(port ? `Играю через «${port.name || 'MIDI-выход'}»` : 'Играю через динамик iPad');
    [60, 64, 67, 72].forEach((m, i) => setTimeout(() => { audio.noteOn(m, 0.7, 'a-test' + m); setTimeout(() => audio.noteOff('a-test' + m), 900); }, i * 140));
    setTimeout(() => audio.click(true), 700);
  };
  $('#resetProgressBtn').onclick = () => {
    const b = $('#resetProgressBtn');
    if (!engine.song) return;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Точно сбросить?'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Сбросить'; }, 2500); return; }
    b.dataset.armed = ''; b.textContent = 'Сбросить';
    delete store.data.progress[engine.song.id]; store.save(); engine.tempo = 1; ui.updateTempo(); ui.toast('Прогресс сброшен');
  };

  // результаты
  $('#resAgain').onclick = () => { closeModal('resultModal'); engine.resetStats(); engine.seek(engine.rangeStart()); engine.play(); };
  $('#resSlower').onclick = () => { closeModal('resultModal'); setTempo(-0.1); engine.resetStats(); engine.seek(engine.rangeStart()); engine.play(); };
  $('#resLib').onclick = () => { closeModal('resultModal'); ui.show('library'); };

  // добавление песни
  $('#addSongBtn').onclick = () => { $('#addError').textContent = ''; openModal('addModal'); };
  $$('#addTabs button').forEach(b => b.onclick = () => {
    $$('#addTabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('#addModal [data-tab]').forEach(t => t.hidden = t.dataset.tab !== b.dataset.v);
  });
  $('#addCodeBtn').onclick = () => {
    const err = $('#addError'); err.textContent = '';
    let data;
    try { data = JSON.parse($('#songText').value.trim()); }
    catch (e) { err.textContent = 'Код не читается. Скопируйте его целиком — от первой { до последней }.'; return; }
    const list = Array.isArray(data) ? data : [data];
    const added = [];
    for (const d of list) {
      const s = buildSong(d);
      if (s.errors.length) { err.textContent = `«${s.title}»:\n` + s.errors.slice(0, 6).join('\n'); return; }
      added.push(d);
    }
    for (const d of added) addImported(d);
    $('#songText').value = '';
    closeModal('addModal'); ui.toast(added.length > 1 ? `Добавлено песен: ${added.length}` : 'Песня добавлена');
  };
  $('#fileInput').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    const err = $('#addError'); err.textContent = '';
    try {
      const buf = await f.arrayBuffer();
      const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
      const sig = String.fromCharCode(...head);
      let def, xml;
      if (sig === 'MThd') def = parseMidiFile(buf);
      else {
        xml = head[0] === 0x50 && head[1] === 0x4b ? await unzipMusicXML(buf) : new TextDecoder().decode(buf);
        def = parseMusicXML(xml);
      }
      if (def.title === 'Без названия' || def.title === 'MIDI-файл') def.title = f.name.replace(/\.[^.]+$/, '');
      const s = buildSong(def);
      if (s.errors.length) throw new Error(s.errors.join('\n'));
      if (xml) {
        def.id = crypto.randomUUID?.() || 'xml-' + crypto.getRandomValues(new Uint32Array(4)).join('-');
        try { await saveOriginal(def.id, xml); def.hasOriginal = true; }
        catch { def.hasOriginal = false; }
      }
      addImported(def);
      if (xml && !def.hasOriginal) {
        closeModal('addModal'); ui.toast('Песня добавлена без оригинала. Ноты будут построены автоматически.'); return;
      }
      closeModal('addModal'); ui.toast(`«${def.title}» добавлена`);
    } catch (ex) { err.textContent = ex.message || String(ex); }
  };

  // холст: экранная клавиатура, перемотка, пауза по тапу
  const ptr = new Map();
  const local = e => { const r = view.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  view.cv.addEventListener('pointerdown', e => {
    e.preventDefault(); audio.ensure();
    try { view.cv.setPointerCapture(e.pointerId); } catch (x) {}
    const { x, y } = local(e);
    if (y >= view.hitY) { const m = view.keyAt(x, y); if (m != null) { ptr.set(e.pointerId, { kind: 'key', m }); input.noteOn(m, 0.75, 'touch'); } }
    else ptr.set(e.pointerId, { kind: 'drag', y0: y, p0: engine.pos, moved: false });
  });
  view.cv.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const { x, y } = local(e);
    if (p.kind === 'key') {
      const m = y >= view.hitY ? view.keyAt(x, y) : null;
      if (m !== p.m) { input.noteOff(p.m, 'touch'); p.m = m; if (m != null) input.noteOn(m, 0.75, 'touch'); }
    } else {
      const dy = y - p.y0;
      if (!p.moved && Math.abs(dy) > 8) { p.moved = true; if (engine.playing) engine.pause(); p.p0 = engine.pos; p.y0 = y; }
      if (p.moved && engine.song) engine.seek(clamp(p.p0 + (y - p.y0) / view.ppb, 0, engine.song.end));
    }
  });
  const up = e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    ptr.delete(e.pointerId);
    if (p.kind === 'key') { if (p.m != null) input.noteOff(p.m, 'touch'); }
    else if (p.moved) { engine.seek(Math.max(0, Math.round(engine.pos * 4) / 4)); }
    else if (e.type === 'pointerup') engine.toggle();
  };
  view.cv.addEventListener('pointerup', up);
  view.cv.addEventListener('pointercancel', up);

  // клавиатура компьютера (по физическим клавишам — работает в любой раскладке)
  const KEYMAP = { KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72, KeyO: 73, KeyL: 74, KeyP: 75, Semicolon: 76 };
  document.addEventListener('keydown', e => {
    if (!ui.inPlayer() || e.target.tagName === 'TEXTAREA' || $('.modal.open')) return;
    if (e.code === 'Space') { e.preventDefault(); engine.toggle(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault(); const s = engine.song; engine.pause();
      const k = measureAt(s, Math.max(0, engine.pos)) + (e.code === 'ArrowRight' ? 1 : (engine.pos - barTime(s, measureAt(s, engine.pos)) > 0.01 ? 0 : -1));
      engine.seek(clamp(k <= 1 ? 0 : barTime(s, k), 0, s.end)); return;
    }
    const m = KEYMAP[e.code]; if (m == null || e.repeat || e.metaKey || e.ctrlKey) return;
    input.noteOn(m, 0.75, 'kbd');
  });
  document.addEventListener('keyup', e => { const m = KEYMAP[e.code]; if (m != null) input.noteOff(m, 'kbd'); });

  document.addEventListener('visibilitychange', () => { if (document.hidden) { engine.pause(); audio.allOff(); } });
  window.addEventListener('pagehide', () => audio.allOff());
  document.addEventListener('gesturestart', e => e.preventDefault());
}

function addImported(def) {
  def = Object.assign({}, def, { id: def.id && !SONGS.some(s => s.id === def.id) ? def.id : 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) });
  store.data.imported.push(def); store.save(); loadSongs(); ui.renderLibrary();
}
function syncSettingsUI() {
  $$('#settingsModal [data-set]').forEach(el => {
    const key = el.dataset.set;
    if (el.classList.contains('seg')) $$('button', el).forEach(b => b.classList.toggle('on', b.dataset.v === S[key]));
    else if (el.classList.contains('switch')) el.classList.toggle('on', !!S[key]);
    else el.value = S[key];
  });
  $$('.theme-options button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === S.theme)));
  $('#latVal').textContent = S.latency;
  $('#midiChanSelect').value = S.midiChannel;
}
function applySetting(key) {
  if (key === 'theme') applyTheme();
  saveSettings(); syncSettingsUI();
  if (key === 'range') view.layoutKeys();
  if (key === 'volume') audio.setVolume(S.volume);
  if (key === 'soundOut') { audio.allOff(); ui.updateMidi(); if (engine.song) ui.syncControls(); }
}

export { bind };
