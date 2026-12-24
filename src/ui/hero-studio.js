import {btn,el} from './dom.js';
import './hero-studio.css';

function glyph(path){
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
const expand=glyph('M9 3H3V9M15 3H21V9M3 15V21H9M21 15V21H15M3 12Q12 3 21 12Q12 21 3 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12');
const back=glyph('M10 5 3 12 10 19M3 12H21');
const camera=glyph('M3 7H7L9 4H15L17 7H21Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18V9Q2 7 3 7ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13');

// Only attach the Escape listener and observe panel removal while framing a shot.
// The shared camera must return to its regular projection even on a mode change.
export function heroStudio(root,stage,signal,name,wild=false){
  const dock=el('div','hsTools pe');
  const toggle=btn(expand,'hsClear',()=>set(!active),'净屏赏析');
  const save=btn(camera,'hsSave',()=>{pending=true;save.disabled=true},'保存无界面原图');
  const note=el('span','hsStatus','',{role:'status'});
  dock.append(toggle,save,note);
  root.append(dock);
  let active=false,pending=false,timer,priorView,entered;
  const watcher=new MutationObserver(()=>{if(!root.isConnected)set(false)});
  const leave=()=>set(false);
  function escape(e){
    if(e.code!=='Escape')return;
    e.preventDefault();e.stopImmediatePropagation();leave();
  }
  function tip(msg){
    clearTimeout(timer);note.textContent=msg;
    timer=setTimeout(()=>note.textContent='',2000);
  }
  function set(on){
    if(on===active)return;
    active=on;
    root.classList.toggle('hsFraming',on);
    toggle.innerHTML=on?back:expand;
    toggle.title=on?'返回选角':'净屏赏析';
    toggle.setAttribute('aria-label',toggle.title);
    if(on){
      if(wild){
        priorView=stage.cam.view;
        entered=matchMedia('(prefers-reduced-motion: reduce)').matches?-Infinity:performance.now();
      }
      watcher.observe(root.parentElement,{childList:true});
      window.addEventListener('keydown',escape,true);
      signal.addEventListener('abort',leave,{once:true});
      tip('拖动转身');
    }else{
      if(wild){
        stage.cam.view=priorView;
        stage.cam.updateProjectionMatrix();
      }
      pending=false;save.disabled=false;
      clearTimeout(timer);note.textContent='';
      watcher.disconnect();
      window.removeEventListener('keydown',escape,true);
      signal.removeEventListener('abort',leave);
    }
  }
  function capture(){
    if(!active||!root.isConnected)return;
    const file=name();
    const done=blob=>{
      save.disabled=false;
      if(!blob){tip('保存失败');return}
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download=`苍澜神域-${file}-${Date.now()}.png`;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);
      if(active)tip('已导出原图');
    };
    try{stage.canvas.toBlob(done,'image/png')}catch{done(null)}
  }
  return ()=>{
    if(!active)return;
    if(wild){
      const c=stage.cam;
      // Match the horizontal displacement in the selection camera. No viewport
      // resize, extra draw, or permanent change to the combat camera.
      const t=Math.min(1,(performance.now()-entered)/360);
      const shift=-.154*Math.min(c.aspect,2.46)/(2*Math.tan(43*Math.PI/360))*t*t*(3-2*t);
      if(c.view===priorView)c.view={};
      c.setViewOffset(c.aspect,1,shift,0,c.aspect,1);
      if(t<1)return;
    }
    // Run once after drawing and before the browser discards the WebGL buffer.
    if(pending){pending=false;queueMicrotask(capture)}
  };
}
