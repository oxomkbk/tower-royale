import {weapons} from './stage.js';
import {voiceKey} from './actors.js';
import {warcry} from './warcry.js';

const beat=n=>'abcd'[((n||1)-1)%4];
export function skillCue(hero,ult){
  return (weapons[hero]||'sword')+(ult?'-rise':'-cast');
}

// Blade and arrow trails pass across the listener. A hammer or spear is
// planted in front of them. Keep the body of the hit at its actual source.
const arc={sword:.31,dagger:.39,spear:.13,bow:.24,hammer:.11,bolt:.26};
export function charge(w,first,pan=0){
  const width=(arc[w]||.2)*.64;
  // Line up the recorded air crest. The gap afterwards leaves the
  // transient exposed, even for the swordsman's very short first windup.
  return {pan:pan-width,sweep:width,peakAt:Math.max(.04,first-.05),spread:.015};
}
export function pulse(w,wave,last,pan=0){
  const width=arc[w]||.2;
  const side=width*(wave%2?1:-1);
  return {
    level:last?1.06:wave?.81:.72,
    rate:last?1:1.02+.075*wave,
    pan:last?pan:pan-side*.78,
    sweep:last?side*.47:side*1.32,
    spread:last?.017:.036
  };
}

// A committed swing may be interrupted before the blade gets moving.
// A release, block or miss does not cancel a movement already completed.
export function cancelWind(a,u,interrupt=true){
  if(interrupt)a.cast?.stop(u,true);
  const f=a.swings?.get(u);
  if(!f)return;
  a.swings.delete(u);
  if(a.mix.voices.has(f))a.mix.release(f,a.x.currentTime);
}
function sweep(w,combo,windup,pan,priority,delay=0){
  const side=priority>=3?(combo%2?1:-1)*(arc[w]||.27):0;
  return [w+'-air-'+beat(combo),{pan:pan-side,sweep:side*2,priority,delay,
    peakAt:Math.max(.028,windup-(combo>=3?.045:.029))}];
}
export function wind(a,u,w,combo=1,windup=.15,volume,pan,priority){
  // A new attack may already have scheduled its exertion on this tick.
  // Only replace the previous weapon sweep here.
  cancelWind(a,u,false);
  const [key,opts]=sweep(w,combo,windup,pan,priority);
  const f=a.play(key,volume,opts);
  if(f)(a.swings??=new WeakMap()).set(u,f);
}

const force=[.74,.79,.96,1.07];
function strike(w,e){
  if(e.ultimate)return w+'-end';
  if(e.riposte||e.counter)return w+'-reply';
  return w+'-cut-'+beat(e.combo||(e.heavy||e.crit?3:1));
}
export function contact(a,hero,e,v,pan,priority){
  const w=weapons[hero]||'sword',front=priority>=3;
  const strong=e.heavy||e.crit||e.riposte||e.counter||e.ultimate||e.broke||e.combo===4;
  const level=e.ultimate?1.06:e.riposte||e.counter?1.04:e.combo?force[(e.combo-1)%4]:strong?1:.8;
  const rate=e.counter?1.12:e.pursuit?1.067:e.riposte?.92:e.crit?.91:1;
  const sweep=front&&strong?(arc[w]||0)*(e.combo%2?-.46:.46):0;
  a.play(strike(w,e),v*level*(front?1:.84),{pan,priority,rate,sweep,
    tail:priority===3&&strong?(e.ultimate?.49:.34):undefined});
  if(!front)return;
  a.cast?.strike(e,v,pan,priority);
  a.accent(strong?1:e.pursuit||e.weave?.76:.41);
  // The bass drum and material breaks are printed into the take. A
  // successful armour break, stone target or follow-up gets one extra layer.
  if(e.broke||e.stone||e.armored){
    a.play(e.broke?'shatter':e.stone?'stone':w+'-guard',v*(e.broke?.44:.28),
      {pan:pan*.7,priority,delay:.013,tail:e.broke?.52:.19,rate:e.broke?.87:1});
  }else if(priority===4&&(e.weave||e.pursuit||e.counter)){
    a.play(w+'-bridge',v*.29,{priority,pan:-pan*.7,delay:.034,rate:e.counter?1.24:1.1});
  }
}

// Paused audition shares the action curves, variations and the full
// four-cut timing of the selected weapon. No gameplay events are emitted.
export function audition(a,kind,hero,kit,ult){
  const w=weapons[hero]||'sword',voices=[];
  const play=(name,v,opts={})=>{
    const f=a.play(name,v,{priority:4,...opts});
    if(f)voices.push(f);
  };
  const line=(cue,v,delay=0)=>play(voiceKey(hero,cue),v,{bus:'hero',delay,spread:.012});
  if(kind==='voice'){
    if(warcry[voiceKey(hero,'turn')]){
      line('turn',.86);line('press',.61,1.09);
      line('flinch',.71,1.80);line('cry',1.05,2.77);
    }else{
      line('skill',.88);line('effort',.61,1.14);
      line('hurt',.71,1.86);line('ult',1.05,2.77);
    }
  }else if(kind==='combo'){
    let t=0;
    for(let i=0;i<4;i++){
      const [key,opt]=sweep(w,i+1,kit.windup[i],0,4,t);
      play(key,i>=2?.55:.4,opt);
      play(w+'-cut-'+'abcd'[i],force[i],{delay:t+kit.windup[i],
        sweep:i<2?0:(arc[w]||0)*(i===2?-.46:.46)});
      play(['body','body','thump','slam'][i],[.49,.49,.76,.88][i],{delay:t+kit.windup[i]+(i===3?.012:.007)});
      if(i===0||i===3)line(i?'push':'effort',i?.74:.52,t);
      t+=kit.duration[i];
    }
  }else if(kind==='ult'){
    play(skillCue(hero,true),.73,charge(w,ult.hits[0][0]));
    line('ult',1.09);
    ult.hits.forEach(([delay],wave)=>{
      const last=wave===ult.hits.length-1;
      if(last)play('slam',.86,{delay:delay+.012});
      const {level,...opts}=pulse(w,wave,last);
      play(w+(last?'-end':'-wave'),level,{delay,...opts});
    });
  }else play(w+'-parry',1.04);
  return voices;
}
