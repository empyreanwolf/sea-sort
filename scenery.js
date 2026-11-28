// Layered background scenery for each world (sits behind the board, anchored to the bottom of the screen).
const svg = body => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const rays = (c = '#fff', o = .08) => `<g opacity="${o}" fill="${c}">${[-50, -30, -10, 10, 30, 50].map(a => `<path d="M200 -40 L170 320 L230 320Z" transform="rotate(${a} 200 -40)"/>`).join('')}</g>`;

export const SCENERY = {
  ocean: svg(`${rays('#cff6ff', .1)}
    <path d="M-10 230 q40 -40 80 -10 q30 -60 70 -20 q50 -30 90 10 q40 -40 80 -5 q40 -30 100 0 V300 H-10Z" fill="#0b5a86" opacity=".55"/>
    <g stroke="#1e8a5a" stroke-width="7" fill="none" stroke-linecap="round" opacity=".7"><path d="M30 300 q-14 -40 4 -70 q16 -30 -2 -60"/><path d="M48 300 q10 -30 -4 -56"/><path d="M362 300 q14 -46 -4 -80 q-14 -26 4 -54"/><path d="M380 300 q-8 -26 6 -44"/></g>
    <g fill="#ff6f91" opacity=".75"><path d="M300 300 v-30 q-12 -6 -14 -26 M300 270 q12 -8 14 -28" stroke="#ff6f91" stroke-width="9" stroke-linecap="round"/><circle cx="90" cy="282" r="18" fill="#ffb347"/><circle cx="112" cy="290" r="12" fill="#ff8c4b"/></g>
    <path d="M-10 270 q100 -26 210 -6 q110 18 210 -8 V300 H-10Z" fill="#f2d89a"/><path d="M-10 282 q110 -14 210 0 q100 12 210 -4 V300 H-10Z" fill="#e3c27a"/>`),
  candy: svg(`${rays('#fff', .12)}
    <path d="M-10 220 q70 -50 140 -6 q70 -44 140 0 q70 -40 140 4 V300 H-10Z" fill="#ff9ccf" opacity=".7"/>
    <g><path d="M70 300 V190" stroke="#fff" stroke-width="6"/><circle cx="70" cy="180" r="26" fill="#ffd23f"/><path d="M52 170 a20 20 0 0 1 36 6" stroke="#ff6fae" stroke-width="6" fill="none"/>
    <path d="M330 300 V180 q0 -24 22 -24 q20 0 20 18" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M330 300 V180 q0 -24 22 -24 q20 0 20 18" stroke="#f2454b" stroke-width="10" fill="none" stroke-dasharray="10 12" stroke-linecap="round"/></g>
    <path d="M-10 262 q100 -30 210 -4 q110 22 210 -10 V300 H-10Z" fill="#ffc2e0"/><g fill="#fff">${[40, 120, 200, 280, 360].map(x => `<circle cx="${x}" cy="${282 - (x % 80) / 10}" r="7"/>`).join('')}</g>`),
  farm: svg(`<circle cx="330" cy="60" r="30" fill="#fff6a8" opacity=".8"/>
    <path d="M-10 210 q120 -60 240 -10 q90 -40 180 0 V300 H-10Z" fill="#7cc95a"/>
    <g><path d="M270 238 v-50 l30 -24 l30 24 v50Z" fill="#d94a3a" stroke="#7a2a20" stroke-width="3"/><path d="M262 190 l38 -32 l38 32" stroke="#fff" stroke-width="6" fill="none"/><rect x="290" y="208" width="20" height="30" fill="#fff"/><path d="M290 208 l20 30 M310 208 l-20 30" stroke="#d94a3a" stroke-width="3"/></g>
    <path d="M-10 250 q110 -30 210 -6 q110 20 210 -8 V300 H-10Z" fill="#5fae4a"/>
    <g stroke="#fff" stroke-width="5" opacity=".9">${[20, 60, 100, 140, 180].map(x => `<path d="M${x} 284 v-28"/>`).join('')}<path d="M10 264 h190 M10 276 h190"/></g>`),
  space: svg(`<g fill="#fff">${[[30, 40], [90, 20], [150, 70], [250, 30], [330, 90], [380, 20], [60, 120], [220, 140], [300, 170]].map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="${k % 3 ? 1.5 : 2.5}" opacity=".8"/>`).join('')}</g>
    <circle cx="70" cy="150" r="34" fill="#ff8c4b" opacity=".85"/><ellipse cx="70" cy="150" rx="58" ry="10" fill="none" stroke="#ffd23f" stroke-width="5" transform="rotate(-18 70 150)" opacity=".85"/>
    <circle cx="340" cy="180" r="16" fill="#45d0c2" opacity=".8"/>
    <path d="M-20 300 q220 -140 440 0Z" fill="#8a7bb5"/><path d="M-20 300 q220 -120 440 0Z" fill="#a597d0"/>
    <g fill="#7a6ba5"><ellipse cx="120" cy="262" rx="22" ry="7"/><ellipse cx="260" cy="250" rx="16" ry="5"/><ellipse cx="200" cy="284" rx="28" ry="8"/></g>`),
  jungle: svg(`${rays('#eaffc9', .1)}
    <path d="M-10 230 q60 -50 120 -10 q60 -50 130 0 q60 -40 170 0 V300 H-10Z" fill="#1f6b33" opacity=".7"/>
    <g fill="#2e9e4a"><path d="M-10 120 q90 10 120 80 q-70 -30 -120 -20Z"/><path d="M-10 170 q80 0 110 60 q-60 -20 -110 -10Z" fill="#3fb85a"/><path d="M410 100 q-90 10 -120 80 q70 -30 120 -20Z"/><path d="M410 160 q-80 0 -110 60 q60 -20 110 -10Z" fill="#3fb85a"/></g>
    <path d="M100 0 q10 60 -6 120 M300 0 q-10 50 6 100" stroke="#2e7a37" stroke-width="4" fill="none"/>
    <path d="M-10 262 q100 -24 210 -2 q110 18 210 -8 V300 H-10Z" fill="#7a5a2b"/><path d="M-10 276 q110 -12 210 0 q100 10 210 -4 V300 H-10Z" fill="#5a4220"/>`),
  snow: svg(`<path d="M-20 240 L80 110 L150 200 L230 90 L330 210 L420 130 V300 H-20Z" fill="#e6f2ff" opacity=".9"/>
    <path d="M80 110 l-22 28 l12 -4 l10 10 l10 -12 l12 6Z M230 90 l-26 34 l14 -4 l12 12 l12 -14 l14 6Z" fill="#fff"/>
    <g fill="#2f6b5a">${[[40, 250], [70, 262], [330, 248], [360, 260]].map(([x, y]) => `<path d="M${x} ${y - 56} l-18 32 h10 l-14 24 h44 l-14 -24 h10Z"/>`).join('')}</g>
    <path d="M-10 262 q100 -24 210 -4 q110 18 210 -8 V300 H-10Z" fill="#fff"/>`),
  dino: svg(`<circle cx="300" cy="80" r="40" fill="#ffd27a" opacity=".6"/>
    <path d="M120 240 L190 110 h30 L290 240Z" fill="#6b3a2a" opacity=".85"/><path d="M190 110 q15 -30 30 0" fill="#ff7b39"/><path d="M196 110 q-10 30 4 60 q6 -30 10 -60" fill="#ff5a2b" opacity=".85"/>
    <path d="M-10 240 q60 -60 120 -20 q40 -30 80 10 q80 -40 210 0 V300 H-10Z" fill="#8a4a2a" opacity=".7"/>
    <g fill="#3f7a2e"><path d="M40 262 q-4 -60 10 -90 M50 172 q-30 -6 -44 14 q22 -4 44 -14 q-10 -24 -36 -26 q24 10 36 26 q20 -20 46 -16 q-26 4 -46 16 q30 0 40 18 q-22 -10 -40 -18" stroke="#3f7a2e" stroke-width="5" fill="none"/></g>
    <path d="M-10 262 q100 -26 210 -4 q110 20 210 -8 V300 H-10Z" fill="#c98a4a"/><path d="M-10 278 q110 -12 210 0 q100 10 210 -4 V300 H-10Z" fill="#a8703a"/>`),
  fruit: svg(`${rays('#fff3c2', .14)}
    <path d="M-10 0 H410 V34 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0 q-21 18 -42 0Z" fill="#fff" opacity=".9"/>
    <g fill="#f2454b" opacity=".9">${[0, 84, 168, 252, 336].map(x => `<path d="M${x - 10} 0 h42 v34 q-21 18 -42 0Z"/>`).join('')}</g>
    <path d="M-10 236 q100 -40 210 -10 q110 26 210 -10 V300 H-10Z" fill="#ffb347" opacity=".7"/>
    <g><rect x="20" y="236" width="90" height="44" rx="4" fill="#b8753a" stroke="#7a4a20" stroke-width="3"/><path d="M20 258 h90" stroke="#7a4a20" stroke-width="3"/><circle cx="40" cy="232" r="12" fill="#f2454b"/><circle cx="64" cy="230" r="12" fill="#ff9b3d"/><circle cx="88" cy="232" r="12" fill="#b5d94a"/>
    <rect x="290" y="236" width="90" height="44" rx="4" fill="#b8753a" stroke="#7a4a20" stroke-width="3"/><path d="M290 258 h90" stroke="#7a4a20" stroke-width="3"/><circle cx="310" cy="232" r="12" fill="#9a5cf0"/><circle cx="334" cy="230" r="12" fill="#ffe83d"/><circle cx="358" cy="232" r="12" fill="#e0233a"/></g>
    <path d="M-10 278 q110 -10 210 0 q100 8 210 -4 V300 H-10Z" fill="#c2304a" opacity=".5"/>`),
};
