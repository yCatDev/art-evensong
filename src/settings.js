// Scene settings. data/settings.json holds the saved values; on the web the visitor's own values are kept in localStorage. ?plain=1 - no settings and no processing (for comparing captures)
import { U } from './common.js';
// key: [label, default, min, max, step, unit] or [label, default, {options}]
export const SCHEMA = [
  ['Frame', { shot: ['Format', 'reels', { art: 'artwork, 2:3', reels: 'Instagram Reels, 9:16' }] }],
  ['Motion', {
    wind: ['Wind speed', 1, 0, 3, .05, '×'], windPower: ['Wind strength', 1, 0, 2.5, .05, '×'], water: ['Water speed', 1, 0, 3, .05, '×'], ripple: ['Ripples from the feet', 1, 0, 3, .05, '×'],
    lev: ['Levitation speed', 1, 0, 4, .05, '×'], levAmp: ['Levitation range', 1, 0, 3, .05, '×'], bfly: ['Butterfly flight speed', 1, 0, 4, .05, '×'], bwing: ['Wingbeats', 1, 0, 3, .05, '×'], blink: ['Blinks every', 3.7, 1.2, 20, .1, 's'] }],
  ['Fire', { fire: ['Fire speed', 1, 0, 3, .05, '×'], fireAmp: ['Tongue amplitude', 1, 0, 2, .05, '×'], firePulse: ['Flare frequency', 1, 0, 3, .05, '×'], fireRag: ['Edge raggedness', 1, 0, 2, .05, '×'], fireH: ['Flame height', 1, .5, 1.3, .02, '×'], smoke: ['Smoke speed', 1, 0, 4, .05, '×'] }],
  ['Staff', { waves: ['Wave style', 'mist', { mist: 'glowing mist', dust: 'orbiting dust', mix: 'mist and dust', air: 'air only', arcs: 'arcs', off: 'no waves' }], wavesK: ['Wave brightness', 1, 0, 3, .05, '×'], wavesD: ['Wave density', 1, .2, 2, .05, '×'], wavesS: ['Wave size', 1, .5, 2, .05, '×'], wavesV: ['Wave speed', 1, 0, 4, .05, '×'], wavesC: ['Tint: teal to gold', 0, 0, 1, .01, ''], lens: ['Distortion strength', 1, 0, 3, .05, '×'], lensSpeed: ['Distortion speed', 1, 0, 4, .05, '×'], lensSize: ['Distortion range', 1, .3, 2, .05, '×'] }],
  ['Camera', { yaw: ['Turn left and right, up to', 5.2, 0, 45, .1, '°'], up: ['Move up, up to', 2.9, 0, 30, .1, '°'], down: ['Move down, up to', 2, 0, 15, .1, '°'], sway: ['Mouse sway', 1, 0, 4, .05, '×'], zoom: ['Closest zoom', .42, .2, 1, .01, '×'] }],
  ['Bloom', { bloom: ['Strength', .22, 0, 2, .01, ''], bloomR: ['Width', .55, 0, 1, .01, ''], bloomT: ['Brightness threshold', .70, 0, 1.5, .01, ''], glow: ['Butterfly glow', 1, 0, 3, .05, '×'] }],
  ['Blur by layers (DoF)', { dof: ['Overall strength', 0, 0, 2, .05, '×'], bWater: ['Water in front', .4, 0, 3, .05, ''], bShore: ['Shore and cattails', 0, 0, 3, .05, ''], bHero: ['Heroine', 0, 0, 3, .05, ''], bStaff: ['Staff', 0, 0, 3, .05, ''], bBf: ['Butterflies', 0, 0, 3, .05, ''], bGrass: ['Near grass', 0, 0, 3, .05, ''], bField: ['Field', .12, 0, 3, .05, ''], bTrees: ['Forest', .12, 0, 3, .05, ''], bCastle: ['Castle and fire', .16, 0, 3, .05, ''], bSky: ['Sky, moon and smoke', .30, 0, 3, .05, ''] }],
  ['Aberration, vignette, paint stroke', { ca: ['Chromatic aberration', .15, 0, 3, .01, '%'], vig: ['Vignette', .30, 0, 1, .01, ''], vigR: ['Start', .35, 0, 1, .01, ''], vigS: ['Edge softness', .60, .05, 1.2, .01, ''], grain: ['Film grain', 0, 0, 1, .01, ''], paint: ['Paint stroke', .60, 0, 1, .01, ''] }],
  ['Tone and colour', { color: ['Tone and colour section', 'on', { on: 'on', off: 'off' }], colorK: ['Overall intensity', 1, 0, 1, .01, '×'], toneK: ['Tone mapping intensity', 1, 0, 1, .01, '×'], gradeK: ['Colour settings intensity', 1, 0, 2, .01, '×'], tone: ['Tone mapping', 'soft', { soft: 'soft', none: 'none', reinhard: 'Reinhard', cineon: 'Cineon', aces: 'ACES', agx: 'AgX', neutral: 'Neutral' }], ev: ['Exposure', 0, -2, 2, .05, 'EV'], contrast: ['Contrast', 1, .5, 1.6, .01, '×'], sat: ['Saturation', 1, 0, 2, .01, '×'], warm: ['Warmth', 0, -1, 1, .01, ''] }],
];
export const DEF = Object.fromEntries(SCHEMA.flatMap(([, o]) => Object.entries(o).map(([k, v]) => [k, v[1]])));
export const BLUR = ['bWater', 'bShore', 'bHero', 'bStaff', 'bBf', 'bGrass', 'bField', 'bTrees', 'bCastle', 'bSky'];      // layer order, as in post.js
export const RAW = { color: 'on', colorK: 1, toneK: 1, gradeK: 1, bloom: 0, dof: 0, ca: 0, vig: .22, vigR: .35, vigS: .60, grain: 0, tone: 'soft', ev: 0, contrast: 1, sat: 1, warm: 0, glow: 1, paint: .60 };      // frame before post-processing
export const PRESETS = {
  'Soft': Object.fromEntries(Object.keys(RAW).concat('bloomR', 'bloomT', ...BLUR).map(k => [k, DEF[k]])),
  'Cinema': { color: 'on', colorK: 1, toneK: 1, gradeK: 1, bloom: .55, bloomR: .70, bloomT: .60, glow: 1.2, dof: 0, bWater: 1.4, bShore: .4, bHero: 0, bStaff: 0, bBf: 0, bGrass: .1, bField: .7, bTrees: .6, bCastle: .7, bSky: 1, ca: .45, vig: .50, vigR: .28, vigS: .62, grain: .25, tone: 'aces', ev: .15, contrast: 1, sat: 1.05, warm: .08, paint: .60 },
  'Dream': { color: 'on', colorK: 1, toneK: 1, gradeK: 1, bloom: .6, bloomR: .90, bloomT: .42, glow: 1.6, dof: 0, bWater: 2, bShore: .6, bHero: 0, bStaff: .1, bBf: .2, bGrass: .3, bField: 1.1, bTrees: 1, bCastle: 1.2, bSky: 1.6, ca: .30, vig: .35, vigR: .30, vigS: .75, grain: 0, tone: 'agx', ev: .25, contrast: 1.08, sat: 1.2, warm: 0, paint: .75 },
  'No processing': RAW,
};
const Q = new URLSearchParams(location.search); export const PLAIN = Q.has('plain');
export const S = { ...DEF, ...(PLAIN ? RAW : {}) };
export function put(o) { for (const [k, v] of Object.entries(o || {})) { if (!(k in DEF)) continue; const d = SCHEMA.map(g => g[1][k]).find(Boolean); if (typeof d[2] === 'object') { if (v in d[2]) S[k] = v; } else if (Number.isFinite(+v)) S[k] = Math.min(d[3], Math.max(d[2], +v)); } }
export const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), BASE = { ...S };      // BASE - the published look
export const load = async () => { if (!PLAIN) try { const r = await fetch('data/settings.json'); if (r.ok) put(await r.json()); Object.assign(BASE, S); if (!LOCAL) put(JSON.parse(localStorage.getItem('evensong'))); } catch (e) { console.warn('settings were not read, using defaults', e); } };
// separate clocks: a speed change does not jerk. A still is always the same for a given t
const CK = { wind: 'uTw', fire: 'uTf', smoke: 'uTk', water: 'uTr', lensSpeed: 'uTs', wavesV: 'uTq' }, js = { lev: 0, bfly: 0, bwing: 0 }; let last = -9;
export const clock = js;
export function tick(t, still) { const dt = t - last, jump = still || dt < 0 || dt > .5; last = t; for (const [k, u] of Object.entries(CK)) U[u].value = jump ? t * S[k] : U[u].value + dt * S[k]; for (const k in js) js[k] = jump ? t * S[k] : js[k] + dt * S[k]; U.uTg.value = jump ? t * S.fire * S.firePulse : U.uTg.value + dt * S.fire * S.firePulse; U.uFv.value.set(S.fireAmp, S.fireRag, S.fireH); U.uWind.value = .8 * S.windPower; }
export const windAt = t => U.uTw.value + (t - U.uT.value) * S.wind;           // wind clock for the hair physics step
