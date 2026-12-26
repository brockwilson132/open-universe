// What each nebula looks like. Every one is a density field in a unit sphere, drawn the way it is photographed from Earth:
// x to the right, y up, z toward Earth. roll turns that picture in the sky (degrees, 0 = north up).
// dens(p) returns gas, dust and a free value. Light comes from the stars, dust throws shadows. self = the gas shines by itself.
// st: stars [x, y, z, ionising power, plain power, size, warmth]. cl: a cluster [count, x, y, z, spread].
// k dust thickness, ex exposure, i exposure once inside, h hydrogen colour, o oxygen colour, r dust colour in starlight, x how far oxygen green reaches.
export const COMMON = /*glsl*/`
#define ss smoothstep
vec4 nz(vec3 p){return textureLod(N3,p,0.);}
vec3 wp(vec3 p,float f,float a){return p+(nz(p*f).rba-.5)*a;}
float cap(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-mix(r0,r1,h);}
float el(vec3 p,vec3 r){return (length(p/r)-1.)*min(r.x,min(r.y,r.z));}
float sh(float d,float w){d/=w;return exp(-d*d);}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float edge(vec3 p){vec4 e=nz(p*.33+.7);return ss(1.,.62,length(p)+(e.r-.5)*.75+(e.g-.5)*.18);}
`;
const H = [1, .17, .20], O = [.16, .74, .70], B = [.34, .55, 1];
export const SHAPES = [
  { // Orion: a bowl eaten into the face of a cloud, four stars in it, a dark bay reaching in from the upper left
    st: [[.0, .0, -.13, .055, .03, 1.5, 0], [.025, .012, -.12, .02, .01, 1.1, 0], [-.02, .022, -.125, .012, .01, 1, 0], [.012, -.026, -.12, .012, .01, 1, 0], [-.10, -.075, -.03, .01, .006, 1, 0], [-.13, .43, -.02, .010, .012, 1, .1]], cl: [34, 0, 0, -.05, .22], k: 26, i: .34, ex: 0.755, h: [1, .11, .19], o: [.52, .66, .72], r: [.55, .62, 1], x: .75,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.34,.34);vec4 n=nz(q*.6+.3),f=nz(q*1.9+.1);vec2 c=q.xy-vec2(.06,-.16);float r=length(c*vec2(1.05,.95));float z0=-.33+.95*r*r,s=q.z-z0+(n.r-.5)*.5+(f.r-.5)*.12;
 float e=ss(.98,.42,r+(n.b-.5)*.7);float fil=.12+1.5*f.g*f.g+.8*n.g*n.g*n.g;
 float g=(exp(-max(s,0.)/.085)*ss(-.05,.02,s)*1.5+.10*ss(.55,.0,s))*e*fil;g+=sh(r-.72+.12*sin(atan(c.y,c.x)*2.),.07)*ss(.5,-.1,abs(s-.1))*f.g*.5;g+=sh(length(q)-.80+(n.r-.5)*.3,.05)*ss(-.1,.3,q.z)*f.g*f.g*.55*edge(p*.8);
 float d=ss(.03,-.10,s)*ss(-.42,-.2,s)*e;
 float b=cap(q,vec3(-.62,.40,.10),vec3(-.06,.085,-.02),.17,.028)+(f.r-.5)*.14+(n.b-.5)*.1;d+=ss(.03,-.04,b)*.9;
 float l=cap(q,vec3(-.55,.36,.12),vec3(.30,.33,.02),.10,.02)+(f.b-.5)*.16;d+=ss(.03,-.05,l)*.7;
 float m=length((q-vec3(-.13,.44,-.03))*vec3(1.,1.05,1.))-.17+(f.r-.5)*.1;g+=ss(.03,-.08,m)*(.2+f.g)*.8*(1.-.6*ss(.02,.0,abs(q.x+.13-(q.y-.44)*.3+(f.b-.5)*.1)));
 return vec3(g,d,0.);}` },
  { // Horsehead: west is up, so the head stands upright against the red curtain, with the Flame at the lower left
    roll: 90, st: [[.28, .82, .05, .22, .02, 1.4, 0], [-.50, .20, .05, .0, .05, 2.4, .05], [-.60, -.18, -.17, .05, .03, .6, .3], [.02, -.40, .20, .0, .006, .9, 0]], cl: [14, -.6, -.2, -.1, .12], k: 40, ex: 0.89, h: [1, .06, .09], o: [1, .50, .20], r: [.62, .70, 1], x: .05,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.5,.10);vec4 n=nz(q*.7),f=nz(q*2.3+.2);vec4 v=nz(vec3(q.x*2.2,q.y*.28,q.z*1.2)+(n.rgb-.5)*.12);
 float ed=ss(.98,.55,length(q.xy*vec2(.85,1.))+(n.a-.5)*.7);
 float cur=sh(q.z+.30+(n.r-.5)*.22,.13)*ss(-.16,-.02,q.y)*(.16+1.1*exp(-max(q.y+.05,0.)*2.9))*edge(p*1.08)*(.15+1.9*v.g*v.g+.5*v.r*v.r)*ss(-.45,-.15,q.x+ (n.b-.5)*.2);
 float fl=q.y+.16+(n.r-.5)*.34+(f.r-.5)*.12+.06*sin(q.x*7.);float d=ss(.03,-.05,fl)*ss(.34,.16,abs(q.z+.05))*ed*(.55+.6*n.b);
 vec3 h=q+(f.rba-.5)*vec3(.055,.055,.05);float k=cap(h,vec3(.24,-.25,.0),vec3(.215,.10,.0),.115,.07);k=min(k,cap(h,vec3(.215,.135,.0),vec3(.075,.115,.0),.078,.040));k=min(k,cap(h,vec3(.262,.12,0.),vec3(.285,.235,0.),.035,.012));k=min(k,cap(h,vec3(.075,.105,0.),vec3(.04,.085,0.),.036,.026));
 d=max(d,ss(.012,-.022,k)*1.25);
 vec3 fq=q-vec3(-.58,-.20,-.10);float fr=length(fq*vec3(.72,.72,.85))+(n.b-.5)*.12;float g=cur;float tr=ss(.05,.0,abs(fq.x+fq.y*.5+(f.r-.5)*.16))+ss(.035,.0,abs(fq.x*.8-fq.y*.9+(f.b-.5)*.15))*.8+ss(.03,.0,abs(fq.x*1.4+fq.y*.1+.1+(n.r-.5)*.2))*.6;
 float fb=ss(.30,.08,fr);d*=1.-fb*.97;d+=fb*ss(.35,1.,tr)*ss(-.02,.06,fq.z)*.7;g+=fb*(.3+1.3*f.g*f.g)*1.3;
 float r=length(q-vec3(.02,-.40,.20))+(f.r-.5)*.08;d*=1.-.8*ss(.12,.03,r);d+=ss(.12,.02,r)*.10;
 return vec3(g,d,fb)*vec3(1.,edge(p),1.);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){return mix(cH,cO,g.z)*g.x*(.35+g.x)*L.x*4.+cM*ss(.2,.5,g.y)*(1.-ss(.65,1.15,g.y))*L.x*mix(1.,.3,g.z)*2.2+cR*g.y*L.z*1.6;}` },
  { // Carina: a broad bright field split by a dark V, clusters in the notch, pillars pointing in from the rim
    st: [[.02, .0, .05, .05, .02, 2.6, .55], [.09, .08, -.02, .03, .02, 1.2, 0], [.24, .26, -.02, .055, .03, 1.4, 0], [-.10, -.10, .0, .025, .02, 1.1, 0], [-.42, -.38, .05, .02, .01, 1, 0]], cl: [44, .1, .1, 0, .3], k: 24, ex: 0.435, h: [1, .15, .10], o: [.20, .56, .80], r: [.6, .62, .9], x: .8,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.4,.36);vec4 n=nz(q*.7+.2),f=nz(q*2.1);float r=length(q*vec3(.95,1.,1.25))+(n.r-.5)*.55;
 float cv=length((p-vec3(.10,.10,.12))*vec3(1.,1.,.8))-.30+(n.b-.5)*.36+(f.r-.5)*.12;
 float g=ss(.98,.30,r)*(.10+1.6*f.g*f.g*n.b+.35*n.g*n.g)*(.22+.78*ss(-.05,.10,cv));g+=sh(cv-.02,.05)*f.g*.9;
 vec3 l=q+(f.rba-.5)*.09;float a=cap(l,vec3(-.03,-.42,.28),vec3(-.70,.30,.18),.045,.15),b=cap(l,vec3(-.03,-.42,.28),vec3(.62,-.22,.16),.045,.15);
 float d=ss(.03,-.05,min(a,b))*.95;d+=ss(.03,-.03,cap(l,vec3(-.03,.05,.12),vec3(.02,-.06,.13),.045,.03))*.9;
 float w=ss(.05,.22,cv)*ss(.62,.72,n.r*.6+f.r*.45)*ss(1.,.7,r)*ss(.35,-.1,p.z);d+=w*.9;
 vec3 u=p;for(int i=0;i<5;i++){float t=float(i)*1.31+.7;vec2 c=vec2(cos(t),sin(t));d+=ss(.02,-.03,cap(l,vec3(c*.80,-.1),vec3(c*(.46+.05*sin(t*3.))+vec2(.05),-.02),.085,.022));}
 return vec3(g,d,0.);}` },
  { // Eagle: a cavity with three pillars standing in it, lit from the cluster above
    st: [[.20, .50, .20, .10, .06, 1.5, 0], [.12, .44, .16, .035, .03, 1.2, 0], [.30, .42, .24, .035, .03, 1.1, 0]], cl: [40, .2, .48, .24, .12], k: 42, ex: 0.435, h: [1, .15, .07], o: [.12, .60, .58], r: [.85, .55, .30], x: 1.9, m: [2.6, 1.45, .55],
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.4,.24);vec4 n=nz(q*.7+.4),f=nz(q*2.2+.3);vec3 l=p+(f.rba-.5)*.095+(nz(p*5.).rba-.5)*.022;
 float r=length(q*vec3(1.,.95,1.1)-vec3(.05,.08,0.));float s=r-.62+(n.r-.5)*.42;
 float g=ss(1.02,.62,r)*(sh(s,.15)*(.12+1.9*f.g*f.g)+.02+.10*n.g*n.g)*mix(1.,.10,ss(-.05,.15,p.z));g+=.75*sh(p.z+.40+(n.b-.5)*.4,.12)*ss(.75,.3,r)*(.1+1.4*f.g*f.g);g*=edge(p);
 float d=ss(.05,.17,s)*ss(1.,.8,r)*ss(.25,-.25,p.z)*(.25+n.b)*.8;
 float a=cap(l,vec3(-.20,-.70,-.04),vec3(-.10,.16,.0),.125,.040);a=min(a,cap(l,vec3(-.10,.16,0.),vec3(-.045,.205,0.),.046,.02));
 a=min(a,cap(l,vec3(.02,-.66,.03),vec3(.055,.03,.05),.095,.032));a=min(a,cap(l,vec3(.17,-.70,-.02),vec3(.185,-.15,.02),.085,.028));
 a=min(a,cap(l,vec3(-.72,-.30,-.05),vec3(-.44,.20,-.04),.10,.022));a=min(a,(p.y+.62+(n.r-.5)*.3+.1*cos(p.x*4.))*.7+ss(.35,.6,abs(p.z))*.3);
 d=max(d,ss(.012,-.028,a)*1.2);g*=ss(-.01,.03,a);g+=ss(.05,.0,abs(a-.02))*.16*f.g;
 return vec3(g,d,0.)*edge(p);}` },
  { // Lagoon: a long bright cloud with a dark channel winding across it, the hourglass star on the right
    st: [[.20, .03, .02, .05, .03, 1.4, 0], [.13, .0, .0, .015, .01, 1, 0], [-.24, -.02, .06, .035, .02, 1.2, 0], [-.30, .05, .0, .015, .01, 1.1, 0]], cl: [42, -.26, 0, .03, .13], k: 26, ex: 1.09, h: [1, .10, .20], o: [.55, .62, .95], r: [.7, .62, .9], x: .55,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.42,.32);vec4 n=nz(q*.7+.6),f=nz(q*2.);float r=length(q*vec3(1.02,1.5,1.5))+(n.r-.5)*.5;
 float g=ss(1.,.15,r)*(.12+1.7*f.g*f.g*(.4+n.b)+.3*n.g);g+=sh(length((q-vec3(.21,.0,-.04))*vec3(1.,.8,1.)),.09)*(.6+1.4*f.g);
 vec3 l=q+(f.rba-.5)*.10;float c=cap(l,vec3(-.22,.62,.16),vec3(-.05,.22,.15),.10,.055);c=min(c,cap(l,vec3(-.05,.22,.15),vec3(.045,-.04,.12),.055,.034));c=min(c,cap(l,vec3(.045,-.04,.12),vec3(.02,-.20,.14),.034,.045));c=min(c,cap(l,vec3(.02,-.20,.14),vec3(.24,-.56,.12),.045,.12));
 float d=ss(.025,-.035,c)*1.1;d+=ss(.02,-.03,cap(l,vec3(-.05,.22,.15),vec3(-.42,.20,.16),.035,.015))*.8;
 d+=ss(.60,.74,n.r*.55+f.b*.5)*ss(.25,.55,r)*ss(1.1,.8,r)*.9;d+=ss(.35,.95,r)*ss(1.05,.9,r)*ss(.1,-.3,p.z)*.35;
 vec3 u=p-vec3(-.36,.14,.12);d+=ss(.02,-.02,length(u+(f.rba-.5)*.08)-.022)+ss(.02,-.02,length(p-vec3(-.12,-.20,.18)+(f.bra-.5)*.08)-.026);
 return vec3(g,d,0.);}` },
  { // Trifid: a red globe cut by three dark lanes that meet at its star, blue reflected light above it
    st: [[.0, -.14, .02, .07, .02, 1.6, 0], [.03, -.155, .03, .02, .01, 1, 0], [.02, .46, .06, .0, .22, 1.5, .05], [-.30, .30, .05, .0, .022, 1, 0]], cl: [22, 0, -.05, 0, .3], k: 34, ex: 1.96, h: [1, .07, .13], o: [.95, .45, .62], r: [.22, .42, 1], x: .6,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.45,.24);vec4 n=nz(q*.75+.1),f=nz(q*2.1);vec3 c=q-vec3(0.,-.16,0.);float r=length(c)+(n.r-.5)*.24;
 float g=ss(.54,.26,r)*(.08+1.7*f.g*f.g+.7*n.g*n.g);
 vec2 v=c.xy+(f.rb-.5)*.19+(n.rb-.5)*.10+(nz(q*4.6).rb-.5)*.06;float a=1e3;for(int i=0;i<3;i++){float t=i==0?1.72:i==1?3.78:5.62;vec2 e=vec2(cos(t),sin(t));float w=dot(v,e);a=min(a,w<0.?length(v):abs(v.x*e.y-v.y*e.x+sin(w*9.+t)*.02)-.004-w*.10*n.a*1.6);}
 float fr=ss(-.04,.10,c.z)*ss(.50,.40,r);float d=ss(.018,-.022,a)*fr*1.05;d+=ss(.03,.0,abs(v.x*.8-v.y*.55-.10))*ss(.12,.2,length(v))*ss(.42,.3,length(v))*step(0.,v.x)*fr*.4;
 float b=length((q-vec3(-.02,.40,.0))*vec3(.85,1.05,1.))+(n.b-.5)*.36;float bl=ss(.52,.05,b);float halo=ss(.95,.5,length(q)+(n.r-.5)*.4)*ss(.42,.6,r);
 d+=(bl*(.05+.24*f.g*f.g+.10*n.r)+halo*.045*(.4+f.g))*ss(.40,.52,r);
 return vec3(g,d,0.);}` },
  { // Omega: the Swan, a bright bar for a body with a hooked neck and a black hollow under it
    st: [[.18, .10, -.06, .045, .02, 1.1, .2], [.05, .03, -.04, .03, .02, .8, .2], [-.18, -.02, -.03, .025, .02, .8, .2]], cl: [30, .1, .1, -.1, .2], k: 26, ex: 1.3, h: [1, .13, .14], o: [1, .70, .62], r: [.8, .6, .55], x: 1.1,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.42,.22);vec4 n=nz(q*.7+.8),f=nz(q*2.2+.6);vec4 v=nz(vec3(dot(q.xy,vec2(.97,.22))*.7,dot(q.xy,vec2(-.22,.97))*2.4,q.z*2.));
 float b=cap(q,vec3(-.58,-.17,.0),vec3(.27,.02,.0),.075,.13);float k=cap(q,vec3(.27,.02,0.),vec3(.43,.19,.01),.11,.075);k=min(k,cap(q,vec3(.43,.19,.01),vec3(.36,.38,.02),.075,.06));k=min(k,cap(q,vec3(.36,.38,.02),vec3(.17,.35,.03),.06,.035));b=min(b,k)+(n.r-.5)*.12;
 float g=ss(.07,-.09,b)*(.25+1.4*v.g*v.g+1.*f.g*f.g)*1.25;float r=length(q*vec3(1.,1.15,1.3))+(n.b-.5)*.5;g+=ss(1.,.2,r)*(.05+.40*f.g*f.g*n.r+.10*n.g);
 float d=ss(.03,-.05,cap(q+(f.rba-.5)*.1,vec3(.20,.19,.06),vec3(.62,-.10,.10),.075,.10))*1.;d+=ss(.03,-.06,cap(q+(f.rba-.5)*.14,vec3(.72,.10,.02),vec3(.52,.62,.0),.17,.12))*.9;
 d+=ss(.02,.12,b)*ss(.60,.72,n.r*.5+f.b*.55)*ss(1.,.7,r)*.8;d+=ss(.025,.0,abs(b+.045+(f.r-.5)*.08))*ss(.55,.8,n.g)*step(0.,q.z)*.6;
 return vec3(g,d,0.);}` },
  { // Rosette: a wreath around the hole its cluster has blown, with strings of dark globules
    st: [[.03, .06, .0, .05, .02, 1.4, 0], [-.06, .02, .03, .04, .02, 1.3, 0], [.07, -.05, -.02, .03, .02, 1.2, .05], [-.04, -.09, .02, .02, .01, 1.1, 0], [.0, .13, .0, .02, .01, 1.1, .1], [-.10, .09, -.02, .02, .01, 1, 0]], cl: [34, 0, 0, 0, .15], k: 30, i: .55, ex: 0.75, h: [1, .07, .12], o: [.24, .62, .74], r: [.9, .5, .5], x: .85,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.42,.30);vec4 n=nz(q*.7+.15),f=nz(q*2.);float a=length(q.xy),r=length(q*vec3(1.,1.,1.05));float t=mix(r,length(vec2(a,q.z*.45)),.6)+(n.r-.5)*.24;
 float ring=ss(.20,.42,t)*ss(.98,.50,r+(n.b-.5)*.34);float g=ring*(.015+2.6*f.g*f.g*f.g*(.1+1.3*n.b)+1.1*n.g*n.g*n.g*n.g)*mix(.14,1.,ss(.22,.5,a));g+=sh(t-.31,.045)*(.3+f.g)*.7;g+=ss(.42,.0,r)*.05;
 float d=ss(.62,.73,n.r*.42+f.b*.62)*ss(.24,.32,t)*ss(.85,.6,r)*1.1;vec3 l=p+(f.rba-.5)*.10;
 d+=ss(.02,-.02,cap(l,vec3(.20,.42,.2),vec3(.36,.16,.22),.032,.022))+ss(.02,-.02,cap(l,vec3(.05,.48,.2),vec3(.20,.42,.2),.04,.02))+ss(.02,-.02,cap(l,vec3(-.36,.22,.2),vec3(-.24,.36,.2),.03,.016));
 d+=ss(.6,1.,r)*ss(1.05,.95,r)*ss(.1,-.4,p.z)*.4;return vec3(g,d,0.)*edge(p);}` },
  { // North America with the Pelican: the continent is drawn by the dust in front of it
    st: [[.36, .02, .02, .08, .02, 1.4, .3], [-.15, .25, .16, .05, .01, .9, .1], [-.30, -.12, .14, .035, .01, .9, .1], [.62, .06, .14, .03, .01, .9, .1]], cl: [30, 0, 0, .1, .5], k: 26, ex: 0.725, h: [1, .08, .09], o: [.95, .42, .36], r: [.7, .5, .5], x: .6,
    g: `float land(vec2 p){float a=el(vec3(p-vec2(-.20,.33),0.),vec3(.50,.26,1.));a=min(a,el(vec3(p-vec2(-.24,.02),0.),vec3(.36,.25,1.)));a=min(a,cap(vec3(p,0.),vec3(.0,-.10,0.),vec3(.075,-.31,0.),.075,.035));
 a=min(a,cap(vec3(p,0.),vec3(-.46,-.14,0.),vec3(-.33,-.46,0.),.12,.085));return min(a,cap(vec3(p,0.),vec3(-.33,-.46,0.),vec3(-.06,-.60,0.),.085,.045));}
 vec3 dens(vec3 p){vec3 q=wp(p,.5,.15);vec4 n=nz(q*.6+.55),f=nz(q*2.);float a=land(q.xy)+(f.r-.5)*.07+(nz(q*4.).r-.5)*.03,b=el(vec3(q.xy-vec2(.56,-.02),0.),vec3(.17,.27,1.))+(f.b-.5)*.14+(n.a-.5)*.55;float z=q.z+(n.r-.5)*.3;
 float R=ss(1.,.7,length(q))*edge(p);float g=sh(z,.20)*R*(.05+1.9*f.g*f.g*(.2+n.b)+.6*n.g*n.g*n.g);float in1=ss(.05,-.05,min(a,b));g*=mix(.10,1.,in1);
 float cw=ss(.04,.0,abs(a+.03))*ss(-.30,-.42,q.y);g+=cw*sh(z,.16)*(.4+1.4*f.g)*1.2;
 float d=ss(-.012,.06,min(a,b))*sh(q.z-.20-(n.b-.5)*.12,.10)*R*(.35+.8*n.b)*1.2;d+=ss(.60,.72,n.r*.4+f.b*.62)*sh(q.z-.2,.09)*in1*.6;
 return vec3(g,d,0.);}` },
  { // Tarantula: loops upon loops of glowing gas around one immense cluster
    st: [[.0, .0, .0, .11, .05, 2.2, 0], [.03, .02, .02, .04, .02, 1.3, 0], [-.03, .015, -.02, .04, .02, 1.3, 0], [.18, .26, -.05, .025, .02, 1.1, .2], [-.38, -.12, .05, .02, .01, 1, 0]], cl: [60, 0, 0, 0, .12], k: 20, ex: 0.586, h: [1, .13, .15], o: [.34, .70, .80], r: [.7, .7, 1], x: .22,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.42,.26)+(nz(p*1.6).rba-.5)*.07;vec4 n=nz(q*.7+.35),f=nz(q*2.2+.4);float r=length(p);float w=0.,o=0.;
 vec4 c[8];c[0]=vec4(-.17,.10,.05,.20);c[1]=vec4(.20,.05,-.05,.23);c[2]=vec4(.02,-.23,.06,.23);c[3]=vec4(.07,.36,.0,.25);c[4]=vec4(-.42,-.10,-.10,.25);c[5]=vec4(.45,-.26,.05,.26);c[6]=vec4(-.30,.45,-.02,.22);c[7]=vec4(-.12,-.02,.42,.26);
 for(int i=0;i<8;i++){float d=length(q-c[i].xyz)-c[i].w;w+=sh(d,.022)*(.35+f.r);o+=ss(.0,-.12,d);}
 float g=w*(.25+1.4*f.g*f.g)*1.5*ss(1.,.3,r)+ss(.95,.05,r+(n.r-.5)*.4)*(.04+1.*f.g*f.g*n.g);g*=1.-.35*min(o,1.);g+=exp(-r*r/.012)*.8;
 float an=atan(q.y,q.x),lg=pow(.5+.5*sin(an*5.+n.r*6.),5.)*ss(.2,.4,r)*ss(1.,.6,r)*f.g;g+=lg*.5*sh(q.z,.3);
 float d=ss(.62,.76,n.r*.45+f.b*.58)*ss(.10,.3,r)*ss(1.,.7,r)*.9;return vec3(g,d,0.);}` },
  { // Crab: a cage of hot filaments around the blue glow of the pulsar's wind
    self: 1, st: [[.01, .0, .0, .0, .0, 1.4, .0], [-.035, .03, .02, 0, 0, .8, .2]], k: 8, ex: 0.217, h: [1, .30, .11], o: [.30, .82, .62], r: [.42, .60, 1], x: 1,
    g: `vec3 dens(vec3 p){vec3 u=p;u.xy=ro(-.75)*u.xy;vec3 q=wp(u,.55,.20);vec3 e=q/vec3(.92,.66,.70);float r=length(e);vec4 a=nz(e*.62+(nz(e*1.1).rba-.5)*.16),b=nz(e*1.25+.4+(nz(e*2.2).rba-.5)*.09);
 float w=ss(.70,.93,a.g)*1.4+ss(.74,.95,b.g)*.9;float z=ss(.38,.72,r)*ss(1.10,.86,r+(a.r-.5)*.3);float g=w*z;
 float d=ss(1.0,.1,r)*(.22+.5*b.r)*(.6+.8*nz(vec3(q.x*2.8,q.y*.8,q.z*1.5)).g);return vec3(g,g*.35,d);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){float t=nz(p*.8+.3).r,r=length(p);vec3 c=mix(cH,vec3(1.,.55,.20),ss(.45,.65,t));c=mix(c,cO,ss(.56,.72,nz(p*1.1+.7).b)*.85);return c*g.x*11.+mix(cR,vec3(.80,.86,.95),exp(-r*r*7.))*g.z*(.55+1.4*exp(-r*r*8.))*1.25;}` },
  { // Veil: a huge thin shell, seen where it is edge-on as braided ropes of red and blue-green
    self: 1, st: [[.72, .06, .32, 0, 0, 2.2, .35]], k: 2, ex: 0.273, h: [1, .16, .13], o: [.10, .72, .86], r: [.4, .5, .9], x: 1,
    g: `vec3 dens(vec3 p){vec4 m=nz(p*.30+.12);vec3 q=p+(m.rba-.5)*.16;vec3 u=normalize(p);float r=length(q);vec4 a=nz(q*vec3(.75,.42,.75)+(nz(p*1.3).rba-.5)*.10),b=nz(q*1.7+(a.rba-.5)*.10);
 float s=r-.86+(a.r-.5)*.20,s2=r-.835+(a.b-.5)*.21;
 float E=ss(-.52,-.74,u.x)*ss(.80,.35,abs(u.y-.06)),Ww=ss(.60,.80,u.x)*ss(.75,.40,abs(u.y+.02)),P=ss(.24,.05,abs(u.x-.22+(u.y-.7)*.5))*ss(.35,.62,u.y),S=ss(.60,.8,-u.y)*ss(.42,.1,abs(u.x+.30))*.6;
 float M=clamp(E+Ww*.9+P*.8+S,0.,1.)*.95+.05+.35*ss(.58,.72,m.g)*ss(.2,.6,abs(u.z));
 float br=.05+ss(.52,.88,a.g)*1.1+ss(.60,.92,b.g)*.9;float g=sh(s,.013)*br*M*ss(.42,.62,.4*b.r+a.b*.7+.12);float o=(sh(s2,.014)*(.05+ss(.52,.88,a.g)*.9+ss(.6,.92,b.b*b.g*1.6)*.8)+sh(s2+.02,.05)*.035)*M;
 return vec3(g,0.,o);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){return cH*g.x*15.+cO*g.z*15.;}` },
  { // Cassiopeia A: a broken ring of fast knots inside the thin blue line of the blast wave
    self: 1, st: [[-.02, -.01, .0, 0, 0, .8, .1]], k: 6, ex: 0.14, h: [1, .42, .14], o: [.20, .85, .62], r: [.30, .42, 1], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=wp(p,.6,.13);vec4 a=nz(q*.9+.2),b=nz(q*2.6+(a.rba-.5)*.2);float r=length(q*vec3(1.,1.03,1.05));vec3 u=normalize(p);float s=r-.60+(a.r-.5)*.20;
 float kn=ss(.60,.86,b.g)*1.2+ss(.62,.78,b.r)*1.6;float g=sh(s,.055)*kn*(.25+1.3*ss(.40,.62,a.b));g*=mix(.45,1.,ss(.75,.3,abs(u.z)));
 float j=ss(.10,.04,length(p-dot(p,normalize(vec3(-.80,.52,.05)))*normalize(vec3(-.80,.52,.05)))*(1.1-.5*r))*step(.0,-p.x)*ss(.55,.66,r)*ss(.98,.8,r);g+=j*(ss(.55,.8,b.g)+.15)*2.2;
 float o=sh(r-.885+(a.b-.5)*.05,.010)*(.3+1.*ss(.45,.8,b.g))+ss(.9,.7,r)*.010*(.5+b.g)+sh(r-.80+(a.r-.5)*.12,.03)*.12*b.g;return vec3(g,g*.4,o);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){vec4 n=nz(p*.55+.6),b=nz(p*1.9);vec3 c=mix(cH,vec3(1.,.80,.52),ss(.5,.68,b.b));c=mix(c,cO,ss(.52,.62,n.r));c=mix(c,vec3(.95,.24,.30),ss(.56,.68,n.b)*.8);return c*g.x*15.+cR*g.z*3.6;}` },
  { // Ring: a short barrel seen almost along its axis, blue inside, green to gold to red outward
    self: 1, st: [[0, 0, 0, 0, 0, .8, 0]], k: 6, ex: 0.209, h: [1, .11, .06], o: [.14, .62, .72], r: [.12, .30, .95], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=p;q.yz=ro(.35)*q.yz;q.xy=ro(.5)*q.xy;vec4 n=nz(q*.7),f=nz(q*2.4);q+=(n.rba-.5)*.10;float a=length(q.xy*vec2(.80,1.06)),b=a*(1.+.35*q.z*q.z);float m=ss(.62,.36,abs(q.z));
 float s=b-.52+(f.r-.5)*.07;float g=(sh(s,.085)*(.12+1.7*f.g*f.g+.5*n.g*f.g))*m;float in1=ss(.50,.30,b)*ss(.62,.2,abs(q.z))*(.16+.10*f.r);
 vec3 u=normalize(q);float pet=.10*sin(atan(q.y,q.x)*7.+n.r*9.)+(n.b-.5)*.3;float hl=sh(length(q)-.80+pet*.6,.055)*(.2+f.g)*.16+ss(.95,.55,length(q))*ss(.5,.62,b)*.035;
 float ray=pow(nz(vec3(u.xy*1.1,u.z*.6)).g,2.);return vec3(g+hl,ss(.62,.85,f.g*ray*1.7)*sh(s-.02,.06)*m*.5,in1);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){vec3 q=p;q.yz=ro(.35)*q.yz;q.xy=ro(.5)*q.xy;float a=length(q.xy*vec2(.80,1.06))*(1.+.35*q.z*q.z);vec3 c=mix(vec3(.10,.62,.66),vec3(.55,.80,.40),ss(.40,.50,a));c=mix(c,vec3(1.,.58,.18),ss(.49,.56,a));c=mix(c,cH,ss(.56,.66,a));return c*g.x*3.6+cR*g.z*1.7+cO*g.z*.7;}` },
  { // Helix: two crossed rings with thousands of knots whose tails point away from the star
    self: 1, st: [[0, 0, 0, 0, 0, .8, 0]], k: 9, ex: 0.28, h: [1, .13, .05], o: [.12, .56, .74], r: [.14, .36, .85], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=p;q.yz=ro(-.38)*q.yz;q.xy=ro(-.5)*q.xy;vec4 n=nz(q*.6+.4);q+=(n.rba-.5)*.09;vec3 u=normalize(q);float r=length(q);vec4 k=nz(u*2.9+vec3(r*.18)),k2=nz(u*5.3+vec3(r*.25)),f=nz(q*2.);
 float a=length(q.xy);float s=length(vec2(a-.47+(n.b-.5)*.10,q.z*.75))-.02;vec3 v=q;v.yz=ro(.85)*v.yz;v.xz=ro(.35)*v.xz;float b=length(v.xy*vec2(.95,1.));float s2=length(vec2(b-.76+(n.r-.5)*.10,v.z*1.1));
 float ry=.10+1.7*ss(.45,.85,k.g)*ss(.34,.50,a)*(.4+f.g)+.8*k2.g*k2.g;float g=(sh(s,.10)*1.15+sh(s2,.055)*1.0*(.2+1.1*f.r))*ry;g+=ss(.98,.6,r)*ss(.5,.7,a)*.05*(f.g+k.g);
 float kn=ss(.70,.88,k2.g)*sh(a-.40,.055)*ss(.22,.1,abs(q.z));float in1=ss(.50,.12,length(q*vec3(1.,1.,.8)))*(.06+.30*f.r*f.r+.12*k.g)+sh(a-.40,.10)*ss(.4,.1,abs(q.z))*.16;
 return vec3(g+kn*.9,kn*.9,in1);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){vec3 q=p;q.yz=ro(-.38)*q.yz;float a=length(q.xy);vec3 c=mix(vec3(.62,.62,.50),vec3(1.,.42,.16),ss(.36,.48,a));c=mix(c,cH,ss(.48,.64,a));return c*g.x*3.4+(cO*1.5+cR*.8)*g.z*1.7;}` },
  { // Dumbbell: two bright fans joined at a waist, faint blue-green ears at the sides
    self: 1, st: [[0, 0, 0, 0, 0, .9, 0]], k: 7, ex: 0.209, h: [1, .11, .09], o: [.13, .72, .62], r: [.15, .46, .80], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=p;q.xy=ro(.35)*q.xy;q.yz=ro(.25)*q.yz;q=wp(q,.6,.24);vec4 n=nz(q*.7+.7),f=nz(q*2.2);float r=length(q);float a=length(q.xz);float w=.19+.62*abs(q.y);
 float sph=ss(.72,.62,r+(f.r-.5)*.10);float hg=sh(a-w+(n.r-.5)*.18,.08)+ss(.03,-.15,a-w)*.34;float g=hg*sph*(.04+1.9*f.g*f.g+.9*n.g*n.g*n.g)*ss(.0,.16,abs(q.y)+.06);g+=sh(r-.655+(f.r-.5)*.08,.035)*ss(.05,-.03,a-w)*(.5+f.g)*1.5;
 float ear=ss(.97,.3,length(q*vec3(1.,1.18,1.)))*(.02+.6*f.g*f.g*n.b)+sh(length(q*vec3(1.,1.18,1.))-.88+(n.b-.5)*.08,.035)*.14*(.3+f.g);
 return vec3(g,ss(.70,.9,f.g*1.1)*hg*sph*.25,ear);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){vec3 q=p;q.xy=ro(.35)*q.xy;float r=length(q);float t=ss(.42,.66,r+(nz(p*1.3).r-.5)*.35);vec3 c=mix(vec3(.34,.86,.60),cH,t*.92);return c*g.x*3.1+mix(cO,cR,ss(.4,.85,r))*g.z*2.1;}` },
  { // Cat's Eye: a bright inner bubble in two crossed lobes, jets, and eleven faint shells one inside the next
    self: 1, st: [[0, 0, 0, 0, 0, 1.3, 0]], k: 7, ex: 0.209, h: [1, .25, .16], o: [.12, .78, .62], r: [.20, .50, .95], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=p;q.xy=ro(-.45)*q.xy;vec4 n=nz(q*.8+.3),f=nz(q*3.);vec3 w=(q+(n.rba-.5)*.05)*.56;float r=length(p);
 float a=length(w/vec3(.115,.20,.115))-1.;float g=sh(a,.13)*(.15+1.7*f.g*f.g)*1.5;
 vec3 b=w;b.xy=ro(.62)*b.xy;vec3 c=w;c.xy=ro(-.62)*c.xy;float l1=length((b-vec3(0.,.17,0.))/vec3(.135,.19,.135))-1.,l2=length((b+vec3(0.,.17,0.))/vec3(.135,.19,.135))-1.,l3=length((c-vec3(0.,.15,0.))/vec3(.155,.17,.155))-1.,l4=length((c+vec3(0.,.15,0.))/vec3(.155,.17,.155))-1.;
 g+=(sh(l1,.10)+sh(l2,.10)+sh(l3,.085)*.8+sh(l4,.085)*.8)*(.12+1.3*f.g*f.g)*.75;
 float jt=ss(.030,.006,length(w.xz))*ss(.27,.33,abs(w.y))*ss(.46,.38,abs(w.y));g+=jt*1.3;
 float s=0.;for(int i=0;i<8;i++){float R=.56+.045*float(i);s+=sh(r-R+(n.r-.5)*.012,.0085)*(1.-.085*float(i));}float hl=s*(.5+.5*f.r)*.060+ss(.95,.3,r)*.004;hl+=ss(.72,.86,r+(n.b-.5)*.3)*ss(1.,.9,r)*ss(.62,.85,f.g)*.10;
 return vec3(g,g*.12,hl);}`,
    shade: `vec3 glow(vec3 p,vec3 g,vec3 L){float r=length(p);vec3 c=mix(vec3(.30,.90,.72),vec3(.95,.50,.30),ss(.28,.58,r+(nz(p*2.1).r-.5)*.26));c=mix(c,cH,ss(.52,.70,r));vec3 c2=mix(cR,vec3(.55,.62,.45),ss(.65,.9,r));return c*g.x*6.5+c2*g.z*9.;}` },
  { // Pleiades: no glowing gas at all, only blue starlight on combed threads of dust
    st: [[-.146, -.005, 0, 0, .075, 0, 0], [-.373, -.036, 0, 0, .035, 0, 0], [.207, .0, 0, 0, .038, 0, 0], [.078, .150, 0, 0, .042, 0, 0], [.01, -.098, 0, 0, .062, 0, 0], [.162, .209, 0, 0, .022, 0, 0]], k: 3, ex: 0.892, h: [.3, .5, 1], o: [.3, .6, 1], r: [.17, .40, 1], x: 1,
    g: `vec3 dens(vec3 p){vec3 q=p;q.xy=ro(.42)*q.xy;q=wp(q,.4,.22);vec4 n=nz(q*.6+.25),c=nz(vec3(q.x*.42,q.y*3.1,q.z*1.9)+(n.rgb-.5)*.10),v=nz(vec3(q.x*.9,q.y*5.6,q.z*3.)+(n.bra-.5)*.12);float r=length(p*vec3(.95,1.05,1.3))+(n.r-.5)*.5;
 float d=ss(.95,.15,r)*(.015+1.5*c.g*c.g*c.g*c.g+.9*v.g*v.g*v.g*n.b*n.b+.16*ss(.4,.75,n.r)*c.b);d+=exp(-dot(p-vec3(.02,-.17,.0),p-vec3(.02,-.17,.0))/.016)*(.2+.8*v.g*v.g);return vec3(0.,d*.75,0.);}` },
];
