// Living heroine: bones, blinking, gaze, earrings and hair lock physics. The pose at t=0 is the artbook pose
import * as THREE from 'three';
import { get } from './common.js';
import { S as SET, windAt } from './settings.js';
import { V } from './baked.js';
const v3 = (...a) => new THREE.Vector3(...a), X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), FWD = v3(0, .9906633, -.136331);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hash = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
export const HERO_VERT = NN => /* glsl */`
attribute vec4 bi,bw;attribute vec3 bk;attribute vec2 hx;attribute vec4 ha,ht;varying vec4 vHa;varying vec3 vHt,vHp,vHr;varying vec2 vHx;varying float vHs;uniform mat4 uB[15];uniform float uBlink,uNoHair;uniform sampler2D tR,tD;
vec3 nd(sampler2D t,int l,float s){float f=clamp(s,0.,1.)*${NN - 1}.;int i=int(min(floor(f),${NN - 2}.));return mix(texelFetch(t,ivec2(i,l),0).xyz,texelFetch(t,ivec2(i+1,l),0).xyz,f-float(i));}
void hero(inout vec3 p,inout vec3 n){vHa=ha;vHr=p;vHx=hx;vHs=1.+ht.w;p+=bk*.03*uBlink;mat4 S=uB[int(bi.x+.5)]*bw.x+uB[int(bi.y+.5)]*bw.y+uB[int(bi.z+.5)]*bw.z+uB[int(bi.w+.5)]*bw.w;p=(S*vec4(p,1.)).xyz;n=mat3(S)*n;vec3 tg=mat3(S)*ht.xyz;
 if(hx.x>.5&&hx.x<200.){int l=int(hx.x-.5);float s=hx.y,h=${(1 / (NN - 1)).toFixed(5)};vec3 c=(uB[3]*vec4(nd(tR,l,s),1.)).xyz,d=nd(tD,l,s);float a=max(s-h,0.),b=min(s+h,1.);vec3 r0=nd(tR,l,b)-nd(tR,l,a),e0=mat3(uB[3])*r0,e1=e0+nd(tD,l,b)-nd(tD,l,a);vec3 T0=normalize(e0),T1=normalize(e1),k=cross(T0,T1);float co=dot(T0,T1);vec3 r=p-c;
  p=c+d+r*co+cross(k,r)+k*dot(k,r)/(1.+co);n=n*co+cross(k,n)+k*dot(k,n)/(1.+co);tg=T1;}vHt=tg;vHp=p;if(uNoHair>.5&&hx.x>.5)p=vec3(0.,0.,-50.);}`;      // uNoHair - face view without hair
