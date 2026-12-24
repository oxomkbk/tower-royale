/** Combat reads are made from poses and resolved contacts. A read survives
 * losing the lock, but it ages even when the opponent is out of sight. */
import {weapon} from './footwork.js';
import {canPursue} from './exchange.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(u,v)=>Math.atan2(v.x-u.x,v.z-u.z);
const limit=(v,m)=>Math.max(-m,Math.min(m,v));

export function readOpponent(b,c,u,t,d){
  const v=c.v;
  const book=b.history??=new WeakMap();
  let r=book.get(v);
  if(!r||t-r.seen>5){
    r={seen:t,roll:-5,shield:-5,block:-5,returnAt:0,defences:0,wait:0};
    book.set(v,r);
  }
  c.reading=r;
  if(v.dash&&!v.shadowStep&&!r.rolling){
    r.roll=t;
    // Wait for the landing instead of wasting a cast on an invulnerable roll.
    r.returnAt=t+Math.min(.23,v.dash+.02);
  }
  r.rolling=!!v.dash;
  if(v.guard&&!r.raised){r.block=t;r.wait=Math.min(3,r.wait+1)}
  r.raised=!!v.guard;
  if(t-r.block>2.4)r.wait=0;
  const h=u.lastClash;
  if(h&&h!==r.clash&&h.target===v&&t-h.at<.48){
    r.clash=h;
    if(h.result==='parry')r.shield=h.at;
    if(h.result==='parry'||h.result==='dodge'||h.result==='guard')r.defences=Math.min(3,r.defences+1);
    if(h.result==='hit')r.defences=Math.max(0,r.defences-1);
  }
  // A just-seen escape, missed finisher or spent guard changes the
  // follow-up; no reading the other character's cooldowns or input.
  r.open=(t>=r.returnAt&&t-r.roll<(v.hero==='yueying'?.57:.96))||
    t-r.shield<1.17||v.guardBreak>0||v.stun>.09||
    (v.lastClash?.result==='miss'&&t-v.lastClash.at<.39&&d<5.7);
  r.seen=t;
}

// When two telegraphs overlap, save the dodge until it can cover both.
// Nearby enemies are the ones already seen by the normal perception pass.
export function extraBlades(c,u){
  let count=0,latest=0;
  const check=w=>{
    if(!w||w===c.threat||w.dead||!w.windup||w.windup>.32)return;
    if(gap(u,w)>4.9||Math.cos(face(w,u)-(w.slashYaw??w.yaw))<-.16)return;
    count++;latest=Math.max(latest,w.windup);
  };
  check(c.v);
  for(const w of c.others)check(w);
  c.double=count>0;c.later=latest;
}

export function inBurst(hero,d,vertical){
  if(hero==='zhuguang')return d<17.85&&vertical<3.1;
  if(vertical>2.44)return false;
  return d<(hero==='yueying'?8.1:hero==='lingxiao'?6.27:5.64);
}

function spendBurst(b,c,k,t){
  k.ult=true;k.guard=k.aim=k.sprint=false;
  c.guard=c.bait=c.backOff=0;
  c.reserve=t+1.35+(1-b.skill)*6.4;
  c.next=t+.45;
  c.shots=0;
  return true;
}

// Use the visible start-up protection of a real R to cover an otherwise
// undefendable attack, or an approach by two converging weapons.
export function intercept(s,b,c,u,k,t,d){
  if(u.energy<100||u.air||u.casting||u.windup||t<c.reserve||
      !inBurst(u.hero,d,Math.abs(c.v.y-u.y))||!s.clear(u,c.v))return false;
  const surrounded=c.double||c.pressure>.53||t<b.crossfire;
  const noRoll=u.dashCD||u.stamina<22;
  const weakGuard=u.guardBreak||u.parryCD||u.stamina<34;
  const critical=u.hp+u.armor<u.maxHp*.33;
  if(!b.assist&&!(b.skill>.47&&(surrounded||critical)))return false;
  if(!(surrounded||critical||(noRoll&&weakGuard)||(c.power&&noRoll&&c.attack?.at)))return false;
  if(u.hero==='yueying'&&Math.abs(Math.sin(k.yaw-face(u,c.v)))>.46)return false;
  return spendBurst(b,c,k,t);
}

