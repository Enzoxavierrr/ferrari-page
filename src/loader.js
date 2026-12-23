// Carregamento e abertura: a porta do estúdio, com um conta-giros. A linha, o algarismo e a porta só se movem por transform:
// quem move é o navegador, fora da fila do JavaScript, então eles seguem lisos mesmo enquanto o carro está sendo montado.
const byId = (id) => document.getElementById(id), el = byId('loader'), num = byId('loader-n'), reel = byId('loader-reel'), line = byId('loader-line');
const t0 = performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let at = 0;
export const nextFrame = () => new Promise((r) => requestAnimationFrame(r)); // só anda com a aba à vista
export const breathe = () => (document.hidden ? wait(0) : nextFrame()); // link aberto em outra aba: o carro vai sendo montado lá mesmo

// o número ocupa a mesma largura e o mesmo lugar das palavras da página: ele sai por cima e "capota" entra onde ele estava
export function fitNumber() {
  const width = (s) => { num.style.fontStretch = s + '%'; return num.getBoundingClientRect().width; }, a = width(50), b = width(150), room = document.documentElement.clientWidth - 2 * num.offsetLeft;
  num.style.fontStretch = Math.min(150, Math.max(50, 50 + ((room - a) / (b - a)) * 100)) + '%'; num.style.visibility = 'visible';
}
// v de 0 a 1; só avança
export function progress(v, ms = 800) {
  if (v <= at) return; at = v; reel.style.transitionDuration = line.style.transitionDuration = ms + 'ms';
  line.style.transform = `scaleX(${v})`; reel.style.transform = `translate3d(0,${-10 * Math.floor(v * 9)}%,0)`;
}
// fecha a conta em 9.000. Nunca antes de um segundo: mais rápido que isso o contador vira um borrão
export async function fill() { progress(1, 520); await wait(Math.max(400, 900 - (performance.now() - t0))); }

export function openDoor(reduced) {
  const move = reduced ? [[{ opacity: 1 }, { opacity: 0 }], { duration: 300 }] : [[{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,-100%,0)' }], { duration: 1100, easing: 'cubic-bezier(.72,0,.16,1)' }];
  return el.animate(move[0], { ...move[1], fill: 'forwards' }).finished.then(() => el.remove());
}
