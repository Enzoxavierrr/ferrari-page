// Carro: carrega o modelo, veste os materiais e expõe as partes que se movem.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { studio } from './studio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const seg = (t, a, b) => ease((t - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;

export const PAINTS = {
  rosso: { name: 'Rosso Corsa', hex: '#a80009', chip: '#c4000d', metal: 0, rough: 0.52, bg: '#8f0a10', ink: '#ffffff' },
  giallo: { name: 'Giallo Modena', hex: '#f2b200', chip: '#f7bd0a', metal: 0, rough: 0.52, bg: '#efb40c', ink: '#0b0b0c' },
  blu: { name: 'Blu Tour de France', hex: '#0a1f52', chip: '#14357f', metal: 0.35, rough: 0.42, bg: '#0f2a63', ink: '#ffffff' },
  verde: { name: 'Verde British Racing', hex: '#06301d', chip: '#0f4b30', metal: 0.3, rough: 0.42, bg: '#0c3a27', ink: '#ffffff' },
  grigio: { name: 'Grigio Silverstone', hex: '#9a9ea3', chip: '#6d7176', metal: 0.75, rough: 0.36, bg: '#565a5f', ink: '#ffffff' },
  bianco: { name: 'Bianco Avus', hex: '#e9e9e6', chip: '#f6f6f3', metal: 0, rough: 0.5, bg: '#dededb', ink: '#0b0b0c' },
  nero: { name: 'Nero Daytona', hex: '#050506', chip: '#131315', metal: 0.3, rough: 0.4, bg: '#0e0e10', ink: '#f1f1ee' },
};

export const paint = {
  uPA: { value: new THREE.Color(PAINTS.rosso.hex) },
  uPB: { value: new THREE.Color(PAINTS.rosso.hex) },
  uPM: { value: new THREE.Vector4(0, 0.52, 0, 0.52) },
  uSweep: { value: 0 },
};

const proj = { uProj: { value: new THREE.Vector4() }, uTail: { value: new THREE.Vector3() } }; // centro e raio: lente do farol, lanterna
export const wing = { uWing: { value: 0 }, uMark: { value: 0 } };
const LEATHER = 0x7a5034, STITCH = 0x33190d; // cuoio

const PAINT_PARS = /* glsl */ `
uniform vec3 uPA; uniform vec3 uPB; uniform vec4 uPM; uniform float uSweep;
float sweepAt(){ float f=mix(-2.55,2.55,uSweep); return 1.-smoothstep(f-.05,f+.05,vWPos.z+vWPos.y*.35-.2); }
`;

// Dois programas vestem o carro inteiro: um com verniz e um sem. uKind escolhe o acabamento especial da peça
const PAINT = 1, CARBON = 2, LENS = 3, WING = 4, TAIL = 5;
const COAT = {
  key: 'coat', uniforms: { ...paint, ...proj }, pars: PAINT_PARS + 'uniform vec4 uProj; uniform vec3 uTail;',
  color: `float sw=0.;
    if(uKind==${PAINT}){ sw=sweepAt(); diffuseColor.rgb=mix(uPA,uPB,sw); if(!gl_FrontFacing) diffuseColor.rgb=vec3(.012); }
    if(uKind==${CARBON}){ vec2 w=vec2(vLPos.x+vLPos.y*.35,vLPos.z*.8-vLPos.y)*520.; float f=max(fwidth(w.x),fwidth(w.y)); float c=mod(floor(w.x)+floor(w.y),4.)<2.?1.7:.5; diffuseColor.rgb*=mix(c,1.1,smoothstep(.35,1.,f)); }`,
  rough: `if(uKind==${PAINT}){ roughnessFactor=mix(uPM.y,uPM.w,sw); metalnessFactor=mix(uPM.x,uPM.z,sw); if(!gl_FrontFacing){ roughnessFactor=.9; metalnessFactor=0.; } }`,
  after: `if(uKind==${PAINT}&&!gl_FrontFacing) material.clearcoat=0.;
    if(uKind==${LENS}){ float r_=length(vec2(abs(vLPos.x),vLPos.y)-uProj.xy)/uProj.w; totalEmissiveRadiance*=exp(-r_*r_*5.)*3.+smoothstep(.62,.8,r_)*(1.-smoothstep(.86,1.,r_))*.5; }
    if(uKind==${TAIL}){ vec2 q_=vec2(abs(vLPos.x),vLPos.y)-uTail.xy; float r_=length(q_)/uTail.z, a_=atan(q_.y,q_.x)*5.0930; totalEmissiveRadiance*=smoothstep(.62,.7,r_)*(1.-smoothstep(.84,.92,r_))*(.35+.65*smoothstep(.5,.2,abs(fract(a_)-.5))); }`,
};
// aletas aeroelásticas: uWing curva para baixo, uMark acende a peça de branco para o olho achar
const BARE = {
  key: 'bare', uniforms: wing, vertPars: 'uniform float uWing;', pars: 'uniform float uMark;',
  vert: `if(uKind==${WING}){ vec3 m_=(modelMatrix*vec4(transformed,1.)).xyz; float s=sin(3.14159*clamp((abs(m_.x)-.2)/.47,0.,1.)); transformed.y-=s*uWing*(.02+.045*smoothstep(-2.2,-2.03,m_.z))/length(modelMatrix[1].xyz); }`,
  after: `if(uKind==${WING}) totalEmissiveRadiance+=vec3(.9,.9,.87)*uMark*(.38+.62*saturate(normal.y*.6+normal.z*.5+.1));`,
};

