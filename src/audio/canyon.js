/** 5v5 audio follows the simulation's event order. Only dmg confirms a hit.
 * phit also fires when a missile expires, and areahit includes immune units. */
import {weapons} from './stage.js';
import {contact,wind,cancelWind,skillCue} from './combat.js';

// Weak keys keep replays and rematches isolated, even when numeric IDs repeat.
const actors=new WeakMap();
function kit(u){
  let k=actors.get(u);
  if(!k){
    k={combo:1,started:-Infinity,ended:false,round:0,areaAt:-1,area:''};
    actors.set(u,k);
  }
  return k;
}
const movement=new Set(['charge','dash','roll']);
const lastShot=new Set(['dragon','sunarrow','phoenix']);
const ambience={
  flash:'dagger-evade',recall:'light-bridge',smite:'bolt-release',execute:'sword-release',
  nova:'light-release',frostnova:'ice-release',echo:'light-release',dragonbreath:'dragon',
  thundercall:'bolt-bridge'
};
const ambientHits=new Set(['余烬','赤焰','剑意','分裂箭','回响','玄冰甲','星痕']);
function element(vis){
  // Most FX (moonslash, starburst, icebloom, chain, etc.) already have a
  // corresponding damage event. Give only standalone effects a sound here.
  return ambience[vis];
}
function heardSkill(target,e,time){
  // Fatal damage moves the log to deathRecap before Match drains the tick.
  const hits=target.recent?.length?target.recent:target.deathRecap;
  if(!hits)return;
  for(let i=hits.length-1;i>=0;i--){
    const r=hits[i];
    if(r.t<time-.001)break;
    if(r.id===e.src && r.d===e.v)return r.skill;
  }
}

// Delayed spells may overlap the caster's next attack. Read the precise
// damage record first, then use the matching impact for targets without logs.
function stage(m,src,t,e,k,skill){
  if(e.basic)return 'cut';
  const now=m.sim.time,id=src.hero.id,age=now-k.started;
  const vis=k.areaAt===now?k.area:'';
  const named=skill && skill===src.hero.skills?.[3]?.name;
  if(skill&&!named)return ambientHits.has(skill)?'tick':'cut';
  if(k.ended&&age<7&&named)return 'tick';
  switch(id){
    case 'xingli':
      if(vis==='bigmeteor')return 'end';
      if(named||vis==='meteor')return 'wave';
      break;
    case 'xuanming':
      if(vis==='blizzard')return 'wave';
      if(named)return 'end';
      break;
    case 'zhenyue':if(named||vis==='quake')return 'end';break;
    case 'lingxi':if(named)return 'end';break;
    case 'yueying':
      // Five cuts separated by .18 s, the last at .90 s after cast.
      if(named)return age>=.88||t.alive===false?'end':'wave';
      break;
    case 'leisun':{
      const storm=src.buffs?.find(b=>b.id==='jingting');
      if(named)return storm&&storm.until-now>.7?'wave':'end';
      break;
    }
    case 'jianchen':
      // The sixteenth sword can travel over .4 s before making contact.
      if(k.lastSword?.hit?.has(t.id)&&!k.ended&&age<2.5)return 'end';
      if(named)return 'wave';
      break;
    case 'yanhuang':
      if(vis==='firefield')return 'tick';
      // The phoenix itself pierces, but its trail only burns.
      if(named&&!k.ended)return 'end';
      break;
    default:if(named)return 'end';
  }
  if(!k.ended&&age<2.5&&k.missile?.hit?.has(t.id))return 'end';
  return 'cut';
}

