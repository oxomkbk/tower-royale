/** Application shell: boot, lobby <-> match flow, main loop. */
import './ui/style.css';
import './ui/menu.css';
import './ui/hud.css';
import './ui/gallery.css';
import './ui/draft.css';
import './wild/wild.css';
import { Expedition } from './wild/expedition.js';
import { el, add } from './ui/dom.js';
import { loadAssets } from './render/assets.js';
import { initCreatures } from './render/creatures.js';
import { THEMES } from './render/world.js';
import { Photography } from './game/photography.js';
import { Stage } from './game/stage.js';
import { Match } from './game/match.js';
import { settings, addRecord } from './game/settings.js';
import { Lobby } from './ui/lobby.js';
import { Home } from './ui/home.js';
import { ornaments, emblem } from './ui/ornament.js';
import { Hud, warmWatchCards } from './ui/hud.js';
import { Panels } from './ui/panels.js';
import { Results } from './ui/results.js';
import { makePortraits, loadPortraits, portrait } from './ui/portrait.js';
import { spellIcon } from './ui/icons.js';
import { Audio } from './audio/audio.js';
import { HEROES } from './data/heroes.js';
import { MODES, DIFFICULTY, POSITIONS } from './data/rules.js';
const tick = () => new Promise((r) => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(() => setTimeout(f)); setTimeout(f, 60); });
class App {
  constructor() { ornaments(); this.ui = document.getElementById('ui'); this.timers = []; this.audio = new Audio(); this.tip = { e: null, show: (h, a) => { const t = (this.tip.e ??= add(document.body, el('div', 'panel tipb')).lastChild); t.style.cssText = 'position:fixed;z-index:50;max-width:310px;padding:10px 14px;font-size:13px;line-height:1.6;pointer-events:none'; t.innerHTML = h; const r = a.getBoundingClientRect(), b = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, r.x + r.width / 2 - b.width / 2)) + 'px'; t.style.top = (r.y - b.height - 14 > 0 ? r.y - b.height - 14 : r.bottom + 10) + 'px'; }, hide: () => { if (this.tip.e) this.tip.e.style.display = 'none'; } }; }
  async boot() {
    const L = el('div#load', '', emblem(120) + '<h1>苍澜神域</h1><div class="sub">山河为局 · 五方争锋</div><div class="lb"><b></b></div><div class="ls">正在加载</div>'); this.ui.append(L, el('div', 'rot', '请横屏游玩')); const p = (v, t) => { L.querySelector('b').style.width = v * 100 + '%'; const line=L.querySelector('.ls'); if(t) line.textContent=t;line.dataset.percent=Math.round(100*v)+'%'; }; const c = document.createElement('canvas'); c.tabIndex = -1; document.getElementById('stage').append(c);
    try { this.stage = new Stage(c); } catch (e) { p(0, '无法启动：浏览器未启用 WebGL 2 硬件加速'); console.error(e); return; } this.stage.onLost = () => { this.ui.append(L); L.classList.remove('out'); p(0, '图形设备已重置，正在恢复'); };
    try { const ids = Object.keys(HEROES), portraitsReady=loadPortraits(ids); await loadAssets((v) => p(v * 0.5, '正在加载模型与贴图')); p(0.5, '正在生成战场生灵'); await tick(); await initCreatures(); let n = 0; await this.stage.init(async (t) => { p(Math.min(0.86, 0.5 + ++n * 0.03), typeof t === 'string' ? t : '正在构建峡谷'); await tick(); }); this.panels = new Panels(this); p(.92, '正在召集英雄'); await portraitsReady;
      const missing = ids.filter(id => !portrait.has(id));
      for (const id of missing) { await tick(); this.portraits([[id, 0]]); }
      if (ids.includes(settings.last.hero) && settings.last.skin) this.portraits([[settings.last.hero, settings.last.skin]]);
     } catch (e) { console.error(e); p(1, '加载失败：' + e.message + '。请刷新页面重试'); return; }
    p(1, '准备就绪'); this.photo=new Photography(this); this.lobby = new Home(this); this.audio.music('lobby'); this.lastT = performance.now(); this.loop(this.lastT); await tick(); L.classList.add('out'); setTimeout(() => L.remove(), 800); window.__app = this; this.ready = true;
  }
  portraits(l) { makePortraits(this.stage, l); }
  /** match-scoped timers on game (not wall) time so pausing is safe */
  later(t, fn, m) { this.timers.push({ t, fn, m }); }
  loop = (now) => {
    requestAnimationFrame(this.loop); if (this.stage.lost) return; const cap = settings.fps ? 1000 / settings.fps - 1.5 : 0; const ms = now - this.lastT; if (ms < cap) return; this.lastT = now; if (document.hidden) return; this.step(ms);
  };
  step(ms) {
    if (this.wild) {
      if (!this.busy) this.wild.frame(ms);
      return;
    }
    const dt = Math.min(0.1, ms / 1000); if (this.busy) return; if (ms < 400 && (this.match || this.lobby?.set || this.lobby?.tour || this.lobby?.m)) this.stage.measure(ms);
    if(this.photo?.active && !this.match){this.photo.frame(dt);return}
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; if (q.m?.dead) { this.timers.splice(i, 1); continue; } q.t -= dt; if (q.t <= 0) { this.timers.splice(i, 1); q.fn(); } } this.audio.frame(dt, this.match); if (this.match && !this.results) this.match.frame(dt); else if (this.results) this.results.frame(dt); else this.lobby?.frame(dt);
  }
  demoMatch(sim) { const st = this.stage, m = Object.create(Match.prototype); Object.assign(m, { app: { audio: null, later() {} }, st, sim, me: null, team: null, kind: 'demo', see: () => true, cam: { shake() {}, f: { x: 0, z: 0 } }, focus: { x: 0, y: 0, z: 0 }, t: 0, dispose() { st.units.clear(); st.vfx.clear(); } }); return m; }
  async play(cfg, kind = 'play') {
    if (this.busy) return; if(this.photo?.active)this.photo.exit(); this.busy = true; this.results?.dispose(); this.results = null; this.lobby?.dispose(); this.lobby = null; this.match?.ui?.dispose(); this.match?.dispose(); this.match = null; this.timers = []; this.panels.hide(); this.cfg = cfg; this.kind = kind; const T = cfg.teams.map((t) => t), V = el('div#vs'), card = (x) => { const h = HEROES[x.hero]; return `<div class="vc ${x.human && kind !== 'replay' ? 'me' : ''}" style="background-image:url(${portrait(x.hero, x.skin || 0)});animation-delay:${Math.random() * 0.2}s"><div><b>${h.name}</b><small>${h.title}</small><small>${POSITIONS[x.pos]} · ${x.human ? '玩家' : 'AI ' + (DIFFICULTY[x.diff || cfg.difficulty]?.name || '')}</small><span class="row" style="margin-top:4px">${(x.spells || h.spells).map((s) => `<i class="ico" style='background-image:${spellIcon(s)}'></i>`).join('')}</span></div></div>`; };
    const key = settings.theme === 'auto' ? (cfg.themeKey ??= Object.keys(THEMES)[(Math.random() * Object.keys(THEMES).length) | 0]) : settings.theme; for (const x of cfg.teams.flat()) { this.portraits([[x.hero, x.skin || 0]]); } V.innerHTML = `<div class="tm">${T[0].map(card).join('')}</div><div class="vsm"><span>${MODES[cfg.mode].name}</span><div class="lb"><i></i></div><b>对决</b><div class="lb"><i></i></div><span>${THEMES[key].name}</span></div><div class="tm r">${T[1].map(card).join('')}</div>`; this.ui.append(V); const bars = V.querySelectorAll('.lb i'), pr = (v) => bars.forEach((b) => { b.style.width = v * 100 + '%'; }); const t0 = performance.now(); await tick(); await tick(); if (this.stage.world.themeKey !== key) await this.stage.setTheme(key); pr(0.2); await tick();
    const m = new Match(this, cfg, kind);
    const cards = m.me ? null : warmWatchCards(m.sim.heroes);
    let n = 0;
    await m.load(async () => { pr(Math.min(0.95, 0.2 + ++n * 0.03)); await tick(); });
    await cards;
    this.match = m; m.ui = new Hud(this, m); m.start(m.ui); this.stage.ft.length = 0; m.frame(0.001); m.frame(0.001); pr(1); this.audio.music('battle'); this.audio.setHeat(0); const left = 2200 - (performance.now() - t0); if (left > 0) await new Promise((r) => setTimeout(r, left)); V.classList.add('out'); setTimeout(() => V.remove(), 650); this.lastT = performance.now(); this.busy = false; this.stage.canvas.focus?.({ preventScroll: true });
  }
  finish(m) { if (this.match !== m || this.results) return; if(this.photo?.active)this.photo.exit(); m.ui?.dispose(); m.ui = null; m.ctl?.dispose(); m.ctl = null; if (m.kind === 'play' && m.me && !m.sim.mode.training) { const r = m.sim.ratings().find((x) => x.id === m.me.id), s = m.me.st; addRecord({ at: Date.now(), hero: m.me.hero.id, mode: m.cfg.mode, diff: m.cfg.difficulty, win: m.sim.over.winner === m.team, k: s.k, d: s.d, a: s.a, score: r.score, mvp: !!r.mvp, dmg: s.heroDmg, t: m.sim.over.t }); } this.results = new Results(this, m); }
  restart() { const c = this.cfg; this.play({ ...c, replayLog: undefined, seed: (Math.random() * 2 ** 31) | 0 }, this.kind === 'replay' ? 'play' : this.kind); }
  replay(m) { const log = m.sim.log || m.cfg.replayLog; this.play({ ...m.cfg, replayLog: log, speed: 1 }, 'replay'); }
  toLobby() { if(this.photo?.active)this.photo.exit(); this.results?.dispose(); this.results = null; this.match?.ui?.dispose(); this.match?.dispose(); this.match = null; this.timers = []; this.panels.hide(); this.lobby?.dispose(); this.lobby = new Home(this); this.audio.music('lobby'); }
  enterWild() {
    if (this.busy || this.match || this.wild) return;
    this.lobby?.dispose(); this.lobby = null;
    this.panels.hide(); this.tip.hide(); this.audio.unlock();
    this.wild = new Expedition(this);
    this.lastT = performance.now();
  }
  leaveWild() {
    this.wild?.dispose(); this.wild = null;
    this.toLobby();
  }
  openSelect(mode) { this.lobby?.dispose(); this.lobby = new Lobby(this); if (mode) this.lobby.setMode(mode); }
  async askQuit() { if (await this.panels.confirm('退出对局', '当前对局不会保存，也不会计入战绩。', '退出', '继续战斗')) this.toLobby(); }
  async askMode(mode) { if (this.match && !(await this.panels.confirm('切换模式', `离开当前对局并进入${MODES[mode].name}？`, '前往', '取消'))) return; if (this.match) this.toLobby(); else this.panels.hide(); this.openSelect(mode); }
  schemeChanged() { const m = this.match; if (m?.ui) { m.ui.dispose(); m.ui = new Hud(this, m); } }
}
const app = new App(); window.__app = app;
app.boot().then(() => {
  if (app.ready && location.hash === '#wild') app.enterWild();
});
