// Shared: noise, wind, world in Blender metres (Z up, the camera looks along +Y)
import * as THREE from 'three';
export const U = {                                            // shared by all shaders
  uT: { value: 0 }, uTw: { value: 0 }, uTf: { value: 0 }, uTk: { value: 0 }, uTr: { value: 0 }, uTs: { value: 0 }, uTq: { value: 0 }, uTg: { value: 0 }, uFv: { value: new THREE.Vector3(1, 1, 1) },      // clocks: global, wind, fire, smoke, water, staff (settings.js)
  uClip: { value: -1e4 }, uWind: { value: .8 }, uCam: { value: new THREE.Vector3() },
  uOrb: { value: new THREE.Vector4(-.7445, -.04, 1.0455, 1) },   // staff sphere: position, light strength
  uBf: { value: Array.from({ length: 11 }, () => new THREE.Vector4(0, 0, 0, 0)) },   // butterflies: position, light strength
};
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 gr(vec3 p){return h33(p)*2.-1.;}
float pn3(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 #define GN(o) dot(gr(i+o),f-o)
 float r=mix(mix(mix(GN(vec3(0,0,0)),GN(vec3(1,0,0)),u.x),mix(GN(vec3(0,1,0)),GN(vec3(1,1,0)),u.x),u.y),mix(mix(GN(vec3(0,0,1)),GN(vec3(1,0,1)),u.x),mix(GN(vec3(0,1,1)),GN(vec3(1,1,1)),u.x),u.y),u.z);return .5+.62*r;}
float ss(float a,float b,float x){return smoothstep(min(a,b),max(a,b),x)*(a<b?1.:-1.)+(a<b?0.:1.);}
`;
// w: amplitude, phase, gain, kind (0 grass and leaves, 1 flag, 2 hair and ribbon)
export const WIND = /* glsl */`
uniform float uTw,uWind;
float gust(vec2 p){return .55+.45*sin(uTw*.62-p.x*.55-p.y*.16)+.35*sin(uTw*1.07-p.x*.23+p.y*.31+1.7);}      // wind from left to right
vec3 wind(vec3 p,vec4 w){w.w=mod(w.w,10.);
 if(w.x<=0.)return vec3(0);
 float a=w.x*uWind,t=uTw;
 if(w.w<.5){float g=gust(p.xy);float s=sin(t*1.35+w.y)*.55+sin(t*2.9+w.y*1.9)*.22;return a*vec3(g*.55+s*.75,.28*s,-.16*abs(g*.5+s));}
 if(w.w<1.5){float s=sin(t*2.6+w.y)+.45*sin(t*4.3+w.y*1.8+1.);return a*vec3(.42*s+.12*sin(t*.8),-.95*s,.10*s);}
 if(w.w>2.5){float s=sin(t*1.55+w.y)*.65+sin(t*2.7+w.y*1.7)*.35,g=gust(p.xy);return a*(.55+.45*g)*vec3(.35*s,-.45*s,.55+.45*s)*smoothstep(0.,3.,t);}
 float s=sin(t*1.9+w.y)+.4*sin(t*3.3+w.y*1.7);return a*vec3(.12*s,.35*s,.62*s);
}`;
// metal: reflects the world around the scene - moon at the upper left, fire behind, dark grass, sphere light. kind 1 gold, 2 black metal
export const METAL = /* glsl */`
uniform vec4 uOrb;
vec3 envAt(vec3 r,vec3 p){float up=r.z*.5+.5;vec3 c=mix(vec3(.026,.023,.024),vec3(.038,.060,.115),smoothstep(.35,.75,up));
 c*=1.-.75*smoothstep(.16,.0,abs(r.z+.06));                                               // dark horizon band
 float back=smoothstep(-.10,.75,r.y);c+=vec3(1.30,.42,.08)*back*smoothstep(-.35,.25,r.z)*(.75+.25*vn(vec2(uT*2.3,r.x*3.)));   // fire
 vec3 m=normalize(vec3(-.62,-.45,.64));float s=dot(r,m);c+=vec3(.80,.92,1.10)*smoothstep(.80,.97,s)*1.5;                       // moon
 vec3 f=normalize(vec3(-.30,-.94,.16));float t=abs(dot(r,normalize(cross(f,vec3(0,0,1)))));c+=vec3(1.05,.84,.58)*smoothstep(.27,.09,t)*smoothstep(0.,-.6,r.y)*1.7;   // soft band in front
 vec3 d=uOrb.xyz-p;float l=length(d);c+=vec3(.03,.80,1.)*smoothstep(.15,.9,dot(r,d/max(l,1e-3)))*uOrb.w/(l*l+.006)*.0048;return c;}
