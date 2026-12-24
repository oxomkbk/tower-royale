import {gain,fade} from './stage.js';

const stems=['field','drums','surge','climax'];
const scores={lobby:['lobby'],battle:stems,explore:stems,win:['win'],lose:['lose'],
  sunrise:['sunrise'],eclipse:['eclipse']};
const clamp=x=>Math.max(0,Math.min(1,x));

export class Score{
  constructor(mix){
    this.mix=mix;this.x=mix.x;this.layers=new Map();this.token=0;
    this.sky=gain(this.x,mix.bus.env,0);
    this.water=gain(this.x,mix.bus.env,0);
    this.ambient('grove',this.sky);
    this.ambient('river',this.water);
  }
  async ambient(name,node){
    const buffer=await this.mix.load(name);
    if(!buffer)return;
    const s=this.x.createBufferSource();
    s.buffer=buffer;s.loop=true;s.connect(node);s.start();
  }
  async enter(mode,offset=0){
    if(this.mode===mode&&!offset)return;
    const old=this.mode,token=++this.token;
    this.mode=mode;
    if(scores[old]===scores[mode]&&this.layers.has('field'))return;
    const finale=mode==='sunrise'||mode==='eclipse';
    const result=mode==='win'||mode==='lose'||finale,x=this.x;
    for(const {s,g} of this.layers.values()){
      fade(g,0,x.currentTime,offset?.032:result?.1:.25);
      s.stop(x.currentTime+(result?.68:1.6));
    }
    this.layers.clear();this.amount=-1;
    // Drop long decoded loops on low-memory devices after returning to
    // the lobby. The browser still caches the compressed files for a retry.
    const compact=navigator.deviceMemory<=4||matchMedia('(pointer: coarse)').matches;
    if(compact)for(const k of [...stems,'lobby']){
      const id='score/'+k;
      if(!scores[mode]?.includes(k)&&this.mix.buffers[id]){
        this.mix.pending.delete(id);delete this.mix.buffers[id];
      }
    }
    const names=scores[mode];
    if(!names)return;
    const data=await Promise.all(names.map(k=>this.mix.load('score/'+k)));
    if(token!==this.token)return;
    const at=x.currentTime+.036;
    // A single sample clock for the four simultaneous 32-bar loops. The
    // gain of a stem may reach zero but its playback position never resets.
    for(let i=0;i<names.length;i++){
      const buffer=data[i];
      if(!buffer)continue;
      const k=names[i],s=x.createBufferSource(),g=gain(x,this.mix.score,0);
      s.buffer=buffer;s.loop=!result;
      if(names===stems)s.loopEnd=Math.min(64,buffer.duration);
      s.connect(g);s.onended=()=>{s.disconnect();g.disconnect()};
      if(!i)fade(g,finale?.98:result?1.18:1,at,offset?.07:result?.012:.23);
      s.start(at,offset);
      this.layers.set(k,{s,g});
    }
    // The loading screen can be shorter than decoding four stereo stems.
    // Warm them once after the menu track, outside the first combat frame.
    if(mode==='lobby'&&!compact)for(const k of stems){
      if(this.mode!==mode)break;
      await this.mix.load('score/'+k);
    }
  }
  update(heat,water,wind){
    const t=this.x.currentTime;
    if(t<this.next)return;
    this.next=t+.08;
    const active=this.mode==='battle'||this.mode==='explore';
    fade(this.sky,(.19+wind*.17)*(1-heat*.45),t,.44);
    fade(this.water,active?.32*water:0,t,.38);
    if(!active||!this.layers.size||Math.abs(this.amount-heat)<.015)return;
    this.amount=heat;
    const drums=clamp((heat-.07)*1.72),surge=clamp((heat-.4)*2.3);
    const climax=clamp((heat-.68)/.29);
    for(const [name,v] of [['field',1-.16*surge-.22*climax],['drums',drums*.98],['surge',surge*.78],['climax',climax]]){
      const l=this.layers.get(name);
      if(l)fade(l.g,v,t,v>l.g.gain.value?(name==='drums'?.13:name==='climax'?.33:.44):1.41);
    }
  }
}
