// Diretor: keyframes presos às seções da página. Cada parâmetro tem a própria trilha
// e é amostrado pela posição do scroll, então avançar e voltar dão sempre o mesmo quadro.
const EASE = {
  lin: (t) => t,
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  soft: (t) => t * t * (3 - 2 * t),
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
};
const LOG = new Set(['dist']);
const val = (v) => (typeof v === 'function' ? v() : v);

export class Director {
  // mode: '' tela larga · 'p' em pé · 's' celular deitado
  constructor(keys) { this.keys = keys; this.mode = ''; this.sections = {}; this.build(); }
  get portrait() { return this.mode === 'p'; }

  build() {
    const tracks = (this.tracks = {});
    this.keys.forEach((k) => {
      const { at, ease = 'soft', via, p, s, ...rest } = k; const alt = { p, s }[this.mode]; const src = alt ? { ...rest, ...alt, cam: { ...rest.cam, ...alt.cam } } : rest;
      const flat = { ...src, ...(src.cam || {}) }; delete flat.cam;
      for (const [n, v] of Object.entries(flat)) (tracks[n] ||= []).push({ at, v, ease: EASE[ease], via, y: 0 });
    });
  }

  layout(sections, vh) {
    this.sections = sections;
    for (const T of Object.values(this.tracks)) { T.forEach((k) => { const s = sections[k.at[0]]; k.y = s.top + k.at[1] * Math.max(1, s.height - vh); }); T.sort((a, b) => a.y - b.y); }
  }

  setMode(m) { if (m !== this.mode) { this.mode = m; this.build(); } }

  sample(y, out) {
    for (const n in this.tracks) {
      const T = this.tracks[n]; let i = 0; while (i < T.length && T[i].y <= y) i++;
      if (i === 0) { this.#put(out, n, T[0], T[0], 0); continue; }
      if (i === T.length) { this.#put(out, n, T[i - 1], T[i - 1], 0); continue; }
      const a = T[i - 1], b = T[i]; this.#put(out, n, a, b, b.ease((y - a.y) / Math.max(1e-6, b.y - a.y)));
    }
    return out;
  }

  #put(out, n, a, b, t) {
    if (n === 'look' || n === 'bg' || n === 'ink') { out[n + 'A'] = val(a.v); out[n + 'B'] = val(b.v); out[n + 'T'] = t; out[n + 'Via'] = b.via; return; }
    const x = val(a.v), y = val(b.v); out[n] = LOG.has(n) ? Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * t) : x + (y - x) * t;
  }
}
