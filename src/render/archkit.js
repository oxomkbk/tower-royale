/** Procedural Eastern-fantasy architecture. Parts are collected per material, then merged into few draw calls. */
import * as T from 'three';
import { finish, lanternLight, shade } from './enamel.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pbr } from './assets.js';
import { shared } from './terrain.js';
import { occlude } from './occlude.js';

/** A polished double-point cut with thin rim highlights and a refracted,
 * moving centre. UVs follow the facets even in merged world-space batches. */
export function crystalMat(color, emissive = 1.2) {
  const m = new T.MeshPhysicalMaterial({
    color, roughness: .145, metalness: .07, emissive: color, emissiveIntensity: emissive,
    clearcoat: .89, clearcoatRoughness: .092, flatShading: true, envMapIntensity: 1.24
  });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = shared.time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vJewel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvJewel=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vJewel; uniform float uTime;')
      .replace('#include <emissivemap_fragment>', `
        vec3 V = normalize(vViewPosition);
        float grazing = 1.-abs(dot(V,normal));
        vec3 internal = refract(-V,normal,.66);
        float x = vJewel.x, y = vJewel.y;
        float edge = min(fract(x),1.-fract(x));
        float width = clamp(fwidth(x),.007,.15);
        float rim = (1.-smoothstep(.0,.013+width,edge))*min(1.,.036/width);
        float path = x + internal.x*1.6 + internal.y*y + y*.98;
        float shard = abs(2.*fract(path*.93+y*.55)-1.);
        float wave = sin(path*4.75-y*8.2+.9*sin(y*10.+uTime*.65));
        float heart = max(0.,1.-abs(y-.48)*2.32);
        float ray = pow(max(0.,1.-shard),6.)*heart;
        float glint = smoothstep(.88,1.,sin(9.*y-uTime*1.47+internal.x*4.));
        vec3 light = mix(emissive,vec3(.97,.99,1.),.43);
        float flare = pow(grazing,2.4)+rim*.61;
        diffuseColor.rgb *= .075+.20*shard;
        totalEmissiveRadiance =
           emissive*(.078+.20*wave*wave+heart*(.29+.85*shard)+y*y*.49)
         + light*(flare*.70+ray*.89+pow(heart,6.)*.18+.26*glint*shard)
         + vec3(.97,.89,.76)*rim*glint*1.42;
      `);
  };
  return m;
}

function glowTexture() {
  const n=64, pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const r=Math.hypot((i+.5)/n-.5,(j+.5)/n-.5)*2;
    const w=Math.pow(Math.max(0,1-r),2)*(.35+.64*Math.exp(-12*r*r));
    const k=(j*n+i)*4;
    pixels[k]=pixels[k+1]=pixels[k+2]=w*255; pixels[k+3]=255;
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
const lightPlane = new T.PlaneGeometry(1,1).rotateX(-.87);
export function aureole(B,m,tone,size) {
  const tint = tone==='glowB' ? 0x38d9ff : tone==='glowR' ? 0xff622e : 0xffb756;
  B.add('glowAura',lightPlane,mul(m,place(0,.04,.045,0,size)),tint,true);
}
let M = null, MO = null;
const rgb = (r, g, b) => new T.Color().setRGB(r, g, b);
/** one restrained palette for every structure: cool grey stone, aged brass, deep team lacquer, crystal */
function make() { return {
    glowAura: new T.MeshBasicMaterial({ map: glowTexture(), vertexColors:true, transparent:true, depthWrite:false, depthTest:true, blending:T.AdditiveBlending, side:T.DoubleSide, opacity:.79 }),
    blueGlaze: finish('marble',0x14677a,{roughness:.24,metalness:.26,ns:.75}),
    redGlaze: finish('marble',0x983626,{roughness:.28,metalness:.21,ns:.75}),
    jade: finish('marble',0x71b8b3,{roughness:.32,metalness:.17,ns:.42}),
    marble: pbr('marble', { vertexColors: true, color: rgb(0.66, 0.87, 1.5) }), stone: finish('marble', 0x919ea9, {roughness:.79}), block: pbr('block', { vertexColors: true, color: rgb(1.15, 1.55, 2.4) }), sand: pbr('sand', { vertexColors: true, color: rgb(1.3, 1.62, 2.6) }), brick: pbr('brick', { vertexColors: true }),
    gold: finish('metal', 0xeeb967, { metalness: .78, roughness: .34, ns: .26 }), bronze: finish('metal', 0x8f7350, { metalness: 0.65, roughness: 0.75, ns: 0.5 }),
    lacquer: finish('wood', 0x7e3228, { roughness: 0.6, ns: 0.5 }), wood: finish('wood',0x9a6243,{roughness:.74,ns:.82}), bark: pbr('bark', { vertexColors: true }),
    roofB: finish('roof', 0x14516a, { roughness: .48, metalness: 0.08 }), roofR: finish('roof', 0x832b26, { roughness: .50, metalness: 0.08 }), roofG: finish('roof', 0x417570, { roughness: .47, metalness: 0.08 }),
    crysB: crystalMat(0x007fce, 1.31), crysR: crystalMat(0xe52b16, 1.42), crysV: crystalMat(0x7a4ce0, 0.9), crysG: crystalMat(0x34c090, 0.7),
    glowB: lanternLight({ color: 0x0a2a33, emissive: 0x4fd0ee, emissiveIntensity: 1.5 }), glowR: lanternLight({ color: 0x330a06, emissive: 0xff6a3c, emissiveIntensity: 1.5 }), glowG: lanternLight({ color: 0x332408, emissive: 0xffc27a, emissiveIntensity: 1.15 }),
  }; }
export const mats = () => (M ??= make());
/** the same palette with the see-through treatment, for lane towers and base crystals */
export const fadeMats = () => { if (!MO) { MO = make(); for (const k in MO) occlude(MO[k], k, 0.3); } return MO; };
const _c = new T.Color();
const UVS = { marble: 0.28, block: 0.3, sand: 0.28, brick: 0.3, gold: 0.5, bronze: 0.5, lacquer: 0.5, wood: 0.5, bark: 0.4 };

export class Batch {
  constructor(chunk = 0) { this.parts = new Map(); this.chunk = chunk; }
  /** matKey, geometry, matrix|[x,y,z,ry,s], tint */
  add(key, geo, mtx = null, tint = 0xffffff, keepUv = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); const m = mtx instanceof T.Matrix4 ? mtx : mtx ? place(...mtx) : null; if (m) { g.applyMatrix4(m); if (m.determinant() < 0) flip(g); }
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); _c.set(tint); for (let i = 0; i < p.count; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; } g.setAttribute('color', new T.BufferAttribute(c, 3));
    if ((!keepUv && !key.startsWith("crys")) || !g.attributes.uv) { const uv = new Float32Array(p.count * 2), s = UVS[key] || 0.3; for (let i = 0; i < p.count; i += 3) { const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)); for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv[k * 2] = (ay > ax && ay > az ? x : ax > az ? z : x) * s; uv[k * 2 + 1] = (ay > ax && ay > az ? z : y) * s; } } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); }
    let ck = ''; if (this.chunk) { g.computeBoundingBox(); const b = g.boundingBox; ck = '|' + Math.floor((b.min.x + b.max.x) / 2 / this.chunk) + ',' + Math.floor((b.min.z + b.max.z) / 2 / this.chunk); }
    const k = key + ck; if (!this.parts.has(k)) this.parts.set(k, []); this.parts.get(k).push(g); return this;
  }
  build({ cast = true, recv = true, fade = false } = {}) { const G = new T.Group(), mt = fade ? fadeMats() : mats(); for (const [k, L] of this.parts) { const g = mergeGeometries(L, false); g.computeBoundingSphere(); const m = new T.Mesh(g, mt[k.split('|')[0]]); m.castShadow = cast && !k.startsWith('glow'); m.receiveShadow = recv; m.matrixAutoUpdate = false; G.add(m); } this.parts.clear(); return G; }
}
function flip(g) { for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], s = a.itemSize, d = a.array; for (let i = 0; i < a.count; i += 3) for (let q = 0; q < s; q++) { const t = d[i * s + q]; d[i * s + q] = d[(i + 2) * s + q]; d[(i + 2) * s + q] = t; } } }
const _q = new T.Quaternion(), _e = new T.Euler();
export function place(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { const v = Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s); return new T.Matrix4().compose(new T.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), v); }
export const mul = (a, ...b) => b.reduce((m, q) => m.clone().multiply(q), a);

