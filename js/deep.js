// Everything beyond the current star system: stars, Milky Way, galaxies, nebulae, black holes.
import * as THREE from 'three';
import { TONE, LOGZ } from './shaders.js';
import { detail, rng, seedOf, tempRGB } from './bodies.js';
import { dirRD, D } from './solar.js';
import { SKY } from './galaxy.js';
export { MilkyWay, EQ2GAL, toGal, fromGal, SUN_GC, GC, GTYPES } from './galaxy.js';
const V3 = THREE.Vector3, ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FAR = 'gl_Position.z=gl_Position.w*.9999995;';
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

export class Galaxies { // far galaxies: one small shaped picture each. Near ones are handed over to galaxy.js
  constructor(buf) {
    const v = new DataView(buf), n = this.n = v.getUint32(4, true); this.named = v.getUint32(8, true); this.p = new Float32Array(n * 3); this.r = new Float32Array(n); this.m = new Float32Array(n); this.t = new Uint8Array(n); this.nn = new Float32Array(n * 3); this.sb = new Float32Array(n);
    for (let i = 0, o = 12; i < n; i++, o += 24) { for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = v.getFloat32(o + k * 4, true); this.nn[i * 3 + k] = v.getInt8(o + 12 + k) / 127; } this.t[i] = v.getUint8(o + 15); this.r[i] = v.getFloat32(o + 16, true); this.m[i] = v.getFloat32(o + 20, true); this.sb[i] = this.m[i] + 5 * Math.log10(this.r[i] / 15000) + 21; }
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const pk = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pk[i] = this.p[i] / 1e6; g.setAttribute('ip', new THREE.InstancedBufferAttribute(pk, 3)); g.setAttribute('inn', new THREE.InstancedBufferAttribute(this.nn, 3));
    const e = new Float32Array(n * 4); for (let i = 0; i < n; i++) e.set([this.r[i] / 1e6, this.t[i], this.sb[i], (i * .61803) % 1], i * 4); g.setAttribute('ie', new THREE.InstancedBufferAttribute(e, 4)); g.instanceCount = n;
    // hide: up to three galaxies drawn as volumes instead. expo: eyes used to the dark between galaxies see fainter ones
    this.u = { off: { value: new V3() }, pix: { value: .001 }, gain: { value: 1 }, hide: { value: [0, 1, 2].map(() => new THREE.Vector2(-1, 0)) }, atl: { value: detail }, expo: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...ADD, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec3 ip,inn;attribute vec4 ie;uniform vec3 off;uniform float pix,gain,expo;uniform vec2 hide[3];varying vec2 q;varying vec4 vM;varying vec2 vA;varying vec4 vI,vC4;
void main(){vec3 p=ip-off;float d=length(p),R=ie.x*1.12,res=R/(d*pix),rpx=max(res,mix(2.1,5.,smoothstep(.07,.9,res))),t=ie.y,id=float(gl_InstanceID);
 float vB=pow(10.,-.168*(ie.z-.6))*1.35*pow(res/rpx,.62)*mix(expo,1.,smoothstep(3.,14.,res));vB=min(max(vB*(1.+.5*smoothstep(4.,16.,res))-mix(.24,.012,smoothstep(1.,2.5,expo)),0.),1.5)*gain;for(int i=0;i<3;i++)if(abs(id-hide[i].x)<.5)vB*=1.-hide[i].y;
 if(vB<.012){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec3 n=normalize(inn+1e-4),f=p/d;vec3 maj=normalize(cross(n,f)+vec3(1e-5,2e-5,0.)),mn=cross(f,maj),e2=cross(n,maj);float c=dot(n,f),ac=abs(c);
 float v=t<8.5?mod(id,2.):t<9.5?2.+mod(id,3.):t<10.5?5.+mod(id,3.):t<11.5?8.:t<12.5?9.+mod(id,2.):t<13.5?11.+mod(id,2.):13.+mod(id,3.);vA=vec2(mod(v,4.),floor(v/4.))*.25;
 float mh=t<6.5?1.-t*.08:max(ac,.46);q=vec2(position.x,position.y*mh);float cs=(c<0.?-1.:1.)*max(ac,.11);
 vec3 X=length(n.xy)<1e-3?vec3(1.,0.,0.):normalize(vec3(n.y,-n.x,0.)),Y=cross(n,X);vM=vec4(dot(maj,X),dot(e2,X)/cs,dot(maj,Y),dot(e2,Y)/cs);
 vI=vec4(t,vB,smoothstep(.34,.10,ac),sqrt(1.-ac*ac));vC4=vec4(t>13.5?vec3(.66,.8,1.):t>9.5&&t<10.5||t>12.5?vec3(.74,.84,1.):mix(vec3(1.,.72,.42),vec3(1.,.84,.62),fract(ie.w*7.)),smoothstep(3.6,2.,rpx));
 vec3 w=p+(maj*q.x+mn*q.y)*d*pix*rpx;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w/d)*100.,1.);${FAR}}`,
      fragmentShader: `precision highp float;varying vec2 q;varying vec4 vM,vI,vC4;varying vec2 vA;uniform sampler2D atl;
void main(){float t=vI.x;vec3 c,vC=vC4.rgb;vec2 dq=vec2(dot(vM.xy,q),dot(vM.zw,q));float rr=dot(dq,dq);vec2 uv=clamp(dq*.5+.5,.002,.998)*.25+vA;vec3 tx=texture2D(atl,uv).rgb;
 if(t<6.5){float k=1.-t*.095,r2=q.x*q.x+q.y*q.y/(k*k);c=vC*(1.25/(1.+r2*260.)+.42/(1.+r2*26.))*smoothstep(1.,.35,sqrt(r2));}
 else{float r=sqrt(rr);c=t<7.5?vC*(exp(-r*4.6)*.75+.8/(1.+rr*190.))*smoothstep(1.,.6,r):rr<1.?tx:vec3(0.);c*=1.+.35*vI.z;
  float b=t<8.5?1.:t<9.5||t>10.5&&t<11.5?.8:t<13.5?.5:0.;c+=vC*b*vI.w*.85/(1.+dot(q*vec2(1.,1.35),q*vec2(1.,1.35))*230.)*smoothstep(1.,.3,length(q));
  if(t>7.5&&t<13.5)c*=1.-vI.z*.72*exp(-q.y*q.y*900.)*smoothstep(1.,.55,abs(q.x));}
 c+=vC*vC4.w*.55*exp(-dot(q,q)*7.)*smoothstep(1.,.6,length(q));gl_FragColor=vec4(c*vI.y,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -7; this.top = [];
  }
  // names arrive with the list; a few famous ones get the tilt or place we know better than the catalogue
  name(N) {
    this.names = N; const at = s => { const i = N.indexOf(s); return i < this.named ? i : -1; }, f = i => { const p = [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]], l = Math.hypot(...p); return p.map(v => v / l); };
    for (const [s, c] of [['NGC 5128', .2], ['M 104', .11], ['M 82', .2]]) { const i = at(s); if (i < 0) continue; const v = f(i), n = [this.nn[i * 3], this.nn[i * 3 + 1], this.nn[i * 3 + 2]], k = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], a = n.map((x, j) => x - v[j] * k), l = Math.hypot(...a); this.nn.set(a.map((x, j) => x / l * Math.sqrt(1 - c * c) - v[j] * c), i * 3); }
    const a = at('M 51'), b = at('NGC 5195'); if (a >= 0 && b >= 0) { const n = [this.nn[a * 3], this.nn[a * 3 + 1], this.nn[a * 3 + 2]], l = Math.hypot(n[0], n[1]) || 1, X = [n[1] / l, -n[0] / l, 0], Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]], u = this.r[a] * 1.12 / 17; for (let k = 0; k < 3; k++) this.p[b * 3 + k] = this.p[a * 3 + k] + (X[k] * 15.4 * Math.cos(1.62) + Y[k] * 15.4 * Math.sin(1.62) + n[k] * 2.5) * u; this.r[b] = 4600; const ip = this.g.attributes.ip, ie = this.g.attributes.ie; for (let k = 0; k < 3; k++) ip.array[b * 3 + k] = this.p[b * 3 + k] / 1e6; ie.array[b * 4] = .0046; ip.needsUpdate = ie.needsUpdate = true; }
    this.g.attributes.inn.needsUpdate = true;
  }
  tilt(i) { return /^(M 104|NGC 5128|M 82|NGC 891|NGC 4565)$/.test(this.names?.[i]) ? .1 : .55; } // how far above the disc it looks best on arrival
  scan(pc) { let b = -1, bd = 1e30; const { p, r } = this, T = []; for (let i = 0, k = 0; i < this.n; i++, k += 3) { const d = Math.hypot(p[k] - pc[0], p[k + 1] - pc[1], p[k + 2] - pc[2]) / r[i]; if (d < bd) { bd = d; b = i; } if (d < (this.sb[i] < 2.7 ? 40 : 8)) T.push({ i, q: d }); } this.top = T.sort((a, c) => a.q - c.q).slice(0, 4); return { i: b, d: bd * r[b] }; }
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
export class Nebula { constructor([n, ra, de, ds, R, , , txt]) { Object.assign(this, { n, R, txt, pc: dirRD(ra, de).map(v => v * ds) }); } }   // drawn by NebField in nebula.js

