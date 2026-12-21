/** Attributes, buffs, damage, healing, crowd control and item passives. Pure functions over units. */
import { ITEMS } from '../data/items.js';

export const DEF_K = 600; // mitigation = K / (K + defence)
const BASE = { hp: 0, mp: 0, ad: 0, ap: 0, armor: 0, mr: 0, as: 0, ms: 0, crit: 0, critDmg: 0, cdr: 0, lifesteal: 0, hpreg: 0, mpreg: 0, apen: 0, mpen: 0, apenPct: 0, mpenPct: 0, apPct: 0, jungle: 0, healPow: 0, msPct: 0, adPct: 0, dr: 0, dmgPct: 0, armorPct: 0, range: 0 };

export function recalc(u) {
  const s = { ...BASE }, b = u.base, lv = u.level || 1;
  for (const k in b) s[k] = b[k];
  if (u.growth) for (const k in u.growth) s[k] += u.growth[k] * (lv - 1);
  u.uniq.clear();
  if (u.items) for (const id of u.items) if (id) { const it = ITEMS[id]; for (const k in it.stats) s[k] += it.stats[k]; if (it.uniq) u.uniq.add(it.uniq); }
  let slow = 0; u.f.stun = u.f.root = u.f.silence = u.f.stealth = u.f.invuln = u.f.unstop = u.f.untarget = false;
  for (const f of u.buffs) {
    const n = f.stacks || 1;
    if (f.mods) for (const k in f.mods) { if (k === 'msPct' && f.mods[k] < 0) slow = Math.min(slow, f.mods[k] * n); else s[k] += f.mods[k] * n; }
    if (f.flag) u.f[f.flag] = true;
    if (f.flag2) u.f[f.flag2] = true;
  }
  if (u.f.unstop) { slow *= 0.4; u.f.stun = u.f.root = false; }
  s.ad *= 1 + s.adPct; s.ap *= 1 + s.apPct; s.armor *= 1 + s.armorPct; s.mr *= 1 + s.armorPct;
  s.cdr = Math.min(0.4, s.cdr); s.crit = Math.min(1, s.crit); s.ms = Math.max(1.5, s.ms * (1 + Math.max(-0.8, slow) + s.msPct));
  s.asTotal = Math.max(0.3, Math.min(2.6, u.baseAs * (1 + s.as)));
  const ratio = u.maxHp ? u.hp / u.maxHp : 1, mr = u.maxMp ? u.mp / u.maxMp : 1, dhp = s.hp - (u.maxHp || s.hp), dmp = s.mp - (u.maxMp || s.mp);
  u.maxHp = s.hp; u.maxMp = s.mp; u.s = s; u.dirty = false;
  if (u.alive) { // gaining max health also grants that much current health; losing keeps the ratio
    u.hp = Math.min(s.hp, dhp > 0 ? u.hp + dhp : ratio * s.hp); u.mp = Math.min(s.mp, dmp > 0 ? u.mp + dmp : mr * s.mp);
  }
}

/** Adds or refreshes a buff. b: {id,dur,mods,flag,stacks,max,tick,every,vis,cc} */
export function addBuff(sim, t, b, src = null) {
  if (!t.alive || t.kind === 'tower') return null;
  let dur = b.dur;
  if (b.cc) {
    if (t.f.unstop || t.f.invuln) return null;
    if (t.uniq.has('tenacity')) dur *= 0.7;
    if (t.epic) dur *= 0.25;
    if (src && src.kind === 'hero' && t.kind === 'hero') { src.st.cc += dur; t.hitBy.set(src.id, sim.time); }
  }
  let f = t.buffs.find((q) => q.id === b.id);
  if (f) { f.until = Math.max(f.until, sim.time + dur); f.dur = dur; if (b.max) f.stacks = Math.min(b.max, f.stacks + 1); else if (b.mods) f.mods = b.mods; if (b.shield) f.shield = Math.max(f.shield || 0, b.shield); f.src = src || f.src; }
  else { f = { stacks: 1, next: sim.time + (b.every || 0), ...b, until: sim.time + dur, dur, src }; t.buffs.push(f); }
  t.dirty = true; recalc(t);
  if (b.flag === 'stun' || b.flag === 'silence') sim.interrupt(t, b.flag);
  if (b.cc) sim.emit('cc', { id: t.id, cc: b.ccName || b.flag || 'slow', dur });
  return f;
}
export function removeBuff(t, id) { const i = t.buffs.findIndex((b) => b.id === id); if (i >= 0) { t.buffs.splice(i, 1); t.dirty = true; return true; } return false; }
export const getBuff = (t, id) => t.buffs.find((b) => b.id === id);
export const stacksOf = (t, id) => getBuff(t, id)?.stacks || 0;