// Skip the nine-fold geometry cost for subpixel bevels on thin filigree.
export const box = (w, h, d, r = 0.04) => r < .024 ? new T.BoxGeometry(w,h,d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
export const lathe = (pts, n = 20) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), n);
export const cyl = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n);
export function prism(n, r0, r1, h, rot = 0) { const g = new T.CylinderGeometry(r1, r0, h, n, 1); g.rotateY(rot); const q = g.toNonIndexed(); q.computeVertexNormals(); return q; }
export function tube(pts, r, seg = 24, rad = 6, taper = null) { const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))); const g = new T.TubeGeometry(c, seg, r, rad); if (taper) { const p = g.attributes.position; for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = taper(i / seg); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } } g.computeVertexNormals(); } return g; }
export function crystalGeo(r,h,n=6,tip=.32) {
  const p=1-tip;
  const rings=[[0,0],[.43,.10],[.94,.32],[1,.365],[.92,p],[.84,p+.042],[.16,.955],[0,1]];
  const g=lathe(rings.map(([x,y])=>[x*r,y*h]),n);
  const uv=g.attributes.uv, pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const j=i%rings.length, ang=(j===1 ? .3 : j===3 ? -.125 : j===4 ? .245 : j===6 ? -.23 : 0)*6/n;
    const x=pos.getX(i), z=pos.getZ(i);
    pos.setXYZ(i,x*Math.cos(ang)+z*Math.sin(ang),pos.getY(i),z*Math.cos(ang)-x*Math.sin(ang));
    uv.setXY(i,uv.getX(i)*n,rings[j][1]);
  }
  const jewel=g.toNonIndexed();
  jewel.computeVertexNormals();
  return jewel;
}

/** Curved hipped roof with corrugated tiles, upturned corners and gold ridges. Origin at eave height. */
export function roof(B, m, w, d, h, { key = 'roofB', over = 0, ridge = 0.35, up = 0.55, gold = 'gold', tint = 0xffffff } = {}) {
  w += over; d += over; const rw = Math.max(0.05, w * ridge), prof = (v) => 1 - Math.pow(v, 0.62); // concave sweep
  const surf = (uLen0, uLen1, depth0, depth1, rot, half) => { const nu = Math.max(10, Math.round(uLen1 / 0.17)), nv = 7, pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, u = (i / nu) * 2 - 1, L = (uLen0 + (uLen1 - uLen0) * v) / 2, cu = Math.pow(Math.abs(u), 5) * v * v * up, tile = Math.abs(Math.sin((i / nu) * Math.PI * nu * 0.5)) * 0.055; pos.push(u * L * (1 + cu * 0.05), h * prof(v) + cu + tile, depth0 + (depth1 - depth0) * v + cu * 0.2); uv.push(128 + u * L * 0.55, v * Math.hypot(h, depth1 - depth0) * 0.55); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); B.add(key, g, mul(m, place(0, 0, 0, rot)), tint, true); };
  surf(rw, w, 0, d / 2, 0); surf(rw, w, 0, d / 2, Math.PI); surf(0.02, d, rw / 2, w / 2, Math.PI / 2); surf(0.02, d, rw / 2, w / 2, -Math.PI / 2);
  for(const yaw of [0,Math.PI,Math.PI*.5,-Math.PI*.5]){
    const xLen=yaw===0||yaw===Math.PI?w:d, zLen=xLen===w?d:w;
    const rim=[];
    for(let j=0;j<=12;j++){
      const u=1-j/6,y=Math.pow(Math.abs(u),5)*up;
      rim.push([u*xLen*.5*(1+.05*y),y,zLen*.5+y*.2]);
    }
    roofSoffit(B,'wood',rim,mul(m,place(0,0,0,yaw)));
  }
  B.add('wood', box(w * 0.94, 0.1, d * 0.94,.017), mul(m, place(0, -0.05, 0)), 0xb26852);
  B.add(gold, tube([[-rw / 2 - 0.25, h + 0.3, 0], [-rw / 2, h + 0.08, 0], [0, h + 0.03, 0], [rw / 2, h + 0.08, 0], [rw / 2 + 0.25, h + 0.3, 0]], 0.085, 14, 6), m);
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const P = []; for (let i = 0; i <= 6; i++) { const v = i / 6; P.push([sx * (rw / 2 + (w / 2 - rw / 2) * v), h * prof(v) + 0.07 + v * v * up, sz * (d / 2) * v]); } P.push([sx * (w / 2 + 0.22), up + 0.36, sz * (d / 2 + 0.22)]); B.add(gold, tube(P, 0.075, 14, 5, (t) => 1.15 - t * 0.5), m); }
}
/** Interlocking dougong brackets, a finial and hanging lamp. Local +Z
 * points out, origin at the base of the eave on the supporting column. */
