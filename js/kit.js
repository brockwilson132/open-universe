// The parts every screen, console, arm and workshop is built from. One look, one behavior.
// The names, arguments and fields below are a fixed contract: change how things look and move in here, never how they are called.
import * as THREE from 'three';
import { PIN, PINU, PINZ, line2d, glyph, W, GR, AM, RD, DM } from './hud.js';
const V = THREE.Vector3, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const TONE = { read: W, choose: GR, main: AM, bad: RD, off: DM };   // white readings, green things you can choose, orange the main action or target, red danger
export const HEX = { read: 0xffffff, choose: 0xbdf7e6, main: 0xff9a4d, bad: 0xff5f43, glass: 0x071014, metal: 0x4a535c };
// Color that carries data: one smooth scale per kind of reading, the same everywhere. ramp(kind, value) returns [r, g, b] 0..1.
// temp in kelvin, rad in mSv a day, press in atm, light in W/m2 (these three on a log scale), air | battery | grip | hull 0..1 (1 is good), slope 0..1 of what is safe.
const RAMPS = { temp: [[30, .20, .22, .72], [110, .22, .42, 1], [200, .42, .74, 1], [262, .80, .93, 1], [294, 1, 1, 1], [325, 1, .86, .56], [390, 1, .62, .26], [540, 1, .37, .18], [740, 1, .16, .13]], rad: [[-3, .45, .82, .74], [-.7, .80, .95, .88], [.4, 1, .93, .62], [1.3, 1, .60, .26], [2.3, 1, .28, .20], [4, .96, .16, .42]], press: [[-6, .34, .40, .72], [-2.5, .46, .70, 1], [-.5, .74, .95, .96], [0, .74, .97, .90], [.6, 1, .88, .60], [1.5, 1, .50, .24], [2, 1, .22, .18]], light: [[-3, .24, .26, .60], [0, .46, .56, .92], [2, .90, .92, 1], [3.1, 1, .96, .82], [4, 1, .76, .36], [5, 1, .42, .22]], air: [[0, 1, .22, .18], [.18, 1, .36, .24], [.34, 1, .66, .30], [.55, .96, .93, .66], [.8, .62, .96, .84], [1, .52, .94, .86]], slope: [[0, .56, .95, .85], [.45, .92, .95, .74], [.7, 1, .72, .34], [1, 1, .27, .20]] };
RAMPS.battery = RAMPS.grip = RAMPS.hull = RAMPS.power = RAMPS.air;
const LOGK = { rad: 1, press: 1, light: 1 };
export function ramp(kind, v, out = []) { const L = RAMPS[kind] || RAMPS.air; if (LOGK[kind]) v = Math.log10(Math.max(v, 1e-9)); let i = 0; while (i < L.length - 2 && v > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); for (let k = 0; k < 3; k++) out[k] = a[k + 1] + (b[k + 1] - a[k + 1]) * t; return out; }
// A key is one drawing. ?keys=a segments cut from one band, b solid keycaps, c cut glass with the icon standing inside it.
export const STYLE = (() => { const k = new URLSearchParams(location.search).get('keys'); return k === 'a' || k === 'b' || k === 'c' ? k : 'c'; })(), SN = 'abc'.indexOf(STYLE);
const KV = `${PINU}varying vec2 p;varying vec3 N;varying vec3 E;varying float cp;attribute float part;uniform vec2 s;uniform float mg,bias,h,dn;void main(){cp=part;vec3 q=position;
#if ST==1
 if(part>.5){vec2 e=sign(q.xy)*(s-h*.5);q.xy=q.xy*h+e;q.z*=h;}else q=vec3(q.xy*(s*2.+mg*2.),-.0015);
#else
 q=vec3(q.xy*(s*2.+mg*2.),0.);
#endif
 p=q.xy;N=normal;vec3 ey=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;E=ey-q;vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;${PIN.replace('min(gl_Position.w,pz)', 'max(.03,min(gl_Position.w,pz)-bias)')}}`;
