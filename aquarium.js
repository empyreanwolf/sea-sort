// The aquarium meta: collected creatures swim around, decorations sit on the sand (drag to move).
import { ART, svgFor, DECOR, decorSvg } from './art.js';

const WALKERS = new Set(['b', 'h', 'l']); // lobster, crab, turtle stay near the sand
let raf = 0, fish = [];

export function openAquarium(tank, collection, decos, onDecoMoved) {
  tank.querySelectorAll('.swim,.deco').forEach(e => e.remove());
  const W = tank.clientWidth, H = tank.clientHeight;
  // decorations
  decos.forEach((d, idx) => {
    const el = document.createElement('div');
    el.className = 'deco'; el.innerHTML = decorSvg(d.id); el.title = DECOR[d.id].name;
    el.style.left = d.x + '%';
    tank.appendChild(el);
    el.onpointerdown = e => {
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
      const r = tank.getBoundingClientRect();
      el.onpointermove = ev => { d.x = Math.max(0, Math.min(88, ((ev.clientX - r.left) / r.width) * 100 - 6)); el.style.left = d.x + '%'; };
      el.onpointerup = () => { el.onpointermove = null; el.classList.remove('drag'); onDecoMoved(idx, d.x); };
    };
  });
  // creatures: up to 3 of each kind you've collected
  fish = [];
  for (const [t, n] of Object.entries(collection)) {
    for (let k = 0; k < Math.min(n, 3); k++) {
      const el = document.createElement('div');
      el.className = 'swim'; el.innerHTML = svgFor(t);
      tank.appendChild(el);
      const walker = WALKERS.has(t);
      fish.push({ el, t, walker, x: Math.random() * (W - 50), y: walker ? H - 70 - Math.random() * 10 : 20 + Math.random() * (H - 140),
        vx: (Math.random() < .5 ? -1 : 1) * (walker ? .25 + Math.random() * .2 : .4 + Math.random() * .6), ph: Math.random() * 6 });
    }
  }
  cancelAnimationFrame(raf);
  const step = () => {
    for (const f of fish) {
      f.x += f.vx; f.ph += .03;
      if (f.x < 0 || f.x > W - 50) { f.vx *= -1; f.x = Math.max(0, Math.min(W - 50, f.x)); }
      if (Math.random() < .002) f.vx *= -1;
      const bob = f.walker ? Math.abs(Math.sin(f.ph * 2)) * -3 : Math.sin(f.ph) * 8;
      // the art faces left; mirror it when swimming right
      f.el.style.transform = `translate(${f.x}px, ${f.y + bob}px) scaleX(${f.vx > 0 ? -1 : 1})`;
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

export function closeAquarium() { cancelAnimationFrame(raf); raf = 0; }

export function renderCollection(el, collection) {
  el.innerHTML = '';
  for (const t of 'abcdefghijkl') {
    const n = collection[t] || 0;
    const d = document.createElement('div');
    d.className = 'coll' + (n ? '' : ' locked');
    d.innerHTML = svgFor(t) + `<b>${n ? '×' + n : '?'}</b>`;
    d.style.background = n ? ART[t].bg : '';
    el.appendChild(d);
  }
}

export function pickDecoration(owned) {
  const ids = Object.keys(DECOR);
  const fresh = ids.filter(id => !owned.some(d => d.id === id));
  const pool = fresh.length ? fresh : ids;
  return pool[Math.floor(Math.random() * pool.length)];
}
