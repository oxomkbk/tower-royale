/** Local to the third-person mode. Mouse/touch input is accumulated in
 * angular units; avoid a frame-rate-dependent multiplier on mouse events. */
const storageKey='canglan.wild.camera.v1';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const blend=(k,dt)=>1-Math.exp(-k*dt);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const chase=(v,goal,a,k,dt)=>v+clamp((goal-v)*blend(k,dt),-a*dt,a*dt);
const stop=(v,h)=>v-clamp(v,-h,h);
const defaults={sensitivity:65,follow:0,distance:5.1,shake:false};
export const followLabels=['舒缓','均衡','紧随'];
function readSettings(){
  let cfg;
  try{cfg=JSON.parse(localStorage.getItem(storageKey))}catch{}
  if(!cfg||typeof cfg!=='object')return {...defaults};
  const value=(k,min,max)=>Number.isFinite(cfg[k])?clamp(cfg[k],min,max):defaults[k];
  return {sensitivity:Math.round(value('sensitivity',35,115)),
    follow:Math.round(value('follow',0,2)),distance:value('distance',3,7),shake:cfg.shake===true};
}

export class Follow {
  constructor(){
    this.options=readSettings();
    this.reset();
  }
  save(){
    try{localStorage.setItem(storageKey,JSON.stringify(this.options))}catch{}
  }
  restore(){
    Object.assign(this.options,defaults);this.save();
  }
  reset(){
    this.x=this.z=null;
    this.close=this.side=this.closeGoal=this.sideGoal=0;
    this.surge=this.zoomGoal=this.lookSide=this.lookUp=0;
    this.crossing=this.edge=this.pull=this.drift=0;
    this.height=null;
    this.cancel();
  }
  cancel(){
    this.turnX=this.turnY=this.lockDrag=this.autoRate=this.tiltRate=0;
    this.autoSign=this.panRate=this.riseRate=0;this.focus=null;
  }
  turn(p,dx,dy,k){
    if(p.target){
      // A deliberate drag releases lock, independent of mouse polling rate.
      this.lockDrag+=Math.hypot(dx,dy)*k;
      if(this.lockDrag<.071)return;
      p.target=null;this.lockDrag=0;
    }
    // An intentional hand movement takes priority over automatic coasting.
    if(dx||dy)this.autoRate=this.tiltRate=0;
    const gain=k*this.options.sensitivity*.01*(1-p.zoom*.5);
    // Limit the backlog so a fast flick cannot continue to spin the view.
    this.turnX=clamp(this.turnX-gain*dx,-.225,.225);
    this.turnY=clamp(this.turnY-gain*.81*dy,-.139,.139);
  }
  step(p,dt,m,w){
    const preset=this.options.follow;
    const tick=Math.min(dt,1/24);
    this.lockDrag*=Math.exp(-tick*8);
    const t=w.active?w.gates[w.index]:p.target;
    const travelling=!t&&Number.isFinite(p.heading);
    const d=t?Math.hypot(t.x-m.x,t.z-m.z):Infinity;
    if(t!==this.focus){
      if(t&&!w.active){
        const side=wrap(Math.atan2(t.x-m.x,t.z-m.z)-p.yaw);
        this.autoSign=Math.abs(side)>.15?Math.sign(side):0;
        // Choose the shorter approach once, never change shoulders in a combo.
        this.flank=side>.24?-1:1;
      }
      this.focus=t;this.lockDrag=0;
    }
    // In a duel orbit far enough off the line of attack for both silhouettes
    // to read. Collapse the orbit on drawing the bow, not on every hit.
    const near=t&&!w.active?ease((6.65-d)/3.7)*(1-p.zoom):0;
    const k=blend(15+preset*3,tick);
    this.closeGoal+=(near-this.closeGoal)*k;
    this.sideGoal+=((this.flank||1)*near-this.sideGoal)*k;
    this.close+=(this.closeGoal-this.close)*k;this.side+=(this.sideGoal-this.side)*k;
    if(t||travelling){
      const dead=travelling?.072:w.active?.011:.016+ease((2.1-d)/1.2)*.036*(1-p.zoom);
      const bearing=travelling?p.heading:Math.atan2(t.x-m.x,t.z-m.z)+(w.active?0:this.side*(t.boss?.43:.61));
      const maxSpeed=(travelling?1.29:w.active?1.27:1.53)+preset*.31;
      const pitch=travelling?-.17:w.active?-.14:clamp(Math.atan2(t.y-m.y-(t.boss?.94:.58),d+2)-this.close*.168,-.55,.42);
      // Bounded acceleration and braking replace snapping the velocity to zero
      // on every change of sign. Small substeps keep braking stable at 30 Hz.
      const steps=Math.ceil(tick*120),h=tick/steps;
      const response=ease((d-.52)/.85);
      for(let i=0;i<steps;i++){
        let error=wrap(bearing-p.yaw);
        if(Math.abs(error)>2.7&&this.autoSign)error=Math.abs(error)*this.autoSign;
        if(Math.abs(error)>.2&&d>.77)this.autoSign=Math.sign(error);
        const goal=clamp(stop(error,dead)*(5.7+preset),-maxSpeed,maxSpeed)*response;
        const v=chase(this.autoRate,goal,7.5+preset*2.9,18+4*preset,h);
        const up=chase(this.tiltRate,clamp((pitch-p.pitch)*(4.4+preset),-.78,.78),4.5+preset,16,h);
        p.yaw+=(v+this.autoRate)*.5*h;
        p.pitch+=(up+this.tiltRate)*.5*h;
        this.autoRate=v;this.tiltRate=up;
      }
      this.turnX=this.turnY=0;
    }else{
      this.autoSign=0;
      const brake=(13+preset*3)*tick;
      const v=stop(this.autoRate,brake),up=stop(this.tiltRate,brake);
      p.yaw+=(this.autoRate+v)*.5*tick;p.pitch+=(this.tiltRate+up)*.5*tick;
      this.autoRate=v;this.tiltRate=up;
      const gain=blend(29+preset*7,tick);
      const maxRate=(2.34+preset*.35)*(1-p.zoom*.34);
      const step=Math.min(gain,tick*maxRate/Math.max(.0001,Math.hypot(this.turnX,this.turnY*1.35)));
      const yaw=this.turnX*step,pitch=this.turnY*step;
      this.turnX-=yaw;this.turnY-=pitch;
      p.yaw+=yaw;p.pitch=clamp(p.pitch+pitch,-.93,.68);
    }
  }
  // When a target cuts across the shoulder, frame both fighters before
  // orbiting. Ease the lens back to its ordinary single-subject shot after
  // the crossing. These offsets never affect the player's aim or movement.
  framePair(p,m,dt){
    const t=p.target;
    let lateral=0,back=0;
    if(t){
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
      const x=t.x-m.x,z=t.z-m.z;
      const front=s*x+c*z;
      const across=s*z-c*x;
      const spill=Math.max(0,Math.abs(across)-Math.max(.9,(p.distance+front)*.49));
      const reach=1-ease((Math.hypot(x,z)-8)/6);
      lateral=clamp(across*.26,-1.24,1.24)*ease(spill/2.1)*reach;
      back=Math.max(ease((.35-front)/4),ease(spill/3.4)*.77)*reach;
    }
    const tick=Math.min(dt,1/24);
    this.edge+=(lateral-this.edge)*blend(10,tick);
    this.drift=chase(this.drift,this.edge,3.55,12,tick);
    this.crossing+=(back-this.crossing)*blend(back>this.crossing?15:5,tick);
    this.pull=chase(this.pull,this.crossing,3.75,13,tick);
  }
  track(m,dt,zoom){
    if(this.x===null||Math.hypot(m.x-this.x,m.z-this.z)>Math.max(3,dt*59+1)){
      this.x=this.x1=this.x2=m.x;this.z=this.z1=this.z2=m.z;this.surge=0;return;
    }
    // The player moves a little ahead of the boom on acceleration. Keep
    // that lead bounded during grapples, dodges and precise bow aiming.
    this.surge=m.hook||m.dash?1:this.surge*Math.exp(-14*dt);
    const k=31+this.options.follow*8+zoom*35;
    const lead=.49*(1-.8*zoom)+this.surge*.21*(1-zoom);
    // Exact double-pole response to a step. Soften the leash rather than
    // abruptly clamping it on the last frame of a dash.
    const h=k*dt,decay=Math.exp(-h);
    this.x2=m.x+((this.x2-m.x)+(this.x1-m.x)*h)*decay;
    this.z2=m.z+((this.z2-m.z)+(this.z1-m.z)*h)*decay;
    this.x1=m.x+(this.x1-m.x)*decay;this.z1=m.z+(this.z1-m.z)*decay;
    const dx=this.x2-m.x,dz=this.z2-m.z,d2=(dx*dx+dz*dz)/(lead*lead);
    const a=1/Math.sqrt(Math.sqrt(1+d2*d2));
    this.x=m.x+dx*a;this.z=m.z+dz*a;
  }
  raise(height,m,dt){
    if(this.height===null||Math.abs(height-this.height)>4){
      this.height=this.y1=this.y2=height;return height;
    }
    // Lead a grapple's landing slightly. The simulated path ends with a
    // vertical velocity discontinuity; let the lens arrive on a shallow arc.
    const hook=m.hook;
    if(hook?.total&&Number.isFinite(hook.y)){
      const time=hook.total-hook.elapsed;
      height+=clamp(hook.y-m.y,-1.55,1.55)*ease(1-time/.155)*.74;
    }
    const h=(m.air?23:27)*dt+this.options.follow*dt*5,decay=Math.exp(-h);
    this.y2=height+((this.y2-height)+(this.y1-height)*h)*decay;
    this.y1=height+(this.y1-height)*decay;
    const gap=.78+.49*this.surge,dy=(this.y2-height)/gap;
    return this.height=height+(this.y2-height)/Math.sqrt(Math.sqrt(1+dy**4));
  }
  compose(yaw,pitch,dt){
    // Apply limits to camera-only corrections as well as the orbit. Otherwise
    // aiming at a strafing target or a release while zoomed can whip the lens
    // even when the boom itself has a perfectly smooth trajectory.
    const tick=Math.min(dt,1/24),steps=Math.ceil(tick*120),h=tick/steps;
    const a=14+this.options.follow*4;
    for(let i=0;i<steps;i++){
      const x=yaw-this.lookSide,y=pitch-this.lookUp;
      let v=chase(this.panRate,clamp(x*10,-1.46,1.46),a,33,h);
      let u=chase(this.riseRate,clamp(y*10,-1.64,1.64),a,33,h);
      // Share the angular budget with the orbit. Avoid an invisible backlog
      // in the last-resort quaternion limiter when a target reverses course.
      const vx=v+this.autoRate,vy=u+this.tiltRate,cap=1.78+this.options.follow*.35;
      const speed=Math.hypot(vx,vy);
      if(speed>cap){v=vx*cap/speed-this.autoRate;u=vy*cap/speed-this.tiltRate}
      this.lookSide+=(this.panRate+v)*h*.5;this.lookUp+=(this.riseRate+u)*h*.5;
      this.panRate=v;this.riseRate=u;
    }
  }
}
