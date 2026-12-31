// Fire, smoke, sky, sparks. Fire is made of tongues: each is born at the base, stretches with the wind, bends with the common flow, tears and dies.
// The tongues add up to a heat map (half size), the fire layer paints it in flat patches from dark red to cream. Smoke and sky are paintings
import * as THREE from 'three';
import { U, NOISE, WIND, tex } from './common.js';
import { V } from './baked.js';
// name: [kind, tilt, , , heat channel 0-7, tongues, tongue length as a share of the layer height, rise, lifetime s, heat]
const K = { back: ['sky'], moon: ['sky'], smoke_far: ["smoke", .060, .5, 4.6, 1.05], smoke_mid: ["smoke", .076, .6, 1.7, 1.05, .8], smoke_near: ["smoke", .095, .7, .60, 1.0, 1],
  back_far: ['fire', .80, 0, 460, .25, .46, 2.4, .80], back_near: ['fire', .85, 1, 460, .27, .44, 2.1, .86], nave_far: ['fire', .55, 2, 220, .28, .46, 1.7, .92], nave_near: ['fire', .55, 3, 220, .26, .46, 1.5, 1.], wall: ['fire', .55, 2, 180, .30, .50, 1.35, .95], breach: ['fire', .16, 3, 190, .27, .52, 1.15, .98], breach_glow: ['fire', .1, 6, 70, .30, .30, 1.6, .7] };
