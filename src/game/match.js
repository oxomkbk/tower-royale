/** One running match: fixed-step simulation + interpolated presentation. Works for play, spectating and replays. */
import { Sim } from '../sim/sim.js';
import { TICK } from '../data/rules.js';
import { CameraRig } from './camera.js';
import { Controls } from './controls.js';
import { Indicator } from '../render/indicator.js';
import { groundY, unitY, shared } from '../render/terrain.js';
import { settings } from './settings.js';
import { P } from '../render/vfx.js';
import * as T from 'three';

export class Match {
  /** kind: play | spectate | replay */
  constructor(app, cfg, kind = 'play') {
    this.app = app; this.st = app.stage; this.cfg = cfg; this.kind = kind; this.sim = new Sim(cfg); this.acc = 0; this.alpha = 0; this.speed = cfg.speed || 1; this.slow = 1; this.paused = false; this.ended = null; this.t = 0;
    this.me = kind === 'play' ? this.sim.heroes.find((h) => h.human && !h.dummy) : null; this.team = this.me ? this.me.team : null; this.follow = this.me; this.specMode = kind === 'play' ? null : 'auto'; this.reveal = kind !== 'play'; this.target = null; this.seen = new Map();
    this.cam = new CameraRig(this.st.cam); this.ind = (this.st.ind ??= new Indicator(this.st.scene)); this.ind.hide(); this.focus = new T.Vector3(); this.see = (u) => this.team === null || u.team === this.team || u.kind === 'tower' || u.vis[this.team]; this.smoke = 0; this.sim.events.length = 0;
  }
  async load(step) {
    const s = this.st; s.units.clear(); s.vfx.clear(); s.world.clearTowers(); for (const t of this.sim.towers) s.world.addTower(t); await s.units.warm(this.sim, step); const g0 = s.units.heroes.values().next().value; if (g0) s.vfx.ghosts.add(g0.m, new T.Color(1, 1, 1), new T.Color(1, 1, 1), 0.01, 0.001); const shot = () => { s.r.shadowMap.needsUpdate = true; s.pipe.render(s.scene, s.cam); }, aims = this.ind.g.children; for (const m of aims) m.visible = true; s.vfx.prewarm(shot); for (const m of aims) m.visible = false;
    // stealth and bushes switch heroes to their see-through shaders: build those now rather than in the first ambush
    for (const e of s.units.heroes.values()) { e.vis0 = e.m.group.visible; e.m.group.visible = true; e.m.setOpacity(0.5); } shot(); for (const e of s.units.heroes.values()) { e.m.setOpacity(1); e.m.group.visible = e.vis0; } s.fowF.fill(0); const f = this.me || this.sim.heroes[0]; this.cam.reset(f.x, f.z); s.capture = true;
    if (this.kind !== 'play') { this.cam.reset(0, 0); this.cam.zoom = 1.15; }
  }
  start(ui) { this.ui = ui; this.ctl = new Controls(this, this.st.canvas); if (this.me) this.intro(); }
  intro() {
    const m=this.me, sign=m.team?-1:1, c=this.sim.teams[m.team].crystal;
    const y=groundY(m.x,m.z), z=this.cam.zoom;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    // The northern palace eaves sit closer to the fountain than the
    // southern treeline. Approach inside the eaves and arc around the
    // squad so the north camera never crosses directly overhead.
    this.st.cam.position.set(c.x-(m.team?7.5:5.9)*sign,y+(m.team?8.95:7.2),c.z+(m.team?20.8:24.35)*sign);
    this.cam.look.set(c.x-6.15*sign,y+(m.team?4.04:3.36),c.z+8.2*sign);
    const path=[
      {p:[c.x-11.3*sign,y+11.2,c.z+(m.team?21:24.2)*sign],
       l:[c.x-6.1*sign,y+(m.team?4.23:3.45),c.z+8.35*sign],t:1.28}
    ];
    if(m.team)path.push({p:[m.x-10,y+16.6,m.z-1.36],l:[m.x,y+2,m.z],t:.72});
    path.push({p:[m.x,y+18.6*z,m.z+14.6*z],l:[m.x,y+.6,m.z-1.4],t:m.team?.8:1.52});
    this.cam.play(path,()=>{this.cam.cine=null});
    this.cam.cine.intro=true;
    const v=this.st.vfx;
    for (const h of this.sim.heroes) {
      if(h.team!==m.team || h.dummy)continue;
      v.arrive(h,h.id===m.id);
    }
  }
  skipFlyIn() {
    if(!this.cam.cine?.intro || !this.me)return;
    this.cam.reset(this.me.x,this.me.z);
    this.cam.update(0,this.me,this.me);
  }
  cmd(c) { if (!this.me || this.ended || this.paused || this.me.brain) return false; return this.sim.command(this.me.id, c); }
  heroPos(u) { const e = this.st.units.heroes.get(u.id); return e?.x !== undefined ? e : { x: u.x, z: u.z, y: unitY(u.x, u.z), dir: u.dir }; }

