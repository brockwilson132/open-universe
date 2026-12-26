// Nebulae you can fly into. The nearest one is modelled as a small block of gas, dust and starlight, then painted into a
// cube map from where you are, a tile per frame. The cube map's directions are stretched around the nebula, so it is sharp
// from outside and surrounds you inside. The others are small pictures in one draw call.
import * as THREE from 'three';
import { LOGZ } from './shaders.js';
import { detail, rng, seedOf } from './bodies.js';
import { COMMON, SHAPES } from './nebula-shapes.js';
const V3 = THREE.Vector3, FAR = 'gl_Position.z=gl_Position.w*.9999995;', clamp = (x, a, b) => x < a ? a : x > b ? b : x, D = Math.PI / 180;
// light in RGB, how much of what lies behind survives in alpha
const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const RT = { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, format: THREE.RGBAFormat };
const TIERS = [{ vol: 48, lo: 128, hi: 320, h: .045, tile: 64, max: 1, wisps: 0, motes: 60 }, { vol: 96, lo: 224, hi: 640, h: .026, tile: 80, max: 1.6, wisps: 22, motes: 130 }, { vol: 112, lo: 256, hi: 1024, h: .024, tile: 128, max: 4, wisps: 30, motes: 200 }];
export const LOOK = { near: 24, far: 30, m: 1.57 };   // radii at which the real model takes over and is freed

const quadV = 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
// tiling 3D noise: three soft fields and one of thin ridges (g)
const NOISE = /*glsl*/`precision highp float;precision highp int;varying vec2 v;uniform float z;
vec3 gr(ivec3 i,int P,int s){i=((i%P)+P)%P;uint h=uint(i.x+i.y*131+i.z*17389+s*7919);h=(h^(h>>15))*2246822519u;h=(h^(h>>13))*3266489917u;h^=h>>16;return vec3(h&1023u,(h>>10)&1023u,(h>>20)&1023u)/511.5-1.;}
float pn(vec3 p,int P,int s){p*=float(P);vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec3 q=ivec3(i);
#define G(a,b,c) dot(gr(q+ivec3(a,b,c),P,s),f-vec3(a,b,c))
 return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z);}
void main(){vec3 p=vec3(v*.5+.5,z);vec4 c=vec4(0.);float a=1.;int P=4;for(int o=0;o<4;o++){c.r+=a*pn(p,P,o);c.b+=a*pn(p,P,o+20);c.a+=a*pn(p,P,o+40);float n=pn(p,P,o+60);c.g+=a*(1.-min(abs(n)*3.2,1.));a*=.52;P*=2;}
 gl_FragColor=vec4(clamp(.5+c.r*.62,0.,1.),pow(clamp(c.g/1.93,0.,1.),1.25),clamp(.5+c.b*.62,0.,1.),clamp(.5+c.a*.62,0.,1.));}`;
const LIGHT = /*glsl*/`precision highp float;precision highp sampler3D;varying vec2 v;uniform float z,k,vx,xs;uniform sampler3D Dn;uniform vec4 st[8];uniform float st2[8];
void main(){vec3 p=vec3(v,z);float I=0.,U=0.,Q=0.,amb=0.;for(int i=0;i<8;i++){if(st[i].w+st2[i]<=0.)continue;vec3 d=st[i].xyz-p;float l=length(d),tau=0.;float s=l/16.;for(int j=0;j<16;j++){vec4 q=texture(Dn,(p+d*((float(j)+.5)/16.))*.5+.5);tau+=(q.g*1.5*k+q.r*.9)*s;}
  float a=st[i].w/(l*l+.010),b=st2[i]/(l*l+.010);I+=a*exp(-tau*1.15);U+=a*exp(-tau);Q+=(a*.5+b)*(exp(-tau*.8)*.85+exp(-tau*.22)*.15);amb+=(st[i].w)/(l*l+.12);}
 I+=amb*.045;float o=0.;vec3 t=p*.5+.5;for(int i=0;i<7;i++){vec3 e=i==0?vec3(0.):i==1?vec3(1,0,0):i==2?vec3(-1,0,0):i==3?vec3(0,1,0):i==4?vec3(0,-1,0):i==5?vec3(0,0,1):vec3(0,0,-1);vec4 q=texture(Dn,t+e*vx*1.4);o=max(o,max(max(q.r,q.g),q.b));}
 float X=U*xs/(U*xs+1.);gl_FragColor=vec4(sqrt(I/(1.+I)),X,sqrt(Q/(1.+Q)),clamp(o*10.,0.,1.));}`;
