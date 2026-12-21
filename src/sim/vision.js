/** Team vision: grid of visible cells per team, ray-marched from every friendly unit. Used by AI, rules, minimap and fog rendering alike. */
import { SIZE, HALF, walkSdf, bushGrid, bushAt, cellOf } from './map.js';

const opaque = new Uint8Array(SIZE * SIZE);
for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) opaque[j * SIZE + i] = walkSdf(i + 0.5 - HALF, j + 0.5 - HALF) > 1.3 ? 1 : 0;
const RAYS = 120, COS = [], SIN = [];
for (let i = 0; i < RAYS; i++) { COS.push(Math.cos((i / RAYS) * Math.PI * 2)); SIN.push(Math.sin((i / RAYS) * Math.PI * 2)); }
export const VISION_R = { hero: 17, minion: 11, tower: 15, crystal: 18 };

export class Vision {
  constructor() { this.grid = [new Uint8Array(SIZE * SIZE), new Uint8Array(SIZE * SIZE)]; this.version = 0; }
  mark(g, i, j) { if (i >= 0 && j >= 0 && i < SIZE && j < SIZE) g[j * SIZE + i] = 1; }
  scan(g, x, z, r, step) {
    const bx = bushAt(x, z);
    for (let a = 0; a < RAYS; a += step) {
      let px = x + HALF, pz = z + HALF; const dx = COS[a], dz = SIN[a];
      for (let d = 0; d < r; d++) {
        const i = px | 0, j = pz | 0; if (i < 0 || j < 0 || i >= SIZE || j >= SIZE) break; const k = j * SIZE + i; g[k] = 1;
        if (d > 5) { this.mark(g, i + 1, j); this.mark(g, i, j + 1); }
        if (opaque[k] && d > 1) break; const b = bushGrid[k]; if (b && b !== bx && d > 2.5) break; px += dx; pz += dz;
      }
    }
  }
  update(sim) {
    for (const team of [0, 1]) {
      const g = this.grid[team]; g.fill(0);
      for (const u of sim.units) if (u.team === team && u.alive) this.scan(g, u.x, u.z, u.kind === 'tower' ? 15 : u.kind === 'hero' ? 17 : 11, u.kind === 'hero' ? 1 : 2);
    }
    const now = sim.time;
    for (const u of sim.units) {
      if (!u.alive) continue;
      for (const team of [0, 1]) {
        if (u.team === team || u.kind === 'tower') { u.vis[team] = true; continue; }
        let v = this.grid[team][cellOf(u.x, u.z)] === 1; const rev = u.revealUntil[team] > now;
        if (v && !rev) {
          const b = bushAt(u.x, u.z), hid = u.f.stealth;
          if (b || hid) { v = false; for (const q of sim.nearby(u.x, u.z, 9)) if (q.team === team && q.alive && q.kind !== 'minion') { const d = Math.hypot(q.x - u.x, q.z - u.z); if ((!hid && bushAt(q.x, q.z) === b && d < 9) || d < (hid ? 1.6 : 2.2)) { v = true; break; } } }
        }
        u.vis[team] = v || (rev && !u.f.stealth);
        if (u.vis[team] && u.kind === 'hero') u.seen[team] = { x: u.x, z: u.z, t: now };
      }
    }
    this.version++;
  }
}
