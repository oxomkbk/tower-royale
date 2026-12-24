/** Hero select: a live hero in the real battlefield, kit details, in-engine skill demos and match setup. */
import * as T from 'three';
import {sign,navigate} from './court-menu.js';
import { el, add, btn, bar } from './dom.js';
import { HEROES } from '../data/heroes.js';
import { ROLES, POSITIONS, DIFFICULTY, MODES, SPELLS, SPELL_KEYS } from '../data/rules.js';
import { THEMES } from '../render/world.js';
import { LOOKS } from '../data/looks.js';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { Pavilion } from '../render/pavilion.js';
import { Sim } from '../sim/sim.js';
import { TICK } from '../data/rules.js';
import { settings, save } from '../game/settings.js';
import { draft, POS } from '../game/draft.js';
import { portrait } from './portrait.js';
import { skillIcon, spellIcon, itemIcon, ui } from './icons.js';
import { ITEMS } from '../data/items.js';
import { itemHtml } from './shop.js';
import {portraitLens,lensEase,presentHero} from './portrait-lens.js';
import {heroStudio} from './hero-studio.js';
export const SPOT = { x: -57, z: 44, yaw: -0.2 };
export class Lobby {
  constructor(app) { this.app = app; this.spot = SPOT; this.st = app.stage; const L = settings.last; this.hero = HEROES[L.hero] ? L.hero : 'lingxiao'; this.skin = L.skin || 0; this.mode = L.mode || 'classic'; this.diff = L.diff || 'normal'; this.spells = L.spells || null; this.pos = L.pos || HEROES[this.hero].pos[0]; this.yaw = 0; this.dist = 1; this.t = 0; this.sel = 0; this.ac = new AbortController(); this.set = new Pavilion(this.st); this.set.shade(new T.Vector3()); this.build(); this.pickHero(this.hero, true); this.input(); }
  build() {
    const A=this.app;
    const r=this.root=el('div#lobby','courtDraft');
    A.ui.append(r);
    this.mn=el('div','mname');
    const shortcut=(k,n,pane)=>btn(sign(k),'rb',()=>A.panels.show(pane),n);
    const header=add(el('header'),btn('<i></i>返回','back',()=>A.toLobby()),
      el('h1','','选择英雄'),this.mn,el('span','sp'),
      shortcut('people','英雄图鉴','heroes'),shortcut('i_sword','装备图鉴','items'),shortcut('gear','设置','game'));
    const roles=el('div','roles','',{role:'group','aria-label':'职业筛选'});
    this.grid=el('div','hgrid scroll','',{role:'group','aria-label':'英雄'});
    for(const [k,n] of [['all','全部'],...Object.entries(ROLES)]){
      const b=btn(k==='all'?'全部':`<i class="ico" style='background-image:${ui(k)}'></i><span>${n}</span>`,'',()=>{
        for(const tab of roles.children){
          tab.classList.toggle('on',tab===b);
          tab.setAttribute('aria-pressed',tab===b);
        }
        for(const c of this.grid.children)c.classList.toggle('off',k!=='all'&&c.h.role!==k);
        this.grid.scrollTop=0;
      },n);
      b.classList.toggle('on',k==='all');b.setAttribute('aria-pressed',k==='all');
      roles.append(b);
    }
    for(const q of Object.values(HEROES)){
      const c=btn(`<img alt="" draggable="false" src="${portrait(q.id)}">
        <span>${q.name}</span>
        <small>${ROLES[q.role]}</small>`,'hcard',()=>this.pickHero(q.id),q.name+' · '+ROLES[q.role]);
      c.h=q;c.style.setProperty('--ink',q.color);this.grid.append(c);
    }
    for(const group of [roles,this.grid])navigate(group,[...group.children],b=>b.click());
    this.mid=el('div','lmid');
    this.info=el('div','lright panel pe');
    this.cb=el('div','comp');this.cr=el('div','comp r');
    const lineup=add(el('div#cmLineup','line'),this.cb,el('span','vs','对'),this.cr);
    this.teamsButton=btn(sign('lineup')+'阵容','cmTeams',()=>this.showTeams(!r.classList.contains('lineOpen')));
    this.teamsButton.setAttribute('aria-controls','cmLineup');
    this.teamsButton.setAttribute('aria-expanded','false');
    this.df=el('div','diffs','',{role:'group','aria-label':'AI 难度'});
    for(const d of Object.values(DIFFICULTY)){
      const b=btn(d.name,'',()=>{this.diff=d.key;this.sync()});
      b.k=d.key;this.df.append(b);
    }
    navigate(this.df,[...this.df.children],b=>b.click());
    this.opt=el('div','row');
    const action=btn('<span>进入战场</span>','cta',()=>this.start());
    const foot=add(el('div','lfoot'),this.teamsButton,lineup,add(el('div','lset'),this.opt,this.df),action);
    add(r,header,add(el('div','lleft'),roles,this.grid),this.mid,this.info,foot);
    this.studio=heroStudio(r,this.st,this.ac.signal,()=>HEROES[this.hero].name);
    const opt={signal:this.ac.signal};
    window.addEventListener('pointerdown',e=>{
      if(r.classList.contains('lineOpen')&&!this.teamsButton.contains(e.target)&&!lineup.contains(e.target))this.showTeams(false);
    },opt);
    window.addEventListener('keydown',e=>{
      if(A.panels.open||e.key!=='Escape'||e.repeat||A.busy)return;
      if(r.classList.contains('lineOpen'))this.showTeams(false);
      else if(this.demo){this.stopDemo();this.drawInfo()}
    },opt);
  }
  showTeams(on){
    this.root.classList.toggle('lineOpen',on);
    this.teamsButton.setAttribute('aria-expanded',on);
  }
  setMode(m) { const had = this.mode; this.mode = m; if ((had === 'spectate') !== (m === 'spectate') || !this.teams) this.roll(); if (m === 'custom') { if (had === 'spectate') this.cfg = null; this.sync(); this.custom(); return; } this.sync(); }
  sync() { this.mn.textContent = MODES[this.mode].name; this.teamsButton.hidden=this.mode==='training';this.showTeams(false); this.df.style.display = this.mode === 'training' ? 'none' : ''; this.cr.parentNode.style.visibility = this.mode === 'training' ? 'hidden' : ''; for(const b of this.df.children){
      b.classList.toggle('on',b.k===this.diff);b.setAttribute('aria-pressed',b.k===this.diff);
    } this.opt.innerHTML = ''; if (this.mode === 'custom') this.opt.append(btn('编辑对局', 'b1 sm', () => this.custom())); else if (this.mode !== 'spectate') { const s = el('select', '', POS.map((p) => `<option value="${p}" ${p === this.pos ? 'selected' : ''}>${POSITIONS[p]}${HEROES[this.hero].pos.includes(p) ? '（推荐）' : ''}</option>`).join(''), { 'aria-label': '分路' }); s.addEventListener('change', () => { this.pos = s.value; this.roll(); this.sync(); }); this.opt.append(el('span', 'dim', '分路'), s); } this.comp(); settings.last = { hero: this.hero, skin: this.skin, mode: this.mode, diff: this.diff, pos: this.pos, spells: this.spells }; save('last'); }
  roll() { this.teams = draft(this.mode === 'spectate' ? [] : [{ team: 0, pos: this.pos, hero: this.hero }]); const m = this.teams[0].find((x) => x.pos === this.pos && x.hero === this.hero); if (m) { m.skin = this.skin; m.me = true; } }
  comp() { const T = this.mode === 'custom' && this.cfg ? this.cfg.teams : this.teams, f = (x) => `<div class="c ${x.me && this.mode !== 'spectate' ? 'me' : ''}"><div class="p" style="background-image:url(${portrait(x.hero, x.skin)})"></div><b>${HEROES[x.hero].name}</b><small>${POSITIONS[x.pos]}${x.me && this.mode !== 'spectate' ? ' · 你' : ' · AI'}</small></div>`; this.cb.innerHTML = T[0].map(f).join(''); this.cr.innerHTML = T[1].map(f).join(''); }
  pickHero(id, first) {
    if (!first && id === this.hero) { this.stopDemo(true); this.drawInfo(); this.model3d(); return; } this.stopDemo(true); if (!first) { this.skin = 0; this.spells = null; } this.hero = id; const h = HEROES[id]; if (!first || !h.pos.includes(this.pos)) this.pos = first ? this.pos : h.pos[0]; for(const c of this.grid.children){
      c.classList.toggle('on',c.h.id===id);c.setAttribute('aria-pressed',c.h.id===id);
      if(c.h.id===id&&!c.classList.contains('off'))c.scrollIntoView({block:'nearest'});
    } this.roll(); this.drawInfo(); this.sync(); this.model3d();
  }
  drawInfo() {
    const h = HEROES[this.hero], sp = this.spells || h.spells; this.mid.innerHTML = ''; const sk = el('div', 'skins pe'); LOOKS[h.id].skins.forEach((s, i) => { const b = btn(`<i></i><span>${s.name}</span>`, i === this.skin ? 'on' : '', () => { this.stopDemo(true); this.skin = i; this.app.portraits([[h.id, i]]); const m = this.teams[0].find((x) => x.me); if (m) m.skin = i; this.drawInfo(); this.comp(); this.model3d(); this.sync(); }); const c = LOOKS[h.id].skins[i].p || LOOKS[h.id].p; b.firstChild.style.backgroundImage = portrait.has(h.id, i) ? `url(${portrait(h.id, i)})` : `linear-gradient(135deg,${c.main || LOOKS[h.id].p.main},${c.sub || LOOKS[h.id].p.sub})`; b.setAttribute('aria-pressed',this.skin===i);sk.append(b); }); clearTimeout(this.pt); this.pt = setTimeout(() => { const n = LOOKS[h.id].skins.findIndex((_, i) => !portrait.has(h.id, i)); if (n < 0 || this.demo || !this.root.isConnected) return; this.app.portraits([[h.id, n]]); this.drawInfo(); }, 350);
    add(this.mid, el('div', 'hname', `<h2>${h.name}</h2><div><p>${h.title}</p><i class="ico" style='background-image:${ui(h.role)}'></i><b>${ROLES[h.role]}</b></div>`), el('div', 'hquote', h.quote), sk, el('div', 'hint', '拖动旋转 · 滚轮拉近 · 点击英雄展示招式'));
    const move=step=>{
      const choices=[...this.grid.children].filter(c=>!c.classList.contains('off'));
      const i=choices.findIndex(c=>c.h.id===this.hero);
      choices[i<0?(step>0?0:choices.length-1):(i+step+choices.length)%choices.length]?.click();
    };
    const turn=step=>btn(sign(step<0?'left':'right'),'cmTurn pe',()=>move(step),step<0?'上一位英雄':'下一位英雄');
    this.root.style.setProperty('--ink',h.color);
    this.lens??=portraitLens(close=>{this.dist=close ? .57 : 1});
    this.mid.append(this.lens,turn(-1),turn(1));
    const I = this.info; I.innerHTML = ''; const tabs = el('div', 'ltabs'), B = el('div', 'lbody scroll'), P = { sk: '技能', at: '属性', it: '出装' }; for (const [k, n] of Object.entries(P)) { const b = btn(n, k === (this.tabK ||= 'sk') ? 'on' : '', () => { if(k!=='sk') this.stopDemo(); this.tabK = k; this.drawInfo(); }); b.setAttribute('aria-pressed',k===this.tabK);tabs.append(b); } add(I, tabs, B); this.showSk = () => {};
    if (this.tabK === 'sk') {
      const ss = el('div', 'sks'), d = el('div', 'skd'); const show = (i, demo) => { this.sel = i; [...ss.children].forEach((b,j)=>{b.classList.toggle('on',j===i+1);b.setAttribute('aria-pressed',j===i+1)}); d.innerHTML = i < 0 ? `<h4>${h.passive.name}<small>被动</small></h4><p>${h.passive.desc}</p>` : `<h4>${h.skills[i].name}<small>${i === 3 ? '大招' : '技能 ' + (i + 1)}</small></h4><div class="cost num"><span>冷却 <b>${h.skills[i].cd(1).toFixed(0)}</b> 秒</span><span>法力 <b>${h.skills[i].cost}</b></span></div><p>${h.skills[i].desc(1)}</p>`; if (i >= 0) d.append(btn(`${sign(this.demo&&demo?'stop':'play')}<span>${this.demo && demo ? '停止演示' : '播放技能演示'}</span>`, 'b1 sm', () => (this.demo ? (this.stopDemo(), show(i)) : (this.startDemo(i), show(i, true))))); }; for (let i = -1; i < 4; i++) { const b = btn('', 'sk' + (i === 3 ? ' ult' : ''), () => { if (i >= 0) this.startDemo(i); else this.stopDemo(); show(i, true); }, i < 0 ? h.passive.name : h.skills[i].name); b.dataset.caption=i<0?'被动':i===3?'大招':'技能 '+(i+1);b.style.backgroundImage = skillIcon(h.id, i); ss.append(b); } add(B, ss, d, el('div', 'knot'), el('h5', '', '战法'), el('p','sty',h.style));
      const talents = el('div','talents');
      for (const [title,n] of [['输出',h.rate.dmg],['控制',h.rate.cc],['机动',h.rate.mob],['生存',h.rate.tank]]){
        const stat=el('div','',`<span>${title}</span><i><b style="width:${10*n}%"></b></i><strong>${n}</strong>`);
        talents.append(stat);
      }
      add(B,el('h5','','能力'),talents); show(this.sel, !!this.demo); this.showSk = show;
    } else if (this.tabK === 'at') {
      const b = h.base, g = h.growth, N = ['输出', '控制', '机动', '生存'], v = [h.rate.dmg, h.rate.cc, h.rate.mob, h.rate.tank], pt = (i, k) => { const a = (i / 4) * 6.283 - 1.571; return [(110 + Math.cos(a) * 72 * k).toFixed(1), (96 + Math.sin(a) * 72 * k).toFixed(1)]; }, poly = (f) => [0, 1, 2, 3].map((i) => pt(i, f(i)).join()).join(' '); B.innerHTML = `<svg class="radar" viewBox="0 0 220 192">${[1, 0.75, 0.5, 0.25].map((k) => `<polygon points="${poly(() => k)}" fill="${k === 1 ? '#0b1c26aa' : 'none'}" stroke="#d9ae62" stroke-opacity="${k === 1 ? 0.8 : 0.25}"/>`).join('')}${[0, 1, 2, 3].map((i) => `<path d="M110 96L${pt(i, 1)}" stroke="#d9ae62" stroke-opacity=".3"/>`).join('')}<polygon points="${poly((i) => v[i] / 10)}" fill="${h.color}" fill-opacity=".42" stroke="${h.color}" stroke-width="2"/>${N.map((n, i) => { const [x, y] = pt(i, 1.2); return `<text x="${x}" y="${+y + 4}" text-anchor="middle" fill="#f3e2b8" font-size="12">${n} ${v[i]}</text>`; }).join('')}</svg><div class="diffr">操作难度 <b>${'◆'.repeat(h.diff)}<i>${'◆'.repeat(5 - h.diff)}</i></b></div><div class="attrs2">${[['生命', b.hp, g.hp], ['法力', b.mp, g.mp], ['物理攻击', b.ad, g.ad], ['物理防御', b.armor, g.armor], ['法术防御', b.mr, g.mr], ['移动速度', b.ms * 50], ['攻击距离', h.range * 50], ['攻击速度', h.baseAs]].map(([n, x, q]) => `<div><span>${n}</span><b class="num">${x < 10 ? x.toFixed(2) : Math.round(x)}</b><small class="num">${q ? '每级 +' + Math.round(q) : ''}</small></div>`).join('')}</div><div class="knot"></div><h5>擅长分路</h5><p class="sty">${h.pos.map((x) => POSITIONS[x]).join('、')}</p><h5>传记</h5><p class="sty">${h.lore}</p>`;
    } else {
      const w = el('div', 'bld'), d = el('div', 'skd it'); const pick = (i, b) => { [...w.children].forEach((x) => x.classList.toggle('on', x === b)); d.innerHTML = itemHtml(i); }; h.build.forEach((i, n) => { const b = btn(`<i class="ico" style='background-image:${itemIcon(i)}'></i><span>${ITEMS[i].name}</span><em>${n + 1}</em>`, '', () => pick(i, b)); w.append(b); }); add(B, el('h5', '', '推荐出装'), w, d, el('div', 'knot'), el('h5', '', '召唤师技能 <small>选择两个</small>')); pick(h.build[0], w.firstChild); const s = el('div', 'spls'); for (const k of SPELL_KEYS) { const b = btn(`<i style='background-image:${spellIcon(k)}'></i><span>${SPELLS[k].name}</span>`, 'spl' + (sp.includes(k) ? ' on' : ''), () => { const c = [...(this.spells || h.spells)]; if (c.includes(k)) return; c.shift(); c.push(k); this.spells = c; this.drawInfo(); this.sync(); }, `${SPELLS[k].name}：${SPELLS[k].desc}`); s.append(b); } add(B, s, el('p', 'sty', sp.map((k) => `<b class="gold">${SPELLS[k].name}</b>　${SPELLS[k].desc}`).join('<br>')));
    }
  }
  /* ---- 3D ---- */
  model3d() {
    this.drop(); this.st.showcase(true);
    this.m = new HeroModel(this.hero, this.skin);
    this.m.showcase = true;this.m.group.userData.portrait=true;
    this.set.sc.add(this.m.group);
    this.an = new Animator(this.m);
    this.yaw = 0;
    this.born = 0;
    this.act = 3;
  }
  drop() {
    if (this.m) { this.an.dispose(); this.m.dispose(); this.m = null; }
  }
  input() { const o = { signal: this.ac.signal }, cv = this.st.canvas; let d = null, px = 0; const pts = new Map(); cv.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; pts.set(e.pointerId, e); this.app.audio?.unlock(); }, o); addEventListener('pointermove', (e) => { if (!d) return; if (pts.has(e.pointerId)) pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()], l = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (px) this.dist = Math.max(0.5, Math.min(1.5, this.dist * (px / l))); px = l; return; } this.yaw += (e.clientX - d[0]) * 0.009; d = [e.clientX, e.clientY]; this.idle = 0; }, o); const up = (e) => { pts.delete(e.pointerId); px = 0; if (!pts.size) d = null; }; addEventListener('pointerup', up, o); addEventListener('pointercancel', up, o); cv.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = Math.max(0.5, Math.min(1.5, this.dist + e.deltaY * 0.0008)); }, { ...o, passive: false }); cv.addEventListener('click', () => { if (!this.demo && this.act > 2) { this.act = 0; this.playAct(); } }, o); }
  playAct() { const h = HEROES[this.hero], L = [0, 1, 2, 3].map((i) => h.skills[i].anim).filter((a) => !['dash', 'roll', 'charge', 'leap'].includes(a)), a = L[(Math.random() * L.length) | 0] || 'cast'; this.an.play(a, /ult/.test(a) ? 1.3 : 0.9); this.m.u.pow.value = .72; }
  /** live skill demo: a tiny real simulation on the battlefield */
  startDemo(slot) {
    this.stopDemo(true); const h = HEROES[this.hero], cfg = { mode: 'training', seed: 5, noMinions: true, startLevel: 12, cheats: true, modeOverrides: { jungle: false }, teams: [[{ hero: h.id, pos: h.pos[0], human: true, skin: this.skin, autoSkill: true }], []] }; const s = new Sim(cfg), u = s.heroes[0]; s.jungle.camps.length = 0; u.infinite = true; const D = []; const x0 = -3, z0 = 3; u.x = u.px = x0; u.z = u.pz = z0; u.dir = 2.35; for (const [a, b] of h.skills[slot].ally ? [[-1, 0]] : [[2.5, -2.5], [4.6, -2.6], [2.6, -4.8]]) { s.spawnDummy(h.skills[slot].ally ? 0 : 1, x0 + a, z0 + b, 9000); D.push(s.units.at(-1)); } const m = this.app.demoMatch(s); this.demo = { s, u, D, m, slot, t: 0.4, x0, z0, acc: 0, p0: D.map((d) => [d.x, d.z]) }; if (this.m) this.m.group.visible = false; this.mid.style.visibility = 'hidden';
    this.set.stage.showcase(false);
    this.stopButton = btn('结束演示','endDemo',()=>{this.stopDemo();this.drawInfo()});
    this.root.append(this.stopButton); this.root.classList.add('demonstrating'); this.st.units.clear(); this.st.units.addHero(u);
  }
  stopDemo(keep) { if (!this.demo) return; this.demo.m.dispose(); this.demo = null; this.dist=1; this.stopButton?.remove(); if(!keep)this.set.stage.showcase(true); this.mid.style.visibility = '';this.root.classList.remove('demonstrating'); if (this.m) this.m.group.visible = true; if (!keep) this.model3d(); }
  demoFrame(dt) { const d = this.demo, s = d.s, u = d.u; d.t -= dt; if (d.t <= 0) { d.t = d.slot === 3 ? 4.2 : 3; u.alive = true; u.x = u.px = d.x0; u.z = u.pz = d.z0; u.dir = 2.35; u.motion = u.cast = null; u.busy = 0; u.cds.fill(0); d.D.forEach((q, i) => { [q.x, q.z] = d.p0[i]; q.px = q.x; q.pz = q.z; q.hp = q.maxHp; if (d.s.heroes[0].hero.skills[d.slot].ally) q.hp *= 0.5; }); s.command(u.id, { t: 'cast', slot: d.slot, x: d.D[0].x, z: d.D[0].z, id: d.D[0].id }); } d.acc += dt; while (d.acc >= TICK) { d.acc -= TICK; s.step(); const E = s.events; s.events = []; for (const e of E) d.m.onEvent(e); } d.m.alpha = d.acc / TICK; // Frame the group in the gap between the roster and skill details.
    const center = d.x0 + (d.D.length === 1 ? -.18 : 2.78);
    const zoom = this.dist * Math.max(1, 1.87 / this.st.cam.aspect);
    this.look([center + Math.sin(this.t * .12) * 1.35, 7.2 * zoom + 1, d.z0 + 9 * zoom], [center, .6, d.z0 - (d.D.length === 1 ? 0 : 1.3)]);
    this.focus = { x: 0, z: 0 }; this.st.units.update(s, dt, d.m.alpha, () => true, d.m.focus, null); this.st.vfx.projUpdate(dt, d.m.alpha, () => true); }
  look(p, l) { const k = this.cut ? 1 : 0.12; this.cut = false; this.cp ??= new T.Vector3(...p); this.cl ??= new T.Vector3(...l); const a = new T.Vector3(...p), b = new T.Vector3(...l); if (this.cp.distanceTo(a) > 12) { this.cp.copy(a); this.cl.copy(b); } this.cp.lerp(a, k); this.cl.lerp(b, k); const c = this.st.cam; c.position.copy(this.cp); c.lookAt(this.cl); c.updateMatrixWorld(); }
  frame(dt) {
    this.t += dt;
    if (this.demo) {
      this.demoFrame(dt);
      const f = new T.Vector3(this.demo.x0+2, 0, this.demo.z0-2);
      this.st.vfx.update(dt);
      this.st.pipe.u.fowOn.value = 0;
      this.st.frame(dt,f);
      return;
    }
    if(!this.m) return;
    this.born += dt;
    this.act += dt;
    if(this.act>9) {this.act=0;this.playAct();}
    this.m.group.rotation.y = this.yaw + .18 + .42*Math.exp(-this.born*6);
    presentHero(this.m,-this.m.group.rotation.y,this.born,this.closeFrame?1:0,dt);
    this.an.update(dt,0);
    this.m.motion(dt,0,0,0);
    this.m.u.pow.value = Math.max(0,this.m.u.pow.value-dt);
    const zoom = this.framing=lensEase(this.framing??1,this.dist,dt), k = this.m.L.scale || 1;
    if(this.closeFrame!==(this.dist<.88)){
      this.closeFrame=this.dist<.88;
      this.lens.sync(this.closeFrame);
    }
    const aim = (.655 + Math.max(0,1-zoom)*1.42)*k;
    this.set.frame(dt,{d:(5.56+.55*Math.exp(-this.born*5))*zoom*k,y:aim+.85*zoom,aim});
    this.studio();
  }
  /* ---- setup ---- */
  config() {
    const me = HEROES[this.hero], base = { seed: (Math.random() * 2 ** 31) | 0, difficulty: this.diff, theme: settings.theme }; if (this.mode === 'custom') { const c = this.cfg || this.defCustom(); return { ...base, mode: 'custom', startGold: c.gold, startLevel: c.level, speed: c.speed, noMinions: !c.minions, modeOverrides: { jungle: c.jungle, gold: c.econ, xp: c.econ, respawn: c.respawn, towerHp: c.tower, name: '自定义对战' }, teams: c.teams.map((t) => t.map((x) => ({ ...x, human: !!x.me, spells: x.me ? this.spells || undefined : undefined, autoBuy: x.me ? settings.autoBuy : undefined, autoSkill: x.me ? settings.autoSkill : undefined, diff: x.diff || this.diff }))) }; }
    const teams = this.teams.map((t) => t.map((x) => ({ ...x, diff: this.diff, ...(x.me && this.mode !== 'spectate' ? { human: true, spells: this.spells || me.spells, autoBuy: settings.autoBuy, autoSkill: settings.autoSkill } : {}) }))); if (this.mode === 'spectate') for (const t of teams) for (const x of t) delete x.me; if (this.mode === 'training') { teams[0] = teams[0].filter((x) => x.human); teams[1] = []; } return { ...base, mode: this.mode, teams };
  }
  start() { this.stopDemo(true); this.app.play(this.config(), this.mode === 'spectate' ? 'spectate' : this.mode === 'custom' && !this.config().teams.flat().some((x) => x.human) ? 'spectate' : 'play'); }
  defCustom() { return (this.cfg = { teams: structuredClone(this.teams), gold: 1000, level: 1, speed: 1, econ: 1.5, respawn: 0.8, tower: 1, jungle: true, minions: true }); }
  custom() {
    if (this.demo) { this.stopDemo(); this.drawInfo(); }
    const c = this.cfg || this.defCustom(), P = this.app.panels; P.show('game'); P.hd.querySelector('h2').textContent = '自定义对战'; P.nav.innerHTML = ''; P.nav.append(el('p', 'dim', '<span style="display:block;padding:6px 14px">为每个位置选择英雄与难度。点「我」指定由你操作的位置，留空则为纯观战。</span>')); const b = P.body; b.innerHTML = ''; const w = el('div', '', ''); w.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:16px'; const ho = (v) => Object.values(HEROES).map((h) => `<option value="${h.id}" ${h.id === v ? 'selected' : ''}>${h.name} · ${ROLES[h.role]}</option>`).join(''), dof = (v) => Object.values(DIFFICULTY).map((d) => `<option value="${d.key}" ${d.key === v ? 'selected' : ''}>${d.name}</option>`).join('');
    c.teams.forEach((t, ti) => { const d = el('div', '', `<h4 class="t${ti}">${ti ? '红方' : '蓝方'}</h4>`); t.forEach((x) => { const r = el('div', 'row'); r.style.marginTop = '7px'; const s = el('select', '', ho(x.hero), { 'aria-label': '英雄' }), q = el('select', '', dof(x.diff || this.diff), { 'aria-label': '难度' }); s.onchange = () => { x.hero = s.value; x.skin = 0; this.comp(); }; q.onchange = () => { x.diff = q.value; }; const me = btn('我', 'b1 sm' + (x.me ? ' on' : ''), () => { const v = !x.me; c.teams.flat().forEach((y) => delete y.me); if (v) x.me = true; this.custom(); this.comp(); }); add(r, el('span', 'lab', POSITIONS[x.pos]), s, q, me); d.append(r); }); w.append(d); }); b.append(w); const s = el('div', 'set'), seg = (n, k, o) => P.row(s, n, P.seg(o, c[k], (v) => { c[k] = v; })); seg('初始金币', 'gold', [[600, '600'], [1000, '1000'], [3000, '3000'], [10000, '10000']]); seg('初始等级', 'level', [[1, '1'], [4, '4'], [8, '8'], [15, '15']]); seg('经济与经验', 'econ', [[1, '1×'], [1.5, '1.5×'], [2, '2×'], [3, '3×']]); seg('复活时间', 'respawn', [[0.3, '极短'], [0.8, '较短'], [1, '标准'], [1.5, '较长']]); seg('防御塔血量', 'tower', [[0.5, '50%'], [1, '标准'], [1.5, '150%']]); seg('游戏速度', 'speed', [[0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×']]); P.row(s, '野区', P.sw(c.jungle, (v) => { c.jungle = v; })); P.row(s, '小兵', P.sw(c.minions, (v) => { c.minions = v; })); add(s, el('div'), add(el('div', 'row'), btn('开始对战', 'b1 on', () => { P.hide(); this.start(); }), btn('重新随机阵容', 'b1', () => { this.cfg = null; this.roll(); this.custom(); this.comp(); }))); b.append(s); this.comp();
  }
  dispose() { this.stopDemo(true); this.ac.abort(); this.drop(); this.set.dispose(); for (const l of this.st.vfx.lights) l.t = 0; this.root.remove(); this.st.vfx.clear(); }
}
void THEMES; void bar;
