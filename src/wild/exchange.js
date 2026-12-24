/** A parry opens one reply against the attacker. The reply is still an
 * aimed weapon swing: a turn, wall, dodge or interruption can beat it. */
export const replyTime=.86;
export const openingTime=.55;

// A near miss belongs to the original opponent. A sustained guard can
// also turn a heavy cut, provided it didn't break. No reward for missing
// across the map, swinging through walls or hitting a different opponent.
export function offerOpening(s,attacker,defender){
  if(!defender?.hero||defender.dead||attacker.dead||defender.guardBreak||
    Math.abs(attacker.y-defender.y)>2||Math.hypot(attacker.x-defender.x,attacker.z-defender.z)>5.25||
    !s.clear(defender,attacker))return;
  defender.opened=s.tick;
  defender.openTime=openingTime;
  defender.openTarget=attacker;
}

export function canPursue(s,u,v,yaw){
  if(!u.openTime||!v||v.dead||u.openTarget!==v||u.air||u.guardBreak||u.focusTime||
    u.riposteTime||u.bridge||u.combo===3&&u.chain||Math.abs(u.y-v.y)>2)return false;
  const x=v.x-u.x,z=v.z-u.z,d=Math.hypot(x,z);
  return d<=(u.hero==='lingxiao'?5.24:4.83)&&x*Math.sin(yaw)+z*Math.cos(yaw)>.78*d&&s.clear(u,v);
}
export const replies={
  jianchen:{name:'截锋',reach:5.1,wind:.108,recover:.31,step:2.12},
  yueying: {name:'燕返',reach:5.2,wind:.095,recover:.26,step:2.33},
  lingxiao:{name:'回马枪',reach:5.9,wind:.14,recover:.36,step:2.36},
  zhenyue: {name:'崩山',reach:5.0,wind:.16,recover:.42,step:1.85},
  zhuguang:{name:'退弦',reach:4.7,wind:.12,recover:.30,step:1.51},
  leisun:  {name:'飞隼',reach:4.9,wind:.11,recover:.28,step:1.68}
};

export function canReply(s,u,yaw){
  const v=u.riposteTarget;
  if(!u.riposteTime||u.air||!v||v.dead||Math.abs(v.y-u.y)>2)return false;
  const dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz);
  return d<=replies[u.hero].reach && dx*Math.sin(yaw)+dz*Math.cos(yaw)>.62*d && s.clear(u,v);
}

export function rewardReply(s,u,v){
  switch(u.hero){
    case 'jianchen': u.artsCD=Math.max(0,u.artsCD-1.25);break;
    case 'yueying': u.dashCD=0;break;
    case 'lingxiao':
      if(v.hero&&!v.brace&&!v.hook){v.air=true;v.vy=5.4}
      break;
    case 'zhenyue':
      if(v.hero){s.spend(v,24);if(!v.stamina)v.guardBreak=1.1}
      break;
    case 'zhuguang':
    case 'leisun': {
      // A bow recoils straight back. A crossbow slides off the line
      // towards the shooter's current shoulder, with normal wall resolution.
      const side=u.runX*Math.cos(u.yaw)-u.runZ*Math.sin(u.yaw);
      const dir=u.yaw+Math.PI+(u.hero==='leisun'?(side<0?1:-1):0);
      u.knockX=17*Math.sin(dir);u.knockZ=17*Math.cos(dir);
      break;
    }
  }
}

// Keep the primary target when one swing catches several opponents.
// Only weapon contact can lead into a skill. A volley cannot feed itself.
export function clash(s,u,target,result,combo=0){
  if(!u?.hero)return;
  if(combo&&u.lastClash?.at===s.time&&u.lastClash.target===u.cutTarget&&target!==u.cutTarget)return;
  u.lastClash={at:s.time,target,result,combo};
}
export function takeWeave(s,u){
  const c=u.lastClash;
  if(!c||c.result!=='hit'||c.spent||s.time-c.at>.46||c.target.dead)return null;
  c.spent=true;
  return c.target;
}

// Aim a locked shot a little ahead of a run. Both pilots get the same
// assistance. Commit once, so a reversal after release evades the line.
export function leadPoint(s,u,v,delay){
  if(!v||v.dash||v.air||v.hook||v.stun||v.flow||!v.vx&&!v.vz)return v;
  const dx=v.vx||0,dz=v.vz||0;
  const speed=Math.hypot(dx,dz),distance=Math.hypot(v.x-u.x,v.z-u.z);
  if(speed<1.45||distance<3.5)return v;
  const t=Math.min(delay,Math.min(distance*.19,1.86)/speed);
  const p={x:v.x+t*dx,z:v.z+t*dz,y:v.y,boss:v.boss};
  return s.clear(u,p)&&!s.solid(p.x,p.y+1,p.z,.25)?p:v;
}
