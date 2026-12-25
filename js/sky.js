// Auroras, meteors and eclipses. Imports only three and solar.js, so shaders.js and bodies.js can import from here.
import * as THREE from 'three';
import { AU, RS, D, dirRD } from './solar.js';

const V3 = THREE.Vector3, V4 = THREE.Vector4, QT = THREE.Quaternion, PI = Math.PI;
const LOGZ = 'gl_Position.z=(log2(max(1e-6,gl_Position.w*8.+1.))*.04-1.)*gl_Position.w;';
const TONE = 'vec3 tone(vec3 x){x*=1.05;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rot = (q, v, s = 1) => { const x = q.x * s, y = q.y * s, z = q.z * s, w = q.w, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };   // s=-1: inverse
export const dirLL = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
const seedOf = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ====================================================================== light that ground, cloud and air shaders share
// uOc: up to three bodies that can cover the Sun (centre and radius in planet radii, body frame).
// uEc: Sun's angular radius, how many occluders, exposure (the eye adapting), strength of light bent through the first occluder's air.
export const skyUniforms = () => ({ uOc: { value: [new V4(), new V4(), new V4()] }, uEc: { value: new V4(.00465, 0, 1, 0) }, uFl: { value: new V4(0, 0, 2, 0) }, uFlC: { value: new V3() }, uEh: { value: 1 }, uSkyL: { value: new V3() } });
export const SKY_GL = /*glsl*/`
uniform vec4 uOc[3]; uniform vec4 uEc,uFl; uniform vec3 uFlC,uSkyL; uniform float uEh;
float eclCover(vec3 P,vec4 o){vec3 v=o.xyz-P;if(o.w<=0.||dot(v,aSun)<=0.)return 0.;float l=length(v),b=o.w/l,a=uEc.x,x=clamp((a+b-length(cross(v,aSun))/l)/(2.*min(a,b)),0.,1.);return x*x*(3.-2.*x)*min(1.,b*b/(a*a));}
float eclHaze(){return uEh;}
float eclVis(vec3 P){float v=1.-eclCover(P,uOc[0]);if(uEc.y>1.5)v*=1.-eclCover(P,uOc[1]);if(uEc.y>2.5)v*=1.-eclCover(P,uOc[2]);return v;}
vec3 eclipse(vec3 P){ // sunlight reaching P: the last sliver of a Sun is redder than the whole of it
  if(uEc.y<.5)return vec3(1.);
  float v=eclVis(P);vec3 r=mix(vec3(1.,.62,.4),vec3(1.),smoothstep(0.,.3,v))*v*uEc.z;
  if(uEc.w>0.){vec3 w=uOc[0].xyz-P;float l=length(w),b=uOc[0].w/l,q=length(cross(w,aSun))/l/max(b-uEc.x,1e-5);
    float in0=smoothstep(.10,0.,v);r+=uEc.w*in0*(mix(vec3(.15,.017,.004),vec3(.50,.115,.026),smoothstep(.1,1.05,q))+vec3(.05,.12,.24)*smoothstep(.86,1.06,q));}
  return r;}
vec3 eclAir(vec3 P){if(uEc.y<.5)return vec3(1.);float v=eclVis(P);return mix(mix(vec3(1.,.74,.52),vec3(1.,.50,.20),clamp(uEc.z*.1-.1,0.,1.)),vec3(1.),smoothstep(0.,.35,v))*v*uEc.z*(1.+(uEc.z-1.)*.30)+vec3(.0010,.0013,.0021)*(uEc.z-1.);}
vec3 eclGround(vec3 d,vec3 L,float t){ // adds shadow bands: faint ripples on the ground in the last seconds
  if(uEc.y<.5)return vec3(1.);vec3 e=eclipse(d);float v=eclVis(d),k=smoothstep(0.,.0015,v)*smoothstep(.035,.008,v)*step(1.02,uEc.z);
  if(k>0.){float a=dot(L,vec3(3.1,8.7,5.2))+t*9.,w=sin(dot(L,vec3(1.9,-.7,1.3)))*1.4+sin(dot(L,vec3(-.6,1.1,.4))*2.3)*.9;e*=1.+k*.34*sin(a*1.9+w)*(.6+.4*sin(a*.63-w));}return e;}
vec3 skyLight(vec3 d,vec3 n){vec3 c=uSkyL*(.55+.45*dot(n,d));if(uFl.w>0.){vec3 v=uFl.xyz-d;float l=dot(v,v);c+=uFlC*max(dot(n,v),0.)/sqrt(l)*uFl.w/(l+uFl.w*.2);}return c;}
`;

