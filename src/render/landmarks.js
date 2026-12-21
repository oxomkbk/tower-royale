/** Composed set pieces: colossal guardians, pavilions, shrines, ruins, gate towers, carved lane borders and river lotus. */
import * as T from 'three';
import { shade } from './enamel.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASES, FOUNTAINS, LANES, LANE_KEYS, LANE_HW, LANE_LEN, lanePoint, RIVER_HW, riverDist, baseDist, pitDist, laneDist, walkSdf, CAMPS, HALF } from '../sim/map.js';
import { bracket, aureole, place, mul, box, prism, lathe, tube, column, octRoof, lantern, roof, crystalGeo, pagoda, cyl } from './archkit.js';
import { groundY, shared, WATER_Y } from './terrain.js';
import { HeroModel } from './hero.js';
import { Animator } from './anim.js';
import { Rand, fbm, smooth } from './noise.js';
const TAU = Math.PI * 2;
/** solid pockets between lanes (see walkSdf) : [x, z, kind, radius, facing] */
export const SPOTS = [
  [-46, -32, 'guard', 3, 0.5, 'lingxiao', 'Sword_Idle', 0.2], [46, 32, 'guard', 3, -0.5, 'xuanming', 'Sword_Idle', 0.2], [-30.5, -47.5, 'guard', 2.6, 0.2, 'zhenyue', 'Sword_Idle', 0.3], [30.5, 47, 'guard', 2.6, 0, 'lingxi', 'Idle_Loop', 0.4],
  [-25, -8.5, 'pavilion', 3, 0], [25, 8, 'pavilion', 3, 0], [-10.5, -46, 'shrine', 3, 0], [11, 46, 'shrine', 3, 0], [-46, -10.5, 'stupa', 2.6, 0], [46, 10.5, 'stupa', 2.6, 0], [-10, -25, 'spirit', 3.2, 0], [10, 25, 'spirit', 3.2, 0],
  [-14.5, 1, 'stele', 2, 0.4], [14.5, -1, 'stele', 2, 0.4], [-1, 14.5, 'ruin', 2, 0], [1, -14.5, 'ruin', 2, 1], [-20, 33, 'ruin', 2, 2], [20, -33, 'ruin', 2, 0.6], [-33, 20, 'stele', 2, 0.2], [33, -20, 'stele', 2, 0.2], [-8, 47, 'stele', 2, 0], [8, -47, 'ruin', 2, 0.5], [-47, 8, 'ruin', 2, 0.2], [47, -8, 'stele', 2, -0.3],
];
/** bakes a posed hero into a static stone sculpture, about `h` units tall, feet at the origin */
function sculpt(id, clip, t, h) {
  const m = new HeroModel(id, 0, { shadow: false }), an = new Animator(m); an.debug(clip, t); m.gaze = 1; for (let i = 0; i < 40; i++) m.motion(0.033); m.skel.update(); const out = [], v = new T.Vector3(), n = new T.Vector3(), M = new T.Matrix4(), B = new T.Matrix4(), k = h / (1.78 * m.L.scale);
  for (const s of m.meshes) { if (s.name === 'eyes') continue; const g = s.geometry.index ? s.geometry.toNonIndexed() : s.geometry, p = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, W = g.attributes.skinWeight, P = new Float32Array(p.count * 3), Q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { M.elements.fill(0); for (let q = 0; q < 4; q++) { const w = W.getComponent(i, q); if (!w) continue; B.fromArray(m.skel.boneMatrices, I.getComponent(i, q) * 16); for (let e = 0; e < 16; e++) M.elements[e] += B.elements[e] * w; } v.fromBufferAttribute(p, i).applyMatrix4(M).multiplyScalar(k).toArray(P, i * 3); n.fromBufferAttribute(N, i).transformDirection(M).toArray(Q, i * 3); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(Q, 3)); out.push(o); }
  an.dispose(); m.dispose(); return mergeGeometries(out);
}
/** curved lotus petal, base at origin, opening outward (+z) */
export function petal(len, w, curl = 0.5, up = 1) { const nu = 4, nv = 6, pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, u = (i / nu) * 2 - 1, W = w * Math.sin(Math.pow(v, 0.7) * Math.PI * 0.86 + 0.28) * (1 - v * 0.1), a = v * curl * 1.6; pos.push(u * W, Math.sin(a + up) * len * v, Math.cos(a + up) * len * v - u * u * W * 0.35); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const back = idx.slice(); for (let i = 0; i < idx.length; i += 3) back.push(idx[i], idx[i + 2], idx[i + 1]); const G = new T.BufferGeometry(); g.setIndex(back); const f = g.toNonIndexed(); f.computeVertexNormals(); G.copy(f); return G; }
export function lotusRing(B, key, m, n, r, len, w, o = {}) { const g = petal(len, w, o.curl ?? 0.5, o.up ?? 0.5); for (let i = 0; i < n; i++) B.add(key, g, mul(m, place(0, 0, 0, ((i + (o.off || 0)) / n) * TAU), place(0, 0, r)), o.tint ?? 0xffffff); }
const KIND = {
  guard(B, m, s) { B.add('block', prism(8, 2.7, 2.5, 1), mul(m, place(0, 0.1, 0)), 0xc8ccbc); B.add('marble', prism(8, 2.2, 2.1, 0.7), mul(m, place(0, 0.9, 0)), 0xd4d6c8); B.add('bronze', prism(8, 2.18, 2.18, 0.12), mul(m, place(0, 1.2, 0))); lotusRing(B, 'sand', mul(m, place(0, 0.55, 0)), 12, 1.9, 0.9, 0.42, { up: 0.5, tint: 0xdadccb }); B.add('stone', sculpt(s[5], s[6], s[7], 5), mul(m, place(0, 1.25, 0)), 0xffffff); for (const a of [0.8, -0.8]) lantern(B, mul(m, place(Math.sin(a) * 3, -0.1, Math.cos(a) * 3, 0, 0.9)), 'glowG'); },
  pavilion(B, m) { pavilionLights(B,m); B.add('block', prism(6, 2.9, 2.75, 0.8), mul(m, place(0, 0.1, 0))); B.add('marble', prism(6, 2.6, 2.6, 0.2), mul(m, place(0, 0.58, 0))); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; column(B, mul(m, place(Math.sin(a) * 2.1, 0.65, Math.cos(a) * 2.1)), 2.7, 0.14); const b = a + TAU / 12; B.add('lacquer', box(2.1, 0.22, 0.1), mul(m, place(Math.sin(b) * 1.82, 3.05, Math.cos(b) * 1.82, b))); B.add('gold', box(1.5, 0.1, 0.12), mul(m, place(Math.sin(b) * 1.82, 2.82, Math.cos(b) * 1.82, b))); if (i) B.add('wood', box(1.9, 0.08, 0.28), mul(m, place(Math.sin(b) * 1.82, 1.1, Math.cos(b) * 1.82, b))); } octRoof(B, mul(m, place(0, 3.35, 0)), 3.1, 0.9, { n: 6, key: 'roofG', up: 0.66, top: 1.1, carved:true }); B.add('lacquer', prism(6, 1.05, 1.05, 0.6), mul(m, place(0, 4.35, 0))); octRoof(B, mul(m, place(0, 4.65, 0)), 1.75, 1.1, { n: 6, key: 'roofG', up: 0.47, carved:true }); B.add('gold', lathe([[0, 0], [0.2, 0.08], [0.1, 0.25], [0.2, 0.45], [0.04, 0.75], [0, 1.1]], 10), mul(m, place(0, 5.7, 0))); B.add('marble', cyl(0.5, 0.3, 0.6, 12), mul(m, place(0, 0.95, 0))); B.add('glowG', new T.SphereGeometry(0.2, 10, 8), mul(m, place(0, 2.4, 0))); },
  shrine(B, m) {
    // A pair of raised silk screens flank the altar. The upper transom
    // emblems and copper sill are visible even in a wide battle shot.
    for(const x of [-1.15,0,1.15]){
      const at=(...a)=>mul(m,place(x,0,0),place(...a));
      for(const side of [-1,1]){
        B.add('gold',box(.041,1.52,.111,.01),at(.377*side,1.7,.641));
        B.add('lacquer',box(.93,.089,.197,.01),at(0,1.7+side*.715,.621));
        B.add('gold',box(.949,.042,.207,.01),at(0,1.7+side*.756,.621));
      }
      B.add('gold',box(.249,.249,.136,.01),at(0,2.685,.63,0,1,0,.785));
      B.add('roofB',box(.182,.182,.168,.01),at(0,2.685,.654,0,1,0,.785));
      B.add('glowG',new T.OctahedronGeometry(.077),at(0,2.685,.745));
    }
    for(const x of [-1.9,-.75,.75,1.9]) bracket(B,mul(m,place(x,3.09,1.15)),'roofB','glowG',Math.abs(x)>1.5);
    for(const x of [-1.9,1.9]) aureole(B,mul(m,place(x,2.19,1.79)),'glowG',2.04);
    B.add('block', box(5, 1, 3.6, 0.1), mul(m, place(0, 0.2, 0))); for (let i = 0; i < 3; i++) B.add('marble', box(1.6, 0.22, 0.4), mul(m, place(0, 0.15 + i * 0.2, 2.3 - i * 0.25))); for (const x of [-1.9, -0.75, 0.75, 1.9]) for (const z of [-1.1, 1.1]) column(B, mul(m, place(x, 0.7, z)), 2.3, 0.13); B.add('lacquer', box(3.6, 2.2, 1.7, 0.03), mul(m, place(0, 1.8, -0.25)), 0xf0d8c8); for (const x of [-1.15, 0, 1.15]) { shade(B,'glowG',new T.PlaneGeometry(.7,1.3),mul(m,place(x,1.7,.619)),4,true); for (const q of [-0.2, 0, 0.2]) B.add('wood', box(0.04, 1.3, 0.07,.01), mul(m, place(x + q, 1.7, 0.65))); } B.add('gold', box(4.3, 0.14, 2.7), mul(m, place(0, 3.02, 0))); roof(B, mul(m, place(0, 3.15, 0)), 4.6, 3, 1.35, { key: 'roofB', over: 1, ridge: 0.5, up: 0.5 }); for (const x of [-2.2, 2.2]) lantern(B, mul(m, place(x, -0.1, 2.9, 0, 0.85)), 'glowG'); B.add('bronze', lathe([[0, 0], [0.4, 0], [0.5, 0.25], [0.35, 0.5], [0.45, 0.62], [0, 0.6]], 12), mul(m, place(1.4, 0.7, 1.7))); },
  stupa(B, m) { pagoda(B, mul(m, place(0, -0.3, 0)), 1.45, 4, 'roofG'); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; lantern(B, mul(m, place(Math.cos(a) * 2.7, -0.1, Math.sin(a) * 2.7, 0, 0.8)), 'glowG'); } },
  spirit(B, m) { const R = new Rand(7), k = []; for (let i = 0; i < 3; i++) { const o = (i / 3) * TAU; B.add('bark', tube([[Math.cos(o) * 0.9, -0.5, Math.sin(o) * 0.9], [Math.cos(o + 1) * 0.55, 1.3, Math.sin(o + 1) * 0.55], [Math.cos(o + 2.2) * 0.45, 2.8, Math.sin(o + 2.2) * 0.45], [Math.cos(o + 3) * 0.7, 4.1, Math.sin(o + 3) * 0.7]], 0.42, 16, 7, (t) => 1.5 - t), m, 0xc0a890); } for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; B.add('bark', tube([[Math.cos(a) * 0.7, 0.35, Math.sin(a) * 0.7], [Math.cos(a) * 1.6, 0.15, Math.sin(a) * 1.6], [Math.cos(a + 0.2) * 2.7, -0.4, Math.sin(a + 0.2) * 2.7]], 0.2, 8, 5, (t) => 1.2 - t * 0.8), m, 0xb09a80); } B.add('lacquer', new T.TorusGeometry(0.92, 0.07, 6, 24).rotateX(Math.PI / 2), mul(m, place(0, 1.15, 0))); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R.r(1.3, 2.4), y = R.r(2.4, 3.6); B.add('wood', box(0.02, 1.2, 0.02, 0.005), mul(m, place(Math.cos(a) * d, y + 0.7, Math.sin(a) * d))); B.add('glowG', new T.SphereGeometry(0.17, 8, 7).scale(1, 1.2, 1), mul(m, place(Math.cos(a) * d, y, Math.sin(a) * d)), 0xffb060); B.add('gold', cyl(0.1, 0.1, 0.05, 8), mul(m, place(Math.cos(a) * d, y + 0.2, Math.sin(a) * d))); } void k; },
  stele(B, m) { B.add('block', box(1.9, 0.5, 1.2, 0.1), mul(m, place(0, 0.1, 0))); B.add('marble', box(1.5, 0.35, 0.9, 0.06), mul(m, place(0, 0.5, 0))); B.add('marble', box(1.05, 2.5, 0.34, 0.06), mul(m, place(0, 1.9, 0, 0, 1, -0.04)), 0xb6c0b4); for (let i = 0; i < 5; i++) B.add('glowB', box(i % 2 ? 0.34 : 0.22, 0.05, 0.02, 0.005), mul(m, place((i % 3 - 1) * 0.12, 1.2 + i * 0.32, 0.19))); B.add('marble', box(1.35, 0.5, 0.5, 0.14), mul(m, place(0, 3.25, 0))); B.add('bronze', new T.TorusGeometry(0.2, 0.06, 6, 16), mul(m, place(0, 3.27, 0.26))); for (const s of [-1, 1]) B.add('crysB', crystalGeo(0.16, 0.9), mul(m, place(s * 1.15, -0.1, 0.35, 0, 1, 0.2, -s * 0.3))); },
  ruin(B, m) { const H = [2.9, 1.2, 2.2, 0.7]; H.forEach((h, i) => { const a = (i / 4) * TAU + 0.6, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5; B.add('marble', lathe([[0, 0], [0.48, 0], [0.48, 0.25], [0.34, 0.36], [0.3, h], [0, h + 0.06]], 12), mul(m, place(x, -0.1, z, i, 1, 0, i === 0 ? 0.05 : 0)), 0xd0d4c4); if (!i) B.add('marble', box(0.95, 0.3, 0.95, 0.06), mul(m, place(x, h, z, 0.2, 1, 0.1)), 0xd0d4c4); }); B.add('marble', cyl(0.3, 0.32, 2.2, 12), mul(m, place(0.2, 0.2, 0.2, 0.7, 1, 0, 1.5)), 0xb8bfa6); B.add('block', box(2.6, 0.3, 2.2, 0.08), mul(m, place(0, -0.05, 0, 0.3, 1, 0.05))); B.add('crysG', crystalGeo(0.2, 1.1), mul(m, place(-0.5, 0, -0.4, 0, 1, 0.2, 0.3))); B.add('crysG', crystalGeo(0.13, 0.7), mul(m, place(-0.8, 0, -0.1, 0, 1, -0.2, 0.4))); },
};
/** paired gate tower standing beside a lane where it leaves the base */
function gateTower(B, m, team) { const k = team ? 'roofR' : 'roofB', g = team ? 'glowR' : 'glowB', st = team ? 0xd8c2ac : 0xffffff; B.add('block', prism(4, 1.75, 1.5, 1.4, Math.PI / 4), mul(m, place(0, 0.5, 0)), st); B.add('gold', prism(4, 1.56, 1.56, 0.1, Math.PI / 4), mul(m, place(0, 1.2, 0))); B.add('marble', prism(4, 1.3, 1.0, 2.4, Math.PI / 4), mul(m, place(0, 2.4, 0)), st); for (let i = 0; i < 4; i++) { const q = mul(m, place(0, 0, 0, (i / 4) * TAU)); B.add(g, box(0.16, 1.3, 0.05), mul(q, place(0, 2.4, 0.83, 0, 1, -0.085))); for (const s of [-1, 1]) B.add('gold', box(0.05, 1.6, 0.07), mul(q, place(s * 0.22, 2.4, 0.82, 0, 1, -0.085))); B.add('gold', box(0.6, 0.08, 0.1), mul(q, place(0, 3.25, 0.76))); } roof(B, mul(m, place(0, 3.65, 0)), 1.9, 1.9, 0.7, { key: k, over: 0.8, ridge: 0.5, up: 0.4 }); B.add('lacquer', box(1, 0.7, 1), mul(m, place(0, 4.45, 0))); roof(B, mul(m, place(0, 4.85, 0)), 1.3, 1.3, 0.8, { key: k, over: 0.6, ridge: 0.3, up: 0.35 }); B.add(team ? 'crysR' : 'crysB', crystalGeo(0.16, 0.7), mul(m, place(0, 5.75, 0))); }
function pavilionLights(B,m) {
  const jade=0xaed5b9;
  for(let i=0;i<6;i++){
    const angle=(i+.5)*TAU/6;
    const at=(...v)=>mul(m,place(0,0,0,angle),place(...v));
    // Backlit lattice transom and the lower guard panels.
    shade(B,'glowG',new T.PlaneGeometry(.57,.39),at(0,4.44,.948),3,true);
    for(const s of [-1,0,1]) B.add('gold',box(.046,.41,.058,0),at(.185*s,4.44,.952));
    if(i%2===0){
      B.add('jade',box(1.84,.27,.126,.02),at(0,.893,1.82),jade);
      for(const d of [-1,1]){
        B.add('gold',box(.077,.24,.15,0),at(d*.31,.894,1.82,.27));
      }
    }
    if(i%2===1) aureole(B,at(0,2.68,2.96,-angle),'glowG',2.06);
  }
  B.add('gold',prism(6,2.71,2.66,.071),mul(m,place(0,.48,0)));
  B.add('jade',prism(6,1.25,1.27,.124),mul(m,place(0,4.282,0)),jade);
  const center=(...v)=>mul(m,place(...v));
  B.add('gold',prism(8,.312,.231,.122),center(0,2.142,0));
  B.add('jade',prism(8,.271,.357,.094),center(0,2.216,0));
  B.add('gold',prism(8,.334,.269,.129),center(0,2.644,0));
  B.add('gold',prism(6,.025,.021,.731),center(0,2.989,0));
  shade(B,'glowG',lathe([[.288,2.197],[.376,2.379],[.351,2.567],[.299,2.647]],10),m,10);
  for(let i=0;i<6;i++){
    const mount=mul(m,place(0,0,0,i*TAU/6));
    B.add('gold',box(.066,.084,2.16,.01),mul(mount,place(0,3.231,1.159)));
    B.add('gold',box(.18,.034,.369,.01),mul(mount,place(0,.699,.789)));
    B.add('jade',prism(6,.157,.09,.083),mul(mount,place(0,.742,1.024)));
  }
  aureole(B,mul(m,place(0,2.42,.1)),'glowG',4);
  B.add('glowG',crystalGeo(.16,.48),mul(m,place(0,6.12,0)));
  aureole(B,mul(m,place(0,6.2,.1)),'glowG',2.02);
}

