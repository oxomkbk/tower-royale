/** Control centre: settings, codex, career records and mode shortcuts. Shared by lobby and matches. */
import { el, add, btn, mmss, k, bar } from './dom.js';
import { HEROES } from '../data/heroes.js';
import { ITEMS, ITEM_LIST, ITEM_CATS } from '../data/items.js';
import { ROLES, POSITIONS, DIFFICULTY, MODES } from '../data/rules.js';
import { THEMES } from '../render/world.js';
import { settings, save, PRESETS, setPreset, KEY_NAMES, keyLabel, resetKeys, records } from '../game/settings.js';
import { portrait } from './portrait.js';
import { skillIcon, itemIcon, ui } from './icons.js';
import { itemHtml } from './shop.js';
import { LOOKS } from '../data/looks.js';
import {mapWindow,skyPhoto} from './settings-window.js';
import {audition} from '../audio/combat.js';
import {weapon} from '../wild/footwork.js';
import {ultimates} from '../wild/ultimates.js';
import './court-settings.css';

export const GROUPS = [{ key: 'game', name: '游戏设置', icon: 'gear' }, { key: 'heroes', name: '英雄图鉴', icon: 'people' }, { key: 'items', name: '装备图鉴', icon: 'i_sword' }, { key: 'stats', name: '战绩统计', icon: 'chart' }, { key: 'gfx', name: '画质设置', icon: 'screen' }, { key: 'keys', name: '操作设置', icon: 'hand' }, { key: 'audio', name: '音效设置', icon: 'sound' }, { key: 'training', name: '训练模式', icon: 'target', mode: 'training' }, { key: 'spectate', name: '观战模式', icon: 'eye', mode: 'spectate' }];
const ico = (u, c = '') => `<i class="ico ${c}" style='background-image:${u}'></i>`;