// ====================================================================== noise: smooth, tiling, half float so folds stay free of steps
let NOISE; function noiseTex() {
  if (NOISE) return NOISE; const N = 256, f = new Float32Array(N * N * 4), r = rng(11);
  const oct = [[[5, 1], [10, .48], [20, .22], [40, .07]], [[4, 1], [9, .48], [18, .22], [36, .07]], [[6, 1], [12, .6], [24, .3], [48, .2]], [[14, .8], [28, 1], [56, .8]]];
  oct.forEach((os, ch) => { for (const [o, w] of os) { const g = Array.from({ length: o * o }, () => { const a = r() * 2 * PI; return [Math.cos(a), Math.sin(a)]; }); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * o / N, v = y * o / N, X = u | 0, Y = v | 0, p = u - X, q = v - Y, X1 = (X + 1) % o, Y1 = (Y + 1) % o, s = p * p * p * (p * (p * 6 - 15) + 10), t = q * q * q * (q * (q * 6 - 15) + 10), a = g[Y * o + X], b = g[Y * o + X1], c = g[Y1 * o + X], d = g[Y1 * o + X1]; const e = a[0] * p + a[1] * q, h = b[0] * (p - 1) + b[1] * q, i = c[0] * p + c[1] * (q - 1), j = d[0] * (p - 1) + d[1] * (q - 1); f[(y * N + x) * 4 + ch] += w * 1.5 * (e + (h - e) * s + (i - e) * t + (e - h - i + j) * s * t); } } });
  const mips = []; let a = f, n = N; for (; ;) { mips.push({ data: Uint16Array.from(a, THREE.DataUtils.toHalfFloat), width: n, height: n }); if (n === 1) break; const m = n >> 1, b = new Float32Array(m * m * 4); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let c = 0; c < 4; c++) b[(y * m + x) * 4 + c] = (a[(2 * y * n + 2 * x) * 4 + c] + a[(2 * y * n + 2 * x + 1) * 4 + c] + a[((2 * y + 1) * n + 2 * x) * 4 + c] + a[((2 * y + 1) * n + 2 * x + 1) * 4 + c]) / 4; a = b; n = m; }
  const t = NOISE = new THREE.DataTexture(mips[0].data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.mipmaps = mips; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

// ====================================================================== auroras
// Every point is mapped down its magnetic field line to a flat map around the pole. A curtain is a wavy line on that map, so it
// stands upright along the field, folds, and meets overhead in a corona with no special case. Between two samples of the ray the
// distance to the line is taken as linear and its glow integrated exactly, which is why a dozen steps give thin, unbroken curtains.
const auroraVS = /*glsl*/`uniform mat3 uM;uniform vec3 uC,uH;uniform float uR;varying vec3 vR;
void main(){vec3 v=position*(1.+uH.y)*1.003-uC;float l=length(v);vec3 rd=v/l;float b=dot(uC,rd),c2=dot(uC,uC),t=l,rc=sqrt(c2);
 vec3 m=uC-rd*b;float d2=dot(m,m);
 if(rc>1.+uH.y){float q=(1.+uH.y)*(1.+uH.y)-d2;t=max(-b-sqrt(max(q,0.)),.002);}   // depth of the near side of the glow, so hills and the cockpit hide it but the planet does not
 else if(rc>1.+uH.x)t=min(l,.01);
 else {float q=(1.+uH.x)*(1.+uH.x)-d2;t=min(l,-b+sqrt(max(q,0.)));}
 vR=rd*t;gl_Position=projectionMatrix*viewMatrix*vec4(uM*(vR*uR),1.);${LOGZ}}`;
const auroraFS = /*glsl*/`precision highp float;varying vec3 vR;uniform float uNs;uniform sampler2D nz;
uniform vec3 uC,uH,uSn,uLo,uMi,uHi;uniform vec4 uO,uK,uW,uA,uT,uX;uniform vec4 uSp[3];uniform vec2 uL;${TONE}
// uH: bottom, top (planet radii). uO: ring centre xy, ring radius, arc spacing. uK: noise scales, warps. uW: thin width, soft width, field exponent, strip mode. uA: activity, day floor, fringe, gain. uT: drifts
vec3 F(vec2 q,float foot,out vec4 w1,out vec4 w2){
 vec2 e=q-uO.xy;w1=textureLod(nz,e*uK.x+uT.xy,log2(max(foot*uK.x*256.,1.)));w2=textureLod(nz,e*uK.y+w1.ba*.22+uT.zw,log2(max(foot*uK.y*256.,1.)));
 float r=(uW.w>.5?e.y:length(e))-uO.z;return vec3(r+uK.z*w1.r+uK.w*w2.r,r+uO.w+uK.z*(w1.r*.72+w1.g*.45)+uK.w*w2.g*1.2,r+uO.w*2.3+uK.z*(w1.g*.9-w1.r*.3)+uK.w*(w2.r-w2.g)*.9);}
vec3 G(vec3 x){return x/sqrt(1.+x*x);}
vec3 band(vec3 a,vec3 b,vec3 w){vec3 d=b-a,m=(a+b)*.5/w;vec3 s=vec3(lessThan(abs(d),w*.05));vec3 o=1.+m*m;return mix((G(b/w)-G(a/w))/mix(d,vec3(1.),s),1./(w*o*sqrt(o)),s);}
void main(){
 vec3 rd=normalize(vR);float px=length(fwidth(rd))*.6,b=dot(uC,rd);vec3 m=uC-rd*b;float d2=dot(m,m),rc=length(uC),rp=sqrt(d2),top=1.+uH.y,bot=1.+uH.x;if(rp>top)discard;
 bool hit=b<0.&&rp<.9985,dn=b<0.&&rc>max(bot,rp),up=!hit&&!(b>=0.&&rc>=top);if(!dn&&!up)discard;
 float lo=max(bot,rp),hd=min(rc,top),lu=b<0.?lo:max(bot,rc);
 #define QF(p) ((p).xy*pow(dot(p,p),uW.z))
 float tA=dn?-b-sqrt(max(hd*hd-d2,0.)):-b+sqrt(max(lu*lu-d2,0.)),tZ=up?-b+sqrt(max(top*top-d2,0.)):-b-sqrt(max(lo*lo-d2,0.)),tM=dn&&up?-b:(tA+tZ)*.5;
 vec3 pA=uC+rd*tA,pM=uC+rd*tM,pZ=uC+rd*tZ;vec2 qA=QF(pA)-uO.xy,qM=QF(pM)-uO.xy,qZ=QF(pZ)-uO.xy;
 if(uW.w<.5){ // skip rays that never come near the oval
  float far=max(length(qA),max(length(qM),length(qZ))),near=1e9;vec2 s=qM-qA;near=min(near,length(qA+s*clamp(-dot(qA,s)/max(dot(s,s),1e-9),0.,1.)));s=qZ-qM;near=min(near,length(qM+s*clamp(-dot(qM,s)/max(dot(s,s),1e-9),0.,1.)));
  float mg=uK.z*.7+uK.w+uW.y*3.;if(near>uO.z+mg||far<uO.z-uO.w*2.3-mg&&uX.w<.5)discard;
 }else if(uC.z<0.&&rc<bot||max(pA.z,pZ.z)<.0)discard;
 float tE=-b-sqrt(max(lo*lo-d2,0.)),tL=-b+sqrt(max(lu*lu-d2,0.));
 // Samples sit on fixed rings of field lines round the viewer (evenly spaced in log distance), the same for every ray.
 // All pixels up a curtain then see the same folds, so curtains stand straight instead of breaking into rungs.
 vec2 qc0=QF(uC);
 #define SF(t) max(length(QF(uC+rd*(t))-qc0),1e-8)
 bool two=dn&&up,sec=!dn;float t=max(dn?tA:tL,0.),te=dn?tE:tZ,s=SF(t),sE=SF(te),s1=two?SF(tL):0.,s2=two?SF(tZ):0.;float sr=s;s=max(s,uL.y);
 float ln=log(max(sE/s,1.))+(two?log(max(s2/s1,1.)):0.),dl=max(uL.x,ln/(uNs-1.)),un=((dn?tE-tA:0.)+(up?tZ-tL:0.))/(uNs-2.);bool rings=uL.x>0.,ok=false;
 vec3 sum=vec3(0.);vec3 fa,fb;vec4 w1,w2,wp=vec4(0.);float ta=0.;
 for(int i=0;i<ST+4;i++){if(float(i)>=uNs+4.)break;
  vec3 p=uC+rd*t;float r=length(p);vec2 q=QF(p);float foot=max(px*t,rings?s*dl*.42:un*.12);
  fb=F(q,foot,w1,w2);
  if(ok&&t>ta){
   // where a curtain is crossed, look once more half way so its folds stay smooth
   bool cr=any(lessThan(abs(fa+fb),abs(fb-fa)*1.5+uW.x*10.));vec3 f0=fa,f1=fb;float t0=ta,t1=t;vec4 wA=wp,wB=w1;vec3 er=vec3(0.);
   if(cr){vec4 a1,a2;vec3 g=clamp(-fa/mix(fb-fa,vec3(1.),vec3(equal(fb,fa))),0.,1.);bvec3 y=lessThan(fa*fb,vec3(0.));t1=mix(ta,t,clamp(y.x?g.x:y.y?g.y:y.z?g.z:.5,.06,.94));vec3 h=uC+rd*t1;f1=F(QF(h),foot*.5,a1,a2);wB=a1;er=(f1-mix(fa,fb,(t1-ta)/(t-ta)))*.25;er*=er;}
   for(int hs=0;hs<2;hs++){
    float dt=t1-t0;vec3 wd=sqrt(uW.x*uW.x+px*px*t1*t1*1.1+er);vec4 wm=(wA+wB)*.5;
    vec3 th=band(f0,f1,wd)*dt,wi=band(f0,f1,vec3(uW.y))*dt; // thin sheets, and the soft glow round them
    vec3 z=clamp(-f0/mix(f1-f0,vec3(1.),vec3(equal(f1,f0))),0.,1.);
    vec3 ph=uC+rd*((t0+t1)*.5);vec2 e=QF(ph)-uO.xy;float lr=length(e),mid=uW.w>.5?1.:mix(uA.y,1.,smoothstep(-.55,.75,dot(e,uX.xy)/lr));
    float bz=smoothstep(-.30,.42,wm.b),nt=smoothstep(.16,-.10,dot(ph,uSn)/length(ph));vec3 am=vec3(1.,.62,.42)*mix(.18,1.5,bz);if(uW.w>.5)am*=smoothstep(.08,.40,wm.a+wm.b*.5);
    for(int c=0;c<3;c++){float s=th[c]*am[c],sw=wi[c]*am[c];if(s+sw<.004)continue;
     float tc=mix(t0,t1,z[c]);vec3 pc=uC+rd*tc;float x=clamp((length(pc)-bot)/(top-bot),0.,1.);vec2 qc=QF(pc)-uO.xy;float fl=log2(max(px*tc*uX.z*256.,1.))+(rc>top?.9:0.);
     vec4 g=textureLod(nz,qc*uX.z+uT.zw*2.3,fl),g2=textureLod(nz,qc*uX.z*.37-uT.zw*1.4+.31,fl-1.);
     float ray=clamp(.46+g.a*.85+g2.a*.75,0.,1.6),kk=mix(11.,3.5,clamp(ray*.8,0.,1.));ray=ray*ray;
     float md=smoothstep(0.,.028,x)*(exp(-x*kk)*.62+.75*exp(-x*19.)),hi=smoothstep(.12,.45,x)*exp(-x*2.2)*smoothstep(1.,.70,x),fr=exp(-pow((x-.006)/.011,2.))*uA.z*(.10+.34*ray);
     float sk=smoothstep(0.,.05,x)*exp(-x*9.);
     sum+=nt*mid*(s*(uMi*md*(.34+1.05*ray)+uHi*hi*(.07+.30*ray)+uLo*fr)+sw*.085*(.5+ray*.5)*(uMi*sk+uHi*hi*.5));
    }
    if(!cr)break;f0=f1;f1=fb;t0=t1;t1=t;wA=wB;wB=w1;
   }
   if(uX.w>.5)for(int c=0;c<3;c++){vec2 d=q-uSp[c].xy;float x=clamp((r-bot)/(top-bot),0.,1.);sum+=uMi*uSp[c].w*exp(-dot(d,d)/(uSp[c].z*uSp[c].z))*(t-ta)/(top-bot)*exp(-x*5.)*8.;}
  }
  wp=w1;  fa=fb;ta=t;ok=true;
  if(t>=te-1e-7){if(sec||!up)break;sec=true;ok=false;t=tL;te=tZ;s=sr=s1;continue;}
  if(!rings){t=min(t+un,te);continue;}
  float sn=exp((floor(log(s)/dl+1e-3)+1.)*dl),tg=t>0.?t*sn/s:t+un*.2,t0=t,S0=sr,Sg;
  for(int h=0;h<2;h++){Sg=SF(tg);float g=(sn-Sg)*(tg-t0)/(abs(Sg-S0)>1e-9?Sg-S0:1e9);t0=tg;S0=Sg;tg=clamp(tg+g,t,te+un);}
  if(!(tg>t))tg=t+un;if(tg>=te){t=te;s=sr=SF(t);}else{t=tg;s=sr=sn;}
 }
 float ext=1.;if(rc<bot){float mu=max(dot(rd,uC)/rc,0.);ext=exp(-uH.z/(mu+.03));}
 sum*=uA.w*ext;sum=sum/(1.+dot(sum,vec3(.2126,.7152,.0722))*.42);   // soft shoulder keeps colour in the brightest folds
 vec3 c=tone(sum);float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(max(c+(h-.5)/255.,0.),0.);
}`;

const GREEN = [.13, 1, .20], RED = [.85, .07, .30], VIOL = [.42, .22, 1], PINK = [1, .28, .72];
// pole: magnetic north in body latitude and longitude. h: bottom and top (km). ring, gap, off: oval size, arc spacing, shift toward midnight. w: curtain and glow widths. n: noise scales. a: warps. (in planet radii)
const EARTHLIKE = { h: [96, 430], ring: .375, gap: .017, off: .06, w: [.00030, .0045], n: [1.9, 13, 46], a: [.050, .0100], lo: PINK, mi: GREEN, hi: RED, gain: 1.7, day: .10, ex: .11 };
export const AURORA = {
  Earth: { ...EARTHLIKE, pole: [80.8, -72.6], act: .8 },
  Jupiter: { h: [180, 2300], pole: [80, 159], ring: .285, gap: .030, off: .012, w: [.0011, .011], n: [2.2, 11, 30], a: [.050, .010], lo: [1, .35, .75], mi: [.36, .34, 1], hi: [.72, .22, .95], gain: .42, day: .75, act: 1.15, ex: .05, spots: ['Io', 'Europa', 'Ganymede'] },
  Saturn: { h: [250, 2600], pole: [89.9, 0], ring: .27, gap: .022, off: .02, w: [.0011, .010], n: [2.4, 11, 30], a: [.034, .009], lo: [1, .25, .35], mi: [1, .30, .52], hi: [.52, .25, 1], gain: .26, day: .6, act: .8, ex: .05 },
  Uranus: { h: [300, 2600], pole: [31, 60], ring: .34, gap: .05, off: .03, w: [.002, .016], n: [2.6, 10, 26], a: [.12, .02], lo: VIOL, mi: [.25, .75, 1], hi: [.45, .4, 1], gain: .13, day: .4, act: .7, ex: .05 },
  Neptune: { h: [300, 2600], pole: [43, 70], ring: .36, gap: .05, off: .03, w: [.002, .016], n: [2.6, 10, 26], a: [.12, .02], lo: VIOL, mi: [.25, .45, 1], hi: [.6, .3, 1], gain: .13, day: .4, act: .7, ex: .05 },
  Mars: { h: [84, 260], pole: [-48, 176], strip: 1, ring: -.10, gap: .16, off: 0, w: [.0018, .022], n: [1.5, 9, 40], a: [.10, .018], lo: [.3, .4, 1], mi: [.22, .85, .62], hi: [.35, .3, 1], gain: .17, day: 1, act: .7, ex: .16 },
};
export function auroraOf(b) { // imagined worlds: air plus an active cool star
  if (b._au !== undefined) return b._au; if (b.sys?.sol) return b._au = AURORA[b.n] || null; const st = b.sys?.star, a = b.atm; if (!a || !st) return b._au = null;
  const r = rng(seedOf(b.n + 'aurora')), cool = st.T < 4100, lucky = r(); if (lucky > (cool ? .9 : .4)) return b._au = null;
  const gas = b.kind === 'gas', H = Math.min(a.H, b.R * .006), pal = b.sea !== undefined || r() < .25 ? [PINK, GREEN, RED] : [[VIOL, [.25, .5, 1], [.8, .25, 1]], [[1, .5, .3], [1, .28, .42], [.55, .25, 1]], [[.3, .5, 1], [.15, .95, .8], [.4, .35, 1]], [PINK, [.75, .95, .3], [1, .25, .3]]][Math.floor(r() * 4)];
  const s = cool ? 1 : .6; return b._au = { ...EARTHLIKE, ...(gas ? { w: [.0011, .012], n: [2.2, 11, 30] } : {}), h: [H * 11 / 1e3, H * 46 / 1e3], pole: [90 - r() * 28, r() * 360], ring: .30 + r() * .22 * s, gap: .02 + r() * .02, lo: pal[0], mi: pal[1], hi: pal[2], gain: .34, day: cool ? .55 : .2, act: .7 + s * .6 };
}

class Aurora {
  constructor(scene, q) {
    this.u = { nz: { value: noiseTex() }, uM: { value: new THREE.Matrix3() }, uC: { value: new V3() }, uH: { value: new V3() }, uR: { value: 1 }, uSn: { value: new V3() }, uLo: { value: new V3() }, uMi: { value: new V3() }, uHi: { value: new V3() }, uO: { value: new V4() }, uK: { value: new V4() }, uW: { value: new V4() }, uA: { value: new V4() }, uT: { value: new V4() }, uX: { value: new V4() }, uL: { value: new THREE.Vector2() }, uSp: { value: [new V4(), new V4(), new V4()] } };
    this.q = q; this.u.uNs = { value: 0 }; this.load = 1; this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ defines: { ST: [8, 14, 26][q] }, uniforms: this.u, vertexShader: auroraVS, fragmentShader: auroraFS, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.b = null; this.glow = 0; this.force = null; this.q = q;
  }
  set load(k) { const m = [8, 14, 26][this.q]; this.steps = k > .85 ? m : k > .7 ? Math.max(7, Math.round(m * .72)) : Math.max(6, Math.round(m * .52)); this.u.uNs.value = this.steps; }   // fewer samples when the frame rate dips
  frame(b, c) { // magnetic frame in the body's stretched space (flattened planets are spheres there)
    const fz = 1 / (1 - (b.flat || 0)), z = dirLL(...c.pole), x = nrm(cross([0, 0, 1], z)), y = cross(z, x); this.b = b; this.fz = fz; this.X = c.strip ? x : x; this.Y = y; this.Z = z;
  }
  toMag(p) { const q = [p[0], p[1], p[2] * this.fz]; return [dot(q, this.X), dot(q, this.Y), dot(q, this.Z)]; }
  update(b, cam, sun, time, sys) { // cam: metres in the body frame; sun: unit vector there
    this.glow = 0; const c = b && auroraOf(b), m = this.mesh; if (!c) { m.visible = false; return; }
    if (this.b !== b) this.frame(b, c); const u = this.u, R = b.R, k = this.toMag(cam).map(v => v / R), rc = len(k), s = nrm(this.toMag(sun)), fade = sm(9, 6.5, rc);
    // substorms: slow swell, sudden brightening, slow recovery
    const T = time + seedOf(b.n) % 500, cyc = (T / 210) % 1, burst = this.force ?? (sm(.42, .47, cyc) * (1 - sm(.55, .97, cyc)) + .25 * (.5 + .5 * Math.sin(T * .031))), act = c.act * (.62 + .75 * burst);
    const inAir = rc < 1 + c.h[0] * 1e3 / R, e = dot(k, s) / rc, seen = b.kind === 'gas' ? 1 : inAir ? sm(-.05, -.19, e) + (1 - sm(-.19, -.05, e)) * 0 : 1;
    if (fade * seen * act < .004) { m.visible = false; return; }
    // from the ground there is nothing to draw when the oval is far below the horizon
    const cq = [k[0] * rc ** -1.5, k[1] * rc ** -1.5], nd = [-s[0], -s[1]], nl = Math.hypot(...nd) || 1; nd[0] /= nl; nd[1] /= nl; const off = c.off * (.75 + .5 * burst) * clamp(nl * 1.6), ring = c.ring + .030 * burst * (c.strip ? 0 : 1);
    const rho = Math.hypot(cq[0] - nd[0] * off, cq[1] - nd[1] * off); if (inAir && !c.strip && (rho > ring + .36 || rho < ring - .42)) { m.visible = false; return; }
    m.visible = true; m.renderOrder = rc < 1 + Math.min(.5 * c.h[0] * 1e3 / R, (b.atm?.H || 0) * 7 / R) ? 3 : 6.5;   // behind cloud and sky from below, in front from above
    const q = b.quat, o = u.uM.value, w = [this.X, this.Y, this.Z].map(a => rot(q, [a[0], a[1], a[2] / this.fz])); o.set(w[0][0], w[1][0], w[2][0], w[0][1], w[1][1], w[2][1], w[0][2], w[1][2], w[2][2]);
    u.uC.value.set(...k); u.uR.value = R; u.uH.value.set(c.h[0] * 1e3 / R, c.h[1] * 1e3 / R, c.ex); u.uSn.value.set(...s); u.uLo.value.set(...c.lo); u.uMi.value.set(...c.mi); u.uHi.value.set(...c.hi);
    u.uO.value.set(nd[0] * off, nd[1] * off, ring, c.gap); u.uK.value.set(c.n[0], c.n[1], c.a[0], c.a[1] * (.75 + .6 * burst)); u.uW.value.set(c.w[0], c.w[1], c.strip ? -.5 : -.75, c.strip ? 1 : 0);
    u.uA.value.set(act, c.day, sm(.25, 1, burst) * 2.2 + .15, c.gain * act * fade * seen * (inAir && !c.strip ? sm(.22, .06, Math.abs(rho - ring)) : 1)); const v = .00042 * c.n[1]; u.uT.value.set((T * .00016 * c.n[0]) % 1, (T * .00011 * c.n[0] + .37) % 1, (T * v) % 1, (T * v * .62) % 1); u.uX.value.set(nd[0], nd[1], c.n[2], 0);
    { const h = rc - 1, a = c.h[0] * 1e3 / R, z = c.h[1] * 1e3 / R, n = this.steps - 1, hz = Math.acos(1 / (1 + z)) + (h < z * 1.02 ? Math.acos(1 / rc) : 0);   // spacing and start of the sampling rings
      if (h < a * .95) u.uL.value.set(Math.log((z - h) / (a - h)) / n, 0); else if (h < z * 2.2) { const s0 = Math.max(.6 * a, (h - z) * .6); u.uL.value.set(Math.log(Math.max(4, Math.min(.9, hz * 1.4) / s0)) / n, s0); } else u.uL.value.set(h > 40 ? -1 : Math.log((h - a) / (h - z)) * 2.5 / n, 0); }
    if (c.spots && sys) c.spots.forEach((n, i) => { const o = sys.body(n), p = o && this.toMag(rot(q, sub(o.pos, b.pos), -1)); if (!p) return; const h = Math.hypot(p[0], p[1]), z = p[2], L = len(p) / R, sc = Math.sqrt(1 / L), g = Math.sign(k[2]) || 1; u.uSp.value[i].set(p[0] / h * sc * .96, p[1] / h * sc * .96, .0065, [1.5, .5, .6][i]); u.uX.value.w = 1; });
    if (inAir && !c.strip) this.glow = Math.exp(-(((rho - ring + .02) / .075) ** 2)) * act * seen; else if (c.strip && inAir) this.glow = .12 * Math.exp(-((Math.hypot(...cq) / .5) ** 2)) * seen; this.c = c; this.burst = burst;
  }
}

// ====================================================================== meteors
export const SHOWERS = [ // name, month, day of peak, width in days, meteors an hour at best, radiant right ascension and declination, km/s
  ['Quadrantids', 1, 3.9, .7, 110, 230, 49, 41], ['Lyrids', 4, 22.6, 1.6, 20, 271, 34, 49], ['Eta Aquariids', 5, 6, 5, 50, 338, -1, 66], ['Perseids', 8, 12.9, 3.2, 100, 48, 58, 59],
  ['Orionids', 10, 21.5, 4.5, 25, 95, 16, 66], ['Leonids', 11, 17.7, 1.8, 30, 152, 22, 71], ['Geminids', 12, 14.1, 2.4, 150, 112, 33, 35], ['Ursids', 12, 22.6, 1.3, 14, 217, 76, 33]];
export function showersAt(JD) { const y = new Date((JD - 2440587.5) * 864e5).getUTCFullYear(), o = []; for (let i = 0; i < SHOWERS.length; i++) { const s = SHOWERS[i]; let d = JD - (Date.UTC(y, s[1] - 1, 1) / 864e5 + 2440587.5 + s[2] - 1); if (d > 183) d -= 365.25; if (d < -183) d += 365.25; const k = Math.exp(-.5 * (d / s[3]) ** 2); if (k > .03) o.push([s, k]); } return o; }

const meteorVS = /*glsl*/`attribute vec4 a0,a1,a2;attribute vec3 a3;uniform mat3 uB;uniform vec3 uOf;uniform float uT,uPx;
varying vec4 vA;varying vec3 vC;varying vec4 vK;varying float vQ;
float hn(float x){return fract(sin(x*127.1)*43758.5453);}float ns(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hn(i),hn(i+1.),f)*2.-1.;}
void main(){ // a0: start, birth time. a1: path, seconds. a2: kind, brightness, seed, share of the path that glows behind the head
 float age=uT-a0.w,u=position.x,y=position.y,k=a2.x;vC=a3;vA=vec4(0.);vQ=u;gl_Position=vec4(2.,2.,2.,1.);if(a2.y<=0.||age<0.)return;
 float f=age/a1.w;vec3 S=uB*(a0.xyz+uOf),V=uB*a1.xyz;
 if(k<.5){ // meteor or fragment
  if(f>1.45)return;float s=min(f*(1.12-.12*f),1.),st=max(0.,s-a2.w*min(1.,f*3.));vec3 H=S+V*s,B=S+V*st;float d=length(H);vec3 n=H/d,tv=H-B;tv-=n*dot(tv,n);float La=length(tv)/d;
  vec3 fw=La>1e-6?tv/(La*d):normalize(cross(n,vec3(.3,.8,.5))),sd=cross(fw,n);
  float env=smoothstep(0.,.10,f)*(1.-smoothstep(.93,1.06,f)),fl=1.+2.4*pow(max(ns(s*9.+a2.z*61.),0.),3.)*smoothstep(.25,.7,f)+1.8*exp(-pow((s-.86)/.045,2.)),hb=a2.y*env*fl;
  float pad=(.0045+.020*sqrt(a2.y))*mix(.40,1.,smoothstep(1.4,2.6,a2.y))*mix(.45,1.,smoothstep(0.,.07,La))*(1.+a2.y*.22)*min(1.,2.5e5/d+.18);vec3 p=mix(B,H,u);float al=-(1.-u)*La;if(u<=0.){p-=fw*pad*d;al-=pad;}if(u>=1.){p+=fw*pad*d;al+=pad;}
  p+=sd*y*pad*d;vA=vec4(al,y*pad,La,pad);vK=vec4(0.,hb,a2.y*(1.-smoothstep(1.,1.45,f)),mix(st,s,u)*7.+a2.z*61.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }else if(k<1.5){ // glowing train that the high winds twist and spread
  if(f>1.)return;vec3 c=S+V*u,n=normalize(c),t=normalize(V),q=normalize(cross(t,n)),z=cross(q,t);float d=length(c),g=age*age/(age+1.5),sp=a2.z*31.;
  float wn=7.;vec3 of=wn*(q*(ns(u*3.+sp)*52.+ns(u*8.+sp*2.+age*.05)*16.+ns(u*21.+sp)*5.)+z*(ns(u*3.4+sp+9.)*46.+ns(u*9.+sp)*13.)+t*ns(u*5.+sp)*20.)*g;vec3 p=c+of;
  float du=.02;vec3 c2=S+V*(u+du),o2=wn*(q*(ns((u+du)*3.+sp)*52.+ns((u+du)*8.+sp*2.+age*.05)*16.+ns((u+du)*21.+sp)*5.)+z*(ns((u+du)*3.4+sp+9.)*46.+ns((u+du)*9.+sp)*13.)+t*ns((u+du)*5.+sp)*20.)*g;
  vec3 tn=c2+o2-p;tn-=n*dot(tn,n);vec3 sd=normalize(cross(normalize(tn),n));float w=(80.+age*130.)*(.7+.5*ns(u*13.+sp));w=max(w,d*uPx*1.6);p+=sd*y*w;
  vA=vec4(u,y,clamp(age/6.,0.,1.),0.);vK=vec4(1.,a2.y*exp(-age/(a1.w*.33))*(1.-f)*smoothstep(0.,.08,u)*smoothstep(1.,.85,u)*(.55+.45*ns(u*17.+sp))*min(1.,(70./(70.+age*30.))+.42),age,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }else{ // impact on a world without air: flash, then dust thrown up in an arc
  if(f>1.)return;float d=length(S);vec3 n=S/d,z=normalize(V),q=normalize(cross(z,n)),up=cross(n,q);float r=max(length(V)*(1.-exp(-age*1.7)),d*.010);vec3 p=S+(q*y+(u*2.-1.)*mix(up,z,.7))*r*1.5;
  vA=vec4(y*1.5,(u*2.-1.)*1.5,age,a1.w);vK=vec4(2.,a2.y,r/d,a2.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }${LOGZ}}`;
const meteorFS = /*glsl*/`precision highp float;varying vec4 vA,vK;varying vec3 vC;varying float vQ;uniform float uPx,uF;${TONE}
float hn(float x){return fract(sin(x*127.1)*43758.5453);}float ns(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hn(i),hn(i+1.),f);}
void main(){vec3 c=vec3(0.);
 if(vK.x<.5){float x=vA.x,y=vA.y,L=max(vA.z,1e-5),pad=vA.w,pw=max(uPx,fwidth(y)*.7),edge=smoothstep(pad,pad*.7,abs(y))*smoothstep(-L-pad,-L*.8,x);
  float hs=max(pad*.026,pw*1.05),d=length(vec2(x<0.?x*.5:x,y)),e=max(0.,1.-d/pad);   // head: white core, coloured shell, wide faint glow
  float core=exp(-d*d/(hs*hs))*3.2,sh=exp(-d/(hs*2.4))*.95,hal=e*e*e*.07+pow(e,9.)*.22;c=(mix(vC,vec3(1.),.85)*core+mix(vC,vec3(1.),.18)*(sh+hal))*vK.y*edge;
  if(x<0.){float q=clamp(1.+x/L,0.,1.),fk=ns(vK.w)*.6+ns(vK.w*2.7+3.)*.4,w=max(pad*.034*(.22+.78*q)*(.75+.5*fk),pw*.75),a=exp(-y*y/(w*w)),fa=q*q*min(1.,pad*.034/(w*.9)+.4)*edge;
   vec3 tc=mix(vec3(.20,1.,.40),vC,smoothstep(.0,.45,q));tc=mix(tc,mix(vec3(1.,.58,.20),vec3(1.),.5),smoothstep(.55,1.,q)*.75);
   float gl=exp(-abs(y)/(w*2.6))*.30+exp(-abs(y)/(w*7.))*.07;c+=(mix(tc,vec3(1.),a*.45*q)*a*2.3+mix(vC,vec3(1.,.55,.2),.35)*gl)*fa*vK.z*(.45+.95*fk)*smoothstep(0.,-min(pad*.35,L*.3),x);}
 }else if(vK.x<1.5){float y=abs(vA.y),k=vA.z,o=mix(exp(-y*y*7.),exp(-pow((y-.52)/.20,2.))*.8+exp(-y*y*3.)*.28,k)*(1.-smoothstep(.8,1.,y));c=mix(vC,vec3(.95,.72,.35),clamp(vK.z*.06,0.,.55))*o*vK.y;
 }else{vec2 p=vA.xy;float t=vA.z,r=length(p),px=fwidth(p.x);float w=max(.045,px*1.2),fl=exp(-t*5.5);c=vec3(1.,.93,.78)*(exp(-r*r/(w*w))*5.*fl+pow(max(0.,1.-r/1.4),5.)*1.1*fl);c+=vec3(1.,.34,.10)*exp(-r*r/(w*w*.6))*exp(-t*.9)*1.4;
  if(p.y>0.){float a=atan(p.x,p.y),ej=smoothstep(1.,.82,r)*smoothstep(.15,.95,r)*smoothstep(1.05,.75,abs(a))*(.4+.9*ns(a*17.+vK.w*50.));c+=vec3(.55,.52,.48)*ej*.22*exp(-t*1.1)*(.15+uF);}c*=vK.y;}
 gl_FragColor=vec4(tone(c),0.);}`;

class Meteors {
  constructor(scene, q) {
    const n = this.n = [12, 20, 32][q], seg = 40, g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= seg; i++) { p.push(i / seg, -1, 0, i / seg, 1, 0); if (i < seg) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = n; this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 15), 15); this.buf.setUsage(THREE.DynamicDrawUsage);['a0', 'a1', 'a2'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.setAttribute('a3', new THREE.InterleavedBufferAttribute(this.buf, 3, 12));
    this.u = { uB: { value: new THREE.Matrix3() }, uOf: { value: new V3() }, uT: { value: 0 }, uPx: { value: .0012 }, uF: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: meteorVS, fragmentShader: meteorFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    this.i = 0; this.end = new Float32Array(n).fill(-1); this.t = 0; this.wait = 2; this.an = [0, 0, 0]; this.b = null; this.r = rng(Date.now() | 0); this.ball = null; this.flash = 0; this.fp = new V3(); this.col = [1, 1, 1]; this.m4 = new THREE.Matrix4(); this.boost = 10; this.last = null;
  }
  put(P, V, dur, kind, br, tail, col, dt0 = 0) { const a = this.buf.array, i = this.i, o = i * 15, n = this.an; this.i = (i + 1) % this.n; a[o] = P[0] - n[0]; a[o + 1] = P[1] - n[1]; a[o + 2] = P[2] - n[2]; a[o + 3] = this.t + dt0; a[o + 4] = V[0]; a[o + 5] = V[1]; a[o + 6] = V[2]; a[o + 7] = dur; a[o + 8] = kind; a[o + 9] = br; a[o + 10] = this.r(); a[o + 11] = tail; a[o + 12] = col[0]; a[o + 13] = col[1]; a[o + 14] = col[2]; this.end[i] = this.t + dt0 + dur * 1.5; this.buf.needsUpdate = true; }
  colour(v) { const c = v < 25 ? [1, .52, .18] : v < 40 ? [1, .80, .36] : v < 55 ? [.72, .95, 1] : [.34, 1, .72], j = .12; return c.map(x => clamp(x + (this.r() - .5) * j, .05, 1)); }
  // fall: where to start (body frame), unit direction, km/s. big: a fireball
  fall(b, P, v, kms, big, near = 1) {
    const r = this.r, up = nrm(P), cz = Math.max(.06, -dot(v, up)), H = (b.atm.H || 8500) / 1e3, drop = (big ? 7.2 : 2.2 + r() * 3) * H * 1e3, L = Math.min(drop / cz, (big ? 34 : 24) * H * 1e3), dur = L / (kms * 1e3) * (big ? 1.25 : 1), br = big || Math.min(1.6, .28 * (1 - r()) ** -.55), col = big ? (r() < .6 ? [.45, 1, .62] : [1, .78, .42]) : this.colour(kms);
    this.put(P, mul(v, L), dur, 0, br, big ? .55 : Math.min(.95, .55 + r() * .4), col); this.last = { P, v, L, dur, col, br, t: this.t, up };
    if (big) { this.ball = this.last; this.put(add(P, mul(v, L * .22)), mul(v, L * .72), 30, 1, 1.15 * Math.min(1.3, big / 3), 0, [.55, 1, .55], dur * .75); for (let i = 0; i < 6; i++) { const w = nrm(add(v, mul([r() - .5, r() - .5, r() - .5], .13))), s = .70 + i * .035; this.put(add(P, mul(v, L * s)), mul(w, L * (.20 + r() * .16)), dur * (.55 + r() * .6), 0, .35 + r() * .6, .35, [1, .62, .26], dur * s); } }
    else if (br > .9 && r() < .7) this.put(add(P, mul(v, L * .35)), mul(v, L * .55), 6 + r() * 6, 1, .30, 0, [.5, 1, .6], dur * .8);
  }
  update(b, cam, sun, dt, JD, view, say, on) {
    this.t += dt; const m = this.mesh, u = this.u, r = this.r; this.flash = 0; if (this.b !== b) { this.b = b; this.end.fill(-1); this.buf.array.fill(0); this.buf.needsUpdate = true; this.t = 0; this.ball = null; this.wait = 1.5; }
    if (!b) { m.visible = false; return; }
    const R = b.R, l = len(cam), alt = l - R, up = nrm(cam), e = dot(up, sun), air = !!b.atm && b.kind !== 'gas', H = air ? b.atm.H * clamp(1 + Math.log(Math.max(b.atm.p ?? 1, .002)) * .062, .55, 1.3) : 0, hb = 11.6 * H, low = alt < hb * .8;
    if (this.end.every(q => q < this.t)) { this.an = cam.slice(); if (this.t > 500) this.t = 0, this.end.fill(-1), this.buf.array.fill(0), this.buf.needsUpdate = true; }   // rebase while nothing is alight
    const go = on && b.kind !== 'gas' && alt < R * 1.6 && b.R > 2e5;
    if (go && (this.wait -= dt) <= 0) {
      const sh = b.n === 'Earth' && b.sys?.sol ? showersAt(JD) : [], pick = []; let rate = 12; for (const [s, k] of sh) { const d = rot(b.quat, dirRD(s[5], s[6]), -1), z = s[4] * k * Math.max(0, dot(d, up) + (low ? .02 : .5)); if (z > .5) { pick.push([z, s, d]); rate += z; } }
      this.shower = 0; if (pick.length && low && e < -.12) { this.shower = clamp(pick[0][0] / 20); const p = pick.sort((a, c) => c[0] - a[0])[0]; if (p[0] > 7 && this.told !== p[1][0]) { this.told = p[1][0]; say?.(p[1][0] + ' meteor shower', 'star', 'Peak around ' + p[1][1] + '/' + Math.round(p[1][2])); } }
      this.wait = -Math.log(1 - r() * .98) * 3600 / (rate * this.boost * (air ? low ? 1 : 2.5 : .8)) + .04;
      if (air) this.spawn(b, cam, sun, up, hb, low, e, view, pick, rate); else this.impact(b, cam, sun, up, alt, view);
    }
    let live = 0; for (let i = 0; i < this.n; i++) if (this.end[i] > this.t) live++; m.visible = live > 0; if (!live) return;
    m.renderOrder = low ? 3.2 : 6.6; this.m4.makeRotationFromQuaternion(b.quat); u.uB.value.setFromMatrix4(this.m4); u.uOf.value.set(this.an[0] - cam[0], this.an[1] - cam[1], this.an[2] - cam[2]); u.uT.value = this.t;
    const B = this.ball; if (B) { const f = (this.t - B.t) / B.dur; if (f > 1.15) this.ball = null; else { const s = Math.min(f * (1.12 - .12 * f), 1), k = sm(0, .15, f) * (1 - sm(.93, 1.12, f)); this.flash = k * B.br * (1 + 1.8 * Math.exp(-(((s - .86) / .045) ** 2)) + .25 * Math.sin(this.t * 41) * Math.sin(this.t * 17.3)); this.fp.set(...mul(add(B.P, mul(B.v, B.L * s)), 1 / R)); this.fh = Math.max(3e4, len(B.P) - R) / R; this.col = B.col; } }
  }
  dirAt(view, up, lo, hi, w) { // a direction in the sky, more often where you are looking
    const r = this.r; for (let i = 0; i < 24; i++) { let d = nrm([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]); if (view && r() < .72) d = nrm(add(view, mul(d, w))); const e = dot(d, up); if (e > lo && e < hi) return d; } return null;
  }
  spawn(b, cam, sun, up, hb, low, e, view, pick, rate, big) {
    const r = this.r; big = big ?? (r() < .035 ? 2.2 + r() * 2 : 0); if (low && e > -.11 && !big) return; if (low && e > -.02 && r() < .9) return; let P, tries = 0;
    do { if (low) { const d = this.dirAt(view, up, big ? .22 : .16, 1, .95); if (!d) return; const c = dot(cam, d), t = -c + Math.sqrt(c * c + (b.R + hb) ** 2 - dot(cam, cam)); P = add(cam, mul(d, t)); } else { const l = len(cam), mx = Math.acos(clamp((b.R + hb) / l)) * .92, d = nrm(add(up, mul(nrm([r() - .5, r() - .5, r() - .5]), Math.tan(Math.min(1.2, mx)) * Math.sqrt(r())))); P = mul(d, b.R + hb); } } while (!low && dot(nrm(P), sun) > -.04 && ++tries < 8);
    if (tries >= 8) return; let v, k = 12 + r() * r() * 58, w = r() * rate; const U = nrm(P); for (const [z, s, d] of pick) { if ((w -= z) < 0) { v = mul(d, -1); k = s[7]; break; } }
    if (!v || dot(v, U) > -.04) { if (v) return; do v = nrm([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]); while (dot(v, U) > -.12); } if (big) k = Math.min(k, 30);
    this.fall(b, P, v, k, big);
  }
  impact(b, cam, sun, up, alt, view) { // on the ground, within sight, mostly small and far away
    const r = this.r, hz = Math.acos(clamp(b.R / (b.R + Math.max(alt, 30)))), a = hz * (.12 + .8 * r()), f = view ? nrm(sub(view, mul(up, dot(view, up)))) : [1, 0, 0], z = nrm(cross(up, f)), th = (r() + r() - 1) * (r() < .7 ? .8 : 3.1), t = add(mul(f, Math.cos(th)), mul(z, Math.sin(th))), d = nrm(add(mul(up, Math.cos(a)), mul(t, Math.sin(a)))); if (alt > 2e5 && dot(d, sun) > -.02) return;
    const P = mul(d, b.R + (b.ground?.(d) || 0) + 2), s = len(sub(P, cam)), sz = s * (.03 + .05 * r() * r()); this.hit(b, P, d, sz, .7 + r());
  }
  hit(b, P, d, sz, br) { this.put(P, mul(d, sz), 3.5, 2, br, 0, [1, 1, 1]); this.ball = { P: mul(d, len(P) + sz * .3), v: d, L: 1, dur: .3, col: [1, .9, .75], br: br * .3, t: this.t }; }
}

// ====================================================================== eclipses seen by eye: crescent, beads, diamond ring, corona, ring of sunsets
const eclVS = `uniform vec3 d,rx,ry;uniform float s;varying vec2 p;uniform float E;void main(){p=position.xy*E;vec3 v=mat3(viewMatrix)*(d+(rx*position.x+ry*position.y)*s*E);gl_Position=projectionMatrix*vec4(v*100.,1.);gl_Position.z=gl_Position.w*.9999993;}`;
const eclFS = /*glsl*/`precision highp float;varying vec2 p;uniform sampler2D nz;uniform vec3 col,uMo;uniform vec4 uV;uniform vec4 st[7],pm[6];uniform float E,sd,uMin,k0,uQ,uSk;uniform vec3 uEx;${TONE}
// p: in Sun radii, solar north up. uMo: Moon centre and radius. uV: visible share of the Sun, corona strength, occluder has air, diamond strength
float N(float a,float f,float y,float l){return textureLod(nz,vec2(a*f/6.2831853,y),l).a;}
vec3 corona(float r,float an){
 float la=asin(clamp(sin(an),-1.,1.)),lat=la+uMin*.55*sin(2.*la)*(1.-1./r)*(cos(an)>0.?1.:1.);   // lines lean toward the equator as they leave the Sun
 float a=cos(an)>=0.?lat:3.14159265-lat,lg=log(r),px=fwidth(r)*140.;
 float S=0.,sh=0.;for(int i=0;i<7;i++){float x=abs(mod(a-st[i].x+3.14159265,6.2831853)-3.14159265),w=st[i].y*(.24+.76*pow(r,-1.7));S+=st[i].z*exp(-x*x/(w*w))*pow(r,-st[i].w);
   float b=x/(st[i].y*.62),h=1.+.75*st[i].z*(1.-b*b);sh+=st[i].z*exp(-pow((r-h)/.035,2.))*step(b,1.)*.5+st[i].z*exp(-pow((r-1.-(h-1.)*.6)/.022,2.))*step(b,1.)*.35;}
 float pw=smoothstep(.62,.95,abs(sin(an)));
 float lod=log2(max(px*.4,1.)),wv=textureLod(nz,vec2(a*.4774648,lg*.35+sd),lod).r*.022+textureLod(nz,vec2(a*1.5915494,lg*.45+sd*3.),lod).g*.006;
 float f1=N(a+wv,2.,lg*.045+sd,lod),f2=N(a+wv,5.,lg*.05+sd*2.,lod+.6),f3=N(a+wv,13.,lg*.04+sd*5.,lod+1.),f4=N(a+wv,31.,lg*.04+sd*4.,lod+2.),fil=1.+(f1*.42+f2*.40+f3*.28+f4*.18)*smoothstep(.9,1.7,r);
 float plume=pw*(1.+1.5*N(a,5.,lg*.05+sd*7.,lod+.4)+1.0*N(a,13.,lg*.05,lod+1.));
 float B=.95*pow(r,-11.)+.55*pow(r,-4.6)+.055*pow(r,-1.8),I=B*(.42+.35*(1.-pw*uMin))+S*.95+plume*.20*pow(r,-3.6)*uMin+.05*(1.-uMin)*pow(r,-2.2);
 I*=max(fil,.25);I+=sh*.16*pow(r,-2.)*(1.+f3);
 return mix(vec3(1.,.985,.95),vec3(.80,.90,1.12),smoothstep(1.,3.5,r))*I;}
void main(){
 float r=length(p),an=atan(p.y,p.x),px=max(fwidth(p.x),1e-4);if(r>E)discard;vec2 m=p-uMo.xy;float rm=length(m),am=atan(m.y,m.x),air=uV.z;
 float lp=air>.5?0.:(textureLod(nz,vec2(am*.4774648,sd*.3),0.).a+textureLod(nz,vec2(am*1.2732395,sd*.7),0.).a*.65+textureLod(nz,vec2(am*3.1830989,.4),0.).a*.4)*.0036+uQ*(.13*cos(am*2.+.9)+.05*sin(am*3.)+.03*sin(am*5.+1.));   // mountains and valleys on the edge of the Moon
 float er=uMo.z*(1.+lp),mk=smoothstep(er+px*.6,er-px*.6,rm),out0=1.-mk;vec3 c=vec3(0.);
 float mu=sqrt(max(1.-r*r,0.));vec3 ph=mix(col*vec3(1.,.72,.42),col,mu)*(.45+.55*mu)*7.;c+=ph*smoothstep(1.+px*.7,1.-px*.7,r)*out0;
 if(uV.y>0.){
  float q=max(r,1.);c+=corona(q,an)*smoothstep(.985,1.0,r)*uV.y*out0*pow(max(0.,1.-r/E),1.4)*1.25;
  if(r<1.35){ // chromosphere and prominences
   float h=r-1.,n1=N(an,4.,sd*3.+.2,0.),n2=N(an,17.,sd,0.),sp=max(px*1.2,.008)*(1.+.5*n2);vec3 pk=vec3(1.,.035,.10);
   float ch=exp(-max(h,0.)/(sp*1.6))*smoothstep(-.004-px,.0,h)*out0*min(1.,.006/px+.35)*uV.y;c=mix(c,pk*1.15,ch*.92);
   for(int i=0;i<6;i++){vec4 pr=pm[i];float x=mod(an-pr.x+3.14159265,6.2831853)-3.14159265;if(abs(x)>.35||h<-.01)continue;
    vec3 w=textureLod(nz,vec2(an*.42+sd,h*.42+pr.x),0.).rga;x=(x+w.x*.035*smoothstep(0.,.08,h)+pr.w*h*.7)/pr.y;float y=h/pr.z,e=length(vec2(x,y));
    float lp1=exp(-pow((e-.86)/.17,2.)),fl=exp(-x*x*3.*(1.+y))*smoothstep(1.,.45,y+w.y*.4),bd=(pr.w>0.?fl:lp1*.95+.22*smoothstep(1.,.6,e))*(.62+.9*w.z+.5*w.x)*smoothstep(-.01,.004,h);
    bd=clamp(bd*min(1.,pr.y/px*.4),0.,1.);c=mix(c,mix(pk,vec3(1.,.22,.20),bd*bd*.6)*(.5+.75*bd),clamp(bd*2.4,0.,1.)*uV.y*out0);}
  }}
 if(uV.w>0.){ // the last bead: a diamond on the ring
  vec2 dc=-normalize(uMo.xy+1e-6),q=p-dc*1.0;float d=length(q),t=atan(q.y,q.x),ry=pow(.5+.5*sin(t*6.+.8),14.)*.55+pow(.5+.5*sin(t*14.+2.),10.)*.18;
  c+=vec3(1.,.97,.92)*uV.w*(14.*exp(-d*d/.040)+1.9*exp(-d/.28)+.30*exp(-d/1.2)+1.0*ry*exp(-d/.7))*smoothstep(E,E*.4,r);}
 float a=mk;
 if(air>.5){ // every sunrise and sunset on the planet, lit from behind at once
  float w=max(.0085*uMo.z,px*1.1),x=(rm-uMo.z)/w,g=exp(-max(x,0.)*1.5)*smoothstep(-1.2,.2,x)*min(1.,.018*uMo.z/w+.42);vec2 n=-uMo.xy/max(length(uMo.xy),1e-4);float od=clamp(length(uMo.xy)/max(uMo.z-1.,.1),0.,1.6),fc=dot(m/rm,n);
  float br=mix(1.,.10+3.2*exp((fc-1.)*mix(2.,16.,min(od,1.))),smoothstep(.0,.55,od));vec3 rc=mix(vec3(1.,.13,.03),mix(vec3(1.,.42,.12),vec3(.5,.65,1.),smoothstep(1.2,2.6,x)),smoothstep(.1,1.3,x));c+=rc*g*br*1.9*k0;c+=vec3(1.,.30,.10)*exp(-abs(rm-uMo.z)/(.20*uMo.z))*.05*br*k0;a=0.;}
 else c+=mk*vec3(.0045,.0055,.0075)*(1.+.8*textureLod(nz,m/uMo.z*.23+.4,0.).r)*uV.y;   // earthshine
 float gl=(1.-uV.y)*uV.x;c+=col*(.17*exp(-max(r-1.,0.)/.45)+.07*exp(-max(r-1.,0.)/2.4))*sqrt(gl)*(1.-.75*mk*smoothstep(1.+px,1.-px,r))*pow(max(0.,1.-r/E),2.);
 c*=uEx;if(uSk>.5){float sl=mk*smoothstep(1.+px,1.-px,r);if(uMo.z<.97){a=sl*.96;c=mix(c,vec3(.022,.015,.011),sl);}else a=mix(sl*.3,mk*.5,uV.y);}
 gl_FragColor=vec4(tone(c)*k0,a*k0);}`;

// Share of the Sun's disc that is covered: discs of angular radius a (Sun) and b, centres s apart
export function covered(a, b, s) { if (s >= a + b) return 0; if (s <= Math.abs(a - b)) return Math.min(1, b * b / (a * a)); const x = (s * s + a * a - b * b) / (2 * s * a), y = (s * s + b * b - a * a) / (2 * s * b), k = .5 * Math.sqrt(Math.max(0, (a + b - s) * (s + a - b) * (s - a + b) * (s + a + b))); return clamp((a * a * Math.acos(clamp(x, -1, 1)) + b * b * Math.acos(clamp(y, -1, 1)) - k) / (PI * a * a)); }
const family = (sys, b) => { const root = b.p || b.n; return b._fam ??= sys.bodies.filter(o => o !== b && (o.p === root || o.n === root)); };

const SUNPOLE = dirRD(286.13, 63.87), PLAN = { Mercury: -.4, Venus: -4.3, Earth: -3.9, Mars: -1.5, Jupiter: -9.4, Saturn: -9.0, Uranus: -7.1, Neptune: -7, Moon: .2 }, PCOL = { Mars: [1, .55, .3], Jupiter: [1, .93, .8], Saturn: [1, .9, .7], Earth: [.6, .8, 1], Uranus: [.7, .95, 1], Neptune: [.55, .7, 1] };

export class SkyShow {
  // starM, glowM: the game's own Sun disc and glow, which step aside during an eclipse
  constructor({ scene, quality = 2, starM = null, glowM = null }) {
    this.q = quality; this.starM = starM; this.glowM = glowM; this.aurora = new Aurora(scene, quality); this.meteors = new Meteors(scene, quality);
    this.mag = 3;        // how much larger than life the eclipsed Sun and Moon appear near totality. 1 = true size (half a degree)
    this.dark = 0;         // 0..1: how dark an eclipse has made the sky here. Lets the stars out
    this.flash = 0;        // a fireball's light right now, for lamps that light the ship and rocks
    this.vis = 1; this.exp = 1; this.told = {};
    const u = this.eu = { nz: { value: noiseTex() }, d: { value: new V3() }, rx: { value: new V3() }, ry: { value: new V3() }, s: { value: .005 }, E: { value: 13 }, col: { value: new V3(1, 1, 1) }, uMo: { value: new V3() }, uV: { value: new V4() }, st: { value: Array.from({ length: 7 }, () => new V4()) }, pm: { value: Array.from({ length: 6 }, () => new V4()) }, sd: { value: 0 }, uMin: { value: .5 }, k0: { value: 0 }, uQ: { value: 0 }, uSk: { value: 0 }, uEx: { value: new V3(1, 1, 1) } };
    this.em = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: eclVS, fragmentShader: eclFS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.em.frustumCulled = false; this.em.renderOrder = -.5; this.em.visible = false; scene.add(this.em);
    // planets are too small to draw as discs from afar, so they shine as points
    const pn = this.pn = Object.keys(PLAN), g = new THREE.BufferGeometry(); this.pp = new THREE.BufferAttribute(new Float32Array(pn.length * 4), 4); this.pp.setUsage(THREE.DynamicDrawUsage); g.setAttribute('pd', this.pp); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pn.length * 3), 3)); g.setAttribute('pc', new THREE.BufferAttribute(new Float32Array(pn.flatMap(n => PCOL[n] || [1, .97, .92])), 3));
    this.pm = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { gain: { value: 1 }, px: { value: 1.5 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 pd;attribute vec3 pc;uniform float px;varying vec4 c;void main(){float f=pow(10.,-.4*(pd.w-1.));c=vec4(pc,min(1.6,.42*pow(f,.4)));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*pd.xyz*100.,1.);gl_Position.z=gl_Position.w*.9999994;gl_PointSize=clamp(3.4+2.3*pow(f,.22),3.,15.)*px;if(pd.w>90.)gl_Position=vec4(2.,2.,2.,1.);}', fragmentShader: 'precision highp float;varying vec4 c;uniform float gain;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4((c.rgb*pow(1.-r,3.)*.9+vec3(smoothstep(.34,.05,r)))*c.a*gain,1.);}' })); this.pm.frustumCulled = false; this.pm.renderOrder = -4; this.pm.visible = false; scene.add(this.pm);
  }
  // Call after the game has placed its bodies and its Sun, just before it draws. Returns itself.
  update(c) {
    const { sys, camM, time } = c, dt = Math.min(c.dt, .1); if (!sys?.star) { this.aurora.mesh.visible = this.meteors.mesh.visible = this.em.visible = this.pm.visible = false; this.dark = 0; return this; }
    let b = c.body?.sys === sys && c.camB ? c.body : null, cam = c.camB; const sun = c.sunB && b ? [c.sunB.x, c.sunB.y, c.sunB.z] : null;
    // auroras also show on a big planet you are still flying toward
    let ab = b, ac = cam, as = sun; if (!b || !auroraOf(b)) { ab = null; let k = .12; for (const o of sys.bodies) { if (o === b || !auroraOf(o)) continue; const v = sub(camM, o.pos), q = o.R / len(v); if (q > k) { k = q; ab = o; ac = rot(o.quat, v, -1); as = rot(o.quat, nrm(mul(o.pos, -1)), -1); } } }
    this.aurora.update(ab, ac, as, time, sys);
    const w = c.view && b ? rot(b.quat, c.view, -1) : null; this.meteors.update(b && sun ? b : null, cam, sun, dt, c.JD, w, c.say, c.on !== false); const M = this.meteors; this.flash = M.flash;
    this.eclipse(c, sys, camM, b, cam, dt);
    // light on the ground from curtains and fireballs
    const u = b?.u; if (u?.uSkyL) { const A = this.aurora, g = A.b === b && A.mesh.visible ? A.glow * .03 * (1 + 1.3 * (A.burst || 0)) : 0, m = A.c?.mi || GREEN; const k = this.dark * .2; u.uSkyL.value.set(m[0] * g + k * .8, m[1] * g + k * .92, m[2] * g + k * 1.2); if (M.flash > 0 && M.mesh.visible) { const k = M.flash * .30; u.uFl.value.set(M.fp.x, M.fp.y, M.fp.z, M.fh * M.fh); u.uFlC.value.set(M.col[0] * k, M.col[1] * k, M.col[2] * k); } else u.uFl.value.w = 0;
      if (g > .012 && !this.told[b.n] && c.say) { this.told[b.n] = 1; c.say('Aurora over ' + b.n, 'star'); c.log?.('Aurora:' + b.n); } }
    if (b?.cloud && b.cloudA < .99) { const lo = 1 - sm(b.cloudH * .8, b.cloudH * 3, len(cam) - b.R), k = Math.max(sm(.05, .4, this.aurora.b === b && this.aurora.mesh.visible ? this.aurora.glow : 0), sm(.5, .02, this.vis), this.red, M.shower || 0) * lo; b.cloud.material.uniforms.uA.value = b.cloudA * (1 - .93 * k); }   // clear skies when there is something to see
    this.planets(c, sys, camM);
    return this;
  }
  planets(c, sys, camM) {
    const on = sys.sol && (c.gain ?? 1) > .02; this.pm.visible = on; if (!on) return; const a = this.pp.array; this.pm.material.uniforms.gain.value = c.gain ?? 1; this.pm.material.uniforms.px.value = c.px || 1.3;
    this.pn.forEach((n, i) => { const b = sys.body(n), v = sub(b.pos, camM), d = len(v), r = len(b.pos), o = i * 4, ph = Math.acos(clamp(dot(v, b.pos) / d / r, -1, 1)) / D; a[o] = v[0] / d; a[o + 1] = v[1] / d; a[o + 2] = v[2] / d; a[o + 3] = b === c.body || b.R / d > 2.6e-4 ? 99 : PLAN[n] + 5 * Math.log10(r / AU * d / AU) + (n === 'Jupiter' || n === 'Saturn' ? 0 : ph * .018); }); this.pp.needsUpdate = true;
  }
  eclipse(c, sys, camM, att, camB, dt) {
    const sR = sys.star.R * RS, d = len(camM), n = mul(camM, -1 / d), a = sR / d; let best = null, bc = 0;
    // 1. what covers the Sun from here
    for (const o of sys.bodies) { const v = sub(o.pos, camM), k = dot(v, n); if (k <= 0 || k > d) continue; const l = len(v), an = o.R / l; if (an > .12 || an < a * .02) continue; const s = len(cross(v, n)) / l; if (s > a + an) continue; const q = covered(a, an, s); if (q > bc) { bc = q; best = { o, v, l, an, s }; } }
    this.vis = 1 - bc; const E = this.em, U = this.eu; E.visible = !!best && bc > .0005; const vis = this.vis, air = !!best?.o.atm && best.o.kind !== 'gas';
    this.cover = bc; this.by = best?.o || null;
    if (E.visible) {
      const tot = 1 - sm(.0002, .02, vis), big = best.an > a * 1.6, mg = big ? 1 : 1 + (this.mag - 1) * (best.an < a * .9 ? sm(.05, .55, 1 - best.s / (a + best.an)) : sm(.35, .96, bc)), k0 = sm(.0005, .06, bc);
      let up = sys.sol ? SUNPOLE : [0, 0, 1]; const y = nrm(sub(up, mul(n, dot(up, n)))), x = cross(n, y), w = sub(mul(best.v, 1 / best.l), n);   // small angles: the offset on the sky in radians
      U.d.value.set(...n); U.rx.value.set(...x); U.ry.value.set(...y); U.s.value = a * mg; U.E.value = Math.max(13, best.an / a * 2.6); U.uMo.value.set(dot(w, x) / a, dot(w, y) / a, best.an / a);
      const cy = 1 - Math.abs(Math.sin(PI * (c.JD - 2458819) / 365.25 / 11.0)) * 1, seed = Math.floor(c.JD / 9);   // solar cycle: round corona at its peak, long equatorial streamers in the quiet years
      if (this.cs !== seed) { this.cs = seed; const r = rng(seed); this.eu.sd.value = r(); for (let i = 0; i < 7; i++) { const side = i % 2 ? PI : 0, lat = (r() - .5) * 2 * (1.35 - cy * .95), l = i < 4 ? 1 : .65; U.st.value[i].set(side + lat, .17 + r() * .22, l * (.6 + r() * .55), 1.7 + r() * 1.0); } for (let i = 0; i < 6; i++) { const lp = i % 2; U.pm.value[i].set(i * 1.05 + r() * .9, lp ? .05 + r() * .07 : .025 + r() * .035, .10 + r() * .12, lp ? 0 : (r() - .2) * 1.2 || .1); } }
      U.uMin.value = .25 + .75 * clamp(cy); U.uV.value.set(vis, best.an > a * .94 ? tot * (1 - .55 * sm(.0001, .0012, vis)) * (big ? .42 : 1) : 0, air ? 1 : 0, big || best.an < a * .97 ? 0 : sm(0, .0009, vis) * (1 - sm(.0015, .022, vis))); U.k0.value = k0; U.uQ.value = best.o.kind === 'lump' ? 1 : 0;
      const at = att?.atm, h = at ? (len(camB) - att.R) / at.H : 99, sk = h < 8; U.uSk.value = sk ? 1 : 0; E.renderOrder = sk ? 6.3 : -.5; if (sk) { const m = Math.max(.012, dot(nrm(camB), rot(att.quat, n, -1))), am = Math.exp(-h) / (m + .025 * Math.exp(-11 * m)), y = at.mie || [1, 1, 1]; U.uEx.value.set(...[0, 1, 2].map(i => Math.exp(-(at.tR[i] + y[i] * at.tM) * am))); } else U.uEx.value.set(1, 1, 1); if (sys.col) U.col.value.set(...sys.col);
      if (this.starM) this.starM.visible = false; if (this.glowM) { const g = this.glowM.material.uniforms.a; g.value *= (1 - k0) + k0 * vis * .22; if (g.value < .003) this.glowM.visible = false; } if (!air && best.o.group && best.an < .02) best.o.group.visible = false;   // the picture above draws the dark disc
      if (this.starM === null) E.visible = true; if (vis < .0002 && best.an >= a && !this.told.tot && c.say && att) { this.told.tot = 1; c.say(air ? att.n + ' in the shadow of ' + best.o.n : 'Total eclipse of the Sun', 'sun', air ? 'The red ring is every sunset on ' + best.o.n : ''); c.log?.('Eclipse:' + best.o.n); } if (vis > .5) this.told.tot = 0;
    }
    // 2. the eye opens up as the light goes
    const low = att && len(camB) < att.R * 1.04, want = low ? Math.min(20, Math.max(vis, 1e-4) ** -.46) : 1; this.exp += (want - this.exp) * (c.snap ? 1 : Math.min(1, dt * 2.2)); if (!low) this.exp = 1; this.dark = low && !(best && air) ? sm(.02, .0002, vis) * .24 : 0;
    // 3. shadows on every world in view
    this.red = 0;
    for (const b of sys.bodies) {
      const u = b.u; if (!u?.uEc || !b.group.visible) continue; const ec = u.uEc.value, D0 = len(b.pos), sd = mul(b.pos, -1 / D0), sa = sR / D0; let k = 0; ec.x = sa; ec.w = 0; ec.z = b === att ? this.exp : 1;
      for (const o of family(sys, b)) { if (k > 2) break; const v = sub(o.pos, b.pos), al = dot(v, sd); if (al <= 0 || o.R < b.R * .002) continue; const pv = sub(v, mul(sd, al)), off = len(pv); if (off > b.R + o.R + al * sa * 1.05) continue;
        const fz = 1 / (1 - (b.flat || 0)), pb = rot(b.quat, pv, -1), sb = rot(b.quat, sd, -1), e = u.uOc.value[k]; e.set(pb[0] / b.R + sb[0] * al / b.R, pb[1] / b.R + sb[1] * al / b.R, pb[2] * fz / b.R + sb[2] * al / b.R, o.R / b.R);
        if (o.atm && o.kind !== 'gas' && o.R > b.R) { if (k) { const t = u.uOc.value[0]; const s = [t.x, t.y, t.z, t.w]; t.copy(e); e.set(...s); } const cv = covered(sa, o.R / al, off / al); ec.z *= b === att ? 1 : 1 + 3.2 * sm(.02, .5, cv); ec.w = (.12 + .88 * sm(.8, 1, cv)) * (b === att ? 1.1 : 3.2); this.umbra = cv; } k++; }
      ec.y = k; u.uEh.value = b === att && low ? (1 - .62 * sm(0, .22, bc)) / (1 + (this.exp - 1) * .16) : 1;   // the glare round the Sun gives way
      // a red Moon in the night sky is worth a closer look
      const g = b.group, far = b !== att && ec.w > 0 && len(sub(b.pos, camM)) > b.R * 40; if (far) this.red = sm(.02, .3, this.umbra); g.scale.setScalar(far ? 1 + (this.mag * 1.3 - 1) * sm(.3, .95, this.umbra) : 1);
    }
  }
  // For menus and tests: a fireball now, in front of you
  fireball(c, big = 3.6, el = .55, ang = .5, across = 1) {
    const b = c.body, M = this.meteors, up = nrm(c.camB), v = rot(b.quat, c.view, -1), f = nrm(sub(v, mul(up, dot(v, up)))), r = nrm(cross(f, up)), d = nrm(add(add(mul(f, Math.cos(ang)), mul(r, -Math.sin(ang) * across)), mul(up, Math.tan(el)))), hb = b.R + 11.6 * b.atm.H, q = dot(c.camB, d), t = -q + Math.sqrt(q * q + hb * hb - dot(c.camB, c.camB)); M.an = c.camB.slice(); M.fall(b, add(c.camB, mul(d, t)), nrm(add(add(mul(r, .85 * across), mul(up, -.42)), mul(f, -.12))), 24, big);
  }
}

