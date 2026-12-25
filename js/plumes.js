// Eruptions that really happen, at the places they happen. Heights are the observed ones.
import * as THREE from 'three';
import { LOGZ } from './shaders.js';
const D = Math.PI / 180;
export const VENTS = [ // world, lat, lon east, height km, spread, colours, vents along a crack
  { b: 'Io', n: 'Pele', lat: -18.7, lon: 104.7, h: 300, sp: .62, c: [1.0, .50, .28], hot: 1 }, { b: 'Io', n: 'Prometheus', lat: -1.5, lon: -153.9, h: 100, sp: .75, c: [.80, .85, .95], hot: 1 }, { b: 'Io', n: 'Loki', lat: 13, lon: 51.2, h: 70, sp: .6, c: [.95, .72, .45], hot: 1 },
  { b: 'Enceladus', n: 'Damascus', lat: -80.5, lon: 72, h: 180, sp: .16, c: [.80, .90, 1], line: 1 }, { b: 'Enceladus', n: 'Baghdad', lat: -87, lon: 40, h: 200, sp: .14, c: [.80, .90, 1], line: 1 }, { b: 'Triton', n: 'Hili', lat: -57, lon: 28, h: 8, sp: .10, c: [.42, .36, .34] },
];
export class Plumes {
  constructor(q) { this.n = [900, 1800, 4200][q]; this.on = []; }
  build(b, v) {
    const n = this.n, s = new Float32Array(n * 4), g = new THREE.BufferGeometry(); for (let i = 0; i < n * 4; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4)); const la = v.lat * D, lo = v.lon * D, d = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], H = v.h * 1000, vz = Math.sqrt(2 * b.g * H), r = b.R + b.ground(d);
    const u = { up: { value: new THREE.Vector3(...d) }, t: { value: 0 }, V: { value: vz }, G: { value: b.g }, sp: { value: v.sp }, H: { value: H }, col: { value: new THREE.Vector3(...v.c) }, hot: { value: v.hot || 0 }, line: { value: v.line || 0 }, px: { value: 600 }, sun: b.u.aSun };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: v.b === 'Triton' ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: u, vertexShader: `attribute vec4 s;uniform vec3 up,sun;uniform float t,V,G,sp,H,px,line;varying float a,ht;void main(){
 vec3 X=normalize(cross(up,vec3(.3,.7,.64))),Y=cross(up,X);float big=step(.38,s.w),T=2.*V/G,k=mix(pow(s.z,3.)*.16+.004,1.,big);float v=V*sqrt(k)*(.92+.08*s.y),life=2.*v/G,age=fract(s.x+t/life)*life;
 float an=s.y*6.2832*7.,r=sp*sqrt(s.z)*mix(.35,1.,big);vec3 dir=normalize(up+(X*cos(an)+Y*sin(an))*r);vec3 p=dir*v*age-up*.5*G*age*age;if(line>.5){ // Enceladus: separate jets along a crack, too fast to ever fall back
 age=fract(s.x+t*V/H*.55);float j=floor(s.y*8.)/7.-.5;dir=normalize(up+X*(j*.5+cos(an)*.07*s.z)+Y*(sin(j*19.)*.12+sin(an)*.07*s.z));p=dir*H*1.25*pow(age,1.15)+X*j*H*.16;v=H;life=1.;}
 float f=line>.5?age:age/life;ht=clamp(dot(p,up)/H,0.,1.);vec4 w=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;${LOGZ}float size=H*mix(.016+f*.16,.05+f*.42,big);float z=max(length(w.xyz),1.);float ps=px*size/z;gl_PointSize=clamp(ps,1.,380.);
 float lit=.25+.75*smoothstep(-.35,.25,dot(up,sun)+ht*.3);a=lit*mix(1.,.55,line)*pow(1.-f,mix(1.4,2.2,line))*mix(mix(.10,1.4,line),mix(1.,.75,line),smoothstep(0.,.10,f))*min(1.,ps/1.5)*smoothstep(size*.3,size*2.2,z)*mix(.8,.62,big);}`, fragmentShader: `precision highp float;varying float a,ht;uniform vec3 col;uniform float hot;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float e=(1.-r);vec3 c=mix(col,vec3(1.,.42,.12)*1.6,hot*exp(-ht*34.));gl_FragColor=vec4(c,a*e*e*(.75+.25*e)*${v.b === 'Triton' ? '.30' : '.15'});}` }));
    m.frustumCulled = false; m.renderOrder = 7; m.position.set(d[0] * r, d[1] * r, d[2] * r); b.group.add(m); return { m, u, v, b };
  }
  update(b, time, px) { // only the world you are at
    if (this.b !== b) { for (const p of this.on) { p.m.removeFromParent(); p.m.geometry.dispose(); p.m.material.dispose(); } this.on = []; this.b = null; }
    if (b?.height && b.real && !this.b) { this.b = b; for (const v of VENTS) if (v.b === b.n) this.on.push(this.build(b, v)); } for (const p of this.on) { p.u.t.value = time; p.u.px.value = px; }
  }
}
