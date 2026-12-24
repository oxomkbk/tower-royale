import {WATER_Y} from '../render/terrain.js';
import {pathDist,laneDist,baseDist} from '../sim/map.js';
import {performWild} from '../audio/actors.js';
import {weapons} from '../audio/stage.js';
import {contact,skillCue,wind,cancelWind,charge,pulse} from '../audio/combat.js';
import {ultimates} from './ultimates.js';

const colour={sword:'ice',spear:'thunder',hammer:'quake',dagger:'riposte',bow:'fire',bolt:'spark'};
const pitch={sword:1,spear:.94,dagger:1.21,hammer:.72,bow:1.11,bolt:.89};
const clamp=x=>Math.max(-.9,Math.min(.9,x));
const movement=new Set(['swing','dash','land','jump','flow','shot','chime','lift']);

export function groundSound(a,wet,leaf,r,d,x,z,cam,me){
  if(!a.running||d>14||!a.ok(d>5?'bank':'ground',d>5?.32:.161))return;
  const volume=.28*Math.min(1,r*.23)/(1+(d/5.3)**2);
  const p=cam?.matrixWorld.elements;
  const pan=p&&me?clamp(((x-me.x)*p[0]+(z-me.z)*p[2])/7):0;
  a.play(wet?'spray':leaf?'brush':'gravel',volume,
    {pan,priority:d>5?1:2,delay:.037,rate:r>4?.79:1,spread:.11});
}
export function footstep(a,m,side){
  if(!a.running||m.air||m.flow||m.dash||m.hook||!a.ok('step',.123))return;
  const {x,z}=m;
  const floor=m.y<WATER_Y+.008?'wade':m.y>2.6||laneDist(x,z)<0||baseDist(x,z)<0?'tile':
    pathDist(x,z)<0?'path':'leaves';
  const p=side==='l'?-1:1;
  const v=(m.sprinting?.238:.153)*(m.combat?.72:1);
  a.play(floor,v,{priority:2,pan:p*.108,spread:.09,rate:p===1?1.03:.97});
}

