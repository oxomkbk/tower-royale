import {Silkstep} from './silkstep.js';
import {CanyonMotion} from './canyon-motion.js';
import {fracture} from './fracture.js';
/** Bridges simulation units to models: interpolation, animation state, status visuals, deaths. */
import * as T from 'three';
import { HeroModel } from './hero.js';
import { Animator } from './anim.js';
import { Swarm, creature, CREATURES } from './creatures.js';
import { unitY, shared } from './terrain.js';
import { P } from './vfx.js';
import { Marks } from './marks.js';
import { signature, accent, SEAL } from './vfxkit.js';
import { MONSTERS } from '../data/monsters.js';
const HS = 1.73, angLerp = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const mt = new T.Matrix4(), q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), pv = new T.Vector3(), sv = new T.Vector3();

export class UnitsView {
  constructor(scene, vfx, world) { this.scene = scene; this.vfx = vfx; this.world = world; this.heroes = vfx.heroes = new Map(); vfx.heroOf = (id, x, z) => { let b = null, d = 1e9; for (const h of this.heroes.values()) if (h.u.hero.id === id && h.x !== undefined) { const q = Math.hypot(h.x - x, h.z - z); if (q < d) { d = q; b = h; } } return d < 14 ? b : null; }; this.mobs = new Map(); this.swarms = {}; this.detail = 1; this.marks = new Marks(scene); this.strides=new Silkstep(scene); }
  swarm(k) { if (this.swarms[k]) return this.swarms[k]; const c = creature(k); return (this.swarms[k] = Object.assign(new Swarm(this.scene, c.parts, c.anim, /melee|ranged/.test(k) ? 80 : k === 'dragon' || k === 'overlord' ? 1 : 24, c.glow), { scale: c.scale })); }
  async warm(sim, step) { const ks = ['melee0', 'ranged0', 'siege0', 'super0', 'melee1', 'ranged1', 'siege1', 'super1', ...new Set(Object.values(MONSTERS).map((m) => m.model))]; for (const k of ks) if (CREATURES[k]) { this.swarm(k); await step?.(); } for (const h of sim.heroes) { this.addHero(h); await step?.(); } }
  addHero(u) { if (this.heroes.has(u.id)) return this.heroes.get(u.id); const m = new HeroModel(u.hero.id, u.skin || 0, { shadow: this.charShadow !== false }), e = { u, m, an: new Animator(m), dir: u.dir, y: 0, vx: 0, vz: 0, flash: 0, op: 1, dead: 0, bub: null, st: {}, trail: 0, run: 0, seed: Math.random() * 9 }; m.body.scale.multiplyScalar(HS * (u.dummy ? 0.9 : 1)); e.duel=new CanyonMotion(e); this.scene.add(m.group); this.heroes.set(u.id, e); return e; }
  shield(e, c) { if (!e.bub) { e.bub = this.vfx.model(this.vfx.G.sph, 'shield', c, '#ffffff', { k: 1.4, k2: 2.2 }); e.bub.scale.set(1.67, 1.99, 1.67); e.bub.position.y = 1.65; e.m.group.add(e.bub); } return e.bub; }
  ice(e) { if (!e.ice) { const g = new T.Group(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28, m = new T.Mesh(this.vfx.G.spike, this.vfx.M.ice); m.position.set(Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55); m.rotation.set(Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22); m.scale.set(0.75, 0.9 + (i % 3) * 0.35, 0.75); g.add(m); } e.m.group.add(g); e.ice = g; } return e.ice; }
  stars(e) { if (!e.stun) { const g = new T.Group(); for (let i = 0; i < 4; i++) { const m = this.vfx.model(this.vfx.G.star, 'solid', '#ffe27a', '#fff', { s: 0.3, k: 2 }); m.position.set(Math.cos(i * 1.57) * 0.55, 0, Math.sin(i * 1.57) * 0.55); g.add(m); } g.position.y = 3.5; e.m.group.add(g); e.stun = g; } return e.stun; }
  aura(e, k, col, col2, kind = 'rune', r = 1.5) { const a = (e.aur ??= {}); if (!a[k]) { const d = this.vfx.disc(kind === 'rune' ? 'seal' : kind, e.u.x, e.u.z, r, { seal: SEAL[e.u.hero.id], c: col, c2: col2, dur: 1e9, k: 1.2, k2: 1.8, a: 0.75, follow: () => ({ x: e.x, z: e.z, gy: unitY(e.x, e.z) }), upd: (u) => { u.p.value = 0.5; } }); a[k] = d; } a[k].on = this.frame; return a[k]; }

