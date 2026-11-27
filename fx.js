// Screen effects: particle bursts, confetti, floating praise text.
const canvas = document.getElementById('fx'), ctx = canvas.getContext('2d');
let parts = [], raf = 0;
function size() { const d = devicePixelRatio || 1; canvas.width = innerWidth * d; canvas.height = innerHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', size); size();

export function burst(x, y, color, n = 26) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, r: 3 + Math.random() * 5,
      c: k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#ffd34d' : color, bubble: k % 4 === 0 });
  }
  loop();
}

export function confetti(n = 120) {
  const cs = ['#ffd34d', '#ff5d8f', '#45d0c2', '#8fd6ff', '#c98af0', '#ff8c4b'];
  for (let k = 0; k < n; k++) parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - .5) * 3,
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

export function floatText(txt, x, y) {
  const d = document.createElement('div'); d.className = 'float'; d.textContent = txt;
  d.style.left = Math.max(70, Math.min(innerWidth - 70, x)) + 'px'; d.style.top = y + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1100);
}