export function bracket(B,m,key='roofG',glow='glowG',lamp=true) {
  const at=(...v)=>mul(m,place(...v));
  B.add(key,box(.33,.18,.33,.01),at(0,-.59,.02),0x9d9191);
  B.add('gold',box(.48,.067,.43,.01),at(0,-.471,.073));
  B.add(key,box(.68,.14,.276,.01),at(0,-.379,.084));
  B.add(key,box(.22,.19,.82,.01),at(0,-.216,.20,0,1,-.16));
  B.add('gold',box(.23,.049,.77,.01),at(0,-.309,.21,0,1,-.16));
  for(const d of [1,-1]){
    B.add(key,box(.21,.285,.286,0),at(d*.27,-.296,.114,0,1,0,-d*.37));
    B.add('gold',box(.28,.042,.31,0),at(d*.32,-.166,.114));
  }
  if(!lamp) return;
  B.add('gold',prism(5,.019,.018,.62),at(0,-.34,.568));
  B.add('gold',prism(6,.162,.05,.12),at(0,-.641,.568));
  shade(B,glow,lathe([[.087,-1.04],[.14,-.99],[.158,-.8],[.12,-.7]],8),at(0,0,.568),8);
  B.add('gold',prism(6,.04,.14,.113),at(0,-1.066,.568));
  B.add(key,prism(5,.025,.061,.23),at(0,-1.201,.568));
}
// Fold the exposed edge back to the ceiling board. Looking up through an
// upturned roof should reveal a carved soffit instead of the sky.
function roofSoffit(B,key,rim,m) {
  const pos=[],idx=[];
  for(let i=0;i<rim.length;i++){
    const [x,y,z]=rim[i];
    const p=.90/(1+.12*y);
    pos.push(x,y,z,x*.992,y-.133,z*.992,x*p,-.077,z*p);
    if(i) for(let j=i*3;j<i*3+2;j++) idx.push(j-3,j,j+1,j-3,j+1,j-2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(idx); g.computeVertexNormals();
  B.add(key,g,m,key==='wood'?0x9c705d:0xd7dcf1);
}
export function octRoof(B, m, r, h, { key = 'roofB', n = 8, up = 0.4, top = 0.12, carved = false } = {}) {
  const prof = (v) => 1 - Math.pow(v, 0.6); for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, nu = 10, nv = 6, pos = [], uv = [], idx = []; const A = [Math.cos(a0), Math.sin(a0)], C = [Math.cos(a1), Math.sin(a1)], side = r * 2 * Math.sin(Math.PI / n); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, u = i / nu, R = top + (r - top) * v, e = Math.pow(Math.abs(u * 2 - 1), 4) * v * v * up, R2 = R * (1 + e * 0.12); pos.push((A[0] + (C[0] - A[0]) * u) * R2, h * prof(v) + e + Math.abs(Math.sin(u * Math.PI * 5)) * 0.04 * v, (A[1] + (C[1] - A[1]) * u) * R2); uv.push(128 + u * side * 0.6, v * r * 0.6); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); B.add(key, g, m, 0xffffff, true);
    if(carved){
      const rim=[];
      for(let i=0;i<=10;i++){
        const t=i/10, y=up*Math.pow(Math.abs(t*2-1),4);
        const R=r*(1+.12*y);
        rim.push([R*(A[0]+(C[0]-A[0])*t), y+.006, R*(A[1]+(C[1]-A[1])*t)]);
      }
      roofSoffit(B,key,rim,m);
      B.add('gold',tube(rim,.036,10,4),m);
      B.add(key,tube(rim.map(([x,y,z])=>[x*.98,y-.071,z*.98]),.082,10,5),m,0x89898e);
      const stem=mul(m,place(0,0,0,Math.PI/2-a0));
      B.add('gold',tube([[0,up*.26,r*.8],[0,up*.63,r*.99],[0,up+.08,r+.24],[0,up+.29,r+.23]],.067,7,5,t=>1.25-.9*t),stem);
      B.add('gold',prism(5,.049,.041,.34),mul(stem,place(0,up-.12,r+.16)));
      B.add('gold',prism(6,.141,.061,.18),mul(stem,place(0,up-.296,r+.16)));
      B.add('glowG',prism(5,.04,.054,.117),mul(stem,place(0,up-.411,r+.16)));
      bracket(B,mul(stem,place(0,0,r-.71,0,.89)),key,'glowG',k%2===0);
    }
    const P = []; for (let i = 0; i <= 5; i++) { const v = i / 5, R = top + (r - top) * v; P.push([A[0] * R * (1 + v * v * up * 0.12), h * prof(v) + v * v * up + 0.05, A[1] * R * (1 + v * v * up * 0.12)]); } P.push([A[0] * (r + 0.28), up + 0.34, A[1] * (r + 0.28)]); B.add('gold', tube(P, 0.06, 10, 5, (t) => 1.1 - t * 0.5), m); }
  B.add('wood', prism(n, r * 0.94, r * 0.94, 0.08, Math.PI / 2 + (n % 2 ? 0 : 0)), mul(m, place(0, -0.03, 0)), 0xa03828);
}
export function column(B, m, h, r, { key = 'lacquer', bands = true, tint = 0xffffff } = {}) { B.add(key, cyl(r * 0.92, r, h, 14), mul(m, place(0, h / 2, 0)), tint); B.add('marble', lathe([[0, 0], [r * 1.7, 0], [r * 1.7, 0.1], [r * 1.35, 0.2], [r * 1.5, 0.28], [r * 1.05, 0.36], [0, 0.36]], 14), m); if (bands) { B.add('gold', cyl(r * 1.08, r * 1.08, 0.12, 14), mul(m, place(0, 0.5, 0))); B.add('gold', lathe([[r, 0], [r * 1.2, 0.08], [r * 1.05, 0.16], [r * 1.5, 0.34], [0, 0.34]], 14), mul(m, place(0, h - 0.34, 0))); } }
export function dragonColumn(B, m, h, r, glow = 'glowB', tint = 0xffffff) {
  const key=glow==='glowR'?'redGlaze':'blueGlaze';
  const at=(...v)=>mul(m,place(...v));
  B.add('gold',prism(12,r*2.08,r*2.11,.085),at(0,.405,0));
  B.add(key,prism(12,r*1.88,r*1.52,.22),at(0,.63,0));
  B.add('gold',prism(12,r*1.62,r*1.64,.064),at(0,.72,0));
  B.add('gold',prism(12,r*1.27,r*1.56,.12),at(0,h-.343,0));
  B.add(key,prism(12,r*1.61,r*1.76,.24),at(0,h-.166,0));
  B.add('gold',prism(12,r*1.81,r*1.89,.074),at(0,h-.022,0));
  B.add('jade',lathe([[r*1.92,0],[r*1.95,.075],[r*1.45,.18],[r,.27],[0,.27]],12),at(0,h,0),tint);
  B.add('gold',prism(8,r*1.19,r*1.26,.075),at(0,h+.256,0));
  B.add(glow,lathe([[r*.8,0],[r*.89,.155],[r*.72,.31],[0,.345]],8),at(0,h+.29,0));
  B.add(key,lathe([[r*1.52,0],[r*1.48,.111],[r*.6,.224],[0,.478]],8),at(0,h+.584,0));
  B.add('gold',prism(8,r*1.58,r*1.56,.055),at(0,h+.615,0));
  B.add('gold',prism(6,r*.4,0,.4),at(0,h+.986,0));
  aureole(B,at(0,h+.46,.215),glow,3);
  for(let k=0;k<6;k++){
    const q=at(0,h,0,k*Math.PI/3);
    B.add('gold',prism(5,.038,.047,.42),mul(q,place(0,.416,r*.835)));
    B.add('gold',box(.15,.15,.04,.01),mul(q,place(0,-.165,r*1.69,0,1,0,.785)));
  }
  B.add('marble', lathe([[0, 0], [r * 2.3, 0], [r * 2.3, 0.18], [r * 1.9, 0.3], [r * 2, 0.5], [r * 1.35, 0.72], [r, 0.8], [r * 0.94, h - 0.5], [r * 1.5, h - 0.2], [r * 1.5, h], [0, h]], 18), m, tint); const P = [], N = 34; for (let i = 0; i <= N; i++) { const t = i / N, a = t * Math.PI * 5, R = r * 1.22 + Math.sin(t * Math.PI) * r * 0.12; P.push([Math.cos(a) * R, 0.9 + t * (h - 1.7), Math.sin(a) * R]); } const L = P[N]; P.push([L[0] * 1.5, L[1] + 0.18, L[2] * 1.5 + 0.1]); B.add('gold', tube(P, r * 0.3, 90, 7, (t) => 0.25 + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * 0.95), m);
  const hd = mul(m, place(L[0] * 1.6, L[1] + 0.2, L[2] * 1.6, Math.atan2(L[0], L[2]), r * 1.5)); B.add('gold', box(0.5, 0.36, 0.8, 0.12), hd); B.add('gold', box(0.36, 0.16, 0.5, 0.06), mul(hd, place(0, -0.16, 0.36))); for (const s of [1, -1]) { B.add('gold', tube([[s * 0.16, 0.12, -0.2], [s * 0.32, 0.42, -0.45], [s * 0.3, 0.62, -0.8]], 0.06, 8, 5, (t) => 1.1 - t), hd); B.add(glow, new T.SphereGeometry(0.07, 8, 6), mul(hd, place(s * 0.2, 0.1, 0.22))); }
}
/** A small hexagonal shrine, repeated down the lane. Its lamp and radial
 * ornaments share the existing stone, brass and lit-material batches. */