  // Only the presentation layer lingers on contact. Never delay combat, inputs, or movement.
  contact(e,u,src){
    const h=this.heroes.get(u.id), caster=this.heroes.get(src.id), v=this.vfx;
    if(!caster||!h||u===src||!(e.v>0))return;
    const finishing=caster.duel.finisher(e,u,this.simTime);
    if(!finishing&&e.v<Math.max(5,u.maxHp*.009))return;
    const r=e.v/u.maxHp, heavy=e.crit||r>.062, now=v.time;
    const solid=finishing||heavy||(e.basic&&src.hero.melee&&
      (caster.duel.stroke==='smash'||caster.duel.stroke==='slash3'));
    const power=finishing?1.35:Math.min(1.3,(e.basic?.52:.75)+Math.min(.48,r*3)+(solid?.24:0));
    if(!finishing&&now<(h.nextContact??-1)&&power<=h.lastImpact+.21)return;
    h.nextContact=now+.16;h.lastImpact=power;
    const dx=u.x-src.x,dz=u.z-src.z,L=Math.hypot(dx,dz);
    const x=L>.01?dx/L:Math.sin(src.dir), z=L>.01?dz/L:Math.cos(src.dir);
    const c=v.colors(src)[0],y=unitY(u.x,u.z);
    if(finishing){
      v.wakes.finish(v,src,u.x,y+.44,u.z,Math.atan2(x,z));
      if(!v.resonance.calm){
        const water=y<-.23;
        if(water)v.onSplash?.(u.x,u.z,3.2);
        v.burst(u.x,y+.2,u.z,{type:water?P.drop:P.shard,n:14,c,c2:'#ffebbe',
          vx:x*3.3,vz:z*3.3,vy:3.8,sp:5.6,g:-16,life:.44,s:.28,drag:1.4});
      }
    }else v.resonance.emit(v,u.x,y,u.z,x,z,power,c,SEAL[src.hero.id]);
    // The overhead camera sees the axial fan at a steep angle. Tip the
    // leading seam upwards and keep a single contact for an area cleave.
    if(solid&&v.flash&&!v.resonance.calm&&now>=(caster.nextFracture??0)&&v.live.length<52){
      caster.nextFracture=now+.16;
      const hit=fracture(v,src.hero.id,u.x-.43*x,y+1.28,u.z-.43*z,
        Math.atan2(x,z),1.19*power,0,e.crit?.63:-.27,c);
      hit.m.rotation.x=.52;
    }
    if(solid&&now>=(caster.nextLight??0)&&!v.resonance.calm){
      caster.nextLight=now+.16;
      v.light(u.x-x*.7,y+2.2,u.z-z*.7,c,32*power,.24);
    }
    h.duel.receive(x,z,power,solid);
    if(!v.resonance.calm&&L<4&&src.alive)caster.duel.connect(solid,this.simTime);
    // Preserve the original camera threshold independently of pose weight.
    return {x,z,power,heavy,y};
  }

