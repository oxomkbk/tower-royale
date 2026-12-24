/** Local combat steering. Ranges in metres, sweep in radians.
 * Decisions are expressed only through the same stick and button inputs
 * as manual control. Never write rival positions or cancel their recovery. */
import {isWalkable} from '../sim/nav.js';
import {segDist,walkSdf} from '../sim/map.js';
import {linkReady} from './links.js';
import {exchangeStep,shapeStep} from './sparring.js';

const profiles={
  jianchen:{reach:2.41,pace:.83,sweep:1.02,pull:.49,lead:.22},
  lingxiao:{reach:2.92,pace:.75,sweep:.78,pull:.93,lead:.34},
  yueying:{reach:2.26,pace:1,sweep:1.3,pull:.32,lead:.28},
  zhuguang:{reach:2.49,pace:.92,sweep:.76,pull:1.17,lead:.32,bow:10.4},
  zhenyue:{reach:2.32,pace:.67,sweep:.81,pull:.63,lead:.27},
  leisun:{reach:2.57,pace:.98,sweep:.9,pull:.67,lead:.22,bow:7.3}
};
const bound=(x,r=1)=>Math.max(-r,Math.min(r,x));
const unit=x=>Math.max(0,Math.min(1,x));

// Spend the distance in a single passing step, then plant and choose
// another line. The timer is only a fallback for an interrupted stride.
// Never reverse in the middle of an attacking wind-up or a forced exit.
function weightShift(h,b,c,u,t,d,style,kite,across){
  const q=c.stride??={last:t,side:0,shot:0,release:-2,bank:0,lane:0,move:null,until:0,retry:0};
  // Dashing, flight or a stun can leave an old wall detour at our back.
  if(t-q.last>.142){q.dx=undefined;q.lane=0;q.side=0;q.move=null}
  const dt=q.dt=Math.min(.05,t-q.last);
  q.last=t;
  const v=c.v;
  if(c.shot!==q.shot){q.shot=c.shot;q.release=t}
  const age=t-q.release;
  const passing=(u.runX*(v.z-u.z)-u.runZ*(v.x-u.x))/Math.max(d,.1);
  q.bank+=Math.max(0,passing*q.side)*dt;
  const end=q.bank>q.span||t>=c.turn||kite&&age<.08&&q.bank>1.38;
  const reset=end&&t>c.holdSide&&!u.windup&&!u.casting&&!u.air&&!b.flank&&!c.exit;
  if(reset&&q.side===c.side&&!kite&&q.bank<q.span*.52&&t-q.started<1.36){
    // Don't turn back before the outside foot has covered enough ground.
    c.turn=t+.28;
    return style.pace*.82;
  }
  if(q.side!==c.side||reset){
    const free=t>=c.holdSide&&!b.flank&&c.pressure<.3;
    // Meet a moving target on their new line. A guard or a wall can
    // dictate the other shoulder, but don't automatically mirror a feint.
    if(free&&Math.abs(across)>2.9&&d>4.8&&(!q.side||q.bank<3.1)){
      c.side=Math.sign(across);
    }else if(reset&&free&&q.side===c.side)c.side=-q.side;
    q.started=t;
    q.side=c.side;q.bank=0;c.change=t;
    q.span=Math.min(3.9,Math.max(1.52,d*style.sweep*(b.assist?.87:1)))*(.85+h.rand()*.27);
    c.turn=t+.74+.43*h.rand()+(kite?.22:0);
  }
  const pushOff=unit((t-c.change)/.119);
  const plant=unit((q.span-q.bank)/.47);
  let drive=u.windup?.6:u.casting?.82:u.beat?1.1:1;
  if(kite){
    // Release, move off the previous firing line, settle to aim.
    // The short bow has a briefer recovery and draws while moving.
    const bolt=u.hero==='leisun';
    const nock=q.shot>0?unit((q.shot-t)/(.17+(bolt?0:.08))):1;
    drive=age<(bolt?.24:.32)?1.19:(bolt?.54:.34)+nock*.59;
  }
  return style.pace*drive*(.58+.42*Math.min(pushOff,plant));
}

