import * as THREE from 'three';
import { SKY_GL } from './sky.js';
// One depth curve from 5 cm to beyond 10^14 m, computed per vertex so it costs nothing per pixel.
export const LOGZ = 'if(projectionMatrix[3][3]<.5)gl_Position.z=(log2(max(1e-6,gl_Position.w*8.+1.))*.04-1.)*gl_Position.w;';   // skipped for the sun's flat shadow camera
THREE.ShaderChunk.project_vertex += '\n' + LOGZ + '\n';

export const ATM = /*glsl*/`
uniform vec3 aSun,aRay,aMie; uniform vec4 aP;   // aP: H/R, haze tau, g, top radius (all in planet radii)
uniform vec3 sunCol; uniform float aOn;
${SKY_GL}
vec3 hazeT(){return mix(aMie,vec3(1.),smoothstep(.5,1.,aP.y))*aP.y;} // what the haze takes out of the light: thick haze (Venus, Titan) dims every color alike and glows in its own
float airm(float mu){float m=max(mu,0.);float d=max(-mu,0.);return (1./(m+.025*exp(-11.*m)))*(1.+d*d*1500.);}
// ro, rd in planet radii, body frame. Returns inscatter (Rayleigh, haze) and transmittance.
void scatter(vec3 ro,vec3 rd,float tmax,const int N,out vec3 R,out vec3 M,out vec3 T){
  R=vec3(0.);M=vec3(0.);T=vec3(1.);
  float b=dot(ro,rd),r2=dot(ro,ro),c=r2-aP.w*aP.w,q=b*b-c; if(q<0.||aOn<.5)return; q=sqrt(q);
  float t0=max(0.,-b-q),t1=min(-b+q,tmax); if(t1<=t0)return;
  float odR=0.,odM=0.,H=aP.x; vec3 ht=hazeT(),tot=aRay+ht;
  float peri=clamp(-b,t0,t1),prev=t0;
  for(int i=0;i<N;i++){
    float f=(float(i)+1.)/float(N),t; // samples bunch up near the lowest point of the ray
    float s=f*2.-1.; t = s<0.? mix(peri,t0,pow(-s,1.7)) : mix(peri,t1,pow(s,1.7));
    float dt=t-prev; vec3 p=ro+rd*(prev+dt*.5); prev=t; if(dt<=0.)continue;
    float r=length(p),h=max(0.,r-1.),dn=exp(-h/H),d=dn*dt/H; float mu=dot(p,aSun)/r;
    vec3 ts=tot*d; vec3 tv=aRay*odR+ht*odM; vec3 wt=(1.-exp(-ts))/max(ts,vec3(1e-5)); vec3 tl=tot*dn*airm(mu);
    float cut=smoothstep(-.32,-.02,mu);
    vec3 at=wt*exp(-tv-tl)*cut+wt*exp(-tv)*exp(-tot*.35)*.045*smoothstep(-.12,.25,mu); // second term: light scattered more than once
    at*=eclAir(p);R+=at*d;M+=at*d*eclHaze();odR+=d;odM+=d;
  }
  R*=aRay;M*=aMie*aP.y;T=exp(-aRay*odR-ht*odM);
}
vec3 phase(vec3 R,vec3 M,float c){float g=aP.z,g2=g*g;return (R*(.75*(1.+c*c))+M*((1.-g2)/pow(max(1e-3,1.+g2-2.*g*c),1.5))*.8)*sunCol*1.05;}
`;
export const TONE = /*glsl*/`vec3 tone(vec3 x){x*=1.05;x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(1./2.2));}`;

