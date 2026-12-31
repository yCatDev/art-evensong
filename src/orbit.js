// Face view: ?face=1. The camera is tied to the head, angle 0/0 looks straight at the face; drag to orbit, wheel to zoom
import * as THREE from 'three';
const v3 = (...a) => new THREE.Vector3(...a);
// face axes in the rest pose: the eye line and the forward direction with the head tilt PITCH
export const PITCH = 20, C0 = v3(.043, -.225, .765), R0 = v3(.98136, .15387, .11510).normalize(), F0 = (() => { const f = v3(0, 0, 1).cross(R0).negate().normalize(); if (f.y > 0) f.negate(); return f.applyAxisAngle(R0, PITCH * Math.PI / 180); })(), U0 = F0.clone().cross(R0).normalize();
if (U0.z < 0) U0.negate();
export function makeOrbit(cv, camera, Q, getHero) {
  const o = { yaw: +(Q.get('yaw') || 0), pitch: +(Q.get('pitch') || 0), dist: +(Q.get('dist') || .95), still: true, t: +(Q.get('t') || 0), hair: true }; const s = { ...o }, D = Math.PI / 180, cl = THREE.MathUtils.clamp; let drag = null, moved = 0;
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, o.yaw, o.pitch]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; o.yaw = drag[2] - (e.clientX - drag[0]) * .35; o.pitch = cl(drag[3] + (e.clientY - drag[1]) * .3, -80, 80); });
  addEventListener('pointerup', () => drag = null); cv.addEventListener('wheel', e => { e.preventDefault(); o.dist = cl(o.dist * (1 + e.deltaY * .0008), .45, 3.5); }, { passive: false });
  const go = (y, p) => { o.yaw = y; o.pitch = p; };
  const bar = document.createElement('div'); bar.innerHTML = `<style>#fo{position:fixed;left:12px;bottom:12px;z-index:2;display:flex;flex-wrap:wrap;gap:6px;max-width:calc(100vw - 24px);align-items:center}#fo button{font:inherit;color:#e9e3d4;background:#0d1524d9;border:1px solid #3a4a63;border-radius:6px;padding:8px 12px;cursor:pointer}#fo button.on{border-color:#48d8e4;color:#48d8e4}#fo output{background:#0d1524d9;border-radius:6px;padding:8px 12px;font-variant-numeric:tabular-nums}</style><div id="fo"><output></output></div>`; document.body.append(bar);
  const fo = bar.querySelector('#fo'), out = bar.querySelector('output'), btn = (t, f, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); if (on) b.classList.toggle('on', on()); }; if (on) b.classList.toggle('on', on()); fo.append(b); return b; };
  [['Front', 0, 0], ['¾ left', -45, 0], ['¾ right', 45, 0], ['Left profile', -90, 0], ['Right profile', 90, 0], ['From below', 0, -40], ['From above', 0, 40]].forEach(([t, y, p]) => btn(t, () => go(y, p)));
  btn('Hair', () => o.hair = !o.hair, () => o.hair); const shut = Q.get('mouth') !== 'open'; btn('Mouth closed', () => { const q = new URLSearchParams(location.search); shut ? q.set('mouth', 'open') : q.delete('mouth'); location.search = q; }, () => shut); btn('Motion', () => o.still = !o.still, () => !o.still);
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), off = v3();
  o.time = dt => (o.still ? o.t : o.t += dt);
  o.look = jump => {
    const k = jump ? 1 : .18; for (const a of ['yaw', 'pitch', 'dist']) s[a] += (o[a] - s[a]) * k; const h = getHero(), y = s.yaw * D, p = s.pitch * D; B.copy(h.bones[3]);
    const c = C0.clone().applyMatrix4(B), r = R0.clone().transformDirection(B), f = F0.clone().transformDirection(B), u = U0.clone().transformDirection(B);
    off.copy(f).multiplyScalar(Math.cos(y) * Math.cos(p)).addScaledVector(r, Math.sin(y) * Math.cos(p)).addScaledVector(u, Math.sin(p)); camera.position.copy(c).addScaledVector(off, s.dist); camera.up.copy(u); camera.lookAt(c); camera.updateMatrixWorld();
    h.uni.uNoHair.value = o.hair ? 0 : 1; const w = ((s.yaw + 180) % 360 + 360) % 360 - 180; out.textContent = `yaw ${w.toFixed(0)}°  pitch ${s.pitch.toFixed(0)}°  time ${o.t.toFixed(1)} s`;
  };
  return o;
}
