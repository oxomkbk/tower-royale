/**
 * AI. TeamBrain plans objectives / defence / grouping at ~1 Hz. HeroBrain does role based utility decisions and
 * micro (kiting, aiming, dodging). Everything is issued through sim.command(), so cooldowns, range, mana and vision apply.
 */
import { LANES, LANE_LEN, LANE_KEYS, laneProgress, lanePoint, FOUNTAINS, DRAGON_PIT, OVERLORD_PIT, bushAt, BUSHES } from './map.js';
import * as Nav from './nav.js';
import { SPELLS } from '../data/rules.js';
import { ITEMS, nextStep } from '../data/items.js';
import { getBuff } from './combat.js';

/** buys toward the hero's build; shared by the AI and the player's auto-buy option */
export function autoShop(u, buy) {
  for (let g = 0; g < 4; g++) { const id = u.build.find((b) => !u.items.includes(b)); if (!id || (u.items.every(Boolean) && !nextStep(id, u.items, 1e9))) return; const n = nextStep(id, u.items, u.goldNow); if (!n || !buy(n)) return; }
}
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const strength = (u) => (0.25 + 0.75 * (u.hp / u.maxHp)) * (1 + u.level * 0.11 + u.st.gold / 9000) * (u.hero.role === 'support' ? 0.75 : 1);

export class TeamBrain {
  constructor(sim, team) { this.sim = sim; this.team = team; this.next = 1 + team * 0.3; this.call = null; this.lastSignal = 0; this.defend = {}; }
  visibleFoes() { return this.sim.heroes.filter((h) => h.team !== this.team && h.alive && h.vis[this.team]); }
  update() {
    const s = this.sim, now = s.time, sg = s.signals[this.team];
    if (sg && sg.t > this.lastSignal) { this.lastSignal = sg.t; const pit = [['dragon', DRAGON_PIT], ['overlord', OVERLORD_PIT]].find(([, p]) => Math.hypot(sg.x - p.x, sg.z - p.z) < 14 && sg.kind === 'attack'); this.call = { kind: sg.kind === 'retreat' ? 'retreat' : pit ? pit[0] : 'gather', x: sg.x, z: sg.z, until: now + (sg.kind === 'retreat' ? 5 : 14), from: sg.id, human: true }; }
    if (now < this.next) return; this.next = now + 1; if (this.call && this.call.until < now) this.call = null;
    const mine = s.heroes.filter((h) => h.team === this.team && !h.dummy), alive = mine.filter((h) => h.alive), foes = s.heroes.filter((h) => h.team !== this.team && !h.dummy), foesAlive = foes.filter((h) => h.alive), vis = this.visibleFoes();
    // towers under pressure
    this.defend = {};
    for (const t of s.towers) if (t.team === this.team && t.alive && s.towerVulnerable(t)) {
      const f = vis.filter((h) => D(h, t) < 15).length, m = s.nearby(t.x, t.z, 13).filter((u) => u.team === 1 - this.team && u.kind === 'minion' && u.alive).length;
      if (f || m > 2) { const k = t.lane; const need = (t.tier >= 3 ? 1.6 : 1) * (f + (m > 2 ? 0.7 : 0)) * (t.tier === 4 ? 3 : 1); if (!this.defend[k] || this.defend[k].need < need) this.defend[k] = { need, tower: t, foes: f }; }
    }
    // shared focus: the foe most of us can reach right now, weighted by how quickly they fall
    this.focus = null; { let bs = 0; for (const f of vis) { let v = 0; for (const a of alive) { const d = D(a, f); if (d < 13) v += (a.brain?.target === f ? 1.5 : 0.7) * (1 - d / 20); } if (v < 1.2) continue; v *= 1 + (1 - f.hp / f.maxHp) * 1.4 + (f.hero.role === 'marksman' || f.hero.role === 'mage' ? 0.35 : f.hero.role === 'tank' ? -0.3 : 0); if (v > bs) { bs = v; this.focus = f; } } }
    if (this.call?.human) return; const skill = mine.reduce((a, h) => a + (h.brain ? h.brain.d.coord : 0.6), 0) / mine.length; if (s.rng.next() > 0.35 + skill * 0.65) return;
    const lead = alive.length - foesAlive.length, power = alive.reduce((a, h) => a + strength(h), 0) / Math.max(0.5, foesAlive.reduce((a, h) => a + strength(h), 0));
    const camp = (k) => s.jungle.camps.find((c) => c.type === k) || { alive: [] }, dr = camp('dragon'), ov = camp('overlord'), crisis = Object.values(this.defend).some((d) => d.tower.tier >= 3 && d.need > 1.5);
    // the throne is open and they cannot hold it: everyone ends the match
    const core = s.teams[1 - this.team].crystal; if (alive.length >= 2 && s.towerVulnerable(core) && (lead >= 2 || core.hp < core.maxHp * 0.3 && lead >= 0)) { const lane = [...LANE_KEYS].sort((a, b) => this.wave(b) - this.wave(a))[0]; this.call = { kind: 'push', lane, x: core.x, z: core.z, until: now + 16, end: true }; return; }
    if (!crisis && s.mode.jungle) {
      const healthy = alive.filter((h) => h.hp > h.maxHp * 0.5).length;
      if (ov.alive.length && now > 420 && healthy >= 4 && (lead >= 2 || (lead >= 1 && power > 1.3) || (power > 1.45 && now > 720))) { this.set('overlord', OVERLORD_PIT, 26); return; }
      // they are on an objective: contest it when the numbers allow, otherwise trade a tower
      for (const [k, c, P] of [['overlord', ov, OVERLORD_PIT], ['dragon', dr, DRAGON_PIT]]) if (c.alive.length && c.alive[0].hp < c.alive[0].maxHp * 0.96 && vis.filter((h) => D(h, P) < 13).length >= 2) { if (healthy >= 3 && (power > 0.82 || lead >= 0)) { this.set(k, P, 14); this.call.contest = true; return; } }
      if (dr.alive.length && healthy >= 3 && (lead >= 1 || power > 1.12 || (ov.alive.length === 0 && power > 0.95)) && (now > 170 || s.mode.bossEarly)) { this.set('dragon', DRAGON_PIT, 22); return; }
    }
    // mid / late game grouping on the weakest enemy lane
    const down = s.towers.filter((t) => t.team !== this.team && !t.alive).length, late = now > (s.mode.key === 'quick' ? 210 : 400) || down >= 3;
    if (!crisis && late && (lead >= 1 || power > 1.02 || now > 900) && (!this.call || this.call.kind !== 'push')) {
      let best = null, bs = -1e9; for (const lane of LANE_KEYS) { const t = s.nextTower(1 - this.team, lane); if (!t) continue; const score = (t.tier === 4 ? 60 : t.tier * 12) + (1 - t.hp / t.maxHp) * 25 + this.wave(lane) * 0.18 + s.rng.range(0, 8); if (score > bs) { bs = score; best = { lane, t }; } }
      if (best) this.call = { kind: 'push', lane: best.lane, x: best.t.x, z: best.t.z, until: now + (lead >= 2 ? 32 : 22) };
    } else if (crisis && this.call?.kind === 'push') this.call = null;
  }
  set(kind, p, t) { if (this.call?.kind !== kind) this.call = { kind, x: p.x, z: p.z, until: this.sim.time + t }; else if (this.call.until < this.sim.time + 6) this.call.until = this.sim.time + 8; }
  /** progress of our minion front on a lane, 0..100 from our side */
  wave(lane) { const T = LANE_LEN[lane].total; let b = 8; for (const m of this.sim.units) if (m.kind === 'minion' && m.alive && m.team === this.team && m.lane === lane) { const p = laneProgress(lane, m.x, m.z), q = ((this.team ? T - p : p) / T) * 100; if (q > b) b = q; } return b; }
}