export const stun = (sim, t, dur, src, name = '眩晕') => addBuff(sim, t, { id: 'stun', dur, flag: 'stun', cc: true, ccName: name }, src);
export const root = (sim, t, dur, src) => addBuff(sim, t, { id: 'root', dur, flag: 'root', cc: true, ccName: '禁锢' }, src);
export const silence = (sim, t, dur, src) => addBuff(sim, t, { id: 'silence', dur, flag: 'silence', cc: true, ccName: '沉默' }, src);
export const slow = (sim, t, pct, dur, src, id = 'slow') => addBuff(sim, t, { id, dur, mods: { msPct: -pct }, cc: true, ccName: '减速' }, src);
export function knockup(sim, t, dur, src, dx = 0, dz = 0, dist = 0) {
  if (t.kind === 'tower' || t.f.unstop || t.f.invuln || !t.alive) return;
  const f = addBuff(sim, t, { id: 'air', dur, flag: 'stun', cc: true, ccName: '击飞' }, src); if (!f) return;
  t.air = { t: 0, dur: f.dur, h: 1.6 * Math.min(1.6, f.dur + 0.35) };
  if (dist && !t.epic) { const l = Math.hypot(dx, dz) || 1; sim.dash(t, { dx: dx / l, dz: dz / l, dist, speed: dist / f.dur, forced: true }); }
}

export function shield(sim, src, t, amt, dur, id = 'shield', vis) {
  if (!t.alive) return; const v = amt * (1 + (src?.s?.healPow || 0));
  addBuff(sim, t, { id, dur, shield: v, vis: vis || 'shield' }, src); if (src?.st) src.st.heal += v * 0.5; sim.emit('shield', { id: t.id, v });
}
export function heal(sim, src, t, amt, quiet = false) {
  if (!t.alive || t.hp >= t.maxHp) return 0;
  let v = amt * (1 + (src?.s?.healPow || 0)); if (t.buffs.some((b) => b.id === 'grievous')) v *= 0.6;
  v = Math.min(v, t.maxHp - t.hp); t.hp += v; if (src?.st) src.st.heal += v;
  if (src && src !== t && t.kind === 'hero') t.helpers.set(src.id, sim.time);
  if (!quiet && v > 8) sim.emit('heal', { id: t.id, v }); return v;
}

