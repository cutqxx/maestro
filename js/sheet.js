import { $, clamp, noteName } from './utils.js';
import { barTime, measureAt } from './score.js';
import { S, saveSettings } from './storage.js';
import { engine } from './engine.js';
import { ui } from './ui.js';
import { view } from './canvas.js';
import { readOriginal } from './originals.js';
import { toMusicXML } from './notation.js';
import { palette } from './theme.js';

let library;
function loadRenderer() {
  if (!library) library = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/opensheetmusicdisplay.min.js', import.meta.url);
    script.onload = () => resolve(window.opensheetmusicdisplay.OpenSheetMusicDisplay);
    script.onerror = () => { library = null; reject(Error('Не удалось загрузить нотный модуль')); };
    document.head.append(script);
  });
  return library;
}

const paper = $('#paper'), frame = $('#paperWindow'), bars = $('#bars'), head = $('#readHead');
let song, layout, height, revision = 0, measures = [], rows = [], pages = [], page = 0;
let selecting = false, anchor = null, lastPos, wasPlaying, source = '';

function button(id, active) {
  $(id).classList.toggle('on', active);
  $(id).setAttribute('aria-pressed', active);
}
function sync() {
  $('#notation').hidden = !S.notation;
  button('#sheetMode', S.notation);
  button('#rollMode', !S.notation);
  button('#sheetKeyboard', S.sheetKeys);
  button('#pickLoop', selecting);
  $('#pickLoop').textContent = selecting ? 'Отмена' : 'Выбрать такты';
  $('#scoreSource').textContent = !selecting ? source : anchor == null ?
    'Коснитесь первого такта' : `От такта ${anchor} · выберите последний`;
}
function cancelSelection() {
  selecting = false;
  anchor = null;
  sync();
}
function tap(k) {
  const loop = engine.loop;
  engine.pause();
  if (selecting) {
    k = Math.max(1, k);
    if (anchor == null) { anchor = k; sync(); return; }
    Object.assign(loop, { a: Math.min(k, anchor), b: Math.max(k, anchor), on: true });
    engine.savePrefs();
    cancelSelection();
    ui.updateLoop();
    engine.restart();
  } else {
    if (loop.on && (Math.max(k,1) < loop.a || k > loop.b)) {
      loop.on = false;
      ui.updateLoop();
    }
    engine.seek(k ? barTime(song,k) : 0);
  }
  lastPos = undefined;
}
export function bindSheet() {
  for (const id of ['#sheetMode','#rollMode']) $(id).onclick = () => {
    S.notation = id === '#sheetMode';
    if (!S.notation && !pages.length) { revision++; layout = null; }
    saveSettings();
    cancelSelection();
    lastPos = undefined;
  };
  $('#sheetKeyboard').onclick = () => { S.sheetKeys = !S.sheetKeys; saveSettings(); sync(); };
  $('#pickLoop').onclick = () => {
    engine.pause();
    selecting = !selecting;
    anchor = null;
    sync();
  };
  $('#pageBack').onclick = () => { engine.pause(); showPage(page-1); };
  $('#pageNext').onclick = () => { engine.pause(); showPage(page+1); };
  $('#backBtn').addEventListener('click', () => {
    cancelSelection();
    lastPos = undefined;
    if (!pages.length) { revision++; layout = null; }
  });
  sync();
}

function showPage(index) {
  if (!pages[index]) return;
  page = index;
  const { top, bottom } = pages[index];
  const scale = Math.min(1, frame.clientHeight / (bottom-top));
  const offset = (frame.clientHeight - (bottom-top)*scale)/2;
  paper.style.transform = `translateY(${offset}px) scale(${scale}) translateY(${-top}px)`;
  paper.style.clipPath = `inset(${top}px 0 ${Math.max(0,paper.offsetHeight-bottom)}px 0)`;
  $('#pageBack').disabled = index === 0;
  $('#pageNext').disabled = index === pages.length-1;
  $('#pageNumber').textContent = `${index+1} / ${pages.length}`;
  for (const m of measures) m.el.disabled = m.page !== page;
}

function paginate() {
  height = frame.clientHeight;
  pages = [];
  for (const [i,row] of rows.entries()) {
    const top = i ? (rows[i-1].bottom + row.top)/2 : Math.max(0,row.top-10);
    const bottom = i+1 < rows.length ? (row.bottom+rows[i+1].top)/2 : row.bottom+12;
    if (!pages.length || bottom - pages.at(-1).top > height) pages.push({top, measures:[]});
    const p = pages.at(-1);
    p.bottom = bottom;
    for (const m of row.measures) {
      m.page = pages.length-1;
      p.measures.push(m);
    }
  }
}

