import { LEVELS } from './levels.js';
import { canDrop } from './rules.js';
import { ART, svgFor } from './art.js';

const UNDO_PER_LEVEL = 3;
const PRAISE = ['Nice!', 'Great!', 'Awesome!', 'Amazing!', 'Ocean Master!'];
const $ = id => document.getElementById(id);

const store = {
  get(k, d) { try { const v = localStorage.getItem('seasort.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('seasort.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

let lv, cols, pockets, sel, history, undos, moves, over, busy, combo, fx;

function load(n) {
  lv = LEVELS[n - 1];
  cols = lv.cols.map(s => [...s].map((t, i) => ({ t, h: i < s.length - lv.reveal })));
  pockets = Array(lv.pockets).fill(null);
  sel = null; history = []; undos = UNDO_PER_LEVEL; moves = 0; over = false; busy = false; combo = 0; fx = {};
  store.set('current', n);
  $('lvlName').textContent = 'Level ' + lv.n;
  $('lvlRule').textContent = `${lv.pockets} pocket${lv.pockets > 1 ? 's' : ''} · ` + (lv.pocketReturn ? 'take back any time' : 'locked: match only');
  $('overlay').hidden = true;
  render();
}

const snapshot = () => JSON.stringify({ cols, pockets, moves, combo });

function group(c) {
  if (!c.length) return 0;
  const t = c[c.length - 1].t; let n = 0;
  for (let i = c.length - 1; i >= 0 && !c[i].h && c[i].t === t; i--) n++;
  return n;
}
const types = c => c.map(x => x.t);
const complete = c => c.length === lv.per && c.every(x => x.t === c[0].t);

function selType() {
  if (!sel) return null;
  if (sel.k === 'p') return pockets[sel.i];
  const c = cols[sel.i]; return c[c.length - 1].t;
}

function targets() {
  const out = new Set();
  if (!sel) return out;
  const t = selType();
  cols.forEach((c, j) => {
    if (sel.k === 'c' && sel.i === j) return;
    if (canDrop(types(c), t, lv.cap, sel.k === 'p' && !lv.pocketReturn)) out.add('c' + j);
  });
  if (sel.k === 'c') { const f = pockets.indexOf(null); if (f >= 0) out.add('p' + f); }
  return out;
}

function tap(k, i) {
  if (over || busy) return;
  if (!sel) {
    if (k === 'c' && cols[i].length) sel = { k, i };
    else if (k === 'p' && pockets[i] != null) sel = { k, i };
    else return;
    if (!targets().size) { sel = null; nope(k, i, 'Nowhere to put this one'); return; }
    sfx('pick'); buzz(8); render(); return;
  }
  if (sel.k === k && sel.i === i) { sel = null; render(); return; }
  const tg = targets();
  if (k === 'p' && pockets[i] == null && sel.k === 'c') i = pockets.indexOf(null);
  if (!tg.has(k + i)) {
    const canPick = (k === 'c' && cols[i].length) || (k === 'p' && pockets[i] != null);
    if (canPick) { sel = null; tap(k, i); return; }
    nope(k, i, k === 'c' ? 'Only the same creature can stack' : 'Pockets are full'); return;
  }
  history.push(snapshot());
  fx = { land: null, flip: [] };
  let dstCol = -1;
  if (sel.k === 'c' && k === 'c') {
    const src = cols[sel.i], dst = cols[i];
    let n = Math.min(group(src), lv.cap - dst.length);
    fx.land = { k: 'c', i, n };
    while (n-- > 0) dst.push(src.pop());
    dstCol = i;
  } else if (sel.k === 'c' && k === 'p') {
    pockets[i] = cols[sel.i].pop().t; fx.land = { k: 'p', i, n: 1 };
  } else {
    cols[i].push({ t: pockets[sel.i], h: false }); pockets[sel.i] = null;
    fx.land = { k: 'c', i, n: 1 }; dstCol = i;
  }
  moves++; sel = null;
  cols.forEach((c, j) => { if (c.length && c[c.length - 1].h) { c[c.length - 1].h = false; fx.flip.push(j); } });
  sfx('drop'); buzz(10);
  if (fx.flip.length) setTimeout(() => sfx('flip'), 120);

  if (dstCol >= 0 && complete(cols[dstCol])) {
    combo++;
    render();
    clearColumn(dstCol);
    return;
  }
  combo = 0;
  render();
  check();
}

function clearColumn(j) {
  busy = true;
  const colEl = $('board').children[j];
  colEl.classList.add('clearing');
  const t = cols[j][0].t;
  setTimeout(() => {
    const r = colEl.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height * .6, ART[t].bg, 26);
    floatText(PRAISE[Math.min(combo - 1, PRAISE.length - 1)] + (combo > 1 ? ` x${combo}` : ''), r.left + r.width / 2, r.top + r.height * .4);
    sfx('clear'); buzz([20, 30, 20]);
    cols[j] = [];
    fx = {};
    busy = false;
    render();
    check();
  }, 420);
}

function nope(k, i, msg) {
  sfx('nope'); buzz(40); toast(msg);
  const el = k === 'c' ? $('board').children[i] : $('pockets').children[i];
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  render();
}

function anyMove() {
  const free = pockets.includes(null);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i]; if (!c.length) continue;
    if (free) return true;
    const t = c[c.length - 1].t;
    for (let j = 0; j < cols.length; j++) if (i !== j && canDrop(types(cols[j]), t, lv.cap)) {
      if (!cols[j].length && group(c) === c.length) continue;
      return true;
    }
  }
  for (const t of pockets) if (t != null)
    for (const d of cols) if (canDrop(types(d), t, lv.cap, !lv.pocketReturn)) return true;
  return false;
}

function starsFor(m) { return m <= lv.par ? 3 : m <= Math.round(lv.par * 1.4) ? 2 : 1; }

function check() {
  const won = pockets.every(p => p == null) && cols.every(c => !c.length);
  if (won) {
    over = true;
    const stars = starsFor(moves);
    const best = store.get('stars', {});
    best[lv.n] = Math.max(best[lv.n] || 0, stars); store.set('stars', best);
    const last = lv.n === LEVELS.length;
    sfx('win'); buzz([30, 40, 30, 40, 60]); confetti();
    setTimeout(() => showOverlay('win', 'Level cleared!', `${moves} moves · 3★ at ${lv.par} or fewer`,
      last ? [['Play again', () => load(lv.n)]] : [['Next level ▶', () => load(lv.n + 1)], ['Replay', () => load(lv.n), true]], stars), 700);
    return;
  }
  if (!anyMove()) {
    over = true;
    sfx('lose'); buzz(150);
    const btns = [['Try again', () => load(lv.n)], ['⇅ Flip the board (beta)', () => { $('overlay').hidden = true; over = false; flip('button'); }, true]];
    if (undos > 0 && history.length) btns.unshift([`Undo (${undos} left)`, () => { $('overlay').hidden = true; undo(); }]);
    showOverlay('🫧', 'Out of moves', 'No tile can stack and the pockets are full.', btns);
  }
}

function undo() {
  if (!history.length || undos <= 0 || busy) return;
  const s = JSON.parse(history.pop());
  cols = s.cols; pockets = s.pockets; moves = s.moves; combo = s.combo;
  undos--; sel = null; over = false; fx = {}; sfx('undo'); render();
}

function tileEl(x) {
  const d = document.createElement('div');
  if (x.h) { d.className = 'tile hidden'; d.innerHTML = '<span>?</span>'; }
  else { d.className = 'tile'; d.innerHTML = svgFor(x.t); d.style.background = ART[x.t].bg; }
  return d;
}

function render() {
  const tg = targets();
  const b = $('board'); b.innerHTML = '';
  b.style.setProperty('--cols', cols.length);
  b.style.setProperty('--cap', lv.cap);
  cols.forEach((c, i) => {
    const col = document.createElement('div');
    col.className = 'col' + (tg.has('c' + i) ? ' target' : '');
    const g = sel && sel.k === 'c' && sel.i === i ? group(c) : 0;
    c.forEach((x, idx) => {
      const el = tileEl(x);
      if (idx >= c.length - g) el.classList.add('lift');
      if (fx.land && fx.land.k === 'c' && fx.land.i === i && idx >= c.length - fx.land.n) el.classList.add('land');
      if (fx.flip && fx.flip.includes(i) && idx === c.length - 1) el.classList.add('flip');
      col.appendChild(el);
    });
    if (complete(c)) col.classList.add('done');
    col.onclick = () => tap('c', i);
    b.appendChild(col);
  });
  const p = $('pockets'); p.innerHTML = '';
  pockets.forEach((t, i) => {
    const s = document.createElement('div');
    s.className = 'pocket' + (tg.has('p' + i) ? ' target' : '') + (sel && sel.k === 'p' && sel.i === i ? ' sel' : '') + (!lv.pocketReturn ? ' locked' : '');
    if (t != null) {
      const el = tileEl({ t, h: false });
      if (fx.land && fx.land.k === 'p' && fx.land.i === i) el.classList.add('land');
      s.appendChild(el);
    }
    s.onclick = () => tap('p', i);
    p.appendChild(s);
  });
  const left = cols.reduce((n, c) => n + c.length, 0) + pockets.filter(x => x != null).length;
  const total = lv.cols.join('').length;
  $('progress').style.width = (100 * (total - left) / total) + '%';
  $('moves').innerHTML = `Moves ${moves}<br><small>★★★ ≤ ${lv.par}</small>`;
  $('undoLeft').textContent = `(${undos})`;
  $('btnUndo').disabled = !history.length || undos <= 0 || over;
  $('btnSound').textContent = muted ? '🔇' : '🔊';
}

function showOverlay(emoji, title, text, btns, stars) {
  const e = $('ovEmoji');
  if (stars) {
    e.innerHTML = [1, 2, 3].map(n => `<span class="star ${n <= stars ? 'on' : ''}" style="animation-delay:${n * .18}s">★</span>`).join('');
  } else e.textContent = emoji;
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  const w = $('ovBtns'); w.innerHTML = '';
  for (const [label, fn, secondary] of btns) {
    const bt = document.createElement('button'); bt.textContent = label;
    if (secondary) bt.className = 'secondary';
    bt.onclick = fn; w.appendChild(bt);
  }
  $('overlay').hidden = false;
}

function openPicker() {
  const stars = store.get('stars', {});
  const g = $('levelGrid'); g.innerHTML = '';
  const unlocked = Math.max(1, ...Object.keys(stars).map(Number).map(n => n + 1));
  LEVELS.forEach(l => {
    const bt = document.createElement('button');
    bt.innerHTML = `${l.n}<small>${stars[l.n] ? '★'.repeat(stars[l.n]) : '&nbsp;'}</small>`;
    bt.disabled = l.n > unlocked;
    bt.className = stars[l.n] ? 'cleared' : '';
    bt.onclick = () => { $('levelPicker').hidden = true; load(l.n); };
    g.appendChild(bt);
  });
  $('levelPicker').hidden = false;
}

// ---------- effects ----------
const fxCanvas = $('fx'), ctx = fxCanvas.getContext('2d');
let parts = [], raf = 0;
function sizeCanvas() { const d = devicePixelRatio || 1; fxCanvas.width = innerWidth * d; fxCanvas.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', sizeCanvas); sizeCanvas();
function burst(x, y, color, n) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, r: 3 + Math.random() * 5,
      c: k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#ffd34d' : color, bubble: k % 4 === 0 });
  }
  loop();
}
function confetti() {
  const cs = ['#ffd34d', '#ff5d8f', '#45d0c2', '#8fd6ff', '#c98af0', '#ff8c4b'];
  for (let k = 0; k < 120; k++) parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - .5) * 3,
    vy: 2 + Math.random() * 3, life: 2.2, r: 4 + Math.random() * 4, c: cs[k % cs.length], rect: true, rot: Math.random() * 6 });
  loop();
}
function loop() {
  if (raf) return;
  const step = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += p.rect ? .03 : .15; p.life -= p.rect ? .008 : .025;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.rect) { p.rot += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); }
      else if (p.bubble) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.stroke(); }
      else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(step); else { raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  raf = requestAnimationFrame(step);
}
function floatText(txt, x, y) {
  const d = document.createElement('div'); d.className = 'float'; d.textContent = txt;
  d.style.left = x + 'px'; d.style.top = y + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1100);
}
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1200); }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { /* ignore */ } }