// ====================================================================== finding events
const HRS = 1 / 24;
function withBodies(sol, names, JD0, f) { const all = sol.bodies; sol.bodies = names.map(n => all.find(b => b.n === n)); try { return f(); } finally { sol.bodies = all; sol.time(JD0); } }   // moves only the bodies that matter
function best(f, a, b, n = 24) { let x = a, v = Infinity; const s = (b - a) / n; for (let i = 0; i <= n; i++) { const q = f(a + s * i); if (q < v) { v = q; x = a + s * i; } } let l = x - s, h = x + s; for (let i = 0; i < 34; i++) { const p = l + (h - l) * .382, q = l + (h - l) * .618; f(p) < f(q) ? h = q : l = p; } return (l + h) / 2; }
// The Sun and an occluder seen from a point on (or above) a body
function sight(sol, B, O, dir, JD) { sol.time(JD); const P = add(B.pos, rot(B.quat, mul(dir, B.R))), d = len(P), n = mul(P, -1 / d), v = sub(O.pos, P), l = len(v), a = RS / d, b = O.R / l, k = dot(v, n); return { a, b, s: k > 0 ? len(cross(v, n)) / l : 9, el: Math.asin(clamp(dot(n, rot(B.quat, dir)), -1, 1)) }; }
// Where the axis of O's shadow meets B (body frame), or null
function axis(B, O) { const s = nrm(mul(O.pos, -1)), v = sub(O.pos, B.pos), k = dot(v, s), p = sub(v, mul(s, k)), g = len(p); if (k < 0) return null; return { g: g / B.R, dir: g < B.R ? nrm(rot(B.quat, add(p, mul(s, Math.sqrt(B.R * B.R - g * g))), -1)) : null, out: nrm(rot(B.quat, add(p, mul(s, 1)), -1)) }; }
function lunarDepth(sol, JD) { sol.time(JD); const E = sol.body('Earth'), M = sol.body('Moon'), s = nrm(mul(E.pos, -1)), v = sub(M.pos, E.pos), k = -dot(v, s); if (k < 0) return { g: 9, mag: -9 }; const off = len(add(v, mul(s, k))), u = E.R * 1.02 - k * (RS - E.R) / len(E.pos); return { g: off / E.R, mag: (u + M.R - off) / (2 * M.R) }; }

