/** A short exchange on foot. All distances are in metres. The only outputs
 * are stick directions and intentions for the ordinary attack/guard buttons. */
import {weapon} from './footwork.js';

const clamp=(x,max)=>Math.max(-max,Math.min(max,x));
const smooth=x=>x*x*(3-2*x);

// Estimate the space the moving blade still has to cover. The weapon's
// step has an ease curve, so adding the whole lunge again near impact
// makes a short sword appear to have the reach of a spear.
export function bladeGap(w,u,d){
  if(!w.hero||!w.combo)return d-5.15;
  const left=Math.min(1,w.windup/(w.prep||w.windup));
  const yaw=w.slashYaw??w.yaw;
  const dx=(u.x-w.x)/Math.max(.01,d),dz=(u.z-w.z)/Math.max(.01,d);
  const line=Math.max(0,dx*Math.sin(yaw)+dz*Math.cos(yaw));
  const step=(w.stepIn||0)*smooth(left)*line;
  const run=clamp((w.runX||0)*dx+(w.runZ||0)*dz,5);
  return d-weapon(w.hero).reach[w.combo-1]-step-run*w.windup;
}

// Keep a margin for accelerating feet and steering early in a swing.
// A false alarm costs a roll, a parry and often the following counter.
export function threatens(w,u,d){
  if(!w.windup||d>7.2||Math.abs(w.y-u.y)>2.3)return false;
  const x=u.x-w.x,z=u.z-w.z,yaw=w.slashYaw??w.yaw;
  if(x*Math.sin(yaw)+z*Math.cos(yaw)<-.25*d)return false;
  return bladeGap(w,u,d)<.21+w.windup*9;
}

// Don't begin a full-distance attack based on one noisy velocity sample.
// Use the actual front foot and a fraction of the measured target travel.
export function startRange(c,u,i){
  const kit=weapon(u.hero);
  if(c.v.boss)return 4.74;
  const reach=kit.reach[i]-.025;
  if(!c.v.hero||c.attack||c.v.guard||c.v.dash)return reach;
  const drive=c.stride.move==='commit'||c.v.stun||c.v.guardBreak;
  const travel=clamp(c.closing*(c.track||.25),5)*kit.windup[i];
  const step=kit.step[i]*(drive?.68:.43);
  const lead=Math.min(.87,step+Math.min(.31,travel));
  if(drive||c.closing>1.7)return Math.min(5.18,reach+Math.max(0,lead));
  return reach;
}

// Check time in seconds, then stick pressure on retreat and on entry.
const timing={
  jianchen:{check:.16,retreat:.69,drive:.91},
  lingxiao:{check:.18,retreat:.91,drive:.82},
  yueying:{check:.115,retreat:.58,drive:1},
  zhenyue:{check:.215,retreat:.64,drive:.86}
};

function press(c,q,t){
  q.move='commit';
  q.until=t+.265;
  c.holdSide=Math.max(c.holdSide,t+.215);
}

// A single decision per exchange, never a new coin toss each tick.
// Step towards the opponent, check the lead foot, then spring back in
// on a guard release, roll landing, empty cut or confirmed contact.
export function exchangeStep(h,b,c,u,t,d){
  const q=c.stride,v=c.v,style=timing[u.hero];
  if(!style||!v.hero||!c.reading||u.air||u.windup||u.casting||c.exit||b.flank||
      !b.canClose||d>6.33||Math.abs(v.y-u.y)>2||c.pressure>.37||t<q.lane){
    q.move=null;
    return;
  }
  const r=c.reading,cut=u.lastClash;
  if(t>=q.until)q.move=null;
  if(u.focusTime||u.riposteTarget===v||u.openTime&&u.openTarget===v&&t>=c.openAt){
    if(q.move!=='commit')press(c,q,t);
    return;
  }
  if(v.windup){
    // An ordinary step can clear a blade poised at the very edge of its
    // reach. Wait for the observed tell. A late pursuit still gets a
    // normal guard/roll if we did not make enough space.
    if(c.attack===v&&t>=c.read&&c.reply&&v.windup>.045&&!c.double&&
        d>3.19&&bladeGap(v,u,d)>-.13-3.3*v.windup){
      q.move='slip';q.until=t+v.windup+.045;
    }
    return;
  }
  if(q.move==='slip')q.move=null;
  if(v.guard||v.dash){
    if(q.move==='bait')q.checked=true;
    if(q.move==='commit')q.move=null;
    return;
  }
  if(q.move==='bait'){
    if(q.checked||t>=q.breakAt||r.open||c.closing< -2.6){
      press(c,q,t);
      if(q.checked)c.bait=0;
    }
    return;
  }
  if(c.backOff>t||c.bait>t||c.retreat||t<c.guard)return;
  if(cut?.target===v&&cut!==q.contact&&cut.result==='hit'&&cut.combo&&cut.combo<4&&
      t-cut.at>.075&&t-cut.at<.48&&u.attackCD<.14){
    q.contact=cut;
    press(c,q,t);
  }
  if(r.open&&t>=r.returnAt&&q.move!=='commit')press(c,q,t);
  if(q.move||u.attackCD>.16||u.chain&&u.combo>=2&&u.combo<4||u.linkTime||v.beat||
      v.casting||v.air||v.aim||d<2.45||d>4.82||t<q.retry||u.stamina<26||
      v.hero==='leisun'||v.hero==='zhuguang')return;
  // Repeated blocks invite a delayed approach. An opponent who simply
  // backs up gets chased. The next attempt waits a full exchange.
  const wary=r.defences>0||r.wait>0;
  if(!wary&&d<3.12&&Math.abs(c.closing)<1.25)return;
  q.retry=t+1.64+style.check*2;
  const chance=wary?.84:c.style==='counter'?.64:c.style==='weave'?.43:.25;
  if(c.closing< -1.9||h.rand()>chance)return;
  q.move='bait';q.checked=false;
  q.breakAt=t+style.check+(wary?.055:.025);
  q.yieldAt=t+style.check*.31;
  q.until=q.breakAt+.23;
  c.holdSide=Math.max(c.holdSide,q.breakAt+.17);
}

// Apply these before wall/edge steering and the acceleration filter.
export function shapeStep(c,u,t,d,push,side,across,ideal){
  const q=c.stride,style=timing[u.hero];
  if(q.move==='slip'){
    q.push=-1;
    q.across=c.side*.26;
  }else if(q.move==='bait'){
    q.push=t<q.yieldAt&&d>3.46?.6:-style.retreat;
    q.across=c.side*(t<q.yieldAt?.35:.57);
  }else if(q.move==='commit'&&d>ideal+.19){
    q.push=Math.max(push,style.drive*Math.min(1,(d-ideal+.16)*.92));
    // After a roll the opponent's last velocity sample still contains
    // the dash. Don't snap to the other shoulder and immediately back.
    const lead=clamp(across*.09,.36);
    q.across=side*.59+lead*(lead*c.side<0&&d<4.75?.24:1);
  }else{
    q.push=push;
    q.across=side;
  }
}
