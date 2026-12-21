/** Layered hero animation: locomotion base + full/upper-body action overlays, with purpose-built bow poses. */
import * as T from 'three';
import { Poise } from './poise.js';
import { A } from './assets.js';
const LOWER = /^(root|pelvis|thigh|calf|foot|ball)/; const lib = {}; let built = false;
function strip(c, f, name) { const t = c.tracks.filter((k) => { const [n, p] = k.name.split('.'); return f(n, p); }); return new T.AnimationClip(name || c.name, c.duration, t); }
export function clips() {
  if (built) return lib; built = true; for (const k of ['UAL1', 'UAL2']) for (const c of A.glb[k].animations) { const n = c.name.replace(/^.*\|/, ''); lib[n] ??= strip(c, (b, p) => p !== 'scale' && b !== 'root' && b !== 'Armature' && (p === 'quaternion' || b === 'pelvis'), n); lib[n + '^'] ??= strip(lib[n], (b) => !LOWER.test(b), n + '^'); } bowClips(); dressPose(); return lib;
}
/** The source rig has shorter legs. Correct floor contact in the idle clips
 *  once, and let the skirt hang naturally in a taller, asymmetric stance.
 *  Keep the action overlays and locomotion tracks untouched. */
function dressPose() {
  // strip() shares keyframe arrays with the loaded asset. Keep those pristine.
  const neutral = lib.Idle_Loop = lib.Idle_Loop.clone();
  lib.Pistol_Idle_Loop = lib.Pistol_Idle_Loop.clone();
  const ready = lib.Sword_Idle.clone();
  ready.name = 'Ceremonial_Idle';
  for (const tr of ready.tracks) {
    const same = neutral.tracks.find(t => t.name === tr.name);
    if (!same) continue;
    const sample = same.createInterpolant(), mix = LOWER.test(tr.name) ? .7 : .5;
    const values = tr.values, stride = tr.getValueSize();
    for (let i = 0; i < tr.times.length; i++) {
      const ref = sample.evaluate(tr.times[i] * neutral.duration / ready.duration);
      const at = i * stride;
      if (stride === 4) T.Quaternion.slerpFlat(values, at, values, at, ref, 0, mix);
      else for (let q = 0; q < stride; q++) values[at + q] += (ref[q] - values[at + q]) * mix;
    }
  }
  lib[ready.name] = ready;
  for (const [clip, lift] of [[neutral,.055], [lib.Pistol_Idle_Loop,.052], [ready,.067]]) {
    // Z is the rig's vertical axis, before conversion to Three.js world space.
    const y = clip.tracks.find(t => t.name === 'pelvis.position')?.values;
    if (y) for (let i = 2; i < y.length; i += 3) y[i] += lift;
  }
}
/** Authors draw/hold/release bow clips with two-bone IK on the licensed rig, starting from the sword idle stance. */
function bowClips() {
  const sc = A.glb.Male_Base.scene; let bones = null; sc.traverse((o) => { if (o.isSkinnedMesh && !bones) bones = o.skeleton.bones; }); const root0 = bones.find((b) => !b.parent?.isBone), root = root0.clone(true), B = {}; root.traverse((b) => (B[b.name] = b)); const H = new T.Group(); H.add(root); const mx = new T.AnimationMixer(H), ac = mx.clipAction(lib.Idle_Loop); ac.play(); mx.setTime(0.01);
  const wp = (b) => new T.Vector3().setFromMatrixPosition(b.matrixWorld), aim = (b, ch, dir) => { H.updateMatrixWorld(true); const o = wp(b), d = wp(ch).sub(o).normalize(), q = new T.Quaternion().setFromUnitVectors(d, dir.clone().normalize()), wq = b.getWorldQuaternion(new T.Quaternion()), pq = b.parent.getWorldQuaternion(new T.Quaternion()); b.quaternion.copy(pq.invert().multiply(q.multiply(wq))); H.updateMatrixWorld(true); };
  const ik = (u, l, h, tgt, pole) => { H.updateMatrixWorld(true); const o = wp(B[u]), a = wp(B[l]).distanceTo(o), b = wp(B[h]).distanceTo(wp(B[l])), v = tgt.clone().sub(o), d = Math.min(v.length(), a + b - 0.002), ca = (a * a + d * d - b * b) / (2 * a * d); v.normalize(); const pl = pole.clone().addScaledVector(v, -pole.dot(v)).normalize(); aim(B[u], B[l], v.clone().multiplyScalar(ca).addScaledVector(pl, Math.sqrt(Math.max(0, 1 - ca * ca)))); aim(B[l], B[h], tgt.clone().sub(wp(B[l]))); };
  const base = {}; for (const k in B) base[k] = B[k].quaternion.clone(); const pose = (lead, draw, yaw) => { for (const k in B) B[k].quaternion.copy(base[k]); for (const s of ['spine_01', 'spine_02', 'spine_03']) { H.updateMatrixWorld(true); const b = B[s], pq = b.parent.getWorldQuaternion(new T.Quaternion()), wq = b.getWorldQuaternion(new T.Quaternion()); b.quaternion.copy(pq.invert().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw / 3)).multiply(wq)); } for (const s of ['neck_01', 'Head']) { H.updateMatrixWorld(true); const b = B[s], pq = b.parent.getWorldQuaternion(new T.Quaternion()), wq = b.getWorldQuaternion(new T.Quaternion()); b.quaternion.copy(pq.invert().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw / 2)).multiply(wq)); } H.updateMatrixWorld(true); const sh = wp(B.upperarm_l), t = new T.Vector3(0.02, 1.43, 0.15 + lead * 0.55); ik('upperarm_l', 'lowerarm_l', 'hand_l', t, new T.Vector3(0.6, -0.8, 0)); void sh; ik('upperarm_r', 'lowerarm_r', 'hand_r', new T.Vector3(-0.07, 1.45, 0.55 - draw * 0.52), new T.Vector3(-1, 0.25, -0.2)); aim(B.hand_l, B.middle_01_l || B.hand_l.children[0], new T.Vector3(0, 0.05, 1)); aim(B.hand_r, B.middle_01_r || B.hand_r.children[0], new T.Vector3(0.1, 0, 1)); const roll = (b) => { H.updateMatrixWorld(true); const q = b.getWorldQuaternion(new T.Quaternion()), d = new T.Vector3(0, 1, 0).applyQuaternion(q), z = new T.Vector3(0, 0, 1).applyQuaternion(q), u = new T.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize(); z.addScaledVector(d, -z.dot(d)).normalize(); const a = Math.atan2(new T.Vector3().crossVectors(z, u).dot(d), z.dot(u)), pq = b.parent.getWorldQuaternion(new T.Quaternion()); b.quaternion.copy(pq.invert().multiply(new T.Quaternion().setFromAxisAngle(d, a)).multiply(q)); }; roll(B.hand_l); roll(B.hand_r); const o = {}; for (const k in B) if (!LOWER.test(k) && !/_0\d_/.test(k)) o[k] = B[k].quaternion.clone(); return o; };
  const mk = (name, dur, keys) => { const ps = keys.map(([t, ...a]) => [t, pose(...a)]), tr = Object.keys(ps[0][1]).map((k) => new T.QuaternionKeyframeTrack(k + '.quaternion', ps.map((p) => p[0]), ps.flatMap((p) => p[1][k].toArray()))); lib[name] = lib[name + '^'] = new T.AnimationClip(name, dur, tr); };
  mk('Bow_Shoot', 0.9, [[0, 0.7, 0.1, 0.5], [0.12, 1, 0.15, 1.05], [0.38, 1, 0.95, 1.15], [0.45, 1, 1, 1.15], [0.5, 1.03, 1.12, 1.2], [0.68, 1, 1.05, 1.1], [0.9, 0.8, 0.5, 0.6]]); mk('Bow_Hold', 1, [[0, 1, 0.98, 1.15], [0.5, 1, 1.02, 1.17], [1, 1, 0.98, 1.15]]); mx.stopAllAction();
}
/** action -> [clip, start, end, hit fraction, full body?] ; start/end trim in seconds (null = full) */
const ACT = {
  slash1: ['Sword_Regular_A'], slash2: ['Sword_Regular_B'], slash3: ['Sword_Regular_C', null, null, 1], stab: ['Sword_Attack'], thrust: ['Sword_Dash_RM', null, null, 1], smash: ['Sword_Regular_C', null, null, 1], cast: ['Spell_Simple_Shoot'], castUp: ['Spell_Simple_Enter'], throw: ['OverhandThrow'], shoot: ['Pistol_Shoot'], shootult: ['Pistol_Shoot'], block: ['Sword_Block'], dash: ['Sword_Dash_RM', null, null, 1], roll: ['Roll', null, null, 1], charge: ['Shield_Dash_RM', null, null, 1], leap: ['NinjaJump_Start', null, null, 1], spin: ['Sword_Regular_C', null, null, 1], ult: ['Spell_Simple_Enter', null, null, 1], ultloop: ['Spell_Simple_Idle_Loop'], hit: ['Hit_Chest'], knock: ['Hit_Knockback', null, null, 1], punch: ['Punch_Cross'], slam: ['Sword_Attack', null, null, 1], breath: ['Spell_Simple_Idle_Loop', null, null, 1], roar: ['Idle_FoldArms_Loop', null, null, 1] };
