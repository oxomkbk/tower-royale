import {bufferTaps,takeTap} from './auto.js';
import {canReply,canPursue} from './exchange.js';

// All deadlines are in simulation time. A key press is a request, never
// permission to cancel stun, skip stamina costs or open a second parry.
export function routeHands(s,p,a){
  const u=s.me,q=p.queue,b=p.pending,t=s.time;
  const next=1/60;
  bufferTaps(s,q,b);
  if(q.has('dash')){
    // Snapshot world direction. A quick stick flick is often already
    // centred when the previous action finally lets the dodge through.
    b.dx=a.dx;b.dz=a.dz;
  }
  if(q.has('guard'))b.block=t+.16;
  if(takeTap(s,b,'dash')){
    if(Math.hypot(a.dx,a.dz)<.15){a.dx=b.dx||0;a.dz=b.dz||0}
    a.dash=true;
    delete b.block;delete b.brace;
    return;
  }
  if(u.dead||u.stun>next||u.hook||u.flow||u.diving||u.dash>next||
    u.windup>next||u.casting>next)return;

  if(b.block>=t&&u.guardBreak<=next&&u.stamina>1){
    b.brace=t+.096;
    delete b.block;
  }
  // An intentional new cut releases a tapped guard. A held guard stays
  // up until the sim confirms an actual opportunity against that opponent.
  if(q.has('attack')&&!q.has('guard')&&!p.keys.has('guard'))delete b.brace;
  a.guard=!!(p.keys.has('guard')||b.brace>=t);
  a.use=takeTap(s,b,'use');a.heal=takeTap(s,b,'heal');
  a.jump=takeTap(s,b,'jump');
  if(u.followTime>next&&a.jump&&u.stamina>=16)return;

  // Mirror Arena.act's exclusive actions. In particular, don't consume
  // a cut pressed just after X, while shielding or in the same tick as R.
  if(!u.artHeld&&takeTap(s,b,'arts'))a.arts=true;
  else if(u.hookCD<=next&&takeTap(s,b,'hook'))a.hook=true;
  else if(u.energy>=100&&takeTap(s,b,'ult'))a.ult=true;
  if(a.arts||a.hook||a.ult){
    delete b.brace;
    a.guard=false;
    return;
  }
  if(!(p.keys.has('attack')||b.attack>=t))return;
  const yaw=a.target?Math.atan2(a.target.x-u.x,a.target.z-u.z):a.yaw;
  const reply=!a.aim&&u.riposteTime>next&&canReply(s,u,yaw);
  const chase=!a.aim&&u.openTime>next&&u.attackCD<=.13+next&&canPursue(s,u,a.target||u.openTarget,yaw);
  if(!reply&&!chase&&(a.guard||u.attackCD>next))return;
  a.attack=true;
  if(!a.target&&(reply||chase))a.target=reply?u.riposteTarget:u.openTarget;
  delete b.attack;delete b.brace;
}
