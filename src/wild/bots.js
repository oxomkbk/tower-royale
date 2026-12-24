/** Solo rivals. Expensive searches run on staggered decision clocks. Per-frame
 * updates only steer to the next waypoint or resolve an already chosen move. */
import { clampWalkable, findPath, lineClear } from '../sim/nav.js';
import { bushAt } from '../sim/map.js';
import { engage } from './dueling.js';
import { descend } from './angles.js';
import { prioritize } from './priority.js';

const skill = { easy: .13, novice: .13, normal: .43, hard: .68, master: .84, legend: .98 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const inward = (a, zone) => zone.r - dist(a, zone);
const location = u => ({ x: u.x, z: u.z });

function move(key, x, z) {
  const len = Math.hypot(x, z);
  key.dx = len < .01 ? 0 : x / len;
  key.dz = len < .01 ? 0 : z / len;
}

export class Hunters {
  constructor(sim) {
    this.sim = sim;
    this.minds = new Map();
    this.rand = () => sim.random();
  }

  init(u, assist=false) {
    const r = this.rand;
    const s = assist ? 1 : clamp((skill[this.sim.difficulty] ?? .43) + (r() - .5) * .24, .06, 1);
    const b = {
      key: {}, assist, skill: s, archer: u.hero === 'zhuguang' || u.hero === 'leisun', side: r() < .5 ? -1 : 1,
      home: location(u), scout: this.sim.time + 8 + r()*6,
      scan: assist ? 0 : this.sim.time + r() * .28, route: [], repath: 0,
      heal: 0,
      regroup:0, exitUntil:0, bouts:0, visible:[], pack:0,
      moveUntil: 0, wait: 0,
      last: location(u), check: 1.4, target: null,
    };
    // A persistent temperament per rival. Reuse the scouting draw to
    // preserve the deterministic random stream shared with the arena.
    const style=Math.floor((b.scout-this.sim.time-8)*.5);
    b.style=style===0?'rush':style===1?'weave':'counter';
    this.minds.set(u.id, b);
    return b;
  }

  // Step out from below a deck until its grapple point is in range.
  ascend(u, v, key) {
    if (!v || v.y - u.y < 2.3 || u.air || u.hookCD) return false;
    const deck = this.sim.peaks.find(p => dist(p,v) < p.r && Math.abs(p.y-v.y) < 1.5);
    if (!deck) return false;
    if (dist(u,deck) < deck.r*.7 + .3) {
      move(key, u.x-deck.x || .01, u.z-deck.z);
      key.yaw = Math.atan2(key.dx,key.dz);
      return true;
    }
    key.yaw = Math.atan2(deck.x-u.x,deck.z-u.z);
    const p = this.sim.hookPoint(u,key.yaw);
    if (!p?.peak || dist(p,deck) > .1) return false;
    key.hook = true;
    return true;
  }

  // Noise at short range, vision farther out. Never select a target by
  // whether a human controls them. Stick with a duel unless flanked.
  sense(b, u, margin) {
    const sim = this.sim;
    b.visible.length=0;
    b.pack=0;
    if (sim.free && u!==sim.me) return !sim.me.dead && dist(u,sim.me) < 26 && sim.clear(u,sim.me) ? sim.me : null;
    let best = null, score = Infinity;
    const range = sim.zone.r < 19 ? 24 : b.assist ? 21 : sim.time < b.scout && !u.combat ? 7 : 17;
    const bush = bushAt(u.x, u.z);
    for (const v of sim.units) {
      if (v === u || v.dead) continue;
      const d = dist(u, v), locked = b.target === v;
      if (d > range + (locked ? 5 : 0) || (margin < -1 && d > 4)) continue;
      if (d > 7) {
        const hiding = bushAt(v.x, v.z);
        if (hiding && hiding !== bush && !v.windup) continue;
        const facing = (v.x-u.x)*Math.sin(u.yaw) + (v.z-u.z)*Math.cos(u.yaw);
        if (!locked && facing < -.35*d && !v.windup) continue;
      }
      const flank = !locked && d<4.2 && (v.windup || v.casting);
      // Finish a committed attack on the original target. Defending a
      // flank does not entail switching the shoulder camera to that blade.
      if (locked && (d<7 && (u.windup || u.beat || u.followTime || u.casting || u.bridge===v ||
          u.riposteTarget===v || u.linkChain&&u.linkTarget===v || sim.time<b.exitUntil) ||
          sim.time<b.inherit) && sim.clear(u,v)) return v;
      if (b.assist) {
        if (sim.clear(u,v)) b.visible.push(v);
        continue;
      }
      const sticky = b.stick>sim.time ? 4.5 : 2.8;
      const cost = d - (locked ? sticky : flank ? 1.6 : 0) + (v.hp / v.maxHp) * 1.2;
      if (cost < score && sim.clear(u, v)) { score = cost; best = v; }
    }
    return b.assist ? prioritize(sim,b,u) : best;
  }

  // Loot and patrol locally. A rival forced off the edge moves to the
  // nearest safe slice of the ring, not a common waypoint for all AI.
  travel(b, u, t, margin) {
    const { zone, loot, free, me } = this.sim, r = this.rand;
    if (free) {
      if (!b.trace || dist(b.trace,me) > 2) b.trace = location(me);
      return b.trace;
    }
    const buffer = Math.min(5, zone.r * .24);
    if (margin < buffer || b.escape && margin < buffer * 1.8) {
      if (!b.escape || inward(b.escape, zone) < buffer || dist(u, b.escape) < 1.5) {
        const a = Math.atan2(u.x - zone.x, u.z - zone.z) + (r() - .5) * .6;
        const reach = Math.max(0, zone.r - buffer * 2.6);
        b.escape = clampWalkable(zone.x + Math.sin(a)*reach, zone.z + Math.cos(a)*reach);
      }
      b.cache = null;
      return b.escape;
    }
    b.escape = null;
    const cache=this.sim.delivery;
    if(cache&&dist(u,cache)<(b.assist?32:20)&&inward(cache,zone)>buffer){
      b.cache=cache;return cache;
    }
    if (b.trace && b.trace.until > t && dist(u, b.trace) > 1.5 && inward(b.trace, zone) > buffer) return b.trace;

    const scouting = t < b.scout;
    let nearest = null, price = 17;
    for (const l of loot) {
      if (l.taken || l === b.skip && t < b.retry || scouting && dist(b.home,l) > 13) continue;
      const d = dist(u, l);
      if (d > 21 || inward(l, zone) < buffer) continue;
      const high = l.y > u.y + 2.3;
      if (high && (d < 3.2 || u.hookCD || u.air)) continue;
      const cost = d - (b.cache === l ? 4 : 0) - (l.kind === 'heal' && !u.flasks ? 3 : 0) - (high && b.archer ? 4 : 0);
      if (cost < price) { price = cost; nearest = l; }
    }
    b.cache = nearest;
    if (nearest) return nearest;

    if (!b.roam || t > b.moveUntil || dist(u, b.roam) < 2 || inward(b.roam, zone) < buffer) {
      // A short lookout between runs keeps rivals spread across the valley.
      if (b.roam && zone.r > 25) b.wait = t + (b.assist ? .06 + r()*.11 : .16 + r()*.54);
      b.moveUntil = t + 5 + r() * 3;
      let goal;
      for (let i = 0; i < 6; i++) {
        const inwardRun = b.assist && dist(u,zone)>10 && i<3;
        const a = inwardRun ? Math.atan2(zone.x-u.x,zone.z-u.z)+(r()-.5)*1.3 : r()*Math.PI*2;
        const stride = scouting ? 5 + r()*4 : Math.min(zone.r, 9 + r()*14);
        const pivot = scouting ? b.home : u;
        goal = clampWalkable(pivot.x + Math.sin(a)*stride, pivot.z + Math.cos(a)*stride);
        if (dist(u, goal) > 5 && inward(goal, zone) > buffer) break;
        goal = null;
      }
      b.roam = goal || clampWalkable(zone.x, zone.z);
    }
    return b.roam;
  }

  plan(b, u, t, margin) {
    const r = this.rand, s = b.skill;
    const target = this.sense(b, u, margin);
    const interval = (target ? .22 : .35) - s * .11 + r() * .08;
    b.scan = t + interval;
    if (target) {
      if (target!==b.target) b.stick=t+.82;
      b.trace = { ...location(target), at: t, until: t + 1.25 };
      b.canClose = lineClear(u.x, u.z, target.x, target.z);
      // In a crowded fight, approach an occupied flank from the side.
      // Judge the other swordsman by position and movement, not its inputs.
      b.flank=false;
      if (!b.assist && !this.sim.free && dist(u,target)>3.2 && margin>4) {
        const x=u.x-target.x,z=u.z-target.z;
        for (const w of this.sim.units) {
          if (w===u || w===target || w.dead || !w.beat || dist(w,target)>3.6) continue;
          const dx=w.x-target.x,dz=w.z-target.z;
          if (dx*x+dz*z>0 && this.sim.clear(u,w)) {
            b.flank=true; b.side=x*dz-z*dx>0 ? -1 : 1;
            break;
          }
        }
      }
      b.route.length = 0;
      b.goal = b.cache = null;
    } else {
      if (b.target?.dead) b.trace = null;
      const goal = this.travel(b, u, t, margin);
      if (t >= b.check) {
        // A cache against an inaccessible ledge must not trap a rival.
        if (dist(u, b.last) < .8 && goal === b.goal && b.wait < t - .7) {
          b.skip = b.cache; b.retry = t + 10;
          b.roam = null; b.repath = 0;
        }
        b.last = location(u); b.check = t + 1.4;
      }
      if (b.goal !== goal || t >= b.repath) {
        b.route = findPath(u.x, u.z, goal.x, goal.z);
        b.repath = t + 1.35 + r()*.6;
        b.goal = goal;
      }
    }
    b.target = target;
  }

  follow(b, u, key, t) {
    if (b.cache && !b.cache.taken && dist(u, b.cache) < 2.54 && Math.abs(b.cache.y-u.y) < 1.7) {
      if (b.cache===this.sim.delivery && !b.cache.available) {
        // Patrol a short arc while the drop descends, facing outwards.
        const r=dist(b.cache,u),a=r>.05?Math.atan2(u.x-b.cache.x,u.z-b.cache.z):u.yaw;
        const drift=clamp((1.47-r)*.78,-.42,.67);
        const tangent=b.side*.19;
        key.dx=Math.sin(a)*drift+Math.cos(a)*tangent;
        key.dz=Math.cos(a)*drift-Math.sin(a)*tangent;
        key.yaw=a;
        key.locked=true;
        return;
      }
      key.use = true;
      return;
    }
    if (this.ascend(u,this.sim.free ? this.sim.me : b.cache,key)) return;
    if (descend(this.sim,u,b.cache,key)) return;
    if (t < b.wait && b.goal === b.roam) {
      key.yaw = u.yaw + b.side * .012;
      return;
    }
    while (b.route.length && dist(u, b.route[0]) < .8) b.route.shift();
    if (!b.route.length) {
      // A ground drop under a tower can be projected to the nearest
      // walkable cell outside pickup range. Don't stand on that cell.
      if (b.cache && !u.air && !b.cache.taken) {
        b.skip=b.cache;b.retry=t+6;b.cache=null;b.repath=b.scan=0;
      }
      return;
    }
    const q = b.route[0];
    move(key, q.x-u.x, q.z-u.z);
    key.yaw = Math.atan2(key.dx, key.dz);
    if (u.stamina<38) b.rest=true;
    if (u.stamina>74) b.rest=false;
    key.sprint = (b.goal===b.escape || b.goal===b.trace) && u.stamina>25 ||
      b.assist && !b.rest && dist(u,q)>3.25;
    if (key.sprint && dist(u,q)>12 && !u.hookCD && !u.air) {
      const aim=this.sim.hookPoint(u,key.yaw);
      key.hook=!!aim && !aim.peak && dist(aim,q)<dist(u,q)-7 && this.sim.clear(u,aim);
    }
  }

  // The manual and automatic pilots use exactly the same Arena input. The
  // scratch object is valid for one simulation tick; never keep it on a unit.
  reset(b, u) {
    const k = b.key;
    k.dx = k.dz = k.pitch = 0;
    k.yaw = u.yaw;
    k.sprint = k.jump = k.glide = k.dash = k.guard = k.aim = false;
    k.target = null; k.locked = false;
    k.attack = k.ult = k.arts = k.heal = k.use = k.hook = false;
    return k;
  }

  release() {
    this.minds.delete(this.sim.me.id);
  }

  automatic() {
    const u = this.sim.me, b = this.minds.get(u.id);
    return b?.assist ? b : this.init(u, true);
  }

  assist(target) {
    const u = this.sim.me, b = this.automatic();
    if (target !== b.target || this.sim.time >= b.scan) {
      b.scan = this.sim.time + .14;
      b.canClose = target && lineClear(u.x,u.z,target.x,target.z);
    }
    b.target = target && target !== u && !target.dead ? target : null;
    return this.controls(u,b,this.sim.time,Infinity,false);
  }

  survive(preferred,view) {
    const m=this.sim.me,b=this.automatic();
    b.view=view;
    if(preferred && !preferred.dead && preferred!==m && this.sim.units.includes(preferred)){
      b.target=preferred;
      b.inherit=this.sim.time+.32;
      b.stick=this.sim.time+.76;
    }
    return this.planInputs(m,b);
  }

  think(u) {
    return this.planInputs(u, this.minds.get(u.id) || this.init(u));
  }

  planInputs(u,b) {
    const t = this.sim.time, margin = inward(u, this.sim.zone);
    if (!u.dead && !u.hook && !u.dash && !u.diving && (t >= b.scan || b.target?.dead || b.cache?.taken))
      this.plan(b, u, t, margin);
    return this.controls(u,b,t,margin,true);
  }

  controls(u,b,t,margin,roam) {
    const key = this.reset(b,u), zone = this.sim.zone;
    const v = b.target;
    if (v && !v.dead) key.target = v;
    if (u.dead || u.stun > 0 || u.hook || u.diving || u.dash || u.flow) return key;
    if (key.target) engage(this,b,u,key,t);
    else {
      b.duel = null;
      if (roam) this.follow(b,u,key,t);
      if (u.air && u.vy < -1 && u.stamina > 20 && (!b.cache || dist(u,b.cache)>5)) key.glide = true;
    }
    // Picking up a nearby supply does not require breaking the lock or
    // walking towards the chest. Share the same E/F reach and line of
    // movement as the keyboard. Never divert off a live parry.
    if(v&&roam&&!this.sim.free&&!u.windup&&!u.casting&&!key.dash&&t>=(b.gather??0)){
      b.gather=t+(b.assist?.16:.38);
      const cache=this.sim.nearest(u);
      if(cache&&(!this.sim.delivery||dist(this.sim.delivery,u)>2.54||this.sim.delivery.available)){
        key.use=true;
      }
    }
    const swarmed=b.assist && b.duel?.pressure>.68 && u.armor<30;
    const engaged=v&&(v.windup||v.casting||u.stamina<22||u.air||
      b.duel?.attack||t<b.crossfire);
    const critical=b.assist&&u.hp+u.armor<u.maxHp*(swarmed?.61:engaged?.55:.45);
    // The game accepts a potion during a guard or skill input. Keep the
    // actual dodge/attack decision and avoid wasting the heal while locked.
    if(b.assist&&u.flasks&&!u.healCD&&!u.windup&&!u.casting&&!key.jump&&!key.dash&&
       (critical||u.hp<u.maxHp*.56&&(!v||dist(u,v)>4||v.stun||key.guard||t<b.exitUntil))){
      key.heal=true;
    }else if (!b.assist&&u.flasks && u.hp < u.maxHp*.48 && t > b.heal && !u.healCD &&
        !u.windup && !u.casting && !key.guard && !key.jump && !key.dash && !key.ult &&
        (!v || dist(u,v)>4 || v.stun || u.hp<u.maxHp*.31 || t<b.exitUntil)) {
      key.attack = key.arts = key.aim = key.hook = false;
      key.heal = true; b.heal = t + 3.5;
    }
    if (v && !key.dash && margin < Math.min(3, zone.r*.3)) {
      const d = Math.max(.1, dist(u, zone));
      const weight = margin < .5 ? 1.9 : .75;
      move(key, key.dx + weight*(zone.x-u.x)/d, key.dz + weight*(zone.z-u.z)/d);
    }
    return key;
  }
}