// conformal zoom around c: a cone around the nebula fills most of the sphere
const ZOOM = 'vec3 zoom(vec3 d,vec3 c,float m){float t=dot(d,c);return (d-t*c)*2.*m+c*((1.+t)-m*m*(1.-t));}';
const marchF = s => /*glsl*/`precision highp float;precision highp sampler3D;varying vec2 v;uniform sampler3D N3,Dn,Ln;uniform float z,mode,m,k,ex,H;uniform vec3 X,Y,Z,o,c,cH,cO,cR,cM;
${COMMON}${s.g}
${s.shade || 'vec3 glow(vec3 p,vec3 g,vec3 L){vec3 h=mix(cH,cH.rbg*vec3(.72,1.1,1.)+vec3(0.,.05,.34),ss(.44,.66,nz(p*.55+.4).b)*.6);return mix(h,cO,ss(.30,.85,L.y))*g.x*(.35+g.x)*L.x*3.2+cM*ss(.22,.55,g.y)*(1.-ss(.65,1.15,g.y))*L.x*1.6+cR*min(g.y,1.2)*L.z*1.5;}'}
${ZOOM}
void main(){
 if(mode<.5){vec3 p=vec3(v,z);vec3 g=dens(p)*ss(1.,.94,length(p));gl_FragColor=vec4(clamp(g.x*.5,0.,1.),clamp(g.y/1.5,0.,1.),clamp(g.z,0.,1.),1.);return;}
 vec3 d=Z+X*v.x+Y*v.y;if(mode<1.5)d=zoom(normalize(d),c,1./m);d=normalize(d);
 float in1=mode<1.5&&dot(o,o)<1.?ss(.10,.70,texture(Dn,o*.5+.5).g*1.5):0.,kk=k*mix(1.,.2,in1); // inside a dust cloud the glow filters through instead of leaving you in the dark
 float b=dot(o,d),q=b*b-dot(o,o)+1.;vec3 C=vec3(0.),T=vec3(1.);
 if(q>0.){q=sqrt(q);float t=max(0.,-b-q),t1=-b+q;float ji=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float in0=t;
  bool first=true;for(int i=0;i<150;i++){float h=clamp(.010+(in0>0.?1.:t)*.06,.010,H);if(first){t+=h*ji;first=false;}if(t>t1)break;vec3 p=o+d*t;vec4 L=texture(Ln,p*.5+.5);if(L.a<.012){t+=h*2.;continue;}
   L.rgb=vec3(L.r*L.r,L.g,L.b*L.b);L.xz=L.xz/(1.002-L.xz);vec3 g=dens(p);float r=length(p);g*=ss(1.,.94,r);vec4 fd=nz(p*4.3+.13);g*=vec3(.45+1.25*fd.g,.72+.56*fd.r,.8+.4*fd.b);if(in0<=0.)g*=ss(.0,.10,t);
   vec3 e=max(glow(p,g,L.rgb),0.);T*=exp(-vec3(.72,1.,1.32)*max(g.y,0.)*kk*h);C+=T*e*h;if(T.r<.012)break;t+=h;}}
 C*=ex*5.*(1.+.3*in1);float mx=max(C.r,max(C.g,C.b))+1e-5;C=mix(1.-exp(-C),C/mx*(1.-exp(-mx)),.74);C=pow(C,vec3(.52));C=mix(C,C*C*(3.-2.*C),.55);
 gl_FragColor=vec4(C,pow(dot(T,vec3(.3333)),.6));}`;
// Each ray starts at a slightly different depth in a pattern that repeats every 3 by 3 texels. Averaging 3 by 3 (across cube edges too) turns that into many more depth steps and leaves no grain.
const CLEAN = /*glsl*/`precision highp float;varying vec2 v;uniform samplerCube A;uniform vec3 X,Y,Z;uniform float s;void main(){vec3 d=Z+X*v.x+Y*v.y,x=normalize(X)*s,y=normalize(Y)*s;vec4 c=vec4(0.);for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)c+=textureCube(A,d+x*float(i)+y*float(j));c/=9.;float g=(fract(52.9829189*fract(dot(gl_FragCoord.yx,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=c+g;}`;
const FACES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]].map(f => f.map(v => new V3(...v)));
const black3 = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };

export function frameOf(pc, roll = 0) { // columns: right, up and toward Earth, as in a photograph
  const z = new V3(...pc).normalize().negate(), n = new V3(0, 0, 1), y0 = n.addScaledVector(z, -n.dot(z)).normalize(), x0 = new V3().crossVectors(y0, z), a = roll * D;
  const y = y0.clone().multiplyScalar(Math.cos(a)).addScaledVector(x0, Math.sin(a)), x = new V3().crossVectors(y, z); return { x, y, z, m: new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z) }; // m: world to picture
}

