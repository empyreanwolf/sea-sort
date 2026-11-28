import { LEVELS } from './levels.js';
import { canDrop, isComplete, BUBBLE } from './rules.js';
import { generate } from './levelgen.js';
import { svgFor, DECOR, decorSvg } from './art.js';
import { SCENERY } from './scenery.js';
import { WORLDS, LEVELS_PER_WORLD, worldForLevel, worldIndexForLevel, tileArt, tileSvg } from './themes.js';
import { audio, sfx, startMusic, stopMusic } from './audio.js';
import { burst, confetti, floatText } from './fx.js';
import { openAquarium, closeAquarium, renderCollection, pickDecoration } from './aquarium.js';

const ONBOARDING = 15;          // levels 1–15: free rewinds, unlimited undo, never lose your streak
const UNDO_PER_LEVEL = 3;
const STREAK_GOAL = 5;          // win 5 in a row → treasure chest
const PRAISE = ['Nice!', 'Great!', 'Awesome!', 'Amazing!', 'Ocean Master!'];
const TIPS = {
  1: 'Tap a column, then tap where its top creature goes — or just drag it!',
  2: 'Stuck? Park a creature in a pocket and take it back later.',
  7: '"?" tiles flip over when they reach the top.',
  10: 'Bubbles are wild 🫧 — they stack with anything and finish any set.',
  16: 'Challenge levels! Fail here and your win streak resets.',
  18: 'Red pockets are locked: creatures in them can only go onto a match.',
};
const L1_HINT = [[{ k: 'c', i: 0 }, { k: 'p', i: 0 }], [{ k: 'c', i: 2 }, { k: 'c', i: 0 }], [{ k: 'c', i: 1 }, { k: 'c', i: 2 }], [{ k: 'p', i: 0 }, { k: 'c', i: 1 }]];
const $ = id => document.getElementById(id);

