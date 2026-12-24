// A short compression at the contact frame, followed by a continuous
// release. Local bone recoil has its own clock. Never re-time the camera,
// inputs, or the Web Audio clock. One impulse for a whole sweep or volley.
const weight={zhenyue:1.14,lingxiao:1.04,jianchen:1,yueying:.82,zhuguang:.91,leisun:.87};
// Integral of 1 - smoothstep(x). Integrate over the actual frame interval
// so a 30 Hz and a 144 Hz client pay exactly the same time for one strike.
const area=x=>x-x*x*x*(1-.5*x);
export class ContactClock{
  remaining=0;
  duration=0;
  amount=0;
  lock=0;
  contact(e){
    if(e.type==='hit'){
      if(e.blocked||e.volley)return;
      if(e.broke||e.riposte||e.counter)return this.punch(.105,.72);
      if(e.pursuit)return this.punch(.071,.52);
      if(e.combo===4)return this.punch(.106*(weight[e.u.hero]||1),.74);
      if(e.heavy)return this.punch(e.combo?.081:.048,e.combo?.61:.43);
      // A lightweight cut already stops the two actors for a few frames.
      // Keep movement continuous for the rest of the world.
      return;
    }
    if(e.type==='pulse'&&e.last&&e.hits)return this.punch(.095,.66);
    if(e.type==='flowHit'&&e.tuned&&(e.target||e.points?.length))return this.punch(.073,.58);
    if(e.type==='parry'||e.type==='finisher')return this.punch(.109,.74);
    if(e.type==='perfect')return this.punch(.137,.74);
  }
  punch(duration,amount){
    if(this.lock>0&&duration*amount<=this.duration*this.amount)return;
    this.duration=this.remaining=duration;
    this.amount=amount;
    this.lock=duration+.036;
  }
  // Inverse of advance for a sound scheduled during a parry's release.
  // Read only. The audio system never changes the fixed-step accumulator.
  audible(seconds){
    if(!this.remaining||seconds<=0)return seconds;
    const start=1-this.remaining/this.duration;
    const loss=this.amount*this.duration;
    const base=area(start);
    const tail=(.5-base)*loss;
    if(seconds>=this.remaining-tail)return seconds+tail;
    let lo=seconds,hi=this.remaining;
    for(let i=0;i<9;i++){
      const d=(lo+hi)*.5;
      if(d-loss*(area(start+d/this.duration)-base)<seconds)lo=d;
      else hi=d;
    }
    return (lo+hi)*.5;
  }
  advance(dt){
    this.lock=Math.max(0,this.lock-dt);
    if(!this.remaining)return dt;
    const from=1-this.remaining/this.duration;
    this.remaining=Math.max(0,this.remaining-dt);
    const to=1-this.remaining/this.duration;
    return dt-this.amount*this.duration*(area(to)-area(from));
  }
}