// Heroine: the silver of the hair is written here without regular light. Bands along the lock, two highlights across it, sharp edge; gold and gem use the normal
export const HERO_FRAG = /* glsl */`
varying vec4 vHa;varying vec3 vHt,vHp,vHr;varying vec2 vHx;varying float vHs;
vec3 sr(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
// highlight wedge: 2-4 spikes of different width and length cross the lock, 1 is the very tip
float wdg(float u,float n,float k){float q=u*n+fract(sin(k*7.77)*917.3),c=floor(q),f=q-c,a=fract(sin(c*41.3+k*13.7)*7531.7),b=fract(sin(c*23.9+k*5.1)*3571.3),p=.22+.56*a;return (f<p?f/p:(1.-f)/(1.-p))*mix(.30,1.,b);}
vec3 heroShade(vec3 c,vec3 n,float fl,bool front){
 vec3 e=normalize(uCam-vHp);if(dot(n,e)<0.)n=-n;
 if(vHx.x>.5){
  bool mass=vHx.x>200.;float u=clamp(vHa.x,0.,1.),s=clamp(vHx.y,0.,1.),id=floor(vHx.x+.5),wm=clamp(vHa.y,0.,1.),lt=vHa.z*1.5,dp=vHa.w,k=mass?6.5:1.,sl=mass?1.3:1.;
  // flat painted tone: one normal for the whole hairstyle (a smooth egg around the head, in bone rest space), a lock has no normal, highlight or baked light of its own
  vec3 q=(vHr-vec3(.030,-.085,.800))/vec3(.135,.165,.150),N=normalize(q);float far=smoothstep(1.05,2.2,length(q)),lit=mix(dot(N,normalize(vec3(.10,-.50,.86)))*.5+.5,.70,smoothstep(1.0,1.5,length(q)));lit=max(lit,.64);      // below the ears the normal points down: without a lower limit dark blots appeared behind the ear
       // in the flow behind the shoulder the light is even
  // painted locks: several bands across a curl, patches of tone along it. The patches blend into each other, only the border of the lock itself stays sharp
  float h=fract(sin(id*12.9898)*43758.5453),nb=floor((1.-vHs)*12.7+.5),cu_=u*(mass?9.:nb>.5?nb:id<6.5?4.:3.)+h*3.,ci=floor(cu_),cf=fract(cu_),tn=1.-abs(cf*2.-1.),calm=1.-smoothstep(.30,.75,fwidth(cu_));
  #define HC(c) fract(sin((c)*78.233+id*37.719)*43758.5453)
  #define VW(q,c) fract(sin(floor(q)*91.7+(c)*17.13+id*5.31)*24634.6345)
  float hc=HC(ci),hn=HC(ci+1.),p=s*1.25*sl+hc*1.7+h+tn*.46*calm,pn=s*1.25*sl+hn*1.7+h,fp=smoothstep(.62,1.,fract(p)),vw=mix(VW(p,ci),VW(p+1.,ci),fp),vn_=mix(VW(pn,ci+1.),VW(pn+1.,ci+1.),smoothstep(.62,1.,fract(pn)));vw=mix(vw,vn_,smoothstep(.80,1.,cf)*.80);
  float bend=dot(N,normalize(vec3(-.05,-.74,.67)))-.912+((hc-.5)*.050+tn*.060)*calm-.20*far,x=-.12+.60*lit+(h-.5)*(mass?0.:.26*(nb>.5&&nb<1.5?smoothstep(.05,.50,s):1.))+(vw-.5)*.36*mix(.5,1.,calm)-dp*.20+(nb>.5?(lt-.46)*.62:0.);
  if(nb<.5)x-=.26*smoothstep(.24,.02,s+tn*.07*calm);x-=mass?0.:.14*smoothstep(.85,.96,u);
  float wn=mass?0.:(id<2.5?2.7:id<6.5?1.3:clamp(nb,2.,3.)*.95),wc=1.-smoothstep(.25,.60,fwidth(u)*wn),wa=mass?.45:mix(.45,wdg(u,wn,id),wc),wb=mass?.45:mix(.45,wdg(u,wn,id+31.),wc);x+=.32*smoothstep(-.022,.050,bend);bool fr=id<6.5;if(fr)x+=-.08+.13*smoothstep(.08,.24,s-tn*.10)*smoothstep(.56,.34,s+tn*.16)*(.85+.45*vw)*(id<2.5?1.:.40)-.16*smoothstep(.62,.95,s);      // the fringe (first six locks) is lighter than the crown: light falls on it
  vec3 col=mix(sr(78.,79.,99.),sr(108.,109.,132.),smoothstep(.13,.27,x));col=mix(col,sr(137.,139.,164.),smoothstep(.35,.50,x));col=mix(col,sr(178.,181.,205.),smoothstep(.58,.76,x));
  // stroke inside a lock: a soft tone difference stays even in shadow, where the tones above merge into one. There must be no solid grey areas
  float br=vn(vec2(cu_*1.35+id*7.,s*2.4*sl+hc*3.)),bf=vn(vec2(cu_*3.1+id*3.,s*3.6*sl+hc*5.)),bc=1.-smoothstep(.16,.42,fwidth(cu_)*1.35);col*=1.+(.46*(vw-.5)*mix(.6,1.,calm)+(.50*(br-.5)+.20*(bf-.5)*calm)*bc)*(fr?.95:smoothstep(1.05,.25,x));
  // highlights: a light patch on the bend, its ends are long sharp wedges along the lock, a dark tone right next to it. Large wedges, 2-4 per lock
  if(!mass){float s0=id<1.5?.30:id<2.5?.36:id<3.5?.34:.30+.22*h,hb=.012,la=fr?.15:.12,lb=fr?.23:.18,A=id<2.5?1.:fr?.50:0.,A2=id<2.5?.42:fr?.22:.30;
   float m1=smoothstep(s0-hb-la*wa-.030,s0-hb-la*wa+.012,s)*smoothstep(s0+hb+lb*wb+.030,s0+hb+lb*wb-.020,s),s1=s0+.36,m2=smoothstep(s1-.16*wb-.030,s1-.16*wb+.015,s)*smoothstep(s1+.18*wa+.04,s1+.18*wa-.02,s);
   float cb=smoothstep(.036,.050,bend+.115*(wa-.45))*smoothstep(1.,.35,far)*smoothstep(.14,.32,s);      // crown: a band on the bend
   float dk=smoothstep(s0-hb-la*wa-.17,s0-hb-la*wa-.02,s)*smoothstep(s0+hb+lb*wb+.20,s0+hb+lb*wb+.02,s)*(1.-m1)*A+smoothstep(-.060,.010,bend+.105*(wa-.42))*(1.-cb)*(nb>2.5&&!fr?1.:0.);
   col*=1.-.30*dk*(1.-dp);float hl=max(max(m1*A,m2*A2),fr?0.:cb*.74)*(1.-.85*dp);col=mix(col,sr(188.,192.,217.),hl*.74);col=mix(col,sr(214.,217.,236.),hl*smoothstep(.45,1.,m1*A+cb*(1.-A))*smoothstep(.35,.8,wa)*.55);}
  // the fire shines through the hair: the thinner the layer towards the light, the brighter and yellower; deeper it reddens and fades. Layer: distance from the outer edge of the hairstyle (wm) and thickness of the lock itself (the middle is thicker than the rims)
  float core=1.-pow(abs(u*2.-1.),2.),wv=clamp(wm+(tn-.5)*.10*calm*smoothstep(.0,.3,wm)*smoothstep(1.,.8,wm)+(vw-.5)*.24*smoothstep(.05,.4,wm),0.,1.1),od=2.35*pow(clamp(1.-wv,0.,1.),1.05)+.62*core*(mass?0.:1.)*smoothstep(1.25,.55,wv)+.10,tr=exp(-od)*(1.+fl*.22)*step(.004,wm),hot=smoothstep(.07,.62,tr);
  vec3 cu=mix(sr(112.,78.,84.),sr(176.,104.,86.),smoothstep(.05,.20,tr));cu=mix(cu,sr(228.,146.,104.),smoothstep(.17,.42,tr));cu=mix(cu,sr(250.,190.,134.),smoothstep(.38,.68,tr));cu=mix(cu,sr(255.,219.,168.),smoothstep(.64,.95,tr));cu*=.84+.26*smoothstep(.10,.75,x);
  // light in large soft shapes over the whole mass, it does not break the lock drawing: top and bend are light, bottom, roots and the hollow behind the ear are dark, heat of the fire on the left
  float top=smoothstep(-.35,.95,dot(N,normalize(vec3(.12,-.42,.90)))),arc=exp(-pow((1.-dot(N,normalize(vec3(-.05,-.74,.67))))/.13,2.));
  vec3 e1=(vHr-vec3(-.066,-.075,.735))/vec3(.075,.10,.070),e2=(vHr-vec3(.034,-.300,.835))/vec3(.020,.05,.030);float pit=exp(-dot(e1,e1)),root=exp(-dot(e2,e2)),und=smoothstep(.80,.60,vHr.z)*smoothstep(-.30,-.10,vHr.x);
  float g=clamp(.10+.62*top+.42*arc*(1.-hot)-.80*pit-.40*root-.46*und*(1.-hot)-.80*dp,0.,1.);if(id<6.5)g=max(g,.42+.40*smoothstep(.62,.20,s)-.80*dp);
  vec3 am=mix(vec3(.36,.38,.44),vec3(.70,.71,.76),smoothstep(.0,.50,g));am=mix(am,vec3(1.10,1.10,1.08),smoothstep(.45,1.,g));col*=am;
  float fire=smoothstep(.10,.95,dot(N,normalize(vec3(-.86,.22,.42))));col+=sr(214.,122.,76.)*fire*(.030+fl*.05)*smoothstep(.10,.45,wm+.30*top)*(1.-hot);cu*=mix(vec3(.80,.74,.74),vec3(1.05,1.03,1.),smoothstep(.10,.80,fire*.75+.35*top));
  col=mix(col,cu*(1.+fl*.30),hot);return front?col:col*.45;}
 if(vHx.x<-3.5)return c*vHs;                                                  // boots: legs() settles the colour after the metal
 if(vHx.x<-.5){
  vec3 r=reflect(-e,n);float t=dot(r,normalize(vec3(-.45,-.45,.77))),q=dot(r,normalize(vec3(-.95,.10,-.1)));
  if(vHx.x>-1.5){vec3 g=mix(sr(74.,36.,18.),sr(176.,104.,40.),smoothstep(-.75,-.05,t));g=mix(g,sr(236.,166.,74.),smoothstep(.0,.45,t));g=mix(g,sr(255.,240.,196.),smoothstep(.62,.80,t));g+=sr(255.,150.,60.)*smoothstep(.55,.95,q)*(.8+fl*.9);return g*1.12;}
  if(vHx.x>-2.5){c*=1.+smoothstep(.70,.86,t)*1.5+smoothstep(.6,.95,q)*.5;return c*vHs;}
  c=mix(c,sr(230.,255.,255.),smoothstep(.955,.975,dot(n,normalize(vec3(-.16,-.72,.68)))));return c;}
 // the moon outlines the shoulders and the cape edge with a cold rim: the silhouette does not merge with the grass
 float cl=smoothstep(.0,.012,c.b-c.r)*smoothstep(.10,.03,c.g),rm=smoothstep(.60,.97,1.-max(dot(n,e),0.))*smoothstep(-.15,.45,n.z+.55*n.x)*mix(.30,1.,smoothstep(-.12,.10,vHp.x));c+=vec3(.034,.074,.160)*cl*rm;
 c*=vHs<1.?pow(vec3(vHs),vec3(.86,1.10,1.04)):vec3(vHs);return c;}`;