const KF = `varying vec2 p;varying vec3 N;varying vec3 E;varying float cp;uniform vec2 s,lean;uniform float mg,h,hv,dn,on,hot,off,fr,al;uniform vec3 c;uniform sampler2D map;
float box(vec2 q,vec2 b,float r){q=abs(q)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float hs(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}
float shape(vec2 q){
#if ST==0
 float e=min(mg*.5,.0052),l=(-(q.x+s.x+e)+q.y*lean.x)/sqrt(1.+lean.x*lean.x),r=(q.x-s.x-e-q.y*lean.y)/sqrt(1.+lean.y*lean.y);return max(max(l,r),abs(q.y)-s.y);
#elif ST==1
 return box(q,s,h*.13);
#else
 vec2 a=abs(q)-s;float d=max(a.x,a.y),k=h*.24,k2=h*.07;float b=(q.x*-1.+q.y-(s.x+s.y)+k)*.7071,b2=(q.x-q.y-(s.x+s.y)+k)*.7071,b3=(q.x+q.y-(s.x+s.y)+k2)*.7071,b4=(-q.x-q.y-(s.x+s.y)+k2)*.7071;return max(d,max(max(b,b2),max(b3,b4)));
#endif
}
vec4 pic(vec2 q,float up){vec2 u=q/(s*2.)+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);return texture2D(map,vec2(u.x,(u.y+up)*.5));}
void main(){float sd=shape(p),aa=max(fwidth(sd),1e-6),in1=1.-smoothstep(-aa,aa,sd),y=p.y/s.y,lift=hv*(1.-dn),live=1.-off*.62;vec3 e=normalize(E);vec4 o=vec4(0.);vec3 g=vec3(0.);float A=1.;vec3 wh=vec3(1.);
#if ST==1
 // solid keycap: walls and bevels take the light from above, the legend is lit from inside, the pocket holds its shadow
 if(cp<.5){float cut=1.-smoothstep(0.,mg*1.05,sd-dn*.001),sh=1.-smoothstep(-.001,.011*(1.-dn*.6),shape(p+vec2(-.0015,.0045*(1.-dn*.7))));o=vec4(0.,0.,0.,max(cut*.85,sh*.9)*(1.-smoothstep(mg*.8,mg,sd)));float lip=1.-smoothstep(0.,aa*1.6,abs(sd-mg*.72));o.rgb+=c*lip*(.10+.45*hv)*step(sd,mg);if(o.a*al<.004)discard;gl_FragColor=o*al;return;}
 vec3 n=normalize(N);if(n.z>.95)n=normalize(vec3(-p.x/s.x*.10,-p.y/s.y*.16,1.));vec3 L1=normalize(vec3(-.35,.80,.52));float df=max(0.,dot(n,L1)),sp=pow(max(0.,dot(reflect(-L1,n),e)),26.),rim=pow(1.-max(0.,dot(n,e)),3.);
 vec3 mat=mix(vec3(.105,.122,.135),vec3(.42,.17,.045),hot);mat=mix(mat,vec3(.12,.24,.22),on*.8);mat*=.92+.16*hs(floor(p*2400.));float wr=smoothstep(.0035,0.,abs(sd+h*.055))*hs(floor(p*vec2(420.,900.)));mat=mix(mat,vec3(.42,.46,.48),wr*.30);
 g=mat*(.30+1.05*df)+vec3(.75,.85,.88)*sp*.30+vec3(.35,.5,.5)*rim*.22;g+=c*hot*.16*smoothstep(1.4,-.2,length(p/s));g+=c*lift*.13;g*=1.-.22*dn;
 if(N.z>.95){float ed=1.-smoothstep(aa,aa*2.6,abs(sd+h*.075));g+=c*ed*(.10+.75*max(hv,max(dn,hot*.55)));}
 float ii=step(.9,N.z);vec4 t=pic(p,0.),k=pic(p,1.);g=g*(1.-t.a*ii*live)+t.rgb*ii*live;g=g*(1.-k.a*ii*live)+k.rgb*ii*live;
#else
 float cut=(1.-smoothstep(0.,mg*.95,sd))*.70;float lip=(1.-smoothstep(0.,aa*1.4,abs(sd-mg*.5)))*smoothstep(.0,1.,-y);
 #if ST==0
 cut*=.55;lip=0.;
 #endif
 o=vec4(c*lip*.18,cut)*(1.-in1);
 g=mix(vec3(.018,.036,.044),vec3(.070,.108,.120),smoothstep(-1.,1.,y));
 float glow=max(hot,on*.55);g=mix(g,c*mix(.16,.50,smoothstep(1.2,-1.2,y)),glow);g+=c*lift*.15;g*=1.-.32*dn;g+=c*dn*.28*exp(-dot(p,p)/(h*h*.10));
 #if ST==0
 // one band of dark metal: brushed face, a machined step along both edges, light in the joints
 g*=.86+.28*hs(vec2(floor(p.y*5200.),floor(p.x*90.)))*.6;float st1=smoothstep(aa,0.,abs(abs(p.y)-s.y*.80)-.0002);g=mix(g,vec3(0.),st1*.55);g+=vec3(.30,.38,.39)*smoothstep(aa,0.,abs(p.y-s.y*.80+.0008)-.0001)*.5;g+=vec3(.20,.27,.28)*smoothstep(.94,1.,y)*(1.-hot);
 float side=max((-(p.x+s.x+min(mg*.5,.0052))+p.y*lean.x),(p.x-s.x-min(mg*.5,.0052)-p.y*lean.y)),jt=exp(side/(h*.035));g+=c*jt*(.22+.9*max(hv,dn)+.5*hot);g+=c*exp((abs(p.y)-s.y)/(h*.03))*step(p.y,0.)*(.25+.95*max(hv,max(dn,hot*.8)));
 vec4 t=pic(p,0.),k=pic(p,1.),k2=pic(p+vec2(-.0006,.0009),1.);g=mix(g,vec3(0.),k2.a*.6*(1.-k.a)*live);g=g*(1.-k.a*live)+k.rgb*live*(.88+.35*max(hv,hot));
 #else
 // cut glass: two edges a few millimeters apart, a fine engraved field below, and the icon standing between them
 vec2 par=e.xy/max(.25,e.z);vec2 q=p-par*h*.085*(1.-dn*.7);float sb=shape(q*1.10),ab=max(fwidth(sb),1e-6);float inn=1.-smoothstep(-ab,ab,sb);g*=mix(.62,1.,inn);g+=c*(1.-smoothstep(ab*.4,ab*1.7,abs(sb)))*(.16+.30*max(hv,hot));
 vec2 f=q/(h*.075);vec2 fw=fwidth(f);vec2 gl=1.-smoothstep(fw*.6,fw*1.5,abs(fract(f-.5)-.5));float fade=smoothstep(1.,.15,length(q/s-vec2(0.,.35)));g+=c*max(gl.x,gl.y)*fade*inn*(.050+.10*max(hv,hot))*step(fw.x,.5);
 float glint=exp(-abs(p.x+p.y*.55-par.x*h*1.3+s.x*.3)/(h*.045));g+=wh*glint*.055*inn*(1.+hv);
 float lw=max(h*.014,aa*.9),ed=1.-smoothstep(lw*.5,lw*.5+aa*1.3,abs(sd+lw*1.3)),ek=mix(.30+.45*smoothstep(-.5,1.,y),1.,max(max(hv,dn),hot*.85));ek=max(ek,on*.85)*live;g+=c*exp(sd/(h*.05))*(.12+.40*max(hv,dn)+.26*hot)*live;g=mix(g,mix(c,wh,.30*max(hv,dn)),ed*ek);
 float cn=step(0.,(-p.x+p.y-(s.x+s.y)+h*.33)*.7071)*in1;g=mix(g,mix(c,wh,.2),cn*step(sd,-h*.045)*(.55+.45*max(hv,hot))*live);
 vec4 t=pic(p,0.),k=pic(p+par*h*.05*(1.+hv*.6),1.),k2=pic(p-par*h*.02+vec2(0.,h*.014),1.);g=mix(g,vec3(0.),k2.a*.45*(1.-k.a)*live);g=g*(1.-k.a*live)+k.rgb*live;
 #endif
 g=g*(1.-t.a*live)+t.rgb*live;A=mix(.94,.99,max(hot,hv));
#endif
 // state: a row of points along the lower edge, only when there is something to show
 if(fr>-.5&&N.z>-1.){float n=21.,hw=s.x*.78,x=(p.x+hw)/(2.*hw)*n,i=floor(x);if(i>=0.&&i<n){float st=2.*hw/n;vec2 q=vec2((fract(x)-.5)*st,p.y+s.y*.875);float lit=(i+.5)/n<=fr?1.:0.;float d=1.-smoothstep(h*.015-aa,h*.015+aa,length(q)/mix(.62,1.,lit));g=mix(g,mix(c*.35,mix(c,wh,.35),lit),d);}}
#if ST==1
 gl_FragColor=vec4(g,1.)*al;
#else
 A*=in1;o+=vec4(g*A,A);if(o.a*al<.004)discard;gl_FragColor=o*al;
#endif
}`;
const unit = new THREE.PlaneGeometry(1, 1); unit.setAttribute('part', new THREE.BufferAttribute(new Float32Array(4), 1));
const cap3 = (() => { if (SN !== 1) return unit; const n = 6, P = [], NN = [], T = [], I = [], ring = [], r = .13, add = (x, y, z, a, b, c2) => (P.push(x, y, z), NN.push(a, b, c2), T.push(1), P.length / 3 - 1); for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) { const a = (k + i / n) * Math.PI / 2; ring.push([Math.cos(a), Math.sin(a), k]); }   // a unit cap: corners are pushed apart in the shader, so the bevel keeps its size at any width
  const cx = k => k === 0 || k === 3 ? 1 : -1, cy = k => k < 2 ? 1 : -1, at = (q, inset) => [cx(q[2]) * (.5 - r) + q[0] * (r - inset), cy(q[2]) * (.5 - r) + q[1] * (r - inset)], L = ring.length, row = (ins, z, nz) => ring.map(q => { const [x, y] = at(q, ins), l = Math.hypot(1, nz); return add(x, y, z, q[0] / l, q[1] / l, nz / l); }), join = (a, b) => { for (let i = 0; i < L; i++) { const j = (i + 1) % L; I.push(a[i], a[j], b[i], b[i], a[j], b[j]); } };
  join(row(0, 0, 0), row(0, .085, 0)); join(row(0, .085, 1), row(.040, .118, 1)); const top = row(.040, .118, 1e3), m = add(1e-5, 1e-5, .118, 0, 0, 1); for (let i = 0; i < L; i++) I.push(top[i], top[(i + 1) % L], m); const b = P.length / 3; for (const [x, y] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { P.push(x, y, 0); NN.push(0, 0, 1); T.push(0); } const J = [b, b + 1, b + 2, b + 2, b + 1, b + 3, ...I]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(J); return g; })();
