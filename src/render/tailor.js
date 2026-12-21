/** Costume construction. Garments are cut on the real body surface (see body.js), layered with true thickness, trims and plates,
 *  and hanging cloth is bound to simulated chains (see cloth.js). Everything lands in one geometry per hero. */
import * as T from 'three';
import { F } from './fabric.js';
import { finery } from './finery.js';
import { regalia } from './regalia.js';
import { GEO, TR, grid, crown, WEAPONS } from './wardrobe.js';
import { Rand, smooth, lerp } from './noise.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (c) => new T.Color(c), TAU = Math.PI * 2, PI = Math.PI;
export const METAL = [0.92, 0.42, 0], STEEL = [0.95, 0.26, 0], CLOTH = [0, 0.82, 0], SILK = [0, 0.5, 0], LEATHER = [0.05, 0.55, 0], GLOW = [0, 0.3, 0.95], GEM = [0.1, 0.12, 0.3], SKINP = [0, 0.6, 0];
const mixc = (a, b, t) => '#' + C(a).lerp(C(b), t).getHexString(), lite = (c, t) => mixc(c, '#ffffff', t), dark = (c, t) => mixc(c, '#000000', t);
const REGL = { plate: F.plate, scales: F.scale, cape: F.brocade, panel: F.dragon, ribbon: F.plain, feather: F.feather, sleeve: F.brocade, skirt: F.skirt, hair: F.hairy };
export class Tailor {
  constructor(av, L, P) { this.av = av; this.L = L; this.P = P; this.J = av.J; this.S = av.surf; this.d = { pos: [], nor: [], uv: [], col: [], fab: [], sw: [], si: [], wt: [], ix: [] }; this.n = 0; this.chains = []; this.nb = av.names.length; this.o = { p: V(), v: 0, m: 1 }; this.s = { rest: av.restL, idx: av.idx, names: av.names, at: (n) => av.J[n] }; this.f = av.sex === 'f'; this.mirror = av.names.map((n) => av.idx[n.replace(/_l$/, '_r')] ?? av.idx[n]); }
  /* ---- plumbing ---- */
  push(g, W, { col = '#ffffff', col2, pbr = CLOTH, lay = -1, uvs = [1, 1], uvo = [0, 0], sway = 0, colf } = {}) { const D = this.d, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, a = C(col), b = C(col2 || col), t = C('#fff'), base = this.n; for (let i = 0; i < p.count; i++) { const U = u ? u.getX(i) : 0.5, v = u ? u.getY(i) : 0.5; D.pos.push(p.getX(i), p.getY(i), p.getZ(i)); D.nor.push(n.getX(i), n.getY(i), n.getZ(i)); D.uv.push(U * uvs[0] + uvo[0], v * uvs[1] + uvo[1]); t.copy(a).lerp(b, col2 ? 1 - v : 0); colf?.(t, U, v, p.getX(i), p.getY(i), p.getZ(i)); D.col.push(t.r, t.g, t.b); D.fab.push(lay, ...pbr); D.sw.push(typeof sway === 'function' ? sway(U, v) : sway); const w = typeof W === 'function' ? W(i, p.getX(i), p.getY(i), p.getZ(i), U, v) : W; let s = 0; for (let k = 0; k < 4; k++) s += w[k]?.[1] || 0; for (let k = 0; k < 4; k++) { const q = w[k]; D.si.push(q ? (typeof q[0] === 'number' ? q[0] : this.av.idx[q[0]]) : 0); D.wt.push(q ? q[1] / s : 0); } } if (g.index) for (const i of g.index.array) D.ix.push(i + base); else for (let i = 0; i < p.count; i++) D.ix.push(i + base); this.n += p.count; return this; }
  /** accessory-compatible entry point (weapons, crowns) */
  add(g, m, w, { col, col2, pbr, reg, sway = 0, lay } = {}) { g = g.clone(); if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals(); const fix = (L) => L.map(([k, q]) => [typeof k === 'number' ? this.nb + this.orbAt + k : k, q]); const lz = lay ?? (reg && reg !== 'white' ? REGL[reg] : -1); const c = reg && reg !== 'white' && !col ? this.P.main : col; return this.push(g, typeof w === 'string' ? [[w, 1]] : typeof w === 'function' ? (i, x, y, z, u, v) => fix(w(x, y, z, u, v)) : fix(w), { col: c || '#fff', col2, pbr, lay: lz, sway }); }
  grip(hand = 'r') { const m = this.av.rest['hand_' + hand], X = V(), Y = V(), Z = V(); m.extractBasis(X, Y, Z); const o = V().setFromMatrixPosition(m).addScaledVector(Y, 0.072).addScaledVector(X, 0.03); return new T.Matrix4().makeBasis(Y, Z, X).setPosition(o); }
  bodyW(v, m = 1) { const b = this.av.body, o = []; for (let k = 0; k < 4; k++) { const w = b.sw[v * 4 + k]; if (w > 0.01) { let i = b.si[v * 4 + k]; if (m < 0) i = this.mirror[i]; o.push([i, w]); } } return o; }
  /* ---- surface garments ---- */
  /** grid on the body: f(u,v) -> [angle, station, offset] */
  patch(kind, f, o = {}) { const { nu = 24, nv = 12, rigid, wrap } = o, vs = [], st = this.o; const g = grid(nu, nv, (u, v, q) => { const [a, s, off] = f(u, v); st.p.set(0, 0, 0); this.S.at(kind, a, s, off, st); q[0] = st.p.x; q[1] = st.p.y; q[2] = st.p.z; vs.push([st.v, st.m]); }); const flip = (kind[0] === 'a') !== (st.m < 0); if (flip) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } if (o.flip) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } if (wrap) { const n = g.attributes.normal, a = V(), b = V(); for (let j = 0; j <= nv; j++) { const i = j * (nu + 1), k = i + nu; a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, k)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(k, a.x, a.y, a.z); } } return this.push(g, rigid ? [[rigid, 1]] : (i) => this.bodyW(...vs[i]), o); }
  ring(kind, s, w, off, o = {}) { const b = o.bulge ?? 0.006, tilt = o.tilt || 0; return this.patch(kind, (u, v) => [u * TAU, s + (0.5 - v) * w + Math.cos(u * TAU) * tilt, off + Math.sin(v * PI) * b], { nu: kind === 't' ? 48 : 22, nv: 4, wrap: 1, uvs: [o.rep ?? (kind === 't' ? 8 : 3), 1], lay: F.belt, pbr: SILK, ...o }); }
  /** rounded cord through surface points [a,s,off] */
  cord(kind, pts, r, o = {}) { const st = this.o, P = [], W = []; for (const [a, s, off] of pts) { st.p.set(0, 0, 0); this.S.at(kind, a, s, off, st); P.push(st.p.clone()); W.push([st.v, st.m]); } return this.tube(P, r, (i) => (o.rigid ? [[o.rigid, 1]] : this.bodyW(...W[i])), o); }
  tube(P, r, W, o = {}) { const n = P.length, m = o.rad || 6, pos = [], ix = [], uv = [], T_ = V(), N_ = V(), B = V(), up = V(0.13, 0.97, 0.2); for (let i = 0; i < n; i++) { const a = P[o.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; T_.subVectors(b, a).normalize(); if (i === 0) N_.crossVectors(T_, up).normalize(); N_.addScaledVector(T_, -N_.dot(T_)).normalize(); B.crossVectors(T_, N_); const q = r * (o.taper ? o.taper(i / (n - 1)) : 1); for (let j = 0; j <= m; j++) { const t = (j / m) * TAU; pos.push(P[i].x + (N_.x * Math.cos(t) + B.x * Math.sin(t)) * q, P[i].y + (N_.y * Math.cos(t) + B.y * Math.sin(t)) * q, P[i].z + (N_.z * Math.cos(t) + B.z * Math.sin(t)) * q); uv.push(i / (n - 1), j / m); } } const L = o.closed ? n : n - 1; for (let i = 0; i < L; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = ((i + 1) % n) * (m + 1) + j; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return this.push(g, (i) => W((i / (m + 1)) | 0), { col: this.P.trim, pbr: METAL, ...o }); }
  /** ribbon of cloth following a path on the body: pts [a, s] */
  strip(kind, pts, w, off, o = {}) { const c = new T.CatmullRomCurve3(pts.map(([a, s]) => V(a, s, 0))), st = this.o, n = o.n || 24, rAt = (a, s) => { st.p.set(0, 0, 0); this.S.at(kind, a, s, 0, st); return Math.max(0.03, this.S._s.r); }; const p = V(), q = V(); const W = typeof w === 'function' ? w : () => w; this.patch(kind, (u, v) => { c.getPoint(v, p); c.getTangent(v, q); const r = rAt(p.x, p.y); let tx = q.x * r, ty = q.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const k = (u - 0.5) * W(v); return [p.x + (-ty * k) / r, p.y + tx * k, off + Math.sin(u * PI) * (o.bulge ?? 0.004)]; }, { nu: 5, nv: n, lay: F.trim, pbr: SILK, ...o, uvs: undefined, uvSwap: o.rep || 3 }); const D = this.d, cnt = 6 * (n + 1); for (let i = D.uv.length - cnt * 2; i < D.uv.length; i += 2) { const u = D.uv[i], v = D.uv[i + 1]; D.uv[i] = v * (o.rep || 3); D.uv[i + 1] = u; } return this; }
  /** armour plate with bevel, engraved face and gold rim. region in (angle, station); shape(u) lowers the bottom edge */
  plate(kind, a0, a1, s0, s1, off, o = {}) { const bot = o.bot || (() => 0), topf = o.top || (() => 0), bul = o.bulge ?? 0.012, f = (u, v) => { const t = s0 + topf(u), b = s1 + bot(u); return [lerp(a0, a1, u), lerp(t, b, v), off + Math.pow(Math.sin(u * PI) * Math.sin(v * PI), 0.5) * bul]; }; this.patch(kind, f, { nu: o.nu || 12, nv: o.nv || 10, lay: F.plate, pbr: METAL, col: this.P.main, ...o }); const E = [], n = 10; for (let i = 0; i < n; i++) E.push(f(i / n, 0)); for (let i = 0; i < n; i++) E.push(f(1, i / n)); for (let i = 0; i < n; i++) E.push(f(1 - i / n, 1)); for (let i = 0; i < n; i++) E.push(f(0, 1 - i / n)); if (o.rim !== 0) this.cord(kind, E, o.rim || 0.0055, { closed: 1, rigid: o.rigid, rad: 5, col: o.rimc || this.P.trim }); return this; }
  /** close-fitting layer cut from the body mesh itself */
  shell(keep, off, o = {}) { const b = this.av.body, map = new Map(), src = [], ix = []; for (let i = 0; i < b.idx.length; i += 3) { const t = [b.idx[i], b.idx[i + 1], b.idx[i + 2]]; let k = 0; for (const v of t) if (keep(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2], this.S.dom[v])) k++; if (k < (o.all ? 3 : 1)) continue; for (const v of t) { if (!map.has(v)) { map.set(v, src.length); src.push(v); } ix.push(map.get(v)); } } const g = new T.BufferGeometry(), p = [], n = [], u = []; for (const v of src) { const of = typeof off === 'function' ? off(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]) : off; const x = b.pos[v * 3] + b.nor[v * 3] * of, y = Math.max(o.floor ?? -1, b.pos[v * 3 + 1] + b.nor[v * 3 + 1] * of), z = b.pos[v * 3 + 2] + b.nor[v * 3 + 2] * of; p.push(x, y, z); n.push(b.nor[v * 3], b.nor[v * 3 + 1], b.nor[v * 3 + 2]); const d = this.S.dom[v], arm = d === 2 || d === 10; u.push(arm ? Math.atan2(z, y - this.J.upperarm_l.y) * 0.5 : Math.atan2(x - (d & 4 ? Math.sign(x) * 0.08 : 0), z) * 0.6, arm ? Math.abs(x) * 4 : y * 4); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); return this.push(g, (i) => this.bodyW(src[i]), { lay: F.plain, pbr: CLOTH, uvs: o.uvs || [1, 1], ...o }); }
  /* ---- hanging cloth ---- */
  chain(root, pts, o = {}) { const c = { root, pts, at: this.chains.reduce((a, x) => a + x.pts.length - 1, 0), ...o }; this.chains.push(c); return c; }
  cw(c, q, w = 1) { const n = c.pts.length - 1, b = this.nb + c.at; q = Math.max(0, Math.min(n - 1e-3, q)); const j = q | 0, f = q - j; if (f < 0.5) return j > 0 ? [[b + j - 1, (0.5 - f) * w], [b + j, (0.5 + f) * w]] : [[b, w]]; return j < n - 1 ? [[b + j + 1, (f - 0.5) * w], [b + j, (1.5 - f) * w]] : [[b + j, w]]; }
  sheet(nu, nv, f, W, o = {}) { const g = grid(nu, nv, f); if (o.wrap) { const n = g.attributes.normal, a = V(), b = V(); for (let j = 0; j <= nv; j++) { const i = j * (nu + 1), k = i + nu; a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, k)).normalize(); n.setXYZ(i, a.x, a.y, a.z); n.setXYZ(k, a.x, a.y, a.z); } } if (o.flip) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } return this.push(g, (i, x, y, z, u, v) => W(u, 1 - v, x, y, z), { pbr: SILK, ...o }); }
  /** prepares the ring of skirt chains. y0 waist, len full length, flare outward distance at the hem */
  skirtRig(y0, len, flare) { const N = 8, hip = this.J.thigh_l.y - 0.035, hem = y0 - len, K = { y0, len, flare, hip, hem, ch: [] }, rad = []; const st = this.o; for (let i = 0; i < 64; i++) { let m = 0; for (let y = hip - 0.02; y < hip + 0.1; y += 0.03) { st.p.set(0, 0, 0); this.S.at('t', (i / 64) * TAU, y, 0, st); m = Math.max(m, this.S._s.r); } rad.push(m); } K.r = (a, y, off = 0, fl = 1) => { if (y > hip + 0.05) { st.p.set(0, 0, 0); this.S.at('t', a, Math.min(y, this.J.neck_01.y), 0, st); const r = this.S._s.r, q = smooth(hip + 0.05, hip + 0.12, y); return lerp(rq(a), r, q) + off; } const t = Math.max(0, (hip + 0.05 - y) / (hip + 0.05 - hem)); return rq(a) + off + flare * fl * Math.pow(t, 0.85); }; const rq = (a) => { const f = ((((a / TAU) % 1) + 1) % 1) * 64, i = f | 0; return lerp(rad[i % 64], rad[(i + 1) % 64], f - i); }; K.pos = (a, y, off, fl, o = V()) => { this.S.axis(Math.max(y, hip), o); const r = K.r(a, y, off, fl); return o.set(Math.sin(a) * r, y, o.z + Math.cos(a) * r); };
    for (let i = 0; i < N; i++) { const pts = []; for (let j = 0; j <= 3; j++) pts.push(K.pos((i / N) * TAU, hip - ((hip - hem) * j) / 3, 0.01, 1)); K.ch.push(this.chain('pelvis', pts, { type: 'skirt', split: this.L.top === 'armor' || this.L.top === 'fitted', a: (i / N) * TAU })); }
    K.w = (a, y) => { if (y >= hip) return [['pelvis', 1]]; const q = ((hip - y) / (hip - hem)) * 3, f = ((((a / TAU) % 1) + 1) % 1) * N, i = f | 0, k = smooth(0.1, 0.9, f - i), t = smooth(0, 0.3, q), L = [...this.cw(K.ch[i % N], q, (1 - k) * t), ...this.cw(K.ch[(i + 1) % N], q, k * t)].filter((e) => e[1] > 0.01); if (t < 1) L.push(['pelvis', 1 - t]); return L.sort((x, y) => y[1] - x[1]).slice(0, 4); }; return (this.K = K); }
  /** one skirt layer between angles a0..a1 */
  panel(a0, a1, len, o = {}) { const K = this.K, y0 = o.y0 ?? K.y0, off = o.off ?? 0.012, fl = o.fl ?? 1, folds = o.folds ?? 10, amp = o.amp ?? 0.016, full = a1 - a0 > 6.2, tmp = V(), nu = o.nu || Math.max(8, Math.round((a1 - a0) * 9)), cut = o.cut || (() => 0), f = (u, v, q, e = 0) => { const a = lerp(a0, a1, u), y = y0 - v * (len + cut(u)), z = Math.max(0, (K.hip + 0.04 - y) / (K.hip + 0.04 - K.hem)), w = amp * Math.min(1, z * 1.6) * (Math.sin(a * folds) + 0.45 * Math.sin(a * folds * 2.3 + 1)); K.pos(a, y, off + w + e, fl, tmp); q[0] = tmp.x; q[1] = tmp.y; q[2] = tmp.z; }; const W = (u, v, x, y) => K.w(lerp(a0, a1, u), y); this.sheet(nu, o.nv || 14, f, W, { wrap: full, lay: F.skirt,
    colf: (color,u,v) => {
      const shade = Math.sin(lerp(a0,a1,u)*folds);
      color.multiplyScalar(.89 + .16*shade*(1-v) - .17*Math.pow(v,4));
    }, col: this.P.main, uvs: [o.rep || Math.max(1, Math.round((a1 - a0) * 1.1)), 1], sway: (u, v) => (1 - v) * 0.5, ...o }); if (o.edge && !full) for (const s of [0, 1]) { const d = (o.edge === true ? 0.028 : o.edge) / ((a1 - a0) * 0.2); this.sheet(2, o.nv || 14, (u, v, q) => f(s ? 1 - d * (1 - u) : d * u, v, q, 0.004), (u, v, x, y) => K.w(lerp(a0, a1, s ? 1 - d * (1 - u) : d * u), y), { lay: F.trim, col: o.edgeCol || this.P.dark, uvs: [1, 1], sway: (u, v) => (1 - v) * 0.5 }); const D = this.d, cnt = 3 * ((o.nv || 14) + 1); for (let i = D.uv.length - cnt * 2; i < D.uv.length; i += 2) { const u = D.uv[i], v = D.uv[i + 1]; D.uv[i] = v * Math.max(2, Math.round(len * 5)); D.uv[i + 1] = u; } } if (o.hem) this.sheetCord((t, q) => f(t, 1, q), nu, (t, y) => K.w(lerp(a0, a1, t), y), o.hem); return this; }
  sheetCord(f, n, W, r) { const P = [], q = [0, 0, 0]; for (let i = 0; i <= n; i++) { f(i / n, q); P.push(V(...q)); } return this.tube(P, r, (i) => W(i / n, P[i].y), { rad: 4 }); }
  /** wide sleeve. s0..s1 along the arm, drop = hanging depth at the cuff */
  sleeve(sd, s0, s1, drop, o = {}) {
    const k = sd > 0 ? 'l' : 'r', kind = 'a' + k, J = this.J, st = this.o, sh = J.upperarm_l.x, wr = J.hand_l.x, y = J.upperarm_l.y, S = this.S, fl = o.flare ?? 0.05, start = o.start ?? 0.45, off = o.off ?? 0.02; const dr = (v) => drop * Math.pow(smooth(start, 1, v), 1.25); const pos = (a, v, e, q) => { const x = lerp(s0, s1, v); st.p.set(0, 0, 0); S.at(kind, a, Math.min(x, wr), off + e, st); const c = Math.cos(a), z = Math.sin(a), d = dr(v), g = fl * smooth(start - 0.1, 1, v); q[0] = sd * x + sd * (c < 0 ? -c * d * 0.22 : 0); q[1] = st.p.y + (c < 0 ? c * d * Math.sqrt(Math.abs(c)) : c * g * 0.4); q[2] = st.p.z + z * g * (1 - Math.max(0, -c) * 0.35) + Math.sin(a * 5 + v * 4) * 0.006 * smooth(start, 1, v); return st; };
    const root = 'lowerarm_' + k, x0 = wr * 0.985, ax = V(); S.armAxis(x0, ax); const ch = drop > 0.05 ? this.chain(root, [V(sd * x0, ax.y - 0.05, ax.z), V(sd * (x0 + 0.02), ax.y - 0.05 - drop * 0.5, ax.z), V(sd * (x0 + 0.05), ax.y - 0.05 - drop, ax.z)], { type: 'sleeve' }) : null; const vs = []; const W = (u, v) => { const a = u * TAU, x = lerp(s0, s1, v); S.at(kind, a, Math.min(x, wr - 0.01), 0, st); const b = this.bodyW(st.v, st.m); if (!ch) return b; const c = Math.cos(a), t = c < 0 ? smooth(0.06, 0.6, -c) * smooth(start + 0.08, 0.95, v) : 0; if (t < 0.02) return b; return [...b.slice(0, 2).map(([i, w]) => [i, w * (1 - t)]), ...this.cw(ch, Math.max(0, -c) * 1.9, t)].sort((p, q) => q[1] - p[1]).slice(0, 4); }; void vs;
    const g = (v0, v1, nv, e, oo) => this.sheet(24, nv, (u, v, q) => { pos(u * TAU, lerp(v0, v1, v), e, q); }, (u, v) => W(u, lerp(v0, v1, v)), { wrap: 1, flip: sd < 0, lay: F.brocade, col: this.P.main, uvs: [2, 2], sway: (u, v) => (1 - v) * 0.3 * Math.max(0, -Math.cos(u * TAU)), ...oo }); g(0, 1, 16, 0, { ...o, col2: o.col2 || mixc(this.P.main,this.P.dark,.65) });
    // A narrow, contrasting band follows the flared bell of the sleeve.
    g(.62,.808,5,.005,{lay:F.trim,col:this.P.sub,uvs:[5,1],pbr:SILK});
    for(const v of [.605,.815,.984])
      g(v,v+.016,1,.007,{lay:-1,col:this.P.trim,pbr:METAL}); const cb = o.cuff ?? 0.16; if (cb) g(1 - cb, 1.004, 4, 0.004, { lay: F.trim, col: o.cuffCol || this.P.dark, uvs: [4, 1] }); if (o.inner !== 0) g(0.35, 0.985, 8, -0.006, { lay: F.plain, col: o.innerCol || lite(this.P.sub, 0.3), uvs: [2, 2] });
  }
  cape(o = {}) { const J = this.J, y0 = o.y0 ?? J.neck_01.y - 0.035, len = o.len, w0 = o.w0 ?? 0.15, w1 = (o.w1 ?? 0.36)*1.28, z0 = -0.085, back = (t) => -0.06 - t * (o.out ?? 0.2), ch = []; const P = (x, t, q) => { const a = x * 1.35, w = lerp(w0, w1, Math.pow(t, 0.75)); q[0] = Math.sin(a) * w; q[1] = y0 - t * len - (1 - Math.cos(a)) * 0.05 * (1 - t) + (o.cut ? o.cut(x) * t : 0); q[2] = z0 + back(t) * 0.9 + (1 - Math.cos(a)) * (0.11 + 0.1 * t); return q; }; for (const x of [-1, 0, 1]) { const pts = [], q = [0, 0, 0]; for (let j = 0; j <= 4; j++) pts.push(V(...P(x * 0.85, 0.06 + (0.94 * j) / 4, q))); ch.push(this.chain('spine_03', pts, { type: 'cape' })); } const W = (x, t) => { if (t < 0.06) return [['spine_03', 1]]; const q = ((t - 0.06) / 0.94) * 4, f = T.MathUtils.clamp(x / 0.85 + 1, 0, 1.999), i = f | 0, k = f - i, b = 1 - smooth(0.06, 0.14, t); const L = [...this.cw(ch[i], q, (1 - k) * (1 - b)), ...this.cw(ch[i + 1], q, k * (1 - b))]; if (b > 0) L.push(['spine_03', b]); return L.sort((p, q_) => q_[1] - p[1]).slice(0, 4); }; 
    // The folds, lining, border and appliqué share a cloth rig. Keep every
    // layer on the same pleat phase and sway in a run or a turn.
    const cloth=(x,v,q,lift)=>{
      P(x,v,q);
      const u=x*(14.6+1.4*v)+.6*v;
      const fold=Math.cos(u)+.24*Math.cos(2*u+.28);
      q[2]-=lift+(.006+.026*v)*fold;
      q[1]-=.035*Math.cos(x*12.57)*v*v*v;
    };
    const layer=(a,b,start,stop,nu,nv,lift,opts)=>{
      const xx=u=>lerp(a,b,u), yy=v=>lerp(start,stop,v);
      this.sheet(nu,nv,(u,v,q)=>cloth(xx(u),yy(v),q,lift),
        (u,v)=>W(xx(u),yy(v)),{
          flip:true,sway:(u,v)=>yy(1-v)*.61,
          colf:(c,u,v)=>{
            const t=yy(1-v), wave=Math.cos(xx(u)*(14.6+1.4*t)+.6*t);
            c.multiplyScalar(.92+wave*.18-.19*Math.pow(v,5));
          },...opts
        });
    };
    const {main,sub,trim,dark,glow}=this.P, edging={col:trim,pbr:[.81,.32,.045]};
    for (const [a,b] of o.split ? [[-1,-.12],[.12,1]] : [[-1,1]]) {
      const n=o.split?18:36;
      layer(a,b,0,1,n,20,0,{lay:F.brocade,col:main,col2:dark,uvs:[2,3],...o});
      for(const [side,dir] of [[a,1],[b,-1]]){
        const x=side+dir*.087;
        const base=this.d.uv.length;
        layer(side,x,0,1,3,20,.006,{lay:F.trim,col:dark,col2:sub,flip:dir>0});
        for(let i=base;i<this.d.uv.length;i+=2){
          const u=this.d.uv[i];
          this.d.uv[i]=this.d.uv[i+1]*Math.round(len*5);
          this.d.uv[i+1]=u;
        }
        layer(side,side+dir*.018,0,1,1,20,.009,{...edging,flip:dir>0});
        layer(x,x+dir*.016,0,1,1,20,.009,{col:glow,pbr:[.15,.28,.41],flip:dir>0});
      }
      layer(a,b,.856,.986,n,3,.007,{col:dark,lay:F.trim,uvs:[o.split?3:6,1]});
      layer(a,b,.835,.851,n,1,.008,edging);
      layer(a,b,.984,1,n,1,.01,edging);
    }
    if(o.med!==0)layer(-.55,.55,.2,.2+Math.min(.55,.42/len),20,13,.008,
      {col:o.medc||dark,lay:this.L.crown==='ice'?F.star:this.L.crown==='horn'?F.lamellar:F.dragon});
    this.capeW = W; return this; }
  /** free streamer with its own chain */
  streamer(root, pts, w, o = {}) { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), n = o.seg || 4, cp = []; for (let i = 0; i <= n; i++) cp.push(c.getPoint(i / n)); const ch = this.chain(root, cp, { type: o.type || 'ribbon' }), p = V(), t = V(), s = V(), up = V(...(o.up || [0, 0, 1])); const wf = typeof w === 'function' ? w : () => w; return this.sheet(3, o.nv || 22, (u, v, q) => { c.getPoint(v, p); c.getTangent(v, t); s.crossVectors(t, up).normalize(); const k = (u - 0.5) * wf(v); q[0] = p.x + s.x * k; q[1] = p.y + s.y * k; q[2] = p.z + s.z * k; }, (u, v) => { const b = 1 - smooth(0, 0.1, v); const L = this.cw(ch, v * n, 1 - b); if (b > 0) L.push([root, b]); return L; }, { lay: F.plain, uvs: [1, 6], sway: (u, v) => (1 - v) * 1.1, ...o }); }
  build() { const D = this.d, g = new T.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(a, k)); A('position', new Float32Array(D.pos), 3); A('normal', new Float32Array(D.nor), 3); A('uv', new Float32Array(D.uv), 2); A('color', new Float32Array(D.col), 3); A('fab', new Float32Array(D.fab), 4); A('sway', new Float32Array(D.sw), 1); A('skinIndex', new Uint16Array(D.si), 4); A('skinWeight', new Float32Array(D.wt), 4); g.setIndex(new T.BufferAttribute(new Uint32Array(D.ix), 1)); this.d = null; return g; }
}