  /* ---- events ---- */
  event(e, sim, see) {
    this.simTime=this.vfx.simTime=sim.time;
    const u = sim.byId.get(e.id) || this.mobs.get(e.id)?.u, h = this.heroes.get(e.id), v = this.vfx;
    switch (e.e) {
      case 'melee': h?.duel.release(sim.time);break;
      case 'areahit': {
        const src=v.areas.get(e.id)?.src,duel=src&&this.heroes.get(src.id)?.duel;
        if(duel){duel.area=e.vis;duel.areaAt=sim.time;}
        break;
      }
      case 'spawn': if (u?.dummy) this.addHero(u); break;
      case 'atk': if (h) h.duel.attack(e,sim.time); else if (u && u.kind !== 'tower') { const m = this.mob(u); m.play(u.kind === 'minion' && u.type === 'ranged' ? 'cast' : u.type === 'melee' && Math.random() < 0.5 ? 'atk2' : 'atk', Math.min(0.9, (e.iv || 0.9) * 0.9)); } if (u?.kind === 'tower') this.world.pulseTower(u.id); if (u?.kind === 'tower' && see(u)) v.burst(u.x, unitY(u.x, u.z) + 5.8, u.z, { n: 6, c: u.team ? '#ff7a3a' : '#3ac8ff', s: 0.6, sp: 3, life: 0.3 }); break;
      case 'cast': if (h) { const k = u.hero.skills[e.slot], long = k.anim === 'ultloop' ? 1.6 : ['ult', 'shootult'].includes(k.anim) ? Math.max(0.9, (e.t || 0) + 0.45) : k.anim === 'spin' ? 0.65 : k.anim === 'block' ? 0.6 : Math.max(0.5, (e.t || 0) * 1.9 + 0.2); h.duel.cast(e,sim.time,k.anim,long); h.pow = e.slot === 3 ? 1.4 : 0.7; if (see(u)) { const y = unitY(u.x, u.z); if (h.x === undefined) { h.x = u.x; h.z = u.z; } if(e.slot===3){
            const color=v.colors(u)[0];
            v.wakes.ultimate(v,u,y,e);
            v.resonance.emit(v,u.x,y,u.z,Math.sin(u.dir),Math.cos(u.dir),1.04,color,SEAL[u.hero.id],true);
          }
          (e.slot === 3 ? signature : accent)(v, u.hero.id, h, e, y); } } break;
      case 'spell': if (h && !see(u)) break; if (h) { const C = { heal: ['#7dffb0', '#fff'], haste: ['#8fd8ff', '#fff'], purify: ['#fff6c9', '#fff'], flash: ['#ffe27a', '#fff'], smite: ['#ffb15c', '#fff'], stun: ['#c9a3ff', '#fff'], execute: ['#ff7a6b', '#fff'] }[e.key || e.spell || e.k] || ['#fff', '#fff']; v.ring(u.x, u.z, 2.4, ...C); v.burst(u.x, unitY(u.x, u.z) + 0.3, u.z, { n: 18, c: C[0], c2: C[1], s: 0.4, sp: 1.5, vy: 4, life: 0.8, r: 1 }); } break;
      case 'anim': if (u?.def && !h) this.mob(u).play({ smash: 'slam', spin: 'spin', breath: 'breath', slam: 'slam', roar: 'roar' }[e.a] || 'atk', e.t); break;
      case 'dash': if (h) {
        h.trail = e.t + 0.12;
        h.leap = e.leap ? { t: 0, d: e.t, h: e.leap === true ? 3 : Math.max(2.5, e.leap) } : null;
        h.dv = e.vis;
        if (e.vis === 'rockdash') h.an.play('charge', e.t + 0.2);
        if (see(u)) v.wakes.dash(v,h,unitY(u.x,u.z),e.t);
      } break;
      case 'dmg': if (h && e.v > 0) { h.flash = Math.max(h.flash,e.crit?.81:Math.min(.54,.19+e.v/u.maxHp*2.5)); if (!h.hitT || this.t - h.hitT > 1.1) if (e.v > u.maxHp * 0.07 && h.an.mv < 0.3 && !h.an.over.length) { h.hitT = this.t; h.an.play('hit', 0.35); } } else if (u) { const m = this.mobs.get(e.id); if (m) m.flash = 0.6; } break;
      case 'cc': if(h&&u.f.stun)h.duel.cancel(); if (h && /击飞|knock/.test(e.cc || '')) h.an.play('knock', 0.7); break;
      case 'death': if (h) { h.an.death(); h.dead = 0.001; if (see(u)) v.death(u); } else if (u && u.kind !== 'tower') { const m = this.mob(u); m.die = 0.001; m.play('death', 1.2, true); if (see(u)) v.death(u); } break;
      case 'respawn': case 'revive': if (h) { h.duel.reset(); h.an.clear(); h.dead = 0; h.m.u.dis.value = 0; h.spawnFx = 1; const [c, c2] = v.colors(u); if (see(u)) { v.pillar(u.x, u.z, 1.4, 8, c, c2); v.ring(u.x, u.z, 3, c, c2); } } break;
      case 'level': if (h && see(u) && u.level > 1) { v.pillar(u.x, u.z, 1, 6, '#ffd35a', '#fff8d0', { dur: 0.9 }); v.ring(u.x, u.z, 2, '#ffd35a', '#fff'); } break;
      case 'blink': if (h) { h.snap = true; } break; case 'end': for (const x of this.heroes.values()) if (x.u.alive) { if (x.u.team === e.winner) x.an.one('Dance_Loop', 0.4, true, 0.8); } break;
    }
  }
  mob(u) { let m = this.mobs.get(u.id); if (!m) { const self = this; m = { u, s: { clip: 'idle', t: Math.random() * 2, prev: null, pt: 0, fade: 0 }, k: u.kind === 'minion' ? u.type + u.team : u.def.model, dir: u.dir, act: 0, rate: 1, die: 0, flash: 0, play(c, d, hold) { const sw = self.swarm(this.k), q = sw.anim.clips[c] ? c : sw.anim.clips.slam && c === 'slam' ? 'slam' : sw.anim.clips.atk ? (c === 'death' ? 'death' : 'atk') : 'idle'; const s = this.s; s.prev = s.clip; s.pt = s.t; s.fade = 1; s.clip = q; s.t = 0; this.act = hold ? 1e9 : d; this.rate = sw.anim.clips[q][3] / d; } }; this.mobs.set(u.id, m); } return m; }

