/** Assembles the battlefield: terrain, water, vegetation, architecture, decals, lighting themes and ambient life. */
import * as T from 'three';
import { TOWERS, BASES, FOUNTAINS, DRAGON_PIT, OVERLORD_PIT, LANES, LANE_KEYS, LANE_HW, walkSdf, laneDist, riverDist, RIVER_HW, OBSTACLES, HALF, baseDist, pitDist, CAMPS, NEUTRAL, pathDist, lanePoint, LANE_LEN } from '../sim/map.js';
import { buildTerrain, groundAtlas, Water, noiseTexture, groundY, shared } from './terrain.js';
import { Foliage } from './foliage.js';
import { Batch, place, mul, mats, fadeMats, box, crystalGeo, crystalMat, prism, lathe, tube, column, dragonColumn, lantern, hall, pagoda, arch, bridge, railing, roof, towerGeometry, rubbleGeometry, crystalBase, steps } from './archkit.js';
import { A, pbr } from './assets.js';
import { GardenVisibility } from './culling.js';
import { crown } from './crown.js';
import { lumina } from './lumina.js';
import { stargates } from './stargates.js';
import { wingedFlock } from './wings.js';
import { Skyflowers } from './skyflowers.js';
import { leviathan } from './leviathan.js';
import { citadel } from './citadel.js';
import { firmament, horizon } from './firn.js';
import { blooms } from './blooms.js';
import { shoals } from './riverlife.js';
import { guardian } from './guardian.js';
import { festival } from './festival.js';
import { moonshower } from './moonshower.js';
import { valleyLights } from './lights.js';
import { buildLandmarks } from './landmarks.js';
import { Rand, smooth, lerp } from './noise.js';

export const THEMES = {
  dawn: { name: '峡谷晨曦', hdr: 'day', env: 0.62, sun: 0xffedd2, sunI: 3.7, dir: [-0.55, 0.95, 0.42], hemi: [0xcfe2ff, 0x6c7862, 0.68], exp: 1.32, haze: [0.62, 0.76, 0.88], hz: 0.4, tint: [1.0, 1.0, 1.0], lift: [0.0, 0.008, 0.018], sat: 1.1, bloom: 0.36, petals: 0xffd2e2, pn: 0.5, fire: 0.15, wind: 1 },
  dusk: { name: '黄金黄昏', hdr: 'dusk', env: 0.62, sun: 0xffc48c, sunI: 3.7, dir: [-0.72, 0.8, 0.3], hemi: [0xbccbe6, 0x6c6a5c, 0.85], exp: 1.28, haze: [0.95, 0.74, 0.58], hz: 0.42, tint: [1.0, 1.0, 0.95], lift: [0.004, 0.006, 0.012], sat: 1.06, bloom: 0.42, petals: 0xffc07a, pn: 0.5, fire: 0.5, wind: 1 },
  moon: { name: '月光峡谷', hdr: 'night', env: 0.95, sun: 0xa4c0ff, sunI: 2.5, dir: [-0.45, 0.9, 0.5], hemi: [0x9db8f5, 0x3a4862, 0.95], exp: 1.5, haze: [0.1, 0.18, 0.36], hz: 0.45, tint: [0.92, 0.99, 1.08], lift: [0.0, 0.01, 0.035], sat: 1.02, bloom: 0.55, petals: 0xbfd8ff, pn: 0.3, fire: 1, wind: 0.8 },
  star: { name: '梦幻星空', hdr: 'night', env: 0.95, sun: 0xcfc4ff, sunI: 2.5, dir: [0.5, 0.9, 0.35], hemi: [0xb4b0ee, 0x3c4a60, 0.9], exp: 1.5, haze: [0.2, 0.15, 0.38], hz: 0.5, tint: [0.95, 0.97, 1.07], lift: [0.01, 0.004, 0.028], sat: 1.06, bloom: 0.6, petals: 0xd9b0ff, pn: 0.7, fire: 1, wind: 0.8 },
  sakura: { name: '樱花秘境', hdr: 'day', env: 0.64, sun: 0xffebe2, sunI: 3.3, dir: [-0.35, 1, 0.5], hemi: [0xeae2ee, 0x787a70, 0.7], exp: 1.32, haze: [0.94, 0.8, 0.86], hz: 0.42, tint: [1.02, 0.995, 1.01], lift: [0.015, 0.006, 0.018], sat: 1.06, bloom: 0.38, petals: 0xffb3d1, pn: 1.6, fire: 0.2, wind: 1.35, blossom: true },
  ancient: { name: '远古神域', hdr: 'overcast', env: 0.9, sun: 0xfff0d2, sunI: 3.5, dir: [0.55, 0.95, 0.45], hemi: [0xd2e4f2, 0x74806c, 0.9], exp: 1.4, haze: [0.68, 0.8, 0.74], hz: 0.45, tint: [1.0, 1.005, 0.97], lift: [0.004, 0.01, 0.014], sat: 1.06, bloom: 0.36, petals: 0xffe9a0, pn: 0.4, fire: 0.7, wind: 0.9 },
};

