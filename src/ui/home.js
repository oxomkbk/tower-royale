/** The home has an illustrated cover and an opt-in live view of the last party. */
import { el, add, btn } from './dom.js';
import {sign as icon,modeEmblem,navigate,edging} from './court-menu.js';
import { portrait } from './portrait.js';
import { HEROES } from '../data/heroes.js';
import { MODES, DIFFICULTY } from '../data/rules.js';
import { settings, save, records } from '../game/settings.js';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { cameraIcon } from '../game/photography.js';
import { Tour } from './tour.js';
import { Pavilion } from '../render/pavilion.js';

const sub = {classic:'5v5 三路推塔　·　12 分钟',quick:'5v5 双倍成长　·　9 分钟',training:'木桩演练　·　重置冷却',spectate:'十人 AI 对战　·　自由视角',custom:'自选英雄阵容与对战规则'};
const duration = {classic:'约 12 分钟',quick:'约 9 分钟',training:'不限时',spectate:'可变速',custom:'自选阵容'};
const scenery={
  classic:['aurora','#106a68'],quick:['sunset','#9e442c'],training:['dawn','#4b6787'],
  spectate:['star','#514a92'],custom:['sakura','#88446d']
};
const rim = '<svg class="rim" viewBox="0 0 64 64" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="32" cy="32" r="26"/><path d="M2 32A30 30 0 0 1 25 3M39 3A30 30 0 0 1 62 32M2 32A30 30 0 0 0 25 61M39 61A30 30 0 0 0 62 32M32 0l4 5-4 4-4-4zM32 64l4-5-4-4-4 4z"/></svg>';