const store = {
  get(k, d) { try { const v = localStorage.getItem('seasort.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('seasort.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};
audio.music = store.get('music', true);
audio.sound = store.get('sound', true);

let world = WORLDS[0];
let lv, cols, pockets, sel, history, undos, moves, over, busy, combo, hintOn, flipFx;
const onboarding = () => !lv.daily && lv.n <= ONBOARDING;

// ---------- level setup ----------
function applyWorld(w) {
  world = w;
  document.body.style.background = w.bg;
  $('scenery').innerHTML = SCENERY[w.id] || '';
  document.body.dataset.fx = w.fx;
  document.querySelector('meta[name=theme-color]').content = w.bg.match(/#[0-9a-f]{6}/i)[0];
}
function setup(level) {
  lv = level;
  applyWorld(lv.daily ? lv.world : worldForLevel(lv.n));
  cols = lv.cols.map(s => [...s].map((t, i) => ({ t, h: i < s.length - lv.reveal })));
  pockets = Array(lv.pockets).fill(null);
  sel = null; history = []; undos = onboarding() ? Infinity : UNDO_PER_LEVEL; moves = 0; over = false; busy = false; combo = 0;
  hintOn = !lv.daily && lv.n === 1; flipFx = [];
  $('lvlName').textContent = lv.daily ? 'Daily Puzzle' : `${world.icon} Level ${lv.n}`;
  $('lvlRule').textContent = (lv.daily ? lv.dateLabel + ' · ' : world.name + ' · ') + `${lv.pockets} pocket${lv.pockets > 1 ? 's' : ''}` + (lv.pocketReturn ? '' : ' · locked');
  $('overlay').hidden = true;
  const tip = lv.daily ? (store.get('seenDailyTip', false) ? '' : 'A new puzzle every day — come back tomorrow to grow your streak 🔥') : TIPS[lv.n];
  if (lv.daily) store.set('seenDailyTip', true);
  let tipText = tip;
  if (!tipText && !lv.daily && lv.n >= 3 && !store.get('seenRotateTip', false)) { store.set('seenRotateTip', true); tipText = '📱 New! Turn your phone upside down and back — the tiles fall and every column flips.'; }
  $('tip').hidden = !tipText; $('tip').textContent = tipText || '';
  render();
}
function loadLevel(n) {
  store.set('current', n); store.set('mode', 'level'); setup(LEVELS[n - 1]);
  const wi = worldIndexForLevel(n), seen = store.get('seenWorlds', []);
  if (!seen.includes(wi)) { seen.push(wi); store.set('seenWorlds', seen); worldSplash(wi); }
}
function worldSplash(wi) {
  const w = WORLDS[wi];
  const box = document.createElement('div'); box.className = 'worldSplash'; box.style.background = w.bg;
  const tiles = 'abcde'.split('').map((t, k) => `<div class="wsTile" style="--c:${tileArt(w, t).bg};animation-delay:${.25 + k * .08}s">${tileSvg(w, t)}</div>`).join('');
  box.innerHTML = `<div class="wsInner"><small>World ${wi + 1} of ${WORLDS.length}</small><h1>${w.icon} ${w.name}</h1><div class="wsTiles">${tiles}</div><button>Let's go!</button></div>`;
  document.body.appendChild(box);
  sfx('chest'); confetti(50);
  box.querySelector('button').onclick = () => { box.classList.add('out'); setTimeout(() => box.remove(), 300); };
}

function todayKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function loadDaily() {
  const key = todayKey();
  let cached = store.get('dailyLv', null);
  if (!cached || cached.date !== key) {
    const g = generate({ types: 6, per: 4, pockets: 2, pocketReturn: true, reveal: 2, bubbles: 1 }, +key.replace(/-/g, ''),
      { parTries: 4, limit: 80000, parLimit: 20000, beamWidth: 500 });
    cached = { date: key, lv: g };
    store.set('dailyLv', cached);
  }
  const d = new Date();
  store.set('mode', 'daily');
  const dayNum = Math.floor(new Date(key + 'T00:00:00').getTime() / 864e5);
  setup({ ...cached.lv, daily: true, n: 'D', date: key, world: WORLDS[dayNum % WORLDS.length], dateLabel: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) });
}

// ---------- helpers ----------
const types = c => c.map(x => x.t);
function group(c) {
  if (!c.length) return 0;
  const t = c[c.length - 1].t;
  if (t === BUBBLE) return 1;
  let n = 0;
  for (let i = c.length - 1; i >= 0 && !c[i].h && c[i].t === t; i--) n++;
  return n;
}
const complete = c => isComplete(types(c), lv);
const setType = c => (c.find(x => x.t !== BUBBLE) || c[0]).t;

function selType(s = sel) {
  if (!s) return null;
  if (s.k === 'p') return pockets[s.i];
  const c = cols[s.i]; return c[c.length - 1].t;
}
function targetsFor(s) {
  const out = new Set();
  if (!s) return out;
  const t = selType(s);
  cols.forEach((c, j) => {
    if (s.k === 'c' && s.i === j) return;
    if (!c.length && s.k === 'c' && group(cols[s.i]) === cols[s.i].length) return;
    if (canDrop(types(c), t, lv.cap, s.k === 'p' && !lv.pocketReturn)) out.add('c' + j);
  });
  if (s.k === 'c') { const f = pockets.indexOf(null); if (f >= 0) out.add('p' + f); }
  return out;
}
const pickable = (k, i) => (k === 'c' && cols[i].length) || (k === 'p' && pockets[i] != null);
const elFor = (k, i) => (k === 'c' ? $('board') : $('pockets')).children[i];

// ---------- input: tap ----------
function tap(k, i) {
  if (over || busy) return;
  if (!sel) {
    if (!pickable(k, i)) return;
    if (!targetsFor({ k, i }).size) { nope(k, i, 'Nowhere to put this one'); return; }
    sel = { k, i }; sfx('pick'); buzz(8); render(); return;
  }
  if (sel.k === k && sel.i === i) { sel = null; render(); return; }
  if (k === 'p' && pockets[i] == null && sel.k === 'c') i = pockets.indexOf(null);
  if (!targetsFor(sel).has(k + i)) {
    if (pickable(k, i)) { sel = null; tap(k, i); return; }
    nope(k, i, k === 'c' ? 'Only the same creature can stack' : 'Pockets are full'); return;
  }
  doMove(sel, { k, i });
}

// ---------- input: drag ----------
let drag = null;
function onDown(e) {
  const el = e.target.closest('[data-k]');
  if (!el || over || busy) return;
  startMusic();
  drag = { k: el.dataset.k, i: +el.dataset.i, x: e.clientX, y: e.clientY, active: false, ghost: null, id: e.pointerId };
}
function onMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.active) {
    if (Math.hypot(dx, dy) < 12) return;
    const s = { k: drag.k, i: drag.i };
    if (!pickable(s.k, s.i) || !targetsFor(s).size) { drag = null; return; }
    drag.active = true; sel = s; sfx('pick'); render();
    // ghost = copy of the moving tiles
    const src = elFor(s.k, s.i);
    const n = s.k === 'c' ? group(cols[s.i]) : 1;
    const tiles = [...src.querySelectorAll('.tile')].slice(-n);
    const r0 = tiles[tiles.length - 1].getBoundingClientRect();
    const g = document.createElement('div'); g.className = 'ghost';
    g.style.width = r0.width + 'px';
    tiles.slice().reverse().forEach(t => { const c = t.cloneNode(true); c.classList.remove('lift'); c.style.height = r0.height + 'px'; g.appendChild(c); t.style.opacity = '.25'; });
    document.body.appendChild(g);
    drag.ghost = g; drag.offX = drag.x - r0.left; drag.offY = drag.y - r0.top;
  }
  drag.ghost.style.transform = `translate(${e.clientX - drag.offX}px, ${e.clientY - drag.offY}px) rotate(-4deg)`;
  // highlight the target under the finger
  const t = targetAt(e.clientX, e.clientY);
  document.querySelectorAll('.hover').forEach(x => x.classList.remove('hover'));
  if (t) elFor(t.k, t.i).classList.add('hover');
}
function targetAt(x, y) {
  const g = drag && drag.ghost; if (g) g.style.display = 'none';
  const el = document.elementFromPoint(x, y)?.closest('[data-k]');
  if (g) g.style.display = '';
  if (!el) return null;
  let t = { k: el.dataset.k, i: +el.dataset.i };
  if (t.k === 'p' && sel.k === 'c' && pockets[t.i] != null) { const f = pockets.indexOf(null); if (f >= 0) t = { k: 'p', i: f }; }
  return targetsFor(sel).has(t.k + t.i) ? t : null;
}
function onUp(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.active) { tap(d.k, d.i); return; }
  const t = targetAt(e.clientX, e.clientY);
  const gr = d.ghost.getBoundingClientRect();
  d.ghost.remove();
  if (t) doMove(sel, t, gr);
  else { sel = null; sfx('nope'); render(); }
}
['board', 'pockets'].forEach(id => $(id).addEventListener('pointerdown', onDown));
addEventListener('pointermove', onMove);
addEventListener('pointerup', onUp);
addEventListener('pointercancel', () => { if (drag?.ghost) drag.ghost.remove(); drag = null; sel = null; if (lv) render(); });

