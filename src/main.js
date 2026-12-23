import * as THREE from 'three';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { Stage, U } from './stage.js';
import { loadCar, paint, PAINTS, wing } from './car.js';
import { Cluster } from './cluster.js';
import { Wind } from './wind.js';
import { Director } from './director.js';
import { script, STOPS } from './script.js';
import { applyLook, LOOKS } from './looks.js';
import { Words } from './words.js';
import { FloorType } from './floor.js';
import { Tach } from './tach.js';
import { Engine } from './sound.js';
import { fitNumber, progress, fill, openDoor, nextFrame, breathe } from './loader.js';

gsap.registerPlugin(SplitText);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), rg = (x, a, b) => clamp((x - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => x * x * (3 - 2 * x), out3 = (x) => 1 - Math.pow(1 - x, 3), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const nf = (n) => n.toLocaleString('pt-BR');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const root = document.documentElement, body = document.body;

// ---------------------------------------------------------------- estado
const theme = { key: 'rosso', bg: PAINTS.rosso.bg, ink: PAINTS.rosso.ink };
const S = { y: 0, vy: 0, P: {}, rev: 1000, hold: false, rpm: 1000, shown: 1000, ptr: { x: 0, y: 0, tx: 0, ty: 0, px: null }, spin: { az: 0, v: 0, drag: false }, ret: 0, time: 0, kmh: 0, limiter: false, door: true, enter: 0, wordIn: 1, heroOn: false };
const D = { az: 90, el: 3, dist: 13, fov: 14, tx: 0, ty: 0.6, tz: 0, ox: 0, oy: 0.4, lock: 1, roof: 0, vis: 1, glow: 0, drive: 0, wind: 0, windA: 0, wing: 0, mark: 0, lamp: 0 };
const fit = { dist: 41, tx: -0.6, hero: 0.36, wind: 0.3, color: 0.14, face: 1, skyD: 24.5, skyO: 0, colorY: 0.2, turbo: [1, 0.5], semUp: 0 };
const director = new Director(script(theme, fit));
// vh: altura estável da composição (menor altura possível da tela) · ch: altura do canvas (a maior)
let stage, car, cluster, wind, words, floor, tach, lenis, vw = innerWidth, vh = innerHeight, ch = innerHeight, docH = 1, sections = {};
const stick = $('.stick'), world = $('#world'), topText = $('.top'), topB = $('.top-b'), bar = $('.bar'), themeColor = $('meta[name=theme-color]');
const engine = new Engine();
// cópia invisível do texto da capota: dá a altura certa mesmo com o original já cortado em linhas
const probe = topB.cloneNode(true); probe.setAttribute('aria-hidden', 'true'); probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'; topText.after(probe);

// ---------------------------------------------------------------- medidas
function measure() {
  vw = root.clientWidth; vh = stick.offsetHeight || innerHeight; ch = Math.max(vh, world.offsetHeight); root.style.setProperty('--vh', vh + 'px'); const y = scrollY; // antes de medir: há margem que depende dela
  $$('main > section').forEach((s) => { const r = s.getBoundingClientRect(); sections[s.id] = { top: r.top + y, height: r.height, el: s }; });
  docH = Math.max(1, root.scrollHeight - ch); const short = vw / vh >= 0.85 && vh <= 520; director.setMode(vw / vh < 0.85 ? 'p' : short ? 's' : ''); director.layout(sections, vh);
  words.fit(vw, vh, parseFloat(getComputedStyle(bar).paddingLeft), short); S.top = vh * (director.portrait ? 0.2 : short ? 0.29 : 0.235); root.style.setProperty('--top', S.top + 'px'); root.style.setProperty('--fs', words.fs + 'px');
  const A = vw / vh; fit.face = Math.max(1, 1.4 / A);
  // o texto cabe embaixo do "4"? senão o conjunto vai para a esquerda e o texto vira uma coluna ao lado
  root.classList.remove('side'); const side = !director.portrait && probe.offsetHeight + 124 > vh * 0.4; root.classList.toggle('side', side); fit.skyD = side ? 28 * Math.max(1, 1.76 / A) : 24.5 * Math.max(1, 1.22 / A); fit.skyO = side ? 0.36 : 0;
  // "turbo" aparece pelo para-brisa: a palavra para de crescer antes de se esconder atrás da coluna
  const tw = words.list.turbo, wide = tw.a + ((tw.b - tw.a) * (tw.natural - 50)) / 100, post = director.portrait ? 0 : Math.max(0, vw / 2 - vh * 0.405 - words.m);
  fit.turbo = [clamp((words.target - post - tw.a) / (wide - tw.a)), 0.5 + post / (2 * words.target)];
  // as rodas pousam acima das amostras de cor
  const swatch = vh - paintsEl.offsetTop - paintsEl.offsetHeight + ($('.chip-c')?.offsetHeight || 0); fit.colorY = clamp(1 - (2 * (swatch + 8)) / vh - 0.413 / Math.max(0.86, 1.9 / A), 0.08, 0.2);
  if (director.portrait) fitPortrait();
  // a nota de cada capítulo alinha com uma letra da palavra gigante
  for (const [id, k, i] of [['capota', 'capota', 2], ['resistencia', 'resistencia', 4], ['discussao', 'discussao', 4], ['voce', 'voce', 2]]) sections[id].el.style.setProperty('--nx', Math.max(words.list[k].x[i], words.m + words.fs * 0.05 + words.sem.offsetWidth + (id === 'discussao' ? words.list.discussao.x[2] - words.m : 0)).toFixed(1) + 'px');
  root.style.setProperty('--nxc', words.list.capota.x[2].toFixed(1) + 'px');
  // e termina antes da próxima haste ou acento (o "t" de capota, o "ã" de discussão); sem espaço para isso, sobe e passa por cima
  for (const [id, i] of [['capota', 4], ['discussao', 7]]) { const st = sections[id].el.style, free = words.list[id].x[i] - parseFloat(st.getPropertyValue('--nx')) - 20; st.setProperty('--nw', free > 190 ? free.toFixed(1) + 'px' : '100vw'); $('.note', sections[id].el).style.setProperty('--up', director.portrait ? '' : free > 190 ? '0px' : 'calc(var(--fs) * .06)'); }
  // em "resistência" o vento joga o pingo do "i" para baixo do "m" quando a janela é estreita: ali o "Sem" sobe, e a nota junto
  fit.semUp = words.m + words.fs * 0.062 + words.sem.offsetWidth > words.list.resistencia.x[3] - words.fs * 0.33 ? words.fs * 0.09 : 0; $('.note', sections.resistencia.el).style.setProperty('--up', fit.semUp ? fit.semUp.toFixed(1) + 'px' : '');
  HUD = $$('.brand,.nav,.sound,.tach-n').map((el) => { const r = el.getBoundingClientRect(); return { el, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  floor.measure(); tach.resize(Math.min(devicePixelRatio || 1, 2)); if (stage) stage.resize(vw, ch, vh); layoutRows();
}
// em pé: o "14" e o carro visto de cima ocupam o vão entre o menu e o texto; nas outras cenas o carro pousa logo acima da legenda
function fitPortrait() {
  const a = 46, b = topText.offsetTop - 18, s = Math.min((vw - 16) / 4.53, (b - a) / 5.52); // o bloco mede 4,53 x 5,52 m
  fit.dist = vh / (2 * Math.tan((7 * Math.PI) / 180) * s); fit.tx = -1.628 - ((a + b) / 2 - vh / 2) / s;
  const unit = vh / Math.max(0.86, (0.5 * vh) / vw), sit = (bottom, k, max) => Math.min(max, ((vh - bottom - k * unit) / vh - 0.5) * 2);
  fit.hero = sit(86, 0.175, 0.36); fit.wind = sit(158, 0.172, 0.3); fit.color = sit(238, 0.136, 0.14);
}

// ---------------------------------------------------------------- textos que entram linha a linha
class Reveal {
  // keep: escondido só para os olhos, o Tab ainda chega nele
  constructor(el, keep) {
    this.el = el; this.on = false; this.hid = keep ? { opacity: 0, pointerEvents: 'none' } : { autoAlpha: 0 }; this.vis = keep ? { opacity: 1, pointerEvents: 'auto' } : { autoAlpha: 1 };
    gsap.set(el, this.hid); if (reduced) return;
    const whole = $('.whole', el); if (whole) { this.parts = [gsap.from(whole, { yPercent: 60, opacity: 0, duration: 0.9, ease: 'expo.out', paused: true })]; return; } // texto que muda: entra inteiro
    const targets = $$('p,h2,h3,.cta', el).length ? $$('p,h2,h3', el) : [el];
    targets.forEach((t, i) => SplitText.create(t, { type: 'lines', mask: 'lines', aria: 'none', reduceWhiteSpace: false, autoSplit: true, onSplit: (s) => { const a = gsap.from(s.lines, { yPercent: 115, duration: 1, stagger: 0.075, ease: 'expo.out', delay: i * 0.09, paused: true }); (this.parts ||= [])[i] = a; if (this.on) a.progress(1); return a; } }));
    const c = $('.cta', el); if (c) (this.parts ||= []).push(gsap.from(c, { opacity: 0, y: 18, duration: 0.8, delay: 0.25, ease: 'expo.out', paused: true }));
  }
  set(on) {
    if (on === this.on) return; this.on = on;
    if (reduced) { gsap.to(this.el, { ...(on ? this.vis : this.hid), duration: 0.3, overwrite: true }); return; }
    clearTimeout(this.wait); if (on) gsap.set(this.el, this.vis); else this.wait = setTimeout(() => gsap.set(this.el, this.hid), 420);
    this.parts.forEach((a) => (on ? a.timeScale(1).play() : a.timeScale(2.6).reverse()));
  }
}

// ---------------------------------------------------------------- linhagem
const rows = $$('#rows li').map((li) => ({ li, rpm: +li.dataset.rpm, name: $('b', li), line: $('i', li), out: $('output', li), label: $('output span', li), peak: li.classList.contains('peak'), v: -1 }));
function layoutRows() { rows.forEach((r) => { r.li.style.setProperty('--k', r.rpm / 9000); r.v = -1; }); }
function drawRows(p) {
  const out = rg(p, 0.885, 1.02);
  rows.forEach((r, i) => {
    // na saída o vento da próxima cena leva os fios; o da 458 vai por último
    const t = out3(rg(p, 0.04 + i * 0.08, 0.04 + i * 0.08 + 0.15)), x = clamp((out - (r.peak ? 0.42 : i * 0.045)) / 0.58), key = t + x * 9; if (Math.abs(key - r.v) < 0.0004) return; r.v = key;
    const from = i ? rows[i - 1].rpm : 6000; const now = mix(from, r.rpm, t); // cada geração parte da anterior
    r.li.style.setProperty('--t', (t * (1 - clamp(x * 2.4))).toFixed(4)); r.line.style.transform = `translate3d(${(-140 * x * x).toFixed(2)}vw,0,0) scaleX(${((now / 9000) * smooth(clamp(t * 3))).toFixed(4)})`; r.out.style.transform = `translate3d(${(((now / 9000) * smooth(clamp(t * 3)) - 1) * 100).toFixed(3)}%,0,0)`;
    r.name.style.fontStretch = Math.round(mix(50, 50 + ((r.rpm - 6400) / 2600) * 92, t)) + '%'; r.out.firstChild.textContent = nf(Math.round(now / 10) * 10) + ' ';
  });
}

// ---------------------------------------------------------------- palavras
const HIT = [[0.36, -1.5, -1.5, -70], [0.2, -0.06, -4.1, -150], [0.245, 0.05, -3.7, 95], [0.33, 0.14, -3.8, -150], [0.385, 0.5, -3.3, 130], [0.45, 0.95, -2.7, 85]];
function drawWords() {
  const P = S.P, fs = words.fs, sem = words.sem; const portrait = director.portrait; let semY = null, semA = 1, semX = 0;
  const top = S.top;
  // capota: a tampa e os painéis derrubam as letras
  const c = P.capota, showC = c < 0.66, w0 = S.wordIn;
  words.draw('capota', { show: showC, open: 1, y: top, each: (i) => { const [h, vx, vy, w] = HIT[i]; const u = Math.max(0, (D.roof - h) / 0.3), e = out3(clamp((w0 - i * 0.07) / 0.58)); if (reduced) return [0, 0, 0, 0, 1 - clamp(u * 2)]; return [vx * u, vy * u + 4.7 * u * u + (1 - e) * 0.62, w * u, 0, clamp(e * 3.2) * (u > 1.6 ? 0 : 1)]; } });
  if (showC) { const e = out3(clamp(w0 / 0.58)); semY = top + (1 - e) * fs * 0.4; semA = clamp(e * 3.2) * (1 - rg(c, 0.5, 0.58)); }
  // 14 no chão
  if (stage) {
    const fa = smooth(rg(c, 0.55, 0.64)) * (1 - rg(P.turbo, -0.14, -0.07)); const [w1, w4] = floor.w;
    if (portrait) { const E = 4.35, g = 0.1 * E, t = (w1 + w4) * E + g; floor.draw(fa, stage.camera, vw, ch, 90, [[-2.95, t / 2 - (w1 * E) / 2, E], [-2.95, -t / 2 + (w4 * E) / 2, E]]); }
    else { const E = 4.15, x = 1.32, z = -2.27 + 0.3375 * E; floor.draw(fa, stage.camera, vw, ch, 0, [[-x - (w1 * E) / 2, z, E], [x + (w4 * E) / 2, z, E]]); }
  }
  // turbo: comprimida em marcha lenta, no tamanho natural a 9.000
  const t = P.turbo, showT = t > 0.02 && t < 1.05; const x = (S.shown - 1000) / 8000;
  if (showT) { const a = rg(t, 0.05, 0.12) * (1 - rg(t, 0.93, 1)); const jig = S.limiter && !reduced ? (Math.random() - 0.5) * 0.012 : 0; const open = clamp(x + jig); words.draw('turbo', { show: true, open: open * fit.turbo[0], center: mix(0.59, fit.turbo[1], open), y: portrait ? 31 + vh * 0.1625 - fs * 0.31 : vh * 0.1, alpha: a, each: () => [0, 0, 0, 0, 1] }); } else words.draw('turbo', { show: false });
  // resistência: as letras inclinam com o vento
  const r = P.resistencia, showR = r > -0.02 && r < 0.72;
  if (showR) { const a = rg(r, 0.08, 0.2), o = 1 - rg(r, 0.52, 0.62), v = D.wind; words.draw('resistencia', { show: a * o > 0.001, open: 1, y: top, alpha: o, each: (i, n) => { const e = out3(clamp((a - i * 0.05) / 0.45)); const g = reduced ? 0 : Math.sin(S.time * (5 + i * 0.7) + i * 1.7) * v; return [-g * 0.012, (1 - e) * 0.3 + g * 0.01, 0, v * (17 + (n - i) * 0.5) + g * 2.2, e]; } }); if (a * o > 0) { semY = top - fit.semUp; semA = a * o; } } else words.draw('resistencia', { show: false });
  // discussão
  const d = P.discussao, showD = d > -0.12 && d < 1.12;
  if (showD) { const a = rg(d, 0, 0.14), o = 1 - rg(d, 1.0, 1.1); words.draw('discussao', { show: true, open: 0.35 + 0.65 * smooth(a), y: top, alpha: smooth(a) * o, each: () => [0, 0, 0, 0, 1] }); if (a * o > 0) { semY = top; semA = smooth(a) * o; semX = words.list.discussao.x[2] - words.m; } } else words.draw('discussao', { show: false }); // o "d" e o "i" sobem: o "Sem" anda para o "s"
  // você: só aparece inteira quando o carro sai
  const v = P.voce, showV = v > -0.05;
  if (showV) { const a = rg(v, 0.02, 0.14); words.draw('voce', { show: true, open: 0.4 + 0.6 * smooth(a), y: top, alpha: smooth(a), each: () => [0, 0, 0, 0, 1] }); if (a > 0) { semY = top; semA = a; } } else words.draw('voce', { show: false });
  sem.style.visibility = semY === null || semA < 0.01 ? 'hidden' : 'visible'; if (semY !== null) { sem.style.top = semY + 'px'; sem.style.opacity = semA; sem.style.marginLeft = semX.toFixed(1) + 'px'; }
}

// ---------------------------------------------------------------- cor do mundo
const cA = new THREE.Color(), cB = new THREE.Color(); let lastBg = '', lastChrome = '', lastInk = '', inkCss = '#0b0b0c', circle = null, inked = false, HUD = [];
const curtain = $('#curtain');
function wipeFrom(via) {
  const at = (x, y, z) => { proj.set(x, y, z).project(stage.camera); return { x: clamp(proj.x * 0.5 + 0.5, -0.2, 1.2) * vw, y: clamp(0.5 - proj.y * 0.5, -0.2, 1.2) * ch }; };
  if (via === 'car') return at(0, 0.6, 0);
  const a = at(-0.676, 0.615, -1.9), b = at(0.676, 0.615, -1.9); return a.x < b.x ? a : b;
}
const inkAt = (x, y) => (circle && Math.hypot(x - circle.x, y - circle.y) < circle.r ? D.inkB : D.inkA);
function paintWorld() {
  let bg = cA.set(D.bgA).lerp(cB.set(D.bgB), D.bgT).getStyle();
  // cor nova abre em círculo atrás do carro; cada texto fixo troca de tinta quando a borda passa por ele
  const w = stage && D.bgVia && D.bgT > 0 && D.bgT < 1;
  if (w) {
    bg = cA.set(D.bgA).getStyle(); const o = wipeFrom(D.bgVia); circle = { ...o, r: Math.hypot(Math.max(o.x, vw - o.x), Math.max(o.y, ch - o.y)) * 1.03 * D.bgT };
    curtain.style.background = D.bgB; curtain.style.clipPath = `circle(${circle.r.toFixed(1)}px at ${o.x.toFixed(1)}px ${o.y.toFixed(1)}px)`;
  } else if (circle) { circle = null; curtain.style.clipPath = 'circle(0px at 50% 50%)'; }
  if (circle || inked) { inked = !!circle; HUD.forEach((h) => { h.el.style.color = circle ? inkAt(h.x, h.y) : ''; }); }
  if (bg !== lastBg) { root.style.setProperty('--bg', bg); lastBg = bg; }
  const chrome = S.door ? '#08080a' : D.bgT > 0.5 ? D.bgB : D.bgA; if (chrome !== lastChrome) { lastChrome = chrome; themeColor.content = chrome; }
  // a tinta troca de uma vez, no ponto em que o contraste vira
  const ink = D.bgT > 0.5 ? D.inkB : D.inkA; if (ink !== lastInk) { root.style.setProperty('--ink', ink); lastInk = ink; inkCss = ink; }
}

// ---------------------------------------------------------------- quadro a quadro
const REV = {}; let secOut, stepOut, lastStep = -1, kmhOut, proj = new THREE.Vector3(), navLinks = {}, active = '';
const STEPS = ['Os vidros descem', 'A tampa do motor levanta', 'Dois painéis dão meia-volta', 'Só céu'];
function frame(time, deltaMs) {
  const dt = Math.min(0.05, deltaMs / 1000); S.time += dt; if (lenis) lenis.raf(time * 1000);
  const y = S.pose ?? (lenis ? lenis.scroll : scrollY); S.vy = damp(S.vy, (y - S.y) / Math.max(dt, 0.001), 10, dt); S.y = y;
  for (const id in sections) S.P[id] = (y - sections[id].top) / Math.max(1, sections[id].height - vh);
  const P = S.P; director.sample(y, D);
  // ponteiro
  const p = S.ptr; p.x = damp(p.x, p.tx, 4, dt); p.y = damp(p.y, p.ty, 4, dt);
  // rotação do motor: scroll conduz, segurar o botão assume
  const inTurbo = P.turbo > 0.1 && P.turbo < 0.97; if (!inTurbo && S.hold) release();
  if (S.hold) { S.rev += (S.rev < 8900 ? 6000 * (1 - 0.42 * (S.rev / 9000)) : 0) * dt; S.limiter = S.rev >= 8900; if (S.limiter) S.rev = 8900 + Math.abs(Math.sin(S.time * 44)) * 100; } else { S.limiter = false; S.rev = Math.max(1000, S.rev - ((S.rev - 700) * 1.5 + 500) * dt); }
  const byScroll = 1000 + 8000 * smooth(rg(P.turbo, 0.24, 0.84)); S.rpm = Math.max(byScroll, S.rev) * rg(P.turbo, 0.09, 0.14) * (1 - smooth(rg(P.turbo, 0.95, 1.09))); S.shown = damp(S.shown, S.rpm, S.hold ? 30 : 9, dt);
  const driving = P.voce > 0.2 && P.voce < 1.2;
  if (engine.g) { const idle = inTurbo ? S.shown : driving ? 1300 + 6200 * Math.pow(D.drive, 0.5) * (1 - S.ret) : 0; engine.update(idle + (idle ? Math.sin(S.time * 9) * 14 : 0), S.hold ? 1 : driving && D.drive > 0.01 ? 0.7 : inTurbo && S.shown > 1200 ? 0.3 : 0, inTurbo ? 1 : driving && D.drive < 0.97 ? (0.25 + 0.75 * rg(D.drive, 0, 0.1)) * (1 - rg(D.drive, 0.5, 0.95)) : 0, driving ? D.drive * 0.9 : -0.12); }

  if (stage) {
    // enter: na abertura a câmera assenta e o brilho corre pela lataria
    applyLook(D.lookA, D.lookB, D.lookT, stage, reduced ? { x: 0, y: 0 } : { x: p.x - 1.5 * S.enter, y: p.y });
    Object.assign(stage.rig, { az: D.az + 7 * S.enter, el: D.el, dist: D.dist * (1 + 0.05 * S.enter), fov: D.fov, tx: D.tx, ty: D.ty, tz: D.tz, ox: D.ox, oy: D.oy, lock: D.lock, portrait: director.portrait });
    const calm = 1 - rg(D.el, 50, 85), near = clamp(D.dist / 8, 0.25, 1); if (!reduced) { stage.nudge.az = -p.x * 2.4 * near * mix(0.4, 1, calm); stage.nudge.el = p.y * 1.1 * near * calm; }
    // giro livre no configurador
    const inColor = P.discussao > -0.05 && P.discussao < 1.03; const sp = S.spin; if (!sp.drag) { sp.az += sp.v * dt; sp.v = damp(sp.v, 0, 2.2, dt); if (!inColor) sp.az = damp(sp.az, Math.round(sp.az / 360) * 360, 5, dt); } stage.nudge.az += sp.az;
    if (Math.abs(D.roof - car.roof) > 0.0002) car.setRoof(D.roof); U.uCabin.value = car.cabinLight; wing.uWing.value = D.wing + (D.wind > 0.05 && !reduced ? Math.sin(S.time * 31) * 0.03 * D.wind : 0); wing.uMark.value = D.mark;
    const z = -10.5 * Math.pow(D.drive, 1.9) * (1 - S.ret); car.root.position.z = z; car.root.rotation.x = D.drive > 0 && D.drive < 1 ? Math.sin(Math.min(1, D.drive * 5) * Math.PI) * -0.006 : 0; car.spin(z / 0.3575 + (D.wind > 0.03 && !reduced ? S.time * D.wind * 40 : 0)); stage.shadow.position.z = z; car.root.visible = D.drive * (1 - S.ret) < 0.995; stage.shadow.visible = car.root.visible;
    cluster.update({ rpm: S.shown, glow: D.glow, button: D.glow * (S.hold ? 1 : 0.35 + 0.25 * Math.sin(S.time * 3)), limiter: S.limiter, time: S.time, lcd: 1 - rg(P.turbo, 1.01, 1.045), amb: 1 - (D.lookA === 'black' ? 1 - D.lookT : 0) - (D.lookB === 'black' ? D.lookT : 0) });
    car.mat.led.emissiveIntensity = D.lamp * 1.6; car.mat.proj.emissiveIntensity = D.lamp * 1.2; car.mat.tail.emissiveIntensity = driving ? 1.5 : 0; car.halo(D.lamp, stage.camera);
    stage.shake = reduced ? 0 : (inTurbo ? Math.pow(clamp((S.shown - 1000) / 8000), 2) * 0.0011 + (S.limiter ? 0.0016 : 0) : D.wind * 0.0016 * (D.dist < 3 ? 0.5 : 2));
    wind.u.uPtr.value.set(p.x, -p.y); wind.u.uPush.value = damp(wind.u.uPush.value, p.on && !reduced ? 1 : 0, 5, dt); wind.update(reduced ? 0 : dt, D.wind, D.windA, vw, ch, stage.renderer.getPixelRatio());
    const vis = D.vis; stage.canvas.style.opacity = vis; if (vis > 0.004 && stage.ready) stage.render();
    // botão de partida: o HTML segue o ponto do volante em 3D
    if (inTurbo) { proj.copy(cluster.anchor).project(stage.camera); ignite.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * vw).toFixed(1)}px,${((0.5 - proj.y * 0.5) * ch).toFixed(1)}px,0)`; }
  }
  paintWorld(); drawWords(); drawRows(P.linhagem); if (S.pose != null) return;

  // textos
  REV.hero.set(P.capota < 0.05 && S.heroOn); REV.topA.set(P.capota > 0.68 && P.capota < 1.02); REV.topB.set(P.capota > 0.7 && P.capota < 1.02);
  const tOn = P.capota > 0.075 && P.capota < 0.56; timer.classList.toggle('on', tOn); if (tOn) { const s = clamp(D.roof * 14, 0, 14); secOut.textContent = s.toFixed(1).replace('.', ','); const k = D.roof < 0.1 ? 0 : D.roof < 0.27 ? 1 : D.roof < 0.97 ? 2 : 3; if (k !== lastStep) { lastStep = k; stepOut.textContent = STEPS[k]; gsap.fromTo(stepOut, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'expo.out' }); } }
  const tight = director.mode !== ''; // no celular o texto e os marcos dividem o mesmo lugar
  ignite.classList.toggle('on', P.turbo > 0.13 && P.turbo < 0.93); REV.turbo.set(P.turbo > 0.13 && P.turbo < (tight ? 0.37 : 0.93)); marks.classList.toggle('on', P.turbo > (tight ? 0.4 : 0.15) && P.turbo < 0.93); ignite.classList.toggle('mute', tight && vh < 620 && P.turbo > 0.39);
  markEls.forEach((m) => m.el.classList.toggle('hit', S.shown >= m.rpm - 60)); root.style.setProperty('--rev', clamp((S.shown - 1000) / 8000).toFixed(3));
  REV.line.set(P.linhagem > -0.12 && P.linhagem < 0.9);
  const kmh = Math.round(D.wind * 320); if (kmh !== S.kmh) { S.kmh = kmh; kmhOut.textContent = kmh; kmhOut.style.fontStretch = (50 + 56 * D.wind).toFixed(1) + '%'; } speed.classList.toggle('on', P.resistencia > 0.2 && P.resistencia < 0.95); REV.airA.set(P.resistencia > 0.24 && P.resistencia < 0.54); REV.airB.set(P.resistencia > 0.66 && P.resistencia < 0.95);
  const cOn = P.discussao > 0.06 && P.discussao < 1.0; REV.color.set(cOn); paintsEl.classList.toggle('on', cOn); hint.classList.toggle('on', cOn);
  REV.end.set(P.voce > 0.42); endLead.style.opacity = (1 - clamp(S.ret * 1.6)).toFixed(3); // o carro volta: o texto dá lugar
  foot.style.opacity = rg(y, docH - 130, docH - 30).toFixed(3);
  if (still) { still.style.opacity = P.capota < 1.02 || (P.resistencia > 0.05 && D.drive < 0.99) ? 1 : 0; still.style.transform = `translate3d(${(110 * Math.pow(D.drive, 1.9)).toFixed(2)}vw,0,0)`; still.classList.toggle('up', P.capota > 0.64 && P.capota < 1.1); still.classList.toggle('side', P.resistencia > 0.6 && P.resistencia < 1); }
  // menu e conta-giros
  let a = 'capota'; for (const id of ['turbo', 'resistencia', 'discussao', 'voce']) if (y > sections[id].top - vh * 0.45) a = id; if (P.linhagem > -0.2 && P.linhagem < 1.1) a = 'turbo'; if (a !== active) { active = a; body.dataset.scene = a; for (const k in navLinks) { navLinks[k].toggleAttribute('aria-current', k === a); if (k === a) navLinks[k].setAttribute('aria-current', 'true'); } }
  // no capítulo do motor a escala deixa de medir a página e mede o V8
  const blip = reduced ? 0 : Math.min(1700, Math.abs(S.vy) * 0.28), eng = smooth(rg(P.turbo, 0.1, 0.15)) * (1 - smooth(rg(P.turbo, 0.9, 0.95)));
  tach.draw(mix(Math.min(9150, 1000 + 8000 * clamp(y / docH) + blip), S.shown, eng), circle ? (x) => inkAt(x + words.m, vh - 30) : inkCss, p.px, dt, eng);
  S.frames = (S.frames || 0) + 1;
}

// ---------------------------------------------------------------- interações
const ignite = $('#ignite'), marks = $('#marks'), speed = $('#speed'), paintsEl = $('#paints'), hint = $('#hint'), timer = $('#timer'), soundBtn = $('#sound'), throttle = $('#throttle'), foot = $('.foot'), endLead = $('#end .lead'); let still = null;
const markEls = $$('#marks li').map((el) => { const rpm = +el.dataset.rpm; el.style.setProperty('--at', (rpm - 1000) / 8000); return { el, rpm }; });
secOut = $('#sec'); stepOut = $('#step'); kmhOut = $('#kmh'); $$('[data-nav]').forEach((a) => (navLinks[a.dataset.nav] = a));
let muted = false;
function setSound(on) { soundBtn.setAttribute('aria-pressed', on); $('.sound-t').textContent = on ? 'Som ligado' : 'Som'; }
function press(e) { if (S.hold || !(S.P.turbo > 0.1 && S.P.turbo < 0.97)) return; e?.preventDefault?.(); S.hold = true; S.rev = Math.max(S.rev, S.shown); ignite.classList.add('held'); if (!muted) engine.start().then((ok) => setSound(ok)); navigator.vibrate?.(12); }
function release() { if (!S.hold) return; S.hold = false; ignite.classList.remove('held'); }
function bindUI() {
  throttle.addEventListener('pointerdown', (e) => { throttle.setPointerCapture?.(e.pointerId); press(e); throttle.focus({ preventScroll: true }); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => throttle.addEventListener(n, release)); throttle.addEventListener('contextmenu', (e) => e.preventDefault());
  throttle.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(e); else if (e.key === ' ') e.preventDefault(); }); throttle.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } }); throttle.addEventListener('blur', release); addEventListener('blur', release);
  soundBtn.addEventListener('click', async () => { if (engine.on) { engine.stop(); muted = true; setSound(false); } else { muted = false; setSound(await engine.start()); } });
  addEventListener('pointermove', (e) => { S.ptr.on = !coarse; S.ptr.tx = (e.clientX / vw) * 2 - 1; S.ptr.ty = (e.clientY / vh) * 2 - 1; S.ptr.px = e.clientY > vh - 90 && !coarse ? e.clientX - tach.c.getBoundingClientRect().left : null; }, { passive: true });
  // menu
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const id = a.getAttribute('href').slice(1); if (!sections[id]) return; e.preventDefault(); goTo(id); }));
  // teclado: focar um controle leva a página até a cena em que ele aparece [início, fim, pouso]
  const SEEN = { turbo: [0.13, 0.93, 0.2], discussao: [0.06, 1, 0.3], voce: [0.42, 1.02, 0.95] };
  addEventListener('focusin', ({ target: t }) => { if (!t.matches(':focus-visible')) return; if (foot.contains(t)) { lenis ? lenis.scrollTo('bottom') : scrollTo(0, root.scrollHeight); return; } const id = t.closest('main > section')?.id, r = SEEN[id]; if (r && (S.P[id] < r[0] || S.P[id] > r[1])) goTo(id, false, r[2]); });
  // configurador
  Object.entries(PAINTS).forEach(([k, v], i) => { const l = document.createElement('label'); l.className = 'chip'; l.style.setProperty('--c', v.chip || v.hex); l.innerHTML = `<input type="radio" name="cor" value="${k}"${i ? '' : ' checked'}><span class="chip-c"></span><span class="chip-n">${v.name}</span>`; paintsEl.append(l); });
  paintsEl.addEventListener('change', (e) => setPaint(e.target.value, e.target.parentElement));
  const spin = $('#spin'); let lx = 0, lt = 0; spin.addEventListener('pointerdown', (e) => { if (e.target.closest('.paints,.hint')) return; gsap.killTweensOf(S.spin); S.spin.drag = true; S.spin.v = 0; lx = e.clientX; lt = e.timeStamp; spin.classList.add('grab'); spin.setPointerCapture(e.pointerId); });
  spin.addEventListener('pointermove', (e) => { if (!S.spin.drag) return; const dx = e.clientX - lx, dt = Math.max(8, e.timeStamp - lt); lx = e.clientX; lt = e.timeStamp; const k = -(200 / vw) * (coarse ? 1.6 : 1); S.spin.az += dx * k; S.spin.v = mix(S.spin.v, ((dx * k) / dt) * 1000, 0.4); });
  hint.addEventListener('click', () => { S.spin.v = 0; gsap.to(S.spin, { az: S.spin.az + 360, duration: reduced ? 0.01 : 2.6, ease: 'expo.inOut', overwrite: true }); });
  ['pointerup', 'pointercancel'].forEach((n) => spin.addEventListener(n, () => { S.spin.drag = false; spin.classList.remove('grab'); }));
  const cta = $('#cta'), back = (v) => gsap.to(S, { ret: v, duration: v ? 1.5 : 1.1, ease: v ? 'expo.out' : 'power2.in', overwrite: true }); cta.addEventListener('pointerenter', () => back(1)); cta.addEventListener('pointerleave', () => back(0)); cta.addEventListener('focus', () => back(1)); cta.addEventListener('blur', () => back(0));
}
function goTo(id, immediate, at = STOPS[id]) { const s = sections[id]; const y = s.top + at * (s.height - vh); if (lenis) lenis.scrollTo(y, { duration: clamp(Math.abs(y - S.y) / vh / 4, 1.2, 3.4), easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), immediate, force: immediate }); else scrollTo({ top: y }); }

const LINES = { rosso: 'Vermelho, claro. Mas pode escolher.', giallo: 'Amarelo, a cor de Modena.', blu: 'Azul. Escolha corajosa.', verde: 'Verde. Os ingleses agradecem.', grigio: 'Cinza. Elegante, admita.', bianco: 'Branco. Combina com o litoral.', nero: 'Preto, para passar despercebido. Boa sorte.' };
let sweep;
function setPaint(k, chip) {
  if (k === theme.key) return; const v = PAINTS[k]; theme.key = k; sweep?.progress(1);
  // a pintura nova varre a carroceria do bico à traseira enquanto a cor do estúdio abre em círculo
  paint.uPB.value.set(v.hex); paint.uPM.value.z = v.metal; paint.uPM.value.w = v.rough; const r = chip.getBoundingClientRect(), wash = $('#wash'); wash.style.background = v.bg; const R = Math.hypot(vw, vh), o = { t: 0 };
  sweep = gsap.timeline({ onComplete() { paint.uPA.value.copy(paint.uPB.value); paint.uPM.value.x = v.metal; paint.uPM.value.y = v.rough; paint.uSweep.value = 0; theme.bg = v.bg; wash.style.clipPath = 'circle(0px at 50% 50%)'; } })
    .to(o, { t: 1, duration: reduced ? 0.01 : 1.15, ease: 'power3.inOut', onUpdate: () => { wash.style.clipPath = `circle(${(R * o.t).toFixed(0)}px at ${r.left + r.width / 2}px ${r.top}px)`; paint.uSweep.value = o.t; } }, 0).call(() => { theme.ink = v.ink; }, null, reduced ? 0 : 0.5);
  const el = $('#color-line'); gsap.to(el, { opacity: 0, y: -8, duration: 0.18, onComplete() { el.textContent = LINES[k].replace(/\. (.+)$/, (_, s) => '. ' + s.replaceAll(' ', '\u00a0')); gsap.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' }); } });
}

// ---------------------------------------------------------------- carregamento e abertura
async function assets() {
  if (window.__EMBED__) { const b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer; progress(0.6); return { glb: b(window.__EMBED__.glb), wind: b(window.__EMBED__.wind) }; }
  const get = async (u, weight) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const total = +r.headers.get('content-length') || 1.95e6; if (!r.body) return r.arrayBuffer(); const rd = r.body.getReader(), chunks = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.length; progress(Math.min(1, n / total) * weight); } return new Blob(chunks).arrayBuffer(); };
  const [glb, w] = await Promise.all([get('assets/model/458.glb', 0.6), fetch('assets/model/wind.bin').then((r) => r.arrayBuffer())]); return { glb, wind: w };
}
// passa por todas as cenas atrás da porta: o navegador e a placa de vídeo preparam cada efeito agora, e não no meio do scroll
async function warmUp() {
  if (!stage) return; timer.classList.add('on'); const t0 = performance.now();
  for (const [id, p] of [['capota', 0.02], ['capota', 0.2], ['capota', 0.36], ['capota', 0.53], ['capota', 0.6], ['capota', 0.8], ['turbo', 0.07], ['turbo', 0.5], ['turbo', 0.97], ['turbo', 1.05], ['linhagem', 0.5], ['resistencia', 0.14], ['resistencia', 0.4], ['resistencia', 0.57], ['resistencia', 0.8], ['resistencia', 1.13], ['discussao', 0.4], ['voce', -0.1], ['voce', 0.5]]) { if (performance.now() - t0 > 1500) break; S.pose = sections[id].top + p * (sections[id].height - vh); frame(performance.now() / 1000, 16); await nextFrame(); }
  timer.classList.remove('on'); S.pose = null; S.shown = S.rev = 1000; S.vy = 0; S.y = scrollY;
}
// a porta sobe uma vez e mostra o estúdio já aceso: atrás dela nada pisca nem troca de cor. As letras sobem na esteira da borda
function opening(hero) {
  openDoor(reduced); gsap.delayedCall(reduced ? 0 : 0.7, () => { S.door = false; S.heroOn = true; });
  if (hero) gsap.timeline().to(S, { enter: 0, duration: 2.2, ease: 'expo.out' }, 0.1).to(S, { wordIn: 1, duration: 1.2, ease: 'none' }, 0.46);
}

// sem 3D (aparelho sem WebGL, ou modelo que não baixou): entra a foto e o resto da página segue funcionando
function noStage() { stage = null; body.classList.add('no-gl'); still = new Image(); still.className = 'still'; still.alt = ''; still.src = 'assets/img/458.webp'; $('#world').append(still); $('#color-line').textContent = 'Vermelho, claro.'; }
async function boot() {
  gsap.ticker.lagSmoothing(0);
  if (!/^https?:$/.test(location.protocol)) await new Promise((r) => { const s = document.createElement('script'); s.src = 'assets/model/embed.js'; s.onload = s.onerror = r; document.head.append(s); });
  const font = window.__EMBED__?.font; if (font) document.fonts.add(new FontFace('Anybody', `url(data:font/woff2;base64,${font})`, { weight: '100 900', stretch: '50% 150%' }));
  await Promise.all(['100 20px Anybody', '400 20px Anybody', '700 20px Anybody'].map((f) => document.fonts.load(f, 'Aãê0'))).catch(() => 0); fitNumber(); await breathe(); progress(0.12);
  try { stage = new Stage($('#gl'), { reflections: !coarse, maxDpr: coarse ? 1.75 : 2 }); }
  catch (e) { noStage(); }
  words = new Words($('#world')); floor = new FloorType($('#fourteen')); tach = new Tach($('#tach')); bindUI();
  REV.hero = new Reveal($('[data-in=hero]')); REV.topA = new Reveal($('.top-a')); REV.topB = new Reveal($('.top-b')); REV.turbo = new Reveal($('#turbo-lead')); REV.line = new Reveal($('.line-h')); REV.airA = new Reveal($('[data-in=air-a]')); REV.airB = new Reveal($('[data-in=air-b]')); REV.color = new Reveal($('#color-lead')); REV.end = new Reveal($('#end'), true);
  let compiled; if (stage) try {
    const a = await assets(); car = await loadCar(a.glb); stage.scene.add(car.root); cluster = new Cluster(car); wind = new Wind(a.wind); stage.scene.add(wind.mesh); stage.noReflect = [wind.mesh, ...car.halos, cluster.group, ...cluster.leds, cluster.btn]; measure();
    director.sample(scrollY, D); applyLook('light', 'light', 0, stage, S.ptr); compiled = stage.compile((p) => progress(0.68 + 0.24 * p, 1100));
  } catch (e) { console.error(e); noStage(); }
  if (!stage) measure();
  if (!reduced) lenis = new Lenis({ lerp: 0.095, wheelMultiplier: 0.9, autoRaf: false }); lenis?.stop();
  let to; const remeasure = () => { if (vw !== root.clientWidth || vh !== stick.offsetHeight || ch !== Math.max(stick.offsetHeight, world.offsetHeight)) measure(); }; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(remeasure, 60); }); new ResizeObserver(() => { const h = root.scrollHeight; if (Math.abs(h - ch - docH) > 2) measure(); }).observe($('main'));
  // um de cada vez: compilando e preparando as palavras juntos, um espera o outro e a tela para
  try { await compiled; await stage?.debut(breathe); } catch (e) { console.error(e); noStage(); measure(); }
  // a página sempre começa do topo: só um link direto para uma cena (#turbo) abre nela
  const id = location.hash.slice(1), at = sections[id] ? id : ''; if (!at) scrollTo(0, 0);
  await nextFrame(); await warmUp(); // daqui em diante, só com alguém olhando
  // com a porta ainda fechada, a cena já fica rodando. O scroll só destrava quando a porta sobe
  if (at) goTo(at, true); const hero = !reduced && !at; if (hero) { S.enter = 1; S.wordIn = 0; } gsap.ticker.add(frame);
  await fill(); await nextFrame(); body.classList.replace('is-loading', 'is-ready'); lenis?.start(); opening(hero); await new Promise((r) => setTimeout(r, 2500));
  quality();
}
// qualidade adaptativa: se o aparelho não acompanha, reduz um passo por vez. Se o passo não trouxe ganho, desfaz:
// quem estava segurando os quadros era o navegador (economia de energia, janela sem foco), não a placa de vídeo
function quality() {
  if (!stage) return; let cfg = [stage.maxDpr, stage.withReflections], prev = null, before = 0, tries = 0, n = 0, t = performance.now();
  const set = (c) => { cfg = c; [stage.maxDpr, stage.withReflections] = c; stage.resize(vw, ch, vh); };
  const tick = () => {
    if (document.hidden || D.vis < 0.5) { n = 0; t = performance.now(); return; }
    if (++n < 90) return; const ms = (performance.now() - t) / n; n = 0; t = performance.now();
    if (prev && ms > before * 0.88) { set(prev); prev = null; if (++tries > 1) gsap.ticker.remove(tick); return; }
    prev = null; if (ms < 24) return; const dpr = Math.min(devicePixelRatio || 1, cfg[0]), next = dpr > 1.5 ? [1.5, cfg[1]] : cfg[1] ? [cfg[0], false] : dpr > 1 ? [1, false] : null;
    if (next) { prev = cfg; before = ms; set(next); } else gsap.ticker.remove(tick);
  };
  gsap.ticker.add(tick);
}
boot();
