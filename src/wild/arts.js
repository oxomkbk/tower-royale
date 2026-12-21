import {segDist} from '../sim/map.js';
import {resolveWalls} from '../sim/nav.js';
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const arts={
  jianchen:{name:'御剑诀',cool:7,detail:'七剑齐发，轰击目标附近的敌人'},
  lingxiao:{name:'震岳',cool:7,detail:'震退身边敌人，命中回复护盾'},
  yueying:{name:'瞬影斩',cool:5,detail:'向前突袭，斩击沿途敌人'},
  zhuguang:{name:'焚星矢',cool:6,detail:'射出穿透敌阵的火羽'}
};
export function castArt(s,u,a){
  const style=arts[u.hero];if(!style)return;
  const focus=a.target&&!a.target.dead&&s.clear(u,a.target)?a.target:null;
  const yaw=focus?Math.atan2(focus.x-u.x,focus.z-u.z):u.yaw;
  const x=Math.sin(yaw),z=Math.cos(yaw),start={x:u.x,y:u.y,z:u.z};
  const thrust=u.hero==='lingxiao',dash=u.hero==='yueying',fire=u.hero==='zhuguang';
  const length=thrust?0:dash?8:fire?30:focus?Math.min(21,d(u,focus)):10;
  const rise=focus?(focus.y+(focus.boss?.7:0)-u.y)/Math.max(.1,d(u,focus)):fire&&u.aim?Math.tan(a.pitch||0):0;
  const to={...start};
  for(let i=.25;i<length+.25;i+=.25){
    const j=Math.min(i,length),px=u.x+x*j,pz=u.z+z*j,py=u.y+1.15+rise*j;
    if(s.solid(px,py,pz)||Math.max(Math.abs(px),Math.abs(pz))>67.4)break;
    to.x=px;to.z=pz;to.y=dash?s.floor(px,pz):py;
  }
  if(dash){
    resolveWalls(to,.46);
    u.dash=.22;u.immune=.3;u.dashX=(to.x-u.x)/8;u.dashZ=(to.z-u.z)/8;
    u.shadowStep=true;
  }
  u.guard=false;u.yaw=yaw;
  u.artsCD=style.cool*(s.souls&&s.me===u?.55:1);u.attackCD=.46;
  u.casting=dash?.22:thrust?.26:.38;
  s.pending.push({u,start,to,fire,dash,thrust,at:s.time+(dash?.22:thrust?.26:.38)});
  s.emit('arts',u,{to});
}
export function finishArts(s){
  for(let i=s.pending.length-1;i>=0;i--){
    const hit=s.pending[i];
    if(s.time+1e-7<hit.at)continue;
    s.pending.splice(i,1);
    const {u,start,to,fire,dash,thrust}=hit;
    if(u.dead)continue;
    let count=0;
    for(const v of s.targets){
      if(v===u||v.dead||!s.clear(start,v))continue;
      const gap=dash||fire?segDist(v.x,v.z,start.x,start.z,to.x,to.z):d(to,v);
      if(gap>(thrust?5.5:dash?2.1:fire?1.8:3.3)+(v.boss?1:0))continue;
      const along=Math.min(1,d(start,v)/Math.max(d(start,to),.01));
      const y=fire?start.y+1.15+(to.y-start.y-1.15)*along:to.y;
      if(Math.abs(y-v.y-(thrust||dash?0:1.15))>3.2)continue;
      const hp=v.hp+v.armor;
      s.hurt(u,v,fire?73:dash?64:thrust?57:75,true,fire||!dash&&!thrust);
      if(v.hp+v.armor<hp)count++;
    }
    if(thrust&&count)u.armor=Math.min(100,u.armor+count*30);
  }
}
export function plunge(s,u){
  u.diving=true;u.aim=false;u.glide=false;u.vy=-23;u.attackCD=.4;
  s.emit('plunge',u);
}
export function crash(s,u){
  u.diving=false;u.vault=0;u.attackCD=.29;u.immune=.18;
  s.emit('crash',u);
  for(const v of s.targets){
    if(v!==u&&!v.dead&&d(v,u)<4.4&&Math.abs(v.y-u.y)<2.5&&s.clear(u,v))s.hurt(u,v,66,true);
  }
}
