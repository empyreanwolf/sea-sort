// Background board generator (keeps the UI smooth while a hard board is being built).
import { generate } from './levelgen.js';
onmessage = e => {
  const { id, cfg, salt, opts } = e.data;
  postMessage({ id, lv: generate(cfg, salt, opts) });
};