const STYLE = { spear: { idle: 'Ceremonial_Idle', atk: ['slash1', 'slash2', 'stab'] }, daggers: { idle: 'Ceremonial_Idle', atk: ['slash1', 'slash2', 'slash3'] }, starstaff: { idle: 'Idle_Loop', atk: ['cast'] }, lotus: { idle: 'Idle_Loop', atk: ['cast'] }, fan: { idle: 'Idle_Loop', atk: ['cast', 'slash2'] }, hammer: { idle: 'Ceremonial_Idle', atk: ['slash2', 'stab'] }, scythe: { idle: 'Ceremonial_Idle', atk: ['slash1', 'slash2', 'slash3'] }, jian: { idle: 'Idle_Loop', atk: ['slash1', 'slash2', 'slash3'] }, bow: { idle: 'Idle_Loop', atk: ['shoot'] }, crossbow: { idle: 'Pistol_Idle_Loop', atk: ['shoot'] } };
export class Animator {
  constructor(model) { clips(); this.m = model; this.mx = new T.AnimationMixer(model.body); this.st = STYLE[model.L?.weapon] || STYLE.jian; this.bow = model.L?.weapon === 'bow'; this.idle = this.act(this.st.idle, 1); this.walk = this.act('Walk_Loop', 1); this.run = this.act('Jog_Fwd_Loop', 1); this.sprint = this.act('Sprint_Loop', 1); for (const a of [this.idle, this.walk, this.run, this.sprint]) { a.play(); a.setEffectiveWeight(0); } this.idle.setEffectiveWeight(1); this.mv = 0; this.over = []; this.spin = 0; this.spinV = 0; this.combo = 0; this.mode = 'live'; this.idle.time = Math.random() * 2; }
  act(n, loop) { const c = lib[n]; if (!c) { console.warn('missing clip', n); return this.mx.clipAction(lib.Idle_Loop); } const a = this.mx.clipAction(c.clone()); if (!loop) { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } return a; }
  /** Plays an action so it fits `dur` seconds. */
  play(kind, dur = 0.6, { hold = 0 } = {}) {
    const d = ACT[kind] || ACT.cast; let n = d[0], full = d[3]; if (this.bow && (kind === 'shoot' || kind === 'shootult')) n = 'Bow_Shoot'; const moving = this.mv > 0.35 && !full; const key = n + (moving ? '^' : ''); this.pool ??= {}; const L = (this.pool[key] ??= []); let o = L.find((x) => !x.on); if (!o) { if (L.length > 2) o = L[0]; else { o = { a: this.act(key, /Loop/.test(n)), on: false }; L.push(o); } }
    for (const x of this.over) x.out = Math.min(x.out, 0.09); o.on = true; o.w = 0; o.t = 0; o.out = 0.16; const cd = o.a.getClip().duration; o.dur = Math.max(0.16, dur) + hold; o.a.reset(); o.a.setEffectiveTimeScale(/Loop/.test(n) ? 1 : cd / Math.max(0.16, dur)); o.a.play(); if (!this.over.includes(o)) this.over.push(o); if (kind === 'spin') this.spinV = (Math.PI * 4) / dur; else if (kind === 'slash3') this.spinV = (Math.PI * 2) / Math.max(0.3, dur * 0.8); return o; }
  attack(iv) { const L = this.st.atk; this.play(L[this.combo++ % L.length], Math.min(0.85, iv * 0.92)); }
  death() { this.base = 'death'; this.one('Death01', 0.12); } one(n, f = 0.15, loop = false, ts = 1) { const a = this.act(n, loop); a.reset(); a.setEffectiveTimeScale(ts); a.setEffectiveWeight(1); a.play(); this.solo && (this.soloOld = this.solo); this.solo = { a, w: 0, f }; for (const x of this.over) x.out = 0.05; }
  clear() { if (this.solo) this.solo.gone = true; this.base = null; }
  update(dt, speed = 0, ms = 6) {
    const k = 1 - Math.exp(-dt * 11), tv = speed > 0.4 ? 1 : 0; this.mv += (tv - this.mv) * k; let keep = 1; if (this.solo) { const s = this.solo; s.w = s.gone ? s.w - dt / 0.2 : Math.min(1, s.w + dt / s.f); if (s.w <= 0) { s.a.stop(); this.mx.uncacheAction(s.a.getClip()); this.solo = null; } else keep = 1 - s.w; } if (this.soloOld) { this.soloOld.a.stop(); this.mx.uncacheAction(this.soloOld.a.getClip()); this.soloOld = null; }
    const sp = T.MathUtils.clamp((speed - 7.4) / 2, 0, 1), wk = T.MathUtils.clamp((3.2 - speed) / 1.5, 0, 1), b = keep + 1e-4; this.idle.setEffectiveWeight((1 - this.mv) * b); this.walk.setEffectiveWeight(this.mv * wk * b); this.run.setEffectiveWeight(this.mv * (1 - wk) * (1 - sp) * b); this.sprint.setEffectiveWeight(this.mv * (1 - wk) * sp * b); const rs = Math.max(0.7, speed / 5.1); this.run.setEffectiveTimeScale(rs); this.sprint.setEffectiveTimeScale(Math.max(0.8, speed / 8)); this.walk.setEffectiveTimeScale(Math.max(0.6, speed / 1.8)); if (this.solo) this.solo.a.setEffectiveWeight(Math.max(0.0001, this.solo.w));
    for (let i = this.over.length - 1; i >= 0; i--) { const o = this.over[i]; o.t += dt; const left = o.dur - o.t; if (o.out < 0.1 && left > o.out) o.dur = o.t + o.out; const w = Math.min(1, o.t / 0.07, Math.max(0, (o.dur - o.t) / o.out)); if (o.t >= o.dur) { o.a.stop(); o.on = false; this.over.splice(i, 1); continue; } o.a.setEffectiveWeight((w / (1.0001 - w)) * Math.max(0.02, keep)); }
    if (this.spinV) { this.spin += this.spinV * dt; const full = Math.PI * 2 * Math.round((this.spinV * 0.5) / this.spinV + 0.6); if (!this.over.length) { this.spinV = 0; this.spin = 0; } void full; } this.m.body.rotation.y = this.spinV ? this.spin : this.m.body.rotation.y * 0.8;
    this.poise?.reset();
    this.mx.update(dt);
    if (this.m.showcase) {
      this.poise ??= new Poise(this.m);
      let weight = (1 - this.mv) * keep;
      for (const o of this.over) weight /= 1 + o.a.getEffectiveWeight();
      this.poise.apply(dt, weight);
    }
  }
  debug(clip, t) { clips(); this.mx.stopAllAction(); const a = this.act(clip === 'idle' ? this.st.idle : clip, 1); a.reset().play(); a.setEffectiveWeight(1); this.mx.setTime(t); }
  dispose() { this.mx.stopAllAction(); this.mx.uncacheRoot(this.m.body); }
}
