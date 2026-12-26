// Galaxies as real volumes of stars and dust. Each one is a face-on map (old stars, young stars, dust, glowing gas) with a thickness.
// Rays through that volume are worked out in small tiles: into a cube when you are inside it, into a flat picture when you are outside.
// What is drawn every frame is only those finished pictures plus points for single stars, so it costs very little.
import * as THREE from 'three';
import { rng, seedOf } from './bodies.js';
// equatorial -> galactic (x toward the galactic centre)
export const EQ2GAL = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.44482963, .7469822445], [-.867666149, -.1980763734, .4559837762]];
export const toGal = p => EQ2GAL.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
export const fromGal = g => [0, 1, 2].map(i => EQ2GAL[0][i] * g[0] + EQ2GAL[1][i] * g[1] + EQ2GAL[2][i] * g[2]);
export const SUN_GC = 8178, GC = fromGal([SUN_GC, 0, -20]);
export const GTYPES = ['E0', 'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'S0', 'Sa', 'Sb', 'Sc', 'SBa', 'SBb', 'SBc', 'Irr'];
const V3 = THREE.Vector3, V4 = THREE.Vector4, ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FAR = 'gl_Position.z=gl_Position.w*.9999995;', clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const SKY = {};   // the inside view: two cubes, their mix and strength. Black holes bend the same ones
const RU = 17, DG = Math.PI / 180;   // a galaxy's visible radius is 17 units. For the Milky Way one unit is 1 kpc.
const par = new URLSearchParams(globalThis.location?.search || ''), TEST = par.has('test') && !par.has('sky');

let NOISE = null; function noise3() { // 64^3 tiling noise, four octaves
  if (NOISE) return NOISE; const n = 64, a = new Float32Array(n * n * n), r = rng(5);
  for (let o = 4, w = 1; o <= 32; o *= 2, w *= .62) {
    const g = Float32Array.from({ length: o * o * o }, () => r() - .5), i0 = [], i1 = [], f = []; for (let x = 0; x < n; x++) { const u = x * o / n; i0[x] = u | 0; i1[x] = (i0[x] + 1) % o; const p = u - i0[x]; f[x] = p * p * (3 - 2 * p); }
    for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) { const A = (i0[z] * o + i0[y]) * o, B = (i0[z] * o + i1[y]) * o, C = (i1[z] * o + i0[y]) * o, D = (i1[z] * o + i1[y]) * o, fz = f[z], fy = f[y];
      const row = new Float32Array(o); for (let x = 0; x < o; x++) row[x] = ((g[A + x] * (1 - fy) + g[B + x] * fy) * (1 - fz) + (g[C + x] * (1 - fy) + g[D + x] * fy) * fz) * w; for (let x = 0; x < n; x++, k++) a[k] += row[i0[x]] * (1 - f[x]) + row[i1[x]] * f[x]; }
  }
  let s = 0; for (const v of a) s += v * v; s = .165 / Math.sqrt(s / a.length); const d = new Uint8Array(a.length); for (let i = 0; i < d.length; i++) d[i] = clamp(127.5 + a[i] * s * 255, 0, 255);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return NOISE = t;
}

