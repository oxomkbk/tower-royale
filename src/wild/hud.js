import {Vector3} from 'three';
import {addNeedle,crown,impactBar} from '../ui/battle-ornaments.js';
import {battleArt} from '../ui/battle-ability.js';
import {el,btn,add,mmss,set} from '../ui/dom.js';
import {portrait} from '../ui/portrait.js';
import {HEROES} from '../data/heroes.js';
import {settings} from '../game/settings.js';
import {styles,supplies,dist} from './arena.js';
import {goal,attacks} from './trials.js';
import {arts} from './arts.js';
import {ultimates} from './ultimates.js';
import {selectScreen} from './selection.js';
import {pauseSheet} from './view-controls.js';
import {primeCourt} from './court.js';
import {ceremony,report} from './verdict.js';
import {nameplate,incoming,sortPlates,recordDamage,placeDamage} from './combat-read.js';
import {chordTime} from './chime.js';
import {replies,replyTime,openingTime,canPursue} from './exchange.js';
import {links,linkReady,linkWindow,tunedNames,tunedLink} from './links.js';

const paths={
  plume:'M3 21 18 6M6 18 7 10Q10 4 22 2L20 8 15 11 18 11Q14 17 6 18Z',
  arts:'M12 1 14 7 12 19 10 7ZM5 7 8 9 9 17 3 10ZM19 7 16 9 15 17 21 10ZM7 19 12 22 17 19M1 5 4 2M20 2 23 5',
  attack:'M4 20 19 5 20 2 16 3 8 13M5 12l7 7M3 18l3 3',
  ult:'M12 1 15 8 23 12 15 15 12 23 9 15 1 12 9 8ZM4 4 6 6M18 18l2 2M20 4 18 6M4 20l2-2',
  heal:'M9 3H15M10 3V8Q3 13 6 19Q12 23 18 19Q21 13 14 8V3M12 12V18M9 15H15',
  lock:'M3 10V4H9M15 4H21V10M3 14V20H9M15 20H21V14M7 12 12 7 17 12 12 17Z',
  pause:'M8 5V19M16 5V19',
};
const svg=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="${paths[k]}"/></svg>`;

// Keep each hotkey's silhouette across mouse and touch layouts.
const enamel={
  heal:['#147652','#79ffd3'],guard:['#0d5371','#80edff'],dash:['#215c9b','#8fdcff'],
  hook:['#5a3988','#d3adff'],attack:['#a24c27','#ffc376'],
  arts:['#11748e','#84faff'],moon:['#594499','#eabaff'],mountain:['#894228','#ffa268'],
  plume:['#247c5f','#a9ffbf'],hammer:['#8e521e','#ffdd96'],bolt:['#3e458d','#bea6ff'],
  crown:['#aa4a16','#ffce79'],quake:['#ad4923','#ffdf7f'],spear:['#bb3a18','#ffb573'],
  mirrors:['#873e85','#ffbbf1'],comet:['#857021','#f7ff9a'],storm:['#5c399a','#b7cdff']
};
function insignia(type,button){
  const [shadow,glow]=enamel[type]||['#19495b','#9de6e4'];
  button.style.setProperty('--ink',shadow);
  button.style.setProperty('--gem',glow);
  button.style.setProperty('--sigil',battleArt(type));
  return '<i aria-hidden="true" class="wArt"></i>';
}
const bezel=`<svg class="wBezel" viewBox="-60 -60 120 120" aria-hidden="true" fill="none" stroke="currentColor">
  <circle r="53" stroke-dasharray="1 5.935" stroke-width="2"/>
  <path d="M-54 0A54 54 0 0 1 0-54M54 0A54 54 0 0 1 0 54M-47 10A48 48 0 0 0-10 47M10-47A48 48 0 0 1 47-10" stroke-width="1.7"/>
  <path d="M-29 -43 -7 -54 0 -59 7 -54 29 -43 7 -50 0 -47 -7 -50Z M-58 0 -52 -7 -49 0 -52 7Z M58 0 52 7 49 0 52 -7Z" fill="currentColor"/>
  <path d="M0-55 3-52 0-49-3-52Z" fill="#40fce4" stroke="#042231"/>