const detours=[[.707,.707],[.707,-.707],[0,1],[0,-1],[-.707,.707],[-.707,-.707],[-1,0]];
function clearStep(u,x,z,deck){
  const dx=u.x+x,dz=u.z+z;
  if(deck)return Math.hypot(dx-deck.x,dz-deck.z)<deck.r-.13;
  // A one metre nav cell can straddle a curved river bank. Check the
  // same sub-cell clearance field used by Arena's movement solver.
  const mx=u.x+x*.48,mz=u.z+z*.48;
  return isWalkable(dx,dz)&&isWalkable(mx,mz)&&walkSdf(dx,dz)<-.59&&walkSdf(mx,mz)<-.51;
}

// Try a short slide before abandoning the intended point. Prefer a
// lane that preserves reach and sight; never run a full path search.
function steer(s,c,u,k,t,reach,kite){
  const q=c.stride;
  if(u.air){q.lane=0;q.dx=undefined;return}
  const deck=u.y>3&&s.peaks.find(p=>Math.abs(p.y-u.y)<.2&&Math.hypot(u.x-p.x,u.z-p.z)<p.r);
  if(c.exit&&!u.windup&&clearStep(u,k.dx*.93,k.dz*.93,deck)){
    q.lane=0;q.dx=undefined;return;
  }
  if(t<q.lane&&clearStep(u,q.x*.91,q.z*.91,deck)){
    k.dx=q.x;k.dz=q.z;k.sprint=false;
  }else{
    const span=k.sprint?2.45:kite?1.43:1.75;
    const dx=k.dx*span,dz=k.dz*span;
    if(!clearStep(u,dx,dz,deck)){
      let best=-Infinity;
      const v=c.v,tx=v.x+bound(c.vx*.2,1.3),tz=v.z+bound(c.vz*.2,1.3);
      for(const [f,r] of detours){
        const x=dx*f+dz*r*c.side,z=dz*f-dx*r*c.side;
        if(!clearStep(u,x,z,deck))continue;
        const px=u.x+x,pz=u.z+z;
        const room=Math.hypot(tx-px,tz-pz);
        const margin=s.zone.r-Math.hypot(s.zone.x-px,s.zone.z-pz);
        let score=1.36*f-.36*Math.abs(room-reach)+Math.min(0,margin-.48)*2.2;
        if(room<1.61)score-=2.4;
        if(clearStep(u,x*1.4,z*1.4,deck))score+=.52;
        if(score>best&&kite&&!s.clear({x:px,y:u.y,z:pz},v))score-=2.1;
        if(score>best){q.x=x/span;q.z=z/span;best=score}
      }
      if(best>-Infinity){
        k.dx=q.x;k.dz=q.z;k.sprint=false;q.lane=t+.265;
        const lateral=(v.z-u.z)*q.x-(v.x-u.x)*q.z;
        if(lateral*c.side<0)c.side=-c.side;
        c.holdSide=t+.38;
      }else if(deck){
        k.dx=(deck.x-u.x)/deck.r;k.dz=(deck.z-u.z)/deck.r;
      }
    }
  }
  // Pivot across a few simulation ticks. Dash/guard decisions later in
  // the input pass can still replace these ordinary walking directions.
  if(q.dx!==undefined&&q.dt>0&&clearStep(u,q.dx*.71,q.dz*.71,deck)){
    const dx=k.dx-q.dx,dz=k.dz-q.dz;
    const turn=unit(q.dt*16/Math.max(.001,Math.hypot(dx,dz)));
    k.dx=q.dx+turn*dx;k.dz=q.dz+turn*dz;
  }
  q.dx=k.dx;q.dz=k.dz;
}

// Read the outcome of a completed swing, never the rival's next input.
// Walk around a guard, pursue a missed pass obliquely, or recover outside
// the return arc of the blade that just parried us.
function answer(c,u,t,x,z,d,kite){
  const hit=u.lastClash,v=c.v;
  if(!hit||hit.target&&hit.target!==v)return;
  const age=t-hit.at;
  if(age<.085||age>(hit.result==='parry'?1.07:.43))return;
  if(hit.result==='guard'&&t>=c.holdSide&&c.pressure<.33){
    const shoulder=Math.sin(v.yaw)*z-Math.cos(v.yaw)*x;
    if(Math.abs(shoulder)>.28)c.side=-Math.sign(shoulder);
    c.holdSide=t+.39;
  }
  if(!kite&&d<6.7)return hit.result;
}

