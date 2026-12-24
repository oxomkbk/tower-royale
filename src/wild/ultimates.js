/** Cast locations are fixed on release. Rivals can leave, guard or dodge a
 * later pulse, including the last pulse of a multi-hit technique. */
import {segDist} from '../sim/map.js';
import {resolveWalls} from '../sim/nav.js';
import {leadPoint,takeWeave} from './exchange.js';

export const ultimates={
  jianchen:{name:'万剑归宗',label:'剑宗',detail:'身边三轮剑雨，末段击退',radius:6.2,hits:[[.14,21],[.36,26],[.59,45]]},
  lingxiao:{name:'龙震九霄',label:'龙震',detail:'落枪挑飞，命中获得护盾',radius:6.8,hits:[[.34,80]]},
  yueying:{name:'镜月千刃',label:'镜月',detail:'突进穿阵，双刃交叉追斩',radius:2.4,hits:[[.19,38],[.39,53]]},
  zhuguang:{name:'天火流星',label:'天火',detail:'锁定落点，降下三波火雨',radius:4.9,hits:[[.32,27],[.56,32],[.80,43]]},
  zhenyue:{name:'山神镇海',label:'镇海',detail:'双重地震，命中叠加护盾',radius:6.2,hits:[[.26,34],[.62,58]]},
  leisun:{name:'惊霆',label:'惊霆',detail:'三轮雷暴，削减敌人的体力',radius:6.2,hits:[[.18,24],[.44,27],[.68,41]]}
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pos=u=>({x:u.x,y:u.y,z:u.z});

function project(s,u,focus,shadow,yaw){
  const end=pos(u),dx=Math.sin(yaw),dz=Math.cos(yaw);
  const len=!shadow&&focus?Math.min(18,distance(u,focus)):9;
  const slope=!shadow&&focus?(focus.y-u.y)/Math.max(.1,distance(u,focus)):0;
  for(let i=.2;i<len+.2;i+=.2){
    const d=Math.min(i,len),x=u.x+dx*d,z=u.z+dz*d;
    if(Math.max(Math.abs(x),Math.abs(z))>67.5||s.solid(x,u.y+1.15+slope*d,z,shadow?.35:0))break;
    end.x=x;end.z=z;end.y=s.floor(x,z);
    if(!shadow&&focus&&Math.abs(focus.y-end.y)>2.5){
      for(const p of s.peaks)if(distance(end,p)<p.r&&Math.abs(p.y-focus.y)<1.25)end.y=p.y;
    }
  }
  if(shadow)resolveWalls(end,.46);
  return end;
}

export function unleash(s,u,input){
  const hero=u.hero,style=ultimates[hero]||ultimates.jianchen,start=pos(u);
  const target=input.target;
  const visible=target&&!target.dead&&s.clear(u,target)?target:null;
  const focus=hero==='zhuguang'?leadPoint(s,u,visible,.35):visible;
  const yaw=focus?Math.atan2(focus.x-u.x,focus.z-u.z):u.yaw;
  const shadow=hero==='yueying';
  const to=shadow||hero==='zhuguang'?project(s,u,focus,shadow,yaw):start;
  u.yaw=yaw;u.guard=u.aim=false;u.followTime=u.energy=u.beat=u.chain=0;
  u.linkChain=0;u.bridge=null;
  u.casting=shadow?.4:hero==='lingxiao'?.49:.44;
  u.immune=Math.max(u.immune,shadow?.42:.32);
  u.attackCD=Math.max(u.attackCD,shadow?.48:.57);
  if(shadow){
    u.dash=.22;u.shadowStep=true;
    // Same displacement integrator as X. The components encode the actual
    // clear path, so short dashes and wall stops keep the same duration.
    u.dashX=(to.x-u.x)/8;u.dashZ=(to.z-u.z)/8;
  }
  const release={weave:takeWeave(s,u),volley:true};
  for(let i=0;i<style.hits.length;i++){
    const [delay,damage]=style.hits[i];
    s.volleys.push({u,hero,at:s.time+delay,start,to,yaw,radius:style.radius,damage,wave:i,
      last:i===style.hits.length-1,release});
  }
  s.emit('ult',u,{yaw,to});
}

export function resolveVolleys(s){
  for(let i=s.volleys.length-1;i>=0;i--){
    const pulse=s.volleys[i];
    if(pulse.at>s.time+1e-7)continue;
    s.volleys.splice(i,1);
    const {u,hero,start,to,damage,last,radius}=pulse;
    if(u.dead)continue;
    const shadow=hero==='yueying',sky=hero==='zhuguang',spear=hero==='lingxiao';
    const origin=shadow&&last?to:start;
    let hits=0;
    for(const v of s.targets){
      if(v===u||v.dead||Math.abs(v.y-to.y)>3.2)continue;
      const gap=shadow?segDist(v.x,v.z,start.x,start.z,to.x,to.z):distance(v,to);
      if(gap>radius+(v.boss?1:0)||!s.clear(origin,v)||sky&&!s.clear(to,v))continue;
      const before=v.hp+v.armor;
      // Resolve early pulses like projectiles to avoid repeated knockbacks.
      // As with the original single-hit R, it cannot pay for its next cast.
      // Victims still build energy and kill rewards remain intact.
      s.hurt(u,v,damage,last,sky||!last,0,origin,0,pulse.release);
      if(v.hp+v.armor>=before||v.guard)continue;
      hits++;
      if(spear&&v.hero&&!v.dead&&!v.brace&&!v.hook){
        v.vy=7.65;v.air=true;v.stun=Math.max(v.stun,.43);
      }
      if(hero==='leisun'&&v.hero)s.spend(v,last?15:9);
    }
    if(hits&&(spear||hero==='zhenyue'))u.armor=Math.min(100,u.armor+(spear?34:last?30:20));
    s.emit('pulse',u,{...to,last,hits,yaw:pulse.yaw,wave:pulse.wave});
  }
}