  /* ---- per-frame ---- */
  update(sim, dt, alpha, see, focus, team) {
    this.frame = (this.frame || 0) + 1; this.t = (this.t || 0) + dt; for (const k in this.swarms) this.swarms[k].begin();
    for (const e of this.heroes.values()) {
      const u = e.u; if (u.gone || (u.dummy && !u.alive)) { e.an.dispose(); e.m.dispose(); for (const k in e.aur || {}) this.vfx.free(e.aur[k]); this.heroes.delete(u.id); continue; }
      const x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha, vx = e.x === undefined || e.snap ? 0 : (x - e.x) / Math.max(dt, 1e-3), vz = e.x === undefined || e.snap ? 0 : (z - e.z) / Math.max(dt, 1e-3); e.snap = false; e.x = x; e.z = z; const k = 1 - Math.exp(-dt * 16); e.vx += (vx - e.vx) * k; e.vz += (vz - e.vz) * k; e.dir = angLerp(e.dir, u.dir, 1 - Math.exp(-dt * 18));
      const vis = see(u); e.vis = vis; const M = e.m; let y = unitY(x, z); if (u.air) y += Math.sin(Math.min(1, u.air.t / u.air.dur) * Math.PI) * u.air.h; if (e.leap) { e.leap.t += dt; const p = e.leap.t / e.leap.d; if (p >= 1) e.leap = null; else y += Math.sin(p * Math.PI) * e.leap.h; } const vy = (y - (e.y || y)) / Math.max(dt, 1e-3); e.y = y;
      M.group.position.set(x, y, z); M.group.rotation.set(0,e.dir,0);
      e.duel.prepare(dt,sim.time);
      const poseDt=dt;
      const sp = Math.hypot(e.vx, e.vz), dashing = !!u.motion; const dist = focus ? Math.hypot(x - focus.x, z - focus.z) : 0; const near = dist < 46;
      if (e.dead) { e.dead += dt; M.u.dis.value = Math.max(0, Math.min(1.05, (e.dead - 2) / 1.2)); } M.group.visible = vis && near && !(e.dead > 3.2); if (M.group.visible || e.dead) { e.an.update(poseDt, dashing || u.f.stun ? 0 : sp, u.s?.ms); } else if (e.an.solo || e.an.over.length) e.an.update(dt, 0);
      if (!M.group.visible) { for (const a in e.aur || {}) { this.vfx.free(e.aur[a]); delete e.aur[a]; } continue; } M.dead = !u.alive; M.shout = e.an.over.length && u.cast ? 1 : Math.max(0, (M.shout || 0) - dt * 3); if (e.dead) M.u.dis.value = Math.max(0, Math.min(1.05, (e.dead - 2) / 1.2)); e.duel.pose(sp,this.vfx.resonance.calm); M.motion(dt, e.vx, e.vz, e.dir, vy);
      e.flash = Math.max(0, e.flash - dt * 5); e.pow = Math.max(0, (e.pow || 0) - dt * 1.2); M.u.flash.value.w = e.flash * (this.vfx.flash?.35:.1); M.u.pow.value = e.pow + (u.buffs.some((b) => b.vis === 'haste') ? 0.15 : 0); const op = u.f.stealth ? (u.team === team ? 0.42 : 0.12) : 1; if (op !== e.op) { e.op = op; M.setOpacity(op); } if (u.f.untarget && u.buffs.some((b) => b.vis === 'vanish')) M.group.visible = false;
      const B = {}; let sh = null; for (const b of u.buffs) if (b.vis) { B[b.vis] = b; if (['shield', 'star', 'rock', 'water', 'ice'].includes(b.vis) && (b.shield ?? b.v ?? b.amt ?? 1) > 0) sh = b.vis; } if (B.guard) sh = 'star2'; if (sh) { const c = { shield: '#9fe0ff', star: '#8ec4ff', rock: '#f0b04a', water: '#4fe8e0', ice: '#9fe8ff', star2: '#ffd35a' }[sh], b = this.shield(e, c); b.material.uniforms.c.value.set(c).multiplyScalar(1.5); b.visible = true; } else if (e.bub) e.bub.visible = false;
      if (B.frozen) { this.ice(e).visible = true; } else if (e.ice) e.ice.visible = false; const st = u.f.stun && !B.frozen && u.alive; if (st) { const s = this.stars(e); s.visible = true; s.rotation.y = this.t * 4; } else if (e.stun) e.stun.visible = false; M.mats.gear.emissiveIntensity = 1;
      const V = this.vfx, em = (r) => Math.random() < dt * r * V.q; if (B.burning && em(26)) V.burst(x, y + 0.5, z, { n: 1, c: '#ff7a2c', c2: '#ffd36b', type: P.flame, s: 0.6, vy: 2, sp: 0.5, life: 0.5, r: 0.5, h: 1.2 }); if (B.haste && sp > 2 && em(30)) V.burst(x, y + 0.2, z, { n: 1, c: '#8fd8ff', type: P.spark, s: 0.5, vx: -e.vx * 0.3, vz: -e.vz * 0.3, sp: 0.4, life: 0.4, r: 0.4, h: 1.5 }); if (B.icearmor && em(16)) V.burst(x, y + 0.5, z, { n: 1, c: '#bff0ff', type: P.snow, s: 0.3, sp: 0.8, life: 0.8, r: 0.8, h: 1.3 }); if (B.swordaura && em(14)) V.burst(x, y + 0.5, z, { n: 1, c: '#8fe4ff', type: P.spark, s: 0.5, vy: 3, sp: 0.2, life: 0.5, r: 0.7 }); if (B.goldaura && em(18)) V.burst(x, y + 0.4, z, { n: 1, c: '#ffd35a', type: P.glow, s: 0.35, vy: 2, sp: 0.4, life: 0.7, r: 0.6 }); if (B.thunderaura && em(22)) V.burst(x, y + 1, z, { n: 1, c: '#9aa6ff', c2: '#fff07a', type: P.bolt, s: 0.6, sp: 1, life: 0.2, r: 0.8, h: 0.8 }); if (B.starmark && em(8)) V.burst(x, y + 2.2, z, { n: 1, c: '#8ec4ff', type: P.star, s: 0.4, sp: 0.3, life: 0.6, r: 0.4 }); if (B.lotus && em(10)) V.burst(x, y, z, { n: 1, c: '#7dffe8', c2: '#ffc9de', type: P.petal, s: 0.3, vy: 1.6, sp: 0.4, life: 1, r: 0.9 });
      if (u.alive) { if (B.azureBuff) this.aura(e, 'az', '#2a9fff', '#bfe8ff', 'rune', 1.25); if (B.emberBuff) this.aura(e, 'em', '#ff5a24', '#ffd09a', 'rune', 1.45); if (B.dragonBuff) this.aura(e, 'dr', '#3af0e0', '#fff', 'sword', 1.7); if (B.overlordBuff) this.aura(e, 'ov', '#a060ff', '#e8d0ff', 'rune', 1.9); if (u.recall) { this.aura(e, 'rc', '#4fd0ff', '#fff', 'rune', 1.9); if (em(40)) V.burst(x, y, z, { n: 1, c: '#7fe4ff', type: P.spark, s: 0.35, vy: 4, sp: 0.1, life: 0.9, r: 1.3 }); } } for (const a in e.aur || {}) if (e.aur[a].on !== this.frame) { this.vfx.free(e.aur[a]); delete e.aur[a]; }
      if (e.trail > 0) { e.trail -= dt; const [c, c2] = V.colors(u); if (!e.rb) { e.rb = 1; V.ribbon(() => (e.trail > 0 && e.m.group.visible ? { x: e.x, y: e.y + 1.2, z: e.z } : ((e.rb = 0), null)), 1.9, c, c2); } e.gt = (e.gt || 0) - dt; if (e.gt <= 0) { e.gt = 0.055; V.clone(e, 0.3, 0.6, 0, 0); } const el = e.dv === 'elecdash' ? P.bolt : e.dv === 'winddash' ? P.feather : e.dv === 'rockdash' ? P.rock : e.dv === 'moondash' ? P.moon : P.spark; if (em(150)) V.burst(x, y + 0.9, z, { n: 2, c, c2, type: el, s: 0.7, sp: 1, life: 0.4, r: 0.5, h: 0.8, vx: -e.vx * 0.15, vz: -e.vz * 0.15 }); if (em(60)) V.one(x, y + 1.1, z, { c, s: 1.8, s1: 0.4, life: 0.3, a: 0.5, k: 1.2 }); }
      if (sp > 4) { e.run += sp * dt; if (e.run > 3.2) { e.run = 0; if (unitY(x, z) < -0.25) { this.world.water.ripple(x, z, 0.7); V.burst(x, y + 0.2, z, { n: 3, c: '#cfeff5', type: P.drop, s: 0.14, sp: 2, vy: 2, g: -10, life: 0.4 }); } else if (near) V.burst(x, y + 0.1, z, { n: 2, c: '#b8a88c', type: P.smoke, s: 0.35, s1: 0.8, sp: 0.8, life: 0.6, alpha: 1, a: 0.22 }); } }
    }
    for (const u of sim.units) if ((u.kind === 'minion' || u.kind === 'monster') && u.alive && !this.mobs.has(u.id)) this.mob(u);
    for (const [id, m] of this.mobs) { const u = m.u; if (m.die) { m.die += dt; if (m.die > 2.1) { this.mobs.delete(id); continue; } } else if (!u.alive) { this.mobs.delete(id); continue; }
      const x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha; const s = m.s; s.t += dt * (m.act > 0 ? m.rate : s.clip === 'run' ? Math.max(0.6, (m.sp || 4) / (u.type === 'wolf' ? 7 : /golem/.test(m.k) ? 2.2 : 4.6)) : 1); s.fade = Math.max(0, s.fade - dt * 7); if (m.act > 0) m.act -= dt; const sp = m.x === undefined ? 0 : Math.hypot(x - m.x, z - m.z) / Math.max(dt, 1e-3); m.sp = (m.sp || 0) + (sp - (m.sp || 0)) * Math.min(1, dt * 12); m.x = x; m.z = z; if (m.act <= 0) { const w = m.sp > 0.6 ? 'run' : 'idle'; if (s.clip !== w) { s.prev = s.clip; s.pt = s.t; s.fade = 1; s.clip = w; s.t = w === 'run' ? (id * 0.137) % 0.7 : 0; } } m.dir = angLerp(m.dir, u.dir, 1 - Math.exp(-dt * 10)); m.flash = Math.max(0, m.flash - dt * 6);
      if (!see(u) && !(m.die && m.seen)) { m.seen = false; continue; } m.seen = true; if (focus && Math.hypot(x - focus.x, z - focus.z) > (u.epic ? 60 : 42)) continue; const sw = this.swarm(m.k); let y = unitY(x, z) + (u.air ? Math.sin(Math.min(1, u.air.t / u.air.dur) * Math.PI) * u.air.h : 0); const sc = sw.scale * (u.kind === 'monster' && !u.epic ? (u.scale || 1) / (u.def.scale || 1) : 1) * (u.kind === 'minion' ? 1.2 : 1); q.setFromAxisAngle(UP, m.dir); mt.compose(pv.set(x, y, z), q, sv.set(sc, sc, sc)); sw.push(mt, s, m.flash, m.die > 1 ? Math.min(1, (m.die - 1) / 1) : 0, u.epic ? 0.25 : 0); }
    for (const k in this.swarms) this.swarms[k].end(); this.strides.update(this.heroes.values(),this.me||this.watch,sim.time,this.vfx);
    this.marks.update(this.heroes.values(), this.mobs.values(), team, this.watch, this.me);
  }
  headY(u) { return u.kind === 'hero' ? 3.5 * (u.hero.id === 'zhenyue' ? 1.14 : 1) : u.kind === 'minion' ? (u.type === 'super' ? 3.7 : u.type === 'siege' ? 2.1 : 2.1) : u.kind === 'tower' ? (u.tier === 4 ? 7.6 : 8.2) : { dragon: 8.6, overlord: 7.6, azure: 3.7, ember: 3.7, golem: 2.7, sprite: 2.6, bird: 2.6, wolf: 2 }[u.type] || 2.4; }
  clear() { this.me = this.watch = null; this.marks.g.instanceCount = 0; this.strides.mesh.visible=false; for (const e of this.heroes.values()) { e.an.dispose(); e.m.dispose(); } this.heroes.clear(); this.mobs.clear(); for (const k in this.swarms) { this.swarms[k].begin(); this.swarms[k].end(); } }
}
