import { LEVELS, BOSS_LEVELS } from './levels.js';
import { BOSSES, bossSvg, PERKS, RUN_LENGTH, runConfig, pickPerks } from './modes.js';
import { canDrop, isComplete, BUBBLE } from './rules.js';
import { generate } from './levelgen.js';
import { svgFor, DECOR, decorSvg } from './art.js';
import { SCENERY } from './scenery.js';
import { WORLDS, LEVELS_PER_WORLD, worldForLevel, worldIndexForLevel, tileArt, tileSvg } from './themes.js';
import { audio, sfx, startMusic, stopMusic, beatInfo } from './audio.js';
import { CHAPTERS } from './story.js';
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
let boss = null, run = null;   // Lab modes: Boss Battles and Endless Run
let mx = null;                 // state for the other Lab modes (see LAB below)
const lab = () => (lv && LAB[lv.mode]) || null;
const campaign = () => !lv.daily && !lv.mode;
const onboarding = () => campaign() && lv.n <= ONBOARDING;

// ---------- level setup ----------
function applyWorld(w) {
  world = w;
  document.body.style.background = w.bg;
  $('scenery').innerHTML = SCENERY[w.id] || '';
  document.body.dataset.fx = w.fx;
  document.querySelector('meta[name=theme-color]').content = w.bg.match(/#[0-9a-f]{6}/i)[0];
}
function setup(level) {
  if (lv && lv.mode && lv.mode !== level.mode) LAB[lv.mode]?.stop?.();
  lv = level;
  applyWorld(lv.world || worldForLevel(lv.n));
  cols = lv.cols.map(s => [...s].map((t, i) => ({ t, h: i < s.length - lv.reveal })));
  pockets = Array(lv.pockets).fill(null);
  sel = null; history = []; moves = 0; over = false; busy = false; combo = 0;
  undos = onboarding() ? Infinity : lv.mode === 'run' ? 1 + 3 * (run.perks.undo || 0) : lab() ? lab().undos : UNDO_PER_LEVEL;
  if (run) run.flips = 1 + 2 * (run.perks.flip || 0);
  hintOn = campaign() && lv.n === 1; flipFx = [];
  $('lvlName').textContent = lab() ? lab().title() : lv.mode === 'boss' ? `⚔️ Boss ${lv.bi + 1}` : lv.mode === 'run' ? `🎲 Board ${run.k}/${RUN_LENGTH}` : lv.daily ? 'Daily Puzzle' : `${world.icon} Level ${lv.n}`;
  $('lvlRule').textContent = (lv.daily ? lv.dateLabel + ' · ' : world.name + ' · ') + `${lv.pockets} pocket${lv.pockets > 1 ? 's' : ''}` + (lv.pocketReturn ? '' : ' · locked');
  $('overlay').hidden = true;
  let tip = lv.daily ? (store.get('seenDailyTip', false) ? '' : 'A new puzzle every day — come back tomorrow to grow your streak 🔥') : campaign() ? TIPS[lv.n] : '';
  if (lv.daily) store.set('seenDailyTip', true);
  if (lv.mode === 'boss' && !store.get('seenBossTip', false)) { store.set('seenBossTip', true); tip = 'Every set you clear hits the boss. Watch the ⚔️ counter — when it hits 0 the boss freezes a tube!'; }
  if (lv.mode === 'run' && !store.get('seenRunTip', false)) { store.set('seenRunTip', true); tip = 'Clear 10 boards in a row. Pick a perk after each win — but one fail ends the run!'; }
  let tipText = tip;
  if (!tipText && campaign() && lv.n >= 3 && !store.get('seenRotateTip', false)) { store.set('seenRotateTip', true); tipText = '📱 New! Turn your phone upside down and back — the tiles fall and every column flips.'; }
  $('tip').hidden = !tipText; $('tip').textContent = tipText || '';
  render();
}
function loadLevel(n) {
  if (lv?.mode) LAB[lv.mode]?.stop?.();
  boss = null; run = null; mx = null;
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
  if (lv?.mode) LAB[lv.mode]?.stop?.();
  boss = null; run = null; mx = null;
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
// Boss attacks: frozen tubes and sealed pockets can't be used for a few moves.
const blocked = (k, i) => !!boss && ((k === 'c' ? boss.frozen[i] : boss.sealed[i]) || 0) > 0;
const freePocket = () => pockets.findIndex((p, i) => p == null && !blocked('p', i));
function targetsFor(s) {
  const out = new Set();
  if (!s || blocked(s.k, s.i)) return out;
  const t = selType(s);
  cols.forEach((c, j) => {
    if ((s.k === 'c' && s.i === j) || blocked('c', j)) return;
    if (!c.length && s.k === 'c' && group(cols[s.i]) === cols[s.i].length) return;
    if (canDrop(types(c), t, lv.cap, s.k === 'p' && !lv.pocketReturn)) out.add('c' + j);
  });
  if (s.k === 'c') { const f = freePocket(); if (f >= 0) out.add('p' + f); }
  return out;
}
const pickable = (k, i) => (k === 'c' && cols[i].length) || (k === 'p' && pockets[i] != null);
const elFor = (k, i) => (k === 'c' ? $('board') : $('pockets')).children[i];

// ---------- input: tap ----------
function tap(k, i) {
  if (over || busy) return;
  if (!sel) {
    if (!pickable(k, i)) return;
    if (blocked(k, i)) { nope(k, i, k === 'c' ? '❄ Frozen! It thaws in a few moves' : '🔒 Sealed by the boss!'); return; }
    if (!targetsFor({ k, i }).size) { nope(k, i, 'Nowhere to put this one'); return; }
    sel = { k, i }; sfx('pick'); buzz(8); render(); return;
  }
  if (sel.k === k && sel.i === i) { sel = null; render(); return; }
  if (k === 'p' && pockets[i] == null && sel.k === 'c') i = freePocket();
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
  if (t.k === 'p' && sel.k === 'c' && (pockets[t.i] != null || blocked('p', t.i))) { const f = freePocket(); if (f >= 0) t = { k: 'p', i: f }; }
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
function snap() {
  return JSON.stringify({ cols, pockets, moves, combo, boss: boss && { hp: boss.hp, timer: boss.timer, frozen: boss.frozen, sealed: boss.sealed, due: boss.due }, flips: run ? run.flips : null, cap: lv.cap, mx: mx ? JSON.stringify(mx) : null });
}
// called once per move: thaw counters tick down, attack timer ticks
function bossTick() {
  if (!boss) return;
  for (const o of [boss.frozen, boss.sealed]) for (const k in o) if (--o[k] <= 0) delete o[k];
  if (--boss.timer <= 0) { boss.timer = boss.every; boss.due = true; }
}
function doMove(from, to, ghostRect) {
  // where the moving tiles start (for the fly animation)
  const srcEl = elFor(from.k, from.i);
  const n = from.k === 'c' && to.k === 'c' ? Math.min(group(cols[from.i]), lv.cap - cols[to.i].length) : 1;
  const srcTiles = [...srcEl.querySelectorAll('.tile')].slice(-n);
  const starts = ghostRect
    ? srcTiles.map((_, k) => ({ left: ghostRect.left, top: ghostRect.top + (n - 1 - k) * (ghostRect.height / n) }))
    : srcTiles.map(t => t.getBoundingClientRect());

  history.push(snap());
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
  bossTick();
  lab()?.onMove?.(from, to);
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

  const clearAt = lab()?.clearCheck ? lab().clearCheck(to) : (to.k === 'c' && complete(cols[to.i]) ? to.i : -1);
  if (clearAt >= 0) {
    combo++; busy = true;
    setTimeout(() => clearColumn(clearAt), ghostRect ? 200 : 330);
    return;
  }
  combo = 0;
  check();
}

function clearColumn(j) {
  const colEl = $('board').children[j];
  const partial = !!lab()?.pop;
  if (partial) [...colEl.querySelectorAll('.tile')].slice(-3).forEach(t => t.classList.add('popping'));
  else colEl.classList.add('clearing');
  const t = partial ? cols[j][cols[j].length - 1].t : setType(cols[j]);
  setTimeout(() => {
    const r = colEl.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height * (partial ? .3 : .7), tileArt(world, t[0]).bg, 30);
    floatText(PRAISE[Math.min(combo - 1, PRAISE.length - 1)] + (combo > 1 ? ` x${combo}` : ''), r.left + r.width / 2, r.top + r.height * .45);
    sfx('clear'); buzz([20, 30, 20]);
    if (lab()) { /* Lab modes don't fill the collection */ }
    else if (world.id === 'ocean') { const coll = store.get('aq', {}); coll[t] = (coll[t] || 0) + 1; store.set('aq', coll); }
    else { const al = store.get('album', {}); al[world.id] = al[world.id] || {}; al[world.id][t] = (al[world.id][t] || 0) + 1; store.set('album', al); }
    if (partial) lab().pop(j, t); else cols[j] = [];
    if (boss) bossHit();
    lab()?.onClear?.(t, j);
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
  if (lab()?.preCheck?.()) return;
  const won = pockets.every(p => p == null) && cols.every(c => !c.length);
  if (won) return lab()?.boardDone ? lab().boardDone() : win();
  if (boss && boss.due) return bossAttack();
  if (!anyMove()) {
    if (boss && (Object.keys(boss.frozen).length || Object.keys(boss.sealed).length)) {
      boss.frozen = {}; boss.sealed = {}; toast('💥 The ice cracks!'); sfx('clear'); render(); return check();
    }
    if (lab()?.stuck) return lab().stuck();
    over = true; sfx('lose'); buzz(150);
    if (lv.mode) return modeFail();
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
  if (lv.mode) return modeWin();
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
  if (boss && s.boss) Object.assign(boss, s.boss);
  if (run && s.flips != null) run.flips = s.flips;
  if (s.cap) lv.cap = s.cap;
  if (mx && s.mx) mx = JSON.parse(s.mx);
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
  if (run && run.flips <= 0) { render(); toast('No flips left on this board'); return; }
  history.push(snap());
  if (run) run.flips--;
  sel = null; combo = 0; moves++; hintOn = false;
  bossTick();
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
    if (lv?.mode === 'gravity') gravityTilt(e.gamma || 0);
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
  else {
    const base = x.t.length > 1 ? x.t[0] : x.t, tier = x.t.length > 1 ? +x.t[1] : 1;
    d.className = 'tile' + (x.t === BUBBLE ? ' bubble' : '') + (tier > 1 ? ' tier' + tier : '');
    d.innerHTML = tileSvg(world, base); d.style.setProperty('--c', tileArt(world, base).bg);
  }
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
    if (blocked('c', i)) { col.classList.add('frozen'); col.insertAdjacentHTML('beforeend', `<div class="iceBadge">❄ ${boss.frozen[i]}</div>`); }
    if (hint && ((!sel && hint[0].k === 'c' && hint[0].i === i) || (sel && hint[1].k === 'c' && hint[1].i === i))) col.classList.add('hint');
    b.appendChild(col);
  });
  const p = $('pockets'); p.innerHTML = '';
  pockets.forEach((t, i) => {
    const s = document.createElement('div');
    s.className = 'pocket' + (tg.has('p' + i) ? ' target' : '') + (sel && sel.k === 'p' && sel.i === i ? ' sel' : '') + (!lv.pocketReturn ? ' locked' : '');
    s.dataset.k = 'p'; s.dataset.i = i;
    if (blocked('p', i)) { s.classList.add('sealed'); s.insertAdjacentHTML('beforeend', `<div class="iceBadge">🔒 ${boss.sealed[i]}</div>`); }
    if (t != null) s.appendChild(tileEl({ t, h: false }));
    if (hint && ((!sel && hint[0].k === 'p' && hint[0].i === i) || (sel && hint[1].k === 'p' && hint[1].i === i))) s.classList.add('hint');
    p.appendChild(s);
  });
  const left = cols.reduce((n, c) => n + c.length, 0) + pockets.filter(x => x != null).length;
  const total = lv.cols.join('').length;
  $('progress').style.width = (100 * (total - left) / total) + '%';
  $('moves').innerHTML = lab() ? `Moves ${moves}` : `Moves ${moves}<br><small>★★★ ≤ ${lv.par}</small>`;
  $('progressWrap').hidden = lv.mode === 'merge';
  $('undoLeft').textContent = undos === Infinity ? '' : `(${undos})`;
  $('btnUndo').disabled = !history.length || undos <= 0 || over;
  renderStreak();
  renderModeHud();
  renderLabBar();
}

function renderStreak() {
  const bar = $('streakBar');
  bar.hidden = !!boss || !!lab();
  if (run) {
    const icons = Object.entries(run.perks).map(([id, n]) => `<span class="perkChip">${PERKS[id].icon}${n > 1 ? '×' + n : ''}</span>`).join('') || '<span class="perkChip dim">no perks yet</span>';
    bar.innerHTML = `<span>🎲 ${run.k}/${RUN_LENGTH}</span>${icons}${run.buoy ? `<span class="perkChip">🛟${run.buoy}</span>` : ''}`;
    return;
  }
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
  $('hBossInfo').textContent = `${store.get('bossBeaten', 0)}/${BOSSES.length}`;
  $('hRunInfo').textContent = `best ${store.get('runBest', 0)}/${RUN_LENGTH}`;
  const info = { gravity: store.get('bestGravity', 0) ? `best ${store.get('bestGravity')} moves` : 'new', merge: `best ${store.get('bestMerge', 0).toLocaleString()}`, orders: `best 🪙${store.get('bestCafe', 0)}`,
    rhythm: `best ${store.get('bestBeat', 0).toLocaleString()}`, race: 'challenge a friend', story: store.get('storyDone', false) ? 'complete ✓' : `chapter ${store.get('storyCh', 0) + 1}/5` };
  for (const m in info) $('i_' + m).textContent = info[m];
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
  $('pickerTitle').textContent = 'Levels';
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

// =====================================================================
// LAB MODE 1 — Boss Battles
// =====================================================================
function loadBoss(i) {
  mx = null;
  const base = BOSS_LEVELS[i], b = BOSSES[i];
  const sets = new Set(base.cols.join('').replace(/\*/g, '')).size;
  run = null;
  boss = { bi: i, hp: sets, max: sets, every: b.every, timer: b.every, frozen: {}, sealed: {}, attacks: 0, due: false };
  setup({ ...base, mode: 'boss', bi: i, n: 'B', world: b.world });
  $('bossArt').dataset.bi = '';
  renderModeHud();
  setTimeout(() => { $('bossBar').classList.add('enter'); sfx('roar'); buzz([40, 40, 80]); }, 50);
}

function renderModeHud() {
  const bar = $('bossBar');
  bar.hidden = !boss;
  if (!boss) return;
  const art = $('bossArt');
  if (art.dataset.bi !== String(boss.bi)) { art.innerHTML = bossSvg(boss.bi); art.dataset.bi = boss.bi; }
  $('bossName').textContent = BOSSES[boss.bi].name;
  $('bossHp').innerHTML = Array.from({ length: boss.max }, (_, k) => `<i class="${k < boss.hp ? 'on' : ''}"></i>`).join('');
  const t = $('bossTimer');
  t.innerHTML = `<b>${boss.timer}</b><small>moves</small>`;
  t.classList.toggle('danger', boss.timer <= 1);
}

function bossHit() {
  boss.hp = Math.max(0, boss.hp - 1);
  const art = $('bossArt'), r = art.getBoundingClientRect();
  art.classList.remove('hurt'); void art.offsetWidth; art.classList.add('hurt');
  floatText('-1 ❤', r.left + r.width / 2, r.top + r.height / 2);
  burst(r.left + r.width / 2, r.top + r.height / 2, '#ff5d6e', 18);
  sfx('hit'); buzz([30, 20, 30]);
}

function bossAttack() {
  boss.due = false; boss.attacks++; busy = true; sel = null;
  const rage = boss.attacks % 3 === 0;
  setTimeout(() => {
    const art = $('bossArt');
    art.classList.remove('attack'); void art.offsetWidth; art.classList.add('attack');
    sfx('roar'); buzz([60, 30, 60]);
    const hits = [];
    for (let n = 0; n < (rage ? 2 : 1); n++) {
      const colsOk = cols.map((_, i) => i).filter(i => cols[i].length && !boss.frozen[i] && !hits.some(h => h.k === 'c' && h.i === i));
      const pocketsOk = pockets.map((_, i) => i).filter(i => !boss.sealed[i] && !hits.some(h => h.k === 'p' && h.i === i));
      if (pocketsOk.length > 1 && (Math.random() < .3 || !colsOk.length)) hits.push({ k: 'p', i: pocketsOk[Math.floor(Math.random() * pocketsOk.length)] });
      else if (colsOk.length) hits.push({ k: 'c', i: colsOk[Math.floor(Math.random() * colsOk.length)] });
    }
    // ice shards fly from the boss to each target
    const from = art.getBoundingClientRect();
    hits.forEach(h => {
      const to = elFor(h.k, h.i).getBoundingClientRect();
      const shard = document.createElement('div'); shard.className = 'shard'; shard.textContent = h.k === 'c' ? '❄' : '🔒';
      document.body.appendChild(shard);
      const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, x1 = to.left + to.width / 2, y1 = to.top + Math.min(to.height / 2, 60);
      shard.animate([{ transform: `translate(${x0}px, ${y0}px) scale(.5)` }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 60}px) scale(1.4) rotate(180deg)` }, { transform: `translate(${x1}px, ${y1}px) scale(1) rotate(360deg)` }],
        { duration: 480, easing: 'cubic-bezier(.4,.1,.3,1)' }).onfinish = () => shard.remove();
    });
    setTimeout(() => {
      hits.forEach(h => { (h.k === 'c' ? boss.frozen : boss.sealed)[h.i] = 3; });
      sfx('freeze');
      toast(rage ? `😡 RAGE! ${BOSSES[boss.bi].name} attacks twice!` : `${BOSSES[boss.bi].name} ${hits[0]?.k === 'p' ? 'sealed a pocket!' : 'froze a tube!'}`);
      busy = false; render(); check();
    }, 480);
  }, 380);
}

// =====================================================================
// LAB MODE 2 — Endless Run (roguelite)
// =====================================================================
let worker = null, wid = 0;
const pending = {};
function genAsync(cfg, salt) {
  if (!worker) {
    worker = new Worker('genworker.js', { type: 'module' });
    worker.onmessage = e => { pending[e.data.id]?.(e.data.lv); delete pending[e.data.id]; };
  }
  return new Promise(res => {
    const id = ++wid; pending[id] = res;
    worker.postMessage({ id, cfg, salt: salt ?? Math.floor(Math.random() * 1e9), opts: { parTries: 3, limit: 60000, parLimit: 15000, beamWidth: 400, maxSeeds: 600 } });
  }).then(lv => lv || genAsync(cfg, salt == null ? undefined : salt + 1));
}

function startRun() {
  boss = null; mx = null;
  run = { k: 1, perks: {}, buoy: 0, flips: 1, next: genAsync(runConfig(1)) };
  loadRunBoard();
}

async function loadRunBoard(sameBoard) {
  hideHome();
  let base = sameBoard;
  if (!base) {
    showOverlay('🌀', `Board ${run.k}`, 'Building your next board…', []);
    base = await run.next;
    run.base = base;
    if (run.k < RUN_LENGTH) run.next = genAsync(runConfig(run.k + 1));   // build the next one while you play
  }
  const lvl = applyPerks(base);
  setup({ ...lvl, mode: 'run', n: 'R', world: WORLDS[(run.k - 1) % WORLDS.length] });
}

// Perks only ever make a board easier, so a solvable board stays solvable.
function applyPerks(base) {
  const p = run.perks, cols = base.cols.map(c => [...c]);
  for (let b = 0; b < (p.bubble || 0); b++) {
    const used = new Set(cols.flat().filter(t => t !== '*'));
    const hasBubble = new Set();
    const spots = [];
    cols.forEach((c, i) => c.forEach((t, j) => { if (t !== '*' && !hasBubble.has(t)) spots.push([i, j]); }));
    if (!spots.length || !used.size) break;
    const [i, j] = spots[Math.floor(Math.random() * spots.length)];
    cols[i][j] = '*';
  }
  return { ...base, cols: cols.map(c => c.join('')), pockets: base.pockets + (p.pocket || 0), pocketReturn: base.pocketReturn || !!p.key, reveal: base.reveal + (p.eyes || 0) };
}

function choosePerk() {
  const opts = pickPerks(run.perks);
  const box = document.createElement('div'); box.className = 'chestPop';
  box.innerHTML = `<div class="chestCard perkCard"><b class="perkTitle">Board ${run.k} cleared!</b><small>Pick a perk for the rest of the run</small>` +
    opts.map(id => `<button class="perkBtn" data-id="${id}"><span class="pi">${PERKS[id].icon}</span><span class="pt"><b>${PERKS[id].name}</b><small>${PERKS[id].text}</small></span></button>`).join('') + '</div>';
  document.body.appendChild(box);
  box.querySelectorAll('.perkBtn').forEach(bt => bt.onclick = () => {
    const id = bt.dataset.id;
    if (id === 'buoy') run.buoy++;
    else run.perks[id] = (run.perks[id] || 0) + 1;
    box.remove(); sfx('chest');
    run.k++;
    loadRunBoard();
  });
}

// =====================================================================
// Mode win / fail
// =====================================================================
function modeWin() {
  setTimeout(() => {
    if (lv.mode === 'boss') {
      const b = BOSSES[lv.bi];
      store.set('bossBeaten', Math.max(store.get('bossBeaten', 0), lv.bi + 1));
      const btns = lv.bi < BOSSES.length - 1 ? [['Next boss ⚔️', () => loadBoss(lv.bi + 1)], ['All bosses', openBossPicker, true]] : [['All bosses', openBossPicker]];
      showOverlay('🏆', 'Boss defeated!', `You beat ${b.name} in ${moves} moves.`, btns, 0, `${b.world.icon} ${b.world.name} is safe!`);
      setTimeout(openChest, 900);
    } else if (run.k >= RUN_LENGTH) {
      store.set('runBest', RUN_LENGTH);
      showOverlay('👑', 'Run complete!', `All ${RUN_LENGTH} boards cleared. Legendary!`, [['New run', startRun], ['Home', showHome, true]]);
      setTimeout(openChest, 900);
    } else {
      store.set('runBest', Math.max(store.get('runBest', 0), run.k));
      choosePerk();
    }
    render();
  }, 700);
}

function modeFail() {
  const btns = [];
  if (undos > 0 && history.length) btns.push([`↶ Undo (${undos} left)`, () => { $('overlay').hidden = true; undo(); }]);
  if (lv.mode === 'boss') {
    btns.push(['Try again', () => loadBoss(lv.bi)], ['📱 Flip the board', () => { $('overlay').hidden = true; over = false; flip(); }, true]);
    showOverlay('💀', 'Defeated!', `${BOSSES[lv.bi].name} wins this round. You took ${boss.max - boss.hp} of ${boss.max} hearts.`, btns);
  } else if (run.buoy > 0) {
    btns.push(['🛟 Use life buoy — retry board', () => { run.buoy--; loadRunBoard(run.base); }]);
    showOverlay('🛟', 'Saved!', 'Your life buoy lets you retry this board.', btns);
  } else {
    const best = Math.max(store.get('runBest', 0), run.k - 1);
    store.set('runBest', best);
    if (run.flips > 0) btns.push(['📱 Flip the board', () => { $('overlay').hidden = true; over = false; flip(); }, true]);
    btns.push(['New run', startRun], ['Home', showHome, true]);
    showOverlay('🌊', 'Run over', `You cleared ${run.k - 1} of ${RUN_LENGTH} boards. Best: ${best}.`, btns);
  }
  render();
}

function openBossPicker() {
  hideHome(); $('overlay').hidden = true;
  const beaten = store.get('bossBeaten', 0);
  $('pickerTitle').textContent = 'Boss Battles';
  const g = $('levelGrid'); g.innerHTML = '';
  BOSSES.forEach((b, i) => {
    const bt = document.createElement('button');
    bt.className = 'bossCard' + (i < beaten ? ' cleared' : '');
    bt.style.background = b.world.bg;
    bt.innerHTML = `<span class="bc">${bossSvg(i)}</span><span class="bt"><b>${b.name}</b><small>${b.world.name} · strikes every ${b.every} moves</small></span><span class="bs">${i < beaten ? '🏆' : i === beaten ? '⚔️' : '🔒'}</span>`;
    bt.disabled = i > beaten;
    bt.onclick = () => { $('levelPicker').hidden = true; loadBoss(i); };
    g.appendChild(bt);
  });
  $('levelPicker').hidden = false;
}

// =====================================================================
// LAB MODES 3–8 — genre mixes. Each entry plugs into the core through hooks:
//   title, undos, start, restart, stop, bar (HUD html), bind (HUD events), onMove, clearCheck/pop,
//   onClear, preCheck, boardDone, stuck
// =====================================================================
const rnd = n => Math.floor(Math.random() * n);
const best = (key, v) => { const b = Math.max(store.get(key, 0), v); store.set(key, b); return b; };
let labTimer = 0;
function labLoading(title) { hideHome(); showOverlay('🌀', title, 'Getting the board ready…', []); }
function labResult(emoji, title, text, again, extra) {
  over = true;
  showOverlay(emoji, title, text, [['Play again', again], ['Home', showHome, true]], 0, extra);
}
function renderLabBar() {
  const bar = $('labBar'), L = lab();
  bar.hidden = !L;
  if (!L) return;
  bar.className = 'lab-' + lv.mode;
  bar.innerHTML = L.bar();
  L.bind?.();
}

// ---------- 🌀 Gravity Sort (sort × physics) ----------
let gArmed = true;
function gravityTilt(g) {
  if (gArmed && Math.abs(g) > 55) { gArmed = false; rotateBoard(g > 0 ? 1 : -1); }
  else if (!gArmed && Math.abs(g) < 20) gArmed = true;
}
function rotateBoard(dir) {
  if (over || busy || lv.mode !== 'gravity') return;
  history.push(snap());
  const C = cols.length, H = lv.cap;
  const next = Array.from({ length: H }, () => []);
  for (let h = 0; h < H; h++) {
    const target = dir > 0 ? next[h] : next[H - 1 - h];
    const order = dir > 0 ? [...Array(C).keys()].reverse() : [...Array(C).keys()];
    for (const c of order) if (cols[c][h]) target.push(cols[c][h]);
  }
  cols = next; lv.cap = C; moves++; sel = null; mx.turns++;
  cols.forEach(c => { if (c.length) c[c.length - 1].h = false; });
  const b = $('board');
  b.animate([{ transform: 'none' }, { transform: `rotate(${dir * 90}deg) scale(.7)`, opacity: .3 }], { duration: 260, easing: 'ease-in' }).onfinish = () => {
    render(); busy = true;
    const t = dropIn();
    setTimeout(() => { busy = false; render(); for (let j = 0; j < cols.length; j++) if (complete(cols[j])) { combo = 1; busy = true; clearColumn(j); return; } check(); }, Math.min(t, 1400));
  };
  sfx('flip'); buzz([20, 40, 20]);
}

// ---------- 🧬 Match & Merge (sort × merge arcade) ----------
const MERGE_PTS = [0, 30, 300, 3000];
function mergeFill(n) { return Array.from({ length: n }, () => 'abcde'[rnd(5)]); }

// ---------- 🍽️ Sort Café (sort × restaurant) ----------
function cafeFill() {
  const onBoard = new Set([...cols.flat().map(x => x.t), ...pockets.filter(Boolean)].filter(t => t !== BUBBLE));
  mx.orders.forEach(o => onBoard.delete(o.t));
  const left = [...onBoard];
  while (mx.orders.length < 2 && left.length) {
    const t = left.splice(rnd(left.length), 1)[0];
    const pat = 12 + rnd(5);
    mx.orders.push({ t, p: pat, max: pat, face: ['😊', '🙂', '😃', '🤗', '😋'][rnd(5)] });
  }
}

// ---------- 👻 Ghost Race (sort × async versus) ----------
function raceLink() {
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set('race', mx.seed);
  u.searchParams.set('g', mx.clears.map(x => x.toFixed(1)).join(','));
  u.searchParams.set('n', store.get('playerName', 'A friend'));
  return u.toString();
}
async function shareRace(time) {
  let name = store.get('playerName', '');
  if (!name) { name = (prompt('Your name for the challenge?') || 'A friend').slice(0, 16); store.set('playerName', name); }
  const url = raceLink(), text = `I cleared this Sea Sort board in ${time}s. Can you beat my ghost? 👻`;
  try { if (navigator.share) { await navigator.share({ title: 'Sea Sort Ghost Race', text, url }); return; } } catch { /* cancelled */ }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Challenge link copied!'); } catch { prompt('Copy this link:', url); }
}

const LAB = {
  gravity: {
    name: 'Gravity Sort', icon: '🌀', undos: Infinity,
    title: () => '🌀 Gravity Sort',
    async start() {
      labLoading('Gravity Sort');
      mx = { kind: 'gravity', turns: 0 };
      const base = await genAsync({ types: 5, per: 4, pockets: 1, pocketReturn: true, reveal: 99, bubbles: 0 });
      mx.base = base;
      setup({ ...base, mode: 'gravity', n: 'G', world: WORLDS[3] });
    },
    restart() { mx.turns = 0; setup({ ...mx.base, mode: 'gravity', n: 'G', world: WORLDS[3] }); },
    bar: () => `<button id="rotL" class="secondary">⟲</button><div class="lbMid"><b>Turn the board</b><small>Tilt your phone sideways or tap ⟲ ⟳ — tiles fall the new way down</small></div><button id="rotR" class="secondary">⟳</button>`,
    bind() { $('rotL').onclick = () => rotateBoard(-1); $('rotR').onclick = () => rotateBoard(1); },
    stuck() { toast('Stuck? Turn the board! ⟲ ⟳'); render(); },
    boardDone() {
      sfx('win'); confetti();
      const b = store.get('bestGravity', 0), score = moves;
      if (!b || score < b) store.set('bestGravity', score);
      setTimeout(() => labResult('🌀', 'Board cleared!', `${moves} moves, ${mx.turns} turns.`, () => LAB.gravity.start(), `Best: ${store.get('bestGravity')} moves`), 600);
    },
  },

  merge: {
    name: 'Match & Merge', icon: '🧬', undos: 0,
    title: () => '🧬 Match & Merge',
    start() {
      hideHome();
      mx = { kind: 'merge', score: 0, drops: 0 };
      const colsInit = Array.from({ length: 5 }, () => { let c; do c = mergeFill(3); while (c[0] === c[1] && c[1] === c[2]); return c.join(''); });
      setup({ cols: colsInit, pockets: 2, pocketReturn: true, reveal: 99, per: 3, cap: 6, par: 0, mode: 'merge', n: 'M', world: WORLDS[0] });
    },
    restart() { LAB.merge.start(); },
    bar: () => `<div class="lbScore"><small>Score</small><b>${mx.score.toLocaleString()}</b></div><div class="lbMid"><small>3 on top pop → 🥇 gold → 💎 diamond</small><div class="dropMeter">${[0, 1, 2, 3].map(k => `<i class="${k < mx.drops % 4 ? 'on' : ''}"></i>`).join('')}<span>new tile</span></div></div><div class="lbScore"><small>Best</small><b>${store.get('bestMerge', 0).toLocaleString()}</b></div>`,
    clearCheck(to) {
      if (to.k !== 'c') return -1;
      const c = cols[to.i];
      return c.length >= 3 && c.slice(-3).every(x => !x.h && x.t === c[c.length - 1].t) ? to.i : -1;
    },
    pop(j, t) {
      const tier = t.length > 1 ? +t[1] : 1;
      cols[j].splice(-3, 3);
      const pts = MERGE_PTS[tier] * combo;
      mx.score += pts;
      const r = $('board').children[j].getBoundingClientRect();
      setTimeout(() => floatText(`+${pts}`, r.left + r.width / 2, r.top + 40), 150);
      if (tier < 3) { cols[j].push({ t: t[0] + (tier + 1), h: false }); toast(tier === 1 ? '🥇 Gold creature!' : '💎 DIAMOND!'); }
      else { confetti(80); toast('💎💎💎 Mega merge! +3000'); }
    },
    onMove() { mx.drops++; if (mx.drops % 4 === 0) mx.dropDue = true; },
    preCheck() {
      if (!mx.dropDue || busy) return false;
      mx.dropDue = false;
      const open = cols.map((c, i) => i).filter(i => cols[i].length < lv.cap);
      if (!open.length) return false;
      const j = open[rnd(open.length)];
      cols[j].push({ t: 'abcde'[rnd(5)], h: false });
      render();
      const el = [...$('board').children[j].querySelectorAll('.tile')].pop();
      el?.animate([{ transform: 'translateY(-300px)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.55,0,1,.45)' });
      setTimeout(() => sfx('drop'), 360);
      const c = cols[j];
      if (c.length >= 3 && c.slice(-3).every(x => x.t === c[c.length - 1].t)) { combo = 1; busy = true; setTimeout(() => clearColumn(j), 420); return true; }
      return false;
    },
    boardDone() { mx.score += 1000; toast('Board cleared! +1000'); cols = cols.map(() => mergeFill(2).map(t => ({ t, h: false }))); render(); },
    stuck() {
      sfx('lose');
      const b = best('bestMerge', mx.score);
      labResult('🧬', 'No moves left!', `You scored ${mx.score.toLocaleString()} points.`, () => LAB.merge.start(), `Best: ${b.toLocaleString()}`);
    },
  },

  orders: {
    name: 'Sort Café', icon: '🍽️', undos: 1,
    title: () => `🍽️ Café · Day ${mx.day}`,
    async start(keep) {
      labLoading(keep ? `Day ${keep.day}` : 'Sort Café');
      mx = keep || { kind: 'orders', coins: 0, hearts: 3, day: 1, served: 0, orders: [] };
      mx.orders = [];
      const base = await genAsync({ types: Math.min(7, 4 + Math.floor(mx.day / 2)), per: 4, pockets: 2, pocketReturn: true, reveal: 2, bubbles: 0 });
      setup({ ...base, mode: 'orders', n: 'O', world: WORLDS[(mx.day - 1) % WORLDS.length] });
      cafeFill(); render();
    },
    restart() { toast('The café is open — no restarts! Use undo.'); },
    bar: () => `<div class="lbScore"><small>${'❤️'.repeat(mx.hearts)}${'🖤'.repeat(3 - mx.hearts)}</small><b>🪙 ${mx.coins}</b></div>` +
      mx.orders.map(o => `<div class="order ${o.p <= 3 ? 'angry' : ''}"><span class="oFace">${o.p <= 3 ? '😠' : o.face}</span><span class="oTile" style="--c:${tileArt(world, o.t).bg}">${tileSvg(world, o.t)}</span><div class="oBar"><i style="width:${100 * o.p / o.max}%"></i></div></div>`).join('') || '<div class="lbMid"><small>Waiting for customers…</small></div>',
    onMove() {
      for (const o of mx.orders) o.p--;
      const gone = mx.orders.filter(o => o.p <= 0);
      if (gone.length) {
        mx.hearts -= gone.length; mx.orders = mx.orders.filter(o => o.p > 0);
        toast('😠 A customer walked out!'); sfx('nope'); buzz(80);
        cafeFill();
      }
    },
    onClear(t) {
      const i = mx.orders.findIndex(o => o.t === t);
      if (i >= 0) {
        const o = mx.orders[i], pay = 10 + o.p * 2;
        mx.coins += pay; mx.served++; mx.orders.splice(i, 1);
        setTimeout(() => { sfx('coin'); toast(`😋 Served! +${pay} 🪙`); }, 300);
      } else setTimeout(() => toast('🤷 Nobody ordered that'), 300);
      cafeFill();
    },
    preCheck() {
      if (mx.hearts > 0) return false;
      sfx('lose');
      const b = best('bestCafe', mx.coins);
      labResult('🍽️', 'Café closed!', `Too many unhappy customers. You served ${mx.served} orders and earned ${mx.coins} coins.`, () => LAB.orders.start(), `Best: 🪙 ${b}`);
      return true;
    },
    boardDone() {
      sfx('win'); confetti(60);
      const bonus = 20 * mx.hearts; mx.coins += bonus;
      best('bestCafe', mx.coins);
      setTimeout(() => showOverlay('☕', `Day ${mx.day} done!`, `All sorted. Tip jar +${bonus} 🪙`, [['Open day ' + (mx.day + 1), () => { mx.day++; LAB.orders.start(mx); }], ['Home', showHome, true]], 0, `🪙 ${mx.coins} coins · ${mx.served} served`), 600);
    },
    stuck() {
      sfx('lose');
      const b = best('bestCafe', mx.coins);
      const btns = [['New café', () => LAB.orders.start()], ['Home', showHome, true]];
      if (undos > 0 && history.length) btns.unshift([`↶ Undo (${undos})`, () => { $('overlay').hidden = true; undo(); }]);
      over = true;
      showOverlay('🍽️', 'Kitchen jammed!', `No moves left. You earned ${mx.coins} coins.`, btns, 0, `Best: 🪙 ${b}`);
    },
  },

  rhythm: {
    name: 'Beat Sort', icon: '🎵', undos: 0,
    title: () => '🎵 Beat Sort',
    async start() {
      startMusic(true);
      mx = { kind: 'rhythm', score: 0, streak: 0, end: 0, boards: 0, judge: '' };
      await LAB.rhythm.next();
      mx.end = performance.now() + 90000;
      clearInterval(labTimer);
      labTimer = setInterval(() => {
        if (lv.mode !== 'rhythm') return clearInterval(labTimer);
        if (performance.now() >= mx.end && !over) {
          clearInterval(labTimer);
          sfx('win'); confetti();
          const b = best('bestBeat', mx.score);
          labResult('🎵', 'Time!', `You scored ${mx.score.toLocaleString()} points and cleared ${mx.boards} boards.`, () => LAB.rhythm.start(), `Best: ${b.toLocaleString()}`);
          if (!audio.music) stopMusic();
        }
        const tl = $('beatTime'); if (tl) tl.textContent = Math.max(0, Math.ceil((mx.end - performance.now()) / 1000)) + 's';
      }, 200);
      LAB.rhythm.pulse();
    },
    async next() {
      labLoading(mx.boards ? 'Next board!' : 'Beat Sort');
      const base = await genAsync({ types: 4 + Math.min(2, mx.boards), per: 4, pockets: 2, pocketReturn: true, reveal: 99, bubbles: 0 });
      setup({ ...base, mode: 'rhythm', n: 'R', world: WORLDS[(4 + mx.boards) % WORLDS.length] });
    },
    pulse() {
      const step = () => {
        if (lv.mode !== 'rhythm' || over) return;
        const ring = $('beatRing');
        if (ring) { const { last, period } = beatInfo(); const ph = ((performance.now() - last) % period) / period; ring.style.transform = `scale(${1.35 - .35 * Math.min(1, ph * 3)})`; ring.style.opacity = 1 - ph * .6; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    stop() { clearInterval(labTimer); if (!audio.music) stopMusic(); },
    restart() { toast('No restarts — keep the beat!'); },
    bar: () => `<div class="lbScore"><small>Score</small><b>${mx.score.toLocaleString()}</b></div><div class="beatWrap"><div id="beatRing"></div><span id="beatJudge">${mx.judge}</span></div><div class="lbScore"><small>x${1 + Math.min(4, Math.floor(mx.streak / 4))} · 🔥${mx.streak}</small><b id="beatTime">90s</b></div>`,
    onMove() {
      const { last, period } = beatInfo();
      const d = (performance.now() - last) % period, dist = Math.min(d, period - d);
      const mult = 1 + Math.min(4, Math.floor(mx.streak / 4));
      if (dist <= 110) { mx.streak++; mx.score += 100 * mult; mx.judge = 'PERFECT!'; sfx('perfect'); }
      else if (dist <= 200) { mx.score += 50 * mult; mx.judge = 'Good'; }
      else { mx.streak = 0; mx.score += 10; mx.judge = 'Miss'; }
    },
    onClear() { mx.score += 300 * (1 + Math.min(4, Math.floor(mx.streak / 4))); },
    boardDone() { mx.boards++; mx.score += 1000; toast('Board cleared! +1000'); LAB.rhythm.next(); },
    stuck() { mx.score = Math.max(0, mx.score - 300); toast('Stuck — fresh board! −300'); LAB.rhythm.next(); },
  },

  race: {
    name: 'Ghost Race', icon: '👻', undos: 3,
    title: () => '👻 Ghost Race',
    async start(seed, ghost, ghostName) {
      labLoading(ghost ? `${ghostName}'s challenge` : 'Ghost Race');
      seed = seed || (1 + rnd(999999));
      mx = { kind: 'race', seed, t0: 0, clears: [], ghost: ghost || null, ghostName: ghostName || '', sets: 0 };
      const base = await genAsync({ types: 5, per: 4, pockets: 2, pocketReturn: true, reveal: 2, bubbles: 0 }, seed);
      mx.sets = new Set(base.cols.join('')).size;
      setup({ ...base, mode: 'race', n: 'X', world: WORLDS[seed % WORLDS.length] });
      mx.t0 = performance.now();
      clearInterval(labTimer);
      labTimer = setInterval(() => { if (lv.mode !== 'race' || over) return clearInterval(labTimer); renderLabBar(); }, 250);
    },
    stop() { clearInterval(labTimer); },
    restart() { LAB.race.start(mx.seed, mx.ghost, mx.ghostName); },
    bar() {
      const t = (performance.now() - mx.t0) / 1000;
      const me = 100 * mx.clears.length / mx.sets;
      const gh = mx.ghost ? 100 * mx.ghost.filter(x => x <= t).length / mx.sets : 0;
      return `<div class="lbScore"><small>Time</small><b>${t.toFixed(1)}s</b></div><div class="race"><div class="lane"><span>You</span><div class="track"><i class="me" style="width:${me}%"></i></div></div>` +
        (mx.ghost ? `<div class="lane"><span>👻 ${mx.ghostName}</span><div class="track"><i class="gh" style="width:${gh}%"></i></div></div>` : `<div class="lane"><small>Finish, then send the link to challenge someone</small></div>`) + '</div>';
    },
    onClear() { mx.clears.push((performance.now() - mx.t0) / 1000); },
    boardDone() {
      over = true; clearInterval(labTimer); sfx('win'); confetti();
      const time = ((performance.now() - mx.t0) / 1000).toFixed(1);
      let verdict = '';
      if (mx.ghost) { const gt = mx.ghost[mx.ghost.length - 1]; verdict = +time < gt ? `🏆 You beat ${mx.ghostName} by ${(gt - time).toFixed(1)}s!` : `👻 ${mx.ghostName} wins by ${(time - gt).toFixed(1)}s`; }
      setTimeout(() => showOverlay('👻', 'Finished!', `${time}s · ${moves} moves`, [['📤 Challenge someone', () => shareRace(time)], ['New race', () => LAB.race.start()], ['Home', showHome, true]], 0, verdict || 'Send your ghost to Regina!'), 600);
    },
    stuck() {
      over = true; sfx('lose'); clearInterval(labTimer);
      const btns = [['Retry same board', () => LAB.race.restart()], ['Home', showHome, true]];
      if (undos > 0 && history.length) btns.unshift([`↶ Undo (${undos})`, () => { $('overlay').hidden = true; over = false; undo(); labTimer = setInterval(() => { if (lv.mode !== 'race' || over) return clearInterval(labTimer); renderLabBar(); }, 250); }]);
      showOverlay('👻', 'Stuck!', 'No moves left on this board.', btns);
    },
  },

  story: {
    name: "Finn's Story", icon: '📖', undos: 3,
    title: () => `📖 Ch. ${mx.ch + 1}: ${CHAPTERS[mx.ch].title}`,
    async start(ch) {
      ch = ch ?? Math.min(store.get('storyCh', 0), CHAPTERS.length - 1);
      labLoading(`Chapter ${ch + 1}`);
      mx = { kind: 'story', ch, line: -1 };
      const base = await genAsync(CHAPTERS[ch].cfg, 700 + ch);
      mx.base = base;
      setup({ ...base, mode: 'story', n: 'S', world: WORLDS[0] });
    },
    restart() { mx.line = -1; setup({ ...mx.base, mode: 'story', n: 'S', world: WORLDS[0] }); },
    bar() {
      const C = CHAPTERS[mx.ch];
      const [who, name, text] = mx.line < 0 ? C.intro : C.lines[Math.min(mx.line, C.lines.length - 1)];
      return `<div class="speaker" style="--c:${tileArt(WORLDS[0], who).bg}">${tileSvg(WORLDS[0], who)}</div><div class="bubbleText"><b>${name}</b><span>${text}</span><small>${mx.line + 1}/${C.lines.length} · clear a set to continue</small></div>`;
    },
    onClear() { mx.line++; sfx('perfect'); },
    boardDone() {
      sfx('win'); confetti();
      const C = CHAPTERS[mx.ch], last = mx.ch === CHAPTERS.length - 1;
      store.set('storyCh', Math.max(store.get('storyCh', 0), Math.min(mx.ch + 1, CHAPTERS.length - 1)));
      if (last) store.set('storyDone', true);
      const btns = last ? [['Read again from chapter 1', () => LAB.story.start(0)], ['Home', showHome, true]] : [[`Chapter ${mx.ch + 2} ▶`, () => LAB.story.start(mx.ch + 1)], ['Home', showHome, true]];
      setTimeout(() => { over = true; showOverlay('📖', `Chapter ${mx.ch + 1} complete`, C.outro, btns, 0, last ? '🎉 The End — thanks for playing!' : ''); }, 700);
    },
    stuck() {
      over = true; sfx('lose');
      const btns = [['Try the chapter again', () => LAB.story.restart()], ['Home', showHome, true]];
      if (undos > 0 && history.length) btns.unshift([`↶ Undo (${undos})`, () => { $('overlay').hidden = true; over = false; undo(); }]);
      showOverlay('📖', 'Stuck!', 'Finn needs a different plan. Undo or try again.', btns);
    },
  },
};

// ---------- buttons ----------
$('btnUndo').onclick = undo;
$('btnRestart').onclick = () => {
  if (lv.mode === 'run') { toast('No restarts in a run — use undo or a flip'); return; }
  if (lv.mode === 'boss') { loadBoss(lv.bi); return; }
  if (lab()) { lab().restart(); return; }
  if (!lv.daily && !onboarding() && moves > 0 && store.get('winStreak', 0) > 0) { store.set('winStreak', 0); toast('Restarted — win streak reset'); }
  lv.daily ? setup(lv) : loadLevel(lv.n);
};
$('btnFlip').onclick = async () => {
  if (needsPermission && !tiltGranted) { if (await enableTilt()) { toast('Now turn your phone upside down and back!'); return; } }
  flip('button');
};
$('btnHome').onclick = showHome;
$('hClose').onclick = hideHome;
$('hPlay').onclick = () => { hideHome(); startMusic(); if (!campaign()) loadLevel(store.get('current', 1)); };
$('hDaily').onclick = () => { hideHome(); startMusic(); toast('Loading today\'s puzzle…'); setTimeout(loadDaily, 30); };
$('hAquarium').onclick = showAquarium;
$('hBoss').onclick = openBossPicker;
['gravity', 'merge', 'orders', 'rhythm', 'race', 'story'].forEach(m => { $('h_' + m).onclick = () => { startMusic(); LAB[m].start(); }; });
$('hRun').onclick = () => { startMusic(); startRun(); };
$('hLevels').onclick = openPicker;
$('aqBack').onclick = () => { closeAquarium(); $('aquarium').hidden = true; showHome(); };
$('btnClosePicker').onclick = () => { $('levelPicker').hidden = true; };
$('tMusic').onclick = () => { audio.music = !audio.music; store.set('music', audio.music); audio.music ? startMusic() : stopMusic(); showHome(); };
$('tSound').onclick = () => { audio.sound = !audio.sound; store.set('sound', audio.sound); showHome(); };
addEventListener('pointerdown', () => startMusic(), { once: true });

// ---------- start ----------
const qs = new URLSearchParams(location.search);
if (qs.get('race')) { /* a ghost-race link: skip the normal start (handled below) */ }
else if (store.get('mode', 'level') === 'daily' && store.get('dailyLv', {}).date === todayKey()) loadDaily();
else loadLevel(Math.min(store.get('current', 1), LEVELS.length));
if (qs.get('race')) {
  const g = (qs.get('g') || '').split(',').map(Number).filter(x => x > 0);
  LAB.race.start(+qs.get('race'), g.length ? g : null, (qs.get('n') || 'A friend').slice(0, 16));
  window.history.replaceState(null, '', location.pathname + (location.search.includes('debug') ? '?debug' : ''));
} else if (!store.get('seenHome', false)) { store.set('seenHome', true); showHome(); }

// test hook (only with ?debug in the URL)
if (location.search.includes('debug')) window.__ss = { win: () => { cols = cols.map(() => []); pockets = pockets.map(() => null); render(); check(); }, state: () => ({ boss, run: run && { k: run.k, perks: run.perks, flips: run.flips }, moves, mx, mode: lv.mode, cap: lv.cap, cols: cols.map(c => c.map(x => x.t).join('')) }), lab: LAB, rotate: rotateBoard };