/** Central damage routine. type: 'phys' | 'magic' | 'true'. opt: {basic, skill, crit, noProc} */
export function damage(sim, src, t, amt, type, opt = {}) {
  if (!t.alive || t.f.invuln || amt <= 0) return 0;
  const S = src?.s, T = t.s;
  if (t.kind === 'tower' && !sim.towerVulnerable(t)) { sim.emit('immune', { id: t.id }); return 0; }
  let d = amt;
  if (S) {
    d *= 1 + S.dmgPct;
    if (t.kind === 'monster') d *= 1 + S.jungle;
    if (src.hero) { const P = src.hero.passive; if (P.dmgMod) d *= P.dmgMod(src, t); }
    if (src.uniq.has('executioner') && t.hp < t.maxHp * 0.5 && t.kind !== 'tower') d *= 1.25;
  }
  if (type === 'phys') { let a = Math.max(0, T.armor - (S?.apen || 0)) * (1 - (S?.apenPct || 0)); d *= DEF_K / (DEF_K + a); }
  else if (type === 'magic') { let a = Math.max(0, T.mr - (S?.mpen || 0)) * (1 - (S?.mpenPct || 0)); d *= DEF_K / (DEF_K + a); }
  if (type !== 'true') { d *= 1 - Math.min(0.75, T.dr); if (opt.basic && t.uniq.has('guard')) d *= 0.88; }
  if (t.kind === 'tower') { if (opt.skill) d *= 0.5; if (!sim.allyMinionNear(t)) d *= sim.rules.towerProtect; if (sim.time < sim.rules.plating * (sim.mode.bossEarly || 1)) d *= 0.6; }
  if (src?.kind === 'minion' && t.kind === 'hero') d *= 0.75;
  d = Math.max(1, d);
  let left = d;
  for (const b of t.buffs) if (b.shield > 0 && (!b.magicOnly || type === 'magic')) { const k = Math.min(b.shield, left); b.shield -= k; left -= k; if (b.shield <= 0) { b.until = 0; } if (!left) break; }
  t.hp -= left; t.lastHit = sim.time; t.lastHitBy = src?.id ?? -1;
  // statistics
  if (src?.st) { src.st.dmg += d; if (t.kind === 'hero') src.st.heroDmg += d; if (t.kind === 'tower') src.st.towerDmg += d; if (t.epic) src.st.objDmg += d; src.lastDealt = sim.time; }
  if (t.st) { t.st.taken += d; if (src) { const r = t.recent; r.push({ t: sim.time, id: src.id, name: src.name, d, type, skill: opt.name || (opt.basic ? '普通攻击' : '') }); if (r.length > 40) r.shift(); } }
  if (src) { if (src.kind === 'hero' && t.kind === 'hero') { t.hitBy.set(src.id, sim.time); sim.reveal(src, 1.2); sim.onHeroHarass(src, t); } if (t.kind === 'monster') sim.jungle.onHit(t, src); }
  sim.emit('dmg', { id: t.id, src: src?.id ?? -1, v: d, type, crit: !!opt.crit, basic: !!opt.basic, x: t.x, z: t.z });
  if (S && left > 0) {
    const ls = opt.basic ? S.lifesteal : S.lifesteal * 0.35; if (ls > 0 && t.kind !== 'tower') heal(sim, src, src, left * ls, true);
    if (!opt.noProc) procs(sim, src, t, d, type, opt);
  }
  if (opt.skill && src?.hero?.passive.onSkillHit && t.alive) src.hero.passive.onSkillHit(sim, src, t);
  if (t.kind === 'hero' && src) { defends(sim, src, t, d, opt); t.hero.passive.onHurt?.(sim, t, src); if (opt.basic) t.hero.onHurtBasic?.(sim, t, src); if (t.recall) sim.cancelRecall(t); if (!t.alive) return d; }
  if (t.hp <= 0) {
    if (t.uniq.has('revive') && sim.time > (t.cdRevive || 0)) {
      t.cdRevive = sim.time + 100; t.hp = 1; addBuff(sim, t, { id: 'reviving', dur: 1.6, flag: 'stun', flag2: 'invuln', vis: 'revive' });
      const f = getBuff(t, 'reviving'); f.onEnd = () => heal(sim, t, t, t.maxHp * 0.3); sim.emit('revive', { id: t.id }); return d;
    }
    t.hp = 0; sim.kill(t, src);
  }
  return d;
}

