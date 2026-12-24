import {canReply} from './exchange.js';
import {groupCast} from './priority.js';
import {linkWindow} from './links.js';

// Per-bout memory. Read visible actions and actual weapon outcomes only.
// No predicted inputs, enemy stamina, spell timers or future hit tests.
export function observe(h,b,c,u,t,d){
  const v=c.v;
  if(t>=c.lead){
    const x=Math.min(10,Math.max(-10,v.vx||0)),z=Math.min(10,Math.max(-10,v.vz||0));
    // Reduce lead on a reversal. A consistent run is easier to anticipate.
    const consistent=x*c.vx+z*c.vz>3;
    c.track=consistent?Math.min(1,(c.track||0)+.42):.24;
    c.vx=x;c.vz=z;
    c.closing=-((v.x-u.x)*x+(v.z-u.z)*z)/Math.max(.1,d);
    c.lead=t+.21-.13*b.skill;
  }
  if(v.guard&&!c.held){
    c.blocks=Math.min(3,(c.blocks||0)+1);
    if(d<5.3&&!u.windup&&h.rand()<.31+.53*b.skill)
      c.bait=t+.21+h.rand()*.14;
  }
  if(v.dash&&!c.evading){
    c.slips=Math.min(3,(c.slips||0)+1);
    c.escape=t;
  }
  c.evading=!!v.dash;c.held=!!v.guard;
  if(t>=(c.forget??0)){
    c.forget=t+4.2;
    c.slips=Math.max(0,(c.slips||0)-1);
    c.blocks=Math.max(0,(c.blocks||0)-1);
  }
  const contact=u.lastClash;
  if(contact&&contact!==c.seen&&t-contact.at<.46){
    c.seen=contact;
    if(contact.target===v||!contact.target){
      const recoil=(1-b.skill)*.14;
      if(contact.result==='hit'){
        // Wait for contact, then cut the recovery with a skill if it
        // fits this weapon. Leave enough frames to see both actions.
        c.cancel=contact.at+.088+recoil+h.rand()*.058;
        if(contact.combo&&contact.combo<4&&b.skill>.58)c.backOff=0;
      }else if(contact.result==='guard'||contact.result==='parry'){
        if(u.hero==='zhenyue'&&contact.result==='guard'){
          c.backOff=c.bait=0; // continue the stamina break
        }else{
          c.bait=t+.17+recoil+h.rand()*.14;
          c.cover=t+.14+recoil;
          c.backOff=c.bait;
        }
      }else if(contact.combo){
        // Don't blindly complete a four-hit string after a missed cut.
        c.backOff=t+.15+recoil;
        c.next=Math.max(c.next,c.backOff);
      }
    }
  }
  if(v.lastClash&&v.lastClash!==c.readCut&&v.lastClash.result==='miss'&&d<5.8){
    c.readCut=v.lastClash;
    c.openAt=v.lastClash.at+.21-.11*b.skill;
    c.openUntil=v.lastClash.at+.42;
  }
  if(u.riposteTime&&c.parried!==u.riposteTarget){
    c.parried=u.riposteTarget;
    c.answer=t+.09+.16*(1-b.skill)+h.rand()*.07;
  }
  if(!u.riposteTime)c.parried=null;
  if(t>=c.openAt&&t<c.openUntil||u.riposteTime&&u.riposteTarget===v)c.punish=t+.16;
  if(t<c.punish||u.focusTime||v.stun||v.guardBreak){
    c.backOff=c.bait=0;
  }
}

export function answer(s,c,u,k,t){
  if(!u.riposteTime||u.riposteTarget!==c.v||!canReply(s,u,k.yaw))return false;
  if(t<c.answer||c.v.immune>.09)return true;
  c.guard=0;c.next=t+.2;
  k.aim=k.guard=false;k.attack=true;
  return true;
}

