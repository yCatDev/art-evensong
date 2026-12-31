// Water. Everything is computed every frame: a mirrored shot of the scene from below the water + painted highlights from live sources
import * as THREE from 'three';
import { U, NOISE } from './common.js';
const hex = h => new THREE.Color(h), NS = 14;
export const WATER = -.516;
export function makeWater(cam, R) {
  // sources: position, half width | height, sparseness, size, near shore | colour, strength | core, range | glow
  const S = [], fire = (x, w, gap, size, shore, col = '#ee6229', core = '#ff9a48') => S.push({ p: new THREE.Vector3((x - 512) / 2858.7 * 88.2, 80, 3.04), w, tall: .8, gap, size, shore, col, core, f: S.length });
  const P = new THREE.Vector3(-67.02, 500, 39.74); S.push({ p: P, w: .064, tall: .8, gap: 3.7, size: 1.05, shore: 1, col: '#8fa3bb', core: '#cdd8e4' });
  fire(318, .027, 2.5, 1.05, 1); fire(872, .025, 2.3, 1.1, 1); fire(965, .012, 2.8, .9, 1); fire(755, .012, 1.9, .7, 1, '#c44d28', '#ee6a2e');
  for (const [x, w, g] of [[300, .034, 2.3], [371, .02, 2.1], [430, .027, 2.15], [638, .03, 2.4], [696, .032, 2.3]]) fire(x, w * .8, g * 1.7, 1., 2, '#c9511f', '#f08a3c');     // 2: field puddles only
  for (const i of [0, 10, 4, 5]) S.push({ bf: i, p: new THREE.Vector3(), w: i === 0 ? .029 : i === 10 ? .011 : .010, tall: i === 0 ? 3.4 : 3.6, gap: i === 0 ? 1.05 : i === 10 ? 2.2 : 4.6, size: i === 0 ? 1.08 : .8, shore: 0, col: '#2ba3b8', core: '#8fe9ee', reach: i === 10 ? 2.2 : 1e4, glow: i === 0 ? .012 : i === 10 ? .07 : 0, gx: i === 0 ? .36 : .25, gy: i === 0 ? 2.7 : .4 });
  const v4 = f => S.map(s => new THREE.Vector4(...f(s))), A = v4(s => [s.p.x, s.p.y, s.p.z, s.w]), B = v4(s => [s.tall, s.gap, s.size, s.shore]), C = v4(s => [...hex(s.col).toArray(), 1]), D = v4(s => [...hex(s.core).toArray(), s.reach || 1e4]), E = v4(s => [s.glow || 0, s.gx || .2, s.gy || .2, 0]);
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), far = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), mcam = new THREE.PerspectiveCamera(), MV = new THREE.Matrix4(), FV = new THREE.Matrix4();
  const ring = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
  const uni = { ...U, uA: { value: A }, uB: { value: B }, uC: { value: C }, uD: { value: D }, uE: { value: E }, tM: { value: mirror.texture }, tF: { value: far.texture }, uMV: { value: MV }, uFV: { value: FV }, uRing: { value: ring }, uGap: { value: .42 } };
  const mat = field => new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { NS, ...(field ? { FIELD: 1 } : {}) }, uniforms: uni, vertexShader: `varying vec3 vP;void main(){vec4 q=modelMatrix*vec4(position,1.);vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: /* glsl */`uniform float uTr,uClip,uGap;uniform vec3 uCam;uniform vec4 uA[NS],uB[NS],uC[NS],uD[NS],uE[NS],uRing[4];uniform sampler2D tM,tF;uniform mat4 uMV,uFV;varying vec3 vP;${NOISE}
    #define PI2 6.2831853
    float tri(float v){return abs(fract(v*.5+.5)*2.-1.);}
    void vor(vec3 x,float jit,out vec3 c,out vec3 r){vec3 i=floor(x),f=x-i;float m=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int d=-1;d<=1;d++){vec3 g=vec3(a,b,d),o=h33(i+g+17.)*jit+(1.-jit)*.5;vec3 q=g+o-f;float l=dot(q,q);if(l<m){m=l;c=i+g+o;r=h33(i+g+51.);}}}
    // ripples from the boots: only the water slope, no lines. uRing: position, age, strength. The ring runs outwards, fades and tears a little
    // the ring is built from chopped flakes, like the rest of the water: crest/trough bands, each cut by angle, a flake has sharp ends and one slope. Output: slope and height (+ crest, - trough)
    vec3 rip(vec2 p){vec3 s=vec3(0);for(int i=0;i<4;i++){float A=uRing[i].w,g=uRing[i].z;if(A<=.002||g<0.)continue;vec2 d=(p-uRing[i].xy)*vec2(1.,1.15);float r=length(d);float R=.035+.21*g-.012*g*g,w=.075+.045*g;if(abs((r-R)/w+.5)>2.8)continue;
      float k=(66.-8.*min(g,4.))/3.14159,an=atan(d.y,d.x),fi=float(i),zig=(tri(an*2.2282+fi)-.5)*.34+(tri(an*5.0930+fi*.7)-.5)*.22,ph=(r-R)*k+zig,b=floor(ph),fb=ph-b-.5,rc=max(R+(b+.5)/k,.02),x=(rc-R)/w;
      float n=7.+floor(h21(vec2(b+11.,fi*3.))*3.),a1=an/6.2831853*n+h21(vec2(b+40.,fi))*n,id=mod(floor(a1),n),la=fract(a1),h=h21(vec2(id+b*17.,fi*13.+b+60.)),env=exp(-(x+.45)*(x+.45)*1.1)*smoothstep(0.,.25,g);
      float skew=.30+.40*h,tp=la<skew?la/skew:(1.-la)/(1.-skew),sz=clamp(env*1.5,0.,1.)*(.55+.75*h)*step(.22,h);float on=smoothstep(-.05,.05,.50*pow(tp,.95)*sz*(.80+.45*tri(la*3.7+h*9.))-abs(fb+(tri(la*2.3+h*5.)-.5)*.16*tp)-.035);if(on<=0.)continue;
      float ac=(floor(a1)+.5-h21(vec2(b+40.,fi))*n)/n*6.2831853,sg=mod(b,2.)<.5?1.:-1.,m=on*sg*A*(.7+.5*h)*exp(-g*.62)/(1.+1.4*rc);s+=vec3(cos(ac)*m,sin(ac)*m,m);}return s;}
    void main(){if(uClip>-1e3)discard;float T=uTr;vec3 P=vP,V=normalize(uCam-P);
    #ifdef FIELD
     float SC=1./max(1.,(P.y+7.55)*.10);const float BANK=1e4;
    #else
     float SC=1.;const float BANK=-.34;
    #endif
     float sx0=P.x*SC,sy0=P.y*SC;
     float w0=vn(vec2(sx0*3.,sy0*9.+T*.25));const float cx=8.5,cy=42.;vec3 c,rr;vor(vec3(sx0*cx+T*.22,sy0*cy+w0*1.6,T*.55),1.,c,rr);float ux=(c.x-T*.22)/cx,uy=c.y/cy,rnd=rr.x;
     vec2 s=vec2(0);
     s+=(vec2(pn3(vec3(ux*1.6+T*.10,uy*7.-T*.35,T*.22)),pn3(vec3(ux*1.6+T*.10+31.,uy*7.-T*.35,T*.22)))-.5)*vec2(.20,.32);
     s+=(vec2(pn3(vec3(ux*4.6-T*.22+7.3,uy*20.-T*.6,T*.40)),pn3(vec3(ux*4.6-T*.22+47.,uy*20.-T*.6,T*.40)))-.5)*vec2(.24,.40);
     s+=(vec2(pn3(vec3(ux*9.+T*.3+14.6,uy*38.-T*.5,T*.70)),pn3(vec3(ux*9.+T*.3+66.,uy*38.-T*.5,T*.70)))-.5)*vec2(.20,.24);float lev=s.y;
    #ifndef FIELD
     vec3 rp=rip(P.xy);s+=rp.xy;lev+=rp.y*.30+rp.x*.12+rp.z*.34;
    #endif
     float fres=pow(1.-abs(V.z),5.);float st=clamp(.5+lev*2.2+(rnd-.5)*.35,0.,1.);st=floor(st*4.999)/4.;vec3 base=vec3(.0030,.0122,.0290),farc=vec3(.0135,.0450,.0930);
     vec3 body=base*(st<.13?.22:st<.38?.5:st<.6?.9:1.);body=mix(body,farc,clamp(smoothstep(.55,1.,st)*(.25+fres*2.),0.,1.));vec3 col=body;
     for(int i=0;i<NS;i++){if(uE[i].x<=0.)continue;vec2 d=(vec2(ux,uy)/SC-uA[i].xy)/uE[i].yz;float v=1.-length(d);v=clamp(v+((rnd-.5)*.30+lev*.8)*smoothstep(-.05,.2,v),0.,1.);v=ceil(v*5.)/5.;col+=uC[i].rgb*v*v*uE[i].x*uC[i].w;}
     // live reflection: a flake takes one mirror colour, the stroke edge is sharp
     vec3 N=normalize(vec3(-s.x*.30,-s.y*.36,1.)),N0=normalize(vec3(-s.x*.10,-s.y*.12,1.));vec3 rc;
    #ifdef FIELD
     vec3 Rv=reflect(-V,normalize(vec3(-s.x*.5,-s.y*.10,1.)));vec3 Q=P+Rv*((79.-P.y)/max(Rv.y,.05));vec4 q=uFV*vec4(Q,1.);vec2 u=q.xy/q.w*.5+.5;rc=texture2D(tF,clamp(u,.002,.998)).rgb;float yy=P.y*SC*SC*2.6;float st1=pn3(vec3(P.x*SC*1.3+T*.05,yy*7.,T*.16)),st2=pn3(vec3(P.x*SC*3.1-T*.08,yy*17.,T*.22+5.));float str=smoothstep(.50,.56,st1*.6+st2*.4);float k=clamp(.10+fres*1.1,0.,.85)*mix(.16,1.05,str);
    #else
     vec4 q=uMV*vec4(P,1.);vec2 u=q.xy/q.w*.5+.5;float dd=length(uCam-P);vec2 o=vec2(N.x,N.y)*vec2(.55,1.25)*min(1.,smoothstep(-.34,-.9,P.y)*.7+.3);rc=texture2D(tM,clamp(u+o*.35,.002,.998)).rgb;rc*=min(1.,.105/max(max(rc.r,max(rc.g,rc.b)),.001));float near=smoothstep(BANK-1.9,BANK-.9,P.y);float k=min((.06+2.2*fres)*(1.+2.6*near),.62);
    #endif
     col=col*(1.-k*.55)+rc*k;
    #ifndef FIELD
     // two tone steps: the crest catches the sky and the mirror, the trough goes into shadow
     float hz=abs(rp.z);vec3 up=farc*1.05+rc*.40,up2=farc*1.75+rc*.65;col=rp.z>0.?mix(mix(col,up,smoothstep(.07,.10,hz)*.85),up2,smoothstep(.27,.30,hz)*.9):mix(mix(col,col*.60,smoothstep(.07,.10,hz)),base*.45,smoothstep(.26,.29,hz)*.8);
    #endif
     // painted highlights: cell -> centre -> reflected ray -> source strength -> broken flake
     for(int L=0;L<2;L++){float big=float(L),kx=L==0?13.:5.6,ky=L==0?24.:9.2,pw_=L==0?.62:.66,ph_=L==0?.50:.46,dens=L==0?2.1:1.;
      vec3 vp=vec3(sx0*kx+T*.03*kx,sy0*ky-T*.015*ky,T*.30+3.7*big+.5),c0,r;vor(vp,.85,c0,r);vec3 l=vp-c0;vec3 Pc=vec3((c0.x-T*.03*kx)/kx/SC,(c0.y+T*.015*ky)/ky/SC,P.z);
      vec2 w1=vec2(pn3(vec3(c0.x*.55,c0.y*.6,2.+big+T*.4)),pn3(vec3(c0.x*.55+37.,c0.y*.6,2.+big+T*.4)));vec2 g=(w1-.5)*vec2(.16,.30);
      #ifndef FIELD
      g+=rip(Pc.xy).xy*vec2(.34,.50);
      #endif
     vec3 Nc=normalize(vec3(-g,1.)),Vc=normalize(uCam-Pc),Rc=reflect(-Vc,Nc);float Rh=max(length(Rc.xy),.02);
      float rowk=(L==0?2.2:3.2)+r.y*1.6,row=l.y*rowk+r.x*9.,zig=(tri(row)-.5)*(.16+r.z*.34),lg=vn(vec2(row*.9,r.x*50.));float spike=pow(tri(row*1.7+.3),1.6)*.85+lg*.75;spike=clamp(spike+(tri(row*2.3+step(0.,l.x)*.8)-.5)*.5,0.,1.);float ax=abs(l.x+zig+l.y*(r.x-.5)*.5);
      for(int i=0;i<NS;i++){float sh=uB[i].w;
      #ifndef FIELD
       if(sh>1.5)continue;
      #else
       if(sh>.5&&sh<1.5)continue;
      #endif
       float pw=uC[i].w;if(pw<=.01)continue;vec3 D=uA[i].xyz-Pc;float dh=max(length(D.xy),.001);vec2 hd=D.xy/dh;if(dot(Rc.xy,hd)<=0.)continue;float az=(Rc.x*hd.y-Rc.y*hd.x)/Rh,el=Rc.z/Rh-D.z/dh;float a=az*dh/(dh+3.)/uA[i].w,e=el/uB[i].x;float f=1.-sqrt(a*a+e*e)-dh/uD[i].w;
      #ifndef FIELD
       f*=1.-sh*(1.-smoothstep(BANK-.32,BANK-.50,Pc.y)*1.);
      #endif
       float hit=f-h21(r.xy*91.7+r.z*13.)*uB[i].y*uGap*dens;if(hit<.001)continue;float sz=sqrt(clamp(hit*2.6,0.,1.))*uB[i].z*(.72+r.y*.5);float lv=1.-ax/max(sz*spike*pw_,.001)-pow(abs(l.y)/max(sz*ph_,.001),2.);float aw=max(fwidth(lv)*.6,.02);aw=min(aw,.25);float on=min(pw,1.);
       col=mix(col,mix(uC[i].rgb*vec3(.45,.75,1.),body,.62),smoothstep(.02-aw,.02+aw,lv)*on);col=mix(col,uC[i].rgb*pw,smoothstep(.16-aw,.16+aw,lv)*on);col=mix(col,uD[i].rgb*pw*1.15,smoothstep(.70-aw,.70+aw,lv)*on);}
     }
     gl_FragColor=vec4(col,1.);}` });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(28, 9.8).translate(0, -4.1, WATER), mat(false)); river.renderOrder = 1;
  const size = (w, h) => { mirror.setSize(Math.max(2, w * .75 | 0), Math.max(2, h * .75 | 0)); far.setSize(Math.max(2, w * .5 | 0), Math.max(2, h * .5 | 0)); };
  function update(renderer, scene, camera, t, farOnly) {
    S.forEach((s, i) => { if (s.bf != null) { const b = U.uBf.value[s.bf]; A[i].set(b.x + (s.bf === 10 ? .035 : 0), b.y + (s.bf === 10 ? .37 : 0), b.z, s.w); const low = b.z - WATER; C[i].w = s.bf === 0 ? .85 : .6 * Math.min(1, Math.max(0, (1.6 - Math.abs(b.y + .9)) * 1.4)) * Math.max(0, 1 - low * .7); E[i].x = (s.glow || 0) * (s.bf === 0 ? 1 : Math.max(0, 1 - low * 2.2)); } else if (i) C[i].w = 1 + .16 * Math.sin(t * 5.1 + i * 2.3) + .12 * Math.sin(t * 9.7 + i); });
    // mirror camera: position and gaze are reflected in the water plane
    const p = camera.getWorldPosition(new THREE.Vector3()), d = camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); mcam.position.set(p.x, p.y, 2 * WATER - p.z); d.z *= -1; up.z *= -1; mcam.up.copy(up); mcam.lookAt(mcam.position.clone().add(d)); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); MV.multiplyMatrices(mcam.projectionMatrix, mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert()); FV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    river.visible = false; U.uClip.value = WATER - .002; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mcam); U.uClip.value = -1e4;
    const L = camera.layers.mask; camera.layers.set(farOnly); renderer.setRenderTarget(far); renderer.clear(); renderer.render(scene, camera); camera.layers.mask = L; river.visible = true; renderer.setRenderTarget(null);
  }
  // the boot enters and leaves the water at a known swing phase (joints 7 and 9 in hero.js, .92 rad/s), so a still always shows the same ring
  const PH = [[0, -1.17, .125, -.664, 1], [0, 1.48, .131, -.668, .45], [2.1, -1.22, -.070, -.660, 1], [2.1, 1.55, -.065, -.673, .45]], TAU = Math.PI * 2;
  const steps = (t, k) => PH.forEach(([off, at, x, y, a], i) => { const age = (((t * .92 - off - at) % TAU + TAU) % TAU) / .92; ring[i].set(x, y, age, t - age < 2 ? 0 : a * k); });
  return { uni, river, ring, steps, puddle: mat(true), update, size, mirror, far };
}