/* ================= costume vocabulary ================= */
const gold = (P) => ({ col: P.trim, pbr: METAL });
function collar(t, o = {}) { // crossed lapels: inner white layer, outer brocade trim
  const J = t.J, n = J.neck_01.y, w = t.J.spine_01.y + 0.1, P = t.P, deep = o.deep ?? 0.1; const path = (sd, e) => [[sd * 2.6, n + 0.012 + e], [sd * 1.8, n + 0.01 + e], [sd * 1.15, n - 0.004 + e], [sd * 0.66, n - 0.038 + e], [sd * 0.28, n - 0.075 - deep * 0.45 + e], [-sd * 0.12, n - 0.13 - deep * 0.5], [-sd * 0.5, lerp(n - 0.15, w, 0.6)], [-sd * 0.85, w]]; for (const [e, col, lay, wd, off] of [[0.016, '#ffffff', F.plain, 0.035, 0.012], [0, P.dark, F.trim, 0.052, 0.018]]) { t.strip('t', path(-1, e), wd, off, { col, lay, rep: 7, n: 30 }); t.strip('t', path(1, e), wd, off + 0.006, { col, lay, rep: 7, n: 30 }); } const bk = []; for (let i = 0; i <= 10; i++) bk.push([lerp(1.75, TAU - 1.75, i / 10), n + 0.01 + Math.sin((i / 10) * PI) * 0.01]); t.strip('t', bk, 0.05, 0.018, { col: P.dark, rep: 5 });
}
function sash(t, o = {}) { // waist: wide brocade girdle, cords, buckle, pendants
  const P = t.P, y = o.y ?? t.J.spine_01.y + 0.075, w = o.w ?? 0.1; t.ring('t', y, w, 0.02, { col: o.col || P.dark, bulge: 0.006, rep: 7 }); for (const e of [-1, 1]) { const E = []; for (let i = 0; i < 40; i++) E.push([(i / 40) * TAU, y + e * w * 0.5, 0.024]); t.cord('t', E, 0.006, { closed: 1 }); } const E = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; E.push([a, y - 0.004 + Math.cos(a) * 0.004, 0.032]); } t.cord('t', E, 0.0045, { closed: 1, col: P.sub, pbr: SILK }); const st = t.o; st.p.set(0, 0, 0); t.S.at('t', 0, y, 0.034, st); const z = st.p.z; t.add(GEO.sph(0.036, 20, 12), TR(0, y, z, 0, 0, 0, [1.25, 1, 0.42]), 'spine_01', gold(P)); t.add(GEO.tor(0.034, 0.006), TR(0, y, z + 0.012, 0, 0, 0, [1.25, 1, 1]), 'spine_01', gold(P)); t.add(GEO.sph(0.02, 16, 10), TR(0, y, z + 0.012, 0, 0, 0, [1.2, 1, 0.6]), 'spine_01', { col: P.glow, pbr: GEM });
  if (o.pend !== 0) for (const sd of o.pend || [1]) { t.S.at('t', sd * 0.75, y - 0.05, 0.04, (st.p.set(0, 0, 0), st)); const p = st.p.clone(); const pts = [[p.x, p.y, p.z], [p.x + sd * 0.012, p.y - 0.1, p.z + 0.03], [p.x + sd * 0.02, p.y - 0.2, p.z + 0.05], [p.x + sd * 0.024, p.y - 0.34, p.z + 0.06]]; const c = t.chain('pelvis', pts.map((q) => V(...q)), { type: 'ribbon' }); const cv = new T.CatmullRomCurve3(pts.map((q) => V(...q))); const L = cv.getPoints(16); t.tube(L, 0.0035, (i) => t.cw(c, (i / 16) * 3), { rad: 5, col: P.sub, pbr: SILK }); const m = cv.getPoint(0.42); t.add(GEO.tor(0.021, 0.007), TR(m.x, m.y, m.z, 0, sd * 0.6), t.cw(c, 1.26).map(([i, w_]) => [i - t.nb - t.orbAt, w_]), { col: lite(P.glow, 0.5), pbr: [0.05, 0.2, 0.05] }); const q = cv.getPoint(0.72); t.add(GEO.cone(0.016, 0.14, 10), TR(q.x, q.y - 0.02, q.z), t.cw(c, 2.2).map(([i, w_]) => [i - t.nb - t.orbAt, w_]), { col: P.trim, col2: P.sub, pbr: SILK, lay: F.hairy }); } }