// Palette values are linear light except for authored hex colours.
THEMES.sunset = { ...THEMES.dawn, name:'流霞仙境', hdr:'dusk', blossom:true, petals:0xffbd9f,
  env:.53, sun:0xffd196, sunI:4.85, dir:[-.86,.79,-.62], hemi:[0x9eceff,0x6d607c,1.1],
  exp:1.29, haze:[.44,.61,.74], hz:.75, lift:[.004,.01,.02], tint:[.99,1,1.03], sat:1.13,
  bloom:.34, pn:1.5, fire:.87, wind:1.18, mist:1.34 };
THEMES.aurora = { ...THEMES.sunset, name:'星潮大典', hdr:'night',
  env:.42, sun:0x9fdaff, sunI:3.94, dir:[-.64,.77,-.8], hemi:[0xa7bfff,0x9155a2,.56],
  haze:[.052,.105,.272], hz:.66, lift:[.008,.012,.027], petals:0xff97b2,
  exp:1.13, tint:[1.06,1.01,1.045], sat:1.19, bloom:.49, pn:1.77, fire:1, wind:1.15, mist:.96 };
const palettes = {
  dawn:   [0xffdfae,4.4,[-.72,.82,-.62],.5, [0x93caff,0x72617a,.92],1.25,1.1],
  ancient:[0xffd390,4.7,[-.8,.83,-.6],.61,[0x93c8ff,0x655b7d,.87],1.26,1.28],
  dusk:   [0xffb170,4.9,[-.84,.65,-.41],.62,[0x96aaff,0x694573,1.15],1.28,1.25],
  moon:   [0x97c6ff,3.35,[-.48,.74,-.75],.9,[0x91b4fd,0x544685,.77],1.27,.92],
  star:   [0xd5b3ff,3.3,[.6,.73,-.61],.8,[0x9baffe,0x784486,.74],1.31,1.12],
  sakura: [0xffdbd4,4.1,[-.6,.93,-.5],.48,[0xadcdfd,0xa56089,.92],1.22,1.32]
};
for(const [key,[sun,sunI,dir,env,hemi,exp,mist]] of Object.entries(palettes)){
  Object.assign(THEMES[key],{sun,sunI,dir,env,hemi,exp,mist,hz:.71});
}

