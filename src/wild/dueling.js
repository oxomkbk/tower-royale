/** Shared close-combat decisions. All perception comes from rival poses or
 * attacks already in the world. No access to incoming keys or damage rolls. */
import { segDist } from '../sim/map.js';
import { survey, cross, roll } from './angles.js';
import {answer,observe,techniques,holdLink} from './tactics.js';
import { weapon } from './footwork.js';
import {lanceReach,sweepRadius} from './links.js';
import { groupCast } from './priority.js';
import { feet, link } from './maneuvers.js';
import {threatens,bladeGap,startRange} from './sparring.js';
import {readOpponent,extraBlades,intercept,convert,takeOpening,aimAhead} from './tempo.js';

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const limit = (v,s=1) => Math.min(s,Math.max(-s,v));
const angle = v => Math.atan2(Math.sin(v),Math.cos(v));
const line = (u,a,b,r) => segDist(u.x,u.z,a.x,a.z,b.x,b.z) < r;

function open(h,b,v,t,u) {
  const r=h.rand;
  // Different first exchanges, even when the same weapons meet again.
  // The pilot adapts to the opponent. Rivals keep their own personality.
  const round=b.bouts++;
  const style=!b.assist?b.style:v.hero==='zhuguang'||v.hero==='leisun'?'rush':
    v.hero==='lingxiao'?'weave':v.hero==='yueying'?'counter':b.style;
  const approach=style==='weave'?.54:style==='counter'?.32:.15;
  return b.duel = {
    owner:u, style, approach, exit:false, opening:t+(b.assist?.75:1.06),
    v, ready:t+(b.assist ? .07 : .43-.29*b.skill+r()*.17),
    next:0, backOff:0, shot:0, punish:0, guard:0, turn:0, read:0,
    last:-2, pattern:0, defend:0, held:false,
    reserve:t+(b.assist ? 0 : 1.8+(1-b.skill)*(2.8+1.2*r())),
    attack:null, reply:0, lead:0, vx:0, vz:0, side:round%2?-b.side:b.side,
    scan:0, others:[], pressure:0, holdSide:0, cross:0, blocker:null, vault:0,
    separateX:0, separateZ:0, finish:false, follow:false, retreat:false, bait:0, cover:0
  };
}

// Return the first visible tell. A held attack should get exactly one
// reaction roll regardless of the duration of its animation.
function danger(s,c,u,v,d,t) {
  let who=null, eta=Infinity, power=false, source=v;
  if (v.cast && v.windup) {
    const a=v.cast;
    const path=a.kind==='wolf'||a.kind==='breath';
    if (path ? segDist(u.x,u.z,a.fromX,a.fromZ,a.x,a.z)<a.r+.35 : gap(u,a)<a.r+.35) {
      who=a; eta=v.windup; power=true;
    }
  } else if (v.flow && !v.flow.opening && Math.abs(v.y-u.y)<2.5) {
    // The blade's return path, leap and hammer have visible wind-ups.
    // Ranged links are judged from their projectiles when they release.
    const f=v.flow;
    const hammer=v.hero==='zhenyue';
    let exposed=false;
    if(v.hero==='yueying')exposed=line(u,f.start,f.to,2.19);
    if(hammer||v.hero==='jianchen')exposed=gap(u,f.to)<sweepRadius(f,hammer)+.18;
    if(v.hero==='lingxiao'){
      // The polearm threatens a narrow lane beyond the landing. Use the
      // visible wind-up bearing until the point turns into the final thrust.
      const length=lanceReach(f);
      exposed=segDist(u.x,u.z,f.start.x,f.start.z,
        f.to.x+Math.sin(f.yaw)*length,f.to.z+Math.cos(f.yaw)*length)<1.46;
    }
    if(exposed){
      who=f;eta=f.duration-f.time;power=true;
    }
  } else if (threatens(v,u,d)) {
    who=v; eta=v.windup; power=v.combo>=3;
  }
  // A second blade can be more urgent than the designated opponent.
  // Keep the duel target stable while stepping out of the incoming cut.
  for (const w of c.others) {
    if (!w.windup || w.windup>=eta || w.dead || !threatens(w,u,gap(u,w)))continue;
    who=source=w; eta=w.windup; power=w.combo>=3;
  }
  // Visible telegraphs and arrows may originate outside melee range.
  // Keep the attacker out of the target list when only the projectile is visible.
  for (const a of s.pending) {
    if (a.at-t>eta || a.u===u || a.u.dead || Math.abs(a.to.y-u.y)>4.5 && !a.fire) continue;
    if (a.fire || a.dash ? line(u,a.start,a.to,a.fire?2:2.3) : gap(u,a.to)<(a.thrust?5.75:a.hop?4.64:3.55)) {
      who=a; source=a.u; eta=a.at-t; power=true;
    }
  }
  for (const a of s.volleys) {
    if (a.at-t>eta || a.u===u || a.u.dead || Math.abs(a.to.y-u.y)>3.2) continue;
    if (a.hero==='yueying' ? line(u,a.start,a.to,a.radius+.25) : gap(u,a.to)<a.radius+.45) {
      who=a; source=a.u; eta=a.at-t; power=true;
    }
  }
  for (const a of s.arrows) {
    if (a.u===u) continue;
    const x=u.x-a.x,z=u.z-a.z,y=u.y+1.06-a.y,l=x*a.dx+z*a.dz+y*a.dy;
    if (l>0 && l<a.range && l/52<eta && l<19 && Math.abs(a.dy*l-y)<1.15 &&
        Math.hypot(x-l*a.dx,z-l*a.dz)<.89 && (a.u===v||s.clear(u,a))) {
      who=a; source=a.u; eta=l/52; power=false;
    }
  }
  c.eta=eta; c.power=power; c.threat=source;
  return who;
}