/** layered shoulder armour; every tier is a cusped dome segment */
function shoulder(t, sd, o) { const J = t.J, k = sd > 0 ? 'l' : 'r', P = t.P, c = V(J.upperarm_l.x + (o.dx ?? 0.0), J.upperarm_l.y + (o.dy ?? 0.0), J.upperarm_l.z - 0.005), W = [['clavicle_' + k, 0.35], ['upperarm_' + k, 0.65]]; const tier = (r, p0, p1, th, cusp, oo = {}) => { const f = (u, v, q, e = 0) => { const a = lerp(-th, th, u), cu = cusp * Math.pow(Math.abs(Math.cos(a * 1.5)), 1.5), p = lerp(p0, p1 + cu, v), R = r * (1 + 0.07 * v) + e, ca = Math.cos(a); q[0] = sd * (c.x + Math.sin(p) * ca * R); q[1] = c.y + Math.cos(p) * ca * R * (o.flat ?? 0.95); q[2] = c.z + Math.sin(a) * R * 1.06; }; t.sheet(16, 10, f, () => W, { flip: sd < 0, lay: F.plate, pbr: METAL, col: P.main, ...oo }); const E = [], q = [0, 0, 0]; for (let i = 0; i <= 16; i++) { f(i / 16, 1, q, 0.002); E.push(V(...q)); } for (let i = 1; i < 8; i++) { f(1, 1 - i / 8, q, 0.002); E.push(V(...q)); } for (let i = 16; i >= 0; i--) { f(i / 16, 0, q, 0.002); E.push(V(...q)); } for (let i = 1; i < 8; i++) { f(0, i / 8, q, 0.002); E.push(V(...q)); } t.tube(E, oo.rim || 0.006, () => W, { closed: 1, rad: 5 }); return f; }; return { tier, W, c }; }
const horn = (t, pts, r, W, col) => t.tube(new T.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(14), r, () => W, { rad: 8, taper: (k) => Math.pow(1 - k, 0.8) + 0.04, col, pbr: METAL });
const SHOULDER = {
  dragon(t, sd) { const { tier, W, c } = shoulder(t, sd, { dx: 0.005, dy: 0.012 }), P = t.P; tier(0.078, 1.35, 2.0, 1.15, 0.2, { lay: F.scale, uvs: [1, 1] }); tier(0.09, 0.85, 1.5, 1.2, 0.22, { lay: F.scale }); tier(0.106, -0.55, 1.05, 1.25, 0.28); const x = sd * (c.x + 0.03), y = c.y + 0.105; t.add(GEO.sph(0.036, 18, 12), TR(x, y, c.z + 0.03, 0.2, 0, 0, [0.95, 0.75, 1.35]), W, gold(P)); t.add(GEO.sph(0.022, 14, 10), TR(x, y - 0.008, c.z + 0.085, 0.3, 0, 0, [1, 0.7, 1.3]), W, gold(P)); for (const q of [-1, 1]) { horn(t, [[x + q * 0.018, y + 0.02, c.z + 0.02], [x + q * 0.034, y + 0.055, c.z - 0.03], [x + q * 0.03, y + 0.075, c.z - 0.09], [x + q * 0.04, y + 0.11, c.z - 0.12]], 0.0085, W, lite(P.trim, 0.35)); horn(t, [[x + q * 0.016, y, c.z + 0.09], [x + q * 0.04, y - 0.01, c.z + 0.12], [x + q * 0.05, y + 0.02, c.z + 0.14]], 0.003, W, P.trim); t.add(GEO.sph(0.007, 8, 6), TR(x + q * 0.021, y + 0.008, c.z + 0.063), W, { col: P.glow, pbr: GLOW }); } },
  heavy(t, sd) { const { tier, W, c } = shoulder(t, sd, { dx: 0.0, dy: 0.015 }), P = t.P; tier(0.1, 1.3, 2.05, 1.2, 0.15, { lay: F.lamellar }); tier(0.118, 0.8, 1.5, 1.25, 0.2, { lay: F.lamellar }); tier(0.14, -0.7, 1.0, 1.35, 0.3, { rim: 0.009 }); for (let i = -1; i < 2; i++) horn(t, [[sd * (c.x + 0.05), c.y + 0.12, c.z + i * 0.06], [sd * (c.x + 0.085), c.y + 0.165, c.z + i * 0.075], [sd * (c.x + 0.09), c.y + 0.215 - Math.abs(i) * 0.02, c.z + i * 0.08]], 0.016, W, lite(P.trim, 0.2)); t.add(GEO.sph(0.026, 16, 12), TR(sd * (c.x + 0.12), c.y + 0.07, c.z, 0, 0, 0, [0.7, 1, 1]), W, { col: P.glow, pbr: GEM }); t.add(GEO.tor(0.03, 0.006), TR(sd * (c.x + 0.118), c.y + 0.07, c.z, 0, PI / 2, 0.5 * sd), W, gold(P)); },
  blade(t, sd) { const { tier, W, c } = shoulder(t, sd, { dx: 0.004, dy: 0.008 }), P = t.P; tier(0.072, 0.75, 1.75, 1.05, 0.25); tier(0.086, -0.4, 0.95, 1.1, 0.3); for (let i = 0; i < 3; i++) t.add(GEO.blade([[0, 0], [0.045, 0.07, 0.012, 0.19 - i * 0.035], [-0.03, 0.08, -0.03, 0]], 0.006, 0.008), TR(sd * (c.x + 0.028 + i * 0.026), c.y + 0.068 - i * 0.014, c.z, 0, sd > 0 ? 0 : PI, -0.75 - i * 0.28), W, { col: i % 2 ? P.trim : P.main, pbr: METAL }); t.add(GEO.sph(0.016), TR(sd * (c.x + 0.05), c.y + 0.07, c.z + 0.035), W, { col: P.glow, pbr: GEM }); },
  leaf(t, sd) { const { tier, W, c } = shoulder(t, sd, { dx: 0.002, dy: 0.006 }), P = t.P; tier(0.074, 0.9, 1.75, 1.1, 0.32, { col: P.sub }); for (let i = 0; i < 5; i++) { const q = i - 2; t.add(GEO.blade([[0, 0], [0.034, 0.05, 0.0, 0.135], [-0.034, 0.05, 0, 0]], 0.005, 0.006), new T.Matrix4().multiplyMatrices(TR(sd * (c.x - 0.02), c.y + 0.07, c.z + q * 0.026, q * 0.28, 0, -sd * (1.25 + (i % 2) * 0.16)), TR(0, 0, 0, 0, PI / 2)), W, { col: i % 2 ? P.sub : P.trim, pbr: METAL }); } t.add(GEO.sph(0.02), TR(sd * (c.x - 0.012), c.y + 0.085, c.z + 0.02), W, { col: P.glow, pbr: GEM }); },
  feather(t, sd) { const { W, c } = shoulder(t, sd, {}), P = t.P; for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const q = i - 3, l = (j ? 0.16 : 0.24) - Math.abs(q) * 0.018; t.sheet(4, 8, (u, v, o) => { const w = 0.03 * Math.sin(Math.min(1, v * 0.95 + 0.12) * 2.95), a = 1.05 + Math.abs(q) * 0.1 + j * 0.12, th = q * 0.28, r = v * l; o[0] = sd * (c.x - 0.02 + Math.sin(a) * r - v * v * 0.02); o[1] = c.y + 0.06 + Math.cos(a) * r - v * v * 0.07 + j * 0.02 + (Math.abs(u - 0.5) * -0.012); o[2] = c.z + q * 0.014 + Math.sin(th) * r + (u - 0.5) * 2 * w; }, () => W, { flip: sd > 0, lay: F.feather, pbr: [0.05, 0.5, 0.06], col: j ? P.sub : P.main, sway: (u, v) => (1 - v) * 0.25 }); } t.add(GEO.sph(0.024), TR(sd * (c.x - 0.01), c.y + 0.085, c.z + 0.01), W, { col: P.glow, pbr: GEM }); t.add(GEO.tor(0.027, 0.006), TR(sd * (c.x - 0.01), c.y + 0.085, c.z + 0.012), W, gold(P)); },
  ice(t, sd) { const { tier, W, c } = shoulder(t, sd, { dx: 0.004, dy: 0.012 }), P = t.P; tier(0.085, 1.1, 1.9, 1.15, 0.2, { lay: F.lamellar }); tier(0.108, -0.6, 1.2, 1.25, 0.3); const R = new Rand(sd + 5); for (let i = 0; i < 9; i++) { const a = R.r(-0.2, 1.1), z = R.r(-0.9, 0.9), h = R.r(0.08, 0.2) * (1 - Math.abs(z) * 0.35); t.add(GEO.cry(R.r(0.012, 0.022), h, 5), TR(sd * (c.x + Math.sin(a) * 0.1 * Math.cos(z)), c.y + Math.cos(a) * 0.1 * Math.cos(z) + h * 0.3, c.z + Math.sin(z) * 0.1, z * 0.8, 0, -sd * a), W, { col: lite(P.glow, 0.3), pbr: [0.1, 0.08, 0.4] }); } },
};
function vambrace(t, sd, o = {}) { const k = sd > 0 ? 'al' : 'ar', J = t.J, e = J.lowerarm_l.x, h = J.hand_l.x, P = t.P; t.patch(k, (u, v) => [u * TAU, lerp(e + 0.05, h - 0.008, v), 0.011 + 0.004 * Math.sin(v * PI)], { nu: 18, nv: 6, wrap: 1, lay: o.lay ?? F.lamellar, pbr: o.pbr || [0.4, 0.5, 0], col: o.col || P.dark, uvs: [2, 1] }); t.plate(k, -1.15, 1.15, e + 0.035, h - 0.012, 0.016, { bot: (u) => -0.02 * Math.abs(u - 0.5), top: (u) => -0.035 * Math.sin(u * PI), nu: 10, nv: 8, col: P.main, bulge: 0.01 }); t.ring(k, h - 0.006, 0.016, 0.013, { lay: -1, ...gold(P), bulge: 0.006 }); t.ring(k, e + 0.052, 0.014, 0.014, { lay: -1, ...gold(P), bulge: 0.005 }); }
/** A raised toe box, leather welt and metal piping. A soft skin-weight
 * transition just before the toe joint lets the soles flex during a stride. */