function mandala(N, col, seed = 1, ring = 12) { // ornate engraved circle, returns a CanvasTexture with alpha
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.translate(N / 2, N / 2); g.scale(N / 1000, N / 1000); g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round'; const circ = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }; circ(484, 9); circ(466, 3); circ(392, 5); circ(380, 2); circ(250, 6); circ(238, 2); circ(112, 6);
  const rep = (n, f, o = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + o) / n) * Math.PI * 2); f(i); g.restore(); } }; rep(ring * 2, () => { g.lineWidth = 5; g.beginPath(); for (let t = 0; t < 1; t += 0.04) { const a = t * 9, r = 22 * (1 - t * 0.85); g.lineTo(430 + Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.beginPath(); g.arc(429, 0, 31, -1, 1); g.stroke(); }); rep(ring, () => { g.lineWidth = 4; g.beginPath(); g.moveTo(255, 0); g.bezierCurveTo(300, 60, 345, 46, 374, 0); g.bezierCurveTo(345, -46, 300, -60, 255, 0); g.stroke(); g.beginPath(); g.moveTo(280, 0); g.lineTo(352, 0); g.stroke(); g.beginPath(); g.arc(316, 0, 11, 0, 7); g.fill(); }); rep(ring, () => { g.lineWidth = 4; g.beginPath(); g.moveTo(258, 0); g.quadraticCurveTo(320, 30, 376, 8); g.stroke(); g.beginPath(); g.arc(300, 0, 5, 0, 7); g.fill(); }, 0.5);
  rep(8, () => { g.lineWidth = 6; g.beginPath(); g.moveTo(118, 0); g.lineTo(176, 26); g.lineTo(232, 0); g.lineTo(176, -26); g.closePath(); g.stroke(); }); rep(8, (i) => { const b = (i * 7 + seed) % 8; for (let k = 0; k < 3; k++) { const y = -18 + k * 18; g.lineWidth = 8; g.beginPath(); if (b & (1 << k)) { g.moveTo(170 + k * 14, -20); g.lineTo(170 + k * 14, 20); } else { g.moveTo(170 + k * 14, -20); g.lineTo(170 + k * 14, -5); g.moveTo(170 + k * 14, 5); g.lineTo(170 + k * 14, 20); } g.stroke(); void y; } }, 0.5); g.lineWidth = 7; g.beginPath(); for (let t = 0; t <= 1; t += 0.02) { const a = t * Math.PI; g.lineTo(Math.cos(a) * 92 * (t < 0.5 ? 1 : 1), Math.sin(a) * 92); } g.stroke(); g.beginPath(); g.arc(46, 0, 46, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(-46, 0, 46, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(46, 0, 12, 0, 7); g.fill(); g.beginPath(); g.arc(-46, 0, 12, 0, 7); g.fill(); circ(95, 7);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = A.aniso; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
function bannerMat(color, glyph) { const c = document.createElement('canvas'); c.width = 128; c.height = 384; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, color[0]); gr.addColorStop(1, color[1]); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 330); g.lineTo(64, 384); g.lineTo(0, 330); g.fill(); g.strokeStyle = '#ffd98a'; g.lineWidth = 7; g.beginPath(); g.moveTo(10, 8); g.lineTo(10, 324); g.lineTo(64, 370); g.lineTo(118, 324); g.lineTo(118, 8); g.stroke(); g.fillStyle = '#ffe2a0'; g.font = '700 82px "STKaiti","KaiTi",serif'; g.textAlign = 'center'; g.fillText(glyph, 64, 130); g.lineWidth = 4; g.beginPath(); g.arc(64, 220, 34, 0, 7); g.stroke(); g.beginPath(); g.arc(64, 220, 20, 0, 7); g.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, alphaTest: 0.5, roughness: 0.75 }); m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 bw=instanceMatrix[3]; float dr=(1.-uv.y); transformed.z+=sin(uTime*2.2+bw.x+dr*4.5)*.2*dr; transformed.x+=sin(uTime*1.3+bw.z+dr*2.)*.07*dr;`); }; return m; }

function ringGeo(r, w) { const p = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([a, b]) => new T.Vector2(r + a * w * 0.5, b * w * 1.5)); const g = new T.LatheGeometry(p, 48).toNonIndexed(); g.computeVertexNormals(); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer; this.root = new T.Group(); scene.add(this.root); this.towers = new Map(); this.anim = []; this.pm = new T.PMREMGenerator(renderer); this.envs = {};
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 3.15; this.shadowR = 30; scene.add(this.sun, this.sun.target); this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 0.5); scene.add(this.hemi);
    this.bounce = new T.DirectionalLight(0xb9dbff,.49);
    this.bounce.position.set(.48,.32,1);
    scene.add(this.bounce);
    this.focus = new T.Vector3(); this.setShadow(2048, 30);
  }
  setShadow(size, r) { this.shadowR = r; const s = this.sun.shadow, c = s.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 150; c.updateProjectionMatrix(); if (size && s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } }
  async build(step = async () => {}) {
    const atlas = groundAtlas(); this.noise = noiseTexture(256); await step('塑造山川地形'); this.root.add(this.terrain = buildTerrain(atlas)); this.terrain.traverse((o) => { if (o.isMesh) o.renderOrder = 1; }); /* after other opaque geometry so covered ground is never shaded */ await step('引流成河'); this.water = new Water(this.noise, atlas); this.root.add(this.water.group);
    await step('栽种竹林与樱花'); this.foliage = new Foliage(); this.foliage.build(atlas); this.root.add(this.foliage.group); await step('筑起宫阙与神坛'); this.buildProps(atlas); this.buildDecals(); this.buildScenery(); this.buildAmbience(); this.root.add(this.spirits=valleyLights());
    this.root.add(this.shower=moonshower(this.water.mat.uniforms.hm));
    this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.spirits.add(this.carp=shoals(),this.flowers=blooms(this.foliage.boughs));
    this.visibility=new GardenVisibility(this.foliage.group,this.flowers);
  }
  buildProps(atlas) {
    for (const t of TOWERS) {
      const r = t.tier === 4 ? 5.5 : 2.4 * (1 + .08 * (t.tier - 1));
      atlas.stamp(t.x, t.z, r + 1.65, .72, 0, (r-.2)/(r+1.65));
    }
    const markers=[];
    const light = (x,z) => {
      markers.push([x,z]);
      atlas.stamp(x, z, 1.1, .56, 0, .35);
      atlas.stamp(x, z, 3.2, .85, 3);
    };
    const B = new Batch(36), R = new Rand(5), banB = [], banR = [];
    for (const lane of LANE_KEYS) { const L = LANE_LEN[lane].total; for (let s = 24; s < L - 24; s += 1.15) { const p = lanePoint(lane, s), q = lanePoint(lane, s + 0.4), l = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = (q.x - p.x) / l, nz = (q.z - p.z) / l; for (const sd of [1, -1]) { const o = LANE_HW[lane] - 0.15, x = p.x - nz * o * sd, z = p.z + nx * o * sd; if (walkSdf(x, z) < -1.4 || riverDist(x, z) < RIVER_HW || R.n() < 0.07 || pathDist(x, z) < 1) continue; const ry = Math.atan2(nx, nz), y = groundY(x, z), cc = R.pick([0xb4babc, 0xa8aeb1, 0xbcbfbb]); if (Math.round(s / 1.15) % 9 === 0) { B.add('stone', box(0.52, 0.8, 0.52, 0.07), place(x, y + 0.24, z, ry), 0xc6cccd); B.add('stone', prism(4, 0.4, 0.16, 0.2, Math.PI / 4), place(x, y + 0.73, z, ry), 0x9fa8ab); } else B.add('stone', box(0.4, 0.4, 1.16, 0.07), place(x, y + 0.08, z, ry + R.r(-0.02, 0.02), 1, 0, R.r(-0.03, 0.03)), cc); }
      const k = Math.round((s - 24) / 1.15); if (k % 13 === 6) for (const sd of [1, -1]) { const o = LANE_HW[lane] + 0.75, x = p.x - nz * o * sd, z = p.z + nx * o * sd; if (walkSdf(x, z) < 0.15 || riverDist(x, z) < RIVER_HW + 1) continue; light(x, z); lantern(B, place(x, groundY(x, z) + 0.1, z, 0, 1.15), 'glowG'); } } }
    for (const [i, b] of BASES.entries()) { // plaza rim: dragon columns, banners, rails
      const gl = i ? 'glowR' : 'glowB'; for (let k = 0; k < 36; k++) { const a = (k / 36) * 6.283, x = b.x + Math.cos(a) * 18.9, z = b.z + Math.sin(a) * 18.9; if (Math.max(Math.abs(x), Math.abs(z)) > HALF + 1) continue; const solid = walkSdf(b.x + Math.cos(a) * 20.2, b.z + Math.sin(a) * 20.2) > 0.4; if (!solid || Math.hypot(x-FOUNTAINS[i].x,z-FOUNTAINS[i].z)<9.3) continue; let y = groundY(x, z); if (k % 3 === 0) { dragonColumn(B, place(x, y - 0.1, z, -a), 4.2, 0.36, gl, i ? 0xd9c0ac : 0xffffff); y=groundY(b.x+Math.cos(a+.087)*18.95,b.z+Math.sin(a+.087)*18.95); (i ? banR : banB).push([b.x + Math.cos(a + 0.087) * 18.8, y + 3.6, b.z + Math.sin(a + 0.087) * 18.8, Math.atan2(-Math.cos(a), -Math.sin(a))]); column(B, place(b.x + Math.cos(a + 0.087) * 18.95, y, b.z + Math.sin(a + 0.087) * 18.95), 4, 0.07, { key: 'gold', bands: false }); } else railing(B, place(x, y, z, Math.PI / 2 - a), 3.1, 0.9); } 
      const f = FOUNTAINS[i];
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.283 + 0.39;
        const x = f.x + Math.cos(a) * 6.6, z = f.z + Math.sin(a) * 6.6;
        const y = groundY(x,z);
        if (y > groundY(f.x,f.z)+.37) {
          B.add('stone',prism(8,.91,.81,1.65),place(x,y-.80,z,a),0x4c626d);
        }
        B.add(i ? 'crysR' : 'crysB', crystalGeo(0.3, 2 + (k % 2), 6), place(x, y + 0.14, z, a, 1, Math.sin(a) * 0.22, -Math.cos(a) * 0.22));
        atlas.stamp(x,z,1.24,.68,0,.51);
        B.add('stone',prism(8,.86,.74,.43),place(x,y+.10,z,a),0x617982);
        B.add('gold',prism(8,.748,.728,.061),place(x,y+.32,z,a));
        B.add(i?'roofR':'roofB',prism(8,.63,.53,.21),place(x,y+.431,z,a));
        B.add('gold',prism(8,.545,.46,.084),place(x,y+.56,z,a));
        B.add(gl,prism(8,.423,.395,.065),place(x,y+.618,z,a)); } }
    for (const [pi, p] of [DRAGON_PIT, OVERLORD_PIT].entries()) { for (const o of OBSTACLES) if (Math.hypot(o.x - p.x, o.z - p.z) < 12) dragonColumn(B, place(o.x, groundY(o.x, o.z) - 0.7, o.z, 0), pi ? 4.4 : 5, 0.5, pi ? 'glowG' : 'glowB', pi ? 0xc8bca4 : 0xeef4f2); for (let k = 0; k < 26; k++) { const a = (k / 26) * 6.283; const x = p.x + Math.cos(a) * 8, z = p.z + Math.sin(a) * 8; B.add('sand', box(1.9, 0.5, 0.9, 0.08), place(x, -0.12, z, Math.PI / 2 - a), k % 3 ? 0xffffff : 0xd8e0d0); } for (let k = 0; k < 10; k++) { const a = R.r(0, 6.28), d = R.r(11.3, 13.5), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (walkSdf(x, z) < 0.5) continue; B.add(pi ? 'crysV' : 'crysB', crystalGeo(R.r(0.25, 0.55), R.r(1.4, 3), 6), place(x, groundY(x, z) - 0.3, z, a, 1, R.r(-0.3, 0.3), R.r(-0.3, 0.3))); } if (pi) for (let k = 0; k < 5; k++) { const a = R.r(0, 6.28), d = 12.6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (walkSdf(x, z) < 0.6) continue; const h = R.r(1.5, 3.5); B.add('sand', lathe([[0, 0], [0.7, 0], [0.7, 0.3], [0.5, 0.4], [0.46, h], [0, h]], 12), place(x, groundY(x, z) - 0.2, z, 0, 1, R.r(-0.1, 0.1), R.r(-0.1, 0.1)), 0xb8c0a4); } }
    for (const c of CAMPS) { if (c.epic || c.side === NEUTRAL) continue; const buff = c.type === 'azure' || c.type === 'ember', gl = c.type === 'azure' ? 'crysB' : c.type === 'ember' ? 'crysR' : c.type === 'bird' ? 'crysG' : null; for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283 + R.r(-0.1, 0.1), d = c.r + 0.5, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (walkSdf(x, z) < 0.15) continue; const y = groundY(x, z); if (k % 2 === 0) { const h = R.r(1.4, 2.8); B.add('sand', box(0.75, h, 0.6, 0.1), place(x, y + h * 0.35, z, -a, 1, R.r(-0.12, 0.12), R.r(-0.12, 0.12)), 0xb4bea2); if (buff) B.add(gl === 'crysB' ? 'glowB' : 'glowR', box(0.1, h * 0.5, 0.64, 0.02), place(c.x + Math.cos(a) * (d - 0.03), y + h * 0.4, c.z + Math.sin(a) * (d - 0.03), -a)); } else if (gl) B.add(gl, crystalGeo(R.r(0.12, 0.3), R.r(0.7, 1.7), 6), place(x, y - 0.1, z, a, 1, R.r(-0.4, 0.4), R.r(-0.4, 0.4))); } }
    for (const [x, z, r] of [[-8.6, -2.2, 0.6], [-2.2, -8.6, 0.6], [8.6, 2.2, 3.7], [2.2, 8.6, 3.7]]) { light(x, z);
      const y = groundY(x,z);
      B.add('stone',prism(8,1.08,.98,.35),place(x,y+.06,z,r),0x677989);
      B.add('gold',prism(8,1,.98,.061),place(x,y+.221,z,r));
      lantern(B, place(x,y+.25,z,r,1.45),'glowG'); }
    buildLandmarks(B);
    this.lanternSites=markers;
    this.festival=festival(B,this.foliage.boughs,markers);
    this.landmarks=B.build();
    this.root.add(this.festival.group,this.landmarks);
    shared.irradiance.value=this.festival.volume; const bg = new T.PlaneGeometry(0.95, 2.9, 4, 12); bg.translate(0, -1.45, 0.14); for (const [L, m] of [[banB, bannerMat(['#12607e', '#0b3550'], '苍')], [banR, bannerMat(['#a0271c', '#5a120e'], '炎')]]) { const im = new T.InstancedMesh(bg, m, L.length); L.forEach((p, i) => im.setMatrixAt(i, place(...p))); im.castShadow = true; im.computeBoundingSphere(); this.root.add(im); }
    this.geoT = [0, 1].map((t) => [1, 2, 3].map((i) => towerGeometry(t, i))); this.rub = [0, 1].map(rubbleGeometry); this.cbase = [0, 1].map(crystalBase); this.guardians=[0,1].map(guardian);
  }
  addTower(u) { // u: sim tower unit
    const g = new T.Group(); g.position.set(u.x, groundY(u.x, u.z), u.z); const M = fadeMats(), cm = u.team ? M.crysR : M.crysB, e = { u, g, dead: false, spin: [], t: 0 }; if (u.tier === 4) { e.body = this.cbase[u.team].clone(); e.guardian=this.guardians[u.team].clone(); e.body.add(e.guardian); const c = new T.Mesh(crystalGeo(1.5, 5.6, 6, 0.42), cm); c.position.y = 2.3; crown(e); c.castShadow = true; e.core = c; e.coreY = 2.3; g.add(c); for (let i = 0; i < 6; i++) { const s = new T.Mesh(crystalGeo(0.2, 0.9, 5), cm); s.userData.o = i; e.spin.push(s); g.add(s); } for (let i = 0; i < 1; i++) { const r = new T.Mesh(ringGeo(2.55, 0.08), M.gold); r.position.y = 5 + i * 0.4; r.castShadow = true; r.geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(r.geometry.attributes.position.count * 3).fill(1), 3)); (e.rings ??= []).push(r); g.add(r); } }
    else { e.body = this.geoT[u.team][u.tier - 1].clone(); const s = 1 + (u.tier - 1) * 0.08, c = new T.Mesh(crystalGeo(0.6, 2.2, 6, 0.4), cm); c.position.y = 5.75 * s; crown(e); for (let i = 0; i < 1; i++) { const r = new T.Mesh(ringGeo(0.98, 0.06), M.gold); r.position.y = 6.7 * s; r.castShadow = true; (e.rings ??= []).push(r); g.add(r); } c.castShadow = true; e.core = c; e.coreY = 5.75 * s; g.add(c); for (let i = 0; i < 3; i++) { const q = new T.Mesh(crystalGeo(0.1, 0.42, 5), cm); q.userData.o = i; e.spin.push(q); g.add(q); } } g.add(e.body); this.root.add(g); this.towers.set(u.id, e); return e; }
  pulseTower(id) { const e = this.towers.get(id); if (e) e.hot = 1; }
  killTower(id) { const e = this.towers.get(id); if (!e || e.dead) return; e.dead = true; e.t = 0; const r = this.rub[e.u.team].clone(); if (e.u.tier < 4) { e.g.add(r); r.visible = false; e.rubble = r; } }
  clearTowers() { for (const e of this.towers.values()) { e.g.traverse((o) => o.geometry?.dispose()); e.beam?.material.dispose(); this.root.remove(e.g); } this.towers.clear(); }
  buildDecals() {
    const mk = (t, size, x, z, o = {}) => { const g = new T.PlaneGeometry(size, size, 24, 24); g.rotateX(-Math.PI / 2); if (o.ry) g.rotateY(o.ry); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i) + x, p.getZ(i) + z) + 0.035); g.computeVertexNormals(); const m = new T.Mesh(g, o.mat || new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, metalness: 0.85, roughness: 0.36, ...o.m })); m.position.set(x, 0, z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.root.add(m); return m; };
    const INLAY = { color: 0x6a675f, opacity: 0.4, metalness: 0.1, roughness: 0.7 }; const gold = mandala(1024, '#ffd27a', 3), dark = mandala(1024, '#e8a24e', 5, 16); mk(gold, 18, -54, 54, { m: INLAY }); mk(dark, 18, 54, -54, { m: INLAY });  mk(gold, 8.2, 0, 0, { ry: Math.PI / 4, m: { color:0xbfb497,opacity:.52,metalness:.42,roughness:.57 } }); const rb = mandala(512, '#7df0ff', 2), rr = mandala(512, '#ff8a5a', 6), rv = mandala(1024, '#cdb0ff', 4, 14), rc = mandala(1024, '#9ff4ff', 7, 14); const glow = (t, o = 1) => ({ m: { metalness: 0, roughness: 1, color: 0x000000, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o } }); mk(rb, 12, -63.5, 63.5, glow(rb, .72)); mk(rr, 12, 63.5, -63.5, glow(rr, .72)); mk(rc, 14.2, DRAGON_PIT.x, DRAGON_PIT.z, glow(rc, 0.28)); mk(rv, 14.2, OVERLORD_PIT.x, OVERLORD_PIT.z, glow(rv, 0.28)); for (const c of CAMPS) if (c.type === 'azure' || c.type === 'ember') mk(c.type === 'azure' ? rb : rr, 6.4, c.x, c.z, glow(c.type === 'azure' ? rb : rr, 0.24));
  }
  buildScenery() {
    const B = new Batch(60); const put = (x, z, ry, s = 1, y = null) => place(x, y ?? groundY(x, z) - 0.3, z, ry, s);
    hall(B, put(55, -80.5, 0, 1.15, 2), 17, 8, 'roofR', 'crysR', 3); hall(B, put(88, -60, -Math.PI / 2, 1, 1.2), 12, 7, 'roofR', 'crysR', 2); pagoda(B, put(76, -83, 0, 1.4, 2), 2.6, 6, 'roofR'); pagoda(B, put(38, -82, 0, 1.1, 2.4), 2.2, 5, 'roofR');
    hall(B, put(-80.5, 53, Math.PI / 2, 1.15, 2), 17, 8, 'roofB', 'crysB', 3); pagoda(B, put(-83, 71, 0, 1.4, 2), 2.6, 6, 'roofB'); pagoda(B, put(-81, 34, 0, 1.1, 2.2), 2.2, 5, 'roofB'); arch(B, put(-74, 24, Math.PI / 2, 1, 2), 5, 5.5, 'roofB'); arch(B, put(24, -74, 0, 1, 2), 5, 5.5, 'roofR');
    bridge(B, mul(place(-66.2, 0.2, -66.2, Math.PI * 0.25)), 15, 2.2, 1.6); pagoda(B, put(-20, -80, 0, 1, null), 1.8, 4, 'roofG'); pagoda(B, put(-84, -20, 0, 1), 1.8, 4, 'roofG'); pagoda(B, put(82, 14, 0, 1.2), 2, 5, 'roofG');
    const g = B.build(); this.root.add(g); // floating islands
    const IB = new Batch(), R = new Rand(8); const isl = [[-20, 34, -118, 1.4], [38, 44, -135, 2], [-70, 40, -112, 1.6], [92, 36, -108, 1.5], [4, 58, -170, 2.6], [-118, 46, -40, 1.8], [120, 42, 0, 1.8]]; for (const [x, y, z, s] of isl) { const g2 = new T.SphereGeometry(6, 22, 14), p = g2.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), n = R.r(0.94, 1.06); p.setXYZ(i, a * n, b > 0 ? b * 0.14 : b * (1.1 + Math.pow(Math.max(0, 1 - Math.hypot(a, c) / 6), 1.2) * 0.9) * n, c * n); } g2.deleteAttribute('uv'); g2.computeVertexNormals(); IB.add('sand', g2, place(x, y, z, 0, s), 0x9fb08a); pagoda(IB, place(x, y + 0.7 * s, z, 0, s * 0.8), 2, 4, s > 1.7 ? 'roofB' : 'roofG'); for (let k = 0; k < 3; k++) IB.add('crysB', crystalGeo(0.4, 2.4), place(x + R.r(-3, 3) * s, y - 5 * s, z + R.r(-3, 3) * s, 0, [s, -s, s])); this.water.addFall(x + 3 * s, z + 5.2 * s, 2.2 * s, 24 * s, 0, y - 24 * s, 0.6); } const ig = IB.build({ cast: false }); this.islands = ig; this.root.add(ig);
    this.water.addFall(-36, -86, 7, 17, 0.1, 0.5); this.water.addFall(-88, -34, 6, 16, Math.PI * 0.5, 0.5); this.water.addFall(24, -92, 6, 20, 0, 1); this.root.add(this.sky=firmament(this.noise)); this.backdrop=horizon(this.noise,this.sky,this.foliage);
    this.root.add(this.backdrop);
    this.wonders=new T.Group();
    this.wonders.visible=false;
    this.root.add(this.wonders,citadel(),lumina(this.noise));
    this.wonders.add(this.pod=leviathan(),this.salute=new Skyflowers(),stargates(this.noise));
  }
  buildAmbience() { // GPU petals / fireflies wrapped around the camera focus, butterflies and birds
    const pts = (n, size, frag, sp) => { const g = new T.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([Math.random() * 60, Math.random() * 16, Math.random() * 60], i * 3); s.set([Math.random(), Math.random()], i * 2); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('seed', new T.BufferAttribute(s, 2)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: shared.time, f: { value: this.focus }, col: { value: new T.Color(1, 1, 1) }, amt: { value: 1 }, px: { value: 900 }, sunCol: shared.sunCol }, vertexShader: `uniform float time,amt,px; uniform vec3 f; attribute vec2 seed; varying vec2 vS; varying float vA; void main(){ vS=seed; vec3 p=position; ${sp} p.xz=mod(p.xz-f.xz+30.,60.)-30.+f.xz; p.y=mod(p.y,16.)+.1; vA=step(seed.y,amt)*smoothstep(0.,1.2,p.y)*smoothstep(16.,12.,p.y); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=${size}*px/-v.z*(.6+seed.x*.8); }`, fragmentShader: frag }); const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o; };
    this.petals = pts(420, '.2', `varying vec2 vS; varying float vA; uniform vec3 col,sunCol; uniform float time; void main(){ vec2 u=gl_PointCoord-.5; float a=time*(1.+vS.x*2.)+vS.y*30.; u=mat2(cos(a),-sin(a),sin(a),cos(a))*u; u.y/=.35+.5*abs(sin(a*.7)); float d=length(u-vec2(0.,u.x*u.x)); if(d>.42||vA<.05) discard; float L=clamp(dot(sunCol,vec3(.33)),.35,.8); gl_FragColor=vec4(col*L*(.75+vS.x*.4),smoothstep(.42,.3,d)*vA*.9); }`, 'float t=time*(.35+seed.x*.3); p.y=p.y-t*1.5+32.*ceil(t); p.x+=t*2.+sin(time*.9+seed.y*40.)*.8; p.z+=cos(time*.7+seed.x*40.)*.8+t*.6;');
    this.flies = pts(350, '.49', `varying vec2 vS; varying float vA; uniform float time; uniform vec3 col; void main(){ float d=length(gl_PointCoord-.5)*2.; float b=pow(max(0.,.5+.5*sin(time*(1.4+vS.x*2.)+vS.y*50.)),3.); float g=exp(-d*d*7.)*b*vA; gl_FragColor=vec4(mix(vec3(1.,.67,.09),vec3(.25,1.,.91),vS.y)*g*2.4,g); }`, 'p.x+=sin(time*.4+seed.y*50.)*1.6; p.y=1.+p.y*.3+sin(time*.6+seed.x*40.)*.6; p.z+=cos(time*.35+seed.x*50.)*1.6;'); this.flies.material.blending = T.AdditiveBlending; this.root.add(this.petals, this.flies);
    const fl = (n,crane,fn) => {
      const im=wingedFlock(n,crane);
      this.root.add(im);
      this.anim.push(t=>im.userData.update(fn,t,this.flockView,this.cameraPosition));
    };
    const R = new Rand(44), home = []; while (home.length < 46) { const x = R.r(-66, 66), z = R.r(-66, 66); if (walkSdf(x, z) < 1 && laneDist(x, z) > 0 && riverDist(x, z) > 5) home.push([x, groundY(x, z) + 1, z, R.r(0, 9)]); } fl(46, false, (t, i) => { const h = home[i], a = t * 0.5 + h[3]; return place(h[0] + Math.sin(a) * 2 + Math.sin(a * 2.7) * 0.6, h[1] + Math.sin(a * 1.9) * 0.6, h[2] + Math.cos(a * 0.8) * 2, a * 1.3, 0.5); }); fl(18, true, (t, i) => { const g = i % 3, a = t * 0.05 * (1 + g * 0.2) + g * 2 + (i * 0.02), r = 70 + g * 22 + (i % 5) * 3; return place(Math.cos(a) * r, 26 + g * 7 + Math.sin(t + i) * 0.8 + (i % 4), Math.sin(a) * r - 20, -a, 3.6); });
  }
  async setTheme(key) {
    const t = THEMES[key] || THEMES.dawn;
    const version=this.pendingTheme=(this.pendingTheme||0)+1;
    const hdr = await A.loadHdr(t.hdr);
    if(this.pendingTheme!==version) return this.theme;
    this.theme = t; this.themeKey = key;
    shared.lampPower.value=key==='aurora'?1.53:t.hdr==='night'?.91:.47;
    this.bounce.color.set(key==='aurora'?0xffbc93:t.hdr==='night'?0x95aaff:0xa8cbff);
    this.bounce.intensity=key==='aurora'?.52:t.hdr==='night' ? .39 : .51; this.envs[t.hdr] ??= this.pm.fromEquirectangular(hdr).texture; const s = this.scene; s.environment = this.envs[t.hdr]; s.environmentIntensity = t.env; s.background=null;
    this.sky.material.uniforms.daylight.value=t.hdr==='night'?0:t.hdr==='dusk'?2:1;
    this.sky.material.uniforms.skyTint.value.setRGB(...t.haze); this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.sunDir = new T.Vector3(...t.dir).normalize(); shared.sunDir.value.copy(this.sunDir); shared.sunCol.value.set(t.sun).multiplyScalar(t.sunI / 3.9); this.hemi.color.set(t.hemi[0]); this.hemi.groundColor.set(t.hemi[1]); this.hemi.intensity = t.hemi[2]; shared.wind.value = t.wind; this.petals.material.uniforms.col.value.set(t.petals); this.petals.material.uniforms.amt.value = t.pn / 1.6; this.flies.material.uniforms.amt.value = t.fire; const f = this.foliage.mats; f.leaf.color.set(t.blossom ? 0xffd0dd : t.petals === 0xffc07a ? 0xb9a468 : 0x86ad72); f.leaf.map = t.blossom ? this.foliage.texs.sakura : this.foliage.texs.leaf;
    const em = t.hdr === 'night' ? 1.5 : 1; this.foliage.flowerMats.forEach((m) => (m.emissiveIntensity = 0.12 * em * em)); this.dirty = true; return t;
  }
  grade(u) { const t = this.theme; u.exposure.value = t.exp; u.hazeCol.value.setRGB(...t.haze); u.haze.value = t.hz; u.tint.value.set(...t.tint); u.lift.value.set(...t.lift); u.sat.value = t.sat; u.bloom.value = t.bloom; u.contrast.value=1.115; u.vig.value=.355; }
  update(dt, focus, time, camera, battleStep=dt) {
    this.cameraPosition = camera?.position;
    if(camera)this.foliage.update(camera);
    this.shower.visible=!!camera && camera.position.y<48 && this.weather>0 && !this.calm && this.themeKey==='aurora';
    this.flockView = camera ? this.visibility.frustum.setFromProjectionMatrix(
      this.visibility.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)) : null;
    this.focus.copy(focus); shared.time.value = time; const r = this.shadowR, d = this.sunDir; // snap the shadow frustum to texels so static shadows do not shimmer
    const tx = (r * 2) / this.sun.shadow.mapSize.x, up = new T.Vector3(0, 1, 0), sx = new T.Vector3().crossVectors(up, d).normalize(), sy = new T.Vector3().crossVectors(d, sx); const c = focus.clone(); const a = Math.round(c.dot(sx) / tx) * tx, b = Math.round(c.dot(sy) / tx) * tx, e = c.dot(d); c.set(0, 0, 0).addScaledVector(sx, a).addScaledVector(sy, b).addScaledVector(d, e); this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(d, 75); this.sun.target.updateMatrixWorld();
    for (const f of this.anim) f(time);
    if(this.wonders.visible){
      this.pod.userData.update(time);
      this.salute.update(dt);
    }
    dt=battleStep;
    for (const t of this.towers.values()) {
      const u = t.u;
      if(t.guardian){
        const d=t.guardian,phase=u.team*Math.PI;
        // Reset the full Euler tuple. A cloned half turn can decompose as (π,0,π).
        d.rotation.set(0,phase+.092*Math.sin(time*.6),.035*Math.cos(time*.84+phase),'YXZ');
        d.position.y=.15*Math.sin(time*1.1)+(t.dead?t.t*t.t*1.7:0);
        d.visible=!t.dead||t.t<2.12;
      }
      if (t.dead) { t.t += dt; const k = t.t; if (u.tier < 4) { t.body.position.y = -Math.min(7, k * k * 4.5); t.body.rotation.z = Math.min(0.5, k * k * 0.22); t.core.visible = k < 0.25; if (k > 0.5) t.rubble.visible = true; if (k > 1.3) t.body.visible = false; for (const s of t.spin) s.visible = false; for (const q of t.rings || []) { q.position.y = Math.max(0.4, q.position.y - dt * k * 9); q.rotation.x += dt * 3; q.visible = k < 1.6; } t.beam.visible = false; } else { t.beam.visible = k < 2.2; t.core.visible = k < 2.2; t.core.scale.setScalar(1 + Math.max(0, k - 1.4) * 0.5 + Math.sin(k * 60) * 0.03 * k); for (const s of t.spin) s.visible = k < 2.2; for (const q of t.rings || []) { q.position.y -= dt * Math.max(0, k - 2) * 3; q.visible = q.position.y > 0.6; } } continue; }
      t.hot = Math.max(0, (t.hot || 0) - dt * 2.2); t.hotU.value = t.hot; t.core.scale.setScalar(1 + t.hot * 0.28); const f = time + u.x; t.core.position.y = t.coreY + Math.sin(f * 1.4) * 0.12; t.core.rotation.y = f * 0.5; const hp = u.hp / u.maxHp; const n = t.spin.length, big = u.tier === 4; t.spin.forEach((s, i) => { const q = f * (big ? 0.5 : 0.9) + (i / n) * 6.283, R = big ? 2.5 : 1.05; s.position.set(Math.cos(q) * R, (big ? 4 : t.coreY + 0.5) + Math.sin(f * 2 + i) * 0.2, Math.sin(q) * R); s.rotation.y = q; s.visible = hp > i / n * 0.8; }); if (t.rings) { t.rings[0].rotation.set(1.2 + Math.sin(f * 0.3) * 0.2, f * 0.35, 0);  } }
  }
}
