import { palette as COL } from './theme.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { $, clamp, isBlack, noteName, lowerBound } from './utils.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { barTime, measureAt, isBarStart } from './score.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { S } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { metro } from './audio.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { input } from './midi.js?v=a4165e6920a9b724de48b09867610e221d87ee41';
import { engine } from './engine.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

/* ===================== отрисовка ===================== */
function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
const view = {
  cv: null, c: null, w: 0, h: 0, dpr: 1, keys: [], keyOf: {}, hitY: 0, kbH: 0, ppb: 60, ww: 20,
  init() {
    this.cv = $('#cv'); this.c = this.cv.getContext('2d');
    const r = () => this.resize();
    if (window.ResizeObserver) new ResizeObserver(r).observe($('#stage'));
    window.addEventListener('resize', r); window.addEventListener('orientationchange', () => setTimeout(r, 200));
  },
  resize() {
    const r = $('#stage').getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = window.devicePixelRatio || 1; this.w = r.width; this.h = r.height;
    this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr);
    this.layoutKeys();
  },
  layoutKeys() {
    const s = engine.song; let lo = 21, hi = 108;
    if (S.range !== 'full' && s && s.notes.length) {
      lo = 12 * Math.floor((s.min - 1) / 12); hi = 12 * Math.ceil((s.max + 1) / 12);
      while (hi - lo < 24) { if (lo - 12 >= 21) lo -= 12; else hi += 12; }
      lo = Math.max(21, lo); hi = Math.min(108, hi);
    }
    const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
    const ww = this.w / whites.length; this.ww = ww;
    this.kbH = Math.round(clamp(ww * 4.4, 90, this.h * 0.3));
    this.hitY = this.h - this.kbH;
    this.keys = []; this.keyOf = {};
    let wi = 0;
    for (let m = lo; m <= hi; m++) {
      let k;
      if (!isBlack(m)) { k = { m, black: false, x: wi * ww, w: ww }; wi++; }
      else { const bw = ww * 0.6; k = { m, black: true, x: wi * ww - bw / 2, w: bw }; }
      this.keys.push(k); this.keyOf[m] = k;
    }
  },
  keyAt(x, y) {
    if (y < this.hitY + this.kbH * 0.62) for (const k of this.keys) if (k.black && x >= k.x && x <= k.x + k.w) return k.m;
    for (const k of this.keys) if (!k.black && x >= k.x && x < k.x + k.w) return k.m;
    return null;
  },
  draw() {
    const c = this.c, s = engine.song, W = this.w, H = this.h;
    if (!W) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = COL.roll; c.fillRect(0, 0, W, H);
    if (!s) return;
    const hitY = this.hitY, pos = engine.pos;
    const visBeats = Math.max(4, s.mlen * 2) / S.zoom;
    const ppb = hitY / visBeats; this.ppb = ppb;

    // дорожки
    for (const k of this.keys) {
      if (k.black) { c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(k.x, 0, k.w, hitY); }
      else if (k.m % 12 === 0 || k.m % 12 === 5) { c.fillStyle = k.m % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)'; c.fillRect(Math.round(k.x), 0, 1, hitY); }
    }
    // зона повтора
    if (engine.loop.on) {
      const ya = hitY - (engine.rangeStart() - pos) * ppb, yb = hitY - (engine.rangeEnd() - pos) * ppb;
      const top = Math.max(0, yb), bot = Math.min(hitY, ya);
      if (bot > top) { c.fillStyle = 'rgba(139,151,255,0.07)'; c.fillRect(0, top, W, bot - top); }
    }
    // доли и такты
    const bl = engine.beatLen();
    c.fillStyle = 'rgba(255,255,255,0.035)';
    for (let t = s.pickup + Math.ceil((pos - s.pickup) / bl) * bl; ; t += bl) {
      const y = hitY - (t - pos) * ppb; if (y < 0) break;
      if (!isBarStart(s, t)) c.fillRect(0, Math.round(y), W, 1);
    }
    c.font = '600 12px -apple-system,system-ui,sans-serif'; c.textBaseline = 'bottom'; c.textAlign = 'left';
    for (let k = Math.max(1, measureAt(s, Math.max(0, pos))); k <= s.measures + 1; k++) {
      const y = hitY - (barTime(s, k) - pos) * ppb;
      if (y < 0) break; if (y > hitY + 0.5) continue;
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, Math.round(y), W, 1);
      if (k <= s.measures) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillText(String(k), 6, y - 3); }
    }
    // ноты
    const g = S.mode === 'wait' ? engine.groups[engine.gi] : null;
    const hintG = g && (!engine.playing || pos >= g.t - 0.02) ? g : null;
    const tMax = pos + visBeats + 0.01;
    const labelMode = S.labels;
    for (let i = lowerBound(s.notes, pos - 16); i < s.notes.length; i++) {
      const n = s.notes[i];
      if (n.t > tMax) break;
      if (n.t + n.d < pos - 0.001) continue;
      const k = this.keyOf[n.midi]; if (!k) continue;
      const yb = hitY - (n.t - pos) * ppb, yt = yb - n.d * ppb, ybc = Math.min(yb, hitY);
      if (ybc - yt < 1) continue;
      const pr = engine.practiced(n);
      let fill = n.hand === 'L' ? COL.L : COL.R;
      c.globalAlpha = (pr || S.mode === 'listen') ? 1 : 0.32;
      if (n.state === 'hit') fill = COL.hit; else if (n.state === 'miss') fill = COL.miss;
      const pad = Math.min(k.black ? 1 : 2, k.w*.09), x = k.x + pad, w = k.w - pad * 2, h = ybc - yt - 1;
      rr(c, x, yt, w, h, Math.min(6, w / 3)); c.fillStyle = fill; c.fill();
      c.lineWidth=Math.min(1.6,w*.15); c.strokeStyle='#321c2a'; c.stroke();
      if(w>9 && h>26){
        c.fillStyle='rgba(63,29,42,.62)';
        const mid=x+w/2;
        c.fillRect(mid-(n.hand==='L'?3:1),yt+5,2,5);
        if(n.hand==='L') c.fillRect(mid+1,yt+5,2,5);
      }
      if (hintG && hintG.notes.includes(n) && !hintG.got.has(n.midi)) { c.lineWidth = Math.min(2.5,w*.19); c.strokeStyle = '#fff'; c.stroke(); }
      if (labelMode !== 'none' && w >= 13 && h >= 15) {
        const lbl = noteName(n.midi, labelMode, false, s.flats);
        const fs = Math.min(13, Math.max(9, w * (lbl.length > 3 ? 0.3 : 0.42)));
        c.font = `700 ${fs}px -apple-system,system-ui,sans-serif`; c.textAlign = 'center';
        const tw = c.measureText(lbl).width;
        if (tw > w - 2) c.font = `700 ${Math.max(7, fs * (w - 2) / tw)}px -apple-system,system-ui,sans-serif`;
        c.fillStyle = 'rgba(0,0,0,0.62)'; c.fillText(lbl, x + w / 2, Math.min(yb, hitY) - 4);
      }
      c.globalAlpha = 1;
    }
    // линия удара
    const grd = c.createLinearGradient(0, hitY - 14, 0, hitY);
    grd.addColorStop(0, 'rgba(139,151,255,0)'); grd.addColorStop(1, 'rgba(139,151,255,0.35)');
    c.fillStyle = grd; c.fillRect(0, hitY - 14, W, 14);
    c.fillStyle=COL.strike; c.fillRect(0,hitY-3,W,3);
    // клавиатура
    const sounding = new Map(); for (const n of engine.active) sounding.set(n.midi, n.hand);
    const keyFill = (k) => {
      const st = input.held.get(k.m);
      if (st) return st === 'ok' ? COL.hit : st === 'bad' ? COL.wrong : COL.free;
      if (hintG && hintG.need.has(k.m) && !hintG.got.has(k.m)) return hintG.notes.find(n => n.midi === k.m).hand === 'L' ? COL.L : COL.R;
      if (sounding.has(k.m)) return sounding.get(k.m) === 'L' ? '#f8c98f' : '#9fd8f7';
      return null;
    };
    const kh = this.kbH;
    c.fillStyle = '#321e2a'; c.fillRect(0, hitY, W, kh);
    for (const k of this.keys) {
      if (k.black) continue;
      const f = keyFill(k);
      rr(c, k.x + 0.75, hitY + 1, k.w - 1.5, kh - 2, Math.min(5, k.w / 5));
      c.fillStyle = f || COL.ivory; c.fill();
      if (!f) { c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(k.x + 0.75, hitY + 1, k.w - 1.5, 5); }
      c.lineWidth=1; c.strokeStyle='#361d2c'; c.stroke();
      c.fillStyle='rgba(89,37,45,.24)'; c.fillRect(k.x+2,H-6,k.w-4,4);
      const showName = labelMode !== 'none' && (k.m % 12 === 0 || f);
      if (showName && k.w >= 14) {
        c.font = `${k.m === 60 ? 800 : 600} ${Math.min(12, k.w * 0.34)}px -apple-system,system-ui,sans-serif`;
        c.textAlign = 'center'; c.fillStyle = f ? 'rgba(0,0,0,0.7)' : (k.m === 60 ? '#5560c8' : '#665263');
        c.fillText(noteName(k.m, labelMode, k.m % 12 === 0, s.flats), k.x + k.w / 2, hitY + kh - 10);
      }
    }
    for (const k of this.keys) {
      if (!k.black) continue;
      const f = keyFill(k), bh = kh * 0.62;
      rr(c, k.x, hitY, k.w, bh, Math.min(4, k.w / 4));
      c.fillStyle = f || COL.ebony; c.fill();
      c.strokeStyle='#231421'; c.lineWidth=1.6; c.stroke();
      if (!f) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(k.x + 2, hitY + bh - 8, k.w - 4, 4); }
    }
    // индикатор отдельного метронома
    if (metro.timer) {
      const n = s.time[0], cur = metro.current(), dot = 16, gap = 10;
      const label = `♩ = ${Math.round(s.bpm * engine.tempo)}`;
      c.font = '700 17px -apple-system,system-ui,sans-serif';
      const lw = c.measureText(label).width;
      const pw = 28 + lw + 18 + n * dot + (n - 1) * gap, ph = 44, px = (W - pw) / 2, py = 68;
      rr(c, px, py, pw, ph, 12); c.fillStyle = 'rgba(15,17,23,0.85)'; c.fill();
      c.lineWidth = 1; c.strokeStyle = '#2b303c'; c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#eceef4'; c.fillText(label, px + 14, py + ph / 2);
      for (let i = 0; i < n; i++) {
        const x = px + 14 + lw + 18 + i * (dot + gap) + dot / 2, on = cur && cur.b === i;
        c.beginPath(); c.arc(x, py + ph / 2, on ? dot / 2 + 2 : dot / 2 - 2, 0, Math.PI * 2);
        c.fillStyle = on ? (i === 0 ? '#8b97ff' : '#5ccf7a') : '#3a4050'; c.fill();
      }
      c.textBaseline = 'bottom';
    }
    // отсчёт
    if (engine.playing && pos < engine.countUntil) {
      const left = Math.ceil((engine.countUntil - pos) / bl - 1e-6);
      c.font = '800 120px -apple-system,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillText(String(left), W / 2, hitY / 2);
      c.textBaseline = 'bottom';
    }
    // Keep the starting hint above the roll, clear of every note.
    const atStart=!engine.playing && !metro.timer && Math.abs(pos-engine.rangeStart())<1e-6;
    const message=atStart ? (S.mode==='wait' ? 'Сыграйте первую ноту или нажмите ▶︎' :
      S.mode==='tempo' ? 'Нажмите ▶︎ для отсчёта' : 'Нажмите ▶︎, чтобы послушать') : '';
    if (message !== this.lastHint) { $('#guide').textContent=message; this.lastHint=message; }
  }
};

export { view };