function shoes(t, col) {
  const {J,P,f} = t, k = f ? .84 : 1;
  // [distance along shoe, half width, height, rise of sole]
  const form = [[-.091,.004,.056,0],[-.081,.032,.087,0],[-.049,.050,.108,0],[-.008,.046,.116,0],
    [.024,.048,.094,0],[.065,.056,.064,0],[.106,.057,.048,0],[.136,.052,.042,.002],
    [.164,.039,.046,.007],[.182,.024,.053,.017],[.192,.004,.058,.043]];
  for (const s of [-1,1]) {
    const side = s > 0 ? 'l' : 'r', x = J.ball_l.x * s;
    const skin = (u, v, x, y, z) => {
      const w = smooth(.065*k, .132*k, z);
      return [['foot_'+side,1-w], ['ball_'+side,w]];
    };
    const n = form.length-1;
    const upper = (u,v,q) => {
      const [z,w,h,y] = form[Math.round(v*n)];
      q[0] = x + w * Math.cos(u*PI) * k;
      q[1] = k * (y + .014 + (h - y - .014)*Math.pow(Math.max(0,Math.sin(u*PI)),.65));
      q[2] = z * k;
    };
    t.sheet(10,n,upper,skin,{col, pbr:LEATHER, flip:true, colf(c,u,v) {
      c.multiplyScalar(.55 + .5*Math.sin(u*PI));
    }});
    const darkSole = dark(P.dark,.42);
    t.sheet(2,n,(u,v,q) => {
      const [z,w,,y] = form[Math.round(v*n)];
      q[0]=x + w*(u*2-1)*k; q[1]=(y-.005)*k; q[2]=z*k;
    },skin,{col:darkSole,pbr:LEATHER});
    for(const d of [-1,1]) {
      const edge=[];
      for (const [z,w,,y] of form) edge.push(V(x+d*w*k,(y+.014)*k,z*k));
      t.tube(edge,.0036,i=>skin(0,0,0,0,edge[i].z),{rad:4});
      t.sheet(2,n,(u,v,q) => {
        const [z,w,,y] = form[Math.round(v*n)];
        q[0]=x+d*(w+Math.sin(u*PI)*.003)*k; q[1]=(y+.019*u-.005)*k; q[2]=z*k;
      },skin,{col:darkSole,pbr:LEATHER,flip:d<0});
    }
    for(const i of [5,7]){
      const points=[], q=[];
      for(let j=0;j<=10;j++) {
        upper(j/10, i/n, q); points.push(V(...q));
      }
      t.tube(points,.004,()=>skin(0,0,0,0,points[0].z),{rad:4,col:i===5?P.main:P.trim});
    }
  }
}
function boots(t, o = {}) { shoes(t,o.col || t.P.dark); const J = t.J, P = t.P, top = o.top ?? J.calf_l.y - 0.06, d4 = (d) => (d & 4) > 0; t.shell((x, y, z, d) => d4(d) && y < top, (x, y) => 0.008 + 0.008 * smooth(top - 0.08, top, y), { col: o.col || P.dark, pbr: LEATHER, all: 1, floor: 0.004 }); for (const [k, sd] of [['ll', 1], ['lr', -1]]) { void sd; t.ring(k, top - 0.012, 0.03, 0.017, { col: o.cuff || P.main, rep: 2, lay: F.trim, bulge: 0.004 }); if (o.greave) { t.plate(k, -1.2, 1.2, top + 0.035, J.foot_l.y + 0.05, 0.02, { top: (u) => 0.05 * Math.sin(u * PI) - 0.03, bot: (u) => -0.02 * Math.sin(u * PI), col: o.gcol || P.main, nv: 14, bulge: 0.012 }); const knee = t.S.at(k, 0, top + .033, .029, t.o);
    t.push(GEO.sph(.017, 10, 8).clone().applyMatrix4(TR(...knee.p.toArray(), 0, 0, 0, [1, 1.2, .58])), t.bodyW(knee.v, knee.m), { col: P.glow, pbr: GEM }); } else { const E = []; for (let i = 0; i <= 8; i++) E.push([Math.sin(i * 0.9) * 0.0 + (i % 2 ? 0.35 : -0.35), lerp(top - 0.04, J.foot_l.y + 0.06, i / 8), 0.012]); t.cord(k, E, 0.0032, {}); } t.ring(k, J.foot_l.y + 0.035, 0.016, 0.014, { lay: -1, ...gold(P), bulge: 0.004 }); } }