// ---------- what each galaxy is made of
const COL = { old: [1, .87, .69], young: [.50, .70, 1], bul: [1, .80, .54] };
export function design(type, seed, name = '') {
  const r = rng(seed), k = (a, b) => a + (b - a) * r(), E = type[0] === 'E', S0 = type === 'S0', irr = type === 'Irr', bar = type.startsWith('SB'), t = { a: 0, b: 1, c: 2 }[type.slice(-1)] ?? 1, L = (a, b, c) => [a, b, c][t];
  const d = { m: r() < .62 ? 2 : r() < .5 ? 3 : 4, tp: Math.tan(L(k(8, 12), k(12, 17), k(17, 25)) * DG), ph: r() * 6.283, sharp: L(1.5, 2, 2.4) * k(.8, 1.3), bar: bar ? [k(3.4, 5.6), k(.22, .34), k(.7, 1.1)] : [1, 1, 0], ang: 0, con: L(.55, .85, 1), floc: r() < .4 ? k(.45, .85) : k(.05, .3), dust: L(.75, 1.15, 1) * k(.8, 1.25), hii: L(.15, .6, 1.1), hs: L(k(4.2, 5.2), k(3.8, 4.8), k(3.8, 5.2)), r0: bar ? 0 : L(2.6, 1.8, 1.1), old: L(1, .85, .7), young: L(.35, .8, 1.15), ring: [8, 1, 0], ringY: 0, warp: k(.7, 1.6), kind: 0, flip: r() < .5 ? -1 : 1, hole: L(2.4, 1.6, .8),
    b1: [L(2.6, 2.4, 2), L(.7, .5, .34), L(.72, .68, .7), 1], b2: [L(.36, .2, .07), L(2.3, 1.7, 1.2), L(.62, .55, .5), 1], h: [.42, .2, .16], E: 1, jet: 0, wind: 0, loc: 0, off: [0, 0] };
  if (bar) { d.r0 = d.bar[0] * .9; d.ph = 0; }
  if (S0) Object.assign(d, { con: 0, floc: 0, dust: r() < .3 ? .35 : .04, hii: 0, young: 0, old: 1, hs: k(3.6, 4.6), b1: [3, .6, .75, 1], b2: [.26, 2.6, .6, 1], bar: r() < .4 ? [k(3, 4.5), .4, .5] : [1, 1, 0] });
  if (E) { const q = 1 - (+type[1]) * .095; Object.assign(d, { con: 0, dust: 0, hii: 0, young: 0, old: 0, b1: [5, .34, q, q ** .4], b2: [.16, 2.9, q, q ** .4] }); }
  if (irr) Object.assign(d, { kind: 2, hs: k(4.5, 6), bar: [k(3, 5), k(.3, .45), k(.4, .9)], ang: r() * 3, off: [k(-1.6, 1.6), k(-1.6, 1.6)], dust: k(.25, .6), hii: 1.3, young: 1.2, old: .5, b1: [0, 1, 1, 1], b2: [0, 1, 1, 1], h: [.55, .25, .25], warp: 1.6 });
  const f = FAMOUS.find(q => q[0].test(name)); if (f) Object.assign(d, f[1]); d.name = name; d.E0 = E; d.type = type; return d;
}
const FAMOUS = [
  [/^Milky Way$/, { kind: 1, m: 4, tp: .2272, bar: [4.6, .34, .95], ang: -.471, con: .9, floc: .15, dust: 1.25, hii: .75, hs: 4.1, r0: 3.4, old: .95, young: .85, warp: .8, flip: 1, hole: 3, b1: [2.6, .45, .62, .62], b2: [.5, 1.5, .56, .6], h: [.30, .15, .14], loc: 1, E: 1.25 }],
  [/Andromeda Galaxy/, { m: 2, tp: .135, ph: .6, sharp: 1.7, con: .75, floc: .3, dust: 1.7, hii: .45, hs: 5, r0: 3, old: 1, young: .62, ring: [8, 1.05, .8], ringY: .9, hole: 2.6, warp: .8, flip: 1, b1: [3, .55, .74, .8], b2: [.34, 2.1, .6, .85] }],
  [/Triangulum/, { m: 2, tp: .42, sharp: 1.5, con: .8, floc: .72, dust: .7, hii: 1.7, hs: 5.2, r0: .6, old: .5, young: 1.35, warp: 2.2, b1: [1.2, .28, .8, 1], b2: [.1, 1.2, .6, 1] }],
  [/^LMC$/, { kind: 2, seed: .13, hs: 4.6, bar: [5.2, .26, 1.25], ang: .5, off: [1.1, .9], dust: .3, hii: 1.7, young: .8, old: .5, warp: 1.8, tara: 1, h: [.5, .2, .2] }],
  [/^SMC$/, { kind: 2, seed: .57, hs: 4.6, bar: [6.4, .34, .9], ang: .95, off: [-1, -.4], dust: .2, hii: 1, young: 1, old: .5, warp: 2.4, h: [.7, .3, .3] }],
  [/^M 101$/, { m: 4, tp: .40, ph: 1.2, sharp: 2.6, con: 1, floc: .28, dust: .9, hii: 1.7, hs: 5.4, r0: 1, old: .5, young: 1.35, warp: 2.6, off: [1.2, -.7], b1: [2, .32, .8, 1], b2: [.12, 1.4, .6, 1] }],
  [/^M 51$/, { m: 2, tp: .34, ph: 0, sharp: 3, con: 1, floc: .04, dust: 1.9, hii: 1.8, hs: 5.4, r0: .9, old: .75, young: 1.3, warp: .7, flip: 1, b1: [3.4, .42, .8, 1], b2: [.12, 1.5, .6, 1] }],
  [/^NGC 5195$/, { bar: [4, .5, .7], con: .2, young: .1, hii: 0, dust: .5, b1: [3.4, .6, .8, .8], b2: [.32, 2.8, .7, .85] }],
  [/^M 104$/, { E: .62, con: .1, floc: .1, dust: .25, young: .12, hii: 0, hs: 6.2, old: .85, ring: [13.2, 1.15, 4.4], ringY: .25, bar: [1, 1, 0], b1: [4, .55, .85, 1], b2: [.42, 3, .74, 1], h: [.3, .2, .2], hole: 1 }],
  [/^M 82$/, { kind: 2, hs: 5.2, bar: [8, .4, .9], ang: 0, off: [0, 0], dust: 2, hii: 1.4, young: .7, old: .8, warp: 1.6, wind: 1, E: .8, b1: [2, .6, .5, .6], b2: [.14, 2.2, .4, .6], h: [.5, .3, .4] }],
  [/^M 87$/, { jet: 1, b1: [5, .36, .97, 1], b2: [.2, 3.2, .95, 1] }],
  [/^NGC 891$|^NGC 4565$/, { m: 3, floc: .5, con: .6, dust: 2.2, hs: 5.2, hii: .4, young: .7, old: 1.1, E: 1.3, b1: [2.4, .7, .7, 1], b2: [.3, 1.9, .62, 1], h: [.44, .24, .13], hole: .4 }],
  [/^NGC 5128$/, { con: 0, floc: .8, dust: 1.2, ring: [5, 2.1, 3.6], ringY: 1.1, hii: 1.2, young: .5, old: .15, hole: .5, warp: 3, hs: 5, bar: [1, 1, 0], b1: [3, .7, .9, .85], b2: [.3, 3.6, .92, .8], h: [.5, .4, .34] }],
  [/^M 81$/, { m: 2, tp: .24, sharp: 2.6, con: 1, floc: .12, dust: 1.1, hii: .8, young: .85, hs: 4.8, r0: 3.4, b1: [3, .6, .75, 1], b2: [.36, 2.2, .65, 1] }],
  [/^M 74$/, { m: 2, tp: .33, sharp: 2.8, con: 1, floc: .12, hii: 1.4, r0: 1.4, young: 1.3 }],
  [/^M 83$/, { m: 2, tp: .28, sharp: 2.8, con: 1, floc: .15, hii: 1.8, bar: [3.4, .3, .9], ph: 0, r0: 3.1, dust: 1.6 }],
  [/^M 64$/, { con: .3, floc: .3, ring: [3.2, 1.3, 3.2], ringY: .3, dust: .6 }],
  [/^M 63$/, { floc: .95, m: 3, con: .8, tp: .27, dust: 1.3 }],
  [/^NGC 253$/, { m: 2, floc: .6, dust: 1.5, con: .8 }],
  [/^NGC 1300$|^NGC 1365$/, { m: 2, tp: .36, ph: 0, sharp: 3.6, con: 1, floc: .03, bar: [7.6, .15, 1.25], r0: 7, young: 1.2, hs: 5.6, dust: 1, warp: .5 }],
];
// real dark clouds and star clouds in our own sky: galactic longitude, latitude, distance (kpc), size (degrees), depth
const DARK = [[98, 3, .6, 3.5, .9], [84, 1.5, .6, 3.6, 1.5], [75, .3, .8, 2.4, 1], [66, 1.4, .5, 3.4, 1.6], [57, 1.8, .4, 3.8, 1.8], [48, 2.2, .35, 4, 1.9], [40, 2.9, .3, 4.2, 2.2], [32, 3.4, .26, 4.4, 2.5], [25, 3.2, .26, 4, 2.2], [18, 3.4, .25, 3.8, 2], [10, 2.9, .2, 3.2, 1.8], [3, 3.3, .15, 2.9, 1.8], [358, 4.8, .145, 1.8, 1.7], [353, 15.5, .138, 2.4, 1.2], [355, 11, .14, 1.7, .8], [358, 8, .14, 1.6, .7], [350, 2.2, .2, 3, 1.3], [342, 1.5, .3, 3, 1.1], [333, 1, .4, 3, 1], [322, -.6, .5, 3.4, .6], [311, 1.4, .5, 2.4, .8], [302, -.7, .18, 2.2, 3.2], [296, -2, .3, 1.8, .7], [265, 1, .9, 4, 1.1], [172, -14, .14, 6, .7], [112, 12, .3, 5, .6], [140, 1, .8, 4, .7]];
const LITE = [[2, -4, 6, 3.6, .95], [357, -3.4, 6, 3, .7], [12.7, -1.7, 2.5, 1, 1.9], [27, -2.9, 3, 2, 1.7], [74, 2.4, 1.8, 5.5, .42], [331, -1.8, 3, 2.2, 1], [287, -.8, 2.5, 1.9, 1.1], [308, .2, 2.5, 3.4, .75], [120, -1.4, 2.5, 4, .3], [36, -4, 3, 2.6, .7]];
const BL = [...DARK, ...LITE].map(([l, b, d, s]) => new V4(-SUN_GC / 1000 + d * Math.cos(b * DG) * Math.cos(l * DG), d * Math.cos(b * DG) * Math.sin(l * DG), .02 + d * Math.sin(b * DG), d * s * DG)), BK = [...DARK, ...LITE].map(q => q[4]);