/* nextEclipse(sol, bodyName, dir, JD, opt)
   bodyName and dir say where you stand (unit vector in the body frame). dir null: anywhere on that body.
   opt.type: 'solar' (default) or 'lunar'. opt.min: least share of the Sun covered. opt.kind: accept only this kind. opt.by: only this occluder. opt.elev: least height of the Sun (radians).
   Returns { JD, kind, body, dir, by, cover, el } or null. kind: total, annular, partial, lunar. */
export function nextEclipse(sol, bodyName, dir, JD, opt = {}) {
  const now = sol.bodies[0]._jd ?? JD, max = opt.years ?? 30;
  if (opt.type === 'lunar' || bodyName === 'Moon') return withBodies(sol, ['Earth', 'Moon'], JD, () => {
    const full = 2451550.1 + 14.765; let k = Math.ceil((JD - full - .2) / 29.530588853); for (; k < 99999; k++) { const t0 = full + k * 29.530588853; if (t0 > JD + max * 366) return null; const t = best(x => lunarDepth(sol, x).g, t0 - .8, t0 + .8), m = lunarDepth(sol, t).mag; if (t < JD || m < (opt.mag ?? 1.02)) continue; sol.time(t); const E = sol.body('Earth'), M = sol.body('Moon');
      const see = rot(E.quat, nrm(sub(M.pos, E.pos)), -1); if (bodyName === 'Moon') { const dd = dir || dirLL(2, 62), el = Math.asin(dot(nrm(sub(E.pos, M.pos)), rot(M.quat, dd))); return { JD: t, kind: 'lunar', body: 'Moon', dir: dd, by: 'Earth', cover: 1, mag: m, el }; }
      if (dir && dot(see, dir) < .2) continue; const side = nrm(cross([0, 0, 1], see)); return { JD: t, kind: 'lunar', body: 'Earth', dir: dir || nrm(add(mul(see, .55), mul(side, .83))), by: 'Moon', cover: 1, mag: m, el: 0 }; }
  });
  const B = sol.body(bodyName), root = B.p || B.n, fam = [...new Set([B.p, ...sol.bodies.filter(o => (o.p === root || o.n === root) && o !== B).map(o => o.n)])].filter(n => n && (!opt.by || n === opt.by)); let R = null;
  for (const on of fam) { const O = sol.body(on), names = [...new Set([root, bodyName, on])], P = O.p === B.n ? Math.abs(O.P) : Math.abs(B.P || O.P);
    const r = withBodies(sol, names, JD, () => { const pp = O.luna ? 29.530588853 : P, t1 = R ? R.JD : JD + Math.min(max * 366, pp * 4000); let t = JD; const g = x => { sol.time(x); const q = axis(B, O); return q ? q.g : 99; };
      while (t < t1) { let x = O.luna ? best(g, t, t + pp, 60) : best(g, t, t + pp, 40); if (g(x) < 1.6 + (dir ? .6 : 0)) { if (dir) { const w = O.luna ? .17 : pp * .06; x = best(y => sight(sol, B, O, dir, y).s, x - w, x + w); const s = sight(sol, B, O, dir, x), cv = covered(s.a, s.b, s.s), kind = cv > .9999 ? 'total' : s.s <= s.a - s.b ? 'annular' : 'partial'; if (x > JD && s.el > (opt.elev ?? .03) && cv > (opt.min ?? .02) && (!opt.kind || opt.kind === kind)) return { JD: x, kind, body: bodyName, dir, by: on, cover: cv, el: s.el }; }
          else { sol.time(x); const q = axis(B, O); if (q?.dir && x > JD) { const s = sight(sol, B, O, q.dir, x), cv = covered(s.a, s.b, s.s), kind = cv > .9999 ? 'total' : s.s <= s.a - s.b ? 'annular' : 'partial'; if (s.el > (opt.elev ?? .03) && (!opt.kind || opt.kind === kind)) return { JD: x, kind, body: bodyName, dir: q.dir, by: on, cover: cv, el: s.el }; } } }
        t = Math.max(x, t) + pp * .3; } return null; }); if (r) R = r; }
  return R;
}
// A known eclipse on a given day: the point on the game's own central line closest to the place you name
function onDay(sol, day, la, lo) { return withBodies(sol, ['Earth', 'Moon'], day, () => { const E = sol.body('Earth'), M = sol.body('Moon'), want = dirLL(la, lo); const at = t => { sol.time(t); const q = axis(E, M); return q?.dir ? { dir: q.dir, k: 1 - dot(q.dir, want) } : { k: 9 + (q?.g ?? 9) }; }; const t = best(x => at(x).k, day - .25, day + .25, 400), q = at(t); if (!q.dir) return null; const s = sight(sol, E, M, q.dir, t); return { JD: t, kind: s.b >= s.a ? 'total' : 'annular', body: 'Earth', dir: q.dir, by: 'Moon', cover: covered(s.a, s.b, s.s), el: s.el }; }); }
function shadowsOnJupiter(sol, JD) { const mo = ['Io', 'Europa', 'Ganymede', 'Callisto']; return withBodies(sol, ['Jupiter', ...mo], JD, () => { const J = sol.body('Jupiter'); let b = null; for (let t = JD, n = 0; n < 6000; n++, t += .03) { sol.time(t); let k = 0; const by = []; for (const m of mo) { const q = axis(J, sol.body(m)); if (q && q.g < .82) { k++; by.push(m); } } if (k > (b?.k || 0)) { b = { t, k, by }; if (k > 1) break; } } if (!b) return null; sol.time(b.t); const q = axis(J, sol.body(b.by[0])), q2 = b.by[1] && axis(J, sol.body(b.by[1])); return { JD: b.t, kind: 'partial', body: 'Jupiter', dir: nrm(add(add(q.dir, q2?.dir || q.dir), mul(rot(J.quat, nrm(mul(J.pos, -1)), -1), .6))), by: b.by.join(' and '), alt: 1.9, look: 'down', el: 1 }; }); }
const night = (sol, b, la, lo, JD, el = -.45) => { const B = sol.body(b); return withBodies(sol, [b], JD, () => { const day = B.pole ? 360 / Math.abs(B.pole[3]) : 1, d = dirLL(la, lo); const e = t => { sol.time(t); return dot(rot(B.quat, d), nrm(mul(B.pos, -1))); }; const t = best(x => Math.abs(e(x) - el), JD, JD + day, 60); return { JD: t, body: b, dir: d }; }); };
const nextDate = (JD, m, d) => { const y = new Date((JD - 2440587.5) * 864e5).getUTCFullYear(); for (let i = 0; i < 2; i++) { const j = Date.UTC(y + i, m - 1, d) / 864e5 + 2440587.5; if (j > JD - .5) return j; } };

