import * as T from 'three';
import { el, add, btn, mmss, k } from './dom.js';
import { portrait } from './portrait.js';
import { itemIcon } from './icons.js';
import { ITEMS } from '../data/items.js';
import { ROLES } from '../data/rules.js';
import { settings } from '../game/settings.js';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { groundY } from '../render/terrain.js';
import { P } from '../render/vfx.js';
import { SEAL } from '../render/vfxkit.js';
import { crest, outcome } from './battle-award.js';
import './results.css';

const STAGE={x:-47.2,z:47.6,yaw:2.3};
const paths={
  main:'M3 4h18v4H3zM3 12h7v8H3zM14 12h7m-7 4h7m-7 4h7',
  dmg:'M4 20V9h3v11zm7 0V3h3v17zm7 0v-8h3v8z',
  curve:'M3 3v18h18M6 15l5-6 4 3 6-8M17 4h4v4',
  kills:'M3 3l4 1 13 15-2 2L4 7zM15 21l6-6M21 3l-1 4-5 5M10 15l-6 6-1-2 5-6M3 15l6 6',
  restart:'M5 9a8 8 0 1 1 0 6M5 3v6h6',
  replay:'M4 5h16v14H4zM10 9l5 3-5 3z',
  back:'M10 5l-7 7 7 7M3 12h17',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5zM6 21h12',
};
const icon=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${paths[key]}"/></svg>`;
const tabs=[['main','战绩总览'],['dmg','伤害与贡献'],['curve','局势曲线'],['kills','击败记录']];
const kda=h=>`${h.st.k} / ${h.st.d} / ${h.st.a}`;
const modeBanner=(s,t)=>`<div class="bcSquad side${t}">
  <span>${t?'红方':'蓝方'}<small>经济 ${k(s.teams[t].gold)}</small></span>
  <strong>${s.teams[t].kills}</strong>${s.over.winner===t?icon('crown'):''}</div>`;

