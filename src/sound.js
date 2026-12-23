// V8 de virabrequim plano sintetizado na hora: cada explosão é um pulso que passa por dois
// escapamentos (um por bancada). Frequência de queima = rpm / 60 × 4. As duas bancadas se misturam mais
// conforme o giro sobe: na lenta dá para ouvir cada lado, a 9.000 rpm sobra uma nota só.
const WORKLET = /* js */ `
class FlatV8 extends AudioWorkletProcessor {
  static get parameterDescriptors(){ return [{name:'rpm',defaultValue:0,minValue:0,maxValue:12000},{name:'load',defaultValue:0,minValue:0,maxValue:1}]; }
  constructor(){ super(); const sr=sampleRate; this.ph=0; this.k=0; this.r=0; this.l=0;
    this.amp=[1,.9,1.06,.95,.98,1.08,.92,1.02]; this.t=[1,1]; this.a=[0,0];
    this.D=[Math.round(sr*.00545),Math.round(sr*.00602)]; this.buf=[new Float32Array(4096),new Float32Array(4096)]; this.w=0; this.lp=[0,0];
    this.hp=0; this.hx=0; this.f1=0; this.f2=0; this.n1=0; this.n2=0; this.pop=0; this.popT=0; this.seed=1; this.b=[0,0,0,0]; }
  rnd(){ this.seed=(this.seed*16807)%2147483647; return this.seed/1073741823.5-1; }
  process(_,[out],P){ const L=out[0],R=out[1]||out[0],sr=sampleRate; const rA=P.rpm,lA=P.load;
    for(let i=0;i<L.length;i++){
      const rpm=rA.length>1?rA[i]:rA[0], load=lA.length>1?lA[i]:lA[0]; this.r+=(rpm-this.r)*.002; this.l+=(load-this.l)*.0015; const r=this.r, ld=this.l, x=Math.min(1,r/9000);
      const f=r/60*4; this.ph+=f/sr; if(this.ph>=1){ this.ph-=1; this.k=(this.k+1)&7; const b=this.k&1; this.t[b]=0; this.a[b]=this.amp[this.k]*(.42+.58*ld)*(1+this.rnd()*.07*(1.2-x)); if(ld<.12&&r>3300&&this.rnd()>.955){this.pop=1;this.popT=0;} }
      const y=[0,0]; for(let b=0;b<2;b++){ const t=this.t[b]; this.t[b]+=1/sr; const tau=.0016-.0009*x; const e=Math.exp(-t/tau)*(1-Math.exp(-t/.00011)); const pulse=this.a[b]*(e*1.5-Math.exp(-t/(tau*2.6))*.42*(1-Math.exp(-t/.0005)));
        const d=this.buf[b][(this.w-this.D[b])&4095]; this.lp[b]+=(d-this.lp[b])*(.28+.34*x); const v=pulse-this.lp[b]*(.62-.12*x); this.buf[b][this.w]=v; y[b]=v; }
      this.w=(this.w+1)&4095;
      const nz=this.rnd(); this.n1+=(nz-this.n1)*.34; this.n2+=(this.n1-this.n2)*.05; const air=(this.n1-this.n2)*(.02+.3*ld*x*x)*(.45+.55*Math.exp(-this.ph*3.));
      let pp=0; if(this.pop>0){ this.popT+=1/sr; this.pop*=.99955; pp=(this.n1*1.6)*this.pop*Math.exp(-this.popT*26.); if(this.popT>.16)this.pop=0; }
      const st=.32+.42*x; let sL=y[0]+y[1]*st+air+pp, sR=y[1]+y[0]*st+air*.9+pp; const m=(sL+sR)*.5;
      const c=Math.min(.9,.10+.42*x+.24*ld); this.b[0]+=(sL-this.b[0])*c; this.b[1]+=(this.b[0]-this.b[1])*c; this.b[2]+=(sR-this.b[2])*c; this.b[3]+=(this.b[2]-this.b[3])*c;
      const g=(1.1+1.5*ld)*(1.05-.25*x); const on=Math.min(1,r/600); L[i]=Math.tanh(this.b[1]*g)*.62*on; R[i]=Math.tanh(this.b[3]*g)*.62*on; }
    return true; }
}
registerProcessor('flat-v8',FlatV8);`;

export async function buildEngine(ctx) {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
  const node = new AudioWorkletNode(ctx, 'flat-v8', { numberOfInputs: 0, outputChannelCount: [2] });
  const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 55, Q: 0.6 }), body = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 240, Q: 0.9, gain: 5 }), bite = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1500, Q: 0.8, gain: 4 }), air = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 6500, gain: -7 });
  const len = Math.floor(ctx.sampleRate * 1.3), ir = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: ctx.sampleRate });
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.3 * (t / 1.3)); d[i] = lp * Math.exp(-t * 4.4) * (t < 0.012 ? t / 0.012 : 1); } }
  const verb = new ConvolverNode(ctx, { buffer: ir }), wet = new GainNode(ctx, { gain: 0.2 }), dry = new GainNode(ctx, { gain: 0.85 }), out = new GainNode(ctx, { gain: 0 }), pan = new StereoPannerNode(ctx), comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4, attack: 0.004, release: 0.18 });
  node.connect(hp).connect(body).connect(bite).connect(air); air.connect(dry).connect(comp); air.connect(verb).connect(wet).connect(comp); comp.connect(pan).connect(out).connect(ctx.destination);
  return { node, out, pan, rpm: node.parameters.get('rpm'), load: node.parameters.get('load') };
}

export class Engine {
  constructor() { this.on = false; this.ready = null; this.vol = 0; }
  async start() {
    if (!this.ready) this.ready = (async () => { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const ctx = (this.ctx = new C({ latencyHint: 'interactive' })); if (!ctx.audioWorklet) return null; return (this.g = await buildEngine(ctx)); })().catch(() => null);
    const g = await this.ready; if (g && this.ctx.state !== 'running') await this.ctx.resume(); this.on = !!g; return this.on;
  }
  stop() { this.on = false; }
  update(rpm, load, level, pan = 0) {
    if (!this.g) return; const t = this.ctx.currentTime, v = this.on ? level : 0;
    this.g.rpm.setTargetAtTime(rpm, t, 0.02); this.g.load.setTargetAtTime(load, t, 0.03); this.g.pan.pan.setTargetAtTime(pan, t, 0.05); this.g.out.gain.setTargetAtTime(v * 0.55, t, v > this.vol ? 0.05 : 0.14); this.vol = v;
    if (!v && this.ctx.state === 'running') { this.idle = (this.idle || 0) + 1; if (this.idle > 180) this.ctx.suspend(); } else { this.idle = 0; if (v && this.ctx.state === 'suspended') this.ctx.resume(); }
  }
}
