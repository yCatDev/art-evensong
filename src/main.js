// Evensong scene. World in Blender metres: Z up. Layer 0 everything, layer 1 the staff (above the distortion), layer 2 the distance for the puddles
import * as THREE from 'three';
import { U, NOISE, tex, get } from './common.js';
import { bakedMat, loadAtlas, pivot, V } from './baked.js';
import { buildSky, embers, fire } from './fire.js';
import { makeWater } from './water.js';
import { buildButterflies } from './butterflies.js';
import { makePost } from './post.js';
import { makeHero, HERO_VERT, HERO_FRAG, LEGS } from './hero.js';
import { makeHead } from './head.js';
import { makeOrbit } from './orbit.js';
import { S, load as loadSettings, tick, clock } from './settings.js';
import { makePanel, PANEL_W } from './panel.js';
await loadSettings();
const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), v3 = (...a) => new THREE.Vector3(...a);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') }); renderer.autoClear = false; renderer.setClearColor(0x05080f, 1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.prepend(renderer.domElement);
const cv = renderer.domElement, scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
const CAM = v3(0, -7.55, 1.701), FWD = v3(0, .9906633, -.136331), FOV = 2 * Math.atan(768 / 2858.7) * 180 / Math.PI, AIM = CAM.clone().addScaledVector(FWD, 7.55), camera = new THREE.PerspectiveCamera(FOV, 2 / 3, .3, 900); camera.up.set(0, 0, 1);
const post = makePost(renderer), water = makeWater(camera, renderer), MAXA = +(Q.get('a') || (Q.has('face') ? 3 : .70));
const FLICK = { terrain: [.32, 0], land: [.28, 0], castle: [.22, 0], relics: [.20, 0], forest: [.16, 1], grass: [.16, 1], staff: [.05, 0], hero: [.07, 0] };
const live = { tower: [], debris: [], orbit: [] }; let hero, staff, core = v3(-.7445, -.04, 1.0455), coreR = .0805, bf, ready = false;
const far = o => { o.layers.enable(2); return o; };
function fxMat(kind) {
  const F = { staff_core: `float q=abs(dot(n,e)),r=sqrt(max(1.-q*q,0.));float w=max(fwidth(r),.004),k=.96+.04*sin(uT*1.7);vec3 c=mix(vec3(.0008,.0016,.0032),vec3(.55,1.35,1.45)*k,smoothstep(.918-w,.918+w,r));`, staff_halo: `float f=abs(dot(n,e));float r=sqrt(max(1.-f*f,0.))*.116;float k=1.-smoothstep(.0800,.112,r);vec3 c=vec3(.02,.55,.68)*step(.0800,r)*k*k*k*k*.55*(.9+.1*sin(uT*2.1));`, staff_glow: `float f=abs(dot(n,e));vec3 c=vec3(0.,.46,.69)*f*f*.35*ex.x;`, R_halo: `float f=abs(dot(n,e));vec3 c=vec3(.03,.50,.66)*f*f*.32*(.75+.45*sin(vP.x*2.+vP.y+uT*2.4));` };
  const add = kind !== 'staff_core'; return new THREE.ShaderMaterial({ transparent: add, depthWrite: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.FrontSide, uniforms: U, vertexShader: `attribute vec4 ex;varying vec4 vX;varying vec3 vP,vN;void main(){vX=ex;vec4 q=modelMatrix*vec4(position,1.);vP=q.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `uniform float uT,uClip;varying vec4 vX;varying vec3 vP,vN;void main(){if(vP.z<uClip)discard;vec4 ex=vX;vec3 n=normalize(vN),e=normalize(cameraPosition-vP);${F[kind] || F.staff_glow}gl_FragColor=vec4(c,1.);}` });
}
async function build() {
  const M = await (await get('data/manifest.json' + V)).json(), names = Object.keys(M), total = names.length * 2 + 28; let n = 0; const tick = () => { $('#load progress').value = ++n / total; };
  await Promise.all(names.map(async a => {
    const info = M[a], [ms, map] = await Promise.all([loadAtlas(a, info, tick), a === 'sky' ? null : tex(`data/${info.map}${V}`).then(t => (tick(), t))]);
    if (a === 'sky') { for (const o of await buildSky(ms, tick)) scene.add(far(o)); return; }
    if (a === 'hero') { hero = await makeHero(); hero.vert = HERO_VERT(hero.NN); hero.frag = HERO_FRAG + LEGS; if (hero.head) scene.add(await makeHead(hero, tex)); }
    const mat = bakedMat(map, { rig: a === 'hero' ? hero : null, win: a === 'castle' || a === 'relics', flick: (FLICK[a] || [.15])[0], two: (FLICK[a] || [0, 0])[1], bf: a === 'staff' ? .5 : 1, brush: a === 'hero' ? 0 : 1 }), S = []; live.hero = hero; const hazy = a === 'forest' ? bakedMat(map, { flick: 0, two: 1, bf: 0, haze: 1 }) : null, deep = a === 'forest' ? bakedMat(map, { flick: .05, two: 1, bf: 1, vcol: 1 }) : null;
    if (a === 'staff') { bf = buildButterflies(ms, await tex('data/wing.png' + V), mat); scene.add(bf.root); }
    for (const m of ms) {
      if (m.group.startsWith('bf')) continue;
      const o = new THREE.Mesh(m.geometry, m.mat === 'baked' ? (m.group === 'distance' ? hazy : mat) : m.mat === 'foliage' ? deep : m.mat === 'land_water' ? water.puddle : fxMat(m.mat)); if (m.mat !== 'baked' && m.mat !== 'foliage') o.renderOrder = m.mat === 'land_water' ? 1 : 6; if (a === 'castle' || a === 'relics' || m.group === 'distance') far(o);
      if (a === 'staff') S.push(o); else if (m.group === 'tower') live.tower.push(o); else if (m.group.startsWith('Debris')) live.debris.push([o, v3(...m.c)]); else if (m.group === 'orbit') live.orbit.push(o); else scene.add(o);
    }
    if (a === 'staff') { staff = pivot(S, core); staff.traverse(o => o.layers.set(1)); scene.add(staff); }
    if (a === 'relics') {
      const c = new THREE.Box3(); for (const o of live.tower) c.union(o.geometry.boundingBox); live.tw = pivot(live.tower, c.getCenter(v3())); const k = new THREE.Box3(); for (const o of live.orbit) k.union(o.geometry.boundingBox); live.or = pivot(live.orbit, k.getCenter(v3())); scene.add(live.tw, live.or); live.db = live.debris.map(([o, p], i) => { const g = pivot(o, p); g.userData.s = i * 2.399; scene.add(g); return g; });
    }
  }));
  scene.add(water.river, far(embers())); $('#load').classList.add('off'); ready = true; window.READY = true; panel?.wake(); if (panel && matchMedia('(pointer: coarse)').matches) { const h = $('#hint'); h.classList.add('on'); const off = () => h.classList.remove('on'); setTimeout(off, 6000); cv.addEventListener('pointermove', off, { once: true }); }
}
// camera: the artbook frame, a slight mouse turn within the limits where the scene does not show its back side
const orbit = Q.has('face') ? makeOrbit(cv, camera, Q, () => hero) : null; if (orbit) { camera.near = .05; camera.updateProjectionMatrix(); }
const RAD = Math.PI / 180, limit = () => { view.ty = THREE.MathUtils.clamp(view.ty, -S.yaw * RAD, S.yaw * RAD); view.tp = THREE.MathUtils.clamp(view.tp, -S.down * RAD, S.up * RAD); view.td = THREE.MathUtils.clamp(view.td, S.zoom, 1); };      // the settings define the camera limits
const view = { y: 0, p: 0, d: 1, ty: 0, tp: 0, td: 1, mx: 0, my: 0 };
// one finger or the mouse turns the camera, two fingers zoom, a double tap or a double click resets the view
const pts = new Map(), home = () => { view.ty = view.tp = 0; view.td = 1; }; let drag = null, pinch = null, tap = null, last = [-9999, 0, 0];
const spread = p => Math.max(Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), 1), grab = () => { const p = [...pts.values()]; drag = p.length === 1 ? [...p[0], view.ty, view.tp] : null; pinch = p.length === 2 ? [spread(p), view.td] : null; };
cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); grab(); tap = e.pointerType !== 'mouse' && pts.size === 1 ? [e.timeStamp, e.clientX, e.clientY] : null; });
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { view.mx = e.clientX / innerWidth * 2 - 1; view.my = e.clientY / innerHeight * 2 - 1; } if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (tap && Math.hypot(e.clientX - tap[1], e.clientY - tap[2]) > 12) tap = null;
  if (pinch) view.td = pinch[1] * pinch[0] / spread([...pts.values()]); else if (drag) { view.ty = drag[2] - (e.clientX - drag[0]) * Math.max(.0007, S.yaw * RAD * .0078); view.tp = drag[3] + (e.clientY - drag[1]) * Math.max(.0006, (S.up + S.down) * RAD * .007); } limit();
});
const drop = e => {
  if (!pts.delete(e.pointerId)) return; grab(); if (e.type !== 'pointerup' || !tap || e.timeStamp - tap[0] > 300) { tap = null; return; }
  if (tap[0] - last[0] < 400 && Math.hypot(tap[1] - last[1], tap[2] - last[2]) < 40) { home(); last = [-9999, 0, 0]; } else last = tap; tap = null;
};
addEventListener('pointerup', drop); addEventListener('pointercancel', drop); cv.addEventListener('dblclick', home); cv.addEventListener('wheel', e => { e.preventDefault(); view.td *= 1 + e.deltaY * .0008; limit(); }, { passive: false });
const REELS = 1.10;                                                        // Reels is narrower than the artwork: take a little more height, so the staff and the cloak do not touch the edges and the Reels buttons land on sky and water
function look(still) {
  const k = still ? 1 : .07; view.y += (view.ty + (still ? 0 : view.mx * .012 * S.sway) - view.y) * k; view.p += (view.tp + (still ? 0 : view.my * .006 * S.sway) - view.p) * k; view.d += (view.td - view.d) * k;
  const aim = AIM.clone().lerp(v3(0, 0, .72), 1 - (view.d - .42) / .58 < 0 ? 0 : (1 - view.d) / .58), d = FWD.clone().multiplyScalar(-7.55 * view.d); d.applyAxisAngle(v3(1, 0, 0), -view.p).applyAxisAngle(v3(0, 0, 1), view.y); camera.position.copy(aim).add(d); camera.lookAt(aim); camera.updateMatrixWorld(); U.uCam.value.copy(camera.position);
}
// the panel is hidden until the Settings button or the H key; no panel at all for captures, the face view and ?plain=1, so that Save does not store unprocessed values
const PANEL = Q.has('settings') || !['shot', 'face', 'plain'].some(k => Q.has(k)); let open = Q.has('settings'), shotNow = '';
function resize() {
  const wide = innerWidth > 760, pw = open && wide ? PANEL_W : 0, ph = open && !wide ? innerHeight * .46 : 0; shotNow = S.shot; cv.style.right = pw + 'px'; cv.style.bottom = ph + 'px';
  const [bw, bh] = Q.get('shot') ? Q.get('shot').split('x').map(Number) : [innerWidth - pw, innerHeight - ph], reels = S.shot === 'reels' && !orbit, a = reels ? 9 / 16 : Math.min(MAXA, bw / bh), h = reels ? Math.round(Math.min(bh, bw / a)) : bh, w = Math.round(h * a), r = Q.get('shot') ? 1 : Math.min(Math.max(devicePixelRatio, 1700 / bh), 2.5);     // below 1700 rows the paint stroke eats the face
  renderer.setPixelRatio(r); renderer.setSize(w, h); camera.aspect = a; camera.fov = reels ? 2 * Math.atan(Math.tan(FOV * RAD / 2) * REELS) / RAD : FOV; camera.updateProjectionMatrix(); post.size(Math.round(w * r), Math.round(h * r)); water.size(w * r, h * r); fire.size(w * r, h * r);
}
addEventListener('resize', resize); resize();
const panel = PANEL ? makePanel({ post, view, open, limit: () => { limit(); if (S.shot !== shotNow) resize(); }, toggle: v => { open = v; resize(); } }) : null;
function frame(t, still) {
  panel?.frame();
  U.uT.value = t; tick(t, still); if (!orbit) look(still); hero.update(Q.has('calm') ? 0 : t); if (orbit) { orbit.look(still); U.uCam.value.copy(camera.position); } bf.update(clock.bfly, Q.has('calm') ? 1 : 0, hero.hand, clock.bwing); water.steps(t, Q.has('calm') ? 0 : .95 * S.ripple);
  const l = clock.lev, m = S.levAmp; staff.position.copy(core); staff.position.z += .014 * m * Math.sin(l * .95); staff.position.x += .004 * m * Math.sin(l * .6); staff.rotation.set(.012 * m * Math.sin(l * .7 + 1), .016 * m * Math.sin(l * .55), .03 * m * Math.sin(l * .43));
  if (live.tw) {
  const w = live.tw, h = w.userData.home; w.position.set(h.x + .05 * m * Math.sin(l * .37), h.y, h.z + .16 * m * Math.sin(l * .55)); w.rotation.set(.012 * m * Math.sin(l * .41), .018 * m * Math.sin(l * .33 + 1), .03 * m * Math.sin(l * .27));
  const o = live.or, k = o.userData.home; o.position.set(k.x, k.y, k.z + .07 * m * Math.sin(l * .55 - .6)); o.rotation.set(.05 * Math.sin(l * .8), .05 * Math.cos(l * .7), 0);
  for (const d of live.db) { const p = d.userData.home, s = d.userData.s, a = .10 * Math.sin(l * .5 + s); d.position.set(p.x + .05 * m * Math.sin(l * .6 + s * 2), p.y, p.z + .13 * m * Math.sin(l * .7 + s) - .02); d.rotation.set(l * .16 * Math.sin(s), l * .22 * Math.cos(s * 1.7), a); } }
  scene.updateMatrixWorld(); fire.draw(renderer, camera); water.update(renderer, scene, camera, t, 2); const C = core.clone().applyMatrix4(staff.children[0].matrixWorld); U.uOrb.value.set(C.x, C.y, C.z, 1); post.draw(scene, camera, C, coreR);
}
build().then(() => { if (Q.has('shot')) return; const c = new THREE.Clock(); renderer.setAnimationLoop(() => { const dt = Math.min(c.getDelta(), .1); frame(orbit ? orbit.time(dt) : c.elapsedTime); }); }).catch(e => { $('#err').textContent = 'The scene failed to load: ' + e.message; console.error(e); });
window.HERO = () => hero; window.SHOT = async (name, t = 0) => { frame(t, true); const b = await new Promise(r => cv.toBlob(r)); await fetch('/save/' + name + '.png', { method: 'POST', body: b }); return [cv.width, cv.height]; };
window.EV = { S, orbit, resize, THREE, scene, camera, view, frame, post, water, live, U, renderer, get bf() { return bf; }, get staff() { return staff; } };
