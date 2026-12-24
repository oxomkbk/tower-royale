import {el,add,btn} from './dom.js';
import {THEMES} from '../render/world.js';
import {settings} from '../game/settings.js';
import {sign} from './court-menu.js';

export const skyPhoto=id=>(import.meta.env?.BASE_URL||'./')+'assets/gallery/sky/'+id+'.webp';

// Browsing is intentionally independent of the renderer. A new theme is
// committed through the same picker only when the player chooses to apply it.
function bindAlbum(panel,host,view){
  const ids=Object.keys(THEMES);
  const loop=delta=>ids[(ids.indexOf(current)+delta+ids.length)%ids.length];
  let current;
  const trigger=btn('<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 10V4H9M15 4H21V10M21 14V20H15M9 20H3V14"/></svg>','csEnlarge',open,'放大预览峡谷光景');
  host.append(trigger);
  function open(){
    const album=el('div','csAlbum','',{role:'dialog','aria-modal':'true','aria-label':'峡谷光景'});
    const photo=el('img','','',{alt:'',draggable:'false'});
    const origin=ids.includes(view.dataset.sky)?view.dataset.sky:ids[0];
    const old=el('img','csOriginal','',{src:skyPhoto(origin),alt:'',draggable:'false'});
    old.style.filter=`brightness(${settings.exposure})`;
    const slider=el('input','csSplit','',{type:'range',min:0,max:100,value:50,'aria-label':'拖动比较光景'});
    const handle=el('div','csDivide',sign('left')+sign('right'),{'aria-hidden':'true'});
    const tag=el('span','csOldTag',THEMES[origin].name);
    const compare=btn('对比原景','csCompare',()=>{
      setSplit(compare.getAttribute('aria-pressed')!=='true');
      if(!slider.hidden)slider.focus({preventScroll:true,focusVisible:false});
    });
    const frame=add(el('div','csWindow'),photo,old,slider,handle,tag,compare);
    function setSplit(on){
      compare.setAttribute('aria-pressed',String(on));
      compare.textContent=on?'关闭对比':'对比原景';
      for(const item of [slider,handle,old,tag])item.hidden=!on;
      slider.value=50;
      slider.oninput();
    }
    slider.oninput=()=>{
      frame.style.setProperty('--split',slider.value+'%');
      tag.style.opacity=slider.value<23?0:1;
      slider.setAttribute('aria-valuetext',THEMES[origin].name+' '+slider.value+'%');
    };
    setSplit(false);
    const label=el('strong','','',{'aria-live':'polite'});
    const exit=btn('返回设置','csAlbumBack',close);
    const previous=btn(sign('left'),'csAlbumTurn',()=>show(loop(-1)),'上一处光景');
    const next=btn(sign('right'),'csAlbumTurn',()=>show(loop(1)),'下一处光景');
    const apply=btn('','csAlbumApply',()=>{
      close();
      panel.w.querySelector('.skyPicker').children[ids.indexOf(current)+1].click();
    });
    const thumbs=ids.map(id=>{
      const b=btn(THEMES[id].name,'',()=>show(id));
      b.style.backgroundImage=`linear-gradient(0deg,#031625db,#09142511),url("${skyPhoto(id)}")`;
      return b;
    });
    function show(id){
      if(!ids.includes(id))id=ids[0];
      current=id;
      photo.src=skyPhoto(id);
      photo.style.filter=`brightness(${settings.exposure})`;
      label.textContent=THEMES[id].name;
      compare.hidden=id===origin;
      if(compare.hidden)setSplit(false);
      apply.disabled=id===settings.theme;
      apply.textContent=apply.disabled?'当前光景':'选用此景';
      thumbs.forEach((b,i)=>b.setAttribute('aria-pressed',id===ids[i]));
    }
    function close(){
      album.remove();panel.w.inert=false;panel.album=null;
      trigger.focus({preventScroll:true});
    }
    panel.album={close,root:album,key(e){
      if(e.key==='Escape'){e.preventDefault();close()}
      if(e.target!==slider&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();show(loop(e.key==='ArrowLeft'?-1:1));
        if(thumbs.includes(document.activeElement))thumbs[ids.indexOf(current)].focus();
      }
    }};
    panel.w.inert=true;
    add(album,frame,add(el('div','csAlbumBar'),exit,previous,label,next,apply),add(el('div','csAlbumStrip'),thumbs));
    panel.root.append(album);show(view.dataset.sky||settings.theme);
    exit.focus({preventScroll:true,focusVisible:false});
  }
}

// The lobby uses real renders of the same fixed camera in the eight sky states.
// Keep the cold map shader compilation off the settings path. In a match the
// map is already warm, so capture the player's current view on each change.
export function mapWindow(panel){
  const st=panel.app.stage,live=!!panel.app.match;
  const view=live?el('canvas','','',{width:768,height:432}):el('img','','',{alt:'',draggable:'false'});
  const label=el('strong');
  const resolution=el('small');
  const host=add(el('figure','csScene'),view,add(el('figcaption'),label,resolution));
  if(!live&&panel.key==='game')bindAlbum(panel,host,view);
  let task,painted=-Infinity;
  const redraw=()=>{if(!task)task=requestAnimationFrame(paint)};
  function paint(now){
    task=0;
    if(!panel.open||!host.isConnected||!st?.pipe||st.lost||!host.offsetWidth)return;
    const {world,canvas:src,pipe,cam}=st;
    const id=live||!Object.hasOwn(THEMES,settings.theme)?world.themeKey:settings.theme;
    label.textContent=THEMES[id]?.name||'峡谷实景';
    if(!live){
      if(view.dataset.sky!==id){
        view.src=skyPhoto(id);
        view.dataset.sky=id;
      }
      view.style.filter=`brightness(${settings.exposure})`;
      resolution.textContent=panel.key==='gfx'?src.width+' × '+src.height:'实景参考';
      return;
    }
    if(now-painted<115){redraw();return}
    painted=now;
    world.visibility.before(cam,world.sunDir,world.sun.castShadow);
    try{
      pipe.render(st.scene,cam);
      const w=Math.min(src.width,src.width*16/9/cam.aspect);
      const h=Math.min(src.height,src.height*cam.aspect*9/16);
      view.getContext('2d').drawImage(src,(src.width-w)/2,(src.height-h)/2,w,h,0,0,view.width,view.height);
      resolution.textContent=src.width+' × '+src.height;
    }finally{world.visibility.after()}
  }
  redraw();
  return {host,redraw};
}
