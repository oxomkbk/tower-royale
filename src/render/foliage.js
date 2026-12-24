/** Instanced vegetation: canopy trees built from leaf cards with spherical normals, bamboo, pines, grass blades, bushes, petals. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF, FOUNTAINS, walkSdf, laneDist, riverDist, BUSHES, RIVER_HW, baseDist, pitDist, pathDist } from '../sim/map.js';
import { Rand, fbm, smooth } from './noise.js';
import { groundY, shared, WATER_Y } from './terrain.js';
import { tube } from './archkit.js';
import { A } from './assets.js';
import { meadow, crocus } from './meadow.js';
import { barkMaterial, leafTexture, woodGeometry } from './botany.js';
import { occlude, occUniforms, OCC_HEAD } from './occlude.js';
import { SPOTS, riverLotus } from './landmarks.js';
import { sprayTexture, sprayMesh } from './sprays.js';
import { borderGardens } from './gardens.js';
import {duelView,duelMask} from './duel-view.js';

const WIND = `uniform float uTime; uniform float uWind; vec3 sway(vec3 p, vec3 o, float k){ float phase=uTime*1.3+o.x*.35+o.z*.28;
   float a=sin(phase)*.65+sin(uTime*2.7+o.x*.9-o.z*.5+p.y*.8)*.29;
   float flutter=sin(phase*3.5+p.x*5.+p.z*3.7+p.y*4.);
   p.x+=(a+.13*flutter)*k*uWind;
   p.z+=(a*.6-.18*flutter)*k*uWind;
   p.y+=.09*flutter*k*uWind; return p; }`;
export function leafMat(tex, o = {}) {
  const { userK: k = .5, fade, lowBed, ...options } = o;
  const m = new T.MeshStandardMaterial({ map: tex, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.82, metalness: 0, vertexColors: true, ...options });
  m.shadowSide = T.DoubleSide; m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.time; s.uniforms.uWind = shared.wind; s.uniforms.uSun = shared.sunDir; s.uniforms.uSunC = shared.sunCol; s.uniforms.uHero = shared.hero; occUniforms(s.uniforms);
    if(fade||lowBed){
      // Deflect an entire plant at its root. The tips don't shimmer
      // individually when the camera passes through tall flowers.
      s.uniforms.duel=duelView;
      s.vertexShader=duelMask+s.vertexShader.replace('#include <project_vertex>',`
        #ifdef USE_INSTANCING
          if(duel[0].w>0.){
            vec3 stem=(modelViewMatrix*instanceMatrix*vec4(0.,.72,0.,1.)).xyz;
            float clear=duelClear(stem)*smoothstep(.47,2.14,-stem.z);
            transformed.y*=.17+.83*clear;
          }
        #endif
        #include <project_vertex>`);
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND} varying vec3 vWP;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 io=vec3(0.); \n#ifdef USE_INSTANCING\nio=instanceMatrix[3].xyz;\n#endif\ntransformed=sway(transformed,io,${k.toFixed(2)}*smoothstep(.02,2.8,position.y)*.22+${k.toFixed(2)}*.085*smoothstep(.04,.75,position.y)*sin(position.x*3.+position.y*2.));`).replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform vec3 uSun,uSunC,uHero; ' + OCC_HEAD).replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${m.alphaTest ? '' : 'gl_FragColor.a=1.;'} occApply(gl_FragColor, ${fade ? 'smoothstep(.55,1.73,length(vViewPosition))*mix(.3,1.,smoothstep(1.,2.8,length((vWP-uHero).xz)))' : 'smoothstep(.45,1.33,length(vViewPosition))*occFade(vWP,.14)'});`)
      .replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec3 Vd=normalize(cameraPosition-vWP); float tr=pow(max(0.,dot(-Vd,uSun)*.5+.5),4.); float rim=pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),2.); totalEmissiveRadiance += diffuseColor.rgb*(uSunC*(.054+tr*.43+rim*.13)+vec3(.10,.125,.15));'); }; m.customProgramCacheKey = () => 'leaf' + k + (lowBed?'b':'') + (fade ? 'f' : '') + (m.alphaTest ? 't' : ''); return m;
}
const cardGeo = (cards) => { const pos = [], nor = [], uv = [], col = [], idx = []; let n = 0; const M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(); for (const c of cards) { q.setFromEuler(new T.Euler(c.rx, c.ry, c.rz)); M.compose(new T.Vector3(c.x, c.y, c.z), q, new T.Vector3(c.s, c.s * (c.a || 1), c.s)); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { v.set(a, b, 0).applyMatrix4(M); pos.push(v.x, v.y, v.z); const nx = v.x - c.cx, ny = (v.y - c.cy) + 0.5, nz = v.z - c.cz, l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); uv.push(a + 0.5, b + 0.5); const L = c.l ?? 1; const tip = smooth(-.2,1.2,ny);
      col.push(L*(.75+.37*tip),L*(.85+.22*tip),L*(1.11-.19*tip)); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; };
const white = (g) => { const n = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };

function canopyTree(seed, { blobs = 7, h = 5, spread = 2, cards = 26, size = 1.9, trunk = 0.26 }) { // returns [trunkGeo, leafGeo]
  const R = new Rand(seed), tr = [], cs = []; const lean = R.r(-0.5, 0.5); const top = [lean, h * 0.62, R.r(-0.3, 0.3)]; tr.push(tube([[0, -0.4, 0], [lean * 0.15, h * 0.2, 0.05], [lean * 0.7, h * 0.42, 0], top], trunk, 8, 10, (t) => 1.5 - t * 0.85)); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + R.n(); tr.push(tube([[Math.cos(a) * 0.17, .52, Math.sin(a) * .17], [Math.cos(a+.21) * 0.52, .13, Math.sin(a+.21) * 0.52], [Math.cos(a) * 1.13, -0.24, Math.sin(a) * 1.13]], trunk * .58, 3, 5, (t) => 1.1 - t * 0.7)); }
  for (let b = 0; b < blobs; b++) { const a = b * 2.4 + R.r(-0.4, 0.4), d = b === 0 ? 0 : spread * R.r(0.6, 1), y = h * (b === 0 ? 0.95 : R.r(0.53, 0.91)), cx = top[0] + Math.cos(a) * d, cz = top[2] + Math.sin(a) * d, r = size * R.r(0.75, 1.05); if (b) {
      // Branches fork into thinner spurs where the crown spreads.
      const heel = [top[0]*.78,h*(.43+.052*Math.sin(a)),top[2]*.7];
      const node = [(cx+top[0])*.5-Math.sin(a)*.22,(y+h*.45)*.5+.2,(cz+top[2])*.5+Math.cos(a)*.22];
      tr.push(tube([heel,node,[cx,y,cz]],trunk*.42,4,5,t=>1.33-1.08*t));
      tr.push(tube([node,[cx-.59*Math.sin(a),y+.39,cz+.59*Math.cos(a)]],trunk*.21,2,4,t=>1.1-.98*t));
    } for (let i = 0; i < cards; i++) { const u = R.r(-1, 1), th = R.r(0, 6.283), q = Math.sqrt(1 - u * u), rr = r * Math.cbrt(R.r(0.35, 1)) * 0.82, yy = Math.max(-0.45, u); cs.push({ x: cx + Math.cos(th) * q * rr, y: y + yy * rr * 0.55, z: cz + Math.sin(th) * q * rr, cx, cy: y - r * 0.35, cz, s: r * R.r(0.75, 1.15), rx: R.r(-1.1, 1.1), ry: R.r(0, 6.283), rz: R.r(0, 6.283), l: 0.46 + 0.73 * smooth(-0.6, 0.8, yy * 0.8 + (y - h * 0.75) * 0.5) }); } }
  return [mergeGeometries(tr.map(woodGeometry)), cardGeo(cs)];
}
function pineTree(seed) { // "welcoming pine": leaning trunk carrying flat clouds of needles
  const R = new Rand(seed), cs = [], tr = [], h = 5.6, tip = [0.9, h, 0.2], tk = [[0, -0.4, 0], [-0.35, h * 0.28, 0.1], [0.45, h * 0.6, -0.1], tip]; tr.push(tube(tk, 0.24, 16, 7, (t) => 1.5 - t * 1.1)); for (let i = 0; i < 4; i++) { const a = i * 1.6; tr.push(tube([[Math.cos(a) * 0.1, 0.2, Math.sin(a) * 0.1], [Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [Math.cos(a) * 0.9, -0.25, Math.sin(a) * 0.9]], 0.12, 4, 5, (t) => 1.1 - t * 0.7)); }
  const pads = [[0.9, h + 0.1, 0.2, 1.25], [-0.5, h * 0.86, 0.9, 1.0], [2.0, h * 0.8, -0.5, 1.2], [-1.7, h * 0.64, -0.2, 1.3], [1.5, h * 0.62, 1.2, 1.1], [0.2, h * 0.7, -1.6, 1.15], [-1.0, h * 0.46, 1.1, 0.95]]; for (const [x, y, z, r] of pads) { const k = Math.min(0.9, (y / h) * 0.85), bx = k < 0.6 ? 0.1 : 0.5; tr.push(tube([[bx, y - 0.75, 0], [(x + bx) / 2, y - 0.25, z / 2], [x, y - 0.08, z]], 0.1, 6, 5, (t) => 1.2 - t * 0.8)); for (let i = 0; i < 15; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 15) * 0.95; cs.push({ x: x + Math.cos(a) * d, y: y + (1 - d / r) * 0.34 + R.r(-0.05, 0.08), z: z + Math.sin(a) * d, cx: x, cy: y - 1.6, cz: z, s: r * R.r(0.95, 1.25), rx: -Math.PI / 2 + R.r(-0.45, 0.45), ry: R.r(-0.45, 0.45), rz: R.r(0, 6.28), l: 0.72 + 0.34 * (1 - d / r) }); } } return [mergeGeometries(tr.map(woodGeometry)), cardGeo(cs)]; }
function bambooClump(seed) {
  const R = new Rand(seed), stems = [], cs = [];
  for(let i=0;i<6;i++){
    const a = i*2.4, d = R.r(.25,1.05), h = R.r(3.6,7.1);
    const x=Math.cos(a)*d, z=Math.sin(a)*d;
    const bend = R.r(.19,1.15);
    const point = t => [x+Math.cos(a)*bend*t*t,h*t,z+Math.sin(a)*bend*t*t];
    stems.push(tube([[x,-3,z],point(.1),point(.56),point(1)],.069,10,6,t=>1.32-t*.84).toNonIndexed());
    for(let j=0;j<8;j++){
      const u = .24+.106*j+R.r(-.03,.03), base=point(u);
      const angle = a+j*2.4, L= R.r(.4,.87), dx=L*Math.cos(angle), dz=L*Math.sin(angle);
      const x=base[0]+dx, y=base[1]+.34, z=base[2]+dz;
      stems.push(tube([base,[x-dx*.52,y-.07,z-dz*.52],[x,y,z]],.023,2,3,t=>1.3-t).toNonIndexed());
      for(const k of [0,1]) cs.push({x,y,z,cx:base[0],cy:y-.65,cz:base[2],
        s:R.r(1.25,2.07),a:.84,rx:k?-.88:.18,ry:R.r(0,6.28),rz:R.r(-.4,.4),l:.6+.58*u});
    }
  }
  return [white(mergeGeometries(stems)),cardGeo(cs)];
}

export class Foliage {
  constructor() { this.group = new T.Group(); this.group.name = 'foliage'; this.trees = new T.Group(); this.grass = new T.Group(); this.group.add(this.trees, this.grass); this.texs = { leaf: leafTexture('leaf'), sakura: leafTexture('sakura'), pine: leafTexture('pine'), bamboo: sprayTexture('cane'), reed: sprayTexture('reed'), grass: sprayTexture('grass') };
    this.mats = { leaf: leafMat(this.texs.leaf, { color: 0x87ba91 }), sakura: leafMat(this.texs.sakura, { color: 0xffceda }), pine: leafMat(this.texs.pine, { color: 0x6aa69b }), bamboo: leafMat(this.texs.bamboo, { color: 0x94c1a4, alphaTest:.27 }), bush: leafMat(this.texs.reed, { color: 0xa1c496, fade: true, userK:.62, alphaTest:.34 }) }; this.bark = barkMaterial(); const bm = new T.MeshStandardMaterial({ color: 0x538063, roughness: 0.6 }); bm.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat nd=abs(fract((vWP.y+vWP.x*.06)*1.28)-.5); diffuseColor.rgb*=(1.-.52*(1.-smoothstep(.0,.058,nd))+.35*(1.-smoothstep(.017,.03,abs(nd-.062))))*mix(vec3(.42,.7,.84),vec3(.95,1.,.72),smoothstep(-.6,6.5,vWP.y));'); }; this.bambooM = occlude(bm, 'bamboo'); }
  update(camera) { this.meadow?.(camera.position); }
  /** scatter: instances grouped in spatial chunks so frustum culling stays effective */
  put(target, parts, list, { chunk = 26, cast = true } = {}) { const cells = new Map(); for (const i of list) { const k = Math.floor(i.x / chunk) + ',' + Math.floor(i.z / chunk); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); } const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); for (const L of cells.values()) for (const [geo, mat, sh] of parts) { const m = new T.InstancedMesh(geo, mat, L.length); L.forEach((i, n) => { M.compose(new T.Vector3(i.x, i.y, i.z), q.setFromEuler(e.set(i.rx || 0, i.ry || 0, i.rz || 0)), new T.Vector3(i.s, i.s * (i.sy || 1), i.s)); m.setMatrixAt(n, M); if (i.c) m.setColorAt(n, c.set(i.c)); }); m.castShadow = cast && sh !== false; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; target.add(m); } }
  /** a tree of height h at (x,z) must not hide the walkable ground behind it (camera looks towards -z) */
  clear(x, z, h) { for (let k = 0.5; k < h * 0.62; k += 0.8) if (walkSdf(x, z - k) < 0 && Math.abs(x) < HALF && Math.abs(z - k) < HALF) return false; return true; }
  build(atlas) {
    const R = new Rand(99), T1 = { leaf: [], leaf2: [], sakura: [], sakura2: [], pine: [], bamboo: [] }; const taken = SPOTS.map((q) => [q[0], q[1], q[3] + 0.4]); const free = (x, z, r) => { for (const t of taken) if ((t[0] - x) ** 2 + (t[1] - z) ** 2 < (r + t[2]) ** 2) return false; taken.push([x, z, r]); return true; };
    for (let i = 0; i < 9000; i++) { const x = R.r(-104, 104), z = R.r(-104, 92), m = Math.max(Math.abs(x), Math.abs(z)), out = m > HALF - 3, d = out ? Math.max(walkSdf(x, z), m - HALF + 3.5) : walkSdf(x, z); if (d < 0.9 || riverDist(x, z) < RIVER_HW + 1.8) continue; const n = fbm(x * 0.05 + 11, z * 0.05 + 3, 3), n2 = fbm(x * 0.04 + 70, z * 0.04, 3), y = groundY(x, z); if (y > 24) continue; const blue = x - z < 0; let kind = n2 > 0.605 ? 'bamboo' : n > (blue ? .49 : .51) ? 'sakura' : n < 0.42 || y > 9 ? 'pine' : 'leaf'; if (kind === 'leaf' && R.n() < 0.5) kind = 'leaf2'; if (kind === 'sakura' && R.n() < 0.5) kind = 'sakura2'; let s = R.r(0.68, 1.12); const H = { leaf: 6.4, leaf2: 5.4, sakura: 5.8, sakura2: 5, pine: 6.4, bamboo: 7 }[kind]; while (!out && s > 0.34 && !this.clear(x, z, H * s)) s -= 0.1; if (!out && s <= 0.36) continue; if (out && R.n() < 0.35 && m > HALF + 12) continue; if (!free(x, z, (kind === 'bamboo' ? 0.9 : 1.5) * s)) continue; T1[kind].push({ x, y: y - 0.15, z, s, ry: R.r(0, 6.28), sy: R.r(0.9, 1.1), c: kind.startsWith('sakura') ? R.pick([0xffffff, 0xffe9f2, 0xffd9e6]) : R.pick([0xe5f8f6, 0xd4ebda, 0xf8f4c1, 0xaadcd7]) }); }
    // Outside the arena there is no walk test. Keep tall foreground
    // crowns from projecting over either team's respawn circle.
    for (const key in T1) {
      T1[key] = T1[key].filter(({ x, z, s, y }) =>
        FOUNTAINS.every(f => Math.hypot(x-f.x, z-f.z-Math.sign(f.z)*(.70*y+5.1*s)) > 7.85));
    }
    this.boughs=[...T1.sakura,...T1.sakura2,...T1.leaf];
    const mk = (g, m) => [[g[0], this.bark], [g[1], m]]; this.put(this.trees, mk(canopyTree(3, { blobs: 8, h: 5.6, spread: 1.9 }), this.mats.leaf), T1.leaf); this.put(this.trees, mk(canopyTree(8, { blobs: 6, h: 4.8, spread: 1.6, size: 1.8 }), this.mats.leaf), T1.leaf2); this.put(this.trees, mk(canopyTree(21, { blobs: 8, h: 4.9, spread: 2.3, size: 1.7 }), this.mats.sakura), T1.sakura); this.put(this.trees, mk(canopyTree(34, { blobs: 6, h: 4.2, spread: 1.9, size: 1.6 }), this.mats.sakura), T1.sakura2); this.put(this.trees, mk(pineTree(5), this.mats.pine), T1.pine); this.put(this.trees, mk(canopyTree(55, { blobs: 10, h: 6.4, spread: 2.7, size: 1.9, cards: 30, trunk: 0.02 }), this.mats.sakura), SPOTS.filter((q) => q[2] === 'spirit').map(([x, z]) => ({ x, z, y: groundY(x, z) + 0.2, s: 1.05, c: 0xfff0f6 }))); const bb = bambooClump(9); this.put(this.trees, [[bb[0], this.bambooM], [bb[1], this.mats.bamboo]], T1.bamboo); this.treeCount = Object.values(T1).reduce((a, l) => a + l.length, 0);
    if (atlas) for (const list of Object.values(T1)) for (const tree of list) {
      atlas.stamp(tree.x, tree.z, tree.s*3.6, .42);
      atlas.stamp(tree.x, tree.z, tree.s*1.35, .72, 0, .13);
    }
    this.buildBushes(R, atlas);
    this.buildGrass(R);
    this.buildPlants(R, atlas);
    borderGardens(this.put.bind(this),this.group,atlas,leafMat(null,{color:0xffffff,alphaTest:0,userK:.68,lowBed:true}));
    riverLotus(this.put.bind(this), this.group, atlas);
  }
  buildBushes(R, atlas) { // tall reed bushes that hide units
    const g = sprayMesh(true);
    const L = []; for (const b of BUSHES) { const l = Math.hypot(b.x2 - b.x1, b.z2 - b.z1), m = Math.round((l + 2) * b.w * 2.15); for (let i = 0; i < m; i++) { const t = R.n(), a = R.r(0, 6.28), d = Math.sqrt(R.n()) * b.w, x = b.x1 + (b.x2 - b.x1) * t + Math.cos(a) * d, z = b.z1 + (b.z2 - b.z1) * t + Math.sin(a) * d; L.push({ x, z, y: Math.max(groundY(x, z), WATER_Y - 0.3) - 0.05, s: R.r(0.85, 1.15), ry: R.r(0, 6.28), c: R.pick([0xffffff, 0xe6f6e2, 0xd4ecdf]) }); } } this.put(this.group, [[g, this.mats.bush]], L, { chunk: 30 }); this.bladeBush = this.mats.bush;
    if(atlas) for(const b of L) atlas.stamp(b.x,b.z,b.s*1.22,.55);
  }
  buildGrass(R) {
    const g=sprayMesh(false);
    this.grassMat=leafMat(this.texs.grass,{color:0xa8c699,alphaTest:.29,userK:.94});
    const L = []; for (let i = 0; i < 62000; i++) { const x = R.r(-HALF - 6, HALF + 6), z = R.r(-HALF - 8, HALF + 4), d = walkSdf(x, z); if (laneDist(x, z) < -1.1 + fbm(x * 0.3, z * 0.3, 2) * 1.6 || riverDist(x, z) < RIVER_HW + 0.7 || baseDist(x, z) < 0.5 || pitDist(x, z) < 0.6) continue; const p = pathDist(x, z); if (p < -1 && R.n() < 0.75) continue; if (d > 0.2 && d < 1.6) continue; if (d > 1.6 && R.n() < 0.55) continue; const nn = fbm(x * 0.16, z * 0.16, 2); if (nn < 0.391) continue; L.push({ x, z, y: groundY(x, z) - 0.03, s: R.r(.75,1.32) * (.33 + nn * 1.25), ry: R.r(0, 6.28), c: R.pick([0xeaf8ed, 0xf4f0ce, 0xccf7ea, 0xd1efdf]) }); } this.grassN = L.length;
    this.meadow=meadow(this.grass,L);
     this.put(this.grass, [[g, this.grassMat]], L, { chunk: 13, cast: false }); }
  buildPlants(R, atlas) { // scanned ferns, shrubs, rocks, stumps from Poly Haven + glowing flowers
    const parts = (name, o = {}) => { const out = []; const s = A.glb[name].scene; s.updateMatrixWorld(true); s.traverse((m) => { if (!m.isMesh) return; const g = m.geometry.clone(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (!['position', 'normal', 'uv'].includes(k)) { g.deleteAttribute(k); continue; } const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let q = 0; q < a.itemSize; q++) f[i * a.itemSize + q] = a.getComponent(i, q); g.setAttribute(k, new T.BufferAttribute(f, a.itemSize)); } g.applyMatrix4(m.matrixWorld); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); const sz = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, (b.max.y - b.min.y)); g.scale(1 / sz, 1 / sz, 1 / sz); const mt = m.material.clone(); if (o.leaf) { mt.alphaTest = 0.4; mt.transparent = false; mt.side = T.DoubleSide; mt.depthWrite = true; mt.color.setHex(0xdcefd6); } if (mt.map) mt.map.anisotropy = A.aniso; if (o.rgb) { mt.color.setRGB(...o.rgb); mt.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat gl=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(vec3(gl)*vec3(.97,1.,1.02),diffuseColor.rgb,.3);'); }; mt.customProgramCacheKey = () => 'rock'; } out.push([g, mt]); }); return out; };
    const rocks = [...parts('rock_moss_set_01', { rgb: [1.5, 1.62, 1.75] }), ...parts('rock_moss_set_02', { rgb: [1.5, 1.62, 1.75] })], big = parts('namaqualand_boulder_02', { rgb: [0.95, 1.2, 1.5] }), fern = parts('fern_02', { leaf: true }), shrub = parts('shrub_02', { leaf: true }), stump = parts('tree_stump_01'); const L = rocks.map(() => []), LB = [], LF = fern.map(() => []), LS = shrub.map(() => []), LT = [];
    for (let i = 0; i < 9000; i++) { const x = R.r(-HALF - 8, HALF + 8), z = R.r(-HALF - 10, HALF + 5), d = walkSdf(x, z), rd = riverDist(x, z); const y = groundY(x, z) - 0.06; if (SPOTS.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[3] + 0.3)) continue; if (d > 0.15 && d < 1.5) { if (R.n() < 0.26 * smooth(0.36, 0.56, fbm(x * 0.14 + 30, z * 0.14, 2)) * 2) { const h = R.n() < 0.35 ? R.r(1.9, 3) : R.r(0.7, 1.5); L[(R.n() * rocks.length) | 0].push({ x, y: y - h * 0.28, z, s: h, ry: R.r(0, 6.28), rx: R.r(-0.2, 0.2) }); } else if (R.n() < 0.3) LF[(R.n() * fern.length) | 0].push({ x, y, z, s: R.r(1.1, 1.85), ry: R.r(0, 6.28) }); } else if (d > 1.5 && R.n() < 0.16) { R.n() < 0.6 ? LS[(R.n() * shrub.length) | 0].push({ x, y, z, s: R.r(1, 1.9), ry: R.r(0, 6.28) }) : LB.push({ x, y: y - 0.3, z, s: R.r(1.4, 3), ry: R.r(0, 6.28) }); } else if (d < -0.3 && laneDist(x, z) > 0.1 && R.n() < 0.05 && rd > RIVER_HW + 0.5) { LF[(R.n() * fern.length) | 0].push({ x, y, z, s: R.r(0.6, 1), ry: R.r(0, 6.28) }); } else if (rd < RIVER_HW + 0.6 && rd > RIVER_HW - 1.4 && laneDist(x, z) > 0.6 && pitDist(x, z) > 0.5 && R.n() < 0.3) L[(R.n() * rocks.length) | 0].push({ x, y: y - 0.08, z, s: R.r(0.3, 0.75), ry: R.r(0, 6.28) }); if (d > 1.2 && d < 5 && R.n() < 0.02 && LT.length < 40) LT.push({ x, y: y - 0.1, z, s: R.r(1, 1.7), ry: R.r(0, 6.28) }); }
    LF.forEach((list, i) => {
      LF[i] = list.filter(({ x, z }) => baseDist(x,z) > -.15 && pitDist(x,z) > -.15);
    });
    rocks.forEach((p, i) => this.put(this.group, [p], L[i], { chunk: 48 })); this.put(this.group, big, LB, { chunk: 48 }); fern.forEach((p, i) => this.put(this.group, [p], LF[i], { chunk: 48, cast: false })); shrub.forEach((p, i) => this.put(this.group, [p], LS[i], { chunk: 48, cast: false })); this.put(this.group, stump, LT, { chunk: 60 }); if (atlas) {
      for (const list of [...L, ...LS, ...LF, LB, LT]) {
        for(const item of list) atlas.stamp(item.x, item.z, item.s * .88, .62);
      }
    }
    const LL = [[], [], []]; for (let i = 0; i < 4700; i++) { const x = R.r(-HALF, HALF), z = R.r(-HALF, HALF), d = walkSdf(x, z); if (d > 2.4 || (d > 0.1 && d < 1.2) || laneDist(x, z) < 0.3 || riverDist(x, z) < RIVER_HW + 0.8 || baseDist(x, z) < 0.5 || pitDist(x, z) < 0.5 || fbm(x * 0.2 + 9, z * 0.2, 2) < 0.56) continue; LL[(fbm(x * 0.07, z * 0.07, 2) * 9 | 0) % 3].push({ x, y: groundY(x, z), z, s: R.r(0.7, 1.3), ry: R.r(0, 6.28) }); }
    const palette=[0x75adff,0xff6299,0xffae4a];
    this.flowerMats=palette.map(()=>leafMat(null,{
      color:0xffffff,alphaTest:0,userK:.56,lowBed:true,roughness:.61,emissive:0x695a73,emissiveIntensity:.12
    }));
    LL.forEach((list,i)=>this.put(this.group,[[crocus(palette[i]),this.flowerMats[i]]],
      list,{chunk:40,cast:false}));
  }
}