</svg>`;

const slots=[
  ['heal','C','疗伤'],['guard','Q','格挡'],['dash','V','闪避'],['hook','E','飞索'],['arts','X','绝技'],['ult','R','剑阵'],
  ['aim','右键','弓'],['attack','左键','斩'],['jump','空格','跃'],['sprint','Shift','疾跑'],['use','F','拾取'],['lock','Tab','锁敌'],['spar','T','陪练']
];
const tip=(key,name)=>`<span><kbd>${key}</kbd>${name}</span>`;
const line=(v,k)=>set(v,'width',Math.round(Math.max(0,Math.min(1000,k*1000)))/10+'%');
const arc=n=>Math.atan2(Math.sin(n),Math.cos(n));
const color={edge:'#ffbd59',armor:'#62bcff',heal:'#51ffb5',charge:'#d69cff'};
const point=new Vector3();
const fighter=v=>v.name||HEROES[v.hero].name+(v.callsign?' · '+v.callsign:'');
export class WildHud {
  constructor(g){
    this.g=g;this.r=g.root;this.loading();
  }
  loading(){this.r.replaceChildren(el('div','wLoad','<b>云巅逐鹿</b>正在踏入云海…'))}
  fail(){this.r.replaceChildren(add(el('div','wLoad','战场载入未完成'),btn('返回大厅','b1 on',()=>this.g.app.leaveWild())))}
  select(){this.overlay=null;selectScreen(this);primeCourt()}
  play(revive=false){
    const g=this.g,m=g.sim.me;
    this.effects=[];this.feed=[];this.tipTimer=0;this.flash=0;this.marker=0;this.threat=null;
    this.hits=0;this.chainTime=0;this.total=0;
    // A camp revival keeps the arena's kills, damage and the same combo records.
    if(!revive)this.records={best:0,parry:0,perfect:0};
    this.wounds=new WeakMap();this.chimed=-10;
    this.plates=[];this.platePool=new WeakMap();
    this.probeAt=0;this.probeYaw=0;this.hookSite=null;this.wasFlying=false;this.quiet=false;
    this.screen=el('div','wPlay');
    this.paint=el('canvas','wDraw');
    this.c=this.paint.getContext('2d');
    this.map=el('canvas','wMap','',{width:420,height:420});
    this.rad=add(el('button','wRadar','',{'data-act':'map','aria-label':'展开或收起地图'}),this.map,
      el('span','wNorth','北'),el('span','wMapKey',g.pilot.touch?'地图':'M'));
    this.radarTime=this.large=this.lastMapSize=0;
    const sigil=g.sim.free?'arts':'lock';
    this.counters=el('div','wStats',svg(sigil)+'<span></span><i></i>'+svg(g.sim.free?'plume':'attack')+'<span></span>');
    this.figures=this.counters.querySelectorAll('span');
    this.lockPanel=el('div','wMark',`<i>${svg('lock')}</i><div><b></b><span></span><div class="bnTrack"><i></i></div></div><strong></strong>`);
    this.lockPanel.hidden=true;this.tracked=null;
    this.lockPhoto=this.lockPanel.firstChild;this.lockName=this.lockPanel.querySelector('b');
    this.lockState=this.lockPanel.querySelector('span');this.lockBar=this.lockPanel.querySelector(':scope > div i');
    this.lockValue=this.lockPanel.lastChild;
    this.clockText=el('span','');
    this.status=add(el('div','wStorm'),this.clockText);
    if(!g.sim.free)this.status.append(el('i','wTick'));
    this.ringPhase=0;this.ringSpan=0;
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
    this.card=el('div','wVitals',`<div class="wFace"><img src="${portrait(m.hero)}" alt="">${bezel}</div>
      <div class="wBody">
        <header><b>${styles[m.hero][0]}</b><span class="wState"></span><strong></strong></header>
        <div class="wMeter hp"><i></i><i></i></div>
        <div class="wMeter armor"><i></i></div><div class="wMeter stamina"><i></i></div>
        <div class="wKit"><span>${svg('heal')}<b></b></span><span>${svg('attack')}<b></b></span><span>${svg('ult')}<b></b></span></div>
      </div>`);
    this.hp=this.card.querySelector('strong');
    this.meter=el('div','wChime','<i></i><i></i><i></i><b>鸣刃</b><span></span>');
    this.meter.hidden=true;
    this.card.append(this.meter);
    this.state=this.card.querySelector('.wState');this.gear=this.card.querySelectorAll('.wKit b');
    this.bars=this.card.querySelectorAll('.wMeter i');
    this.ghostHp=this.lastHp=m.hp;this.damageDelay=0;
    this.joy=el('div','wStick','<i></i>');
    this.turnNeedle=addNeedle(this.joy);
    this.controls=el('div','wActions');this.actions={};
    for(const [k,key,name] of slots){
      if(k==='spar'&&!g.free)continue;
      const glyph={jianchen:['arts','crown'],zhuguang:['plume','comet'],lingxiao:['mountain','spear'],
        yueying:['moon','mirrors'],zhenyue:['hammer','quake'],leisun:['bolt','storm']}[m.hero];
      const label=k==='arts'?arts[m.hero].name:k==='ult'?ultimates[m.hero].name:name;
      const icon=k==='arts'?glyph[0]:k==='ult'?glyph[1]:k;
      const b=el('button','wa-'+k,'',{'data-act':k,'aria-label':label});
      b.innerHTML=insignia(icon,b)+`<em></em><span>${label}</span><kbd>${key}</kbd>`;
      if(k==='ult'){
        crown(b);
        this.charge=el('strong','wCharge');
        b.append(this.charge);
      }
      this.actions[k]=[b,b.querySelector('em')];this.controls.append(b);
    }
    const journal=add(el('div','wJournal'),this.counters,this.objective);
    if(g.free)journal.append(this.guide);
    const legend=el('div','wLegend','<b>地图</b><span>当前目标</span>'+
      (g.free?'<span class="den">灵兽营地</span>':'<span class="zone">下个安全区</span>')+
      '<span class="wind">风眼</span><span class="rival">对手</span>');
    this.largeLegend=legend;legend.hidden=true;
    add(this.screen,this.paint,pause,journal,this.rad,legend,this.lockPanel,this.log,this.status,this.hint,this.notice,this.card,this.help,this.joy,this.controls,this.foe);
    this.screen.append(this.chain);
    this.r.replaceChildren(this.screen);
  }
  stick(x,z){
    if(this.joy)this.joy.firstChild.style.transform=`translate(${x*95}%,${-z*95}%)`;
    this.turnNeedle?.(x,-z);
  }
  pause(){
    this.screen.inert=true;
    this.overlay=pauseSheet(this.g);
    this.r.append(this.overlay);
  }
  resume(){
    this.overlay?.remove();this.overlay=null;
    this.screen.inert=false;
  }
  finish(){
    this.screen.style.display='none';
    return ceremony(this.g);
  }
  end(){
    this.r.replaceChildren(report(this.g,this.records));
  }
  say(msg,t=1.5,hero=null){
    if(this.tipTimer>0&&this.notice.classList.contains('wTrophy')&&!hero&&t<1)return;
    this.tipTimer=t;
    this.shifted=!!hero;
    set(this.screen,'.wSideMessage',this.shifted);
    set(this.notice,'.wTrophy',!!hero);
    if(hero)this.notice.style.setProperty('--fallen','url("'+portrait(hero)+'")');
    set(this.notice,'text',msg);
  }
  event(e){
    const m=this.g.sim.me,own=e.u===m;
    if(own&&(e.type==='perfect'||e.type==='parry'))this.records[e.type]++;
    if(own&&e.type==='chime')this.chimed=this.g.sim.time;
    if(e.type==='hit'){
      if(own)this.wounds.set(e.target,{time:this.g.sim.time,
        before:Math.min(1,(e.target.hp+Math.max(0,e.damage-(e.target.armor||0)))/e.target.maxHp)});
      if(e.target===m){this.flash=.19;this.threat={x:e.u.x,z:e.u.z,time:.9}}
      if(own){
        this.marker=.19;
        if(this.chainTime<=0){this.hits=this.total=0}
        this.total+=e.damage;this.hits++;this.chainTime=1.85;
        this.records.best=Math.max(this.records.best,this.hits);
        this.chain.innerHTML=`<b>${this.hits}</b> 连击<br><small>${this.total} 伤害<i></i></small>`;
        this.chain.classList.toggle('gold',this.hits>=4);
        if(settings.dmgNum)recordDamage(this.effects,e,this.hits%2?1:-1);
      }
    }
    if(own&&e.type==='loot')this.say(e.msg);
    if(own&&e.type==='heal')this.say('已服用金疮药',.86);
    if(own&&e.type==='parry')this.say('振刀成功',.46);
    if(own&&e.type==='hit'&&e.riposte)this.say(replies[e.u.hero].name,.55);
    if(own&&e.type==='hit'&&e.pursuit)this.say('破绽追击',.46);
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
    if(e.type==='cache')this.say(own?'天赐宝匣 · 灵甲与剑气已满':fighter(e.u)+' 夺得宝匣');
    if(e.type==='incoming')this.say('天赐宝匣正在降落');
    if(e.type==='arrived')this.say('宝匣落地 · 前往金色标记',1.25);
    if(e.type==='fury')this.say('烬霄 · 怒焰');
    if(e.type==='roar')this.say('烬霄苏醒');
    if(e.type==='death'){
      if(e.u.boss){this.say('龙魂加身 · 绝技冷却缩短 45%',4);return}
      if(e.u.beast)return;
      const label=v=>v===m?'你':!v?'风暴':innerWidth<1000&&v.callsign?v.callsign:fighter(v);
      this.feed.unshift({text:label(e.killer)+'　✦　'+label(e.u),t:3});
      this.feed.length=Math.min(3,this.feed.length);
      if(e.killer===m)this.say('击败 · '+fighter(e.u),1.45,e.u.hero);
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
      set(this.chain,'--hold',Math.ceil(60*this.chainTime/1.85)/60);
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
    if(this.tipTimer<=0){
      set(this.notice,'text','');set(this.notice,'.wTrophy',false);set(this.screen,'.wSideMessage',false);
    }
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
    const reply=ready&&m.riposteTime>0&&!m.air&&!m.windup&&!m.riposteTarget.dead;
    const second=linkReady(m),next=links[m.hero],tuned=tunedLink(s,m);
    const recast=tuned?tunedNames[m.hero]:next.name;
    const bridge=ready&&m.bridge&&!m.air&&!m.windup;
    const punish=ready&&!m.casting&&!m.windup&&!m.flow&&m.openTime>0&&
      canPursue(s,m,p.target||m.openTarget,m.yaw);
    const link=follow||reply||counter||bridge||punish||second;
    set(this.hint,'.link',link);
    if(link){
      const left=follow?m.followTime/.396:reply?m.riposteTime/replyTime:counter?(m.focusTime-.18)/2.22:
        bridge?m.chain/.81:punish?m.openTime/openingTime:m.linkTime/linkWindow;
      set(this.hint,'--left',Math.ceil(80*left)/80);
    }
    set(this.hint,'html',follow?tip(p.touch?'跃':'空格','落星追击'):reply?
      tip(p.touch?'斩':'左键',replies[m.hero].name+'反击'):counter?
      tip(p.touch?'斩':'左键','近身回锋'):bridge?tip(p.touch?'斩':'左键',['','续斩二段','续斩三段','挑飞'][m.combo]):
      punish?tip(p.touch?'斩':'左键','破绽追击'):second?tip(p.touch?'再按':'X',tuned?'强化 · '+recast:recast):hint);
    set(this.status,'.danger',far);
    if(!s.free){
      const id=z.wait?z.phase:-z.phase,seconds=z.wait||z.left;
      if(this.ringPhase!==id){this.ringPhase=id;this.ringSpan=seconds}
      set(this.status,'.urgent',!far&&!!z.wait&&seconds<6);
      set(this.status,'--phase',Math.ceil(100*seconds/Math.max(.001,this.ringSpan))+'%');
    }
    set(this.clockText,'text',s.free?'自由探索　'+mmss(s.time):far?'风暴侵蚀　距安全区 '+Math.ceil(dist(m,z)-z.r)+' 米':'第 '+z.phase+' 圈　'+(z.wait?'收缩倒计时 '+mmss(Math.ceil(z.wait)):'收缩中 '+mmss(Math.ceil(z.left))));
    set(this.figures[0],'html',s.free?(s.souls?'龙魂加身':'灵印 <b>'+count+'</b> / 3'):'存活 <b>'+s.alive+'</b> / '+s.entrants);
    set(this.figures[1],'html',s.free?'兽魂 <b>'+s.boons.size+'</b> / 3':'击败 <b>'+m.kills+'</b>');
    this.vitals(m,dt);
    const values={dash:m.dashCD,hook:m.hookCD,heal:m.healCD,guard:m.guardBreak,arts:second?0:m.artsCD};
    for(const [k,[b,text]] of Object.entries(this.actions)){
      const wait=values[k]||0;
      const spent=k==='heal'&&!m.flasks;
      // Capture actual durations, including hero perks and cooldown reductions.
      if(spent)set(text,'--remaining','100%');
      else if(wait>0){
        b.cycle=Math.max(b.cycle||0,wait);
        set(text,'--remaining',Math.round(100*wait/b.cycle)+'%');
      }else{
        if(b.cycle)b.returnAt=s.time+.48;
        b.cycle=0;
      }
      set(b,'.wBackReady',!wait&&!spent&&b.returnAt>s.time);
      set(text,'text',spent?'空':wait?(Math.ceil(wait*10)/10).toFixed(1):'');set(b,'.rest',!!spent||wait>0);
      if(k==='ult'){
        const energy=Math.floor(m.energy);
        set(b,'--fill',energy+'%');
        set(this.charge,'text',energy>=100?'':energy+'%');
      }
      if(k==='arts'){
        set(b,'.recast',second);
        set(b,'.tuned',second&&tuned);
        if(second)set(b,'--window',Math.ceil(100*m.linkTime/linkWindow)+'%');
        const label=second?recast:arts[m.hero].name;
        set(b.querySelector('span'),'text',label);
        if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
      }
      if(k==='heal')set(b,'.needed',!spent&&!wait&&m.hp<m.maxHp*.36);
      if(k==='jump'||k==='attack')set(b,'.link',k==='jump'?follow:reply||counter||bridge||punish);
      set(b,'.lit',k==='arts'?!wait:k==='ult'?m.energy>=100:k==='guard'?m.guard:k==='lock'?!!p.target:k==='use'?!!n||summon||take:k==='hook'?(h?.peak||chase)&&!wait:false);
      if(k==='use')set(b.querySelector('span'),'text',summon?'唤龙':take?'开匣':'拾取');
    }
    for(const v of this.feed)v.t-=dt;
    this.feed=this.feed.filter(v=>v.t>0);
    set(this.log,'html',this.feed.map(v=>'<div>'+v.text+'</div>').join(''));
    set(this.help,'text',s.time<10&&!m.combat&&!active?(s.free?'T 陪练　':'')+'Tab 锁敌　P 镜头与声音':'');
    const ringing=s.time-this.chimed<.86;
    this.meter.hidden=!(m.notes||ringing)||m.dead;
    if(!this.meter.hidden){
      const n=ringing?3:m.notes;
      if(this.meter.dataset.notes!==String(n)){
        this.meter.dataset.notes=String(n);
        this.meter.querySelector('span').textContent=ringing?'回劲':n===2?'普攻引爆':'';
      }
      set(this.meter,'--fade',ringing?1:Math.max(0,Math.round(50*(m.noteEnd-s.time)/chordTime)/50));
    }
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
    set(this.gear[2],'text',m.energy>=100?'剑气已满':'剑气 '+Math.floor(m.energy)+'%');
    set(this.card,'.charged',m.energy>=100);
    set(this.card,'.weary',m.stamina<16);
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
    // Same fog rules as before. A battle pulse distinguishes distant
    // fighting from a nearby opponent, and the lock has a gold rim.
    const wave=s.time%1.35/1.35;
    for(const v of s.units)if(v!==m&&!v.dead&&(dist(m,v)<20||v.combat)){
      if(v.combat&&v!==p.target){
        c.globalAlpha=.8*(1-wave);
        circle(v,3+wave*4.6,'#ff8757',true);
        c.globalAlpha=1;
      }
      circle(v,2.8,'#371326');
      circle(v,2.1,v===p.target?'#ffcf67':v.combat?'#ff4b36':'#ff9272');
      if(v===p.target)circle(v,3.7,'#ffeda4',true);
    }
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
    const quiet=!s.arrows.length&&!this.effects.length&&this.flash<=0&&this.marker<=0&&!(this.threat?.time>0)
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
    const high=Math.max(11,Math.min(h*.015,27)),radius=Math.min(w*.16,high*16);
    c.font='600 '+high+'px sans-serif';
    const top=high*1.93;
    for(let i=0;i<72;i++){
      const offset=arc(Math.PI-g.pilot.yaw-i*Math.PI/36);
      if(Math.abs(offset)>1)continue;
      const x=cx-offset*radius;
      c.globalAlpha=Math.min(1,(1-Math.abs(offset))*5);
      c.fillStyle=i===0?'#9bffe9':'#fff4d6';
      if(i%9===0)c.fillText(compass[i/9],x,top+.3*high);
      else c.fillRect(Math.round(x),top-.35*high,1,high*(i%3===0?.66:.32));
    }
    c.globalAlpha=1;
    c.fillStyle='#ffda8e';c.beginPath();c.moveTo(cx,top+.52*high);
    c.lineTo(cx+.45*high,top+1.09*high);c.lineTo(cx,top+.95*high);
    c.lineTo(cx-.45*high,top+1.09*high);c.closePath();c.fill();
    c.font='bold 13px sans-serif';
    const project=(v,y)=>{
      point.set(v.x,y,v.z).project(g.st.cam);
      return point.z<1&&point.z>-1&&Math.abs(point.x)<1.1?[cx+cx*point.x,cy-cy*point.y]:null;
    };
    const plates=this.plates;
    plates.length=0;
    for(const v of targets){
      if(v.dead||v===m||v.boss)continue;
      const d=dist(m,v);
      if(d>(v.beast?16:32))continue;
      const pos=project(v,v.y+(v.beast?{wolf:2.05,golem:3.17,bird:2.98}[v.kind]:2.43));
      if(!pos||pos[1]<0||pos[1]>h+24||!s.clear(m,v))continue;
      let plate=this.platePool.get(v);
      if(!plate){
        plate={v,name:fighter(v)};
        this.platePool.set(v,plate);
      }
      plate.x=pos[0];plate.y=pos[1];plate.lock=v===g.pilot.target;
      plate.d=d;plates.push(plate);
    }
    // Mirror only a target that passed the nameplate visibility checks.
    const focused=plates.find(plate=>plate.lock)?.v,lock=this.lockPanel;
    const changed=focused!==this.tracked;
    if(focused!==this.tracked){
      this.tracked=focused;lock.hidden=!focused;
      if(focused){
        set(this.lockName,'text',fighter(focused));
        set(this.lockPhoto,'backgroundImage',focused.hero?'url("'+portrait(focused.hero)+'")':'none');
        set(this.lockPhoto,'.beast',!focused.hero);
      }
    }
    if(focused){
      const ratio=Math.max(0,Math.min(1,focused.hp/focused.maxHp));
      impactBar(this.lockBar.parentElement,ratio,changed);
      set(this.lockBar,'transform',`scaleX(${ratio.toFixed(3)})`);
      set(this.lockValue,'text',Math.ceil(ratio*100)+'%');
      set(this.lockState,'text',focused.stun?'破绽':focused.guard?'格挡':focused.windup?'蓄力':Math.ceil(dist(m,focused))+' 米');
      set(lock,'.exposed',!!focused.stun);
      set(lock,'.warning',!focused.stun&&!!focused.windup);
    }
    sortPlates(plates,h);
    // Reserve the duel's attack tell. Once displaced, keep this message
    // in the feed column until it expires so camera bob cannot flip it.
    if(this.tipTimer>0&&!this.shifted&&!s.free&&plates.some(plate=>
      !plate.small&&Math.abs(plate.x-cx)<Math.min(w*.23,270)&&plate.y<h*.29&&plate.y>h*.14)){
      this.shifted=true;
      set(this.screen,'.wSideMessage',true);
    }
    for(let i=plates.length-1;i>=0;i--){
      const {v,x,y,lock,small,name}=plates[i];
      if(small){
        c.fillStyle='#211631';c.fillRect(x-14,y-2,28,5);
        c.fillStyle=v.guard?'#83cfff':v.windup?'#ffdf70':'#ff8665';
        c.fillRect(x-13,y-1,26*Math.max(0,v.hp/v.maxHp),3);
        continue;
      }
      nameplate(c,x,y,v,name,lock,this.wounds.get(v),s.time,h);
      if(v.beast&&v.cast){
        c.fillStyle='#fff1b5';c.fillText(({wolf:'飞扑',golem:'裂地',bird:'落雷'})[v.kind]+'　'+v.windup.toFixed(1)+' 秒',x,y+23);
        c.fillStyle='#ffb14d';c.fillRect(x-34,y+6,68*(1-v.windup/v.cast.duration),2);
      }
    }
    if(this.effects.length){
      const scale=placeDamage(this.effects,project,g.pilot.target,dt,h);
      for(const e of this.effects){
        if(!e.show)continue;
        const punch=1+.23*Math.sin(Math.min(1,e.t/.16)*Math.PI);
        c.save();c.translate(e.px,e.py);c.scale(punch*scale,punch*scale);
        c.font='italic 800 '+(e.heavy?34:25)+'px sans-serif';
        c.globalAlpha=Math.min(1,(.68-e.t)*4.2);c.lineWidth=3;
        c.strokeStyle='#28152aa6';c.strokeText(e.damage,0,0);
        c.fillStyle=e.riposte?'#ffb764':e.counter?'#7affec':e.weave?'#a7eaff':e.heavy?'#ffd973':'#fffefa';
        c.fillText(e.damage,0,0);c.restore();
      }
    }
    c.translate(cx,cy);
    incoming(c,s,g.pilot.yaw,h);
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
