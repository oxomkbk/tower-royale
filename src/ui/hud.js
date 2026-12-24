import {skillArt} from './battle-ability.js';
import {addNeedle, crown, impactBar} from './battle-ornaments.js';
/** In-match interface. Reads simulation state every frame and only touches the DOM on change. */
import { el, add, btn, mmss, k, set } from './dom.js';
import { Overlay } from './overlay.js';
import { battleFinale } from './battle-award.js';
import { Minimap } from './minimap.js';
import { Shop } from './shop.js';
import { skillIcon, itemIcon, spellIcon, buffIcon, ui, svg } from './icons.js';
import { portrait } from './portrait.js';
import { ITEMS, nextStep, quote } from '../data/items.js';
import { SPELLS, XP, DIFFICULTY } from '../data/rules.js';
import { maxSkillLevel } from '../data/heroes.js';
import { settings, save, keyLabel } from '../game/settings.js';
import { unitY } from '../render/terrain.js';
import { GROUPS } from './panels.js';
const bg = (u) => `background-image:${u}`, face = (h) => `background-image:url(${portrait(h.hero.id, h.skin)})`, MULTI = { 2: '二连击破', 3: '三连决胜', 4: '四连超凡', 5: '五连绝世' }, SIG = { attack: ['发起进攻', '#ff7a4a'], retreat: ['撤退', '#ffd35a'], help: ['请求支援', '#6fe0ff'], gather: ['集合进攻', '#8dffa0'] }, LN = { top: '上路', mid: '中路', bot: '下路' };
// The observer can cut to a new hero in the middle of an ultimate.
// Rasterize the small card icons during loading, once per unique design.
// Keep the original vectors for full-size controls and as a fallback.
const ability=(hero,i)=>skillArt(hero,i)||skillIcon(hero.id,i);
const cardIcons = new Map();
function cardBg(icon) { return bg(cardIcons.get(icon) || icon); }
export async function warmWatchCards(heroes) {
  const icons = new Set();
  for (const h of heroes) {
    h.hero.skills.forEach((_, i) => icons.add(ability(h.hero, i)));
    for (const id of h.items) if (id) icons.add(itemIcon(id));
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  for (const icon of icons) {
    if (cardIcons.has(icon) || !icon.startsWith('url("data:image/svg+xml,')) continue;
    try {
      const im = new Image();
      im.src = icon.slice(5, -2).replace('%3Csvg', '%3Csvg%20width%3D%22128%22%20height%3D%22128%22');
      await im.decode();
      g.clearRect(0, 0, 128, 128);
      g.drawImage(im, 0, 0, 128, 128);
      cardIcons.set(icon, `url("${c.toDataURL()}")`);
    } catch { /* A blocked canvas readback leaves the original SVG intact. */ }
  }
}

// The score plate and portrait use the same metalwork as the ability seals.
// These paths are installed once, outside the animation loop.
const pinion=`<svg class="hcWing" viewBox="0 0 88 42" aria-hidden="true">
  <path d="M0 0Q28 12 42 4L36 10 64 13 88 32 30 17 46 17 13 7 22 13Z" fill="currentColor" opacity=".3"/>
  <path d="M8 7 19 18 68 29 24 25 32 33 61 36 26 37 14 21 28 26 17 17 8 14Z" fill="currentColor" opacity=".52"/>
  <path d="M5 4 20 9 15 10 26 15 56 20M23 23 60 32 26 30M24 35H48" stroke="currentColor" fill="none" opacity=".7"/>
</svg>`;
const avatarRing=`<svg class="hcRank" viewBox="-58 -58 116 116" aria-hidden="true" stroke="currentColor" fill="none">
  <circle r="51" stroke-width="1.7" stroke-dasharray="1 5.67"/>
  <path d="M-50-8A51 51 0 0 1-5-51 M-14 49A51 51 0 0 1-50 9M10-50A51 51 0 0 1 51 4" stroke-width="2"/>
  <path d="M-25-43-6-51 0-57 6-51 25-43 10-47 0-44-10-47Z M-57 0-51-7-48 0-51 7Z" fill="currentColor"/>
  <path d="M0-54 3-50 0-47-3-50Z" fill="#63ebcf" stroke="#152738"/>
</svg>`;

export class Hud {
  constructor(app, m) {
    this.app = app; this.m = m; const r = (this.root = el('div#hud')); app.ui.append(r); this.ov = new Overlay(m, r); this.q = []; this.mob = settings.scheme === 'mobile' && !!m.me; r.classList.toggle('mob', this.mob); r.classList.add(m.me ? 'play' : 'watch'); r.classList.toggle('drill', !!(m.sim.mode.training && m.me)); this.miss = new Map(); this.tE = el('div', 'toast'); this.buildTop(); if (m.me) this.buildMe(); else this.buildSpec(); if (m.sim.mode.training && m.me) this.buildTrain(); r.append(this.tE); this.annE = el('div', 'ann'); r.append(this.annE); this.boardE = el('div', 'board panel'); r.append(this.boardE); this.frameN = 0; this.boardE.setAttribute('aria-label', '计分板'); this.boardE.setAttribute('role', 'dialog');
  }
  get blocking() { return this.app.panels.open || this.shopUI?.on; }
  buildTop() {
    const { root: r, m } = this, s = m.sim; const mm = el('div', 'mm pe'); r.append(mm); this.map = new Minimap(m, mm); const sg = el('div', 'sigs'); if (m.me) for (const [a, c] of Object.entries(SIG)) { const b = btn(`<i class="ico" style='${bg(ui(a, '#fff', c[1]))}'></i>`, 'rb', () => { const on = this.map.sig === a; this.map.sig = on ? null : a; [...sg.children].forEach((x) => x.classList.toggle('on', x === b && !on)); if (!on) this.toast(`点击小地图发送信号：${c[0]}`); }, c[0]); sg.append(b); } this.map.onSig = () => { this.map.sig = null; [...sg.children].forEach((x) => x.classList.remove('on')); }; r.append(sg);
    const t = el('div', 'top'); const ph = (tm) => { const d = el('div', 'ph' + (tm ? ' r' : '')); d.L = s.heroes.filter((h) => h.team === tm && !h.dummy).map((h) => { const p = btn(`<b></b><u></u>`, 'p', () => { if (!m.me) { m.follow = h; m.specMode = 'follow'; this.specChanged(); } else if (h.team === m.team || h.vis[m.team]) { m.target = h; m.targetT = m.t + 4; } }, h.name); p.style = face(h); d.append(p); return [p, h, p.children[0], p.children[1]]; }); return d; }; this.phs = [ph(0), ph(1)]; 
    const wing = (team) => `<span class="s t${team}">${pinion}<i class="ico" style='${bg(ui("tower", "#fff3c7","#caaf78"))}'></i><small title="已摧毁敌方防御塔"></small><b>0</b></span>`;
    this.tb = el('div', 'tb num', wing(0) + '<div class="c"><span>00:00</span></div>' + wing(1));
    this.sc = [this.tb.querySelector('.t0 b'), this.tb.querySelector('.t1 b'), this.tb.querySelector('.c span')];
    this.towers = this.tb.querySelectorAll('small');
    // Boss arrivals and defeats are already public announcements. Only the
    // countdown and location are shown, never health or aggro through fog.
    this.objectives=[];
    if(m.me&&s.mode.jungle){
      const row=el('div','hcPits','',{role:'group','aria-label':'首领刷新与位置'});
      for(const camp of s.jungle.camps){
        if(!camp.def.epic)continue;
        const dragon=camp.type==='dragon',tone=dragon?'#69f0dc':'#d1afff';
        const emblem=ui(dragon?'dragon':'i_crown','#fffce3',tone);
        const mark=btn(`<i class="ico" style='${bg(emblem)}'></i><span>${dragon?'神龙':'主宰'}</span><b></b>`,
          '',()=>{this.map.ping(camp.x,camp.z,tone);this.toast(camp.def.name+'　·　已在小地图标记')},
          '在小地图标记'+camp.def.name);
        mark.style.setProperty('--tone',tone);
        this.objectives.push({camp,mark,time:mark.lastChild,first:camp.next});
        row.append(mark);
      }
      if(this.objectives.length)r.append(row);
    }
    const scoreButton = btn('', 'open-board', () => this.board(!this.bOn), '查看计分板');
    this.tb.append(scoreButton);
    add(t, this.phs[0], this.tb, this.phs[1]); r.append(t);
    const tr = el('div', 'tr'); this.kda = btn('', 'kda num', () => this.board(!this.bOn), '战绩 · 补刀 · 查看计分板'); this.feed = el('div', 'feed'); this.diag = el('div', 'diag'); this.diag.hidden = true; add(tr, this.kda, this.diag, this.feed); r.append(tr); const cc = el('div', 'cc closed'); cc.append(btn(`<i class="ico" style='${bg(ui('gear'))}'></i>菜单`, '', () => cc.classList.toggle('closed'), '菜单')); const ul = el('ul', 'panel'); for (const g of GROUPS) { const li = el('li'); li.append(btn(`<i class="ico" style='${bg(ui(g.icon))}'></i>${g.name}`, '', () => { cc.classList.add('closed'); g.mode ? this.app.askMode(g.mode) : this.app.panels.show(g.key); })); ul.append(li); } for (const [n, ic, f] of [['退出对局', 'retreat', () => this.app.askQuit()]]) { const li = el('li'); li.append(btn(`<i class="ico" style='${bg(ui(ic))}'></i>${n}`, '', f)); ul.append(li); } cc.append(ul); r.append(cc); this.cc = cc;
    this.tg = el('div', 'tgt panel', `<i class="ico"></i><div class="x"><div class="n"><b></b><span class="dim"></span></div><div class="v bnTrack"><b></b></div><div class="n dim"></div></div>`); r.append(this.tg);
  }
  buildMe() {
    const { root: r, m } = this, u = m.me, d = el('div', 'dock'); this.dock = d; const me = el('div', 'mep', `<div class="lv">${avatarRing}<div class="p" style="${face(u)}"></div><b></b></div><strong>${u.name}</strong>`), mid = el('div', 'mid'), vb = el('div', 'vb', `<div class="v hp"><u></u><b></b><em></em><i></i><span class="num"></span></div><div class="v mp"><b></b><span class="num"></span></div>`), bf = el('div', 'bufs'); const Q = (s) => me.querySelector(s) || vb.querySelector(s); this.e = { lv: Q('.lv'), lvn: Q('.lv b'), hp: Q('.hp b'), hpl: Q('.hp u'), sh: Q('.hp em'), seg: Q('.hp i'), hpt: Q('.hp span'), mp: Q('.mp b'), mpt: Q('.mp span'), bufs: bf };
    const sk = el('div', 'skb'); this.sb = []; const mk = (cls, icon, key, i, label) => { const b = el('button', 'sb ' + cls, `<s></s><em class="num"></em><kbd></kbd>`, { type: 'button', 'aria-label': label }); b.style.backgroundImage = icon; sk.append(b); const o = { b, s: b.children[0], t: b.children[1], kb: b.children[2], key, i }; this.tip(b, () => this.skillTip(key, i)); return o; };
    this.pv = mk('sm pv', ability(u.hero, -1), 'passive', 0, '被动'); for (let i = 0; i < 4; i++) { const o = mk('s' + i, ability(u.hero, i), 'skill', i, u.hero.skills[i].name); o.dots = el('div', 'dots', '<i></i>'.repeat(maxSkillLevel(i))); o.up = btn('+', 'lup', (e) => { e.stopPropagation(); this.learn(i); }, '升级'); o.up.addEventListener('pointerdown', (e) => e.stopPropagation()); o.b.append(o.dots, o.up); this.sb.push(o); this.bindCast(o); } for (let i = 0; i < 2; i++) { const o = mk('sm sp' + i, spellIcon(u.spells[i]), 'spell', i, SPELLS[u.spells[i]].name); this.sb.push(o); this.bindCast(o); } this.rc = mk('sm rc', ui('recall', '#eafcff', '#6fd8ff'), 'recall', 0, '回城'); this.rc.b.style.backgroundColor = '#0c2c40'; this.rc.b.addEventListener('click', () => m.cmd({ t: 'recall' }));
    crown(this.sb[3].b);
    this.inv = el('div', 'inv'); this.ib = u.items.map((_, i) => { const b = btn('', '', () => this.shop(true, i)); this.inv.append(b); this.tip(b, () => (u.items[i] ? this.shopUI.tipHtml(u.items[i]) : null)); return b; }); const g = el('div', 'gld'); this.gb = btn('', '', () => this.shop(), '装备商店'); this.au = btn('', 'ai', () => this.toggleAutoBuy()); add(g, this.gb, this.au); add(mid, sk, vb); add(d, bf, me, mid, this.inv, g); r.append(d); this.qb = el('button', 'qb panel'); this.qb.addEventListener('click', () => this.quickBuy()); r.append(this.qb); this.shopUI = new Shop(this); this.dd = el('div', 'fell panel'); r.append(this.dd); this.rcE = el('div', 'rec', '正在回城 <b class="num"></b><i class="bar"><b></b></i>'); r.append(this.rcE); this.keys(); if (settings.scheme === 'mobile') this.buildTouch();
  }
  keys() { if (!this.m.me) return; const K = settings.keys[settings.scheme === 'action' ? 'action' : 'classic']; this.sb.forEach((o) => set(o.kb, 'text', keyLabel(K[o.key + o.i]))); set(this.rc.kb, 'text', keyLabel(K.recall)); this.pv.kb.style.display = 'none'; this.gb.dataset.key = keyLabel(K.shop).length < 4 ? keyLabel(K.shop) : ''; this.gb.title = '装备商店  ' + keyLabel(K.shop); }
  bindCast(o) {
    o.b.addEventListener('pointerdown',e=>{
      if(e.button)return;
      e.preventDefault();e.stopPropagation();this.app.audio?.unlock();
      const u=this.m.me,C=this.m.ctl;
      if(o.key==='skill'&&!u.skills[o.i]){this.learn(o.i);return}
      if(!C)return;
      if(e.pointerType!=='touch'||!this.canc){C.begin(o.key,o.i);return}
      if(this.castPointer!=null)return;
      if(!C.ready(o.key,o.i)||!u.alive){this.deny(o.key,o.i);return}
      const aim={k:o.key,i:o.i,d:C.def(o.key,o.i),v:{x:0,z:0,l:0}};
      C.aim=aim;
      this.castPointer=e.pointerId;
      o.b.setPointerCapture(e.pointerId);
      this.canc.classList.add('on');
      const indicator=addNeedle(o.b);
      const mv=q=>{
        if(q.pointerId!==this.castPointer||C.aim!==aim)return;
        const dx=(q.clientX-e.clientX)/70,dy=(q.clientY-e.clientY)/70;
        const l=Math.hypot(dx,dy),s=Math.max(l,1);
        aim.v={x:dx/s,z:dy/s,l};
        const cr=this.canc.getBoundingClientRect();
        aim.cancel=Math.hypot(q.clientX-cr.x-cr.width/2,q.clientY-cr.y-cr.height/2)<55;
        indicator(dx,dy);
        this.canc.classList.toggle('danger',aim.cancel);
        o.b.classList.toggle('bnAbort',aim.cancel);
      };
      const release=['pointerup','pointercancel','lostpointercapture'];
      const up=q=>{
        if(q.pointerId!==this.castPointer)return;
        this.castPointer=null;
        o.b.removeEventListener('pointermove',mv);
        for(const k of release)o.b.removeEventListener(k,up);
        this.canc.classList.remove('on','danger');
        o.b.classList.remove('bnMoving','bnAbort');
        o.b.querySelector('.bnNeedle')?.remove();
        if(C.aim!==aim)return;
        if(aim.cancel||q.type!=='pointerup')C.cancel();else C.fire();
      };
      o.b.addEventListener('pointermove',mv);
      for(const k of release)o.b.addEventListener(k,up);
    });
  }
  buildTouch() {
    const r=this.root, j=el('div','joy pe','<b></b>'), kn=j.firstChild;
    const needle=addNeedle(j);
    const a=el('button','atk',`<i class="ico" style='${bg(ui('sword2'))}'></i>`,{'aria-label':'普通攻击'});
    this.canc=el('div','canc','取消');
    add(r,j,a,this.canc);
    let id=null;
    const mv=e=>{
      if(e.pointerId!==id)return;
      const q=j.getBoundingClientRect(),radius=Math.max(1,q.width/2);
      let x=(e.clientX-q.x)/radius-1,z=(e.clientY-q.y)/radius-1;
      const l=Math.hypot(x,z);
      if(l>1){x/=l;z/=l}
      needle(x,z);
      kn.style.transform=`translate(${x*radius*.72}px,${z*radius*.72}px)`;
      if(this.m.ctl)this.m.ctl.joy=l>.2?{x,z}:null;
    };
    j.addEventListener('pointerdown',e=>{
      if(id!==null)return;
      e.preventDefault();e.stopPropagation();this.app.audio?.unlock();
      id=e.pointerId;j.setPointerCapture(id);mv(e);
    });
    j.addEventListener('pointermove',mv);
    const up=e=>{
      if(e.pointerId!==id)return;
      id=null;kn.style.transform='';needle(0,0);
      if(this.m.ctl)this.m.ctl.joy=null;
    };
    for(const name of ['pointerup','pointercancel','lostpointercapture'])j.addEventListener(name,up);
    let owner=null,t;
    a.addEventListener('pointerdown',e=>{
      if(owner!==null)return;
      e.preventDefault();owner=e.pointerId;
      const f=()=>this.m.cmd({t:'aa'});
      f();t=setInterval(f,260);a.setPointerCapture(owner);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])a.addEventListener(name,e=>{
      if(owner===e.pointerId){owner=null;clearInterval(t)}
    });
    this.atkT=()=>{
      clearInterval(t);
      if(this.castPointer!=null)this.m.ctl?.cancel();
      if(this.m.ctl)this.m.ctl.joy=null;
    };
  }
  /** training drawer: grouped tools plus a live damage read-out */
  buildTrain() {
    const m = this.m, c = (kk, v) => m.cmd({ t: 'cheat', k: kk, v }), p = el('aside', 'drill-p pe', '', { 'aria-label': '训练工具' }), body = el('div', 'bd'), hd = btn('<span>训练工具</span><i class="chev"></i>', 'hd', () => { const on = p.classList.toggle('closed'); hd.setAttribute('aria-expanded', !on); }); p.append(hd, body);
    this.dps = el('div', 'dps', '<div><small>近 5 秒每秒伤害</small><b class="num">0</b></div><div><small>累计伤害</small><b class="num">0</b></div>'); body.append(this.dps); this.hits = []; this.sumD = 0;
    for (const [t, L] of [['英雄', [['回复状态', () => c('heal')], ['重置冷却', () => c('cd')], ['升 1 级', () => c('level', 1)], ['升至 15 级', () => c('level', 14)], ['金币 +3000', () => c('gold', 3000)], ['无限资源', (e) => { const b = e.currentTarget; c('inf'); b.classList.toggle('on', !!m.me.infinite); b.setAttribute('aria-pressed', !!m.me.infinite); }]]], ['目标', [['生成木桩', () => c('dummy', 9000)], ['清除木桩', () => c('clear')], ['生成兵线', () => c('wave')], ['刷新野怪', () => c('boss')]]], ['战场', [['清零伤害统计', () => { this.hits = []; this.sumD = 0; }], ['重置战场', () => this.app.restart()]]]]) { const g = el('div', 'grp', `<h5>${t}</h5>`); for (const [n, f] of L) g.append(btn(n, 'fb', f)); body.append(g); }
    const small = this.mob || innerHeight < 620; p.classList.toggle('closed', small); hd.setAttribute('aria-expanded', !small); this.root.append(p);
  }
  /** observer layout: one roster per side, a card for the watched hero, and a console that folds away */
  buildSpec() {
    const m = this.m, s = m.sim, pick = (h) => { m.follow = h; m.specMode = 'follow'; this.specChanged(); };
    this.gd = el('div', 'lead', '<div><b></b></div><span class="num"></span>'); this.tb.append(this.gd);
    this.ros = [0, 1].map((t) => { const p = el('section', 'ros pe t' + t, `<header><b>${t ? '红方' : '蓝方'}</b><span class="num"></span></header>`, { 'aria-label': t ? '红方阵容' : '蓝方阵容' }); p.rows = s.heroes.filter((h) => h.team === t && !h.dummy).map((h) => { const b = btn(`<i class="fc" style="${face(h)}"><b class="num"></b><u class="num"></u></i><span class="ln"><em>${h.name}</em><q class="num"></q><q class="num gold"></q></span><span class="br"><i></i></span><span class="br mp"><i></i></span><i class="ul" title="终极技能"></i>`, 'or', () => pick(h), `观看 ${h.name}`); p.append(b); const l = b.querySelectorAll('.ln q'), q = b.querySelectorAll('.br i'); return { b, h, lv: b.querySelector('.fc b'), rs: b.querySelector('.fc u'), k: l[0], g: l[1], hp: q[0], mp: q[1], ul: b.querySelector('.ul') }; }); p.sum = p.querySelector('header span'); this.root.append(p); return p; });
    const c = (this.card = el('section', 'card pe', `<i class="fc"><b class="num"></b></i><div class="id"><h4></h4><small></small></div><div class="vt"><div class="v"><b></b><span class="num"></span></div><div class="v mp"><b></b><span class="num"></span></div></div><div class="sk4"></div><dl><div><dt>战绩</dt><dd class="num"></dd></div><div><dt>经济</dt><dd class="num"></dd></div><div><dt>输出</dt><dd class="num"></dd></div></dl><div class="it6"></div>`, { 'aria-label': '当前观看的英雄' })); this.root.append(c); const Q = (x) => c.querySelector(x); this.cq = { fc: Q('.fc'), lv: Q('.fc b'), n: Q('h4'), p: Q('small'), hp: Q('.v b'), hpt: Q('.v span'), mp: Q('.mp b'), mpt: Q('.mp span'), sk: Q('.sk4'), dd: [...c.querySelectorAll('dd')], it: Q('.it6') };
    const o = el('section', 'obs pe', '', { 'aria-label': '观战控制' }), bd = el('div', 'bd'), hd = btn('<span>观战控制</span><em></em><i class="chev"></i>', 'hd', () => { settings.obsClosed = !o.classList.contains('closed'); o.classList.toggle('closed', settings.obsClosed); hd.setAttribute('aria-expanded', !settings.obsClosed); }); this.obsNow = hd.querySelector('em'); if (innerHeight < 620 || settings.obsClosed) o.classList.add('closed'); hd.setAttribute('aria-expanded', !o.classList.contains('closed'));
    this.mb = {}; const ms = el('div', 'seg3', '', { role: 'group', 'aria-label': '镜头' }); for (const [key, n] of [['auto', '自动导播'], ['follow', '跟随英雄'], ['free', '自由镜头']]) ms.append((this.mb[key] = btn(n, 'fb', () => { m.specMode = key; this.specChanged(); })));
    this.vb = {}; const vs = el('div', 'seg3', '', { role: 'group', 'aria-label': '播放速度' }); for (const v of [0, 0.5, 1, 2, 4, 8]) vs.append((this.vb[v] = btn(v ? v + '×' : '暂停', 'fb', () => { if (v) { m.speed = v; m.paused = false; } else m.paused = !m.paused; this.specChanged(); }))); add(bd, el('h5', '', '镜头'), ms, el('h5', '', '速度'), vs, el('p', 'hint2', '数字键 1–0 切换英雄，Tab 查看数据')); o.append(hd, bd); this.root.append(o); this.specChanged(); if (m.kind === 'replay') this.toast('正在回放上一局：由随机种子与操作记录重新演算');
  }
  specFrame(s, now) {
    const { m } = this, A = s.teams, a = A[0].gold, b = A[1].gold, df = a - b; set(this.gd.firstChild.firstChild, 'transform', `scaleX(${(a / (a + b || 1)).toFixed(3)})`); set(this.gd.lastChild, 'text', Math.abs(df) < 50 ? '经济持平' : `${df > 0 ? '蓝方' : '红方'}领先 ${k(Math.abs(df))}`);
    this.ros.forEach((p, t) => { set(p.sum, 'text', `${k(A[t].gold)} 经济 · ${A[t].towers} 塔 · ${A[t].dragon + A[t].overlord} 首领`); for (const r of p.rows) { const h = r.h; set(r.lv, 'text', h.level); set(r.rs, 'text', h.alive ? '' : Math.max(0, Math.ceil(h.respawnAt - now))); set(r.b, '.dead', !h.alive); set(r.b, '.on', h === m.follow && m.specMode !== 'free'); set(r.k, 'text', `${h.st.k}/${h.st.d}/${h.st.a}`); set(r.g, 'text', k(h.st.gold)); set(r.hp, 'transform', `scaleX(${h.alive ? (h.hp / h.maxHp).toFixed(3) : 0})`); set(r.mp, 'transform', `scaleX(${h.alive && h.maxMp ? (h.mp / h.maxMp).toFixed(3) : 0})`); set(r.ul, '.on', h.skills[3] > 0 && h.cds[3] <= now); } });
    const h = m.follow, c = this.cq; this.card.classList.toggle('off', !h); if (!h) return; if (this.cH !== h) { this.cH = h; c.fc.style = face(h); this.card.classList.toggle('r', h.team === 1); set(c.n, 'text', h.name); set(c.p, 'text', `${h.team ? '红方' : '蓝方'} · AI ${DIFFICULTY[h.cfg.diff || m.cfg.difficulty]?.name || ''}`.trim()); c.sk.innerHTML = h.hero.skills.map((q, i) => `<i style='${cardBg(ability(h.hero, i))}' title="${q.name}"><u class="num"></u></i>`).join(''); this.cIt = null; }
    set(c.lv, 'text', h.level); set(c.hp, 'transform', `scaleX(${h.alive ? (h.hp / h.maxHp).toFixed(3) : 0})`); set(c.hpt, 'text', h.alive ? `${Math.ceil(h.hp)} / ${Math.round(h.maxHp)}` : `${Math.max(0, Math.ceil(h.respawnAt - now))} 秒后复活`); set(c.mp, 'transform', `scaleX(${h.maxMp ? (h.mp / h.maxMp).toFixed(3) : 0})`); set(c.mpt, 'text', `${Math.floor(h.mp)} / ${Math.round(h.maxMp)}`); set(c.dd[0], 'text', `${h.st.k} / ${h.st.d} / ${h.st.a}`); set(c.dd[1], 'text', k(h.st.gold)); set(c.dd[2], 'text', k(h.st.heroDmg)); [...c.sk.children].forEach((e, i) => { const L = h.cds[i] - now; set(e, '.no', !h.skills[i]); set(e, '.cd', L > 0.05 && h.skills[i] > 0); set(e.firstChild, 'text', L > 0.05 && h.skills[i] ? Math.ceil(L) : ''); }); const it = h.items.join(); if (this.cIt !== it) { this.cIt = it; c.it.innerHTML = h.items.map((i) => `<i ${i ? `style='${cardBg(itemIcon(i))}' title="${ITEMS[i].name}"` : ''}></i>`).join(''); }
  }
  specChanged() { const m = this.m; if (!this.mb) return; for (const a in this.mb) this.mb[a].classList.toggle('on', m.specMode === a); for (const v in this.vb) this.vb[v].classList.toggle('on', +v === 0 ? m.paused : !m.paused && m.speed === +v); for (const b of [...Object.values(this.mb), ...Object.values(this.vb)]) b.setAttribute('aria-pressed', b.classList.contains('on')); set(this.obsNow, 'text', `${{ auto: '自动导播', follow: '跟随', free: '自由' }[m.specMode]} · ${m.paused ? '已暂停' : m.speed + '×'}`); }
  specKey(n) { const h = this.m.sim.heroes[n ? n - 1 : 9]; if (h) { this.m.follow = h; this.m.specMode = 'follow'; this.specChanged(); } }
  /* ---- actions ---- */
  learn(i) { if (!this.m.cmd({ t: 'lvl', slot: i })) this.toast('当前无法升级该技能'); }
  toggleAutoBuy() {
    const m = this.m;
    if (!m.cmd({t:'auto', buy:!m.me.autoBuy})) return;
    settings.autoBuy = m.me.autoBuy;
    save('auto');
    this.shopUI.refresh();
  }
  shop(on, slot) { this.board(false); this.cc.classList.add('closed'); this.shopUI?.toggle(on, slot); }
  closePopups() { this.board(false); if (this.shopUI?.on) this.shopUI.toggle(false); this.cc.classList.add('closed'); }
  escape() { if (this.bOn) this.board(false); else if (!this.cc.classList.contains('closed')) this.cc.classList.add('closed'); else if (this.shopUI?.on) this.shopUI.toggle(false); else if (this.app.panels.open) this.app.panels.hide(); else this.app.panels.show('game'); }
  next() {
    const u = this.m.me;
    if (this.want && u.items.includes(this.want)) this.want = null;
    const target = this.want || u.build.find(id => !u.items.includes(id) && (u.items.includes(null) || quote(id, u.items).uses.length));
    return target ? [nextStep(target, u.items, u.goldNow) || null, target] : [null, null];
  }
  quickBuy() { const [s] = this.next(); if (!s) { this.toast('金币不足'); return; } if (!this.m.cmd({ t: 'buy', id: s })) this.toast('装备栏已满或无法购买'); }
  deny(key, i) { const u = this.m.me, o = this.sb.find((q) => q.key === key && q.i === i); o.b.classList.remove('deny'); void o.b.offsetWidth; o.b.classList.add('deny'); this.app.audio?.ui('deny'); if (key === 'skill' && u.alive) this.toast(!u.skills[i] ? '技能尚未学习' : u.cds[i] > this.m.sim.time ? '技能冷却中' : u.mp < this.m.sim.skillCost(u, i) ? '法力不足' : '暂时无法施放'); }
  cursor(c) { if (this.cu === c) return; this.cu = c; const P = { atk: ['#ff7a5a', '#ffe0d0'], aim: ['#6fe0ff', '#fff'], '': ['#f0cd86', '#fffbe8'] }[c], s = c ? `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><circle cx="18" cy="18" r="11" fill="none" stroke="#000a" stroke-width="5"/><circle cx="18" cy="18" r="11" fill="none" stroke="${P[0]}" stroke-width="2.5"/><path d="M18 2V12M18 24V34M2 18H12M24 18H34" stroke="${P[1]}" stroke-width="2.5"/></svg>` : `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><path d="M4 3 28 14 17 18 12 29Z" fill="${P[0]}" stroke="#1a0d02" stroke-width="2"/><path d="M4 3 17 18 12 29Z" fill="${P[1]}"/></svg>`; this.m.st.canvas.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(s)}") ${c ? '18 18' : '4 3'},${c ? 'crosshair' : 'default'}`; }
  toast(t) { this.tE.textContent = t; this.tE.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.tE.classList.remove('on'), 1900); }
  tip(b, f) { const T = this.app.tip; b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; const h = f(); if (h) T.show(h, b); }); b.addEventListener('pointerleave', () => T.hide()); b.addEventListener('pointerdown', () => T.hide()); }
  skillTip(key, i) { const u = this.m.me; if (key === 'recall') return '<b>回城</b><br>持续引导 6 秒后返回泉水，受伤、移动会打断。'; if (key === 'passive') return `<b>${u.hero.passive.name}</b> · 被动<br>${u.hero.passive.desc}`; if (key === 'spell') { const s = SPELLS[u.spells[i]]; return `<b>${s.name}</b> · 冷却 ${s.cd} 秒<br>${s.desc}`; } const q = u.hero.skills[i], lv = Math.max(1, u.skills[i]); return `<b>${q.name}</b> · 等级 ${u.skills[i]}/${maxSkillLevel(i)}<br><span class="dim">冷却 ${(q.cd(lv) * (1 - u.s.cdr)).toFixed(1)} 秒 · 消耗 ${q.cost} 法力</span><br>${q.desc(lv)}`; }
  /* ---- events ---- */
  name(h) { return h ? `<span class="t${h.team}">${h.name}</span>` : '防御塔'; }
  announce(o) { // priority queue so simultaneous events stay readable
    if (o.p < 2 && this.q.length > 2) return; this.q.push(o); this.q.sort((a, b) => b.p - a.p); if (!this.an) this.nextAnn(); else if (o.p >= 4 && this.an.p < o.p) { clearTimeout(this.anT); this.nextAnn(); }
  }
  nextAnn() { const o = this.q.shift(); this.annE.innerHTML = ''; this.an = o; if (!o) return; const sh = o.p >= 3 ? Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.28; return `<q style="--x:${50 + Math.cos(a) * 52}%;--y:${50 + Math.sin(a) * 190}%"></q>`; }).join('') : '', f = (h) => (h ? `<i class="ico ${h.team ? 'r' : ''}" style="${face(h)}"></i>` : ''); this.annE.append(el('div', `an ${o.red ? 'r' : ''} ${o.p >= 4 ? 'big' : o.p <= 1 ? 'small' : ''}`, `${sh}${f(o.l)}<div><h2>${o.t}</h2>${o.s ? `<p>${o.s}</p>` : ''}</div>${f(o.r)}`)); this.app.audio?.announce(o); this.anT = setTimeout(() => this.nextAnn(), o.p >= 3 ? 2300 : 1900); }
  event(e) {
    const { m } = this, s = m.sim, me = m.me, U = (id) => s.byId.get(id), foe = (t) => m.team !== null && t !== m.team;
    switch (e.e) {
      case 'dmg': { const t = U(e.id); if (!t || e.v < 1) break; if (this.dps && me && e.src === me.id) { this.hits.push([s.time, e.v]); this.sumD += e.v; } const mine = !me ? e.src === m.follow?.id && t.kind === 'hero' : e.src === me.id || e.id === me.id; if (mine && m.see(t)) this.ov.num(e.x, unitY(e.x, e.z) + (t.kind === 'tower' ? 4 : 2), e.z, e.v, e.type, e.crit, me && e.id === me.id); break; }
      case 'heal': if (me && e.id === me.id && e.v > 25) this.ov.num(me.x, unitY(me.x, me.z) + 2.4, me.z, e.v, 'heal'); break; case 'immune': { const t = U(e.id); if (t && m.near(t) && Math.random() < 0.06) this.ov.num(t.x, 4, t.z, '免疫', 'true'); break; } case 'lasthit': if (me && e.id === me.id) { this.ov.num(e.x, 2, e.z, '+' + Math.round(e.v), 'gold'); this.app.audio?.ui('coin'); } break;
      case 'kill': {
        const v = U(e.id), b = e.by >= 0 ? U(e.by) : null; const f = el('div', '', `${b ? `<i class="ico ${b.team ? 'r' : ''}" style="${face(b)}"></i><span>${b.name}</span>` : '<span>防御塔</span>'}<i class="ico s" style='${bg(ui('sword2'))}'></i><i class="ico ${v.team ? 'r' : ''}" style="${face(v)}"></i><span>${v.name}</span>`); this.feed.prepend(f); while (this.feed.children.length > 5) this.feed.lastChild.remove(); setTimeout(() => f.remove(), 7000); if (!b) { this.announce({ t: `${v.name} 被处决`, p: 1, r: v, red: !foe(v.team), k: 'kill' }); break; }
        const red = foe(b.team), o = { l: b, r: v, red, s: `${b.name} 击败了 ${v.name}` }; if (e.first) this.announce({ ...o, t: '第一滴血', p: 4, k: 'first' }); else if (e.multi >= 2) this.announce({ ...o, t: MULTI[Math.min(5, e.multi)], p: Math.min(5, 2 + e.multi), k: 'multi', n: e.multi }); else if (e.ended >= 3) this.announce({ ...o, t: '终结连胜', p: 3, k: 'kill' }); else if (e.streak >= 7) this.announce({ ...o, t: '天下无双', p: 4, k: 'streak', n: 3 }); else if (e.streak >= 5) this.announce({ ...o, t: '势不可挡', p: 3, k: 'streak', n: 2 }); else if (e.streak >= 3) this.announce({ ...o, t: '正在大杀四方', p: 3, k: 'streak', n: 1 }); else this.announce({ ...o, t: me && b === me ? '你击败了敌人' : me && v === me ? '你被击败了' : '击败', p: me && (b === me || v === me) ? 3 : 2, k: 'kill' }); if (e.ace) this.announce({ t: '团灭', p: 5, red, l: b, s: red ? '我方全军覆没' : m.team === null ? `${b.team ? '红' : '蓝'}方完成团灭` : '敌方全军覆没', k: 'ace' }); break; }
      case 'tower': if (e.tier < 4) this.announce({ t: foe(e.team) ? '摧毁敌方防御塔' : m.team === null ? '防御塔已被摧毁' : '我方防御塔已被摧毁', s: LN[e.lane] + (e.tier === 3 ? '高地塔 · 超级兵即将出击' : ''), p: 3, red: !foe(e.team) && m.team !== null ? true : m.team === null && e.team === 0, k: 'tower' }); break;
      case 'boss': { const n = e.type === 'dragon' ? '苍穹神龙' : '远古主宰'; if (e.phase === 'spawn') this.announce({ t: n + '已降临', s: e.type === 'dragon' ? '击杀可获得全队属性祝福' : '击杀可召唤主宰先锋攻城', p: 3, k: 'boss' }); else this.announce({ t: `${e.team ? '红方' : '蓝方'}击败了${n}`, p: 4, red: foe(e.team), k: 'boss' }); this.map.ping(e.x ?? (e.type === 'dragon' ? 31 : -31), e.z ?? (e.type === 'dragon' ? 31 : -31), '#f3a6ff'); break; }
      case 'signal': { if (m.team !== null && e.team !== m.team) break; const u = U(e.id), [t, c] = SIG[e.kind] || SIG.gather; this.map.ping(e.x, e.z, c); if (u === me || this.m.t - (this.sT || -9) > 5) { this.sT = this.m.t; this.announce({ t: e.kind === 'help' && u !== me ? '队友正在请求支援' : t, s: `${u?.name || ''} 发送了信号`, p: u === me ? 1 : 0, l: u, k: 'signal' }); } break; }
      case 'learn': if (me && e.id === me.id) this.app.audio?.ui('learn'); break; case 'buy': case 'sell': if (me && e.id === me.id) { if (e.e === 'buy') { this.app.audio?.ui('buy'); if (e.item === this.want) this.want = null; } this.shopUI.dirty = true; } break;
      case 'cast': if (me && e.id === me.id) { const b = this.sb[e.slot].b; b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping'); } break; case 'wave': if (e.n === 1) this.announce({ t: '战鼓已起，两军将至', s: '全军出击', p: 2, k: 'start' }); break; default:
    }
  }
  /** "enemy missing": a lane opponent that vanished from our vision while alive */
  missing() { const { m } = this, s = m.sim; if (!m.me?.alive || s.time < 60) return; for (const h of s.heroes) { if (h.team === m.team) continue; let q = this.miss.get(h); if (!q) this.miss.set(h, (q = { t: -1, near: false })); if (!h.alive) { q.t = -1; continue; } if (h.vis[m.team]) { q.t = s.time; q.near = Math.hypot(h.x - m.me.x, h.z - m.me.z) < 26; q.x = h.x; q.z = h.z; } else if (q.t > 0 && q.near && s.time - q.t > 7) { q.t = -1; if (s.time - (this.missT || -99) > 35) { this.missT = s.time; this.announce({ t: '敌方英雄消失', s: `${h.name} 已离开视野，注意防范`, p: 1, r: h, red: true, k: 'miss' }); this.map.ping(q.x, q.z, '#ffb03a'); } } } }
  board(on) {
    this.boardE.classList.toggle('on', on);
    this.bOn = on;
    if (on) {
      this.cc.classList.add('closed');
      this.app.tip.hide();
      this.drawBoard();
    }
  }
  drawBoard() {
    const s = this.m.sim, T = s.teams;
    if (!this.rows) {
      const cells = (a) => a.map((x) => `<i class="ico" title="${SPELLS[x].name}" style='${bg(spellIcon(x))}'></i>`).join('');
      const head = (n) => `<div class="army t${n}"><b>${n ? '红' : '蓝'}方</b><strong></strong></div>`;
      const stats = ['推塔', '神龙', '主宰', '经济'].map((label) => `<div><b class="t0"></b>${label}<b class="t1"></b></div>`).join('');
      this.boardE.innerHTML = `<header>${head(0)}<section>${stats}</section>${head(1)}</header>
        <div class="scroll pe"><table><thead><tr><th class="l">英雄</th><th>等级</th><th>击败 / 阵亡 / 助攻</th><th>经济</th><th>补刀</th><th>英雄伤害</th><th>技能</th><th>装备</th><th>复活</th></tr></thead></table></div>`;
      this.boardE.append(btn('×', 'stop-board', () => this.board(false), '关闭计分板'));
      this.totals = this.boardE.querySelectorAll('.army strong');
      this.balance=el('div','hcBalance','<i></i>',{role:'img'});
      this.boardE.querySelector('header').append(this.balance);
      this.stats = this.boardE.querySelectorAll('section b');
      const table = this.boardE.querySelector('table');
      this.rows = [];
      for (const team of [0, 1]) {
        const side = el('tbody', 'side' + team);
        for (const h of s.heroes.filter((u) => u.team === team && !u.dummy)) {
          const r = el('tr', (h === this.m.me ? 'me ' : '') + 'num', `<td class="l"><i class="ico h" style="${face(h)}"></i>${h.name}<small>${h.human ? '玩家' : 'AI'}</small></td>
            <td></td><td></td><td class="gold"></td><td></td><td></td><td>${cells(h.spells)}</td><td></td><td></td>`);
          side.append(r);
          this.rows.push({h, row:r, cells:r.cells});
        }
        table.append(side);
      }
    }
    T.forEach((t, i) => {
      set(this.totals[i], 'text', t.kills);
      [t.towers,t.dragon,t.overlord,k(t.gold)].forEach((v,j) => set(this.stats[j * 2 + i], 'text', v));
    });
    const total=T[0].gold+T[1].gold;
    const share=total?T[0].gold/total:.5;
    set(this.balance,'--lead',(share*100).toFixed(1)+'%');
    this.balance.setAttribute('aria-label',`蓝方经济占比 ${Math.round(share*100)}%`);
    const peak=Math.max(1,...this.rows.map(({h})=>h.st.heroDmg));
    for (const p of this.rows) {
      const {h, row, cells} = p;
      set(row, '.dead', !h.alive);
      set(cells[1], 'text', h.level);
      set(cells[2], 'text', `${h.st.k} / ${h.st.d} / ${h.st.a}`);
      set(cells[3], 'text', k(h.st.gold));
      set(cells[4], 'text', h.st.cs + h.st.jg);
      set(cells[5], 'text', k(h.st.heroDmg));
      set(cells[5],'--amount',Math.round(h.st.heroDmg/peak*100)+'%');
      const items = h.items.join(',');
      if (p.items !== items) {
        p.items = items;
        cells[7].innerHTML = h.items.map((i) => i ? `<i class="ico" title="${ITEMS[i].name}" style='${bg(itemIcon(i))}'></i>` : '<i class="ico empty"></i>').join('');
      }
      set(cells[8], 'text', h.alive ? '' : Math.ceil(h.respawnAt - s.time) + 's');
    }
  }
  showReport(){
    const app=this.app;
    if(!this.fin||app.results||app.match!==this.m)return;
    // Leave the podium free of delayed tower bursts when skipping the finale.
    app.timers=app.timers.filter(entry=>entry.m!==this.m);
    app.finish(this.m);
  }
  ending(){
    this.annE.innerHTML='';this.q=[];clearTimeout(this.anT);this.closePopups();
    this.app.later(.1,()=>{this.ov.hidden=true},this.m);
    this.app.later(1.4,()=>{
      this.root.classList.add('hide');
      this.fin=battleFinale(this.m);
      this.fin.append(btn('查看战报 <span aria-hidden="true">›</span>','bcToReport',()=>this.showReport()));
      this.app.ui.append(this.fin);
    },this.m);
  }
  death() { const u = this.m.me, s = this.m.sim, on = !u.alive && !this.m.ended; this.dd.classList.toggle('on', on); if (!on) { this.dK = null; return; } if (this.dK !== u.respawnAt) { this.dK = u.respawnAt; const by = {}; let tot = 0; for (const r of u.deathRecap || []) { const a = s.byId.get(r.id), n = a?.name || r.name || '未知'; const q = (by[n] ??= { v: 0, a, sk: {} }); q.v += r.d; tot += r.d; const w = r.skill || '技能'; q.sk[w] = (q.sk[w] || 0) + r.d; } this.dd.innerHTML = `<h3><span>阵亡回顾</span><span class="gold num"></span></h3>${Object.entries(by).sort((a, b) => b[1].v - a[1].v).slice(0, 4).map(([n, q]) => `<div class="rr"><i class="ico" style='${q.a?.hero ? face(q.a) : bg(ui('tower'))}'></i><div>${n} <span class="dim">${Object.entries(q.sk).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([x, v]) => `${x} ${Math.round(v)}`).join('，')}</span><i class="bar"><b style="width:${(q.v / tot) * 100}%"></b></i></div><b class="num">${Math.round(q.v)}</b></div>`).join('') || '<p class="dim">没有伤害记录</p>'}`; this.dn = this.dd.querySelector('.num'); } set(this.dn, 'text', `${Math.max(0, Math.ceil(u.respawnAt - s.time))} 秒后复活`); }
  frame(dt) {
    const { m } = this, s = m.sim, u = m.me, now = s.time;
    const cinema = !!((m.cam.cine?.intro && now<1.45) || (m.cam.wantInsp && m.me && m.cam.insp>.32));
    if (this.cinema!==cinema) {this.cinema=cinema;this.root.classList.toggle('sweep',cinema)}
    this.ov.frame(dt); this.map.frame(dt); const f = ++this.frameN; if (u) this.meFrame(u, now); if (f % 6) return;
    for(const {camp,mark,time,first} of this.objectives){
      const active=camp.alive.length>0;
      const remaining=Math.max(0,Math.ceil(camp.next-now));
      const cycle=camp.next===first?first:camp.def.respawn;
      set(time,'text',active?'在场':mmss(remaining));
      set(mark,'--arrival',(active?100:Math.max(0,Math.round(100-100*remaining/Math.max(1,cycle))))+'%');
      set(mark,'.soon',!active&&remaining<16);
      set(mark,'.live',active);
    }
    for(let i=0;i<2;i++){
      set(this.towers[i],'text',s.teams[i].towers);
      set(this.sc[i],'text',s.teams[i].kills);
    }
    set(this.sc[2],'text',mmss(now));
    for(const roster of this.phs)for(const [p,h,lv,rs] of roster.L){
      const visible=h.alive&&(m.reveal||m.see(h));
      set(lv,'text',h.level);
      set(p,'.dead',!h.alive);
      set(rs,'text',h.alive?'':Math.max(0,Math.ceil(h.respawnAt-now)));
      // Never present the last known health of a hidden opponent as current.
      set(p,'.hcFog',h.alive&&!visible);
      set(p,'.hcDanger',visible&&h.hp<h.maxHp*.28);
      set(p,'.hcSelected',visible&&h===m.target&&m.t-m.targetT<4);
      set(p,'.hcMe',h===m.me);
      set(p,'--h',(visible?h.hp/h.maxHp*100:0).toFixed(0)+'%');
      set(p,'.ult',h.alive&&h.skills[3]>0&&h.cds[3]<=now&&(m.team===null||h.team===m.team));
    }
    if (u) { set(this.kda, 'html', `<span><i class="ico" style='${bg(ui('sword2'))}'></i>${u.st.k} / ${u.st.d} / ${u.st.a}</span><span><i class="ico" style='${bg(ui('i_claw'))}'></i>${u.st.cs + u.st.jg}</span>`); } else this.specFrame(s, now); if (this.dps) { const c = now - 5; while (this.hits.length && this.hits[0][0] < c) this.hits.shift(); const q = this.dps.querySelectorAll('b'); set(q[0], 'text', k(this.hits.reduce((x, y) => x + y[1], 0) / 5)); set(q[1], 'text', k(this.sumD)); }
    if (this.bOn && f % 30 === 0) this.drawBoard(); this.target(); if (f % 60 === 0) this.missing(); this.diag.hidden = !settings.diag; if (settings.diag && f % 18 === 0) { const q = m.st.stat, c = m.st.canvas; set(this.diag, 'text', `FPS     ${q.fps.toFixed(1)}  (3% low ${q.low.toFixed(1)})\n帧时间  ${q.ms.toFixed(2)} ms\nCPU提交 ${q.cpu.toFixed(2)} ms\n绘制    ${q.calls} 次  ${(q.tris / 1e6).toFixed(2)}M 三角\n分辨率  ${c.width}×${c.height}\n单位    ${s.units.length}`); }
  }
  target() { const { m } = this, t = m.target, on = t && t.alive && m.t - m.targetT < 4 && m.see(t); this.tg.classList.toggle('on', !!on); if (!on) {this.tI=null;return} const c = this.tg.children, x = c[1].children; impactBar(x[1],t.hp/t.maxHp,this.tI!==t);
    const ic = t.hero && !t.dummy ? face(t) : bg(ui(t.kind === 'tower' ? 'tower' : t.epic ? 'dragon' : 'skull')); if (this.tI !== t) { this.tI = t;this.tg.classList.toggle('friendly',t.team===m.team); c[0].style = ic; c[0].style.borderColor = t.team === m.team ? 'var(--blue)' : 'var(--red)'; } set(x[0].children[0], 'text', t.name + (t.kind === 'hero' ? `  Lv.${t.level}` : '')); set(x[0].children[1], 'text', `${Math.ceil(t.hp)} / ${Math.round(t.maxHp)}`); set(x[1].firstChild, 'transform', `scaleX(${(t.hp / t.maxHp).toFixed(3)})`); set(x[2], 'text', t.s ? `物攻 ${Math.round(t.s.ad)}　法攻 ${Math.round(t.s.ap || 0)}　物防 ${Math.round(t.s.armor || 0)}　法防 ${Math.round(t.s.mr || 0)}` : ''); }
  meFrame(u, now) {
    const E = this.e, m = this.m, sh = u.buffs.reduce((a, b) => a + (b.shield > 0 ? b.shield : 0), 0), tot = Math.max(u.maxHp, u.hp + sh); set(E.hp, 'transform', `scaleX(${(u.hp / tot).toFixed(3)})`); set(E.hpl, 'transform', `scaleX(${(u.hp / tot).toFixed(3)})`); set(E.sh, 'transform', `translateX(${((u.hp / tot) * 100).toFixed(1)}%) scaleX(${(sh / tot).toFixed(3)})`); set(E.seg, '--seg', (100000 / tot).toFixed(2) + '%'); set(E.hpt, 'text', `${Math.ceil(u.hp)} / ${Math.round(u.maxHp)}${sh > 0 ? ` (+${Math.round(sh)})` : ''}`); set(E.mp, 'transform', `scaleX(${(u.mp / (u.maxMp || 1)).toFixed(3)})`); set(E.mpt, 'text', `${Math.floor(u.mp)} / ${Math.round(u.maxMp)}`); set(E.lvn, 'text', u.level); set(E.lv, '--xp', (u.level >= 15 ? 100 : (u.xpNow / XP[u.level - 1]) * 100).toFixed(0) + '%');
    set(this.dock,'.hcLow',u.alive&&u.hp<u.maxHp*.32);
    const c = (o,at,len,av,mp) => {
      const left=at-now,on=left>.03;
      set(o.s,'--cd',on?((1-Math.min(1,left/len))*100).toFixed(0)+'%':'100%');
      set(o.t,'text',on?(left<3?left.toFixed(1):Math.ceil(left)):'');
      set(o.b,'.no',!av);set(o.b,'.nomp',!!mp);set(o.b,'.hcCasting',on);
      set(o.b,'.hcLast',on&&left<1&&av&&!mp);
      set(o.b,'.hcHeld',m.ctl?.aim?.k===o.key&&m.ctl.aim.i===o.i);
      if(o.cooling && !on && av && !mp)o.readyUntil=now+.54;
      o.cooling=on;
      set(o.b,'.hcBack',!on&&now<o.readyUntil);
    };
    for(let i=0;i<4;i++){
      const o=this.sb[i],lv=u.skills[i],q=u.hero.skills[i],lack=u.mp<m.sim.skillCost(u,i);
      c(o,u.cds[i],q.cd(Math.max(1,lv))*(1-u.s.cdr),lv>0,lack);
      if(o.lv!==lv){
        o.lv=lv;
        [...o.dots.children].forEach((d,j)=>d.classList.toggle('on',j<lv));
      }
      set(o.b,'.up',m.sim.canLearn(u,i));
      if(i===3)set(o.b,'.rdy',lv>0&&u.cds[3]<=now&&!lack);
    }
    for(let i=0;i<2;i++){
      const d=SPELLS[u.spells[i]];
      c(this.sb[4+i],u.spellCd[i],d.cd,true);
    }
    set(this.gb, 'html', `<i class="ico" style='${bg(ui('coin', '#ffe9a8', '#d99a34'))}'></i>${Math.floor(u.goldNow)}`); set(this.au, 'text', '自动购买'); if (this.auOn !== u.autoBuy) { this.auOn = u.autoBuy; this.au.setAttribute('aria-pressed', String(!!u.autoBuy)); } u.items.forEach((it, i) => { if (this.ib[i].v !== it) { this.ib[i].v = it; this.ib[i].style.backgroundImage = it ? itemIcon(it) : ''; this.ib[i].classList.toggle('empty', !it); this.ib[i].setAttribute('aria-label', it ? ITEMS[it].name : '空装备栏 · 打开商店'); } }); if (this.frameN % 12 === 0) {
      const [a, w] = u.autoBuy ? [null] : this.next();
      const show = !!a && !this.shopUI.on;
      this.qb.classList.toggle('on', show);
      const price = show ? quote(a, u.items).cost : 0;
      const key = show && !this.mob ? keyLabel(settings.keys[settings.scheme === 'action' ? 'action' : 'classic'].quickbuy) : '';
      const version = [a, w, price, key].join(':');
      if (show && this.qk !== version) {
        this.qk = version;
        this.qb.innerHTML = `<i class="ico" style='${bg(itemIcon(a))}'></i><span><small>${a === w ? '推荐购买' : '合成 ' + ITEMS[w].name}</small>${ITEMS[a].name} · ${price} <kbd class="dim">${key}</kbd></span>`;
      }
      this.shopUI.refresh();
    }
    if (this.frameN % 5 === 0) { const B = u.buffs.filter((b) => buffIcon(b.id)); const kk = B.map((b) => b.id).join(); if (this.bk !== kk) { this.bk = kk; E.bufs.innerHTML = B.map((b) => `<i class="ico" style='${bg(buffIcon(b.id))}'></i>`).join(''); } B.forEach((b, i) => E.bufs.children[i]?.style.setProperty('--r', Math.max(0, ((b.until - now) / b.dur) * 100) + '%')); this.death(); const rc = u.recall; this.rcE.classList.toggle('on', !!rc); if (rc) { set(this.rcE.children[0], 'text', (rc.until - now).toFixed(1) + ' 秒'); this.rcE.querySelector('.bar b').style.width = ((now - rc.start) / 6) * 100 + '%'; } }
  }
  dispose() { this.atkT?.(); clearTimeout(this.anT); clearTimeout(this.tt); this.app.tip.hide(); this.ov.dispose(); this.fin?.remove(); this.root.remove(); this.m.st.canvas.style.cursor = ''; }
}
void svg; void DIFFICULTY;