// ---------- moves ----------
function doMove(from, to, ghostRect) {
  // where the moving tiles start (for the fly animation)
  const srcEl = elFor(from.k, from.i);
  const n = from.k === 'c' && to.k === 'c' ? Math.min(group(cols[from.i]), lv.cap - cols[to.i].length) : 1;
  const srcTiles = [...srcEl.querySelectorAll('.tile')].slice(-n);
  const starts = ghostRect
    ? srcTiles.map((_, k) => ({ left: ghostRect.left, top: ghostRect.top + (n - 1 - k) * (ghostRect.height / n) }))
    : srcTiles.map(t => t.getBoundingClientRect());

  history.push(JSON.stringify({ cols, pockets, moves, combo }));
  if (hintOn) { const h = L1_HINT[moves]; hintOn = !!h && h[0].k === from.k && h[0].i === from.i && h[1].k === to.k && h[1].i === to.i; }
  if (from.k === 'c' && to.k === 'c') {
    const src = cols[from.i], dst = cols[to.i];
    for (let k = 0; k < n; k++) dst.push(src.pop());
  } else if (from.k === 'c') {
    pockets[to.i] = cols[from.i].pop().t;
  } else {
    cols[to.i].push({ t: pockets[from.i], h: false }); pockets[from.i] = null;
  }
  moves++; sel = null;
  flipFx = [];
  cols.forEach((c, j) => { if (c.length && c[c.length - 1].h) { c[c.length - 1].h = false; flipFx.push(j); } });
  render();

  // fly the tiles from where they were to where they landed, along an arc
  const landed = [...elFor(to.k, to.i).querySelectorAll('.tile')].slice(-n);
  landed.forEach((t, k) => {
    const r = t.getBoundingClientRect(), s = starts[k] || starts[0];
    const dx = s.left - r.left, dy = s.top - r.top;
    t.animate([
      { transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 },
      { transform: `translate(${dx / 2}px, ${dy / 2 - (ghostRect ? 10 : 50)}px) scale(1.12)`, zIndex: 5, offset: .5 },
      { transform: 'none' },
    ], { duration: ghostRect ? 180 : 300, easing: 'cubic-bezier(.4,.1,.3,1)', delay: k * 30 });
  });
  setTimeout(() => sfx('drop'), ghostRect ? 140 : 260);
  buzz(10);
  if (flipFx.length) setTimeout(() => sfx('flip'), 320);

  if (to.k === 'c' && complete(cols[to.i])) {
    combo++; busy = true;
    setTimeout(() => clearColumn(to.i), ghostRect ? 200 : 330);
    return;
  }
  combo = 0;
  check();
}