// Wave directions: whole numbers of waves in 8192 m, so chunks meet without a seam
export const WAVES = [[90, 110, -60], [120, 150, 70], [-190, 95, 210], [260, -330, 120]].map(v => v.map(q => q * 2 * Math.PI / 8192));
export const groundVS = /*glsl*/`${WAVES.map((v, i) => `const vec3 WK${i + 1}=vec3(${v.map(q => q.toFixed(8)).join(',')});`).join('')}
attribute vec4 ex; varying vec3 vN,vD,vL,vR,vM,vT; varying float vH,vDist; varying vec3 vW; uniform vec3 cOff,camB; uniform float uR,uTime; uniform vec4 uK; uniform mat3 toB;
${ATM}
void main(){
  vN=normal;vD=ex.xyz;vH=ex.w;vL=position+cOff;
  vec4 wp=modelMatrix*vec4(position,1.);
  if(uK.w>.5&&vH<uK.x){float l=length(wp.xyz);if(l<900.){ // real waves near you; the same sum moves the ship (bodies.js wave)
    vec4 f=vec4(1.)-smoothstep(vec4(300.,200.,120.,70.),vec4(900.,560.,320.,170.),vec4(l)); f*=vec4(.22,.18,.10,.05)*smoothstep(0.,4.,uK.x-vH);
    vec4 a=vec4(dot(vL,WK1),dot(vL,WK2),dot(vL,WK3),dot(vL,WK4))+uTime*vec4(1.08,1.24,1.5,1.81);vec4 s=sin(a)*f,k=cos(a)*f;
    vec3 g=WK1*k.x+WK2*k.y+WK3*k.z+WK4*k.w;vN=normalize(vD-(g-vD*dot(g,vD))*1.6);wp.xyz+=mat3(modelMatrix)*vD*(s.x+s.y+s.z+s.w);}} vec3 w=toB*wp.xyz; vDist=length(w);vW=w;  // world is camera-rig centred
  scatter(camB,normalize(w),vDist/uR,7,vR,vM,vT);
  gl_Position=projectionMatrix*viewMatrix*wp; ${LOGZ}
}`;
// Lighting shared by the ground, rocks and tracks: sun, sky, cast shadows, headlamp and light from a nearby planet.
export const LIGHT = /*glsl*/`
uniform highp sampler2D shN,shF; uniform mat4 shNm,shFm; uniform vec4 shK; uniform vec4 lamp; uniform vec3 lampO; uniform vec4 shine; uniform float uR,uTap;
float tap(highp sampler2D m,vec3 p,float tx,float b){ // soft-edged lookup
  vec2 q=p.xy/tx-.5,i=floor(q),f=q-i; i=(i+.5)*tx; float z=p.z-b;
  vec4 s=step(z,vec4(texture2D(m,i).r,texture2D(m,i+vec2(tx,0.)).r,texture2D(m,i+vec2(0.,tx)).r,texture2D(m,i+vec2(tx,tx)).r));
  return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);}
float soft(highp sampler2D m,vec3 p,float tx,float b){
  if(uTap<.5)return tap(m,p,tx,b);
  return (tap(m,p+vec3(-.9,-.4,0.)*tx,tx,b)+tap(m,p+vec3(.4,-.9,0.)*tx,tx,b)+tap(m,p+vec3(.9,.4,0.)*tx,tx,b)+tap(m,p+vec3(-.4,.9,0.)*tx,tx,b))*.25;}
float castS(vec3 w,vec3 n){
  float s=1.;
  if(shK.x>0.){vec3 p=(shNm*vec4(w+n*shK.z*1.6,1.)).xyz;vec2 e=abs(p.xy-.5);float g=max(e.x,e.y);if(g<.49&&p.z<1.)s=mix(soft(shN,p,shK.x,.0009),1.,smoothstep(.40,.49,g));}
  if(shK.y>0.){vec3 p=(shFm*vec4(w+n*shK.w*1.8,1.)).xyz;vec2 e=abs(p.xy-.5);float g=max(e.x,e.y);if(g<.49&&p.z<1.)s=min(s,mix(soft(shF,p,shK.y,.0012),1.,smoothstep(.38,.49,g)));}
  return s;}
vec3 lampL(vec3 w,vec3 n){if(lamp.w<=0.)return vec3(0.);vec3 l=w-lampO;float d=length(l);l/=d;float c=dot(l,lamp.xyz);return vec3(1.,.93,.80)*lamp.w*(smoothstep(.82,.965,c)+.10*smoothstep(.3,.9,c))*max(dot(n,-l),0.)/(1.+d*d*.0035)*1.5;}
`;
export const groundFS = /*glsl*/`
precision highp float; varying vec3 vN,vD,vL,vR,vM,vT,vW; varying float vH,vDist;
uniform sampler2D map,hmap,night,det,mA,mB,mC; uniform vec3 tint,camB; uniform vec4 uK,ringS,uMat; // uK: sea level, metres per height texel, near detail, has sea. uMat: sand share, relief, map-shadow steps, ice
uniform float uNight,uGas,uTime,uGlow,uFace; uniform vec4 uBio,uFog; uniform vec3 uLand; uniform sampler2D tm; uniform vec4 uT; // tm, uT: sharper color tiles near you (maps.js) // uBio.x: a living world with plants, sand and snow; uLand: color of the land around you
${ATM} ${TONE} ${LIGHT}
const float PI=3.14159265;
void main(){
  vec3 d=normalize(vD); float lon=atan(d.y,d.x),lat=asin(clamp(d.z,-1.,1.)); vec2 uv=vec2(lon/(2.*PI)+.5,lat/PI+.5);
  vec2 gx=dFdx(uv),gy=dFdy(uv); gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
  if(uGas>.5){float w=texture2D(det,vec2(uv.x*6.+uTime*.004,uv.y*14.)).r-.5;uv+=vec2(w*.004,w*.0016);}
  vec3 c=textureGrad(map,uv,gx,gy).rgb;
  if(uT.z>0.){vec2 p=vec2(uv.x,1.-uv.y)*uT.zw,q=p-uT.xy;q.x-=uT.z*floor(q.x/uT.z+.5);float k=(1.-smoothstep(1.5,1.95,max(abs(q.x),abs(q.y))))*(1.-smoothstep(1.5,4.5,max(length(gx*uT.zw),length(gy*uT.zw))*512.));
    if(k>0.){vec4 t=textureLod(tm,(uT.xy+q)*.25,0.);c=mix(c,t.rgb/max(t.a,.01),k*t.a);}}
  c=c*c; vec3 n=normalize(vN),ng=n;
  vec3 e=normalize(vec3(-d.y,d.x,1e-5)),no=cross(d,e); float mu=dot(d,aSun),cl=max(cos(lat),.06);
  float far=smoothstep(uK.y*6.,uK.y*60.,vDist),sh=1.,cav=1.;
  if(uGas<.5&&far>0.){ // crisp relief from the elevation map when seen from space
    vec2 tx=1./vec2(textureSize(hmap,0));
    float hx=textureGrad(hmap,uv+vec2(tx.x,0.),gx,gy).r-textureGrad(hmap,uv-vec2(tx.x,0.),gx,gy).r, hy=textureGrad(hmap,uv+vec2(0.,tx.y),gx,gy).r-textureGrad(hmap,uv-vec2(0.,tx.y),gx,gy).r;
    vec3 nm=normalize(d-e*(hx/(2.*uK.y*cl))-no*(hy/(2.*uK.y))); n=normalize(mix(n,nm,smoothstep(uK.y*30.,uK.y*110.,vDist))); // closer in, the ground mesh itself is finer than the map
    if(mu>-.05&&mu<.75){ // walk toward the sun across the map: crater rims and mountains cast real shadows
      float h0=textureGrad(hmap,uv,gx,gy).r+uK.y*.03,ta=mu/sqrt(max(1.-mu*mu,1e-4)),s=uK.y*1.1,o=0.;vec2 dir=normalize(vec2(dot(aSun,e),dot(aSun,no)));
      for(int i=0;i<12;i++){if(float(i)>=uMat.z)break;vec2 q=uv+vec2(dir.x/(2.*PI*uR*cl),dir.y/(PI*uR))*s;float h=textureGrad(hmap,q,gx,gy).r;o=max(o,(h-(h0+s*ta+s*s/(2.*uR)))/(s*.03+uK.y*.02));s*=1.42;}
      sh*=1.-clamp(o,0.,1.)*far;}
  }
  float water=0.,spec=0.,ds=1e4;vec3 wr=vec3(0.);
  if(uK.w>.5){float w=mix(.10,6.,smoothstep(300.,2e4,vDist));water=smoothstep(w,-w,vH-uK.x);ds=(uK.x-vH)*(length(dFdx(vL))+length(dFdy(vL)))/max(abs(dFdx(vH))+abs(dFdy(vH)),1e-5);} // ds: meters to the shore
  float dry=1.-water; float nearF=uK.z*(1.-smoothstep(300.,2.5e4,vDist));
  if(uGas<.5&&nearF>0.&&water<1.){
    vec2 q=uFace<1.?vL.yz:uFace<2.?vL.xz:vL.xy; vec3 t1=uFace<1.?vec3(0.,1.,0.):vec3(1.,0.,0.),t2=uFace<2.?vec3(0.,0.,1.):vec3(0.,1.,0.);
    float sl=1.-clamp(dot(n,d),0.,1.); vec3 mac=texture2D(det,q/256.).rgb-.5,big=texture2D(det,q/2048.+.31).rgb-.5;
    float f0=1.-smoothstep(5.,38.,vDist),f1=1.-smoothstep(45.,420.,vDist),f2=1.-smoothstep(500.,9000.,vDist); vec2 q2=vec2(-q.y,q.x);
    float st=smoothstep(.035,.16,sl+mac.r*.07+big.r*.06);
    vec3 a0=vec3(.5),a1=vec3(.5),b0=vec3(.5),b1=vec3(.5);
    if(st<.99){a1=texture2D(mA,q2/32.).rgb;if(f0>0.)a0=texture2D(mA,q/4.).rgb;
      if(uMat.x>0.){float sd=smoothstep(.0,.16,big.g+mac.b*.5+uMat.x-.5);if(sd>.01){a1=mix(a1,texture2D(mC,q2/32.).rgb,sd);if(f0>0.)a0=mix(a0,texture2D(mC,q/4.).rgb,sd);}}}
    if(st>.01){b1=texture2D(mB,q2/64.).rgb;if(f0>0.)b0=texture2D(mB,q/8.).rgb;}
    st=clamp(st+(mix(b1.b,a1.b,.5)-.5)*st*(1.-st)*5.,0.,1.);
    vec3 m0=(mix(a0,b0,st)-.5)*vec3(1.,-1.,1.),m1=(mix(a1,b1,st)-.5)*vec3(1.,-1.,1.);
    vec2 g=m0.xy*f0*1.5+vec2(m1.y,-m1.x)*f1*1.25+mac.gb*f2*.5; g*=uMat.y*dry;
    n=normalize(n-(t1*g.x+t2*g.y));
    cav=1.+dry*nearF*((m0.z*1.05*f0+m1.z*.95*f1)*uMat.y+mac.r*.55*f2+big.r*.45);
    if(uBio.x>.5){ // what grows or lies here, from the map color, height, latitude and slope
      vec3 b=mix(c,uLand,smoothstep(1.1,1.5,c.b/max(c.r,.003))); float L=dot(b,vec3(.3,.6,.1)),hi=vH-uK.x,sl0=5400.*cos(min(abs(lat)*1.22,1.5707)),gr=max(smoothstep(.72,1.02,b.g/max(b.r,.003)),.75*(1.-smoothstep(.07,.16,L)))*(1.-smoothstep(.4,.6,L))*(1.-smoothstep(sl0-1500.,sl0-700.,hi+big.r*600.)),v=(big.r*1.1+mac.g*1.1)*mix(1.,.35,smoothstep(800.,5000.,vDist));
      b=mix(b*1.12,mix(vec3(.21,.185,.085),vec3(.085,.135,.036),clamp(gr*1.25-.05+v,0.,1.))*(1.+mac.r*mix(.9,.1,smoothstep(200.,2500.,vDist))),gr*.85);
      b=mix(b,mix(vec3(.17,.155,.135),b,.35),smoothstep(.09,.27,sl+mac.r*.09)*.85);
      float bc=smoothstep(5.,1.2,hi+mac.r*3.);b=mix(b,vec3(.40,.325,.215),bc*.75*(1.-smoothstep(.1,.3,sl)))*mix(1.,.45,smoothstep(.55,.05,hi));
      float sn=max(smoothstep(-150.,250.,hi-sl0+v*420.),smoothstep(.42,.58,L)*smoothstep(.30,.16,(b.r-b.b)/max(b.r,.01)))*(1.-smoothstep(.22,.5,sl+mac.r*.1));
      b=mix(b,vec3(.80,.84,.90),sn);cav=mix(cav,1.+(cav-1.)*.4,sn);cav=mix(cav,1.+(cav-1.)*.3,smoothstep(300.,3500.,vDist));c=mix(c,b,nearF);}
    c*=max(cav,.12)*mix(1.,.80,st*dry*(1.-uMat.w));
    c=mix(c,c*vec3(1.08,.99,.90),clamp(mac.g*1.6+.2,0.,1.)*.5*dry);
  }
  c*=tint; float nl=max(dot(n,aSun),0.);
  if(uGas>.5){nl=pow(max(mu*.92+.08,0.),.85);c=pow(c,vec3(1.45))*.72;}
  vec3 sunT=vec3(1.),sky=vec3(0.); float amb=.005;
  if(aOn>.5){float m=airm(mu);sunT=exp(-(aRay+hazeT())*m)*smoothstep(-.12,.0,mu);sky=(aRay*1.5+aMie*min(aP.y,.8)*.7)*sunCol*smoothstep(-.18,.35,mu)*.9;sunT=mix(sunT,max(sunT,vec3(.35)*smoothstep(-.05,.3,mu)),step(.99,aP.y));}
  else nl*=smoothstep(-.02,.01,mu+max(vH,0.)/uR*8.);
  vec3 ec=eclGround(d,vL,uTime);sunT*=ec;sky*=eclAir(d);
  float ring=1.;
  if(ringS.w>0.&&abs(aSun.z)>.001){float t=-d.z/aSun.z;if(t>0.){vec3 p=d+aSun*t;float r=length(p.xy);if(r>ringS.x&&r<ringS.y)ring=1.-.6*ringS.w*smoothstep(ringS.x,ringS.x+.1,r)*(1.-.8*smoothstep(.0,.02,.04-abs(r-2.05)));}}
  if(uGas<.5&&nl>0.)sh*=castS(vW,ng);
  if(uBio.x>.5)sky=mix(sky,vec3(dot(sky,vec3(.33))),.45*nearF);sky*=mix(1.,.55+.45*sh,.6); // shaded hollows see less bright sky
  vec3 V=normalize(camB-d*(1.+vH/uR)); if(vDist<2e4)V=-normalize(vW);
  if(water>0.){
    vec2 q=uFace<1.?vL.yz:uFace<2.?vL.xz:vL.xy; vec3 t1=uFace<1.?vec3(0.,1.,0.):vec3(1.,0.,0.),t2=uFace<2.?vec3(0.,0.,1.):vec3(0.,1.,0.);
    float nr=1.-smoothstep(30.,700.,vDist),md=1.-smoothstep(600.,2.6e4,vDist),dp=max(uK.x-vH,0.);
    vec3 r1=texture2D(det,q/41.+uTime*vec2(.011,.007)).rgb-.5,r2=nr>0.?texture2D(det,q.yx/9.-uTime*vec2(.021,.027)).rgb-.5:vec3(0.);
    vec2 g=r1.gb*.20*md+r2.gb*.24*nr; vec3 wn=normalize(mix(d,normalize(vN),md)-(t1*g.x+t2*g.y));
    vec3 bd=uBio.x>.5?mix(vec3(.003,.024,.035),vec3(.014,.085,.088),exp(-dp/22.)):c*.75; bd=mix(bd,uBio.x>.5?vec3(.13,.27,.22):c*1.5,exp(-dp/3.2)); c=mix(c,mix(c*.75,bd,md),water);
    float fo=(1.-smoothstep(1.,24.,ds+r1.r*20.))*(1.-smoothstep(300.,3000.,vDist))*smoothstep(.36,.62,r2.r+.5+.34*sin(ds*.42+uTime*.8+r1.r*9.)-.2);c=mix(c,vec3(.72),fo*water);
    float nv=max(dot(wn,V),0.),fr=(.02+.98*pow(1.-nv,5.))*(1.-fo);vec3 hv=normalize(aSun+V);spec=pow(max(dot(wn,hv),0.),mix(mix(300.,150.,nr),220.,smoothstep(2e3,1e5,vDist)))*mix(1.1,1.5,nr)*water*(1.-fo)*mix(1.,sh,.9);
    wr=mix(sky,vec3(dot(sky,vec3(.33)))*vec3(.92,1.,1.1),.35+.4*fr)*fr*1.35*water;}
  if(uMat.w>0.&&nearF>0.){vec3 hv=normalize(aSun+V);spec+=uMat.w*nearF*pow(max(dot(n,hv),0.),70.)*.35*sh;} // ice glints
  vec3 col=c*(sunCol*sunT*nl*ring*sh*1.25+sky+amb+shine.w*vec3(.5,.72,1.)*max(dot(n,shine.xyz),0.)+(vDist<900.?lampL(vW,n):vec3(0.)))+spec*sunT*sunCol*step(0.,mu)+wr;
  if(uFl.w+uSkyL.g>0.)col+=c*skyLight(d,n)*(1.+2.*water);
  if(uNight>.5){vec3 q=textureGrad(night,uv,gx,gy).rgb;col+=q*q*smoothstep(.05,-.12,mu)*1.6;}
  if(uGlow>0.){float k=smoothstep(.10,.0,abs(texture2D(det,vL.xy/1024.+.1).r-.5))*smoothstep(.2,.55,texture2D(det,vL.yz/4096.).r);col+=vec3(1.,.22,.03)*k*uGlow*(.7+.6*cav);}
  col=col*vT+phase(vR,vM,dot(-V,aSun));
  gl_FragColor=vec4(tone(col),1.); if(uFog.w>0.)gl_FragColor.rgb=mix(uFog.rgb,gl_FragColor.rgb,exp(-vDist*uFog.w)); // weather
}`;
// Boulders take their colour from the ground map right under the player, so they match every world.
export const rockVS = /*glsl*/`varying vec3 vN,vO,vC,vW;varying vec3 vNo;uniform sampler2D map;uniform mat3 toB;uniform vec3 upB;
void main(){vec4 p=instanceMatrix*vec4(position,1.);vN=mat3(instanceMatrix)*normal;vNo=normal;float s=length(instanceMatrix[0].xyz);vO=position*s+instanceMatrix[3].xyz*.37;vec4 wp=modelMatrix*p;vW=toB*wp.xyz;
 vec3 m=textureLod(map,vec2(atan(upB.y,upB.x)/6.2831853+.5,asin(clamp(upB.z,-1.,1.))/3.14159265+.5),1.).rgb;float h=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*43758.5);vC=m*m*mix(.55,1.05,h);gl_Position=projectionMatrix*viewMatrix*wp;${LOGZ}}`;