const torsoShell = (t, o, hi = 9, lo = 0) => t.shell((x, y, z, d) => (d & 1 || (d & 4 && y > t.J.thigh_l.y - 0.12)) && y < hi && y > lo, o.off ?? 0.006, o);
const armShell = (t, x0, x1, off, o) => t.shell((x, y, z, d) => ((d & 2) > 0 || (d & 1 && Math.abs(x) > t.J.upperarm_l.x * 0.8)) && Math.abs(x) > x0 && Math.abs(x) < x1, off, o);
const legShell = (t, off, o, lo = 0.05) => t.shell((x, y, z, d) => ((d & 4) > 0 || (d & 1 && y < t.J.pelvis.y + 0.06)) && y > lo, off, o);

/** full costume for one hero; returns the visible-skin predicate */
export function dress(t) {
  const { L, P, J, f } = t, nY = J.neck_01.y, wY = J.spine_01.y + 0.075, sh = J.upperarm_l.x, st = L.top, D = L.dress || {}; t.orbAt = 0; t.chain('spine_02', [V(), V(0, 0.01, 0), V(0, 0.02, 0), V(0, 0.03, 0), V(0, 0.04, 0), V(0, 0.05, 0), V(0, 0.06, 0)], { type: 'orb' }); const vis = { chest: nY - 0.02, arm: [9, 9], leg: -1 };
  const hi = L.sk?.len ?? (st === 'robe' ? 0.9 : 0.5), sy = wY - 0.015, pat = F[D.pat || 'skirt'];
  // The opaque continuous lining on a floor-length robe permanently encloses
  // the knees. Omit the covered trousers, so even a fully raised thigh cannot
  // pop out through the garment between two fabric simulation chains.
  if (st !== 'robe' || hi < .92) legShell(t, .007, { col: D.pants || P.dark, pbr: CLOTH }, .2); if (D.bare) vis.leg = 9;
  if (st === 'robe') {
    const neck = f ? (a) => nY + 0.01 - 0.1 * Math.pow(Math.max(0, Math.cos(a)), 5) : (a) => nY + 0.01 - 0.1 * Math.pow(Math.max(0, Math.cos(a)), 5); t.patch('t', (u, v) => { const a = u * TAU; return [a, lerp(neck(a), wY - 0.04, v), 0.01]; }, { nu: 56, nv: 22, wrap: 1, lay: F.brocade, col: P.main, uvs: [4, 2], pbr: SILK }); collar(t, { deep: f ? 0.07 : 0.08 }); t.patch('t', (u, v) => [lerp(-0.8, 0.8, u), lerp(nY - 0.052 - 0.012 * Math.cos((u - 0.5) * 6.28), nY - 0.2, v), 0.0075], { nu: 14, nv: 6, lay: F.lotus, col: f ? lite(P.sub, 0.35) : '#f4f4f6', uvs: [1.4, 1], pbr: SILK }); vis.chest = nY - 0.075; sash(t, { w: f ? 0.115 : 0.1, pend: f ? [1] : [1, -1] });
    t.skirtRig(sy, hi, L.sk.flare); t.panel(0, TAU, hi, { off: 0.006, lay: F.plain, col: D.under || P.sub, col2: D.under2 || lite(P.sub, 0.25), folds: 13, amp: 0.012, nu: 56, uvs: [8, 4], nv: 16 }); const g = L.sk.open ?? 0.42; t.panel(g, TAU - g, hi * 0.985, { off: 0.016, lay: pat, col: P.main, col2: D.fade, folds: 10, amp: 0.017, edge: 0.034, rep: 6, nu: 52, nv: 16 }); if (L.sk.front !== 0) t.panel(-0.36, 0.36, hi * 0.86, { off: 0.026, lay: F.dragon, col: P.dark, folds: 3, amp: 0.004, rep: 1, uvs: [1, 2], nu: 8, edge: 0.02, hem: 0.006 }); if (L.sk.over) t.panel(0.7, TAU - 0.7, hi * 0.5, { off: 0.028, lay: pat, col: D.over || P.sub, folds: 12, amp: 0.014, rep: 5, edge: 0.024, cut: (u) => 0.1 * Math.sin(u * PI), hem: 0.004 });
    const wr = J.hand_l.x; for (const sd of [1, -1]) t.sleeve(sd, sh * 0.6, wr + 0.02, L.sleeve ?? 0.26, { flare: 0.1, start: 0.34, off: 0.014, lay: pat, col: P.main, col2: D.sleeve2, cuffCol: P.dark, pbr: SILK });
    armShell(t, sh * 0.35, sh + 0.1, 0.0085, { col: P.main, lay: F.plain, pbr: SILK }); boots(t, { top: J.calf_l.y - 0.2, col: f ? P.sub : P.dark });
  } else if (st === 'armor') {
    torsoShell(t, { col: P.dark, off: 0.006 }, nY - 0.005); t.patch('t', (u, v) => [u * TAU, lerp(nY - 0.015, wY - 0.05, v), 0.012], { nu: 48, nv: 20, wrap: 1, lay: F.scale, pbr: [0.8, 0.36, 0], col: P.main, uvs: [5, 3] }); t.patch('t', (u, v) => [u * TAU, lerp(nY + 0.035, nY - 0.02, v), 0.012 + 0.012 * v], { nu: 32, nv: 4, wrap: 1, lay: F.trim, col: P.dark, uvs: [5, 1], pbr: SILK }); t.ring('t', nY - 0.02, 0.02, 0.02, { lay: -1, ...gold(P), bulge: 0.007 });
    for (const sd of [1, -1]) t.plate('t', sd * 0.06, sd * 1.12, nY - 0.055, J.spine_02.y + 0.045, 0.022, { top: (u) => 0.02 * Math.sin(u * 2.4), bot: (u) => 0.045 * u - 0.012, nu: 14, nv: 12, bulge: 0.02, rim: 0.0065, flip: sd < 0 }); t.plate('t', 2.1, 4.18, nY - 0.04, J.spine_02.y + 0.02, 0.02, { nu: 20, nv: 10, bulge: 0.012, lay: F.dragon }); for (let i = 0; i < 2; i++) t.plate('t', -0.75 + i * 0.08, 0.75 - i * 0.08, J.spine_02.y + 0.035 - i * 0.052, J.spine_02.y - 0.025 - i * 0.052, 0.026 - i * 0.002, { bot: (u) => -0.02 * Math.sin(u * PI), lay: F.trim, uvs: [2, 1], nu: 14, nv: 5, bulge: 0.006 }); const o = t.o; o.p.set(0, 0, 0); t.S.at('t', 0, J.spine_02.y + 0.075, 0.04, o); t.add(GEO.sph(0.034, 20, 14), TR(0, o.p.y, o.p.z, 0, 0, 0, [1, 1, 0.5]), 'spine_03', gold(P)); t.add(GEO.sph(0.024, 18, 12), TR(0, o.p.y, o.p.z + 0.012, 0, 0, 0, [1, 1, 0.6]), 'spine_03', { col: P.glow, pbr: GEM }); t.add(GEO.tor(0.037, 0.005), TR(0, o.p.y, o.p.z + 0.004), 'spine_03', gold(P)); sash(t, { w: 0.085, y: wY - 0.012, pend: [1] });
    // The overlapping collar follows the clavicles as the arms rotate.
    if (!L.fur) for (const sd of [-1, 1]) {
      const path = [[.02,nY-.061],[.36,nY-.049],[.91,nY-.031],[1.42,nY-.018],[1.93,nY-.022]];
      t.strip('t', path.map(([a,y]) => [sd*a,y]), .036, .037,
        { col:P.dark, lay:F.trim, pbr:METAL, flip:sd<0, n:14, rep:3 });
    }
    armShell(t, sh * 0.6, J.lowerarm_l.x + 0.1, 0.011, { col: P.sub, lay: F.brocade, uvs: [2, 1], pbr: SILK }); for (const sd of [1, -1]) { vambrace(t, sd); t.ring(sd > 0 ? 'al' : 'ar', J.lowerarm_l.x - 0.045, 0.03, 0.015, { col: P.dark, lay: F.trim }); } armShell(t, J.hand_l.x - 0.02, 9, 0.004, { col: dark(P.dark, 0.3), pbr: LEATHER });
    // Split surcoat. Independent front and rear panels leave room for the stride.
    t.skirtRig(sy - .01, hi, L.sk.flare * .75);
    t.panel(2.06, TAU - 2.06, hi, {
      off: .009, lay: pat, col: P.sub, col2: D.fade || mixc(P.sub,P.main,.44),
      folds: 10, amp: .018, rep: 4, edge: .024, nu: 38, hem: .004,
      cut: u => -.14 * Math.pow(Math.cos(u * PI), 4)
    });
    t.panel(-.39, .39, Math.min(.66, hi*.92), {
      off: .017, lay: F.lamellar, col: P.dark, folds: 3, amp: .003,
      nu: 10, rep: 1, edge: .018, hem: .004, cut: u => .058 * Math.sin(u * PI)
    });
    t.panel(-.31, .31, Math.min(.61, hi*.84), {
      off: .031, lay: F.dragon, col: P.main, col2: dark(P.main,.27),
      folds: 2, amp: .003, rep: 1, nu: 10, edge: .016, hem: .004,
      cut: u => .064 * Math.sin(u * PI)
    });
    for (const sd of [-1,1]) {
      const k = sd > 0 ? 'll' : 'lr';
      t.plate(k,-1.3,1.3,J.thigh_l.y-.01,J.thigh_l.y-.15,.031,{lay:F.lamellar, nu:12, nv:8, bot:u=>-.021*Math.sin(u*PI)});
      t.ring(k, J.thigh_l.y-.179, .033, .012, {lay:F.trim, col:P.main, pbr:LEATHER});
      t.ring(k, J.thigh_l.y-.228, .013, .014, {lay:-1, ...gold(P), bulge:.002});
    }
    const tl = L.sk.tasset ?? 0.27; for (const [a, w, l] of [[.87, .55, .57], [1.93, .58, 1.06], [2.9, .42, .92], [-.87, .55, .57], [-1.93, .58, 1.06], [-2.9, .42, .92]]) { t.panel(a - w, a + w, tl * l, { off: 0.026 + (Math.abs(a) > 1.5 && Math.abs(a) < 2.5 ? 0.008 : 0), fl: 1.0, lay: F.lamellar, pbr: [0.85, 0.34, 0], col: P.main, folds: 1, amp: 0, rep: 1, uvs: [1, 1], nu: 10, nv: 8, edge: 0.02, hem: 0.007, cut: (u) => 0.03 * Math.sin(u * PI), sway: 0 }); } boots(t, { greave: 1 }); vis.arm = [9, 9];
  } else if (st === 'light') {
    torsoShell(t, { col: P.main, off: 0.0085, pbr: SILK }, nY + 0.0); t.patch('t', (u, v) => { const a = u * TAU; return [a, lerp(nY + 0.008 - 0.09 * Math.pow(Math.max(0, Math.cos(a)), 5), wY - 0.04, v), 0.011]; }, { nu: 48, nv: 20, wrap: 1, lay: F.brocade, col: P.main, uvs: [4, 2], pbr: SILK }); collar(t, { deep: 0.06 }); vis.chest = nY - 0.09; t.plate('t', -2.2, 0.35, J.spine_03.y + 0.07, J.spine_02.y - 0.05, 0.022, { nu: 26, nv: 10, lay: F.lamellar, col: P.sub, uvs: [2, 0.8], top: (u) => 0.05 * Math.sin(u * 3), bot: (u) => 0.03 * u }); t.strip('t', [[2.4, nY - 0.06], [1.3, nY - 0.05], [0.3, J.spine_03.y], [-0.9, J.spine_02.y], [-1.9, J.spine_01.y + 0.12]], 0.034, 0.032, { col: P.dark, pbr: LEATHER, rep: 10 }); sash(t, { w: 0.08, pend: [1] });
    armShell(t, sh * 0.5, J.lowerarm_l.x + 0.1, 0.012, { col: P.main, lay: F.brocade, uvs: [2, 1], pbr: SILK }); for (const sd of [1, -1]) { vambrace(t, sd, { lay: F.plain, pbr: LEATHER }); t.ring(sd > 0 ? 'al' : 'ar', J.lowerarm_l.x - 0.02, 0.036, 0.016, { lay: F.trim, col: P.dark }); }
    t.skirtRig(sy - 0.01, hi, L.sk.flare); t.panel(0.25, TAU - 0.25, hi, { off: 0.008, lay: F.plain, col: P.sub, folds: 12, amp: 0.014, uvs: [6, 2], edge: 0.026, nu: 48 }); t.panel(0.75, TAU - 0.75, hi * 0.72, { off: 0.018, lay: pat, col: P.main, folds: 9, rep: 5, edge: 0.028, cut: (u) => 0.12 * Math.sin(u * PI), nu: 44 }); t.panel(-0.3, 0.3, hi * 0.95, { off: 0.024, lay: F.lotus, col: P.dark, folds: 2, amp: 0.003, rep: 1, nu: 8, edge: 0.022, hem: 0.005 }); boots(t, { col: P.dark, cuff: P.main });
  } else { // fitted assassin / marksman
    torsoShell(t, { col: P.dark, off: 0.005, pbr: LEATHER }, nY - 0.03, wY - 0.2); t.patch('t', (u, v) => { const a = u * TAU; const c = Math.cos(a); return [a, lerp(J.spine_03.y + 0.085 - 0.035 * Math.pow(Math.abs(c), 6) - (c < 0 ? 0.05 * -c : 0), wY - 0.06, v), 0.013]; }, { nu: 52, nv: 18, wrap: 1, lay: F.brocade, col: P.main, uvs: [4, 2], pbr: [0.2, 0.42, 0] }); { const E = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, c = Math.cos(a); E.push([a, J.spine_03.y + 0.085 - 0.035 * Math.pow(Math.abs(c), 6) - (c < 0 ? 0.05 * -c : 0), 0.015]); } t.cord('t', E, 0.006, { closed: 1 }); } for (const sd of [1, -1]) { t.plate('t', sd * 0.1, sd * 0.95, J.spine_03.y + 0.055, J.spine_02.y + 0.035, 0.018, { top: (u) => 0.02 * u, bot: (u) => 0.03 * Math.abs(u - 0.4), bulge: 0.012, flip: sd < 0 }); t.strip('t', [[sd * 0.55, J.spine_03.y + 0.05], [sd * 0.95, nY - 0.04], [sd * 1.9, nY - 0.03], [sd * 2.6, J.spine_03.y + 0.02]], 0.028, 0.016, { col: P.dark, rep: 5 }); } for (let i = 0; i < 4; i++) t.cord('t', [[-0.16, J.spine_02.y - i * 0.024, 0.018], [0.16, J.spine_02.y - 0.014 - i * 0.024, 0.018]], 0.0028, {}); t.ring('t', nY + 0.012, 0.045, 0.008, { lay: F.trim, col: P.dark, rep: 4 }); sash(t, { w: 0.07, y: wY - 0.015, pend: [-1] }); t.ring('t', wY - 0.075, 0.03, 0.026, { col: P.dark, pbr: LEATHER, tilt: 0.02, lay: F.trim }); vis.chest = J.spine_03.y + 0.02; vis.arm = [sh + 0.02, J.lowerarm_l.x + 0.02];
    for (const sd of [1, -1]) { vambrace(t, sd, { lay: F.plain, pbr: LEATHER, col: P.dark }); const k = sd > 0 ? 'al' : 'ar'; t.ring(k, sh + 0.12, 0.026, 0.006, { lay: F.trim, col: P.main, bulge: 0.005 }); } armShell(t, J.lowerarm_l.x + 0.01, J.lowerarm_l.x + 0.08, 0.007, { col: P.dark, pbr: LEATHER }); armShell(t, J.hand_l.x - 0.03, J.hand_l.x + 0.06, 0.004, { col: P.dark, pbr: LEATHER }); t.skirtRig(sy - 0.02, hi, L.sk.flare); for (const [a0, a1, l, c, ly] of [[0.55, 2.5, 1, P.sub, F.plain], [-2.5, -0.55, 0.8, P.sub, F.plain], [0.75, 2.2, 0.78, P.main, pat], [-2.2, -0.75, 0.6, P.main, pat], [2.3, TAU - 2.3, 1.0, P.main, pat]]) t.panel(a0, a1, hi * l, { off: ly ? 0.02 : 0.01, lay: ly, col: c, folds: 9, amp: 0.012, edge: 0.024, rep: ly ? 2 : 4, cut: (u) => 0.14 * u * (a0 > 0 ? 1 : -1), hem: 0.004, nu: 18 }); t.panel(-0.2, 0.2, hi * 0.72, { off: 0.026, lay: F.dragon, col: P.dark, folds: 2, amp: 0.002, rep: 1, nu: 6, edge: 0.018, hem: 0.005 }); boots(t, { top: J.calf_l.y + 0.1, col: P.dark, cuff: P.main, greave: D.greave }); for (const k of ['ll', 'lr']) t.ring(k, J.thigh_l.y - 0.2, 0.022, 0.008, { lay: F.trim, col: P.main });
  }
  if (L.pauldron) for (const sd of [1, -1]) SHOULDER[L.pauldron](t, sd);
  if (L.cp) t.cape({ cut: x => .09*Math.abs(x)+.045*Math.cos(x*7), out:.27, lay: F.brocade, col: P.main, col2: P.dark, pbr: SILK, ...L.cp });
  if (L.fur) { const R = new Rand(3); for (let j = 0; j < 2; j++) for (let i = 0; i < 64; i++) { const a = lerp(-2.45, 2.45, i / 63) + PI, x = Math.sin(a) * (0.1 + j * 0.035), z = Math.cos(a) * (0.085 + j * 0.02) - 0.01, y = nY - 0.005 - j * 0.02 - Math.abs(x) * 0.12 + R.r(-0.01, 0.01), l = R.r(0.07, 0.11); horn2(t, [[x, y, z], [x + Math.sin(a) * l * 0.55, y + 0.015, z + Math.cos(a) * l * 0.55], [x + Math.sin(a) * l + R.r(-0.015, 0.015), y - 0.035, z + Math.cos(a) * l]], 0.017, [['spine_03', 1]], lite(P.sub, 0.65 + R.n() * 0.3)); } }
  if (L.ribbon) for (const sd of [1, -1]) { const x = sd * (sh + 0.16); t.streamer('lowerarm_' + (sd > 0 ? 'l' : 'r'), [[x, J.upperarm_l.y + 0.0, -0.06], [x + sd * 0.02, J.upperarm_l.y - 0.22, -0.16], [x - sd * 0.03, J.upperarm_l.y - 0.5, -0.2], [x + sd * 0.02, J.upperarm_l.y - 0.85, -0.22], [x - sd * 0.04, 0.22, -0.2]], (v) => 0.085 * (1 - v * 0.35), { col: lite(P.sub, 0.3), col2: P.glow, pbr: [0, 0.35, 0.12], lay: F.lotus, uvs: [0.4, 4], up: [0, 0, 1] }); const st2 = []; for (let i = 0; i <= 14; i++) { const a = PI / 2 + (i / 14) * PI; st2.push([a, nY - 0.2 - Math.sin((i / 14) * PI) * 0.04]); } t.strip('t', st2, 0.075, 0.05, { col: lite(P.sub, 0.3), lay: F.lotus, pbr: [0, 0.35, 0.1], rep: 2 }); }
  if (L.scarf) { t.ring('t', nY - 0.022, 0.06, 0.03, { lay: F.plain, col: P.main, bulge: 0.02, pbr: CLOTH, rep: 3 }); t.ring('t', nY - 0.05, 0.045, 0.034, { lay: F.plain, col: dark(P.main, 0.2), bulge: 0.018, pbr: CLOTH, rep: 3, tilt: -0.015 }); for (const sd of [1, -1]) t.streamer('spine_03', [[sd * 0.04, nY, -0.1], [sd * 0.08, nY - 0.15, -0.22], [sd * 0.11, nY - 0.4, -0.32], [sd * 0.14, nY - 0.75, -0.4]], (v) => 0.07 + v * 0.05, { col: P.main, col2: P.glow, lay: F.brocade, uvs: [0.4, 2.5] }); }
  if (L.feathers) for (let i = 0; i < 7; i++) { const k = i - 3; t.streamer('pelvis', [[k * 0.03, wY - 0.06, -0.12], [k * 0.09, wY - 0.22, -0.3], [k * 0.16, wY - 0.52, -0.46 + Math.abs(k) * 0.03], [k * 0.22, 0.2 + Math.abs(k) * 0.05, -0.6 + Math.abs(k) * 0.05]], (v) => 0.02 + 0.13 * Math.sin(Math.min(1, v * 0.92 + 0.04) * 3.0) * (0.35 + v * 0.65), { lay: F.feather, uvs: [1, 1], uvo: [0, 0], col: k % 2 ? P.main : P.sub, col2: lite(P.trim, 0.1), pbr: [0.1, 0.42, 0.12], type: 'feather', seg: 3, nv: 18 }); }
  if (L.quiver) { t.add(GEO.cyl(0.036, 0.045, 0.4, 14), TR(0.05, nY - 0.14, -0.15, 0.12, 0, 0.5), 'spine_03', { lay: F.trim, col: P.dark, pbr: LEATHER }); for (const y of [-0.17, 0.17]) t.add(GEO.tor(0.044, 0.006), new T.Matrix4().multiplyMatrices(TR(0.05, nY - 0.14, -0.15, 0.12, 0, 0.5), TR(0, y, 0, PI / 2)), 'spine_03', gold(P)); for (let i = 0; i < 6; i++) { const m = new T.Matrix4().multiplyMatrices(TR(0.05, nY - 0.14, -0.15, 0.12, 0, 0.5), TR(Math.cos(i) * 0.02, 0.26 + (i % 3) * 0.015, Math.sin(i * 1.7) * 0.02)); t.add(GEO.cyl(0.0035, 0.0035, 0.16, 5), m, 'spine_03', { col: P.sub, pbr: CLOTH }); for (let q = 0; q < 3; q++) t.add(GEO.blade([[0, 0], [0.018, 0.02, 0.014, 0.07], [0, 0.085, 0, 0.08]], 0.0015, 0.001), m.clone().multiply(TR(0, 0.0, 0, 0, (q * TAU) / 3)), 'spine_03', { col: i % 2 ? '#f6efe0' : P.glow, pbr: CLOTH }); } }
  // head ornament, drawn for the old head and mapped onto the new one
  if (L.crown) { const n0 = t.d.pos.length, H = J.Head, k = L.crownK ?? (f ? 0.86 : 0.88); crown(t, L.crown, P); for (let i = n0; i < t.d.pos.length; i += 3) { t.d.pos[i] *= k; t.d.pos[i + 1] = H.y + (L.crownY ?? 0.155) + (t.d.pos[i + 1] - 1.765) * k; t.d.pos[i + 2] = H.z + 0.005 + (t.d.pos[i + 2] + 0.005) * k * 1.04; } }
  finery(t);
  regalia(t);
  if (L.mask) {
    // Fit over the raised nose and jaw, ending at the sideburns.
    const H=J.Head;
    const veil=(u,v,q)=>{
      const a=(u-.5)*2.84, b=Math.abs(a)/1.42, tip=Math.exp(-a*a*14);
      q[0]=H.x+Math.sin(a)*(.089-v*.014);
      q[1]=H.y+.032+.008*tip+.015*b-v*(.097-.044*b);
      q[2]=H.z+.008+Math.cos(a)*(.095-.011*v)+.012*tip*(1-v)+.004*Math.sin(v*9)*Math.cos(a);
    };
    t.sheet(24,10,veil,()=>[['Head',1]],{lay:F.brocade,col:P.dark,pbr:LEATHER,uvs:[1.5,1]});
    for(const edge of [0,1]) t.tube(Array.from({length:25},(_,i)=>{
      const q=[]; veil(i/24,edge,q);return V(...q);
    }),.0023,()=>[['Head',1]],{col:P.trim,pbr:METAL,rad:4});
  }
  if (L.shield) { const m = t.grip('l').multiply(TR(0, 0, -0.06)), q = (a) => new T.Matrix4().multiplyMatrices(m, a || TR()), o = 'hand_l'; const s = t.d.pos.length; void s; t.add(new T.CylinderGeometry(0.36, 0.4, 0.05, 8, 1), q(TR(-0.03, 0, 0, PI / 2, PI / 8)), o, { col: P.main, lay: F.plate, pbr: METAL }); t.add(grid(16, 16, (u, v, w) => { const r = v * 0.345, a = u * TAU; w[0] = Math.cos(a) * r; w[1] = Math.sin(a) * r; w[2] = -0.03 - Math.cos((v * PI) / 2) * 0.06; }), q(TR(-0.03, 0, 0, 0, 0, 0)), o, { col: P.main, lay: F.dragon, pbr: METAL }); { const g = new T.PlaneGeometry(0.46, 0.46, 1, 1); t.add(g, q(TR(-0.03, 0, -0.085, 0, PI)), o, { col: P.main, lay: F.dragon, pbr: METAL }); } t.add(GEO.tor(0.375, 0.026, TAU, 8), q(TR(-0.03, 0, -0.01, 0, 0, PI / 8)), o, gold(P)); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; t.add(GEO.cone(0.035, 0.1, 6), q(TR(-0.03 + Math.cos(a) * 0.4, Math.sin(a) * 0.4, -0.01, 0, 0, a - PI / 2)), o, { col: P.trim, pbr: METAL }); t.add(GEO.sph(0.02, 10, 8), q(TR(-0.03 + Math.cos(a) * 0.3, Math.sin(a) * 0.3, -0.05)), o, { col: P.glow, pbr: GEM }); } }
  const gr = t.grip('r').multiply(TR(0, 0, 0, 0, 0, L.weapon === 'lotus' || L.weapon === 'starstaff' || L.weapon === 'lantern' ? 0.78 : 0)), gl = t.grip('l'), R_ = (g, m, o) => t.add(g, new T.Matrix4().multiplyMatrices(gr, m || TR()), 'hand_r', o), L_ = (g, m, o) => t.add(g, new T.Matrix4().multiplyMatrices(gl, m || TR()), 'hand_l', o); WEAPONS[L.weapon]?.(R_, P, L_);
  if (L.orb === 'swords') for (let i = 0; i < 6; i++) WEAPONS.sword((g, m, o) => t.add(g, new T.Matrix4().multiplyMatrices(TR(0, 0, 0, 0, 0, PI, 0.82), m || TR()), [[i, 1]], o), P); else if (L.orb === 'star') { t.add(new T.IcosahedronGeometry(0.06, 2), null, [[0, 1]], { col: P.glow, pbr: GLOW }); t.add(GEO.tor(0.105, 0.005), TR(0, 0, 0, 1.2), [[0, 1]], gold(P)); t.add(GEO.tor(0.125, 0.004), TR(0, 0, 0, 0.3, 0.6), [[0, 1]], gold(P)); for (let i = 1; i < 6; i++) t.add(new T.OctahedronGeometry(0.02), null, [[i, 1]], { col: i % 2 ? P.trim : P.glow, pbr: [0, 0.2, 1.2] }); } else if (L.orb === 'water') { t.add(GEO.sph(0.07, 22, 16), null, [[0, 1]], { col: P.glow, pbr: [0.1, 0.06, 0.45] }); for (let i = 1; i < 6; i++) t.add(GEO.sph(0.016 + (i % 3) * 0.007), null, [[i, 1]], { col: lite(P.glow, 0.3), pbr: [0.1, 0.06, 0.4] }); }
  return (x, y, z, d) => { const X = Math.abs(x); if (d & 2) return X > J.hand_l.x - 0.03 || (X > vis.arm[0] && X < vis.arm[1]); if (d & 4) return false; return y > vis.chest; };
}
const horn2 = (t, pts, r, W, col) => t.tube(new T.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(4), r, () => W, { rad: 4, taper: (k) => 1 - k * 0.9, col, pbr: [0, 0.95, 0] });
export { F, lite, dark, smooth, lerp };
