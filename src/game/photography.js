/** Detached flight camera. The running match owns simulation and actor
 * updates, including during photography. Only the director is replaced. */
import * as T from 'three';
import {throughGate} from '../render/stargates.js';
import { groundY, WATER_Y, shared } from '../render/terrain.js';
import { el,btn,add } from '../ui/dom.js';
import '../ui/photography.css';

const V=T.Vector3,clamp=T.MathUtils.clamp,rad=Math.PI/180;
const spots=[
  ['苍龙台',[-64,8.5,74],[-54,5.1,54]],
  ['月河',[1.4,4.6,1.4],[16,6.84,16]],
  ['樱花渡',[17,8.45,22.5],[25,5,8]],
  ['赤龙台',[62.5,9.3,-73.1],[54,5.6,-54]],
  ['九霄',[0,118,1],[0,0,0]],
  ['西阙',[-67.5,34.4,54],[-89.5,36.73,49]],
  ['北岭',[53,36.3,-65],[53,37.6,-88.5]],
  ['听澜桥',[60,11,58],[74.3,10.31,73.4]],
  ['钟阁',[-22,19,73],[-29,20.3,88]]
];
const skies=['aurora','sunset','star','moon','dawn','sakura','ancient','dusk'];
const arrows=['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
export const cameraIcon='<svg width="21" height="19" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6h5l2-3h6l2 3h5v13H2z" stroke-linejoin="round"/><circle cx="12" cy="12" r="4"/></svg>';
export class Photography {
  constructor(app){
    this.app=app;
    this.active=false;
    this.focus=new V();
    this.eye=new V();
    this.aim=new V();
    this.velocity=new V();
    this.move=new V();
    this.dir=new V();
    this.euler=new T.Euler(0,0,0,'YXZ');
    this.keys=new Set();
    this.epoch=0;
    this.build();
    addEventListener('keydown',e=>this.key(e,true),true);
    addEventListener('keyup',e=>this.key(e,false),true);
    addEventListener('blur',()=>this.release());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.release()});
  }
  build(){
    const root=this.root=el('section','photoMode','',{'aria-label':'自由飞行摄影'});
    root.hidden=true;
    document.body.append(root);
    const command=(code,label,fn)=>btn(`<kbd>${code}</kbd>${label}`,'',fn);
    this.info=el('div','photoRead');
    this.top=el('div','photoBar');
    this.theme=command('T','光照',()=>this.changeSky());
    this.shutter=btn(cameraIcon+'保存照片 <kbd>P</kbd>','photoSave',()=>this.save());
    add(this.top,el('strong','','云游'),this.info,el('i','grow'),this.theme,
      command('F','烟花',()=>this.fire()),command('H','净屏',()=>this.clean()),
      this.shutter,command('O','退出',()=>this.exit()));
    this.bottom=el('div','photoBottom');
    const nav=el('nav');
    this.jumpButtons=spots.map(([label],i)=>command(i+1,label,()=>this.goto(i)));
    this.chase=command('B','随战',()=>this.watch());
    this.whale=command('G','随鲲',()=>this.follow());
    add(nav,this.jumpButtons,this.chase,this.whale,command('R','归位',()=>this.reset()));
    add(this.bottom,nav,el('div','photoKeys',
      '<b>WASD</b> 移动　<b>Q / E</b> 降升　<b>Shift</b> 加速　<b>拖动</b> 环视　<b>滚轮</b> 变焦　<b>J</b> 定格'));
    this.note=el('div','photoNote','',{'role':'status'});
    this.restore=btn('显示操作','photoRestore',()=>this.clean(),'显示摄影操作');
    add(root,this.top,this.bottom,this.note,this.restore);
    const dragEnd=()=>{this.drag=null;root.classList.remove('dragging')};
    root.addEventListener('pointerdown',e=>{
      if(e.target.closest('button')||this.drag)return;
      root.setPointerCapture(e.pointerId);
      this.drag=[e.pointerId,e.clientX,e.clientY];
      root.classList.add('dragging');e.preventDefault();
    });
    root.addEventListener('pointermove',e=>{
      if(this.drag?.[0]!==e.pointerId)return;
      const s=this.st.cam.fov*rad/Math.max(210,innerHeight)*1.74;
      this.turn((e.clientX-this.drag[1])*s,(e.clientY-this.drag[2])*s);
      this.drag=[e.pointerId,e.clientX,e.clientY];
    });
    root.addEventListener('lostpointercapture',dragEnd);
    root.addEventListener('pointercancel',dragEnd);
    root.addEventListener('contextmenu',e=>e.preventDefault());
    root.addEventListener('wheel',e=>{
      e.preventDefault();
      this.lens=clamp(this.lens+clamp(e.deltaY*(e.deltaMode?.95:.031),-7,7),18,83);
    },{passive:false});
  }
  release(){
    this.keys.clear();this.velocity.setScalar(0);
    if(this.drag && this.root.hasPointerCapture(this.drag[0]))this.root.releasePointerCapture(this.drag[0]);
    this.drag=null;this.root.classList.remove('dragging');
  }
  key(e,down){
    if(e.isComposing || e.ctrlKey || e.altKey || e.metaKey){
      if(!down)this.keys.delete(e.code);
      return;
    }
    const code=e.code;
    if(!this.active){
      if(!down || code!=='KeyO'|| e.repeat || e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
      if(!this.enter())return;
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(code==='F11'||code==='F12')return;
    e.stopImmediatePropagation();
    if(code!=='Tab')e.preventDefault();
    if(!down){this.keys.delete(code);return}
    if(e.repeat)return;
    this.keys.add(code);
    if(this.tracking && /^(Key[WASDQEC]|Space)$/.test(code))this.detach();
    if(code==='KeyO'||code==='Escape')this.exit();
    else if(code==='KeyH')this.clean();
    else if(code==='KeyP')this.save();
    else if(code==='KeyT')this.changeSky();
    else if(code==='KeyR')this.reset();
    else if(code==='KeyB')this.watch();
    else if(code==='KeyG')this.follow();
    else if(code==='KeyF')this.fire();
    else if(code==='KeyJ'){this.frozen=!this.frozen;this.message(this.frozen?'环境已定格':'环境动画已恢复')}
    else if(/^Digit[1-9]$/.test(code))this.goto(Number(code.at(-1))-1);
  }
  enter(){
    const a=this.app, m=a.match, home=a.lobby;
    if(this.active||!a.ready||a.busy||a.results||a.panels.open||m?.ended||(!m&&!home?.startTour)||home?.leaving||home?.tour?.switching)return false;
    this.st=a.stage;
    this.world=this.st.world;
    this.fromHome=!m&&!home.tour;
    this.fromParty=this.fromHome&&!!home.set;
    if(this.fromHome){home.startTour();home.tour.pose(0)}
    this.epoch++;
    const cam=this.st.cam,u=this.st.pipe.u;
    this.prev={position:cam.position.clone(),rotation:cam.quaternion.clone(),fov:cam.fov,near:cam.near,
      theme:this.world.themeKey,dead:u.dead.value,fog:u.fowOn.value,flash:u.flash.value,
      occ:shared.occ.value.map(o=>o.clone()),indicator:m?.ind.move.visible};
    if(m){
      m.ctl?.release();m.ctl?.cancel();m.ctl?.ptr.clear();
      if(m.ctl)m.ctl.joy=null;
      m.ind.move.visible=false;
      if (m.me)m.sim.command(m.me.id,{t:'pilot',on:true});
    }
    for(const o of shared.occ.value)o.w=0;
    u.fowOn.value=u.dead.value=u.flash.value=0;
    this.chase.hidden=!m;
    this.info.classList.toggle('live',!!m);
    this.active=this.world.photographing=true;
    this.frozen=this.capturing=false;
    this.world.wonders.visible=true;
    this.release();this.tracking=null;
    this.app.tip.hide?.();this.app.ui.inert=true;
    document.body.classList.add('photographing');
    this.root.classList.remove('clean');this.root.hidden=false;
    cam.near=.16;
    this.reset();
    if(this.fromHome){
      this.goto(1);
      this.world.salute.welcome();
      this.firstFrame=2;
      this.root.classList.add('arriving');
    }
    this.st.ft.length=0;
    this.message(m?(m.me?'AI 已接管英雄　·　B 跟拍　·　O 接手':'自由观战　·　按 B 跟拍英雄'):'自由飞行　·　拖动环视，按 G 随鲲远游');
    return true;
  }
  exit(){
    if(!this.active)return;
    this.epoch++;this.release();this.active=this.world.photographing=false;
    clearTimeout(this.msgTimer);
    this.root.hidden=true;this.app.ui.inert=false;
    this.root.classList.remove('arriving');this.firstFrame=false;
    document.body.classList.remove('photographing');
    const {prev,st,app:a}=this,cam=st.cam,u=st.pipe.u;
    cam.position.copy(prev.position);cam.quaternion.copy(prev.rotation);
    cam.near=prev.near;cam.fov=prev.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    u.fowOn.value=prev.fog;u.dead.value=prev.dead;u.flash.value=prev.flash;
    prev.occ.forEach((o,i)=>shared.occ.value[i].copy(o));
    this.world.salute.clear();this.actor=null;
    u.haze.value=this.world.theme.hz;
    if(this.world.themeKey!==prev.theme||this.switching)st.setTheme(prev.theme);
    this.switching=false;
    if(a.match){
      const m=a.match;
      if(m.me){
        if(!m.sim.over)m.sim.command(m.me.id,{t:'pilot',on:false});
        else m.me.brain=null;
        // Return to the player's current position, not an abandoned lane.
        const yaw=m.cam.yaw;
        m.cam.reset(m.me.x,m.me.z);
        m.cam.yaw=yaw;
        m.cam.update(0,m.me,m.me);
        m.ind.move.visible=false;
      }else m.ind.move.visible=prev.indicator;
      m.cam.sh=0;
      if(m.ctl){m.ctl.mx=innerWidth*.5;m.ctl.my=innerHeight*.5}
    }
    if(this.fromHome){a.lobby?.stopTour();if(this.fromParty)a.lobby?.toggle()}
    this.world.wonders.visible=!!a.lobby?.tour;
    if(a.match)st.capture=true;
    st.ft.length=0;st.r.shadowMap.needsUpdate=true;
  }
  message(text){
    this.note.textContent=text;this.note.classList.add('show');
    clearTimeout(this.msgTimer);
    this.msgTimer=setTimeout(()=>this.note.classList.remove('show'),2050);
  }
  async changeSky(){
    if(this.switching)return;
    const epoch=this.epoch;
    this.switching=true;
    try{
      await this.st.setTheme(skies[(skies.indexOf(this.world.themeKey)+1)%skies.length]);
      if(this.epoch===epoch)this.message(this.world.theme.name+'　·　仅本次摄影生效');
    }catch{if(this.epoch===epoch)this.message('此光照暂时不可用')}
    finally{if(this.epoch===epoch)this.switching=false}
  }
  clean(){this.root.classList.toggle('clean')}
  save(){this.capturing=true}
  download(){
    this.capturing=false;
    const epoch=this.epoch;
    this.st.canvas.toBlob(blob=>{
      if(!blob){this.message('未能保存照片');return}
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='苍澜神域-'+this.world.theme.name+'-'+Date.now()+'.png';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      if(epoch===this.epoch)this.message('已生成无界面 PNG　·　'+this.st.canvas.width+' × '+this.st.canvas.height);
    },'image/png');
  }
  heading(){
    this.euler.setFromQuaternion(this.st.cam.quaternion,'YXZ');
    this.yaw=this.euler.y;this.pitch=this.euler.x;
  }
  reset(){
    this.detach();
    const c=this.st.cam;
    c.position.copy(this.prev.position);c.quaternion.copy(this.prev.rotation);
    this.lens=c.fov=this.prev.fov;c.updateProjectionMatrix();
    this.heading();this.st.r.shadowMap.needsUpdate=true;
  }
  detach(){
    this.tracking=null;this.velocity.setScalar(0);
    if(this.active)shared.occ.value[0].w=0;
    this.whale.classList.remove('on');
    this.chase.classList.remove('on');this.actor=null;
  }
  goto(i){
    this.detach();
    const [name,pos,look]=spots[i],c=this.st.cam;
    c.position.fromArray(pos);c.lookAt(this.aim.fromArray(look));
    this.heading();this.lens=c.fov=i===4?76:i===1?48:43;
    c.updateProjectionMatrix();this.st.r.shadowMap.needsUpdate=true;
    this.message(i===5||i===6?name+'　·　按住 W 飞穿星门':name);
  }
  turn(dx,dy){
    if(this.tracking)this.detach();
    this.yaw-=dx;this.pitch=clamp(this.pitch-dy,-1.565,1.565);
  }
  watch(){
    const m=this.app.match;
    if(!m)return;
    const next=this.tracking==='chase'?'field':this.tracking==='field'?null:'chase';
    this.detach();
    if(!next){this.message('自由飞行');return}
    const hero=m.me || m.follow || m.sim.heroes.find(h=>h.alive&&!h.dummy);
    if(!hero)return;
    this.actor=hero;
    this.tracking=next;
    this.chase.classList.add('on');
    this.lens=next==='chase'?51:45;
    this.aim.set(hero.x,groundY(hero.x,hero.z)+1.5,hero.z);
    this.message(hero.name+(next==='chase'?' · 近景跟拍':' · 战场俯拍'));
  }
  follow(){
    if(!this.active)return;
    if(this.actor)this.detach();
    const next={wide:'close',close:'back',back:'sky',sky:null};
    this.tracking=this.tracking?next[this.tracking]:'wide';
    this.whale.classList.toggle('on',!!this.tracking);
    this.velocity.setScalar(0);this.lens=39;
    this.message(this.tracking?({wide:'灵鲲 · 并游',close:'灵鲲 · 近观',back:'灵鲲 · 逐浪',sky:'灵鲲 · 仰望'})[this.tracking]:'自由飞行');
  }
  fire(){
    this.frozen=false;
    this.world.salute.launch(this.st.cam);
  }
  frame(dt,battleStep){
    if(this.firstFrame>1){this.firstFrame--;return}
    const {st,world:w,keys:k}=this,c=st.cam;
    const axis=(pos,neg)=>Number(k.has(pos))-Number(k.has(neg));
    const dx=axis('KeyD','KeyA'),dz=axis('KeyW','KeyS');
    const dy=clamp(axis('KeyE','KeyQ')+axis('Space','KeyC'),-1,1);
    if(this.tracking&&(dx||dy||dz))this.detach();
    if(arrows.some(key=>k.has(key)))this.turn(axis('ArrowRight','ArrowLeft')*dt*1.46,axis('ArrowDown','ArrowUp')*dt*1.17);
    const step=this.frozen?0:dt;
    if(this.tracking==='chase'||this.tracking==='field'){
      const hero=this.actor,p=this.app.match.heroPos(hero);
      const close=this.tracking==='chase',flip=hero.team?-1:1;
      shared.occ.value[0].set(p.x,p.y,p.z,hero.alive?1:0);
      const gain=1-Math.exp(-dt*10);
      if(this.aim.distanceToSquared(p)>250)this.aim.copy(p);
      this.dir.set(p.x,p.y+1.5,p.z);
      this.aim.lerp(this.dir,gain);
      this.eye.set((close?-5.1:3)*flip,close?4.8:14,(close?8.4:11)*flip).add(this.aim);
      this.eye.y=Math.max(this.eye.y,groundY(this.eye.x,this.eye.z)+1.2);
      c.position.copy(this.eye);c.lookAt(this.aim);this.heading();
    }else if(this.tracking){
      w.pod.userData.update(st.time+step);
      w.pod.userData.pose(this.eye,this.aim,this.tracking);
      c.position.copy(this.eye);c.lookAt(this.aim);this.heading();
    }else{
      const cs=Math.cos(this.yaw),sn=Math.sin(this.yaw);
      const speed=k.has('ShiftLeft')||k.has('ShiftRight')?42:10.8;
      this.move.set(dx*cs-dz*sn,dy,-dx*sn-dz*cs).normalize().multiplyScalar(speed);
      this.velocity.lerp(this.move,1-Math.exp(-dt*15));
      if(this.velocity.lengthSq()<.0001)this.velocity.setScalar(0);
      this.eye.copy(c.position);
      const p=c.position.addScaledVector(this.velocity,dt);
      p.x=clamp(p.x,-96,96);p.z=clamp(p.z,-96,96);
      p.y=clamp(p.y,Math.max(WATER_Y,groundY(p.x,p.z))+.39,120);
      const gate=throughGate(this.eye,p);
      if(gate){
        this.yaw+=gate.team?Math.PI/2:-Math.PI/2;
        this.velocity.setScalar(0);
        this.message('星门穿越　·　'+gate.name);
        st.r.shadowMap.needsUpdate=true;
      }
      c.rotation.set(this.pitch,this.yaw,0,'YXZ');
    }
    if(Math.abs(this.lens-c.fov)>.01){
      c.fov+=(this.lens-c.fov)*(1-Math.exp(-dt*16));c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
    c.getWorldDirection(this.dir);
    const reach=clamp((c.position.y-1)/Math.max(.052,-this.dir.y),5,55);
    this.focus.copy(c.position).addScaledVector(this.dir,reach);
    this.focus.y=groundY(this.focus.x,this.focus.z);
    // Preserve map contrast when the camera rises above the cloud deck.
    const altitude=T.MathUtils.smoothstep(c.position.y,19,92);
    st.pipe.u.haze.value=w.theme.hz*(1-.82*altitude);
    st.frame(step,this.focus,battleStep);
    if(this.firstFrame){
      this.firstFrame=false;
      this.root.classList.remove('arriving');
      this.message('自由飞行　·　拖动环视，按 G 随鲲远游');
    }
    if(this.capturing)this.download();
    const m=this.app.match,t=m?Math.floor(m.sim.time):0;
    const live=m?(m.paused?'暂停':m.me?'AI 托管':m.kind==='replay'?'回放':'观战')+'　'+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'　':'';
    const status=live+(this.frozen?'环境定格　':'')+'高度 '+Math.round(c.position.y)+'　视角 '+Math.round(c.fov)+'°';
    if(this.info.textContent!==status)this.info.textContent=status;
  }
}
