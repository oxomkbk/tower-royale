import {el} from '../ui/dom.js';
import {settings} from '../game/settings.js';
import {followLabels} from './follow.js';

export function viewControls(pilot){
  const root=el('section','wLens',`
    <header><h3>镜头设置</h3><input type="button" value="恢复默认" aria-label="恢复默认镜头设置"></header>
    <label>转向灵敏度 <output></output>
      <input aria-label="转向灵敏度" type="range" min="35" max="115" step="5" data-opt="sensitivity"></label>
    <label>跟随距离 <output></output>
      <input aria-label="跟随距离" type="range" min="3" max="7" step=".1" data-opt="distance"></label>
    <div>跟随手感</div>
    <div class="wModesFollow">${followLabels.map((name,i)=>`<label><input name="wild-follow" type="radio" value="${i}" data-opt="follow"><span>${name}</span></label>`).join('')}</div>
    <label>打击震动<input type="checkbox" data-opt="shake"></label>
    <small></small>`);
  const fields=root.querySelectorAll('[data-opt]');
  const refresh=()=>{
    for(const input of fields){
      const key=input.dataset.opt,value=pilot.follow.options[key];
      if(key==='follow')input.checked=Number(input.value)===value;
      else if(key==='shake'){
        input.disabled=!settings.shake;input.checked=!!value&&settings.shake;
      }else{
        input.value=value;
        input.previousElementSibling.textContent=key==='distance'?value.toFixed(1)+' 米':value+'%';
        input.style.setProperty('--level',100*(value-input.min)/(input.max-input.min)+'%');
      }
    }
    root.querySelector('small').textContent=settings.shake?
      '设置自动保存，仅在 3D 模式生效。':'大厅已关闭震屏，3D 模式也会保持关闭。';
  };
  root.querySelector('[type=button]').onclick=()=>{pilot.configure('reset');refresh()};
  for(const input of fields)input.oninput=()=>{
    pilot.configure(input.dataset.opt,input.type==='checkbox'?input.checked:Number(input.value));refresh();
  };
  refresh();return root;
}