const PX = 176, flat = v => typeof v === 'string' ? v : (v.i ? 'i' + v.i : v.t) + (v.f || '') + (v.s || '') + (v.c || ''), flatten = L => { let s = ''; if (L) for (const q of L) s += flat(q) + '\u0001'; return s; };
export class Key { // something you press, by pointing or with a fingertip
  // opts: h height in meters, w fixed width (left out: as wide as its label), ord draw order, min narrowest width as a share of h, bias how far it wins against solid things around it. Local axes: x right, y up, z toward the person.
  constructor(parent, { h = .05, w = 0, ord = 80, min = 1.14, bias = .012 } = {}) {
    this.h = h; this.fixW = w; this.w = w || h * min; this.min = min; this.hov = false; this.down = 0; this.arm = false; this.o = null; this.t = 0; this.lift = 0; this.kick = 0; this.hv = 0; const g = this.g = new THREE.Group(); parent.add(g); g.visible = false; this.cap = new THREE.Group(); g.add(this.cap);
    const cv = this.cv = document.createElement('canvas'); cv.width = cv.height = 8; this.u = { pz: PINZ, s: { value: new THREE.Vector2(this.w / 2, h / 2) }, lean: { value: new THREE.Vector2(.30, .30) }, mg: { value: h * (SN === 0 ? .16 : .115) }, h: { value: h }, bias: { value: bias }, hv: { value: 0 }, dn: { value: 0 }, on: { value: 0 }, hot: { value: 0 }, off: { value: 0 }, fr: { value: -1 }, al: { value: 1 }, c: { value: new V(...GR) }, map: { value: null } };
    this.plate = new THREE.Mesh(cap3, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { ST: SN }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u, vertexShader: KV, fragmentShader: KF })); this.plate.renderOrder = ord; this.plate.frustumCulled = false; this.cap.add(this.plate); this.line = this.ic = this.tx = this.va = { m: this.plate };   // the older parts of a key are all this one drawing now
    this.hit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ visible: false })); this.hit.pad = this; g.add(this.hit); this.size(this.w);
  }
  get fn() { return this.o && this.o.f && !this.o.off ? this.go ??= () => this.press() : null; }
  size(w) { this.w = w; this.u.s.value.set(w / 2, this.h / 2); this.hit.scale.set(w, this.h, 1); }
  set(o) { // o: { k, icon, label, value: Label parts, frac: 0..1, hot: the main action, on, off, warn, f } or null
    this.g.visible = !!o; this.o = o || null; if (!o) { this.hov = false; return this; } const u = this.u, c = o.off ? DM : o.warn ? RD : o.hot ? AM : GR; u.c.value.set(c[0], c[1], c[2]); u.hot.value = o.hot && !o.off ? 1 : 0; u.on.value = o.on ? 1 : 0; u.off.value = o.off ? 1 : 0; u.fr.value = o.frac === undefined || o.frac === null ? -1 : clamp(o.frac, 0, 1);
    const k = o.icon + '|' + (o.label || '') + '|' + flatten(o.value) + '|' + (o.hot ? 1 : 0) + (o.warn ? 1 : 0) + '|' + this.fixW; if (k !== this.key) { this.key = k; this.paint(o, c); } return this;
  }
  paint(o, c) { // icon first and large, then the word, then the live value. The icon has its own half of the picture, so that it can stand inside the glass
    const H = PX, cv = this.cv, x = cv.getContext('2d'), v = o.value && o.value.length ? o.value.map(q => q.s === .62 ? { ...q, s: .78 } : q) : null, lb = o.label ? [{ t: String(o.label), w: 700 }] : null, KL = H * (v ? .20 : .215), KV2 = H * .205, wl = lb ? line2d(x, lb, 0, 0, KL, W, 'm') : 0, wv = v ? line2d(x, v, 0, 0, KV2, W, 'm') : 0;
    const w = this.fixW || Math.max(this.h * this.min, (Math.max(wl, wv) / H + .28) * this.h), cw = Math.round(w / this.h * H); this.wl = wl; if (Math.abs(w - this.w) > 1e-5 || !this.tex) this.size(w);
    const re = cv.width !== cw || cv.height !== H * 2; if (re) { cv.width = cw; cv.height = H * 2; } else x.clearRect(0, 0, cw, H * 2); const lim = cw * .92, X = cw / 2, warm = o.hot && SN !== 1; glyph(x, o.icon, X, H * (lb ? v ? .275 : .37 : v ? .36 : .5), H * (lb ? v ? .40 : .50 : .54), `rgb(${(o.warn ? RD : warm ? [1, .94, .88] : W).map(q => Math.round(q * 255))})`);
    if (lb) line2d(x, lb, X, H * (v ? 1.595 : 1.775), KL, W, 'c', lim); if (v) line2d(x, v, X, H * (lb ? 1.795 : 1.74), KV2, o.warn ? [1, .62, .54] : o.hot ? [1, .84, .66] : GR, 'c', lim);
    if (re || !this.tex) { this.tex?.dispose(); const t = this.tex = new THREE.CanvasTexture(cv); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; this.u.map.value = t; } this.tex.needsUpdate = true;
  }
  step(dt) { // rises toward you when pointed at, sinks when pressed, springs back
    this.t += dt; const e = Math.min(1, dt * 16), u = this.u; this.hv += ((this.hov && !this.o?.off ? 1 : 0) - this.hv) * e; this.lift = this.hv * this.h * .075; this.kick = Math.max(0, this.kick - dt * 5); const dn = Math.max(this.down, this.kick); u.hv.value = this.hv; u.dn.value = dn; this.cap.position.z = this.lift - dn * Math.min(.010, this.h * (SN === 1 ? .10 : .16));
  }
  hover(v) { if (v !== this.hov) { this.hov = v; return true; } return false; }
  press() { const o = this.o; if (!o || o.off || !o.f) return false; this.kick = 1; o.f(); return true; }
  poke(p) { // p: fingertip in world space. Returns 'touch' while resting on the key, 'press' once when pushed through, else null
    if (!this.g.visible || !this.o || this.o.off) return null; const l = this.g.worldToLocal(TMP.copy(p)), inn = Math.abs(l.x) < this.w / 2 + .004 && Math.abs(l.y) < this.h / 2 + .004; if (!inn || l.z > .035 || l.z < -.035) { this.arm = false; this.down = 0; return null; }
    if (l.z > .010) { this.arm = true; this.down = 0; return null; } this.down = Math.min(1, Math.max(0, (.010 - l.z) / .010)); if (this.arm && l.z < .001) { this.arm = false; this.press(); return 'press'; } return 'touch';
  }
  free() { this.g.removeFromParent(); this.tex?.dispose(); this.plate.material.dispose(); this.hit.geometry.dispose(); this.hit.material.dispose(); }
}
const TMP = new V();
// Lay keys out along an arc by their real widths, with a real gap. put(key, azimuthDegrees) places each one. Returns the total span in degrees.
export function arcRow(keys, radius, gap, put) { const L = keys.filter(k => k.o), tot = L.reduce((a, k) => a + k.w, 0) + gap * Math.max(0, L.length - 1); let x = -tot / 2; for (const k of L) { put(k, (x + k.w / 2) / radius * 180 / Math.PI); x += k.w + gap; } return tot / radius * 180 / Math.PI; }
