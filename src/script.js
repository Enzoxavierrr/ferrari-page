// Roteiro: onde a câmera está, que luz acende e de que cor é o mundo em cada ponto do scroll.
// at: [seção, progresso] · cam: órbita em graus/metros · p: variação para telas em pé · s: celular deitado
// via: a cor nova abre em círculo a partir de um ponto do carro (head: farol, car: atrás da carroceria)
export const LIGHT = '#d7d8d6', DARK = '#08080a', INK = '#0b0b0c', PAPER = '#f1f1ee';

const cam = (az, el, dist, fov, tx = 0, ty = 0.6, tz = 0, ox = 0, oy = 0, lock = 1) => ({ az, el, dist, fov, tx, ty, tz, ox, oy, lock });
const look = (p, t, fov, lock = 0, ox = 0, oy = 0) => {
  const d = p.map((v, i) => v - t[i]), dist = Math.hypot(...d);
  return { az: (Math.atan2(d[0], d[2]) * 180) / Math.PI, el: (Math.asin(d[1] / dist) * 180) / Math.PI, dist, fov, tx: t[0], ty: t[1], tz: t[2], ox, oy, lock };
};

// fit: a página mede o espaço que o texto deixa e a câmera encaixa o carro nele
export function script(theme, fit) {
  const profile = cam(90, 2.4, 13.1, 14, 0, 0.6, 0, 0, 0.42), profileP = cam(128, 9, 19, 14, 0, 0.55, 0, 0, () => fit.hero);
  const cockpit = look([-0.346, 1.075, 0.19], [-0.346, 0.885, -0.6], 56, 0, 0, -0.05), cockpitP = look([-0.346, 1.1, 0.19], [-0.346, 0.86, -0.6], 66, 0, 0, -0.17);
  const dial = look([-0.346, 0.914, -0.36], [-0.346, 0.821, -0.6825], 40); // rente ao conta-giros
  const over = { az: 0, el: 80, dist: 2.3, fov: 30, tx: -0.346, ty: 0.8, tz: -0.25, ox: 0, oy: 0, lock: 0 }; // logo acima do banco, antes de sentar
  const sky = cam(0, 89.4, () => fit.skyD, 14, 0, 0.5, 0, () => fit.skyO, 0, 0), skyP = cam(90, 89.4, () => fit.dist * 1.05, 14, () => fit.tx, 0.5, 0, 0, 0, 0);
  return [
    // 1 · capota
    { at: ['capota', 0], cam: profile, look: 'light', bg: LIGHT, ink: INK, roof: 0, vis: 1, glow: 0, drive: 0, wind: 0, windA: 0, wing: 0, mark: 0, lamp: 0, p: { cam: profileP } },
    { at: ['capota', 0.07], cam: profile, roof: 0, p: { cam: profileP } },
    { at: ['capota', 0.46], cam: cam(83, 4.5, 12.6, 14, 0, 0.6, 0, 0, 0.42), roof: 1, look: 'light', ease: 'lin', p: { cam: cam(112, 12, 18.4, 14, 0, 0.55, 0, 0, () => fit.hero) } },
    { at: ['capota', 0.51], cam: cam(82, 5, 12.6, 14, 0, 0.6, 0, 0, 0.42), look: 'light', p: { cam: cam(110, 12.6, 18.4, 14, 0, 0.55, 0, 0, () => fit.hero) } },
    { at: ['capota', 0.72], cam: sky, look: 'sky', ease: 'io', p: { cam: skyP } },
    { at: ['capota', 0.94], cam: { ...sky, dist: () => fit.skyD * 0.93 }, look: 'sky', bg: LIGHT, ink: INK, ease: 'lin', p: { cam: { ...skyP, dist: () => fit.dist } } },
    // 2 · turbo
    { at: ['turbo', -0.07], cam: over, ease: 'io', p: { cam: { ...over, fov: 40 } } },
    { at: ['turbo', 0.0], bg: DARK, ink: PAPER, look: 'line', ease: 'soft' },
    { at: ['turbo', 0.1], cam: cockpit, look: 'cockpit', glow: 0, ease: 'soft', p: { cam: cockpitP }, s: { cam: { oy: -0.13 } } },
    { at: ['turbo', 0.15], glow: 1 },
    { at: ['turbo', 0.9], cam: { ...cockpit, dist: cockpit.dist * 0.93 }, look: 'cockpit', glow: 1, vis: 1, ease: 'lin', p: { cam: { ...cockpitP, dist: cockpitP.dist * 0.92 } }, s: { cam: { oy: -0.13 } } },
    // desliga: a cabine apaga, sobra o mostrador, o ponteiro cai
    { at: ['turbo', 0.985], look: 'black', glow: 1 },
    { at: ['turbo', 1.06], glow: 0.85, vis: 1 },
    { at: ['turbo', 1.12], cam: dial, glow: 0, vis: 1, ease: 'io', p: { cam: { ...dial, fov: 58 } } },
    { at: ['turbo', 1.13], look: 'black', vis: 0 },
    // 3 · linhagem: só tipografia
    { at: ['linhagem', 1.02], vis: 0, roof: 1, look: 'black', cam: cam(100, 3, 13.4, 14, 0, 0.6, 0, 0, 0.36), p: { cam: cam(136, 8, 19.5, 14, 0, 0.55, 0, 0, () => fit.wind) } },
    { at: ['linhagem', 1.03], roof: 0 },
    // 4 · resistência
    { at: ['resistencia', 0.02], vis: 1, look: 'black', cam: cam(100, 3, 13.4, 14, 0, 0.6, 0, 0, 0.36), wind: 0, windA: 0, lamp: 0, p: { cam: cam(136, 8, 19.5, 14, 0, 0.55, 0, 0, () => fit.wind) } },
    { at: ['resistencia', 0.12], look: 'line', lamp: 0 },
    { at: ['resistencia', 0.17], lamp: 1, windA: 0 },
    { at: ['resistencia', 0.24], look: 'tunnel', wind: 0.08, windA: 1 },
    { at: ['resistencia', 0.5], cam: cam(121, 6, 12.8, 17, 0, 0.62, 0, 0, 0.3), look: 'tunnel', wind: 0.55, wing: 0, ease: 'lin', p: { cam: cam(146, 9, 20, 15, 0, 0.55, 0, 0, () => fit.wind) } },
    { at: ['resistencia', 0.52], windA: 1, mark: 0 },
    { at: ['resistencia', 0.68], cam: cam(174, 3, () => 5.2 * fit.face, 20, 0, 0.5, -1.9, -0.46, 0.06, 0), look: 'face', wind: 0.75, windA: 0.5, wing: 0, mark: 1, ease: 'io', p: { cam: cam(174, 4, 13.1, 20, 0, 0.5, -1.9, 0, 0.12, 1) } },
    { at: ['resistencia', 0.87], cam: cam(180, 1.2, () => 3.6 * fit.face, 22, 0, 0.43, -2, -0.45, 0.02, 0), wind: 1, wing: 1, mark: 1, look: 'face', windA: 0.5, vis: 1, lamp: 1, ease: 'lin', p: { cam: cam(180, 2, 9.3, 22, 0, 0.43, -2, 0, 0.1, 1) } },
    { at: ['resistencia', 0.95], mark: 1 },
    { at: ['resistencia', 0.99], windA: 0, roof: 0, bg: DARK, ink: PAPER },
    { at: ['resistencia', 1.19], bg: () => theme.bg, ink: () => theme.ink, via: 'head', ease: 'in' },
    // 5 · discussão
    { at: ['resistencia', 1.05], mark: 0 },
    { at: ['discussao', 0.02], wing: 1, wind: 1, look: 'face' },
    { at: ['discussao', 0.12], cam: cam(134, 7, 11.8, 18, 0, 0.6, 0, 0, () => fit.colorY), look: 'color', roof: 1, wing: 0, wind: 0, lamp: 0.45, ease: 'io', p: { cam: cam(140, 9, 21, 16, 0, 0.55, 0, 0, () => fit.color) } },
    { at: ['discussao', 0.98], cam: cam(142, 8, 11.8, 18, 0, 0.6, 0, 0, () => fit.colorY), look: 'color', lamp: 0.45, ease: 'lin', p: { cam: cam(148, 10, 21, 16, 0, 0.55, 0, 0, () => fit.color) } },
    { at: ['discussao', 1.06], bg: () => theme.bg, ink: () => theme.ink },
    // 6 · você
    { at: ['voce', -0.05], bg: LIGHT, ink: INK, via: 'car', ease: 'in' },
    { at: ['voce', 0.1], cam: { ...profile, el: 3 }, look: 'light', roof: 1, lamp: 1, drive: 0, vis: 1, ease: 'io', p: { cam: cam(90, 3, 23, 14, 0, 0.6, 0, 0, 0.1) } },
    { at: ['voce', 0.34], drive: 0 },
    { at: ['voce', 0.8], drive: 1, ease: 'lin' },
    { at: ['voce', 1], cam: { ...profile, el: 2 }, look: 'light', ease: 'lin', p: { cam: cam(90, 2.4, 23, 14, 0, 0.6, 0, 0, 0.1) } },
  ];
}

// pontos de pouso do menu e do teclado
export const STOPS = { capota: 0, turbo: 0.2, linhagem: 0.9, resistencia: 0.4, discussao: 0.3, voce: 0.24 };
