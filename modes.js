// Boss Battles + Endless Run (roguelite) — data and art. Game logic lives in game.js.
import { WORLDS, tileArt } from './themes.js';

// One boss per world: a giant, crowned, angry version of one of that world's tiles.
export const BOSSES = [
  { name: 'Kraken King', tile: 'd', brow: 34, gap: 12 },
  { name: 'Gummy Giant', tile: 'f', brow: 23, gap: 8 },
  { name: 'Big Bad Hog', tile: 'b', brow: 34, gap: 14 },
  { name: 'Zorg the Alien', tile: 'e', brow: 33, gap: 14 },
  { name: 'Tiger Tyrant', tile: 'g', brow: 40, gap: 12 },
  { name: 'Frost Bear', tile: 'b', brow: 38, gap: 12 },
  { name: 'Rex Rampage', tile: 'a', brow: 0 },
  { name: 'Grape Overlord', tile: 'd', brow: 35, gap: 6 },
].map((b, i) => ({ ...b, world: WORLDS[i], every: Math.max(4, 7 - Math.floor(i / 2)) }));

export function bossSvg(i) {
  const b = BOSSES[i], art = tileArt(b.world, b.tile);
  const brows = b.brow ? `<path d="M${50 - b.gap - 8} ${b.brow - 5} l${12} ${5} M${50 + b.gap + 8} ${b.brow - 5} l${-12} ${5}" stroke="#1d1d2b" stroke-width="5" stroke-linecap="round"/>` : '';
  return `<svg viewBox="-8 -22 116 124" xmlns="http://www.w3.org/2000/svg">
    <circle cx="50" cy="50" r="50" fill="${art.bg}"/>
    <g>${art.svg}${brows}</g>
    <path d="M28 -4 l6 -14 l10 10 l6 -14 l6 14 l10 -10 l6 14Z" fill="#ffd23f" stroke="#1d1d2b" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="50" cy="-10" r="3" fill="#f2454b"/></svg>`;
}

// Endless Run perks. max = how many times it can be picked in one run.
export const PERKS = {
  pocket: { icon: '🧺', name: 'Extra pocket', text: '+1 pocket on every board', max: 2 },
  undo: { icon: '↶', name: 'Undo pack', text: '+3 undos on every board', max: 3 },
  flip: { icon: '📱', name: 'Flip charge', text: '+2 flips on every board', max: 3 },
  key: { icon: '🔑', name: 'Master key', text: 'Pockets never lock', max: 1 },
  buoy: { icon: '🛟', name: 'Life buoy', text: 'Survive one fail and retry the board', max: 9 },
  bubble: { icon: '🫧', name: 'Bubble luck', text: '+1 wild bubble on every board', max: 2 },
  eyes: { icon: '👀', name: 'Sharp eyes', text: '+1 face-up tile in every tube', max: 2 },
};
export const RUN_LENGTH = 10;

// Base board for run step k (1..10) — perks are applied on top, and only ever make it easier.
export function runConfig(k) {
  return { types: Math.min(8, 4 + Math.floor((k - 1) / 2)), per: k < 5 ? 4 : 5, pockets: 2, pocketReturn: k < 4, reveal: 2, bubbles: k % 3 === 0 ? 1 : 0 };
}

export function pickPerks(owned) {
  const pool = Object.keys(PERKS).filter(id => (owned[id] || 0) < PERKS[id].max);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}
