/** Deterministic fixed-step match simulation. Rendering, audio and UI only read state and drain `events`. */
import { Rng } from './rng.js';
import { BLUE, RED, NEUTRAL, LANES, LANE_KEYS, TOWERS, FOUNTAINS, FOUNTAIN_R, laneProgress, lanePoint, LANE_LEN } from './map.js';
import * as Nav from './nav.js';
import { TICK, RULES, XP, MODES, SPELLS, DIFFICULTY } from '../data/rules.js';
import { HEROES, maxSkillLevel } from '../data/heroes.js';
import { MINIONS } from '../data/monsters.js';
import { ITEMS, quote } from '../data/items.js';
import { recalc, addBuff, removeBuff, getBuff, damage, heal, itemSecond, slow, stun } from './combat.js';
import { Vision } from './vision.js';
import { Jungle } from './jungle.js';
import { TeamBrain, HeroBrain, autoShop } from './ai.js';

const HC = 6, HW = 26; // spatial hash
const newStats = () => ({ k: 0, d: 0, a: 0, dmg: 0, heroDmg: 0, towerDmg: 0, objDmg: 0, taken: 0, heal: 0, gold: 0, cs: 0, jg: 0, cc: 0, obj: 0, towers: 0, streak: 0, bestStreak: 0, multi: 0, bestMulti: 0, lastKill: -99 });

export class Sim {
  constructor(cfg) {
    this.cfg = cfg; this.mode = { ...MODES[cfg.mode || 'classic'], ...(cfg.modeOverrides || {}) }; this.rules = { ...RULES };
    this.rng = new Rng(cfg.seed || 1); this.tick = 0; this.time = 0; this.units = []; this.byId = new Map(); this.nextId = 1;
    this.projs = []; this.areas = []; this.later = []; this.events = []; this.heroes = []; this.towers = [];
    this.teams = [0, 1].map(() => ({ kills: 0, towers: 0, dragon: 0, overlord: 0, vanguard: 0, gold: 0, superLane: {} }));
    this.hash = Array.from({ length: HW * HW }, () => []); this.over = null; this.log = cfg.replayLog ? null : []; this.replay = cfg.replayLog || null; this.rp = 0;
    this.nextWave = this.rules.waveStart; this.waveN = 0; this.graph = []; this.kills = []; this.fb = false; this.signals = [null, null];
    Nav.resetNav();
    for (const t of TOWERS) this.spawnTower(t);
    cfg.teams.forEach((list, team) => list.forEach((h, i) => this.spawnHero(h, team, i)));
    this.vision = new Vision(); this.jungle = new Jungle(this);
    this.avgLv = 1; this.brains = [new TeamBrain(this, 0), new TeamBrain(this, 1)];
    for (const h of this.heroes) if (!h.human) h.brain = new HeroBrain(this, h, DIFFICULTY[h.cfg.diff || cfg.difficulty || 'normal']);
    this.rehash(); this.vision.update(this);
  }
  emit(k, d) { if (this.events.length < 4000) this.events.push({ e: k, ...d }); }
  after(t, fn) { this.later.push({ at: this.time + t, fn }); }

  /* ------------ spawning ------------ */
  addUnit(o) {
    const u = { id: this.nextId++, x: 0, z: 0, dir: 0, r: 0.8, alive: true, level: 1, buffs: [], uniq: new Set(), f: {}, baseAs: 1, range: 2, scale: 1, vis: [false, false], revealUntil: [0, 0], seen: [null, null], order: { type: 'idle' }, path: null, atkReady: 0, wind: null, cast: null, motion: null, busy: 0, air: null, lastHit: -99, lastDealt: -99, hitBy: new Map(), helpers: new Map(), spd: 0, moving: false, born: this.time, hp: 1, mp: 0, ...o };
    u.px = u.x; u.pz = u.z; u.pdir = u.dir; recalc(u); u.hp = u.maxHp; u.mp = u.maxMp; this.units.push(u); this.byId.set(u.id, u); this.emit('spawn', { id: u.id }); return u;
  }
  spawnTower(t) {
    const hp = { 1: 11500, 2: 13500, 3: 17500, 4: 29000 }[t.tier] * (this.mode.towerHp || 1);
    const u = this.addUnit({ kind: 'tower', team: t.team, lane: t.lane, tier: t.tier, x: t.x, z: t.z, r: t.tier === 4 ? 3.4 : 1.9, baseAs: 0.9, range: t.tier === 4 ? 12 : 10.5, map: t, name: t.tier === 4 ? '水晶' : '防御塔', base: { hp, ad: { 1: 470, 2: 530, 3: 600, 4: 660 }[t.tier], armor: 120, mr: 120, ms: 0 } });
    u.heat = 0; this.towers.push(u); if (t.tier === 4) this.teams[t.team].crystal = u;
  }
  spawnHero(c, team, i) {
    const h = HEROES[c.hero], f = FOUNTAINS[team], a = i * 1.256;
    const u = this.addUnit({ kind: 'hero', team, hero: h, cfg: c, name: h.name, pos: c.pos, human: !!c.human, skin: c.skin || 0, x: f.x + Math.cos(a) * 2.6, z: f.z + Math.sin(a) * 2.6, r: 0.8, baseAs: h.baseAs, range: h.range, base: h.base, growth: h.growth, dir: team ? -2.35 : 0.78,
      items: [null, null, null, null, null, null], goldNow: this.cfg.startGold ?? this.mode.startGold, skills: [0, 0, 0, 0], cds: [0, 0, 0, 0], points: 0, spells: c.spells || h.spells, spellCd: [0, 0], st: newStats(), recent: [], xpNow: 0, recall: null, respawnAt: 0, seen: [null, null] });
    u.level = 0; u.autoBuy = c.autoBuy ?? !c.human; u.autoSkill = c.autoSkill ?? !c.human; u.build = [...((c.pos === 'support' && h.suppBuild) || h.build)]; if (c.pos === 'jungle' && !u.build.some((b) => ITEMS[b].cat === 'jungle')) u.build.unshift('huntad'); else if (c.pos !== 'jungle') u.build = u.build.filter((b) => ITEMS[b].cat !== 'jungle').concat(u.build.some((b) => ITEMS[b].cat === 'jungle') ? ['infinity'] : []).slice(0, 6); u.build = [...new Set(u.build)].slice(0, 6);
    this.heroes.push(u); for (let l = 0; l < (this.cfg.startLevel ?? this.mode.startLevel); l++) this.levelUp(u, true); u.hp = u.maxHp; u.mp = u.maxMp;
  }
  spawnDummy(team, x, z, hp = 8000, def = 100) { const u = this.addUnit({ kind: 'hero', dummy: true, team, hero: HEROES.zhenyue, cfg: {}, name: '训练木桩', x, z, r: 0.8, base: { hp, ad: 0, armor: def, mr: def, ms: 0, hpreg: 4000 }, items: [], skills: [0, 0, 0, 0], cds: [0, 0, 0, 0], points: 0, spells: [], spellCd: [0, 0], st: newStats(), recent: [], goldNow: 0, human: true, build: [] }); return u; }
  spawnWave() {
    this.waveN++; const min = this.time / 60;
    for (const team of [BLUE, RED]) for (const lane of LANE_KEYS) {
      const list = ['melee', 'melee', 'melee', 'ranged', 'ranged']; const T = this.teams[team];
      if (this.waveN % 3 === 0 || this.time > this.rules.superFrom) list.push('siege');
      if (T.superLane[lane] || T.vanguard > 0) list.unshift('super');
      list.forEach((type, i) => {
        const d = MINIONS[type]; const total = LANE_LEN[lane].total, p = lanePoint(lane, team ? total - 9 : 9), q = lanePoint(lane, team ? total - 12 : 12), l = Math.hypot(q.x - p.x, q.z - p.z);
        const nx = (q.x - p.x) / l, nz = (q.z - p.z) / l, row = type === 'ranged' ? -2.4 : type === 'siege' ? -4.2 : type === 'super' ? 2.4 : 0, side = type === 'melee' ? (i % 3 - 1) * 1.4 : type === 'ranged' ? (i % 2 - 0.5) * 2 : 0;
        const m = this.addUnit({ kind: 'minion', type, team, lane, name: d.name, x: p.x + nx * row - nz * side, z: p.z + nz * row + nx * side, r: d.r, baseAs: d.as, range: d.range, def: d, dir: Math.atan2(nx, nz), base: { hp: d.hp + d.grow * min, ad: d.ad + d.growAd * min, armor: d.armor, mr: d.mr, ms: d.ms } });
        m.think = this.rng.next() * 0.3; m.side = side;
      });
    }
    for (const T of this.teams) if (T.vanguard) T.vanguard--;
    this.emit('wave', { n: this.waveN });
  }