// Project onto the camera's actual right vector. Follow lag and lock-on
// mean that the avatar's facing often differs from the view direction.
export function wildSound(g,e){
  const a=g.app.audio;
  if(!a.running)return;
  const m=g.sim.me,{u,type,target}=e,own=u===m,incoming=target===m,front=own||incoming;
  const dx=e.x-m.x,dz=e.z-m.z,d=Math.hypot(dx,dz);
  const now=a.x?.currentTime??0;
  // Interrupt the actual wind-up even when its owner has left earshot.
  if(type==='death'||type==='dash'||type==='hook')cancelWind(a,u);
  if(type==='parry'&&!e.arrow||type==='hit'&&e.heavy&&!e.arrow&&target?.stun)
    cancelWind(a,target);
  if(type==='pulse'&&a.impacts?.delete(u))return;
  if(!front&&d>22)return;
  // Do not use voices on distant footsteps or contacts during the leading
  // edge of our own hit. Telegraphs and threats to the player still pass.
  if(!front&&(movement.has(type)||type==='hit'||type==='pulse')){
    if(d>5&&(now<g.closeImpactUntil||a.mix?.voices?.size>=10))return;
    if(movement.has(type)&&(d>10||!a.ok('motion',.097)))return;
  }
  const matrix=g.st.cam.matrixWorld.elements;
  const source=incoming?u:e;
  const pan=clamp(((source.x-m.x)*matrix[0]+(source.z-m.z)*matrix[2])/(own?9:5));
  // Damage is resolved on the first tick at or beyond the windup.
  // Account for a still-releasing deflection, particularly on a fast
  // return cut. Both the actor and the blade follow this same deadline.
  const windup=type==='swing'&&front&&e.windup&&g.tempo?
    g.tempo.audible(Math.ceil(e.windup*60)/60):e.windup;
  if(a.cast)performWild(a.cast,e,m,pan,d,windup);
  const priority=own?4:incoming?3:d<6?2:1;
  const body=weapons[u.hero]||'sword';
  const v=own?1:incoming?.71:.36/(1+(d/6.4)**2);
  const fx=(key,level,rate=1,extra)=>a.play(key,v*level,{pan,rate,priority,...extra});
  const who=own?'self':incoming?'threat':'other';
  if(!front){
    // Nearby telegraphs and successful parries can cut through distant
    // footwork. Avoid twenty separate cooldowns for twenty swords.
    if(!a.ok('amb-'+type,d>9?.24:.106))return;
  }
  switch(type){
    case 'swing':
      wind(a,u,body,e.combo,windup,v*(e.riposte?.63:e.combo>=3?.55:.4),pan,priority);
      break;
    case 'hit':{
      if(e.blocked)return;
      if(e.volley){
        // A pulse owns its impact. If the player is in that wave the
        // incoming contact is more important than its world-space tail.
        if(incoming){
          (a.impacts??=new WeakSet()).add(u);
          if(a.ok('incoming-wave',.095)){
            fx(body+(e.heavy?'-end':'-wave'),e.heavy?.93:.73,1,{tail:e.heavy?.49:.22});
            if(e.heavy)a.cast?.strike({...e,ultimate:true},v,pan,priority);
            a.raise(.97);a.accent(.77);
          }
        }else if(own){
          // A fully absorbed finisher should answer with plate. Any
          // exposed victim in the group supplies the single body hit.
          const absorbed=!!e.armored&&!e.broke;
          g.wavePlate=(g.wavePlate??true)&&absorbed;
          if(e.broke&&a.ok('wave-break',.18))fx('shatter',.32,.94,{tail:.42});
        }
        return;
      }
      if(!a.ok('touch-'+who,own?.038:incoming?.076:.118))return;
      if(front&&e.combo)cancelWind(a,u,false);
      if(own&&(e.heavy||e.riposte||e.counter))g.closeImpactUntil=now+.109;
      if(front)a.raise(e.heavy||e.riposte||e.counter?.94:.68);
      else if(d<9)a.raise(.28);
      if(u.beast||u.boss){
        fx(u.kind==='golem'?'stone':'hammer-cut-b',.78);
        a.cast?.strike(e,v,pan,priority);break;
      }
      contact(a,u.hero,e,v*(e.combo||e.projectile?1:e.heavy?.95:.74),pan,priority);
      break;
    }
    case 'guard':case 'parry':case 'perfect':{
      if(front&&!a.ok(type+'-'+who,.059))return;
      const side=target?clamp(((target.x-u.x)*matrix[0]+(target.z-u.z)*matrix[2])*.42):0;
      const hit=own?side*.42:pan;
      if(type==='perfect'){
        const travel=(u.dashX||0)*matrix[0]+(u.dashZ||0)*matrix[2];
        fx(body+'-evade',.72,1,{pan:hit,sweep:own?-.61*travel:0});
        if(own){a.accent(.94);a.raise(.88)}
      }else if(type==='parry'){
        // Scrape back towards the attacking blade. Shorten the ring
        // under the returning cut to leave the next impact exposed.
        if(front&&!e.arrow)fx('plate',.42,.96,{pan:hit,tail:.124});
        fx(body+'-parry',1.01,e.arrow?1.12:1,{pan:hit,sweep:front?.39*side:0,
          tail:front&&!e.arrow?.37:undefined});
        if(front){a.raise(.91);a.accent(1)}
      }else{
        if(front&&e.heavy&&!e.arrow)
          fx('plate',.51,.79,{pan:hit*.6,delay:.013,tail:.157});
        fx(body+'-guard',e.heavy?.96:.79,e.heavy?.89:1.04,{pan:hit,sweep:front?-.22*side:0});
        if(u.guardBreak){fx('shatter',.56,.78,{delay:.017});if(own)a.accent(.86)}
        else if(own&&e.heavy)a.accent(.68);
      }
      break;
    }
    case 'shot':
      fx(body+'-release',body==='bolt'?.59:.68);
      if(own)fx('flyby',.16,body==='bolt'?1.35:1.11,{delay:.012,pan:.23,sweep:-.31});
      break;
    case 'chime':
      if(own&&a.ok('chime',.38))fx('chime',.21,pitch[body],{delay:.058,spread:0,tail:.69});
      break;
    case 'arts':
      fx(skillCue(u.hero,false),.64);
      if(own)a.raise(.65);
      break;
    case 'artImpact':
      if(e.hits&&own)fx(colour[body],.22,1.1,{delay:.025,tail:.6});
      break;
    case 'flow':
      fx(body+'-bridge',e.tuned?.66:.46,e.tuned?.96:1.17,
        {pan:own?-.35*e.side:pan,sweep:own?.61*e.side:0});
      break;
    case 'flowHit':
      if(!e.target&&!e.points?.length)return;
      if(own&&e.tuned){a.accent(.91);fx(body+'-wave',.46,.91,{delay:.019})}
      if(body==='bolt'&&own)for(let i=1;i<(e.points?.length||0);i++){
        const p=e.points[i],dir=((p.x-m.x)*matrix[0]+(p.z-m.z)*matrix[2])/6;
        fx('bolt-release',.23,1+.09*i,{delay:i*.042,pan:clamp(dir),priority:2});
      }
      break;
    case 'ult':
      fx(skillCue(u.hero,true),.73,1,charge(body,ultimates[u.hero]?.hits[0][0]??.26,pan));
      if(own){g.wavePlate=undefined;a.raise(1);a.accent(.59)}
      break;
    case 'pulse':{
      const plate=own&&g.wavePlate;
      if(own)g.wavePlate=undefined;
      if(!e.hits){
        const side=(e.wave%2?1:-1)*.18;
        fx(body+'-air-d',.39,1+side,{sweep:side});
        return;
      }
      const {level,rate,...motion}=pulse(body,e.wave||0,e.last,own&&e.last?pan*.52:pan);
      fx(body+(e.last?'-end':'-wave'),level,rate,motion);
      if(own){
        if(e.last){
          g.closeImpactUntil=now+.154;
          a.cast?.strike({ultimate:true,armored:plate},.96,pan*.52,4);
        }
        a.raise(1);a.accent(e.last?1:.74);
      }
      break;
    }
    case 'plunge':fx(body+'-air-d',.65,.76);break;
    case 'crash':fx(body+'-wave',.76,.72);if(own)a.accent(.94);break;
    case 'hook':fx('hook',.5);break;
    case 'dash':{
      const dir=own?clamp((u.dashX||0)*matrix[0]+(u.dashZ||0)*matrix[2]):0;
      fx(body+'-dash',.61,1,{pan:pan-.13*dir,sweep:.49*dir});
      break;
    }
    case 'jump':fx('cloth',.28,1.35);break;
    case 'land':fx(m.y<WATER_Y+.01&&own?'spray':'land',.44);break;
    case 'lift':case 'startWind':fx('rush',.4,.63);break;
    case 'aggro':fx('beast',.78);break;
    case 'prowl':fx('charge',.65,1.2);break;
    case 'maul':fx(({wolf:'ice',bird:'thunder',golem:'stone'})[u.kind],.82);break;
    case 'roar':case 'fury':a.play('dragon',.93,{priority:4,pan});a.raise(1);break;
    case 'warn':a.play('charge',.45,{priority:3,rate:.84,pan});break;
    case 'impact':fx('quake',1.43);break;
    case 'brace':fx('armor',.55,.84);break;
    case 'death':
      if(e.killer===m){a.accent(.95);a.play('kill',.51,{priority:4,delay:.087})}
      else if(own)fx('fallen',.62);
      break;
    case 'gate':if(own)fx('gate',.39,[1,1.122,1.26,1.498,1.68][e.index%5]);break;
    case 'windWin':case 'tame':case 'cache':if(own)fx('fanfare',.48);break;
    case 'incoming':case 'arrived':case 'seal':if(own)fx('seal',.42);break;
    case 'loot':if(own&&a.ok('gather',.25))fx('coin',.25,.91);break;
    case 'heal':fx('heal',.36);break;
  }
}

// Only a projectile that actually passes the player earns a fly-by. A
// blocked or embedded arrow is removed by the simulation before this pass.
export function listenArrows(g){
  const a=g.app.audio,m=g.sim.me;
  if(!a.running||!g.sim.arrows.length)return;
  const right=g.st.cam.matrixWorld.elements;
  const passed=g.passed??=new WeakSet();
  for(const p of g.sim.arrows){
    if(p.u===m||passed.has(p))continue;
    const x=p.x-m.x,z=p.z-m.z,h=p.y-m.y-1.36;
    if(Math.abs(h)>1.45||x*x+z*z>13)continue;
    const along=x*p.dx+z*p.dz;
    if(along<0||along>2.85)continue;
    passed.add(p);
    const side=(x-along*p.dx)*right[0]+(z-along*p.dz)*right[2];
    const distance=Math.hypot(x-p.dx*along,z-p.dz*along,h);
    if(distance>2.66||!a.ok('passed',.136))continue;
    const pan=clamp(side*.61);
    a.play('flyby',.36-.084*distance,{priority:3,pan,sweep:pan*.52,spread:.13});
    return;
  }
}
