import {el,add,btn,mmss} from '../ui/dom.js';
import {settings,save,PRESETS,setPreset} from '../game/settings.js';
import {followLabels} from './follow.js';
import {weapon} from './footwork.js';
import {ultimates} from './ultimates.js';
import {arts} from './arts.js';
import {links} from './links.js';
import {styles} from './arena.js';
import {commands,sigil,likeness,level,mode,navigate,painting} from './court.js';
import {glimpse} from './glimpse.js';
import './pause.css';

function viewControls(pilot,scout){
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
    const note=root.querySelector('small');
    note.textContent=settings.shake?
      ['舒缓跟随，转向更柔和。','均衡跟随，兼顾移动和转向。','快速跟随，适合近战追击。'][pilot.follow.options.follow]:
      '大厅已关闭震屏，3D 模式也会保持关闭。';
    note.append(el('span','wrAuto','自动保存'));
  };
  const reset=root.querySelector('[type=button]');
  let previous;
  function setUndo(state){
    previous=state;
    reset.value=state?'撤销重置':'恢复默认';
    reset.setAttribute('aria-label',state?'撤销镜头重置':'恢复默认镜头设置');
  }
  reset.onclick=()=>{
    if(previous){
      for(const [key,value] of Object.entries(previous))pilot.configure(key,value);
      setUndo(null);
    }else{
      setUndo({...pilot.follow.options});
      pilot.configure('reset');
    }
    scout.reset();refresh();
  };
  for(const input of fields)input.oninput=()=>{
    if(previous)setUndo(null);
    pilot.configure(input.dataset.opt,input.type==='checkbox'?input.checked:Number(input.value));refresh();
    if(input.dataset.opt==='distance')scout.redraw();
  };
  refresh();

  const audio=el('section','wLens wMix');
  const header=el('header');
  const mute=el('label','','静音 <input type="checkbox" aria-label="游戏静音">');
  const box=mute.querySelector('input');
  box.checked=settings.mute;
  box.onchange=()=>{settings.mute=box.checked;save('vol');sync()};
  header.append(el('h3','','声音'),mute);
  audio.append(header);
  const play=el('div','wAudition');
  function sync(){
    for(const b of play.children)b.disabled=settings.mute||!settings.vol.master||!settings.vol[b.dataset.bus];
  }
  for(const [key,label] of [['master','主音量'],['sfx','战斗音效'],['hero','英雄语音'],['music','配乐'],['env','环境音']]){
    const line=el('label','',label+' <output></output><input type="range" min="0" max="100" step="1">');
    const field=line.querySelector('input');
    field.setAttribute('aria-label',label);
    field.value=Math.round(settings.vol[key]*100);
    const update=()=>{
      field.previousElementSibling.textContent=field.value+'%';
      field.style.setProperty('--level',field.value+'%');
    };
    field.oninput=()=>{settings.vol[key]=Number(field.value)/100;save('vol');update();sync()};
    update();audio.append(line);
  }
  for(const [cue,text] of [['parry','振刀'],['combo','连招'],['voice','语音'],['ult','大招']]){
    const b=el('button','',text,{type:'button'});
    b.dataset.bus=cue==='voice'?'hero':'sfx';
    b.setAttribute('aria-label','试听'+text);
    b.title='试听'+text;
    b.insertAdjacentHTML('afterbegin',sigil('go'));
    b.onclick=()=>{
      pilot.g.app.audio.preview(cue,pilot.g.hero,weapon(pilot.g.hero),ultimates[pilot.g.hero]);
      for(const x of play.children)for(const anim of x.getAnimations())if(anim.id==='audition')anim.cancel();
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches)b.animate(
        [{backgroundColor:'#2c9587',color:'#fff'},{backgroundColor:'transparent'}],
        {duration:({voice:3300,combo:1500,ult:1400,parry:720})[cue],id:'audition'});
    };
    play.append(b);
  }
  audio.append(play);sync();

  return [root,audio];
}

function graphics(scout){
  const pane=el('section','wLens wGraphics','<header><h3>画面表现</h3><span>全局生效</span></header>');
  const note=el('small');
  function choices(label,items,current,apply){
    const row=el('div','wChoices','',{role:'group','aria-label':label});
    function select(value){
      items.forEach(([key],i)=>row.children[i].setAttribute('aria-pressed',String(key===value)));
    }
    for(const [key,name] of items)row.append(btn(name,'',()=>{apply(key);select(key)}));
    select(current);
    return row;
  }
  const labels={smooth:'流畅',smart:'智能',uhd:'超清',extreme:'极致',cinema:'电影'};
  const presets=Object.entries(PRESETS).map(([id,q])=>[id,labels[id]||q.name]);
  const preset=choices('画质方案',presets,settings.preset,key=>{
    setPreset(key);note.textContent=PRESETS[key].desc;scout.redraw();
  });
  note.textContent=PRESETS[settings.preset]?.desc||'正在使用大厅的自定义画质';
  const limits=[0,30,60,120];
  if(!limits.includes(settings.fps))limits.push(settings.fps);
  const cap=choices('帧率上限',limits.map(v=>[v,v||'不限']),settings.fps,v=>{settings.fps=v;save('fps')});
  add(pane,el('div','','画质方案'),preset,note,el('div','','帧率上限'),cap);
  for(const [id,title] of [['flash','受击闪光'],['dmgNum','伤害数字']]){
    const row=el('label','',title+'<input type="checkbox">'),box=row.lastChild;
    box.checked=settings[id];box.onchange=()=>{settings[id]=box.checked;save(id==='flash'?'gfx':id)};
    pane.append(row);
  }
  return pane;
}

