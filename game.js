import { LEVELS } from './levels.js';
import { canDrop } from './rules.js';

const CREATURES = {
  a: { e: '🐠', c: '#ffe27a' }, b: { e: '🦞', c: '#ff9b8a' }, c: { e: '🐡', c: '#ffc78a' },
  d: { e: '🐙', c: '#e5a8ff' }, e: { e: '🐚', c: '#ffc2dc' }, f: { e: '🪼', c: '#a8e3ff' },
  g: { e: '🐋', c: '#9cc3ff' }, h: { e: '🦀', c: '#ffb38a' }, i: { e: '🐬', c: '#a8f0e8' },
  j: { e: '🦑', c: '#ffd0b0' }, k: { e: '🪸', c: '#ffa8c8' }, l: { e: '🐢', c: '#b8f0a8' },
};
const UNDO_PER_LEVEL = 3;
const $ = id => document.getElementById(id);

const store = {
  get(k, d) { try { const v = localStorage.getItem('seasort.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('seasort.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

let lv, cols, pockets, sel, history, undos, moves, over;

function load(n) {
  lv = LEVELS[n - 1];
  cols = lv.cols.map(s => [...s].map((t, i) => ({ t, h: i < s.length - lv.reveal })));
  pockets = Array(lv.pockets).fill(null);
  sel = null; history = []; undos = UNDO_PER_LEVEL; moves = 0; over = false;
  store.set('current', n);
  $('lvlName').textContent = 'Level ' + lv.n;
  $('lvlRule').textContent = `${lv.pockets} pockets · ` + (lv.pocketReturn ? 'take back any time' : 'pocket tiles only stack on a match');
  $('overlay').hidden = true;
  render();
}

function snapshot() { return JSON.stringify({ cols, pockets, moves }); }

function revealFronts() {
  for (const c of cols) if (c.length && c[c.length - 1].h) c[c.length - 1].h = false;
}

// number of tiles in the visible front group of a column
function group(c) {
  if (!c.length) return 0;
  const t = c[c.length - 1].t; let n = 0;
  for (let i = c.length - 1; i >= 0 && !c[i].h && c[i].t === t; i--) n++;
  return n;
}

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
    if (canDrop(c.map(x => x.t), t, lv.cap, sel.k === 'p' && !lv.pocketReturn)) out.add('c' + j);
  });
  if (sel.k === 'c') { const f = pockets.indexOf(null); if (f >= 0) out.add('p' + f); }
  return out;
}

function tap(k, i) {
  if (over) return;
  if (!sel) {
    if (k === 'c' && cols[i].length) sel = { k, i };
    else if (k === 'p' && pockets[i] != null) sel = { k, i };
    else return;
    if (!targets().size) { toast('No move for this one'); sel = null; }
    render(); return;
  }
  if (sel.k === k && sel.i === i) { sel = null; render(); return; }
  const tg = targets();
  // tapping an empty pocket when another is the target → use first free
  if (k === 'p' && pockets[i] == null && sel.k === 'c' && tg.size && [...tg].some(x => x[0] === 'p')) i = pockets.indexOf(null);
  if (!tg.has(k + i)) {
    // switch selection instead
    sel = null; tap(k, i); return;
  }
  history.push(snapshot());
  if (sel.k === 'c' && k === 'c') {
    const src = cols[sel.i], dst = cols[i];
    let n = Math.min(group(src), lv.cap - dst.length);
    while (n-- > 0) dst.push(src.pop());
  } else if (sel.k === 'c' && k === 'p') {
    pockets[i] = cols[sel.i].pop().t;
  } else {
    cols[i].push({ t: pockets[sel.i], h: false }); pockets[sel.i] = null;
  }
  moves++; sel = null;
  revealFronts();
  buzz(10);
  render();
  check();
}

function anyMove() {
  const free = pockets.includes(null);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i]; if (!c.length) continue;
    if (free) return true;
    const t = c[c.length - 1].t;
    for (let j = 0; j < cols.length; j++) if (i !== j && canDrop(cols[j].map(x => x.t), t, lv.cap)) {
      if (!cols[j].length && group(c) === c.length) continue;
      return true;
    }
  }
  for (const t of pockets) if (t != null)
    for (const d of cols) if (canDrop(d.map(x => x.t), t, lv.cap, !lv.pocketReturn)) return true;
  return false;
}

