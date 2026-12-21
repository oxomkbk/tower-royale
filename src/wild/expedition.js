import {Vector3} from 'three';
import {TOWERS} from '../sim/map.js';
import {unitY,shared} from '../render/terrain.js';
import {heroAssets} from '../render/hero.js';
import {settings} from '../game/settings.js';
import {el} from '../ui/dom.js';
import {Arena,STEP,dist} from './arena.js';
import {Actors} from './actors.js';
import {PERCHES,Realm} from './realm.js';
import {Pilot} from './pilot.js';
import {WildHud} from './hud.js';
import {Sanctuary} from './sanctuary.js';
import {Wyrm} from './wyrm.js';
import {Beacons} from './beacons.js';
import {retryBoss} from './trials.js';
import {Fauna} from './fauna.js';
import {beastForm} from './fauna-art.js';
import {Highlands} from './highlands.js';
import {DisplayStep} from './beat.js';
import {sweep,impact,footstep} from './foley.js';
import {flourish,prepareStroke} from './calligraphy.js';

export class Expedition {
  constructor(app){
    this.app=app;this.st=app.stage;
    this.root=el('section','wild','',{'aria-label':'云巅逐鹿 · 第三人称'});
    app.ui.append(this.root);
    const st=this.st,c=st.cam,w=st.world,q=st.pipe.u;
    this.before={near:c.near,fov:c.fov,pos:c.position.clone(),rot:c.quaternion.clone(),
      fog:q.fowOn.value,dead:q.dead.value,flash:q.flash.value,wonders:w.wonders.visible,
      occ:shared.occ.value.map(v=>v.clone())};
    this.focus=new Vector3();
    this.hero='jianchen';this.free=true;this.initialSky=w.themeKey;
    this.difficulty=({novice:'novice',hard:'hard',legend:'hard',master:'hard'})[settings.last.diff]||'normal';
    this.pilot=new Pilot(this);this.root.classList.toggle('touch',this.pilot.touch);
    this.phase='load';
    this.hud=new WildHud(this);
    this.load();
  }
  async load(){
    const st=this.st,w=st.world;
    const tick=()=>new Promise(r=>requestAnimationFrame(r));
    try{
      await tick();await tick();
      if(this.dead)return;
      st.units.clear();st.vfx.clear();
      st.fog(null,0);st.pipe.u.dead.value=st.pipe.u.flash.value=0;
      for(const o of shared.occ.value)o.w=0;
      w.clearTowers();w.wonders.visible=true;
      TOWERS.forEach((o,id)=>w.addTower({...o,id,hp:1,maxHp:1}));
      this.map=st.mapShot();
      for(const id of ['jianchen','lingxiao','yueying','zhuguang','zhenyue','leisun']){
        await tick();if(this.dead)return;heroAssets(id,0);
      }
      // Prepare the heavier rigs while the loading screen is still up.
      for(const kind of ['wolf','golem','bird']){
        await tick();if(this.dead)return;beastForm(kind);
      }
      await tick();if(this.dead)return;
      this.setup(true);
      // Warm the actual skinned ghost variants and pooled ink material while
      // the loading screen covers the map. They survive the preview swap.
      this.actors.frame(.001);
      this.actors.prepareEcho();
      prepareStroke(st.vfx);
      try{st.vfx.prewarm(()=>st.pipe.render(st.scene,st.cam))}
      finally{st.vfx.clear()}
      this.select();
    }catch(e){this.error(e)}
  }
  error(e){
    console.error(e);this.phase='failed';this.pilot.unlock();
    this.hud.fail();
  }
  async changeSky(id){
    if(this.switching||this.dead||this.st.world.themeKey===id)return;
    this.switching=true;
    try{
      await this.st.setTheme(id);
      if(!this.dead)this.map=this.st.mapShot();
    }finally{this.switching=false}
  }
  clearWorld(){
    this.fauna?.dispose();this.highlands?.dispose();
    this.actors?.dispose();this.realm?.dispose();this.sanctuary?.dispose();this.beacons?.dispose();this.wyrm?.dispose();
  }
  setup(preview){
    if(preview&&this.previewing){
      // The preview never steps simulation. Only swap the animated actor.
      const m=this.sim.me;
      if(m.hero!==this.hero){
        this.actors.remove(this.actors.map.get(m.id));
        m.hero=this.hero;m.aim=this.hero==='zhuguang';m.yaw=m.aim?-.08:-.58;
        this.actors.add(m);
      }
      return;
    }
    this.previewing=preview;
    this.clearWorld();
    this.st.vfx.clear();this.st.ft.length=0;
    const sim=this.sim=new Arena({hero:this.hero,difficulty:this.difficulty,free:preview||this.free,
      floor:unitY,perches:PERCHES,emit:e=>this.event(e)});
    if(preview){sim.me.yaw=this.hero==='zhuguang'?-.08:-.58;sim.me.aim=this.hero==='zhuguang'}
    this.fauna=preview||!this.free?null:new Fauna(this.st,sim);
    this.highlands=this.fauna?new Highlands(this.st,sim):null;
    this.realm=new Realm(this.st,sim);
    this.sanctuary=new Sanctuary(this.st,sim,this.realm.shoulder);
    this.beacons=new Beacons(this.st,sim);
    this.wyrm=new Wyrm(this.st,sim);
    this.actors=new Actors(this.st,sim);
    this.pilot.reset();this.lag=0;this.elapsed=0;
    this.display=new DisplayStep();this.accent=0;
  }
  select(){
    this.phase='select';this.pilot.clear();this.pilot.unlock();
    shared.occ.value[1].w=0;
    this.setup(true);this.hud.select();
    this.app.audio.music('lobby');
  }
  prepareEncounter(){
    // The camp, fireworks and blade materials can all be outside the initial
    // frustum. Compile them against the pipeline's linear colour target,
    // without making the meshes visible or advancing the simulation.
    const {r,pipe,cam,scene}=this.st,previous=r.getRenderTarget();
    try{
      r.setRenderTarget(pipe.main);
      const actor=this.actors.map.get(this.sim.me.id);
      for(const root of [actor.root,this.highlands?.root,this.st.world.salute]){
        if(root)r.compile(root,cam,scene);
      }
    }finally{r.setRenderTarget(previous)}
  }
  async start(checkpoint=null){
    if(this.phase!=='select'&&this.phase!=='end')return;
    this.pilot.lock();
    try{
      this.phase='launch';this.hud.loading();
      // Paint the transition before linking the remaining combat materials.
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      if(this.dead)return;
      this.setup(false);
      this.st.cam.fov=56;this.pilot.camera(STEP);
      this.st.r.shadowMap.needsUpdate=true;
      this.render(.001);
      this.prepareEncounter();
      this.hud.play();this.phase='play';
      this.app.audio.unlock();this.app.audio.music(this.free?'lobby':'battle');
      if(checkpoint)retryBoss(this.sim,checkpoint);
      this.app.audio.setHeat(.1);this.app.lastT=performance.now();
    }catch(e){this.error(e)}
  }
  pause(){
    if(this.phase!=='play')return;
    this.phase='pause';this.pilot.clear();this.pilot.unlock();this.hud.pause();
  }
  recover(){
    if(this.phase!=='end'||!this.sim.returnToCamp())return;
    const actor=this.actors.map.get(this.sim.me.id);
    if(actor)this.actors.remove(actor);
    this.display=new DisplayStep();this.pilot.reset();this.lag=0;
    this.hud.play();this.phase='play';this.pilot.lock();
    this.hud.say('回到营地 · 已保留探索进度');
    this.app.audio.music('lobby');this.app.lastT=performance.now();
  }
  resume(lock=true){
    if(this.phase!=='pause')return;
    this.phase='play';this.hud.resume();if(lock)this.pilot.lock();
    this.app.lastT=performance.now();
  }
  event(e){
    const own=e.u===this.sim.me;
    if(own&&e.type==='hit'&&!e.arrow){
      this.pilot.impact(e.heavy?.88:.36,e.combo%2?1:-1);
      if(e.combo&&!e.target.guard){
        // Short hit emphasis without slowing pointer input or camera damping.
        this.accent=Math.max(this.accent,e.counter?.079:e.heavy?.044:.018);
      }
    }
    if(own&&e.type==='ult')this.pilot.impact(.67);
    if(own&&['parry','perfect','finisher'].includes(e.type)){
      this.pilot.impact(e.type==='finisher'?1:.71);
      this.accent=Math.max(this.accent,e.type==='parry'?.088:e.type==='perfect'?.114:.081);
    }
    this.fauna?.event(e);
    this.realm.event(e);
    flourish(this.st.vfx,this.sim,e);
    this.highlands?.event(e);
    this.sanctuary.event(e);this.beacons.event(e);this.wyrm.event(e);this.actors.event(e);this.hud.event(e);
    const a=this.app.audio;
    if(e.type==='roar'){a.music('battle');this.pilot.target=e.u}
    if(e.type==='death'&&e.u.boss)a.music('lobby');
    if(!a.x||a.x.state!=='running')return;
    const d=dist(e,this.sim.me),v=.7/(1+(d/7)**2),t=a.x.currentTime;
    if(d>30)return;
    switch(e.type){
      case 'gate': a.bell(t,69+e.index*3,.145,.68,'sfx');break;
      case 'windWin':case 'tame':
        [64,71,76,80,83].forEach((n,i)=>a.bell(t+i*.082,n,.115,1.4,'sfx'));break;
      case 'aggro':
        a.nz(t,.62,470,.16,'sfx','lowpass',2,105);a.tone(t,129,48,.58,.044,'triangle');break;
      case 'prowl':
        a.nz(t,e.cast.duration*.8,210,.105,'sfx','bandpass',1,1080);
        a.tone(t,196,416,e.cast.duration,.035);break;
      case 'maul':a.impact(({wolf:'ice',bird:'thunder',golem:'rock'})[e.u.kind],t,v*.62);break;
      case 'seal':case 'arrived':
        [69,76,81,88].forEach((n,i)=>a.bell(t+i*.105,n,.105,1.4,'sfx'));break;
      case 'roar':case 'fury':
        a.nz(t,1.48,170,.29,'sfx','lowpass',1.8,620);a.tone(t,110,38,1.1,.31);break;
      case 'warn':a.tone(t,142,411,e.cast.duration,.053);break;
      case 'impact':case 'crash':a.impact('boom',t,.44);break;
      case 'perfect':a.bell(t,95,.27,1,'sfx');break;
      case 'arts':
        if(own)a.cast({hero:{id:e.u.hero}},{slot:1},t,.36);
        a.tone(t,245,59,.47,v*.32);a.nz(t,.44,760,v*.32,'sfx','bandpass',1.15,2800);break;
      case 'lift':a.nz(t,.91,300,.16,'sfx','bandpass',1,1380);break;
      case 'finisher':
        a.drum(t,88,.43*v,.39,'sfx');a.bell(t+.03,81,.13*v,.77,'sfx');break;
      case 'hit':
        a.setHeat(.92);
        if(e.combo&&(own||e.target===this.sim.me))impact(a,e,t,v);
        else if(a.ok('wild-hit-'+e.u.id,.032))a.impact(e.heavy?'boom':'sword',t,v*.65);
        break;
      case 'shot': a.pluck(59,t,v*.55,'sfx');a.nz(t,.13,1800,v*.18,'sfx','bandpass',1,5500);break;
      case 'swing':
        sweep(a,e,t,v);break;
      case 'dash':
        a.nz(t,.185,720,v*.48,'sfx','bandpass',1.3,4690);
        a.nz(t+.154,.115,1250,v*.21,'sfx','lowpass',1,125);break;
      case 'hook':
        a.nz(t,.24,320,v*.38,'sfx','bandpass',1.7,3100);break;
      case 'parry':case 'guard': a.bell(t,e.type==='parry'?87:74,v*.56,.64,'sfx');break;
      case 'heal':case 'loot':a.bell(t,81,v*.35,.48,'sfx');a.bell(t+.085,88,v*.3,.64,'sfx');break;
      case 'land':a.tone(t,125,40,.11,v*.28);break;
      case 'ult': {
        const tone=({jianchen:72,lingxiao:50,yueying:81,zhuguang:69})[e.u.hero]||60;
        a.bell(t,tone,v*.34,.87,'sfx');
        a.nz(t,.23,290,v*.28,'sfx','bandpass',1.43,2900);
        break;
      }
      case 'pulse': {
        const deep=e.u.hero==='lingxiao'||e.u.hero==='zhenyue';
        const f=deep?61:e.u.hero==='zhuguang'?82:e.u.hero==='yueying'?158:115;
        a.drum(t,f,v*(e.last?.58:.32),deep?.47:.215,'sfx');
        a.nz(t,e.last?.22:.13,f*37,v*.37,'sfx','bandpass',1.29,f*2.3);
        if(e.last&&e.hits)a.impact(deep?'thunder':e.u.hero==='zhuguang'?'rock':'ice',t,v*.54);
        break;
      }
      case 'death':if(e.killer===this.sim.me)a.bell(t,76,.3,1.2,'sfx');break;
    }
  }
  frame(ms){
    if(this.dead||this.phase==='load'||this.phase==='launch'||this.phase==='failed'||this.phase==='pause')return;
    try{
      const step=Math.min(ms/1000,.1);
      const dt=step-.54*Math.min(step,this.accent||0);
      this.accent=Math.max(0,(this.accent||0)-step);
      if(ms<300)this.st.measure(ms);
      this.elapsed+=dt;
      if(this.phase==='play'){
        this.lag+=dt;
        while(this.lag>=STEP&&!this.sim.over){
          this.display.record(this.sim);
          this.sim.step(this.pilot.input());this.lag-=STEP;
        }
        if(!this.sim.over){this.display.present(this.lag/STEP);this.sampling=true}
        this.pilot.camera(step);
        if(this.sim.over){
          this.phase='finish';this.elapsed=0;this.pilot.unlock();this.pilot.clear();
          this.app.audio.music(this.sim.over.win?'win':'lose');
        }
      }else if(this.phase==='select'){
        const c=this.st.cam,p=this.sim.me,a=2.39+.07*Math.sin(this.elapsed*.29),s=Math.sin(a),f=Math.cos(a);
        const d=3.45;
        c.near=.08;c.fov=43;c.position.set(p.x-d*s-f*.94,p.y+1.35,p.z-d*f+s*.94);
        c.lookAt(p.x-f*.94,p.y+1.07,p.z+s*.94);c.updateProjectionMatrix();c.updateMatrixWorld();
        shared.occ.value[0].set(p.x,p.y-.8,p.z,1);
      }else if(this.phase==='finish'){
        if(this.elapsed>.86){this.phase='end';this.hud.end()}
      }else return;
      this.render(dt);
      this.app.audio.frame(dt,null);
      if(this.phase==='play'||this.phase==='finish')this.hud.frame(dt);
    }catch(e){this.error(e)}
    finally{if(this.sampling){this.display.restore();this.sampling=false}}
  }
  render(dt){
    const m=this.sim.me;
    this.focus.set(m.x,m.y,m.z);
    this.realm.frame(dt);this.sanctuary.frame(dt);this.beacons.frame(dt);this.wyrm.frame(dt);
    this.fauna?.frame(dt,this.phase==='launch');
    this.highlands?.frame(dt);
    this.actors.frame(dt);
    const actor=this.actors.map.get(m.id),a=this.app.audio;
    if(actor?.motion.sole&&this.phase==='play'&&a.x?.state==='running'){
      footstep(a,m,actor.motion.sole.side);
    }
    this.st.frame(dt,this.focus);
  }
  dispose(){
    this.dead=true;this.pilot.dispose();this.clearWorld();
    this.root.remove();
    const st=this.st,c=st.cam,b=this.before,q=st.pipe.u;
    st.vfx.clear();st.world.clearTowers();st.world.wonders.visible=b.wonders;
    this.app.audio.setHeat(0);
    shared.occ.value.forEach((o,i)=>o.copy(b.occ[i]));
    c.position.copy(b.pos);c.quaternion.copy(b.rot);c.near=b.near;c.fov=b.fov;c.updateProjectionMatrix();
    q.fowOn.value=b.fog;q.dead.value=b.dead;q.flash.value=b.flash;
    if(this.switching||st.world.themeKey!==this.initialSky)st.setTheme(this.initialSky);
    st.ft.length=0;
  }
}