const heat = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), HU = { tH0: { value: heat[0].texture }, tH1: { value: heat[1].texture }, uVP: { value: new THREE.Matrix4() }, uPass: { value: 0 } };
const inst = [], hs = new THREE.Scene(); let hm = null;
function emitters(m, map, k) {                                // birth places come from the painting: where it is bright, it burns, more often near the base
  const [, lean, ch, n, len, rise, life, gain] = k, w = 64, h = 64, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, W = []; let sum = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, a = d[o + 3] / 255, l = (d[o] * .5 + d[o + 1] * .5) / 255; sum += Math.pow(a * l, 1.6) * (.35 + .65 * j / h); W.push(sum); }
  const P = m.geometry.attributes.position, T = m.geometry.attributes.uv, A = [], B = []; for (let i = 0; i < P.count; i += Math.max(1, P.count >> 6)) { A.push([1, T.getX(i), T.getY(i)]); B.push([P.getX(i), P.getY(i), P.getZ(i)]); }
  const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; A.forEach((a, q) => { for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) N[i][j] += a[i] * a[j]; for (let j = 0; j < 3; j++) R[i][j] += a[i] * B[q][j]; } });
  const M = new THREE.Matrix3().set(...N[0], ...N[1], ...N[2]).invert(), F = [0, 1, 2].map(j => new THREE.Vector3(R[0][j], R[1][j], R[2][j]).applyMatrix3(M)), H = m.hi[2] - m.lo[2], rnd = (q => () => (q = (q * 16807) % 2147483647) / 2147483647)(Math.floor(Math.abs(m.c[0] * 977 + m.c[1] * 131 + m.c[2] * 17)) + 11);
  for (let q = 0; q < n; q++) { const r = rnd() * sum; let a = 0, b = W.length - 1; while (a < b) { const c = (a + b) >> 1; W[c] < r ? a = c + 1 : b = c; } const u = (a % w + rnd()) / w, v = 1 - (Math.floor(a / w) + rnd()) / h, p = F.map(f => f.x + f.y * u + f.z * v), z = .55 + .9 * Math.pow(rnd(), 1.6); inst.push([p[0], p[1], p[2], ch, H * len * z, H * rise * (.6 + .6 * rnd()), life * (.7 + .6 * rnd()), rnd() * 97, lean, gain, H, rnd()]); }
}
function heatMesh() {
  const g = new THREE.InstancedBufferGeometry(), n = inst.length; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; ['a', 'b', 'c'].forEach((k, i) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(inst.flatMap(s => s.slice(i * 4, i * 4 + 4))), 4)));
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.MaxEquation, blendEquationAlpha: THREE.MaxEquation, uniforms: { ...U, ...HU }, vertexShader: /* glsl */`attribute vec4 a,b,c;uniform float uTf,uPass;varying vec2 vQ;varying vec4 vM;varying float vI,vB;${NOISE}
    vec2 way(vec2 p,float k,vec2 dr,float rise,float H,float id){vec2 e=vec2(dr.y,-dr.x),q=p+dr*rise*k*(.62+.38*k);float u=dot(q,e)/H,v=dot(q,dr)/H;float w=(vn(vec2(u*5.+3.,v*4.2-uTf*1.35))-.5)+.55*(vn(vec2(u*11.,v*9.-uTf*2.7+7.))-.5);return q+e*w*H*(.05+.20*k)+e*sin(uTf*7.+id)*H*.006*k;}
    void main(){float ch=a.w-uPass*4.;if(ch<-.5||ch>3.5){gl_Position=vec4(9.,9.,9.,1.);return;}
     float q=uTf/b.z+b.w,k=fract(q),id=floor(q);vec2 dr=normalize(vec2(c.x,1.));vec2 j=(vec2(h21(vec2(id,b.w)),h21(vec2(b.w,id+3.)))-.5)*c.z*vec2(.09,.05);vec2 p=a.xz+j;
     float fl=.62+.75*vn(vec2(uTf*.75+p.x*.10,p.x*.35-uTf*.3))+.22*sin(uTf*11.+b.w);
     vec2 P=way(p,k,dr,b.y*(.75+.4*fl),c.z,b.w),Q=way(p,min(k+.10,1.1),dr,b.y*(.75+.4*fl),c.z,b.w);vec2 t=normalize(Q-P+dr*1e-3),n=vec2(t.y,-t.x);
     float len=a.w*0.+b.x*smoothstep(0.,.16,k)*(1.-.62*k*k)*(.7+.5*fl),wd=len*mix(.155,.075,k);vQ=position.xy;vB=(h21(vec2(id+9.,b.w))-.5)*1.1;vec2 s=P+t*(position.y*.5+.32)*len*1.25+n*position.x*wd;
     vI=c.y*smoothstep(0.,.10,k)*(1.-smoothstep(.25,1.,k)*.80)*(.62+.42*fl);vM=vec4(step(abs(ch),.5),step(abs(ch-1.),.5),step(abs(ch-2.),.5),step(abs(ch-3.),.5));gl_Position=projectionMatrix*viewMatrix*vec4(s.x,a.y,s.y,1.);}`,
    fragmentShader: `varying vec2 vQ;varying vec4 vM;varying float vI,vB;void main(){float y=vQ.y*.5+.5;float x=vQ.x+vB*(y*y-.25)*.55;float w=pow(1.-y,.75)*smoothstep(0.,.22,y)*1.25+.015;float d=1.-abs(x)/w;if(d<=0.)discard;float h=(.22+.78*pow(d,.8))*(1.-.50*y)*smoothstep(0.,.05,d);gl_FragColor=vM*h*vI;}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; hs.add(o); return m;
}
export const fire = { size(w, h) { for (const r of heat) r.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
  draw(R, cam) { if (!inst.length) return; hm ??= heatMesh(); const c = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(); R.setClearColor(0, 0); for (const i of [0, 1]) { HU.uPass.value = i; R.setRenderTarget(heat[i]); R.clear(); R.render(hs, cam); } R.setRenderTarget(null); R.setClearColor(c, a); HU.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); } };
function wing(g, e) {                                          // mirrored continuation of the painting past the edge u = e: the edge is slanted, so x is reflected row by row
  const P = g.attributes.position, T = g.attributes.uv, n = P.count, E = []; let m = 9; for (let i = 0; i < n; i++) m = Math.min(m, Math.abs(T.getX(i) - e)); for (let i = 0; i < n; i++) if (Math.abs(T.getX(i) - e) < m + 1e-3) E.push([T.getY(i), P.getX(i)]); E.sort((a, b) => a[0] - b[0]);
  const at = v => { let k = E.findIndex(q => q[0] >= v); if (k < 0) return E[E.length - 1][1]; if (!k) return E[0][1]; const [a, b] = [E[k - 1], E[k]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / Math.max(b[0] - a[0], 1e-9); }, X = new Float32Array(n * 3), U2 = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { X[i * 3] = 2 * at(T.getY(i)) - P.getX(i); X[i * 3 + 1] = P.getY(i); X[i * 3 + 2] = P.getZ(i); U2[i * 2] = T.getX(i); U2[i * 2 + 1] = T.getY(i); }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(X, 3)); q.setAttribute('uv', new THREE.BufferAttribute(U2, 2)); q.setIndex(g.index); return q;
}
export async function buildSky(meshes, tick) {
  const out = [];
  await Promise.all(meshes.map(async m => {
    const key = m.mat.replace('sky_', ''); if (key === 'river' || key === 'embers') return;
    const map = await tex(`data/sky/${key}.webp${V}`); tick(); const k = K[key] || (key.startsWith('ridge') ? ['sky'] : key.startsWith('flag') ? ['fire', .30, 4, 70, .17, .24, .9, 1.] : ['fire', .18, 5, 70, .36, .62, .95, 1.08]), kind = k[0];
    const flag = key.startsWith('flag'); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; if (kind === 'fire') emitters(m, map, k);
    const ch = kind === 'fire' ? k[2] : 0, sel = new THREE.Vector4(...[0, 1, 2, 3].map(i => +(i === ch % 4)));
    const mat = new THREE.ShaderMaterial({ transparent: key !== 'back', depthWrite: kind === 'fire', side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, defines: { [kind.toUpperCase()]: 1, HT: ch > 3 ? 'tH1' : 'tH0' },
      uniforms: { ...U, ...HU, map: { value: map }, uD: { value: new THREE.Vector2(k[1] || 0, k[2] || 0) }, uSel: { value: sel }, uGlow: { value: key === 'back' ? 1 : key.startsWith('ridge') ? 1 - .13 * +key.slice(5) : 0 }, uHot: { value: k[3] || 1 }, uDen: { value: k[4] || 1 }, uEdge: { value: k[5] || 0 }, uQs: { value: new THREE.Vector2((m.hi[0] - m.lo[0]) / (m.c[1] + 7.55) * 2.79, (m.hi[2] - m.lo[2]) / (m.c[1] + 7.55) * 2.79) }, uFar: { value: { back_far: .66, back_near: .78, nave_far: .86, nave_near: .90, breach_glow: .7 }[key] || .95 }, uKeep: { value: { back_far: .62, back_near: .50, nave_far: .55, nave_near: .42, wall: .34, breach: .30, breach_glow: .7 }[key] || .30 }, uRun: { value: 1.25 * (k[5] || 0) / (k[6] || 1) }, uLick: { value: { back_far: 1, back_near: 1, nave_far: .7, nave_near: .7, wall: .7, breach_glow: .3 }[key] ?? (flag ? .3 : .5) }, uSeed: { value: (m.c[0] * 7.13 + m.c[1] * 1.7) % 10 }, uAsp: { value: map.image.width / map.image.height }, uBar: { value: flag ? new THREE.Vector2(m.hi[2], +key.slice(4)) : new THREE.Vector2(0, -1) } },
      vertexShader: /* glsl */`varying vec2 vU;varying vec3 vP;uniform vec2 uBar;${WIND}void main(){vU=uv;vec4 q=modelMatrix*vec4(position,1.);if(uBar.y>-.5){float d=max(uBar.x-q.z,0.);q.xyz+=wind(q.xyz,vec4(.085*pow(d,1.15),-d*1.5+uBar.y*2.1,1.,1.));}vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: /* glsl */`uniform sampler2D map,tH0,tH1;uniform mat4 uVP;uniform vec4 uSel;uniform vec2 uD,uQs;uniform float uGlow,uTf,uTk,uFar,uKeep,uSeed,uAsp,uClip,uHot,uDen,uEdge,uRun,uLick,uTg;uniform vec3 uFv;varying vec2 vU;varying vec3 vP;${NOISE}
      vec4 tx(vec2 u,float b){vec4 c=texture2D(map,clamp(u,.002,.998),b);return vec4(c.rgb*c.a,c.a);}
      vec3 sr(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
      void main(){if(vP.z<uClip)discard;vec4 c=tx(vU,0.);
      #ifdef SKY
      // light haze at the horizon behind the castle, as in the artbook: far forest silhouettes read against it
      vec2 hq=vP.xz/(vP.y+7.55);c.rgb+=c.a*uGlow*vec3(.034,.034,.058)*exp(-pow((hq.x-.09)/.20,2.))*exp(-pow((hq.y+.030)/.060,2.));
      #endif
      #ifdef SMOKE
      // living smoke: puffs drift from the fire to the upper right, the edge tears and melts into the sky. The painting only sets place and heat
      vec2 q=vP.xz/(vP.y+7.55)*2.79,dr=normalize(vec2(.80,.60)),e=vec2(dr.y,-dr.x);float al=dot(q,dr),sd=dot(q,e),t=uTk*uD.x;
      vec2 wr=vec2(vn3(vec3(q*3.2-dr*t*1.1,uTk*.05+uSeed)),vn3(vec3(q*3.2-dr*t*1.1+9.,uTk*.06)))-.5;vec2 u=vU+wr*.060-uD*vec2(.10,.05)*sin(uTk*.11+uSeed);
      // the smoke edge is not tied to the painting: large puffs shift it across the flow and travel with the wind
      float bg=(vn(vec2(sd*2.6+uSeed*1.7,(al-t*1.06)*2.3))-.5)*.24+(vn(vec2(sd*6.-uSeed,(al-t*1.06)*5.2+3.))-.5)*.11;u+=e*bg*(1.-.35*uEdge)*mix(.15,1.,smoothstep(-.30,-.02,q.x))/uQs;vec4 env=tx(u,4.6-uEdge*1.2);
      // the glow floats with the puffs: the painting rides the wind in two alternating waves
      float c0=uTk*.22+uSeed+wr.x*.5,c1=fract(c0),c2=fract(c0+.5),cw=abs(c1*2.-1.);vec2 go=dr*uD.x*1.06/.22/uQs;vec4 e1=tx(u-go*(c1-.5),4.2-uEdge),e2=tx(u-go*(c2-.5)+.013,4.2-uEdge);
      env.a=mix(env.a,mix(e1.a,e2.a,cw),.45+.55*step(.5,uEdge));
      float hot=mix(max(e1.r-e1.b,0.)/max(e1.a,.05),max(e2.r-e2.b,0.)/max(e2.a,.05),cw)*(.45+1.1*smoothstep(.25,.75,vn(vec2(sd*6.-uSeed,(al-t*1.06)*3.))));sd+=wr.x*.16;al+=wr.y*.20;
      float b1=vn(vec2(sd*10.+uSeed*3.,(al-t*1.06)*3.2)),b2=vn(vec2(sd*27.-uSeed,(al-t*1.06)*5.6)),b3=vn(vec2(sd*88.+b1*3.,(al-t*1.06)*12.)),n=b1*.42+b2*.34+b3*.24;
      float D=env.a*uDen+(n-.5)*(1.05+.95*uEdge)*smoothstep(0.,.25,env.a);float A=smoothstep(.10+uEdge*.18,.66-uEdge*.16,D);A*=mix(1.,.72,smoothstep(.70,1.,vU.y))*smoothstep(0.,.05,vU.x)*smoothstep(1.,.90,vU.x)*smoothstep(1.,.86,vU.y);A*=mix(1.,smoothstep(.34,.52,vU.y+wr.x*.10),step(.5,uEdge));
      float ridge=smoothstep(.42,.80,b1*.46+b2*.36+b3*.18),h=(.115+max(hot,0.)*uHot)*(.30+1.45*ridge)*(.72+.56*b3);h=min(h-.30*smoothstep(.34,.66,h)*smoothstep(.60,.40,b2*.55+b3*.45),.30+.26*smoothstep(.44,.60,b2*.55+b3*.45));      // glowing puffs break into strokes, no smooth worms in the sky
      vec3 f=mix(sr(18.,22.,42.),sr(44.,24.,36.),smoothstep(.02,.10,h));f=mix(f,sr(84.,30.,32.),smoothstep(.10,.19,h));f=mix(f,sr(136.,42.,32.),smoothstep(.21,.32,h));f=mix(f,sr(196.,62.,36.),smoothstep(.36,.50,h));f=mix(f,sr(238.,96.,48.),smoothstep(.60,.80,h));
      // black smog: puffs roll over the glow. A puff has a dark body, a smoky top and a copper bottom lit by the fire
      vec2 w2=vec2(vn3(vec3(sd*4.+uSeed,al*3.-t*2.6,uTk*.10)),vn3(vec3(sd*4.+7.,al*3.-t*2.6,uTk*.10+uSeed)))-.5;
      float p1=vn(vec2(sd*7.+w2.x*2.6+uSeed,al*3.4+w2.y*1.8-t*3.6)),p2=vn(vec2(sd*17.+w2.y*3.,al*8.-t*8.+w2.x*2.)),pf=p1*.64+p2*.36,up=vn(vec2((sd+.012)*7.+w2.x*2.6+uSeed,(al+.030)*3.4+w2.y*1.8-t*3.6))*.64+p2*.36;
      float K=smoothstep(.48,.62,pf),rim=clamp((pf-up)*5.+.5,0.,1.),lowf=smoothstep(.75,.15,vU.y);
      vec3 s0=mix(sr(9.,11.,22.),sr(30.,27.,44.),smoothstep(.45,.62,rim));s0=mix(s0,sr(38.,36.,56.),smoothstep(.68,.80,rim)*smoothstep(.40,.65,p2));s0=mix(s0,sr(92.,34.,32.),smoothstep(.40,.22,rim)*(.25+.75*lowf));
      f=mix(f,s0,K*(1.-uEdge*.55)*.86);
      c=vec4(f*A,A);
      #endif
      #ifdef FIRE
       // fibres along the flow split the edge into strokes
       vec2 q=vU*vec2(uAsp,1.),dr=normalize(vec2(uD.x,1.)),e=vec2(dr.y,-dr.x);float al=dot(q,dr),sd=dot(q,e);
       float s1=vn(vec2(sd*26.+uSeed,al*4.6-uTf*1.5)),s2=vn(vec2(sd*58.-uSeed,al*9.-uTf*2.6)),st=s1*.62+s2*.38-.5;
       vec4 pr=uVP*vec4(vP,1.);vec2 u=pr.xy/pr.w*.5+.5;u+=vec2(st,-st*.4)*.0035;float h=dot(texture2D(HT,u),uSel);
       // the outline is not tied to the painting: the place where heat is sampled is shifted by small tongues running along the flow. The fire stands firm at the base, the amplitude grows towards the tips
       // the shift is gentle: the slope of lick along the flow stays below 1, otherwise the painting stretches or folds. Fine life of the edge comes from tears and the tg tongues, they stretch nothing
       float ph=al-uTf*uRun,g1=vn3(vec3(sd*5.+uSeed*1.3,ph*.75,uTg*.62+uSeed)),g2=vn(vec2(sd*10.-uSeed*.7,ph*2.6+3.)),g3=vn(vec2(sd*23.+uSeed,ph*6.5)),gr=mix(.18,1.,smoothstep(.05,.55,vU.y));
       float lick=(((g1-.55)*.38+(g2-.5)*.07)*uFv.x+(uFv.z-1.)*.55)*uLick*gr,sway=(vn(vec2(sd*2.2+4.,ph*1.3+uSeed))-.5)*.10*uFv.x*uLick*gr;
       vec2 lu=vU-(dr*lick+e*sway)/vec2(uAsp,1.);vec4 lo=tx(lu,3.),wd=tx(lu,4.7);float er=g2*.52+g3*.34+s1*.14,cut=smoothstep(.29+(uFv.y-1.)*.15,.58+(uFv.y-1.)*.12,er+lo.a*.40+(1.-gr)*.4),tg=smoothstep(.47,.70,er)*wd.a*gr*uLick;
       float pl=max(lo.r,lo.g*1.1)*mix(1.,cut,min(.92*uFv.y,1.)*uLick)+.46*uFv.y*tg*(1.-lo.a*.8),env=smoothstep(.03,.42,max(lo.a,tg*.55)),fl=vn(vec2(uTf*1.7+uSeed,vU.x*3.))*.6+vn(vec2(uTf*4.3,uSeed+vU.x*5.))*.4;
       float ed=smoothstep(0.,.05,vU.x)*smoothstep(1.,.95,vU.x)*smoothstep(1.,.93,vU.y);
       float T=(h*(.30+.70*env)*.62+pow(pl,1.7)*uKeep*.86*(.72+.50*fl))*uFar+st*.26*(.35+h);T*=ed;
       vec3 f=sr(92.,20.,14.);f=mix(f,sr(186.,46.,22.),smoothstep(.215,.245,T));f=mix(f,sr(232.,86.,28.),smoothstep(.31,.345,T));f=mix(f,sr(252.,136.,38.),smoothstep(.45,.485,T));f=mix(f,sr(255.,190.,70.),smoothstep(.61,.645,T));f=mix(f,sr(255.,232.,146.),smoothstep(.79,.83,T));
       float A=smoothstep(.155,.20,T);if(A<.02)discard;c=vec4(f*A,A);      // fire writes depth: blur layer "castle and fire" (post.js)
      #endif
      gl_FragColor=c;}` });
    const o = new THREE.Mesh(m.geometry, mat); o.renderOrder = -1000 - m.c[1]; o.userData.key = key; out.push(o);
    // sky and hills continue mirrored past the edges: the extreme camera turn sees beyond the paintings
    if (key === 'back' || key.startsWith('ridge')) for (const e of [0, 1]) { const s = new THREE.Mesh(wing(m.geometry, e), mat); s.renderOrder = o.renderOrder; out.push(s); }
  }));
  return out;
}
// sparks and ash: elongated flakes, fly from the fire to the upper right
export function embers() {
  const S = [], R = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 420; i++) S.push([R(-8.5, 5.5), R(84, 95), R(2.5, 10), R(3.5, 8), R(.035, .11), R(1.2, 2.6)]);                       // above the castle
  for (const [x, y, z, n, r] of [[4.1, 77.4, -3.6, 60, 1.6], [-3.4, 71, -3.2, 30, .5], [-.9, 71, -3, 16, .3], [6.3, 71, -3, 16, .3], [-2.4, 41.8, -2.6, 24, .25], [-1.5, 42.4, -2.5, 18, .2], [3.6, 38.2, -2.2, 24, .25], [2.1, 32.4, -2.1, 10, .15], [-5.1, 71, .2, 16, .3], [1.6, 73, -1.2, 18, .3], [7.4, 77.6, -2.4, 16, .3]]) for (let i = 0; i < n; i++) S.push([x + R(-r, r), y, z, R(1.6, 4), y > 60 ? R(.022, .06) : R(.010, .026), y > 60 ? R(.5, 1.3) : R(.25, .7)]);
  const n = S.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, -.2, .42, 0, .45, .34, 0, 1, 0, 0, .3, -.4, 0, -.4, -.36, 0], 3)); g.setIndex([0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3]);
  g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(S.flatMap(s => s.slice(0, 4))), 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(S.flatMap(s => [s[4], s[5], Math.random(), Math.random()])), 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: /* glsl */`attribute vec4 a,b;uniform float uTf;varying vec3 vC;varying float vA,vZ;${NOISE}
    void main(){float k=fract(uTf/a.w+b.z),id=floor(uTf/a.w+b.z);float s=h11(id*7.1+b.w*91.);vec3 p=a.xyz+vec3((s-.5)*1.5*b.y,0.,0.);
    float up=k*a.w*b.y;vec3 d=vec3(.62*up+sin(k*9.+b.w*20.)*.16*b.y,0.,up*.85);vec3 v=normalize(vec3(.62*b.y*a.w+cos(k*9.+b.w*20.)*1.44*b.y,0.,a.w*b.y*.85));vec3 e=vec3(-v.z,0.,v.x);
    float z=b.x*(.6+.8*s)*(1.-k*.6);p+=d+v*position.x*z*1.7+e*position.y*z;vA=smoothstep(0.,.08,k)*smoothstep(1.,.6,k)*(.7+.3*sin(uTf*14.+b.w*40.));vC=mix(vec3(1.4,.55,.10),vec3(1.1,.16,.02),min(1.,k*1.5+s*.3));vZ=p.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uClip;varying vec3 vC;varying float vA,vZ;void main(){if(vZ<uClip)discard;gl_FragColor=vec4(vC*1.3,vA);}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
