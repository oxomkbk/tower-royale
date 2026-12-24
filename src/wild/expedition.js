import {Vector3} from 'three';
import {TOWERS} from '../sim/map.js';
import {unitY,shared} from '../render/terrain.js';
import {mats,fadeMats} from '../render/archkit.js';
import {heroAssets} from '../render/hero.js';
import {settings} from '../game/settings.js';
import {el} from '../ui/dom.js';
import {Arena,STEP,dist} from './arena.js';
import {Actors} from './actors.js';
import {Battlefield} from './battlefield.js';
import {SkillField} from './skill-field.js';
import {edgeTint} from './contact.js';
import {PERCHES,Realm} from './realm.js';
import {Pilot} from './pilot.js';
import {WildHud} from './hud.js';
import {Curtain} from './curtain.js';
import {entrance} from './verdict.js';
import {Sanctuary} from './sanctuary.js';
import {Wyrm} from './wyrm.js';
import {Beacons} from './beacons.js';
import {retryBoss} from './trials.js';
import {Fauna} from './fauna.js';
import {beastForm} from './fauna-art.js';
import {Highlands} from './highlands.js';
import {DisplayStep} from './beat.js';
import {ContactClock} from './contact-clock.js';
import {setDuelView} from '../render/duel-view.js';
import {footstep,wildSound,listenArrows} from './foley.js';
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
    this.hero='jianchen';this.free=false;this.initialSky=w.themeKey;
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
      // The lanterns and parapets share the existing tower sightline pass.
      // They stay in their static batches. Restore lobby materials on exit.
      const fade=fadeMats();
      const swaps=new Map(Object.entries(mats()).map(([name,mat])=>[mat,fade[name]]));
      this.landmarks=new Map();
      for(const mesh of w.landmarks.children){
        const mat=swaps.get(mesh.material);
        if(mat){this.landmarks.set(mesh,mesh.material);mesh.material=mat}
      }
      TOWERS.forEach((o,id)=>w.addTower({...o,id,hp:1,maxHp:1}));
      this.map=st.mapShot();
      for(const id of ['jianchen','lingxiao','yueying','zhuguang','zhenyue','leisun']){
        await tick();if(this.dead)return;
        // Upload one hand-painted face atlas per loading frame. A group
        // moving into view together no longer uploads all six at contact.
        st.r.initTexture(heroAssets(id,0).tex.face);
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
      this.field.warm();
      this.skills.warm();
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
  closeCurtain(){
    this.curtain?.dispose();this.curtain=null;
  }
  clearWorld(){
    this.closeCurtain();
    setDuelView(null,null);
    this.skills?.dispose();
    this.field?.dispose();
    this.fauna?.dispose();this.highlands?.dispose();
    this.actors?.dispose();this.realm?.dispose();this.sanctuary?.dispose();this.beacons?.dispose();this.wyrm?.dispose();
  }
  setup(preview){
    if(preview&&this.previewing){
      // The preview never steps simulation. Only swap the animated actor.
      const m=this.sim.me;
      if(m.hero!==this.hero){
        this.actors.remove(this.actors.map.get(m.id));
        m.hero=this.hero;m.aim=this.hero==='zhuguang'||this.hero==='leisun';m.yaw=m.aim?-.08:-.58;
        this.actors.add(m);
      }
      return;
    }
    this.previewing=preview;
    this.clearWorld();
    this.st.vfx.clear();this.st.ft.length=0;
    const sim=this.sim=new Arena({hero:this.hero,difficulty:this.difficulty,free:preview||this.free,
      floor:unitY,perches:PERCHES,emit:e=>this.event(e)});
    if(preview){sim.me.aim=this.hero==='zhuguang'||this.hero==='leisun';sim.me.yaw=sim.me.aim?-.08:-.58}
    this.fauna=preview||!this.free?null:new Fauna(this.st,sim);
    this.highlands=this.fauna?new Highlands(this.st,sim):null;
    this.realm=new Realm(this.st,sim);
    this.sanctuary=new Sanctuary(this.st,sim,this.realm.shoulder);
    this.beacons=new Beacons(this.st,sim);
    this.wyrm=new Wyrm(this.st,sim);
    this.field=new Battlefield(this.st,sim,this.realm.petals,this.app.audio);
    this.skills=new SkillField(this.st,sim);
    this.actors=new Actors(this.st,sim,this.field);
    this.pilot.reset();this.lag=0;this.elapsed=0;
    this.display=new DisplayStep();this.tempo=new ContactClock();
  }
  select(){
    this.app.audio.primeTheatre();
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
      // A different kit can be completely outside the starting frustum.
      // Prime each distinct loadout once, without touching live poses.
      const kits=new Set(),roots=[];
      for(const a of this.actors.map.values()){
        if(kits.has(a.u.hero))continue;
        kits.add(a.u.hero);
        roots.push(a.root);
      }
      // The hidden supply can become visible during a duel. Link its lit,
      // unlit and instanced variants against the *real* colour target.
      roots.push(this.highlands?.root,this.st.world.salute,this.beacons.root);
      return Promise.all(roots.filter(Boolean).map(root=>r.compileAsync(root,cam,scene)));
    }finally{r.setRenderTarget(previous)}
  }
  async waitForScene(){
    // Shader compilation doesn't wait for the first draw to upload
    // skeletons, skins and shadow geometry. Poll a single GPU fence while
    // loading, without a blocking gl.finish() or advancing arena time.
    const gl=this.st.r.getContext();
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(!fence)return;
    gl.flush();
    const until=performance.now()+950;
    try{
      do{
        await new Promise(done=>requestAnimationFrame(done));
      }while(!this.dead&&performance.now()<until&&
        gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED);
    }finally{gl.deleteSync(fence)}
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
      this.render(.001,true);
      await this.prepareEncounter();
      if(this.dead)return;
      // Allocate the radar and the nameplate canvas under the loading
      // screen. Render once with ordinary visibility before enabling
      // input, so the first combat tick isn't also the first HUD upload.
      const curtain=this.root.querySelector('.wLoad');
      this.hud.play();
      if(curtain){
        curtain.style.zIndex='100';
        this.root.append(curtain);
      }
      this.hud.frame(0);
      await new Promise(done=>requestAnimationFrame(done));
      if(this.dead)return;
      this.render(.001);
      await this.waitForScene();
      if(this.dead)return;
      curtain?.remove();this.phase='play';
      this.app.audio.unlock();this.app.audio.music(this.free?'explore':'battle');
      if(checkpoint)retryBoss(this.sim,checkpoint);
      this.app.audio.setHeat(.1);this.app.lastT=performance.now();
    }catch(e){this.error(e)}
  }
  pause(){
    if(this.phase!=='play')return;
    this.phase='pause';this.pilot.clear();this.pilot.unlock();this.hud.pause();
    this.app.audio.pause(true);
  }
  recover(){
    if(this.phase!=='end'||!this.sim.returnToCamp())return;
    this.closeCurtain();
    const actor=this.actors.map.get(this.sim.me.id);
    if(actor)this.actors.remove(actor);
    this.display=new DisplayStep();this.tempo=new ContactClock();this.pilot.reset();this.lag=0;
    this.hud.play(true);this.phase='play';this.pilot.lock();
    this.hud.say('回到营地 · 已保留探索进度');
    this.app.audio.music('explore');this.app.lastT=performance.now();
  }
  resume(lock=true){
    if(this.phase!=='pause')return;
    this.phase='play';this.hud.resume();if(lock)this.pilot.lock();
    this.app.audio.pause(false);
    this.app.lastT=performance.now();
  }
  event(e){
    const own=e.u===this.sim.me;
    if(own)this.tempo.contact(e);
    if(own&&e.type==='hit'&&!e.blocked){
      const full=e.riposte||e.counter||e.broke;
      // One impulse per swing even when a cleave strikes a whole crowd.
      // Projectile hits get a lighter shoulder cue. Camera tracking uses
      // wall time throughout, including the freeze on a guard break.
      if(!e.arrow||e.projectile||full)
        this.pilot.impact(full?.95:e.arrow?.21:e.heavy?.83:.32,e.combo?(e.combo%2?1:-1):0);
    }
    if(own&&e.type==='ult')this.pilot.impact(.38);
    if(own&&e.type==='pulse'&&e.last&&e.hits)this.pilot.impact(.96);
    if(own&&['parry','perfect','finisher'].includes(e.type)){
      this.pilot.impact(e.type==='finisher'?1:.71);
    }
    this.fauna?.event(e);
    this.field.event(e);
    this.skills.event(e);
    this.realm.standards.event(e,edgeTint[this.sim.me.hero]);
    if(e.type!=='pulse'||own||dist(this.sim.me,e)<13||this.actors.inShot(e,8))
      flourish(this.st.vfx,this.sim,e);
    this.highlands?.event(e);
    this.sanctuary.event(e);this.beacons.event(e);this.wyrm.event(e);this.actors.event(e);this.hud.event(e);
    if(e.type==='roar')this.pilot.target=e.u;
    wildSound(this,e);
  }
  // Use the actual stage on demand, preserving the whole pick screen and the
  // preview actor. No invented sim.over, score, rewards or fight clock.
  previewFinale(won,id=this.curtain?.pose.id??this.sim.me.hero){
    if(this.switching||this.dead||!['select','showcase'].includes(this.phase))return;
    if(this.phase==='select'){
      this.picker=this.root.querySelector('.wPick');
      this.phase='showcase';
      this.app.audio.unlock();
    }
    try{
      if(this.curtain?.won!==won||this.curtain.pose.id!==id){
        this.closeCurtain();
        this.curtain=new Curtain(this,won,id);
      }
      this.openCurtain();
    }catch(e){
      console.warn('Hero showcase unavailable',e);
      this.leaveFinale();
    }
  }
  leaveFinale(){
    if(this.phase!=='showcase')return;
    this.closeCurtain();
    this.phase='select';
    this.root.replaceChildren(this.picker);
    this.app.audio.music('lobby');
    this.picker.querySelector('.wpFinale').focus({preventScroll:true});
    this.picker=null;
  }
  replayCurtain(){
    if(this.phase!=='end'||!this.curtain)return;
    this.phase='finish';this.revealAt=0;
    this.openCurtain(true);
  }
  openCurtain(replay=false){
    const now=performance.now();
    this.curtain.begin(now);
    this.curtain.render(now,true);
    // Time the performance from the first presented frame, after shader setup.
    if(replay||this.phase==='showcase')this.app.audio.music(this.curtain.won?'sunrise':'eclipse',1.58);
    this.curtain.startTime=performance.now();
    this.revealAt=this.curtain.startTime+this.curtain.duration*1000;
    entrance(this);
  }
  reveal(skip=true){
    if(this.phase!=='finish')return;
    if(this.curtain){
      const now=performance.now();
      if(skip)this.curtain.settle(now);
      this.curtain.render(now,true);
    }
    this.phase='end';this.hud.end();
  }
  finishFrame(){
    try{
      const now=performance.now();
      if(this.phase==='showcase'){
        this.curtain.render(now,now>=this.revealAt);
        return;
      }
      if(this.phase==='end'){this.curtain?.render(now,true);return}
      if(!this.curtain)this.curtain=new Curtain(this);
      if(this.curtain.startTime===null){
        if(this.curtain.calm)this.reveal();
        else if(now>=this.revealAt)this.openCurtain();
        else if(!this.curtain.warmed&&this.revealAt-now<1470){
          this.curtain.warmed=true;this.curtain.warm();
        }
      }else if(now>=this.revealAt)this.reveal(false);
      else this.curtain.render(now);
    }catch(e){
      // Retain the illustrated report and all exits on constrained GPU contexts.
      console.warn('Hero podium unavailable',e);
      if(this.phase==='showcase'){this.leaveFinale();return}
      this.closeCurtain();this.phase='end';this.hud.end();
    }
  }
  frame(ms){
    if(this.dead||this.phase==='load'||this.phase==='launch'||this.phase==='failed'||this.phase==='pause')return;
    try{
      if(this.phase==='finish'||this.phase==='end'||this.phase==='showcase'){
        this.finishFrame();return;
      }
      const step=Math.min(ms/1000,.1);
      const dt=this.tempo.advance(step);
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
        listenArrows(this);
        this.app.audio.cast?.rest(this.sim.me);
        if(this.sim.over){
          this.phase='finish';this.elapsed=0;this.pilot.unlock();this.pilot.clear();
          this.app.audio.music(this.sim.over.win?'sunrise':'eclipse');
          this.revealAt=this.hud.finish();
        }
      }else if(this.phase==='select'){
        const c=this.st.cam,p=this.sim.me,a=2.39+.07*Math.sin(this.elapsed*.29),s=Math.sin(a),f=Math.cos(a);
        const zoom=this.previewFrame?.(this,dt,a-Math.PI)??0;
        const shoulder=this.hero==='yueying'?1.19:this.hero==='zhenyue'?1.53:1.32;
        const d=3.45-1.71*zoom,aim=1.07+(shoulder-1.07)*zoom;
        // Keep the actor beneath the same column through the dolly and on ultrawide screens.
        const pan=d*.154*Math.min(c.aspect,2.46);
        c.near=.08;c.fov=43;c.position.set(p.x-d*s-f*pan,p.y+aim+.28-.19*zoom,p.z-d*f+s*pan);
        c.lookAt(p.x-f*pan,p.y+aim,p.z+s*pan);c.updateProjectionMatrix();c.updateMatrixWorld();
        shared.occ.value[0].set(p.x,p.y-.8,p.z,1);
      }else return;
      this.render(dt);
      this.app.audio.frame(step,null,this.phase==='play'?this.sim:null);
      if(this.phase==='play')this.hud.frame(dt);
      // A skip on this first frame must still land on the live podium.
      if(this.phase==='finish')this.finishFrame();
    }catch(e){this.error(e)}
    finally{if(this.sampling){this.display.restore();this.sampling=false}}
  }
  render(dt,prime=false){
    const m=this.sim.me;
    this.focus.set(m.x,m.y,m.z);
    this.field.frame(dt);this.skills.frame(dt);this.realm.frame(dt);this.sanctuary.frame(dt);this.beacons.frame(dt);this.wyrm.frame(dt);
    this.fauna?.frame(dt,this.phase==='launch');
    this.highlands?.frame(dt);
    this.actors.cast=this.app.audio.cast;
    this.actors.frame(dt,this.pilot.target,prime);
    const actor=this.actors.map.get(m.id),a=this.app.audio;
    if(actor?.motion.sole&&this.phase==='play'&&a.x?.state==='running'){
      footstep(a,m,actor.motion.sole.side);
    }
    this.st.frame(dt,this.focus);
  }
  dispose(){
    this.dead=true;this.pilot.dispose();this.clearWorld();
    this.landmarks?.forEach((mat,mesh)=>{mesh.material=mat});
    this.landmarks?.clear();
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
