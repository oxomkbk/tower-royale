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
    this.pairX=this.pairZ=this.passage=this.transit=this.pressure=this.rope=0;
    this.crowd=this.coverage=0;
    this.level=null;
    this.drawTime=0;this.drawGap=1;
    this.flank=0;this.age=0;this.absent=1;this.spin=0;this.lastBearing=0;
    this.shoulder=null;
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
  lens(p,m,dt){
    const t=p.target;
    const angle=t?Math.abs(wrap(Math.atan2(t.x-m.x,t.z-m.z)-p.yaw)):0;
    let zoom=m.aim?clamp((1.28-angle)/.8,0,1):0;
    let rate=t?12:17;
    if(p.auto){
      // An AI bow shot can last just a few simulation ticks. Treat a
      // volley as a single shot for framing, including the nocking gaps.
      // Manual bow input still gets immediate, full magnification.
      const range=t?Math.hypot(t.x-m.x,t.z-m.z):0;
      if(m.aim&&t&&angle<1&&range>4){
        this.drawTime=Math.min(.65,this.drawTime+dt);
        this.drawGap=0;
      }else{
        this.drawGap+=dt;
        if(this.drawGap>.41||!t||m.flow||m.dash)
          this.drawTime=Math.max(0,this.drawTime-1.68*dt);
      }
      zoom=.43*ease((range-4)/5)*ease((1.07-angle)/.73)*ease((this.drawTime-.13)/.47);
      rate=6.7;
    }else{
      this.drawTime=0;this.drawGap=1;
    }
    const gain=blend(rate+this.options.follow*3,dt);
    this.zoomGoal+=(zoom-this.zoomGoal)*gain;
    p.zoom+=(this.zoomGoal-p.zoom)*gain;
  }
  step(p,dt,m,w){
    const preset=this.options.follow;
    const tick=Math.min(dt,1/24);
    this.lockDrag*=Math.exp(-tick*8);
    const t=w.active?w.gates[w.index]:p.target;
    const travelling=!t&&Number.isFinite(p.heading);
    const d=t?Math.hypot(t.x-m.x,t.z-m.z):Infinity;
    const auto=p.auto&&!w.active;
    const passing=m.shadowStep&&m.dash||m.hero==='yueying'&&m.flow;
    this.passage=passing?.43:Math.max(0,this.passage-tick);
    // During a long forward grapple the lens may trail several metres
    // safely. A sideways or backwards grapple still needs a short leash.
    const rope=m.hook;
    if(rope&&Number.isFinite(rope.ax)){
      const x=rope.x-rope.ax,z=rope.z-rope.az,length=Math.hypot(x,z);
      const facing=(x*Math.sin(p.yaw)+z*Math.cos(p.yaw))/Math.max(length,.1);
      this.rope=ease((facing-.48)/.49)*ease((length-3.2)/7.8);
    }else this.rope*=Math.exp(-5.3*tick);
    this.transit=m.flow||m.hook||this.passage?1:this.transit*Math.exp(-5.2*tick);
    const angle=t?Math.atan2(t.x-m.x,t.z-m.z):0;
    const speed=t&&t===this.focus?Math.abs(wrap(angle-this.lastBearing))/Math.max(.001,tick):0;
    const fast=ease((speed-.83)/2.57)*ease((4.68-d)/2.42);
    this.spin+=(fast-this.spin)*blend(fast>this.spin?18:6,tick);
    this.lastBearing=angle;
    if(t!==this.focus){
      this.age=0;
      if(t&&!w.active){
        const side=wrap(Math.atan2(t.x-m.x,t.z-m.z)-p.yaw);
        // A fresh lock in a crowd can be on the other side of the hero.
        // Keep the chosen shoulder across a short break or a new target.
        if(!auto||this.absent>.37||!this.flank){
          this.flank=side>.24?-1:1;
          this.autoSign=Math.abs(side)>.15?Math.sign(side):0;
        }
      }
      this.focus=t;this.lockDrag=0;
    }
    this.age+=tick;
    this.absent=t?0:this.absent+tick;
    // In a duel orbit far enough off the line of attack for both silhouettes
    // to read. Collapse the orbit on drawing the bow, not on every hit.
    const crossing=ease(this.passage/.28);
    const near=t&&!w.active?Math.max(ease((6.65-d)/3.7),crossing*.86)*(1-p.zoom):0;
    const k=blend((auto?10:15)+preset*3,tick);
    this.closeGoal+=(near-this.closeGoal)*k;
    this.sideGoal+=((this.flank||1)*near-this.sideGoal)*k;
    this.close+=(this.closeGoal-this.close)*k;this.side+=(this.sideGoal-this.side)*k;
    if(t||travelling){
      const close=auto?ease((5.65-d)/4.15)*(1-p.zoom):0;
      const dead=travelling?.072:w.active?.011:.016+ease((2.1-d)/1.2)*.036*(1-p.zoom)+close*.144;
      const bearing=travelling?p.heading:angle+(w.active?0:this.side*(t.boss?.43:.61));
      const maxSpeed=(travelling?1.29:w.active?1.27:1.53)+preset*.31-close*.32;
      let pitch=travelling?-.17:-.14;
      if(t&&!w.active){
        // Keep a stable horizon when an opponent is launched. Follow
        // sustained elevation changes, but let short hops play inside
        // the frame. The bow still sights the actual actor in compose().
        const offset=t.y-m.y+this.flightLift(m);
        if(this.level===null)this.level=offset;
        const duel=ease((7-d)/3.6)*(1-p.zoom);
        const air=duel*(t.air||t.flow||m.air&&!m.hook?1:0);
        const drift=offset-this.level;
        const k=14-10.8*air-3*duel;
        this.level+=clamp(drift*blend(k,tick),-(12-10.3*air)*tick,(12-10.3*air)*tick);
        const height=offset+(this.level-offset)*duel;
        pitch=clamp(Math.atan2(height-(t.boss?.94:.58),d+2)-this.close*.168,-.55,.42);
      }else this.level=null;
      // Bounded acceleration and braking replace snapping the velocity to zero
      // on every change of sign. Small substeps keep braking stable at 30 Hz.
      const steps=Math.ceil(tick*120),h=tick/steps;
      // A blink through a rival and the return cut can briefly reverse
      // the bearing twice. Track the pair in space before committing to
      // an orbit. Brief AI retargets get time to settle independently.
      const acquire=!auto?1:travelling?ease(this.absent/.29):
        ease((this.age-.055-.083*close)/(.147+.113*ease((8-d)/4)));
      const anchor=travelling||w.active?0:this.spin*(auto?.79:.49);
      const response=ease((d-.52)/.85)*acquire*(1-crossing)*(1-anchor);
      for(let i=0;i<steps;i++){
        let error=wrap(bearing-p.yaw);
        if(Math.abs(error)>2.7&&this.autoSign)error=Math.abs(error)*this.autoSign;
        if(Math.abs(error)>.2&&d>.77)this.autoSign=Math.sign(error);
        const goal=clamp(stop(error,dead)*(5.7+preset-close*2.2),-maxSpeed,maxSpeed)*response;
        const v=chase(this.autoRate,goal,7.5+preset*2.9,18+4*preset,h);
        const up=chase(this.tiltRate,clamp((pitch-p.pitch)*(4.4+preset),-.78,.78)*acquire,4.5+preset,16,h);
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
  // Estimate occupancy continuously. A glancing pass at the edge of the
  // fight should not pump the focal length. Only the boom moves, so the
  // perspective stays the same, and collision clearance still wins.
  framing(units,m,dt){
    let total=0;
    if(m.combat&&units)for(const v of units){
      if(v===m||v.dead||Math.abs(m.y-v.y)>2.75)continue;
      const x=v.x-m.x,z=v.z-m.z;
      total+=ease((46-x*x-z*z)/31);
      if(total>=4.5)break;
    }
    const goal=ease((total-1.2)/3.3);
    this.coverage+=(goal-this.coverage)*blend(goal>this.coverage?5:1.95,dt);
    this.crowd=chase(this.crowd,this.coverage,1.68,6,dt);
    return this.crowd;
  }
  // When a target cuts across the shoulder, frame both fighters before
  // orbiting. Ease the lens back to its ordinary single-subject shot after
  // the crossing. These offsets never affect the player's aim or movement.
  framePair(p,m,dt){
    const t=p.target;
    const hold=ease(this.passage/.34);
    let lateral=0,back=hold,xGoal=0,zGoal=0;
    if(t){
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw);
      const x=t.x-m.x,z=t.z-m.z;
      const front=s*x+c*z;
      const across=s*z-c*x;
      const spill=Math.max(0,Math.abs(across)-Math.max(.9,(p.distance+front)*.49));
      const reach=1-ease((Math.hypot(x,z)-8)/6);
      lateral=clamp(across*.26,-1.24,1.24)*ease(spill/2.1)*reach;
      back=Math.max(hold,.44*this.spin,Math.max(ease((.35-front)/4),ease(spill/3.4)*.77)*reach);
      const ratio=Math.max(hold,.54*reach*(1-p.zoom)*ease(this.age/.27))*ease((1.1-front)/3.6)*
        Math.min(.48,3/Math.max(.1,Math.hypot(x,z)));
      xGoal=x*ratio;zGoal=z*ratio;
    }
    const tick=Math.min(dt,1/24);
    this.pairX=chase(this.pairX,xGoal,5+11*hold,9+13*hold,tick);
    this.pairZ=chase(this.pairZ,zGoal,5+11*hold,9+13*hold,tick);
    this.edge+=(lateral-this.edge)*blend(p.auto?8:10,tick);
    this.drift=chase(this.drift,this.edge,3.55,12,tick);
    this.crossing+=(back-this.crossing)*blend(back>this.crossing?(p.auto?10:15):5,tick);
    this.pull=chase(this.pull,this.crossing,3.75,13,tick);
  }
  shoulderOffset(zoom,dt){
    // The close orbit and the frame correction can add up on a new
    // lock. Bound their combined shoulder travel, independently of yaw.
    const goal=.45+zoom*.33+this.side*.77-this.close*.45+this.drift*(1-zoom);
    if(this.shoulder===null)this.shoulder=goal;
    this.shoulder=chase(this.shoulder,goal,4.6,16+zoom*14,dt);
    return this.shoulder;
  }
  track(m,dt,zoom){
    if(this.x===null||Math.hypot(m.x-this.x,m.z-this.z)>Math.max(3,dt*59+1)+6*this.transit){
      this.x=this.x1=this.x2=m.x;this.z=this.z1=this.z2=m.z;this.surge=0;return;
    }
    // The player moves a little ahead of the boom on acceleration. Keep
    // that lead bounded during grapples, dodges and precise bow aiming.
    this.surge=m.hook||m.dash||m.flow?1:this.surge*Math.exp(-14*dt);
    const pass=Math.max(ease(this.passage/.165),this.rope);
    // Absorb a flurry of small impulses before they reach the camera.
    // The boom returns to its tighter travel setting after the engagement.
    const engaged=m.combat||m.locked&&this.focus?1:0;
    this.pressure+=(engaged-this.pressure)*blend(engaged?10:4,dt);
    const k=31+this.options.follow*8+zoom*35-13*this.transit-5*pass-
      8.6*this.pressure*(1-this.transit);
    const lead=.49*(1-.8*zoom)+(this.surge*.21+.84*this.pressure+
      1.05*this.transit+5.04*pass)*(1-zoom);
    // Exact double-pole response to a step. Soften the leash rather than
    // abruptly clamping it on the last frame of a dash.
    const h=k*dt,decay=Math.exp(-h);
    const x=m.x+this.pairX,z=m.z+this.pairZ;
    this.x2=x+((this.x2-x)+(this.x1-x)*h)*decay;
    this.z2=z+((this.z2-z)+(this.z1-z)*h)*decay;
    this.x1=x+(this.x1-x)*decay;this.z1=z+(this.z1-z)*decay;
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
  // Linked attacks use a parabolic vertical displacement. Apply the same
  // correction to camera height and pitch so the horizon stays coherent.
  flightLift(m){
    if(!m.flow?.lift||!m.flow.duration)return 0;
    const t=clamp(m.flow.time/m.flow.duration,0,1);
    return .78*m.flow.lift*4*t*(1-t);
  }
}
