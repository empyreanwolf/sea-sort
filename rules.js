// Shared game rules — used by the game (browser) and the level generator (node).
// State: { cols: [[type,...]], pockets: [type|null,...] }  (last item in a column = front tile)
// '*' is a bubble: a wildcard that stacks on anything, takes anything on top, and counts as any creature in a set.

export const BUBBLE = '*';

export function frontGroup(col) {
  if (!col.length) return 0;
  const t = col[col.length - 1];
  if (t === BUBBLE) return 1;
  let n = 0;
  for (let i = col.length - 1; i >= 0 && col[i] === t; i--) n++;
  return n;
}

// Can `type` go onto column `col`? (fromPocketLocked: locked pocket tiles may only stack on a match)
export function canDrop(col, type, cap, fromPocketLocked = false) {
  if (col.length >= cap) return false;
  if (!col.length) return !fromPocketLocked;
  const top = col[col.length - 1];
  return top === type || top === BUBBLE || type === BUBBLE;
}

// All legal moves. src/dst: {k:'c'|'p', i}
export function legalMoves(s, lv) {
  const out = [];
  const { cap, pocketReturn } = lv;
  s.cols.forEach((c, i) => {
    if (!c.length) return;
    const t = c[c.length - 1];
    const g = frontGroup(c);
    s.cols.forEach((d, j) => {
      if (i === j) return;
      if (!d.length && g === c.length) return; // pointless: whole column to empty column
      if (canDrop(d, t, cap)) out.push({ from: { k: 'c', i }, to: { k: 'c', i: j } });
    });
    const free = s.pockets.indexOf(null);
    if (free >= 0) out.push({ from: { k: 'c', i }, to: { k: 'p', i: free } });
  });
  s.pockets.forEach((t, i) => {
    if (t == null) return;
    s.cols.forEach((d, j) => {
      if (canDrop(d, t, cap, !pocketReturn)) out.push({ from: { k: 'p', i }, to: { k: 'c', i: j } });
    });
  });
  return out;
}

// Apply a move, returns new state (doesn't mutate). Column→column moves as many of the group as fit.
export function applyMove(s, m, lv) {
  const cols = s.cols.map(c => c.slice());
  const pockets = s.pockets.slice();
  if (m.from.k === 'c') {
    const src = cols[m.from.i];
    const t = src[src.length - 1];
    if (m.to.k === 'p') {
      pockets[m.to.i] = src.pop();
    } else {
      const dst = cols[m.to.i];
      let n = Math.min(frontGroup(src), lv.cap - dst.length);
      while (n-- > 0) dst.push(src.pop());
    }
    void t;
  } else {
    cols[m.to.i].push(pockets[m.from.i]);
    pockets[m.from.i] = null;
  }
  // a finished creature set clears off the board
  const d = cols[m.to.k === 'c' ? m.to.i : -1];
  if (d && isComplete(d, lv)) d.length = 0;
  return { cols, pockets };
}

export function isComplete(col, lv) {
  if (col.length !== lv.per) return false;
  const real = col.filter(t => t !== BUBBLE);
  return real.length > 0 && real.every(t => t === real[0]);
}

export function isWon(s) {
  return s.pockets.every(p => p == null) && s.cols.every(c => !c.length);
}

export function key(s) {
  return s.cols.map(c => c.join('')).sort().join('|') + '#' + s.pockets.filter(p => p != null).sort().join('');
}
