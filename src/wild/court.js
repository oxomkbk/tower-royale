import {el,btn,add} from '../ui/dom.js';
import {portrait} from '../ui/portrait.js';
import {styles} from './arena.js';
import './court.css';

// One set of fine line icons for the pause rail and the match report.
const glyphs={
  peaks:'M2 21 12 6l10 15H2ZM8 12l4 3 4-3M17 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M2 12l4-5 2 3M6 17l2-2',
  eye:'M1.5 12Q12-2 22.5 12 12 26 1.5 12ZM12 8a4 4 0 1 0 .1 0M12 2v2m0 16v2',
  sound:'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  image:'M3 5h18v14H3zM3 16l5-5 5 5m-2-2 5-5 5 6M8 8h.1',
  cuts:'M3 2 7 3l12 13-3 3L3 6 3 2Zm10 17 6-6m-1 5 4 4M14 8l4-5 4-1-1 4-5 5M9 15l-3 3m-2-5 7 7M2 22l4-4',
  box:'M3 10h18v10H3zM3 10l2-5h14l2 5M10 10v4h4v-4M7 14v6m10-6v6',
  force:'M5 5h4V2m3 20a9 9 0 1 0-8-13M2 12h3m14 0h3M12 2v3m0 14v3m0-15 4 5-4 5-4-5 4-5z',
  time:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2',
  replay:'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  return:'M21 11H4l7-7M4 11l7 7M21 15v4',
  hero:'M12 3a4 4 0 1 0 .01 0M3 21c0-10 18-10 18 0H3ZM19 5h3m-1.5-1.5v3',
  go:'m6 4 12 8-12 8z',
  rank:'M3 7l5 3 4-7 4 7 5-3-2 10H5L3 7Zm3 13h12M12 10l2 3-2 2-2-2z',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  guard:'M12 2 3 6v6q2 7 9 10 7-3 9-10V6zM12 6l4 5-4 6-4-6z',
  step:'M3 19 13 5l-1 5h8l-9 10 2-5H8ZM4 8h3M2 12h3',
  book:'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15M6 8h3M6 12h3M15 8h3M15 12h3',
  up:'M4 15l8-7 8 7',
  next:'M9 5l7 7-7 7',
  close:'M5 5l14 14M5 19 19 5'
};
export const sigil=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name]}"/></svg>`;
export const level=s=>({novice:'新手',normal:'普通',hard:'困难'})[s.difficulty]||'普通';
export const mode=s=>s.free?'自由探索':'逐鹿生存';
export const painting=name=>new URL((import.meta.env?.BASE_URL||'./')+'assets/gallery/'+name+'.png',document.baseURI).href;
const primed=new Map();
export function courtArt(name){
  if(!primed.has(name)){
    const img=new Image();
    img.fetchPriority='low';img.decoding='async';img.src=painting(name);
    primed.set(name,img);
  }
  return primed.get(name);
}
export function primeCourt(){
  for(const name of ['night-court','ascent-court','descent-court'])courtArt(name);
}
export function likeness(hero){
  const [name,weapon]=styles[hero];
  return `<span class="wcFace"><img alt="" draggable="false" src="${portrait(hero)}"></span>
    <span class="wcIdentity"><b>${name}</b><small>${weapon}</small></span>`;
}
export function commands(g,main,act){
  const command=(key,label,cls,fn)=>btn(sigil(key)+'<span>'+label+'</span>',cls,fn);
  return add(el('footer','wcFoot'),
    command('return','返回大厅','wcMinor',()=>g.app.leaveWild()),
    command('hero','重新选角','wcQuiet',()=>g.select()),
    command(main==='继续战斗'?'go':'replay',main,'wcGold',act));
}
export function navigate(group,buttons){
  group.addEventListener('keydown',e=>{
    const i=buttons.indexOf(document.activeElement);
    if(i<0)return;
    const delta={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1,Home:-i,End:buttons.length-1-i}[e.key];
    if(delta===undefined)return;
    e.preventDefault();
    const next=buttons[(i+buttons.length+delta)%buttons.length];
    next.click();next.focus({preventScroll:true});
  });
}