export class NebField {
  constructor({ R, scene, nebs, q = 1, atlas = 'sky/nebulae.jpg' }) {
    this.R = R; this.draw = R.render.bind(R); this.nebs = nebs; this.q = q; this.t = TIERS[q]; this.load = .6; this.scene = scene; this.act = null; this.time = 0;
    nebs.forEach((n, i) => { n.i = i; n.sh = SHAPES[i]; n.f = frameOf(n.pc, n.sh.roll); n.up = n.f.y.toArray(); });
    this.sc = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad);
    this.none = black3(); this.cam = new V3(); this.o = new V3(); this.last = new V3(); this.v3 = new V3(); this.dw = new V3(); this.mv = new V3(); this.sp = 0; this.wo = new V3(); this.vis = 0;
    this.lightM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: quadV, fragmentShader: LIGHT, uniforms: { z: { value: 0 }, k: { value: 1 }, vx: { value: 1 / this.t.vol }, xs: { value: 1 }, Dn: { value: null }, st: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, st2: { value: new Float32Array(8) } } });
    this.cleanM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: quadV, fragmentShader: CLEAN, uniforms: { A: { value: null }, X: { value: new V3() }, Y: { value: new V3() }, Z: { value: new V3() }, s: { value: 0 } } });
    this.far(atlas); this.near(); this.starPts(); this.dust();
  }
  // ---- what you see
  far(url) { // all the distant ones in one draw
    const g = new THREE.InstancedBufferGeometry(), n = this.nebs.length; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.fd = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.fd.setUsage(THREE.DynamicDrawUsage); g.setAttribute('dr', this.fd); const X = new Float32Array(n * 3), Y = new Float32Array(n * 3), A = new Float32Array(n); this.nebs.forEach((o, i) => { X.set(o.f.x.toArray(), i * 3); Y.set(o.f.y.toArray(), i * 3); A[i] = i; });
    g.setAttribute('ax', new THREE.InstancedBufferAttribute(X, 3)); g.setAttribute('ay', new THREE.InstancedBufferAttribute(Y, 3)); g.setAttribute('ix', new THREE.InstancedBufferAttribute(A, 1)); this.fa = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); this.fa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('al', this.fa); g.instanceCount = 0;
    this.fu = { map: { value: null } }; const m = this.farM = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: this.fu, vertexShader: `attribute vec4 dr;attribute vec3 ax,ay;attribute float ix,al;varying vec2 q;varying float vA;varying vec2 vC;void main(){q=position.xy;vA=al;vC=vec2(mod(ix,6.),floor(ix/6.));vec3 x=normalize(ax-dr.xyz*dot(ax,dr.xyz)),y=ay-dr.xyz*dot(ay,dr.xyz);y=normalize(y-x*dot(x,y));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(dr.xyz+(x*q.x+y*q.y)*dr.w)*100.,1.);${FAR}if(al<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `precision highp float;varying vec2 q;varying float vA;varying vec2 vC;uniform sampler2D map;void main(){vec2 u=(q*.49+.5);u=(vC+vec2(u.x,1.-u.y))/vec2(6.,6.);vec3 c=texture2D(map,vec2(u.x,1.-u.y)).rgb;float T=texture2D(map,vec2(u.x,.5-u.y)).g;float e=smoothstep(1.,.86,length(q));c=max(c-.012,0.);gl_FragColor=vec4(c*e*vA,mix(1.,T,e*vA));}` }));
    m.frustumCulled = false; m.renderOrder = -3.6; m.visible = false; this.scene.add(m);
    if (url) new THREE.TextureLoader().load(url, t => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; this.fu.map.value = t; }, undefined, () => console.warn('missing', url));
  }
  near() { // the one you are at: a sphere of directions, narrowed to the nebula while you are outside
    const g = new THREE.BufferGeometry(), gp = [], gi = [], NX = 40, NY = 26; for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { const a = 2 * Math.PI * x / NX; gp.push(Math.cos(a), y / NY, Math.sin(a)); if (x < NX && y < NY) { const i = y * (NX + 1) + x; gi.push(i, i + 1, i + NX + 2, i, i + NX + 2, i + NX + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); g.setIndex(gi); // y = angle from the middle, x and z = direction around it
    const u = this.u = { A: { value: null }, B: { value: null }, dA: { value: new V3() }, dB: { value: new V3() }, cA: { value: new V3(0, 0, 1) }, cB: { value: new V3(0, 0, 1) }, mA: { value: 1 }, mB: { value: 1 }, k: { value: 0 }, a: { value: 1 }, tt: { value: 1 }, ax: { value: new V3(0, 0, 1) }, cone: { value: 1 }, W: { value: new THREE.Matrix3() }, T: { value: 0 }, fl: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform vec3 ax;uniform float cone,T,fl;uniform mat3 W;varying vec3 vD;varying float vB;void main(){float th=position.y*3.14159265*cone;vec2 e=position.xz;vec3 x=normalize(abs(ax.y)<.9?cross(ax,vec3(0.,1.,0.)):cross(ax,vec3(1.,0.,0.))),y=cross(ax,x);vec3 d=ax*cos(th)+(x*e.x+y*e.y)*sin(th);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(d*W)*100.,1.);${FAR}vec3 s=vec3(sin(d.y*5.+T*.11)+sin(d.z*8.-T*.07),sin(d.z*6.-T*.09)+sin(d.x*7.+T*.06),sin(d.x*5.5+T*.08)+sin(d.y*9.-T*.05));vD=d+s*.0028*fl;vB=1.+fl*(.055*sin(d.x*3.+T*.23)*sin(d.y*3.7-T*.17)+.05*sin(d.z*6.+T*.31+d.y*2.));}`,
      fragmentShader: `precision highp float;varying vec3 vD;varying float vB;uniform samplerCube A,B;uniform vec3 dA,dB,cA,cB;uniform float mA,mB,k,a,tt;${ZOOM}void main(){vec3 d=normalize(vD)*tt;vec4 c;if(k<1.)c=textureCube(A,zoom(normalize(d+dA),cA,mA));if(k>0.){vec4 e=textureCube(B,zoom(normalize(d+dB),cB,mB));c=k<1.?mix(c,e,k):e;}gl_FragColor=vec4(c.rgb*vB*a,mix(1.,c.a,a));}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -3.5; this.mesh.visible = false; this.scene.add(this.mesh);
  }
  starPts() { // the young stars inside, dimmed by the dust between you and them
    const n = 80, g = new THREE.BufferGeometry(); this.sa = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.sb = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.sa); g.setAttribute('sb', this.sb); g.setDrawRange(0, 0);
    this.su = { cam: { value: this.cam }, W: this.u.W, px: { value: 1 }, a: { value: 1 }, k: { value: 20 }, Dn: { value: this.none } };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.su, vertexShader: `precision highp sampler3D;attribute vec3 sb;uniform vec3 cam;uniform mat3 W;uniform float px,a,k;uniform sampler3D Dn;varying vec3 vC;varying float vS;void main(){vec3 p=position-cam;float d=length(p),q=dot(cam,p)/d,s0=max(0.,-q-sqrt(max(q*q-dot(cam,cam)+1.,0.))),t=0.;for(int i=0;i<10;i++)t+=textureLod(Dn,(cam+p/d*mix(s0,d,(float(i)+.5)/10.))*.5+.5,0.).g;t*=1.5*k*(d-s0)/10.;
 float b=sb.x*exp(-t*.85);float s=clamp(sb.x*sb.y*20./pow(d,.55),3.,54.)*(.55+.45*exp(-t));vS=s;vC=mix(vec3(.74,.85,1.),vec3(1.,.76,.48),sb.z)*min(b,1.4)*a*min(1.,2.4/pow(d,.5));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p/d*W)*100.,1.);${FAR}gl_PointSize=s*px;if(b<.02||a<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: 'precision highp float;varying vec3 vC;varying float vS;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float c=smoothstep(min(1.,4.2/vS),0.,r),h=pow(1.-r,4.)*.55;gl_FragColor=vec4(vC*(c*1.2+h)+vec3(c*c*.45),1.);}' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = -3.4; this.pts.visible = false; this.scene.add(this.pts);
  }
  dust() { // things close enough for both eyes: thin wisps and motes that stream past as you move
    const r = rng(41), B = 46, u = this.wu = { wo: { value: this.wo }, W: this.u.W, cam: { value: this.cam }, a: { value: 0 }, px: { value: 1 }, det: { value: detail }, Dn: this.su.Dn, Ln: { value: this.none }, cH: { value: new V3() }, cO: { value: new V3() }, cR: { value: new V3() }, self: { value: 0 } };
    const HEAD = `precision highp sampler3D;uniform vec3 wo,cam,cH,cO,cR;uniform mat3 W;uniform float a,px,self;uniform sampler3D Dn,Ln;varying vec4 vC;
vec3 at(vec3 b){return mod(b-wo+${B}.,${2 * B}.)-${B}.;}
vec4 gas(vec3 p){vec3 l=(cam+W*p*.0035)*.5+.5;vec4 L=textureLod(Ln,l,0.),g=textureLod(Dn,l,0.);L.rb*=L.rb;L.rb/=1.02-L.rb;vec3 c=mix(cH,cO,smoothstep(.3,.85,L.g))*min(L.r*2.2,1.)*(.25+g.r*3.)+cR*min(L.b,1.)*(.12+g.g);c=mix(c,(cH*g.r*2.+cR*g.b+cO*.06),self);return vec4(c,g.g);}`;
    if (this.t.wisps) {
      const N = this.t.wisps, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = new Float32Array(N * 3), Q = new Float32Array(N * 3); for (let i = 0; i < N; i++) { P.set([r(), r(), r()].map(v => (v * 2 - 1) * B), i * 3); Q.set([r(), 3.5 + r() * 5, r() * 6.28], i * 3); } g.setAttribute('b', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('s', new THREE.InstancedBufferAttribute(Q, 3)); g.instanceCount = N;
      this.wisps = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...OVER, side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec3 b,s;varying vec2 q;varying float vS;${HEAD}void main(){vec3 p=at(b);float d=length(p),f=smoothstep(7.,13.,d)*smoothstep(${B}.,30.,d);q=position.xy;vS=s.x;vec4 g=gas(p);vC=vec4(g.rgb,.35+g.a)*f*a;float z=min(s.y,d*.20);vec2 e=q*vec2(1.5,.75)*z,o=vec2(e.x*cos(s.z)-e.y*sin(s.z),e.x*sin(s.z)+e.y*cos(s.z));vec4 v=viewMatrix*vec4(p,1.);v.xy+=o;gl_Position=projectionMatrix*v;${LOGZ}if(f*a<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
        fragmentShader: 'precision highp float;varying vec2 q;varying float vS;varying vec4 vC;uniform sampler2D det;void main(){float r=dot(q,q);if(r>1.)discard;float n=texture2D(det,q*vec2(.17,.10)+vS*7.).r,m=texture2D(det,q*vec2(.45,.2)+vS*3.+n*.2).r;float f=(1.-r)*(1.-r*.5)*smoothstep(.38,.70,n*.55+m*.45);gl_FragColor=vec4(vC.rgb*f*1.15,1.-f*min(vC.a*1.1,.62));}' }));
      this.wisps.frustumCulled = false; this.wisps.renderOrder = -1.5; this.wisps.visible = false; this.scene.add(this.wisps);
    }
    const N = this.t.motes, g = new THREE.BufferGeometry(), P = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) P[i] = (r() * 2 - 1) * B; g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `${HEAD}void main(){vec3 p=at(position);float d=length(p),f=smoothstep(2.5,6.,d)*smoothstep(${B}.,24.,d);vec4 g=gas(p);vC=vec4((g.rgb*.8+dot(g.rgb,vec3(.33))*.8+.05)*f*a,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);${LOGZ}gl_PointSize=clamp(26./d,1.4,4.)*px;}`, fragmentShader: 'precision highp float;varying vec4 vC;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vC.rgb*max(1.-r,0.),1.);}' }));
    this.motes.frustumCulled = false; this.motes.renderOrder = -1.4; this.motes.visible = false; this.scene.add(this.motes);
  }
  // ---- building one
  pass(rt, layer, mat, x, y, w, h) { const { R } = this, xr = R.xr.enabled, old = R.getRenderTarget(), f = R.getActiveCubeFace(), ac = R.autoClear; R.xr.enabled = false; R.autoClear = false; if (w) { rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true; } this.quad.material = mat; R.setRenderTarget(rt, layer); this.draw(this.sc, this.oc); R.setRenderTarget(old, f); R.xr.enabled = xr; R.autoClear = ac; }
  open(n) { // start on a new nebula
    this.close(); const t = this.t, s = n.sh, vol = () => { const r = new THREE.WebGL3DRenderTarget(t.vol, t.vol, t.vol, RT); r.texture.wrapR = THREE.ClampToEdgeWrapping; return r; }, c = a => new V3(...a), id = this.id = (this.id || 0) + 1;
    if (!this.N3) { this.N3 = new THREE.WebGL3DRenderTarget(96, 96, 96, RT); for (const k of ['wrapS', 'wrapT', 'wrapR']) this.N3.texture[k] = THREE.RepeatWrapping; this.noiseM = new THREE.ShaderMaterial({ depthTest: false, vertexShader: quadV, fragmentShader: NOISE, uniforms: { z: { value: 0 } } }); this.nz = 0; }
    this.act = n; this.Dn = vol(); this.Ln = vol(); this.lo = [0, 1, 2].map(() => new THREE.WebGLCubeRenderTarget(t.lo, RT)); this.hi = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(t.hi, RT)); this.raw = [t.lo, t.hi].map(k => new THREE.WebGLCubeRenderTarget(k, RT)); this.stage = 'compile'; this.z = 0; this.cur = this.prev = this.job = null; this.fade = 1; this.vis = 0;
    this.mu = { N3: { value: this.N3.texture }, Dn: { value: this.none }, Ln: { value: this.none }, z: { value: 0 }, mode: { value: 0 }, m: { value: 1 }, k: { value: s.k }, ex: { value: s.ex }, H: { value: t.h }, X: { value: new V3() }, Y: { value: new V3() }, Z: { value: new V3() }, o: { value: new V3() }, c: { value: new V3(0, 0, 1) }, cH: { value: c(s.h) }, cO: { value: c(s.o) }, cR: { value: c(s.r) }, cM: { value: c(s.m || s.h.map((v, i) => v * .6 + s.o[i] * .25 + [.35, .2, .1][i])) } };
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: quadV, fragmentShader: marchF(s), uniforms: this.mu });
    const L = this.lightM.uniforms; L.Dn.value = this.Dn.texture; L.k.value = s.k; L.xs.value = s.x; L.st.value.forEach((v, i) => { const q = s.st[i]; v.set(...(q ? q.slice(0, 4) : [0, 0, 0, 0])); L.st2.value[i] = q ? q[4] : 0; });
    const r = rng(seedOf(n.n)), gs = () => r() + r() + r() - 1.5; let k = 0; for (const q of s.st) if (q[5]) { this.sa.setXYZ(k, q[0], q[1], q[2]); this.sb.setXYZ(k++, .9 + q[5] * .35, q[5], q[6]); } if (s.cl) for (let i = 0; i < s.cl[0]; i++) { const [, x, y, z, w] = s.cl; this.sa.setXYZ(k, x + gs() * w * 1.2, y + gs() * w * 1.2, z + gs() * w); const b = .14 + r() ** 4 * .8; this.sb.setXYZ(k++, b, .5 + b * .5, r() < .2 ? .8 : r() * .3); } this.sa.needsUpdate = this.sb.needsUpdate = true; this.pts.geometry.setDrawRange(0, k); this.nst = k;
    this.u.W.value.copy(n.f.m); this.su.k.value = s.k; const w = this.wu; w.cH.value.set(...s.h); w.cO.value.set(...s.o); w.cR.value.set(...s.r); w.self.value = s.self ? 1 : 0;
    // compile in the background, then go on
    this.quad.material = this.mat; const old = this.R.getRenderTarget(); this.R.setRenderTarget(this.Dn, 0); const go = () => { if (this.id === id && this.stage === 'compile') this.stage = 'noise'; }, m = this.mat; setTimeout(go, 2000); // never wait longer than this
    m.userData.settled = false; const end = () => { m.userData.settled = true; if (m.userData.drop) m.dispose(); go(); }; try { this.R.compileAsync(this.sc, this.oc).then(end, end); } catch { end(); } this.R.setRenderTarget(old);
  }
  close() { if (!this.act) return; for (const r of [this.Dn, this.Ln, ...this.lo, ...this.hi, ...this.raw]) r.dispose(); this.mat.userData.settled ? this.mat.dispose() : this.mat.userData.drop = true; this.act = this.cur = this.prev = this.job = null; this.su.Dn.value = this.wu.Ln.value = this.none; this.u.A.value = this.u.B.value = null; this.mesh.visible = this.pts.visible = this.motes.visible = false; if (this.wisps) this.wisps.visible = false; this.id++; }
  zoomFor(o) { const d = o.length(), a = d > 1.02 ? Math.asin(1.02 / d) : 0; return d > 1.02 ? LOOK.m / Math.tan(a / 2) : 1 + (LOOK.m - 1) * clamp((d - .35) / .67, 0, 1) ** 2; }
  expose(o) { const s = this.act.sh, w = clamp((1.15 - o.length()) / .7, 0, 1); let l = 0; for (const q of s.st) l += q[3] / ((q[0] - o.x) ** 2 + (q[1] - o.y) ** 2 + (q[2] - o.z) ** 2 + .02); return s.ex * (1 + w * ((s.i ?? .8) / (1 + .3 * l) - 1)); }
  begin(o, hi) { const pool = hi ? this.hi : this.lo, rt = pool.find(r => r !== this.cur?.rt && r !== this.prev?.rt); if (!rt) return; const c = o.clone(), d = c.length(); this.job = { rt, hi, raw: this.raw[hi ? 1 : 0], fin: 0, o: c, c: d > .05 ? c.clone().multiplyScalar(-1 / d) : new V3(0, 0, -1), m: this.zoomFor(o), ex: this.expose(o), face: 0, x: 0, y: 0 }; }
  tile(size) { // one tile of the cube map being painted; returns its cost
    const j = this.job, n = j.rt.width, u = this.mu, F = FACES[j.face], w = Math.min(size, n - j.x), h = Math.min(size, n - j.y), cx = (j.x + w / 2) / n * 2 - 1, cy = (j.y + h / 2) / n * 2 - 1;
    let cost = 1; const D0 = j.o.length(); if (D0 > 1.02) { const v = this.v3.copy(F[2]).addScaledVector(F[0], cx).addScaledVector(F[1], cy), l = v.length(), t = Math.acos(clamp(v.dot(j.c) / l, -1, 1)), lim = 2 * Math.atan(LOOK.m); if (t - 1.5 * size / n / l * 1.42 > lim) cost = .08; }
    u.mode.value = 1; u.o.value.copy(j.o); u.c.value.copy(j.c); u.m.value = j.m; u.ex.value = j.ex; u.H.value = this.t.h * (j.hi ? 1 : 1.6) * (this.act.sh.self && j.hi ? .62 : 1); this.basis(u, F, cx, cy, w / n, h / n); this.pass(j.raw, j.face, this.mat, j.x, j.y, w, h);
    j.x += size; if (j.x >= n) { j.x = 0; j.y += size; if (j.y >= n) { j.y = 0; j.face++; } } return cost * w * h / (size * size);
  }
  basis(u, F, cx, cy, a, b) { u.Z.value.copy(F[2]).addScaledVector(F[0], cx).addScaledVector(F[1], cy); u.X.value.copy(F[0]).multiplyScalar(a); u.Y.value.copy(F[1]).multiplyScalar(b); }   // the quad fills the tile, so the face basis shifts to match
  clean() { const j = this.job, n = j.rt.width, u = this.cleanM.uniforms, h = n / 2, k = j.fin % 4, x = k % 2, y = k >> 1; u.A.value = j.raw.texture; u.s.value = 2 / n; this.basis(u, FACES[j.fin >> 2], x - .5, y - .5, .5, .5); this.pass(j.rt, j.fin >> 2, this.cleanM, x * h, y * h, h, h); j.fin++; }
  work(b) { // b tiles worth of building this frame
    const t = this.t, m = this.mu; if (this.stage === 'noise') { if (this.nz >= 96) { this.stage = 'gas'; } else { for (let i = 0; i < Math.max(1, Math.round(b * 2)) && this.nz < 96; i++) { this.noiseM.uniforms.z.value = (this.nz + .5) / 96; this.pass(this.N3, this.nz++, this.noiseM); } return; } }
    if (this.stage === 'gas') { m.mode.value = 0; const n = Math.max(1, Math.round(b * 3)); for (let i = 0; i < n && this.z < t.vol; i++) { m.z.value = (this.z + .5) / t.vol * 2 - 1; this.pass(this.Dn, this.z++, this.mat); } if (this.z >= t.vol) { this.stage = 'light'; this.z = 0; m.Dn.value = this.Dn.texture; } return; }
    if (this.stage === 'light') { const n = Math.max(1, Math.round(b * 2)); for (let i = 0; i < n && this.z < t.vol; i++) { this.lightM.uniforms.z.value = (this.z + .5) / t.vol * 2 - 1; this.pass(this.Ln, this.z++, this.lightM); } if (this.z >= t.vol) { this.stage = 'ready'; m.Ln.value = this.Ln.texture; this.su.Dn.value = this.Dn.texture; this.wu.Ln.value = this.Ln.texture; } return; }
    if (this.stage !== 'ready' || !this.job) return; const size = b < .5 ? t.tile / 2 : t.tile; if (this.job.x % size || this.job.y % size) this.job.x = Math.floor(this.job.x / size) * size; let k = b < .5 ? b * 4 : b, i = 0; while (k > .05 && this.job.face < 6 && i++ < 12) k -= this.tile(size);
    if (this.job.face >= 6) { for (let i = this.job.hi ? 1 : 6; i-- > 0 && this.job.fin < 24;) this.clean(); if (this.job.fin < 24 || this.fade < 1) return; this.prev = this.cur; this.cur = this.job; this.job = null; this.fade = this.prev ? 0 : 1; }
  }
  flush(max = 4000) { while (max-- && this.act && this.stage !== 'compile' && (this.stage !== 'ready' || !this.cur?.hi || this.fade < 1)) { if (this.stage === 'ready' && !this.job && !this.cur?.hi) this.begin(this.o, true); this.work(4); this.fade = 1; } }
  // ---- every frame. S.auto tells where a trip is going, so the arrival view is ready in time
  step(Pw, dt, gain, px, xr, S, PC) {
    let best = null, bd = LOOK.near; const u = this.u, A = S?.auto; this.time += dt; let k = 0, any = false; const da = this.fd.array, al = this.fa.array;
    if (A !== this.trip) { this.trip = A; this.dest = null; if (A) { const e = A.end(); const n = this.nebs.find(n => n.pc === e.pc || (Math.abs(n.pc[0] - e.pc[0]) + Math.abs(n.pc[1] - e.pc[1]) + Math.abs(n.pc[2] - e.pc[2])) < 1e-6 * n.R); if (n) { this.dest = n; const g = this.goal = new V3(...[0, 1, 2].map(i => (e.pc[i] - n.pc[i] + e.m[i] / PC) / n.R)).applyMatrix3(n.f.m); if (g.length() > 6) this.dest = null; } } }
    for (const n of this.nebs) { const x = Pw[0] - n.pc[0], y = Pw[1] - n.pc[1], z = Pw[2] - n.pc[2], l = Math.hypot(x, y, z), d = l / n.R, i = n.i * 4; if (d < bd) { bd = d; best = n; } const on = n === this.act ? 1 - this.vis : 1, a = gain * on * clamp((640 - d) / 260, 0, 1) * Math.min(1, .45 + 14 / d) * clamp((d - 1.05) / .5, 0, 1); da[i] = -x / l; da[i + 1] = -y / l; da[i + 2] = -z / l; da[i + 3] = d > 1.02 ? Math.tan(Math.asin(1 / d)) * 1.02 : 1; al[n.i] = a; if (a > .004) any = true; }
    this.farM.geometry.instanceCount = this.nebs.length; this.fd.needsUpdate = this.fa.needsUpdate = true; this.farM.visible = any && !!this.fu.map.value;
    if (this.dest) best = this.dest; const n0 = this.act; if (!best && n0) { const d = Math.hypot(Pw[0] - n0.pc[0], Pw[1] - n0.pc[1], Pw[2] - n0.pc[2]) / n0.R; if (d < LOOK.far) best = n0; }
    if (best !== n0) { if (best) this.open(best); else this.close(); } const n = this.act; if (!n) return;
    const c = this.cam.set(...[0, 1, 2].map(i => (Pw[i] - n.pc[i]) / n.R)); this.dw.copy(c).sub(this.last); if (n !== n0) this.dw.set(0, 0, 0); this.last.copy(c); this.mv.lerp(this.v3.copy(this.dw).multiplyScalar(1 / Math.max(dt, .001)), Math.min(1, dt * 6)); c.applyMatrix3(n.f.m); const d = c.length(), sc = Math.max(.35, Math.abs(d - .25) * .8), v = this.dw.length() / Math.max(dt, .001) / sc; this.sp += (v - this.sp) * Math.min(1, dt * 6);
    this.o.copy(this.dest ? this.goal : c);
    // how much building this frame can carry
    const goal = xr ? 1 / 72 : 1 / 60; this.load = dt > goal * 1.35 ? Math.max(.25, this.load * .93) : Math.min(this.t.max * (S?.gov ?? 1), this.load + dt * .5); const fast = this.sp > .22;
    if (this.stage === 'ready') {
      const o = this.o, tol = (this.dest ? 1e-3 : .028) * sc, off = q => q ? q.o.distanceTo(o) : 1e9;
      if (this.job && !this.dest && this.job.hi && fast && off(this.job) > sc * .12) this.job = null;   // moved on before it was finished
      if (!this.job && (this.fade >= 1 || fast)) { if (!this.cur || (off(this.cur) > tol && (fast || !this.cur.hi || off(this.cur) > sc * .10))) this.begin(fast && !this.dest ? this.v3.copy(this.mv).applyMatrix3(n.f.m).multiplyScalar(.5).clampLength(0, .4 * sc).add(o) : o, false); /* aimed a little ahead */ else if (!fast && (!this.cur.hi || off(this.cur) > tol)) this.begin(o, true); }
    }
    this.work(this.load);
    if (this.fade < 1) this.fade = Math.min(1, this.fade + dt / (this.cur.hi ? .7 : .28)); const q = this.cur, p = this.fade < 1 ? this.prev : null; this.vis = q ? Math.min(1, this.vis + dt / .8) : 0;
    this.mesh.visible = !!q && gain > .01; this.pts.visible = this.stage === 'ready' && this.nst > 0 && gain > .05; const inn = clamp((1.22 - d) / .3, 0, 1) * gain * this.vis; this.motes.visible = inn > .02; if (this.wisps) this.wisps.visible = inn > .02 && (S?.gov ?? 1) > .6;
    if (q) { const a = p || q; u.A.value = a.rt.texture; u.B.value = q.rt.texture; u.dA.value.copy(c).sub(a.o); u.dB.value.copy(c).sub(q.o); u.cA.value.copy(a.c); u.cB.value.copy(q.c); u.mA.value = a.m; u.mB.value = q.m; const f = this.fade; u.k.value = p ? f * f * (3 - 2 * f) : 1; u.a.value = this.vis * gain; u.tt.value = Math.max(d, .55); u.ax.value.copy(c).multiplyScalar(d > .05 ? -1 / d : 0); if (d <= .05) u.ax.value.set(0, 0, -1); u.cone.value = d > 1.03 ? Math.min(1, (Math.asin(1.02 / d) * 1.04 + .01) / Math.PI) : 1; u.T.value = this.time; u.fl.value = clamp(1.6 - d, 0, 1); }
    this.su.px.value = px; this.su.a.value = gain * Math.max(.0, this.vis) * clamp((LOOK.near - d) / 12, 0, 1);
    this.wu.a.value = inn; this.wu.px.value = px; const mv = this.dw.multiplyScalar(420), ml = mv.length(), cap = 30 * dt; if (ml > cap) mv.multiplyScalar(cap / ml); this.wo.add(mv); this.wo.x += dt * .22; this.wo.z += dt * .13; for (const a of ['x', 'y', 'z']) this.wo[a] = ((this.wo[a] % 92) + 92) % 92;
  }
  // a flat picture from Earth's side, used to make the atlas and to check shapes: half = half-width in radii
  picture(n, rt, x, y, w, half = 1.02) { this.open(n); this.stage = 'noise'; while (this.stage !== 'ready') this.work(8); const u = this.mu; u.mode.value = 2; u.ex.value = n.sh.ex; u.o.value.set(0, 0, 40); u.X.value.set(half / 40, 0, 0); u.Y.value.set(0, half / 40, 0); u.Z.value.set(0, 0, -1); u.H.value = this.t.h * (n.sh.self ? .5 : .8); this.pass(rt, 0, this.mat, x, y, w, w); }
}
