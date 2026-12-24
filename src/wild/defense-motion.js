/** Presentation clocks only. Directions come from the simulation in world
 * space. Pose offsets are in local rig metres, with +X on the left. */
import {dodgeTime} from './footwork.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const pulse=(t,start,peak,end)=>ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)));

/** Compare the current ground velocity with the momentum of the last
 * few strides. A reversal at unchanged speed still needs a catch step.
 * A steady orbit, acceleration out of rest or a turn in place does not. */
export class CheckStep {
  constructor(){this.clear()}
  clear(){
    this.age=1;this.vx=this.vz=this.x=this.z=this.energy=0;
    this.load=this.swing=this.weight=this.rebound=this.push=this.gather=this.hold=0;
    this.side=1;
  }
  advance(k,dt,grounded,vx,vz,speed){
    if(!grounded||k.evadeAge<.32){this.clear();return}
    const scale=speed/Math.max(.001,Math.hypot(vx,vz));
    vx*=scale;vz*=scale;
    const old=Math.hypot(this.vx,this.vz);
    const projected=(vx*this.vx+vz*this.vz)/Math.max(old,.001);
    if(this.age>.24&&old>2.12&&projected<old*.57){
      const {dir}=k.actor;
      const cross=(this.vx*Math.cos(dir)-this.vz*Math.sin(dir))/old;
      const l=k.joints.foot_l.p,r=k.joints.foot_r.p;
      // The outside boot catches a side cut. For a stop on the line of
      // travel prefer the ankle which is already furthest down that line.
      this.side=Math.abs(cross)>.36?Math.sign(cross):
        ((l.z-r.z)*(this.vx*Math.sin(dir)+this.vz*Math.cos(dir))>=0?1:-1);
      this.dx=this.vx/old;this.dz=this.vz/old;
      this.energy=clamp((old-1.45)/4.1+.22*clamp(-projected/old));
      this.age=0;
    }
    const f=1-Math.exp(-dt*12);
    this.vx+=(vx-this.vx)*f;this.vz+=(vz-this.vz)*f;
    if(this.age>=.26)return;
    const t=this.age+=dt;
    const {dir}=k.actor;
    this.x=this.dx*Math.cos(dir)-this.dz*Math.sin(dir);
    this.z=this.dx*Math.sin(dir)+this.dz*Math.cos(dir);
    this.weight=this.energy*pulse(t,0,.067,.24);
    this.load=this.energy*pulse(t,.009,.087,.202);
    this.rebound=this.energy*pulse(t,.095,.159,.24);
    // A full stop gathers the feet in sequence. When accelerating back
    // the other way the catching heel must release much earlier.
    this.push=clamp(-(vx*this.dx+vz*this.dz)/5);
    this.swing=pulse(t,.046,.091,.141);
    const release=.139-.071*this.push;
    this.hold=ease((t-.039)/.021)*(1-ease((t-release)/.031));
    this.gather=pulse(t,release-.007,release+.043,release+.117);
  }
}

/** A step dodge has three beats. Extend the leading leg, catch the root
 * on the outside heel, then swing the free leg under the hips. A wall
 * can stop translation before the invulnerability timer runs out. */