// Pressure is the cost of starting a long animation. Route a combo into
// a protected finish, or keep the hard-earned launcher in a clean duel.
export function convert(s,b,c,u,k,t,d){
  const v=c.v;
  if(!v.hero||u.air||u.energy<100||t<c.reserve||v.immune>.14||
     !inBurst(u.hero,d,Math.abs(u.y-v.y))||t<c.nocked)return false;
  const many=c.pressure>.61||c.exit||t<b.crossfire||b.pack>0&&u.hero==='zhuguang';
  const critical=u.hp+u.armor<u.maxHp*.36;
  const spent=c.reading.open&&t>=c.ready+.1;
  const armoured=u.hero==='zhenyue'||u.hero==='lingxiao';
  const end=v.hp+v.armor<(armoured?76:62)&&!v.guard;
  const confirm=u.lastClash?.target===v&&u.lastClash.result==='hit'&&t-u.lastClash.at<.45;
  if(confirm&&t<c.cancel&&!many&&!critical)return false;
  if(!b.assist&&!many&&!spent&&!critical)return false;
  if(!many&&!critical){
    if(!spent&&!end)return false;
    if(u.bridge||u.chain&&u.combo===3&&d<3.97&&!v.guard)return false;
    if(v.guardTime>0&&v.guardTime<.3||!confirm&&u.attackCD||t<c.next&&!confirm)return false;
    if(u.hero==='yueying'&&!u.artsCD&&t<c.ready+.46&&d>5)return false;
  }
  if(v.dash&&!many||!s.clear(u,v))return false;
  return spendBurst(b,c,k,t);
}

// Follow through the opening with one legal normal. Release the direction
// sooner than the body so a player changing mind mid-cut can still dodge.
export function takeOpening(s,b,c,u,k,t,d){
  const v=c.v;
  if(!u.openTime||v!==u.openTarget||u.focusTime||u.guardBreak||u.windup||u.casting||
    u.attackCD>.13||v.immune>.08||v.guard||c.exit||!canPursue(s,u,v,k.yaw))return false;
  if(c.readOpen!==u.opened){
    c.readOpen=u.opened;
    c.pounce=t+.075+.13*(1-b.skill);
  }
  if(t<c.pounce)return true;
  if(b.archer&&d>3.48)return false;
  c.next=t+weapon(u.hero).duration[0]*.82;
  c.backOff=c.bait=0;k.attack=true;k.guard=k.aim=false;
  return true;
}

// Ranged operators observe two consecutive velocity samples. Solve the
// constant-velocity intercept, then shorten the lead on a reversal.
export function aimAhead(b,c,u,dx,dz){
  const v=c.v,range=Math.hypot(dx,dz);
  const a=52*52-c.vx*c.vx-c.vz*c.vz;
  const dot=dx*c.vx+dz*c.vz;
  const time=(dot+Math.sqrt(dot*dot+a*range*range))/a;
  const steady=v.stun||v.guard?.18:.59+.41*c.track;
  const lead=time*steady*(.61+.39*b.skill);
  const x=dx+lead*c.vx,z=dz+lead*c.vz;
  // Track the arc of a visible jump, never extrapolate a landing below
  // the body. Beasts and hovering bosses use their normal hit heights.
  const lift=v.hero&&v.air&&!v.hook&&!v.dash?limit((v.vy-13*lead)*lead,1.45):0;
  const height=v.boss?1.85:v.hitHeight??1.06;
  const upper=b.assist&&!v.air&&!v.dash&&!v.boss&&v.hero&&range<17?.68:0;
  c.shotYaw=Math.atan2(x,z);
  c.shotPitch=Math.atan2(v.y+height+upper+lift-u.y-1.24,Math.hypot(x,z));
}