function clearColumn(j) {
  const colEl = $('board').children[j];
  colEl.classList.add('clearing');
  const t = setType(cols[j]);
  setTimeout(() => {
    const r = colEl.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height * .7, tileArt(world, t).bg, 30);
    floatText(PRAISE[Math.min(combo - 1, PRAISE.length - 1)] + (combo > 1 ? ` x${combo}` : ''), r.left + r.width / 2, r.top + r.height * .45);
    sfx('clear'); buzz([20, 30, 20]);
    if (world.id === 'ocean') { const coll = store.get('aq', {}); coll[t] = (coll[t] || 0) + 1; store.set('aq', coll); }
    else { const al = store.get('album', {}); al[world.id] = al[world.id] || {}; al[world.id][t] = (al[world.id][t] || 0) + 1; store.set('album', al); }
    cols[j] = [];
    busy = false;
    render(); check();
  }, 420);
}

function nope(k, i, msg) {
  sfx('nope'); buzz(40); toast(msg);
  const el = elFor(k, i);
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
}

function anyMove() {
  for (let i = 0; i < cols.length; i++) if (cols[i].length && targetsFor({ k: 'c', i }).size) return true;
  for (let i = 0; i < pockets.length; i++) if (pockets[i] != null && targetsFor({ k: 'p', i }).size) return true;
  return false;
}

const starsFor = m => (m <= lv.par ? 3 : m <= Math.round(lv.par * 1.4) ? 2 : 1);

function check() {
  const won = pockets.every(p => p == null) && cols.every(c => !c.length);
  if (won) return win();
  if (!anyMove()) {
    over = true; sfx('lose'); buzz(150);
    if (onboarding()) {
      showOverlay('🫧', 'Stuck!', 'No worries — rewind as many moves as you like.', [
        ['↶ Rewind (free)', () => { $('overlay').hidden = true; undo(); }],
        ['📱 Flip the board', () => { $('overlay').hidden = true; over = false; flip(); }, true],
        ['Restart', () => loadLevel(lv.n), true]]);
      return;
    }
    const lost = !lv.daily && store.get('winStreak', 0) > 0;
    if (!lv.daily) store.set('winStreak', 0);
    const btns = [['Try again', () => (lv.daily ? setup(lv) : loadLevel(lv.n))],
      ['📱 Flip the board', () => { $('overlay').hidden = true; over = false; flip(); }, true]];
    if (undos > 0 && history.length) btns.unshift([`↶ Undo (${undos} left)`, () => { $('overlay').hidden = true; undo(); }]);
    showOverlay('🫧', 'Out of moves', 'No creature can stack and the pockets are full.' + (lost ? ' Your win streak was reset.' : ''), btns);
    render();
  }
}