function buildMaterials() {
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const coat = (o, extra) => studio(phys(o), { ...COAT, ...extra });
  const bare = (o, extra) => studio(new THREE.MeshStandardMaterial(o), { ...BARE, ...extra });
  const m = {};
  m.paint = coat({ color: 0xffffff, metalness: 0, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.02 }, { kind: PAINT });
  const black = (rough, c = 0x0b0b0c, extra) => bare({ color: c, roughness: rough, metalness: 0 }, extra);
  m.plastic = black(0.42, 0x0d0d0e);
  m.dark = black(0.72, 0x0a0a0b, { cabin: true });
  m.inner = black(0.55, 0x121213, { cabin: true });
  m.black = black(0.6, 0x060606);
  m.leather = black(0.6, LEATHER, { cabin: true });
  m.wing = black(0.34, 0x17181a, { kind: WING });
  m.carpet = black(0.95, 0x0a0a0a, { cabin: true });
  m.stitch = black(0.7, STITCH, { cabin: true });
  m.carbon = coat({ color: 0x1a1b1e, metalness: 0.2, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06 }, { kind: CARBON, cabin: true });
  m.metal = bare({ color: 0x8f9194, metalness: 1, roughness: 0.34 }, { boost: 3 });
  m.chrome = bare({ color: 0xd8dadc, metalness: 1, roughness: 0.12 }, { boost: 3.5 });
  m.rim = coat({ color: 0x9a9da1, metalness: 1, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.08 }, { boost: 3 });
  m.disc = bare({ color: 0x4a4b4e, metalness: 0.7, roughness: 0.45 });
  m.tyre = bare({ color: 0x0b0b0c, metalness: 0, roughness: 0.82 });
  m.caliper = coat({ color: 0xf2b200, metalness: 0, roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  m.yellow = coat({ color: 0xf5bf00, metalness: 0, roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08 });
  m.horse = black(0.4, 0x050505);
  m.red = coat({ color: 0xb8000a, metalness: 0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
  m.start = coat({ color: 0xc4000c, metalness: 0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0xff1010, emissiveIntensity: 0 });
  // lanternas, terceira luz e refletores: vidro fumê, igual em qualquer pintura. O vermelho é só a luz do anel, quando acesa
  m.tail = coat({ color: 0x0b0607, metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0xff1208, emissiveIntensity: 0 }, { kind: TAIL });
  m.led = bare({ color: 0xcfd2d6, metalness: 0, roughness: 0.4, emissive: 0xf3f7ff, emissiveIntensity: 0 });
  m.proj = coat({ color: 0x2a2c30, metalness: 0.4, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xf3f7ff, emissiveIntensity: 0 }, { kind: LENS });
  const GLASS_OUT = /* glsl */ `
    vec3 spec_=totalSpecular; 
    #ifdef USE_CLEARCOAT
      spec_+=(clearcoatSpecularDirect+clearcoatSpecularIndirect)*material.clearcoat;
    #endif
    float a_=clamp(opacity+max(spec_.r,max(spec_.g,spec_.b))*.55,0.,1.);
    gl_FragColor=vec4(totalDiffuse*opacity+spec_,a_);`;
  const glass = (c, op) => studio(phys({ color: c, metalness: 0, roughness: 0.0, clearcoat: 0, ior: 1.5, transparent: true, opacity: op, depthWrite: false, premultipliedAlpha: true }), { key: 'glass', output: GLASS_OUT });
  m.glass = glass(0x0b0d0e, 0.34);
  m.window = glass(0x0a0c0d, 0.62);
  m.lamp = glass(0xdfe4e8, 0.05);
  m.tailglass = glass(0x0b0809, 0.25);
  return m;
}

const DRESS = {
  paint: 'paint', tonneau: 'paint', roofF: 'paint', roofR: 'paint', roofFin: 'dark', roofRin: 'dark', seal: 'black', caps: 'plastic',
  inner: 'inner', dark: 'dark', glass: 'glass', lamp: 'lamp', tailglass: 'tailglass', winL: 'window', winR: 'window', pane: 'window',
  chrome: 'chrome', metal: 'metal', plastic: 'plastic', leather: 'leather', stitch: 'stitch', carpet: 'carpet', carbon: 'carbon', black: 'black',
  badge: 'yellow', dial: 'yellow', wing: 'wing', latch: 'metal', horse: 'horse', proj: 'proj', led: 'led', tail: 'tail', redbits: 'red', blue: 'plastic', lcd: 'black',
  st_leather: 'leather', st_carbon: 'carbon', st_dark: 'dark', st_metal: 'metal', st_start: 'start', st_red: 'red', st_hub: 'yellow', st_trim: 'stitch', st_horse: 'horse',
  wh_rim: 'rim', wh_disc: 'disc', wh_nuts: 'metal', wh_cap: 'yellow', wh_tyre: 'tyre', wh_caliper: 'caliper', wh_horse: 'horse',
};

export async function loadCar(buffer) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = typeof buffer === 'string' ? await loader.loadAsync(buffer) : await loader.parseAsync(buffer, '');
  return new Car(gltf.scene);
}

// halo do farol: disco sempre de frente para a câmera, com ruído fino para o degradê não quebrar em degraus
function haloMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, toneMapped: false, premultipliedAlpha: true,
    uniforms: { k: { value: 0 }, size: { value: 1 } },
    vertexShader: 'uniform float size; varying vec2 q; void main(){ q=position.xy; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*size; gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform float k; varying vec2 q; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ float r=length(q); if(r>1.) discard; float f=pow(1.-r,1.8); float a=f*(.95*exp(-r*r*260.)+.22*exp(-r*r*26.)+.085*exp(-r*r*3.))*k; a+=(h(gl_FragCoord.xy)-.5)*f/170.; a=clamp(a,0.,1.); gl_FragColor=vec4(vec3(.9,.95,1.)*a,a); }`,
  });
}

