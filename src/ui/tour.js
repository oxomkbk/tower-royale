/** Live scenic camera on the very same geometry and light rig as the match.
 * No simulation or local match records are started for this view. */
import * as T from 'three';
import { TOWERS } from '../sim/map.js';
import { el, btn, add } from './dom.js';
import { THEMES } from '../render/world.js';

const scenes=[
  ['苍龙护璧',-54,5.25,54,-10.18,7.44,18.85],
  ['樱桥水榭',25,5.43,8,-8.02,8.41,14.39],
  ['云中战塔',58.4,3.38,-.5,-6.4,9,14.9],
  ['赤龙天阙',54,5.12,-54,8.63,7.38,-19.33],
  ['镜水长汀',0,1.8,0,-11.8,4.96,-11.8],
  ['千灯望月',14,5.91,14,-10.8,4.25,-10.8]
];
export class Tour{
  constructor(home){
    const stage=this.stage=home.st,world=stage.world;
    world.wonders.visible=true;
    this.motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time=0;this.pan=0;this.zoom=1;this.ease=1;
    this.ac=new AbortController();
    this.home=home;
    this.aim=new T.Vector3();
    this.root=el('section','scenic');
    const exit=btn('‹　返回大厅','leave',()=>home.stopTour());
    this.prev=world.themeKey;
    const filters=el('div','skies');
    this.keys=['aurora','moon','star','sunset'];
    this.sky=this.keys.map(k=>{
      const b=btn(THEMES[k].name, k===this.prev?'on':'',async()=>{
        if(this.switching || this.ac.signal.aborted)return;
        this.switching=true;
        try {
          await stage.setTheme(k);
          if(!this.ac.signal.aborted)this.sky.forEach((e,i)=>e.classList.toggle('on',this.keys[i]===k));
        } finally { this.switching=false; }
      });
      filters.append(b);return b;
    });
    const nav=el('div','stops');
    this.stops=scenes.map(([label],i)=>{
      const b=btn(label,'',()=>this.select(i));nav.append(b);return b;
    });
    this.title=el('h2');
    const tip=el('span','tourHint','拖动环视　·　滚轮拉近');
    this.loading=el('div','veil','山河入画');
    const fly=btn('<kbd>O</kbd>自由摄影','photoStart',()=>home.app.photo.enter());
    add(this.root,exit,filters,this.title,nav,tip,fly,this.loading);
    home.root.append(this.root);
    this.select(0);
    this.bind();
    stage.pipe.u.fowOn.value=0;
    stage.capture=true;stage.ft.length=0;
    for(const [i,node] of TOWERS.entries())world.addTower({...node,hp:1,maxHp:1,id:i});
    this.loadingFrames=3;
  }
  bind(){
    const on=(target,type,f)=>target.addEventListener(type,f,{signal:this.ac.signal});
    on(window,'keydown',e=>{
      if(e.code==='Escape')this.home.stopTour();
      if(e.code==='ArrowRight'||e.code==='ArrowLeft')this.select((this.index+(e.code==='ArrowRight'?1:scenes.length-1))%scenes.length);
    });
    on(this.root,'pointerdown',e=>{
      if(e.target.closest('button'))return;
      this.drag=e.clientX;
      this.root.setPointerCapture(e.pointerId);
    });
    on(this.root,'pointermove',e=>{
      if(this.drag==null)return;
      this.pan+=.006*(this.drag-e.clientX);this.drag=e.clientX;
    });
    on(this.root,'lostpointercapture',()=>{this.drag=null});
    on(this.root,'wheel',e=>{e.preventDefault();this.zoom=T.MathUtils.clamp(this.zoom+e.deltaY*.0008,.72,1.45)});
  }
  select(i){
    this.index=i;this.time=0;this.zoom=this.ease=1;this.pan=0;
    this.title.textContent=scenes[i][0];
    this.stops.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    this.stage.r.shadowMap.needsUpdate=true;
    if(this.motion)this.root.animate([{opacity:.26},{opacity:1}],{duration:450});
  }
  pose(dt){
    const s=this.stage,cam=s.cam,[,x,y,z,dx,h,dz]=scenes[this.index];
    if(this.motion)this.time+=dt;
    const a=this.pan+(this.index===5?.063:.122)*Math.sin(this.time*.33);
    this.ease+=(this.zoom-this.ease)*Math.min(dt*7,1);
    const m=this.ease*Math.max(1,1.4/cam.aspect);
    cam.position.set(x+(dx*Math.cos(a)+dz*Math.sin(a))*m,y+(h-y)*m+Math.sin(this.time*.27)*.48,z+(dz*Math.cos(a)-dx*Math.sin(a))*m);
    this.aim.set(x,y,z);cam.lookAt(this.aim);cam.updateMatrixWorld();
  }
  frame(dt){
    this.pose(dt);
    this.stage.frame(dt,this.aim);
    if(this.loadingFrames>0 && !--this.loadingFrames)this.loading.classList.add('done');
  }
  dispose(){
    this.ac.abort();this.root.remove();
    const s=this.stage;
    s.world.wonders.visible=false;
    s.world.salute?.clear();
    s.world.clearTowers();s.ft.length=0;
    if(this.prev!==s.world.themeKey || this.switching)s.setTheme(this.prev);
  }
}