// The eight crystals already present at each fountain are the centrepieces.
// Each foot follows the heightfield separately at the cliff-facing edge.
function fountainSettings(B) {
  FOUNTAINS.forEach((f,team)=>{
    const key=team?'redGlaze':'blueGlaze', glow=team?'glowR':'glowB';
    for(let i=0;i<8;i++){
      const a=i/8*6.283+.39, x=f.x+Math.cos(a)*6.6, z=f.z+Math.sin(a)*6.6;
      const y=groundY(x,z), at=(...v)=>mul(place(x,y,z),place(...v));
      B.add(key,lathe([[.84,-.12],[.91,.038],[.79,.21],[.77,.29]],8),at(0,0,0,a));
      B.add('gold',prism(8,.842,.857,.049),at(0,.156,0,a));
      B.add('gold',prism(8,.707,.716,.076),at(0,.401,0,a));
      B.add('gold',prism(8,.498,.52,.058),at(0,.637,0,a));
      const frame=at(0,.14,0,a,1,Math.sin(a)*.22,-Math.cos(a)*.22);
      const level=i%2?1.19:.93;
      for(let n=0;n<5;n++){
        const m=mul(frame,place(0,0,0,n*TAU/5,[1,level,1]));
        B.add('gold',tube([[0,.35,.29],[0,.53,.42],[0,.951,.47],[0,1.33,.29]],.064,7,5,t=>1.25-.9*t),m);
        B.add(glow,prism(5,.044,.064,.144),mul(m,place(0,.83,.467)));
      }
      B.add('gold',new T.TorusGeometry(.419,.038,5,24).rotateX(Math.PI/2),mul(frame,place(0,.64*level,0)));
      B.add('gold',new T.TorusGeometry(.324,.019,4,24).rotateX(Math.PI/2),mul(frame,place(0,1.21*level,0)));
      aureole(B,at(0,1.12,.09),glow,2.91);
    }
  });
}
export function buildLandmarks(B) {
  fountainSettings(B);
  for (const s of SPOTS) { const [x, z, k, , ry] = s; KIND[k](B, place(x, groundY(x, z) - 0.15, z, ry), s); }
  BASES.forEach((b, t) => { const dirs = t ? [[-22, -3], [-1, 1], [3, 22]] : [[-3, -22], [1, -1], [22, 3]]; for (const [dx, dz] of dirs) { const a = Math.atan2(dz, dx), o = Math.asin(8.3 / 20); for (const s of [-1, 1]) { const q = a + s * o, x = b.x + Math.cos(q) * 20.6, z = b.z + Math.sin(q) * 20.6; if (walkSdf(x, z) < 0.35 || Math.max(Math.abs(x), Math.abs(z)) > HALF) continue; gateTower(B, place(x, groundY(x, z) - 0.5, z, -a + Math.PI / 2, 0.95), t); } } });
}
/** lotus leaves and blossoms resting on the calm water near the banks */
export function riverLotus(put, group, atlas) {
  const R = new Rand(61), leaf = [], fl = []; for (let i = 0; i < 5200; i++) { const x = R.r(-HALF, HALF), z = R.r(-HALF, HALF), rd = riverDist(x, z); if (rd > RIVER_HW - 0.5 || rd < RIVER_HW - 3.1 || laneDist(x, z) < 1 || pitDist(x, z) < 1.2 || groundY(x, z) > WATER_Y - 0.22 || fbm(x * 0.2 + 3, z * 0.2, 2) < 0.47) continue; if (CAMPS.some((c) => Math.hypot(c.x - x, c.z - z) < 3.4)) continue; leaf.push({ x, z, y: WATER_Y + 0.03 + R.r(0, 0.03), s: R.r(0.35, 0.85), ry: R.r(0, 6.28), c: R.pick([0xffffff, 0xe4f2dc, 0xf0e8cc]) }); if (R.n() < 0.2) fl.push({ x: x + 0.3, z, y: WATER_Y + 0.05, s: R.r(0.5, 0.95), ry: R.r(0, 6) }); }
  const g = new T.CircleGeometry(1, 36, 0.16, TAU - 0.32); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); const a=Math.atan2(p.getZ(i),p.getX(i));
    p.setY(i, r*r*(.082+.029*Math.sin(a*5.)+.014*Math.sin(a*11.)));
    p.setX(i,p.getX(i)*(1.+.036*Math.sin(a*8))); } g.computeVertexNormals(); const P = [], c1 = new T.Color(), add = (n, l, w, up, off, a, b) => { for (let i = 0; i < n; i++) { const q = petal(l, w, 0.35, up); q.applyMatrix4(place(0, 0, 0, ((i + off) / n) * TAU)); const y = q.attributes.position, col = []; for (let k = 0; k < y.count; k++) { const t = Math.min(1, Math.hypot(y.getX(k), y.getY(k), y.getZ(k)) / l); c1.set(a).lerp(new T.Color(b), t); col.push(c1.r, c1.g, c1.b); } q.setAttribute('color', new T.Float32BufferAttribute(col, 3)); P.push(q); } }; add(8, 0.5, 0.15, 0.25, 0, 0xffffff, 0xe59ab8); add(7, 0.44, 0.13, 0.7, 0.5, 0xffffff, 0xff9cc4); add(5, 0.34, 0.1, 1.1, 0.2, 0xfff6d0, 0xffc0dc);
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d'), grad=ctx.createRadialGradient(128,128,1,128,128,131);
  grad.addColorStop(0,'#dae58d');
  grad.addColorStop(.08,'#a3bf72');
  grad.addColorStop(.35,'#53966e');
  grad.addColorStop(.8,'#357664');
  grad.addColorStop(.93,'#55884d');
  grad.addColorStop(.99,'#b1c672');
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,256,256);
  ctx.translate(128,128);
  for(let i=0;i<16;i++){
    ctx.rotate(TAU/16);
    ctx.lineWidth=1.6;
    ctx.strokeStyle='rgba(215,242,150,.54)';
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(60,5,127,0);ctx.stroke();
    for(let j=1;j<=6;j++) for(const d of [-1,1]) {
      const x=16*j;
      ctx.strokeStyle='rgba(185,232,154,.31)';
      ctx.lineWidth=.9;
      ctx.beginPath();ctx.moveTo(x,2);ctx.lineTo(x+22,d*(6+x*.16));ctx.stroke();
    }
  }
  const leafMap=new T.CanvasTexture(c);
  leafMap.colorSpace=T.SRGBColorSpace;
  leafMap.anisotropy=4;
  if (atlas) for (const o of leaf) atlas.stamp(o.x,o.z,o.s*1.55,.68,0,.49);
  put(group, [[g, new T.MeshStandardMaterial({ map:leafMap, roughness:.48, side:T.DoubleSide })]], leaf, { chunk: 40, cast: false }); put(group, [[mergeGeometries(P), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0xff80b0, emissiveIntensity: 0.12 })]], fl, { chunk: 40, cast: false });
}
void shared; void smooth; void LANES;