// Arena adds its own measured lunge on top of the stick. Account for
// the part still to come before committing the hips, especially on a
// slow fourth strike. A closing foe needs space; a runner needs pursuit.
function loadCut(u,d,ideal,closing){
  const left=unit(u.windup/u.prep);
  const step=u.stepIn*left*left*(3-2*left);
  const contact=d+closing*u.windup-step;
  const drive=bound((contact-ideal+.25)*1.16);
  if(d>ideal+.21&&closing>-.9)return Math.max(drive,.23);
  return Math.max(-.56,drive);
}

export function feet(h,b,c,u,k,t,d,ranged){
  const v=c.v;
  const x=(v.x-u.x)/Math.max(d,.01),z=(v.z-u.z)/Math.max(d,.01);
  const style=profiles[u.hero]||profiles.jianchen;
  // A missed attack can leave the opponent just outside pursuit range.
  // Step in only after the miss has been observed. Keep the bow out at
  // distance and leave an existing third beat free to finish its chain.
  const opening=u.openTime>0&&u.openTarget===v&&t>=c.openAt&&!v.guard&&
    !u.bridge&&!(u.chain&&u.combo===3)&&!u.guardBreak&&u.attackCD<u.openTime+.13&&
    (!b.archer||d<=3.48);
  const punish=u.riposteTime>0&&u.riposteTarget===v||opening;
  const loading=u.windup>0&&u.cutTarget===v;
  const kite=style.bow&&ranged&&!u.focusTime&&!punish&&!loading;
  const clash=answer(c,u,t,x,z,d,kite);
  const across=bound(c.vx*z-c.vz*x,7);
  const closing=bound(c.vx*x+c.vz*z,6);
  const stride=weightShift(h,b,c,u,t,d,style,kite,across);
  const q=c.stride;
  if(u.stamina<16)c.retreat=true;
  if(u.stamina>43||v.stun||u.focusTime)c.retreat=false;
  exchangeStep(h,b,c,u,t,d);
  const flank=b.flank&&d>3.25&&!v.stun&&!u.focusTime&&!punish&&!loading;
  const space=!loading&&!punish&&(c.retreat||c.backOff>t||c.bait>t||clash==='parry');
  const thunder=u.hero==='leisun'&&u.energy>=100&&t>=c.reserve;
  const ideal=v.boss?3.38:style.reach;
  const reach=kite?(thunder?4.96:style.bow):space?4.22+style.pull:flank?3.12:ideal;
  const forecast=style.lead*(.53+.47*b.skill);
  let push=bound((d-reach+closing*(space?.06:forecast))*.88);
  if(kite&&!thunder){
    // A retreating shot is for making room, not backing into a wall
    // when the target is already outside the desired firing distance.
    const recoil=unit(1-(t-q.release)/(u.hero==='leisun'?.32:.37));
    push=bound(push-recoil*style.pull*unit(reach+1.45-d));
    if(recoil>0&&d<reach+.42)push=Math.min(push,-recoil*style.pull*.81);
  }else if(!space&&!loading&&d<ideal+.52){
    // Push off the forward leg as the cut lands. Spears recover out to
    // the tip; twin blades transfer into the next attack more directly.
    if(u.beat&&!u.windup&&u.attackCD>.12&&!v.stun&&closing<2.2)
      push=Math.min(push,-style.pull*.85);
  }
  const closingIn=d>4.6&&!kite&&!space&&Math.abs(push)>.82;
  const approach=t<c.opening&&b.canClose?c.approach+.18:.34;
  let side=flank?b.side*.87:c.side*(closingIn?approach:
    (c.pressure>.42||v.guard||c.bait>t)?Math.max(.82,stride):stride);
  if(!flank&&!space&&c.pressure<.42){
    const lead=bound(across*forecast*.46,.78);
    const line=unit((d-3.3)/2.35);
    side=side*(1-line*Math.abs(lead)*.49)+line*lead;
  }
  if(loading){
    push=loadCut(u,d,ideal,closing);
    // Meet the visible lateral travel without rotating the last part
    // of the blade's arc. Late side changes still beat the swing.
    const catchUp=unit((d-2.25)*.74)*unit(u.windup/.1);
    side=side*(1-.49*catchUp)+bound(across*.135,.72)*catchUp;
  }else if(!c.exit&&!kite){
    if(punish&&d>ideal+.3){
      push=Math.max(push,.88);
      side=side*.42+bound(across*.09,.4);
    }else if(clash==='guard'||c.bait>t){
      side=c.side*.97;
      if(d<3.04)push=Math.min(push,-.36);
    }else if(!space&&(clash==='dodge'||clash==='miss')&&d>ideal+.42){
      side=bound(side*.46+across*.118);
      push=Math.max(push,.74);
    }else if(!space&&(clash==='hit'||t<c.punish)&&d>ideal+.27&&(v.stun||closing>1.74||v.guardBreak)){
      // Chase a connected cut diagonally before the next beat. Retain
      // enough side travel to get past a guard if the victim recovers.
      push=Math.max(push,.78);
      side=side*.68+bound(across*.095,.41);
    }
  }
  if(q.move){
    shapeStep(c,u,t,d,push,side,across,ideal);
    push=q.push;side=q.across;
  }
  // A crossing roll and the velocity sample just after it can disagree.
  // Reduce the old lead while the feet are planted for the counter.
  if(!kite&&!c.exit&&!flank&&d<5.18&&side*c.side<-.12&&
      (loading||t-c.escape<.38))side=-.12*c.side;
  if(c.shoulder&&!loading&&!c.exit&&!punish&&d>3.35&&t>=q.lane){
    const clear=unit(Math.abs(c.shoulder)*1.6);
    side=side*(1-clear)+Math.sign(c.shoulder)*.93*clear;
  }
  // Keep the shoulder camera stable at arm's length. Increase radial
  // separation instead of accelerating through a crossing opponent.
  if(d<4.5){
    const turn=(b.assist?.214:.266)*(1+bound(across*Math.sign(side)*.046,.24));
    side=bound(side,.11+turn*d);
    if(d<1.92&&Math.abs(across)>3)push=Math.min(push,-.48);
  }
  const crowd=!(u.windup||u.air);
  const dx=x*push+z*side+(crowd?c.separateX:0);
  const dz=z*push-x*side+(crowd?c.separateZ:0);
  const n=Math.max(1,Math.hypot(dx,dz));
  k.dx=dx/n;k.dz=dz/n;
  k.sprint=push>.83&&d>6&&u.stamina>43;
  if(c.exit&&(!loading||d<=ideal+.3)){k.dx=b.exitX;k.dz=b.exitZ;k.sprint=u.stamina>30}
  steer(h.sim,c,u,k,t,reach,kite);
}

