/** Only opaque terrain and pillars push the third-person camera inward.
 * Decorative rocks, one-way decks and towers fade on the optical axis. */
import {MathUtils} from 'three';
import {BUSHES,segDist} from '../sim/map.js';
import {solids} from '../sim/nav.js';

const {clamp,smoothstep}=MathUtils;

// Non-fading obstacles ease the boom inward as we approach the tangent.
// Normal towers already have the scene's occlusion shader. When between
// hero and lens use that cutaway instead of a point-blank vertical swivel.
function tangentReach(eye,ray,s,c,range,state){
  const horizontal=Math.sqrt(1-ray.y*ray.y);
  let safe=range;
  state.tower=null;state.cover=0;
  for(const o of solids){
    const dx=eye.x-o.x,dz=eye.z-o.z,r=o.r+.25,d2=dx*dx+dz*dz;
    if(d2>(r+range)**2)continue;
    const along=dx*s+dz*c, side=Math.abs(dx*c-dz*s);
    if(o.tower&&o.tower.tier<4){
      if(along>0&&side<r+.3&&eye.y<7.55){
        state.tower=o;
        state.cover=(1-smoothstep(side,r-.6,r+.3))*smoothstep(along,0,1.5);
      }
      continue;
    }
    const tangent=Math.sqrt(Math.max(0,d2-r*r));
    const gap=Math.atan2(side,along)-Math.atan2(r,tangent);
    if(gap>=.61)continue;
    const depth=(along-Math.sqrt(Math.max(0,r*r-side*side)))/horizontal;
    const y=eye.y-ray.y*Math.max(0,depth);
    const blend=(1-smoothstep(gap,0,.61))*(1-smoothstep(y,o.tower?6.7:4.2,o.tower?7.55:5.05));
    const safeDepth=Math.max(.19,Math.min(tangent/horizontal-.76,depth-.29));
    safe=Math.min(safe,range+(safeDepth-range)*blend);
  }
  return safe;
}

// Check just the reed beds that can be between the shoulder and the lens.
// Their roots live inside map capsules, leaves spread a further metre.
function reeds(sim,eye,dir,reach){
  let rise=0;
  for(const b of BUSHES){
    const pad=reach+b.w+1.25;
    if(eye.x<Math.min(b.x1,b.x2)-pad||eye.x>Math.max(b.x1,b.x2)+pad||
       eye.z<Math.min(b.z1,b.z2)-pad||eye.z>Math.max(b.z1,b.z2)+pad)continue;
    for(let t=.55;t<=reach+.34;t+=.62){
      const x=eye.x-dir.x*t,z=eye.z-dir.z*t;
      const d=segDist(x,z,b.x1,b.z1,b.x2,b.z2)-b.w;
      if(d>=1.25)continue;
      const top=sim.floor(x,z)+2.56;
      const deficit=top-(eye.y-dir.y*t);
      if(deficit<=0)continue;
      rise=Math.max(rise,(1-smoothstep(d,-.28,1.25))*
        clamp(deficit*reach/Math.max(1.32,t),0,2.32));
    }
  }
  return rise;
}