export function lantern(B, m, glow = 'glowG') {
  const at=(...p)=>mul(m,place(...p));
  B.add('stone',lathe([[0,-.27],[.46,-.27],[.46,.06],[.39,.17],[.26,.22],[.17,.4],[.14,.86],[.26,.98],[.36,1.05],[.33,1.18],[0,1.18]],8),m,0xb0bcc6);
  B.add('gold',prism(8,.41,.40,.049),at(0,.111,0));
  B.add('gold',prism(6,.36,.37,.061),at(0,1.16,0));
  shade(B,glow,lathe([[.20,-.235],[.248,-.184],[.249,.171],[.195,.235]],6),at(0,1.415,0));
  B.add('gold',prism(6,.33,.36,.055),at(0,1.643,0));
  B.add('gold',lathe([[.23,.32],[.184,.415],[.17,.462]],8),m);
  B.add('gold',prism(8,.22,.255,.041),at(0,.921,0));
  const strip = box(.04,.48,.04,.01);
  const ridge = prism(4,.037,.026,.48);
  for (let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    B.add('stone',strip,mul(at(0,0,0,a),place(0,1.414,.25)),0x474f57);
    B.add('gold',ridge,mul(at(0,0,0,a),place(0,1.824,.384,0,1,2.01)));
    B.add('gold',new T.OctahedronGeometry(.081),mul(at(0,0,0,a),place(0,.688,.158,0,[.52,2.55,.45])));
  }
  const cap=lathe([[0,1.61],[.57,1.68],[.58,1.736],[.34,1.774],[.12,1.94],[0,1.95]],6).toNonIndexed();
  cap.computeVertexNormals();
  B.add('stone',cap,m,0x4c6b75);
  B.add('gold',lathe([[.13,1.89],[.105,1.98],[.044,2.04],[0,2.07]],6),m);
  B.add(glow,crystalGeo(.062,.16,5),at(0,2.01,0));
  aureole(B,at(0,1.58,.17),glow,2.57);
}
export function steps(B, m, w, n, rise, run, key = 'marble') { for (let i = 0; i < n; i++) B.add(key, box(w, rise, run * (n - i), 0.03), mul(m, place(0, rise * (i + 0.5), (run * (n - i)) / 2))); }
export function railing(B,m,len,h=.8){
  const n=Math.max(1,Math.round(len/1.6)), step=len/n;
  const at=(...a)=>mul(m,place(...a));
  const post=prism(8,.133,.114,h+.1,Math.PI/8);
  const cap=lathe([[.129,0],[.156,.053],[.101,.11],[.127,.166],[.061,.25],[0,.277]],6);
  const band=box(.249,.056,.249,.016);
  const radius=Math.min(step*.23,.31*h);
  const strut=box(radius*Math.SQRT2+.015,.066,.077,0);
  for(let i=0;i<=n;i++){
    const x=i*step-len/2;
    B.add('marble',post,at(x,(h+.1)*.5,0));
    B.add('marble',cap,at(x,h+.115,0));
    B.add('gold',band,at(x,h+.101,0));
    B.add('marble',box(.284,.154,.284,.02),at(x,.069,0));
    if(i===n)break;
    const c=x+step*.5;
    for(const sign of [-1,1]){
      B.add('marble',box(step-.196,.115,.137,.02),at(c,.48*h+sign*radius,0));
      for(const d of [-1,1]){
        B.add('gold',strut,at(c+sign*radius*.5,.48*h+d*radius*.5,0,0,1,0,-sign*d*Math.PI/4));
      }
      B.add('marble',box(.088,radius*2,.081,.01),at(c+sign*.266*step,.48*h,0));
    }
    B.add('gold',box(.045,radius*2,.05,0),at(c,.48*h,0));
    B.add('gold',box(radius*.514,radius*.514,.104,0),at(c,.48*h,0,0,1,0,Math.PI/4));
  }
}