function defend(h,b,c,u,k,t,d) {
  const s=h.sim,v=c.v,r=h.rand,skill=b.skill;
  const a=danger(s,c,u,v,d,t);
  // Long shots can cross the duel from outside the seven-metre footwork
  // scan. Remember the exposed lane for one exchange, not the hidden shooter.
  if(a&&c.threat!==v&&(a.dy!==undefined||a.at!==undefined))b.crossfire=t+.87;
  if (a!==c.attack) {
    c.attack=a; c.reply=0;
    // A second attacker can start a windup while the previous evade is
    // still active. Read the tell, but don't react until recovery.
    if (a) {
      // Familiar combinations get easier to read, interrupted attacks
      // reset the cadence. Fast opening cuts can beat a late guard.
      if (a===v) {
        c.pattern=t-c.last<.74 ? Math.min(3,c.pattern+1) : 0;
        c.last=t;
      }
      extraBlades(c,u);
      const react=b.assist ? .083+r()*.022 : .191-.115*skill+r()*.053;
      c.read=Math.max(b.assist?Math.min(c.defend-.055,t+.097):c.defend,
        t+Math.max(.08,react-.012*c.pattern));
      const chance=b.assist?1:.12+skill*.58+.044*c.pattern+(c.power?.066:0);
      const sidestep=b.archer?.58:u.hero==='yueying'?.67:u.hero==='zhenyue'?.13:
        u.hero==='lingxiao'?.24:.29;
      // Hold a threatened lane with a heavy weapon. Light weapons prefer
      // clearing the line, especially if another blow is about to arrive.
      if(r()<chance){
        const habit=r();
        const catchBlade=a===v&&!u.parryCD&&!u.guardBreak&&u.stamina>10&&d<4.5;
        c.reply=catchBlade&&(b.assist||habit>b.skill*.22)?1:habit<sidestep+(c.pressure>.7?.17:0)?2:1;
      }
    }
  }
  if (a && c.reply && t>=c.read && c.eta<(b.assist?.149:.125) && u.immune<c.eta && !u.air) {
    // A late second attacker may not have been visible when we first
    // read the tell. Recheck at decision time before spending a guard.
    if(c.others.length)extraBlades(c,u);
    if(a===v&&!c.double&&c.stride.move==='slip'){
      const away=((u.x-v.x)*u.runX+(u.z-v.z)*u.runZ)/Math.max(.01,d);
      const space=bladeGap(v,u,d);
      // Give the planted foot time to slow the body. Reserve at least
      // two ticks for a real block if the point is still catching us.
      if(c.eta>.056&&space>.02||space+away*c.eta>.075+c.eta*1.15)return true;
    }
    const dodge=!u.dashCD && u.stamina>=22;
    const block=!u.windup && !u.guardBreak && !u.casting && u.stamina>4;
    if(intercept(s,b,c,u,k,t,d))return true;
    // A finished thrust can still be guarded. Don't abandon an earlier
    // contact just because a slower blade is starting to move.
    if(u.windup>0&&u.windup+.036<c.eta&&!c.double)return true;
    if(c.double&&c.eta>.065&&c.later>.24&&dodge&&!u.windup)return true;
    // Turn a visible arrow with the guard. A thunder archer holding a
    // charged close-range burst instead rolls *into* the firing lane.
    const closeIn=b.assist&&u.hero==='leisun'&&u.energy>=100&&d>5.85&&
      d<11.5&&b.canClose&&c.pressure<.44;
    const catchShot=b.assist&&a.dy!==undefined&&block&&!u.parryCD&&!c.exit&&c.threat===v;
    // Staying close behind the guard is useful against light strings.
    // Save the roll for the heavy, or take the offered return after a
    // held block. Do not spend the last stamina on a breaking guard.
    const brace=block&&a===v&&!c.double&&!c.exit&&!c.power&&u.parryCD>0&&
      u.stamina>39&&d<3.56&&(u.hero==='zhenyue'||u.hero==='lingxiao'||
      u.chain&&u.combo>=2&&u.combo<4||u.stamina<53);
    const preferRoll=closeIn||!catchShot&&!brace&&(c.double||c.exit||c.threat!==v||c.reply===2||
      u.parryCD>0&&(c.power||b.assist&&u.stamina>32||u.stamina<=18)||!block);
    if (dodge && preferRoll && roll(s,c,u,k,closeIn?'defend':b.archer || u.hp<u.maxHp*.3?'kite':'defend')) {
      if(c.exit)b.exitUntil=t+.24;
      c.guard=0;c.defend=t+.22+(1-skill)*(.51+r()*.56);
      c.backOff=0; c.next=t+.22;
      return true;
    }
    if (block) {
      // Freeze the last visible arrow position so a near miss cannot
      // rotate the guard (or the shoulder camera) behind the character.
      c.blocker=a.dy!==undefined ? {x:a.x,z:a.z} : c.threat;
      c.guard=t+Math.max(.04,c.eta)+.05+r()*.068;
      c.next=c.guard; c.backOff=0;
      c.defend=t+.19+(1-skill)*(.56+r()*.58);
      c.reply=0;
    }
  }
  // Stay mobile but keep hands free in the last frames before defence.
  // A cancelled tell immediately drops this hold.
  if(a&&c.reply&&t>=c.read&&c.eta<.24&&u.immune<c.eta&&!u.air&&
    !u.windup&&!u.casting&&t>=c.guard&&(b.assist||b.skill>.6)&&
    (!u.guardBreak&&u.stamina>4||!u.dashCD&&u.stamina>=22))return true;
  if(u.riposteTime&&u.riposteTarget===v&&t>=c.answer&&(!a||c.eta>.2))c.guard=0;
  if (t<c.guard && !u.windup && !u.guardBreak) {
    k.guard=true;
    // The wolf can already be behind the defender when its bite lands.
    const w=c.blocker;
    if (w && w!==v) k.yaw=u.yaw+limit(angle(Math.atan2(w.x-u.x,w.z-u.z)-u.yaw),.39);
    else if (v.cast?.kind==='wolf') k.yaw=Math.atan2(v.cast.fromX-u.x,v.cast.fromZ-u.z);
    return true;
  }
  return false;
}

