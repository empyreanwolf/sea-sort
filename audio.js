// All sound is generated in the browser (no audio files): ASMR-style effects + calm ocean music.
let ac, master, sfxBus, musicBus, musicTimer = 0, step = 0;
export const audio = { music: true, sound: true };

function ctx() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = .3;
    // soft echo for the music
    const delay = ac.createDelay(1); delay.delayTime.value = .38;
    const fb = ac.createGain(); fb.gain.value = .32;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    musicBus.connect(master); musicBus.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(master);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function tone(f, d, { type = 'sine', vol = .12, delay = 0, bus, attack = .005, to } = {}) {
  const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d * .8);
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  o.connect(g).connect(bus || sfxBus); o.start(t0); o.stop(t0 + d + .05);
}

let noiseBuf;
function noise(d, { freq = 2000, q = 1, type = 'bandpass', vol = .1, delay = 0 } = {}) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const t0 = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
  s.connect(f).connect(g).connect(sfxBus); s.start(t0); s.stop(t0 + d + .02);
}

const pop = (delay = 0, pitch = 1) => { tone(380 * pitch, .09, { to: 1400 * pitch, vol: .16, delay }); noise(.04, { freq: 3000, vol: .05, delay }); };

const SFX = {
  pick: () => { tone(620, .07, { vol: .08 }); noise(.03, { freq: 4000, vol: .04 }); },
  drop: () => { tone(240, .12, { vol: .14, to: 180 }); noise(.05, { freq: 900, q: 2, vol: .12 }); },
  flip: () => noise(.06, { freq: 5000, q: .7, type: 'highpass', vol: .08 }),
  clear: () => { [0, .06, .12, .18, .24].forEach((d, k) => pop(d, 1 + k * .15)); [523, 659, 784].forEach((f, k) => tone(f, .3, { type: 'triangle', vol: .07, delay: .1 + k * .07 })); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, k) => { tone(f, .5, { type: 'triangle', vol: .1, delay: k * .11 }); pop(k * .11 + .05, 1.3); }),
  nope: () => { tone(170, .14, { type: 'triangle', vol: .1, to: 130 }); },
  lose: () => [392, 330, 262].forEach((f, k) => tone(f, .35, { type: 'triangle', vol: .09, delay: k * .17 })),
  undo: () => { tone(700, .08, { vol: .07, to: 450 }); },
  freeze: () => { noise(.5, { freq: 7000, type: 'highpass', vol: .07 }); [1568, 1319, 1047].forEach((f, k) => tone(f, .25, { type: 'triangle', vol: .06, delay: k * .05 })); },
  perfect: () => { tone(1047, .12, { type: 'triangle', vol: .1 }); tone(1568, .15, { type: 'triangle', vol: .07, delay: .05 }); },
  coin: () => { tone(988, .08, { type: 'square', vol: .05 }); tone(1319, .2, { type: 'square', vol: .05, delay: .07 }); },
  hit: () => { tone(120, .25, { type: 'square', vol: .08, to: 60 }); noise(.15, { freq: 600, vol: .12 }); },
  roar: () => { tone(90, .6, { type: 'sawtooth', vol: .07, to: 55 }); noise(.5, { freq: 400, q: .5, vol: .08 }); },
  chest: () => { [784, 988, 1175, 1568].forEach((f, k) => tone(f, .6, { type: 'triangle', vol: .09, delay: k * .09 })); noise(.5, { freq: 6000, type: 'highpass', vol: .04, delay: .3 }); },
};

export function sfx(name) {
  if (!audio.sound) return;
  try { ctx(); SFX[name](); } catch { /* audio unavailable */ }
}

// ---- ocean music: slow pads + pentatonic plinks + the odd bubble ----
const CHORDS = [[196, 247, 294], [220, 262, 330], [175, 220, 262], [196, 247, 330]];
const SCALE = [392, 440, 523, 587, 659, 784, 880, 1047];
let lastBeat = 0;
export const BEAT_MS = 520;
export const beatInfo = () => ({ last: lastBeat, period: BEAT_MS });
function tick() {
  lastBeat = performance.now();
  const bar = Math.floor(step / 8), beat = step % 8;
  if (beat === 0) for (const f of CHORDS[bar % CHORDS.length]) tone(f, 4.2, { vol: .05, attack: 1.2, bus: musicBus });
  if (beat === 0) tone(CHORDS[bar % CHORDS.length][0] / 2, 4, { vol: .06, attack: .4, bus: musicBus });
  if (Math.random() < (beat % 2 ? .35 : .6)) tone(SCALE[Math.floor(Math.random() * SCALE.length)], 1.1, { type: 'triangle', vol: .045, bus: musicBus });
  if (Math.random() < .07) tone(300 + Math.random() * 200, .18, { to: 900 + Math.random() * 400, vol: .025, bus: musicBus });
  step++;
}
export function startMusic(force = false) {
  if ((!audio.music && !force) || musicTimer) return;
  try { ctx(); musicTimer = setInterval(tick, BEAT_MS); tick(); } catch { /* ignore */ }
}
export function stopMusic() { clearInterval(musicTimer); musicTimer = 0; }
// pause music when the app goes to the background
document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); else if (ac) startMusic(); });
