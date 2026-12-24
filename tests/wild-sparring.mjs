/** Real 60 Hz stick and button drills. Run with node tests/wild-sparring.mjs. */
import assert from 'node:assert/strict';
import {Arena,dist} from '../src/wild/arena.js';
import {threatens} from '../src/wild/sparring.js';

{
  const u={x:0,y:0,z:0};
  const w={hero:'yueying',x:0,y:0,z:4.9,combo:1,windup:.035,prep:.11,
    slashYaw:Math.PI,stepIn:1.1};
  assert.equal(threatens(w,u,dist(w,u)),false,'short blade at end of lunge');
  Object.assign(w,{hero:'lingxiao',combo:4,z:5.56,windup:.27,prep:.29,stepIn:1.55});
  assert.ok(threatens(w,u,dist(w,u)),'long spear still loading');
  w.slashYaw=0;
  assert.ok(!threatens(w,u,dist(w,u)),'pointing away');
}

// Same opponent, a different answer at each distance. The player and
// rival still need to spend a real action to earn a reply or an opening.
for(const task of ['bait','block','parry','slip','dodge']){
  const events=[],inputs=[],steps=[];
  const s=new Arena({hero:'lingxiao',seed:19,free:true,emit:e=>events.push(e)});
  const u=s.me,v=s.spawn('zhenyue',0,task==='slip'?5.36:task==='dodge'?4.74:task==='bait'?4:2.85);
  Object.assign(u,{x:0,y:0,z:0,yaw:0,energy:0,artsCD:12,attackCD:task==='bait'?0:.45,
    parryCD:task==='block'?.8:0});
  v.yaw=Math.PI;
  s.bot.rand=()=>.08;
  s.gain=()=>{};
  s.bot.think=()=>({guard:task==='bait'&&s.tick>8&&s.tick<14,
    yaw:Math.PI,attack:task!=='bait'&&s.tick===8,target:u});
  for(let i=0;i<56;i++){
    const k=s.bot.assist(v);
    inputs.push({...k});
    steps.push(s.bot.minds.get(u.id).duel.stride?.move);
    s.step(k);
  }
  const me=events.filter(e=>e.u===u);
  const has=type=>me.some(e=>e.type===type);
  assert.ok(!inputs.slice(0,13).some(k=>k.dash||k.guard),'no instant reaction');
  if(task==='bait'){
    assert.ok(steps.includes('bait')&&steps.indexOf('commit')>steps.indexOf('bait'));
    assert.ok(!inputs.slice(0,14).some(k=>k.attack));
    assert.ok(me.some(e=>e.type==='hit'&&e.combo===2),'cut again after the release');
  }
  if(task==='block')assert.ok(has('guard')&&!has('dash')&&!has('parry')&&has('hit'));
  if(task==='parry')assert.ok(has('parry')&&me.some(e=>e.type==='hit'&&e.riposte));
  if(task==='slip'){
    assert.ok(steps.includes('slip')&&!has('guard')&&!has('dash')&&!has('parry'));
    assert.ok(events.some(e=>e.u===v&&e.type==='cutAir'));
    assert.ok(me.some(e=>e.type==='hit'&&e.pursuit),'pursue a missed cut without spending stamina');
  }
  if(task==='dodge')assert.ok(has('perfect')&&me.some(e=>e.type==='hit'&&e.counter));
}

// Isolate footwork and weapons. Both seats play the regular Arena fight
// with the same life and no spells, potions or player protection.
const melee=['jianchen','lingxiao','yueying','zhenyue'];
const result=()=>({swings:0,finishes:0,blocks:0,perfect:0,parries:0,replies:0,
  pursuits:0,turns:0,rapid:0,idle:0,frames:0});
const totals=[result(),result()];
for(const hero of melee)for(const rival of melee)for(let seed=1;seed<=8;seed++){
  const s=new Arena({hero,seed:seed*161,free:true,difficulty:'hard',emit:e=>{
    if(e.u!==u&&e.u!==v)return;
    const row=totals[e.u===u?0:1];
    if(e.type==='swing'){
      row.swings++;
      if(e.combo===4)row.finishes++;
    }
    if(e.type==='guard')row.blocks++;
    if(e.type==='perfect')row.perfect++;
    if(e.type==='parry')row.parries++;
    if(e.type==='hit'&&e.riposte)row.replies++;
    if(e.type==='hit'&&e.pursuit)row.pursuits++;
  }});
  const u=s.me,v=s.spawn(rival,0,2.8);
  s.gain=()=>{};s.braceDamage=n=>n;s.recoverPlayer=()=>{};
  s.free=false;s.loot=[];s.delivery=null;
  for(const w of [u,v])Object.assign(w,{x:0,z:w===u?-2.8:2.8,y:0,yaw:w===u?0:Math.PI,
    energy:0,artsCD:35,hookCD:35,hp:5000,maxHp:5000,flasks:0});
  const last=[0,0],switched=[-30,-30];
  for(let tick=0;tick<780;tick++){
    s.step(s.bot.assist(v));
    for(let i=0;i<2;i++){
      const w=i?v:u,a=i?u:v,r=totals[i];
      if(!s.bot.minds.get(w.id)?.duel||w.air||w.stun||w.dash)continue;
      const arc=(w.runX*(a.z-w.z)-w.runZ*(a.x-w.x))/Math.max(.1,dist(w,a));
      if(Math.abs(arc)>1.4){
        if(last[i]*arc<0){
          r.turns++;
          if(tick-switched[i]<=15)r.rapid++;
          switched[i]=tick;
        }
        last[i]=arc;
      }
      if(Math.hypot(w.runX,w.runZ)<1.15)r.idle++;
      r.frames++;
    }
  }
}
for(const r of totals){
  assert.ok(r.swings>1500&&r.finishes>120,'commit to full strings');
  assert.ok(r.blocks>10&&r.perfect>100&&r.parries>100,'use all three defences');
  assert.ok(r.replies>r.parries*.78,'convert the opening');
  assert.ok(r.turns>250&&r.rapid<r.turns*.065&&r.idle<r.frames*.13,'avoid twitching or freezing');
}
console.table({assist:totals[0],rival:totals[1]});