  /* ------------ queries ------------ */
  rehash() { for (const c of this.hash) c.length = 0; for (const u of this.units) if (u.alive) this.hash[this.hcell(u.x, u.z)].push(u); }
  hcell(x, z) { const i = Math.max(0, Math.min(HW - 1, ((x + 78) / HC) | 0)), j = Math.max(0, Math.min(HW - 1, ((z + 78) / HC) | 0)); return j * HW + i; }
  nearby(x, z, r) {
    const out = []; r += 1.5; const a = Math.max(0, ((x - r + 78) / HC) | 0), b = Math.min(HW - 1, ((x + r + 78) / HC) | 0), c = Math.max(0, ((z - r + 78) / HC) | 0), d = Math.min(HW - 1, ((z + r + 78) / HC) | 0);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const u of this.hash[j * HW + i]) out.push(u); return out;
  }
  hostile(a, t) { if (a.team === t.team) return false; if (a.kind === 'minion') return t.kind !== 'monster'; if (a.kind === 'monster') return t.kind === 'hero' || (t.kind === 'minion' && a.epic); return true; }
  enemiesIn(u, x, z, r) { return this.nearby(x, z, r).filter((t) => t.alive && t.kind !== 'tower' && !t.f.untarget && this.hostile(u, t) && Math.hypot(t.x - x, t.z - z) - t.r <= r); }
  alliesIn(u, x, z, r) { return this.nearby(x, z, r).filter((t) => t.alive && t.team === u.team && Math.hypot(t.x - x, t.z - z) - t.r <= r); }
  canSee(team, t) { return t.team === team || t.vis[team]; }
  allyMinionNear(t) { if (t.siegeT !== undefined && this.time - t.siegeT < 0.4) return t.siege; t.siegeT = this.time; t.siege = this.nearby(t.x, t.z, 13).some((m) => m.kind === 'minion' && m.team !== t.team && m.alive); return t.siege; }
  towerVulnerable(t) {
    if (t.tier === 4) return this.towers.some((q) => q.team === t.team && q.tier === 3 && !q.alive);
    return !this.towers.some((q) => q.team === t.team && q.lane === t.lane && q.tier < t.tier && q.alive);
  }
  nextTower(team, lane) { return this.towers.filter((q) => q.team === team && q.alive && (q.lane === lane || q.tier === 4)).sort((a, b) => a.tier - b.tier)[0]; }
  reveal(u, d) { for (const t of [0, 1]) u.revealUntil[t] = Math.max(u.revealUntil[t], this.time + d); if (getBuff(u, 'hide')) { removeBuff(u, 'hide'); recalc(u); } }
  fixPos(u) { const p = Nav.clampWalkable(u.x, u.z); if (!Nav.isWalkable(u.x, u.z)) { u.x = p.x; u.z = p.z; } Nav.resolveWalls(u, 0.5); }

  /* ------------ commands (players, AI and replays all come through here) ------------ */
  command(id, c) {
    const u = this.byId.get(id); if (!u || this.over) return false;
    // A replay must run the same brain and consume the same seeded RNG.
    // Record just the handoffs, never a second copy of commands it issues.
    if (this.log && u.human && (!u.brain || c.t==='pilot')) this.log.push([this.tick, id, c]);
    switch (c.t) {
      case 'pilot': {
        if (!u.human || u.dummy || !!u.brain===c.on) return false;
        if (c.on) {
          const level=DIFFICULTY[u.cfg.diff] || DIFFICULTY[this.cfg.difficulty] || DIFFICULTY.normal;
          u.brain=new HeroBrain(this,u,level);
          u.brain.next=0;
          this.autoLearn(u);
        } else {
          u.brain=null;
          this.setOrder(u,{type:'idle'});
        }
        break;
      }
      case 'move': if (u.alive) { this.cancelRecall(u); this.setOrder(u, { type: 'move', x: c.x, z: c.z }); } break;
      case 'amove': if (u.alive) { this.cancelRecall(u); this.setOrder(u, { type: 'amove', x: c.x, z: c.z }); } break;
      case 'dir': if (u.alive) { const l = Math.hypot(c.dx, c.dz); if (l < 0.05) { if (u.order.type === 'dir') this.setOrder(u, { type: 'idle' }); } else { this.cancelRecall(u); if (u.order.type === 'dir') { u.order.dx = c.dx / l; u.order.dz = c.dz / l; } else this.setOrder(u, { type: 'dir', dx: c.dx / l, dz: c.dz / l }); } } break;
      case 'attack': { const t = this.byId.get(c.id); if (u.alive && t?.alive && this.hostile(u, t) && this.canSee(u.team, t)) { this.cancelRecall(u); this.setOrder(u, { type: 'attack', target: t }); } break; }
      case 'aa': if (u.alive) { const t = this.pickTarget(u, c.prio); if (t) { this.cancelRecall(u); const back = u.order.type === 'dir' ? u.order : null; this.setOrder(u, { type: 'attack', target: t, once: !!back, back }); } } break;
      case 'stop': if (u.alive) this.setOrder(u, { type: 'idle' }); break;
      case 'cast': return this.tryCast(u, c.slot, c);
      case 'spell': return this.trySpell(u, c.slot, c);
      case 'lvl': return this.learn(u, c.slot);
      case 'buy': return this.buy(u, c.id);
      case 'sell': return this.sell(u, c.slot);
      case 'recall': this.startRecall(u); break;
      case 'signal': this.signals[u.team] = { kind: c.kind, x: c.x ?? u.x, z: c.z ?? u.z, t: this.time, id: u.id }; this.emit('signal', { id: u.id, kind: c.kind, x: c.x ?? u.x, z: c.z ?? u.z, team: u.team }); break;
      case 'auto': u.autoBuy = c.buy ?? u.autoBuy; u.autoSkill = c.skill ?? u.autoSkill; if (u.autoSkill) this.autoLearn(u); break;
      case 'cheat': if (this.mode.training || this.cfg.cheats) this.cheat(u, c); break;
    }
    return true;
  }
  cheat(u, c) {
    if (c.k === 'cd') { u.cds.fill(0); u.spellCd.fill(0); u.mp = u.maxMp; }
    if (c.k === 'gold') u.goldNow += c.v;
    if (c.k === 'level') { while (u.level < Math.min(15, u.level + (c.v || 1)) && c.v-- > 0) this.levelUp(u); }
    if (c.k === 'dummy') { const n = this.units.filter((d) => d.dummy && d.alive).length, a = -0.65 + (n % 5) * 0.55 * (n % 2 ? 1 : -1); this.spawnDummy(1 - u.team, u.x + Math.cos(a) * 5, u.z + Math.sin(a) * 5, c.v || 8000); }
    if (c.k === 'clear') for (const d of this.units) if (d.dummy) { d.alive = false; d.gone = true; }
    if (c.k === 'inf') u.infinite = !u.infinite;
    if (c.k === 'heal') { u.hp = u.maxHp; u.mp = u.maxMp; }
    if (c.k === 'boss') for (const q of this.jungle.camps) if (!q.alive.length) q.next = this.time;
    if (c.k === 'wave') this.spawnWave();
  }
  setOrder(u, o) {
    if (u.wind && !(o.type === 'attack' && o.target === u.wind.target)) u.wind = null;
    u.order = o; u.path = null; u.repath = 0;
  }
  pickTarget(u, prio) {
    let best = null, bs = -1e9; const R = u.s.range + 4.5;
    for (const t of this.nearby(u.x, u.z, R + 2)) {
      if (!t.alive || !this.hostile(u, t) || t.f.untarget || !this.canSee(u.team, t)) continue; if (t.kind === 'tower' && !this.towerVulnerable(t)) continue;
      const d = Math.hypot(t.x - u.x, t.z - u.z) - t.r; if (d > R) continue; const inR = d <= u.s.range;
      let s = (t.kind === 'hero' ? 60 : t.kind === 'tower' ? 8 : t.kind === 'monster' ? 18 : 20) - d * 3 + (inR ? 30 : 0) + (1 - t.hp / t.maxHp) * 18;
      if (prio === 'minion' && t.kind === 'minion') s += 90; if (prio === 'tower' && t.kind === 'tower') s += 120; if (s > bs) { bs = s; best = t; }
    }
    return best;
  }
  interrupt(u, flag) { if (flag === 'stun') { u.wind = null; if (u.motion && !u.motion.forced) u.motion = null; if (u.recall) this.cancelRecall(u); } if (u.cast && !u.f.unstop) u.cast = null; }

  /* ------------ abilities ------------ */
  skillCost(u, i) { return u.hero.skills[i].cost; }
  canCast(u, i) { return u.alive && u.skills[i] > 0 && u.cds[i] <= this.time && u.mp >= this.skillCost(u, i) && !u.f.stun && !u.f.silence && !u.cast && u.busy <= this.time; }
  aim(u, k, c) {
    let x = c.x ?? u.x + Math.sin(u.dir), z = c.z ?? u.z + Math.cos(u.dir), t = c.id ? this.byId.get(c.id) : null; if (t && k.tt !== 'dir' && k.tt !== 'point') { x = t.x; z = t.z; }
    let dx = x - u.x, dz = z - u.z; const d = Math.hypot(dx, dz); if (d < 0.05) { dx = Math.sin(u.dir); dz = Math.cos(u.dir); } else { dx /= d; dz /= d; }
    if (k.tt === 'point' && d > k.range) { x = u.x + dx * k.range; z = u.z + dz * k.range; } return { x, z, dx, dz, target: t };
  }
  tryCast(u, i, c) {
    if (!this.canCast(u, i)) return false; const k = u.hero.skills[i]; const a = this.aim(u, k, c);
    if (k.tt === 'unit') {
      if (k.ally) { if (!a.target || a.target.team !== u.team || a.target.kind !== 'hero' || !a.target.alive || Math.hypot(a.target.x - u.x, a.target.z - u.z) > k.range + 1) a.target = u; }
      else { const t = a.target; if (!t?.alive || t.kind !== 'hero' || !this.hostile(u, t) || !this.canSee(u.team, t) || t.f.untarget) return false; if (Math.hypot(t.x - u.x, t.z - u.z) - t.r > k.range) { this.setOrder(u, { type: 'castTo', slot: i, target: t }); return false; } }
    }
    this.cancelRecall(u); u.wind = null; u.mp -= this.skillCost(u, i); const lv = u.skills[i]; u.cds[i] = u.infinite ? this.time + 0.3 : this.time + k.cd(lv) * (1 - u.s.cdr); if (u.infinite) u.mp = u.maxMp;
    if (k.tt !== 'self' && !(k.tt === 'unit' && a.target === u)) u.dir = Math.atan2(a.dx, a.dz);
    if (!getBuff(u, 'hide') || i === 2) { /* stealth survives its own cast */ } else if (k.tt !== 'self') this.reveal(u, 0.6);
    this.emit('cast', { id: u.id, slot: i, x: a.x, z: a.z, dx: a.dx, dz: a.dz, t: k.cast });
    u.hero.passive.onCast?.(this, u);
    if (k.cast > 0.01) u.cast = { until: this.time + k.cast, k, a, lv }; else k.cast_(this, u, a, lv);
    return true;
  }
  trySpell(u, i, c) {
    const key = u.spells[i], d = SPELLS[key]; if (!d || !u.alive || u.spellCd[i] > this.time || (u.f.stun && key !== 'purify')) return false;
    const L = (r) => this.enemiesIn(u, u.x, u.z, r);
    if (key === 'flash') { const a = this.aim(u, { tt: 'dir' }, c); this.emit('fx', { k: 'flash', x: u.x, z: u.z }); this.blink(u, a.dx, a.dz, d.range); this.emit('fx', { k: 'flash', x: u.x, z: u.z }); u.dir = Math.atan2(a.dx, a.dz); }
    if (key === 'heal') for (const t of this.alliesIn(u, u.x, u.z, d.range)) if (t.kind === 'hero') { heal(this, u, t, t.maxHp * 0.15); addBuff(this, t, { id: 'healms', dur: 2, mods: { msPct: 0.15 } }, u); }
    if (key === 'haste') addBuff(this, u, { id: 'haste', dur: 8, mods: { msPct: 0.3 }, vis: 'haste' }, u);
    if (key === 'execute') { const t = L(d.range).filter((e) => e.kind === 'hero' && this.canSee(u.team, e)).sort((a, b) => a.hp - b.hp)[0]; if (!t) return false; this.emit('fx', { k: 'execute', x: t.x, z: t.z }); damage(this, u, t, (t.maxHp - t.hp) * 0.16 + 30, 'true', { name: '斩杀' }); }
    if (key === 'stun') { const e = L(d.range); this.emit('fx', { k: 'nova', x: u.x, z: u.z, r: d.range, c: 'yueying' }); for (const t of e) { stun(this, t, 0.9, u); slow(this, t, 0.3, 2, u); } }
    if (key === 'purify') { this.cleanse(u); addBuff(this, u, { id: 'pure', dur: 1.5, flag: 'unstop', vis: 'pure' }, u); }
    if (key === 'smite') { const t = L(d.range).filter((e) => e.kind !== 'hero').sort((a, b) => (b.epic ? 1e6 : b.kind === 'monster' ? 1e5 : 0) + b.hp - (a.epic ? 1e6 : a.kind === 'monster' ? 1e5 : 0) - a.hp)[0]; if (!t) return false; this.emit('fx', { k: 'smite', x: t.x, z: t.z }); damage(this, u, t, 900 + 110 * u.level, 'true', { name: '惩击' }); heal(this, u, u, u.maxHp * 0.08); }
    u.spellCd[i] = this.time + (u.infinite ? 1 : d.cd); this.emit('spell', { id: u.id, key }); this.cancelRecall(u); return true;
  }
  cleanse(u) { u.buffs = u.buffs.filter((b) => !b.cc); u.air = null; recalc(u); }
  refundCd(u, i, pct) { const left = u.cds[i] - this.time; if (left > 0) u.cds[i] = this.time + left * (1 - pct); }
  resetAttack(u) { u.atkReady = this.time; u.wind = null; }
  blink(u, dx, dz, dist) {
    for (let d = dist; d > 0.4; d -= 0.4) { const x = u.x + dx * d, z = u.z + dz * d; if (Nav.isWalkable(x, z)) { u.x = x; u.z = z; break; } }
    u.px = u.x; u.pz = u.z; this.fixPos(u); u.path = null; this.emit('blink', { id: u.id });
  }
  dash(u, o) { if (!o.forced && (u.f.root || u.f.stun)) return; u.motion = { gone: 0, hit: new Set(), ...o }; if (!o.forced) { u.dir = Math.atan2(o.dx, o.dz); this.emit('dash', { id: u.id, vis: o.vis, t: o.dist / o.speed, leap: o.leap || 0 }); } }
  proj(src, o) {
    const l = Math.hypot(o.dx, o.dz) || 1; const p = { id: this.nextId++, src, team: src.team, x: o.x ?? src.x, z: o.z ?? src.z, gone: 0, hit: new Set(), w: 0.6, ...o, dx: o.dx / l, dz: o.dz / l, alive: true }; if (o.x === undefined) { p.x = src.x; p.z = src.z; } p.px = p.x; p.pz = p.z;
    this.projs.push(p); this.emit('proj', { id: p.id }); this.reveal(src, 0.8); return p;
  }
  homing(src, t, o) { const p = { id: this.nextId++, src, team: src.team, x: src.x, z: src.z, px: src.x, pz: src.z, target: t, gone: 0, w: 0.3, alive: true, dx: 0, dz: 1, total: Math.hypot(t.x - src.x, t.z - src.z), ...o }; this.projs.push(p); this.emit('proj', { id: p.id }); return p; }
  area(src, o) {
    const f = o.follow === true ? src : o.follow || null, a = { id: this.nextId++, src, team: src.team, x: f ? f.x : o.x, z: f ? f.z : o.z, at: this.time + (o.delay || 0), dur: 0, every: 0.5, ...o, follow: f, seen: new Set(), next: this.time + (o.delay || 0), alive: true };
    a.until = a.at + a.dur; this.areas.push(a); this.emit('area', { id: a.id, x: a.x, z: a.z, r: a.r, delay: o.delay || 0, dur: a.dur, vis: a.vis, team: a.team, follow: f?.id, warn: !o.quietWarn && !o.ally, c: o.c, src: src.id }); return a;
  }
  /* ------------ economy ------------ */
  gold(h, v) { v *= this.mode.gold; h.goldNow += v; h.st.gold += v; this.teams[h.team].gold += v; }
  xp(h, v) { if (h.level >= 15 || h.dummy) return; const gap = Math.max(0, this.avgLv - h.level); h.xpNow += v * this.mode.xp * (1 + Math.min(0.5, gap * 0.14)); while (h.level < 15 && h.xpNow >= XP[h.level - 1]) { h.xpNow -= XP[h.level - 1]; this.levelUp(h); } if (h.level >= 15) h.xpNow = 0; }
  levelUp(h, silent) { if (h.level >= 15) return; h.level++; h.points++; recalc(h); if (h.autoSkill || (h.human && h.brain)) this.autoLearn(h); if (!silent) this.emit('level', { id: h.id, lv: h.level }); }
  canLearn(h, i) { const lv = h.skills[i]; if (h.points <= 0 || lv >= maxSkillLevel(i)) return false; return i === 3 ? h.level >= [4, 8, 12][lv] : h.level >= lv * 2 + 1 || lv === 0; }
  learn(h, i) { if (!this.canLearn(h, i)) return false; h.skills[i]++; h.points--; this.emit('learn', { id: h.id, slot: i }); return true; }
  autoLearn(h) { const o = h.hero.order; for (let g = 0; g < 4 && h.points; g++) { if (this.learn(h, 3)) continue; const fresh = o.find((i) => h.skills[i] === 0 && h.level <= 3); if (fresh !== undefined && this.learn(h, fresh)) continue; for (const i of o) if (this.learn(h, i)) break; } }
  buy(h, id) {
    if (!ITEMS[id]) return false; const inv = [...h.items], q = quote(id, inv); if (q.cost > h.goldNow) return false;
    if (id !== 'jade' && ITEMS[id].cat === 'ms' && inv.some((v, i) => v && ITEMS[v].cat === 'ms' && !q.uses.includes(i))) return false; if (ITEMS[id].tier === 3 && inv.includes(id)) return false;
    for (const i of q.uses) inv[i] = null; const slot = inv.indexOf(null); if (slot < 0) return false; inv[slot] = id; h.items = inv; h.goldNow -= q.cost; recalc(h); this.emit('buy', { id: h.id, item: id }); return true;
  }
  sell(h, slot) { const id = h.items[slot]; if (!id) return false; h.items[slot] = null; h.goldNow += Math.round(ITEMS[id].cost * 0.6); recalc(h); this.emit('sell', { id: h.id, item: id }); return true; }
  startRecall(u) { if (!u.alive || u.recall || u.f.stun || this.time - u.lastHit < 1) return; this.setOrder(u, { type: 'idle' }); u.recall = { until: this.time + 6, start: this.time }; this.emit('recall', { id: u.id, on: true }); }
  cancelRecall(u) { if (u.recall) { u.recall = null; this.emit('recall', { id: u.id, on: false }); } }

  /* ------------ aggression / death ------------ */
  onHeroHarass(src, t) { // defenders retaliate when a hero attacks another hero nearby
    for (const q of this.nearby(t.x, t.z, 11)) {
      if (q.team !== t.team || !q.alive) continue;
      if (q.kind === 'tower' && Math.hypot(src.x - q.x, src.z - q.z) - src.r <= q.range) { if (q.focus !== src) { q.focus = src; q.heat = 0; } }
      else if (q.kind === 'minion' && Math.hypot(src.x - q.x, src.z - q.z) < 6 && this.rng.next() < 0.25) { q.focus = src; q.focusUntil = this.time + 2; }
    }
  }
  kill(u, killer) {
    u.alive = false; u.hp = 0; u.diedAt = this.time; u.motion = u.cast = u.wind = u.recall = null; u.air = null; u.buffs.length = 0; u.f = {}; u.gone = u.kind !== 'hero' || u.dummy;
    let K = killer; if (u.kind === 'hero' && K?.kind !== 'hero') { let bt = -1; for (const [id, t] of u.hitBy) if (this.time - t < 8 && t > bt && this.byId.get(id)?.kind === 'hero') { bt = t; K = this.byId.get(id); } }
    this.emit('death', { id: u.id, by: K?.id ?? -1 });
    if (u.kind === 'monster') { if (K?.kind !== 'hero') K = this.heroes.find((h) => h.id === u.lastHitBy) || null; this.jungle.onKill(u, K); }
    else if (u.kind === 'minion') {
      const d = u.def, team = 1 - u.team, near = this.heroes.filter((h) => h.alive && h.team === team && !h.dummy && Math.hypot(h.x - u.x, h.z - u.z) < this.rules.shareRadius), g = d.gold * (1 + this.time / 1500);
      if (K?.kind === 'hero') { this.gold(K, g); K.st.cs++; this.emit('lasthit', { id: K.id, v: g * this.mode.gold, x: u.x, z: u.z }); } else for (const h of near) this.gold(h, (g * 0.5) / near.length);
      const sup = near.filter((h) => h.pos !== 'support').length; for (const h of near) this.xp(h, (d.xp * (near.length === 1 ? 1 : 1.25 + 0.1 * near.length)) / near.length * (h.pos === 'support' && sup ? 0.85 : 1));
    } else if (u.kind === 'tower') this.towerDown(u, K); else this.heroDown(u, K);
  }
  heroDown(u, K) {
    if (u.dummy) return; const now = this.time, R = this.rules, st = u.st; st.d++;
    const killer = K?.kind === 'hero' ? K : null, ass = [];
    if (killer) for (const h of this.heroes) if (h.team === killer.team && h !== killer) { const hit = u.hitBy.get(h.id), hp = killer.helpers.get(h.id); if ((hit && now - hit < 8) || (hp && now - hp < 6)) ass.push(h); }
    if (killer) {
      const k = killer.st, bounty = R.killGold + u.level * R.killGoldPerLevel + Math.min(5, st.streak) * R.shutdownPerStreak; const g0 = this.teams[killer.team].gold, g1 = this.teams[u.team].gold; const mult = (st.d > 4 && st.k < 2 ? 0.7 : 1) * Math.max(0.82, Math.min(1.7, 1 + ((g1 - g0) / Math.max(4000, g0)) * 1.6)); // trailing teams are paid more for a pick
      k.k++; k.streak++; k.bestStreak = Math.max(k.bestStreak, k.streak); k.multi = now - k.lastKill < 10 ? k.multi + 1 : 1; k.lastKill = now; k.bestMulti = Math.max(k.bestMulti, k.multi); this.teams[killer.team].kills++;
      this.gold(killer, bounty * mult + (this.fb ? 0 : R.firstBlood)); const xp = 120 + u.level * 48, n = ass.length + 1; this.xp(killer, (xp * 1.15) / Math.sqrt(n));
      for (const a of ass) { a.st.a++; this.gold(a, (bounty * mult * R.assistShare) / Math.sqrt(ass.length)); this.xp(a, xp / n ** 0.75); }
      const ace = this.heroes.filter((h) => h.team === u.team && !h.dummy).every((h) => !h.alive);
      this.emit('kill', { id: u.id, by: killer.id, ass: ass.map((a) => a.id), first: !this.fb, multi: k.multi, streak: k.streak, ended: st.streak, ace }); this.fb = true;
      this.kills.push({ t: now, by: killer.id, id: u.id, ass: ass.map((a) => a.id) });
    } else this.emit('kill', { id: u.id, by: -1, ass: [], multi: 0, streak: 0, ended: 0 });
    st.streak = 0; u.hitBy.clear(); u.helpers.clear(); u.deathRecap = u.recent.filter((r) => now - r.t < 12); u.recent = [];
    u.respawnLen = Math.min(R.respawnMax, R.respawnBase + u.level * R.respawnPerLevel + (now / 60) * R.respawnPerMinute) * (this.mode.respawn || 1); u.respawnAt = now + u.respawnLen;
  }
  towerDown(u, K) {
    const team = 1 - u.team; this.emit('tower', { id: u.id, team: u.team, lane: u.lane, tier: u.tier, by: K?.id ?? -1, x: u.x, z: u.z }); Nav.removeSolid(u.map);
    if (u.tier === 4) { this.over = { winner: team, t: this.time, x: u.x, z: u.z }; this.emit('end', { winner: team, x: u.x, z: u.z }); return; }
    this.teams[team].towers++; const g = this.rules.towerGold[u.tier]; for (const h of this.heroes) if (h.team === team) { this.gold(h, g * 0.6); if (Math.hypot(h.x - u.x, h.z - u.z) < 18) { this.gold(h, g); h.st.obj++; } }
    if (K?.kind === 'hero') K.st.towers++; if (u.tier === 3) this.teams[team].superLane[u.lane] = true;
  }
  respawn(h) { const f = FOUNTAINS[h.team]; h.alive = true; h.x = h.px = f.x; h.z = h.pz = f.z; h.buffs = []; h.f = {}; h.motion = h.cast = h.wind = null; h.order = { type: 'idle' }; h.path = null; h.busy = 0; h.lastHit = -99; recalc(h); h.hp = h.maxHp; h.mp = h.maxMp; this.emit('respawn', { id: h.id }); }

  /* ------------ main step ------------ */
  step() {
    if (this.replay) while (this.rp < this.replay.length && this.replay[this.rp][0] <= this.tick) { const [, id, c] = this.replay[this.rp++]; this.command(id, c); }
    const dt = TICK; this.tick++; this.time = this.tick * dt; const now = this.time;
    for (const u of this.units) { u.px = u.x; u.pz = u.z; u.pdir = u.dir; }
    for (const p of this.projs) { p.px = p.x; p.pz = p.z; }
    if (this.later.length) { const due = this.later.filter((l) => l.at <= now); if (due.length) { this.later = this.later.filter((l) => l.at > now); for (const l of due) l.fn(); } }
    this.rehash(); if (this.tick % 30 === 1) { let n = 0, a = 0; for (const h of this.heroes) if (!h.dummy) { n++; a += h.level; } this.avgLv = n ? a / n : 1; }
    if (!this.over) {
      if (now >= this.nextWave && !this.cfg.noMinions) { this.spawnWave(); this.nextWave += this.rules.waveEvery * (this.mode.wave || 1); }
      this.jungle.update(dt);
    }
    if (this.tick % 5 === 0) this.vision.update(this);
    const second = this.tick % 30 === 0;
    if (!this.over) { for (const b of this.brains) b.update(dt); for (const h of this.heroes) h.brain?.update(dt); if (this.tick % 45 === 0) for (const h of this.heroes) if (h.autoBuy && !h.brain && !h.dummy) autoShop(h, (id) => this.buy(h, id)); }
    for (let i = 0; i < this.units.length; i++) this.updateUnit(this.units[i], dt, second);
    this.updateProjs(dt); this.updateAreas();
    if (second) { this.economySecond(); if (this.tick % 450 === 0 || this.tick === 30) this.graph.push({ t: now, g: [this.teams[0].gold, this.teams[1].gold], k: [this.teams[0].kills, this.teams[1].kills] }); }
    this.separate();
    if (this.tick % 15 === 0) for (let i = this.units.length - 1; i >= 0; i--) { const u = this.units[i]; if (!u.alive && u.gone && u.kind !== 'tower') { this.units.splice(i, 1); this.byId.delete(u.id); } }
  }
  economySecond() {
    if (this.over) return; const live = this.time > 10;
    for (const h of this.heroes) { if (live) { this.gold(h, this.rules.goldPerSec + (h.pos === 'support' ? 1.6 : 0)); this.xp(h, this.rules.xpPerSec); } if (h.alive) itemSecond(this, h); }
  }
  updateUnit(u, dt, second) {
    const now = this.time;
    if (!u.alive) { if (u.kind === 'hero' && !u.dummy && !this.over && now >= u.respawnAt) this.respawn(u); return; }
    // buffs
    if (u.buffs.length) { let ch = false; for (let i = u.buffs.length - 1; i >= 0; i--) { const b = u.buffs[i]; if (!b) continue; if (b.tick && now >= b.next) { b.next += b.every; b.tick(this, u, b); if (!u.alive) return; } if (b.until <= now) { const k = u.buffs.indexOf(b); if (k >= 0) u.buffs.splice(k, 1); ch = true; b.onEnd?.(); } } if (ch) u.dirty = true; }
    if (u.dirty) recalc(u);
    const S = u.s;
    if (u.air) { u.air.t += dt; if (u.air.t >= u.air.dur) u.air = null; }
    if (second && u.kind !== 'tower') {
      if (S.hpreg) u.hp = Math.min(u.maxHp, u.hp + S.hpreg / 5); if (u.maxMp) u.mp = Math.min(u.maxMp, u.mp + S.mpreg / 5); if (u.infinite) u.mp = u.maxMp;
      if (u.kind === 'hero') for (const t of [0, 1]) { const f = FOUNTAINS[t]; if (Math.hypot(u.x - f.x, u.z - f.z) < FOUNTAIN_R + 1) { if (t === u.team) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.16); u.mp = Math.min(u.maxMp, u.mp + u.maxMp * 0.2); } else { damage(this, this.teams[t].crystal, u, u.maxHp * 0.25, 'true'); this.emit('fx', { k: 'lightning', x: u.x, z: u.z, r: 1.5 }); if (!u.alive) return; } } }
    }
    if (u.kind === 'tower') { this.updateTower(u, now); return; }
    if (u.motion) { this.updateMotion(u, dt); if (u.motion) { u.moving = false; return; } }
    if (u.f.stun) { u.moving = false; u.spd = 0; return; }
    if (u.cast) { if (now >= u.cast.until) { const c = u.cast; u.cast = null; c.k.cast_(this, u, c.a, c.lv); } else { u.moving = false; return; } }
    if (u.busy > now) { u.moving = false; return; }
    if (u.recall) { u.moving = false; if (now >= u.recall.until) { u.recall = null; const f = FOUNTAINS[u.team]; this.emit('fx', { k: 'recall', x: u.x, z: u.z }); u.x = u.px = f.x; u.z = u.pz = f.z; this.emit('blink', { id: u.id }); this.emit('recall', { id: u.id, on: false }); } return; }
    if (u.kind === 'minion') this.minionThink(u, dt);
    this.updateOrder(u, dt);
  }
  updateMotion(u, dt) {
    const m = u.motion, step = Math.min(m.speed * dt, m.dist - m.gone), ox = u.x, oz = u.z; u.x += m.dx * step; u.z += m.dz * step; m.gone += step; let stop = m.gone >= m.dist - 1e-3;
    if (!m.through) { Nav.resolveWalls(u, 0.5); if (Math.hypot(u.x - ox, u.z - oz) < step * 0.35) stop = true; }
    if (m.onHit) for (const t of this.enemiesIn(u, u.x, u.z, m.r)) if (!m.hit.has(t.id)) { m.hit.add(t.id); if (m.onHit(t) === 'stop') { stop = true; break; } }
    if (!u.alive) return; if (stop) { if (u.motion === m) u.motion = null; this.fixPos(u); m.end?.(); }
  }
  moveStep(u, tx, tz, dt) { // returns true when arrived
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); if (d < 0.12) return true; if (u.f.root) { u.moving = false; return false; }
    u.spd = Math.min(u.s.ms, u.spd + u.s.ms * dt * 9); const s = Math.min(d, u.spd * dt); u.x += (dx / d) * s; u.z += (dz / d) * s; const want = Math.atan2(dx, dz); let a = want - u.dir; a = Math.atan2(Math.sin(a), Math.cos(a)); u.dir += a * Math.min(1, dt * 16); u.moving = true;
    Nav.resolveWalls(u, Math.min(0.5, u.r * 0.6)); return d <= s + 0.05;
  }
  travel(u, x, z, dt) {
    if (!u.path) { u.path = Nav.findPath(u.x, u.z, x, z); u.stuck = 0; }
    const p = u.path[0]; if (!p) return true; const bx = u.x, bz = u.z; if (this.moveStep(u, p.x, p.z, dt)) u.path.shift();
    if (u.moving && Math.hypot(u.x - bx, u.z - bz) < u.s.ms * dt * 0.25) { if (++u.stuck > 12) { u.path = null; u.stuck = 0; if (u.path?.length === 0) return true; } } else u.stuck = 0;
    return !!u.path && u.path.length === 0;
  }
  inRange(u, t, extra = 0) { return Math.hypot(t.x - u.x, t.z - u.z) - t.r <= u.range + (u.s.range || 0) + extra; }
  updateOrder(u, dt) {
    const o = u.order, now = this.time; u.moving = false;
    if (u.wind) { if (!u.wind.target.alive) u.wind = null; else { u.dir = Math.atan2(u.wind.target.x - u.x, u.wind.target.z - u.z); if (now >= u.wind.at) { const t = u.wind.target; u.wind = null; this.releaseAttack(u, t); if (o.once) u.order = o.back || { type: 'idle' }; } return; } }
    switch (o.type) {
      case 'move': if (this.travel(u, o.x, o.z, dt)) u.order = { type: 'idle' }; break;
      case 'dir': { const x = u.x + o.dx * 2, z = u.z + o.dz * 2; this.moveStep(u, x, z, dt); break; }
      case 'amove': { if ((u.scanT || 0) < now) { u.scanT = now + 0.25; o.target = this.acquire(u, u.s.range + u.range + 2.5); } if (o.target?.alive && this.canSee(u.team, o.target)) this.chase(u, o.target, dt); else if (this.travel(u, o.x, o.z, dt)) u.order = { type: 'idle' }; break; }
      case 'attack': if (!o.target.alive || o.target.f.untarget || (u.team !== NEUTRAL && !this.canSee(u.team, o.target))) u.order = o.back || { type: 'idle' }; else this.chase(u, o.target, dt); break;
      case 'castTo': if (!o.target.alive || !this.canSee(u.team, o.target)) u.order = { type: 'idle' }; else if (Math.hypot(o.target.x - u.x, o.target.z - u.z) - o.target.r <= u.hero.skills[o.slot].range) { u.order = { type: 'idle' }; this.tryCast(u, o.slot, { id: o.target.id }); } else this.follow(u, o.target, dt); break;
      case 'idle': if (u.human && !u.brain && u.kind === 'hero' && !u.dummy && !u.f.stealth && !u.recall && this.cfg.autoAttack !== false && (u.scanT || 0) < now) { u.scanT = now + 0.3; const t = this.acquire(u, u.range + u.s.range); if (t && t.kind !== 'tower' && (t.kind !== 'monster' || t.aggro)) this.setOrder(u, { type: 'attack', target: t, auto: true }); } break;
    }
    if (!u.moving) u.spd *= 0.5;
  }
  acquire(u, r) { let b = null, bd = 1e9; for (const t of this.nearby(u.x, u.z, r + 2)) { if (!t.alive || !this.hostile(u, t) || t.f.untarget || !this.canSee(u.team, t) || (t.kind === 'tower' && !this.towerVulnerable(t)) || (t.kind === 'monster' && !t.aggro)) continue; const d = Math.hypot(t.x - u.x, t.z - u.z) - t.r; if (d <= r && d + (t.kind === 'hero' ? -2 : 0) < bd) { bd = d; b = t; } } return b; }
  follow(u, t, dt) {
    if (!u.path || (u.repath || 0) < this.time) { u.repath = this.time + (u.kind === 'minion' ? 0.6 : 0.3); if (Nav.lineClear(u.x, u.z, t.x, t.z)) u.path = [{ x: t.x, z: t.z }]; else u.path = Nav.findPath(u.x, u.z, t.x, t.z); }
    this.travel(u, t.x, t.z, dt);
  }
  chase(u, t, dt) {
    if (this.inRange(u, t)) { u.path = null; if (this.time >= u.atkReady) this.startAttack(u, t); else { const want = Math.atan2(t.x - u.x, t.z - u.z); let a = want - u.dir; a = Math.atan2(Math.sin(a), Math.cos(a)); u.dir += a * Math.min(1, dt * 14); } }
    else if (u.order.auto) u.order = { type: 'idle' }; else if (u.kind === 'monster' && u.epic) u.dir = Math.atan2(t.x - u.x, t.z - u.z); else this.follow(u, t, dt);
  }
  startAttack(u, t) {
    const iv = 1 / u.s.asTotal, w = iv * (u.kind === 'hero' ? 0.26 : 0.36); u.atkReady = this.time + iv; u.wind = { target: t, at: this.time + w }; u.dir = Math.atan2(t.x - u.x, t.z - u.z); u.atkN = (u.atkN || 0) + 1;
    this.emit('atk', { id: u.id, t: t.id, iv, w, n: u.atkN });
  }
  releaseAttack(u, t) {
    if (!t.alive) return; const S = u.s, atk = { bonus: 0, crit: this.rng.next() < S.crit, vis: null }; if (u.kind === 'hero') { u.hero.passive.onAttack?.(this, u, t, atk); u.hero.onAttack?.(this, u, t, atk); if (u.f.stealth || getBuff(u, 'hide')) this.reveal(u, 1); if (!t.alive) return; }
    let d = S.ad + atk.bonus; if (u.hero?.atkMagic) d += S.ap * u.hero.atkMagic; if (atk.crit) d *= S.critDmg || 2; if (u.kind === 'minion' && u.type === 'siege' && t.kind === 'tower') d *= 1.8; if (u.kind === 'minion' && t.kind === 'minion') d *= 1.1;
    const sb = u.kind === 'hero' && getBuff(u, 'spellblade'); if (sb) { removeBuff(u, 'spellblade'); d += S.ad * 0.6; }
    const hit = () => {
      if (!t.alive) return; damage(this, u, t, d, 'phys', { basic: true, crit: atk.crit });
      if (u.kind === 'hero' && t.alive) { u.hero.passive.onAttackHit?.(this, u, t); if (getBuff(u, 'emberBuff') && t.kind !== 'tower') { slow(this, t, 0.15, 1.2, u, 'emberslow'); addBuff(this, t, { id: 'emberburn', dur: 2, every: 1, vis: 'burning', tick: (s, q) => damage(s, u, q, 25 + 7 * u.level, 'magic', { noProc: true, name: '赤焰' }) }, u); } }
      if (u.heat !== undefined) u.heat = Math.min(4, u.heat + 1);
    };
    const style = u.hero ? (!u.hero.melee && (atk.vis || u.hero.proj)) : u.kind === 'minion' ? u.def.proj && (u.type === 'siege' ? 'cannon' : 'minionbolt') : u.def?.proj;
    if (style) this.homing(u, t, { vis: style, speed: u.kind === 'hero' ? 27 : 17, crit: atk.crit, onHit: hit }); else { this.emit('melee', { id: u.id, t: t.id, crit: atk.crit, vis: atk.vis }); hit(); }
  }
  updateTower(u, now) {
    if (this.over || now < u.atkReady) { if (u.focus && (!u.focus.alive || !this.inRange(u, u.focus))) { u.focus = null; u.heat = 0; } return; }
    const ok = (t) => t && t.alive && !t.f.untarget && this.inRange(u, t) && t.vis[u.team];
    if (!ok(u.focus) || (u.focus.kind === 'hero' && !u.focus.team === u.team)) { const o = u.focus; u.focus = null; let b = -1e9; for (const t of this.nearby(u.x, u.z, u.range + 2)) if (this.hostile(u, t) && t.kind !== 'monster' && ok(t)) { const s = (t.kind === 'minion' ? 50 + (t.type === 'siege' || t.type === 'super' ? 8 : 0) : 0) - Math.hypot(t.x - u.x, t.z - u.z); if (s > b) { b = s; u.focus = t; } } if (u.focus !== o) u.heat = 0; }
    if (!u.focus) { u.atkReady = now + 0.15; return; } const t = u.focus; u.atkReady = now + 1 / u.baseAs; this.emit('atk', { id: u.id, t: t.id });
    const d = u.s.ad * (1 + this.time / 2400) * (t.kind === 'hero' ? 1 + 0.35 * u.heat : t.type === 'siege' ? 0.75 : 1.15);
    this.homing(u, t, { vis: 'towershot', speed: 20, onHit: () => { if (t.alive) { damage(this, u, t, d, 'phys', { basic: true, name: '防御塔' }); if (t.kind === 'hero') u.heat = Math.min(4, u.heat + 1); } } });
  }
  minionThink(u, dt) {
    u.think -= dt; if (u.think > 0) return; u.think = 0.28; const now = this.time; let t = u.order.type === 'attack' ? u.order.target : null;
    if (u.focus && u.focusUntil > now && u.focus.alive && this.canSee(u.team, u.focus)) t = u.focus;
    const keep = t && t.alive && !t.f.untarget && this.canSee(u.team, t) && Math.hypot(t.x - u.x, t.z - u.z) < 9 && (t.kind !== 'hero' || u.focusUntil > now);
    if (!keep) {
      t = null; let b = -1e9;
      for (const q of this.nearby(u.x, u.z, 8.5)) { if (!q.alive || q.team === u.team || q.kind === 'monster' || q.f.untarget || !this.canSee(u.team, q) || (q.kind === 'tower' && !this.towerVulnerable(q))) continue; const d = Math.hypot(q.x - u.x, q.z - u.z) - q.r; if (d > Math.max(7, u.range + 0.5)) continue; const s = (q.kind === 'minion' ? 10 : q.kind === 'tower' ? 8 : 1) - d; if (s > b) { b = s; t = q; } }
    }
    if (t) { if (u.order.type !== 'attack' || u.order.target !== t) { const w = u.wind; this.setOrder(u, { type: 'attack', target: t }); if (w && w.target === t) u.wind = w; } return; }
    const L = LANE_LEN[u.lane].total, s = laneProgress(u.lane, u.x, u.z), p = lanePoint(u.lane, s + (u.team ? -5 : 5)), q = lanePoint(u.lane, s + (u.team ? -6 : 6)); const ex = this.teams[1 - u.team].crystal, end = u.team ? s < 10 : s > L - 10;
    if (end) { this.setOrder(u, ex.alive ? { type: 'attack', target: ex } : { type: 'idle' }); return; }
    const l = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = (q.x - p.x) / l, nz = (q.z - p.z) / l; const pt = Nav.clampWalkable(p.x - nz * u.side, p.z + nx * u.side); u.order = { type: 'move', x: pt.x, z: pt.z }; u.path = [pt];
  }
  updateProjs(dt) {
    for (const p of this.projs) {
      if (p.target) {
        const t = p.target; if (!t.alive && !p.tx) { p.tx = t.x; p.tz = t.z; } const x = p.tx ?? t.x, z = p.tz ?? t.z, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), s = p.speed * dt; p.dx = dx / (d || 1); p.dz = dz / (d || 1);
        if (d <= s + 0.2) { p.alive = false; p.x = x; p.z = z; if (t.alive) p.onHit?.(t, p); this.emit('phit', { id: p.id, x, z, vis: p.vis, hit: true, t: t.id }); } else { p.x += p.dx * s; p.z += p.dz * s; p.gone += s; } continue;
      }
      if (p.returnTo) { const u = p.returnTo, d = Math.hypot(u.x - p.x, u.z - p.z) || 1; p.dx = (u.x - p.x) / d; p.dz = (u.z - p.z) / d; if (d < 1.2 || !u.alive) { p.alive = false; this.emit('phit', { id: p.id, x: p.x, z: p.z, vis: p.vis }); continue; } }
      const s = Math.min(p.speed * dt, p.range - p.gone); p.x += p.dx * s; p.z += p.dz * s; p.gone += s; p.onMove?.(p);
      for (const t of this.enemiesIn(p.src, p.x, p.z, p.w)) {
        if (p.hit.has(t.id) || (p.heroOnly && t.kind !== 'hero')) continue; p.hit.add(t.id); p.onHit?.(t, p); if (p.reveal && t.kind === 'hero') this.reveal(t, 2); this.emit('phit', { id: p.id, x: t.x, z: t.z, vis: p.vis, hit: true, t: t.id, keep: p.pierce }); if (!p.pierce) { p.alive = false; break; }
      }
      if (p.alive && p.gone >= p.range - 1e-3) { p.alive = false; this.emit('phit', { id: p.id, x: p.x, z: p.z, vis: p.vis }); p.onEnd?.(p); }
    }
    if (this.projs.some((p) => !p.alive)) this.projs = this.projs.filter((p) => p.alive);
  }
  updateAreas() {
    const now = this.time;
    for (const a of this.areas) {
      if (a.follow) { if (!a.follow.alive) { a.alive = false; this.emit('areaend', { id: a.id }); continue; } a.x = a.follow.x; a.z = a.follow.z; }
      if (now < a.next || now < a.at) continue;
      const L = !a.onHit && !a.first ? [] : a.ally ? this.alliesIn(a.src, a.x, a.z, a.r) : this.enemiesIn(a.src, a.x, a.z, a.r);
      if (!a.fired || a.onHit) { a.fired = true; this.emit('areahit', { id: a.id, x: a.x, z: a.z, r: a.r, vis: a.vis, n: L.length }); }
      for (const t of L) { if (a.first && !a.seen.has(t.id)) { a.seen.add(t.id); a.first(t); } a.onHit?.(t); }
      a.next += a.every; if (a.next >= a.until - 1e-3) { if (now >= a.until - 1e-3 || !a.dur) { a.alive = false; this.emit('areaend', { id: a.id }); a.end?.(a); } else a.next = a.until; if (a.dur && a.alive) { a.onHitBak = a.onHit; a.onHit = null; a.first = null; } }
    }
    if (this.areas.some((a) => !a.alive)) this.areas = this.areas.filter((a) => a.alive);
  }
  separate() {
    for (const c of this.hash) for (let i = 0; i < c.length; i++) { const a = c[i]; if (!a.alive || a.kind === 'tower' || a.motion) continue;
      for (let j = i + 1; j < c.length; j++) { const b = c[j]; if (!b.alive || b.kind === 'tower' || b.motion) continue; if ((a.kind === 'hero') !== (b.kind === 'hero') && a.team === b.team) continue; const dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * 0.82, d = dx * dx + dz * dz; if (d < m * m) { const l = Math.sqrt(d) || 0.01, k = ((m - l) / l) * 0.22, wa = a.epic ? 0 : b.epic ? 2 : 1, wb = b.epic ? 0 : a.epic ? 2 : 1; a.x -= dx * k * wa; a.z -= dz * k * wa; b.x += dx * k * wb; b.z += dz * k * wb; } } }
    for (const u of this.units) if (u.alive && u.kind !== 'tower' && !u.epic && !u.motion) Nav.resolveWalls(u, Math.min(0.5, u.r * 0.6));
  }

  /* ------------ results ------------ */
  ratings() {
    const dur = Math.max(60, this.time), out = this.heroes.filter((h) => !h.dummy).map((h) => {
      const T = this.heroes.filter((q) => q.team === h.team && !q.dummy), s = h.st, sum = (k) => Math.max(1, T.reduce((a, q) => a + q.st[k], 0)), kills = Math.max(1, this.teams[h.team].kills), part = (s.k + s.a) / kills;
      let r = 3.2 + Math.min(3.2, ((s.k * 1.1 + s.a * 0.65) / Math.max(1, s.d)) * 0.62) + part * 2.1 + (s.heroDmg / sum('heroDmg')) * 3.6 + (s.taken / sum('taken')) * 1.9 + (s.towerDmg / sum('towerDmg')) * 1.4 + (s.heal / sum('heal')) * 1 + (s.cc / sum('cc')) * 1.1 - Math.min(1.8, s.d * 0.16) + (this.over?.winner === h.team ? 1 : 0);
      return { id: h.id, score: Math.max(1.5, Math.min(16, r)), part, gpm: s.gold / (dur / 60) };
    });
    const win = this.over?.winner ?? 0, best = (t) => out.filter((o) => this.byId.get(o.id).team === t).sort((a, b) => b.score - a.score)[0];
    const m = best(win), sv = best(1 - win); if (m) m.mvp = true; if (sv) sv.svp = true; return out;
  }
}
