/** Grid navigation: A* with clearance cost, line-of-walk smoothing, and SDF based sliding collision. */
import { SIZE, HALF, walkSdf, TOWERS, OBSTACLES } from './map.js';

const NN = SIZE * SIZE;
export const blocked = new Uint8Array(NN);
const cost = new Float32Array(NN);
export const solids = [...TOWERS.map((t) => ({ x: t.x, z: t.z, r: t.tier === 4 ? 3.4 : 1.9, tower: t })), ...OBSTACLES.map((o) => ({ ...o }))];
const solidDist = (x, z) => { let d = 1e9; for (const s of solids) if (!s.off) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.r); return d; };

const nearest = new Int32Array(NN);
export function rebuildNav() {
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = i + 0.5 - HALF, z = j + 0.5 - HALF, c = Math.min(-walkSdf(x, z), solidDist(x, z)), k = j * SIZE + i;
    blocked[k] = c < 0.55 ? 1 : 0; cost[k] = c < 1.6 ? 1.9 - c * 0.5 : 1;
  }
  // nearest walkable cell through a multi-source BFS
  nearest.fill(-1); const q = new Int32Array(NN); let h = 0, t = 0;
  for (let k = 0; k < NN; k++) if (!blocked[k]) { nearest[k] = k; q[t++] = k; }
  while (h < t) {
    const k = q[h++], i = k % SIZE, j = (k / SIZE) | 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const n = y * SIZE + x; if (nearest[n] < 0) { nearest[n] = nearest[k]; q[t++] = n; }
    }
  }
}
export function resetNav() { for (const s of solids) s.off = false; rebuildNav(); }
export function removeSolid(tower) { for (const s of solids) if (s.tower && s.tower.x === tower.x && s.tower.z === tower.z) s.off = true; rebuildNav(); }

const cx = (k) => (k % SIZE) + 0.5 - HALF, cz = (k) => ((k / SIZE) | 0) + 0.5 - HALF;
const toCell = (x, z) => Math.max(0, Math.min(SIZE - 1, Math.floor(z + HALF))) * SIZE + Math.max(0, Math.min(SIZE - 1, Math.floor(x + HALF)));

export const isWalkable = (x, z) => Math.abs(x) < HALF && Math.abs(z) < HALF && !blocked[toCell(x, z)];
export function clampWalkable(x, z) {
  const k = toCell(x, z); if (!blocked[k] && Math.abs(x) < HALF && Math.abs(z) < HALF) return { x, z };
  const n = nearest[k]; return { x: cx(n), z: cz(n) };
}
export function lineClear(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.45);
  for (let i = 1; i <= n; i++) { const t = i / n; if (blocked[toCell(ax + (bx - ax) * t, az + (bz - az) * t)]) return false; }
  return true;
}

/* A* state reused between searches */
const g = new Float32Array(NN), from = new Int32Array(NN), stamp = new Int32Array(NN), closed = new Int32Array(NN);
let run = 0; const heap = []; const hf = [];
function push(k, f) { let i = heap.length; heap.push(k); hf.push(f); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; } heap[i] = k; hf[i] = f; }
function pop() {
  const r = heap[0], k = heap.pop(), f = hf.pop(), n = heap.length; if (!n) return r; let i = 0;
  for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; }
  heap[i] = k; hf[i] = f; return r;
}
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

/** Returns a list of {x,z} waypoints (excluding the start), or [] when already there. */
export function findPath(sx, sz, tx, tz) {
  const dst = clampWalkable(tx, tz); if (lineClear(sx, sz, dst.x, dst.z)) return [dst];
  const s0 = clampWalkable(sx, sz), S = toCell(s0.x, s0.z), E = toCell(dst.x, dst.z); if (S === E) return [dst];
  run++; heap.length = hf.length = 0; const ei = E % SIZE, ej = (E / SIZE) | 0;
  const H = (k) => { const a = Math.abs((k % SIZE) - ei), b = Math.abs(((k / SIZE) | 0) - ej); return a > b ? a + 0.4142 * b : b + 0.4142 * a; };
  g[S] = 0; stamp[S] = run; from[S] = -1; push(S, H(S)); let found = false, it = 0;
  while (heap.length && it++ < 16000) {
    const k = pop(); if (closed[k] === run) continue; closed[k] = run; if (k === E) { found = true; break; }
    const i = k % SIZE, j = (k / SIZE) | 0;
    for (const [a, b, c] of DIRS) {
      const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const n = y * SIZE + x; if (blocked[n] || closed[n] === run) continue;
      if (a && b && (blocked[j * SIZE + x] || blocked[y * SIZE + i])) continue;
      const ng = g[k] + c * cost[n]; if (stamp[n] === run && g[n] <= ng) continue;
      stamp[n] = run; g[n] = ng; from[n] = k; push(n, ng + H(n) * 1.05);
    }
  }
  if (!found) return [dst];
  const raw = []; for (let k = E; k >= 0 && k !== S; k = from[k]) raw.push({ x: cx(k), z: cz(k) }); raw.reverse(); raw[raw.length - 1] = dst;
  const out = []; let ax = sx, az = sz, i = 0;
  while (i < raw.length) { let j = Math.min(raw.length - 1, i + 40); while (j > i && !lineClear(ax, az, raw[j].x, raw[j].z)) j--; out.push(raw[j]); ax = raw[j].x; az = raw[j].z; i = j + 1; }
  return out;
}
export function pathLength(sx, sz, p) { let d = 0; for (const q of p) { d += Math.hypot(q.x - sx, q.z - sz); sx = q.x; sz = q.z; } return d; }

/** Push a circle out of walls and solids (slides along surfaces). Mutates u.x / u.z. */
export function resolveWalls(u, r) {
  for (let it = 0; it < 2; it++) {
    const d = walkSdf(u.x, u.z) + r;
    if (d > 0) {
      const e = 0.35, gx = walkSdf(u.x + e, u.z) - walkSdf(u.x - e, u.z), gz = walkSdf(u.x, u.z + e) - walkSdf(u.x, u.z - e), l = Math.hypot(gx, gz) || 1;
      u.x -= (gx / l) * d; u.z -= (gz / l) * d;
    }
    for (const s of solids) {
      if (s.off) continue; const dx = u.x - s.x, dz = u.z - s.z, m = s.r + r, q = dx * dx + dz * dz;
      if (q < m * m) { const l = Math.sqrt(q) || 1e-3; u.x = s.x + (dx / l) * m; u.z = s.z + (dz / l) * m; }
    }
  }
}
resetNav();
