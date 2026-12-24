import assert from 'node:assert/strict';
import {cues,CurtainCall,finaleDuration} from '../src/wild/curtain-call.js';
import {performances,sample} from '../src/wild/curtain-score.js';
import {warcry} from '../src/audio/warcry.js';
import {encore} from '../src/audio/encore.js';
import {styles} from '../src/wild/arena.js';

// Replay, audio preferences and pose timing for all six victory/defeat pairs.
assert.deepEqual(new Set(Object.keys(cues)),new Set(Object.keys(styles)));
const lines=new Set();
const angles=new Set();
for(const id of Object.keys(styles))for(const win of [true,false]){
  const script=performances[id][win?0:1];
  assert.ok(script.blink.length>=2&&script.blink.every(Number.isFinite));
  assert.ok(script.body.every(frame=>frame.length===11));
  assert.ok(script.lens.every(frame=>frame.length===6));
  if(script.right)assert.ok(script.right.every(frame=>frame.length===(id==='zhuguang'?4:7)));
  assert.equal(!!script.right,!win);
  angles.add(JSON.stringify(script.lens));
  for(const track of [script.lens,script.off,script.body,script.right].filter(Boolean)){
    for(let j=1;j<track.length;j++){
      assert.ok(track[j][0]>track[j-1][0]&&track[j][0]<=finaleDuration);
      assert.equal(track[j].length,track[0].length);
    }
    const out=[];
    for(let t=0;t<finaleDuration+.2;t+=1/60){
      sample(track,t,out);
      assert.ok(out.every(Number.isFinite));
    }
    assert.deepEqual(out.map(v=>+v.toFixed(5)),track.at(-1).slice(1));
  }
  const mix={x:{currentTime:0},voices:new Set(),clearForLine(){},release(f){this.voices.delete(f)}};
  const played=[];
  const audio={mix,x:mix.x,running:true,cast:{enabled:true},play(key,level,opt){
    const entry=warcry[key]||encore[key];
    const start=mix.x.currentTime+opt.delay;
    const f={key,start,rate:opt.rate,end:start+(entry?.[1]||.3),jaw:entry?.[3],skip:0};
    if(opt.bus==='hero')assert.ok(entry&&key.startsWith('vo-'+id+'-'));
    played.push(f);mix.voices.add(f);return f;
  }};
  const call=new CurtainCall(audio,id,win);
  function play(fps){
    let max=0;
    for(let n=0;n<=fps*finaleDuration;n++){
      mix.x.currentTime=n/fps;
      const mouth=call.frame(n/fps);
      assert.ok(mouth>=0&&mouth<=1);
      max=Math.max(max,mouth);
    }
    return max;
  }
  assert.ok(play(60)>.25);
  assert.equal(played.length,call.cues.length);
  assert.ok(call.end<finaleDuration&&call.line.jaw.length>6);
  assert.ok(call.lines.length>0);
  assert.equal(call.actionTime(cues[id].breakAt),cues[id].breakAt);
  assert.ok(Math.abs(call.actionTime(4.56)-3.45)<1e-5);
  for(let t=.01;t<=finaleDuration;t+=.01)assert.ok(call.actionTime(t)>call.actionTime(t-.01));
  assert.ok(call.phonemes.every(([at,shape])=>Number.isFinite(at)&&'ameiou'.includes(shape)));
  if(id!=='zhuguang')assert.ok(encore[call.line.key]);
  const spoken=played.filter(f=>f.jaw);
  for(let i=1;i<spoken.length;i++)assert.ok(spoken[i-1].end<=spoken[i].start+.002);
  assert.ok(!lines.has(call.line.key));lines.add(call.line.key);
  call.reset();played.length=0;
  assert.equal(mix.voices.size,0);
  assert.ok(play(20)>.25);
  assert.equal(played.length,call.cues.length);
  call.reset();played.length=0;audio.cast.enabled=false;
  assert.equal(play(30),0);
  assert.ok(played.length&&!played.some(f=>f.jaw));
  call.reset();played.length=0;audio.running=false;
  assert.equal(play(30),0);assert.equal(played.length,0);
}
assert.equal(angles.size,lines.size);
console.log(lines.size,'hero finale performances passed at 20, 30 and 60 Hz');
