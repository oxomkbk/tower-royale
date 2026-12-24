import {el,btn,add} from '../ui/dom.js';
import {portrait} from '../ui/portrait.js';
import {THEMES} from '../render/world.js';
import {styles,playerMaxHp} from './arena.js';
import {fieldSize} from './deployment.js';
import {arts} from './arts.js';
import {ultimates} from './ultimates.js';
import {links,linkWindow,linkCost} from './links.js';
import {skillCue,pulse} from '../audio/combat.js';
import {weapons} from '../audio/stage.js';
import {volleyContact} from './actor-arts.js';
import {voiceKey} from '../audio/actors.js';
import './selection.css';
import {portraitLens,lensEase,presentHero} from '../ui/portrait-lens.js';
import {heroStudio} from '../ui/hero-studio.js';

const paths={
  spin:'M8 12C-1 14-1 23 15 23S34 14 24 12M9 18L15 23 9 28M16 4V16M12 8L16 4 20 8',

  back:'M26 16H5L16 6M5 16L16 26M26 13L29 16 26 19',
  land:'M2 26L13 9 21 21M16 26L24 14 31 26H2M9 15L12 17 15 14 18 17M23 4A4 4 0 1 0 23 12A4 4 0 1 0 23 4Z',
  duel:'M8 5L3 3 5 8 21 23 24 20ZM18 26L27 17M23 22L29 28M13 19L9 23 6 20 10 16M19 9L23 5 29 3 27 9 22 13M4 17L13 26M8 22L3 28',
  aurora:'M24 23A12 12 0 0 1 10 4A12 12 0 1 0 24 23ZM22 3L24 10 30 12 24 14 22 20 20 14 14 12 20 10Z',
  trait:'M16 2L20 12 29 16 20 20 16 30 12 20 3 16 12 12ZM5 5L8 8M24 24L27 27M27 5L24 8M8 24L5 27',
  heart:'M16 28Q3 18 3 11A7 7 0 0 1 16 7A7 7 0 0 1 29 11Q29 18 16 28ZM6 16H12L15 11 18 20 21 16H26',
  jianchen:'M16 2L19 9 16 25 13 9ZM4 7L9 10 11 21 4 13ZM28 7L23 10 21 21 28 13ZM9 24L16 29 23 24',
  yueying:'M23 4Q7 7 5 25L11 20Q11 10 23 4ZM9 28Q25 25 27 7L21 12Q21 22 9 28ZM14 16L16 12 18 16 16 20Z',
  lingxiao:'M2 27H30L20 11 16 17 11 9ZM9 13L12 17 14 15M20 3V8M25 5L23 9M27 13L30 11',
  zhuguang:'M3 29L28 4 26 10M28 4L22 6M7 3Q28 5 29 25L9 23ZM14 23L7 25 9 18',
  zhenyue:'M4 27L16 15 19 18 7 30ZM11 8L17 2 30 15 24 21ZM10 5L7 8 10 12 13 9M20 18L23 15M16 6L26 16',
  leisun:'M18 2L7 18 15 17 12 30 26 12 17 13ZM6 5L2 13 7 11M27 21L22 28',
};
const icon=id=>`<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;

// Single master for the title landscape and three miniature enamel views.
// Share the bird silhouettes via <use> without touching the game canvas.
const crest=`<svg aria-hidden="true" class="wpCrest" viewBox="0 0 500 126" fill="none" preserveAspectRatio="xMaxYMid meet">
  <defs>
    <linearGradient id="wpRock" x2="0" y2="1">
      <stop stop-color="#34707b"/><stop offset="1" stop-color="#103044"/>
    </linearGradient>
    <linearGradient id="wpSun" x2="0" y2="1">
      <stop stop-color="#fff4c6"/><stop offset=".8" stop-color="#deb173" stop-opacity=".28"/>
    </linearGradient>
    <path id="wpBird" fill="#fff4ce" d="M0 7Q11 4 16 8Q21 14 23 13L28 13 26 15 22 15Q16 18 12 14L4 14 11 12Q8 8 0 7M17 10Q22 1 33 1Q27 4 24 8L21 12Z"/>
    <path id="wpHill" d="M0 95 20 80 24 79 27 72 31 78 37 73 38 65 47 54 51 31 54 30 58 16 68 35 69 45 74 51 76 43 80 49 81 62 87 68 89 76 93 75 100 82 114 87 120 95Z"/>
    <path id="wpRidge" d="M6 90 22 79 27 72 31 78 37 73 47 54 51 31 54 30 58 16 60 28 59 42 56 54 60 61M51 31 51 61 46 68 46 78M69 45 74 51 76 43 80 49M62 44 68 63 67 71"/>
    <path id="wpLine" d="M1 17H60Q71 17 71 10C71 0 57 1 57 9C57 15 65 14 65 10M23 12H47Q53 12 53 7Q53 3 49 3M37 21H71Q80 21 80 15H110"/>
  </defs>
  <circle cx="398" cy="65" r="58" stroke="#ba9157" opacity=".38" stroke-dasharray="117 5 29 4"/>
  <circle cx="398" cy="65" r="50" stroke="#d9ac65" opacity=".48" stroke-width=".55"/>
  <circle cx="398" cy="65" r="43" fill="url(#wpSun)"/>
  <path stroke="#f9dc9d" stroke-width=".7" opacity=".76" d="M314 44H381L388 41H419M380 48H440L447 44H463M474 48H443"/>
  <use href="#wpHill" transform="translate(359 18) scale(.83 .99)" fill="#587677"/>
  <use href="#wpHill" transform="translate(400 7) scale(.85 1.18)" fill="url(#wpRock)"/>
  <use href="#wpRidge" transform="translate(400 7) scale(.85 1.18)" stroke="#c8ae78" stroke-width=".78"/>
  <use href="#wpHill" transform="translate(294 22) scale(1.18 1.02)" fill="url(#wpRock)"/>
  <use href="#wpRidge" transform="translate(294 22) scale(1.18 1.02)" stroke="#ebc684" stroke-width=".69"/>
  <path fill="#091d2e" d="M81 126Q291 116 299 98L310 93 315 79 322 83 326 80 335 91 359 99 372 93 382 89 387 78 393 72 398 87 404 84 422 106 467 89 484 65 486 68 498 52 500 55V126Z"/>
  <g stroke="#e1bc7a" stroke-width=".85" opacity=".67">
    <path d="M225 120Q299 115 299 98L310 93 315 79 322 83 326 80 335 91 359 99 372 93 382 89 387 78 393 72 398 87 404 84 422 106M446 98L467 89 484 65 486 68 498 52M464 99L485 84"/>
    <use href="#wpLine" transform="translate(270 56) scale(.67)"/>
    <use href="#wpLine" transform="translate(483 81) scale(-.65 .65)"/>
    <use href="#wpLine" transform="translate(373 112) scale(.73 -.63)"/>
  </g>
  <use href="#wpBird" transform="translate(321 19) scale(.64)"/>
  <use href="#wpBird" transform="translate(297 34) scale(.44)"/>
  <use href="#wpBird" transform="translate(437 29) scale(-.54 .54)"/>
  <path fill="#ffe0a1" d="M399 7 398 2 397 7 389 8 397 9 398 15 399 9 407 8ZM284 31 281 34 284 37 287 34ZM270 56 273 52 269 54 265 52 267 57 265 61 270 59 273 61Z"/>
