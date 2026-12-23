// Palavras gigantes. Todas ocupam o mesmo bloco: mesma altura, mesma largura.
// Quem ajusta é o eixo de largura (wdth) da Anybody, que vai de 50 a 150. Se nem em 50 a palavra cabe
// ("resistência" em janela estreita), aí sim o corpo dela diminui o que faltar.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const WEIGHT = 520;

export class Words {
  constructor(root) {
    this.root = root; this.list = {};
    root.querySelectorAll('.word').forEach((el) => {
      const text = el.dataset.word; const letters = [...text].map((c) => { const s = document.createElement('span'); s.textContent = c; el.append(s); return s; });
      this.list[text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] = { el, letters, a: 0, b: 1, natural: 100, w: 0, on: false };
    });
    this.sem = root.querySelector('#sem');
  }

  fit(vw, vh, m, short) {
    const target = vw - m * 2;
    this.fs = short ? Math.min(vw * 0.245, vh * 0.46) : clamp(vh * 0.42, Math.min(vw * 0.245, vh * 0.56), vw * 0.435); this.m = m; this.target = target;
    this.root.style.setProperty('--fs', this.fs + 'px');
    for (const k in this.list) {
      const o = this.list[k]; const was = o.el.style.cssText; o.el.style.cssText = 'display:block;visibility:hidden;font-stretch:50%';
      const w50 = o.el.getBoundingClientRect().width; o.el.style.fontStretch = '150%'; const w150 = o.el.getBoundingClientRect().width; o.el.style.cssText = was;
      const shrink = Math.min(1, target / w50); o.a = w50 * shrink; o.b = w150 * shrink; o.natural = clamp(50 + ((target - o.a) / (o.b - o.a)) * 100, 50, 150); o.w = 0;
      const size = shrink < 1 ? (this.fs * shrink).toFixed(1) + 'px' : '';       o.el.style.cssText = `display:block;visibility:hidden;font-stretch:${o.natural}%`; o.el.style.fontSize = size; o.x = o.letters.map((l) => m + l.offsetLeft); o.el.style.cssText = was; o.el.style.fontSize = size;
    }
  }

  // center: em que fração do bloco fica o meio da palavra (sem isso ela cresce a partir da margem)
  // open 0..1: de comprimida (50) até a largura do bloco · each(letra, i, n) devolve [x, y, rot, skew, opacidade]
  draw(key, { show, open = 1, y, each, alpha = 1, center = null }) {
    const o = this.list[key];
    if (!show) { if (o.on) { o.el.style.display = 'none'; o.on = false; } return; }
    if (!o.on) { o.el.style.display = 'block'; o.on = true; }
    const w = Math.round((50 + (o.natural - 50) * open) * 20) / 20; if (w !== o.w) { o.el.style.fontStretch = w + '%'; o.w = w; }
    if (center !== null) o.el.style.transform = `translate3d(${(this.target * center - (o.a + ((o.b - o.a) * (w - 50)) / 100) / 2).toFixed(1)}px,0,0)`;
    o.el.style.top = y + 'px'; o.el.style.opacity = alpha;
    if (each) o.letters.forEach((l, i) => { const [x, dy, r, sk, a] = each(i, o.letters.length); l.style.transform = `translate3d(${x.toFixed(4)}em,${dy.toFixed(4)}em,0) rotate(${r.toFixed(2)}deg) skewX(${sk.toFixed(2)}deg)`; l.style.opacity = a; });
  }
}
export { WEIGHT };