// Height does not affect the engraving, so only regroup systems into pages.
function repaginate() {
  const visible = pages[page].measures;
  const current = measures[measureAt(song,Math.max(engine.pos, engine.countUntil)) - (song.pickup ? 0 : 1)];
  const keep = visible.includes(current) ? current : visible[0];
  paginate();
  showPage(keep.page);
}

// OSMD positions are in staff spaces (10 SVG units). Timestamps use whole notes.
function indexScore(os, original) {
  const unit = os.Zoom * 10;
  rows = [];
  const fragment = document.createDocumentFragment();
  const byPitch = new Map();
  for (const n of song.notes) {
    const key = n.hand + n.midi;
    if (!byPitch.has(key)) byPitch.set(key, []);
    byPitch.get(key).push(n);
  }
  const list = os.GraphicSheet.MeasureList;
  if (list.some(staffs => staffs.length > 2) || list.length !== song.measures + Number(!!song.pickup)) throw Error('Структура партитуры отличается от партии тренировки');
  for (const [i,staffs] of list.entries()) {
    const k = i + (song.pickup ? 0 : 1);
    const start = k ? barTime(song,k) : 0;
    if (original && Math.abs(os.Sheet.SourceMeasures[i].AbsoluteTimestamp.RealValue*4-start) > 0.02)
      throw Error('Не совпадают границы тактов');
    const pos = staffs[0].PositionAndShape;
    const x = pos.AbsolutePosition.x * unit, y = pos.AbsolutePosition.y * unit;
    const width = pos.Size.width * unit;
    const base = (staffs.at(-1).PositionAndShape.AbsolutePosition.y + 4) * unit;
    if (!rows.length || rows.at(-1).y !== y) rows.push({ y, top:y-2*unit, bottom:base+2*unit, measures:[] });
    const row = rows.at(-1);
    const el = document.createElement('button');
    el.className = 'paperBar';
    el.setAttribute('aria-label', k ? 'Такт '+k : 'Затакт');
    el.onclick = () => tap(k);
    el.append(document.createElement('span'));
    el.firstChild.textContent = k || '↑';
    Object.assign(el.style, { left:x+'px', width:width+'px' });
    fragment.append(el);
    const m = { k, el, x, y, base, width, points:[], notes:[], staffs:[] };
    measures.push(m);
    row.measures.push(m);
    const times = new Map(), labels = new Map();
    m.labels = labels;
    for (const [si,staff] of staffs.entries()) {
      const hand = si ? 'L' : 'R';
      const group = staff.staffEntries.flatMap(e=>e.graphicalVoiceEntries).find(v=>v.notes.length)?.notes[0].getSVGGElement()?.closest('.vf-measure');
      if (group) m.staffs.push({ hand, group });
      for (const entry of staff.staffEntries) {
        const t = start + entry.relInMeasureTimestamp.RealValue * 4;
        for (const voice of entry.graphicalVoiceEntries) for (const graphic of voice.notes) {
          const pt = graphic.PositionAndShape.AbsolutePosition;
          const cx = pt.x * unit;
          if (!times.has(t)) times.set(t,cx);
          row.top = Math.min(row.top, (pt.y-1.8)*unit);
          row.bottom = Math.max(row.bottom, (pt.y+1.8)*unit);
          if (graphic.sourceNote.isRest()) continue;
          // OSMD counts semitones from C0, MIDI from C-1.
          const midi = graphic.sourceNote.halfTone + 12;
          const options = byPitch.get(hand + midi) || [];
          const n = options.find(n => original ? Math.abs(n.t-t)<0.01 : Math.round(n.t*8) === Math.round(t*8))
            || options.find(n => n.t < t && n.t+n.d > t+0.001);
          const node = graphic.getNoteheadSVGs()[graphic.vfnoteIndex] || graphic.getNoteheadSVGs()[0];
          if (n && node) m.notes.push({ n, node });
          if (S.sheetLabels !== 'none') {
            const key = hand + t;
            if (!labels.has(key)) labels.set(key,{ cx, hand, names:[] });
            labels.get(key).names.push(noteName(midi,S.sheetLabels,false,song.flats));
          }
        }
      }
    }
    m.points = [...times].sort((a,b)=>a[0]-b[0]);
  }
  for (const row of rows) {
    row.top -= song.print?.harmony ? 24 : 10;
    if (S.sheetLabels !== 'none') {
      row.top -= 27;
      row.bottom += 40;
    }
    for (const m of row.measures) {
      for (const {cx,hand,names} of m.labels.values()) {
        const label = document.createElement('span');
        label.className = 'pitchName';
        label.textContent = names.join('·');
        label.style.left = cx+'px';
        label.style.top = (hand==='R' ? row.top+14 : row.bottom-15)+'px';
        fragment.append(label);
      }
      m.el.style.top = row.top+'px';
      m.el.style.height = (row.bottom-row.top)+'px';
    }
  }
  bars.replaceChildren(fragment);
  paginate();
}