// ---------- shaders
const HEAD = /*glsl*/`precision highp float;precision highp sampler3D;varying vec2 v;uniform sampler3D n3;`;
const QV = 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
const MAPF = atlas => HEAD + /*glsl*/`uniform vec4 pA,pB,pC,pD,pE,pF,pG;uniform vec4 tl;
float N(vec2 q,float s){return texture(n3,q.x*vec3(.803,.372,.466)+q.y*vec3(-.211,.908,-.361)+vec3(s*3.7,s*5.3,s*7.9)).r;} // a slanted cut, so the tiling never shows
float Np(vec2 q,float s){return texture(n3,vec3(q,s)).r;}
vec2 h2(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
float cells(vec2 p,float f,float th,float s){vec2 i=floor(p*f),c=fract(p*f);float o=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=h2(i+g+s*91.);if(h.x*7.13-floor(h.x*7.13)<th)continue;vec2 q=g+.15+h*.7-c;float R=.10+.34*h.y*h.y;o+=exp(-dot(q,q)/(R*R));}return o;}
void main(){vec2 vv=v;${atlas ? 'vv=(v*.5+.5-tl.xy)/tl.z*2.-1.;' : ''}
 vec2 p0=vv*17.;float s=pF.y,rr=length(p0);if(rr>17.){gl_FragColor=vec4(0.);return;}
 vec2 w=vec2(N(p0*.052,s),N(p0*.052,s+.37))-.5,w2=vec2(N(p0*.21,s+.6),N(p0*.21,s+.81))-.5;
 vec2 p=p0+(w*pE.w*2.6+w2*.75)*smoothstep(.5,5.,rr);p.y*=pF.z;p0.y*=pF.z;
 float r=length(p)+1e-3,a=atan(p.y,p.x),lr=log(r);
 float n1=N(p0*.10,s+.13),n2=N(p0*.31,s+.27),n4=N(p0*.93,s+.71);float lump=n2*.55+n4*.45;
 float arm=0.,armO=0.,dl=0.,fl=0.;
 if(pF.x<.5||pF.x>1.5){
  float ph=pA.x*(lr/pA.y-a)-pA.z;arm=pow(.5+.5*cos(ph),pA.w);armO=pow(.5+.5*cos(ph),1.3);dl=pow(.5+.5*cos(ph+.85),pA.w*2.6+1.);
  float ex=pow(.5+.5*cos(ph*2.+n1*5.),pA.w*1.4)*smoothstep(4.,10.,r)*.55*(1.-pC.y);arm=max(arm,ex);
  float u=(a-lr/pA.y)/6.2831853;fl=Np(vec2(u*3.,lr*1.1),s+.4)*.6+Np(vec2(u*7.,lr*2.6),s+.9)*.4;
  arm*=.35+1.3*smoothstep(.3,.62,Np(vec2(u*2.,lr*.7),s+.5));}
 else{float be=atan(p.y,-p.x);vec3 A[5];A[0]=vec3(.698,8.87,.1763);A[1]=vec3(.419,6.04,.268);A[2]=vec3(.401,4.91,.2309);A[3]=vec3(.314,4.46,.1944);A[4]=vec3(.157,8.36,.2035);
  float wy[5];wy[0]=1.;wy[1]=.8;wy[2]=1.;wy[3]=.65;wy[4]=.75;
  for(int i=0;i<5;i++){float x=log(r/A[i].y)+(be-A[i].x)*A[i].z,P=6.2831853*A[i].z;x-=P*floor(x/P+.5);float q=x*r*.975,W=.26+.032*r,k=wy[i];if(i==4)k*=exp(-pow(be-.1,2.)*2.2);
   arm+=k*exp(-q*q/(W*W));armO+=(i==0||i==2?.8:.35)*k*exp(-q*q/(W*W*5.));dl+=k*exp(-pow((q+.42)/(W*.62),2.));}
  float u=(be-lr/.22)/6.2831853;fl=Np(vec2(u*3.,lr*1.1),s+.4)*.6+Np(vec2(u*7.,lr*2.6),s+.9)*.4;arm*=.45+1.1*smoothstep(.3,.62,Np(vec2(u*2.,lr*.8),s+.5));}
 float flo=smoothstep(.47,.63,fl),start=pD.y>0.?smoothstep(pD.y*.62,pD.y*1.15,r):1.;
 float A=mix(arm,flo*1.05,pC.y)*start*pC.x;
 float ri=1.-abs(2.*(fl*.5+n2*.5)-1.),fil=smoothstep(.83,1.,ri),ri2=1.-abs(2.*n4-1.),fil2=smoothstep(.8,1.,ri2);
 float ed=smoothstep(17.,pF.x>1.5?8.:12.,rr*(.86+(pF.x>1.5?.75:.36)*n1*.8)),D=exp(-r/pD.x);
 float old=D*pD.z*(1.+pC.x*.75*(armO-.35)*start)*(.8+.4*n2);
 float yo=exp(-r/(pD.x*1.55))*pD.w,young=yo*(A*(.12+2.1*smoothstep(.44,.72,lump))+.05*start);
 float hol=smoothstep(pF.w*.35,pF.w*1.5,r);
 float du=exp(-r/(pD.x*1.9))*hol*(mix(dl,flo*.5,pC.y)*start*(.45+1.1*n2)*1.05+(fil*.62+fil2*.24)*(.3+.9*flo)+.10+.32*A*n4);
 float hi=0.,cl=0.;
 if(pC.w>0.){hi=(cells(p0,.85,.80,s)*.8+cells(p0+3.7,1.7,.78,s+.3)*.8)*smoothstep(.22,.75,A*(.5+n2));}
 cl=(cells(p0+9.1,1.35,.76,s+.5)+cells(p0+1.3,2.9,.72,s+.8)*1.1)*smoothstep(.12,.6,A*(.55+n2));young+=yo*cl*.8;
 // ring
 if(pE.z>0.){float q=(r-pE.x)/pE.y,g=exp(-q*q);du+=g*pE.z*(.25+1.1*smoothstep(.32,.68,fl*.5+lump*.5))*.55;young+=pG.w*g*(.15+1.3*smoothstep(.42,.7,lump))*.3;hi+=g*cells(p0,1.3,.85,s+.2)*pG.w*.7;}
 // irregular: patches, off-centre bar
 vec2 bo=p0-pG.xy;
 if(pF.x>1.5){float pt=smoothstep(.47,.68,n1*.6+N(p0*.17,s+.33)*.4),fa=exp(-r/pD.x);old=fa*pD.z*(.55+.9*n1);young=pD.w*fa*(pt*(.3+1.5*smoothstep(.42,.7,lump))+arm*.25*lump+.10)*1.25;
  cl=(cells(p0+9.1,.95,.70,s+.5)+cells(p0+1.3,2.1,.7,s+.8))*(.25+pt);young+=pD.w*fa*cl*.8;hi=(cells(p0,.7,.76,s)+cells(p0+3.7,1.5,.8,s+.3))*smoothstep(.1,.8,pt+.25*n2)*fa*1.8;du=fa*(fil*.8+fil2*.5+.12)*1.2;
  if(pG.z>0.){vec2 q=p0-vec2(-2.6,3.4);float g=exp(-dot(q,q)/.55)*(.5+n4)+.45*exp(-dot(q,q)/2.6)*smoothstep(.4,.7,n4);hi+=g*2.2;young+=g*.9;}}
 if(pB.z>0.){float ca=cos(pB.w),sa=sin(pB.w);vec2 b=vec2(bo.x*ca+bo.y*sa,-bo.x*sa+bo.y*ca);float x=abs(b.x)/pB.x,y=b.y/(pB.x*pB.y);float bb=exp(-(pow(x,2.6)+y*y)*1.7);old+=pB.z*bb*(.85+.3*n2)*.62*mix(1.,.55,step(1.5,pF.x));
  if(pF.x<1.5){float e=(b.y*sign(b.x)*1.+pB.x*pB.y*(.10+.32*x))/(pB.x*pB.y*.20);du+=pB.z*.9*exp(-e*e)*smoothstep(1.15,.75,x)*smoothstep(.08,.3,x)*(.4+1.1*n2);float ex=(x-1.02)/.16;hi+=.5*exp(-ex*ex-y*y*1.5)*cells(p0,1.6,.7,s);}}
 if(pF.x>.5&&pF.x<1.5){vec2 q=p0-vec2(-8.178,0.);float g=exp(-dot(q,q)/.30);du*=1.-.93*g;young*=1.-.6*g;hi*=1.-g;}
 vec4 m=vec4(old,young,du*pC.z,hi*pC.w*exp(-r/(pD.x*2.2)))*ed;
 ${atlas ? /*glsl*/`float bu=pG.w;vec3 c=vec3(1.,.87,.69)*m.x*2.1+vec3(.55,.74,1.)*m.y*2.3+vec3(1.,.25,.4)*m.w*.8;c*=exp(-m.z*vec3(.7,1.,1.35)*1.2);c+=vec3(1.,.80,.54)*bu*(1.3/(1.+rr*rr/.5)+.25/(1.+rr*rr/4.))*smoothstep(17.,8.,rr);float L=dot(c,vec3(.3,.55,.15));c=max(mix(vec3(L),c,1.35),0.);gl_FragColor=vec4(1.-exp(-c*.62),1.);`
  : 'gl_FragColor=sqrt(clamp(m*vec4(.55,.55,.40,.55),0.,1.));'}}`;