export class Home {
  constructor(app) {
    this.app = app;
    this.st = app.stage;
    this.mode = MODES[settings.last.mode] ? settings.last.mode : 'classic';
    this.me = HEROES[settings.last.hero] ? settings.last.hero : 'lingxiao';
    this.mv = e => { this.mx = e.clientX / innerWidth - .5; this.my = e.clientY / innerHeight - .5; };
    this.ul = () => app.audio.unlock();
    addEventListener('pointerdown', this.ul);
    this.build();
  }
  build(){
    const r = this.root = el('div#home','courtHome'), A = this.app;
    A.ui.append(r);
    const l = records(), wins = l.filter(x=>x.win).length;
    const top = el('div','harbor');
    const profile = btn(`<span class="medal"><i style="background-image:url(${portrait(this.me,settings.last.skin || 0)})"></i>${rim}</span>
      <span><b>苍澜守军</b><small>${l.length ? `${l.length} 战　胜率 ${Math.round(100*wins/l.length)}%` : '尚未出征'}</small></span>`,'profile',()=>A.panels.show('stats'),'查看本机战绩');
    const options = [['sound','audio','音效设置'],['screen','gfx','画质设置'],['gear','game','游戏设置']];
    add(top, profile, el('span','sp'), ...options.map(([g,k,n])=>btn(icon(g),'option',()=>A.panels.show(k),n)));
    const name = el('h1','nameplate','<span>苍澜</span><span>神域</span><small>山河永镇</small>');
    const strap = el('div','verse','山河为局<i></i>五方争锋');
    const menu = el('div','choices','',{role:'group','aria-label':'选择对战模式'});
    const choose=key=>{this.mode=key;this.sync()};
    this.ms = Object.values(MODES).map(m=>{
      const b = btn(`<span class="sigil">${icon(m.key)}</span><span class="modeText"><b>${m.name}</b><small>${sub[m.key]}</small></span><em>${duration[m.key]}</em><i class="choiceGem"></i>${modeEmblem(m.key)}`,
        'modeCard',()=>this.mode===m.key?this.go():choose(m.key));
      b.setAttribute('aria-label',m.name);
      const [view,ink]=scenery[m.key];
      b.style.setProperty('--ink',ink);
      const stamp=el('i','modeVista','',{'aria-hidden':true});
      stamp.style.backgroundImage=`url("${import.meta.env?.BASE_URL||'./'}assets/gallery/sky/${view}.webp")`;
      b.prepend(stamp);
      b.title=m.desc;
      b.k=m.key;
      menu.append(b);
      return b;
    });
    navigate(menu,this.ms,b=>choose(b.k));
    this.df=el('div','difficulty','<span>AI 难度</span>',{role:'group','aria-label':'AI 难度'});
    for (const d of Object.values(DIFFICULTY)) {
      const b=btn(d.name,'',()=>{settings.last.diff=d.key; this.sync()});
      b.k=d.key;
      this.df.append(b);
    }
    navigate(this.df,[...this.df.querySelectorAll('button')],b=>b.click());
    this.start=btn('<span>开始对战</span>','cta big',()=>this.go());
    this.start.append(el('i','cmHighlight','',{'aria-hidden':true}));
    add(menu,this.df,this.start);
    const nav=el('nav','voyage');
    for (const [n,g,key] of [['英雄','people','heroes'],['装备','i_sword','items'],['训练营','target','training'],['战绩','chart','stats'],['操作','hand','keys']]) {
      nav.append(btn(`${icon(g)}<span>${n}</span>`,'',()=>{if(key==='training'){this.mode=key;this.go()} else A.panels.show(key)}));
    }
    this.view=btn(icon("view")+'<span>英雄展台</span>','displayMode',()=>this.toggle());
    this.view.setAttribute('aria-pressed','false');
    this.travel=btn('<svg viewBox="0 0 26 22" width="22" height="18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 18 9 4l9 14zm11-9 4-6 9 15h-8M6 10l3 1 2-3"/><circle cx="22" cy="4" r="2"/></svg><span>山河巡游</span>','displayMode valley',()=>this.startTour(),'山河巡游');
    this.view.setAttribute('aria-label','英雄展台');
    const mote=el('div','embers');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) for(let i=0; i<28; i++){
      const e=el('i'); e.style.cssText=`left:${(i*37)%100}%;top:${(i*59)%100}%;animation-delay:-${i*.87}s;animation-duration:${6+i%8}s`;
      if (i%4===0) e.className='fallingLeaf';
      mote.append(e);
    }
    const fly=btn(cameraIcon+'<span>自由摄影</span>','displayMode flight',()=>this.app.photo.enter(),'自由摄影 (O)');
    const wild=btn(`${edging}<span><small>3D　第三人称</small><strong>云<b>巅</b>逐鹿</strong><em>二十人逐鹿　·　自由探索</em></span>${icon('right')}`,
      'wildGate',()=>{ if(!this.leaving) A.enterWild() },'3D 模式 · 云巅逐鹿');
    fly.append(el('kbd','','O'));
    add(r,el('div','splashArt'),mote,el('div','wash'),top,add(el('div','wordmark'),name,strap),wild,menu,
      add(el('div','cmDock'),nav,add(el("div","sceneOptions"),this.view,this.travel,fly)));
    this.sync();
  }
  sync(){
    for(const b of [...this.ms,...this.df.querySelectorAll('button')]){
      const on = this.ms.includes(b) ? b.k===this.mode : b.k===(settings.last.diff || 'normal');
      b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on));
    }
    this.df.style.visibility = this.mode==='training'?'hidden':'';
    this.start.firstChild.textContent = ({spectate:'开始观战',training:'进入训练',custom:'配置对局'})[this.mode] || '开始对战';
    settings.last.mode=this.mode; save('last');
  }
  go(){
    if(this.leaving)return;
    this.leaving=true;
    this.root.classList.add('bye');
    this.app.audio.ui?.('open');
    setTimeout(()=>{if(this.app.lobby===this)this.app.openSelect(this.mode)},240);
  }
  startTour(){
    if(this.leaving || this.tour)return;
    if(this.set)this.toggle();
    this.root.classList.add('touring');
    this.tour=new Tour(this);
  }
  stopTour(){
    this.tour?.dispose();this.tour=null;
    this.root.classList.remove('touring');
  }
  toggle(){
    if(this.set) this.drop();
    else {
      this.mx=this.my=this.px=this.py=0;
      addEventListener('pointermove',this.mv);
      this.set = new Pavilion(this.st);
      const pool=['xingli','jianchen','yanhuang'].filter(h=>h!==this.me);
      this.party=[this.me,pool[0],pool[1]].map((id,i)=>{
        const m=new HeroModel(id,i?0:settings.last.skin||0);
        m.showcase = true;m.group.userData.portrait=true;
        m.group.position.set([0,-1.66,1.36][i],0,i?-1.28:0);
        m.group.rotation.y=[.38,.36,-.38][i];
        this.set.sc.add(m.group);
        const an=new Animator(m);
        an.update(.3+i*.41,0);
        this.set.shade(m.group.position);
        return {m,an};
      });
      this.frame(.016);
    }
    this.view.lastChild.textContent=this.set?'返回绘卷':'英雄展台';
    this.view.setAttribute('aria-pressed',String(!!this.set));
    this.view.setAttribute('aria-label',this.view.lastChild.textContent);
    this.root.classList.toggle('live',!!this.set);
  }
  drop(){
    removeEventListener('pointermove',this.mv);
    for (const {an,m} of this.party || []) {an.dispose();m.dispose()}
    this.party=null;
    this.set?.dispose();this.set=null;
  }
  frame(dt){
    if(this.tour){this.tour.frame(dt);return;}
    if(!this.set)return;
    this.px+=(this.mx-this.px)*Math.min(1,dt*3);
    this.py+=(this.my-this.py)*Math.min(1,dt*3);
    for (const {m,an} of this.party){
      an.update(dt,0);m.look={y:this.px*.52-.18,p:this.py*.19};m.motion(dt);
    }
    this.set.frame(dt, {x:this.px*.8,y:1.32-this.py*.28,d:4.52,aim:1.05,offset:.5});
  }
  dispose(){
    this.stopTour();this.drop();
    removeEventListener('pointerdown',this.ul);
    this.root.remove();
  }
}
