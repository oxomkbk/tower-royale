/** Presentation only. Weight transfer starts at the hips, arrives at the
 * contact key on the combat clock and travels back through the grip even
 * while the animation clock is held. No world/root movement lives here. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// drive is forward reach, turn is hip rotation, carry is mass beyond the
// contact, flex is give at the grip, omega is the return speed in radians/s.
const balance=(drive,turn,carry,flex,omega)=>({drive,turn,carry,flex,omega});
const tools={
  jian:balance(.045,.195,.98,.91,29),
  spear:balance(.075,.118,1.19,.82,24),
  daggers:balance(.038,.245,.72,.65,37),
  bow:balance(.052,.152,.84,.79,33),
  hammer:balance(.057,.222,1.35,1.19,21),
  crossbow:balance(.061,.099,.78,.97,35)
};
const attacks={
  jianchen:[.47,-.53,.24,.13],yueying:[.63,-.65,.05,.27],
  lingxiao:[.05,-.58,.16,.09],zhuguang:[.08,-.43,.42,.23],
  zhenyue:[.63,-.71,.09,.06],leisun:[.04,-.31,.07,.18]
};

/** Face the surface visible to the attacker, not the centre of the target.
 * The hurt event provides the impact height; project the actual line of
 * attack onto that surface and use the same normal and tangent for the rig,
 * the pressure front and the spray. Never move the underlying hurt volume. */
export function strikeSite(e){
  const {u,target:v,combo}=e;
  const dx=v.x-u.x,dz=v.z-u.z;
  const distance=Math.hypot(dx,dz);
  const yaw=distance>.001?Math.atan2(dx,dz):u.yaw||0;
  const slope=!combo?0:e.pursuit?.09:e.counter?.53:e.riposte?.43:
    attacks[u.hero]?.[combo-1]??0;
  const r=Math.min(.83*distance,v.boss?1.26:v.kind==='golem'?.73:v.beast?.54:.404);
  // A target crossing the path of a swing is caught on the near shoulder.
  // Cap the slide to keep the blade inside the visible silhouette.
  const crossing=combo?Math.sin((u.slashYaw??yaw)-yaw)*distance:0;
  const side=clamp(crossing*.45-slope*.31*r,-.66*r,.66*r);
  const depth=Math.sqrt(Math.max(0,r*r-side*side));
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const lift=combo===4?.98:combo===3?-.74:e.counter?.55:e.riposte?.23:
    e.projectile?0:e.heavy&&!combo?-.41:0;
  const y=e.y??v.y+1.16;
  return {yaw,lift,tangent:slope,dir:yaw+Math.atan(slope),
    x:v.x-depth*s+side*c,y:y-.12*lift,z:v.z-depth*c-side*s};
}

// Exact damped oscillator. Add velocity on each impact instead of restarting
// the victim from a neutral pose when two attacks arrive in the same frame.
class Spring {
  constructor(frequency,loss,limit){
    this.w=frequency;this.d=loss;this.limit=limit;
    this.p=this.v=0;
  }
  push(speed){this.v=clamp(this.v+speed,-this.limit,this.limit)}
  step(dt){
    if(!this.p&&!this.v)return 0;
    const {d,w,p,v}=this,s=Math.sin(w*dt),c=Math.cos(w*dt),a=Math.exp(-d*dt);
    const k=(v+d*p)/w;
    this.p=a*(p*c+k*s);
    this.v=a*w*(k*c-p*s)-d*this.p;
    if(Math.abs(this.p)+Math.abs(this.v)<.0001)this.p=this.v=0;
    return this.p;
  }
}

export class WeightTransfer {
  constructor(weapon){
    const profile=this.profile=tools[weapon]||tools.jian;
    this.grip=new Spring(profile.omega,17,62);
    this.turn=new Spring(18,11,10.6);
    this.rise=new Spring(20,13,4);
    this.rear=new Spring(31,18,34);
    this.catch=new Spring(23,16,10);
    this.mode=0;
    this.load=this.drive=this.coast=this.twist=0;
  }
  reset(){
    for(const spring of [this.grip,this.turn,this.rise,this.rear,this.catch])spring.p=spring.v=0;
    this.load=this.drive=this.coast=this.twist=this.mode=0;
  }
  start(e){
    this.mode=e.riposte?1.18:e.counter?1.08:e.pursuit?.98:
      e.combo===4?1.25:e.combo===3?1.17:e.combo===2?.91:.81;
  }
  touch(e){
    const amount=e?.blocked?1.25:e?.armored?1.12:this.mode||1;
    this.grip.push((this.profile.omega+23)*this.profile.flex*amount);
  }
  shot(weapon){
    this.rear.push(weapon==='crossbow'?31:weapon==='bow'?21:16);
  }
  receive(site,angle,power){
    const side=site?.tangent||0;
    this.turn.push(power*clamp(.46*Math.sin(angle)+.98*side,-1,1));
    this.rise.push(power*(site?.lift||0)*.34);
  }
  step(dt){
    this.grip.step(dt);this.turn.step(dt);this.rise.step(dt);
    this.catch.step(dt);this.rear.step(dt);
  }
  chain(phase,strength,side,skill){
    const {profile:p}=this;
    const amount=strength*(skill?.78:this.mode);
    const t=clamp(phase*2,0,1),after=clamp(phase*2-1,0,1);
    // Power starts at the rear heel. Arms trail the opening of the pelvis.
    this.load=amount*Math.sin(t*Math.PI)**2;
    this.drive=amount*Math.sin(Math.PI*clamp((phase-.25)/.54,0,1))**2;
    this.coast=amount*p.carry*Math.sin(Math.PI*after)**2;
    this.twist=side*p.turn*(this.drive-.71*this.load-.54*this.coast);
  }
}
