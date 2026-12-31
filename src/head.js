// Head: the paint already holds the light, so the shader does not light it. The neck bends between bones 1-3, the eyes follow the butterfly, the lids close with a second shape
import * as THREE from 'three';
import { U, bin } from './common.js';
import { V } from './baked.js';
export async function makeHead(hero, tex) {
  const { nv, ni, stride } = hero.head, shut = new URLSearchParams(location.search).get('mouth') !== 'open', buf = await bin((shut ? 'data/head3_closed.bin' : 'data/head3.bin') + V), ib = new THREE.InterleavedBuffer(new Float32Array(buf, 0, nv * stride), stride), g = new THREE.BufferGeometry();
  [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6], ['col', 3, 8], ['kind', 1, 11], ['pb', 3, 12], ['nb', 3, 15], ['bn', 4, 18]].forEach(([n, k, o]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, k, o))); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, nv * stride * 4, ni), 1));
  const [ts, te] = await Promise.all([shut ? 'head3_skin_closed.webp' : 'head3_skin.webp', 'head3_eye.webp'].map(n => tex(`data/${n}${V}`)));
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uB: hero.uni.uB, uBlink: hero.uni.uBlink, tS: { value: ts }, tE: { value: te } },
    vertexShader: /* glsl */`attribute vec3 col,pb,nb;attribute float kind;attribute vec4 bn;uniform mat4 uB[15];uniform float uBlink;varying vec2 vU;varying vec3 vN,vP,vC;varying float vK;
      void main(){vU=uv;vC=col;vK=kind;mat4 S=bn.w>11.5?uB[12]:bn.w>10.5?uB[11]:uB[1]*bn.x+uB[2]*bn.y+uB[3]*bn.z;vec4 q=modelMatrix*S*vec4(mix(position,pb,uBlink),1.);vP=q.xyz;vN=mat3(S)*mix(normal,nb,uBlink);gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: /* glsl */`uniform sampler2D tS,tE;uniform vec3 uCam;uniform float uClip;varying vec2 vU;varying vec3 vN,vP,vC;varying float vK;
      float hh(float x){return fract(sin(x*91.7+3.1)*4375.85);}float n1(float x){float i=floor(x),f=x-i;return mix(hh(i),hh(i+1.),f*f*(3.-2.*f));}
      // eyebrow: hairs along the growth, they stick up near the nose and tear the edge. vU: x from nose to temple, y from bottom to top
      vec3 brow(vec2 u){float in_=1.-smoothstep(.03,.34,u.x),q=u.y*7.-u.x*mix(30.,17.,in_)+3.*u.x*u.x,h=n1(q*1.3+4.),k=n1(q*3.1+9.),e=n1(u.x*70.-u.y*6.);
       if(u.x<.022*n1(u.y*4.+2.)||u.y>1.-.09*in_*e)discard;
       vec3 c=mix(vec3(.0125,.0120,.0200),vec3(.0540,.0460,.0550),smoothstep(.60,.95,h)*(.18+.30*in_));return mix(c,vec3(.0060,.0062,.0115),smoothstep(.55,.9,k)*.6);}
      void main(){if(vP.z<uClip)discard;vec3 c;if(vK<.5){c=texture2D(tS,vU).rgb;
        // the right edge of the cheek and jaw catches cold light: a thin painted rim. vC.r holds where it is allowed; it fades at the side and from below, where it used to break into pieces
        vec3 n=normalize(vN),e=normalize(uCam-vP);if(dot(n,e)<0.)n=-n;c=mix(c,vec3(.34,.66,.66),smoothstep(.60,.80,1.-dot(n,e))*vC.r*.60*smoothstep(.86,.97,dot(normalize(uCam-vec3(.04,-.24,.75)),vec3(0.,-.9914,.1305))));c*=mix(vec3(1.),vec3(.40,.29,.33),vC.g);}      // vC.g - soft shadow on the neck
       else{vec3 n=normalize(vN),e=normalize(uCam-vP);if(dot(n,e)<0.)n=-n;c=vK<1.5?texture2D(tE,vU).rgb:vK>2.5?brow(vU):vC;float k=dot(n,normalize(vec3(-.25,-.90,.15)))*.5+.5;vec3 l=mix(vec3(.44,.42,.50),vec3(1.,.965,.94),smoothstep(.30,.95,k))*mix(vec3(.70,.66,.68),vec3(1.),smoothstep(.905,.845,vP.z));if(vK<1.5)l=mix(l,vec3(.85),.5);c*=l;}
       gl_FragColor=vec4(c,0.);}` });
  const o = new THREE.Mesh(g, mat); o.frustumCulled = false; return o;
}