const groupOrder=['game','gfx','keys','audio','heroes','items','stats','training','spectate'];
const sections={game:'偏好',heroes:'典藏',training:'演练'};
const crest=`<svg aria-hidden="true" class="csCrest" viewBox="0 0 64 64" fill="none" stroke="currentColor">
  <path d="M11 40a23 23 0 1 1 42 0M8 31a24 24 0 0 1 48 0" stroke-opacity=".45"/>
  <path d="M6 14q3 28 26 44Q55 42 58 14L45 28 32 4 19 28Z" stroke-linejoin="round"/>
  <path d="M3 25l17 8 12 18 12-18 17-8-15 12-14 18-14-18z" fill="currentColor" stroke="none"/>
  <path d="M32 9l-8 17 8 18 8-18zM29 26l3-7 3 7-3 8z" fill="currentColor" fill-rule="evenodd"/>
  <circle cx="32" cy="26" r="2.5" fill="#93efe1" stroke="none"/>
</svg>`;
const glyph=d=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const qualityMarks={
  smooth:'M3 8h11m-9 5h6m-7 4h4m3 5 9-12h-5l3-8-9 10h5Z',
  smart:'M12 2 9 9l-7 3 7 3 3 7 3-7 7-3-7-3ZM4 3v4M2 5h4m14 12v4m-2-2h4',
  uhd:'M2 10V4h6M22 10V4h-6M2 14v6h6m14-6v6h-6M5 9v6m5-6v6m-5-3h5m4-3h2q4 3 0 6h-2Z',
  extreme:'M2 8l5-5h10l5 5-10 13L2 8Zm0 0h20M8 8l4-5 4 5-4 13L8 8Z',
  cinema:'M3 10v10h18V10H3ZM3 10 2 6l18-4 1 4L3 10Zm4-1 2-4m4 2 2-4M3 14h18m-13 0 2-4m4 4 2-4'
};
const close=glyph('M5 5l14 14M19 5 5 19');
const back=glyph('M3 12h16m-7-7 7 7-7 7');
const open=glyph('M5 19 18 6M8 6h10v10');
const skyTones={
  dawn:['#3e95bf','#fdd691'],dusk:['#d46639','#ffce68'],moon:['#162454','#80b8ff'],
  star:['#280e59','#9e77dc'],sakura:['#bc5d90','#ffc4bb'],ancient:['#637782','#ffe6a8'],
  sunset:['#76418a','#ff9569'],aurora:['#033450','#2ad3c4']
};
const shrine='<path d="M121 40v-6h-4l7-4h-4l6-5v-5l3 5 5 5h-4l6 4h-5v7" fill="#041422"/>';
const stars='<path d="M97 24h6m-3-3v6m24-15h8m-4-4v8m-12-3h3m-1.5-1.5v3m-31 3h4m-2-2v4m44 5h5m-2-2v4" stroke="#fffec1" stroke-width=".75"/>';
const skyDetails={
  dawn:'<circle cx="111" cy="27" r="9" fill="#fff8cb"/><path d="M82 14l6 2 4-3m-1-2 3 1 4-3" fill="none" stroke="#203747" stroke-width="1.2"/>',
  dusk:'<circle cx="104" cy="24" r="14" fill="#ffe580"/>',
  moon:'<circle cx="112" cy="20" r="11" fill="#f4fbff"/><path d="M90 22h25l-24 2m22 1h16l-20 2" fill="#adc8ff"/>',
  star:stars+'<path d="M103 24l18-17-15 17m-33 1 14-14-12 14" fill="#ffefa6"/>',
  sakura:'<path d="M149 4l-10 13-14-2-12 5 11-3 10 2-18 12 10-3 17-10 14-14" fill="#4e2036"/><path d="M100 26q-8-8 6-7t12-9q18-6 12 6l-7 2-10 4m14 3q9-10 19-4l-9 7" fill="#ffdfed"/><path d="M111 28l4-4-7 1m-10-8 4-1-6-3m32 16 5-3-4 6" fill="#ffd4ea"/>',
  ancient:'<path d="M108 40V18l4-8 4 8v22m8 0V21h5v19m-34 2V24h6v16" fill="#273b48"/><path d="M112 29l-2-8 2-5 2 5" fill="#f8de84"/>',
  sunset:'<circle cx="97" cy="23" r="7" fill="#ffecab"/><path d="M101 20l24-9 11 1-13 1m-14 10 12-5h16l-19 3" fill="#ffbe9b"/>',
  aurora:stars+'<path d="M64 18q42-24 56-8t40-1v7q-21 25-43 1T64 18" fill="#91fff5" opacity=".48"/><path d="M86 21q24-18 43-2t31-3q-10 21-31 6T86 21" fill="#9ffff8" opacity=".62"/>'
};
function landscape(key){
  if(key==='auto')return glyph('M4 6h2c5 0 6 12 11 12h4m-3-3 3 3-3 3M4 18h2c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3');
  const [sky,haze]=skyTones[key]||skyTones.dawn;
  return `<svg class="csLandscape" aria-hidden="true" viewBox="0 0 160 48" preserveAspectRatio="xMidYMid slice" style="background:linear-gradient(${sky},${haze})">
    ${skyDetails[key]||''}
    <path d="M0 0l39 31 24-14 14 10 12-7 14 13 38-23 19 8v30H0" fill="#0d283e" fill-opacity=".33"/>
    <path d="M0 6l12 10 20 1 12 14 22-2 20 9 14 4 23-14 10-1 18-12 9-1v34H0" fill="#101f2e" fill-opacity=".61"/>
    <path d="M0 13l43 17 28 11 27 5 20-7 19-2 23-11v22H0" fill="#041422"/>
    ${['dusk','sunset','moon'].includes(key)?shrine:''}
  </svg>`;
}

