import {Vector3,Quaternion} from 'three';
import {Follow} from './follow.js';
import {AutoPilot,bufferTaps} from './auto.js';
import {routeHands} from './intent.js';
import {clearView} from './sightline.js';
import {dist,clamp} from './arena.js';
import {shared} from '../render/terrain.js';
import {setDuelView} from '../render/duel-view.js';
import {settings} from '../game/settings.js';

const keys={
  KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ShiftLeft:'sprint',ShiftRight:'sprint',
  Space:'jump',KeyQ:'guard',KeyE:'hook',KeyF:'use',KeyR:'ult',KeyC:'heal',KeyV:'dash',KeyX:'arts',
  ControlLeft:'dash',KeyT:'spar',Tab:'lock',KeyM:'map',KeyJ:'attack',KeyK:'aim',KeyG:'guide',
};
const arc=t=>Math.atan2(Math.sin(t),Math.cos(t));
const smooth=(k,dt)=>1-Math.exp(-k*dt);

export class Pilot {
  constructor(game){
    this.g=game;
    this.root=game.root;
    this.cam=game.st.cam;
    this.abort=new AbortController();
    this.touch=matchMedia('(pointer:coarse)').matches;
    this.keys=new Set();this.queue=new Set();
    this.touches=new Map();
    this.ray=new Vector3();this.eye=new Vector3();this.aim=new Vector3();
    this.follow=new Follow();
    this.lastView=new Quaternion();
    this.reset();this.bind();
  }
  reset(){
    this.auto?.release();this.auto=null;this.heading=null;
    this.follow.reset();this.clearance=null;this.viewReady=false;
    this.yaw=Math.PI*.75;this.pitch=-.138;this.range=this.follow.options.distance;this.arm=this.range;
    this.distance=this.range;
    this.elevation=null;this.zoom=0;this.target=null;this.space=0;this.clear();
    this.kick=this.sway=this.flow=0;
  }
  clear(){
    this.follow.cancel();this.largeMap=false;
    this.keys.clear();this.queue.clear();this.touches.clear();this.drag=null;this.pending={};
    this.stick=null;this.jx=this.jz=0;this.bow=false;this.run=false;
    this.g.hud?.stick(0,0);this.g.hud?.controls?.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'));
  }
  bind(){
    const on=(t,k,f,o={})=>t.addEventListener(k,f,{...o,signal:this.abort.signal});
    const r=this.root,g=this.g;
    on(window,'keydown',e=>{
      if(g.phase!=='play'){
        if(g.phase==='showcase'&&e.code==='Escape'&&!e.repeat){
          e.preventDefault();g.leaveFinale();return;
        }
        if(g.phase==='finish'&&['Space','Enter','Escape'].includes(e.code)&&!e.repeat){
          e.preventDefault();g.reveal();return;
        }
        if(e.code==='KeyP'&&!e.repeat&&!e.altKey&&!e.metaKey&&g.phase==='pause'){e.preventDefault();g.resume();return}
        if(e.code==='Escape'&&!e.repeat){
          if(g.phase==='pause')g.resume(false);
          else if(g.phase==='select'||g.phase==='end')g.app.leaveWild();
        }
        return;
      }
      if(e.altKey||e.metaKey||e.isComposing)return;
      if(e.code==='KeyO'&&!e.ctrlKey){
        e.preventDefault();
        if(!e.repeat)this.toggleAuto();
        return;
      }
      if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)g.pause();return}
      const k=keys[e.code];if(!k)return;
      e.preventDefault();
      if(!e.repeat)this.down(k);
    });
    on(window,'keyup',e=>this.keys.delete(keys[e.code]));
    on(window,'blur',()=>g.pause());
    on(document,'visibilitychange',()=>{if(document.hidden)g.pause()});
    on(document,'pointerlockchange',()=>{
      if(document.pointerLockElement===r){this.locked=true;if(g.phase!=='play'&&g.phase!=='launch')this.unlock()}
      else if(this.locked){this.locked=false;g.pause()}
    });
    on(r,'contextmenu',e=>e.preventDefault());
    on(r,'wheel',e=>{
      if(g.phase==='play'){e.preventDefault();this.range=clamp(this.range+Math.sign(e.deltaY)*.35,3,7)}
    },{passive:false});
    on(r,'pointerdown',e=>{
      if(g.phase!=='play')return;
      const button=e.target.closest('[data-act]');
      if(button?.dataset.act==='pause'){g.pause();return}
      if(button?.dataset.act==='map'){e.preventDefault();this.largeMap=!this.largeMap;return}
      if(e.pointerType!=='mouse')e.preventDefault();
      if(!document.pointerLockElement)r.setPointerCapture?.(e.pointerId);
      if(e.pointerType!=='mouse'){this.touch=true;r.classList.add('touch')}
      let k=button?.dataset.act;
      if(!k&&e.pointerType!=='mouse'){
        if(e.clientX<innerWidth*.38&&!this.stick){
          this.stick={id:e.pointerId,x:e.clientX,y:e.clientY};
          return;
        }
        this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};return;
      }
      if(k==='aim'){this.bow=!this.bow;button.classList.toggle('pressed',this.bow);return}
      if(k==='sprint'){this.run=!this.run;button.classList.toggle('pressed',this.run);return}
      if(!k){
        if(!this.locked&&!this.touch){
          this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};this.lock();
        }
        k=['attack','lock','aim'][e.button];
      }
      if(k){
        this.down(k);button?.classList.add('pressed');this.touches.set(e.pointerId,{k,button});
        if(e.pointerType!=='mouse'&&k==='attack')this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
      }
    });
    // Pointer Events report only the first pressed mouse button. Track chords
    // separately so a held right button never swallows the left-button shot.
    on(r,'mousedown',e=>{if(g.phase==='play'&&!e.target.closest('[data-act]')){
      if(e.button===0)this.down('attack');if(e.button===2)this.down('aim');
    }});
    on(window,'mouseup',e=>this.keys.delete(['attack','lock','aim'][e.button]));
    const up=e=>{
      const a=this.touches.get(e.pointerId);
      if(a){this.keys.delete(a.k);a.button?.classList.remove('pressed');this.touches.delete(e.pointerId)}
      if(e.pointerId===this.stick?.id){this.stick=null;this.jx=this.jz=0;g.hud.stick(0,0)}
      if(e.pointerId===this.drag?.id)this.drag=null;
    };
    on(window,'pointerup',up);on(window,'pointercancel',up);
    on(window,'mousemove',e=>{
      if(this.locked&&g.phase==='play'&&Math.abs(e.movementX)<500&&Math.abs(e.movementY)<500)this.turn(e.movementX,e.movementY,.00255);
    });
    on(r,'pointermove',e=>{
      if(g.phase!=='play'||this.locked)return;
      if(this.stick?.id===e.pointerId){
        const dx=e.clientX-this.stick.x,dz=this.stick.y-e.clientY;
        const size=Math.max(Math.min(innerHeight*.092,54),Math.hypot(dx,dz));
        this.jx=dx/size;this.jz=dz/size;g.hud.stick(this.jx,this.jz);
      }else if(this.drag?.id===e.pointerId){
        const d=this.drag;
        this.turn(e.clientX-d.x,e.clientY-d.y,2.55/innerHeight);
        d.x=e.clientX;d.y=e.clientY;
      }
    });
  }
  down(k){
    if(!this.keys.has(k))this.queue.add(k);
    this.keys.add(k);
  }
  lock(){
    if(!this.touch&&!document.pointerLockElement){
      try{this.root.requestPointerLock?.()?.catch(()=>{})}catch{}
    }
  }
  unlock(){this.locked=false;if(document.pointerLockElement===this.root)document.exitPointerLock()}
  turn(dx,dy,k){
    if(!this.auto)this.follow.turn(this,dx,dy,k);
  }
  toggleAuto(){
    // Do not call clear/reset here. Keep the physical held keys, pointer
    // lock, aim spring, camera boom, current target and any committed move.
    if(this.auto){this.auto.release();this.auto=null}
    else {
      const sim=this.g.sim;
      bufferTaps(sim,this.queue,this.pending);
      const f=+this.keys.has('up')-this.keys.has('down')+this.jz;
      const r=+this.keys.has('right')-this.keys.has('left')+this.jx;
      const len=Math.max(1,Math.hypot(f,r)),c=Math.cos(this.yaw),s=Math.sin(this.yaw);
      this.auto=new AutoPilot(sim,this.target,{pending:this.pending,yaw:this.yaw,pitch:this.pitch,
        aim:this.bow||this.keys.has('aim'),dx:(s*f-c*r)/len,dz:(c*f+s*r)/len});
    }
    this.heading=null;
    this.pending={};
    this.queue.clear();
  }
  automatic(){
    const sim=this.g.sim,m=sim.me,a=this.auto.next(this.yaw),guide=this.queue.has('guide');
    if(a.spar)sim.spar(this.yaw);
    this.queue.clear();
    const t=a.target;
    this.target=t&&!t.dead&&dist(m,t)<30?t:null;
    // An ordinary travel heading is not a target. Never show a lock
    // marker or change shoulder side for a waypoint or pickup.
    if(this.target||sim.winds.active)this.heading=null;
    else if(a.dx||a.dz||a.hook)this.heading=a.hook?a.yaw:Math.atan2(a.dx,a.dz);
    return guide?{...a,guide:true}:a;
  }
  rival(fov=.65,maxRange=22){
    const sim=this.g.sim,m=sim.me;
    let best=null,s=Infinity;
    for(const v of sim.targets){
      if(v===m||v.dead)continue;
      const a=Math.abs(arc(Math.atan2(v.x-m.x,v.z-m.z)-this.yaw)),d=dist(v,m);
      if(a<fov&&d<maxRange&&d+8*a<s&&sim.clear(m,v)){best=v;s=d+8*a}
    }
    return best;
  }
  input(){
    const sim=this.g.sim,u=sim.me;
    const held=k=>this.keys.has(k)||this.queue.has(k);
    const edge=k=>this.queue.has(k);
    if(!this.auto&&edge('lock')){
      this.target=this.target?null:this.rival(1.25,28)||this.rival(Math.PI+.01,15);
    }
    if(edge('spar')&&sim.free){
      if(sim.spar(this.yaw))this.g.hud.say('陪练现身 · 锁敌后用飞索近身',2);
      else this.g.hud.say('当前正在交战');
    }
    if(this.auto)return this.automatic();
    let f=+held('up')-held('down')+this.jz,r=+held('right')-held('left')+this.jx;
    const len=Math.max(1,Math.hypot(f,r)),c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    if(this.target?.dead||this.target?.beast&&sim.alive>1)this.target=null;
    const a={dx:(s*f-c*r)/len,dz:(c*f+s*r)/len,yaw:this.yaw,pitch:this.pitch,
      aim:this.bow||held('aim'),sprint:this.run||held('sprint'),
      locked:!!this.target,guide:edge('guide'),
      glide:held('jump'),target:this.target};
    routeHands(sim,this,a);
    if((a.arts||a.ult)&&!a.target)a.target=this.rival(.58,22);
    // Keep lateral input tangent to a close locked foe so a sidestep
    // does not run straight through them as the camera catches up.
    if(a.locked&&r&&!a.dash&&!a.hook&&!a.sprint&&!u.air){
      const d=dist(u,a.target),angle=arc(Math.atan2(a.target.x-u.x,a.target.z-u.z)-this.yaw);
      const blend=clamp((7.5-d)/3,0,1)*clamp((1.26-Math.abs(angle))/.56,0,1);
      const offset=angle*blend;
      a.dx=(s*f-c*r)/len*Math.cos(offset)+(c*f+s*r)/len*Math.sin(offset);
      a.dz=(c*f+s*r)/len*Math.cos(offset)-(s*f-c*r)/len*Math.sin(offset);
    }
    this.queue.clear();
    if(a.aim&&this.target){
      const t=this.target;
      const travel=dist(t,u)/52;
      const dx=t.x-u.x+(t.vx||0)*travel,dz=t.z-u.z+(t.vz||0)*travel;
      a.yaw=Math.atan2(dx,dz);
      a.pitch=Math.atan2(t.y+(t.boss?1.85:t.hitHeight??1.06)-u.y-1.24,Math.hypot(dx,dz));
    }else if(a.aim){
      // Converge the muzzle with the reticle, accounting for the camera shoulder.
      if(a.attack&&!u.attackCD){
        const ray=this.cam.getWorldDirection(this.ray);
        let best=46;
        for(const v of sim.targets){
          if(v===u||v.dead)continue;
          const off=this.aim.set(v.x,v.y+(v.boss?1.85:v.hitHeight??1.03),v.z).sub(this.cam.position);
          const t=off.dot(ray);
          if(t>0&&t<best&&off.addScaledVector(ray,-t).length()<1.25)best=t;
        }
        const q=this.aim.copy(this.cam.position).addScaledVector(ray,best);
        a.yaw=Math.atan2(q.x-u.x,q.z-u.z);
        a.pitch=Math.atan2(q.y-u.y-1.24,dist(q,u));
      }
    }else if(!a.hook&&(a.attack||a.guard||a.locked)){
      const v=a.target||this.rival(.87,5.1);
      if(v)a.yaw=Math.atan2(v.x-u.x,v.z-u.z);
    }
    return a;
  }
  impact(force,side=0){
    if(!settings.shake||!this.follow.options.shake)return;
    this.kick=Math.max(this.kick,force);this.sway=side*force;
  }
  camera(dt){
    const sim=this.g.sim,m=sim.me,cam=this.cam;
    const w=sim.winds;
    if(w.active)this.target=null;
    if(this.target){
      const t=this.target,d=dist(t,m);
      if(t.dead||d>31||!sim.clear(m,t))this.target=null;
    }
    const feel=this.follow.options.follow;
    this.follow.lens(this,m,dt);
    this.follow.step(this,dt,m,w);
    this.follow.framePair(this,m,dt);
    this.follow.track(m,dt,this.zoom);
    this.kick*=Math.exp(-dt*14);this.sway*=Math.exp(-dt*16);
    this.flow+=((w.active||m.glide?1:m.sprinting?.48:0)-this.flow)*smooth(5.3,dt);
    const z=this.zoom,s=Math.sin(this.yaw),c=Math.cos(this.yaw),p=Math.cos(this.pitch);
    const {close,pull}=this.follow;
    const shoulder=this.follow.shoulderOffset(z,dt);
    const crowd=this.follow.framing(sim.units,m,dt);
    const widen=(sim.boss&&!sim.boss.dead&&dist(sim.boss,m)<13)?1:this.target?.beast?.44:
      (m.combat?.23:0)+crowd*.55;
    this.space=(this.space||0)+(widen-(this.space||0))*smooth(4,dt);
    const height=m.y-this.follow.flightLift(m)+1.42+.18*z+(this.space*.69+pull*.38)*(1-z)+close*.33;
    this.elevation=this.follow.raise(height,m,dt);
    const shift=shoulder+.036*this.sway*(1-z);
    const pivot=this.eye.set(this.follow.x-c*shift,this.elevation,this.follow.z+s*shift);
    const ray=this.ray.set(s*p,Math.sin(this.pitch),c*p);
    this.distance+=(this.range-this.distance)*smooth(7.8,dt);
    const max=(this.distance+this.space*1.42+this.flow*.27+close*.14+pull*1.45-this.kick*.064)*(1-z)+z*2.86;
    const extraFov=clearView(this,dt,max);
    this.compose(dt,s,c,z);
    // A near wall may shorten the camera arm immediately. Limit how fast
    // the view can tilt, including the first frame after a platform edge.
    if(this.viewReady){
      const limit=(this.target||w.active?1.87:2.55)+feel*.37;
      cam.quaternion.copy(this.lastView.rotateTowards(cam.quaternion,limit*Math.min(dt,.042)));
    }
    this.lastView.copy(cam.quaternion);this.viewReady=true;
    cam.fov+=(56-z*14+extraFov+(this.flow*1.45-this.kick*.67)*(1-z)-cam.fov)*smooth(8,dt);
    cam.near=.08;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    // Tower materials keep a 30% floor at ordinary coverage. Raise the
    // cutaway weight just inside the sight line when a tower crosses it.
    const coverage=1+Math.max(this.clearance.cover*.46,clamp(this.clearance.lift*.28,0,.18));
    shared.occ.value[0].set(m.x,m.y-.8,m.z,coverage);
    const other=shared.occ.value[1],enemy=this.target;
    setDuelView(m,enemy||m.cutTarget);
    if(enemy)other.set(enemy.x,enemy.y-.73,enemy.z,coverage);
    else other.w=0;
  }
  compose(dt,s,c,zoom){
    // Track only the optical correction. Free-look still responds immediately
    // and the collision solver controls where the boom can actually sit.
    const eye=this.cam.position,t=this.target;
    const depth=(this.aim.x-eye.x)*s+(this.aim.z-eye.z)*c;
    const tilt=Math.atan2(this.aim.y-eye.y,depth);
    let yaw=0,pitch=tilt-this.pitch;
    if(t&&zoom>.001){
      const dx=t.x-eye.x,dz=t.z-eye.z;
      const along=dx*s+dz*c,across=dx*c-dz*s;
      const angle=Math.atan2(across,along);
      const mix=zoom*clamp((1.25-Math.abs(angle))/.67,0,1)*clamp((along-.6)*.7,0,1);
      yaw=angle*mix;
      pitch+=(Math.atan2(t.y+(t.boss?1.85:t.hitHeight??1.06)-eye.y,Math.hypot(dx,dz))-tilt)*mix;
    }
    this.follow.compose(yaw,pitch,dt);
    this.cam.rotation.set(clamp(this.pitch+this.follow.lookUp,-1.47,1.2),this.yaw+this.follow.lookSide+Math.PI,0,'YXZ');
  }
  configure(key,value){
    if(key==='reset')this.follow.restore();
    else {this.follow.options[key]=value;this.follow.save()}
    if(key==='distance'||key==='reset')this.range=this.follow.options.distance;
    if(!this.follow.options.shake)this.kick=this.sway=0;
  }
  dispose(){this.unlock();this.abort.abort();this.clear()}
}