function win() {
  over = true;
  const stars = starsFor(moves);
  sfx('win'); buzz([30, 40, 30, 40, 60]); confetti();
  let extra = '';
  let chest = false;
  if (lv.daily) {
    const done = store.get('dailyDone', {});
    if (!done[lv.date]) {
      done[lv.date] = true; store.set('dailyDone', done);
      const y = new Date(); y.setDate(y.getDate() - 1);
      const streak = store.get('dailyLast', '') === todayKey(y) ? store.get('dailyStreak', 0) + 1 : 1;
      store.set('dailyStreak', streak); store.set('dailyLast', lv.date);
      extra = `🔥 Daily streak: ${streak} day${streak > 1 ? 's' : ''}`;
      chest = true;
    } else extra = 'Already solved today — new puzzle tomorrow!';
  } else {
    const best = store.get('stars', {});
    best[lv.n] = Math.max(best[lv.n] || 0, stars); store.set('stars', best);
    const ws = store.get('winStreak', 0) + 1;
    if (ws >= STREAK_GOAL) { chest = true; store.set('winStreak', 0); extra = `🔥 ${STREAK_GOAL} wins in a row!`; }
    else { store.set('winStreak', ws); extra = `🔥 Win streak ${ws}/${STREAK_GOAL} — ${STREAK_GOAL - ws} more for a treasure chest`; }
  }
  const last = !lv.daily && lv.n === LEVELS.length;
  const next = lv.daily ? [['Back to levels', () => loadLevel(store.get('current', 1))]]
    : last ? [['Play again', () => loadLevel(lv.n)]] : [['Next level ▶', () => loadLevel(lv.n + 1)], ['Replay', () => loadLevel(lv.n), true]];
  setTimeout(() => {
    showOverlay('', lv.daily ? 'Daily solved!' : 'Level cleared!', `${moves} moves · 3★ at ${lv.par} or fewer`, next, stars, extra);
    if (chest) setTimeout(openChest, 900);
    render();
  }, 700);
}

function openChest() {
  const decos = store.get('deco', []);
  const id = pickDecoration(decos);
  decos.push({ id, x: 5 + Math.random() * 78 }); store.set('deco', decos);
  sfx('chest'); confetti(60); buzz([20, 20, 20, 20, 80]);
  const box = document.createElement('div'); box.className = 'chestPop';
  box.innerHTML = `<div class="chestCard"><div class="chestIcon">🎁</div><div class="prize">${decorSvg(id)}</div><b>${DECOR[id].name}</b><small>added to your aquarium</small><button>Nice!</button><button class="secondary">See aquarium</button></div>`;
  document.body.appendChild(box);
  const [ok, see] = box.querySelectorAll('button');
  ok.onclick = () => box.remove();
  see.onclick = () => { box.remove(); showAquarium(); };
}

function undo() {
  if (!history.length || undos <= 0 || busy) return;
  const s = JSON.parse(history.pop());
  cols = s.cols; pockets = s.pockets; moves = s.moves; combo = s.combo;
  undos--; sel = null; over = false; flipFx = []; hintOn = false; sfx('undo'); render();
}

// ---------- rotate the phone to flip the board (tiles fall with gravity) ----------
const G_FALL = 'cubic-bezier(.55,0,1,.45)';   // accelerating fall
const G_BOUNCE = 'cubic-bezier(0,.55,.45,1)'; // decelerating rise
let upsideDown = false, pendingFlip = false;

// Phase 1 — phone turned upside down: every stack slides to the far end of its column (the new "down").
function fallToTop() {
  [...$('board').children].forEach((col, j) => {
    const tiles = [...col.querySelectorAll('.tile')];
    if (!tiles.length) return;
    const cr = col.getBoundingClientRect(), top = tiles[tiles.length - 1].getBoundingClientRect();
    const gap = top.top - cr.top - 4;
    if (gap < 2) return;
    tiles.slice().reverse().forEach((t, k) => t.animate([
      { transform: 'none', easing: G_FALL },
      { transform: `translateY(${-gap}px) scaleY(.9)`, offset: .75, easing: G_BOUNCE },
      { transform: `translateY(${-gap + 6}px)`, offset: .88, easing: G_FALL },
      { transform: `translateY(${-gap}px)` },
    ], { duration: 420 + gap * .6, delay: k * 35 + j * 15, fill: 'forwards' }));
  });
  sfx('flip'); buzz(20);
}