/** A palace hall with stone terrace, colonnade and double-eaved roof. */
export function hall(B, m, w, d, key, glow, floors = 2) {
  B.add('marble', box(w + 4, 1, d + 4, 0.08), mul(m, place(0, 0.5, 0))); B.add('marble', box(w + 2.4, 0.8, d + 2.4, 0.08), mul(m, place(0, 1.4, 0))); railing(B, mul(m, place(0, 1, d / 2 + 1.8)), w + 3.4); steps(B, mul(m, place(0, 0, d / 2 + 1.6)), 3.4, 6, 0.3, 0.32); let y = 1.8, W = w, D = d;
  for (let f = 0; f < floors; f++) { const H = f ? 1.7 : 3.6; B.add('lacquer', box(W * 0.8, H, D * 0.72, 0.03), mul(m, place(0, y + H / 2, 0)), 0xf0d8c8); const n = Math.round(W / 2.1); for (let i = 0; i <= n; i++) for (const s of [1, -1]) column(B, mul(m, place(-W / 2 + 0.3 + ((W - 0.6) * i) / n, y, s * (D / 2 - 0.3))), H, 0.2); for (let i = 0; i < n; i++) { const x = -W / 2 + 0.3 + ((W - 0.6) * (i + 0.5)) / n; if (Math.abs(x) < W * 0.4) { shade(B,'glowG',new T.PlaneGeometry(.85,H*.55),mul(m,place(x,y+H*.45,D*.36+.04)),4,true); for (const q of [-0.22, 0, 0.22]) B.add('wood', box(0.05, H * 0.56, 0.08, 0.01), mul(m, place(x + q, y + H * 0.45, D * 0.36 + 0.04))); B.add('gold', box(0.95, 0.07, 0.1, 0.02), mul(m, place(x, y + H * 0.74, D * 0.36 + 0.04))); } } B.add('gold', box(W, 0.16, D, 0.03), mul(m, place(0, y + H - 0.05, 0))); for (let i = 0; i < n * 2; i++) for (const s of [1, -1]) B.add('roofG', box(0.3, 0.24, 0.5, 0.02), mul(m, place(-W / 2 + (W * (i + 0.5)) / (n * 2), y + H + 0.14, s * (D / 2 + 0.06))), 0x77c6a8); y += H + 0.3; roof(B, mul(m, place(0, y, 0)), W, D, f === floors - 1 ? 2.3 : 1.15, { key, over: 2, ridge: f === floors - 1 ? 0.5 : 0.62, up: 0.7 }); y += f === floors - 1 ? 0 : 0.95; W *= 0.74; D *= 0.7; }
  B.add(glow, crystalGeo(0.3, 1, 6), mul(m, place(0, y + 2.4, 0)));
}
export function pagoda(B,m,r,floors,key) {
  const at=(...a)=>mul(m,place(...a));
  B.add('marble',prism(8,r*1.5,r*1.4,.8),at(0,.4,0));
  B.add('gold',prism(8,r*1.43,r*1.39,.085),at(0,.78,0));
  let y=.8;
  const windowFrame=box(.056,.68,.054,0);
  const lattice=box(.025,.56,.037,0);
  for(let f=0;f<floors;f++){
    const R=r*(1-f*.11),H=1.5-f*.08;
    B.add('lacquer',prism(8,R*.78,R*.76,H),at(0,y+H/2,0),0xa89488);
    B.add(key,prism(8,R*.89,R*.86,.21),at(0,y+.108,0));
    for(let i=0;i<8;i++){
      const a=((i+.5)/8)*Math.PI*2;
      const frame=mul(at(0,y+H*.53,0,a),place(0,0,R*.728,0,[Math.min(1,R*1.12),1,1]));
      const face=(x,h,z)=>mul(frame,place(x,h,z));
      B.add('glowG',box(.407,.56,.035,0),face(0,0,0));
      for(const s of [-1,1]){
        B.add('gold',windowFrame,face(s*.235,0,.014));
        B.add('wood',lattice,face(s*.07,0,.026));
        B.add('gold',box(.55,.055,.096,0),face(0,s*.305,0));
      }
      B.add('wood',box(.44,.036,.066,0),face(0,.119,.023));
    }
    y+=H;
    octRoof(B,at(0,y,0),R*1.3,.75,{key,up:.32,top:R*.5,carved:f<2});
    y+=.62;
  }
  B.add('gold',lathe([[0,0],[.28,.1],[.12,.4],[.24,.7],[.07,1],[.03,1.9],[0,2]],10),at(0,y,0));
  for(const h of [.44,.77,1.1,1.37])B.add('gold',prism(8,.48-h*.19,.37-h*.19,.063),at(0,y+h,0));
  B.add('glowG',new T.SphereGeometry(.136,10,6),at(0,y+1.79,0));
}
export function arch(B, m, w, h, key) { for (const s of [1, -1]) { column(B, mul(m, place(s * w * 0.5, 0, 0)), h, 0.28); column(B, mul(m, place(s * w * 0.82, 0, 0)), h * 0.72, 0.22); roof(B, mul(m, place(s * w * 0.68, h * 0.78, 0)), w * 0.36, 1, 0.6, { key, over: 0.5, up: 0.35 }); B.add('lacquer', box(w * 0.36, 0.3, 0.26), mul(m, place(s * w * 0.66, h * 0.66, 0))); } B.add('lacquer', box(w * 1.06, 0.4, 0.32), mul(m, place(0, h * 0.8, 0))); B.add('lacquer', box(w * 1.06, 0.3, 0.28), mul(m, place(0, h, 0))); B.add('roofG', box(w * 0.4, h * 0.14, 0.16), mul(m, place(0, h * 0.9, 0)), 0x4d8fae); B.add('gold', box(w * 0.43, h * 0.17, 0.1), mul(m, place(0, h * 0.9, 0))); roof(B, mul(m, place(0, h + 0.2, 0)), w * 0.9, 1.3, 1, { key, over: 0.7, up: 0.5 }); }
export function bridge(B, m, len, w, rise) { const n = 14; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = (t - 0.5) * len, y = Math.sin(t * Math.PI) * rise, sl = Math.cos(t * Math.PI) * rise * Math.PI / len; B.add('sand', box(len / n * 1.08, 0.34, w, 0.04), mul(m, place(x, y, 0, 0, 1, 0, Math.atan(sl)))); for (const s of [1, -1]) { B.add('marble', box(len / n * 1.04, 0.1, 0.14, 0.02), mul(m, place(x, y + 0.95, s * w * 0.48, 0, 1, 0, Math.atan(sl)))); B.add('marble', box(0.16, 0.95, 0.16, 0.02), mul(m, place(x, y + 0.6, s * w * 0.48))); B.add('marble', new T.SphereGeometry(0.11, 8, 6), mul(m, place(x, y + 1.14, s * w * 0.48))); } } for (const s of [1, -1]) B.add('block', box(1.2, rise + 1.6, w * 1.05, 0.08), mul(m, place(s * len * 0.5, -0.4, 0))); }

