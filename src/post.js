// Frame: scene -> distortion around the black sphere -> staff on top -> paint stroke -> depth of field -> bloom -> screen (aberration, tone, vignette, grain). Values: settings.js
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { U, NOISE } from './common.js';
import { S, BLUR } from './settings.js';
const VS = `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`, HF = { type: THREE.HalfFloatType };
export function makePost(renderer) {
  const depth = new THREE.DepthTexture(4, 4, THREE.FloatType), A = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: 4, depthTexture: depth }), depthB = new THREE.DepthTexture(4, 4, THREE.FloatType), B = new THREE.WebGLRenderTarget(4, 4, { ...HF, samples: 4, depthTexture: depthB }), C = new THREE.WebGLRenderTarget(4, 4, HF), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0, .55, .78);
  const lens = new THREE.ShaderMaterial({ depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, uniforms: { ...U, t: { value: A.texture }, d: { value: depth }, uL: { value: new THREE.Vector4(.5, .5, .05, 1) }, uZ: { value: .9 }, uK: { value: 1 }, uS: { value: 1 }, uWv: { value: 0 }, uWk: { value: 1 }, uWp: { value: new THREE.Vector3(1, 1, 0) } }, vertexShader: VS,
    fragmentShader: `uniform sampler2D t,d;uniform vec4 uL;uniform float uZ,uTs,uTq,uK,uS,uWk;uniform vec3 uWp;uniform int uWv;varying vec2 vU;${NOISE}
    bool bad(vec4 c){uvec4 b=floatBitsToUint(c)&uvec4(0x7f800000u);return any(equal(b,uvec4(0x7f800000u)));}      // the compiler drops isnan
    vec3 at(vec2 u,vec3 self){u=clamp(u,.001,.999);vec4 k=texture2D(t,u);return texture2D(d,u).r<uZ||bad(k)?self:k.rgb;}
    void main(){float z=texture2D(d,vU).r;gl_FragDepth=z;vec4 c4=texture2D(t,vU);
     // a broken pixel (not a number) takes the colour of its neighbours: bloom used to spread it as a black blot over half the frame
     if(bad(c4)){vec4 s4=vec4(0);float n4=0.;ivec2 I=ivec2(gl_FragCoord.xy);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 k=texelFetch(t,I+ivec2(x,y),0);if(!bad(k)){s4+=k;n4+=1.;}}c4=n4>0.?s4/n4:vec4(0.,0.,0.,1.);}
     vec3 c=c4.rgb;
     vec2 p=(vU-uL.xy)*vec2(uL.w,1.)/uL.z;float r=length(p);                      // r=1 is the sphere edge
     float R0=1.+5.5*uS;if(r<R0&&z>=uZ){float f=1.-smoothstep(1.,R0,r);f*=f;vec2 n=p/max(r,1e-3);float a=atan(p.y,p.x);
      // lens: light bends around the sphere, compression rings run outwards, space is slightly twisted at the edge
      float pull=1.25/max(r,.9)*f+.20*sin(r*4.6-uTs*2.1)*f+.05*sin(r*9.5-uTs*3.3+a*2.)*f;
      float tw=.75*f*f*(1.+.12*sin(uTs*.7))+.05*f*sin(a*3.+uTs*.9);
      vec2 m=n*(r-pull);float cs=cos(tw),sn=sin(tw);m=mat2(cs,sn,-sn,cs)*m;vec2 o=(m-p)*uK*uL.z/vec2(uL.w,1.);
      vec3 q=vec3(at(vU+o*1.06,c).r,at(vU+o,c).g,at(vU+o*.94,c).b);
      // waves. uWv is a sum of kinds: 1 air, 2 mist, 4 dust, 8 plain arcs. uWp: density, size, tint
      float D=uWp.x,Z=uWp.y,tq=uTq;vec3 tn=mix(vec3(1.),vec3(6.2,.62,.12),uWp.z);
      if((uWv&8)!=0){float cr=smoothstep(.86,1.,sin(r*4.6*D-tq*2.1+.5));float br=smoothstep(.42,.62,vn(vec2(a*3.2/Z+floor(r*1.4)*7.+tq*.35,r*2.2-tq)));q+=vec3(.012,.085,.11)*tn*cr*br*f*(1.-smoothstep(.0,.5,1.-r))*1.1*uWk;}
      if((uWv&7)!=0){float lr=log(max(r,1.)),ph=2.1*lr-tq*.22,out1=smoothstep(1.02,1.5,r);vec2 e=vec2(cos(a+ph),sin(a+ph));
       // the crest gathers background light, the trough loses it: the wave shows through the scene itself, not as a drawn line
       if((uWv&1)!=0){float w=sin(r*4.6/Z-tq*2.1+.5+2.4*pn3(vec3(e*1.3,lr*2.)));q*=max(1.+uWk*f*D*(.80*smoothstep(.1,1.,w)-.38*smoothstep(.0,1.,-w))*mix(vec3(1.),vec3(1.25,1.,.7),uWp.z),0.);}
       if((uWv&2)!=0){vec2 wr=vec2(pn3(vec3(e*1.4+3.,lr*2.6-tq*.10)),pn3(vec3(e*1.4+17.,lr*2.6-tq*.10)))-.5;float n1=pn3(vec3((e*1.05+wr*.9)/Z,(lr*3.4-tq*.24+wr.x*1.3)/Z)),dn=(D-1.)*.13,big=smoothstep(.44-dn,.66-dn,pn3(vec3(e*.85+4.,lr*1.7-tq*.12)));
        // stroke: one edge is crisp, the other melts; rare bristle marks inside
        float d1=n1-.52+dn*.5,st=smoothstep(-.012,.030,d1)*exp(-max(d1,0.)*13.),br=.72+.28*pn3(vec3(e*3.,lr*22.-tq*.3));
        q+=(vec3(.020,.120,.145)*st*br+vec3(.006,.036,.050)*smoothstep(.40,.75,n1))*tn*(.12+.88*big)*out1*f*uWk;}
       if((uWv&4)!=0){vec3 g=vec3(0);for(int k=0;k<9;k++){float fk=float(k),rk=1.35+fk*.42*uS,cnt=floor(rk*5.),an=a/6.2831853+.5+tq*.075*pow(rk,-1.3)+fk*.37,cell=floor(fract(an)*cnt);float h=h21(vec2(cell,fk*7.+3.)),h2=h21(vec2(cell+31.,fk*5.));if(h>.5*D)continue;
         float cu=fract(fract(an)*cnt),dx=(cu-.3-.4*h2)/cnt*6.2831853*rk,dy=r-rk-(h2-.5)*.34-.05*sin(tq*.8+h*40.);float sz=(.020+.030*h2)*Z,tail=dx<0.?1.:.10+.10*h2;
         float gl=exp(-(dx*dx*tail+dy*dy)/(sz*sz))+.10*exp(-(dx*dx+dy*dy)/(sz*sz*22.));g+=mix(vec3(.10,.62,.70),vec3(.75,.42,.14),step(.84-.84*uWp.z,h21(vec2(cell,fk))))*gl*smoothstep(0.,.22,cu)*smoothstep(1.,.78,cu)*(.45+.55*sin(tq*(1.1+h2)+h*50.));}q+=max(g,0.)*sqrt(f)*1.7*uWk;}}
      c=mix(c,q,1.);}
     gl_FragColor=vec4(c,c4.a);}` });
  // stroke: a 4-sector Kuwahara window. Keeps edges, gathers small detail into flat patches
  const paint = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: B.texture }, px: { value: new THREE.Vector2() }, uK: { value: .60 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t;uniform vec2 px;uniform float uK;varying vec2 vU;
    void main(){vec3 m[4];vec3 s[4];for(int i=0;i<4;i++){m[i]=vec3(0);s[i]=vec3(0);}vec4 q0=texture2D(t,vU);vec3 c0=q0.rgb;float K=uK*clamp(q0.a,0.,1.);
    for(int y=0;y<=2;y++)for(int x=0;x<=2;x++){vec2 o=vec2(x,y);vec3 c;c=min(texture2D(t,vU+px*o).rgb,2.);m[0]+=c;s[0]+=c*c;c=min(texture2D(t,vU+px*vec2(-o.x,o.y)).rgb,2.);m[1]+=c;s[1]+=c*c;c=min(texture2D(t,vU+px*vec2(o.x,-o.y)).rgb,2.);m[2]+=c;s[2]+=c*c;c=min(texture2D(t,vU-px*o).rgb,2.);m[3]+=c;s[3]+=c*c;}
    vec3 a=vec3(0);float w=0.;for(int i=0;i<4;i++){m[i]/=9.;vec3 v=abs(s[i]/9.-m[i]*m[i]);float l=dot(m[i],vec3(.3,.59,.11))+.02;float k=1./(1e-4+pow(dot(v,vec3(1.))/(l*l),2.)*60.);a+=m[i]*k;w+=k;}a/=w;gl_FragColor=vec4(mix(c0,a,K),1.);}` });
  // butterfly glow: the wings are marked with alpha .2, take only them and blur with a Gaussian in two radii. A wing covered by the hand does not glow
  const E = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false })), pick = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: B.texture }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `uniform sampler2D t;uniform vec2 px;varying vec2 vU;void main(){vec3 s=vec3(0);for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec4 c=texture2D(t,vU+px*(vec2(x,y)-1.5));s+=min(c.rgb,1.2)*(1.-smoothstep(.02,.08,abs(c.a-.2)))*step(c.r*1.15+.12,c.b);}gl_FragColor=vec4(s/16.,1.);}` });
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, sg: { value: 2 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t;uniform vec2 d;uniform float sg;varying vec2 vU;void main(){vec3 s=vec3(0);float w=0.;for(int i=-24;i<=24;i++){float x=float(i)*sg*.125,k=exp(-x*x/(2.*sg*sg));s+=texture2D(t,vU+d*x).rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}` });
  const qK = new FullScreenQuad(pick), qB = new FullScreenQuad(blur), soft = (src, tmp, dst, s) => { const w = E[0].width, h = E[0].height, u = blur.uniforms; u.sg.value = Math.max(.6, s * h); u.t.value = src.texture; u.d.value.set(1 / w, 0); renderer.setRenderTarget(tmp); qB.render(renderer); u.t.value = tmp.texture; u.d.value.set(0, 1 / h); renderer.setRenderTarget(dst); qB.render(renderer); };
  const F = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false });
  // blur by layers. Pass K: from depth and the paint mark each pixel gets its layer and strength
  const K = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), D = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), BL = new Array(10).fill(0);
  const lay = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { dz: { value: depthB }, t: { value: B.texture }, uIV: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2(.3, 900) }, uB: { value: BL } }, vertexShader: VS, fragmentShader: `uniform sampler2D dz,t;uniform mat4 uIV;uniform vec2 uNF;uniform float uB[10];varying vec2 vU;
    float gz(float y){return y<4.3?mix(.02,-.30,clamp((y-1.)/3.3,0.,1.)):y<13.5?mix(-.30,-1.30,(y-4.3)/9.2):y<51.?mix(-1.30,-2.80,(y-13.5)/37.5):-2.80;}      // ground at depth y
    void main(){float d=texture2D(dz,vU).r,z=uNF.x*uNF.y/(uNF.y-(uNF.y-uNF.x)*d);vec4 q=uIV*vec4(vec3(vU,d)*2.-1.,1.),c=texture2D(t,vU);vec3 p=q.xyz/q.w;int k=9;float b;
     if(d>=.99999)k=9;else if(c.a<.10)k=2;else if(abs(c.a-.2)<.04&&c.b>c.r*1.15+.12)k=4;
     else if(p.y>-.30&&p.y<.16&&p.x>-1.&&p.x<-.24&&p.z>.10)k=3;
     else if(p.y>96.&&p.y<107.&&p.z>-3.&&abs(p.x)<16.||p.y>69.5&&p.y<84.5&&p.x>-12.5&&p.x<11.&&p.z>-2.5||p.y>84.&&p.y<98.&&abs(p.x)<11.&&p.z>.5)k=8;
     else k=p.y<-1.06?0:p.y<-.34?1:7;b=uB[k];
     if(k==7){float g=p.z-gz(p.y);float ground=mix(uB[5],uB[6],smoothstep(4.,9.,p.y));float tree=smoothstep(.30,.55,g)*smoothstep(1.0,1.8,p.y);b=mix(ground,uB[7],tree);b=mix(uB[1],b,smoothstep(-.34,-.10,p.y));if(tree<.5)k=p.y<6.5?5:6;}
     gl_FragColor=vec4(b,min(z,1000.),float(k),1.);}` });
  // N: how far a near blurred object spills over its neighbours (one eighth size). M: the frame with blur applied, bloom goes on top
  const N = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false }), M = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: false });
  const near = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tK: { value: K.texture }, uA: { value: 1 }, uTop: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D tK;uniform float uA,uTop;varying vec2 vU;void main(){vec2 o=vec2(0.,1000.);for(int y=-6;y<=6;y++)for(int x=-6;x<=6;x++){vec2 e=vec2(x,y)/6.*uTop;vec4 k=texture2D(tK,vU+e*vec2(1./uA,1.)*.0085);if(k.r>.02&&k.r*1.15>=length(e)&&k.g<o.y)o=k.rg;}gl_FragColor=vec4(o,0.,1.);}` });
  const mixer = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: C.texture }, tD: { value: D.texture }, tK: { value: K.texture } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,tD,tK;varying vec2 vU;void main(){vec4 b=texture2D(tD,vU);gl_FragColor=vec4(mix(max(texture2D(t,vU).rgb,0.),b.rgb,smoothstep(.02,.14,max(texture2D(tK,vU).r,b.a))),1.);}` });
  // the blur itself: half size, 56 samples in a spiral. A sharp object does not smear onto the background, a blurred near one lies over a sharp far one
  const dof = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: C.texture }, tN: { value: N.texture }, tK: { value: K.texture }, uF: { value: new THREE.Vector3(1, .0085, 1) } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,tK,tN;uniform vec3 uF;varying vec2 vU;
    // each pixel has its own radius: the strength of its layer or of a more blurred near neighbour, so the layers do not affect each other. uF: 1, radius at strength 1, frame size
    void main(){vec4 k0=texture2D(tK,vU);float c0=k0.r,Rl=c0;vec4 n0=texture2D(tN,vU);if(n0.g<k0.g*.97)Rl=max(Rl,n0.r);
    vec3 col=min(texture2D(t,vU).rgb,3.);float tot=1.,nr=0.;if(Rl>.01)for(int i=0;i<56;i++){float r=sqrt((float(i)+.5)/56.)*Rl,a=float(i)*2.3999632;vec2 u=vU+vec2(cos(a)/uF.z,sin(a))*r*uF.y;vec4 k=texture2D(tK,u);float c=k.r;if(k.g>k0.g)c=min(c,c0*1.5);float m=smoothstep(r-.12*Rl,r+.05*Rl,c);col+=mix(col/tot,min(texture2D(t,u).rgb,3.),m);tot+=1.;nr+=m*step(k.g,k0.g*.97)*step(c0+.02,c);}
    gl_FragColor=vec4(col/tot,max(c0,min(1.,nr/56.*2.2)*Rl));}` });
  const TM = { soft: 0, none: 1, reinhard: 2, cineon: 3, aces: 4, agx: 5, neutral: 6 };
  const out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, tK: { value: K.texture }, t: { value: C.texture }, g1: { value: E[2].texture }, g2: { value: F.texture }, toneMappingExposure: { value: 1 }, uTM: { value: 0 }, uTMk: { value: 1 }, uCk: { value: 1 }, uP: { value: new THREE.Vector4() }, uV: { value: new THREE.Vector4() }, uG: { value: new THREE.Vector4() } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,tK,g1,g2;uniform float uT;uniform int uTM;uniform float uTMk,uCk;uniform vec4 uP,uV,uG;varying vec2 vU;${NOISE}
    ${THREE.ShaderChunk.tonemapping_pars_fragment}
    // uP: exposure, contrast, saturation, warmth. uV: vignette strength, start, softness, aberration. uG: butterfly glow, grain, show layers.
    vec3 src(vec2 u){vec3 c=max(texture2D(t,u).rgb,0.);vec3 g=texture2D(g1,u).rgb*vec3(.05,.38,.43)+texture2D(g2,u).rgb*vec3(.03,.36,.42);return c+g*uG.x*(1.-.75*smoothstep(.25,.9,c.b));}
    // each variant is first scaled so that middle grey stays in place: the character changes, not the brightness of the frame
    vec3 tm(vec3 c){if(uTM==0)return mix(c,1.-exp(-c*1.6),smoothstep(.85,2.,max(c.r,max(c.g,c.b))));if(uTM==1)return c;if(uTM==2)return ReinhardToneMapping(c*TM_R);if(uTM==3)return CineonToneMapping(c*TM_C);if(uTM==4)return ACESFilmicToneMapping(c*TM_A);if(uTM==5)return AgXToneMapping(c*TM_X);return NeutralToneMapping(c*TM_N);}
    void main(){vec2 q=vU-.5;vec3 c=src(vU);if(uV.w>0.){vec2 o=q*dot(q,q)*2.*uV.w*.01;c.r=src(vU+o).r;c.b=src(vU-o).b;}
     vec3 c0=c;c*=uP.x*vec3(1.+.14*uP.w,1.,1.-.18*uP.w);c=max(mix(c,tm(c),uTMk),0.);if(uP.y!=1.)c=pow(c/.18,vec3(uP.y))*.18;c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uP.z),0.);c=mix(c0,c,uCk);      // uCk: overall share of the "Tone and colour" section
     c*=1.-uV.x*smoothstep(uV.y,uV.y+uV.z,length(q*vec2(1.1,1.)));c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
     if(uG.y>0.){float l=dot(c,vec3(.3,.59,.11)),n=h21(floor(gl_FragCoord.xy/1.5)+floor(fract(uT)*24.)*17.)+h21(gl_FragCoord.xy+floor(fract(uT)*24.)*31.)-1.;c+=n*uG.y*.10*(1.-.6*l);}
     if(uG.z>.5){float k=floor(texture2D(tK,vU).b+.5);vec3 L=k<.5?vec3(.1,.4,1.):k<1.5?vec3(.6,.5,.2):k<2.5?vec3(1.,.3,.7):k<3.5?vec3(1.,.8,.1):k<4.5?vec3(.2,1.,1.):k<5.5?vec3(.4,1.,.3):k<6.5?vec3(.75,1.,.65):k<7.5?vec3(.05,.55,.25):k<8.5?vec3(1.,.4,.1):vec3(.5,.35,.9);c=mix(vec3(dot(c,vec3(.3,.59,.11))),L,.55);}
     c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.;gl_FragColor=vec4(c,1.);}`.replace(/TM_([RCAXN])/g, (_, k) => ({ R: '1.2195', C: '.8075', A: '.8772', X: '.8085', N: '1.2222' })[k]) });
  const qL = new FullScreenQuad(lens), qP = new FullScreenQuad(paint), qO = new FullScreenQuad(out), qD = new FullScreenQuad(dof), qKy = new FullScreenQuad(lay), qN = new FullScreenQuad(near), qM = new FullScreenQuad(mixer), show = { layers: false };
  return { bloom, lens, paint, out, dof, lay, show,
    size(w, h) { for (const r of [A, B, C, K, M]) r.setSize(w, h); N.setSize(Math.max(2, w >> 3), Math.max(2, h >> 3)); bloom.setSize(w, h); D.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); for (const r of [...E, F]) r.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); pick.uniforms.px.value.set(1 / w, 1 / h); paint.uniforms.px.value.set(1 / w, 1 / h); lens.uniforms.uL.value.w = w / h; },
    draw(scene, camera, core, R) {
      const u = out.uniforms, top = Math.max(...BLUR.map((k, i) => (BL[i] = S[k] * S.dof))), D_ = top > .01, KL = D_ || show.layers; lens.uniforms.uK.value = S.lens; lens.uniforms.uS.value = S.lensSize; lens.uniforms.uWv.value = { mist: 3, dust: 5, mix: 7, air: 1, arcs: 8, off: 0 }[S.waves] ?? 3; lens.uniforms.uWp.value.set(S.wavesD, S.wavesS, S.wavesC); lens.uniforms.uWk.value = S.wavesK; paint.uniforms.uK.value = S.paint; bloom.strength = S.bloom; bloom.radius = S.bloomR; bloom.threshold = S.bloomT; u.t.value = (D_ ? M : C).texture; const on = S.color !== 'off', gk = on ? S.gradeK : 0;      // section off = both intensities 0: the scene colour as is
      u.uTM.value = TM[S.tone] ?? 0; u.uTMk.value = on ? S.toneK : 0; u.uCk.value = on ? S.colorK : 0; u.uP.value.set(2 ** (S.ev * gk), Math.max(.1, 1 + (S.contrast - 1) * gk), Math.max(0, 1 + (S.sat - 1) * gk), S.warm * gk); u.uV.value.set(S.vig, S.vigR, S.vigS, S.ca); u.uG.value.set(S.glow, S.grain, show.layers ? 1 : 0, 0); if (KL) { lay.uniforms.uIV.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); lay.uniforms.uNF.value.set(camera.near, camera.far); dof.uniforms.uF.value.z = camera.aspect; near.uniforms.uA.value = camera.aspect; near.uniforms.uTop.value = top; }
      const p = core.clone().project(camera), e = core.clone().add(new THREE.Vector3(0, R, 0).applyQuaternion(camera.quaternion)).project(camera); lens.uniforms.uL.value.set(p.x * .5 + .5, p.y * .5 + .5, Math.hypot((e.x - p.x) * camera.aspect, e.y - p.y) * .5, camera.aspect); const v = core.clone().applyMatrix4(camera.matrixWorldInverse); v.z += R * 1.6; lens.uniforms.uZ.value = v.applyMatrix4(camera.projectionMatrix).z * .5 + .5;
      camera.layers.set(0); renderer.setRenderTarget(A); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(B); renderer.clear(); qL.render(renderer); camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0);
      renderer.setRenderTarget(E[0]); qK.render(renderer); soft(E[0], E[1], E[2], .0022); soft(E[2], E[1], F, .0058); renderer.setRenderTarget(C); qP.render(renderer); if (KL) { renderer.setRenderTarget(K); qKy.render(renderer); } if (D_) { renderer.setRenderTarget(N); qN.render(renderer); renderer.setRenderTarget(D); qD.render(renderer); renderer.setRenderTarget(M); qM.render(renderer); } if (bloom.strength > 0) bloom.render(renderer, null, D_ ? M : C, 0, false); renderer.setRenderTarget(null); qO.render(renderer);
    } };
}
