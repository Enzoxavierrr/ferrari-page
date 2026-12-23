// Túnel de vento: linhas de corrente pré-calculadas sobre a silhueta real do carro.
import * as THREE from 'three';

const VERT = /* glsl */ `
attribute vec3 prev, next; attribute vec4 info; // lado, s, semente, tipo
uniform float uTime, uWidth, uGust, uPush; uniform vec2 uRes, uPtr; varying float vSide, vS, vSeed, vK, vFog;
vec3 wake(vec3 p, float sd){ float k=smoothstep(1.9,5.2,p.z); float t=uTime; float a=k*k*.34*uGust;
  p.y+=a*(sin(p.z*3.1-t*7.+sd*40.)*.6+sin(p.z*6.3-t*11.+sd*17.)*.3); p.x+=a*(sin(p.z*2.7-t*6.+sd*23.)*.7+cos(p.z*5.1-t*9.+sd*11.)*.3); p.y=max(p.y,.02); return p; }
// o ponteiro é um obstáculo: as linhas abrem em volta dele
vec4 at(vec3 p){ vec4 c=projectionMatrix*viewMatrix*vec4(wake(p,vSeed),1.); vec2 A=vec2(uRes.x/uRes.y,1.), e=(c.xy/c.w-uPtr)*A; float r=length(e)+1e-4; c.xy+=e/r*exp(-r*r*18.)*.19*uPush/A*c.w; return c; }
void main(){
  vSide=info.x; vS=info.y; vSeed=info.z; vK=info.w;
  vec4 c=at(position), a=at(prev), b=at(next);
  vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  c.xy+=n*info.x*uWidth/uRes*c.w; c.z-=.0008*c.w; gl_Position=c; vFog=c.w;
}`;
const FRAG = /* glsl */ `
uniform float uTime, uSpeed, uAlpha; uniform vec3 uColor; varying float vSide, vS, vSeed, vK, vFog;
void main(){
  float edge=1.-abs(vSide); edge=smoothstep(0.,.9,edge);
  float on=smoothstep(vSeed*.75,vSeed*.75+.25,uSpeed);
  float f=fract(vS*1.6-uTime*(.35+uSpeed*1.5)*(.8+vSeed*.5)+vSeed*13.);
  float streak=pow(f,5.)*.9+pow(fract(f*2.+vSeed*3.),14.)*.35;
  float ends=smoothstep(0.,.16,vS)*(1.-smoothstep(.72,1.,vS));
  float a=(.13+streak)*edge*ends*on*uAlpha;
  gl_FragColor=vec4(uColor*a,a*.85);
}`;

export class Wind {
  constructor(buffer) {
    const h = new Int32Array(buffer, 0, 1)[0]; const head = new Int16Array(buffer, 4, h); const [lines, n] = head; const kinds = head.slice(2); const q = new Int16Array(buffer.slice(4 + h * 2));
    const pos = [], prev = [], next = [], info = [], idx = [];
    for (let l = 0; l < lines; l++) {
      const seed = (l * 0.61803398875) % 1, base = pos.length / 3; const P = (i) => { i = Math.min(n - 1, Math.max(0, i)); const k = (l * n + i) * 3; return [q[k] / 5000, q[k + 1] / 5000, q[k + 2] / 5000]; };
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { pos.push(...P(i)); prev.push(...P(i - 1)); next.push(...P(i + 1)); info.push(s, i / (n - 1), seed, kinds[l]); }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); const A = (n_, a, s) => g.setAttribute(n_, new THREE.Float32BufferAttribute(a, s)); A('position', pos, 3); A('prev', prev, 3); A('next', next, 3); A('info', info, 4);
    this.u = { uTime: { value: 0 }, uWidth: { value: 1.6 }, uGust: { value: 0 }, uPush: { value: 0 }, uPtr: { value: new THREE.Vector2(9, 9) }, uRes: { value: new THREE.Vector2(1, 1) }, uSpeed: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(1, 1, 1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, premultipliedAlpha: true }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.visible = false; this.time = 0;
  }

  update(dt, speed, alpha, w, h, dpr) {
    this.mesh.visible = alpha > 0.01; if (!this.mesh.visible) return;
    this.time += dt * (0.25 + speed); this.u.uTime.value = this.time; this.u.uSpeed.value = speed; this.u.uAlpha.value = alpha; this.u.uGust.value = 0.35 + speed * 0.65; this.u.uRes.value.set(w * dpr, h * dpr).multiplyScalar(0.5); this.u.uWidth.value = 1.05 * dpr;
  }
}
