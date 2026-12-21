import {Vector3} from 'three';
import {el,btn,add,mmss,set} from '../ui/dom.js';
import {portrait} from '../ui/portrait.js';
import {HEROES} from '../data/heroes.js';
import {settings} from '../game/settings.js';
import {styles,supplies,dist} from './arena.js';
import {goal,attacks} from './trials.js';
import {arts} from './arts.js';
import {ultimates} from './ultimates.js';
import {selectScreen} from './selection.js';
import {viewControls} from './view-controls.js';

const paths={
  moon:'M21 4Q5 7 3 20L9 16Q9 10 21 4ZM3 21Q19 18 21 5L15 9Q15 15 3 21Z',
  mountain:'M2 18 7 8 12 17 15 12 21 19H2ZM10 7 14 2 21 16M5 21H19',
  plume:'M3 21 18 6M6 18 7 10Q10 4 22 2L20 8 15 11 18 11Q14 17 6 18Z',
  crown:'M12 21 9 8 12 2 15 8ZM8 18 3 11 3 6 7 9ZM16 18 17 9 21 6 21 11ZM2 17Q12 25 22 17',
  mirrors:'M4 4Q4 15 20 20Q8 14 4 4ZM20 4Q20 15 4 20Q16 14 20 4ZM12 1 14 6 12 9 10 6ZM12 17V22',
  spear:'M12 1 15 8 12 16 9 8ZM12 16V22M3 6Q1 15 9 18L5 12M21 6Q23 15 15 18L19 12M5 21H8M16 21H19',
  comet:'M8 11Q2 17 8 21Q18 24 18 13L14 15 16 5 9 14 8 11ZM3 10 9 3M19 10 22 6M2 5 5 2',
  arts:'M12 1 14 7 12 19 10 7ZM5 7 8 9 9 17 3 10ZM19 7 16 9 15 17 21 10ZM7 19 12 22 17 19M1 5 4 2M20 2 23 5',
  attack:'M4 20 19 5 20 2 16 3 8 13M5 12l7 7M3 18l3 3',
  guard:'M12 2 21 6 20 14Q18 19 12 22 6 19 4 14L3 6ZM12 6 8 12 12 17 16 12Z',
  hook:'M3 21 19 5M5 10 21 3 14 19 12 12ZM4 16l4 4',
  dash:'M3 14 12 4 11 10 21 6 11 20 12 14 4 19M2 11 6 7',
  ult:'M12 1 15 8 23 12 15 15 12 23 9 15 1 12 9 8ZM4 4 6 6M18 18l2 2M20 4 18 6M4 20l2-2',
  aim:'M5 3Q22 4 21 19M5 3 6 18 21 19M2 22 21 3M16 3H21V8',
  heal:'M9 3H15M10 3V8Q3 13 6 19Q12 23 18 19Q21 13 14 8V3M12 12V18M9 15H15',
  jump:'M5 13 12 5 19 13M5 20 12 12 19 20',
  use:'M3 8 12 3 21 8V17L12 22 3 17ZM3 8 12 13 21 8M12 13V22',
  sprint:'M2 12 18 4 13 12 22 9 12 20 13 14 4 18M2 8 7 6',
  lock:'M3 10V4H9M15 4H21V10M3 14V20H9M15 20H21V14M7 12 12 7 17 12 12 17Z',
  pause:'M8 5V19M16 5V19',
  spar:'M6 3 18 17 21 21M14 20 21 13M4 21 18 3M3 13 10 20'
};
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="${paths[k]}"/></svg>`;
const slots=[
  ['heal','C','疗伤'],['guard','Q','格挡'],['dash','V','闪避'],['hook','E','飞索'],['arts','X','绝技'],['ult','R','剑阵'],
  ['aim','右键','弓'],['attack','左键','斩'],['jump','空格','跃'],['sprint','Shift','疾跑'],['use','F','拾取'],['lock','Tab','锁敌'],['spar','T','陪练']
];
const tip=(key,name)=>`<span><kbd>${key}</kbd>${name}</span>`;
const line=(v,k)=>set(v,'width',Math.round(Math.max(0,Math.min(1000,k*1000)))/10+'%');
const arc=n=>Math.atan2(Math.sin(n),Math.cos(n));
const color={edge:'#ffbd59',armor:'#62bcff',heal:'#51ffb5',charge:'#d69cff'};
const point=new Vector3();
export class WildHud {
  constructor(g){
    this.g=g;this.r=g.root;this.loading();
  }
  loading(){this.r.replaceChildren(el('div','wLoad','<b>云巅逐鹿</b>正在踏入云海…'))}
  fail(){this.r.replaceChildren(add(el('div','wLoad','战场载入未完成'),btn('返回大厅','b1 on',()=>this.g.app.leaveWild())))}
  select(){selectScreen(this)}
  play(){
    const g=this.g,m=g.sim.me;
    this.effects=[];this.feed=[];this.tipTimer=0;this.flash=0;this.marker=0;this.threat=null;
    this.hits=0;this.chainTime=0;this.total=0;
    this.probeAt=0;this.probeYaw=0;this.hookSite=null;this.wasFlying=false;this.quiet=false;
    this.screen=el('div','wPlay');
    this.paint=el('canvas','wDraw');
    this.c=this.paint.getContext('2d');
    this.map=el('canvas','wMap','',{width:420,height:420});
    this.rad=add(el('button','wRadar','',{'data-act':'map','aria-label':'展开或收起地图'}),this.map,
      el('span','wNorth','北'),el('span','wMapKey',g.pilot.touch?'地图':'M'));
    this.radarTime=this.large=this.lastMapSize=0;
    this.counters=el('div','wStats');
    this.status=el('div','wStorm');
    this.objective=el('div','wRoute');
    this.guide=el('button','wCycle','',{'aria-label':'切换寻印、狩猎和逐风路线','data-act':'guide'});
    this.chain=el('div','wChain');this.chain.hidden=true;
    this.foe=el('div','wWyrm','<strong></strong><div><i></i></div><small></small>');
    this.bossName=this.foe.firstChild;this.bossBar=this.foe.querySelector('i');this.windup=this.foe.lastChild;
    this.foe.hidden=true;
    this.log=el('div','wLog');
    this.hint=el('div','wHint');
    this.notice=el('div','wNotice');
    this.help=el('div','wHelp');
    const pause=el('button','wPause',svg('pause')+'<span>Esc</span>',{'aria-label':'暂停与镜头设置','data-act':'pause'});
    this.card=el('div','wVitals',`<div class="wFace"><img src="${portrait(m.hero)}" alt=""></div>
      <div class="wBody">
        <header><b>${styles[m.hero][0]}</b><span class="wState"></span><strong></strong></header>
        <div class="wMeter hp"><i></i><i></i></div>
        <div class="wMeter armor"><i></i></div><div class="wMeter stamina"><i></i></div>
        <div class="wKit"><span>${svg('heal')}<b></b></span><span>${svg('attack')}<b></b></span><span>${svg('ult')}<b></b></span></div>
      </div>`);
    this.hp=this.card.querySelector('strong');
    this.state=this.card.querySelector('.wState');this.gear=this.card.querySelectorAll('.wKit b');
    this.bars=this.card.querySelectorAll('.wMeter i');
    this.ghostHp=this.lastHp=m.hp;this.damageDelay=0;
    this.joy=el('div','wStick','<i></i>');
    this.controls=el('div','wActions');this.actions={};
    for(const [k,key,name] of slots){
      if(k==='spar'&&!g.free)continue;
      const glyph={jianchen:['arts','crown'],zhuguang:['plume','comet'],lingxiao:['mountain','spear'],yueying:['moon','mirrors']}[m.hero];
      const label=k==='arts'?arts[m.hero].name:k==='ult'?ultimates[m.hero].name:name;
      const icon=k==='arts'?glyph[0]:k==='ult'?glyph[1]:k;
      const b=el('button','wa-'+k,svg(icon)+`<em></em><span>${label}</span><kbd>${key}</kbd>`,{'data-act':k,'aria-label':label});
      this.actions[k]=[b,b.querySelector('em')];this.controls.append(b);
    }
    const journal=add(el('div','wJournal'),this.counters,this.objective);
    if(g.free)journal.append(this.guide);
    const legend=el('div','wLegend','<b>地图</b><span>当前目标</span>'+
      (g.free?'<span class="den">灵兽营地</span>':'<span class="zone">下个安全区</span>')+
      '<span class="wind">风眼</span><span class="rival">对手</span>');
    this.largeLegend=legend;legend.hidden=true;
    add(this.screen,this.paint,pause,journal,this.rad,legend,this.log,this.status,this.hint,this.notice,this.card,this.help,this.joy,this.controls,this.foe);
    this.screen.append(this.chain);
    this.r.replaceChildren(this.screen);
  }
  stick(x,z){
    if(this.joy)this.joy.firstChild.style.transform=`translate(${x*95}%,${-z*95}%)`;
  }
  pause(){
    const g=this.g;
    const sheet=this.overlay=el('div','wPauseMenu'),a=el('article','wSettings','<small>云巅逐鹿　·　已暂停</small>');
    const help=el('div','wKeys',g.pilot.touch?
       ['左半屏 · 摇杆移动','右半屏 · 滑动转向','斩 · 按住连击','弓 · 切换后按斩射箭','跃 · 长按滑翔','格挡 · 迎击振刀','飞索 · 对准莲台',ultimates[g.hero].name+' · 满气释放','疗伤 · 消耗药瓶','锁敌 · 再按取消'].map(s=>'<span>'+s+'</span>').join(''):
       [['WASD','移动'],['Shift','疾跑'],['空格','跳跃 / 按住滑翔'],['V','闪避'],['左键','四段连斩'],['右键','按住瞄准，左键射箭'],['Q','格挡 / 迎击振刀'],['Tab','锁敌 / 解除'],['E','飞索 / 登莲台'],['R',ultimates[g.hero].name],['F','拾取物资'],['C','疗伤'],['滚轮','调节视距'],['M','按住看地图'],['P','暂停'],...(g.free?[['T','召唤陪练']]:[])].map(a=>tip(...a)).join(''));
    const art=arts[g.hero];
    if(!g.pilot.touch)help.insertAdjacentHTML('beforeend',tip('O',g.pilot.auto?'接管操作':'自动操作'));
    help.insertAdjacentHTML('beforeend',tip(g.pilot.touch?'绝技':'X',art.name)+tip(g.pilot.touch?'空中按斩':'高空左键','坠击'));
    help.insertAdjacentHTML('beforeend',tip(g.pilot.touch?'闪避 → 斩':'极闪 → 左键','回锋')+tip(g.pilot.touch?'四斩 → 跃':'四斩 → 空格','落星'));
    const info=el('p','',g.free?(g.pilot.touch?'点左上方路线':'按 G')+'切换目标。猎狼缩短绝技冷却，胜守卫加生命，胜青鸾解锁二段跳。<br>逐风时在指定风眼长按跳跃穿环，通关后滑翔不耗体力。':'白圈是下个安全区。金匣补满灵甲与剑气，站在风眼里起跳可以升空。');
    const foot=add(el('footer'),btn('返回大厅','b1',()=>g.app.leaveWild()),btn('重新选角','b1',()=>g.select()),btn('继续','b1 on',()=>g.resume()));
    const moves=add(el('section','wMoves','<h3>招式与身法</h3>'),help);
    add(a,add(el('div','wColumns'),viewControls(g.pilot),moves),info,foot);sheet.append(a);g.root.append(sheet);
  }
  resume(){this.overlay?.remove()}
  end(){
    const g=this.g,s=g.sim,m=s.me;
    const retry=s.boss&&!s.boss.dead?s.checkpoint:null;
    const title=s.over.field?'遭遇'+s.over.field+' · 落败':s.free?(retry?'唤龙试炼 · 落败':'切磋结束'):s.over.win?'独步云巅':'第 '+s.over.rank+' 名';
    const a=el('article','',`<small>云巅逐鹿　 /　${mmss(s.time)}</small><h2>${title}</h2><div class="wRecord">${[['击败',m.kills],['造成伤害',Math.round(m.damage)],['搜集物资',m.looted]].map(([k,v])=>`<span><strong>${v}</strong>${k}</span>`).join('')}</div>`);
    a.append(add(el('footer'),btn('返回大厅','b1',()=>g.app.leaveWild()),btn('重新选角','b1',()=>g.select()),
      btn(s.over.field?'返回营地':retry?'再战烬霄':'再来一局','b1 on',()=>s.over.field?g.recover():g.start(retry))));
    this.r.replaceChildren(add(el('div','wPauseMenu wEnd'),a));
  }
  say(msg,t=1.5){this.tipTimer=t;set(this.notice,'text',msg)}
  event(e){
    const m=this.g.sim.me,own=e.u===m;
    if(e.type==='hit'){
      if(e.target===m){this.flash=.19;this.threat={x:e.u.x,z:e.u.z,time:.9}}
      if(own){
        this.marker=.19;
        if(this.chainTime<=0){this.hits=this.total=0}
        this.total+=e.damage;this.hits++;this.chainTime=1.85;
        this.chain.innerHTML=`<b>${this.hits}</b> 连击<br><small>${this.total} 伤害</small>`;
        this.chain.classList.toggle('gold',this.hits>=4);
        if(settings.dmgNum)this.effects.push({...e,t:0,side:this.hits%2?1:-1});
      }
    }
    if(own&&e.type==='loot')this.say(e.msg);
    if(own&&e.type==='heal')this.say('已服用金疮药',.86);
    if(own&&e.type==='parry')this.say('振刀成功');
    if(e.type==='aggro'&&this.g.sim.guide===1)this.tipTimer=0;
    if(e.type==='guide'){
      const s=this.g.sim,w=s.winds;
      this.say([s.souls?'已得龙魂 · 自由探索':'跟随流萤 · 寻印唤龙',
        '狩猎 · 收集三种兽魂',w.best?'逐风 · 最佳 '+w.best.toFixed(2)+' 秒':'逐风 · 在标记风眼长按跳跃'][s.guide]);
    }
    if(e.type==='tame')this.say(e.prey.name+'　·　'+e.reward,2.7);
    if(e.type==='startWind')this.say('长按跳跃 · 御风穿环',1.1);
    if(e.type==='windWin')this.say('穿云 '+e.time.toFixed(2)+' 秒 · 滑翔不耗体力',2.6);
    if(e.type==='missed')this.say('回到青色风眼 · 再试一次');
    if(own&&e.type==='plunge'&&e.followup)this.say('落星',.53);
    if(own&&e.type==='perfect')this.say('极限闪避',.61);
    if(own&&e.type==='hit'&&e.counter&&!e.target.guard)this.say('回锋',.47);
    if(own&&e.type==='seal')this.say(e.seal.name+'印 · '+e.seal.reward,2.1);
    if(e.type==='cache')this.say(own?'天赐宝匣 · 灵甲与剑气已满':HEROES[e.u.hero].name+'夺得宝匣');
    if(e.type==='incoming')this.say('天赐宝匣正在降落');
    if(e.type==='arrived')this.say('宝匣落地 · 前往金色标记',1.25);
    if(e.type==='fury')this.say('烬霄 · 怒焰');
    if(e.type==='roar')this.say('烬霄苏醒');
    if(e.type==='death'){
      if(e.u.boss){this.say('龙魂加身 · 绝技冷却缩短 45%',4);return}
      if(e.u.beast)return;
      const label=v=>v===m?'你':v?.boss||v?.beast?v.name:v?HEROES[v.hero].name:'风暴';
      this.feed.unshift({text:label(e.killer)+'　✦　'+label(e.u),t:3});
      this.feed.length=Math.min(3,this.feed.length);
      if(e.killer===m)this.say('击败 · '+label(e.u),1.8);
    }
  }
  frame(dt){
    const g=this.g,s=g.sim,m=s.me,p=g.pilot,z=s.zone,far=!s.free&&dist(m,z)>z.r;
    const n=s.nearest(m);
    const b=s.boss,active=b&&!b.dead,route=goal(s),range=route?dist(route,m):0;
    this.foe.hidden=!active;
    this.screen.classList.toggle('bossing',!!active);
    this.status.hidden=!!active;
    if(active){
      set(this.bossName,'text','烬霄　·　'+(b.fury?'怒焰':'赤金翼龙')+'　'+Math.ceil(b.hp));
      line(this.bossBar,b.hp/b.maxHp);
      set(this.windup,'text',b.stun?'破势 · 趁机追击':b.cast?attacks[b.cast.kind]+'　'+b.windup.toFixed(1)+' 秒　'+({slam:'跳起躲避',meteor:'离开落点',breath:'侧向闪避'})[b.cast.kind]:'');
    }
    const count=Number(s.seals[0].lit)+Number(s.seals[1].lit)+Number(s.seals[2].lit);
    const summon=s.altar.ready&&dist(m,s.altar)<=7.5&&!s.winds.active;
    this.guide.hidden=!!active;
    if(s.free&&!active){
      const w=s.winds;
      if(w.active)set(this.guide,'html','逐风　'+w.index+'/5　'+w.elapsed.toFixed(1)+' 秒');
      else if(this.guide.dataset.which!==String(s.guide)||this.wasFlying){
        this.guide.dataset.which=String(s.guide);
        set(this.guide,'html',(p.touch?'<small>切换</small>':'<kbd>G</kbd>')+['寻印','狩猎','逐风'].map((v,i)=>i===s.guide?'<b>'+v+'</b>':'<span>'+v+'</span>').join(''));
      }
      this.wasFlying=w.active;
    }
    this.chainTime-=dt;
    this.chain.hidden=this.chainTime<=0||this.hits<2;
    if(!this.chain.hidden){
      this.chain.style.opacity=Math.min(1,this.chainTime*3);
      this.chain.style.transform='scale('+(1+.14*Math.max(0,(this.chainTime-1.72)/.13))+')';
    }
    const take=s.delivery?.available&&range<=2.85&&Math.abs(s.delivery.y-m.y)<1.8;
    if(route&&!active){
      const a=Math.atan2(route.x-m.x,route.z-m.z);
      const ang=Math.round(arc(p.yaw-a)*180/Math.PI);
      set(this.objective,'--guide',ang+'deg');
      set(this.objective,'--shade',route.color);
      const what=s.free?(s.guide?route.name:s.altar.ready?'河心唤龙':route.name+'印'):s.delivery.available?'天赐宝匣':'宝匣将至';
      set(this.objective,'html',`<i></i>${what}　${Math.ceil(range)} 米`);
    }else set(this.objective,'html','');
    this.tipTimer-=dt;
    if(this.tipTimer<=0)set(this.notice,'text','');
    const target=p.target&&dist(m,p.target);
    const chase=!m.hookCD&&target>(active?5:2.5)&&target<=22;
    // Navigation and tooltip checks need not run at display refresh rate.
    if(!m.hookCD&&!chase&&(!this.probeAt||s.time>=this.probeAt||Math.abs(arc(p.yaw-this.probeYaw))>.08)){
      this.probeAt=s.time+.065;this.probeYaw=p.yaw;
      this.hookSite=s.hookPoint(m,p.yaw);
    }
    const h=!m.hookCD&&!chase&&this.hookSite;
    const use=p.touch?(summon?'唤龙':take?'开匣':'拾取'):'F',hook=p.touch?'飞索':'E';
    const hint=s.winds.active||m.diving||m.hook||m.beat>0||p.target?.beast&&p.target.cast?'':s.guide===2&&s.wind(m)===s.updrafts[0]?tip(p.touch?'跃':'空格','长按穿越五道风环'):
      summon?(s.alive>1?'先击败陪练':m.air?'落地后唤龙':tip(use,'唤醒烬霄')):take?tip(use,'开启宝匣'):n?tip(use,supplies[n.kind]):
      !m.air&&s.wind(m)?tip(p.touch?'跃':'空格','乘风而起'):m.air&&!m.hook&&!m.diving&&m.y-s.floor(m.x,m.z)>2.6?tip(p.touch?'斩':'左键','坠击'):
      chase?tip(hook,'追击　'+Math.round(target)+' 米'):h?.peak?tip(hook,'登上莲台　'+Math.round(dist(h,m))+' 米'):'';
    const ready=!m.dead&&!m.stun&&!m.hook&&!m.diving&&!m.aim;
    const follow=ready&&m.air&&m.followTime>0&&m.stamina>=16;
    const counter=ready&&m.focusTime>.18&&!m.air&&!m.windup;
    const link=follow||counter;
    set(this.hint,'.link',link);
    if(link)set(this.hint,'--left',Math.ceil(80*(follow?m.followTime/.396:(m.focusTime-.18)/2.22))/80);
    set(this.hint,'html',follow?tip(p.touch?'跃':'空格','落星追击'):counter?
      tip(p.touch?'斩':'左键','近身回锋'):hint);
    set(this.status,'.danger',far);
    set(this.status,'text',s.free?'自由探索　'+mmss(s.time):far?'风暴侵蚀　距安全区 '+Math.ceil(dist(m,z)-z.r)+' 米':'第 '+z.phase+' 圈　'+(z.wait?'收缩倒计时 '+mmss(Math.ceil(z.wait)):'收缩中 '+mmss(Math.ceil(z.left))));
    set(this.counters,'html',s.free?(s.souls?'龙魂加身':'灵印 <b>'+count+'</b> / 3')+'　兽魂 <b>'+s.boons.size+'</b> / 3':'存活 <b>'+s.alive+'</b> / 12　　击败 <b>'+m.kills+'</b>');
    this.vitals(m,dt);
    const values={dash:m.dashCD,hook:m.hookCD,heal:m.healCD,guard:m.guardBreak,arts:m.artsCD};
    for(const [k,[b,text]] of Object.entries(this.actions)){
      const wait=values[k]||0;
      const spent=k==='heal'&&!m.flasks;
      set(text,'text',spent?'空':wait?(Math.ceil(wait*10)/10).toFixed(1):'');set(b,'.rest',!!spent||wait>0);
      if(k==='ult')set(b,'--fill',Math.round(m.energy)+'%');
      if(k==='heal')set(b,'.needed',!spent&&!wait&&m.hp<m.maxHp*.36);
      if(k==='jump'||k==='attack')set(b,'.link',k==='jump'?follow:counter);
      set(b,'.lit',k==='arts'?!wait:k==='ult'?m.energy>=100:k==='guard'?m.guard:k==='lock'?!!p.target:k==='use'?!!n||summon||take:k==='hook'?(h?.peak||chase)&&!wait:false);
      if(k==='use')set(b.querySelector('span'),'text',summon?'唤龙':take?'开匣':'拾取');
    }
    for(const v of this.feed)v.t-=dt;
    this.feed=this.feed.filter(v=>v.t>0);
    set(this.log,'html',this.feed.map(v=>'<div>'+v.text+'</div>').join(''));
    set(this.help,'text',s.time<10&&!m.combat&&!active?(s.free?'T 陪练　':'')+'Tab 锁敌　P 镜头设置':'');
    this.draw(dt);
    const large=p.keys.has('map')||p.largeMap;
    this.radarTime-=dt;
    if(large!==this.large||this.radarTime<=0){
      this.radarTime=1/(large?30:22);
      this.large=large;this.largeLegend.hidden=!large;
      this.radar();
    }
  }
  vitals(m,dt){
    if(m.hp<this.lastHp)this.damageDelay=.28;
    this.lastHp=m.hp;this.damageDelay-=dt;
    if(this.damageDelay<=0)this.ghostHp+=(m.hp-this.ghostHp)*(1-Math.exp(-8*dt));
    if(this.ghostHp<m.hp||Math.abs(this.ghostHp-m.hp)<.4)this.ghostHp=m.hp;
    const low=m.hp/m.maxHp<.36,shield=m.brace>0;
    set(this.card,'.low',low);set(this.card,'.shielded',shield);set(this.card,'.restoring',!!m.recovering);
    const state=shield?'护体 · 减伤 45%':m.recovering?'恢复中':low&&m.flasks&&!m.healCD?(this.g.pilot.touch?'点按疗伤':'按 C 疗伤'):low?'气血偏低':'';
    set(this.state,'text',m.dead?'':state);
    set(this.hp,'html',Math.ceil(m.hp)+' <small>/ '+m.maxHp+'</small>'+(m.armor?'<i> +'+Math.ceil(m.armor)+'</i>':''));
    line(this.bars[0],this.ghostHp/m.maxHp);line(this.bars[1],m.hp/m.maxHp);
    line(this.bars[2],m.armor/100);line(this.bars[3],m.stamina/100);
    set(this.gear[0],'text','药瓶 '+m.flasks);set(this.gear[1],'text','砺锋 '+m.edge);
    set(this.gear[2],'text','剑气 '+Math.floor(m.energy)+'%');
  }
  radar(){
    const g=this.g,s=g.sim,m=s.me,z=s.zone,p=g.pilot;
    set(this.rad,'.large',this.large);
    const c=this.map.getContext('2d'),scale=2.5;
    if(this.lastMapSize!==this.map.width){
      this.lastMapSize=this.map.width;
      c.setTransform(this.map.width/360,0,0,this.map.width/360,0,0);
    }
    c.drawImage(g.map,0,0,360,360);c.save();c.translate(180,180);c.scale(scale,scale);
    const circle=(o,r,col,stroke=false)=>{
      c.beginPath();c.arc(o.x,o.z,r,0,Math.PI*2);
      if(stroke){c.strokeStyle=col;c.lineWidth=.88;c.stroke()}else{c.fillStyle=col;c.fill()}
    };
    if(!s.free){
      c.fillStyle='#411138b0';c.beginPath();c.rect(-72,-72,144,144);c.arc(z.x,z.z,z.r,0,Math.PI*2);c.fill('evenodd');
      circle(z,z.r,'#fd92ff',true);circle({x:z.nx??6,z:z.nz??-6},z.next,'#fff5d1',true);
    }
    for(const l of s.loot)if(!l.taken&&(this.large||dist(m,l)<28))circle(l,this.large?1.48:1.8,color[l.kind]);
    for(const site of s.updrafts)circle(site,2.1,'#87fff5',true);
    const route=goal(s);
    if(s.free)for(const site of s.seals)if(!site.lit){circle(site,3.8,site.color);circle(site,4.4,'#231730',true)}
    for(const b of s.beasts)if(!b.dead){
      c.save();c.translate(b.x,b.z);c.rotate(Math.PI/4);
      c.fillStyle='#230d17';c.fillRect(-3,-3,6,6);c.fillStyle=b.color;c.fillRect(-2.2,-2.2,4.4,4.4);c.restore();
    }
    if(s.guide===2)for(const ring of s.winds.gates)circle(ring,1.7,ring.color,true);
    if(route){
      circle(route,3.1,route.color);circle(route,6+.95*Math.sin(s.time*4),'#fff2b8',true);
      c.save();c.strokeStyle='#fff4cb';c.lineWidth=.8;c.setLineDash([2,2]);c.beginPath();c.moveTo(m.x,m.z);c.lineTo(route.x,route.z);c.stroke();c.restore();
    }
    for(const v of s.units)if(v!==m&&!v.dead&&(dist(m,v)<20||v.combat))circle(v,2.4,'#ff563b');
    c.translate(m.x,m.z);c.rotate(-p.yaw);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,19,.99,2.15);
    c.fillStyle='#8cfde577';c.fill();
    c.beginPath();c.moveTo(0,8);c.lineTo(5,-4.5);c.lineTo(0,-2.5);c.lineTo(-5,-4.5);c.closePath();
    c.lineWidth=2;c.strokeStyle='#0e2236';c.stroke();c.fillStyle='#fff';c.fill();c.restore();
  }
  draw(dt){
    const g=this.g,s=g.sim,m=s.me,c=this.c,w=innerWidth,h=innerHeight,cx=w/2,cy=h/2;
    const ratio=Math.min(devicePixelRatio,1.5);
    const targets=s.targets;
    // When the compass and reticle are the only marks, keep the transparent
    // overlay intact. The 3D scene underneath still updates at full rate.
    const quiet=!this.effects.length&&this.flash<=0&&this.marker<=0&&!(this.threat?.time>0)
      &&!targets.some(v=>v!==m&&!v.dead&&!v.boss&&dist(m,v)<=(v.beast?16:32));
    if(quiet&&this.quiet&&this.lastAim===m.aim&&Math.abs(this.lastYaw-g.pilot.yaw)<.0008
      &&this.viewWidth===w&&this.viewHeight===h&&this.viewRatio===ratio)return;
    this.quiet=quiet;this.lastAim=m.aim;this.lastYaw=g.pilot.yaw;
    this.viewWidth=w;this.viewHeight=h;this.viewRatio=ratio;
    if(this.paint.width!==Math.round(w*ratio)||this.paint.height!==Math.round(h*ratio)){
      this.paint.width=Math.round(w*ratio);this.paint.height=Math.round(h*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
    this.flash-=dt;this.marker-=dt;
    if(this.flash>0&&settings.flash){
      const glow=c.createRadialGradient(cx,cy,.3*h,cx,cy,.55*w);
      glow.addColorStop(0,'transparent');glow.addColorStop(1,'rgba(213,35,20,'+this.flash+')');
      c.fillStyle=glow;c.fillRect(0,0,w,h);
    }
    c.textAlign='center';c.shadowColor='#051423';c.shadowBlur=4;
    const compass=['北','东北','东','东南','南','西南','西','西北'];
    c.fillStyle='#fff6dd';c.font='bold 13px sans-serif';
    for(let i=0;i<40;i++){
      const offset=arc(Math.PI-g.pilot.yaw-i*Math.PI/20);
      if(Math.abs(offset)>.9)continue;
      const x=cx-offset*Math.min(220,w*.2);
      if(i%5===0)c.fillText(compass[i/5],x,31);
      else c.fillRect(x,24,1,5);
    }
    c.fillStyle='#ffdc84';c.fillText('▴',cx,43);
    const project=(v,y)=>{
      point.set(v.x,y,v.z).project(g.st.cam);
      return point.z<1&&point.z>-1&&Math.abs(point.x)<1.1?[cx+cx*point.x,cy-cy*point.y]:null;
    };
    for(const v of targets){
      if(v.dead||v===m||v.boss||dist(m,v)>(v.beast?16:32))continue;
      const pos=project(v,v.y+(v.beast?{wolf:2.05,golem:3.17,bird:2.98}[v.kind]:2.43));if(!pos||!s.clear(m,v))continue;
      const [x,y]=pos,lock=v===g.pilot.target;
      c.fillStyle='#130d18d9';c.fillRect(x-35,y-2,70,8);
      c.fillStyle=lock?'#ffcb4f':'#ff624c';c.fillRect(x-34,y-1,68*v.hp/v.maxHp,6);
      if(v.armor){c.fillStyle='#73d7fd';c.fillRect(x-34,y-4,68*v.armor/100,2)}
      c.fillStyle=v.beast?v.color:'#fff6de';c.fillText((lock?'◆ ':'')+(v.name||HEROES[v.hero].name),x,y-9);
      if(v.beast&&v.cast){
        c.fillStyle='#fff1b5';c.fillText(({wolf:'飞扑',golem:'裂地',bird:'落雷'})[v.kind]+'　'+v.windup.toFixed(1)+' 秒',x,y+23);
        c.fillStyle='#ffb14d';c.fillRect(x-34,y+6,68*(1-v.windup/v.cast.duration),2);
      }
    }
    this.effects=this.effects.filter(e=>{
      e.t+=dt;if(e.t>.68)return false;
      const pos=project(e,e.y+.34);
      if(pos){
        const u=e.t/.68,scale=Math.max(.66,Math.min(1.6,h/830));
        const x=pos[0]+e.side*(26+54*u)*scale,y=pos[1]-(170*u-91*u*u)*scale;
        const punch=1+.23*Math.sin(Math.min(1,e.t/.16)*Math.PI);
        c.save();c.translate(x,y);c.scale(punch*scale,punch*scale);
        c.font='italic 800 '+(e.heavy?34:25)+'px sans-serif';
        c.globalAlpha=Math.min(1,(.68-e.t)*4.2);c.lineWidth=3;
        c.strokeStyle='#28152aa6';c.strokeText(e.damage,0,0);
        c.fillStyle=e.counter?'#7affec':e.heavy?'#ffd973':'#fffefa';
        c.fillText(e.damage,0,0);c.restore();
      }
      return true;
    });
    c.translate(cx,cy);
    const danger=this.threat;
    if(danger&&(danger.time-=dt)>0){
      c.save();c.rotate(g.pilot.yaw-Math.atan2(danger.x-m.x,danger.z-m.z));
      c.globalAlpha=Math.min(.92,danger.time*2);c.translate(0,-h*.18);
      c.beginPath();c.moveTo(-20,0);c.lineTo(0,-11);c.lineTo(20,0);c.lineTo(0,-4);c.closePath();
      c.fillStyle='#ff5e42';c.fill();c.restore();
    }
    c.fillStyle='#fff';c.beginPath();c.arc(0,0,m.aim?2:2.5,0,Math.PI*2);c.fill();
    if(this.marker>0)c.rotate(.785);
    c.strokeStyle=this.marker>0?'#ffcc71':'#fffee6';c.lineWidth=2;
    for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,6);c.lineTo(0,m.aim||this.marker>0?15:9);c.stroke();c.rotate(Math.PI*.5)}
    c.shadowBlur=0;
  }
}
