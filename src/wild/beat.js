/** The display can run considerably faster than the 60 Hz rules. Record the
 * last complete tick, sample a continuous pose for rendering, then restore
 * the authoritative position before accepting any further input. */
export class DisplayStep {
  slots=[];
  n=0;
  capture(unit){
    if(!unit||unit.dead)return;
    const i=this.n++,v=this.slots[i]??={};
    v.unit=unit;v.x=unit.x;v.y=unit.y;v.z=unit.z;
  }
  record(s){
    this.n=0;
    for(const u of s.units)this.capture(u);
    for(const b of s.beasts)this.capture(b);
    for(const a of s.arrows)this.capture(a);
    this.capture(s.boss);
  }
  present(alpha){
    for(let i=0;i<this.n;i++){
      const p=this.slots[i],u=p.unit;
      p.endX=u.x;p.endY=u.y;p.endZ=u.z;
      const dx=u.x-p.x,dy=u.y-p.y,dz=u.z-p.z;
      if(dx*dx+dy*dy+dz*dz>1.44||u.dead)continue;
      u.x=p.x+dx*alpha;u.y=p.y+dy*alpha;u.z=p.z+dz*alpha;
    }
  }
  restore(){
    for(let i=0;i<this.n;i++){
      const p=this.slots[i],u=p.unit;
      u.x=p.endX;u.y=p.endY;u.z=p.endZ;
    }
  }
}
