// Level generator shared by tools/gen-levels.mjs (campaign) and the game (daily puzzle).
import { legalMoves, applyMove, isWon, key, frontGroup, BUBBLE } from './rules.js';

export function rng(seed) {
  seed = seed >>> 0;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}

export function solve(start, lv, limit = 300000, jitter = null) {
  const seen = new Set();
  let nodes = 0;
  const path = [];
  const score = s => {
    let sc = 0;
    for (const c of s.cols) { const g = frontGroup(c); sc += g === c.length ? c.length * 2 : g; }
    return sc - s.pockets.filter(p => p != null).length * 2;
  };
  function dfs(s) {
    if (isWon(s)) return true;
    if (++nodes > limit) return false;
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    const next = legalMoves(s, lv).map(m => ({ m, n: applyMove(s, m, lv) }));
    next.sort((a, b) => score(b.n) - score(a.n) + (jitter ? (jitter() - .5) * 3 : 0));
    for (const { m, n } of next) {
      path.push(m);
      if (dfs(n)) return true;
      path.pop();
    }
    return false;
  }
  return dfs(start) ? { moves: path.length, nodes, path: path.slice() } : null;
}

// Beam search for a short solution — gives a fair "par" for stars.
export function beamPar(start, lv, width = 1500, maxDepth = 400) {
  const score = s => {
    let sc = 0;
    for (const c of s.cols) { const g = frontGroup(c); sc += g === c.length ? c.length * 2 : g; }
    return sc - s.pockets.filter(p => p != null).length * 2 - s.cols.reduce((n, c) => n + c.length, 0) * 3;
  };
  let frontier = [start];
  const seen = new Set([key(start)]);
  for (let d = 1; d <= maxDepth; d++) {
    const next = [];
    for (const s of frontier) for (const m of legalMoves(s, lv)) {
      const n = applyMove(s, m, lv);
      if (isWon(n)) return d;
      const k = key(n);
      if (seen.has(k)) continue;
      seen.add(k); n._sc = score(n); next.push(n);
    }
    if (!next.length) return null;
    next.sort((a, b) => b._sc - a._sc);
    frontier = next.slice(0, width);
  }
  return null;
}

// cfg: { types, per, pockets, pocketReturn, reveal, bubbles }
export function generate(cfg, salt, { maxSeeds = 5000, parTries = 40, limit = 300000, parLimit = 60000, beamWidth = 1500 } = {}) {
  const { types, per, pockets, pocketReturn, reveal, bubbles = 0 } = cfg;
  const lv = { cap: per + 1, per, pocketReturn };
  for (let seed = 1; seed < maxSeeds; seed++) {
    const r = rng(seed * 7919 + salt * 104729);
    const tiles = [];
    // a few types get one creature swapped for a bubble
    const bubbleTypes = new Set();
    while (bubbleTypes.size < bubbles) bubbleTypes.add(Math.floor(r() * types));
    for (let t = 0; t < types; t++) for (let i = 0; i < per; i++)
      tiles.push(bubbleTypes.has(t) && i === 0 ? BUBBLE : 'abcdefghijkl'[t]);
    for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
    const cols = [];
    for (let c = 0; c < types; c++) cols.push(tiles.slice(c * per, c * per + per));
    if (cols.some(c => c.every(t => t === c[0]))) continue;
    const start = { cols, pockets: Array(pockets).fill(null) };
    const res = solve(start, lv, limit);
    if (!res || res.moves < types * 2) continue;
    let par = res.moves;
    for (let t = 1; t <= parTries; t++) {
      const r2 = solve(start, lv, parLimit, rng(t * 31 + seed));
      if (r2 && r2.moves < par) par = r2.moves;
    }
    let bp = beamPar(start, lv, beamWidth);
    if (!bp) bp = beamPar(start, lv, beamWidth * 6);
    if (bp && bp < par) par = bp;
    return { cols: cols.map(c => c.join('')), pockets, pocketReturn, reveal, per, cap: lv.cap, par };
  }
  return null;
}