export class Results{
  constructor(app,m){
    this.app=app;this.m=m;
    const s=this.s=m.sim;
    this.R=new Map(s.ratings().map(r=>[r.id,r]));
    this.heroes=s.heroes.filter(h=>!h.dummy);
    this.order=[s.over.winner,1-s.over.winner].flatMap(t=>this.heroes.filter(h=>h.team===t));
    this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches||!settings.flash;
    const title=outcome(m);
    const root=this.root=el('div#result','bcReport'+(title==='失败'?' bcLoss':'')+(this.calm?' bcCalm':''));
    app.ui.append(root);

    const theatre=this.theatre=el('aside','bcTheatre',crest(title,'bc-report'),{'aria-label':'英雄展台'});
    this.caption=el('div','bcName','',{'aria-live':'polite'});
    const shift=delta=>this.showStar(this.order[(this.order.indexOf(this.sx)+delta+this.order.length)%this.order.length]);
    add(theatre,add(el('div','bcPodium'),btn(icon('left'),'bcArrow',()=>shift(-1),'上一位英雄'),this.caption,
      btn(icon('right'),'bcArrow',()=>shift(1),'下一位英雄')));
    const board=el('section','bcBoard','',{'aria-label':'对战结算'});
    const summary=el('header','bcScore',modeBanner(s,0)+`<div class="bcClock">
      <b>${s.mode.name}</b><time>${mmss(s.over.t)}</time></div>`+modeBanner(s,1));
    this.tabs=el('nav','bcNav','',{role:'tablist','aria-label':'战报'});
    this.b=el('div','bcStats','',{id:'bc-table',role:'tabpanel',tabindex:'0'});
    for(const [key,label] of tabs){
      const b=btn(icon(key)+label,'',()=>this.tab(key));
      b.id='bc-tab-'+key;b.k=key;
      b.setAttribute('role','tab');b.setAttribute('aria-controls',this.b.id);
      this.tabs.append(b);
    }
    this.tabs.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const index=tabs.findIndex(([k])=>k===this.current),n=tabs.length;
      this.tabs.children[e.key==='Home'?0:e.key==='End'?n-1:(index+(e.key==='ArrowRight'?1:-1)+n)%n].focus();
      document.activeElement.click();
    });
    this.b.addEventListener('click',e=>{
      const row=e.target.closest('[data-unit]');
      if(row)this.showStar(this.heroes[Number(row.dataset.unit)]);
    });
    const foot=el('footer','bcActions');
    foot.append(btn(icon('back')+'返回大厅','bcBack',()=>app.toLobby()));
    if(s.log||m.cfg.replayLog)foot.append(btn(icon('replay')+'观看回放','bcReplay',()=>app.replay(m)));
    if(m.kind!=='replay')foot.append(btn(icon('restart')+'再来一局','bcPrimary',()=>app.restart()));
    add(root,theatre,add(board,summary,this.tabs,this.b,foot));
    const best=this.heroes.find(h=>this.R.get(h.id).mvp)||m.me||this.heroes[0];
    const st=app.stage,c=st.cam;
    this.camera={fov:c.fov,view:c.view?{...c.view}:null};
    st.units.clear();m.ind.hide();st.pipe.u.dead.value=0;
    const side=best.team?-1:1,x=side*STAGE.x,z=side*STAGE.z;
    this.focus=new T.Vector3(x,groundY(x,z),z);
    this.yaw=STAGE.yaw+(best.team?Math.PI:0);
    this.elapsed=0;
    this.tab('main');
    this.showStar(best);
  }

  showStar(h){
    if(!h||this.sx===h)return;
    const st=this.app.stage,{x,y,z}=this.focus,r=this.R.get(h.id);
    this.an?.dispose();this.hm?.dispose();st.vfx.clear();
    this.sx=h;
    this.caption.innerHTML=`<small>${r.mvp?'本局最佳':r.svp?'败方最佳':h===this.m.me?'我的英雄':h.team?'红方英雄':'蓝方英雄'}</small>
      <b>${h.name}</b><span>${kda(h)}<i></i>评分 ${r.score.toFixed(1)}</span>`;
    this.highlight();
    const M=this.hm=new HeroModel(h.hero.id,h.skin||0);
    M.showcase=true;M.group.userData.portrait=true;
    M.group.position.copy(this.focus);M.group.rotation.y=this.yaw+.17;M.smile=r.mvp?.64:.17;
    st.scene.add(M.group);
    const an=this.an=new Animator(M);
    an.update(.2,0);
    if(!this.calm)an.play(h.hero.skills[3].anim,1.24);
    this.next=this.elapsed+7;
    const [c,c2]=st.vfx.colors(h);
    this.c=c;
    st.vfx.disc('seal',x,z,1.83,{seal:SEAL[h.hero.id],c,c2,dur:1e9,a:.68,upd:u=>{u.p.value=.5}});
    if(!this.calm)st.vfx.burst(x,y+.45,z,{c,c2:'#ffeda9',type:P.star,n:21,
      life:1.45,vy:1.96,s:.115,sp:.84,r:.76,drag:.34});
  }

  frame(dt){
    const st=this.app.stage,v=st.vfx,c=st.cam,{x,y,z}=this.focus;
    this.elapsed+=dt;
    if(!this.calm&&!this.an.over.length&&this.elapsed>this.next){
      this.next=this.elapsed+9;
      const moves=this.sx.hero.skills.map(q=>q.anim).filter(a=>!['dash','roll','charge','leap'].includes(a));
      this.an.play(moves[(Math.random()*moves.length)|0]||'cast',1.21);
      this.hm.u.pow.value=.65;
    }
    this.an.update(dt,0);
    this.hm.u.pow.value=Math.max(0,this.hm.u.pow.value-dt);
    this.hm.motion(dt);

    // Shift the optical centre, not the figure, so tall and wide screens
    // both frame the actual hero in the clear area left of the score sheet.
    if(this.width!==innerWidth||this.height!==innerHeight){
      const width=this.width=innerWidth,height=this.height=innerHeight;
      const left=this.theatre.offsetWidth/2;
      c.fov=35;
      c.setViewOffset(width,height,width/2-left,0,width,height);
    }
    const intro=this.calm?0:Math.pow(1-Math.min(1,this.elapsed/1.65),3);
    const a=this.yaw+(this.calm?0:.067*Math.sin(this.elapsed*.28))+.15*intro;
    const d=5.75+intro*1.17;
    c.position.set(x+Math.sin(a)*d,y+1.21+intro*.38,z+Math.cos(a)*d);
    c.lookAt(x,y+1.03,z);c.updateMatrixWorld();
    const L=v.lights[0],Q=v.lights[1];
    L.l.color.set('#ffe1b6');L.l.position.set(x+Math.sin(a+.8)*2.8,y+2.8,z+Math.cos(a+.8)*2.8);
    L.t=L.d=1;L.i=21;
    Q.l.color.set(this.c);Q.l.position.set(x-Math.sin(a)*2,y+2.4,z-Math.cos(a)*2);
    Q.t=Q.d=1;Q.i=26;
    if(!this.calm&&Math.random()<dt*16)v.burst(x,y,z,{n:1,c:this.c,c2:'#ffe9b0',type:P.star,s:.1,vy:.93,sp:.31,life:2.3,r:1.38,drag:.2});
    v.update(dt);
    st.pipe.u.fowOn.value=0;st.frame(dt,this.focus);
  }

  rows(head,cell){
    const row=(h,t)=>{
      const r=this.R.get(h.id),me=h===this.m.me;
      return `<tr class="side${t}${me?' mine':''}" data-unit="${this.heroes.indexOf(h)}">
        <td><button type="button" class="bcPick" aria-label="展示${h.name}">
          <img src="${portrait(h.hero.id,h.skin)}" alt=""/>
          <span>${h.name}${me?'<em>我</em>':''}<small>${ROLES[h.hero.role]} · ${h.level}级</small></span>
          ${r.mvp?'<b>MVP</b>':r.svp?'<b class="bcSilver">SVP</b>':''}
        </button></td>
        ${cell(h,r).map(value=>`<td>${value}</td>`).join('')}</tr>`;
    };
    return `<table class="bcRoster bc-${this.current}"><thead><tr><th>英雄</th>${head.map(label=>`<th>${label}</th>`).join('')}</tr></thead>${
      [0,1].map(t=>`<tbody>${this.heroes.filter(h=>h.team===t).map(h=>row(h,t)).join('')}</tbody>`).join('')}</table>`;
  }

  highlight(){
    for(const row of this.b.querySelectorAll('[data-unit]')){
      const active=this.heroes[Number(row.dataset.unit)]===this.sx;
      row.classList.toggle('isHero',active);
      row.querySelector('.bcPick').setAttribute('aria-pressed',String(active));
    }
  }

  tab(key){
    if(this.current===key)return;
    this.current=key;
    this.b.setAttribute('aria-labelledby','bc-tab-'+key);
    for(const b of this.tabs.children){
      b.setAttribute('aria-selected',String(b.k===key));
      b.tabIndex=b.k===key?0:-1;
    }
    const s=this.s;
    if(key==='main'){
      const equipment=i=>i?`<i title="${ITEMS[i].name}" style='background-image:${itemIcon(i)}'></i>`:'<i></i>';
      this.b.innerHTML=this.rows(['评分','击败 / 阵亡 / 助攻','参团','经济','补刀','野怪','最高连杀','装备'],
        (h,r)=>[`<b class="bcRating">${r.score.toFixed(1)}</b>`,kda(h),Math.round(r.part*100)+'%',k(h.st.gold),
          h.st.cs,h.st.jg,h.st.bestStreak,`<div class="bcGear">${h.items.map(equipment).join('')}</div>`]);
    }else if(key==='dmg'){
      const chart=(name,color)=>{
        const top=Math.max(1,...this.heroes.map(h=>h.st[name]));
        return h=>`${k(h.st[name])}<i class="bcMeter"><b style="width:${h.st[name]*100/top}%;background:${color}"></b></i>`;
      };
      const bars=[chart('heroDmg','#f9a678'),chart('taken','#76c8fa'),chart('towerDmg','#efc671'),chart('objDmg','#b7a0ff'),chart('heal','#67e3be')];
      this.b.innerHTML=this.rows(['英雄伤害','承受伤害','推塔伤害','史诗野怪伤害','治疗与护盾','控制时长','推塔','经济/分'],
        (h,r)=>[...bars.map(fn=>fn(h)),h.st.cc.toFixed(1)+' 秒',h.st.towers,Math.round(r.gpm)]);
    }else if(key==='curve')this.b.innerHTML=this.chart();
    else if(!s.kills.length)this.b.innerHTML=`<div class="bcEmpty">${icon('kills')}本局暂无击败记录</div>`;
    else{
      const player=id=>{
        const u=s.byId.get(id);
        return `<span class="bcUnit side${u.team}">${u.name}</span>`;
      };
      this.b.innerHTML=`<table class="bcKillLog"><thead><tr><th>时间</th><th>击败者</th><th></th><th>阵亡者</th><th>助攻</th></tr></thead>
        <tbody>${s.kills.map(q=>`<tr><td>${mmss(q.t)}</td><td>${player(q.by)}</td>
         <td>${icon('kills')}</td><td>${player(q.id)}</td><td>${q.ass.map(player).join('、')||'—'}</td></tr>`).join('')}</tbody></table>`;
    }
    this.highlight();
    this.b.scrollTo(0,0);
  }

  chart(){
    const s=this.s,end=Math.max(s.over.t,.001),W=920,H=300;
    const samples=[{t:0,g:[0,0]},...s.graph.filter(p=>p.t>0&&p.t<end),{t:end,g:s.teams.map(t=>t.gold)}];
    const delta=samples.map(p=>p.g[0]-p.g[1]);
    const M=Math.max(1000,Math.ceil(Math.max(...delta.map(Math.abs))/1000)*1000);
    const x=t=>65+t/end*(W-105),y=v=>H*.5-v/M*(H*.5-42);
    const path=samples.map((p,i)=>`${x(p.t).toFixed(1)} ${y(delta[i]).toFixed(1)}`).join(' L');
    const area=`M65 ${H/2} L${path} L${x(end)} ${H/2}Z`;
    const ticks=[M,M/2,0,-M/2,-M].map(v=>`<line x1="65" x2="880" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff" opacity="${v?.14:.53}"/>
      <text x="54" y="${y(v)+5}" text-anchor="end">${k(Math.abs(v))}</text>`).join('');
    const times=Array.from({length:6},(_,i)=>`<text x="${x(end*i/5)}" y="296" text-anchor="middle">${mmss(end*i/5)}</text>`).join('');
    const dots=s.kills.map(q=>{
      const by=s.byId.get(q.by);
      return `<circle cx="${x(q.t)}" cy="${by.team?268:20}" r="4" fill="${by.team?'#fc897e':'#64ceff'}">
        <title>${mmss(q.t)} ${by.name} 击败 ${s.byId.get(q.id).name}</title></circle>`;
    }).join('');
    return `<section class="bcGraph"><h3>双方经济差</h3>
      <p><span class="bcUnit side0">上方为蓝方领先</span><span class="bcUnit side1">下方为红方领先</span>圆点标记击败时刻</p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="双方经济差随时间变化">
        <defs><clipPath id="bcTop"><rect width="${W}" height="150"/></clipPath><clipPath id="bcBottom"><rect y="150" width="${W}" height="150"/></clipPath></defs>
        ${ticks}<path d="${area}" fill="#45c4ff40" clip-path="url(#bcTop)"/><path d="${area}" fill="#ff6b4a44" clip-path="url(#bcBottom)"/>
        <path class="bcLine" d="M${path}" stroke="#ffe3a3" stroke-width="3" fill="none" pathLength="1"/>${dots}${times}
      </svg></section>`;
  }
  dispose(){
    this.an?.dispose();this.hm?.dispose();
    const st=this.app.stage,c=st.cam;
    c.view=this.camera.view;c.fov=this.camera.fov;c.updateProjectionMatrix();
    for(const l of st.vfx.lights)l.t=l.l.intensity=0;
    st.vfx.clear();this.root.remove();
  }
}
