// Everything beyond the current star system: stars, Milky Way, galaxies, nebulae, black holes.
import * as THREE from 'three';
import { TONE, LOGZ } from './shaders.js';
import { detail, rng, seedOf, tempRGB } from './bodies.js';
import { dirRD, D } from './solar.js';
const V3 = THREE.Vector3, ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FAR = 'gl_Position.z=gl_Position.w*.9999995;';
// equatorial -> galactic (x toward the galactic centre)
export const EQ2GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.44482963, .7469822445], [-.867666149, -.1980763734, .4559837762]];
export const toGal = p => EQ2GAL.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
export const fromGal = g => [0, 1, 2].map(i => EQ2GAL[0][i] * g[0] + EQ2GAL[1][i] * g[1] + EQ2GAL[2][i] * g[2]);
export const SUN_GC = 8178, GC = fromGal([SUN_GC, 0, -20]);

export class Stars {
  constructor(cap) {
    this.cap = cap; this.g = new THREE.BufferGeometry(); this.buf = new THREE.InterleavedBuffer(new Float32Array(cap * 5), 5); this.buf.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.buf, 3, 0)); this.g.setAttribute('mc', new THREE.InterleavedBufferAttribute(this.buf, 2, 3)); this.g.setDrawRange(0, 0);
    this.u = { off: { value: new V3() }, px: { value: 1 }, lim: { value: 7 }, skip: { value: 0 }, gain: { value: 1 } };
    this.mesh = new THREE.Points(this.g, new THREE.ShaderMaterial({
      ...ADD, uniforms: this.u, vertexShader: `attribute vec2 mc;uniform vec3 off;uniform float px,lim,skip,gain;varying vec3 vC;varying float vS;
void main(){vec3 p=position-off;float d=length(p);float m=mc.x+5.*log2(max(d,1e-9)/10.)*.30103;
 float t=mc.y;vec3 c=t<0.?vec3(.55,.70,1.):t<.4?mix(vec3(.55,.70,1.),vec3(1.,.97,.93),t/.4):t<.9?mix(vec3(1.,.97,.93),vec3(1.,.78,.52),(t-.4)/.5):mix(vec3(1.,.78,.52),vec3(1.,.48,.24),min((t-.9)/.9,1.));
 float f=pow(10.,-.4*(m-lim));float b=pow(f,.46)*.085;float s=clamp(1.5+pow(max(f,0.),.24)*.62,1.8,46.);vS=s;vC=c*min(b,1.5)*gain;
 if(d<skip||f<.6)gl_Position=vec4(2.,2.,2.,1.);else{vec3 v=mat3(viewMatrix)*normalize(p);gl_Position=projectionMatrix*vec4(v*100.,1.);${FAR}}gl_PointSize=s*px;}`,
      fragmentShader: `precision highp float;varying vec3 vC;varying float vS;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float core=smoothstep(min(1.,2.6/vS),0.,r),halo=pow(1.-r,3.5)*.38;gl_FragColor=vec4(vC*(core*1.5+halo)+vec3(core*core)*min(vC.r+vC.b,1.)*.4,1.);}`
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -4; this.ref = [0, 0, 0]; this.n = 0; this.idx = new Uint32Array(0);
  }
  set(m) { this.buf.array.set(m.out.subarray(0, m.n * 5)); this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, m.n * 5); this.buf.needsUpdate = true; this.g.setDrawRange(0, m.n); this.ref = m.p; this.n = m.n; this.idx = m.idx; this.u.lim.value = m.lim; }
  cam(p) { this.u.off.value.set(p[0] - this.ref[0], p[1] - this.ref[1], p[2] - this.ref[2]); }
  pick(dir, maxAng) { // brightest star near a direction
    const a = this.buf.array, o = this.u.off.value, c0 = Math.cos(maxAng); let best = -1, bs = 1e9;
    for (let i = 0, k = 0; i < this.n; i++, k += 5) { const x = a[k] - o.x, y = a[k + 1] - o.y, z = a[k + 2] - o.z, d = Math.sqrt(x * x + y * y + z * z), c = (x * dir.x + y * dir.y + z * dir.z) / d; if (c < c0 || d < this.u.skip.value) continue; const s = a[k + 3] + 5 * Math.log10(d / 10) + Math.acos(Math.min(1, c)) / maxAng * 5; if (s < bs) { bs = s; best = i; } }
    if (best < 0) return null; const k = best * 5; return { i: this.idx[best], p: [a[k] + this.ref[0], a[k + 1] + this.ref[1], a[k + 2] + this.ref[2]], am: a[k + 3], ci: a[k + 4], score: bs };
  }
}

