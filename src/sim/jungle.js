/** Jungle camps, leashing, respawn timers and epic boss patterns. */
import { CAMPS, NEUTRAL } from './map.js';
import { MONSTERS, MONSTER_BUFFS } from '../data/monsters.js';
import { damage, addBuff, knockup, slow, stun } from './combat.js';

export class Jungle {
  constructor(sim) {
    this.sim = sim; const m = sim.mode, R = sim.rules, boss = m.bossEarly || 1;
    this.camps = CAMPS.map((c) => ({ ...c, def: MONSTERS[c.type], alive: [], next: (c.type === 'dragon' ? R.dragonStart * boss : c.type === 'overlord' ? R.overlordStart * boss : c.side === NEUTRAL ? R.riverStart : R.jungleStart), kills: 0 }));
  }
  update(dt) {
    const s = this.sim; if (!s.mode.jungle) return;
    for (const c of this.camps) {
      if (!c.alive.length) { if (s.time >= c.next) this.spawn(c); continue; }
      for (const m of c.alive) this.think(m, c, dt);
    }
  }
  spawn(c) {
    const s = this.sim, d = c.def, n = d.count || 1, min = s.time / 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.6, r = n > 1 ? 1.7 : 0, lead = n > 2 && i === 0 ? 1.35 : 1;
      const u = s.addUnit({ kind: 'monster', team: NEUTRAL, type: c.type, name: d.name, x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, r: d.r * (lead > 1 ? 1.15 : 1), baseAs: d.as, range: d.range, def: d, camp: c, epic: !!d.epic, scale: d.scale * (lead > 1 ? 1.2 : 1),
        base: { hp: d.hp * lead * (1 + min * (d.epic ? 0.07 : 0.085)), ad: d.ad * lead * (1 + min * 0.06), armor: d.armor, mr: d.mr, ms: d.ms || 2, hpreg: 0 } });
      u.home = { x: u.x, z: u.z }; u.dir = Math.atan2(-c.x, -c.z) || 0; u.skillAt = 0; c.alive.push(u);
    }
    if (d.epic) s.emit('boss', { type: c.type, phase: 'spawn', x: c.x, z: c.z });
  }
  onHit(m, src) {
    if (src.kind !== 'hero') return;
    for (const q of m.camp.alive) { if (!q.aggro) { q.aggro = src; q.skillAt = this.sim.time + 2.2; } q.lastAggro = this.sim.time; }
  }
  think(m, c, dt) {
    const s = this.sim; if (!m.alive) return;
    if (!m.aggro) { if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.12 * dt); if (Math.hypot(m.x - m.home.x, m.z - m.home.z) > 0.6) s.setOrder(m, { type: 'move', x: m.home.x, z: m.home.z }); else if (m.order.type !== 'idle') s.setOrder(m, { type: 'idle' }); return; }
    const leash = m.epic ? 13 : 10.5; let t = m.aggro;
    if (!t.alive || Math.hypot(t.x - c.x, t.z - c.z) > leash || t.f.untarget || t.f.stealth) {
      t = null; let bd = leash; for (const h of s.heroes) if (h.alive && !h.f.stealth && !h.f.untarget) { const d = Math.hypot(h.x - c.x, h.z - c.z); if (d < bd && (h.hitBy === undefined || s.time - h.lastDealt < 4 || d < 5)) { bd = d; t = h; } }
      m.aggro = t; if (!t) { s.setOrder(m, { type: 'move', x: m.home.x, z: m.home.z }); return; }
    }
    if (m.def.skill && s.time > m.skillAt && !m.f.stun) { this.skill(m, t); if (m.cast) return; }
    if (s.time < m.busy) return;
    if (m.order.type !== 'attack' || m.order.target !== t) s.setOrder(m, { type: 'attack', target: t });
  }
  skill(m, t) {
    const s = this.sim, ad = m.s.ad, hit = (k, f) => (q) => { damage(s, m, q, ad * k, 'phys', { skill: true, name: m.name }); f?.(q); };
    m.dir = Math.atan2(t.x - m.x, t.z - m.z); const dx = Math.sin(m.dir), dz = Math.cos(m.dir);
    if (m.def.skill === 'slam') { m.skillAt = s.time + 7; m.busy = s.time + 1; s.emit('anim', { id: m.id, a: 'smash', t: 1 }); s.area(m, { x: t.x, z: t.z, r: 2.6, delay: 0.75, vis: m.type === 'ember' ? 'firepillar' : 'rockspike', onHit: hit(1.7, (q) => knockup(s, q, 0.4, m)) }); return; }
    const k = (m.pat = ((m.pat ?? -1) + 1) % 3), rage = m.hp < m.maxHp * 0.5;
    if (m.def.skill === 'dragon') {
      m.skillAt = s.time + (rage ? 4.2 : 5.5);
      if (k === 0) { m.busy = s.time + 1.7; s.emit('anim', { id: m.id, a: 'breath', t: 1.7 }); s.emit('fx', { k: 'dragonbreath', id: m.id, x: m.x, z: m.z, dx, dz, t: 0.8 }); for (let i = 0; i < 5; i++) s.area(m, { x: m.x + dx * (3.2 + i * 2.1), z: m.z + dz * (3.2 + i * 2.1), r: 1.7 + i * 0.32, delay: 0.8 + i * 0.09, vis: 'azureburst', onHit: hit(1.05, (q) => slow(s, q, 0.35, 1.5, m)) }); }
      if (k === 1) { m.busy = s.time + 1.3; s.emit('anim', { id: m.id, a: 'slam', t: 1.3 }); s.area(m, { x: m.x, z: m.z, r: 7.2, delay: 1.1, vis: 'shockwave', onHit: hit(1.3, (q) => knockup(s, q, 0.7, m)) }); s.after(1.1, () => s.emit('shake', { x: m.x, z: m.z, p: 0.6 })); }
      if (k === 2) { s.emit('anim', { id: m.id, a: 'roar', t: 1.2 }); for (const h of s.enemiesIn(m, m.x, m.z, 14)) if (h.kind === 'hero') for (let i = 0; i < 2; i++) s.area(m, { x: h.x + s.rng.range(-1.5, 1.5), z: h.z + s.rng.range(-1.5, 1.5), r: 2.1, delay: 0.9 + i * 0.5, vis: 'lightningstrike', onHit: hit(1.1) }); }
    } else {
      m.skillAt = s.time + (rage ? 4 : 5.2);
      if (k === 0) { m.busy = s.time + 1.5; s.emit('anim', { id: m.id, a: 'smash', t: 1.4 }); s.area(m, { x: t.x, z: t.z, r: 3.6, delay: 1.0, vis: 'rockspike', onHit: hit(1.6, (q) => stun(s, q, 0.8, m)) }); s.after(1, () => s.emit('shake', { x: m.x, z: m.z, p: 0.6 })); }
      if (k === 1) { m.busy = s.time + 1.8; s.emit('anim', { id: m.id, a: 'spin', t: 1.6 }); s.area(m, { x: m.x, z: m.z, r: 6, delay: 1, vis: 'shockwave', onHit: hit(1.35, (q) => knockup(s, q, 0.6, m, q.x - m.x, q.z - m.z, 3)) }); }
      if (k === 2) { s.emit('anim', { id: m.id, a: 'roar', t: 1.3 }); for (let i = 0; i < 6; i++) { const a = s.rng.range(0, 6.28), d = s.rng.range(3, 9); s.area(m, { x: m.x + Math.cos(a) * d, z: m.z + Math.sin(a) * d, r: 2.2, delay: 0.9 + i * 0.16, vis: 'crystalfall', onHit: hit(1.15) }); } }
    }
  }
  onKill(m, killer) {
    const s = this.sim, c = m.camp; c.alive = c.alive.filter((q) => q !== m); const h = killer?.kind === 'hero' ? killer : null;
    if (h) {
      const d = m.def, jg = h.items.some((i) => i && /knife|stalker|hunt/.test(i));
      s.gold(h, d.gold * (jg ? 1.15 : 1)); s.xp(h, d.xp * (jg ? 1.22 : 1)); h.st.jg++; h.st.cs++;
      if (d.buff) { const b = MONSTER_BUFFS[d.buff]; addBuff(s, h, { ...b, vis: b.vis }, h); if (b.id !== 'riverBuff') s.emit('buffget', { id: h.id, buff: b.id }); }
      if (d.epic) {
        c.kills++; s.teams[h.team][c.type]++; const b = MONSTER_BUFFS[d.team];
        for (const a of s.heroes) if (a.team === h.team) { s.gold(a, 140 + s.time * 0.06); s.xp(a, d.xp); if (a.alive) addBuff(s, a, { ...b }, a); if (Math.hypot(a.x - m.x, a.z - m.z) < 20) a.st.obj++; }
        if (c.type === 'overlord') s.teams[h.team].vanguard = 3;
        s.emit('boss', { type: c.type, phase: 'dead', team: h.team, id: h.id, x: m.x, z: m.z });
      }
    }
    if (!c.alive.length) c.next = s.time + m.def.respawn;
  }
}
