/** Combat vocal direction. All timers are in the AudioContext clock.
 * A dropped line is never queued: it would speak over the next action. */
import {weapons} from './stage.js';
import {warcry} from './warcry.js';
import {ultimates} from '../wild/ultimates.js';

const calls={
  // relative gain, speaking priority, minimum time before repeating this cue
  effort:[.50,1,1.64],push:[.74,3,1.62],pain:[.51,1,1.35],hurt:[.72,3,1.55],
  attack:[.73,3,5.6],skill:[.88,4,4.6],link:[.83,4,5.9],third:[.84,4,5.8],
  guard:[.83,4,5.2],step:[.73,3,7],reply:[.94,5,4.35],ult:[1.09,7,3.35],
  finish:[.73,4,9],low:[.77,5,16],
  inhale:[.235,1,3.1],pant:[.38,1,6.3],gasp:[.55,2,3.1]
};
const idOf=u=>u?.hero?.id||u?.hero;
export const voiceKey=(hero,kind)=>'vo-'+hero+'-'+kind;

// Spoken phrases and physical reads share cooldowns. Count the takes the
// player actually heard, never attempted calls rejected by the crowd mix.
const responses={effort:'press',push:'strain',pain:'wince',hurt:'flinch',
  guard:'catch',reply:'turn',step:'slip',attack:'drive',low:'shaken',finish:'won'};
