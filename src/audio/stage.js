// All sound times are Web Audio seconds. The mixer never sees game time,
// never writes simulation state and never needs a timer per voice.
import {foundry} from './foundry.js';
import {forge} from './forge.js';
import {garden} from './garden.js';
import {impact} from './impact.js';
import {warcry} from './warcry.js';
import {encore} from './encore.js';
const banks={garden,foundry,forge,impact,warcry,encore};
function sourceOf(key){
  if(encore[key])return 'encore';
  return key.startsWith('vo-')?'warcry':impact[key]?'impact':garden[key]?'garden':foundry[key]?'foundry':'forge';
}
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(x,max));
export function gain(x,parent,value=1){
  const g=x.createGain();
  g.gain.value=value;g.connect(parent);return g;
}
export function fade(node,value,t,d=.06){
  node.gain.setTargetAtTime(value,t,d);
}
export const weapons={jianchen:'sword',lingxiao:'spear',yueying:'dagger',leisun:'bolt',
  zhenyue:'hammer',zhuguang:'bow',xingli:'light',lingxi:'tide',yanhuang:'fire',xuanming:'ice'};
export function variant(key,prior,random=Math.random()){
  const bank=banks[sourceOf(key)];
  if(!bank[key+'2'])return key;
  const n=bank[key+'4']?4:bank[key+'3']?3:2;
  const last=prior[key]||0;
  let choice=1+Math.floor(random*(n-(last?1:0)));
  if(last&&choice>=last)choice++;
  prior[key]=choice;
  return key+(choice===1?'':choice);
}

// Keep short, asymmetrical reflections out of the centre. No long white-noise
// convolution over the entire soundtrack. Music already contains its own hall.
function room(x,from,master){
  const eq=x.createBiquadFilter();
  eq.type='highpass';eq.frequency.value=420;from.connect(eq);
  const air=x.createBiquadFilter();
  air.type='lowpass';air.frequency.value=4900;eq.connect(air);
  for(const [ms,side,level] of [[31,-.79,.087],[47,.91,.072],[83,.35,.036],[114,-.56,.024]]){
    const tap=x.createDelay(.15),p=x.createStereoPanner();
    tap.delayTime.value=ms*.001;p.pan.value=side;
    air.connect(tap).connect(p).connect(gain(x,master,level));
  }
}

