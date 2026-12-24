import {btn} from './dom.js';
import './portrait-lens.css';

const symbol='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11V4H10M22 4H29V11M29 21V28H22M10 28H3V21"/><circle cx="16" cy="13" r="4.7"/><path d="M8 24C8 16 24 16 24 24"/></svg>';

// One switch per stage. Neither mode allocates another render target.
export function portraitLens(setClose){
  const control=btn(symbol+'<span></span>','portraitLens pe',()=>{
    const close=control.getAttribute('aria-pressed')!=='true';
    control.sync(close);
    setClose(close);
  },'英雄特写');
  control.sync=close=>{
    control.setAttribute('aria-pressed',String(close));
    control.lastChild.textContent=close?'全身视角':'英雄特写';
    control.title=close?'恢复全身视角':'拉近镜头查看英雄细节';
  };
  control.sync(false);
  return control;
}

const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
export function lensEase(current,goal,dt){
  if(Math.abs(current-goal)<.0002||reducedMotion?.matches)return goal;
  return current+(goal-current)*(1-Math.exp(-Math.min(.065,dt)*8.9));
}

// Keep the eyes on the lens for small turns, progressively relinquishing
// the pose once the player turns the hero around to inspect the equipment.
const warmth={jianchen:.32,lingxiao:.12,zhuguang:.43,zhenyue:.09,yueying:.06,leisun:.53};
export function presentHero(m,angle,t,close,dt){
  if(!m)return;
  const look=m.look??={};
  const attention=Math.max(0,Math.cos(angle));
  const gaze=attention*(.58+.42*close);
  const turn=Math.sin(angle)*gaze*.53+.028*Math.sin(t*1.33);
  look.y=lensEase(look.y||0,turn,dt);
  look.r=(.014+.023*close)*Math.sin(.91*t+.44)*attention;
  m.expression=(warmth[m.id]??.26)*gaze*(.86+.14*Math.sin(t*1.78));
}