function guide(g){
  const s=g.sim,hero=g.hero,t=g.pilot.touch,art=arts[hero],link=links[hero],ult=ultimates[hero];
  const controls=t?[
    ['左半屏','摇杆移动'],['右半屏','滑动转向'],['疾跑','快速移动'],['跃','长按滑翔'],['斩','按住连击'],
    ['弓','切换后按斩射箭'],['闪避','躲开攻击'],['格挡','迎击振刀'],['飞索','对准莲台'],
    ['绝技',art.name],[ult.label,ult.name],['锁敌','再按取消'],['疗伤','消耗药瓶'],['拾取','收集物资'],
    ['地图','展开地图'],...(s.free?[['陪练','召唤对手']]:[])
  ]:[
    ['WASD','移动'],['Shift','疾跑'],['空格','跳跃 / 按住滑翔'],['V','闪避'],['左键','四段连斩'],['右键','瞄准后左键射箭'],
    ['Q','格挡 / 迎击振刀'],['Tab','锁敌 / 解除'],['E','飞索 / 登莲台'],['X',art.name],['R',ult.name],['C','疗伤'],
    ['F','拾取物资'],['滚轮','调节视距'],['M','按住看地图'],['O',g.pilot.auto?'接管操作':'自动操作'],['P','暂停 / 继续'],
    ...(s.free?[['T','召唤陪练'],['G','切换目标']]:[])
  ];
  const keys=el('section','wLens wManual',`<header><h3>操作指南</h3><span>${t?'触屏':'键盘与鼠标'}</span></header>
    <div class="wKeys">${controls.map(([key,act])=>`<div><kbd>${key}</kbd>${act}</div>`).join('')}</div>`);
  const moves=[
    [t?'绝技':'X',art.name,art.detail],
    [t?'再按绝技':'再按 X',link.name,'绝技命中后 2.25 秒内消耗 12 体力，'+link.detail],
    [t?ult.label:'R',ult.name,'剑气满时释放，'+ult.detail],
    [t?'斩':'左键','回锋 · 坠击','极限闪避后攻击可回锋，在高空攻击可坠击'],
    [t?'跃':'空格','落星','第四斩击飞对手后立刻跳跃追击'],
  ];
  const artsPage=el('section','wLens wManual',`<header><h3>招式与身法</h3><span>${styles[hero][2]}</span></header>
    <dl>${moves.map(([key,name,desc])=>`<div><kbd>${key}</kbd><dt>${name}</dt><dd>${desc}</dd></div>`).join('')}</dl>
    <p><b>鸣刃</b>普攻命中积一层，振刀或极闪蓄到两层。三层回 16 体力，绝技冷却减 1 秒。</p>
    <p><b>${s.free?'探索':'逐鹿'}</b>${s.free?(t?'点左上方路线':'按 G')+'切换目标。猎狼减绝技冷却，胜守卫加生命，胜青鸾解锁二段跳。逐风时在风眼长按跳跃穿环，通关后滑翔不耗体力。':'白圈是下一处安全区。金匣补满灵甲与剑气，站在风眼里起跳可以升空。'}</p>`);
  return [keys,artsPage];
}

export function pauseSheet(g){
  const s=g.sim,sheet=el('div','wcSheet wPauseMenu wRest','',{role:'dialog','aria-label':'对局暂停','aria-modal':'true'});
  sheet.style.setProperty('--court',`url("${painting('night-court')}")`);
  const a=el('article','wSettings',`<header class="wrBanner">
    <div><small>${sigil('peaks')}云巅逐鹿</small><h2 class="wcGilt">对局暂停</h2></div>
    <div class="wrParty">${likeness(g.hero)}<div><b>${mode(s)}　·　${level(s)}</b>
    <span>${sigil('time')} ${mmss(s.time)}　 ${sigil('cuts')} 击败 ${s.me.kills}</span></div></div></header>`);
  const rail=el('nav','wChannelTabs','',{'aria-label':'对局设置'});
  const scout=glimpse(g);
  const pages=[...viewControls(g.pilot,scout),graphics(scout),...guide(g)];
  const container=add(el('div','wControlPages'),pages);
  function show(i){
    g.app.audio.endPreview();
    pages.forEach((v,j)=>{
      const active=i===j;
      v.hidden=!active;
      rail.children[j].setAttribute('aria-pressed',String(active));
    });
    if(i===0||i===2)scout.attach(pages[i],i===2);
    container.scrollTop=0;
  }
  [['eye','镜头'],['sound','声音'],['image','画质'],['book','操作'],['cuts','招式']].forEach(([icon,name],i)=>{
    rail.append(btn(sigil(icon)+name+sigil('next'),'',()=>show(i)));
  });
  navigate(rail,[...rail.children]);show(0);
  add(a,rail,container,commands(g,'继续战斗',()=>g.resume()));
  return add(sheet,a);
}