export class StageMix{
  constructor(x){
    this.x=x;
    this.output=gain(x,x.destination,.9);
    const ceiling=x.createWaveShaper(),curve=new Float32Array(8193);
    // Linear up to -4.4 dB, soft knee at peaks, bounded even on a full
    // twenty-player volley. Avoid the latency of a second compressor.
    for(let i=0;i<curve.length;i++){
      const a=i/4096-1,r=Math.abs(a);
      curve[i]=r<.6?a:Math.sign(a)*(.6+.36*Math.tanh((r-.6)/.36));
    }
    ceiling.curve=curve;
    ceiling.connect(this.output);
    const c=this.comp=x.createDynamicsCompressor();
    c.threshold.value=-9;c.knee.value=9;c.ratio.value=4.4;
    c.attack.value=.003;c.release.value=.123;c.connect(ceiling);
    this.master=gain(x,c,0);
    this.bus={};for(const k of ['music','sfx','env','voice','hero'])this.bus[k]=gain(x,this.master);
    room(x,this.bus.sfx,this.master);
    this.underscoring=gain(x,this.bus.music);
    this.score=gain(x,this.underscoring);
    // A much shorter reflection for the dry dialogue than the weapons.
    const chamber=x.createDelay(.08);chamber.delayTime.value=.041;
    const wall=x.createBiquadFilter();
    wall.type='lowpass';wall.frequency.value=3700;
    this.bus.hero.connect(chamber).connect(wall).connect(gain(x,this.master,.075));
    // Leave the centre and the sub-bass to first-person transients.
    const floor=x.createBiquadFilter();
    floor.type='highpass';floor.frequency.value=122;floor.Q.value=.51;
    floor.connect(this.bus.sfx);
    this.world=gain(x,floor);
    this.local=gain(x,this.bus.sfx);
    this.far=gain(x,this.world);
    this.air=x.createBiquadFilter();
    this.air.type='lowpass';this.air.frequency.value=3400;this.air.connect(this.far);
    this.voices=new Set();this.recent={};this.pending=new Map();
    this.buffers={};this.stats={started:0,stolen:0,skipped:0,peak:0};
  }
  load(name){
    if(this.pending.has(name))return this.pending.get(name);
    const root=import.meta.env?.BASE_URL||'./';
    const url=root+'sound/'+name+'.ogg';
    const work=fetch(url).then(r=>{
      if(!r.ok)throw Error('HTTP '+r.status);
      return r.arrayBuffer();
    }).then(data=>this.x.decodeAudioData(data)).then(b=>this.buffers[name]=b)
      .catch(e=>{this.pending.delete(name);console.warn('Sound unavailable',url,e);return null});
    this.pending.set(name,work);return work;
  }
  // A first-person contact can reclaim a distant voice. The reverse is
  // forbidden. Count future starts too, including all tails and volleys.
  reserve(priority,t){
    const limit=priority<2?6:priority===2?11:priority===3?17:23;
    if(this.voices.size<limit)return true;
    let victim;
    for(const f of this.voices){
      if(f.end<=t){this.voices.delete(f);return true}
      if(f.priority<priority&&(!victim||victim.priority>f.priority))victim=f;
    }
    if(!victim){this.stats.skipped++;return false}
    this.release(victim,t);this.stats.stolen++;return true;
  }
  release(f,t){
    const g=f.g.gain;
    g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.006);
    f.s.stop(Math.min(f.end,t+.03));this.voices.delete(f);
  }
  clear(keepFinish=false){
    const t=this.x.currentTime;
    // The deciding hit and the result run on the same tick. Leave the
    // close contact and kill cue intact while the distant fight falls away.
    for(const f of this.voices)if(!f.ui&&(!keepFinish||f.priority<3))this.release(f,t);
    if(this.underscoring){
      this.underscoring.gain.cancelScheduledValues(t);fade(this.underscoring,1,t,.04);
    }
    for(const n of [this.world,this.score,this.far,this.local]){
      n.gain.cancelScheduledValues(t);fade(n,1,t,.045);
    }
  }
  play(name,volume,{pan=0,priority=2,rate=1,delay=0,offset:late=0,bus='',sweep=0,spread=.036,ui=false,peakAt,tail}={}){
    const x=this.x;
    if(volume<.006||!Number.isFinite(volume+rate+delay+pan+sweep)||x.state!=='running')return;
    const key=variant(name,this.recent),atlas=sourceOf(key);
    const b=this.buffers[atlas],slice=banks[atlas][key];
    const now=x.currentTime;
    if(!b||!slice||!this.reserve(priority,now))return;
    const [offset,seconds,crest=0]=slice;
    // Align the measured loudest movement of each take with the blade.
    // For a short counter, speed up or trim the quiet lead-in only.
    const sync=Number.isFinite(peakAt)&&crest>0;
    // A slow grunt must retain the speaker's formants. Cut at most a
    // breath of lead-in, never accelerate a human take like a blade sweep.
    const vocal=atlas==='warcry'||atlas==='encore';
    const speed=clamp(Math.max(rate*(1+(Math.random()-.5)*spread*2),
      sync&&!vocal?Math.min(1.34,crest/Math.max(.01,peakAt)):0),.51,2.35);
    const skip=atlas==='encore'?clamp(late,0,seconds-.01):
      sync?Math.min(vocal?.026:Infinity,Math.max(0,crest-peakAt*speed)):0;
    const start=now+Math.max(0,delay+(sync?peakAt-crest/speed:0));
    const duration=Math.min((seconds-skip)/speed,tail??(atlas==='foundry'&&priority<3?(priority===1?.192:.326):Infinity));
    const out=bus?this.bus[bus]:priority<2?this.air:priority===2?this.world:this.local;
    const s=x.createBufferSource(),g=gain(x,out,volume);
    s.buffer=b;s.playbackRate.value=speed;
    if(pan||sweep){
      const p=x.createStereoPanner();
      p.pan.setValueAtTime(clamp(pan,-.95,.95),start);
      if(sweep)p.pan.linearRampToValueAtTime(clamp(pan+sweep,-.95,.95),start+Math.min(.32,seconds/speed));
      s.connect(p).connect(g);
    }else s.connect(g);
    if(skip>0){
      g.gain.setValueAtTime(0,start);
      g.gain.linearRampToValueAtTime(volume,start+.004);
    }
    if(duration*speed+skip<seconds-.0001){
      g.gain.setValueAtTime(volume,start+duration*.69);
      g.gain.linearRampToValueAtTime(0,start+duration);
    }
    const f={s,g,start,end:start+duration,priority,ui};
    if(vocal){f.jaw=slice[3];f.rate=speed;f.skip=skip}
    this.voices.add(f);this.stats.started++;
    this.stats.peak=Math.max(this.stats.peak,this.voices.size);
    s.onended=()=>{this.voices.delete(f);s.disconnect();g.disconnect()};
    s.start(start,offset+skip);
    s.stop(f.end);
    return f;
  }
  // Speech and impact use independent music envelopes. An accent must
  // not cancel the slower fade that lasts until the end of a callout.
  clearForLine(end,local){
    const t=this.x.currentTime,node=this.underscoring;
    node.gain.cancelScheduledValues(t);
    fade(node,local?.72:.88,t,.023);
    fade(node,1,Math.max(t+.12,end-.07),.167);
  }
  accent(strength){
    const t=this.x.currentTime;
    if(t<this.nextAccent&&strength<=this.weight)return;
    this.nextAccent=t+.095;this.weight=strength;
    for(const [g,depth] of [[this.score,.31],[this.world,.55],[this.far,.62]]){
      g.gain.cancelScheduledValues(t);
      fade(g,1-strength*depth,t,.008);fade(g,1,t+.072,.128);
    }
  }
}