const GAL_GLSL = /*glsl*/`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float arms(vec2 p){float r=length(p)+1e-3,a=atan(p.y,p.x),k=log(r/3.)/.2272-a+.9;float s=.5+.5*cos(2.*k);float s2=.5+.5*cos(4.*k+1.);return pow(s,2.2)*.85+pow(s2,3.)*.4;}
`;
const armsJS = (x, y) => { const r = Math.hypot(x, y) + 1e-3, k = Math.log(r / 3) / .2272 - Math.atan2(y, x) + .9; return (.5 + .5 * Math.cos(2 * k)) ** 2.2 * .85 + (.5 + .5 * Math.cos(4 * k + 1)) ** 3 * .4; };
export class MilkyWay { // glow ray-marched into a cube map whenever you have moved far enough to notice
  constructor(size, steps) {
    this.rt = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter })); this.cur = 0; this.face = 6; this.last = null; this.size = size;
    this.u = { o: { value: new V3() }, X: { value: new V3() }, Y: { value: new V3() }, Z: { value: new V3() }, gal: { value: new THREE.Matrix3().set(...EQ2GAL.flat()) } };
    this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: this.u, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;varying vec2 v;uniform vec3 o,X,Y,Z;uniform mat3 gal;${GAL_GLSL}
void main(){vec3 d=normalize(gal*(Z+X*v.x+Y*v.y));float b=dot(o,d),q=b*b-dot(o,o)+324.;vec3 c=vec3(0.);if(q>0.){q=sqrt(q);float t0=max(0.,-b-q),t1=-b+q;
 float tz=abs(d.z)>1e-4?-o.z/d.z:t1;vec3 T=vec3(1.);float prev=t0;bool ins=t0<=0.;
 for(int i=0;i<${steps};i++){float f=(float(i)+1.)/${steps}.;float t=ins?t1*pow(f,2.1):mix(t0,t1,f);if(!ins){float k=clamp(tz,t0,t1),s=f*2.-1.;t=s<0.?mix(k,t0,pow(-s,2.4)):mix(k,t1,pow(s,2.4));}
  float dt=t-prev;vec3 p=o+d*(prev+dt*.5);prev=t;float r=length(p.xy);if(r>17.)continue;float az=abs(p.z);float ar=arms(p.xy);
  float n=vn(p*vec3(1.3,1.3,5.))*.6+vn(p*vec3(3.7,3.7,13.)+7.)*.4;float n2=vn(p*vec3(9.,9.,26.));
  float disc=exp(-r/3.1)*exp(-az/(.24+.006*r*r*.3))*(.35+1.5*ar*smoothstep(1.5,4.,r))*(.4+1.2*n);
  float ca=.891,sa=.454;vec2 w=vec2(p.x*ca+p.y*sa,-p.x*sa+p.y*ca);float bar=exp(-length(vec3(w.x/2.1,w.y/.75,p.z/.55))*1.9)*1.5;
  float dust=exp(-az/.085)*exp(-r/6.5)*(.25+1.5*ar)*smoothstep(.34,.72,n*.55+n2*.45)*smoothstep(1.,3.5,r)*2.6;
  vec3 e=(vec3(1.,.93,.86)*disc*1.7+vec3(.55,.72,1.)*disc*ar*1.3+vec3(1.,.74,.46)*bar*3.2+vec3(1.,.32,.38)*pow(max(n2-.62,0.)*2.6,2.)*ar*disc*5.);
  T*=exp(-vec3(.75,1.05,1.5)*dust*dt);c+=T*e*dt;}}
 gl_FragColor=vec4(c*.055/(1.+dot(c,vec3(.02))),1.);}` })));
    this.mu = { t: { value: this.rt[0].texture }, t2: { value: this.rt[1].texture }, k: { value: 0 }, g: { value: 1 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ ...ADD, side: THREE.BackSide, uniforms: this.mu, vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.);${FAR}}`, fragmentShader: `precision highp float;varying vec3 v;uniform samplerCube t,t2;uniform float k,g;void main(){vec3 c=mix(textureCube(t,vec3(-v.x,v.y,v.z)).rgb,textureCube(t2,vec3(-v.x,v.y,v.z)).rgb,k);c=1.-exp(-c*g);gl_FragColor=vec4(pow(c,vec3(.72)),1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  update(r, pc, force) {
    const g = toGal(pc), o = [(g[0] - SUN_GC) / 1000, g[1] / 1000, (g[2] + 20) / 1000]; this.gp = o; const R = Math.hypot(...o);
    if (this.face >= 6) { if (this.k > 0) this.k = Math.max(0, this.k - .08); const L = this.last, mv = L ? Math.hypot(o[0] - L[0], o[1] - L[1], o[2] - L[2]) : 1e9; if (!force && mv < Math.max(.02 + Math.abs(o[2]) * .04, (R - 16) * .02)) { this.mu.k.value = this.cur ? 1 - (this.k || 0) : (this.k || 0); return; } this.face = 0; this.last = o; this.k = 0; this.u.o.value.set(...o); this.mu.k.value = this.cur; }
    const F = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
    const n = force ? 6 : 1, tgt = 1 - this.cur, xr = r.xr.enabled, old = r.getRenderTarget(); r.xr.enabled = false;
    for (let i = 0; i < n && this.face < 6; i++) { const [X, Y, Z] = F[this.face]; this.u.X.value.set(...X); this.u.Y.value.set(...Y); this.u.Z.value.set(...Z); r.setRenderTarget(this.rt[tgt], this.face); r.render(this.sc, this.cam); this.face++; }
    r.setRenderTarget(old); r.xr.enabled = xr; if (this.face >= 6) { this.cur = tgt; this.k = force ? 0 : 1; this.mu.k.value = this.cur ? 1 - this.k : this.k; }
  }
}
// The cube map above is sampled with x flipped because that is how three.js stores rendered cube faces.

export class Cloud { // a galaxy made of particles, for when you are close enough to fly into it
  constructor() { this.u = { off: { value: new V3() }, px: { value: 1 }, sc: { value: 1 }, a: { value: 1 } }; this.mesh = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: `attribute vec4 cs;uniform vec3 off;uniform float px,sc,a;varying vec3 vC;void main(){vec3 p=position-off;float d=length(p);vec3 v=mat3(viewMatrix)*(p/d);gl_Position=projectionMatrix*vec4(v*100.,1.);${FAR}float s=cs.w*sc/d;float k=clamp(s,1.6,34.);gl_PointSize=k*px;vC=cs.rgb*a*min(1.,s/k*1.4+.12)*smoothstep(0.,.02,d);}`, fragmentShader: `precision highp float;varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float f=1.-r;gl_FragColor=vec4(vC*f*f,1.);}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -8; this.mesh.visible = false; }
  // units: 1 = galaxy radius. n = disc normal
  build(key, type, normal, count, mw) {
    if (this.key === key) return; this.key = key; const r = rng(seedOf(key)), P = new Float32Array(count * 3), C = new Float32Array(count * 4), gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
    const N = new V3(...normal).normalize(), X = new V3(N.y, -N.x, 0); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); const Y = new V3().crossVectors(N, X), v = new V3();
    const ell = type.startsWith('E'), irr = type === 'Irr', s0 = type === 'S0', bar = type.startsWith('SB'), t = type.slice(-1), pitch = { a: .16, b: .24, c: .34 }[t] || .25, bulge = ell ? 1 : irr ? 0 : { a: .4, b: .25, c: .13 }[t] || .45, ph = r() * 6.28, ab = ell ? 1 - (+type[1]) / 10 : 1;
    for (let i = 0; i < count; i++) {
      let x, y, z, c, s = .012 + r() ** 6 * .05;
      if (r() < bulge) { const q = ell ? .02 + .6 * (r() ** 2.4) : .16 * r() ** 1.3, a = gs(), b = gs(), d = gs(), l = q / Math.hypot(a, b, d) * (1 + r() * .4); x = a * l; y = b * l * (bar ? .45 : ab); z = d * l * (ell ? ab : .7); c = [1, .78 + r() * .1, .5 + r() * .15]; if (bar) { x *= 1.7; const w = Math.cos(ph), k = Math.sin(ph), X0 = x; x = X0 * w - y * k; y = X0 * k + y * w; } }
      else { const q = irr ? .7 * Math.sqrt(r()) : Math.min(1.1, -.27 * Math.log(1 - r() * .98)); let a = r() * 6.2832; if (!s0 && !irr) { const arm = Math.floor(r() * 2) * Math.PI, w = r() < .72 ? gs() * .26 : gs() * 1.3; a = ph + arm + Math.log(Math.max(q, .03) / .1) / pitch + w; if (Math.abs(w) < .22 && r() < .3) s *= 1.7; c = Math.abs(w) < .3 ? (r() < .07 ? [1, .3, .42] : [.55, .72, 1]) : [1, .88, .74]; } else c = irr ? [.7, .82, 1] : [1, .85, .64]; x = q * Math.cos(a); y = q * Math.sin(a); z = gs() * (irr ? .12 : .012); if (irr) { x += .12 * Math.sin(y * 7 + ph); y += .1 * Math.cos(x * 9); } }
      if (mw) { let q, a, w = r(); if (w < .2) { q = 2.2 * r() ** 1.2; a = -.47 + Math.PI * (r() < .5) + gs() * .28; x = q * Math.cos(a) + gs() * .3; y = q * Math.sin(a) + gs() * .3; z = gs() * .3; c = [1, .78, .52]; } else { let k = 0; do { q = Math.min(17, -3.4 * Math.log(1 - r() * .995)); a = r() * 6.2832; x = q * Math.cos(a); y = q * Math.sin(a); } while (++k < 9 && r() > armsJS(x, y) * .85 + .1); z = gs() * .13; c = r() < .05 && q > 3 ? [1, .3, .42] : q > 3 && r() < .6 ? [.6, .75, 1] : [1, .88, .74]; } const e = fromGal([x / 17, y / 17, z / 17]); P.set(e, i * 3); }
      else { v.copy(X).multiplyScalar(x).addScaledVector(Y, y).addScaledVector(N, z); P.set([v.x, v.y, v.z], i * 3); }
      const qr = Math.hypot(x, y, z) / (mw ? 17 : 1), b = (mw ? 1 : .6) * (.07 + .2 * r() ** 2) * Math.min(1, .045 + (qr * 2.1) ** 1.5); C.set([c[0] * b, c[1] * b, c[2] * b, s], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('cs', new THREE.BufferAttribute(C, 4)); this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
}

export const GTYPES = ['E0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'S0', 'Sa', 'Sb', 'Sc', 'SBa', 'SBb', 'SBc', 'Irr'];
export class Galaxies {
  constructor(buf) {
    const v = new DataView(buf), n = this.n = v.getUint32(4, true); this.named = v.getUint32(8, true); this.p = new Float32Array(n * 3); this.r = new Float32Array(n); this.m = new Float32Array(n); this.t = new Uint8Array(n); this.nn = new Float32Array(n * 3);
    for (let i = 0, o = 12; i < n; i++, o += 24) { for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = v.getFloat32(o + k * 4, true); this.nn[i * 3 + k] = v.getInt8(o + 12 + k) / 127; } this.t[i] = v.getUint8(o + 15); this.r[i] = v.getFloat32(o + 16, true); this.m[i] = v.getFloat32(o + 20, true); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const pk = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pk[i] = this.p[i] / 1e6; g.setAttribute('ip', new THREE.InstancedBufferAttribute(pk, 3)); g.setAttribute('inn', new THREE.InstancedBufferAttribute(this.nn, 3));
    const e = new Float32Array(n * 4); for (let i = 0; i < n; i++) e.set([this.r[i] / 1e6, this.t[i], this.m[i], (i * .61803) % 1], i * 4); g.setAttribute('ie', new THREE.InstancedBufferAttribute(e, 4)); g.instanceCount = n;
    this.u = { off: { value: new V3() }, pix: { value: .001 }, gain: { value: 1 }, hide: { value: -1 }, det: { value: detail } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...ADD, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec3 ip,inn;attribute vec4 ie;uniform vec3 off;uniform float pix,gain,hide;varying vec2 q;varying float vT,vB,vS,vF;
void main(){vec3 p=ip-off;float d=length(p),R=ie.x*1.25,mn=d*pix*1.6;vT=ie.y;vS=ie.w;q=position.xy;vec3 n=normalize(inn+1e-4);vec3 f=p/d;bool face=vT<7.||vT>13.5||R<mn*2.;vec3 a=normalize(cross(face?f:n,abs((face?f:n).z)<.95?vec3(0.,0.,1.):vec3(1.,0.,0.))),b=cross(face?f:n,a);
 vF=face&&vT>6.5?0.:1.;float app=ie.z+5.*log2(d*1e5)*.30103;float s=max(R,mn);vB=gain*pow(10.,-.4*(app-11.5)*.42)*.6;vB=min(vB*clamp(1.-(s/R-1.)*.0,.2,1.),1.1);vB=max(vB,gain*.05*smoothstep(900.,20.,d));if(R>mn*3.)vB=max(vB,.55*gain);
 vec3 w=p+(a*position.x+b*position.y)*s;if(abs(float(gl_InstanceID)-hide)<.5||vB<.012)gl_Position=vec4(2.,2.,2.,1.);else{gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w/d)*100.,1.);${FAR}}}`,
      fragmentShader: `precision highp float;varying vec2 q;varying float vT,vB,vS,vF;uniform sampler2D det;void main(){float r=length(q);if(r>1.)discard;vec3 c;float e=pow(1.-r,2.);
 if(vT<7.||vF<.5){vec2 z=q;z.y/=1.-min(vT,6.)*.09;r=min(length(z),1.);c=vec3(1.,.82,.6)*(exp(-r*6.)*1.3+.0)*e;if(vF<.5)c=vec3(.95,.88,.82)*exp(-r*4.)*e*1.2;}
 else if(vT>13.5){float n=texture2D(det,q*.3+vS).r;c=vec3(.7,.83,1.)*smoothstep(.35,.8,n)*e*1.3;}
 else{float w=vT<7.5?0.:1.;float t=mod(vT-8.,3.);float pt=t<.5?.17:t<1.5?.25:.36;float a=atan(q.y,q.x)+vS*6.28;float k=log(max(r,.02)/.1)/pt-a;float s=pow(.5+.5*cos(2.*k),1.6);float n=texture2D(det,q*.55+vS).r;float dk=smoothstep(.62,.4,n);
  float bl=vT<7.5?.09:t<.5?.085:t<1.5?.06:.04;c=vec3(1.,.8,.55)*exp(-r*r/(bl*.25))*1.3+mix(vec3(1.,.87,.72),vec3(.55,.73,1.),smoothstep(.1,.5,r)*w)*exp(-r*3.4)*mix(.6,(.12+1.25*s)*(1.-.55*dk),w*smoothstep(.06,.2,r))*(.6+.8*n);
  if(vT>10.5){vec2 b=vec2(cos(vS*6.28),-sin(vS*6.28));vec2 z=vec2(dot(q,b),dot(q,vec2(-b.y,b.x)));c+=vec3(1.,.8,.55)*exp(-(z.x*z.x*22.+z.y*z.y*420.))*.7;}c*=e*1.6;}
 gl_FragColor=vec4(c*vB*1.5,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -7;
  }
  scan(pc) { let b = -1, bd = 1e30; const { p, r } = this; for (let i = 0, k = 0; i < this.n; i++, k += 3) { const d = Math.hypot(p[k] - pc[0], p[k + 1] - pc[1], p[k + 2] - pc[2]) / r[i]; if (d < bd) { bd = d; b = i; } } return { i: b, d: bd * r[b] }; }
  pick(pc, dir, ang) { let b = -1, bs = 1e9; const { p } = this, c0 = Math.cos(ang); for (let i = 0, k = 0; i < this.n; i++, k += 3) { const x = p[k] - pc[0], y = p[k + 1] - pc[1], z = p[k + 2] - pc[2], d = Math.hypot(x, y, z), c = (x * dir.x + y * dir.y + z * dir.z) / d; if (c < c0) continue; const s = this.m[i] + 5 * Math.log10(d / 10) + Math.acos(Math.min(1, c)) / ang * 4 + (i < this.named ? 0 : 1.5); if (s < bs) { bs = s; b = i; } } return b < 0 ? null : { i: b, score: bs }; }
}

// name, RA, Dec, distance pc, radius pc, colours, shape, note
export const NEBULAE = [
  ['Orion Nebula (M 42)', 83.822, -5.391, 412, 3.7, [0xff5a7a, 0x7fb8ff, 0xffb08a], 'cloud', 'The nearest large star factory. About 700 stars are forming inside.'],
  ['Horsehead and Flame', 85.25, -2.3, 400, 4, [0xff3b5c, 0xff9a5a], 'cloud', 'Glowing hydrogen behind a pillar of cold dust.'],
  ['Carina Nebula', 161.265, -59.684, 2600, 35, [0xff6a5a, 0xffc27a, 0x79b8ff], 'cloud', 'Home of Eta Carinae, a star near the limit of how massive stars can be.'],
  ['Eagle Nebula (M 16)', 274.7, -13.807, 1740, 11, [0xff7a4a, 0x68d0b0, 0xffd08a], 'cloud', 'Site of the Pillars of Creation.'],
  ['Lagoon Nebula (M 8)', 270.904, -24.387, 1250, 17, [0xff5a78, 0xffa0a8], 'cloud', 'Visible to the naked eye from a dark site.'],
  ['Trifid Nebula (M 20)', 270.6, -23.03, 1680, 6, [0xff4f74, 0x6fa8ff], 'cloud', 'Red glowing gas beside blue reflected starlight.'],
  ['Omega Nebula (M 17)', 275.196, -16.172, 1700, 7, [0xff6a6a, 0xffc090], 'cloud', 'One of the most massive star-forming regions nearby.'],
  ['Rosette Nebula', 97.98, 4.94, 1600, 20, [0xff3f5f, 0xff8a7a], 'shell', 'Young stars have blown a hole in the middle.'],
  ['North America Nebula', 314.75, 44.37, 795, 15, [0xff4a5a, 0xff9a70], 'cloud', 'Ten times the width of the full Moon in our sky.'],
  ['Tarantula Nebula', 84.676, -69.101, 49970, 100, [0xff5f7f, 0x7fd0ff, 0xffc0a0], 'cloud', 'In the Large Magellanic Cloud. If it were as close as Orion it would cast shadows.'],
  ['Crab Nebula (M 1)', 83.633, 22.014, 2000, 1.7, [0xff7a3a, 0x6fb0ff, 0xb8ff9a], 'fil', 'Debris of a star seen to explode in the year 1054.'],
  ['Veil Nebula', 312.75, 30.7, 735, 18, [0xff4a4a, 0x4fc8d8], 'fil', 'A supernova shell 10,000 to 20,000 years old.'],
  ['Cassiopeia A', 350.866, 58.812, 3400, 1.7, [0xff8a4a, 0x7ad0ff, 0xff4a6a], 'fil', 'What is left of a star that exploded about 340 years ago.'],
  ['Ring Nebula (M 57)', 283.396, 33.029, 790, .4, [0xff5a3a, 0x5ad8c8, 0x5a8aff], 'ring', 'The Sun may end like this in about 7 billion years.'],
  ['Helix Nebula', 337.411, -20.837, 200, .45, [0xff5a3a, 0x5ac8d8], 'ring', 'One of the closest dying Sun-like stars.'],
  ['Dumbbell Nebula (M 27)', 299.902, 22.721, 389, .44, [0xff5a4a, 0x6ae0b8], 'shell', 'First planetary nebula ever found, in 1764.'],
  ["Cat's Eye Nebula", 269.639, 66.633, 1000, .1, [0xff6a5a, 0x5ae0c0], 'shell', 'Eleven nested shells, shed about every 1,500 years.'],
  ['Pleiades (M 45)', 56.601, 24.114, 136, 4, [0x4f86ff, 0x86b4ff], 'cloud', 'Blue starlight reflecting off passing dust.'],
];
export class Nebula {
  constructor(d) {
    const [n, ra, de, ds, R, cols, shape, txt] = d; Object.assign(this, { n, R, txt, pc: dirRD(ra, de).map(v => v * ds) }); const r = rng(seedOf(n)), N = shape === 'fil' ? 420 : 300, P = [], C = [], c0 = cols.map(h => new THREE.Color(h)), gs = () => (r() + r() + r() - 1.5) * 1.1;
    const lobes = Array.from({ length: 7 }, () => [gs() * .55, gs() * .55, gs() * .55, .2 + r() * .3]);
    for (let i = 0; i < N; i++) { let p, s = .16 + r() * .22; if (shape === 'cloud') { const l = lobes[i % 7]; p = [0, 1, 2].map(k => l[k] + gs() * l[3]); } else { let a = [gs(), gs(), gs()], l = Math.hypot(...a) || 1, q = shape === 'fil' ? .55 + r() * .45 : .62 + r() * .3; p = a.map(v => v / l * q); if (shape === 'ring') { p[2] *= .45; const w = Math.hypot(p[0], p[1]) || 1; p[0] *= .8 / w; p[1] *= .8 / w; p[0] += gs() * .12; p[1] += gs() * .12; } if (shape === 'fil') s = .05 + r() * .09; }
      const rr = Math.hypot(...p), c = c0[shape === 'cloud' ? i % c0.length : Math.min(c0.length - 1, Math.floor((1 - rr) * 2.4 + r() * .9))] || c0[0], b = .05 + r() * .11; P.push(...p); C.push(c.r * b, c.g * b, c.b * b, s); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('cs', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('sd', new THREE.Float32BufferAttribute(Float32Array.from({ length: N }, () => r()), 1));
    this.u = { off: { value: new V3() }, px: { value: 1 }, sc: { value: 1 }, det: { value: detail }, a: { value: 1 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: `attribute vec4 cs;attribute float sd;uniform vec3 off;uniform float px,sc,a;varying vec3 vC;varying float vS;void main(){vec3 p=position-off;float d=max(length(p),1e-4);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p/d)*100.,1.);${FAR}float s=cs.w*sc/d,k=clamp(s,1.5,420.);gl_PointSize=k*px;vS=sd;vC=cs.rgb*a*min(1.,s/k+.06)*smoothstep(.03,.35,d)*min(1.,sc/d*.02+.1);}`, fragmentShader: `precision highp float;varying vec3 vC;varying float vS;uniform sampler2D det;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float n=texture2D(det,q*.35+vec2(vS,vS*7.3)).r,n2=texture2D(det,q*.9+vS*3.).r;float f=(1.-r)*(1.-r)*smoothstep(.28,.75,n*.7+n2*.3);gl_FragColor=vec4(vC*f*2.4,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -6;
  }
}

export const HOLES = [
  { n: 'Sagittarius A*', ra: 266.4168, de: -29.0078, d: 8178, M: 4.297e6, disc: 1, txt: 'The black hole at the centre of our galaxy. 4.3 million Suns.' },
  { n: 'Cygnus X-1', ra: 299.5903, de: 35.2016, d: 2220, M: 21.2, disc: 1.3, txt: 'First object widely accepted as a black hole. It is eating its companion star.' },
  { n: 'Gaia BH1', ra: 262.1712, de: -.5811, d: 478, M: 9.62, disc: 0, txt: 'The closest black hole we know of. It is quiet, so you only see it by the light it bends.' },
  { n: 'M87*', ra: 187.7059, de: 12.3911, d: 16.4e6, M: 6.5e9, disc: 1, jet: 1, txt: 'First black hole ever photographed, in 2019. 6.5 billion Suns.' },
  { n: 'TON 618', ra: 187.1042, de: 31.4772, d: 3.18e9, M: 4e10, disc: 1.5, txt: 'A quasar and one of the most massive black holes known. Mass estimates vary widely.' },
];
export function holeMesh(h, sky, steps) {
  const u = { c: { value: new V3() }, sky: { value: sky }, det: { value: detail }, uD: { value: h.disc }, uT: { value: 0 }, N: { value: new V3(.25, .42, .87).normalize() }, k: { value: 0 }, sky2: { value: sky } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: true, vertexShader: `varying vec3 v;uniform vec3 c;void main(){vec4 w=modelMatrix*vec4(position,1.);v=mat3(modelMatrix)*position/length(modelMatrix[0].xyz)-c;gl_Position=projectionMatrix*viewMatrix*w;${LOGZ}}`,
    fragmentShader: `precision highp float;varying vec3 v;uniform vec3 c,N;uniform samplerCube sky,sky2;uniform float uD,uT,k;uniform sampler2D det;${TONE}
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 bg(vec3 d){vec3 q=vec3(-d.x,d.y,d.z);vec3 s=mix(textureCube(sky,q).rgb,textureCube(sky2,q).rgb,k);s=pow(1.-exp(-s),vec3(.72));vec3 g=d*140.,i=floor(g);float h=hs(i);if(h>.988){vec3 f=fract(g)-.5;s+=vec3(1.,.93,.85)*smoothstep(.35,.0,length(f))*(h-.988)*70.;}return s;}
void main(){vec3 d=normalize(v),p=c;float b=dot(p,d),q=b*b-dot(p,p)+900.;if(q<0.)discard;float t0=max(0.,-b-sqrt(q));p+=d*t0;vec3 o=d;vec3 hv=cross(p,d);float h2=dot(hv,hv),imp=sqrt(h2);vec3 col=vec3(0.);float a=0.;bool fell=false;float side=dot(p,N);
 for(int i=0;i<${steps};i++){float r=length(p);if(r<1.){fell=true;break;}if(r>31.&&dot(p,d)>0.)break;float dt=clamp(r*.13,.06,2.2);
  vec3 acc=-1.5*h2*p/(r*r*r*r*r);d+=acc*dt;vec3 pn=p+d*dt;float s2=dot(pn,N);
  if(uD>0.&&s2*side<0.&&a<.98){float f=side/(side-s2);vec3 x=mix(p,pn,f);float rr=length(x);if(rr>2.8&&rr<13.){vec3 tg=normalize(cross(N,x));float beta=sqrt(.5/max(rr-1.,.6));float dop=1./(1.+beta*dot(tg,normalize(d)));vec3 e1=normalize(cross(N,vec3(0.,0.,1.))),e2=cross(N,e1);float an=atan(dot(x,e2),dot(x,e1))-uT*2.4/pow(rr,1.5)*.35;
    float n=texture2D(det,vec2(rr*.11,an*.4775)).r*.6+texture2D(det,vec2(rr*.42,an*.955)).r*.4;float den=smoothstep(2.8,3.5,rr)*smoothstep(13.,6.,rr)*(.25+1.5*smoothstep(.3,.75,n));float T=pow(3.4/rr,.8);vec3 cc=mix(vec3(1.,.28,.06),vec3(1.,.86,.66),clamp(T*1.15-.15,0.,1.))*T*T*3.2*pow(dop,3.)*uD;float al=clamp(den,0.,1.)*.85;col+=(1.-a)*cc*al;a+=(1.-a)*al;}}
  side=s2;p=pn;}
 vec3 z=col;if(!fell)z=tone(col)+(1.-a)*bg(normalize(d));else z=tone(col);gl_FragColor=vec4(z,smoothstep(30.,24.,imp));}` }));
  m.frustumCulled = false; m.renderOrder = -2; m.u = u; return m;
}
