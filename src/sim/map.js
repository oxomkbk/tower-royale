/**
 * Battlefield layout. The world is the XZ plane, +Z towards the default camera.
 * Blue base sits bottom-left, red base top-right. The map is mirrored four ways so both teams get
 * identical strategic geometry:  Q0 blue-top, Q1 blue-bottom, Q2 red-top, Q3 red-bottom.
 */
export const HALF = 72;
export const WATER_Y = -0.3;
export const SIZE = HALF * 2;
export const BLUE = 0, RED = 1, NEUTRAL = 2;

export const QUADS = [
  (x, z) => [x, z],
  (x, z) => [-z, -x],
  (x, z) => [z, x],
  (x, z) => [-x, -z],
];

const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
});

const TOP = [[-54, 54], [-57, 32], [-57, -42], ...arc(-42, -42, 15, Math.PI, Math.PI * 1.5, 6).slice(1), [32, -57], [54, -54]];
const MID = [[-54, 54], [54, -54]];
const BOT = TOP.map(([x, z]) => [-z, -x]);
/** Lane waypoints ordered from the blue base to the red base. */
export const LANES = { top: TOP, mid: MID, bot: BOT };
export const LANE_KEYS = ['top', 'mid', 'bot'];
export const LANE_HW = { top: 6.4, mid: 6.2, bot: 6.4 };

export const BASES = [{ x: -54, z: 54 }, { x: 54, z: -54 }];
export const BASE_R = 19;
export const FOUNTAINS = [{ x: -63.5, z: 63.5 }, { x: 63.5, z: -63.5 }];
export const FOUNTAIN_R = 6.5;
export const RIVER_HW = 6.6;
export const PIT_R = 10.5;
export const DRAGON_PIT = { x: 31, z: 31 };
export const OVERLORD_PIT = { x: -31, z: -31 };

export function riverOffset(t) { // sideways meander along the x = z axis, zero at the mid crossing
  return Math.sin(t * 0.085) * 1.6 * Math.min(1, Math.abs(t) / 12);
}

const JPATHS = [ // blue-top quadrant corridors
  [[-46, 38], [-42, 20]], [[-42, 20], [-40, 2]], [[-42, 20], [-57, 22]], [[-40, 2], [-57, -7]],
  [[-40, 2], [-25, 5]], [[-25, 5], [-14, 14]], [[-25, 5], [-12, -12]], [[-40, 2], [-37, -14], [-28, -24]],
  [[-37, -14], [-25, 5]], [[-37, -14], [-50, -24], [-57, -27]], [[-42, 20], [-25, 5]],
];
export const PATH_HW = 3.1;
const CAMP_SPOTS = [ // blue-top quadrant camps
  { key: 'buff', x: -40, z: 2, r: 6.0 }, { key: 'pack', x: -42, z: 20, r: 5.4 }, { key: 'small', x: -25, z: 5, r: 5.2 },
];
const CAMP_TYPES = { 0: { buff: 'azure', pack: 'wolf', small: 'bird' }, 1: { buff: 'ember', pack: 'golem', small: 'fire' } };
export const CAMPS = [];
QUADS.forEach((q, qi) => CAMP_SPOTS.forEach((c) => {
  const [x, z] = q(c.x, c.z);
  CAMPS.push({ id: `${qi}-${c.key}`, type: CAMP_TYPES[qi % 2][c.key], x, z, r: c.r, side: qi < 2 ? BLUE : RED });
}));
CAMPS.push({ id: 'river-n', type: 'sprite', x: -15.5, z: -15.5, r: 5, side: NEUTRAL });
CAMPS.push({ id: 'river-s', type: 'sprite', x: 15.5, z: 15.5, r: 5, side: NEUTRAL });
CAMPS.push({ id: 'dragon', type: 'dragon', x: DRAGON_PIT.x, z: DRAGON_PIT.z, r: PIT_R, side: NEUTRAL, epic: true });
CAMPS.push({ id: 'overlord', type: 'overlord', x: OVERLORD_PIT.x, z: OVERLORD_PIT.z, r: PIT_R, side: NEUTRAL, epic: true });

export const PATHS = QUADS.flatMap((q) => JPATHS.map((p) => p.map(([x, z]) => q(x, z))));

/** Bushes: capsules [x1,z1,x2,z2,halfWidth]. */
const BUSH_Q = [
  [-61.8, -26, -61.8, -34, 1.5], [-61.8, 10, -61.8, 15, 1.5], [-52, -36, -52.5, -40, 1.5],
  [-36.5, -8, -38, -12, 1.8], [-31.5, 1.6, -34, 1, 1.6], [-9.5, -3.4, -13.5, -7, 1.8], [-44.5, 12, -44.5, 9.5, 1.7], [-22, -27, -24.5, -22.5, 1.5],
];
export const BUSHES = QUADS.flatMap((q) => BUSH_Q.map(([a, b, c, d, w]) => {
  const [x1, z1] = q(a, b), [x2, z2] = q(c, d);
  return { x1, z1, x2, z2, w };
}));
BUSHES.forEach((b, i) => { b.id = i + 1; });

