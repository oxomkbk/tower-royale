/** Lightweight chain cloth: verlet strands anchored to body bones, colliding with legs and torso. Writes bone world matrices directly. */
import * as T from 'three';
const V = () => new T.Vector3(), UP = new T.Vector3();
const K = { skirt: [26, 0.9, 0.75, 1], cape: [5, 0.94, 0.8, 1.2], sleeve: [9, 0.9, 1, 0.5], ribbon: [3.2, 0.95, 0.55, 1.6], feather: [14, 0.93, 0.3, 1], hair: [10, 0.92, 0.7, 0.8], tail: [7, 0.94, 0.75, 1] }; // stiffness, damping, gravity, wind
const d2 = V(), a = V(), b = V(), c = V(), d = V(), e = V(), q = new T.Quaternion(), q2 = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1), m1 = new T.Matrix4();
export class Cloth {
  constructor(chains, bones, av, extra) { this.body = extra.body; // bones: flat list of chain bones in chain order
    this.av = av; this.ch = chains.filter((x) => x.type !== 'orb').map((x) => { const root = extra.map[x.root], inv = av.rest[x.root].clone().invert(), n = x.pts.length; return { t: x.type, split: x.split, k: K[x.type] || K.ribbon, root, inv, rest: x.pts, loc: x.pts.map((p) => p.clone().applyMatrix4(inv)), len: x.pts.map((p, i) => (i ? p.distanceTo(x.pts[i - 1]) : 0)), dir: x.pts.slice(0, -1).map((p, i) => x.pts[i + 1].clone().sub(p).normalize()), p: x.pts.map(V), o: x.pts.map(V), tg: x.pts.map(V), b: bones.slice(x.at, x.at + n - 1), q0: new T.Quaternion().setFromRotationMatrix(av.rest[x.root]) }; });
    // Split surcoats collide locally with the legs. A closed skirt needs
    // the tighter midpoint constraints to stop a raised knee poking through.
    this.forward = V();
    this.closed = this.ch.filter(x => x.t === 'skirt' && !x.split);
    this.m = extra.map; this.cold = true; this.legs = [['thigh_l', 'calf_l', 0.088, 0.07], ['calf_l', 'foot_l', 0.07, 0.05], ['thigh_r', 'calf_r', 0.088, 0.07], ['calf_r', 'foot_r', 0.07, 0.05]].map(([x, y, r, r2]) => ({ a: extra.map[x], b: extra.map[y], r, r2, A: V(), B: V() })); this.tor = [['pelvis', 'spine_03', 0.15, 0.135], ['spine_03', 'neck_01', 0.135, 0.06]].map(([x, y, r, r2]) => ({ a: extra.map[x], b: extra.map[y], r, r2, A: V(), B: V() })); this.arms = ['l', 'r'].map((s) => ({ a: extra.map['upperarm_' + s], b: extra.map['lowerarm_' + s], r: 0.06, r2: 0.05, A: V(), B: V() })); this.root = extra.map.pelvis; this.last = V(); this.t = Math.random() * 50; this.acc = 0;
  }
  push(p, L, s, pad) { for (const k of L) { d.subVectors(k.B, k.A); const l2 = d.lengthSq() || 1e-6; let t = e.subVectors(p, k.A).dot(d) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; e.copy(k.A).addScaledVector(d, t); const r = (k.r + (k.r2 - k.r) * t + pad) * s; e.subVectors(p, e); const x = e.lengthSq(); if (x < r * r && x > 1e-9) p.addScaledVector(e, r / Math.sqrt(x) - 1); } }
  /** skirts drape over a raised leg: keep the cloth outside every leg sphere along its own outward direction */
  over(p, D, scale, pad, out) { let m = 0; for (const s of this.sph) { e.subVectors(p, s.c); const al = e.dot(D), r = (s.r + pad) * scale, q_ = r * r - (e.lengthSq() - al * al); if (q_ > 0) { const n = Math.sqrt(q_) - al; if (n > m && al > -0.6 * scale) m = n; } } if (m > 0) out.addScaledVector(D, m); return m; }
  update(dt, scale, floor, wind = 1) {
    a.setFromMatrixPosition(this.root.matrixWorld); if (this.cold || a.distanceToSquared(this.last) > 9) this.reset = true; this.last.copy(a); for (const L of [this.legs, this.tor]) for (const k of L) { k.A.setFromMatrixPosition(k.a.matrixWorld); k.B.setFromMatrixPosition(k.b.matrixWorld); }
    // Reset old inertia on a discontinuous turn (e.g. a rapid drag in the
    // viewer). A trailing section must never swing clear through the chest.
    b.set(0,0,1).transformDirection(this.body.matrixWorld);
    if (this.forward.dot(b) < .46) this.reset=true;
    this.forward.copy(b);
    for(const k of this.arms){
      k.A.setFromMatrixPosition(k.a.matrixWorld);
      k.B.setFromMatrixPosition(k.b.matrixWorld);
    }
    const lift = Math.max(0, Math.min(1, 1.2 -
      3.4*Math.min(this.legs[0].A.y-this.legs[0].B.y,this.legs[2].A.y-this.legs[2].B.y)/scale));
    this.sph ??= this.legs.flatMap((k) => [0, 0.25, 0.5, 0.75, 1].map((f) => ({ k, f, r: k.r + (k.r2 - k.r) * f, c: V() }))); for (const z of this.sph) z.c.lerpVectors(z.k.A, z.k.B, z.f);
    const h = Math.min(dt, 0.034), n = h > 0.02 ? 2 : 1, st = h / n; this.t += dt; const g = -9.8 * scale * st * st; const drift = this.prev > .001 ? Math.min(1.24,st/this.prev) : 1; this.prev = st;
    const sk = this.closed; for (const x of this.ch) { m1.multiplyMatrices(x.root.matrixWorld, x.inv); x.tg[0].copy(x.rest[0]).applyMatrix4(m1); if (x.t === 'skirt') { x.D ??= V(); x.D.set(x.rest[3].x, 0, x.rest[3].z).normalize().transformDirection(m1); x.D.y *= 0.3; x.D.normalize(); } if (x.t === 'skirt' || x.t === 'feather') for (let i = 1; i < x.p.length; i++) x.tg[i].copy(x.rest[i]).applyMatrix4(m1); else for (let i = 1; i < x.p.length; i++) x.tg[i].copy(x.rest[i]).sub(x.rest[i - 1]).transformDirection(this.body.matrixWorld).multiplyScalar(x.len[i] * scale).add(x.tg[i - 1]); if (this.reset) { x.p.forEach((p, i) => { p.copy(x.tg[i]); x.o[i].copy(p); }); } const [stiff, damp, grav, wnd] = x.k, pull = 1 - Math.exp(-stiff * st), dm = Math.pow(damp, st * 60), leg = x.t === 'skirt' || x.t === 'cape' || x.t === 'feather' || x.t === 'ribbon', tor = x.t === 'cape' || x.t === 'tail' || x.t === 'hair' || x.t === 'ribbon' || x.t === 'sleeve';
      for (let z = 0; z < n; z++) { x.p[0].copy(x.tg[0]); const w = Math.sin(this.t * 1.7 + x.rest[0].x * 9) * 0.5 + Math.sin(this.t * 0.73 + 2) * 0.5; for (let i = 1; i < x.p.length; i++) { const p = x.p[i], o = x.o[i]; b.subVectors(p, o).multiplyScalar(dm*(z===0?drift:1)).clampLength(0,.14*scale); o.copy(p); p.add(b); p.y += g * grav; p.x += w * wnd * wind * st * st * 1.6 * scale; p.z += w * wnd * wind * st * st * 1.1 * scale; c.copy(x.p[i - 1]).add(a.subVectors(x.tg[i], x.tg[i - 1])); p.lerp(c, pull * (x.t === 'skirt' ? 1 : 1 - (i / x.p.length) * 0.45)); if (x.split) this.push(p, this.legs, scale, .009); else if (x.t === 'skirt') this.over(p, x.D, scale, .013+.038*lift, p); else if (leg) this.push(p, this.legs, scale, 0.11); if (tor) this.push(p, this.tor, scale, x.t === 'sleeve' ? 0.0 : 0.03); if(x.t==='cape'||x.t==='tail'||x.t==='hair') {
          this.push(p,this.arms,scale,.017);
          if(x.t==='cape') {
            const ahead=a.subVectors(p,this.tor[0].A).dot(this.forward);
            if(ahead>-.052*scale) p.addScaledVector(this.forward,-.052*scale-ahead);
          }
        }
        if (p.y < floor + 0.03) p.y = floor + 0.03; a.subVectors(p, x.p[i - 1]); const l = a.length() || 1e-6; p.copy(x.p[i - 1]).addScaledVector(a, (x.len[i] * scale) / l); } }
    }
    for (let z = 0; z < 2; z++) for (let i = 0; i < sk.length; i++) { const x = sk[i], y = sk[(i + 1) % sk.length]; for (let j = 1; j < x.p.length; j++) for (let up = 0; up <= .5; up += .5) { a.lerpVectors(x.p[j], y.p[j], 0.5); if (up) a.lerp(b.lerpVectors(x.p[j - 1], y.p[j - 1], 0.5), up); d2.addVectors(x.D, y.D).normalize(); c.set(0, 0, 0); if (this.over(a, d2, scale, .021+.045*lift, c)) { x.p[j].add(c.multiplyScalar(0.75)); y.p[j].add(c); } } }
    for (const x of this.ch) { m1.multiplyMatrices(x.root.matrixWorld, x.inv);
      q.setFromRotationMatrix(m1.extractRotation(m1)); for (let i = 0; i < x.b.length; i++) { a.subVectors(x.p[i + 1], x.p[i]).normalize(); UP.copy(x.dir[i]).applyQuaternion(q); q2.setFromUnitVectors(UP, a).multiply(q); b.copy(x.p[i]); S1.setScalar(scale); x.b[i].matrixWorld.compose(b, q2, S1); } }
    this.reset = this.cold = false;
  }
}