export class DodgeStep {
  constructor(){this.clear()}
  clear(){
    this.time=1;this.touch=this.load=this.amount=this.recover=0;
    this.push=this.trail=this.lead=this.settle=0;
  }
  start(u){
    this.time=0;this.end=dodgeTime;this.stalled=0;this.redirect=0;
    this.x=u.x;this.z=u.z;this.prev=u.dash;
    this.angle=Math.atan2(u.dashX||0,u.dashZ||0);
  }
  advance(u,dt){
    this.touch=false;
    if(this.time>.41)return;
    const before=this.time;
    const t=this.time+=dt;
    // Sample displacement only on a simulation tick. A render frame
    // between two simulation steps must never count as hitting a wall.
    if(typeof u.dash==='number'&&this.prev>u.dash&&this.end===dodgeTime){
      const elapsed=this.prev-u.dash;
      const distance=(u.x-this.x)*Math.sin(this.angle)+(u.z-this.z)*Math.cos(this.angle);
      this.stalled=distance<elapsed*1.75?this.stalled+elapsed:0;
      if(this.stalled>.031&&u.dash>.065){
        this.redirect=before;
        this.end=Math.min(dodgeTime,t+.061);
      }
      else if(!u.dash&&t<dodgeTime)this.end=t;
      this.x=u.x;this.z=u.z;this.prev=u.dash;
    }
    const ground=t-this.end;
    // Retiming from zero would teleport both knees and the entire torso
    // on the frame a wall is detected. Bend only the remaining path.
    let phase=clamp(t/dodgeTime);
    if(this.end<dodgeTime)phase+=(1-phase)*ease((t-this.redirect)/(this.end-this.redirect));
    this.touch=before<this.end&&ground>=0;
    this.amount=ease(t/.061)*(1-ease((ground-.061)/.126));
    this.push=1-ease((phase-.34)/.57);
    this.lead=pulse(phase,0,.41,1);
    this.trail=ease((phase-.19)/.63)*(1-ease((ground+.007)/.092));
    this.load=pulse(ground,-.029,.037,.143);
    this.recover=ease((ground-.011)/.109);
    this.settle=ease((ground+.009)/.021)*(1-ease((ground-.074)/.065));
  }
}

// edge = sideways sweep, lift = rising blade, extension = forward check,
// turn = wrist yaw, depth = rearward travel, time = recovery scale.
const defense=(edge,lift,extension,turn,depth,time)=>({edge,lift,extension,turn,depth,time});
const styles={
  jian:    defense(.215,.155,.109,.81,.16,1),
  spear:   defense(.116,.109,.163,.39,.142,1.08),
  daggers: defense(.136,.123,.094,.68,.119,.82),
  hammer:  defense(.071,.057,.144,.22,.082,1.23),
  bow:     defense(.191,.113,.057,.58,.181,.93),
  crossbow:defense(.128,.107,.181,.42,.115,.88)
};

/** Contact starts at the hilt. The knees yield one beat later, then
 * either redirect the opponent's blade or return to a closed guard.
 * Keep overlapping contacts so a second blow never zeroes the first. */
export class Deflection {
  constructor(weapon){
    this.style=styles[weapon]||styles.jian;
    this.hits=Array.from({length:3},()=>({age:1}));
    this.clear();
  }
  clear(){
    for(const h of this.hits)h.age=1;
    this.next=0;this.active=false;
    this.press=this.load=this.side=this.redirect=this.sweep=this.beaten=0;
  }
  add(side,parry,scale){
    const h=this.hits[this.next];
    this.next=(this.next+1)%this.hits.length;
    h.age=0;h.side=side;h.parry=parry;h.scale=scale;
    this.active=true;
  }
  advance(dt){
    if(!this.active)return;
    this.active=false;
    let press=0,load=0,side=0,redirect=0,sweep=0,beaten=0;
    for(const h of this.hits){
      const t=h.age+=dt/this.style.time;
      if(t>=.295)continue;
      this.active=true;
      if(h.parry<0){
        beaten+=h.scale*h.side*pulse(t,.004,.093,.295);
        continue;
      }
      const catchArm=h.scale*pulse(t,0,.031,h.parry?.108:.175);
      const knees=h.scale*pulse(t,.018,.082,h.parry?.191:.273);
      press+=catchArm;side+=h.side*knees;
      load+=knees*(h.parry?.61:1);
      if(h.parry){
        const open=h.scale*pulse(t,.018,.097,.243);
        redirect+=open;sweep+=h.side*open;
      }
    }
    this.press=clamp(press);this.load=clamp(load);
    this.side=Math.max(-1,Math.min(1,side));
    this.redirect=clamp(redirect);this.sweep=Math.max(-1,Math.min(1,sweep));
    this.beaten=Math.max(-1,Math.min(1,beaten));
  }
}
