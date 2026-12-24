import assert from 'node:assert/strict';
import {ContactClock} from '../src/wild/contact-clock.js';

function duration(event,hz,same=1){
  const c=new ContactClock();
  for(let i=0;i<same;i++)c.contact(event);
  let seconds=0,last=0;
  for(let i=0;i<hz;i++){
    const dt=c.advance(1/hz);
    assert.ok(dt>=last-1e-9&&dt>0&&dt<=1/hz,'continuous recovery without overshoot');
    last=dt;seconds+=dt;
  }
  return 1-seconds;
}
const hammer={type:'hit',u:{hero:'zhenyue'},combo:4,heavy:true};
for(const type of ['perfect','parry']){
  for(const elapsed of [0,.023,.061,.2])for(const wind of [.03,.095,.11,.16,.32]){
    const c=new ContactClock();c.contact({type});c.advance(elapsed);
    const left=c.remaining,d=c.audible(wind);
    assert.equal(left,c.remaining);
    assert.ok(d>=wind&&d-wind<.052);
    assert.ok(Math.abs(c.advance(d)-wind)<.00025);
  }
}
for(const event of [hammer,{...hammer,u:{hero:'yueying'}},{type:'perfect'},{type:'pulse',hits:9,last:true}]){
  const d=duration(event,60);
  assert.ok(d>.025&&d<.052);
  for(const hz of [30,60,90,120,144])assert.ok(Math.abs(d-duration(event,hz,19))<1e-8);
}
for(const e of [{...hammer,blocked:true},{...hammer,volley:true},{type:'hit',combo:1},
  {type:'pulse',last:true,hits:0},{type:'pulse',last:false,hits:6}]){
  assert.ok(Math.abs(duration(e,60))<1e-8);
}
console.log('Contact clock OK • 30–144 Hz, cleaves, guard, cast, recovery');