// The weapon determines which part of an exchange is worth committing to.
// X and R consume the same inputs, costs and recovery as manual play.
export function techniques(h,b,c,u,k,t,d,high){
  const v=c.v,hero=u.hero;
  if(u.air||v.immune>.18||u.linkTime&&u.artHeld||t<c.nocked)return false;
  const x=!u.artsCD&&!u.linkTime, r=u.energy>=100&&t>=c.reserve;
  if(!x&&!r)return false;
  const hit=u.lastClash;
  const confirm=hit?.target===v&&hit.result==='hit'&&!hit.spent&&t-hit.at<=.46&&t>=c.cancel;
  if((u.attackCD||t<c.next)&&!confirm)return false;
  const exposed=v.stun||v.guardBreak||v.cast||t<c.punish||t-c.escape<.57;
  const group=groupCast(b,u,v,d)||c.pressure>1;
  const hard=v.guardTime>.3;
  const urgency=group||exposed||u.hp<u.maxHp*.28;
  if(u.bridge&&u.bridge===v&&d<4.12&&!group&&u.hp>u.maxHp*.22)return false;
  if(v.guardTime>0&&!hard&&!group)return false;
  const chain=u.chain&&u.combo<4&&d<4.1;
  const wait=t-c.ready;
  const fresh=wait>.89-.68*b.skill;
  const committed=confirm||urgency||hard||wait>1.36-.72*b.skill;
  const breach=c.closing>2.8;
  const chase=c.closing<-2.6;
  const beat=confirm&&hit.combo;
  let opener=false,finish=false;
  switch(hero){
    case 'jianchen':
      // Two fast cuts into the sword fan, or send swords after a runner.
      opener=d<15&&(d>4.35&&fresh||chase||beat===2||exposed||wait>1.34&&!chain);
      finish=!high&&d<5.46&&(urgency||beat>=3||!chain&&committed);
      break;
    case 'yueying':
      // Leave space for the return path. Cut across a shield rather than
      // committing to the same face again. Use R as the second crossing.
      opener=!high&&d>3.62&&d<7.94&&(fresh||exposed||chase||hard);
      finish=!high&&d<8.12&&(urgency||beat>=2||hard||committed&&!x);
      break;
    case 'lingxiao':
      // Intercept a rush at the point of the spear, then chase the launch.
      opener=!high&&d<4.94&&(breach||beat===1||group||exposed||fresh&&!chain);
      finish=!high&&d<6.28&&(group||v.air||beat>=2||committed&&!chain);
      break;
    case 'zhenyue':
      // Close the last few metres with the hammer. A sustained block or
      // multiple opponents are worth spending the second shock wave on.
      opener=!high&&b.canClose&&d<6.32&&(hard||d>3.56&&fresh||beat===2||exposed||wait>1.46);
      finish=!high&&d<5.64&&(group||hard||beat>=3||committed&&!x);
      break;
    case 'zhuguang':
      // The first arrow tests movement. Hold the retreating fan for a
      // pursuit, and anchor the rain where a committed run is heading.
      opener=d>3.7&&d<18&&(confirm||breach||exposed||wait>.71);
      finish=d<17&&(group||exposed||confirm&&!x||wait>1.06);
      break;
    case 'leisun':
      // Fire in pairs across a lane, overload it with X. R is a close
      // defence against a diver, never a long-distance ground target.
      opener=d>3.04&&d<16.8&&(breach||exposed||confirm&&c.shots>=2||wait>1.02);
      finish=!high&&d<5.71&&(breach||group||confirm||committed);
      break;
  }
  if(chain&&u.combo===3&&!group&&!hard&&d<3.98&&u.hp>u.maxHp*.22)return false;
  if(chain&&u.combo<=2&&!group&&!hard&&d<3.45&&!x&&!b.archer&&u.hp>u.maxHp*.36)return false;
  const useUlt=r&&finish&&(group||!x||!opener||u.hp<u.maxHp*.32||hero==='leisun');
  if(!useUlt&&!(opener&&x)||!h.sim.clear(u,v))return false;
  if(useUlt){
    k.ult=true;c.next=t+.48;c.reserve=t+1.35+(1-b.skill)*6.4;
  }else{
    k.arts=true;c.next=t+(hero==='yueying'?.26:hero==='lingxiao'?.3:.39);
  }
  c.backOff=0;
  c.shots=0;
  return true;
}

// Give a loaded link a purpose beyond repeating X immediately. Keep a short
// opportunity to use a normal attack first or to wait out a fresh guard.
export function holdLink(c,u,t,d){
  if(t<c.nocked||u.lastClash?.combo&&t-u.lastClash.at<.085)return true;
  if(!u.linkTime||u.linkTime<.59||c.v.stun||c.v.guardBreak||c.pressure>.62)return false;
  const elapsed=linkWindow-u.linkTime;
  switch(u.hero){
    case 'zhuguang':return d>7.6&&c.closing<2.5&&elapsed<.83;
    case 'leisun':return d>6&&elapsed<.38;
    case 'jianchen':return d<3.4&&elapsed<.42&&!u.chain;
    case 'zhenyue':return d<3.26&&elapsed<.5&&!u.chain;
    case 'lingxiao':return d<2.72&&elapsed<.38;
    case 'yueying':return c.v.guard&&elapsed<.42;
  }
  return false;
}
