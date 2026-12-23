// Conta-giros no rodapé: a página inteira vai de 1.000 a 9.000 rpm.
export class Tach {
  constructor(root) { this.c = root.querySelector('canvas'); this.x = this.c.getContext('2d'); this.n = root.querySelector('output'); this.v = 1000; this.shown = ''; }
  resize(dpr) { const r = this.c.getBoundingClientRect(); this.w = r.width; this.h = r.height; this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr); this.d = dpr; this.last = -1; }
  draw(rpm, ink, px, dt, scale = 0) {
    this.v += (rpm - this.v) * (1 - Math.exp(-10 * dt)); const t = (this.v - 1000) / 8000; const s = Math.round(this.v / 10) * 10; const txt = s.toLocaleString('pt-BR'); if (txt !== this.shown) { this.n.textContent = txt; this.shown = txt; }
    const at = typeof ink === 'function' ? ink : null; const key = Math.round(t * 4000) + (at ? performance.now() : ink) + (px === null ? '' : Math.round(px)) + scale.toFixed(2); if (key === this.last) return; this.last = key;
    const { x, w, h, d } = this; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); const N = w < 640 ? 80 : 160; const nx = t * (w - 1);
    for (let i = 0; i <= N; i++) {
      const X = (i / N) * (w - 1), M = i % (N / 8) === 0, near = Math.exp(-Math.pow((X - nx) / 26, 2)), hov = px === null ? 0 : Math.exp(-Math.pow((X - px) / 34, 2)) * 0.6;
      const H = (M ? 11 : 6) + Math.max(near * 15, hov * 14); const past = X <= nx + 0.5; const red = i >= (N * 7.5) / 8;
      x.globalAlpha = past ? 1 : M ? 0.55 : 0.3; x.fillStyle = red && past ? '#e10613' : at ? at(X) : ink; x.fillRect(Math.round(X * d) / d, h - H, 1, H);
    }
    // numerais de 1 a 9 só quando a escala mede o motor
    if (scale > 0.01) { x.font = '500 13px Anybody, sans-serif'; x.textBaseline = 'alphabetic'; x.fillStyle = at ? at(0) : ink; for (let i = 1; i <= 8; i++) { const X = (i / 8) * (w - 1), d_ = Math.abs(X - nx); x.globalAlpha = scale * Math.min(1, Math.max(0, (d_ - 10) / 22)) * 0.8; x.textAlign = i === 8 ? 'right' : 'center'; x.fillText(String(i + 1), X, h - 17); } }
    x.globalAlpha = 1;
  }
}