// Phase 2 — phone back upright: the columns are reversed and every tile drops back in from above.
function dropIn() {
  const cols$ = [...$('board').children];
  let longest = 0;
  cols$.forEach((col, j) => {
    const tiles = [...col.querySelectorAll('.tile')];
    const h = col.getBoundingClientRect().height;
    tiles.forEach((t, k) => {
      const delay = k * 70 + j * 25 + Math.random() * 30;
      const dur = 520 + h * .25;
      longest = Math.max(longest, delay + dur);
      t.animate([
        { transform: `translateY(${-h - 20}px)`, easing: G_FALL },
        { transform: 'translateY(0) scale(1.06,.86)', offset: .62, easing: G_BOUNCE },
        { transform: 'translateY(-14px)', offset: .78, easing: G_FALL },
        { transform: 'translateY(0) scale(1.02,.95)', offset: .9 },
        { transform: 'none' },
      ], { duration: dur, delay, fill: 'backwards' });
      if (k < 3 && j % 2 === 0) setTimeout(() => sfx('drop'), delay + dur * .62);
    });
  });
  setTimeout(() => buzz([10, 30, 10, 30, 10]), 300);
  return longest;
}

function flip(source) {
  if (over || busy) { render(); return; }
  if (!cols.some(c => c.length > 1)) { render(); toast('Nothing to flip'); return; }
  history.push(JSON.stringify({ cols, pockets, moves, combo }));
  sel = null; combo = 0; moves++; hintOn = false;
  cols = cols.map(c => c.slice().reverse());
  flipFx = [];
  cols.forEach((c, j) => { if (c.length && c[c.length - 1].h) { c[c.length - 1].h = false; flipFx.push(j); } });
  render();
  busy = true;
  const t = dropIn();
  setTimeout(() => { busy = false; if (source === 'tilt') toast('Flipped!'); render(); check(); }, Math.min(t, 2200));
}

// Gentle "lean": tiles shift a little with left/right tilt so the board feels physical.
let leanRaf = 0, leanX = 0;
function lean(gamma) {
  leanX = Math.max(-7, Math.min(7, gamma * .18));
  if (!leanRaf) leanRaf = requestAnimationFrame(() => { leanRaf = 0; $('board').style.setProperty('--lean', leanX.toFixed(1) + 'px'); });
}

let tiltOn = false;
let tiltListening = false, tiltGranted = !needsPermissionCheck();
function needsPermissionCheck() { return typeof DeviceOrientationEvent !== 'undefined' && !!DeviceOrientationEvent.requestPermission; }
function startTilt() {
  tiltOn = true;
  if (tiltListening) return; tiltListening = true;
  addEventListener('deviceorientation', e => {
    if (e.beta == null) return;
    if (!upsideDown) lean(e.gamma || 0);
    if (!upsideDown && e.beta < -45) {
      upsideDown = true;
      pendingFlip = !over && !busy && $('overlay').hidden && $('home').hidden;
      if (pendingFlip) fallToTop();
    } else if (upsideDown && e.beta > 30) {
      upsideDown = false;
      if (pendingFlip) { pendingFlip = false; flip('tilt'); }
    }
  });
}
async function enableTilt() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      if (await DeviceOrientationEvent.requestPermission() !== 'granted') return false;
    }
    tiltGranted = true; startTilt(); return true;
  } catch { return false; }
}
const needsPermission = typeof DeviceOrientationEvent !== 'undefined' && !!DeviceOrientationEvent.requestPermission;
// Listen straight away (works where no permission is needed), and ask for motion access on the first tap.
if (typeof DeviceOrientationEvent !== 'undefined') {
  startTilt();
  if (needsPermission) addEventListener('pointerup', () => enableTilt(), { once: true });
}

// ---------- rendering ----------
function tileEl(x) {
  const d = document.createElement('div');
  if (x.h) { d.className = 'tile hidden'; d.innerHTML = '<span>?</span>'; }
  else { d.className = 'tile' + (x.t === BUBBLE ? ' bubble' : ''); d.innerHTML = tileSvg(world, x.t); d.style.setProperty('--c', tileArt(world, x.t).bg); }
  return d;
}