export const rockFS = /*glsl*/`precision highp float;varying vec3 vN,vO,vC,vW,vNo;uniform sampler2D mB,mA;uniform vec3 tint,upB;uniform vec4 uMat,uFog;
${ATM} ${TONE} ${LIGHT}
void main(){vec3 n=normalize(vN),o=normalize(vNo),w=pow(abs(o),vec3(5.));w/=w.x+w.y+w.z;
 vec3 x=texture2D(mB,vO.yz/2.2).rgb,y=texture2D(mB,vO.xz/2.2).rgb,z=texture2D(mB,vO.xy/2.2).rgb;vec3 m=x*w.x+y*w.y+z*w.z-.5;vec3 f=texture2D(mA,vO.xz*1.3+vO.y).rgb-.5;
 vec3 a=normalize(cross(n,vec3(.31,.93,.2))),b=cross(n,a);n=normalize(n-(a*(m.r+f.r*.5)+b*(m.g+f.g*.5))*.75);
 float top=smoothstep(.35,.85,dot(normalize(vN),upB)); vec3 c=vC*tint*(1.+m.b*1.0+f.b*.5)*mix(.82,1.08,top);
 float mu=dot(upB,aSun),nl=max(dot(n,aSun),0.);vec3 sT=vec3(1.),sky=vec3(0.);
 if(aOn>.5){sT=exp(-(aRay+hazeT())*airm(mu))*smoothstep(-.12,0.,mu);sky=(aRay*1.5+aMie*min(aP.y,.8)*.7)*sunCol*smoothstep(-.18,.35,mu)*.9*(.65+.35*dot(n,upB));sT=mix(sT,max(sT,vec3(.35)*smoothstep(-.05,.3,mu)),step(.99,aP.y));}else nl*=smoothstep(-.02,.01,mu);
 vec3 ec=eclipse(upB);sT*=ec;sky*=ec;float sh=castS(vW,normalize(vN));float bounce=.05*max(-dot(n,upB),0.)*max(mu,0.);
 vec3 col=c*(sunCol*sT*(nl*sh*1.25+bounce)+sky+.005+skyLight(upB,n)+shine.w*vec3(.5,.72,1.)*max(dot(n,shine.xyz),0.)+lampL(vW,n));gl_FragColor=vec4(tone(col),1.);if(uFog.w>0.)gl_FragColor.rgb=mix(uFog.rgb,gl_FragColor.rgb,exp(-length(vW)*uFog.w));}`;