const RAYF = steps => HEAD + /*glsl*/`uniform sampler2D map;uniform vec3 o,cO,cY,cB;uniform mat3 B;uniform vec4 b1,b2,H;uniform vec4 K;uniform vec4 X;uniform vec4 bl[${BL.length}];uniform float bk[${BL.length}];
float bul(vec4 q,vec3 P,vec3 D,float t0,float t1){vec3 S=vec3(1.,1./q.w,1./q.z);P*=S;D*=S;float A=dot(D,D),m=-dot(P,D)/A,b2=max(dot(P,P)-m*m*A,0.),a2=(q.y*q.y+b2)/A;float x=t1-m,y=t0-m;return q.x*q.y*q.y*q.y/(A*sqrt(A)*a2)*(x/sqrt(a2+x*x)-y/sqrt(a2+y*y));}
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec3 d=normalize(B*vec3(v,1.));float ca=cos(X.y),sa=sin(X.y);
 vec3 P=vec3(o.x*ca+o.y*sa,-o.x*sa+o.y*ca,o.z),Dr=vec3(d.x*ca+d.y*sa,-d.x*sa+d.y*ca,d.z);
 float tm=max(-dot(o,d),0.),bm=length(o+d*tm),win=smoothstep(18.2,11.,bm);
 float ta=0.,tb=-1.,zs=H.w;
 if(X.x>.5){float qa=dot(d.xy,d.xy),qb=dot(o.xy,d.xy),qc=dot(o.xy,o.xy)-289.,q=qb*qb-qa*qc;if(q>0.){q=sqrt(q);float t0=(-qb-q)/max(qa,1e-7),t1=(-qb+q)/max(qa,1e-7);float iz=1./(abs(d.z)<1e-5?1e-5:d.z);float z0=(-zs-o.z)*iz,z1=(zs-o.z)*iz;ta=max(0.,max(t0,min(z0,z1)));tb=min(t1,max(z0,z1));}}
 vec3 c=vec3(0.),T=vec3(1.);const float INF=400.;
 vec3 Tl=vec3(1.);vec3 lit=vec3(0.);
 if(K.w>0.){float dk=0.;vec3 os=o-vec3(-8.178,0.,.02),dw=normalize(d+(vec3(texture(n3,d*.55).r,texture(n3,d*.55+.4).r,texture(n3,d*.55+.7).r)-.5)*.13+(vec3(texture(n3,d*1.7+.2).r,texture(n3,d*1.7+.5).r,texture(n3,d*1.7+.8).r)-.5)*.09);for(int i=0;i<${BL.length};i++){vec4 q=bl[i];vec3 w=q.xyz-o;bool D=i<26;float tc=dot(w,D?dw:d),s=q.w,e=max(dot(w,w)-tc*tc,0.)/(2.*s*s);if(e>5.||tc<-2.*s)continue;
   vec3 np=d+os/max(tc,.05);float n=texture(n3,np*1.1).r*.30+texture(n3,np*3.1+.3).r*.40+texture(n3,np*8.3+.6).r*.30;float g=exp(-e)/(1.+exp(-tc/s*1.7));
   if(i<${DARK.length})dk+=bk[i]*g*smoothstep(.40,.66,n+.27*exp(-e)-.06)*1.1;else lit+=mix(cB,cO,.55)*bk[i]*g*(.1+1.8*smoothstep(.3,.75,n));}
  dk=2.6*(1.-exp(-dk*.52))*K.w;Tl=exp(-dk*vec3(.82,1.,1.24));lit*=K.w;}
 if(tb>ta){
  c+=cB*(bul(b1,P,Dr,0.,ta)+bul(b2,P,Dr,0.,ta))*win;bool ins=ta<=0.;float pr=ta,jit=h1(gl_FragCoord.xy);
  float tx=max(length(o)*1.,1.)*.0009;
  for(int i=0;i<${steps};i++){float f=(float(i)+1.)/${steps}.;float t=ins?tb*(.12*f+.88*pow(f,2.1)):mix(ta,tb,f),dt=t-pr,tt=pr+dt*jit;vec3 p=o+d*tt;
   vec4 m=textureLod(map,p.xy/34.+.5,clamp(log2(max(dt*.6*length(d.xy),tt*.0011)*30.),0.,4.));m*=m;m/=vec4(.55,.55,.40,.55);
   float az=abs(p.z),n=texture(n3,p*vec3(.21,.21,.5)).r,nb=texture(n3,p*vec3(1.05,1.05,1.9)+.31).r;float w=1./(1.+tt*.08),nc=.5;if(cl>0.){nc=texture(n3,p*vec3(3.7,3.7,5.1)+.17).r;nc=mix(.5,nc,cl*smoothstep(16.,4.,tt));}float nn=mix(n,n*.45+nb*.55,w)+(nc-.5)*.75,rg=cl*smoothstep(.80,1.,1.-abs(2.*nc-1.)*2.2)*smoothstep(16.,4.,tt);
   float cut=smoothstep(zs,zs*.6,az),hd=H.z*(.45+1.5*n);
   m.y*=1.+(nb-.5)*2.6*w+(nc-.5)*4.;m.z*=1.+(nb-.5)*2.4*w+(nc-.5)*3.+rg*1.3;float ds=max(m.z,0.)*exp(-az/hd)*smoothstep(.27,.70,nn)*K.z*cut*5.;
   m.y=max(m.y,0.);vec3 e=(cO*m.x*exp(-az/H.x)*K.x*(.55+.9*nn)+(cY*m.y*K.y*(.25+1.5*nn)+vec3(1.,.18,.36)*m.w*1.5*K.y)*exp(-az/H.y))*cut;
   e+=cB*(bul(b1,P,Dr,pr,t)+bul(b2,P,Dr,pr,t))/max(dt,1e-4)*win;
   vec3 k=ds*vec3(.86,1.02,1.22)+1e-3;vec3 st=exp(-k*dt);c+=T*e*(1.-st)/k;T*=st;pr=t;if(T.x<.004)break;}
  c+=T*cB*(bul(b1,P,Dr,tb,INF)+bul(b2,P,Dr,tb,INF))*win;
 }else c+=cB*(bul(b1,P,Dr,0.,INF)+bul(b2,P,Dr,0.,INF))*win;
 c=c*Tl+lit*mix(vec3(1.),Tl,.8)*mix(vec3(1.),T,.55);
 if(X.z>0.){ // jet
  vec3 J=normalize(vec3(.86,.42,.3));float jd=dot(J,d),jo=dot(J,o),od=dot(o,d),den=1.-jd*jd;float s=clamp((jo-jd*od)/max(den,1e-4),0.,4.6);float tq=s*jd-od;vec3 q=o+d*max(tq,0.)-J*s;float wd=.05+.035*s,kn=.45+.9*pow(.5+.5*sin(s*7.+sin(s*3.)*2.),2.);c+=vec3(.55,.74,1.)*exp(-dot(q,q)/(wd*wd))*kn*2.6*smoothstep(4.6,3.2,s)*smoothstep(.12,.5,s);}
 if(X.w>0.){ // gas blown out of the middle, seen in red
  float t0=max(0.,tm-9.),dt=18./16.;for(int i=0;i<16;i++){float t=t0+dt*(float(i)+h1(gl_FragCoord.yx));vec3 p=o+d*t;float z=abs(p.z),rc=length(p.xy);if(z<.3||z>8.5)continue;float R=.9+z*.42,sh=exp(-pow((rc-R*.7)/(R*.42),2.));float n=texture(n3,vec3(p.xy*.34,p.z*.09)).r,fi=smoothstep(.72,1.,1.-abs(2.*n-1.)*1.4);c+=vec3(1.,.16,.12)*sh*fi*exp(-z*.33)*dt*.9*smoothstep(.3,1.2,z)*smoothstep(8.5,3.,z);}}
 c*=X.x>=0.?H2:1.;
 float L=dot(c,vec3(.3,.55,.15));c=mix(vec3(L),c,1.08+.16*step(toe,.2));c*=pow(L/(L+toe),1.+toe*.7);if(cl>0.){float g=h1(gl_FragCoord.xy+floor(d.xy*31.)*7.),g2=h1(gl_FragCoord.yx+floor(d.yz*37.)*5.);c*=1.+cl*(pow(g,26.)*1.5+pow(g2,7.)*.35-.08);}
 vec3 a=1.-exp(-c);if(cl>0.){L=dot(c,vec3(.3,.55,.15));vec3 q=c/max(L,1e-4);float t=L*1.06/(1.+L*1.10);a=mix(a,min(mix(q,vec3(1.05,1.,.84),.45*t*t)*t,1.),cl);}c=pow(a,vec3(.86));
 if(kr>0.){vec3 q=texture2D(real,vec2(.5-atan(d.y,d.x)/6.2831853,.5+asin(clamp(d.z,-1.,1.))/3.14159265)).rgb;c=mix(c,q*q,kr);} // near the Sun: the sky as measured by Gaia
 gl_FragColor=vec4(c+(h1(gl_FragCoord.xy+7.)-.5)/255.,1.);}`.replace('c*=X.x>=0.?H2:1.;', 'c*=ex;').replace('uniform vec4 X;', 'uniform vec4 X;uniform float ex,toe,kr,cl;uniform sampler2D real;');

