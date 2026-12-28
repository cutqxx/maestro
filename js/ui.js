import { removeOriginal } from './originals.js';
import { $, $$, plural } from './utils.js';
import { measureAt } from './score.js';
import { store, S } from './storage.js';
import { audio } from './audio.js';
import { midi } from './midi.js';
import { engine } from './engine.js';
import { view } from './canvas.js';
import { ICON, SONGS, loadSongs } from './library.js';
import { sticker } from './art.js';

const ui = {
  screen: 'library',
  inPlayer() { return this.screen === 'player'; },
  show(name) {
    this.screen = name;
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === name));
    if (name === 'player') requestAnimationFrame(() => view.resize());
    else this.renderLibrary();
  },
  renderLibrary() {
    const grid = $('#songGrid'); grid.innerHTML = '';
    for (const s of SONGS) {
      const pr = store.data.progress[s.id] || {};
      const best = (pr.best && (pr.best.tempo || pr.best.wait)) || null;
      const card = document.createElement('div'); card.className = 'card';
      card.innerHTML = `<span class="art">${sticker(s)}</span><span class="start">${ICON.play}</span>`;
      const h = document.createElement('h3'); h.textContent = s.title; card.appendChild(h);

      const by = document.createElement('div'); by.className = 'by'; by.textContent = s.composer || 'Моя запись'; card.appendChild(by);
      const meta = document.createElement('div'); meta.className = 'meta';
      meta.textContent = `♩ ${s.bpm}  ·  ${s.time.join('/')}  ·  ${s.measures} ${plural(s.measures, 'такт', 'такта', 'тактов')}`;
      card.appendChild(meta);
      const hands = document.createElement('div'); hands.className = 'hands';
      if (s.hasL) hands.insertAdjacentHTML('beforeend', '<span class="chip L" title="Левая рука">Л</span>');
      if (s.hasR) hands.insertAdjacentHTML('beforeend', '<span class="chip R" title="Правая рука">П</span>');
      card.appendChild(hands);
      const prog = document.createElement('div'); prog.className = 'prog';
      const mins = Math.round((pr.sec || 0) / 60);
      const summary = best ? `Лучшее: ${Math.round(best.acc*100)}% · темп ${Math.round(best.tempo*100)}% · ${pr.best.tempo ? 'в темпе' : 'ожидание'}` : 'Нет результата';
      prog.title = summary + ` · ${mins} мин`;
      if (best) {
        prog.innerHTML = '<b></b><div class="bar"><i></i></div>';
        prog.querySelector('b').textContent = Math.round(best.acc*100)+'%';
        prog.querySelector('i').style.width = Math.round(best.acc*100)+'%';
      } else prog.textContent = mins ? mins+' мин' : 'Нет попыток';
      card.appendChild(prog);
      const open = card.querySelector('.start');
      open.tabIndex = 0; open.setAttribute('role','button');
      open.setAttribute('aria-label', ['Открыть',s.title,s.composer,meta.textContent,prog.title].join(' '));
      open.onkeydown = e => { if (e.key==='Enter'||e.key===' ') { e.preventDefault(); card.click(); } };
      card.title = [s.title,s.composer,prog.title].filter(Boolean).join(' · ');
      if (!s.builtin) {
        const del = document.createElement('button'); del.className = 'del'; del.textContent = '✕'; del.title = 'Удалить';
        del.onclick = e => {
          e.stopPropagation();
          if (!del.dataset.armed) { del.dataset.armed = '1'; del.textContent = 'Удалить?'; del.style.width = 'auto'; del.style.color = 'var(--danger)'; setTimeout(() => { del.dataset.armed = ''; del.textContent = '✕'; del.style.color = ''; }, 2500); return; }
          store.data.imported = store.data.imported.filter(d => d.id !== s.id);
          if (s.hasOriginal) removeOriginal(s.id).catch(() => {});
          delete store.data.progress[s.id]; store.save(); loadSongs(); this.renderLibrary();
        };
        card.appendChild(del);
      }
      card.onclick = () => this.openSong(s);
      grid.appendChild(card);
    }
  },
  openSong(s) {
    for (const n of s.notes) n.state = null;
    engine.load(s);
    $('.cover').innerHTML = sticker(s);
    $('#pTitle').textContent = s.title;
    $('#pMeta').textContent = [s.composer, `${s.time.join('/')}`, `${s.measures} ${plural(s.measures, 'такт', 'такта', 'тактов')}`].filter(Boolean).join(' · ');
    this.show('player');
    this.syncControls();
  },
  updateMenu() {
    $('#player').classList.toggle('compact', S.compactMenu);
    const b = $('#menuToggle');
    b.setAttribute('aria-expanded', String(!S.compactMenu));
    b.setAttribute('aria-label', S.compactMenu ? 'Развернуть меню' : 'Свернуть меню');
    b.title = b.getAttribute('aria-label');
  },
  syncControls() {
    const s = engine.song;
    $$('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === S.mode));
    $$('#handSeg button').forEach(b => {
      b.classList.toggle('on', b.dataset.v === S.hands);
      b.disabled = s && ((b.dataset.v === 'L' && !s.hasL) || (b.dataset.v === 'R' && !s.hasR) || (b.dataset.v === 'both' && !(s.hasL && s.hasR)));
    });
    $('#metroBtn').classList.toggle('on', S.metronome);
    $('#outBtn').classList.toggle('on', S.soundOut !== 'ipad');
    this.updateTempo(); this.updateLoop(); this.updatePlay(); this.updateHud();
  },
  updatePlay() { $('#playBtn').setAttribute('aria-label',engine.playing?'Пауза':'Играть'); $('#playBtn').innerHTML = engine.playing ? ICON.pause : ICON.play; },
  updateTempo() {
    if (!engine.song) return;
    $('#tempoVal').innerHTML = `${Math.round(engine.tempo * 100)}%<small>♩=${Math.round(engine.song.bpm * engine.tempo)}</small>`;
  },
  updateLoop() {
    $('#loopBtn').classList.toggle('on', engine.loop.on);
    $('#loopA').textContent = engine.loop.a; $('#loopB').textContent = engine.loop.b;
  },
  updateHud() {
    const s = engine.song; if (!s) return;
    const st = engine.stats, tot = st.ok + st.bad + st.miss;
    $('#hudBar').innerHTML = `Такт <b>${measureAt(s, Math.max(0, engine.pos)) || 1}</b>/${s.measures}`;
    const acc = tot ? Math.round(st.ok / tot * 100) : null;
    $('#hudAcc').innerHTML = `Точность <b class="${acc == null ? '' : acc >= 90 ? 'good' : acc < 70 ? 'badc' : ''}">${acc == null ? '—' : acc + '%'}</b>`;
    $('#hudErr').innerHTML = `Ошибки <b class="${st.bad + st.miss ? 'badc' : ''}">${st.bad + st.miss}</b>`;
    $('#hudAcc').style.display = $('#hudErr').style.display = S.mode === 'listen' ? 'none' : '';
  },
  updateMidi() {
    const sel = $('#midiSelect');
    sel.innerHTML = '';
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
    add('all', 'Все устройства');
    for (const i of midi.inputs) add(i.id, i.name || 'MIDI-устройство');
    sel.value = [...sel.options].some(o => o.value === S.midiInput) ? S.midiInput : 'all';
    const os = $('#midiOutSelect'); os.innerHTML = '';
    const auto = midi.autoOut();
    const addO = (v, t) => { const op = document.createElement('option'); op.value = v; op.textContent = t; os.appendChild(op); };
    addO('', midi.outputs.length ? `Авто${auto ? ` (${auto.name || 'пианино'})` : ' — пианино не найдено'}` : 'Нет выходов');
    for (const o of midi.outputs) addO(o.id, (o.name || 'MIDI-устройство') + (midi.isService(o) ? ' (системный)' : ''));
    const cur = audio.outPort();
    os.value = midi.outputs.some(o => o.id === S.midiOutput) ? S.midiOutput : '';
    $('#outState').textContent = cur ? `Сейчас: через «${cur.name || 'пианино'}»` : (S.soundOut === 'ipad' ? 'Сейчас: динамик iPad' : 'Сейчас: динамик iPad — пианино среди выходов не найдено');
    let cls = '', text = '';
    switch (midi.status) {
      case 'on': cls = 'on'; text = midi.inputs.map(i => i.name).filter(Boolean).join(', ') || 'MIDI подключён'; break;
      case 'none': cls = 'warn'; text = 'Подключите клавиатуру'; break;
      case 'denied': cls = 'err'; text = 'Нет доступа к MIDI'; break;
      case 'unsupported': cls = 'err'; text = 'Браузер без MIDI'; break;
      default: text = 'MIDI…';
    }
    $$('[data-midi]').forEach(p => { p.className = 'midi-pill ' + cls; $('.txt', p).textContent = text; });
  },
  blinkMidi() {
    $$('[data-midi] .dot').forEach(d => { d.classList.add('blink'); clearTimeout(d._t); d._t = setTimeout(() => d.classList.remove('blink'), 90); });
  },
  toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 1800);
  },
  showResults(acc, st, record) {
    $('#resTitle').classList.toggle('record',record);
    $('.ticket').innerHTML = sticker(engine.song);
    $('.ticket').append(engine.song.title);
    $('#resTitle').textContent = record ? 'Новый рекорд!' : 'Готово!';
    $('#resAcc').textContent = acc == null ? '♪' : Math.round(acc * 100) + '%';
    const handTxt = { both: 'обе руки', L: 'левая рука', R: 'правая рука' }[S.hands];
    const modeTxt = { wait: 'ожидание', tempo: 'в темпе', listen: 'прослушивание' }[S.mode];
    $('#resSub').textContent = `${modeTxt} · ${handTxt} · темп ${Math.round(engine.tempo * 100)}%`;
    $('#resOk').textContent = st.ok; $('#resBad').textContent = st.bad; $('#resMiss').textContent = st.miss;
    openModal('resultModal');
  }
};

function openModal(id) { $('#' + id).classList.add('open'); }
function closeModal(id) { $('#' + id).classList.remove('open'); }

export { ui, openModal, closeModal };