/* Curated list for a menu. find(sol, JD) gives { JD, body, dir, kind, alt?, look, lift? }.
   alt: height in planet radii (missing: stand on the ground). look: 'sun', a body's name, 'down', or [azimuth, elevation] in degrees. lift: degrees to aim above it. */
export const EVENTS = [
  { n: 'Total eclipse, Luxor', i: 'sun', sub: 'Aug 2, 2027', find: sol => ({ ...onDay(sol, 2461619.92, 25.7, 32.6), look: 'sun' }) },
  { n: 'Total eclipse, Spain', i: 'sun', sub: 'Aug 12, 2026', find: sol => ({ ...onDay(sol, 2461265.25, 42.3, -3.7), look: 'sun' }) },
  { n: 'Total eclipse, Sydney', i: 'sun', sub: 'Jul 22, 2028', find: sol => ({ ...onDay(sol, 2461974.62, -33.9, 151.2), look: 'sun' }) },
  { n: 'Moon shadow on Earth', i: 'world', sub: 'From space', find: sol => { const e = onDay(sol, 2461619.92, 25.7, 32.6); return { ...e, dir: nrm(add(e.dir, mul(cross([0, 0, 1], e.dir), -.5))), alt: 1.05, look: 'Earth' }; } },
  { n: 'Next red Moon', i: 'world', sub: 'Lunar eclipse', find: (sol, JD) => ({ ...nextEclipse(sol, 'Earth', null, JD, { type: 'lunar' }), look: 'Moon' }) },
  { n: 'Earth covers the Sun', i: 'world', sub: 'From the Moon', find: (sol, JD) => ({ ...nextEclipse(sol, 'Moon', dirLL(8, 66), JD), look: 'sun' }) },
  { n: 'Phobos crosses the Sun', i: 'eye', sub: 'From Mars', find: (sol, JD) => ({ ...nextEclipse(sol, 'Mars', null, JD, { by: 'Phobos', elev: .6 }), look: 'sun' }) },
  { n: 'Moon shadows on Jupiter', i: 'planet', sub: 'From space', find: (sol, JD) => shadowsOnJupiter(sol, JD) },
  { n: 'Northern lights, Norway', i: 'star', sub: 'From the ground', find: (sol, JD) => { const j = JD % 365.25; return { ...night(sol, 'Earth', 68.4, 17.4, nextDate(JD, 1, 12) - 1), kind: 'aurora', look: [350, 24] }; } },
  { n: 'Lights below you', i: 'eye', sub: 'Over the Arctic', find: (sol, JD) => ({ ...night(sol, 'Earth', 58, -105, nextDate(JD, 1, 12) - 1, -.62), kind: 'aurora', alt: .076, look: [10, -19] }) },
  { n: 'Jupiter’s polar lights', i: 'planet', sub: 'From space', find: (sol, JD) => ({ ...night(sol, 'Jupiter', 62, 159, JD, -.35), kind: 'aurora', alt: .55, look: [0, -52] }) },
  { n: 'Geminid meteor shower', i: 'star', sub: 'Dec 14', find: (sol, JD) => ({ ...night(sol, 'Earth', 31.9, -109, nextDate(JD, 12, 14) + .2, -.93), kind: 'meteors', look: [80, 38] }) },
  { n: 'Perseid meteor shower', i: 'star', sub: 'Aug 13', find: (sol, JD) => ({ ...night(sol, 'Earth', 44.6, -110.5, nextDate(JD, 8, 13) + .1, -.45), kind: 'meteors', look: [40, 35] }) },
];
// Position and orientation in the body frame for one of those results: { b, pB, qB }. Call sol.time(ev.JD) first. Call again once the terrain has loaded to stand on it.
export function eventPose(sol, ev, h = 1.75) {
  const b = sol.body(ev.body), up = nrm(ev.dir), l = ev.alt ? b.R * (1 + ev.alt) : b.R + (b.ground ? b.ground(up) : 0) + h, pB = mul(up, l), E = nrm(cross([0, 0, 1], up)), N = cross(up, E); let f, u = up;
  if (Array.isArray(ev.look)) { const [az, el] = ev.look, a = az * D, e = el * D; f = add(add(mul(N, Math.cos(a) * Math.cos(e)), mul(E, Math.sin(a) * Math.cos(e))), mul(up, Math.sin(e))); }
  else if (ev.look === 'down' || ev.look === ev.body) { f = mul(up, -1); u = N; } else { const t = ev.look === 'sun' ? [0, 0, 0] : sol.body(ev.look).pos; f = nrm(rot(b.quat, sub(t, add(b.pos, rot(b.quat, pB))), -1)); if (Math.abs(dot(f, up)) > .98) u = N; }
  const z = mul(f, -1), x = nrm(cross(u, z)), y = cross(z, x); return { b, pB, qB: new QT().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(...x), new V3(...y), new V3(...z))) };
}