// ---------- one galaxy that is close enough to be a volume
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const texRT = (n, mip) => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: false, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter });
class Slot {
  constructor() {
    this.g = null; this.rt = [null, null]; this.cur = 0; this.k = 0; this.w = 0; this.o = [0, 0, 0]; this.view = [null, null]; this.job = null; this.map = null; this.mapOK = false; this.ready = false;
    const m3 = () => new THREE.Matrix3(); this.u = { t0: { value: null }, t1: { value: null }, k: { value: 0 }, g: { value: 0 }, C: { value: new V3() }, A: { value: new V3() }, B: { value: new V3() }, W: { value: m3() }, P0: { value: m3() }, P1: { value: m3() }, o0: { value: new V3() }, o1: { value: new V3() }, big: { value: 1 } };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `uniform vec3 C,A,B,o0,o1;uniform mat3 W,P0,P1;uniform float big;varying vec3 a0,a1;void main(){vec3 X=A*position.x+B*position.y;a0=P0*(X-o0);a1=P1*(X-o1);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(W*(C+X*big))*100.,1.);${FAR}}`,
      fragmentShader: `precision highp float;varying vec3 a0,a1;uniform sampler2D t0,t1;uniform float k,g;vec3 s(sampler2D t,vec3 a){vec2 q=a.xy/a.z;if(max(abs(q.x),abs(q.y))>.995)return vec3(0.);return texture2D(t,q*.5+.5).rgb;}void main(){vec3 c=vec3(0.);if(k<1.)c+=s(t0,a0)*(1.-k);if(k>0.)c+=s(t1,a1)*k;gl_FragColor=vec4(c*g,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -8; this.mesh.visible = false;
  }
  free() { this.rt.forEach(r => r?.dispose()); this.rt = [null, null]; this.map?.dispose(); this.map = null; this.g = null; this.mapOK = this.ready = false; this.job = null; this.w = 0; this.view = [null, null]; this.mesh.visible = false; this.pick = null; }
  set(g) { this.free(); this.g = g; const M = this.M = g.M; this.u.W.value.set(M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]); }
}

export class MilkyWay { // the Milky Way and the galaxies near you. rt, mu, mesh and gp are also used by black holes and by labels
  constructor(q = 1) {
    this.q = q; const T = TEST ? { face: 256, imp: 512, map: 512, st: 30 } : [{ face: 512, imp: 640, map: 512, st: 34 }, { face: 1024, imp: 1280, map: 1024, st: 52 }, { face: 1400, imp: 1600, map: 1400, st: 84 }][q]; this.T = T; this.near = [1, 2, 3][q];
    this.rt = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(T.face, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter }));
    this.hi = this.rt; this.lo = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(TEST ? 96 : 192, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter })); this.rt = this.hi.slice(); // lo: quick drafts while you move fast
    this.tag = [null, null]; this.at = [null, null]; this.cur = 0; this.k = 0; this.on = 1; this.job = null; this.idle = 0;
    this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad);
    const u4 = n => Object.fromEntries(n.map(k => [k, { value: new V4() }])), n3 = { value: noise3() }, mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms, vertexShader: QV, fragmentShader });
    this.uM = { n3, ...u4(['pA', 'pB', 'pC', 'pD', 'pE', 'pF', 'pG', 'tl']) }; this.mMap = mat(this.uM, MAPF(0)); this.mAtl = mat(this.uM, MAPF(1));
    this.uR = { n3, map: { value: null }, o: { value: new V3() }, cO: { value: new V3() }, cY: { value: new V3() }, cB: { value: new V3() }, B: { value: new THREE.Matrix3() }, ex: { value: 1 }, toe: { value: 0 }, kr: { value: 0 }, cl: { value: 0 }, real: { value: null }, bl: { value: BL }, bk: { value: BK }, ...u4(['b1', 'b2', 'H', 'K', 'X']) }; this.mRay = mat(this.uR, RAYF(T.st));
    this.uC = { map: { value: null } }; this.mCopy = mat(this.uC, 'precision highp float;varying vec2 v;uniform sampler2D map;void main(){gl_FragColor=texture2D(map,v*.5+.5);}');
    this.mu = Object.assign(SKY, { t: { value: this.rt[0].texture }, t2: { value: this.rt[1].texture }, k: { value: 0 }, g: { value: 1 }, on: { value: 1 } });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ ...ADD, side: THREE.BackSide, uniforms: this.mu, vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.);${FAR}}`, fragmentShader: `precision highp float;varying vec3 v;uniform samplerCube t,t2;uniform float k,g,on;void main(){vec3 q=v,c=vec3(0.);if(k<1.)c+=textureCube(t,q).rgb*(1.-k);if(k>0.)c+=textureCube(t2,q).rgb*k;gl_FragColor=vec4(c*g*on,1.);}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    this.slots = Array.from({ length: 1 + this.near }, () => new Slot()); this.slots[0].set({ key: 'mw', d: design('SBb', seedOf('Milky Way'), 'Milky Way'), M: EQ2GAL, c: fromGal([SUN_GC, 0, -20]), R: 17000, seed: .21 });
    new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).load(`sky/milkyway${q ? '' : '_s'}.jpg`, b => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.uR.real.value = t; this.at[this.cur] = this.job = null; });
    this.haze = new Haze(q); this.pts = new Suns(q); this.field = new Field(q); this.group = new THREE.Group(); this.group.add(this.mesh, ...this.slots.map(s => s.mesh), this.haze.mesh, this.pts.mesh, this.field.mesh); this.gp = [-8, 0, 0];
  }
  // ---- drawing in tiles
  tile(r, mat, rt, face, x, y, w, h) { const xr = r.xr.enabled, old = r.getRenderTarget(), ac = r.autoClear, of = r.getActiveCubeFace(), sh = r.shadowMap.autoUpdate; r.xr.enabled = false; r.autoClear = false; r.shadowMap.autoUpdate = false; rt.scissorTest = true; rt.scissor.set(x, y, w, h); this.quad.material = mat; r.setRenderTarget(rt, face); r.render(this.sc, this.cam); r.setRenderTarget(old, of); r.xr.enabled = xr; r.autoClear = ac; r.shadowMap.autoUpdate = sh; }
  setMap(g) { const d = g.d, u = this.uM; u.pA.value.set(d.m, d.tp, d.ph, d.sharp); u.pB.value.set(d.bar[0], d.bar[1], d.bar[2], d.ang); u.pC.value.set(d.con, d.floc, d.dust, d.hii); u.pD.value.set(d.hs, d.r0, d.old, d.young); u.pE.value.set(...d.ring, d.warp); u.pF.value.set(d.kind, d.seed ?? g.seed, d.flip, d.hole); u.pG.value.set(...d.off, d.tara || 0, d.ringY); }
  setRay(s, o, inn, B) {  const g = s.g, d = g.d, u = this.uR, r2 = o[0] ** 2 + o[1] ** 2 + o[2] ** 2, near = (1 - sm(1, 4.5, Math.abs(o[2]))) * (1 - sm(.85, 1.2, Math.sqrt(r2) / RU)), mx = (a, b) => a + (b - a) * near; u.toe.value = mx(.035, .95); u.cl.value = d.E0 ? 0 : (1 - near) * (1 - sm(.55, 1.4, Math.sqrt(r2) / RU)); u.kr.value = inn && u.real.value ? this.realK(g, o) : 0; // near: down in the disc, where the eye adapts to a much brighter sky
    u.map.value = s.map?.texture || null; u.o.value.set(...o); u.B.value.set(B[0][0], B[1][0], B[2][0], B[0][1], B[1][1], B[2][1], B[0][2], B[1][2], B[2][2]); u.b1.value.set(...d.b1); u.b2.value.set(...d.b2); u.cO.value.set(...COL.old); u.cY.value.set(...COL.young); u.cB.value.set(...COL.bul); u.H.value.set(d.h[0], d.h[1], d.h[2], d.h[0] * 3.4); const sun = Math.hypot(o[0] + SUN_GC / 1000, o[1], o[2]); u.K.value.set(mx(1.9, 1), mx(2.9, 1.25) * (1 - .15 * u.cl.value), mx(d.kind === 1 ? 1.5 : 1, d.loc ? .42 + .4 * sm(.5, 3, sun) : .8), d.loc ? 1 - sm(.7, 3, sun) : 0); u.X.value.set(d.E0 ? 0 : 1, d.ang * d.flip, d.jet, d.wind); u.ex.value = d.E * (g.sb || 1) * mx(d.E0 ? 1 : .66 + .34 * sm(.1, 1.45, Math.sqrt(r2) / RU), (d.loc ? 1 / 1.25 : .42) * Math.max(.22, 3.1 * r2 / (r2 + 22))); }
  realK(g, o) { return g.key === 'mw' && this.uR.real.value ? 1 - sm(.08, .5, Math.hypot(o[0] + SUN_GC / 1000, o[1], o[2])) : 0; }
  // advance a job by one tile (or finish it)
  run(r, j, all) {
    do {
      const n = j.n, W = Math.min(n, 256), H = Math.min(n, all ? n : (this.gov > .75 ? 256 : 128)), TW = all ? n : W; const x = j.x, y = j.y; if (j.map) this.setMap(j.s.g); else this.setRay(j.s, j.o, j.cube, j.cube ? FACE[j.f] .map(v => mulM(j.s.M, v)) : j.B);
      if (j.map && y + H >= n && x + TW >= n) j.rt.texture.generateMipmaps = true; this.tile(r, j.map ? this.mMap : this.mRay, j.rt, j.cube ? j.f : 0, x, y, TW, H); if (j.map) j.rt.texture.generateMipmaps = false;
      j.x += TW; if (j.x >= n) { j.x = 0; j.y += H; if (j.y >= n) { j.y = 0; if (!j.cube || ++j.f > 5) j.done = true; } }
    } while (all && !j.done); return j.done;
  }
  bakeAtlas(r, i) { const V = VARS[i], d = design(V[0], 900 + i * 17), g = { d, seed: (i * .37) % 1 }; this.setMap(g); this.uM.pG.value.w = d.E0 ? 0 : clamp(d.b1[1] * 1.5, .2, 1.2); this.uM.tl.value.set((i % 4) / 4, (i >> 2) / 4, .25, 0); this.atlas ||= Object.assign(texRT(1024, true)); if (i === VARS.length - 1) this.atlas.texture.generateMipmaps = true; this.tile(r, this.mAtl, this.atlas, 0, (i % 4) * 256, (i >> 2) * 256, 256, 256); }
  // what is shown each frame. Pw: you (pc). near: galaxies close enough, nearest first
  update(r, Pw, { gals, gain = 1, px = 1, pix = .001, dt = .016, gov = 1, force = false } = {}) {
    this.gov = gov; const { slots: SL, T } = this, stub = r.render.length === 0; const rel = (c, M, R) => { const v = [(Pw[0] - c[0]), Pw[1] - c[1], Pw[2] - c[2]]; return mulM(M, v).map(x => x * RU / R); };
    const g0 = SL[0]; this.gp = rel(g0.g.c, EQ2GAL, 17000);
    // who gets a volume
    if (gals) { const top = gals.top || []; for (let i = 1; i < SL.length; i++) { const s = SL[i]; if (s.g && !top.some((t, n) => t.i === s.g.i && t.q < 36 && n < this.near + 1)) { s.out = true; if (s.w <= 0) s.free(); } else s.out = false; }
      for (const t of top.slice(0, this.near)) { if (t.q > 30 || SL.some(s => s.g?.i === t.i)) continue; const s = SL.find((s, i) => i && !s.g); if (!s) break; s.set(this.galaxy(gals, t.i)); s.out = false; } }
    let inS = null, inD = 1e9, act = null, actD = 1e9;
    for (const s of SL) { if (!s.g) continue; s.o = s === g0 ? this.gp : rel(s.g.c, s.M, s.g.R); s.D = Math.hypot(...s.o) / RU; if (s.D < inD) { inD = s.D; inS = s; } if (s.D < actD) { actD = s.D; act = s; } }
    this.act = act; this.adapt = sm(1.6, 14, actD);
    // the cube: which galaxy are you in
    const own = SL.find(s => s.g && s.g.key === this.tag[this.cur]), tgt = 1 - this.cur; let want = own && own.D < 1.5 ? own : null; if (inS && inD < 1.6 && (!want || inS !== want && inD < 1 && inD < want.D * .5)) want = inS;
    const settled = this.k === this.cur, moved = (a, b, D) => !a || Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > D;
    const lim = want ? .02 + Math.min(Math.abs(want.o[2]), 8) * .035 + Math.max(0, want.D - 1) * .5 : 0;
    const from = this.at[this.cur], stale = !want || this.tag[this.cur] !== want.g.key || !from, fast = want && (stale || moved(from, want.o, lim * 6));
    if (this.job && !this.job.lo && fast && (stale ? this.job.key !== want.g.key : moved(this.job.o, want.o, lim * 6))) this.job = null;
    if (want && !this.job && settled && want.mapOK && (stale || moved(from, want.o, lim) || this.rt[this.cur].width < T.face)) this.job = this.cubeJob(want, fast);
    if (this.job && !SL.some(s => s === this.job.s && s.g?.key === this.job.key)) this.job = null;
    if (!stub) {
      if (this.atl < VARS.length || this.atl === undefined) { const n = force ? VARS.length : 1; for (let i = 0; i < n; i++) if ((this.atl ||= 0) < VARS.length) this.bakeAtlas(r, this.atl++); if (this.atl === VARS.length && gals) gals.u.atl.value = this.atlas.texture; }
      let did = false; for (const s of [act, ...SL.filter(s => s !== act)]) { if (!s?.g) continue; if (!did || force) did = this.picture(r, s, pix, force, dt) || did; }
      if (this.job && (!did || force)) { if (this.run(r, this.job, force)) this.cubeDone(); }
      if (force && want && want.mapOK && (this.tag[this.cur] !== want.g.key || moved(this.at[this.cur], want.o, 1e-6) || this.rt[this.cur].width < T.face)) { if (this.k !== this.cur) this.k = this.cur; this.job = this.cubeJob(want, false); this.run(r, this.job, true); this.cubeDone(); }
    }
    const st = dt / (this.rt[this.cur].width < T.face ? .14 : .45); this.k = force ? this.cur : this.k < this.cur ? Math.min(this.cur, this.k + st) : Math.max(this.cur, this.k - st);
    const cs = SL.find(s => s.g && s.g.key === this.tag[this.cur]), inside = cs && cs.D < (this.on > .5 ? 1.34 : 1.24); const go = inside ? 1 : !cs || cs.ready ? 0 : this.on; this.on = force ? go : this.on < go ? Math.min(go, this.on + st) : Math.max(go, this.on - st);
    this.mu.k.value = this.k; this.mu.g.value = gain; this.mu.on.value = this.on; this.mesh.visible = gain > .01 && this.on > .003;
    { const w = [0, 1].map(i => this.tag[i] === 'mw' && this.at[i]?.real || 0); this.realNow = w[0] * (1 - this.k) + w[1] * this.k; }
    // the pictures
    for (const s of SL) {
      if (!s.g) { s.mesh.visible = false; continue; } const inR = s.g.d.name === 'LMC' || s.g.d.name === 'SMC' ? this.on * this.realNow : 0, share = this.on * ((this.tag[0] === s.g.key ? 1 - this.k : 0) + (this.tag[1] === s.g.key ? this.k : 0)), far = s === g0 ? 1 : s.out ? 0 : 1 - sm(24, 31, s.D * s.g.far), aim = s.ready || share > .5 ? far : 0; s.w = force ? aim : s.w < aim ? Math.min(aim, s.w + dt / .6) : Math.max(aim, s.w - dt / .6);
      s.k = force ? s.cur : s.k < s.cur ? Math.min(s.cur, s.k + dt / .22) : Math.max(s.cur, s.k - dt / .22); const U = s.u, v = Math.min(1, s.w) * (1 - share) * (1 - inR) * gain; s.mesh.visible = v > .004 && s.ready; s.hide = Math.max(s.w, share); // the far picture stays off while the inside view shows this galaxy
      if (!s.mesh.visible) continue;
      const w = s.view[s.cur], C = s.o, L = Math.hypot(...C), big = Math.max(1, 3 * pix * L / 18), t = L * w.tan * 1.02; U.t0.value = (s.rt[0] || s.rt[1]).texture; U.t1.value = (s.rt[1] || s.rt[0]).texture; U.k.value = s.k; U.g.value = v * big ** -1.1 * (1 + this.adapt * .15);
      const Z = nrm(C.map(x => -x)), X = perp(Z), Y = cross(X, Z); U.C.value.set(-C[0] / L, -C[1] / L, -C[2] / L); U.A.value.set(...X).multiplyScalar(t); U.B.value.set(...Y).multiplyScalar(t); U.big.value = big;
      // positions on the picture plane are in galaxy units; the drawn ones are divided by the distance
      U.C.value.multiplyScalar(L); s.view.forEach((q, i) => { if (!q) return; U['P' + i].value.copy(q.P); U['o' + i].value.set(...q.o); }); const sc = 1 / L; U.W.value.set(s.M[0][0] * sc, s.M[1][0] * sc, s.M[2][0] * sc, s.M[0][1] * sc, s.M[1][1] * sc, s.M[2][1] * sc, s.M[0][2] * sc, s.M[1][2] * sc, s.M[2][2] * sc);
    }
    { const real = this.uR.real.value, d = Math.hypot(this.gp[0] + SUN_GC / 1000, this.gp[1], this.gp[2]); if (d < .6) this.realUp = true; else if (real && this.realUp && d > 2.5) { real.dispose(); this.realUp = false; } }
    for (const s of SL) if (s.g && s.ready && s.D < .9 && !s.job && s.k === s.cur && this.on === 1 && this.tag[this.cur] === s.g.key && this.k === this.cur) { s.rt.forEach(t => t?.dispose()); s.rt = [null, null]; s.ready = false; s.mesh.visible = false; }
    this.haze.update(this.on * (this.realNow || 0) * gain, px);
    // single stars of the galaxy you are at
    this.pts.update(act, gain, px, this); this.field.update(act, gain, px);
    if (gals) { const h = gals.u.hide.value; for (let i = 0; i < 3; i++) { const s = SL[i + 1]; h[i].set(s?.g ? s.g.i : -1, s?.g ? s.hide || 0 : 0); } gals.u.expo.value = 1 + 2.4 * this.adapt; }
    // give the cube's memory back once you have been far from everything for a while
    this.idle = this.on > 0 || this.job || force ? 0 : this.idle + dt; if (this.idle > 15 && this.tag[this.cur]) { [...this.hi, ...this.lo].forEach(t => t.dispose()); this.tag = [null, null]; this.at = [null, null]; }
  }
  cubeJob(s, lo) { const i = 1 - this.cur, rt = (lo ? this.lo : this.hi)[i]; return { cube: true, lo, s, key: s.g.key, o: s.o.slice(), rt, n: rt.width, f: 0, x: 0, y: 0 }; }
  cubeDone() { const j = this.job; this.rt[1 - this.cur] = j.rt; (this.cur ? this.mu.t : this.mu.t2).value = j.rt.texture; this.cur = 1 - this.cur; this.tag[this.cur] = j.key; this.at[this.cur] = j.o; j.o.real = this.realK(j.s.g, j.o); this.job = null; }
  // keeps one galaxy's map and picture up to date. Returns true when it drew something
  picture(r, s, pix, force, dt) {
    const T = this.T; if (!s.mapOK) { if (s.g.d.E0) { s.map ||= texRT(2); s.mapOK = true; this.lookup(r, s); } else { s.map ||= texRT(T.map, true); s.job = s.job?.map ? s.job : { map: true, s, rt: s.map, n: T.map, x: 0, y: 0 }; if (this.run(r, s.job, force)) { s.job = null; s.mapOK = true; this.lookup(r, s); } if (!force) return true; } }
    if (s.job) { if (this.run(r, s.job, force)) { const j = s.job; s.job = null; s.cur = j.to; if (!s.ready) s.k = s.cur; s.ready = true; } if (!force) return true; }
    if (s.D < (s.ready ? 1.12 : 1.03) || s.k !== s.cur && !force) return false; const L = Math.hypot(...s.o), w = s.view[s.cur];
    if (s.ready && w) { const a = s.o, b = w.o, M = Math.hypot(...b), cs = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / L / M, tol = force ? 1e-5 : s === this.act ? .012 : .03; if (Math.acos(Math.min(1, cs)) < tol && Math.abs(L / M - 1) < tol * 1.6) return false; }
    const rb = 18.4, tan = L > rb * 1.05 ? Math.min(2.4, rb / Math.sqrt(L * L - rb * rb)) : 2.4, to = s.ready ? 1 - s.cur : 0, need = 2 * tan / pix * 1.05, n = [128, 256, 512, 768, 1024, 1280, 1600].find(v => v >= need) || 1600, size = Math.min(n, s === this.act ? T.imp : Math.min(T.imp, 768));
    if (s.rt[to]?.width !== size) { s.rt[to]?.dispose(); s.rt[to] = texRT(size); }
    const Z = nrm(s.o.map(x => -x)), X = perp(Z), Y = cross(X, Z); s.view[to] = { o: s.o.slice(), tan, B: 1, P: new THREE.Matrix3().set(X[0] / tan, X[1] / tan, X[2] / tan, Y[0] / tan, Y[1] / tan, Y[2] / tan, Z[0], Z[1], Z[2]) };
    s.job = { s, to, rt: s.rt[to], n: size, x: 0, y: 0, o: s.o.slice(), B: [X.map(v => v * tan), Y.map(v => v * tan), Z] };
    if (this.run(r, s.job, force)) { s.job = null; s.cur = to; if (!s.ready) s.k = to; s.ready = true; } return true;
  }
  // a small copy of the map comes back to the processor, so single stars sit where the light is
  lookup(r, s) { if (s.g.d.E0) { s.pick = new Uint8Array(4); return; } const n = 128, t = this.small ||= texRT(n), g = s.g; this.uC.map.value = s.map.texture; this.tile(r, this.mCopy, t, 0, 0, 0, n, n); const b = new Uint8Array(n * n * 4); if (TEST || par.has('test')) { r.readRenderTargetPixels(t, 0, 0, n, n, b); s.pick = b; } else r.readRenderTargetPixelsAsync(t, 0, 0, n, n, b).then(() => { if (s.g === g) s.pick = b; }).catch(() => { }); }
  galaxy(G, i) { const n = [G.nn[i * 3], G.nn[i * 3 + 1], G.nn[i * 3 + 2]], N = nrm(n), X = Math.hypot(N[0], N[1]) < 1e-3 ? [1, 0, 0] : nrm([N[1], -N[0], 0]), Y = cross(N, X), ty = GTYPES[G.t[i]], nm = G.names?.[i] || ''; let d; if (FAMOUS.some(f => f[0].test(nm))) d = design(ty, seedOf(nm), nm); else { const v = variant(G.t[i], i); d = v < 0 ? design(ty, seedOf('g' + i)) : { ...design(VARS[v][0], 900 + v * 17), flip: 1 }; if (v >= 0) d.flip = design(VARS[v][0], 900 + v * 17).flip; }
    return { i, key: 'g' + i, d, M: [X, Y, N], c: [G.p[i * 3], G.p[i * 3 + 1], G.p[i * 3 + 2]], R: G.r[i] * 1.12, far: 1.12, seed: (i * .61803) % 1, sb: clamp(10 ** (-.168 * (G.sb[i] - .6)), .35, 1.25) }; }
}
const FACE = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
const mulM = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]], perp = Z => nrm(Math.abs(Z[2]) < .97 ? cross([0, 0, 1], Z) : cross([0, 1, 0], Z));

// sixteen shapes shared by the tens of thousands of far galaxies; a galaxy keeps its shape when you come close
export const VARS = ['Sa', 'Sa', 'Sb', 'Sb', 'Sb', 'Sc', 'Sc', 'Sc', 'SBa', 'SBb', 'SBb', 'SBc', 'SBc', 'Irr', 'Irr', 'Irr'].map(t => [t]);
const VB = { 8: [0, 2], 9: [2, 3], 10: [5, 3], 11: [8, 1], 12: [9, 2], 13: [11, 2], 14: [13, 3] }; export const variant = (t, i) => { const q = VB[t]; return q ? q[0] + i % q[1] : -1; };

// ---------- single bright stars, clusters and glowing clouds
class Suns {
  constructor(q) { this.n = [3500, 10000, 18000][q]; this.u = { o: { value: new V3() }, W: { value: new THREE.Matrix3() }, px: { value: 1 }, a: { value: 1 }, sun: { value: 0 } }; const g = new THREE.BufferGeometry(); this.P = new THREE.BufferAttribute(new Float32Array(this.n * 3), 3); this.C = new THREE.BufferAttribute(new Uint8Array(this.n * 4), 4, true); g.setAttribute('position', this.P); g.setAttribute('cs', this.C);
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: `attribute vec4 cs;uniform vec3 o;uniform mat3 W;uniform float px,a,sun;varying vec3 vC;varying float vS;void main(){vec3 p=position-o;float d=length(p),L=cs.w*cs.w*40.,f=L/(d*d+.02);float s=clamp(1.6+sqrt(f)*1.5,1.6,5.5);vS=s;vC=cs.rgb*a*min(pow(f,.42)*1.05,1.2)*smoothstep(.015,.08,d);if(sun>0.)vC*=smoothstep(1.2,3.5,length(position-vec3(-8.178,0.,0.)));vec3 v=mat3(viewMatrix)*(W*(p/d));gl_Position=dot(vC,vec3(1.))<.02?vec4(2.,2.,2.,1.):projectionMatrix*vec4(v*100.,1.);${FAR}gl_PointSize=s*px;}`,
      fragmentShader: 'precision highp float;varying vec3 vC;varying float vS;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float c=smoothstep(min(1.,2.4/vS),0.,r)+pow(1.-r,3.)*.35;gl_FragColor=vec4(vC*c,1.);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -7; this.mesh.visible = false; }
  build(s) { // stars land where the map is bright
    const r = rng(seedOf(s.g.key)), P = this.P.array, C = this.C.array, d = s.g.d, b = s.pick, n = 128, gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()), sum = d.E0 ? null : new Float32Array(n * n); let t = 0;
    if (sum) for (let i = 0; i < n * n; i++) { const o = b[i * 4] / 255, y = b[i * 4 + 1] / 255, h = b[i * 4 + 3] / 255; const q = Math.hypot(i % n - 63.5, (i >> 7) - 63.5) / 64, z = .12 + .88 * sm(.04, .42, q); t += (y * y * 2.6 + h * h * 1.2 + o * o * .16) * z; sum[i] = t; }
    for (let i = 0; i < this.n; i++) {
      let c, L = .16 + .84 * r() ** 9, x, y, z; const halo = r() < (d.E0 ? 1 : .035);
      if (halo || t <= 0) { const q = d.E0 ? 1.2 + 14 * r() ** 1.7 : 1 + 13 * r() ** 2, a = gs(), e = gs(), f = gs(), l = q / Math.hypot(a, e, f); x = a * l; y = e * l * d.b2[3]; z = f * l * d.b2[2]; c = [1, .82, .58]; L *= .55; }
      else { const v = r() * t; let lo = 0, hi = n * n - 1; while (lo < hi) { const m = lo + hi >> 1; sum[m] < v ? lo = m + 1 : hi = m; } const k = lo * 4, Y = b[k + 1] ** 2, H = b[k + 3] ** 2, O = b[k] ** 2 * .16, w = r() * (Y * 2.6 + H * 1.2 + O); x = ((lo % n + r()) / n * 2 - 1) * RU; y = ((Math.floor(lo / n) + r()) / n * 2 - 1) * RU; c = w < Y * 2.6 ? r() < .1 ? [1, .72, .5] : [.62 + r() * .2, .78 + r() * .1, 1] : w < Y * 2.6 + H * 1.2 ? [1, .34, .46] : [1, .84, .64]; z = gs() * (c[2] > .95 ? d.h[1] : d.h[0]) * .9; }
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; for (let k = 0; k < 3; k++) C[i * 4 + k] = c[k] * 255; C[i * 4 + 3] = L * 255; }
    this.P.needsUpdate = this.C.needsUpdate = true;
  }
  update(s, gain, px, mw) { const on = s?.g && s.pick && s.D < 7 && gain > .4; if (on && this.key !== s.g.key) { this.key = s.g.key; this.build(s); } let a = on ? gain * (1 - sm(3.5, 7, s.D)) * (s.g.d.E0 || s.D < 1 ? 1 : .3 + .7 * sm(.05, .3, Math.abs(s.o[2]) / RU / s.D)) * Math.max(s.w * (s === mw.slots[0] ? 1 : 1), .0) : 0; if (on && s === mw.slots[0]) a *= sm(1.5, 5, Math.hypot(s.o[0] + SUN_GC / 1000, s.o[1], s.o[2])); this.mesh.visible = a > .01; if (!this.mesh.visible) return; const u = this.u, M = s.M; u.o.value.set(...s.o); u.W.value.set(M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]); u.px.value = px; u.a.value = a; u.sun.value = s === mw.slots[0] && s.D < 1 ? 1 : 0; }
}
// stars all around you when you are inside a galaxy, beyond the reach of the real star catalogue
class Field {
  constructor(q) { const n = [3000, 7000, 14000][q], r = rng(77), P = new Float32Array(n * 3), C = new Float32Array(n * 4); for (let i = 0; i < n; i++) { P.set([r(), r(), r()], i * 3); const t = r(), c = t < .3 ? [.66, .8, 1] : t < .6 ? [1, .97, .93] : t < .85 ? [1, .82, .6] : [1, .62, .4]; C.set([...c, .012 + r() ** 14], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('cs', new THREE.BufferAttribute(C, 4)); this.L = .5; this.u = { o: { value: new V3() }, W: { value: new THREE.Matrix3() }, px: { value: 1 }, a: { value: 1 }, den: { value: 1 }, z: { value: 0 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: `attribute vec4 cs;uniform vec3 o;uniform mat3 W;uniform float px,a,den,z;varying vec3 vC;varying float vS;void main(){vec3 p=fract(position-o)-.5;float d=length(p),f=cs.w/(d*d+1e-4);float s=clamp(1.5+sqrt(f)*.55,1.6,7.);vS=s;float h=fract(position.x*91.7+position.y*37.3);vC=cs.rgb*a*min(.16+f*.34,1.3)*smoothstep(.5,.36,d);bool cut=h>den*exp(-abs(z+p.z*.5)/.34)||d>.5;gl_Position=cut?vec4(2.,2.,2.,1.):projectionMatrix*vec4(mat3(viewMatrix)*(W*(p/d))*100.,1.);${FAR}gl_PointSize=s*px;}`,
      fragmentShader: 'precision highp float;varying vec3 vC;varying float vS;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float c=smoothstep(min(1.,2.4/vS),0.,r)*1.2+pow(1.-r,3.5)*.35;gl_FragColor=vec4(vC*c,1.);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5; this.mesh.visible = false; }
  update(s, gain, px) { let a = 0; if (s?.g && s.pick && s.D < 1.05) { const o = s.o, d = s.g.d, L = this.L, mw = s.g.key === 'mw'; let den = 1; if (!d.E0) { const x = clamp(Math.floor((o[0] / RU * .5 + .5) * 128), 0, 127), y = clamp(Math.floor((o[1] / RU * .5 + .5) * 128), 0, 127), k = (y * 128 + x) * 4, b = s.pick; den = clamp((b[k] ** 2 + b[k + 1] ** 2) / 9000 + .35, 0, 1); } else den = clamp(3 / (1 + Math.hypot(...o) ** 2 / 9), 0, 1); a = gain * sm(1.05, .9, s.D) * (mw ? sm(.9, 2.2, Math.hypot(o[0] + SUN_GC / 1000, o[1], o[2])) : 1); const u = this.u, M = s.M, f = v => v / L - Math.floor(v / L); u.o.value.set(f(o[0]), f(o[1]), f(o[2])); u.z.value = d.E0 ? 0 : o[2]; u.W.value.set(M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]); u.den.value = den; u.px.value = px; u.a.value = a; } this.mesh.visible = a > .01; }
}
// the faintest stars of our own sky, too many for the star list: placed where the measured glow is
class Haze {
  constructor(q) { this.u = { px: { value: 1 }, a: { value: 0 } }; const g = new THREE.BufferGeometry(); this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, uniforms: this.u, vertexShader: `attribute vec2 cs;uniform float px,a;varying vec3 vC;void main(){vC=mix(vec3(.72,.85,1.),vec3(1.,.80,.58),cs.y)*cs.x*a;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.);${FAR}gl_PointSize=(1.7+cs.x*.9)*px;}`, fragmentShader: 'precision highp float;varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(vC*(1.-r*r),1.);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -6; this.mesh.visible = false;
    fetch('sky/milkyway.bin').then(r => { if (r.ok) return r.arrayBuffer(); }).then(b => { if (!b) return; const v = new DataView(b), n = Math.min([5000, 11000, 16000][q], b.byteLength / 6 | 0), P = new Float32Array(n * 3), C = new Uint8Array(n * 2); for (let i = 0, o = 0; i < n; i++, o += 6) { const l = (.5 - v.getUint16(o, true) / 65536) * 2 * Math.PI, la = (.5 - v.getUint16(o + 2, true) / 65536) * Math.PI, c = Math.cos(la); P.set(fromGal([c * Math.cos(l), c * Math.sin(l), Math.sin(la)]), i * 3); C[i * 2] = v.getUint8(o + 4); C[i * 2 + 1] = v.getUint8(o + 5); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('cs', new THREE.BufferAttribute(C, 2, true)); this.ok = true; }).catch(() => { }); }
  update(a, px) { this.u.a.value = a * .75; this.u.px.value = px; this.mesh.visible = !!this.ok && a > .02; }
}