function damage(a,e,m,target,d,v,pan,near){
  const src=m.sim.byId.get(e.src);
  if(!src||src===target||!m.see(src)||!(e.v>0))return;
  const own=src===m.me||src===m.follow;
  const hero=src.hero?.id, w=weapons[hero];
  if(!own&&!near&&target.kind!=='hero')return;
  if(!w){
    // Do not give minions and towers the player's weapon or bass accents.
    if(near&&a.ok('canyon:environment',.19)){
      if(src.kind==='tower'||src.kind==='monster')a.cast?.wound(target,e.v>target.maxHp*.065,true,pan);
      const tower=src.kind==='tower';
      a.play(tower?'stone':src.kind==='monster'?'flesh':'armor',v*(tower?.56:.26),
        {pan,priority:tower?3:2,rate:tower?.86:1.08});
    }
    return;
  }
  const k=kit(src), now=m.sim.time;
  const skill=e.basic?'':heardSkill(target,e,now);
  const phase=stage(m,src,target,e,k,skill);
  const ending=phase==='end',wave=phase==='wave',tick=phase==='tick';
  if(ending)k.ended=true;
  const main=(own&&target.kind!=='minion')||near||ending&&own;
  if(target.kind==='hero'&&d<20&&!tick)a.raise(main?.76:.3);
  // Keep local hits intelligible. Endings have a dedicated lane so the
  // previous wave or a simultaneous incidental burn cannot swallow them.
  const lane=own?'out':near?'in':'other';
  const gap=ending?.32:wave?main?.147:.27:tick?.88:main?.072:.14;
  const group=ending?'end':wave?'wave':tick?'tick':'hit';
  if(!a.ok('canyon:'+lane+':'+group,gap))return;
  const priority=main?(own?4:3):d<12?2:1;
  const volume=main?(own?1:.76):own?.42:v;
  if(wave||tick){
    if(!tick||main)a.play(w+(wave?'-wave':'-release'),volume*(wave?.54:.21),
      {priority:tick?1:Math.min(priority,3),pan,rate:wave?1.02:.96});
    return;
  }
  const ratio=e.v/Math.max(1,target.maxHp||1);
  const slot=skill?src.hero.skills?.findIndex(s=>s.name===skill):-1;
  const combo=e.basic?k.combo:slot>=0?slot+1:1;
  const heavy=!!(ending||e.crit||ratio>.096||k.empoweredAt===now);
  if(target.kind==='hero'&&!(target.shield>0)&&(near||own||d<6))
    a.cast?.wound(target,heavy,near,pan);
  const amount=ending?1:Math.min(1,.46+ratio*4+(e.crit?.27:0));
  contact(a,hero,{combo,heavy,crit:e.crit,ultimate:ending,
    stone:target.kind==='tower',armored:target.shield>0||target.buffs?.some(b=>b.shield>0),
    projectile:e.basic&&!src.hero.melee},volume*amount,pan,priority);
}