export class Car {
  constructor(src) {
    this.root = new THREE.Group();
    this.mat = buildMaterials();
    this.part = {};
    const nodes = (this.nodes = {});
    src.updateMatrixWorld(true);
    src.traverse((o) => { if (o.isMesh) nodes[o.name] = o; });
    for (const [name, o] of Object.entries(nodes)) {
      o.material = this.mat[DRESS[name]] || this.mat.dark;
      o.frustumCulled = false;
    }
    const wrap = (names, pivot = V(0, 0, 0)) => {
      const g = new THREE.Group(); g.position.copy(pivot); const inner = new THREE.Group(); inner.position.copy(pivot).negate();
      names.forEach((n) => nodes[n] && inner.add(nodes[n])); g.add(inner); this.root.add(g); return g;
    };
    const p = this.part;
    p.tonneau = wrap(['tonneau', 'seal'], V(0, 0.985, 1.4));
    p.roofF = wrap(['roofF', 'roofFin'], V(0, 1.236, 0.02));
    p.roofR = wrap(['roofR', 'roofRin'], V(0, 1.205, 0.405));
    p.caps = wrap(['caps']); p.latch = wrap(['latch']);
    p.winL = wrap(['winL']); p.winR = wrap(['winR']); p.pane = wrap(['pane']);
    const c = V(-0.346, 0.7994, -0.3442); p.steering = wrap(['st_leather', 'st_carbon', 'st_dark', 'st_metal', 'st_start', 'st_red', 'st_hub', 'st_trim', 'st_horse'], c);
    p.steerAxis = V(0, 0.367, 0.93).normalize();
    // rodas: uma geometria, quatro cópias
    this.wheels = [];
    const spin = ['wh_rim', 'wh_disc', 'wh_nuts', 'wh_cap', 'wh_tyre', 'wh_horse'];
    for (const [x, z, s, ry, cal] of [[-0.843, -1.155, 1, 0, 0.28], [0.843, -1.155, 1, Math.PI, 0.28], [-0.823, 1.495, 1.12, 0, Math.PI - 0.28], [0.823, 1.495, 1.12, Math.PI, Math.PI - 0.28]]) {
      const hub = new THREE.Group(); hub.position.set(x, 0.358, z); hub.rotation.y = ry; hub.scale.x = s;
      const rot = new THREE.Group(); spin.forEach((n) => nodes[n] && rot.add(nodes[n].clone()));
      const k = nodes.wh_caliper.clone(); const kg = new THREE.Group(); kg.add(k); kg.rotation.x = ry ? Math.PI - cal : cal; hub.add(rot, kg); this.root.add(hub);
      this.wheels.push({ hub, rot, dir: ry ? -1 : 1, front: z < 0 });
    }
    if (nodes.proj) { const a = nodes.proj.geometry.attributes.position; let lo = 9, hi = -9, y0 = 9, y1 = -9; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); if (x > 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } proj.uProj.value.set((lo + hi) / 2, (y0 + y1) / 2, 0, (hi - lo) / 2); }
    if (nodes.tail) { const a = nodes.tail.geometry.attributes.position; let hi = 0, y0 = 9, y1 = -9; for (let i = 0; i < a.count; i++) hi = Math.max(hi, a.getX(i)); for (let i = 0; i < a.count; i++) if (a.getX(i) > hi * 0.79) { y0 = Math.min(y0, a.getY(i)); y1 = Math.max(y1, a.getY(i)); } const R = (y1 - y0) / 2; proj.uTail.value.set(hi - R, (y0 + y1) / 2, R); }
    // a oclusão foi assada com a capota encostada nos arcos: alguns vértices nasceram pretos
    ['roofF', 'roofR'].forEach((n) => { const a = nodes[n]?.geometry.attributes._ao; if (a) for (let i = 0; i < a.count; i++) if (a.getX(i) < 0.84) a.setX(i, 0.84); });
    // o resto é estático
    Object.entries(nodes).forEach(([n, o]) => { if (!n.startsWith('wh_') && (!o.parent || o.parent === src || o.parent.parent === src)) this.root.add(o); });
    ['glass', 'winL', 'winR', 'pane', 'lamp', 'tailglass'].forEach((n, i) => { if (nodes[n]) nodes[n].renderOrder = 10 + i; });
    // halo dos faróis
    const hg = new THREE.PlaneGeometry(2, 2); this.halos = [-1, 1].map((sx) => { const h = new THREE.Mesh(hg, haloMaterial()); h.position.set(sx * 0.676, 0.615, -1.9); h.renderOrder = 40; h.visible = false; h.frustumCulled = false; this.root.add(h); return h; });
    this.roof = 1; this.setRoof(1);
  }

  // t: 0 capota fechada, 1 guardada. Mesma ordem do carro: vidros descem, tampa abre, painéis giram 180°, tampa fecha.
  setRoof(t) {
    this.roof = t; const p = this.part;
    const lid = seg(t, 0.1, 0.42) * (1 - seg(t, 0.72, 1));
    p.tonneau.rotation.x = lid * 0.98; p.tonneau.position.set(0, 0.985 + lid * 0.05, 1.4 + lid * 0.12);
    const pose = (g, c0, c1, H, k) => { const a = k * Math.PI; g.rotation.x = a; g.position.set(0, mix(c0.y, c1.y, k) + H * Math.sin(a), mix(c0.z, c1.z, (1 - Math.cos(a)) / 2)); };
    pose(p.roofR, V(0, 1.205, 0.405), V(0, 0.842, 0.925), 0.17, seg(t, 0.24, 0.72));
    pose(p.roofF, V(0, 1.236, 0.02), V(0, 0.905, 0.93), 0.36, seg(t, 0.27, 0.78));
    const w = seg(t, 0, 0.16); p.winL.position.set(-0.03 * w, -0.4 * w, 0.02 * w); p.winR.position.set(0.03 * w, -0.4 * w, 0.02 * w); p.pane.position.y = -0.2 * w;
    p.winL.visible = p.winR.visible = p.pane.visible = w < 0.995;
    const stowed = t > 0.985; p.roofF.visible = p.roofR.visible = !stowed;
    p.caps.position.y = -0.12 * (1 - seg(t, 0.26, 0.42));
    this.nodes.seal.visible = t > 0.96; p.latch.visible = t > 0.3;
    this.cabinLight = mix(0.42, 1, seg(t, 0.2, 0.6));
  }

  // o halo só aparece quando o farol olha para a câmera
  halo(k, camera) { for (const h of this.halos) { TMP.copy(camera.position).sub(h.getWorldPosition(TMP2)).normalize(); const f = Math.max(0, -TMP.z * 0.96 + Math.sign(h.position.x) * TMP.x * 0.28); const a = k * f * f; h.visible = a > 0.01; h.material.uniforms.k.value = a; h.material.uniforms.size.value = 0.55 + a * 0.45; } }

  spin(angle) { for (const w of this.wheels) w.rot.rotation.x = -angle * w.dir; }
}
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3();