function check() {
  const won = pockets.every(p => p == null) && cols.every(c => !c.length || (c.length === lv.per && c.every(x => x.t === c[0].t)));
  if (won) {
    over = true;
    const best = store.get('done', {});
    best[lv.n] = Math.min(best[lv.n] || 1e9, moves); store.set('done', best);
    const last = lv.n === LEVELS.length;
    buzz([30, 40, 30]);
    setTimeout(() => showOverlay('🎉', 'Level cleared!', `Solved in ${moves} moves.`,
      last ? [['Play again', () => load(lv.n)]] : [['Next level ▶', () => load(lv.n + 1)], ['Replay', () => load(lv.n), true]]), 350);
    return;
  }
  if (!anyMove()) {
    over = true;
    buzz(120);
    const btns = [['Try again', () => load(lv.n)]];
    if (undos > 0 && history.length) btns.unshift([`Undo (${undos} left)`, () => { $('overlay').hidden = true; undo(); }]);
    showOverlay('🫧', 'Out of moves', 'No tile can stack and the pockets are full.', btns);
  }
}

function undo() {
  if (!history.length || undos <= 0) return;
  const s = JSON.parse(history.pop());
  cols = s.cols; pockets = s.pockets; moves = s.moves;
  undos--; sel = null; over = false; render();
}

function tileEl(x) {
  const d = document.createElement('div');
  if (x.h) { d.className = 'tile hidden'; d.textContent = '?'; }
  else { d.className = 'tile'; d.textContent = CREATURES[x.t].e; d.style.background = CREATURES[x.t].c; }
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
      col.appendChild(el);
    });
    const sorted = c.length === lv.per && c.every(x => !x.h && x.t === c[0].t);
    if (sorted) col.classList.add('done');
    col.onclick = () => tap('c', i);
    b.appendChild(col);
  });
  const p = $('pockets'); p.innerHTML = '';
  pockets.forEach((t, i) => {
    const s = document.createElement('div');
    s.className = 'pocket' + (tg.has('p' + i) ? ' target' : '') + (sel && sel.k === 'p' && sel.i === i ? ' sel' : '') + (!lv.pocketReturn ? ' locked' : '');
    if (t != null) s.appendChild(tileEl({ t, h: false }));
    s.onclick = () => tap('p', i);
    p.appendChild(s);
  });
  $('moves').textContent = 'Moves ' + moves;
  $('undoLeft').textContent = `(${undos})`;
  $('btnUndo').disabled = !history.length || undos <= 0 || over;
}

function showOverlay(emoji, title, text, btns) {
  $('ovEmoji').textContent = emoji; $('ovTitle').textContent = title; $('ovText').textContent = text;
  const w = $('ovBtns'); w.innerHTML = '';
  for (const [label, fn, secondary] of btns) {
    const bt = document.createElement('button'); bt.textContent = label;
    if (secondary) bt.className = 'secondary';
    bt.onclick = fn; w.appendChild(bt);
  }
  $('overlay').hidden = false;
}

function openPicker() {
  const done = store.get('done', {});
  const g = $('levelGrid'); g.innerHTML = '';
  const unlocked = Math.max(1, ...Object.keys(done).map(Number).map(n => n + 1));
  LEVELS.forEach(l => {
    const bt = document.createElement('button');
    bt.textContent = done[l.n] ? `${l.n} ★` : l.n;
    bt.disabled = l.n > unlocked;
    bt.className = done[l.n] ? 'cleared' : '';
    bt.onclick = () => { $('levelPicker').hidden = true; load(l.n); };
    g.appendChild(bt);
  });
  $('levelPicker').hidden = false;
}

let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1200); }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { /* ignore */ } }

$('btnUndo').onclick = undo;
$('btnRestart').onclick = () => load(lv.n);
$('btnLevels').onclick = openPicker;
$('btnClosePicker').onclick = () => { $('levelPicker').hidden = true; };

load(Math.min(store.get('current', 1), LEVELS.length));
if (!store.get('seenHelp', false)) {
  store.set('seenHelp', true);
  showOverlay('🐠', 'Sea Sort', 'Tap a column, then tap where to move its top tile. Tiles only stack on the same creature. Stuck? Park a tile in a pocket. Sort every column into one creature to win!', [['Play', () => { $('overlay').hidden = true; }]]);
}