</svg>`;

const bell=`<svg aria-hidden="true" viewBox="0 0 56 60" fill="none" class="wpBell">
 <g stroke="currentColor"><path d="M1 2 28 19 55 2M13 4 28 14 43 4M28 14V33M22 28 28 21 34 28 28 35Z"/><circle cx="28" cy="39" r="3"/></g>
 <path fill="currentColor" d="M28 25 31 28 28 31 25 28ZM26 42 24 59 28 54 32 59 30 42Z"/>
</svg>`;
const scenes={
  aurora:['#0b184b','#4280b9','#72fff1','#d5ffff',
    '<path d="M0 3Q52 37 103 10T162 1M-1 8Q54 48 112 12T161 14" stroke="#82edfe" stroke-opacity=".45" fill="none"/><path d="M7 24 8 20 10 24 14 25 10 26 8 30 7 26 3 25ZM101 6 102 10 106 11 102 12 101 16 100 12 97 11 100 10Z" fill="#d1ffff"/>'],
  sunset:['#b04d48','#fc9962','#fff6ac','#fff4ba',
    '<use href="#wpBird" transform="translate(75 1) scale(.58)"/><use href="#wpBird" transform="translate(60 8) scale(.38)"/>'],
  sakura:['#7c5797','#ea9eae','#ffcee1','#fff2da',
    '<path d="M146 14Q119 5 110 23L88 14 87 11 109 19Q118 0 146 7Z" fill="#683868"/><g fill="#ffddea"><circle cx="99" cy="10" r="6"/><circle cx="94" cy="10" r="4"/><circle cx="104" cy="17" r="5"/><circle cx="115" cy="7" r="6"/><circle cx="126" cy="6" r="6"/><circle cx="135" cy="14" r="7"/><circle cx="107" cy="27" r="2.4"/><circle cx="122" cy="20" r="3.2"/></g>']
};
function landscape(id){
  const [night,sky,rim,sun,scene]=scenes[id];
  return `<svg viewBox="0 0 144 64" preserveAspectRatio="none" class="wpVista" aria-hidden="true">
    <defs><linearGradient id="wp-${id}" x2="0" y2="1">
      <stop stop-color="${night}"/><stop offset=".61" stop-color="${sky}"/><stop offset="1" stop-color="${rim}"/>
    </linearGradient></defs>
    <rect width="144" height="64" fill="url(#wp-${id})"/>
    <circle cx="42" cy="21" r="15" fill="${sun}"/>
    <circle cx="42" cy="21" r="17.6" stroke="${sun}" fill="none" opacity=".66" stroke-width=".5"/>
    ${scene}
    <path d="M0 24 15 8 34 30 43 24 65 33 83 15 88 19 101 15 110 27 144 22V64H0" fill="#102b40" opacity=".44"/>
    <path d="M0 19 25 29 30 36 55 42 71 33 79 35 105 26 122 35 145 18V64H0" fill="#0d253a"/>
    <path d="M0 19 25 29 30 36 55 42 71 33 79 35 105 26 122 35 145 18M20 30 27 37 36 39M117 39H99M42 20H79" stroke="${rim}" fill="none" stroke-width=".65"/>
    <g fill="#071e32" transform="translate(78 7)"><path d="M-9 35V24H-17Q-7 22-6 19V14H-13Q-6 13-4 10V7H-9L-2 3 0 -2 2 3 9 7H4V10Q6 13 13 14H6V19Q7 22 17 24H9V35Z"/></g>
    <path stroke="${sun}" d="M76 16H80M74 24H82M71 33H85M65 31H91" stroke-width="1.2"/>
  </svg>`;
}

function group(cls,label){
  const div=el('div',cls,'',{role:'group','aria-label':label});
  div.addEventListener('keydown',e=>{
    const delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
    if(!delta||e.altKey||e.ctrlKey||e.metaKey)return;
    const items=Array.from(div.querySelectorAll('button'));
    const i=items.indexOf(e.target);
    if(i===-1)return;
    e.preventDefault();
    const next=items[(i+delta+items.length)%items.length];
    next.focus();next.click();
  });
  return div;
}

// Only the preview model and the existing presentation pools receive events.
// No game input is sent. The selection arena must stay at tick zero.
const nightSkies=new Set(['aurora','moon','star']);
function previewFrame(g,dt,angle){
  g.hud.r.firstElementChild?.studio?.();
  const a=g.actors.map.get(g.sim.me.id);
  g.inspectBlend=lensEase(g.inspectBlend,g.inspectHero?1:0,dt);
  if(a){
    presentHero(a.m,angle-a.dir,g.elapsed,g.inspectBlend,dt);
    // Warm fill for the face beneath hats and helmets, without a second light pass.
    const night=nightSkies.has(g.st.world.themeKey);
    a.m.mats.face.emissive.setRGB(night ? .043 : .011,night ? .027 : .007,night ? .018 : .004);
  }
  return g.inspectBlend;
}
function exhibition(g,sheet){
  const drag=el('div','wpTurn','',{role:'slider',tabindex:'0','aria-label':'旋转英雄','aria-valuemin':0,'aria-valuemax':360});
  const reset=btn(icon('spin')+'<span>拖动转身</span>','wpCentre',()=>rotate(0),'恢复英雄朝向');
  const lens=portraitLens(value=>{g.inspectHero=value});
  g.inspectHero=false;g.inspectBlend=0;g.previewFrame=previewFrame;
  const moves=group('wpMoves','演示招式');
  const art=btn('','',()=>show(false)),ult=btn('','',()=>show(true));
  const reel=btn(icon('duel')+'<span>胜负演出</span>','wpFinale',()=>g.previewFinale(true));
  moves.append(art,ult,reel);
  let offset=0,previous=null,last=-Infinity,sequence=0;
  function rotate(angle){
    offset=angle;
    const m=g.sim.me;
    m.yaw=(m.hero==='zhuguang'||m.hero==='leisun'?-.08:m.hero==='zhenyue'?-.39:-.58)+angle;
    drag.setAttribute('aria-valuenow',Math.round(((angle*180/Math.PI)%360+360)%360));
    reset.lastElementChild.textContent=Math.abs(offset)>.01?'朝向复位':'拖动转身';
  }
  drag.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag.setPointerCapture(e.pointerId);
    previous=e.clientX;
  };
  drag.onpointermove=e=>{
    if(previous===null||!drag.hasPointerCapture(e.pointerId))return;
    rotate(offset+(e.clientX-previous)*Math.PI*2/drag.clientWidth);
    previous=e.clientX;
  };
  drag.onlostpointercapture=()=>previous=null;
  drag.onkeydown=e=>{
    if(e.key==='Home'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      rotate(e.key==='Home'?0:offset+Math.PI/8*(e.key==='ArrowRight'?1:-1));
    }
  };
  function show(big){
    if(g.phase!=='select'||g.switching||g.elapsed-last<.86)return;
    last=g.elapsed;
    g.inspectHero=false;lens.sync(false);
    const release=++sequence;
    const u=g.sim.me,{x,y,z,hero,yaw}=u;
    const centred=big?!['yueying','zhuguang'].includes(hero):hero==='lingxiao'||hero==='zhenyue';
    const raised=!big&&['jianchen','zhuguang','leisun'].includes(hero);
    const reach=centred?0:2.4;
    const to={x:x+Math.sin(yaw)*reach,y:y+(raised?1.15:0),z:z+Math.cos(yaw)*reach};
    const cast={type:big?'ult':'arts',u,x,y,z,yaw,to,start:{x,y,z}};
    g.actors.event(cast);
    if(big){
      const beats=ultimates[hero].hits;
      let wave=0;
      // Reproduce the exact volley rhythm in display time. A hero switch or
      // entering combat invalidates the remaining beats immediately.
      function playWave(){
        if(release!==sequence||g.phase!=='select'||!sheet.isConnected)return;
        while(wave<beats.length&&g.elapsed-last>=beats[wave][0]){
          const end=wave===beats.length-1;
          const e={type:'pulse',u,...to,yaw,hits:0,last:end,wave};
          g.actors.event(e);volleyContact(g.st.vfx,e,true);
          const kind=weapons[hero],{level,...fx}=pulse(kind,wave,end);
          g.app.audio.play(kind+(end?'-end':'-wave'),level*.61,fx);
          wave++;
        }
        if(wave<beats.length)requestAnimationFrame(playWave);
      }
      requestAnimationFrame(playWave);
    }
    g.app.audio.play(skillCue(hero,big),.57,{priority:4});
    g.app.audio.play(voiceKey(hero,big?'ult':'skill'),.73,{bus:'hero',priority:4});
    const id=big?ult:art;
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      id.lastElementChild.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:930});
    }
  }
  add(sheet,drag,reset,moves,lens);
  return ()=>{
    const theme={jianchen:'#66e4ff',lingxiao:'#ffce7f',yueying:'#d4a0ff',zhuguang:'#ff9271',zhenyue:'#ffb257',leisun:'#aca4ff'};
    sequence++;last=-Infinity;
    sheet.style.setProperty('--signature',theme[g.hero]);
    rotate(0);
    art.innerHTML=icon(g.hero)+'<span>演示绝技</span><i></i>';
    ult.innerHTML=icon('aurora')+'<span>演示大招</span><i></i>';
    art.setAttribute('aria-label','演示'+arts[g.hero].name);
    ult.setAttribute('aria-label','演示'+ultimates[g.hero].name);
  };
}

export function selectScreen(hud){
  const g=hud.g;
  const sheet=el('div','wSelect wPick');
  sheet.studio=heroStudio(sheet,g.st,g.pilot.abort.signal,()=>styles[g.hero][0],true);
  const showHero=exhibition(g,sheet);
  const back=btn(icon('back')+'返回大厅','wBack',()=>g.app.leaveWild());
  const mark=el('div','wpName','',{'aria-hidden':'true'});
  const sky=group('wpSky','场景光景');
  const side=el('div','wSide');
  const head=el('header','',crest+'<small>苍澜神域<i></i>3D</small><h1>云<span>巅</span>逐鹿</h1>');
  const modes=group('wpModes','玩法');
  const desc=el('p','wpDesc');
  const avatars=group('wpHeroes','选择英雄');
  const bio=el('div','wpKit','',{'aria-live':'polite'});
  const levels=group('wpLevels','选择难度');
  const levelLabel=el('span');
  levels.append(levelLabel);
  const start=btn('<span></span>','cta',()=>g.start());
  const guide=el('div','wpGuide',g.pilot.touch?'左侧移动　右侧转向　长按斩连击':
    '<kbd>WASD</kbd>移动<kbd>左键</kbd>连斩<kbd>O</kbd>自动接管<kbd>P</kbd>设置');
  let hero,follow=false;

  function skillRow(){
    const skill=arts[g.hero],link=links[g.hero];
    const row=bio.querySelector('.wpArt');
    row.setAttribute('aria-pressed',String(follow));
    // This same button stays mounted, retaining focus during comparison.
    row.innerHTML=`<i>${icon(g.hero)}</i><b>${follow?link.name:skill.name}</b>
      <span>${follow?link.detail:skill.detail}</span>
      <small>${follow?'看起手':'命中再按'}<i></i></small>`;
    row.title=`命中后 ${linkWindow} 秒内再按，消耗 ${linkCost} 体力 · 点击查看${follow?'起手':'连招'}`;
    row.setAttribute('aria-label',follow?`${link.name} · ${link.detail}，查看起手`:
      `${skill.name} · ${skill.detail}，查看二段连招`);
    row.querySelector('b').insertAdjacentHTML('beforeend',g.pilot.touch?'':`<kbd>${follow?'X × 2':'X'}</kbd>`);
  }
  function refresh(){
    for(const b of sheet.querySelectorAll('[data-choice]')){
      b.setAttribute('aria-pressed',String(b.dataset.choice===String(g[b.dataset.key])));
    }
    const changed=hero!==g.hero;
    const [name,weapon,perk]=styles[g.hero],ult=ultimates[g.hero];
    levelLabel.textContent=g.free?'试炼难度':'对手难度';
    sheet.classList.toggle('wpRoam',g.free);
    desc.innerHTML=g.free?'<b>开放探索</b> 寻三印，猎灵兽，唤醒赤金翼龙':
      `<b>${fieldSize} 人混战</b> 争夺宝匣，躲开风暴，活到最后`;
    start.firstChild.textContent=g.free?'开始探索':'进入 '+fieldSize+' 人战场';
    if(changed){
      hero=g.hero;follow=false;showHero();
      mark.innerHTML=`${icon(g.hero)}<strong>${name}</strong><span>${weapon}</span>${bell}`;
      const trait=el('div','wpTrait',`<i>${icon('trait')}</i><b>${weapon}天赋</b><span>${perk}</span>
        <em title="初始生命">${icon('heart')}<span></span></em>`);
      const row=btn('','wpArt',()=>{follow=!follow;skillRow()});
      const ultimate=el('div','wpUlt',`<i>${icon('aurora')}</i><b>${ult.name}${g.pilot.touch?'':'<kbd>R</kbd>'}</b>
        <span>${ult.detail}</span>`);
      bio.replaceChildren(trait,row,ultimate);
      skillRow();
    }
    const life=playerMaxHp(g.hero,g.difficulty);
    const meter=bio.querySelector('em');
    meter.setAttribute('aria-label','初始生命 '+life);
    meter.lastElementChild.textContent=life;
  }
  function choice(parent,key,value,label,accessible){
    const item=btn(label,'',()=>{
      if(g[key]===value||g.phase!=='select')return;
      g[key]=value;
      if(key==='hero'){g.st.vfx.clear();g.setup(true)}
      refresh();
    });
    item.dataset.choice=value;
    item.dataset.key=key;
    if(accessible)item.setAttribute('aria-label',accessible);
    parent.append(item);
  }
  choice(modes,'free',true,icon('land')+'自由探索');
  choice(modes,'free',false,icon('duel')+'逐鹿生存');
  for(const [id,[name,weapon]] of Object.entries(styles)){
    const card=`<i><img src="${portrait(id)}" alt="" draggable="false"></i><em>${icon(id)}</em><span>${name}</span>`;
    choice(avatars,'hero',id,card,name+' · '+weapon);
  }
  for(const [key,label] of [['novice','新手'],['normal','普通'],['hard','困难']]){
    choice(levels,'difficulty',key,label);
  }

  function markSky(){
    for(const b of sky.children)b.setAttribute('aria-pressed',String(g.st.world.themeKey===b.dataset.sky));
  }
  for(const id of ['aurora','sunset','sakura']){
    const b=btn(landscape(id)+`<span>${THEMES[id].name}</span>`,'',async()=>{
      if(g.switching||g.phase!=='select'||id===g.st.world.themeKey)return;
      start.disabled=true;
      sky.setAttribute('aria-busy','true');
      try{await g.changeSky(id)}
      finally{markSky();sky.removeAttribute('aria-busy');start.disabled=false}
    });
    b.dataset.sky=id;sky.append(b);
  }
  markSky();
  add(side,head,modes,desc,avatars,bio,levels,start,guide);
  add(sheet,back,mark,sky,side);
  hud.r.replaceChildren(sheet);
  refresh();
}