// Grass, bushes and trees near you: crossed cards from one picture sheet, lit per corner so they cost almost nothing per pixel.
export const plantVS = /*glsl*/`attribute vec4 iA,iB;varying vec2 vUv;varying vec3 vC;uniform mat3 toB;uniform vec3 upB,uE,uN,uLand;uniform float uTime,uDens,uFar;
${ATM} ${LIGHT}
void main(){vUv=vec2(0.);vC=vec3(0.);
 if(iA.w<=0.||iB.w>uDens){gl_Position=vec4(2.,2.,2.,1.);return;}
 float cr=cos(iB.y),sr=sin(iB.y);vec2 h=vec2(position.x*cr-position.z*sr,position.x*sr+position.z*cr);float bl=step(uv.y,-.5);
 vec3 wb=(modelMatrix*vec4(iA.xyz,1.)).xyz;float l=length(wb),k=iA.w*(1.-smoothstep(.86,1.,l/(iA.w>1.1?uFar:30.)));
 float sw=position.y*position.y*sin(uTime*1.3+iB.y*7.+iA.x*.15)*(iA.w>1.1?.010:.05);
 vec3 lp=iA.xyz+(uE*(h.x+sw)+uN*h.y)*k*iB.z+upB*(position.y*k+bl*.05*min(iA.w,1.6)); vec4 wp=modelMatrix*vec4(lp,1.);
 float cx=mod(iB.x,4.),cy=floor(iB.x/4.);vUv=bl>.5?vec2((3.+uv.x)/4.,(uv.y+2.)*.5):vec2((cx+.01+uv.x*.98)/4.,(1.-cy+uv.y)*.5);
 float mu=dot(upB,aSun);vec3 sT=vec3(1.),sky=vec3(0.);if(aOn>.5){sT=exp(-(aRay+hazeT())*airm(mu))*smoothstep(-.12,0.,mu);sky=(aRay*1.5+aMie*min(aP.y,.8)*.7)*sunCol*smoothstep(-.18,.35,mu)*.9;}
 float sh=1.;if(shK.y>0.){vec3 p=(shFm*vec4(toB*wb+upB*2.,1.)).xyz;vec2 e=abs(p.xy-.5);if(max(e.x,e.y)<.47&&p.z<1.)sh=tap(shF,p,shK.y,.0014);}
 vec3 nn=normalize(upB*.8+(uE*h.x+uN*h.y)*.9);float nl=max(dot(nn,aSun),0.)*.75+max(mu,0.)*.25;
 vC=(sunCol*sT*nl*sh*1.25+sky*(.6+.4*position.y)+.004+lampL(toB*wp.xyz,-normalize(toB*wp.xyz)))*mix(.55,1.,min(1.,position.y*1.6+step(1.1,iA.w)*.35))*(.78+.44*fract(iB.w*7.31))*(1.-bl);
 gl_Position=projectionMatrix*viewMatrix*wp;${LOGZ}gl_Position.z-=bl*.004*gl_Position.w;}`;