// Link only after the first technique actually made contact. A defensive
// input, a launcher chase and the current target all take precedence over
// an opportunistic second strike.
export function link(h,b,c,u,k,t,d){
  if(!linkReady(u)||u.followTime||c.exit&&!b.archer)return false;
  const v=c.v,orig=u.linkOrigin;
  if(c.link!==orig){
    c.link=orig;
    c.linkAt=t+(b.assist?.115:.23+(1-b.skill)*.32)+h.rand()*.14;
  }
  if((t<c.linkAt&&u.linkTime>.22)||v.immune>.12||(v.guardTime>0&&v.guardTime<.26)||
    Math.abs(v.y-u.y)>2.25||!h.sim.clear(u,v))return false;
  if(u.stamina<28&&(c.pressure>.4||c.attack)&&u.hp>u.maxHp*.3)return false;
  const moon=u.hero==='yueying';
  if(moon){
    if(!orig||segDist(v.x,v.z,u.x,u.z,orig.x,orig.z)>1.94||
       !h.sim.clear(u,orig)||Math.hypot(orig.x-h.sim.zone.x,orig.z-h.sim.zone.z)>h.sim.zone.r)return false;
  }else if(b.archer){
    if(d>(u.hero==='leisun'?17.4:18)||d<2.85)return false;
  }else {
    const reach=u.hero==='zhenyue'?6.15:u.hero==='lingxiao'?6.9:7.7;
    if(d>reach||d<1.92||!b.canClose)return false;
    if(!v.stun && u.combo===3 && u.chain && d<=3.8 && u.linkTime>.67)return false;
  }
  k.arts=true;
  c.next=t+.36;
  c.backOff=0;
  c.holdSide=t+.43;
  return true;
}