export class HeroBrain {
  constructor(sim, u, d) {
    this.s = sim; this.u = u; this.d = d; this.next = sim.rng.range(0.2, 1); this.micro = 0; this.shop = 2; this.judged = new Set(); this.dodge = 0; this.state = 'start'; this.agg = sim.rng.range(0.9, 1.12); this.goal = null; this.pref = u.pos === 'jungle' ? null : { top: 'top', mid: 'mid', bot: 'bot', support: 'bot' }[u.pos] || 'mid'; this.camp = null; this.gank = null;
  }
  get team() { return this.s.brains[this.u.team]; }
  cmd(c) { return this.s.command(this.u.id, c); }
  go(x, z, force) { const o = this.u.order; if (!force && o.type === 'move' && Math.hypot(o.x - x, o.z - z) < 1.3) return; if (Math.hypot(this.u.x - x, this.u.z - z) < 0.7) { if (o.type !== 'idle') this.cmd({ t: 'stop' }); return; } this.cmd({ t: 'move', x, z }); }
  hit(t) { const o = this.u.order; if (o.type === 'attack' && o.target === t) return; this.cmd({ t: 'attack', id: t.id }); }
  update(dt) {
    const s = this.s, u = this.u, now = s.time; if (!u.alive || u.f.stun) return;
    if ((this.shop -= dt) < 0) { this.shop = 1.5; this.buy(); }
    if ((this.micro -= dt) < 0) { this.micro = 0.1; if (this.d.dodge) this.avoid(now); }
    if (now < this.dodge) return; if ((this.next -= dt) > 0) return; this.next = this.d.react * s.rng.range(0.8, 1.2); if (u.cast || u.busy > now || u.motion) return; this.think(now);
  }
  buy() { autoShop(this.u, (id) => this.cmd({ t: 'buy', id })); }
  avoid(now) {
    const s = this.s, u = this.u; if (now < this.dodge) return; let vx = 0, vz = 0;
    for (const p of s.projs) {
      if (p.team === u.team || p.target || this.judged.has(p.id)) continue; const rx = u.x - p.x, rz = u.z - p.z, along = rx * p.dx + rz * p.dz; if (along < 0 || along > p.range - p.gone + 1) continue; const side = rx * p.dz - rz * p.dx; if (Math.abs(side) > p.w + u.r + 0.25 || along / p.speed > 0.75) continue;
      this.judged.add(p.id); if (s.rng.next() > this.d.dodge) continue; const k = side >= 0 ? 1 : -1; vx += p.dz * k; vz -= p.dx * k;
    }
    for (const a of s.areas) { if (a.team === u.team || a.fired && !a.dur || a.quietWarn || this.judged.has(a.id) && !a.dur) continue; const dx = u.x - a.x, dz = u.z - a.z, d = Math.hypot(dx, dz); if (d > a.r + 0.4) continue; if (!this.judged.has(a.id)) { this.judged.add(a.id); if (s.rng.next() > this.d.dodge) continue; } else if (a.dur && this.state === 'fight' && u.hp > u.maxHp * 0.5) continue; vx += d > 0.1 ? dx / d : 1; vz += d > 0.1 ? dz / d : 0; }
    if (this.judged.size > 300) this.judged.clear(); const l = Math.hypot(vx, vz); if (l < 0.1) return; const p = Nav.clampWalkable(u.x + (vx / l) * 3, u.z + (vz / l) * 3); this.cmd({ t: 'move', x: p.x, z: p.z }); this.dodge = now + 0.32;
  }
  /* ------------ evaluation ------------ */
  towerAt(x, z, pad = 1) { for (const t of this.s.towers) if (t.team !== this.u.team && t.alive && Math.hypot(t.x - x, t.z - z) < t.range + t.r * 0 + pad) return t; return null; }
  tanked(t) { let n = 0; for (const m of this.s.nearby(t.x, t.z, t.range)) if (m.team === this.u.team && m.kind === 'minion' && m.alive && D(m, t) < t.range) n++; return n; }
  killTime(t) { const u = this.u, S = u.s; const dps = (S.ad * (1 + S.crit * 0.9) * S.asTotal + (S.ad * 0.5 + S.ap * 0.45 + 40 * u.level) * 0.55) * (600 / (600 + t.s.armor * 0.8)); return t.hp / dps; }
  think(now) {
    const s = this.s, u = this.u, me = u.team, F = FOUNTAINS[me], hp = u.hp / u.maxHp, mp = u.mp / Math.max(1, u.maxMp);
    const foes = s.heroes.filter((h) => h.team !== me && h.alive && !h.dummy && h.vis[me] && !h.f.untarget && D(h, u) < 18), pals = s.heroes.filter((h) => h.team === me && h.alive && h !== u && D(h, u) < 14), near = foes.filter((h) => D(h, u) < 11);
    const atBase = Math.hypot(u.x - F.x, u.z - F.z) < 8; if (atBase && (hp < 0.9 || (mp < 0.75 && u.maxMp)) && !this.team.defend.base) { this.state = 'heal'; this.go(F.x, F.z); return; }
    if (u.recall) { if (near.length && u.hp < u.maxHp) this.cmd({ t: 'stop' }); else return; }
    const my = strength(u) + pals.reduce((a, h) => a + strength(h) * (D(h, u) < 9 ? 1 : 0.7), 0), their = foes.reduce((a, h) => a + strength(h) * (D(h, u) < 12 ? 1 : 0.6), 0), tw = this.towerAt(u.x, u.z, 0.8), ownTw = s.towers.some((t) => t.team === me && t.alive && D(t, u) < 11);
    let odds = (my * (ownTw ? 1.35 : 1)) / Math.max(0.05, their); const callPush = this.team.call; if (callPush?.kind === 'retreat') odds *= 0.2; this.odds = odds;
    // leave enemy tower range when focused or untanked
    const focused = tw && tw.focus === u;
    const lowLine = (u.hero.role === 'tank' ? 0.24 : 0.33) * this.d.caution;
    if ((hp < lowLine && (near.length || foes.length) && !(near.length === 1 && this.killTime(near[0]) < 1.4)) || (near.length && odds < 0.58 * this.agg && hp < 0.9) || callPush?.kind === 'retreat') { this.flee(near, hp, now); return; }
    if (focused && (this.tanked(tw) < 2 || hp < 0.45) && !(near[0] && this.killTime(near[0]) < 1.6 && hp > 0.35)) { this.state = 'detower'; const p = this.away(tw, tw.range + 4); this.go(p.x, p.z, true); return; }
    if (hp < lowLine + 0.06 && !foes.length && now - u.lastHit > 2) { this.state = 'recall'; if (Math.hypot(u.x - F.x, u.z - F.z) < 22) this.go(F.x, F.z); else if (!u.recall) { const b = tw && this.away(tw, tw.range + 3); if (b) this.go(b.x, b.z); else this.cmd({ t: 'recall' }); } return; }
    this.support(pals, near, hp, now);
    const t = this.choose(foes, odds); if (t) { this.fight(t, foes, pals, odds, hp, now); return; }
    this.macro(now, hp, mp, foes, pals, odds);
  }
  away(from, dist) { const u = this.u, F = FOUNTAINS[u.team]; let dx = u.x - from.x, dz = u.z - from.z; const fx = F.x - u.x, fz = F.z - u.z, l = Math.hypot(dx, dz) || 1, m = Math.hypot(fx, fz) || 1; dx = dx / l + (fx / m) * 0.9; dz = dz / l + (fz / m) * 0.9; const n = Math.hypot(dx, dz) || 1, k = Math.max(4, dist - l); return Nav.clampWalkable(u.x + (dx / n) * k, u.z + (dz / n) * k); }
  flee(near, hp, now) {
    const s = this.s, u = this.u, F = FOUNTAINS[u.team]; this.state = 'flee'; const c = near.sort((a, b) => D(a, u) - D(b, u))[0];
    if (c && D(c, u) < 8) {
      const ax = u.x - c.x, az = u.z - c.z, l = Math.hypot(ax, az) || 1;
      u.hero.skills.forEach((k, i) => { if (!s.canCast(u, i) || s.rng.next() > this.d.combo) return; if (k.ai.use === 'peel' && D(c, u) < (k.ai.r || 5)) this.cmd({ t: 'cast', slot: i, x: c.x, z: c.z }); else if (k.ai.use === 'stealth') this.cmd({ t: 'cast', slot: i }); else if (k.ai.escape && k.tt === 'dir') { const p = this.home(6); this.cmd({ t: 'cast', slot: i, x: p.x, z: p.z }); } else if (k.ai.use === 'cc' && D(c, u) < k.range) this.castAt(i, k, c); else if (k.ai.use === 'heal' || k.ai.use === 'shield1') this.cmd({ t: 'cast', slot: i, id: u.id, x: u.x, z: u.z }); else if (k.ai.use === 'teamheal' && hp < 0.35) this.cmd({ t: 'cast', slot: i }); });
      u.spells.forEach((k, i) => { if (u.spellCd[i] > now || s.rng.next() > this.d.spells) return; if (k === 'flash' && hp < 0.25 && D(c, u) < 6) { const p = this.home(7); this.cmd({ t: 'spell', slot: i, x: p.x, z: p.z }); } if ((k === 'heal' || k === 'haste') && hp < 0.4) this.cmd({ t: 'spell', slot: i }); if (k === 'stun' && D(c, u) < 4) this.cmd({ t: 'spell', slot: i }); });
      if (D(c, u) > 12) void (ax / l + az / l);
    }
    const tw = s.towers.filter((t) => t.team === u.team && t.alive).sort((a, b) => D(a, u) - D(b, u))[0]; if (!near.length && s.time - u.lastHit > 2.5 && !u.recall) { this.cmd({ t: 'recall' }); if (u.recall) return; }
    if (tw && D(tw, u) > 3 && D(tw, u) < 30 && hp > 0.2 && D(tw, F) < D(u, F) + 4) { const l = D(tw, F) || 1; this.go(tw.x + ((F.x - tw.x) / l) * 4, tw.z + ((F.z - tw.z) / l) * 4); } else this.go(F.x, F.z);
  }
  home(d) { const u = this.u, F = FOUNTAINS[u.team], p = Nav.findPath(u.x, u.z, F.x, F.z)[0] || F, l = D(p, u) || 1; return { x: u.x + ((p.x - u.x) / l) * d, z: u.z + ((p.z - u.z) / l) * d }; }
  choose(foes, odds) {
    const u = this.u, s = this.s, r = u.hero.role; let best = null, bs = 0;
    for (const t of foes) {
      const d = D(t, u), reach = u.range + u.s.range + (u.hero.melee ? 6.5 : 4), kt = this.killTime(t), low = 1 - t.hp / t.maxHp; if (d > reach + (low > 0.65 ? 5 : 0)) continue;
      const tw = this.towerAt(t.x, t.z, u.hero.melee ? 1.5 : -u.range + 2); if (tw && this.tanked(tw) < 2 && !(kt < 2 && u.hp > u.maxHp * 0.55 && this.d.combo > 0.5) && s.towers.some((q) => q === tw)) continue;
      let v = 40 - d * 2 + low * 34 + (kt < 2.5 ? 30 : 0); const squish = t.hero.role === 'mage' || t.hero.role === 'marksman' ? 1 : t.hero.role === 'support' ? 0.6 : 0;
      if (r === 'assassin') v += squish * 24; if (r === 'marksman' || r === 'mage') v -= d > u.range + 1 ? 10 : 0; if (r === 'tank') v += s.heroes.some((a) => a.team === u.team && a.alive && a !== u && (a.hero.role === 'marksman' || a.hero.role === 'mage') && D(a, t) < 5) ? 25 : 0;
      if (this.team.focus === t) v += 6 + this.d.coord * 16; const mate = s.heroes.some((a) => a.team === u.team && a !== u && a.alive && D(a, t) < 4 && a.f.stun); if (mate) v += 14;
      v *= Math.min(1.4, odds * this.agg); const human = this.team.call; if (human?.kind === 'gather') v *= 1.25; const need = this.state === 'fight' ? 24 : 33; if (v > need && v > bs) { bs = v; best = t; }
    }
    return best;
  }
  lead(t, k, d) { const s = this.s, v = t.moving && !t.f.stun ? t.s.ms : 0, sp = { dir: 23, point: 1e9 }[k.tt] || 1e9, tt = (k.cast || 0) + d / sp + (k.tt === 'point' ? 0.45 : 0), e = this.d.aim, q = s.rng.range(0, 6.283), r = e * Math.sqrt(s.rng.next()) * (0.4 + d / 12); const acc = this.d.combo; return { x: t.x + Math.sin(t.dir) * v * tt * acc + Math.cos(q) * r, z: t.z + Math.cos(t.dir) * v * tt * acc + Math.sin(q) * r }; }
  castAt(i, k, t) { const p = this.lead(t, k, D(t, this.u)); return this.cmd({ t: 'cast', slot: i, x: p.x, z: p.z, id: t.id }); }
  fight(t, foes, pals, odds, hp, now) {
    const s = this.s, u = this.u, d = D(t, u), H = u.hero; this.state = 'fight'; this.target = t; const order = [3, 0, 1, 2];
    if (s.rng.next() < this.d.combo + 0.15) for (const i of order) {
      const k = H.skills[i], a = k.ai; if (!s.canCast(u, i)) continue; const inR = d - t.r <= (a.r || k.range); let ok = false; const cluster = foes.filter((f) => D(f, t) < 5).length, kt = this.killTime(t), worth = cluster >= (a.min || 2) || (t.hp < t.maxHp * 0.5 && t.hp > 250) || (foes.length === 1 && odds < 1.6 && hp < 0.7);
      if (a.use === 'poke' || a.use === 'cc') ok = inR; else if (a.use === 'engage') ok = inR && d > (H.melee ? 2 : 4) && (hp > 0.35 || kt < 2) && !this.towerAt(t.x, t.z, 0); else if (a.use === 'ult') ok = inR && worth; else if (a.use === 'ultself') ok = d < a.r && (worth || foes.length > 1); else if (a.use === 'exec') ok = inR && (t.hp < t.maxHp * 0.55 || kt < 2.5); else if (a.use === 'peel') ok = foes.some((f) => D(f, u) < a.r) && (hp < 0.75 || now - u.lastHit < 1); else if (a.use === 'stealth') ok = d > 4.5 && d < a.r; else if (a.use === 'buff') ok = d < a.r; else if (a.use === 'snipe') ok = inR && (t.hp < t.maxHp * 0.45 || pals.length >= 1 && cluster > 1) && d > 3; else if (a.use === 'reposition') { const close = foes.find((f) => D(f, u) < (f.hero.melee ? 4.5 : 3)); if (close && this.d.kite > s.rng.next()) { const p = this.side(close, 5); this.cmd({ t: 'cast', slot: i, x: p.x, z: p.z }); return; } ok = false; if (kt < 1.6 && d > u.range + 1 && !this.towerAt(t.x, t.z, 0)) { this.cmd({ t: 'cast', slot: i, x: t.x, z: t.z }); return; } }
      if (ok) { this.castAt(i, k, t); if (k.cast > 0.01) return; }
    }
    u.spells.forEach((k, i) => { if (u.spellCd[i] > now || s.rng.next() > this.d.spells) return; if (k === 'execute' && d < 6.4 && t.hp < (t.maxHp - t.hp) * 0.16 + 250) this.cmd({ t: 'spell', slot: i }); if (k === 'stun' && d < 4) this.cmd({ t: 'spell', slot: i }); if (k === 'haste' && d > 5) this.cmd({ t: 'spell', slot: i }); if (k === 'flash' && this.d.coord > 0.9 && d > u.range + 3 && d < u.range + 7 && this.killTime(t) < 1 && hp > 0.3 && !this.towerAt(t.x, t.z, 0)) this.cmd({ t: 'spell', slot: i, x: t.x, z: t.z }); if (k === 'heal' && hp < 0.4) this.cmd({ t: 'spell', slot: i }); if (k === 'purify' && u.buffs.some((b) => b.cc && b.until - now > 0.5)) this.cmd({ t: 'spell', slot: i }); });
    if (!H.melee && now < u.atkReady - 0.12 && !u.wind && s.rng.next() < this.d.kite) { // stutter-step
      const c = foes.reduce((a, f) => (D(f, u) < D(a, u) ? f : a), t), safe = c.hero.melee ? 7 : u.range + u.s.range - 1.2; const dc = D(c, u); if (dc < safe) { const p = this.side(c, 2.6); this.go(p.x, p.z, true); this.next = Math.min(this.next, Math.max(0.05, u.atkReady - now)); return; }
    }
    if (pals.length > 1 && foes.length > 1 && s.rng.next() < this.d.coord) {
      if (!H.melee && d > u.range + u.s.range + 0.5) { const tank = pals.filter((a) => a.hero.melee && D(a, t) < d).sort((a, b) => D(a, t) - D(b, t))[0]; if (!tank && odds < 1.25) { const p = this.side(t, 2); this.state = 'fight'; this.go(p.x, p.z); return; } }
      if (H.role === 'tank' || (H.role === 'warrior' && hp > 0.6)) { const carry = pals.find((a) => (a.hero.role === 'marksman' || a.hero.role === 'mage') && now - a.lastHit < 1.2), th = carry && foes.filter((f) => f.hero.melee && D(f, carry) < 4.5)[0]; if (th && th !== t && D(th, u) < 8) { this.hit(th); return; } }
    }
    this.hit(t); if (!H.melee) this.next = Math.min(this.next, 0.28);
  }
  side(from, dist) { const u = this.u, F = FOUNTAINS[u.team]; let dx = u.x - from.x, dz = u.z - from.z; const l = Math.hypot(dx, dz) || 1, m = D(F, u) || 1; dx = dx / l + ((F.x - u.x) / m) * 0.5; dz = dz / l + ((F.z - u.z) / m) * 0.5; const n = Math.hypot(dx, dz) || 1; return Nav.clampWalkable(u.x + (dx / n) * dist, u.z + (dz / n) * dist); }
  support(pals, near, hp, now) {
    const s = this.s, u = this.u; const hurt = [u, ...pals].filter((a) => now - a.lastHit < 1.5 && a.hp < a.maxHp * 0.85).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp), any = [u, ...pals].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    u.hero.skills.forEach((k, i) => {
      const a = k.ai.use; if (!s.canCast(u, i) || s.rng.next() > this.d.combo) return;
      if (a === 'shield' && hurt.filter((h) => D(h, u) < k.ai.r).length && near.length) this.cmd({ t: 'cast', slot: i });
      if (a === 'heal' && any.hp < any.maxHp * (near.length ? 0.8 : 0.65) && D(any, u) < k.range + 2 && u.mp > u.maxMp * 0.2) this.cmd({ t: 'cast', slot: i, x: any.x, z: any.z });
      if (a === 'shield1' && near.length) { const h = hurt.find((q) => D(q, u) < k.ai.r); if (h) this.cmd({ t: 'cast', slot: i, id: h.id }); }
      if (a === 'teamheal' && near.length) { const n = [u, ...pals].filter((q) => D(q, u) < k.ai.r && q.hp < q.maxHp * 0.55).length; if (n >= 2 || (n === 1 && any.hp < any.maxHp * 0.3)) this.cmd({ t: 'cast', slot: i }); }
    });
    u.spells.forEach((k, i) => { if (k === 'heal' && u.spellCd[i] <= now && any.hp < any.maxHp * 0.3 && D(any, u) < 7 && near.length && s.rng.next() < this.d.spells) this.cmd({ t: 'spell', slot: i }); });
  }
  /* ------------ macro ------------ */
  macro(now, hp, mp, foes, pals, odds) {
    const s = this.s, u = this.u, T = this.team, call = T.call, role = u.pos; this.target = null;
    // rotate to fights we can see close by
    const brawl = s.heroes.find((a) => a.team === u.team && a.alive && a !== u && now - a.lastHit < 2 && D(a, u) < (role === 'jungle' || role === 'support' ? 34 : 24) && s.heroes.some((f) => f.team !== u.team && f.alive && f.vis[u.team] && D(f, a) < 9));
    if (brawl && hp > 0.5 && s.rng.next() < 0.35 + this.d.coord * 0.6) { const ea = s.heroes.filter((f) => f.team !== u.team && f.alive && f.vis[u.team] && D(f, brawl) < 12).length, fa = s.heroes.filter((f) => f.team === u.team && f.alive && D(f, brawl) < 14).length; if (fa + 1 >= ea) { this.state = 'assist'; this.go(brawl.x, brawl.z); return; } }
    // defence
    let dn = null, ds = 0; for (const k in T.defend) { const e = T.defend[k], dd = D(e.tower, u); const covering = s.heroes.filter((h) => h.team === u.team && h.alive && h !== u && D(h, e.tower) < 13).length; const v = e.need * 30 - covering * 26 + (k === this.pref ? 26 : 0) - dd * 0.45 + (e.tower.tier >= 3 ? 25 : 0); if (v > ds) { ds = v; dn = e; } }
    if (dn && ds > 14 && D(dn.tower, u) > 9) { this.state = 'defend'; const F = FOUNTAINS[u.team], l = D(F, dn.tower) || 1; this.go(dn.tower.x + ((F.x - dn.tower.x) / l) * 4, dn.tower.z + ((F.z - dn.tower.z) / l) * 4); return; }
    if (call && s.time < call.until) {
      const join = call.human || (role === 'jungle' || role === 'support' || D(u, call) < 48 || this.s.heroes.filter((h) => h.team === u.team && h.alive).length >= 4);
      if (join && hp > 0.45 && call.kind !== 'push') { const boss = call.kind === 'dragon' || call.kind === 'overlord'; const c = boss && s.jungle.camps.find((q) => q.type === call.kind); if (boss && !c.alive.length) T.call = null; else { this.state = call.kind; if (boss) { const here = s.heroes.filter((h) => h.team === u.team && h.alive && D(h, c) < 15).length; if (D(u, c) < 14 && (here >= 3 || (call.contest && here >= 2) || c.alive[0].hp < c.alive[0].maxHp * 0.5)) this.monster(c.alive[0]); else { const F = FOUNTAINS[u.team], l = D(F, c); this.go(c.x + ((F.x - c.x) / l) * 10 * (here >= 3 ? 0.4 : 1), c.z + ((F.z - c.z) / l) * 10 * (here >= 3 ? 0.4 : 1)); } return; } if (D(u, call) > 4) { this.go(call.x, call.z); return; } } }
      if (call.kind === 'push' && call.end && hp > 0.25) { const core = s.teams[1 - u.team].crystal; this.state = 'end'; if (D(core, u) < u.range + u.s.range + 9) this.hit(core); else this.go(core.x, core.z); return; }
      if (call.kind === 'push' && hp > 0.5 && role !== 'top') { this.lane(call.lane, now, mp, foes, odds, true); return; }
    }
    if (role === 'jungle') { this.jungler(now, hp, mp, foes, odds); return; }
    if (role === 'support') { const c = s.heroes.filter((h) => h.team === u.team && h.alive && h !== u).sort((a, b) => (b.pos === 'bot' ? 30 : 0) + b.st.gold / 500 - D(b, u) * 0.3 - (a.pos === 'bot' ? 30 : 0) - a.st.gold / 500 + D(a, u) * 0.3)[0]; if (c && now > 15) { if (D(c, u) > 6 || s.jungle.camps.some((q) => q.alive.some((m) => m.aggro && D(m, c) < 5))) { this.state = 'follow'; const F = FOUNTAINS[u.team], l = D(F, c) || 1; const t = c.order.type === 'attack' && c.order.target.kind === 'monster' ? c.order.target : null; if (t && D(t, u) < u.range + 4) this.hit(t); else this.go(c.x + ((F.x - c.x) / l) * 2.5, c.z + ((F.z - c.z) / l) * 2.5); return; } this.lane(this.nearLane(c), now, mp, foes, odds, false, true); return; } }
    this.lane(this.pickLane(now), now, mp, foes, odds, false);
  }
  nearLane(p) { let b = 'mid', bd = 1e9; for (const k of LANE_KEYS) { const q = lanePoint(k, laneProgress(k, p.x, p.z)), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = k; } } return b; }
  pickLane(now) { if (now < 300 || this.s.rng.next() > 0.03) return this.laneNow || (this.laneNow = this.pref); let b = this.pref, bs = -1e9; for (const k of LANE_KEYS) { const n = this.s.heroes.filter((h) => h.team === this.u.team && h !== this.u && h.alive && h.brain?.laneNow === k).length, v = (k === this.pref ? 8 : 0) - n * 12 - this.team.wave(k) * 0.12; if (v > bs) { bs = v; b = k; } } return (this.laneNow = b); }
  lane(lane, now, mp, foes, odds, push, assist) {
    const s = this.s, u = this.u, me = u.team, L = LANE_LEN[lane].total, F = FOUNTAINS[me]; this.state = push ? 'push' : 'lane'; let front = me ? L : 0, n = 0; const prog = (x) => laneProgress(lane, x.x, x.z);
    for (const m of s.units) if (m.kind === 'minion' && m.alive && m.lane === lane && m.team === me) { const p = prog(m); n++; if (me ? p < front : p > front) front = p; }
    const tower = s.nextTower(me, lane), tp = tower && tower.tier < 4 ? prog(tower) : me ? L - 14 : 14, dirn = me ? -1 : 1; if (!n || (front - tp) * dirn < 0) front = tp;
    const reach = u.range + u.s.range + 3; let best = null, bs = -1e9; const foesNear = foes.filter((f) => D(f, u) < 13).length;
    for (const t of s.nearby(u.x, u.z, reach + 4)) {
      if (!t.alive || t.team === me || t.team === 2 || t.kind === 'hero' || !s.canSee(me, t)) continue; if (t.kind === 'tower') { if (!s.towerVulnerable(t) || this.tanked(t) < 2 || (foesNear && odds < 1.1)) continue; const v = 32 + (push ? 25 : 0) - D(t, u); if (v > bs) { bs = v; best = t; } continue; }
      const tw = this.towerAt(t.x, t.z, u.hero.melee ? 0 : -u.range + 1.5); if (tw && this.tanked(tw) < 2) continue; const ahead = (prog(t) - front) * dirn; if (ahead > 9) continue; const ad = u.s.ad * (600 / (600 + t.s.armor)), lh = t.hp < ad * 1.15, soon = t.hp < ad * 2.2; let v = 22 - D(t, u) * 1.6 + (lh ? 30 : soon ? 5 : 0) + (t.type === 'siege' ? 4 : 0); if (assist) v -= lh ? 22 : 0; else if (!lh && soon && this.d.lasthit > s.rng.next() && !push) v -= 18; if (v > bs) { bs = v; best = t; }
    }
    // harass / wave clear with spells
    if (mp > (push ? 0.3 : 0.5) && best && best.kind === 'minion') { const c = s.nearby(best.x, best.z, 3.5).filter((m) => m.kind === 'minion' && m.alive && m.team !== me).length; if (c >= 3 && s.rng.next() < this.d.combo) for (const i of [0, 1, 2]) { const k = u.hero.skills[i]; if ((k.ai.use === 'poke' || (k.ai.use === 'cc' && mp > 0.7) || k.ai.use === 'buff') && s.canCast(u, i) && D(best, u) < (k.ai.r || 5)) { this.cmd({ t: 'cast', slot: i, x: best.x, z: best.z, id: best.id }); if (k.cast) return; break; } } }
    if (mp > 0.45 && foes.length) { const f = foes.filter((q) => D(q, u) < 12).sort((a, b) => D(a, u) - D(b, u))[0]; if (f) for (const i of [0, 1]) { const k = u.hero.skills[i]; if (k.ai.use === 'poke' && k.tt !== 'self' && s.canCast(u, i) && D(f, u) < k.ai.r && s.rng.next() < this.d.combo * 0.5 && !this.towerAt(f.x, f.z, -u.range)) { this.castAt(i, k, f); return; } } }
    if (best && D(best, u) < reach + 4) { this.hit(best); return; }
    const back = (u.hero.melee ? 2 : Math.min(6, u.range - 2)) + (foesNear && odds < 1 ? 3 : 0) + (assist ? 2.5 : 0); let g = lanePoint(lane, front - dirn * back); const tw = this.towerAt(g.x, g.z, 1.5); if (tw && this.tanked(tw) < 2) { for (let k = 0; k < 14 && this.towerAt(g.x, g.z, 1.5); k++) g = lanePoint(lane, front - dirn * (back + k * 2)); }
    if (!n && now > 20) { const t2 = lanePoint(lane, tp - dirn * 3); g = t2; } const jx = Math.sin(now * 0.4 + u.id) * 1.6, jz = Math.cos(now * 0.33 + u.id * 2) * 1.6; const p = Nav.clampWalkable(g.x + jx, g.z + jz); if (Math.hypot(p.x - u.x, p.z - u.z) > 2) this.go(p.x, p.z);
  }
  monster(m) {
    const s = this.s, u = this.u; if (m.epic && u.hp < u.maxHp * 0.35) { const F = FOUNTAINS[u.team], l = D(F, u); this.go(u.x + ((F.x - u.x) / l) * 8, u.z + ((F.z - u.z) / l) * 8); return; }
    const i = u.spells.indexOf('smite'); if (i >= 0 && u.spellCd[i] <= s.time && D(m, u) < 6 && (m.hp < 900 + 110 * u.level || (!m.epic && m.hp > 1500 && m.maxHp > 3000 && s.time < 200))) this.cmd({ t: 'spell', slot: i });
    if (u.mp > u.maxMp * 0.3 && D(m, u) < 7 && s.rng.next() < this.d.combo) for (const k of u.hero.skills) if (k.slot < 3 && ['poke', 'cc', 'buff', 'engage', 'peel'].includes(k.ai.use) && s.canCast(u, k.slot) && D(m, u) - m.r < (k.ai.r || 4)) { this.cmd({ t: 'cast', slot: k.slot, x: m.x, z: m.z, id: m.id }); if (k.cast) return; break; }
    this.hit(m);
  }
  jungler(now, hp, mp, foes, odds) {
    const s = this.s, u = this.u, me = u.team;
    if (u.level >= 4 && hp > 0.6 && (!this.gank || this.gank.until < now) && s.rng.next() < 0.12 * (0.3 + this.d.coord)) { let b = null, bs = 12; for (const f of s.heroes) { if (f.team === me || !f.alive || !f.vis[me] || f.dummy) continue; const d = D(f, u); if (d > 48) continue; const ally = s.heroes.some((a) => a.team === me && a !== u && a.alive && D(a, f) < 13), pr = laneProgress(this.nearLane(f), f.x, f.z) / LANE_LEN[this.nearLane(f)].total, deep = me ? pr : 1 - pr; const v = (1 - f.hp / f.maxHp) * 40 + (ally ? 14 : 0) + (deep > 0.5 ? 12 : -6) - d * 0.35 - (this.towerAt(f.x, f.z, 2) ? 18 : 0); if (v > bs) { bs = v; b = f; } } if (b) this.gank = { t: b, until: now + 13 }; }
    if (this.gank && this.gank.until > now) { const t = this.gank.t, sn = t.seen[me]; if (t.alive && sn && now - sn.t < 4 && D(sn, u) < 55) { this.state = 'gank'; const st = u.hero.skills.findIndex((k) => k.ai.use === 'stealth'); if (st >= 0 && D(t, u) < 15 && D(t, u) > 7 && s.canCast(u, st)) this.cmd({ t: 'cast', slot: st }); this.go(sn.x, sn.z); return; } this.gank = null; }
    let best = null, bs = -1e9; for (const c of s.jungle.camps) { if (c.epic || !c.alive.length) { if (c.epic || c.side !== me || c.next - now > 7) continue; } const own = c.side === me; if (c.side === 1 - me && (now < 240 || odds < 1 || s.rng.next() > this.d.coord * 0.5)) continue; const v = (c.type === 'azure' || c.type === 'ember' ? 16 : c.side === 2 ? 8 : 6) + (own ? 10 : 0) - D(c, u) * 0.6 + (c === this.camp ? 12 : 0) - (c.alive.length ? 0 : 12); if (v > bs) { bs = v; best = c; } }
    this.camp = best; if (best && (best.alive.length || now < 60)) { this.state = 'jungle'; const m = best.alive.sort((a, b) => a.hp - b.hp)[0]; if (m && D(m, u) < 11) this.monster(m); else this.go(best.x + (m ? 0 : 3), best.z + (m ? 0 : 1)); return; }
    this.lane(u.level < 5 ? 'mid' : [...LANE_KEYS].sort((a, b) => this.team.wave(a) - this.team.wave(b))[0], now, mp, foes, odds, false);
  }
}
