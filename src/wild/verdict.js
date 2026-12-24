import {el,add,mmss} from '../ui/dom.js';
import {settings} from '../game/settings.js';
import {sigil,mode,level,painting,likeness,commands} from './court.js';
import {styles} from './arena.js';
import {portrait} from '../ui/portrait.js';
import './verdict.css';

const quiet=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const retryPoint=s=>s.boss&&!s.boss.dead?s.checkpoint:null;

function inscription(s){
  if(s.over.field)return ['落败','野外落败','归营'];
  if(s.free)return retryPoint(s)?['落败','再战烬霄','试炼']:['收招','胜负已分','论剑'];
  return s.over.win?['胜利','逐鹿之王','魁首']:['落败',`第 ${s.over.rank} 名`,'逐鹿'];
}

// The two halves open from the sword at the center of the crest.
const flourish=`<path d="M62 156 Q124 212 220 170 Q154 219 147 291 Q118 218 62 156
  M128 218 Q36 187 0 104 Q56 164 136 187 M82 154 Q46 116 49 66 Q68 134 173 166
  M101 141 Q82 103 113 41 Q88 124 191 157 M178 152 Q130 112 179 44 Q139 135 257 129 Q216 149 178 152
  M165 96 Q198 89 233 36 Q211 95 175 105 M201 88 Q248 91 287 56 Q246 98 191 97
  M200 111 Q262 126 306 83 Q268 135 200 111 M176 207 L275 169 195 211 156 271Z"/>
  <path fill="none" stroke="currentColor" stroke-width="1.4" d="M196 230 Q88 382 34 485 M45 454 Q144 289 286 275 M128 337 60 398"/>
  <path d="M38 398 46 430 75 412 44 459 13 472 33 451Z M6 490 23 465 20 490 26 509Z"/>
  <path d="M74 244Q91 282 119 298 89 286 65 302 87 278 74 244Z"/>`;
const crest=`<svg class="wvCrest" viewBox="-540 0 1080 540" aria-hidden="true">
  <defs><linearGradient id="wcMetal" x2="0" y2="1"><stop stop-color="#fffbe5"/><stop offset=".42" stop-color="currentColor"/><stop offset=".76" stop-color="#ffefd0"/><stop offset="1" stop-color="currentColor"/></linearGradient></defs>
  <g fill="none" stroke="currentColor">
    <circle cx="0" cy="270" r="260" opacity=".36"/><circle cx="0" cy="270" r="253" stroke-dasharray="1 14" stroke-width="4"/>
    <circle cx="0" cy="270" r="226" opacity=".45"/><path d="M0 30 240 270 0 510-240 270Z" opacity=".5"/>
  </g>
  <g fill="url(#wcMetal)">
    <g transform="translate(-490 6)">${flourish}</g><g transform="translate(490 6) scale(-1 1)">${flourish}</g>
    <path d="M0 0 13 61 0 114-13 61Z M0 540 9 502 0 447-9 502Z
      M-25 58 Q-57 90-126 76 Q-43 111-25 58 M25 58 Q57 90 126 76 Q43 111 25 58
      M-13 495 Q-51 492-103 450 L-22 476 M13 495 Q51 492 103 450 L22 476"/>
  </g>
</svg>`;

export function ceremony(g){
  const skip=quiet(),won=g.sim.over.win;
  const stage=el('div','wcSheet wVerdict'+(won?'':' wSilver'),`
    <div class="wvMedallion">${crest}<h2 class="wcGilt">${inscription(g.sim)[0]}</h2>
    ${settings.flash?'<i></i>':''}</div>
    <button type="button">查看战报 ${sigil('next')}</button>`);
  stage.onclick=()=>g.reveal();
  g.root.append(stage);
  return skip?0:performance.now()+1580;
}

export function entrance(g){
  const {call,won}=g.curtain;
  const [hero,weapon]=styles[call.hero];
  const preview=g.phase==='showcase';
  const scene=el('section','wcSheet wEntrance'+(won?'':' wSilver'),`
    <div class="wcReveal">
      <div>${sigil(won?'rank':'cuts')}云巅逐鹿<i></i>${weapon}</div>
      <h2 class="wcGilt">${hero}</h2>
      <strong>${preview?(won?'胜利演出':'落败演出'):inscription(g.sim)[1]}</strong>
      <p>${call.lines.map(({at,text},i)=>`<span style="--call:${at}s;--hold:${(call.lines[i+1]?.at??g.curtain.duration)-at}s">「 ${text} 」</span>`).join('')}</p>
    </div>
    ${preview?`<nav class="weCast" aria-label="切换演出英雄">
      ${Object.entries(styles).map(([id,[name]])=>`<button type="button" data-role="${id}"
        aria-label="预览${name}" title="${name}" aria-pressed="${id===call.hero}">
        <img alt="" draggable="false" src="${portrait(id)}"></button>`).join('')}
    </nav>
    <nav class="weTake" style="--duration:${g.curtain.duration}s" aria-label="胜负演出">
      <button type="button" aria-pressed="${won}">${sigil('rank')}胜利</button>
      <button type="button" aria-pressed="${!won}">${sigil('cuts')}落败</button>
      <button type="button">${sigil('replay')}重播</button>
      <button type="button">返回选角 ${sigil('next')}</button>
    </nav>`:`<button type="button">查看战报 ${sigil('next')}</button>`}`);
  g.root.replaceChildren(scene);
  if(preview){
    scene.classList.add('wePreview');
    const cast=scene.querySelector('.weCast');
    cast.onclick=e=>{
      const target=e.target.closest('button[data-role]');
      if(!target||target.dataset.role===call.hero)return;
      g.previewFinale(won,target.dataset.role);
      g.root.querySelector('.weCast button[aria-pressed=true]')?.focus({preventScroll:true});
    };
    const [win,loss,replay,back]=scene.querySelectorAll('.weTake button');
    win.onclick=()=>g.previewFinale(true);
    loss.onclick=()=>g.previewFinale(false);
    replay.onclick=()=>g.previewFinale(won);
    back.onclick=()=>g.leaveFinale();
    (won?win:loss).focus({preventScroll:true});
  }else scene.onclick=()=>g.reveal();
}

