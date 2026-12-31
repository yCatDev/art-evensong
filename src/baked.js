// Baked parts: the map holds the painted Cycles light, the shader adds wind, fire flicker and the live light of the butterflies
import * as THREE from 'three';
import { U, NOISE, WIND, LIGHTS, METAL, bin } from './common.js';
export function bakedMat(map, { flick = .15, two = 0, bf = 1, brush = 1, rig = null, win = 0, haze = 0, vcol = 0 } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, map: { value: map }, uFlick: { value: flick }, uTwo: { value: two }, uBfK: { value: bf }, uBrush: { value: brush }, ...(rig ? rig.uni : {}) }, defines: { ...(rig ? { RIG: 1 } : {}), ...(win ? { WIN: 1 } : {}), ...(haze ? { HAZE: 1 } : {}), ...(vcol ? { VCOL: 1 } : {}) },
    vertexShader: /* glsl */`attribute vec4 w;
#ifdef VCOL
      attribute vec4 ex;varying vec3 vE;
#endif
      varying vec2 vU;varying vec3 vP,vN;varying float vG,vD;${WIND}${rig ? rig.vert : ''}
      void main(){vec3 p=position,n=normal;
#ifdef VCOL
      vE=ex.rgb;
#endif
#ifdef RIG
      hero(p,n);
#endif
      vec4 q=modelMatrix*vec4(p,1.);q.xyz+=wind(q.xyz,w);vP=q.xyz;vN=mat3(modelMatrix)*n;vU=uv;vG=w.z;vD=w.w;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: /* glsl */`
#ifdef VCOL
      varying vec3 vE;
#endif
      uniform sampler2D map;uniform float uT,uTf,uClip,uFlick,uTwo,uBfK,uBrush;uniform vec3 uCam;varying vec2 vU;varying vec3 vP,vN;varying float vG,vD;${NOISE}${LIGHTS}${METAL}${rig ? rig.frag : ''}
      void main(){if(vP.z<uClip||(mod(vD,20.)>9.&&!gl_FrontFacing))discard;vec3 c=texture2D(map,vU).rgb*vG;
#ifdef VCOL
      c=vE;
#endif
      float m=max(c.r,max(c.g,c.b));
      float warm=smoothstep(.25,.75,(c.r-c.b)/(m+.02))*smoothstep(.02,.12,m);float f=vn(vec2(uTf*3.1,vP.x*.35+vP.y*.11))*.6+vn(vec2(uTf*7.3+9.,vP.x*.6))*.4-.5;c*=1.+warm*uFlick*f*2.;
#ifdef WIN
      // windows: it burns inside. Each window flickers on its own, tongues run up the glass
      float hw=smoothstep(.30,.52,c.r)*smoothstep(.66,.54,c.g/(c.r+.001))*smoothstep(.40,.18,c.b/(c.r+.001));
      if(hw>0.){vec2 q=vP.xz;float id=h21(floor(vec2(vP.x*.62+.3,vP.z*.42)));float I=.50+.62*vn(vec2(uTf*4.6+id*60.,id*9.))+.30*vn(vec2(uTf*11.+id*31.,2.))+.16*sin(uTf*1.7+id*40.);
       float v=vn(vec2(q.x*5.+id*9.,q.y*2.3-uTf*2.6))*.62+vn(vec2(q.x*11.,q.y*5.2-uTf*5.))*.38;vec3 w=mix(c*vec3(.62,.36,.30),mix(c,c*vec3(1.08,1.55,2.2),smoothstep(.55,.59,v)),smoothstep(.36,.40,v));c=mix(c,w*I*1.12,hw);}
#endif
#ifdef RIG
      c=heroShade(c,normalize(vN),f,gl_FrontFacing);
#endif

      vec3 n=normalize(vN);if(dot(n,uCam-vP)<0.)n=-n;if(vD>19.)c=metal(vP,n,uCam,c,floor(vD/20.+.1));
#ifdef RIG
      if(vHx.x<-3.5)c=legs(c);
#endif
      c+=(c/(m+.10)*.30+.05)*bfLight(vP,n,uTwo)*uBfK*.036;
#ifdef HAZE
      // far forest: the farther, the closer to the sky colour at the horizon, the bottom sinks into haze
      float hz=smoothstep(95.,200.,vP.y);c=mix(c*1.6,mix(vec3(.0036,.0098,.0215),vec3(.0110,.0190,.0390),hz),.62+.26*hz);
#endif
      gl_FragColor=vec4(c,uBrush);}` });
}
const VERT = 36 - 4;
export async function loadAtlas(name, info, tick) {           // -> [{info, geometry}] with shared buffers
  const buf = await bin(`data/${name}.bin${V}`); tick();
  return info.meshes.map(m => {
    const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(buf, m.v, m.nv * 8), 8);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    const i8 = new THREE.InterleavedBuffer(new Int8Array(buf, m.v, m.nv * 32), 32); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(i8, 3, 12, true));
    g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 4));
    // unpack half-float w: fewer special cases
    const h = new Uint16Array(buf, m.v, m.nv * 16), w = new Float32Array(m.nv * 4); for (let i = 0; i < m.nv; i++) for (let k = 0; k < 4; k++) w[i * 4 + k] = THREE.DataUtils.fromHalfFloat(h[i * 16 + 12 + k]);
    g.setAttribute('w', new THREE.BufferAttribute(w, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.i, m.nt * 3), 1));
    if (m.sk) { const B = 32, u8 = new THREE.InterleavedBuffer(new Uint8Array(buf, m.sk, m.nv * B), B), i8 = new THREE.InterleavedBuffer(new Int8Array(buf, m.sk, m.nv * B), B), i16 = new THREE.InterleavedBuffer(new Int16Array(buf, m.sk, m.nv * B / 2), B / 2), f32 = new THREE.InterleavedBuffer(new Float32Array(buf, m.sk, m.nv * B / 4), B / 4), at = (n, b, k, o, z) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, k, o, z)); at('bi', u8, 4, 0, false); at('bw', u8, 4, 4, true); at('bk', i16, 3, 4, true); at('hx', f32, 2, 4, false); at('ha', u8, 4, 24, true); at('ht', i8, 4, 28, true); }
    if (m.x) g.setAttribute('ex', new THREE.BufferAttribute(new Float32Array(buf, m.x, m.nv * 4), 4));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.lo), new THREE.Vector3(...m.hi)).expandByScalar(.4); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    return { ...m, geometry: g };
  });
}
export const V = '?v=' + (document.documentElement.dataset.v || Date.now());
// mesh with its own pivot: the group moves, the vertices stay in world space
export function pivot(mesh, c) { const o = new THREE.Group(), i = new THREE.Group(); o.position.copy(c); i.position.copy(c).negate(); o.userData.home = c.clone(); i.add(...[].concat(mesh)); o.add(i); return o; }