function performanceFor(unit,kind,hist,release,local,t){
  const hero=unit.hero;
  if(!ultimates[hero])return release?'release':kind;
  const last=hist.takes?.[kind];
  if(kind==='ult'){
    if(release)return last==='cry'?'release':'cry';
    if(local&&last!=='rally'&&unit.hp>0&&
      (unit.hp<unit.maxHp*.31||t<hist.brokenUntil))return 'rally';
    if(!local&&last!=='cry')return 'cry';
    return last==='ult'?'cry':'ult';
  }
  // A depleted fighter draws breath before speaking. Keep the answer
  // short during a healthy rapid combo. Do not repeat the same retort.
  const alternate=responses[kind];
  if(!alternate||last===alternate)return kind;
  if(kind==='push'&&unit.stamina>52&&hero==='leisun')return kind;
  return alternate;
}
export class Performers{
  constructor(mix){
    this.mix=mix;
    this.reset();
  }
  reset(){
    this.next=0;this.words=0;this.background=0;this.blows=0;
    this.history=new WeakMap();this.current=null;
    this.heard=new Map();this.breath=null;
  }
  // One live exertion envelope for the controlled fighter. No delayed
  // callbacks: a new move, pause, defeat or interruption can remove the
  // opportunity to draw breath. A long run alone doesn't trigger it.
  exert(m,weight){
    const t=this.mix.x.currentTime;
    const b=this.breath?.unit===m?this.breath:(this.breath={unit:m,last:t,load:0});
    b.load=Math.min(6,Math.max(0,b.load-(t-b.last)*1.25)+weight);
    b.last=t;
  }
  rest(m){
    const b=this.breath;
    if(!b||b.unit!==m)return;
    const gap=this.mix.x.currentTime-b.last;
    if(m.dead||gap>1.44){this.breath=null;return}
    if(gap<.48||m.dash||m.air||m.hook||m.casting||m.windup||m.flow||m.guard||m.stun||m.aim||m.beat)return;
    if(b.load>=3.8||b.load>=1.85&&(m.stamina<34||m.hp<m.maxHp*.32)){
      if(this.say(m,'pant',true))this.breath=null;
    }
  }
  stop(unit,pending=false){
    const c=this.current,t=this.mix.x.currentTime;
    if(!c||unit&&c.unit!==unit||pending&&(!c.effort||c.f.start<=t))return;
    if(c.outgoing&&this.mix.voices.has(c.outgoing))this.mix.release(c.outgoing,t);
    if(this.mix.voices.has(c.f))this.mix.release(c.f,t);
    this.current=null;this.next=0;
  }
  say(unit,kind,local,pan=0,windup=0){
    const h=idOf(unit),mix=this.mix,t=mix.x.currentTime;
    if(!weapons[h]||!calls[kind]||!this.enabled||!mix.buffers.warcry)return;
    const reaction=kind==='pain'||kind==='hurt'||kind==='gasp';
    const air=kind==='inhale'||kind==='pant';
    const effort=kind==='effort'||kind==='push';
    const words=!reaction&&!effort&&!air;
    const ultimate=kind==='ult';
    if(words&&this.announcing)return;
    const rank=calls[kind][1]+(local?3:0);
    if(!local){
      // Never mix a chorus: only close threats get their telegraph, and
      // a struck opponent can only react when the player's voice is clear.
      if(t<this.background||(!ultimate&&!reaction&&kind!=='guard'&&kind!=='skill'))return;
    }
    const c=this.current;
    const urgent=local&&(ultimate||((kind==='hurt'||kind==='low'||kind==='reply')&&c?.effort)||
      (c?.air&&(words||reaction)));
    if(t<this.next&&!urgent)return;
    if(words&&t<this.words&&!ultimate)return;
    const hist=this.history.get(unit)||{};
    if(t<hist[kind])return;
    const wild=!!ultimates[unit.hero];
    let take=performanceFor(unit,kind,hist,false,local,t);
    if(wild){
      // In a mirror match two identical actors used to answer each
      // other with the very same performance. Share the listener's memory.
      if(t<this.heard.get(voiceKey(h,take))){
        if(ultimate)take=take==='cry'?'release':'cry';
        else if(take!==kind&&!(t<this.heard.get(voiceKey(h,kind))))take=kind;
        else return;
      }
    }
    let release=false,lead=0;
    if(c&&c.f.end>t&&mix.voices.has(c.f)){
      if(rank<=c.rank||c.words&&!ultimate)return;
      if(c.words&&c.local&&ultimate){
        // A counter may charge R in the middle of a line. Finish the
        // sentence and use only the final command on the actual release.
        lead=c.f.end-t+.014;
        if(lead>.62)return;
        release=lead>.11;
      }else this.stop(c.unit);
    }
    // Don't butt two commands together after a fast art or counter.
    // Keep the release syllables and leave a real rhythmic break.
    if(wild&&local&&ultimate&&c?.unit===unit&&c.words&&t-c.f.end<.32){
      lead=Math.max(lead,c.f.end-t+.13);
      release=true;
    }
    if(release)take=performanceFor(unit,kind,hist,true,local,t);
    const key=voiceKey(h,take);
    const tired=wild&&(unit.stamina<35||unit.hp<unit.maxHp*.3);
    const weight=effort?(kind==='push'?1:tired?.95:.77):air&&tired?1.12:1;
    const volume=calls[kind][0]*weight*(local?1:ultimate?.59:reaction?.55:.47);
    let delay=reaction?kind==='gasp'?.022:.046:kind==='finish'?.16:lead;
    if(take==='cry'&&local){
      // Place a short, intact command just ahead of the last wave. A prior
      // sentence can push it later but never causes a clipped first word.
      const end=ultimates[h].hits.at(-1)[0];
      delay=Math.max(lead,end-warcry[key][1]*.82-.046);
    }
    const f=mix.play(key,volume,{
      priority:air?3:local?4:3,bus:'hero',pan:pan*(local?.25:.88),spread:words?.004:.011,
      delay,peakAt:effort&&windup?Math.max(.062,windup-.024):undefined
    });
    if(!f)return;
    if(wild)this.heard.set(key,t+(words?5.4:reaction?3.1:2.24));
    (hist.takes??={})[kind]=take;
    hist[kind]=t+calls[kind][2];this.history.set(unit,hist);
    this.next=Math.max(t+(local?words?.73:.5:.27),f.end+(local?words?.21:.13:.07));
    if(words)this.words=t+(ultimate?2.7:kind==='low'?3.15:kind==='skill'&&wild?3.08:2.18);
    if(!local)this.background=t+(words?3.2:1.68);
    else if(wild)this.background=Math.max(this.background,f.end+(words?.56:.29));
    const outgoing=lead>0&&c?.unit===unit?c.f:null;
    this.current={unit,words,effort,air,local,rank,f,take,outgoing};
    if(words)mix.clearForLine(f.end,local);
    return f;
  }
  aperture(unit){
    const line=this.current;
    if(line?.unit!==unit||!this.enabled)return -1;
    const t=this.mix.x.currentTime;
    const f=t<line.f.start&&line.outgoing?line.outgoing:line.f;
    if(!f.jaw||t<f.start||t>=f.end||!this.mix.voices.has(f))return -1;
    // Compensate for the short muscle blend. Audio time continues through
    // hit stop, and the take may have started after a previous line.
    const at=((t-f.start+.017)*f.rate+f.skip)*40;
    const i=Math.floor(at),a=Number(f.jaw[i]||0),b=Number(f.jaw[i+1]||0);
    return (a+(b-a)*(at-i))/9;
  }
  // One short physical impact per contact group, never on a block/miss.
  strike(e,v,pan,priority){
    if(priority<3||e.blocked||e.stone)return;
    const mix=this.mix,t=mix.x.currentTime;
    const max=e.ultimate||e.riposte||e.combo===4;
    const heavy=max||e.heavy||e.counter||e.crit||e.broke;
    const local=priority===4;
    if(t<this.blows&&(!local||this.lastLocal))return;
    const plate=e.armored&&!e.broke;
    const key=plate?'plate':max?'slam':heavy?'thump':'body';
    const level=plate?.51:max?.88:heavy?.76:e.projectile?.29:.49;
    const f=mix.play(key,level*v,{priority,pan:pan*.68,rate:e.combo===2?1.085:e.counter?1.04:1,
      delay:plate?.003:max?.012:.007,spread:.057});
    if(f){this.blows=t+(local?.058:.094);this.lastLocal=local}
    return f;
  }
  wound(v,heavy,local,pan,broke=false){
    if(!v?.hero)return;
    if(local&&broke){
      const hist=this.history.get(v)||{};
      hist.brokenUntil=this.mix.x.currentTime+3.4;
      this.history.set(v,hist);
    }
    if(local&&v.hp>0&&v.hp<v.maxHp*.23&&this.say(v,'low',true,pan))return;
    if(local&&ultimates[v.hero]&&!broke&&v.stamina<34&&this.say(v,'gasp',true,pan))return;
    if(local||heavy)this.say(v,heavy?'hurt':'pain',local,pan);
  }
}