export const plantFS = /*glsl*/`precision highp float;varying vec2 vUv;varying vec3 vC;uniform sampler2D atl;${TONE}
void main(){vec4 t=texture2D(atl,vUv);float a=clamp((t.a-.45)/max(fwidth(t.a),.02)+.5,0.,1.);if(vC.g<=0.0&&vUv.x>.75&&vUv.y<.5)a=t.a;if(a<.06)discard;gl_FragColor=vec4(tone(t.rgb*t.rgb*vC),a);}`;
// Footprints and wheel tracks: thin quads that darken and shade the ground beneath them
export const markVS = /*glsl*/`attribute vec4 mk;varying vec2 q;varying float vK,vA;varying vec3 vA1,vA2;uniform mat3 toB;void main(){q=uv*2.-1.;vK=mk.x;vA=mk.y;vA1=normalize(mat3(instanceMatrix)*vec3(1.,0.,0.));vA2=normalize(mat3(instanceMatrix)*vec3(0.,0.,1.));vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;${LOGZ}gl_Position.z-=.0085*gl_Position.w;}`;
export const markFS = /*glsl*/`precision highp float;varying vec2 q;varying float vK,vA;varying vec3 vA1,vA2;uniform vec3 aSun;uniform float uDay;
float boot(vec2 p){float x=p.x*(1.+.10*p.y)-.06*sin(p.y*2.6);float a=length(vec2(x*1.45,(p.y+.36)*1.25))-.62,b=length(vec2(x*1.75,(p.y-.60)*1.7))-.52;return min(a,b);}
void main(){float h,al;if(vK<.5){float d=boot(q);if(d>.10)discard;float tr=step(.35,fract(q.y*6.5+.1))*step(d,-.05);h=mix(-1.,-.45,tr);al=smoothstep(.10,.0,d);float rim=smoothstep(.10,.03,d)*smoothstep(-.02,.03,d);h+=rim*1.6;}
 else{float x=abs(q.x);if(x>.98)discard;float c=step(.42,fract(q.y*2.+x*1.1));h=x<.82?mix(-.9,-.25,c):.45;al=smoothstep(.98,.86,x);}
 float gx=dFdx(h),gy=dFdy(h);float l=dot(aSun,vA1)*sign(q.x)*.25+(h<0.?-.34+h*.12:.20);
 gl_FragColor=vec4(vec3(step(0.,l)),clamp(abs(l),0.,.55)*al*vA*(l>0.?uDay:1.));}`;