// the legs sit in the shadow of the rock: the higher, the darker, flatter and closer to its blue
export const LEGS = /* glsl */`
vec3 legs(vec3 c){float h=smoothstep(-.52,-.22,vHp.z),top=smoothstep(-.235,-.150,vHp.z);
 if(vHx.x<-5.5){c*=mix(vec3(.50,.42,.58),vec3(.53,.43,.45),h);}
 else{vec3 m=mix(vec3(5.6,3.1,4.1),vec3(4.0,2.15,2.9),h)/255.;c*=mix(vec3(.92,.80,.86),vec3(.63,.54,.55),smoothstep(-.53,-.36,vHp.z));c=mix(c,m,mix(.18,.45,h));c=mix(c,vec3(1.2,1.05,2.5)/255.,top*.85);}
 return mix(c,vec3(.6,.9,2.4)/255.,.10+.10*h);}`;
export async function makeHero() {
  const R = await (await get('data/hero_rig.json' + V)).json(), NN = R.nodes, NL = R.locks.length, J = R.joint.map(j => v3(...j)), B = J.map(() => new THREE.Matrix4());
  const rest = new Float32Array(NL * NN * 4), disp = new Float32Array(NL * NN * 4), N = NL * NN; R.locks.forEach((l, i) => { for (let k = 0; k < NN; k++) for (let a = 0; a < 3; a++) rest[(i * NN + k) * 4 + a] = l[k * 3 + a]; });
  const tex = d => { const t = new THREE.DataTexture(d, NN, NL, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, tR = tex(rest), tD = tex(disp), uni = { uB: { value: B }, uBlink: { value: 0 }, uNoHair: { value: 0 }, tR: { value: tR }, tD: { value: tD } };
  // how free each point is: stiff at the skull, soft in the flow
  const K = new Float32Array(N), D = new Float32Array(N), A = new Float32Array(N), LIM = new Float32Array(N), low = new Float32Array(N), ph = new Float32Array(NL), pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), tgt = new Float32Array(N * 3), HC = v3(.03, -.10, .80);
  for (let i = 0; i < NL; i++) { ph[i] = hash(i) * 6.283; let arc = 0; for (let k = 0; k < NN; k++) {
    const n = i * NN + k, t = k / (NN - 1); if (k) arc += Math.hypot(rest[n * 4] - rest[n * 4 - 4], rest[n * 4 + 1] - rest[n * 4 - 3], rest[n * 4 + 2] - rest[n * 4 - 2]); const fl = ss(0, .30, arc), x = rest[n * 4], y = rest[n * 4 + 1], z = rest[n * 4 + 2], r = Math.hypot(x - HC.x, y - HC.y, z - HC.z), far = ss(.145, .34, r), f = Math.min(1, Math.max(far * fl + .16 * t * t, (R.sway?.[i] || 0) * Math.pow(t, 1.4)));      // sway - only the ends of the face locks move      // a short lock deviates little: the amplitude follows the length travelled
    
    K[n] = 620 * Math.pow(1 - f, 2.2) + 15; D[n] = 2 * (.30 + .5 * (1 - f)) * Math.sqrt(K[n]); A[n] = f; LIM[n] = Math.min(.004 + .045 * f, .003 + .26 * arc); low[n] = .010 + .02 * ss(-.24, -.36, x) + .2 * ss(.64, .76, z) + .2 * ss(-.32, -.44, x); } }
  const SEG = new Float32Array(N); for (let i = 0; i < NL; i++) for (let k = 1; k < NN; k++) { const n = (i * NN + k) * 4; SEG[i * NN + k] = Math.hypot(rest[n] - rest[n - 4], rest[n + 1] - rest[n - 3], rest[n + 2] - rest[n - 2]); }
  // -- pose at time t: everything leaves the artbook pose smoothly --
  const ang = {}, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const joint = (b, rx, ry, rz, tx = 0, ty = 0, tz = 0) => { const c = J[b], p = R.parent[b]; M.makeRotationFromEuler(e.set(rx, ry, rz, 'ZYX')); M.setPosition(c.x + tx, c.y + ty, c.z + tz); M.multiply(M2.makeTranslation(-c.x, -c.y, -c.z)); if (p >= 0) B[b].multiplyMatrices(B[p], M); else B[b].copy(M); };
  const blinkAt = t => { let v = 0; const P = SET.blink, m = P / 3.7; for (let k = Math.floor(t / P) - 1; k <= t / P; k++) { if (k < 0) continue; const s = k * P + (1.1 + hash(k + 5) * 2.0) * m, slow = hash(k + 40) < .22 ? 2.2 : 1, one = d => d < 0 ? 0 : d < .08 * slow ? ss(0, .08 * slow, d) : 1 - ss(.10 * slow, .27 * slow, d); v = Math.max(v, one(t - s), hash(k + 90) < .25 ? one(t - s - .36) : 0); } return v; };
  const ear = [[0, 0, 0, 0], [0, 0, 0, 0]];
  // gaze: the eye paint already looks at the butterfly at t=0, later the eyes turn by as much as it moved relative to the head
  const BF = v3(.085, -.552, .442), EYE = v3(.0433, -.2416, .784), iv = new THREE.Matrix4(), tg = v3(), aim = p => { tg.copy(p).sub(EYE); return [Math.atan2(tg.x, -tg.y), Math.atan2(-tg.z, Math.hypot(tg.x, tg.y))]; }, DROP = +(new URLSearchParams(location.search).get('drop') ?? .018), aim0 = aim(BF.clone().add(v3(0, 0, DROP))), bq = v3();      // DROP - how far the head is lowered on the neck, m
  function pose(t) {
    const g = ss(0, 4, t), S = Math.sin, near = g * (.5 + .5 * Math.tanh(2.1 * S(t * .43 - .75))), b = S(t * 1.45 - .5 * S(t * 1.45)), br = g * b;
    // hand: the finger with the butterfly draws a soft loop
    const hx = g * (.030 * S(t * .52) + .010 * S(t * 1.17 + 1)), hz = g * (.024 * S(t * .69 + .6) + .008 * S(t * 1.43)), lift = near * .018;
    joint(1, -.011 * br + .010 * near, .008 * g * S(t * .37), .012 * g * S(t * .29 + 1), 0, 0, .0030 * br);
    joint(4, -(hz + lift) * .55, 0, hx * .5); joint(5, -(hz + lift) * 1.55, 0, hx * 1.75); joint(6, (hz + lift) * 1.1 + .05 * g * S(t * .81), .07 * g * S(t * .57 + .9), hx * .9);
    // the head leans to the butterfly, lingers and moves back
    const px = -.030 * g + .105 * near + .012 * br + .010 * g * S(t * .9), ry = g * .055 * S(t * .31 + .4) + .035 * near, rz = hx * 1.5 + .030 * g * S(t * .23 + 2);
    joint(2, px * .4, ry * .4, rz * .4); joint(3, px * .6, ry * .6, rz * .6, 0, .003, -DROP);
    // the legs swing out of step
    const f1 = .5 - .5 * Math.cos(t * .92), f2 = .5 - .5 * Math.cos(t * .92 - 2.1 * g), sd = .058 * g * S(t * .46);
    joint(7, -.31 * f1 * g, sd, 0); joint(8, .10 * g * S(t * .92 - .9) - .05 * f1 * g, sd * .6, .05 * g * S(t * .46 - .6)); joint(9, -.28 * f2 * g, sd * .8, 0); joint(10, .10 * g * S(t * .92 - 3.0) - .05 * f2 * g, sd * .5, .05 * g * S(t * .46 - 1.2));
    ang.f1 = f1 * g; ang.f2 = f2 * g; ang.v1 = Math.abs(S(t * .92)) * g; ang.v2 = Math.abs(S(t * .92 - 2.1 * g)) * g;
    // the gaze follows the butterfly, sometimes with a short saccade
    const bl = blinkAt(t), sac = Math.floor(t / 1.9), jump = g * (hash(sac + 11) - .5) * .06, [ay, ax] = aim(bq.copy(BF).applyMatrix4(B[6]).applyMatrix4(iv.copy(B[3]).invert())), gz = THREE.MathUtils.clamp(ay - aim0[0] + jump * .5, -.13, .13), gx = THREE.MathUtils.clamp((ax - aim0[1]) * .8, -.09, .05); ang.bl = bl; ang.gz = gz; ang.gx = gx; uni.uBlink.value = bl;
    const bk = R.head ? 0 : .0045 * bl; joint(11, gx, 0, gz, FWD.x * bk, FWD.y * bk, FWD.z * bk); joint(12, gx, 0, gz, 0, FWD.y * bk, FWD.z * bk);      // the head mesh closes the eyelids by itself
    joint(13, ear[0][0], ear[0][1], 0); joint(14, ear[1][0], ear[1][1], 0);
  }
  const off0 = new Float32Array(N * 3), off1 = new Float32Array(N * 3), out = new Float32Array(N * 3), p = v3(), H = 1 / 120; let last = -1, eo = [v3(), v3()], ev = [v3(), v3()];
  function targets() { const m = B[3].elements; for (let n = 0; n < N; n++) { const x = rest[n * 4], y = rest[n * 4 + 1], z = rest[n * 4 + 2]; tgt[n * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; tgt[n * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; tgt[n * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } }
  function step(t) {
    pose(t); targets(); const g = ss(0, 3, t), tw = windAt(t), gu = g * SET.windPower * (.62 + .38 * Math.sin(tw * .62 + .4) + .22 * Math.sin(tw * 1.07 + 1.7));
    for (let i = 0; i < NL; i++) for (let k = 0; k < NN; k++) {
      const n = i * NN + k, o = n * 3, f = A[n], x = tgt[o], y = tgt[o + 1], z = tgt[o + 2];
      // the wind blows from left to right: gusts push right, the wave runs right, neighbouring locks move almost together
      const w1 = Math.sin(x * 8 + z * 3 - tw * 2.7 + ph[i] * .16), w2 = Math.sin(x * 14 - z * 4 - tw * 4.4 + ph[i] * .35), w3 = Math.sin(x * 5 + y * 6 - tw * 1.7 + ph[i] * .25), F = .56 * f * gu;      // the wind in the hair is weak
     
      const k1 = Math.max(k - 1, 0) + i * NN, k2 = Math.min(k + 1, NN - 1) + i * NN, KB = 620 * f, a = [F * (.55 + .45 * w3 + .15 * w2), F * (.35 * w3 + .25 * w2), F * (.95 * w1 + .30 * w2)];
      // the shoulder and the swing limit are soft springs, a hard stop jerks
      const ex = pos[o] - x, ey = pos[o + 1] - y, ez = pos[o + 2] - z, el = Math.hypot(ex, ey, ez), over = el > LIM[n] ? 420 * (1 - LIM[n] / el) : 0, fd = Math.max(0, -low[n] * .4 - ez), fl = 420 * fd - 14 * vel[o + 2] * Math.min(1, fd / .006);
      for (let c = 0; c < 3; c++) { const d = pos[o + c] - tgt[o + c], dn = .5 * (pos[k1 * 3 + c] - tgt[k1 * 3 + c] + pos[k2 * 3 + c] - tgt[k2 * 3 + c]) - d; vel[o + c] += (a[c] - (K[n] + over) * d + KB * dn - D[n] * vel[o + c] + (c === 2 ? fl : 0)) * H; }
    }

    for (let i = 0; i < NL; i++) for (let k = 0; k < NN; k++) { const o = (i * NN + k) * 3; for (let c = 0; c < 3; c++) pos[o + c] = k < 1 ? tgt[o + c] : pos[o + c] + vel[o + c] * H; }
    for (let s = 0; s < 2; s++) { p.copy(J[13 + s]).applyMatrix4(B[3]); const E = ear[s]; const ax = (p.x - eo[s].x) / H, ay = (p.y - eo[s].y) / H, jx = THREE.MathUtils.clamp((ax - ev[s].x) / H, -9, 9), jy = THREE.MathUtils.clamp((ay - ev[s].y) / H, -9, 9); ev[s].set(ax, ay, 0); eo[s].copy(p); E[2] += (-70 * E[0] - 2.6 * E[2] - jy * 26 + g * 1.4 * Math.sin(t * 2.3 + s)) * H; E[3] += (-70 * E[1] - 2.6 * E[3] + jx * 26 + g * 2.2 * Math.sin(t * 1.7 + s * 2)) * H; E[0] = THREE.MathUtils.clamp(E[0] + E[2] * H, -.25, .25); E[1] = THREE.MathUtils.clamp(E[1] + E[3] * H, -.35, .35); }
  }
  function reset(t) { pose(t); targets(); pos.set(tgt); vel.fill(0); off0.fill(0); off1.fill(0); for (const s of [0, 1]) { ear[s].fill(0); eo[s].copy(J[13 + s]).applyMatrix4(B[3]); ev[s].set(0, 0, 0); } last = t; }
  function update(t) {
    if (last < 0 || t < last - 2 * H || t - last > 1) reset(Math.max(0, t - 3.5));
    while (last < t - 1e-6) { off0.set(off1); last += H; step(last); for (let o = 0; o < N * 3; o++) off1[o] = pos[o] - tgt[o]; } const al = Math.min(1, Math.max(0, 1 - (last - t) / H)); pose(t); targets(); for (let o = 0; o < N * 3; o++) out[o] = tgt[o] + off0[o] + (off1[o] - off0[o]) * al;      // the position is smooth between physics steps
    // the lock length is constant: take link directions from physics and rebuild the lock from the root. The state is untouched, so the motion is smooth
    for (let i = 0; i < NL; i++) { let o = i * NN * 3, x = tgt[o], y = tgt[o + 1], z = tgt[o + 2]; for (let k = 0; k < NN; k++) { const n = i * NN + k; o = n * 3; if (k) { const a = out[o] - out[o - 3], b = out[o + 1] - out[o - 2], c = out[o + 2] - out[o - 1], m = SEG[n] / Math.max(Math.hypot(a, b, c), 1e-6); x += a * m; y += b * m; z += c * m; } disp[n * 4] = x - tgt[o]; disp[n * 4 + 1] = y - tgt[o + 1]; disp[n * 4 + 2] = z - tgt[o + 2]; } }
    tD.needsUpdate = true;
  }
  update(0); const at = (b, x, y, z) => v3(x, y, z).applyMatrix4(B[b]);
  return { uni, NN, head: R.head, update, bones: B, joints: J, hand: B[6], ang, foot: s => s ? at(10, -.081, -.62, -.52) : at(8, .116, -.62, -.52) };
}
