/** Tactical map: painted once from the real map data, then units / fog / signals at ~15 Hz. */
import { HALF, SIZE, BASES, BASE_R, walkSdf, riverDist, laneDist, baseDist, pitDist, bushAt, RIVER_HW } from '../sim/map.js';
import { portrait } from './portrait.js';
const N = 432, K = N / SIZE, X = (x) => (x + HALF) * K; const imgs = {}; const img = (src) => { if (!src) return null; let i = imgs[src]; if (!i) { i = imgs[src] = new Image(); i.src = src; } return i.complete ? i : null; };
let BASE = null;
/** Batched once per page. At three source pixels per world unit a single SDF
 * sample with edge lighting keeps narrow paths legible after canvas scaling. */
function compose() {
  if (BASE) return BASE;
  const c = BASE = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), im = g.createImageData(N,N);
  const ledge = [60,90,94], rock = [10,26,37], pass = [51,81,79], grass = [56,139,111],
    lake = [25,104,139], shore = [92,163,178], pit = [77,75,114],
    lane = [136,137,125], paving = [146,160,152], blue = [51,107,141], red = [134,72,66];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / K - HALF, z = (j + .5) / K - HALF;
    const w = walkSdf(x,z);
    let rgb, light = 0;
    if (w > 0) {
      rgb = w < .56 ? ledge : rock;
      light = w < 2 ? (walkSdf(x+.5,z+.7)-w)*16 : 0;
    } else if (bushAt(x,z)) rgb = grass;
    else if (baseDist(x,z)<0) rgb = x < 0 ? blue : red;
    else if (pitDist(x,z)<0) rgb = pit;
    else {
      const l = laneDist(x,z), r = riverDist(x,z) - RIVER_HW;
      if (l < 0) rgb = l > -.56 ? lane : paving;
      else if (r < 0) rgb = r > -.66 ? shore : lake;
      else rgb = pass;
      if (w > -1) light = w * 12;
    }
    const o = 4 * (j*N+i);
    im.data[o] = rgb[0]+light; im.data[o+1] = rgb[1]+light; im.data[o+2] = rgb[2]+light; im.data[o+3] = 255;
  }
  g.putImageData(im,0,0);
  g.lineWidth = 2;
  for (const b of BASES) {
    g.strokeStyle = b.x < 0 ? '#96e0fa80' : '#ffb9a280';
    for (const r of [BASE_R-1, BASE_R-6]) {
      g.beginPath(); g.arc(X(b.x),X(b.z),K*r,0,2*Math.PI); g.stroke();
    }
  }
  return c;
}
export class Minimap {
  constructor(m, host) { this.m = m; this.c = document.createElement('canvas'); this.c.width = this.c.height = N; host.append(this.c); this.base = compose(); this.fog = document.createElement('canvas'); this.fog.width = this.fog.height = SIZE; this.fi = this.fog.getContext('2d').createImageData(SIZE, SIZE); this.pings = []; this.t = 0; this.sig = null; host.addEventListener('contextmenu', (e) => e.preventDefault());
    const pos = (e) => { const r = this.c.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * SIZE - HALF, z: ((e.clientY - r.top) / r.height) * SIZE - HALF }; }; host.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); const p = pos(e); if (this.sig || e.altKey) { m.cmd({ t: 'signal', kind: this.sig || 'attack', x: p.x, z: p.z }); this.onSig?.(); return; } if (e.button === 2) { m.cmd({ t: 'move', x: p.x, z: p.z }); m.ind.moveTo(p.x, p.z); return; } this.drag = true; host.setPointerCapture(e.pointerId); this.look(p); }); host.addEventListener('pointermove', (e) => { if (this.drag) this.look(pos(e)); }); const up = () => { if (this.drag) { this.drag = false; this.m.follow = this.keep; if (!m.me) { m.specMode = 'free'; m.ui?.specChanged(); } } }; host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); }
  look(p) { if (this.m.follow) { this.keep = this.m.follow; this.m.follow = null; } this.m.cam.jump(p.x, p.z); }
  ping(x, z, c) { this.pings.push({ x, z, c, t: 0 }); }
  frame(dt) {
    this.t += dt; for (const p of this.pings) p.t += dt; this.acc = (this.acc || 0) + dt; if (this.acc < 0.066) return; this.acc = 0; const m = this.m, s = m.sim, g = this.c.getContext('2d'), tm = m.team; g.globalAlpha = 1; g.drawImage(this.base, 0, 0);
    if (tm !== null && !m.reveal) { const v = s.vision.grid[tm]; if (this.fv !== s.vision.version) { this.fv = s.vision.version; const d = this.fi.data; for (let i = 0; i < v.length; i++) { d[i * 4] = 4; d[i * 4 + 1] = 12; d[i * 4 + 2] = 24; d[i * 4 + 3] = v[i] ? 0 : 125; } this.fog.getContext('2d').putImageData(this.fi, 0, 0); } g.imageSmoothingEnabled = true; g.drawImage(this.fog, 0, 0, N, N); }
    const col = (t) => (t === 0 ? '#6cdfff' : t === 1 ? '#fa7257' : '#ffe08a'), dia = (x, z, r) => { g.beginPath(); g.moveTo(x, z - r); g.lineTo(x + r, z); g.lineTo(x, z + r); g.lineTo(x - r, z); g.closePath(); }; g.lineJoin = 'round';
    for (const c of s.jungle.camps) { if (!c.alive.length) continue; const q = c.def, x = X(c.x ?? q.x), z = X(c.z ?? q.z), ep = /dragon|overlord/.test(c.type || q.type || ''); g.fillStyle = ep ? '#d9a6ff' : '#d8bd6c'; g.strokeStyle = '#10181e'; g.lineWidth = 2; dia(x, z, ep ? 13 : 5.5); g.stroke(); g.fill(); if (ep) { g.fillStyle = '#10181e'; dia(x, z, 5); g.fill(); } }
    for (const t of s.towers) if (t.alive) { const x = X(t.x), z = X(t.z), hp = t.hp / t.maxHp; g.strokeStyle = '#0c1318'; g.lineWidth = 4; if (t.tier === 4) { dia(x, z, 14); g.stroke(); g.fillStyle = col(t.team); g.fill(); g.fillStyle = '#fff'; dia(x, z, 5); g.fill(); } else { const p = () => { g.beginPath(); g.moveTo(x - 7, z + 9); g.lineTo(x + 7, z + 9); g.lineTo(x + 4.5, z - 3); g.lineTo(x + 7, z - 9); g.lineTo(x - 7, z - 9); g.lineTo(x - 4.5, z - 3); g.closePath(); }; p(); g.stroke(); g.fillStyle = '#2a353c'; g.fill(); g.save(); g.beginPath(); g.rect(x - 9, z + 9 - 18 * hp, 18, 18 * hp); g.clip(); p(); g.fillStyle = col(t.team); g.fill(); g.restore(); } }
    for (const u of s.units) if (u.kind === 'minion' && u.alive && m.see(u)) { g.fillStyle = col(u.team); g.fillRect(X(u.x) - 2.5, X(u.z) - 2.5, 5, 5); }
    for (const h of s.heroes) { if (!h.alive || h.dummy || !m.see(h)) continue; const x = X(h.x), z = X(h.z), r = h === m.me ? 21 : 17, i = img(portrait(h.hero.id, h.skin)); g.save(); g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = '#08131d'; g.fill(); g.clip(); if (i) g.drawImage(i, x - r * 1.46, z - r * 1.38, r * 2.92, r * 2.92); g.restore(); g.beginPath(); g.arc(x, z, r, 0, 7); g.lineWidth = 7; g.strokeStyle = '#030d15'; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = h === m.me ? '#ffe19b' : col(h.team); g.stroke(); if (h.recall) { g.strokeStyle = '#8fe8ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, z, r + 5, 0, ((s.time - h.recall.start) / 6) * 6.28); g.stroke(); } }
    this.pings = this.pings.filter((p) => p.t < 3); for (const p of this.pings) { const k = (p.t * 1.5) % 1; g.strokeStyle = p.c; g.globalAlpha = 1 - k; g.lineWidth = 4; g.beginPath(); g.arc(X(p.x), X(p.z), 8 + k * 30, 0, 7); g.stroke(); g.globalAlpha = 1; g.fillStyle = p.c; g.beginPath(); g.arc(X(p.x), X(p.z), 5, 0, 7); g.fill(); }
    const a = [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([x, y]) => m.cam.ground(x, y)); g.strokeStyle = '#05182980'; g.lineWidth = 5; g.beginPath(); a.forEach((p, i) => (i ? g.lineTo(X(p.x), X(p.z)) : g.moveTo(X(p.x), X(p.z)))); g.closePath(); g.stroke(); g.strokeStyle = '#f5fdfbd0'; g.lineWidth = 2.5; g.stroke();
  }
}