export const skyVS = /*glsl*/`varying vec3 vP,vR,vM,vT; uniform mat3 toB; uniform vec3 camB; uniform float uR,uIn;
${ATM}
void main(){vec4 wp=modelMatrix*vec4(position,1.);vP=toB*wp.xyz;vR=vM=vec3(0.);vT=vec3(1.);
 if(uIn>.5){vec3 rd=normalize(vP);float b=dot(camB,rd),q=b*b-dot(camB,camB)+1.-18000./uR;scatter(camB,rd,q>0.&&b<0.?-b-sqrt(q):1e9,16,vR,vM,vT);}
 gl_Position=projectionMatrix*viewMatrix*wp; ${LOGZ}}`;
export const skyFS = /*glsl*/`precision highp float; varying vec3 vP,vR,vM,vT; uniform vec3 camB; uniform float uIn,uR; uniform vec4 uFog; // rays pass 9 km under the reference sphere: real ground can lie that low
${ATM} ${TONE}
void main(){vec3 rd=normalize(vP),R=vR,M=vM,T=vT;
 if(uIn<.5){float b=dot(camB,rd),q=b*b-dot(camB,camB)+1.-18000./uR;if(q>0.)discard;scatter(camB,rd,1e9,8,R,M,T);}
 vec3 c=phase(R,M,dot(rd,aSun)); float a=1.-dot(T,vec3(.333)); c=tone(c); a=max(a,max(c.r,max(c.g,c.b))*.97);
 if(uFog.w>0.&&uIn>.5){float e=max(dot(rd,normalize(camB)),0.),q=1.-exp(-uFog.w*700./(e*3.+.10));c=mix(c,uFog.rgb*(1.+.22*e),q);a=max(a,q);}
 gl_FragColor=vec4(c,clamp(a,0.,1.));}`;   // premultiplied