/* ---------------- gameplay structures ---------------- */
function petalG(len, w, curl, up) { const nu = 4, nv = len<.8?4:6, pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, u = (i / nu) * 2 - 1, W = w * Math.sin(Math.pow(v, 0.7) * Math.PI * 0.86 + 0.28), a = v * curl * 1.6; pos.push(u * W, Math.sin(a + up) * len * v, Math.cos(a + up) * len * v - u * u * W * 0.35); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
const lotus = (B, key, m, n, r, len, w, curl, up, off = 0, tint = 0xffffff) => { const g = petalG(len, w, curl, up); for (let i = 0; i < n; i++) B.add(key, g, mul(m, place(0, 0, 0, ((i + off) / n) * Math.PI * 2), place(0, 0, r)), tint); };
/** Lane tower. Three readable masses: a broad stepped foundation, a tapered stone body framed by four buttresses,
    and an open brass claw that cradles the crystal above a single modest eave. */
export function towerGeometry(team, tier) {
  const B = new Batch(), k = team ? 'roofR' : 'roofB', g = team ? 'glowR' : 'glowB', s = 1 + (tier - 1) * 0.08, st = team ? 0xe6dcd4 : 0xeef4fa, dk = team ? 0x9a8f88 : 0x8d99a4, M0 = place(0, 0, 0, Math.PI / 8, s), at = (...a) => mul(M0, place(...a)), side = (i, n, o = 0) => { const a = ((i + o) / n) * Math.PI * 2; return mul(place(0, 0, 0, 0, s), place(0, 0, 0, a)); };
  B.add('stone', prism(8, 2.55, 2.42, 0.5), at(0, 0.12, 0), dk); B.add('stone', prism(8, 2.16, 2.06, 0.34), at(0, 0.53, 0), st); B.add('stone', prism(8, 1.74, 1.62, 0.36), at(0, 0.87, 0), dk);
  for (let i = 0; i < 8; i++) B.add(g, box(0.62, 0.035, 0.07, 0.01), mul(side(i, 8), place(0, 0.705, 1.84)));
  B.add('stone', prism(8, 1.24, 0.84, 3), at(0, 2.5, 0), st); B.add('stone', prism(8, 1.4, 1.26, 0.26), at(0, 1.16, 0), st);
  for (let i = 0; i < 4; i++) { const q = side(i, 4, 0.5); B.add('stone', box(0.46, 2.5, 0.62, 0.06), mul(q, place(0, 2.2, 1.14, 0, 1, -0.16)), dk); B.add('stone', box(0.6, 0.5, 0.8, 0.07), mul(q, place(0, 1.2, 1.34)), st); B.add('gold', box(0.54, 0.14, 0.7, 0.04), mul(q, place(0, 3.42, 0.96, 0, 1, -0.16))); B.add('stone', prism(4, 0.3, 0.06, 0.34, Math.PI / 4), mul(q, place(0, 3.64, 0.92)), st);
    const f = side(i, 4); B.add(k, box(0.56, 1.9, 0.08, 0.03), mul(f, place(0, 2.42, 1.0, 0, 1, -0.135))); for (const e of [-1, 1]) B.add('gold', box(0.05, 2, 0.1, 0.02), mul(f, place(e * 0.31, 2.42, 1.01, 0, 1, -0.135))); for (const e of [-1, 1]) B.add('gold', box(0.67, 0.05, 0.1, 0.02), mul(f, place(0, 2.42 + e, 1.01 - e * 0.135, 0, 1, -0.135))); B.add(g, box(0.09, 1.15, 0.05, 0.01), mul(f, place(0, 2.46, 1.045, 0, 1, -0.135))); B.add(g, prism(4, 0.13, 0.13, 0.05, 0).rotateX(Math.PI / 2), mul(f, place(0, 3.16, 0.95, 0, 1, -0.135))); }
  B.add('gold', prism(8, 0.94, 0.94, 0.1), at(0, 4.04, 0)); B.add('stone', prism(8, 0.88, 1.34, 0.42), at(0, 4.28, 0), st); octRoof(B, at(0, 4.52, 0), 2.05, 0.69, { key: k, up: 0.49, top: 0.78, carved:true }); B.add('stone', prism(8, 0.86, 0.74, 0.5), at(0, 5.2, 0), st); B.add('gold', prism(8, 0.84, 0.84, 0.09), at(0, 5.4, 0)); B.add('stone', lathe([[0.74, 0], [0.5, 0.16], [0.2, 0.2], [0, 0.2]], 8), at(0, 5.44, 0, Math.PI / 8), dk);
  const enamel=team?'redGlaze':'blueGlaze';
  const cream=team?new T.Color(1.76,1.15,.84):new T.Color(1.44,1.47,1.40);
  for(let i=0;i<4;i++){
    const q=side(i,4,.5);
    carvedLeaf(B,q,[
      [5.15,.51,.11,.08],[5.52,.99,.39,.19],[6.01,1.28,.32,.15],
      [6.71,1.34,.19,.104],[7.48,1.05,.016,.018]
    ],enamel,0xf4f5fa,g);
    carvedLeaf(B,side(i,4),[
      [1.02,1.19,.16,.08],[1.51,1.43,.38,.17],[2.21,1.37,.29,.16],[2.78,1.19,.023,.022]
    ],'stone',cream);
    const at=(...a)=>mul(q,place(...a));
    B.add('gold',prism(8,.34,.31,.11),at(0,1.53,1.27));
    B.add(enamel,prism(8,.26,.209,1.69),at(0,2.398,1.159,0,1,-.16));
    B.add('gold',prism(8,.235,.248,.13),at(0,3.25,1.036));
    B.add('stone',lathe([[0,-.12],[.53,-.12],[.55,.18],[.47,.29],[.48,.34],[.48,.42],[.38,.63],[.29,.67],[.29,.87],[0,.96]],8),at(0,0,2.11),cream);
    B.add('gold',prism(8,.53,.48,.074),at(0,.215,2.11));
    B.add(enamel,prism(8,.49,.48,.152),at(0,.333,2.11));
    B.add('gold',prism(8,.36,.34,.06),at(0,.76,2.11));
    shade(B,g,lathe([[.247,-.095],[.272,.001],[.217,.095]],8),at(0,.93,2.11),8);
    B.add('gold',prism(8,.25,.14,.138),at(0,1.069,2.11));
    B.add(enamel,prism(8,.166,.01,.26),at(0,1.23,2.11));
    const a=(i+.5)*Math.PI/2;
    aureole(B,at(0,.99,2.14,-a),g,1.59);
  }
  // Silhouettes distinguish the inner towers and the high ground.
  // Each crest has a solid enamel core, gold edge and an inset vein.
  if(tier>=2){
    for(let i=0;i<4;i++){
      const q=side(i,4);
      for(const sign of [-1,1]){
        const a=mul(q,place(sign*.28,0,0,sign*.45));
        carvedLeaf(B,a,[
          [4.88,.98,.11,.08],[5.23,1.26,.22,.16],[5.71,1.66,.19,.16],
          [6.18,1.79,.1,.071],[6.45,1.81,.005,.011]
        ],enamel,cream,'gold');
        B.add('gold',tube([[0,4.91,1.13],[0,5.08,1.48],[0,5.36,1.82],[0,5.86,2.04]],
          .057,12,6,t=>1.32-1.27*t),a);
      }
    }
  }
  if(tier===3){
    for(const [y,r] of [[3.34,1.51],[3.46,1.8],[3.56,1.746]]){
      B.add('gold',prism(8,r,r-.08,.062),at(0,y,0));
    }
    octRoof(B,at(0,3.48,0),1.84,.48,{key:k,up:.34,top:.96,carved:true});
    for(let i=0;i<8;i++){
      const q=side(i,8,.5);
      B.add(g,prism(8,.106,.101,.286),mul(q,place(0,3.22,1.534)));
      B.add('gold',lathe([[0,-.19],[.12,-.02],[.137,.02],[.084,.106],[0,.12]],8),mul(q,place(0,3.024,1.534)));
    }
  }
  aureole(B,at(0,6.39,.24,-Math.PI/8),g,4.68);
  B.add(enamel,lathe([[1.91,.431],[2.05,.496],[1.93,.625],[1.82,.666]],8),M0);
  B.add('gold',lathe([[2.16,.46],[2.165,.505],[2.13,.58]],8),M0);
  B.add('gold',prism(8,1.04,1.19,.12),at(0,4.17,0));
  B.add(enamel,prism(8,1.0,1.2,.255),at(0,4.34,0));
  lotus(B,enamel,at(0,5.2,0),12,.62,.59,.22,.58,.28);
  lotus(B,'gold',at(0,5.18,0),12,.62,.64,.178,.58,.31,.5);
  // Gilt lips, lacquered tile brackets and chimes stay in the same fading
  // batches and collapse with the tower, without adding a single draw.
  B.add('gold', prism(8,2.45,2.43,.057), at(0,.353,0));
  B.add('gold', prism(8,1.82,1.74,.09), at(0,.742,0));
  B.add(k, prism(8,1.73,1.68,.20), at(0,.88,0));
  B.add('gold', prism(8,1.67,1.61,.068), at(0,1.029,0));
  B.add(k, prism(8,1.43,1.37,.18), at(0,4.40,0));
  // A sunken, luminous oculus, surrounded by an engraved lip.
  B.add(enamel,prism(12,.79,.71,.19),at(0,5.55,0));
  B.add('gold',prism(12,.73,.714,.052),at(0,5.658,0));
  B.add(enamel,prism(12,.627,.598,.063),at(0,5.69,0));
  B.add(g,new T.TorusGeometry(.469,.038,5,24).rotateX(Math.PI/2),at(0,5.723,0));
  B.add('gold',prism(8,.33,.20,.099),at(0,5.751,0));
  B.add(g,prism(8,.179,.19,.056),at(0,5.816,0));
  for (let i=0;i<8;i++) {
    const lamp = mul(side(i,8,.5),place(0,4.31,1.61));
    B.add(g,new T.OctahedronGeometry(.109),mul(lamp,place(0,-.483,0,0,[.66,1.57,.66])));
    B.add('gold', prism(4,.12,.072,.27),lamp);
    B.add(g, prism(6,.065,.085,.15),mul(lamp,place(0,-.18,0)));
    B.add('gold', prism(6,.026,.089,.15),mul(lamp,place(0,-.32,0)));
    const inset = side(i,8);
    B.add('gold', box(.2,.05,.20,.01),mul(inset,place(0,.725,1.84,.785)));
    B.add('gold', box(.56,.04,.042,.01),mul(inset,place(0,.402,2.115)));
    for(const v of [-1,1]) B.add('gold', box(.045,.032,.318,.01),mul(inset,place(v*.42,.394,2.05,v*.34)));
    if(i%2) {
      // Swept enamel vanes tie the core into its four diagonal columns.
      const wing=inset;
      for(const sign of [-1,1]){
        const hook=[[0,3.03,1.2],[sign*.32,3.53,1.36],[sign*.45,3.76,1.56],[sign*.36,4.17,1.7]];
        B.add(enamel,tube(hook,.134,6,5,t=>1.05-.89*t),wing);
        B.add('gold',tube(hook.map(([x,y,z])=>[x,y,z+.061]),.041,6,4,t=>1.24-t),wing);
      }
      B.add('gold', prism(4,.19,.19,.048).rotateX(1.57),mul(inset,place(0,2.77,1.394,0,[1,1.42,1],-.16)));
      B.add(g, prism(4,.115,.115,.056).rotateX(1.57),mul(inset,place(0,2.77,1.41,0,[1,1.42,1],-.16)));
    }
  }
  if (tier>1) for(let i=0;i<4;i++) {
    const q=side(i,4);
    const mount=(y)=>mul(q,place(0,y,1.86));
    B.add(enamel,prism(8,.37,.27,.36),mount(.802));
    B.add('gold',prism(8,.29,.3,.077),mount(.987));
    B.add('stone',prism(8,.27,.23,.13),mount(1.061),cream);
    B.add('gold',prism(8,.245,.24,.036),mount(1.129));
    B.add(team ? 'crysR' : 'crysB',crystalGeo(.17,.83,6),mount(1.15));
  }
  if(tier>2) for(let i=0;i<4;i++) {
    const q=side(i,4,.5);
    B.add('gold',prism(8,.17,.10,.34),mul(q,place(0,1.296,2.11)));
    B.add(enamel,prism(8,.12,.09,.49),mul(q,place(0,1.67,2.11)));
    B.add('gold',prism(8,.19,.05,.36),mul(q,place(0,2.03,2.11)));
  }
  return B.build({ fade: true });
}
export function rubbleGeometry(team) { const B = new Batch(), st = team ? 'block' : 'marble'; B.add('block', prism(8, 2.55, 2.42, 0.5), place(0, 0.12, 0, 0.39), 0x8d8c8a); B.add(st, prism(8, 1.8, 1.3, 0.9), place(0, 0.8, 0, 0.39, 1, 0.06, 0.05), 0x8d8880); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = 1 + r() * 2.1; B.add(i % 5 ? st : 'gold', box(0.3 + r() * 0.5, 0.25 + r() * 0.4, 0.3 + r() * 0.5), place(Math.cos(a) * d, 0.25 + (d < 1.6 ? 0.9 : 0), Math.sin(a) * d, r() * 6, 1, r(), r()), 0x9a9288); } return B.build(); }
/** Sectioned spearleaf. A ridged face, its contrasting spine, and thin
 * raised edge binding all follow the same profile. Rows are height,
 * distance from the axis, half-width and half-thickness. */
