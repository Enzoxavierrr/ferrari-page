// Painel: conta-giros com ponteiro, telas laterais, luzes de troca de marcha e botão de partida.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FONT = (w, px, stretch = 'normal') => `${stretch} ${w} ${px}px Anybody, system-ui, sans-serif`;
const START = -138, STEP = 24; // graus a partir do topo, sentido horário; 1 passo = 1.000 rpm
const rad = (d) => (d - 90) * Math.PI / 180;

function canvasTexture(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, x: c.getContext('2d', { willReadFrequently: true }), t }; // desenho na CPU: não disputa a placa de vídeo com o carregamento
}
const flat = (o) => Object.assign(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }), { onBeforeCompile: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor=sRGBTransferOETF(gl_FragColor);'); } });

export class Cluster {
  constructor(car) {
    this.rpm = 0; this.gear = 'N'; this.glow = 0; this.drawn = '';
    const g = (this.group = new THREE.Group()); car.root.add(g);
    // mostrador
    const n = V(0, 0.1716, 0.9852).normalize();
    this.dial = new THREE.Group(); this.dial.position.set(-0.3457, 0.82085, -0.6825).addScaledVector(n, 0.0012);
    this.dial.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, n.z, -n.y), n)); g.add(this.dial);
    this.face = canvasTexture(1024, 1024);
    this.faceMat = flat({ map: this.face.t });
    this.dial.add(new THREE.Mesh(new THREE.CircleGeometry(0.0521, 96), this.faceMat));
    const shape = new THREE.Shape(); shape.moveTo(-0.0011, -0.0095); shape.lineTo(0.0011, -0.0095); shape.lineTo(0.00055, 0.0432); shape.lineTo(-0.00055, 0.0432); shape.closePath();
    this.needleMat = flat({ color: 0xd4000d, transparent: false, depthWrite: true });
    this.needle = new THREE.Group(); const nm = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.0008, bevelEnabled: false }), this.needleMat); nm.position.z = 0.0036; this.needle.add(nm);
    this.shadow = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat({ color: 0x000000, opacity: 0.22 })); this.shadow.position.set(0.0012, -0.0016, 0.0004); 
    const sh = new THREE.Group(); sh.add(this.shadow); this.needleShadow = sh; this.dial.add(sh, this.needle);
    this.hubMat = flat({ color: 0x0a0a0a, transparent: false, depthWrite: true });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0068, 0.005, 40).rotateX(Math.PI / 2), this.hubMat); hub.position.z = 0.0028; this.dial.add(hub);
    // telas
    this.screens = [-1, 1].map((s) => {
      const tx = canvasTexture(560, 384); const m = flat({ map: tx.t }); const q = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.0768), m);
      q.position.set(s < 0 ? -0.4785 : -0.2185, 0.792, -0.6632); q.rotation.x = -0.12; g.add(q); return { ...tx, m, q };
    });
    // luzes de troca no aro
    const st = car.part.steering; const inner = st.children[0]; const c = V(-0.346, 0.7994, -0.3442), ax = V(0, 0.367, 0.93).normalize(), up = V(0, 0.93, -0.367).normalize();
    this.leds = []; const lg = new THREE.PlaneGeometry(0.0062, 0.0036);
    for (let i = 0; i < 9; i++) {
      const a = ((i - 4) * 4.1 * Math.PI) / 180; const m = new THREE.Mesh(lg, flat({ color: 0x140202 }));
      m.position.copy(c).addScaledVector(V(1, 0, 0), Math.sin(a) * 0.1676).addScaledVector(up, Math.cos(a) * 0.1676).addScaledVector(ax, 0.0042);
      const y = up.clone().multiplyScalar(Math.cos(a)).add(V(Math.sin(a), 0, 0)); const x = new THREE.Vector3().crossVectors(y, ax);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, ax)); inner.add(m); this.leds.push(m);
    }
    // rótulo do botão de partida
    const b = canvasTexture(256, 256); const x = b.x; x.clearRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FONT(700, 43); x.fillText('ENGINE', 128, 104); x.fillText('START', 128, 154); b.t.needsUpdate = true;
    this.btnMat = flat({ map: b.t, opacity: 0.95 }); this.btn = new THREE.Mesh(new THREE.PlaneGeometry(0.0205, 0.0205), this.btnMat); this.btn.position.set(-0.4155, 0.7208, -0.3343); this.btn.rotation.x = -0.055; inner.add(this.btn);
    this.startMat = car.mat.start; this.car = car;
    this.anchor = V(-0.4155, 0.7205, -0.334); // onde o botão vive no espaço, para o HTML achar
    this.draw(true);
  }

  #dialFace() {
    const { x, t } = this.face, R = 512; x.clearRect(0, 0, 1024, 1024); x.save(); x.translate(R, R);
    x.fillStyle = '#f7b500'; x.beginPath(); x.arc(0, 0, 511, 0, 7); x.fill();
    const g = x.createRadialGradient(0, 0, 260, 0, 0, 512); g.addColorStop(0, 'rgba(120,70,0,0)'); g.addColorStop(1, 'rgba(120,60,0,.22)'); x.fillStyle = g; x.fill();
    // faixa vermelha 9–10
    x.lineWidth = 30; x.strokeStyle = '#c8000d'; x.beginPath(); x.arc(0, 0, 478, rad(START + STEP * 9), rad(START + STEP * 10)); x.stroke();
    for (let i = 0; i <= 100; i++) {
      const M = i % 10 === 0, h = i % 5 === 0, a = rad(START + STEP * i / 10); const r1 = 494, r0 = M ? 436 : h ? 458 : 474;
      x.strokeStyle = '#0b0b0b'; x.lineWidth = M ? 9 : h ? 5 : 3; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke();
    }
    x.fillStyle = '#0b0b0b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = FONT(600, 104);
    for (let i = 0; i <= 10; i++) { const a = rad(START + STEP * i); x.fillText(String(i), Math.cos(a) * 356, Math.sin(a) * 356 + 6); }
    x.font = FONT(500, 34); x.fillText('rpm × 1.000', 0, -170);
    // marcha
    x.fillStyle = '#0b0b0b'; x.beginPath(); x.roundRect(96, 118, 214, 236, 26); x.fill(); x.fillStyle = '#fff'; x.font = FONT(500, 176); x.fillText(this.gear, 203, 244);
    x.restore(); t.needsUpdate = true;
  }

  #screen(i) {
    const s = this.screens[i], x = s.x; x.clearRect(0, 0, 560, 384); x.fillStyle = '#050506'; x.fillRect(0, 0, 560, 384); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    if (i === 0) { x.font = FONT(400, 34); x.globalAlpha = 0.6; x.fillText('Turbo', 200, 120); x.globalAlpha = 1; x.font = FONT(400, 92); x.fillText('Não', 197, 214); x.globalAlpha = 0.6; x.font = FONT(400, 34); x.fillText('Capota aberta', 200, 300); x.globalAlpha = 1; }
    else { x.font = FONT(400, 34); x.globalAlpha = 0.6; x.fillText('km/h', 120, 120); x.globalAlpha = 1; x.font = FONT(300, 190); x.fillText('0', 112, 282); }
    s.t.needsUpdate = true;
  }

  draw(force) { const k = this.gear; if (force || k !== this.drawn) { this.drawn = k; this.#dialFace(); if (force) { this.#screen(0); this.#screen(1); } } }

  // glow: 0 apagado, 1 aceso · heat: brilho do botão
  update({ rpm = this.rpm, glow = this.glow, gear = this.gear, button = 0, limiter = false, time = 0, amb = 1, lcd = 1 }) {
    this.rpm = rpm; this.glow = glow; this.gear = gear; this.draw();
    const a = -(START + (STEP * rpm) / 1000) * Math.PI / 180; this.needle.rotation.z = a; this.needleShadow.rotation.z = a;
    const k = 0.34 * amb * (1 - glow) + glow; this.faceMat.color.setScalar(k); this.needleMat.color.setRGB(0.66 * k, 0, 0.005 * k); this.hubMat.color.setScalar(0.01);
    this.screens.forEach((s) => s.m.color.setScalar(glow * 0.9 * lcd));
    const on = Math.max(0, (rpm - 5400) / 3500) * 9; const blink = limiter && (time * 14) % 1 > 0.5;
    this.leds.forEach((m, i) => { const l = blink ? 0 : Math.min(1, Math.max(0, on - i)); m.material.color.setRGB(0.06 + l * 1.0, 0.008 + l * (i < 6 ? 0.03 : 0.02), 0.01 + (i > 7 ? l * 0.02 : 0)); });
    this.startMat.emissiveIntensity = 0.05 + button * 1.1;
  }
}