// Clouds: a mesh from space, or a per-pixel ray against the cloud shell when you are close to or under it.
export const cloudVS = /*glsl*/`attribute vec4 ex;varying vec3 vD,vP,vR,vM,vT;varying float vDist;uniform mat3 toB;uniform vec3 camB;uniform float uR,uIn2,uRc;
${ATM}
void main(){vec4 wp=modelMatrix*vec4(position,1.);vP=toB*wp.xyz;vD=ex.xyz;float l=length(vP);vec3 rd=vP/l;float t=l/uR;
 if(uIn2>.5){float b=dot(camB,rd),q=b*b-dot(camB,camB)+uRc*uRc;float s=sqrt(max(q,0.));t=length(camB)<uRc?-b+s:-b-s;t=q<0.||t<0.?abs(b):t;}
 vDist=t;scatter(camB,rd,t,7,vR,vM,vT);if(uIn2>.5&&length(camB)>uRc+.003)wp.xyz*=t*uR/l;gl_Position=projectionMatrix*viewMatrix*wp;${LOGZ}}`;
export const cloudFS = /*glsl*/`precision highp float;varying vec3 vD,vP,vR,vM,vT;varying float vDist;uniform sampler2D map,det;uniform float uA,uTime,uIn2,uRc;uniform vec3 camB,tint;
${ATM} ${TONE}
void main(){vec3 rd=normalize(vP),d=normalize(vD);float t=vDist,fade=1.;
 if(uIn2>.5){float b=dot(camB,rd),q=b*b-dot(camB,camB)+uRc*uRc;if(q<0.)discard;float s=sqrt(q),l=length(camB);t=l<uRc?-b+s:-b-s;if(t<0.)discard;
  if(l<uRc){float g=b*b-l*l+1.;if(g>0.&&b<0.)discard;}d=normalize(camB+rd*t);fade=smoothstep(0.,.0006,abs(l-uRc));}
 vec2 uv=vec2(atan(d.y,d.x)/6.2831853+.5+uTime*.00002,asin(clamp(d.z,-1.,1.))/3.14159265+.5);vec2 gx=dFdx(uv),gy=dFdy(uv);gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
 vec3 m=textureGrad(map,uv,gx,gy).rgb;if(uA<.99&&uIn2>.5){vec2 w=uv*vec2(900.,450.);float n=texture2D(det,w).r*.55+texture2D(det,w*3.7).r*.45;m*=mix(1.,.35+n*1.3,.75*smoothstep(.12,.0,t));}
 float mu=dot(d,aSun);vec3 sT=exp(-(aRay+aMie*min(aP.y,.3)*.3)*airm(mu)*.5)*smoothstep(-.08,.06,mu);
 vec3 c=(uA>.99?m*m:vec3(.9))*tint*sunCol*(sT*eclipse(d)*(.25+max(mu,0.))*1.05+.004+skyLight(d,d));float a=uA>.99?1.:smoothstep(.05,.85,m.r)*uA;
 c=c*vT+phase(vR,vM,dot(rd,aSun))*(uA>.99?.25:1.);a*=fade*(uIn2>.5?mix(1.,.15,smoothstep(.02,.06,t)*step(length(camB),uRc)):1.);gl_FragColor=vec4(tone(c),a);}`;