export class Panels {
  constructor(app) {
    this.app=app;
    this.root=el('div#modal');
    app.ui.append(this.root);
    this.root.addEventListener('pointerdown',e=>{if(e.target===this.root)this.hide()});
    this.w=el('div','mw panel court','',{role:'dialog','aria-modal':'true','aria-labelledby':'courtLabel'});
    this.hd=el('header');
    this.nav=el('nav','scroll','',{'aria-label':'设置与图鉴'});
    this.body=el('div','mb scroll');
    this.foot=el('footer','csFooter');
    this.root.append(add(this.w,this.hd,this.nav,this.body,this.foot));
    this.nav.onkeydown=e=>{
      const options=Array.from(this.nav.querySelectorAll('button[data-section]'));
      const i=options.indexOf(document.activeElement);
      if(i<0)return;
      const step={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1,Home:-i,End:options.length-1-i}[e.key];
      if(step===undefined)return;
      e.preventDefault();options[(i+step+options.length)%options.length].focus();
    };
    this.keys=e=>{
      if(!this.open||this.cap)return;
      // Isolate the overlay from the battle hotkeys, including Tab, Space
      // and the scoreboard, while retaining native keyboard controls.
      e.stopPropagation();
      if(this.album&&e.code!=='Tab'){this.album.key(e);return}
      if(e.code==='Escape'){e.preventDefault();this.hide();return}
      if(e.code!=='Tab')return;
      const items=[...(this.album?.root||this.root).querySelectorAll('button:enabled,input:enabled,select:enabled')]
        .filter(b=>b.getClientRects().length);
      const head=items[0],tail=items.at(-1);
      if(!head)return;
      if(!items.includes(document.activeElement)||document.activeElement===(e.shiftKey?head:tail)){
        e.preventDefault();(e.shiftKey?tail:head).focus();
      }
    };
  }
  get open(){return this.root.classList.contains('on')}
  enter(){
    this.album?.close();
    this.stopSamples?.();this.stopSamples=null;
    this.cap?.();
    if(!this.open){
      const m=this.app.match;
      this.wasFocused=document.activeElement;
      if(m&&m.kind==='play'&&!m.ended){m.paused=true;m.ctl?.release()}
      this.root.classList.add('on');
      window.addEventListener('keydown',this.keys,true);
    }
    this.dlg?.remove();this.dlg=null;
    this.done?.(false);this.done=null;
  }
  show(key='game'){
    const m=this.app.match,paused=m&&m.kind==='play'&&!m.ended;
    const keep=this.open&&this.key===key?this.body.scrollTop:0;
    this.enter();
    this.w.style.display='';
    this.key=key;
    this.w.dataset.view=key;
    this.w.classList.toggle('playing',!!m);
    const g=GROUPS.find(x=>x.key===key);
    this.hd.innerHTML=`<h2 id="courtLabel">${g.name}</h2><i class="csRule"></i>`;
    if(paused)this.hd.append(el('span','csState','<i></i>对局已暂停'));
    this.hd.append(btn(close,'x',()=>this.hide(),'关闭'));
    this.foot.replaceChildren();
    if(m){
      this.foot.append(btn('退出对局','csQuit',()=>this.app.askQuit()),
        btn((paused?'继续对局':'回到对局')+back,'csReturn',()=>this.hide()));
    }
    this.nav.replaceChildren(el('div','csBrand',crest+'<span>苍澜神域</span>'));
    let active;
    for(const id of groupOrder){
      const q=GROUPS.find(x=>x.key===id);
      if(sections[id])this.nav.append(el('span','csGroup',sections[id]));
      const b=btn(ico(ui(q.icon,'#fff1c6','#cfa36a'))+`<span>${q.name}</span>`+(q.mode?open:''),
        id===key?'on':'',()=>q.mode?this.app.askMode(q.mode):this.show(id));
      b.dataset.section=id;
      if(id===key){active=b;b.setAttribute('aria-current','page')}
      this.nav.append(b);
    }
    this.body.replaceChildren();
    this['_'+key](this.body);
    this.body.scrollTop=keep;
    // Keep the focus ring for keyboard navigation, without framing the first tab on entry.
    active?.focus({preventScroll:true,focusVisible:false});
    active?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  hide(answer=false){
    if(!this.open)return;
    this.album?.close();
    this.stopSamples?.();this.stopSamples=null;
    this.cap?.();
    window.removeEventListener('keydown',this.keys,true);
    this.root.classList.remove('on');
    this.dlg?.remove();this.dlg=null;
    this.done?.(answer);this.done=null;
    const m=this.app.match;
    if(m&&m.kind==='play'&&!m.ended)m.paused=false;
    this.wasFocused?.focus({preventScroll:true});
  }
  confirm(title,text,yes='确定',no='取消'){
    this.enter();
    this.w.style.display='none';
    return new Promise(resolve=>{
      this.done=resolve;
      this.dlg=el('section','csConfirm','',{role:'alertdialog','aria-modal':'true','aria-labelledby':'csPrompt','aria-describedby':'csQuestion'});
      const cancel=btn(no,'csReturn',()=>this.hide(false));
      const heading=el('h3#csPrompt'),question=el('p#csQuestion');
      heading.textContent=title;question.textContent=text;
      this.root.append(add(this.dlg,heading,question,
        add(el('div','csFooter'),btn(yes,'csQuit',()=>this.hide(true)),cancel)));
      cancel.focus({preventScroll:true});
    });
  }
  row(p,label,...controls){
    const name=el('label','',label);
    const value=add(el('div','v'),...controls);
    const field=value.querySelector('input,button.sw');
    if(field){
      field.setAttribute('aria-label',label);
      name.addEventListener('click',()=>field.type==='range'?field.focus():field.click());
    }
    const group=value.querySelector('.diffs');
    if(group){group.setAttribute('role','group');group.setAttribute('aria-label',label)}
    if(!p.classList.contains('csBlock')){add(p,name,value);return}
    const note=value.querySelector(':scope > .dim:not(.num)');
    if(note)name.append(note);
    p.append(add(el('div','csField'),name,value));
  }
  sw(on,f,name='开关'){
    const b=btn('','sw'+(on?' on':''),()=>{
      const v=b.classList.toggle('on');b.setAttribute('aria-checked',v);f(v);
    },name);
    b.setAttribute('role','switch');b.setAttribute('aria-checked',on);
    return b;
  }
  seg(opts,cur,f){
    const d=el('div','diffs');
    for(const [v,n] of opts){
      const b=btn(n,v===cur?'on':'',()=>{
        for(const x of d.children){
          x.classList.toggle('on',x===b);
          x.setAttribute('aria-pressed',x===b);
        }
        f(v);
      });
      b.setAttribute('aria-pressed',v===cur);
      d.append(b);
    }
    return d;
  }
  range(v,a,b,st,f,fmt=x=>Math.round(x*100)+'%'){
    const i=el('input','','',{type:'range',min:a,max:b,step:st});
    const t=el('span','num dim');
    const render=()=>{
      t.textContent=fmt(+i.value);
      i.setAttribute('aria-valuetext',t.textContent);
      i.style.setProperty('--pct',((+i.value-a)/(b-a)*100)+'%');
    };
    i.value=v;render();
    i.oninput=()=>{render();f(+i.value)};
    return [i,t];
  }
  block(p,title){
    const section=el('section','csBlock');
    if(title)section.append(el('h4','',title));
    p.append(section);
    return section;
  }
  _game(p){
    const S=settings, page=el('div','set csPage');
    p.append(page);
    const cols=el('div','csColumns');
    page.append(cols);
    const left=this.block(cols,'战斗辅助'),right=this.block(cols,'镜头跟随');
    for(const [field,label,command] of [
      ['autoBuy','自动购买装备','buy'],['autoSkill','自动升级技能','skill'],
      ['dmgNum','伤害数字'],['names','英雄名称'],['shake','镜头震动']
    ])this.row(left,label,this.sw(S[field],v=>{
      S[field]=v;save(command?'auto':undefined);
      const m=this.app.match;
      if(command&&m?.me)m.sim.command(m.me.id,{t:'auto',[command]:v});
    }));
    this.row(right,'锁定英雄',this.sw(S.locked,v=>{S.locked=v;save()}));
    this.row(right,'边缘滚屏',this.sw(S.edge,v=>{S.edge=v;save()}),el('span','dim','解锁镜头后生效'));
    this.row(right,'镜头高度',...this.range(S.zoom,.5,1.4,.05,v=>{
      S.zoom=v;const c=this.app.match?.cam;if(c)c.zoom=v;save('zoom');
    }));
    this.row(right,'移动速度',...this.range(S.camSpeed,.4,2,.1,v=>{S.camSpeed=v;save()}));
    const viewport=mapWindow(this);
    const sky=this.seg([['auto','随机'],...Object.entries(THEMES).map(([id,t])=>[id,t.name])]
      .map(([id,title])=>[id,landscape(id)+'<span>'+title+'</span>']),S.theme,async v=>{
        S.theme=v;save('theme');
        if(!this.app.match)viewport.redraw();
        if(v!=='auto')await this.app.stage.setTheme(v);
        viewport.redraw();
      });
    sky.classList.add('skyPicker');sky.setAttribute('role','group');sky.setAttribute('aria-label','峡谷氛围');
    Object.keys(THEMES).forEach((id,i)=>sky.children[i+1].style.setProperty('--sky',`url("${skyPhoto(id)}")`));
    this.block(page,'峡谷氛围').append(add(el('div','csTheatre'),viewport.host,sky));
  }
  _gfx(p){
    const S=settings,g=S.gfx,page=el('div','set csPage');
    p.append(page);
    const viewport=mapWindow(this);
    const group=this.block(page,'画质方案'),presets=el('div','pres'),info=el('span','csPresetTip');
    group.querySelector('h4').append(info);
    group.append(presets);
    const up=()=>{
      S.preset='custom';save('gfx');
      for(const b of presets.children){b.classList.remove('on');b.setAttribute('aria-pressed',false)}
      info.textContent='自定义';viewport.redraw();
    };
    info.textContent=PRESETS[S.preset]?.desc||'自定义';
    for(const [key,q] of Object.entries(PRESETS)){
      const b=btn(glyph(qualityMarks[key])+q.name,S.preset===key?'on':'',()=>{
        setPreset(key);this.show('gfx');
      });
      b.title=q.desc;b.setAttribute('aria-pressed',S.preset===key);
      presets.append(b);
    }
    const stage=el('div','csScreen');
    page.append(stage);
    const screen=this.block(stage,'显示');
    stage.append(viewport.host);
    const levels=[.7,1,1.25,1.5,2];
    if(!levels.includes(g.res))levels.push(g.res);
    this.row(screen,'渲染分辨率',this.seg(levels.sort((a,b)=>a-b).map(x=>[x,x===2?'原生':Math.round(x*100)+'%']),g.res,v=>{g.res=v;up()}),
      el('span','dim',`设备像素比 ${devicePixelRatio}，最高为屏幕原生分辨率`));
    this.row(screen,'动态分辨率',this.sw(g.dyn,v=>{g.dyn=v;up()}),el('span','dim','根据帧耗时自动调整'));
    this.row(screen,'帧率上限',this.seg([[0,'跟随屏幕'],[30,'30'],[60,'60'],[120,'120']],S.fps,v=>{S.fps=v;save()}));
    this.row(screen,'抗锯齿',this.seg([[0,'关闭'],[2,'2×'],[4,'4×']],g.aa,v=>{g.aa=v;up()}));
    this.row(screen,'画面亮度',...this.range(S.exposure,.7,1.4,.05,v=>{S.exposure=v;this.app.stage.exposure();save();viewport.redraw()}));
    const cols=el('div','csColumns');
    page.append(cols);
    const scene=this.block(cols,'场景细节'),effects=this.block(cols,'光影效果');
    this.row(scene,'阴影',this.seg([[0,'关闭'],[1,'低'],[2,'高'],[3,'极高']],g.shadow,v=>{g.shadow=v;up()}));
    this.row(scene,'水面反射',this.seg([[0,'低'],[1,'高'],[2,'动态']],g.water,v=>{g.water=v;up()}));
    this.row(scene,'草地密度',...this.range(g.grass,0,1,.05,v=>{g.grass=v;up()}));
    this.row(scene,'特效粒子',...this.range(g.particles,.25,1.5,.05,v=>{g.particles=v;up()}));
    this.row(effects,'环境光遮蔽',this.sw(g.ao,v=>{g.ao=v;up()}));
    this.row(effects,'泛光',this.sw(g.bloom,v=>{g.bloom=v;up()}));
    this.row(effects,'氛围粒子',this.sw(g.env>0,v=>{g.env=v?2:0;up()}));
    this.row(effects,'角色阴影',this.sw(g.char>1,v=>{g.char=v?2:1;up()}));
    const extra=this.block(page,'辅助');
    this.row(extra,'闪光效果',this.sw(S.flash,v=>{S.flash=v;save('gfx')}),el('span','dim','关闭可减弱强光闪烁'));
    this.row(extra,'性能诊断',this.sw(S.diag,v=>{S.diag=v;save()}),el('span','dim','显示实测帧率和绘制次数'));
  }

  _keys(p){
    const S=settings,page=el('div','set csPage');
    p.append(page);
    const scheme=this.block(page,'操作方式');
    this.row(scheme,'操作方案',this.seg([['classic','经典 MOBA'],['action','动作 WASD'],['mobile','触屏']],S.scheme,v=>{
      S.scheme=v;save('scheme');this.app.match?.ctl?.release();
      this.app.schemeChanged();this.show('keys');
    }));
    this.row(scheme,'施法方式',this.seg([['release','按住瞄准，松开施放'],['quick','按下即施放'],['confirm','按键后左键确认']],S.cast,v=>{S.cast=v;save()}));
    if(S.scheme==='mobile'){
      scheme.append(el('p','csNote','左侧摇杆移动，右侧拖动技能瞄准。拖到「取消」区域可放弃施放，双指可缩放镜头。'));
      return;
    }
    const bindings=this.block(page,'自定义键位'),K=S.keys[S.scheme];
    const reset=btn('恢复默认键位','csAction',()=>{
      resetKeys();this.app.match?.ui?.keys();this.show('keys');
    });
    const grid=el('div','csBinds');
    const note=el('p','csNote',(S.scheme==='classic'?'右键移动与攻击':'左键攻击，鼠标瞄准')+'。点击键位后按新键，重复键会互换。按 Esc 取消。');
    bindings.append(note,grid);
    for(const action in K){
      const b=btn(keyLabel(K[action]),'',()=>{
        this.cap?.();
        b.classList.add('w');b.textContent='按键…';
        const capture=e=>{
          e.preventDefault();e.stopPropagation();
          if(e.code&&e.code!=='Escape'&&e.code!=='KeyO'){
            for(const other in K)if(K[other]===e.code&&other!==action)K[other]=K[action];
            K[action]=e.code;save('keys');this.app.match?.ui?.keys();
          }
          this.cap();this.show('keys');
        };
        this.cap=()=>{
          removeEventListener('keydown',capture,true);
          b.classList.remove('w');b.textContent=keyLabel(K[action]);this.cap=null;
        };
        addEventListener('keydown',capture,true);
      });
      b.setAttribute('aria-label',KEY_NAMES[action]+' '+keyLabel(K[action]));
      grid.append(add(el('div','',KEY_NAMES[action]),b));
    }
    bindings.append(el('p','csNote','O 自由摄影（保留键）　·　'+keyLabel(K.inspect)+' 近景观察　·　滚轮缩放　·　中键拖动　·　Ctrl + 技能键升级　·　Alt + 点击小地图发信号'),reset);
  }
  _audio(p){
    const S=settings,page=el('div','set csPage');
    p.append(page);
    const volume=this.block(page,'音量混合');
    const cast=this.app.audio;
    let takes=[],sequence=0;
    const hero=this.app.match?.me?.hero?.id||this.app.lobby?.hero||this.app.lobby?.me||S.last.hero;
    const id=HEROES[hero]?hero:'jianchen';
    // The four canyon-only characters have their own voice/effect banks
    // but no third-person attack timeline. Use their actual cast delay.
    const timing=ultimates[id]||{hits:[[HEROES[id].skills?.[3]?.cast||.32]]};
    this.stopSamples=()=>{
      sequence++;
      for(const f of takes)if(cast.mix?.voices.has(f))cast.mix.release(f,cast.x.currentTime);
      takes.length=0;
    };
    const samples=el('div','csSamples');
    const face=el('img','','',{src:portrait(id),alt:''});
    samples.append(face,el('b','',HEROES[id].name+' · 试听'));
    const mute=()=>{for(const b of samples.querySelectorAll('button'))b.disabled=S.mute||!S.vol.master||!S.vol[b.dataset.bus]};
    for(const [cue,name] of [['voice','语音'],['parry','振刀'],['combo','连招'],['ult','大招']]){
      const b=btn(glyph('M6 4v16l14-8Z')+name,'',async()=>{
        this.stopSamples();
        const n=sequence;
        cast.unlock();await cast.ready;
        if(n!==sequence||!cast.running||!b.isConnected||b.disabled)return;
        takes=audition(cast,cue,id,weapon(id),timing);
      },'试听'+name);
      b.dataset.bus=cue==='voice'?'hero':'sfx';
      samples.append(b);
    }
    mute();volume.append(samples);
    this.row(volume,'静音',this.sw(S.mute,v=>{S.mute=v;save('vol');mute();if(v)this.stopSamples()}));
    for(const [key,name] of [['master','主音量'],['music','音乐'],['sfx','音效'],['env','环境音'],['hero','英雄语音'],['voice','播报']]){
      this.row(volume,name,...this.range(S.vol[key],0,1,.01,v=>{S.vol[key]=v;save('vol');mute()}));
    }
    const speech=this.block(page,'战场播报');
    this.row(speech,'语音播报',this.sw(S.voice,v=>{S.voice=v;save('vol')}),el('span','dim','使用系统中文语音朗读重要播报'));
    speech.append(btn(glyph('M6 4v16l14-8Z')+'试听播报','csAction',()=>{
      this.app.audio.unlock();this.app.audio.announce({t:'五连绝世',p:5,k:'multi',n:5});
    }));
  }
  _heroes(p) { const w = el('div', 'cdx'), l = el('div', 'hgrid scroll'), d = el('div', 'scroll'); const pick = (h) => { [...l.children].forEach((c) => c.classList.toggle('on', c.h === h)); const b = h.base, g = h.growth, A = [['生命', b.hp, g.hp], ['法力', b.mp, g.mp], ['物理攻击', b.ad, g.ad], ['物理防御', b.armor, g.armor], ['法术防御', b.mr, g.mr], ['移动速度', b.ms * 50, 0], ['攻击距离', h.range * 50, 0], ['攻击速度', h.baseAs, 0]]; d.innerHTML = `<i class="big" style="background-image:url(${portrait(h.id)})"></i><h2 class="gold">${h.name}</h2><p>${h.title} · ${ROLES[h.role]} · ${h.pos.map((x) => POSITIONS[x]).join(' / ')}</p><p class="dim" style="margin:8px 0">${h.quote}<br>${h.lore}</p><p>${h.style}</p><div class="attrs" style="margin:12px 0;clear:both">${A.map(([n, v, q]) => `<span>${n}<b class="num">${v < 10 ? v.toFixed(2) : Math.round(v)}${q ? ` (+${Math.round(q)})` : ''}</b></span>`).join('')}</div><div class="skl">${ico(skillIcon(h.id, -1))}<div><b>${h.passive.name}</b> <span class="dim">被动</span><p>${h.passive.desc}</p></div></div>${h.skills.map((q, i) => `<div class="skl">${ico(skillIcon(h.id, i))}<div><b>${q.name}</b> <span class="dim">${i === 3 ? '大招' : '技能 ' + (i + 1)} · 冷却 ${q.cd(1).toFixed(0)}–${q.cd(i === 3 ? 3 : 6).toFixed(1)} 秒 · 法力 ${q.cost}</span><p>${q.desc(1)}</p></div></div>`).join('')}<p class="dim" style="margin-top:10px">推荐出装</p><div class="tree">${h.build.map((i) => `<i class="ico" title="${ITEMS[i].name}" style='background-image:${itemIcon(i)}'></i>`).join('')}</div><p class="dim">外观：${LOOKS[h.id].skins.map((x) => x.name).join('、')}</p>`; }; for (const h of Object.values(HEROES)) { const c = btn(`<span>${h.name}</span>`, 'hcard', () => pick(h)); c.h = h; c.style.backgroundImage = `url(${portrait(h.id)})`; l.append(c); } add(w, l, d); p.append(w); pick(Object.values(HEROES)[0]); }
  _items(p) { const t = el('div', 'tabs'), w = el('div', 'shop on'); w.style.cssText = 'position:static;width:100%;height:calc(100% - 46px);grid-template:1fr/1fr 300px;padding:12px 0 0'; const l = el('div', 'its scroll'), d = el('div', 'sdet scroll'); add(w, l, d); const show = (c) => { [...t.children].forEach((b) => b.classList.toggle('on', b.k === c)); l.innerHTML = ''; for (const i of ITEM_LIST.filter((x) => c === 'all' || x.cat === c)) { const b = btn(`${ico(itemIcon(i.id))}${i.name}<br><b>${i.cost}</b>`, 'it', () => pick(i)); l.append(b); } }, pick = (i) => { d.innerHTML = `<div class="row">${ico(itemIcon(i.id))}<div>${itemHtml(i.id)}</div></div>`; const T = (n, a) => { if (!a.length) return; d.append(el('p', 'dim', n)); const q = el('div', 'tree'); a.forEach((x) => { const b = btn('', 'ico', () => pick(ITEMS[x]), ITEMS[x].name); b.style.backgroundImage = itemIcon(x); q.append(b); }); d.append(q); }; T('合成材料', i.from); T('可合成为', ITEM_LIST.filter((x) => x.from.includes(i.id)).map((x) => x.id)); const hs = Object.values(HEROES).filter((h) => h.build.includes(i.id)); if (hs.length) d.append(el('p', 'dim', '适合英雄：' + hs.map((h) => h.name).join('、'))); }; for (const [c, n] of [['all', '全部'], ...Object.entries(ITEM_CATS)]) { const b = btn(n, 'b1 sm', () => show(c)); b.k = c; t.append(b); } add(p, t, w); show('all'); pick(ITEMS.infinity); }
  _stats(p) { const L = records(); if (!L.length) { p.append(el('p', 'dim', '还没有战绩。完成一局经典、极速或自定义对战后，这里会记录真实数据。')); return; } const W = L.filter((r) => r.win).length, sum = (a) => L.reduce((x, r) => x + r[a], 0); p.append(el('div', 'recs num', `<div><b>${L.length}</b>对局</div><div><b>${Math.round((W / L.length) * 100)}%</b>胜率</div><div><b>${((sum('k') + sum('a')) / Math.max(1, sum('d'))).toFixed(1)}</b>场均 KDA</div><div><b>${(sum('score') / L.length).toFixed(1)}</b>平均评分</div><div><b>${L.filter((r) => r.mvp).length}</b>MVP</div>`)); p.append(el('table', '', `<tr><th class="l">英雄</th><th>结果</th><th>模式</th><th>难度</th><th>战绩</th><th>评分</th><th>输出</th><th>时长</th><th>日期</th></tr>` + L.map((r) => `<tr><td class="l"><i class="ico h" style="background-image:url(${portrait(r.hero)})"></i>${HEROES[r.hero]?.name}</td><td class="${r.win ? 'gold' : 'dim'}">${r.win ? '胜利' : '失败'}</td><td>${MODES[r.mode]?.name}</td><td>${DIFFICULTY[r.diff]?.name || '-'}</td><td class="num">${r.k}/${r.d}/${r.a}</td><td class="num">${r.score.toFixed(1)}${r.mvp ? '<i class="bdg">MVP</i>' : ''}</td><td class="num">${k(r.dmg)}</td><td class="num">${mmss(r.t)}</td><td class="dim">${new Date(r.at).toLocaleDateString('zh-CN')}</td></tr>`).join(''))); }
}
void bar;