// Highlands has a one-arrow opener and a fan on the follow-up. Save
// the canyon archer's volley call for that fan. The hammer has no allies.
const followCall={zhenyue:'attack',zhuguang:'link',leisun:'reply',yueying:'third',lingxiao:'link',jianchen:'link'};
export function performWild(p,e,m,pan,d,windup=e.windup){
  const {u,target:v,type}=e,own=u===m,incoming=v===m;
  if(!own&&!incoming&&d>7.4)return;
  if(!own&&!incoming&&(u.hero===m.hero||type!=='ult'&&m.combat))return;
  switch(type){
    case 'swing':{
      if(!own)break;
      p.exert(m,e.combo>=3?2.1:1);
      // Suppress the second effort. Keep room for a heavy load and its
      // answer rather than shouting every step of a four-hit string.
      if(e.combo===2&&!e.riposte&&!e.counter)break;
      const call=e.riposte||e.counter?'reply':e.combo===4?'attack':e.combo>=3?'push':'effort';
      p.say(u,call,true,pan,windup);
      break;
    }
    case 'dash':
      if(own&&u.combat)p.exert(m,1.2);
      break;
    case 'guard':
      if(own){
        p.exert(m,u.guardBreak?2:1);
        if(u.guardBreak)p.say(u,'gasp',true,pan);
      }
      break;
    case 'plunge':case 'shot':
      if(own&&(type==='plunge'||!u.combat||u.energy<65))p.say(u,type==='shot'?'effort':'push',true,pan);
      break;
    case 'hit':
      if(!e.blocked&&(own||incoming)&&(!e.volley||e.heavy)){
        if(incoming)p.exert(m,e.heavy?1.6:.55);
        const side=own?pan:0;
        if(!e.armored||e.broke)p.wound(v,e.heavy||e.broke||e.riposte,incoming,side,e.broke);
      }
      break;
    case 'arts':
      if(own)p.exert(m,1.4);
      if(own&&m.energy>=75)p.say(u,'effort',true,pan);
      else if(own&&m.combat&&(m.stamina<41||m.chain||m.focusTime))p.say(u,'push',true,pan);
      else p.say(u,u.hero==='zhuguang'?'attack':'skill',own,pan);
      break;
    case 'flow':
      if(own){
        p.exert(m,e.tuned?2:1);
        p.say(u,e.tuned?followCall[u.hero]:'effort',true,pan);
      }
      break;
    case 'perfect':
      if(own)p.say(u,u.stamina<50||u.dash>0&&u.energy>=66?'inhale':'step',true,pan);
      break;
    case 'parry':
      // A fighter in a position to riposte speaks on the return cut.
      if(own&&!e.arrow&&u.riposteTime)p.say(u,'inhale',true,pan);
      else if(!own||u.energy<66||e.arrow)p.say(u,'guard',own,pan);
      break;
    case 'ult':
      if(own)p.exert(m,2.7);
      p.say(u,'ult',own,pan);break;
    case 'death':
      if(p.current?.unit===u&&p.current.f.start>p.mix.x.currentTime)p.stop(u);
      if(e.killer===m&&u.hero)p.say(m,'finish',true);
      break;
  }
}