export const ringVS = `varying vec3 vP;uniform float uR;void main(){vP=position/uR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);${LOGZ}}`;
export const ringFS = /*glsl*/`precision highp float;varying vec3 vP;uniform sampler2D map,det;uniform vec3 aSun,sunCol,camB;uniform vec2 ab;uniform float op;${TONE}
void main(){float r=length(vP.xy),t=(r-ab.x)/(ab.y-ab.x);vec4 c=texture2D(map,vec2(t,.5));float near=length(vP-camB);
 float g=texture2D(det,vec2(r*900.,atan(vP.y,vP.x)*40.)).r*.6+texture2D(det,vP.xy*4000.).r*.8;c.a*=mix(clamp(g*1.4,.2,1.),1.,smoothstep(.002,.06,near));
 float b=dot(vP,aSun);vec3 q=vP-aSun*b;float sh=b<0.?smoothstep(.985,1.01,length(q)):1.;
 float lit=sign(aSun.z)==sign(camB.z)?1.:.38;vec3 col=c.rgb*c.rgb*sunCol*lit*sh*1.5+c.rgb*.004;gl_FragColor=vec4(tone(col),c.a*op);}`;

export const starVS = `varying vec3 vP,vN;varying float vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*position);vec4 w=modelMatrix*vec4(position,1.);vW=dot(vN,-normalize(w.xyz));gl_Position=projectionMatrix*viewMatrix*w;${LOGZ}}`;
export const starFS = /*glsl*/`precision highp float;varying vec3 vP,vN;varying float vW;uniform sampler2D det;uniform vec3 col;uniform float uTime;${TONE}
void main(){vec3 p=normalize(vP);vec2 u=vec2(atan(p.y,p.x)*1.9,p.z*3.);float t=uTime*.003;
 float g=texture2D(det,u*3.+t).r*.5+texture2D(det,u*9.-t*1.7).r*.3+texture2D(det,u*13.+t*3.).r*.2;float s=smoothstep(.30,.22,texture2D(det,u*.55+.2).r*.7+texture2D(det,u*1.7).r*.3);
 float mu=clamp(vW,0.,1.),ld=.32+.68*pow(mu,.6);vec3 c=col*col*ld*(.45+g*1.25)*(1.-.75*s)*.85;c+=col*vec3(1.,.55,.3)*pow(1.-mu,4.)*1.3;gl_FragColor=vec4(tone(c),1.);}`;