function render() {
  const tg = targetsFor(sel);
  const hint = hintOn && !over ? L1_HINT[moves] : null;
  const b = $('board'); b.innerHTML = '';
  b.style.setProperty('--cols', cols.length);
  b.style.setProperty('--cap', lv.cap);
  // size tiles from the real column width so tubes always fit their tiles
  const colW = Math.min(74, (b.clientWidth - (cols.length - 1) * 5) / cols.length);
  const tile = Math.max(28, Math.min(62, colW - 8));
  b.style.setProperty('--tile', tile + 'px');
  cols.forEach((c, i) => {
    const col = document.createElement('div');
    col.className = 'col' + (tg.has('c' + i) ? ' target' : '');
    col.dataset.k = 'c'; col.dataset.i = i;
    const g = sel && sel.k === 'c' && sel.i === i ? group(c) : 0;
    c.forEach((x, idx) => {
      const el = tileEl(x);
      if (idx >= c.length - g) el.classList.add('lift');
      if (flipFx.includes(i) && idx === c.length - 1) el.classList.add('flip');
      col.appendChild(el);
    });
    if (complete(c)) col.classList.add('done');
    if (hint && ((!sel && hint[0].k === 'c' && hint[0].i === i) || (sel && hint[1].k === 'c' && hint[1].i === i))) col.classList.add('hint');
    b.appendChild(col);
  });
  const p = $('pockets'); p.innerHTML = '';
  pockets.forEach((t, i) => {
    const s = document.createElement('div');
    s.className = 'pocket' + (tg.has('p' + i) ? ' target' : '') + (sel && sel.k === 'p' && sel.i === i ? ' sel' : '') + (!lv.pocketReturn ? ' locked' : '');
    s.dataset.k = 'p'; s.dataset.i = i;
    if (t != null) s.appendChild(tileEl({ t, h: false }));
    if (hint && ((!sel && hint[0].k === 'p' && hint[0].i === i) || (sel && hint[1].k === 'p' && hint[1].i === i))) s.classList.add('hint');
    p.appendChild(s);
  });
  const left = cols.reduce((n, c) => n + c.length, 0) + pockets.filter(x => x != null).length;
  const total = lv.cols.join('').length;
  $('progress').style.width = (100 * (total - left) / total) + '%';
  $('moves').innerHTML = `Moves ${moves}<br><small>★★★ ≤ ${lv.par}</small>`;
  $('undoLeft').textContent = undos === Infinity ? '' : `(${undos})`;
  $('btnUndo').disabled = !history.length || undos <= 0 || over;
  renderStreak();
}

function renderStreak() {
  const bar = $('streakBar');
  if (lv.daily) {
    const s = store.get('dailyStreak', 0);
    bar.innerHTML = `<span>📅 Daily streak</span><b>🔥 ${s} day${s === 1 ? '' : 's'}</b>`;
    return;
  }
  const ws = store.get('winStreak', 0);
  const dots = Array.from({ length: STREAK_GOAL }, (_, k) => `<i class="${k < ws ? 'on' : ''}"></i>`).join('');
  bar.innerHTML = `<span>🔥 Win streak</span><span class="dots">${dots}</span><span class="gift ${ws === STREAK_GOAL - 1 ? 'near' : ''}">🎁</span>`;
}

function showOverlay(emoji, title, text, btns, stars, extra) {
  const e = $('ovEmoji');
  if (stars) e.innerHTML = [1, 2, 3].map(n => `<span class="star ${n <= stars ? 'on' : ''}" style="animation-delay:${n * .18}s">★</span>`).join('');
  else e.textContent = emoji;
  $('ovTitle').textContent = title; $('ovText').textContent = text;
  $('ovExtra').textContent = extra || ''; $('ovExtra').hidden = !extra;
  const w = $('ovBtns'); w.innerHTML = '';
  for (const [label, fn, secondary] of btns) {
    const bt = document.createElement('button'); bt.textContent = label;
    if (secondary) bt.className = 'secondary';
    bt.onclick = fn; w.appendChild(bt);
  }
  $('overlay').hidden = false;
}

// ---------- screens ----------
function showHome() {
  const cur = store.get('current', 1);
  $('hLevel').textContent = `${worldForLevel(cur).icon} Level ${cur}`;
  const done = store.get('dailyDone', {})[todayKey()];
  const ds = store.get('dailyStreak', 0);
  $('hDailyInfo').textContent = done ? '✓ done' : ds ? `🔥 ${ds}` : 'new!';
  const coll = store.get('aq', {});
  $('hAquaInfo').textContent = `${Object.keys(coll).length}/12`;
  $('logoFish').innerHTML = svgFor('a');
  $('tMusic').textContent = audio.music ? '🎵 Music on' : '🎵 Music off';
  $('tSound').textContent = audio.sound ? '🔊 Sounds on' : '🔇 Sounds off';
  $('home').hidden = false;
}
function hideHome() { $('home').hidden = true; }