export function clearView(p,dt,range){
  const {sim}=p.g,m=sim.me, eye=p.eye, ray=p.ray, cam=p.cam;
  let state=p.clearance;
  if(!state||state.owner!==m)
    state=p.clearance={owner:m,lift:0,slide:1,returnSpeed:0,brush:0};
  // Ease back towards the player's centre before the outer shoulder clips.
  // A hard obstruction still takes precedence over any visual smoothing.
  const dx=eye.x-m.x,dz=eye.z-m.z;
  // One-way lotus decks cut out the line of sight in the material. They
  // still block arrows, but crossing their underside must not snap the boom.
  const hard=sim.solid(eye.x,eye.y,eye.z,.2,false);
  const tight=hard||sim.solid(eye.x,eye.y,eye.z,.63,false);
  // While vaulting a low edge, leave less lag between the body and
  // the pivot. This keeps a lateral dodge inside the shoulder frame.
  const nearSlope=smoothstep(state.ridge||0,.35,2.3);
  const side=tight?.15:1-.67*nearSlope;
  state.slide+=(side-state.slide)*(1-Math.exp(-(tight?17:nearSlope>.1?12:6)*dt));
  if(hard&&sim.solid(m.x+dx*state.slide,eye.y,m.z+dz*state.slide,.2,false)){
    // Only surrender the blocked part of the shoulder offset on a glancing
    // hit. A full reset at high dash speeds can shove the lens several metres.
    let lo=0,hi=state.slide;
    for(let i=0;i<5;i++){
      const t=(hi+lo)*.5;
      if(sim.solid(m.x+dx*t,eye.y,m.z+dz*t,.2,false))hi=t;
      else lo=t;
    }
    state.slide=lo;
  }
  eye.x=m.x+dx*state.slide;eye.z=m.z+dz*state.slide;
  const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
  let reach=tangentReach(eye,ray,s,c,range,state);
  const tower=state.tower;
  let lookingUp=false,ridge=0;
  // An oblique roll across the river bank can put one corner of the near
  // plane against a slope while the optical axis is still in open air.
  // Look over low ground instead of cutting several metres off the boom.
  // Keep the physical ray unchanged for an unlocked manual shot.
  const allowRise=(p.auto||p.target)&&ray.y<.08&&eye.y>m.y+1;
  for(let t=.28;t<range+.28;t+=.17){
    const x=eye.x-ray.x*t,y=eye.y-ray.y*t,z=eye.z-ray.z*t;
    // Two lateral terrain samples keep the near plane out of steep ledges
    // even when its centre is still in clear air.
    const margin=.21+.14*smoothstep(t,.6,2.4);
    const sideFloor=Math.max(sim.floor(x+c*margin,z-s*margin),sim.floor(x-c*margin,z+s*margin));
    let clearance=y-sideFloor,raised=0;
    if(allowRise&&t>1.25&&clearance<1.05){
      const center=sim.floor(x,z);
      const need=Math.max(0,Math.max(center+.49,sideFloor+.33)-y)*range/t;
      if(need<3.92){
        ridge=Math.max(ridge,need+.39*(1-smoothstep(clearance,.19,1.05)));
        raised=need*t/range;
        clearance=Math.max(.62,clearance+raised);
      }
    }
    if(clearance>.23&&clearance<.61)reach=Math.min(reach,Math.max(.19,t-.29)+(range-t+.29)*smoothstep(clearance,.23,.61));
    const cutaway=tower&&(x-tower.x)**2+(z-tower.z)**2<(tower.r+.25)**2;
    if(clearance<=.23||(!cutaway&&sim.solid(x,y+raised,z,.25,false))){
      if(t-.29<reach){
        reach=Math.max(.19,t-.29);
        const ground=sim.floor(x,z);
        lookingUp=ray.y>.15&&y<ground+.25&&ground<m.y+.48;
      }
      break;
    }
  }
  // Closing the boom must remain immediate. After clearing a wall, ease
  // out at a bounded speed so adjacent edges cannot pump the view.
  state.returnSpeed=reach<p.arm?0:Math.min(state.returnSpeed+dt*38,8);
  p.arm=Math.min(reach,p.arm+Math.min(state.returnSpeed*dt,Math.max(0,reach-p.arm)*(1-Math.exp(-8*dt))));
  const squeeze=1-smoothstep(p.arm,1.04,Math.min(4.12,range));
  const wall=lookingUp?0:clamp((range-p.arm)/1.08,0,1)*squeeze;
  const freeAim=p.target?0:p.zoom;
  // A short boom normally crops the player. Lift into the space above the
  // shoulder instead. Arrows fired without a lock must retain their reticle.
  const brush=reeds(sim,eye,ray,p.arm);
  state.ridge=ridge;
  // Reeds aren't solid. Ease back down across narrow gaps between clumps,
  // without delaying the faster response required at an opaque obstacle.
  state.brush+=(brush-state.brush)*(1-Math.exp(-(brush>state.brush?16:5)*dt));
  const lift=Math.max(ridge,state.brush,wall*3.03)*(1-freeAim*.9);
  state.lift+=clamp((lift-state.lift)*(1-Math.exp(-(lift>state.lift?13:7)*dt)),-dt*7,dt*10);
  if(state.lift<.002&&lift<.002)state.lift=0;
  const pos=cam.position.copy(eye).addScaledVector(ray,-p.arm);
  const floor=sim.floor(pos.x,pos.z)+.26;
  const up=state.lift;
  pos.y=Math.max(floor,pos.y+up);
  p.aim.copy(eye).addScaledVector(ray,8);
  if(up<=.001)return 0;

  // Tilt toward the space between the hero and the locked opponent. Include
  // their feet and upper bodies; at point-blank range favour the hero.
  const pitch=p.pitch, theta=Math.cos(pitch);
  const low=Math.atan2(m.y+.08-pos.y,Math.max(.12,p.arm*theta));
  let high=Math.atan2(m.y+1.95-pos.y,Math.max(.12,p.arm*theta));
  if(p.target){
    const v=p.target,forward=(v.x-pos.x)*s+(v.z-pos.z)*c;
    if(forward>p.arm*theta){
      high=Math.max(high,Math.atan2(v.y+(v.boss?2.55:(v.hitHeight??1.06)+.53)-pos.y,forward));
    }
  }
  const needed=Math.min(.59,.5*(high-low)+.067);
  const fov=Math.max(.42,needed);
  const depth=(8+p.arm)*theta;
  const wanted=Math.atan2(eye.y-pos.y+Math.sin(pitch)*1.1,p.arm*theta+1.1*theta);
  const angle=clamp(wanted,Math.min(high-fov+.03,low+fov-.03),low+fov-.03);
  const tilt=smoothstep(up,0,.55)*(1-freeAim);
  const adjusted=lerpPitch(pitch,angle,tilt);
  p.aim.y=pos.y+Math.tan(adjusted)*depth;
  return tilt*Math.max(0,needed*360/Math.PI-56);
}
function lerpPitch(from,to,k){return clamp(from+(to-from)*k,-1.47,1.2)}
