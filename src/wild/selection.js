import {el,btn,add} from '../ui/dom.js';
import {portrait} from '../ui/portrait.js';
import {THEMES} from '../render/world.js';
import {styles,playerMaxHp} from './arena.js';
import {arts} from './arts.js';
import {ultimates} from './ultimates.js';
import './selection.css';

const paths={
  back:'M26 16H5L16 6M5 16L16 26M26 13L29 16 26 19',
  land:'M2 26L13 9 21 21M16 26L24 14 31 26H2M9 15L12 17 15 14 18 17M23 4A4 4 0 1 0 23 12A4 4 0 1 0 23 4Z',
  duel:'M8 5L3 3 5 8 21 23 24 20ZM18 26L27 17M23 22L29 28M13 19L9 23 6 20 10 16M19 9L23 5 29 3 27 9 22 13M4 17L13 26M8 22L3 28',
  aurora:'M24 23A12 12 0 0 1 10 4A12 12 0 1 0 24 23ZM22 3L24 10 30 12 24 14 22 20 20 14 14 12 20 10Z',
  sunset:'M8 19A8 8 0 1 1 24 19M2 19H30M6 24H26M12 28H20M16 2V5M4 8L7 10M28 8L25 10',
  sakura:'M16 12Q9 5 16 2Q23 5 16 12ZM19 15Q23 6 30 11Q30 18 19 15ZM18 19Q29 19 25 28Q17 28 18 19ZM14 19Q15 28 7 28Q3 19 14 19ZM13 15Q2 18 2 11Q9 6 13 15ZM16 15V17',
  trait:'M16 2L20 12 29 16 20 20 16 30 12 20 3 16 12 12ZM5 5L8 8M24 24L27 27M27 5L24 8M8 24L5 27',
  heart:'M16 28Q3 18 3 11A7 7 0 0 1 16 7A7 7 0 0 1 29 11Q29 18 16 28ZM6 16H12L15 11 18 20 21 16H26',
  jianchen:'M16 2L19 9 16 25 13 9ZM4 7L9 10 11 21 4 13ZM28 7L23 10 21 21 28 13ZM9 24L16 29 23 24',
  yueying:'M23 4Q7 7 5 25L11 20Q11 10 23 4ZM9 28Q25 25 27 7L21 12Q21 22 9 28ZM14 16L16 12 18 16 16 20Z',
  lingxiao:'M2 27H30L20 11 16 17 11 9ZM9 13L12 17 14 15M20 3V8M25 5L23 9M27 13L30 11',
  zhuguang:'M3 29L28 4 26 10M28 4L22 6M7 3Q28 5 29 25L9 23ZM14 23L7 25 9 18',
};
const icon=id=>`<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[id]}"/></svg>`;

// A fine foil cloud border and layered mountain silhouettes sit behind the
// title only. The character and the live sky stay completely unobstructed.
const crest=`<svg class="wpCrest" aria-hidden="true" viewBox="0 0 500 154" preserveAspectRatio="none" fill="none">
  <path fill="currentColor" opacity=".065" d="M0 129 36 103 52 110 77 83 95 94 126 59 158 95 167 85 212 121 233 107 272 121 301 100 322 112 368 65 379 81 392 78 414 105 447 87 489 123 500 129Z"/>
  <path stroke="currentColor" opacity=".22" d="M8 124 51 81 62 88 81 62 124 110M22 110 51 93 56 101 80 65M374 98 407 61 418 74 427 67 472 115M411 70 423 85 430 80 451 103"/>
  <g stroke="currentColor" stroke-width=".9" opacity=".57">
    <path d="M77 30H167L157 26M333 30H423M343 26L333 30"/>
    <path id="wpCloudL" d="M5 128H107M12 123H43C55 123 54 110 46 110C38 110 39 118 44 118H82M59 115A9 9 0 1 1 75 108A5 5 0 1 1 82 115M18 128C27 137 32 137 41 128M52 132H127"/>
    <use href="#wpCloudL" transform="translate(500) scale(-1 1)"/>
  </g>
  <g fill="currentColor"><path d="M70 27L82 30 70 33 63 30ZM430 27L418 30 430 33 437 30Z"/><path d="M48 45L50 52 55 54 50 56 48 63 46 56 41 54 46 52ZM461 76L463 81 467 83 463 85 461 90 459 85 455 83 459 81Z"/></g>
</svg>`;

function group(cls,label){
  return el('div',cls,'',{role:'group','aria-label':label});
}

export function selectScreen(hud){
  const g=hud.g;
  const sheet=el('div','wSelect wPick');
  const back=btn(icon('back')+'返回大厅','wBack',()=>g.app.leaveWild());
  const mark=el('div','wpName','',{'aria-hidden':'true'});
  const sky=group('wpSky','场景光景');
  const side=el('div','wSide');
  const head=el('header','',crest+'<small>苍澜神域　·　3D</small><h1>云巅逐鹿</h1>');
  const modes=group('wpModes','玩法');
  const desc=el('p','wpDesc');
  const avatars=group('wpHeroes','选择英雄');
  const bio=el('div','wpKit','',{'aria-live':'polite'});
  const levels=group('wpLevels','选择难度');
  const levelLabel=el('span');
  levels.append(levelLabel);
  const start=btn('<span></span>','cta',()=>g.start());
  const guide=el('div','wpGuide',g.pilot.touch?'左侧移动　右侧转向　长按斩连击':'WASD 移动　左键连斩　O 自动 / 接管　P 设置');

  function refresh(){
    for(const b of sheet.querySelectorAll('[data-choice]')){
      b.setAttribute('aria-pressed',String(b.dataset.choice===String(g[b.dataset.key])));
    }
    const [name,weapon,perk]=styles[g.hero],skill=arts[g.hero],ult=ultimates[g.hero];
    mark.innerHTML=`<strong>${name}</strong><span>${weapon}</span>`;
    levelLabel.textContent=g.free?'试炼难度':'对手难度';
    desc.textContent=g.free?'逐风穿云，狩猎灵兽，集齐三印唤醒赤金翼龙。':'与 11 名 AI 争夺宝匣，避开风暴，活到最后。';
    start.firstChild.textContent=g.free?'开始探索':'进入战场';
    const life=playerMaxHp(g.hero,g.difficulty);
    bio.innerHTML=`<div>${icon('trait')}<b>${weapon}天赋</b><span>${perk}<em title="初始生命" aria-label="初始生命 ${life}">${icon('heart')}${life}</em></span></div>
      <div>${icon(g.hero)}<b>${skill.name}${g.pilot.touch?'':'<kbd>X</kbd>'}</b><span>${skill.detail}</span></div>
      <div>${icon('aurora')}<b>${ult.name}${g.pilot.touch?'':'<kbd>R</kbd>'}</b><span>${ult.detail}</span></div>`;
  }
  function choice(parent,key,value,label,accessible){
    const item=btn(label,'',()=>{
      if(g[key]===value||g.phase!=='select')return;
      g[key]=value;
      if(key==='hero')g.setup(true);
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
    const card=`<i><img src="${portrait(id)}" alt="" draggable="false"></i><span>${name}</span>`;
    choice(avatars,'hero',id,card,name+' · '+weapon);
  }
  for(const [key,label] of [['novice','新手'],['normal','普通'],['hard','困难']]){
    choice(levels,'difficulty',key,label);
  }

  function markSky(){
    for(const b of sky.children)b.setAttribute('aria-pressed',String(g.st.world.themeKey===b.dataset.sky));
  }
  for(const id of ['aurora','sunset','sakura']){
    const b=btn(icon(id)+THEMES[id].name,'',async()=>{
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
