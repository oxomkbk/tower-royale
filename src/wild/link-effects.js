import {Vector3} from 'three';
import {P} from '../render/vfx.js';
import {edgeTint} from './contact.js';
import {tunedRelease} from './tuned-links.js';

const ivory='#fff3cc',gold='#ffc052';
const motions={jianchen:'thrust',lingxiao:'thrust',yueying:'thrust',
  zhenyue:'slam',leisun:'cast',zhuguang:'castUp'};

// Trails read the actor's current position. Once interrupted or replaced
// they stop feeding the shared ribbon pool, even on a second cast.
export function drawLink(fx,a,e,local,remote){
  const u=a.u,hero=u.hero,c=edgeTint[hero],{x,y,z}=u;
  const rich=local||!remote&&fx.live.length<58;
  const archer=hero==='zhuguang',bolt=hero==='leisun',heavy=hero==='zhenyue';
  const tuned=e.tuned,moon=hero==='yueying',sword=hero==='jianchen';
  const radius=heavy?(tuned?5:4):sword?(tuned?4.36:3.32):2.1;
  if(e.type==='flow'){
    const f=u.flow;
    a.swing++;a.power=tuned?1:.81;a.bladeTime=archer||bolt?0:e.duration;
    if(!a.motion?.cast)a.an.play(motions[hero],e.duration+.14);
    if(archer||bolt){a.draw=1;a.artBow=e.duration+.15}
    if(moon)a.shadow=e.duration;
    if(heavy||sword){
      fx.disc(local?'seal':'warn',e.to.x,e.to.z,radius,
        {c:local?c:'#ff603b',c2:ivory,y:e.to.y+.082,dur:e.duration+.04,a:local?.38:.58});
    }
    if(!rich)return;
    for(const sign of [-1,1]){
      const p=new Vector3(),sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
      fx.ribbon(()=>{
        if(!f||u.flow!==f||u.dead)return null;
        const t=tuned?Math.sin(Math.PI*f.time/f.duration):0;
        const w=sign*(.4+(moon?.73:sword?.48:.29)*t);
        const rise=heavy?-.52*t:moon?.31*t:sign*.47*t;
        return p.set(u.x+cs*w,u.y+.8+sign*.24+rise,u.z-sn*w);
      },heavy?.38:tuned?.297:.225,c,sign>0?ivory:c);
    }
    fx.burst(x,y+.13,z,{n:14,type:tuned&&moon?P.feather:P.spark,c,c2:ivory,
      s:tuned?.21:.165,sp:2.45,life:.29,r:.4,vy:tuned&&moon?4.6:1.3,g:-7});
    return;
  }
  if(tuned&&(rich||bolt))tunedRelease(fx,e,local);
  if(bolt){
    let p=new Vector3(x,y+1.11,z);
    let delay=.063;
    for(const q of e.points){
      const end=new Vector3(q.x,q.y+1.04,q.z);
      if(!tuned)fx.bolt(p,end,c,{w:.21,dur:.21});
      if(rich)fx.burst(end.x,end.y,end.z,{n:tuned?9:13,type:P.spark,c:'#84e9ff',c2:ivory,s:.23,
        sp:4.8,g:-6,life:.34,delay:tuned?delay:0});
      delay+=.03;
      p=end;
    }
  }else if(archer){
    a.reload=.32;
    fx.slash(x,y+1.06,z,e.yaw,1.4,c,gold,{dur:.22,tilt:.12});
    if(rich)fx.burst(x,y+.28,z,{n:18,type:P.feather,c,c2:ivory,s:.22,sp:2,r:.72,vy:2,g:-6,life:.46});
  }else if(hero==='lingxiao'){
    const sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
    for(let i=1;i<=(rich&&!tuned?3:1);i++)
      fx.slash(x+sn*i,y+.94,z+cs*i,e.yaw,1.16,c,ivory,{tilt:1.29,dur:.27,delay:.038*i});
  }else{
    const full=heavy||tuned&&sword;
    fx.slash(x,y+(heavy?.49:1.06),z,e.yaw,radius,c,ivory,
      {tilt:e.side*(full?.09:.41),flip:e.side<0,full,dur:heavy?.38:.29});
    if(rich&&moon&&!tuned)fx.slash(x,y+1,z,e.yaw,radius*.94,ivory,c,{tilt:-.69*e.side,delay:.042,dur:.25});
    if(heavy&&rich)fx.burst(x,y+.23,z,{n:24,type:P.rock,c,c2:gold,s:.32,sp:3.7,vy:3,r:2.6,g:-14,life:.58});
  }
  if(local&&e.target&&fx.flash!==false)fx.light(x,y+1,z,c,13,.139);
}