// ---------- sound (generated, no files) ----------
let ac, muted = store.get('muted', false);
function tone(f, d, type = 'sine', vol = .12, delay = 0) {
  const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d);
  o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + d);
}
function sfx(name) {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    ({
      pick: () => tone(660, .08),
      drop: () => tone(440, .1, 'triangle'),
      flip: () => tone(880, .06, 'square', .05),
      clear: () => [523, 659, 784, 1047].forEach((f, k) => tone(f, .18, 'triangle', .12, k * .07)),
      win: () => [523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, .3, 'triangle', .12, k * .1)),
      nope: () => tone(160, .15, 'sawtooth', .06),
      lose: () => [392, 330, 262].forEach((f, k) => tone(f, .25, 'triangle', .1, k * .15)),
      undo: () => tone(520, .08, 'sine', .08),
    })[name]();
  } catch { /* audio unavailable */ }
}

// ---------- beta: flip every column (button, or turn the phone upside down) ----------
function flip(source) {
  if (over || busy) return;
  if (!cols.some(c => c.length > 1)) { toast('Nothing to flip'); return; }
  history.push(snapshot());
  sel = null; combo = 0; moves++;
  cols = cols.map(c => c.slice().reverse());
  fx = { flip: [] };
  cols.forEach((c, j) => { if (c.length && c[c.length - 1].h) { c[c.length - 1].h = false; fx.flip.push(j); } });
  const b = $('board'); b.classList.remove('flipping'); void b.offsetWidth; b.classList.add('flipping');
  sfx('flip'); setTimeout(() => sfx('drop'), 150); buzz([15, 40, 15]);
  if (source === 'tilt') toast('Flipped!');
  render(); check();
}
let tiltArmed = true, tiltOn = false;
function startTilt() {
  if (tiltOn) return;
  tiltOn = true;
  addEventListener('deviceorientation', e => {
    if (e.beta == null) return;
    if (tiltArmed && e.beta < -50) { tiltArmed = false; flip('tilt'); }
    else if (!tiltArmed && e.beta > 25) tiltArmed = true;
  });
}
async function enableTilt() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      if (await DeviceOrientationEvent.requestPermission() !== 'granted') return;
    }
    startTilt();
  } catch { /* no sensor */ }
}
if (typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission) startTilt();
$('btnFlip').onclick = () => { enableTilt(); flip('button'); };

$('btnUndo').onclick = undo;
$('btnRestart').onclick = () => load(lv.n);
$('btnLevels').onclick = openPicker;
$('btnClosePicker').onclick = () => { $('levelPicker').hidden = true; };
$('btnSound').onclick = () => { muted = !muted; store.set('muted', muted); render(); };

load(Math.min(store.get('current', 1), LEVELS.length));
if (!store.get('seenHelp2', false)) {
  store.set('seenHelp2', true);
  showOverlay('🐠', 'Sea Sort', 'Tap a column, then tap where its top creature goes. Creatures only stack on the same kind. Stuck? Park one in a pocket. Complete a set to clear it — clear the whole board to win!', [['Play', () => { $('overlay').hidden = true; }]]);
}