function carvedLeaf(B, frame, rows, body, tint, vein='gold') {
  const pts=[], uv=[], indices=[], edgeL=[], edgeR=[], rib=[];
  rows.forEach(([y,z,w,d],i)=>{
    const j=i*4;
    pts.push(-w,y,z, 0,y,z+d, w,y,z, 0,y,z-d);
    // Lay the inlay relative to the centre vein. World projections switch
    // axes on the curved tip and would split the gold design at each facet.
    const middle=.5/6.1, v=(y-rows[0][0])*.37;
    uv.push(middle-.34*w,v,middle,v,middle+.34*w,v,middle,v);
    edgeL.push([-w,y,z]); edgeR.push([w,y,z]); rib.push([0,y,z+d]);
    if(i) for(let v=0; v<4; v++) {
      const a=j+v, b=j+(v+1)%4;
      indices.push(a-4,b-4,a,b-4,b,a);
    }
  });
  const raw=new T.BufferGeometry();
  raw.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  raw.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  raw.setIndex(indices);
  const g=raw.toNonIndexed();
  g.computeVertexNormals();
  B.add(body,g,frame,tint,true);
  const width=rows[1][2]*.082;
  for(const e of [edgeL,edgeR]) B.add('gold',tube(e,width,10,4,t=>1.27-.66*t),frame);
  B.add(vein,tube(rib,width*.82,10,4,t=>.4+Math.sin(t*3.1)),frame);
}

/** The core is suspended in a lotus basin, encircled by six reliquaries
 * and two alternating tiers of carved petals. The dynamic gem, beam and
 * orbital jewellery are attached by World and remain independent. */
