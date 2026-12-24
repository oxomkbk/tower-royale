import {el,set} from './dom.js';
import './battle-ornaments.css';

// A dial keyed to the actual analog direction, including the dead zone.
// The moving needle is separate from the thumb, preserving pointer capture.
export function addNeedle(base){
  const arrow=el('div','bnNeedle','',{'aria-hidden':'true'});
  base.append(arrow);
  return (x,z)=>{
    const active=x*x+z*z>.04;
    set(base,'.bnMoving',active);
    if(active)set(arrow,'transform','rotate('+Math.round(Math.atan2(x,-z)*180/Math.PI)+'deg)');
  };
}

// The space above the button is reserved for the learn control on phones.
export function crown(button){
  button.insertAdjacentHTML('afterbegin',`<svg class="bnCrown" viewBox="-64 -64 128 128" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle r="55" stroke-width="2" stroke-dasharray="1 5.91"/>
      <path d="M-56 -10A57 57 0 0 1 -19 -54M56 -10A57 57 0 0 0 19 -54"/>
    </g>
    <g fill="currentColor" stroke="#512a13" stroke-width=".6">
      <path d="M-51 -30Q-66 -6 -45 31L-56 17L-54 22L-63 0L-59 6ZM51 -30Q66 -6 45 31L56 17L54 22L63 0L59 6Z"/>
      <path d="M-28 47Q-9 56 0 51Q9 56 28 47L0 62Z"/>
    </g>
    <path d="M-3 55L0 52L3 55L0 59Z" fill="#072b36"/>
  </svg>`);
}

// Reset both layers on switch or on reacquisition after losing visibility.
export function impactBar(bar,ratio,reset){
  if(reset)bar.classList.remove('bnFollow');
  set(bar,'--ratio',Math.min(1,Math.max(0,ratio)).toFixed(3));
  if(!reset)bar.classList.add('bnFollow');
}