vec3 metal(vec3 p,vec3 n,vec3 eye,vec3 baked,float kind){vec3 e=normalize(eye-p),r=reflect(-e,n);float nv=max(dot(n,e),0.),fr=pow(1.-nv,5.),l=dot(baked,vec3(.35,.5,.15));
 vec3 g=envAt(r,p),d=envAt(n,p);
 if(kind<1.5){float ao=mix(.38,1.,smoothstep(.015,.22,l));vec3 F=mix(vec3(1.,.60,.20),vec3(1.,.90,.68),fr);return (g*F*1.10+d*vec3(.52,.24,.06)*.22+vec3(.125,.048,.009))*ao;}
 if(kind>3.5){float pt=vn(vec2(p.x*70.+p.z*22.,p.z*95.));vec3 lp=normalize(vec3(-.30,-.80,.50));float t=dot(n,lp)+(pt-.5)*.16,hl=smoothstep(.80,1.04,t);vec3 c=mix(vec3(.052,.024,.011),vec3(.175,.082,.030),smoothstep(.05,.80,t));return c+vec3(.36,.19,.075)*hl*.48+g*vec3(.80,.50,.24)*.075+baked*.12;}      // old bronze: duller, patchy
 if(kind>2.5){vec3 m=normalize(vec3(-.42,-.70,.58));vec3 s=normalize(m-e*dot(m,e));float a=dot(n,s),rim=1.-nv;vec3 c=mix(vec3(.010,.17,.21),vec3(.002,.030,.050),smoothstep(-.10,.85,a+rim*.35));      // gem: dark towards the light, light gathers inside at the far edge
  c+=vec3(.05,.62,.60)*smoothstep(.10,.95,-a+.12)*smoothstep(0.,.45,rim)*(1.-smoothstep(.72,.98,rim));c+=vec3(.03,.28,.30)*smoothstep(.55,1.,nv)*.55;c+=vec3(.75,1.,1.)*smoothstep(.955,.975,dot(n,normalize(m+e)))*1.0;c+=vec3(.30,.62,.66)*smoothstep(.80,.93,dot(n,normalize(m+e)))*.28;return c+g*vec3(.55,.8,.85)*min(fr*.8+.02,.5);}
 float ao=mix(.45,1.,smoothstep(.004,.05,l));vec3 F=mix(vec3(.17,.14,.19),vec3(1.,.86,.80),min(fr*1.3+.16*(1.-nv),1.));return (g*F*vec3(.46,.42,.40)+vec3(.0065,.0050,.0095))*ao;}`;
// butterfly 01 sits still, its light is already baked
export const LIGHTS = /* glsl */`
uniform vec4 uBf[11];
vec3 bfLight(vec3 p,vec3 n,float two){vec3 s=vec3(0);for(int i=1;i<11;i++){vec3 d=uBf[i].xyz-p;float r2=dot(d,d);float k=dot(n,d)*inversesqrt(r2+1e-5);k=mix(max(k*.75+.25,0.),abs(k)*.6+.4,two);s+=vec3(.05,.72,.86)*uBf[i].w*k/(r2+.012);}return s;}`;
// a file may fail on the first try: up to five attempts
export const again = async f => { for (let k = 0; ; k++) try { return await f(); } catch (e) { if (k > 3) throw e; await new Promise(r => setTimeout(r, 200 * (k + 1))); } };
export const get = url => again(async () => { const r = await fetch(url); if (!r.ok) throw new Error('missing file ' + url); return r; });
export const tex = (url, srgb = true, wrap = false) => again(() => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, () => no(new Error('missing file ' + url)))));
export const G = (f, o = {}) => ({ glslVersion: THREE.GLSL3, ...o, fragmentShader: f });
// meshes: raw on localhost, packed for the web (gzip over bytes in columns, indices as differences)
export const bin = url => again(async () => {
  const z = await (await get(url)).arrayBuffer(), m = new Uint8Array(z, 0, 2); if (m[0] !== 31 || m[1] !== 139) return z;
  const b = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), hl = new DataView(b.buffer).getUint32(4, true), parts = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + hl)));
  const out = new Uint8Array(parts.reduce((s, q) => s + q[1], 0)); let p = 8 + hl;
  for (const [o, n, k, idx] of parts) {
    const c = n / k; for (let j = 0; j < k; j++) for (let i = 0, d = o + j; i < c; i++, d += k) out[d] = b[p++];
    if (idx) { const u = new Uint32Array(out.buffer, o, n / 4); let v = 0; for (let i = 0; i < u.length; i++) { const q = u[i]; v = (v + ((q >>> 1) ^ -(q & 1))) | 0; u[i] = v; } }
  }
  return out.buffer;
});