export function crystalBase(team) {
  const B = new Batch(), g=team?'glowR':'glowB', gem=team?'crysR':'crysB';
  const glaze=team?'redGlaze':'blueGlaze', rock=team?'stone':'jade';
  const teal=team?0xa25742:0x3c7882, dark=team?0x62393c:0x315569;
  const ivory=team?new T.Color(1.65,1.10,.83):new T.Color(1.7,1.25,1.15);
  const gold=team?0xffdb98:0xffefd3;
  const radial=(k,n=6)=>place(0,0,0,Math.PI*2*k/n);
  const mould=(mat,profile,tint,n=48) => B.add(mat,lathe(profile,n),null,tint);
  const orbit=(mat,r,y,thick,tint)=>B.add(mat,
    new T.TorusGeometry(r,thick,6,72).rotateX(Math.PI/2),place(0,y,0),tint);

  // The alternating chamfers catch directional light without an expensive
  // bevel modifier. Dark recesses between them give the terrace weight.
  mould('stone',[[0,-.16],[5.48,-.16],[5.49,.06],[5.37,.14],[5.29,.16],[5.25,.27],[0,.27]],dark,24);
  mould('gold',[[5.45,.08],[5.44,.13],[5.32,.18],[5.23,.19]],gold,24);
  mould(rock,[[5.29,.18],[5.34,.24],[5.28,.35],[4.5,.35],[4.34,.44],[4.32,.57],[3.2,.57]],ivory,24);
  mould(glaze,[[5.15,.353],[4.68,.358],[4.55,.402]],0xeee6d6,24);
  mould('stone',[[4.32,.58],[3.5,.58],[3.4,.74],[0,.74]],teal);
  for(const [r,y,w] of [[5.16,.36,.036],[4.59,.396,.032],[4.29,.58,.043],[3.51,.59,.029]]) {
    orbit('gold',r,y,w,gold);
  }
  orbit(g,4.11,.587,.046);
  mould(rock,[[3.49,.61],[3.5,.82],[3.32,.96],[2.73,1.06],[2.46,1.26],[2.45,1.38],[2.78,1.76],[2.67,1.85],[1.32,1.99],[0,1.99]],0x94a797);
  mould('gold',[[3.51,.73],[3.55,.81],[3.49,.87],[3.31,.94]],gold);
  mould(glaze,[[3.38,.931],[2.64,1.14],[2.53,1.35],[2.6,1.55]],0xffffff);
  orbit('gold',2.51,1.34,.074);
  orbit('gold',2.714,1.844,.067);
  orbit(g,1.82,1.974,.102);
  mould('gold',[[1.55,1.89],[1.44,2.07],[.88,2.21],[.68,2.44],[0,2.48]],0xb4805c,18);
  orbit(g,.91,2.225,.077);

  // Engraved stars and the amber and
  // jade ribs of the submerged lotus are all in the original material batches.
  for(let i=0;i<24;i++){
    const q=radial(i+.5,24);
    const at=(...a)=>mul(q,place(...a));
    B.add('gold',box(.378,.035,.378,0),at(0,.372,4.88,.785),gold);
    B.add(glaze,box(.265,.037,.265,0),at(0,.387,4.88,.785));
    B.add(i%2?g:'gold',box(.14,.047,.14,0),at(0,.4,4.88,.785));
    for(const sign of [-1,1]){
      B.add('gold',box(.39,.033,.037,0),at(sign*.388,.366,4.886,sign*.25),gold);
    }
    // Petal-shaped chasing across the ring of blue enamel.
    const line=[[0,.61,4.03],[.29,.615,3.88],[.35,.62,3.72],[.14,.619,3.56],[0,.613,3.81]];
    for(const sign of [1,-1]) B.add('gold',tube(line.map(([x,y,z])=>[x*sign,y,z]),.027,7,4),q);
    B.add(g,box(.1,.045,.1,0),at(0,.613,3.89,.785));
    if(i%2===1) continue;
    B.add('gold',box(.13,.051,.79,0),at(0,.606,3.90));
    B.add(rock,box(.25,.062,.61,.017),at(0,.63,3.81),ivory);
  }
  lotus(B,'gold',place(0,1.52,0),18,1.44,1.60,.407,.4,.24);
  lotus(B,glaze,place(0,1.47,0),18,1.5,1.54,.403,.37,.22,.5);
  lotus(B,rock,place(0,.91,0),18,2.72,1.12,.48,.44,.17,.5,ivory);
  for(let i=0;i<6;i++){
    const q=radial(i+.5), z=4.41, main=i%2;
    const at=(...a)=>mul(q,place(...a));
    const cradle=mul(q,place(0,0,0,0,[1,main?.88:1,1]));
    carvedLeaf(B,cradle,[
      [.84,2.64,.26,.17],[1.46,3.35,.79,.35],[2.54,3.66,.62,.3],
      [3.71,3.66,.44,.22],[4.82,3.25,.32,.18],[5.99,2.48,.025,.02]
    ],glaze,0xf1f3fa,g);
    for(const d of [-1,1]){
      const curling=[[0,2.03,3.81],[.26*d,2.52,3.87],[.48*d,2.87,3.76],
        [.27*d,3.17,3.86],[.20*d,3.06,3.90],[.28*d,3.02,3.86]];
      B.add('gold',tube(curling,.046,11,5,t=>1.1-.42*t),cradle);
    }
    const ring=mul(cradle,place(0,2.77,3.96,0,[1,1.4,1]));
    B.add('gold',prism(4,.46,.46,.094).rotateX(Math.PI/2),ring,gold);
    B.add(rock,prism(4,.35,.35,.105).rotateX(Math.PI/2),mul(ring,place(0,0,.02)),teal);
    B.add(g,prism(4,.18,.18,.145).rotateX(Math.PI/2),mul(ring,place(0,0,.031)));
    B.add('gold',tube([[0,4.6,3.32],[0,5.91,2.54],[0,6.45,2.42]],.087,8,6,t=>1.3-t),cradle);
    const cheek=radial(i);
    carvedLeaf(B,cheek,[
      [.87,2.62,.21,.18],[1.39,3.16,.58,.22],[1.94,3.38,.67,.25],
      [2.34,3.61,.38,.14],[2.77,3.87,.015,.008]
    ],rock,ivory);
    // Inner ring of translucent rising buds.
    B.add(gem,crystalGeo(.46,main?2.78:2.48,6),mul(cheek,place(0,1.56,1.23,0,1,.31)));
    // Small ceremonial altars, gold-tipped brackets at their shoulders.
    B.add('stone',lathe([[0,.23],[.78,.23],[.81,.5],[.68,.63],[.6,.68],[.58,.81],[.65,.87],[.62,.96],[0,.96]],8),at(0,0,z),dark);
    B.add('gold',prism(8,.73,.72,.083),at(0,.633,z),gold);
    B.add('gold',prism(8,.64,.66,.057),at(0,.939,z));
    B.add(g,prism(8,.51,.53,.07),at(0,.982,z));
    B.add(gem,crystalGeo(.297,1.39,6),at(0,.87,z));
    for(const d of [-1,1]){
      B.add('gold',tube([[d*.28,.97,z],[d*.46,1.25,z],[d*.34,1.72,z],[d*.25,1.91,z]],.052,7,5,t=>1.44-1.3*t),q);
    }
    const p = new T.Vector3(0,1.12,z).applyMatrix4(q);
    aureole(B,place(p.x,p.y,p.z),g,2.25);
  }
  aureole(B,place(0,3.56,.45),g,9.4);
  aureole(B,place(0,6.4,.39),g,6.8);
  return B.build({fade:true});
}
