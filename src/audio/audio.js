/** One context for the menu, the canyon and the highlands. */
import {settings,onSettings} from '../game/settings.js';
import {riverDist} from '../sim/map.js';
import {fade,StageMix} from './stage.js';
import {Score} from './score.js';
import {Performers} from './actors.js';
import {audition} from './combat.js';
import {matchEvent} from './canyon.js';

export class Audio{
  constructor(){
    this.heat=0;this.mode=null;this.last=new Map();
    onSettings(k=>{if(k==='vol')this.volumes()});
    document.addEventListener('visibilitychange',()=>{
      if(!this.x)return;
      if(document.hidden){this.cancelVoice();this.x.suspend()}
      else this.x.resume().catch(()=>{});
    });
    document.addEventListener('ui-click',()=>{this.unlock();this.ui('click')});
    const start=()=>this.unlock();
    for(const k of ['pointerdown','keydown','touchend'])addEventListener(k,start,{once:true,capture:true});
  }
  get running(){return this.x?.state==='running'&&!settings.mute}
  unlock(){
    if(this.x){
      if(this.x.state==='suspended'&&!document.hidden)this.x.resume().catch(()=>{});
      return;
    }
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const x=this.x=new C({latencyHint:'interactive'});
    const m=this.mix=new StageMix(x);
    this.output=m.output;this.bus=m.bus;this.comp=m.comp;
    this.cast=new Performers(m);
    this.ready=Promise.all(['foundry','warcry','impact','garden','forge'].map(k=>m.load(k)));
    this.score=new Score(m);this.volumes();
    if(this.theatre)this.primeTheatre();
    if(this.mode)this.score.enter(this.mode);
  }
  volumes(){
    if(!this.x)return;
    const v=settings.vol,t=this.x.currentTime;
    if(!settings.voice||settings.mute||!v.voice||!v.master)this.cancelVoice();
    this.cast.enabled=!settings.mute&&v.master>0&&v.hero>0;
    if(!this.cast.enabled){
      this.cast.stop();
      this.mix.underscoring.gain.cancelScheduledValues(t);
      fade(this.mix.underscoring,1,t,.032);
    }
    fade(this.mix.master,settings.mute?0:v.master,t,.012);
    for(const [k,level] of Object.entries({music:.91,sfx:1.14,env:1.05,voice:.76,hero:1.14}))
      fade(this.bus[k],v[k]*level,t,.024);
  }
  primeTheatre(){
    this.theatre=true;
    if(this.mix)for(const k of ['encore','score/sunrise','score/eclipse'])this.mix.load(k);
  }
  music(mode,offset=0){
    if(this.mode===mode&&!this.paused&&!offset)return;
    this.mode=mode;this.pause(false);
    this.heat=0;this.hold=0;this.last.clear();
    this.cancelVoice();
    if(!this.mix)return;
    this.cast.stop();this.cast.reset();
    this.mix.clear(!offset&&['win','lose','sunrise','eclipse'].includes(mode));
    this.score.enter(mode,offset);
  }
  pause(value){
    if(this.paused===value)return;
    this.paused=value;
    if(!this.mix)return;
    const t=this.x.currentTime;
    if(value){this.mix.clear();this.cancelVoice();this.cast.reset()}
    else this.endPreview();
    fade(this.mix.score,value?.64:1,t,.13);
  }
  setHeat(v){this.heat=v;this.hold=0}
  raise(v){
    this.heat=Math.max(this.heat,v);
    if(v>.42)this.hold=Math.max(this.hold||0,this.x.currentTime+(v>=.85?2.28:1.42));
  }
  ok(k,dt){
    const t=this.x.currentTime;
    if(t<(this.last.get(k)??-1))return false;
    this.last.set(k,t+dt);return true;
  }
  play(k,v,options){if(this.running)return this.mix.play(k,v,options)}
  accent(weight){if(settings.vol.sfx>0)this.mix.accent(weight)}
  ui(k){
    if(!this.running||!this.ok('ui'+k,k==='coin'?.12:.047))return;
    const key=({learn:'seal',buy:'coin'})[k]||k;
    this.play(key,k==='click'?.24:.33,{ui:true,bus:'sfx',priority:3,rate:k==='buy'?.87:1});
  }
  async preview(k,hero,kit,ult){
    this.unlock();await this.ready;
    if(!this.running||!this.paused||!this.ok('preview',.3))return;
    this.endPreview();
    this.audition=audition(this,k,hero,kit,ult);
  }
  endPreview(){
    for(const f of this.audition||[])if(this.mix.voices.has(f))this.mix.release(f,this.x.currentTime);
    this.audition=null;
  }
  event(e,m){matchEvent(this,e,m)}
  announce(o){
    if(!this.running)return;
    const major=o.p>=3;
    const key=o.red?'fallen':o.p>=4?'fanfare':o.k==='kill'?'kill':major?'seal':'call';
    this.play(key,major?.57:.35,{priority:4,bus:'voice',rate:o.red?.93:1});
    if(major)this.play(o.red?'stone':'chime',.26,{priority:3,bus:'voice',delay:.074});
    if(!settings.voice||o.p<2||!window.speechSynthesis)return;
    const voice=speechSynthesis.getVoices().find(v=>/zh[-_]CN/i.test(v.lang));
    if(!voice||!settings.vol.voice||!settings.vol.master)return;
    if(speechSynthesis.speaking){if(o.p<4)return;this.cancelVoice()}
    // Do not read over a battle call. Only decisive announcements may preempt it.
    const c=this.cast.current;
    if(c?.words&&this.mix.voices.has(c.f)&&o.p<4)return;
    this.cast.stop();this.cast.announcing=true;
    const u=this.spoken=new SpeechSynthesisUtterance(o.t);
    u.voice=voice;u.lang='zh-CN';u.rate=1.01;u.pitch=.96;
    u.volume=settings.vol.voice*settings.vol.master;
    u.onend=u.onerror=()=>{if(this.spoken===u){this.spoken=null;this.cast.announcing=false}};
    speechSynthesis.speak(u);
  }
  cancelVoice(){
    if(this.spoken){speechSynthesis.cancel();this.spoken=null;this.cast.announcing=false}
  }
  frame(dt,m,wild){
    if(!this.x)return;
    if(m)this.pause(!!m.paused);
    if(this.paused)return;
    const t=this.x.currentTime,active=this.mode==='battle'||this.mode==='explore';
    if(t>this.hold)this.heat=Math.max(0,this.heat-dt*.235);
    const focus=wild?.me||m?.cam?.f;
    const baseline=!active?0:wild?.boss&&!wild.boss.dead?.96:
      wild&&!wild.free&&wild.alive<=4?.83:this.mode==='battle'?.28:0;
    if(focus&&t>=(this.nextBank||0)){
      this.nextBank=t+.22;
      this.river=Math.max(0,1-riverDist(focus.x,focus.z)/13);
    }
    this.score.update(Math.max(this.heat,baseline),this.river||0,wild?.me.glide?1:0);
  }
}