export function matchEvent(a,e,m){
  if(e.e==='end'){a.music(m.team===null||e.winner===m.team?'win':'lose');return;}
  if(!a.running||m.speed>2.5)return;
  const sim=m.sim,vfx=m.st?.vfx;
  const p=e.e==='proj'?(vfx?.projs?.get(e.id)?.p??sim.projs?.find(p=>p.id===e.id)):null;
  const area=e.e==='areahit'?vfx?.areas?.get(e.id):null;
  const u=p?.src??area?.src??sim.byId.get(e.id);
  if(u?.hero&&(e.e==='death'||e.e==='cast'||e.e==='dash'||e.e==='recall'&&e.on||
      e.e==='cc'&&(u.f?.stun||!u.wind)))cancelWind(a,u);
  if(u&&!m.see(u))return;
  const target=p?.target??((e.e==='atk'||e.e==='melee')?sim.byId.get(e.t):null);
  if(target&&!m.see(target))return;
  const at=e.e==='cast'?u:e.x!==undefined?e:u;
  if(!at||(!u||area)&&!m.inSight?.(at.x,at.z))return;
  const d=m.camDist(at);
  if(d>29||!Number.isFinite(d))return;
  const me=!!u&&u===m.me, near=me||!!u&&u===m.follow;
  const hero=u?.hero?.id,w=weapons[hero];
  const px=m.st?.cam?.matrixWorld?.elements,f=m.app?.photo?.active?m.app.photo.focus:m.cam?.f;
  const pan=px&&f?Math.max(-.84,Math.min(.84,((at.x-f.x)*px[0]+(at.z-f.z)*px[2])/13)):0;
  const v=near?.88:.5*(1-d/30)**1.45,priority=near?3:d>11?1:2;
  const cue=(key,level,rate=1)=>a.play(key,level*v,{priority,pan,rate});
  const allow=(kind,seconds)=>a.ok('canyon:'+kind+(near?':focus':':crowd'),seconds);
  switch(e.e){
    case 'dmg':if(u)damage(a,e,m,u,d,v,pan,near);break;
    case 'atk':{
      if(u?.kind==='tower'&&a.ok('towerShot',.24))cue('bolt-release',.5,.78);
      if(!w)break;
      const k=kit(u),n=e.n||u.atkN||1;
      k.combo=1+(n-1)%(hero==='zhenyue'?2:u.hero.melee?3:4);
      if(near)a.cast?.say(u,n%4===0?'attack':k.combo>=3?'push':'effort',true,pan,(e.w??.2)/(m.speed||1));
      if(allow('wind',near?.065:.115))
        wind(a,u,w,k.combo,(e.w??.2)/(m.speed||1),v*(u.hero.melee?.63:.39),pan,priority);
      break;
    }
    case 'melee':
      // The scheduled air already peaks here. Save empowered state only.
      if(w&&e.vis)kit(u).empoweredAt=sim.time;
      break;
    case 'cast':{
      if(!w)break;
      const ult=e.slot===3,anim=u.hero.skills?.[e.slot]?.anim;
      if(ult){
        const k=kit(u);
        k.started=sim.time;k.ended=false;k.round=0;k.lastSword=k.missile=null;
        if(near)a.raise(.98);
      }
      if(near||d<8)a.cast?.say(u,['skill','link','third','ult'][e.slot],near,pan);
      if(!ult&&movement.has(anim)){
        kit(u).moveUntil=sim.time+(e.t||0)+.1;
        break; // dash/blink supplies the cue
      }
      if(!allow(ult?'rise':'cast',near?.06:ult?.16:.12))break;
      const stealth=hero==='yueying'&&e.slot===2;
      cue(anim==='block'?w+'-guard':stealth?w+'-evade':skillCue(hero,ult),ult?.91:.62,
        ult?1:e.slot===2?.92:e.slot===1?1.02:1.08);
      break;
    }
    case 'proj':{
      if(!w||p.returnTo)break;
      const k=kit(u);
      if(p.vis==='ultsword'&&++k.round===16)k.lastSword=p;
      if(lastShot.has(p.vis))k.missile=p;
      // Point-blank projectiles may already have impacted this same tick.
      if(p.hit?.size||!allow('release',p.vis==='ultsword'?.32:near?.105:.16))break;
      cue(w+(lastShot.has(p.vis)?'-bridge':'-release'),p.target?.47:p.vis==='ultsword'?.37:.66);
      break;
    }
    case 'areahit':
      if(w&&area){const k=kit(u);k.area=e.vis;k.areaAt=sim.time;}
      break;
    case 'fx':{
      const key=element(e.k);
      if(key&&a.ok('fx'+key,.21))cue(key,.45);
      break;
    }
    case 'dash':case 'blink':
      if(w&&(e.e==='dash'||kit(u).moveUntil>=sim.time)&&allow('dash',near?.08:.14))
        cue(w+'-dash',e.leap?.76:.64,e.leap?.88:e.t<.2?1.1:1);
      break;
    case 'death':
      if(hero){
        if(m.me&&e.by===m.me.id)a.cast?.say(m.me,'finish',true);
        cue('fallen',.43);
        if(m.me&&e.by===m.me.id){a.accent(.92);a.play('finisher',.5,{priority:4});}
      }
      break;
    case 'tower':cue('quake',1);cue('shatter',.78,.76);break;
    case 'cc':if(near&&a.ok('caught',.33))cue('snap',.36,.8);break;
    case 'heal':if(me&&e.v>25&&a.ok('heal',.63))cue('heal',.32);break;
    case 'level':case 'respawn':if(me)cue('seal',.51);break;
    case 'recall':if(e.on)cue('charge',.51,.73);break;
  }
}