function arrow(h,b,c,u,k,t,x,z,d) {
  // Sample target movement at human intervals; retain an aim round rather
  // than rapidly zooming the shoulder camera for individual arrows.
  k.aim=true;
  if (t<c.shot || u.attackCD || t<c.next || !h.sim.clear(u,c.v)) return;
  const v=c.v, r=h.rand;
  if(v.immune>d/52+.04||v.guardTime>0&&v.guardTime+d/52<.29)return;
  aimAhead(b,c,u,x,z);
  const miss=(.11-.096*b.skill)*(r()+r()-1);
  k.yaw=c.shotYaw+miss;
  k.pitch=c.shotPitch+(r()-.5)*(.068-.051*b.skill);
  k.attack=true;
  c.shots=(c.shots||0)+1;
  const bolt=u.hero==='leisun';
  c.nocked=t+(bolt?.125:.16);
  const pace=bolt?(c.shots%2?.413:.61):b.archer?.55:.81;
  c.shot=t+pace+(b.assist?.012:.035)+r()*(b.assist?.058:.11+(1-b.skill)*.42);
}

export function engage(h,b,u,k,t) {
  const v=k.target;
  const c=b.duel?.v===v ? b.duel : open(h,b,v,t,u);
  const x=v.x-u.x,z=v.z-u.z,d=Math.hypot(x,z);
  const high=Math.abs(v.y-u.y)>2;
  const bearing=Math.atan2(x,z);
  const turn=angle(bearing-u.yaw);
  k.yaw=u.yaw+limit(turn,.12+.119*b.skill);
  k.locked=true;
  if (t<c.ready) {
    // Let the new pilot find the current stride, guard or nocked arrow.
    if (b.assist) {
      k.guard=u.guard; k.aim=u.aim; k.sprint=u.sprinting;
      const n=Math.max(6.1,u.speed);
      k.dx=u.runX/n; k.dz=u.runZ/n;
    } else if(!u.air){
      // Take a measuring step on first sight. When already close, detach
      // sideways instead of running past the opponent or freezing.
      const close=d<4.5||b.archer&&d<8;
      const stride=close?.57:b.style==='rush'?.88:.52;
      const aim=bearing+c.side*(close?1.62+c.approach:c.approach);
      k.dx=stride*Math.sin(aim);
      k.dz=stride*Math.cos(aim);
    }
    return;
  }
  observe(h,b,c,u,t,d);
  readOpponent(b,c,u,t,d);
  const punish=t<c.punish || u.focusTime || v.stun || v.guardBreak;

  const exposed=b.assist && b.pack>=2 && d>6.8 && (u.hp<u.maxHp*.48 || u.stamina<28 || u.energy<100 && u.artsCD);
  // A bow that loses a few metres can take a retreating shot. Once steel
  // is drawn, finish that short exchange before opening distance again.
  const drawn=b.archer && (!u.chain||u.combo===4||u.attackCD>.4) && !u.focusTime;
  const ranged=high || exposed || (!b.canClose && d>4.6) ||
    (b.archer ? d>(u.aim?3.15:drawn?3.95:5.64) : d>(u.aim?10.4:13.8));
  survey(h.sim,b,c,u,t);
  c.exit=t<b.exitUntil && !u.air && d<7;
  feet(h,b,c,u,k,t,d,ranged);
  if (defend(h,b,c,u,k,t,d) || u.windup || u.casting) return;
  if (Math.abs(turn)>.53) return;
  if(answer(h.sim,c,u,k,t))return;
  if(takeOpening(h.sim,b,c,u,k,t,d))return;
  if(convert(h.sim,b,c,u,k,t,d))return;
  // Don't get trapped trading bolts outside a full melee ultimate's
  // radius. Close after an observed shot or roll, with the burst in hand.
  const archer=v.hero==='zhuguang'||v.hero==='leisun';
  const rush=b.assist&&u.energy>=100&&u.hero!=='zhuguang'&&archer&&d>6.9&&d<16.2&&
     t>c.ready+.31&&!high&&b.canClose&&!u.hookCD&&!u.air&&!u.attackCD&&t>=c.next&&
     !c.attack&&!c.exit&&!v.dash&&(v.aim||c.reading.open)&&h.sim.clear(u,v);
  if(rush){k.hook=true;c.next=t+.25;return}
  if(b.assist&&c.attack&&t>=c.read&&c.eta<.34&&u.immune<c.eta&&u.stamina<25&&
     !u.guardBreak&&!u.air)return;
  if(!u.focusTime&&!holdLink(c,u,t,d)&&link(h,b,c,u,k,t,d))return;
  if(c.exit && !u.focusTime){
    // Sweep a packed cluster if the weapon has an area cast. Otherwise
    // leave the pocket first, then counter from the side as they follow.
    if(!high && d<5.1 && (u.hero!=='yueying'||groupCast(b,u,v,d)))
      techniques(h,b,c,u,k,t,d,high);
    return;
  }
  if (u.followTime && !u.followTarget?.dead && !c.follow && u.stamina>=16) {
    c.follow=true;
    c.finish=h.rand()<(b.assist?.97:.21+.56*b.skill);
    c.followAt=t+.075+h.rand()*(b.assist?.074:.14);
  }
  if (!u.followTime || u.followTarget?.dead) c.follow=false;
  if (c.follow && c.finish) {
    if (t>=c.followAt && u.stamina>=16) k.jump=true;
    return;
  }
  // After earning the bird boon, vault a held guard or a recovering
  // group. Both jumps and the plunge use the normal player inputs.
  if (b.assist && h.sim.boons.has('bird') && d<4.2 && !u.focusTime) {
    if (u.air && t<c.vault && !u.extraJump && u.vy<5 && u.vy>0) {
      k.jump=true; return;
    }
    if (u.air && t<c.vault && !u.extraJump) return;
    if (!u.air && (!c.vault || t>c.vault+3) && !u.chain && !u.attackCD && !c.attack &&
        (v.guardTime>.31 || v.stun>.31 || c.pressure>1) && !h.sim.wind(u)) {
      k.jump=true; c.vault=t+.58; return;
    }
  }
  if (u.air && !u.attackCD && d<3.9 && u.y>v.y+2 && u.y-h.sim.floor(u.x,u.z)>2.65) {
    k.attack=true; return;
  }
  if (u.air && t<c.vault) return;
  if ((t<c.bait || t<c.backOff) && !punish) {
    // A rival taking a breather can cover the disengage. Sustained
    // pressure eventually turns this guard into a normal stamina block.
    if (t<c.cover && !u.guardBreak && u.stamina>26) { k.guard=true; return; }
    k.aim=ranged && u.aim;
    return;
  }

  if (u.focusTime && !high && d<5.88 && !u.attackCD && !u.air) {
    // The return cut commits for .175s. Arrive just after an opponent's
    // fresh guard or visible roll rather than handing them a free parry.
    if(u.focusTime>.42&&v.hero&&(v.guard&&v.guardTime<.145||v.dash>.09))return;
    k.attack=true; c.next=t+.4;
    return;
  }
  if(c.stride.move==='bait'||c.stride.move==='slip')return;
  // The grapple lands too close for the opening cut of the paired blades.
  // Approach on foot for a short window, then cross the last few metres
  // with X. Keep the grapple as a fallback if the opponent runs away.
  if(u.hero==='yueying'&&v.hero&&!high&&!u.artsCD&&!u.air&&!u.attackCD&&
     b.canClose&&!b.flank&&!u.chain&&t>=c.next&&t<c.ready+.53&&
     d>5.12&&d<10.27&&(!v.guard||v.guardTime>.26)&&!v.immune&&
     h.sim.clear(u,v)&&(b.assist||b.skill>.67)){
    if(d>7.87)return;
    k.arts=true;c.next=t+.39;
    return;
  }
  const keepDodge=b.assist&&(c.pressure>.35||t<b.crossfire||u.parryCD>.24||v.aim&&d>4.75&&!v.guard);
  if (!keepDodge&&!high && b.canClose && !c.attack && !punish && cross(h,b,c,u,k,t,d)) return;
  if (techniques(h,b,c,u,k,t,d,high)) return;
  const grapple=c.style==='rush'?6.5:c.style==='weave'?10.3:8.85;
  const trapped=b.assist&&b.pack>=2&&u.hp+u.armor<u.maxHp*.72;
  if (d>grapple && d<19 && !trapped&&!exposed && !u.hookCD && !u.air && !b.archer && !b.flank && !u.attackCD && b.canClose &&
      t>=c.next && (b.assist || t>c.ready+.43 && d<13) && h.sim.clear(u,v)) {
    k.hook=true; c.next=t+.24;
    return;
  }
  if (ranged||trapped&&d>7.8) {
    arrow(h,b,c,u,k,t,x,z,d); return;
  }
  const kit=weapon(u.hero),hit=u.chain?u.combo%4+1:1;
  const reach=startRange(c,u,hit-1);
  if (d>reach || u.air || u.attackCD || t<c.next || v.immune>.12 || !h.sim.clear(u,v)) return;
  if (v.guard && v.guardTime<.18 && b.skill>.58) return;
  k.attack=true;
  const r=h.rand,wait=kit.duration[hit-1];
  const pace=b.assist?1:c.style==='rush'?.63:c.style==='counter'?1.22:1;
  // Mix delayed catches with fast chains if the foe has been reacting
  // on the same beat. Leave the airborne follow-up window intact.
  const patient=(c.reading.wait>=2||c.slips>=2||c.reading.defences>=2)&&hit<=2&&!punish&&!c.reading.open&&u.hero!=='zhenyue';
  c.next=t+wait+pace*(.27-.25*b.skill)*r()+(patient?.09+.14*r():0);
  if (hit===4 || (!punish && hit<=2 && r()<(.41-.37*b.skill)*pace)) {
    c.backOff=c.next+.19+(1-b.skill)*(.73+r()*1.09);
    if (hit<4 && !b.assist && r()<(c.style==='counter'?.82:u.hero==='lingxiao'?.65:.36)) c.cover=Math.min(c.backOff,c.next+.46);
    if(t>=c.holdSide&&t-c.change>.31)c.side*=-1;
  }
}
