// Original cute cartoon sea creatures (SVG, 100x100). Placeholder art until the design team's PNGs arrive.
const eye = (x, y, r = 7) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#1d1d2b"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .38}" fill="#fff"/>`;
const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.5" fill="#ff7a9a" opacity=".55"/>`;
const smile = (x, y, w = 8) => `<path d="M${x - w / 2} ${y} q${w / 2} ${w * .6} ${w} 0" stroke="#1d1d2b" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const O = 'stroke="#1d1d2b" stroke-width="3" stroke-linejoin="round"';

export const ART = {
  // yellow fish
  a: { bg: '#fff1b8', svg: `<path d="M78 50 L96 32 L94 68 Z" fill="#ffb627" ${O}/><ellipse cx="48" cy="50" rx="34" ry="26" fill="#ffd23f" ${O}/><path d="M40 26 q10 -14 22 -2" fill="#ffb627" ${O}/><path d="M50 30 v40 M62 32 v36" stroke="#ffb627" stroke-width="6"/>${eye(30, 45)}${blush(30, 58)}${smile(24, 60, 7)}` },
  // red lobster
  b: { bg: '#ffd6cf', svg: `<path d="M30 30 q-18 -6 -16 -22 q10 2 12 10 q4 -10 12 -8 q-2 14 -8 20Z" fill="#f2545b" ${O}/><path d="M70 30 q18 -6 16 -22 q-10 2 -12 10 q-4 -10 -12 -8 q2 14 8 20Z" fill="#f2545b" ${O}/><ellipse cx="50" cy="52" rx="22" ry="26" fill="#f2545b" ${O}/><path d="M38 80 l12 14 l12 -14Z" fill="#d63c45" ${O}/><path d="M34 64 h32" stroke="#d63c45" stroke-width="4"/>${eye(42, 44, 6)}${eye(58, 44, 6)}${smile(50, 54, 8)}` },
  // pufferfish
  c: { bg: '#ffe3c2', svg: `<g fill="#f4a259" ${O}><path d="M50 8 l5 12 h-10Z"/><path d="M50 92 l5 -12 h-10Z"/><path d="M12 50 l12 -5 v10Z"/><path d="M20 20 l12 6 l-6 6Z"/><path d="M80 20 l-12 6 l6 6Z"/><path d="M20 80 l12 -6 l-6 -6Z"/></g><circle cx="52" cy="50" r="32" fill="#ffc15e" ${O}/><path d="M84 50 l12 -10 v20Z" fill="#f4a259" ${O}/><ellipse cx="50" cy="64" rx="20" ry="12" fill="#fff4dc"/>${eye(40, 44)}${eye(62, 44)}${blush(34, 56)}${blush(68, 56)}<ellipse cx="51" cy="60" rx="4" ry="5" fill="#1d1d2b"/>` },
  // purple octopus
  d: { bg: '#efd9ff', svg: `<g fill="#b46ee0" ${O}><path d="M22 62 q-10 20 -2 30 q8 -2 10 -16"/><path d="M38 66 q-4 24 4 28 q6 -6 4 -26"/><path d="M62 66 q4 24 -4 28 q-6 -6 -4 -26"/><path d="M78 62 q10 20 2 30 q-8 -2 -10 -16"/></g><path d="M18 60 q0 -50 32 -50 q32 0 32 50 q-32 10 -64 0Z" fill="#c98af0" ${O}/>${eye(38, 42)}${eye(62, 42)}${blush(30, 54)}${blush(70, 54)}${smile(50, 54, 10)}` },
  // pink shell
  e: { bg: '#ffe0ee', svg: `<path d="M50 88 L14 40 Q50 0 86 40 Z" fill="#ff9ec7" ${O}/><path d="M50 88 L30 26 M50 88 L50 18 M50 88 L70 26" stroke="#e5689f" stroke-width="4" fill="none"/><path d="M40 90 h20 l-4 -8 h-12Z" fill="#e5689f" ${O}/>${eye(40, 54, 5)}${eye(60, 54, 5)}${smile(50, 63, 7)}` },
  // blue jellyfish
  f: { bg: '#d6f1ff', svg: `<g stroke="#6cc1ef" stroke-width="5" fill="none" stroke-linecap="round"><path d="M30 60 q-6 12 2 20 q6 8 -2 16"/><path d="M45 62 q6 12 -2 20 q-6 8 2 14"/><path d="M58 62 q-6 12 2 20 q6 8 -2 14"/><path d="M72 60 q6 12 -2 20 q-6 8 2 16"/></g><path d="M16 60 q0 -48 34 -48 q34 0 34 48 q-8 6 -17 0 q-8 6 -17 0 q-8 6 -17 0 q-9 6 -17 0Z" fill="#8fd6ff" ${O}/>${eye(38, 40)}${eye(62, 40)}${blush(30, 50)}${blush(70, 50)}${smile(50, 50, 8)}` },
  // navy whale
  g: { bg: '#d8e6ff', svg: `<path d="M50 20 q-4 -10 -10 -8 M50 20 q4 -10 10 -8" stroke="#6fb3ff" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M82 46 q8 -14 14 -10 q-2 10 -10 16 q8 6 10 16 q-8 2 -14 -10Z" fill="#3d5a99" ${O}/><path d="M10 56 q0 -32 38 -32 q36 0 36 30 q0 22 -38 22 q-36 0 -36 -20Z" fill="#4d6fb8" ${O}/><path d="M14 60 q34 18 66 0 q-6 14 -34 14 q-26 0 -32 -14Z" fill="#cfe0ff"/>${eye(32, 48)}${blush(26, 58)}${smile(40, 58, 8)}` },
  // orange crab
  h: { bg: '#ffe1cc', svg: `<path d="M18 40 q-14 -10 -4 -26 q6 8 10 4 q4 10 -6 22Z M82 40 q14 -10 4 -26 q-6 8 -10 4 q-4 10 6 22Z" fill="#ff7b39" ${O}/><g stroke="#1d1d2b" stroke-width="3"><path d="M24 66 l-12 8 M24 72 l-10 12 M76 66 l12 8 M76 72 l10 12"/></g><ellipse cx="50" cy="60" rx="30" ry="22" fill="#ff8c4b" ${O}/><path d="M40 40 v-12 M60 40 v-12" stroke="#1d1d2b" stroke-width="3"/>${eye(40, 26, 6)}${eye(60, 26, 6)}${blush(32, 64)}${blush(68, 64)}${smile(50, 62, 12)}` },
  // teal dolphin
  i: { bg: '#d2f7f1', svg: `<path d="M44 26 q4 -14 14 -16 q-2 10 2 18Z" fill="#2fb5a8" ${O}/><path d="M12 62 q10 -38 48 -36 q30 2 30 24 q0 8 -8 8 q-14 0 -26 10 q-14 12 -30 6 q-8 -4 -14 -12Z" fill="#45d0c2" ${O}/><path d="M80 52 q12 0 14 6 q-8 4 -16 0" fill="#45d0c2" ${O}/><path d="M24 70 q-12 6 -14 18 q10 -4 18 -10" fill="#2fb5a8" ${O}/>${eye(62, 42, 6)}${blush(68, 52)}` },
  // peach squid
  j: { bg: '#ffe7d6', svg: `<g stroke="#f28f6b" stroke-width="5" fill="none" stroke-linecap="round"><path d="M34 70 v22 M44 72 v20 M56 72 v20 M66 70 v22"/></g><path d="M50 6 L82 40 Q84 74 50 74 Q16 74 18 40 Z" fill="#ffad8a" ${O}/>${eye(38, 50, 6)}${eye(62, 50, 6)}${blush(32, 60)}${blush(68, 60)}${smile(50, 62, 7)}` },
  // coral
  k: { bg: '#ffdbe8', svg: `<path d="M50 92 v-30 q-2 -20 -18 -28 M50 62 q4 -22 20 -30 M36 40 q-4 -16 -18 -18 M66 36 q2 -14 14 -22 M50 70 q-20 -4 -28 -20 M50 70 q20 -2 28 -18" stroke="#ff5d8f" stroke-width="10" fill="none" stroke-linecap="round"/><g fill="#ffd23f"><circle cx="18" cy="22" r="6"/><circle cx="80" cy="14" r="6"/><circle cx="22" cy="50" r="5"/><circle cx="78" cy="52" r="5"/></g><path d="M30 92 h40" stroke="#1d1d2b" stroke-width="3" stroke-linecap="round"/>` },
  // green turtle
  l: { bg: '#dcf7d2', svg: `<ellipse cx="22" cy="70" rx="10" ry="7" fill="#7ad35b" ${O}/><ellipse cx="78" cy="70" rx="10" ry="7" fill="#7ad35b" ${O}/><circle cx="50" cy="26" r="16" fill="#8be06c" ${O}/><ellipse cx="50" cy="62" rx="32" ry="24" fill="#3f9e4a" ${O}/><path d="M50 40 v44 M22 58 h56 M34 44 l8 14 M66 44 l-8 14" stroke="#2e7a37" stroke-width="3"/>${eye(43, 24, 5)}${eye(57, 24, 5)}${smile(50, 32, 7)}` },
};

export function svgFor(t) {
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${ART[t].svg}</svg>`;
}