function applause(page,g){
  const stage=g.curtain;
  page.classList.add('weLive');
  const replay=el('button','weReplay',sigil('replay')+'重温出场',{type:'button'});
  replay.onclick=()=>g.replayCurtain();
  const turn=el('div','weTurn','',{role:'slider','aria-label':'左右旋转英雄','aria-valuemin':'-180',
    'aria-valuemax':'180','aria-valuenow':'0',tabindex:'0'});
  const spin=value=>{
    const degree=Math.max(-180,Math.min(180,value));
    stage.spin=degree*Math.PI/180;
    turn.setAttribute('aria-valuenow',String(Math.round(degree)));
  };
  let grab=null;
  turn.onpointerdown=e=>{
    if(!e.isPrimary)return;
    turn.setPointerCapture(e.pointerId);
    grab={id:e.pointerId,x:e.clientX,from:stage.spin*180/Math.PI};
  };
  turn.onpointermove=e=>{
    if(grab?.id===e.pointerId)spin(grab.from+(e.clientX-grab.x)*300/turn.clientWidth);
  };
  turn.onlostpointercapture=()=>{grab=null};
  turn.ondblclick=()=>spin(0);
  turn.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    spin(e.key==='Home'?0:e.key==='End'?180:stage.spin*180/Math.PI+(e.key==='ArrowLeft'?-15:15));
  };
  if(!stage.calm)page.append(replay);
  page.append(turn);
}
function drift(){
  return Array.from({length:16},(_,i)=>`<i style="left:${(i*37+11)%99}%;top:${(i*53+7)%98}%;animation-delay:-${(i*.73).toFixed(2)}s"></i>`).join('');
}

function tally(parent,values){
  if(quiet())return;
  const numbers=parent.querySelectorAll('.wRecord strong'),start=performance.now()+365;
  const tick=now=>{
    if(!parent.isConnected)return;
    const t=Math.min(1,Math.max(0,(now-start)/630)),progress=1-(1-t)**3;
    numbers.forEach((node,i)=>{
      const text=Math.round(values[i][2]*progress).toLocaleString('zh-CN');
      if(node.textContent!==text)node.textContent=text;
    });
    if(t<1)requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function report(g,stats){
  const s=g.sim,m=s.me,won=s.over.win,retry=retryPoint(s),field=s.over.field;
  const [,title,seal]=inscription(s);
  const rank=s.free?(field?'遭遇'+field:retry?'烬霄未伏':'自由切磋'):
    won?`第 1 名　 /　${s.entrants} 人`:`本局 ${s.entrants} 人`;
  const data=[['cuts','击败',m.kills],['force','造成伤害',Math.round(m.damage)],['box','搜集物资',m.looted]];
  const feats=[['bolt','最高连击',stats.best],['guard','振刀',stats.parry],['step','极限闪避',stats.perfect]];
  const page=el('div','wcSheet wPauseMenu wEnd'+(won?'':' wSilver'),`
    <div class="weArt" aria-hidden="true"></div><div class="weAir" aria-hidden="true">${drift()}</div>`,
    {role:'dialog','aria-label':'对局战报'});
  if(g.curtain?.ready)applause(page,g);
  else page.style.setProperty('--art',`url("${painting(won?'cloud-stag':'moon-jian')}")`);
  const card=el('article','weContent',`
    <header>${sigil('peaks')}<b>云巅逐鹿</b><i></i>战报</header>
    <div class="weTitle"><h2 class="wcGilt">${title}</h2><span>${seal}</span></div>
    <div class="weLine">${sigil(s.free?'cuts':'rank')}<strong>${rank}</strong><i></i>${sigil('time')} ${mmss(s.time)}</div>
    <div class="weHero">${likeness(s.me.hero)}<span>${mode(s)}　·　${level(s)}</span></div>
    <div class="wRecord">${data.map(([icon,label,v])=>`<div><span>${sigil(icon)}${label}</span><strong>${v.toLocaleString('zh-CN')}</strong></div>`).join('')}</div>
    <div class="weFeats">${feats.map(([icon,label,v])=>`<span>${sigil(icon)}${label} <b>${v}</b></span>`).join('')}</div>`);
  card.append(commands(g,field?'返回营地':retry?'再战烬霄':'再来一局',()=>field?g.recover():g.start(retry)));
  tally(card,data);
  return add(page,card);
}