function showAquarium() {
  hideHome();
  $('aquarium').hidden = false;
  const decos = store.get('deco', []);
  openAquarium($('tank'), store.get('aq', {}), decos, (idx, x) => { const d = store.get('deco', []); if (d[idx]) { d[idx].x = x; store.set('deco', d); } });
  renderCollection($('collection'), store.get('aq', {}));
  const al = store.get('album', {}), box = $('album'); box.innerHTML = '';
  WORLDS.slice(1).forEach(w => {
    const got = al[w.id] || {};
    const row = document.createElement('div'); row.className = 'albumRow';
    row.innerHTML = `<div class="albumHead">${w.icon} ${w.name} <span>${Object.keys(got).length}/9</span></div><div class="albumTiles">` +
      'abcdefghi'.split('').map(t => `<div class="coll${got[t] ? '' : ' locked'}" style="${got[t] ? 'background:' + tileArt(w, t).bg : ''}">${tileSvg(w, t)}<b>${got[t] ? '×' + got[t] : '?'}</b></div>`).join('') + '</div>';
    box.appendChild(row);
  });
}

function openPicker() {
  hideHome();
  const stars = store.get('stars', {});
  const g = $('levelGrid'); g.innerHTML = '';
  const unlocked = Math.max(1, ...Object.keys(stars).map(Number).map(n => n + 1));
  LEVELS.forEach(l => {
    if ((l.n - 1) % LEVELS_PER_WORLD === 0) {
      const w = worldForLevel(l.n), h = document.createElement('div');
      h.className = 'worldHead'; h.style.background = w.bg; h.textContent = `${w.icon} ${w.name}`;
      g.appendChild(h);
    }
    const bt = document.createElement('button');
    bt.innerHTML = `${l.n}<small>${stars[l.n] ? '★'.repeat(stars[l.n]) : '&nbsp;'}</small>`;
    bt.disabled = l.n > unlocked;
    bt.className = (stars[l.n] ? 'cleared' : '') + (l.n === ONBOARDING + 1 ? ' gate' : '');
    bt.onclick = () => { $('levelPicker').hidden = true; loadLevel(l.n); };
    g.appendChild(bt);
  });
  $('levelPicker').hidden = false;
}

let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1300); }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { /* ignore */ } }

// ---------- buttons ----------
$('btnUndo').onclick = undo;
$('btnRestart').onclick = () => {
  if (!lv.daily && !onboarding() && moves > 0 && store.get('winStreak', 0) > 0) { store.set('winStreak', 0); toast('Restarted — win streak reset'); }
  lv.daily ? setup(lv) : loadLevel(lv.n);
};
$('btnFlip').onclick = async () => {
  if (needsPermission && !tiltGranted) { if (await enableTilt()) { toast('Now turn your phone upside down and back!'); return; } }
  flip('button');
};
$('btnHome').onclick = showHome;
$('hClose').onclick = hideHome;
$('hPlay').onclick = () => { hideHome(); startMusic(); if (lv.daily) loadLevel(store.get('current', 1)); };
$('hDaily').onclick = () => { hideHome(); startMusic(); toast('Loading today\'s puzzle…'); setTimeout(loadDaily, 30); };
$('hAquarium').onclick = showAquarium;
$('hLevels').onclick = openPicker;
$('aqBack').onclick = () => { closeAquarium(); $('aquarium').hidden = true; showHome(); };
$('btnClosePicker').onclick = () => { $('levelPicker').hidden = true; };
$('tMusic').onclick = () => { audio.music = !audio.music; store.set('music', audio.music); audio.music ? startMusic() : stopMusic(); showHome(); };
$('tSound').onclick = () => { audio.sound = !audio.sound; store.set('sound', audio.sound); showHome(); };
addEventListener('pointerdown', () => startMusic(), { once: true });

// ---------- start ----------
if (store.get('mode', 'level') === 'daily' && store.get('dailyLv', {}).date === todayKey()) loadDaily();
else loadLevel(Math.min(store.get('current', 1), LEVELS.length));
if (!store.get('seenHome', false)) { store.set('seenHome', true); showHome(); }