/** Towers. tier 1 = outer, 2 = inner, 3 = high ground, 4 = base crystal. */
export const TOWERS = [];
const addTower = (lane, tier, x, z) => {
  TOWERS.push({ team: BLUE, lane, tier, x, z }, { team: RED, lane, tier, x: lane === 'mid' ? -x : z, z: lane === 'mid' ? -z : x });
};
addTower('top', 1, -52.6, -20); addTower('top', 2, -61.2, 4); addTower('top', 3, -52.8, 31);
addTower('mid', 1, -12.2, 18.2); addTower('mid', 2, -27.6, 21.8); addTower('mid', 3, -36.2, 41.4);
addTower('bot', 1, 20, 52.6); addTower('bot', 2, -4, 61.2); addTower('bot', 3, -31, 52.8);
// bottom lane red towers are the mirror of the bottom blue ones across x = z, like the top lane
TOWERS.push({ team: BLUE, lane: 'base', tier: 4, x: -54, z: 54 }, { team: RED, lane: 'base', tier: 4, x: 54, z: -54 });

/** Solid props that also block movement: {x,z,r}. The renderer places statues / pillars here. */
export const OBSTACLES = [];
for (const s of [1, -1]) {
  for (const pit of [DRAGON_PIT, OVERLORD_PIT]) {
    const a = Math.atan2(pit.z, pit.x) + Math.PI / 2 * s;
    for (const o of [-0.5, 0.5]) OBSTACLES.push({ x: pit.x + Math.cos(a + o) * 9.6, z: pit.z + Math.sin(a + o) * 9.6, r: 1, kind: 'pillar' });
  }
}

export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  let t = l ? ((px - ax) * dx + (pz - az) * dz) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function polyDist(px, pz, pts) {
  let d = 1e9;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(px, pz, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  return d;
}
export function riverDist(x, z) { // signed-ish distance from the river centre line
  const t = (x + z) / Math.SQRT2, s = (x - z) / Math.SQRT2;
  return Math.abs(s - riverOffset(t));
}
export const laneDist = (x, z) => Math.min(polyDist(x, z, TOP) - 6.4, polyDist(x, z, MID) - 6.2, polyDist(x, z, BOT) - 6.4);
export const pathDist = (x, z) => {
  let d = 1e9;
  for (const p of PATHS) d = Math.min(d, polyDist(x, z, p) - PATH_HW);
  for (const c of CAMPS) if (c.side !== NEUTRAL) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
  return d;
};
export const baseDist = (x, z) => Math.min(Math.hypot(x + 54, z - 54), Math.hypot(x - 54, z + 54)) - BASE_R;
export const pitDist = (x, z) => Math.min(Math.hypot(x - 31, z - 31), Math.hypot(x + 31, z + 31)) - PIT_R;

/** Signed distance to the walkable region: negative = walkable, positive = inside walls. */
export function walkSdfExact(x, z) {
  let d = Math.min(laneDist(x, z), pathDist(x, z), baseDist(x, z), pitDist(x, z), riverDist(x, z) - RIVER_HW);
  const edge = Math.max(Math.abs(x), Math.abs(z)) - (HALF - 3.5);
  return Math.max(d, edge);
}

const RES = 2, N = SIZE * RES + 1; // half-unit SDF samples
const sdfGrid = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) sdfGrid[j * N + i] = walkSdfExact(i / RES - HALF, j / RES - HALF);
export function walkSdf(x, z) {
  let u = (x + HALF) * RES, v = (z + HALF) * RES;
  u = u < 0 ? 0 : u > N - 1.001 ? N - 1.001 : u; v = v < 0 ? 0 : v > N - 1.001 ? N - 1.001 : v;
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * N + i;
  return (sdfGrid[k] * (1 - fu) + sdfGrid[k + 1] * fu) * (1 - fv) + (sdfGrid[k + N] * (1 - fu) + sdfGrid[k + N + 1] * fu) * fv;
}

/* --- cell grids (1 unit) used by navigation & vision --- */
export const cellOf = (x, z) => {
  const i = Math.max(0, Math.min(SIZE - 1, Math.floor(x + HALF))), j = Math.max(0, Math.min(SIZE - 1, Math.floor(z + HALF)));
  return j * SIZE + i;
};
export const bushGrid = new Uint8Array(SIZE * SIZE);
for (const b of BUSHES) {
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = i + 0.5 - HALF, z = j + 0.5 - HALF;
    if (Math.abs(x - b.x1) < 14 && Math.abs(z - b.z1) < 14 && segDist(x, z, b.x1, b.z1, b.x2, b.z2) < b.w + 0.35) bushGrid[j * SIZE + i] = b.id;
  }
}
export const bushAt = (x, z) => bushGrid[cellOf(x, z)];

/** Distance along a lane polyline helpers. */
export const LANE_LEN = {};
for (const k of LANE_KEYS) {
  let s = 0; const L = LANES[k]; const acc = [0];
  for (let i = 1; i < L.length; i++) { s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); acc.push(s); }
  LANE_LEN[k] = { total: s, acc };
}
export function laneProgress(lane, x, z) { // 0..total from the blue base
  const L = LANES[lane], acc = LANE_LEN[lane].acc; let best = 1e9, out = 0;
  for (let i = 1; i < L.length; i++) {
    const ax = L[i - 1][0], az = L[i - 1][1], dx = L[i][0] - ax, dz = L[i][1] - az, l = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (d < best) { best = d; out = acc[i - 1] + t * Math.sqrt(l); }
  }
  return out;
}
export function lanePoint(lane, s) {
  const L = LANES[lane], { acc, total } = LANE_LEN[lane]; s = Math.max(0, Math.min(total, s));
  for (let i = 1; i < L.length; i++) if (s <= acc[i] || i === L.length - 1) {
    const t = (s - acc[i - 1]) / (acc[i] - acc[i - 1]);
    return { x: L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, z: L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t };
  }
}
