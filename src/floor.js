// Pintura no chão: projeta texto HTML no piso com a mesma câmera do 3D.
// O navegador recebe a homografia pronta em matrix3d, então a letra fica nítida e continua sendo texto.
import * as THREE from 'three';

const M = new THREE.Matrix4(), F = new THREE.Matrix4(), SCR = new THREE.Matrix4();
const PX = 600; // corpo da letra no CSS; a escala real vem da matriz

export class FloorType {
  constructor(el) { this.el = el; this.spans = [...el.children]; this.w = []; }

  measure() { this.w = this.spans.map((s) => s.offsetWidth / PX); }

  // az: para onde aponta o "alto" do texto (0 = bico do carro)
  // place: [x, z, corpo em metros] de cada algarismo, medido no centro visual
  draw(alpha, camera, vw, vh, az, place) {
    const on = alpha > 0.002; if (on !== this.on) { this.on = on; this.el.style.visibility = on ? 'visible' : 'hidden'; } if (!on) return;
    this.el.style.opacity = alpha;
    const a = (az * Math.PI) / 180, rx = Math.cos(a), rz = -Math.sin(a), dx = Math.sin(a), dz = Math.cos(a);
    SCR.set(vw / 2, 0, 0, vw / 2, 0, -vh / 2, 0, vh / 2, 0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    this.spans.forEach((s, i) => {
      const [x, z, em] = place[i], k = em / PX, hw = (this.w[i] * em) / 2, hh = em * 0.5 - em * 0.06; // o olho lê o algarismo um pouco acima do meio da linha
      F.set(rx * k, dx * k, 0, x - rx * hw - dx * hh, 0, 0, 1, 0, rz * k, dz * k, 0, z - rz * hw - dz * hh, 0, 0, 0, 1);
      M.multiplyMatrices(SCR, F); const e = M.elements, w = e[15] || 1; s.style.transform = `matrix3d(${e.map((v) => (v / w).toPrecision(9)).join(',')})`;
    });
  }
}