function procs(sim, src, t, d, type, opt) {
  const u = src.uniq, S = src.s, now = sim.time; if (!u.size || t.kind === 'tower') return;
  if (opt.basic) {
    if (u.has('chill')) slow(sim, t, 0.15, 1, src, 'chill');
    if (u.has('percent')) damage(sim, src, t, Math.min(t.hp * 0.07, t.kind === 'hero' ? 1e9 : 120), 'phys', { noProc: true });
    if (u.has('chain')) { src.chainN = (src.chainN || 0) + 1; if (src.chainN >= 4) { src.chainN = 0; chainLightning(sim, src, t, 160 + S.ad * 0.3, 4); } }
    if (u.has('frenzy') && opt.crit) addBuff(sim, src, { id: 'frenzy', dur: 2, mods: { as: 0.25 } }, src);
  }
  if (opt.skill) {
    if (u.has('spellblade')) addBuff(sim, src, { id: 'spellblade', dur: 3 }, src);
    if (u.has('rylai')) slow(sim, t, 0.22, 1.5, src, 'rylai');
    if (u.has('burn')) addBuff(sim, t, { id: 'torment', dur: 2, every: 0.5, tick: (s, q, f) => damage(s, f.src, q, Math.min(q.hp * 0.018, q.kind === 'hero' ? 1e9 : 60), 'magic', { noProc: true }) }, src);
    if (u.has('echo') && now > (src.cdEcho || 0)) { src.cdEcho = now + 5; sim.emit('fx', { k: 'echo', x: t.x, z: t.z, r: 3 }); for (const e of sim.enemiesIn(src, t.x, t.z, 3)) damage(sim, src, e, 60 + S.ap * 0.5, 'magic', { noProc: true, name: '回响' }); }
  }
  if (u.has('sunder') && t.kind !== 'minion') addBuff(sim, t, { id: 'sunder', dur: 4, max: 5, mods: { armorPct: -0.05 } }, src);
}
export function chainLightning(sim, src, first, amt, n) {
  const hit = new Set([first.id]); let a = first; damage(sim, src, first, amt, 'magic', { noProc: true });
  const pts = [[src.x, src.z], [a.x, a.z]];
  for (let i = 1; i < n; i++) { let best = null, bd = 36; for (const e of sim.enemiesIn(src, a.x, a.z, 6)) { if (hit.has(e.id)) continue; const q = (e.x - a.x) ** 2 + (e.z - a.z) ** 2; if (q < bd) { bd = q; best = e; } } if (!best) break; hit.add(best.id); damage(sim, src, best, amt * 0.8 ** i, 'magic', { noProc: true }); pts.push([best.x, best.z]); a = best; }
  sim.emit('fx', { k: 'chain', pts });
}
function defends(sim, src, t, d, opt) {
  const u = t.uniq; if (!u.size) return;
  if (opt.basic && src.alive && src.kind !== 'tower') {
    if (u.has('thorns')) damage(sim, t, src, d * 0.15, 'magic', { noProc: true });
    if (u.has('omen')) addBuff(sim, src, { id: 'omen', dur: 2, mods: { as: -0.25, msPct: -0.1 } }, t);
  }
  if (u.has('nova') && d > t.maxHp * 0.1 && sim.time > (t.cdNova || 0)) { t.cdNova = sim.time + 6; sim.emit('fx', { k: 'frostnova', x: t.x, z: t.z, r: 6 }); for (const e of sim.enemiesIn(t, t.x, t.z, 6)) { slow(sim, e, 0.35, 2, t, 'nova'); damage(sim, t, e, 100 + t.level * 15, 'magic', { noProc: true }); } }
}

/** Item auras and periodic passives, called once per second per living hero. */
export function itemSecond(sim, h) {
  const u = h.uniq; if (!u.size) return; const calm = sim.time - Math.max(h.lastHit, h.lastDealt) > 5;
  if (u.has('sunfire')) { const L = sim.enemiesIn(h, h.x, h.z, 4.2); if (L.length) { sim.emit('fx', { k: 'sunfire', id: h.id }); for (const e of L) damage(sim, h, e, h.maxHp * 0.02 * (e.kind === 'hero' ? 1 : 1.4), 'magic', { noProc: true }); } }
  if (u.has('regen') && calm) heal(sim, h, h, h.maxHp * 0.025, true);
  if (u.has('mshield') && calm) addBuff(sim, h, { id: 'mshield', dur: 9999, shield: 900, magicOnly: true }, h);
  const al = (id, mods, r = 10) => { for (const a of sim.alliesIn(h, h.x, h.z, r)) if (a.kind === 'hero') addBuff(sim, a, { id, dur: 1.6, mods }, h); };
  if (u.has('banner')) al('banner', { ad: 60, ap: 80, as: 0.1 });
  if (u.has('wolfaura')) al('wolfaura', { msPct: 0.07 });
  if (u.has('savior') && sim.time > (h.cdSavior || 0)) for (const a of sim.alliesIn(h, h.x, h.z, 9)) if (a.kind === 'hero' && a.hp < a.maxHp * 0.3) { h.cdSavior = sim.time + 45; shield(sim, h, a, 800 + h.level * 60, 3, 'savior'); break; }
  if (u.has('patron') && sim.tick % 300 < 30) { const t = sim.heroes.filter((a) => a.team === h.team).sort((a, b) => a.st.gold - b.st.gold)[0]; sim.gold(h, 18); if (t !== h) sim.gold(t, 18); }
}
