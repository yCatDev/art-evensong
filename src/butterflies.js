// Butterflies: 01 sits on the finger and slowly moves its wings, the others fly around their places in the frame. Position and light strength of each go to the shared uBf
import * as THREE from 'three';
import { U, NOISE } from './common.js';
import { pivot } from './baked.js';
const v3 = (...a) => new THREE.Vector3(...a);
// flight range: x, y, z (m), centre offset in z
const FLY = { 2: [.42, .38, .16, .02], 3: [.75, .8, .22, .05], 4: [1.0, 1.4, .30, .15], 5: [.26, .22, .16, .10], 6: [.24, .20, .18, .10], 7: [.20, .16, .14, .13], 8: [.42, .36, .16, .06], 9: [.80, .9, .22, .06], 10: [1.1, 1.5, .28, .12], 11: [.34, .26, .10, .09] };
const AXIS = `uniform vec3 uC,uA,uS;uniform float uTh;vec3 flap(vec3 p){vec3 d=p-uC;float s=dot(d,uS);float a=uTh*sign(s)*smoothstep(0.,.004,abs(s));float c=cos(a),n=sin(a);return uC+d*c+cross(uA,d)*n+uA*dot(uA,d)*(1.-c);}`;
export function buildButterflies(meshes, map, baked) {
  const by = {}; for (const m of meshes) { const k = m.group.match(/^bf(\d\d)(w|h)?$/); if (k) (by[+k[1]] ??= { body: [], wing: null })[k[2] === 'w' ? 'wing' : k[2] === 'h' ? 'halo' : 'body'] = k[2] ? m : (by[+k[1]].body.push(m), by[+k[1]].body); }
  const list = [], root = new THREE.Group();
  for (const [id, b] of Object.entries(by).map(([k, v]) => [+k, v])) {
    const legs = b.body.find(m => m.mat === 'staff_leg'), ins = b.body.find(m => m.mat === 'staff_insect'), P = b.wing.geometry.attributes.position, c = v3(...ins.c);
    // body axis: the longest direction, the head is where the antennae are
    const Q = ins.geometry.attributes.position, pca = (A, ax) => { let d = v3(.3, .2, 1).normalize(); for (let k = 0; k < 24; k++) { const n = v3(); for (let i = 0; i < A.count; i += 2) { const q = v3().fromBufferAttribute(A, i).sub(c); if (ax) q.addScaledVector(ax, -q.dot(ax)); n.addScaledVector(q, q.dot(d)); } if (ax) n.addScaledVector(ax, -n.dot(ax)); d = n.normalize(); } return d; };
    const a = pca(Q), s = pca(P, a); if (id !== 1 && id !== 11 && a.dot(v3(...legs.c).sub(c)) < 0 || (id === 1 || id === 11) && a.z < 0) a.negate();
    const size = Math.max(...b.wing.hi.map((h, i) => h - b.wing.lo[i])), th = { value: 0 }, uni = { ...U, map: { value: map }, uC: { value: c }, uA: { value: a }, uS: { value: s }, uTh: th, uE: { value: 1.04 } };
    const wing = new THREE.Mesh(b.wing.geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni, vertexShader: `${AXIS}varying vec2 vU;varying float vZ;void main(){vU=uv;vec4 q=modelMatrix*vec4(flap(position),1.);vZ=q.z;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `uniform sampler2D map;uniform float uE,uClip;varying vec2 vU;varying float vZ;void main(){if(vZ<uClip)discard;vec3 c=texture2D(map,vU).rgb;gl_FragColor=vec4(c*uE,.2);}` }));
    const body = b.body.map(m => new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying float vZ;varying vec3 vN;void main(){vec4 q=modelMatrix*vec4(position,1.);vZ=q.z;vN=normal;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `uniform float uClip;varying float vZ;varying vec3 vN;void main(){if(vZ<uClip)discard;gl_FragColor=vec4(vec3(.02,.20,.25)*(.6+.5*vN.z),1.);}` })));
    const o = pivot([wing, ...body], c), r = size * (id === 1 ? 1.15 : 1.35), far = c.y > 1.5;
    // soft halo facing the camera, falls off in ragged steps
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: { ...U, uP: { value: o.position }, uR: { value: r }, uK: { value: .055 }, uId: { value: id } }, vertexShader: `uniform vec3 uP;uniform float uR;varying vec2 v;varying float vZ;void main(){v=position.xy;vec4 q=viewMatrix*vec4(uP,1.);q.xy+=position.xy*uR;q.z-=.02;vZ=uP.z+position.y*uR;gl_Position=projectionMatrix*q;}`,
      fragmentShader: `uniform float uT,uK,uId,uClip;varying vec2 v;varying float vZ;${NOISE}void main(){if(vZ<uClip)discard;float a=atan(v.y,v.x);float d=length(v);float k=exp(-d*d*5.5)*smoothstep(1.15,.55,d);gl_FragColor=vec4(vec3(.01,.46,.56)*k*uK*(.92+.08*sin(uT*2.+uId)),0.);}` })); aura.renderOrder = 8; aura.frustumCulled = false;
    root.add(o); /* post.js makes the glow by blurring the wings */
    list.push({ id, o, th, home: c.clone(), power: (far ? 1.5 : 1.) * (id === 1 ? .62 : .55) * Math.min(1.3, size / .10), seed: id * 12.9898, dir: v3() });
  }
  const at = (b, t, out) => { const [x, y, z, up] = FLY[b.id], s = b.seed, w = b.home.y > 1.5 ? .8 : 1; t *= w; return out.set(b.home.x + x * (.72 * Math.sin(t * .37 + s) + .34 * Math.sin(t * .83 + s * 1.7)), b.home.y + y * (.7 * Math.sin(t * .29 + s * 2.3) + .3 * Math.sin(t * .71 + s)), b.home.z + up + z * (.6 * Math.sin(t * .53 + s * .7) + .28 * Math.sin(t * 1.31 + s) + .12 * Math.sin(t * 2.9 + s))); };
  const q = v3(), q2 = v3(), base = {};
  function update(t, calm = 0, hand = null, tw = t) {      // t - flight clock, tw - wingbeat clock
    for (const b of list) {
      const i = b.id - 1;
      if (b.id === 1) { b.th.value = -.10 - .32 * Math.pow(.5 + .5 * Math.sin(tw * .9), 3.) + .05 * Math.sin(tw * 2.3); b.o.position.copy(b.home); if (hand) { b.o.position.applyMatrix4(hand); b.o.quaternion.setFromRotationMatrix(hand); } }
      else {
        // the first frame starts from the artbook position, then the flight speeds up
        const k = Math.min(1, t / 5) * (1 - calm), e = k * k * (3 - 2 * k); at(b, t, q); at(b, t + .12, q2); q2.sub(q).divideScalar(.12); b.dir.lerp(q2, .08); q.lerp(b.home, 1 - e); b.o.position.copy(q);
        const g = .5 + .5 * Math.sin(t * .7 + b.seed), beat = 9 + 5 * g; b.ph = (b.ph ?? b.seed) + (tw - (b.last ?? tw)) * beat; b.last = tw; const amp = .25 + .60 * Math.max(.15, g); b.th.value = (Math.sin(b.ph) * amp - .10) * e; b.o.position.z += Math.cos(b.ph) * .006 * amp * e;
        b.o.rotation.set(THREE.MathUtils.clamp(-b.dir.z * .9, -.5, .5) * e, THREE.MathUtils.clamp(b.dir.x * 1.6, -.6, .6) * e, THREE.MathUtils.clamp(-b.dir.x * 1.2 + b.dir.y * .5, -.8, .8) * e);
      }
      U.uBf.value[i].set(b.o.position.x, b.o.position.y - (b.id === 1 ? .02 : .04), b.o.position.z, b.power * (.94 + .06 * Math.sin(t * 3 + b.seed)));
    }
  }
  return { root, update, list };
}