export const HOLES = [
  { n: 'Sagittarius A*', ra: 266.4168, de: -29.0078, d: 8178, M: 4.297e6, disc: 1, txt: 'The black hole at the centre of our galaxy. 4.3 million Suns.' },
  { n: 'Cygnus X-1', ra: 299.5903, de: 35.2016, d: 2220, M: 21.2, disc: 1.3, txt: 'First object widely accepted as a black hole. It is eating its companion star.' },
  { n: 'Gaia BH1', ra: 262.1712, de: -.5811, d: 478, M: 9.62, disc: 0, txt: 'The closest black hole we know of. It is quiet, so you only see it by the light it bends.' },
  { n: 'M87*', ra: 187.7059, de: 12.3911, d: 16.4e6, M: 6.5e9, disc: 1, jet: 1, txt: 'First black hole ever photographed, in 2019. 6.5 billion Suns.' },
  { n: 'TON 618', ra: 187.1042, de: 31.4772, d: 3.18e9, M: 4e10, disc: 1.5, txt: 'A quasar and one of the most massive black holes known. Mass estimates vary widely.' },
];
export function holeMesh(h, sky, steps) {
  const u = { c: { value: new V3() }, sky: { value: sky }, det: { value: detail }, uD: { value: h.disc }, uT: { value: 0 }, N: { value: new V3(.25, .42, .87).normalize() }, k: { value: 0 }, sky2: { value: sky }, sA: SKY.t, sB: SKY.t2, sK: SKY.k, sOn: SKY.on };
  const m = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: true, vertexShader: `varying vec3 v;uniform vec3 c;void main(){vec4 w=modelMatrix*vec4(position,1.);v=mat3(modelMatrix)*position/length(modelMatrix[0].xyz)-c;gl_Position=projectionMatrix*viewMatrix*w;${LOGZ}}`,
    fragmentShader: `precision highp float;varying vec3 v;uniform vec3 c,N;uniform samplerCube sA,sB;uniform float uD,uT,sK,sOn;uniform sampler2D det;${TONE}
float hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 bg(vec3 d){vec3 q=d;vec3 s=mix(textureCube(sA,q).rgb,textureCube(sB,q).rgb,sK)*sOn;vec3 g=d*140.,i=floor(g);float h=hs(i);if(h>.988){vec3 f=fract(g)-.5;s+=vec3(1.,.93,.85)*smoothstep(.35,.0,length(f))*(h-.988)*70.;}return s;}
void main(){vec3 d=normalize(v),p=c;float b=dot(p,d),q=b*b-dot(p,p)+900.;if(q<0.)discard;float t0=max(0.,-b-sqrt(q));p+=d*t0;vec3 o=d;vec3 hv=cross(p,d);float h2=dot(hv,hv),imp=sqrt(h2);vec3 col=vec3(0.);float a=0.;bool fell=false;float side=dot(p,N);
 for(int i=0;i<${steps};i++){float r=length(p);if(r<1.){fell=true;break;}if(r>31.&&dot(p,d)>0.)break;float dt=clamp(r*.13,.06,2.2);
  vec3 acc=-1.5*h2*p/(r*r*r*r*r);d+=acc*dt;vec3 pn=p+d*dt;float s2=dot(pn,N);
  if(uD>0.&&s2*side<0.&&a<.98){float f=side/(side-s2);vec3 x=mix(p,pn,f);float rr=length(x);if(rr>2.8&&rr<13.){vec3 tg=normalize(cross(N,x));float beta=sqrt(.5/max(rr-1.,.6));float dop=1./(1.+beta*dot(tg,normalize(d)));vec3 e1=normalize(cross(N,vec3(0.,0.,1.))),e2=cross(N,e1);float an=atan(dot(x,e2),dot(x,e1))-uT*2.4/pow(rr,1.5)*.35;
    float n=texture2D(det,vec2(rr*.11,an*.4775)).r*.6+texture2D(det,vec2(rr*.42,an*.955)).r*.4;float den=smoothstep(2.8,3.5,rr)*smoothstep(13.,6.,rr)*(.25+1.5*smoothstep(.3,.75,n));float T=pow(3.4/rr,.8);vec3 cc=mix(vec3(1.,.28,.06),vec3(1.,.86,.66),clamp(T*1.15-.15,0.,1.))*T*T*3.2*pow(dop,3.)*uD;float al=clamp(den,0.,1.)*.85;col+=(1.-a)*cc*al;a+=(1.-a)*al;}}
  side=s2;p=pn;}
 vec3 z=col;if(!fell)z=tone(col)+(1.-a)*bg(normalize(d));else z=tone(col);gl_FragColor=vec4(z,smoothstep(30.,24.,imp));}` }));
  m.frustumCulled = false; m.renderOrder = -2; m.u = u; return m;
}