async function render(id) {
  const target = $('#engraving');
  source = 'Подготовка нот…';
  sync();
  paper.style.visibility = 'hidden';
  measures = []; pages = [];
  $('#pageNumber').textContent = '…';
  try {
    const Renderer = await loadRenderer();
    let xml = song.hasOriginal && await readOriginal(song.id).catch(()=>null);
    while (id === revision) {
      try {
        target.replaceChildren();
        const os = new Renderer(target, { autoResize:false, drawTitle:false, drawComposer:false,
          drawSubtitle:false, drawCredits:false, drawPartNames:false, drawMeasureNumbers:false,
          autoBeam:!xml, disableCursor:true, backend:'svg' });
        await os.load(xml || toMusicXML(song));
        if (id !== revision) return;
        if (S.sheetLabels !== 'none') {
          os.EngravingRules.MinSkyBottomDistBetweenSystems = 10;
          os.EngravingRules.PageTopMargin = 9;
          os.EngravingRules.PageBottomMargin = 10;
        }
        os.Zoom = S.sheetZoom;
        os.render();
        indexScore(os, !!xml);
        source = xml ? 'MusicXML' : 'Ноты построены автоматически';
        break;
      } catch (error) {
        if (id !== revision) return;
        if (!xml) throw error;
        measures = [];
        xml = null;
      }
    }
    if (id !== revision) return;
    showPage(0);
    lastPos = undefined;
    paper.style.visibility = '';
    sync();
  } catch (error) {
    if (id !== revision) return;
    measures = []; pages = [];
    source = 'Не удалось отобразить ноты. Переключитесь на полоски.';
    console.warn(error);
    sync();
  }
}

function positionCursor(m, t) {
  const points = m.points;
  let left = points[0] || [t,m.x+12], right = [barTime(song,m.k+1),m.x+m.width];
  for (const pt of points) {
    if (pt[0] > t) { right = pt; break; }
    left = pt;
  }
  const f = clamp((t-left[0])/(right[0]-left[0] || 1),0,1);
  head.style.left = (left[1]+f*(right[1]-left[1]))+'px';
  head.style.top = (m.y-10)+'px';
  head.style.height = (m.base-m.y+20)+'px';
}

export function drawSheet() {
  if (!S.notation || !view.w) return;
  const size = [view.w,S.sheetZoom,S.sheetLabels].join('/');
  if (song !== engine.song || layout !== size) {
    if (song !== engine.song) cancelSelection();
    song = engine.song;
    layout = size;
    render(++revision);
  }
  const bottom = (S.sheetKeys ? view.kbH : 0)+'px';
  if ($('#notation').style.bottom !== bottom) $('#notation').style.bottom = bottom;
  if (!pages.length) return;
  if (height !== frame.clientHeight) repaginate();
  const t = Math.max(engine.pos, engine.countUntil);
  const k = measureAt(song,t);
  const m = measures[k - (song.pickup ? 0 : 1)];
  if (!m) return;
  if (engine.playing && selecting) cancelSelection();
  if (lastPos !== t || engine.playing !== wasPlaying) {
    if (m.page !== page && (engine.playing || lastPos !== t)) showPage(m.page);
    positionCursor(m,t);
    lastPos = t;
    wasPlaying = engine.playing;
  }
  const count = $('#sheetCount');
  const remaining = Math.ceil((engine.countUntil-engine.pos)/engine.beatLen());
  if (count.hidden !== (remaining <= 0)) count.hidden = remaining <= 0;
  if (remaining > 0 && count.textContent !== String(remaining)) count.textContent = remaining;
  const { on, a, b } = engine.loop;
  for (const bar of pages[page].measures) {
    bar.el.classList.toggle('chosen',on && Math.max(1,bar.k)>=a && bar.k<=b);
    bar.el.classList.toggle('anchor',anchor===bar.k);
    for (const staff of bar.staffs) {
      const dim = S.mode !== 'listen' && S.hands !== 'both' && staff.hand !== S.hands;
      if (staff.dim !== dim) { staff.group.style.opacity = dim ? '0.27' : ''; staff.dim = dim; }
    }
    for (const item of bar.notes) {
      const { n,node } = item;
      const color = n.state ? palette[n.state] : S.sheetColors ? palette[n.hand] : '';
      if (item.color === color) continue;
      for (const path of node.querySelectorAll('path')) path.style.fill = color;
      item.color = color;
    }
  }
}