  onEvent(e) {
    const { sim, st } = this, v = st.vfx, U = st.units, see = this.see; U.event(e, sim, see);
    switch (e.e) {
      case 'proj': { const p = sim.projs.find((q) => q.id === e.id); if (p) v.projAdd(p); break; }
      case 'phit': { const p = v.projs.get(e.id)?.p; if (this.inSight(e.x, e.z)) v.hit(e, p); break; }
      case 'area': { const a = sim.areas.find((q) => q.id === e.id) || { ...e, follow: null }, src = sim.byId.get(e.src); if ( (a.team === this.team || this.inSight(e.x, e.z))) v.areaAdd(Object.assign(a, { vis: e.vis, warn: e.warn, delay: e.delay }), src, this.team !== null && e.team !== this.team); break; }
      case 'areahit': if (this.inSight(e.x, e.z) && v.areas.has(e.id)) v.areaHit(e); break; case 'areaend': v.areaEnd(e.id); break;
      case 'fx': if (e.x === undefined || this.inSight(e.x, e.z)) v.fx(e, (id) => sim.byId.get(id)); break;
      case 'melee': { const a = sim.byId.get(e.id), b = sim.byId.get(e.t); if (a && b && see(b) && this.near(b)) v.melee(a, b, e); break; }
      case 'shake': this.cam.shake(e.p, this.camDist(e)); break;
      case 'tower': { st.world.killTower(e.id); v.towerFall(e.x, e.z, e.team, e.tier === 4); this.cam.shake(e.tier === 4 ? 1 : 0.6, this.camDist(e) * 0.5); break; }
      case 'heal': { const u = sim.byId.get(e.id); if (u && see(u) && e.v > 60 && this.near(u)) v.burst(u.x, unitY(u.x, u.z) + 0.4, u.z, { n: 5, c: '#7dffb0', type: P.glow, s: 0.3, vy: 2.2, sp: 0.6, life: 0.7, r: 0.7 }); break; }
      case 'boss': if (e.phase === 'dead') v.fx({ k: 'starburst', x: e.x ?? 0, z: e.z ?? 0, r: 8 }); break;
      case 'dmg': {
        const u=sim.byId.get(e.id),src=sim.byId.get(e.src);
        if(u?.kind==='hero' && src?.kind==='hero' && see(u) && see(src) && this.near(u)){
          const hit=U.contact(e,u,src);
          if(hit?.heavy && this.me===src && !this.app.photo?.active && this.camDist(u)<13)
            this.cam.impact(hit,u);
        }
        if(this.me && e.src===this.me.id && u?.alive && (u.kind==='hero' || this.target?.kind!=='hero')){
          this.target=u;
          this.targetT=this.t;
        }
        if(this.me && e.id===this.me.id && e.v>this.me.maxHp*.12)this.cam.shake(.22);
        break;
      }
      case 'end': this.onEnd(e); break;
    }
    // No off-screen damage numbers or announcements queued up for the return.
    if(!this.app.photo?.active || e.e==='buy' || e.e==='sell')this.ui?.event(e);
    this.app.audio?.event(e, this);
  }
  inSight(x, z) { if (!this.app.photo?.active && this.camDist({ x, z }) > 48) return false; if (this.team === null) return true; const i = Math.floor(x + 72), j = Math.floor(z + 72); return i >= 0 && j >= 0 && i < 144 && j < 144 && !!this.sim.vision.grid[this.team][j * 144 + i]; }
  camDist(e) {
    const f=this.app.photo?.active ? this.app.photo.focus : this.cam.f;
    return Math.hypot(e.x-f.x,e.z-f.z);
  }
  near(u) { return this.camDist(u) < 40; }
  onEnd(e) {
    if(this.app.photo?.active)this.app.photo.exit();
    this.ended = e; this.paused = false; this.slow = 0.3; this.ctl?.release(); this.ind.hide(); const y = groundY(e.x, e.z), s = e.z > 0 ? 1 : -1, sx = e.x > 0 ? 1 : -1; this.reveal = true; this.ui?.ending(e);
    this.cam.play([{ p: [e.x - sx * 15, y + 12, e.z + 17], l: [e.x, y + 4, e.z], t: 1 }, { p: [e.x + sx * 9, y + 8, e.z + 21], l: [e.x, y + 5, e.z], t: 4.4 }, { p: [e.x + sx * 5, y + 18, e.z + 30], l: [e.x, y + 4, e.z], t: 3 }], () => {}); void s;
    const v = this.st.vfx; this.app.later(0.9, () => { this.slow = 0.55; v.towerFall(e.x, e.z, 1 - e.winner, true); this.cam.shake(0.9); }, this); this.app.later(2, () => { this.slow = 1; }, this); for (let i = 0; i < 9; i++) this.app.later(1.6 + i * 0.5, () => { const a = i * 2.4, r = 5 + (i % 3) * 3, x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r, c = e.winner ? '#ff7a4a' : '#4ad0ff'; v.pillar(x, z, 0.35, 12, c, '#fff', { dur: 0.5 }); v.burst(x, groundY(x, z) + 10 + (i % 3) * 2, z, { n: 46, c, c2: '#ffe29a', type: i % 2 ? P.star : P.petal, s: 0.6, sp: 9, g: -3, life: 1.7, drag: 1.6 }); }, this);
    this.app.later(this.kind === 'replay' ? 5 : 6.4, () => this.app.finish(this), this);
  }
  /** spectator director: keep the busiest fight in frame */
  direct(dt) {
    this.dirT = (this.dirT || 0) - dt; const s = this.sim; if (this.specMode !== 'auto' || this.dirT > 0) return; this.dirT = 1.2; let best = null, bs = -1; for (const h of s.heroes) { if (!h.alive || h.dummy) continue; let k = 0; for (const o of s.heroes) if (o !== h && o.alive) { const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < 16) k += (o.team !== h.team ? 3 : 0.6) * (1 - d / 16); } if (s.time - h.lastHit < 2) k += 2.5; k += (1 - h.hp / h.maxHp) * 2.2; if (h === this.follow) k += 1.6; if (k > bs) { bs = k; best = h; } } if (best) this.follow = best;
  }
  frame(dt) {
    const { sim, st, cam } = this; this.t += dt; const run = this.paused ? 0 : dt * this.speed * this.slow; if(!this.app.photo.active)this.ctl?.update(dt); this.acc += run; let n = 0; const cap = Math.max(4, Math.ceil(this.speed * 5));
    while (this.acc >= TICK) { this.acc -= TICK; if (n++ < cap) { sim.step(); const E = sim.events; if (E.length) { sim.events = []; for (const e of E) this.onEvent(e); } } else this.acc = 0; }
    this.alpha = Math.min(1, this.acc / TICK);
    // The end event can restore the normal camera inside the tick loop.
    const photo=this.app.photo.active;
    if(photo){
      cam.sh=0;cam.kick=null;st.pipe.u.impact.value.w=0;
      this.updateActors(run,null);
      st.fog(this.reveal || this.team===null ? null : sim.vision.grid[this.team],run);
      st.pipe.u.fowOn.value=st.pipe.u.dead.value=st.pipe.u.flash.value=0;
      this.app.photo.frame(dt,run);
      return;
    }
    if (!this.me) this.direct(dt);
    const F = this.follow, fe = F && (this.me ? settings.locked || this.ctl?.hold : this.specMode !== 'free') ? this.heroPos(F) : null; if (F && (!this.snap || this.snap !== F)) this.snap = F; cam.update(dt, fe, this.me?.alive ? this.heroPos(this.me) : F ? this.heroPos(F) : null); this.focus.set(cam.f.x, cam.f.y, cam.f.z);
    cam.ripple(st.pipe.u.impact.value);
    this.updateActors(run,this.focus);
    this.clearView(dt); this.ind.update(dt); this.ctl?.aimFrame();
    st.fog(this.reveal || this.team === null ? null : sim.vision.grid[this.team], run || dt * 0.2); st.pipe.u.dead.value += ((this.me && !this.me.alive && !this.ended ? 1 : 0) - st.pipe.u.dead.value) * Math.min(1, dt * 4); // Below the flight path the pod can never cover the overhead battlefield.
    st.world.wonders.visible=cam.insp>.36 && st.cam.position.y<16;
    st.frame(run || dt * 0.35, this.focus); this.ui?.frame(dt);
  }
  updateActors(run,focus){
    const {st,sim,team}=this;
    st.units.me=this.me;
    st.units.watch=this.specMode==='free'?null:this.follow;
    st.units.update(sim,run,this.alpha,this.reveal?()=>true:this.see,focus,team);
    st.vfx.projUpdate(run,this.alpha,p=>team===null || p.team===team || this.inSight(p.x,p.z));
    this.damaged(run);
    st.vfx.update(run);
  }
  /** up to four visible heroes near the view centre are kept clear of scenery; ease in and out */
  clearView(dt) { const O = shared.occ.value, S = (this.occS ??= [null, null, null, null]), H = [...this.st.units.heroes.values()].filter((e) => e.vis && e.x !== undefined && !e.dead && Math.hypot(e.x - this.focus.x, e.z - this.focus.z) < 19).sort((a, b) => (b.u === this.follow) - (a.u === this.follow) || Math.hypot(a.x - this.focus.x, a.z - this.focus.z) - Math.hypot(b.x - this.focus.x, b.z - this.focus.z)).slice(0, 4); const k = Math.min(1, dt * 6); for (let i = 0; i < 4; i++) { if (S[i] && !H.includes(S[i])) { O[i].w -= k; if (O[i].w <= 0) { O[i].w = 0; S[i] = null; } } } for (const h of H) { if (S.includes(h)) continue; const i = S.indexOf(null); if (i >= 0) { S[i] = h; O[i].w = 0.001; } } for (let i = 0; i < 4; i++) if (S[i]) { const e = S[i]; O[i].x = e.x; O[i].y = e.y; O[i].z = e.z; if (H.includes(e)) O[i].w = Math.min(1, O[i].w + k); } }
  damaged(dt) { if ((this.smoke -= dt) > 0) return; this.smoke = 0.12; for (const t of this.sim.towers) if (t.alive && t.hp < t.maxHp * 0.5 && this.near(t)) { const k = 1 - t.hp / t.maxHp, y = groundY(t.x, t.z); this.st.vfx.burst(t.x, y + 3.5, t.z, { n: 1, c: '#3a3632', type: P.smoke, s: 1, s1: 2.8, vy: 2.4, sp: 0.6, life: 1.8, alpha: 1, a: 0.35 * k, r: 1 }); if (k > 0.7) this.st.vfx.burst(t.x, y + 2.5, t.z, { n: 2, c: '#ff7a2c', c2: '#ffd36b', type: P.flame, s: 0.9, vy: 2, sp: 0.5, life: 0.7, r: 1.2 }); } }
  dispose() { this.dead = true; for (const o of shared.occ.value) o.w = 0; this.ctl?.dispose(); this.ind.hide(); this.ind.move.visible = false; this.st.units.clear(); this.st.vfx.clear(); this.st.world.wonders.visible=false; this.st.world.salute.clear(); this.st.world.clearTowers(); this.st.pipe.u.impact.value.w=0; this.st.pipe.u.dead.value = 0; this.st.pipe.u.fowOn.value = 0; this.sim.events.length = 0; this.ui = null; }
}
