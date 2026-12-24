/** Input: classic mouse MOBA, WASD action and touch schemes, all funnelled into simulation commands. */
import { settings, save } from './settings.js';
import { SPELLS } from '../data/rules.js';
const SIG = { sigAttack: 'attack', sigRetreat: 'retreat', sigHelp: 'help', sigGather: 'gather' };
export class Controls {
  constructor(m, cv) {
    this.m = m; this.cv = cv; this.mx = innerWidth / 2; this.my = innerHeight / 2; this.down = new Set(); this.btn = {}; this.aim = null; this.hover = null; this.ac = new AbortController(); const o = { signal: this.ac.signal }, on = (t, n, f, x) => t.addEventListener(n, f, { ...o, ...x }); this.ptr = new Map(); this.joy = null; this.dirSent = false; this.inside = true;
    on(window, 'keydown', (e) => this.key(e)); on(window, 'keyup', (e) => this.keyUp(e)); on(window, 'blur', () => this.release()); on(window, 'contextmenu', (e) => e.preventDefault()); on(document, 'mouseleave', () => { this.inside = false; }); on(document, 'mouseenter', () => { this.inside = true; });
    on(window, 'pointermove', (e) => { if (e.pointerType === 'touch') { this.touchMove(e); return; } this.mx = e.clientX; this.my = e.clientY; this.inside = true; if (this.btn[1]) { const k = 0.045 * m.cam.z; this.unlock(); m.cam.pan(-e.movementX * k, -e.movementY * k); } if (m.cam.wantInsp && this.btn[0]) m.cam.orbit = (m.cam.orbit || 0) - e.movementX * 0.006; });
    on(cv, 'pointerdown', (e) => this.pd(e)); on(window, 'pointerup', (e) => this.pu(e)); on(window, 'pointercancel', (e) => this.pu(e)); on(cv, 'wheel', (e) => { e.preventDefault(); this.zoom(Math.sign(e.deltaY) * Math.min(0.09, Math.abs(e.deltaY) * 0.0016 + 0.02)); }, { passive: false });
  }
  get scheme() { return settings.scheme; } get me() { return this.m.me; }
  map() { return settings.keys[settings.scheme === 'action' ? 'action' : 'classic']; }
  zoom(d) { const c = this.m.cam; c.zoom = Math.max(0.5, Math.min(this.m.me ? 1.4 : 2.4, c.zoom + d)); if (this.m.me) { settings.zoom = c.zoom; clearTimeout(this.zs); this.zs = setTimeout(() => save('zoom'), 400); } }
  unlock() { if (!this.m.me) { this.m.specMode = 'free'; this.m.ui?.specChanged?.(); } else if (settings.locked) { settings.locked = false; save('locked'); this.m.ui?.toast('镜头已解锁，按空格回到英雄'); } }
  release() { this.down.clear(); this.btn = {}; this.aim = null; this.hold = false; this.m.ind.hide(); this.m.cam.wantInsp = false; if (this.dirSent) { this.m.cmd({ t: 'dir', dx: 0, dz: 0 }); this.dirSent = false; } this.m.ui?.board?.(false); }
  act(code) { const K = this.map(); for (const a in K) if (K[a] === code) return a; return null; }
  key(e) {
    if(this.m.ended){
      if(!e.repeat&&['Enter','Space','Escape'].includes(e.code)&&this.m.ui?.fin){
        e.preventDefault();this.m.ui.showReport();
      }
      return;
    }
    if(this.act(e.code) && !e.repeat) this.m.skipFlyIn();
    if (e.target.matches?.('input,select,textarea') && e.code !== 'Escape') return; const a = this.act(e.code), ui = this.m.ui; if (e.code === 'Escape') { if (this.aim) this.cancel(); else ui?.escape(); e.preventDefault(); return; } if (!a) { if (!this.m.me && /^Digit/.test(e.code)) ui?.specKey?.(+e.code.slice(5)); return; } e.preventDefault(); if (e.repeat || this.down.has(a)) return; this.down.add(a);
    if (a === 'focus') { this.hold = true; if (!this.m.me) { this.m.specMode = 'follow'; ui?.specChanged?.(); } return; } if (a === 'board') { ui?.board(true); return; } if (a === 'lock') { settings.locked = !settings.locked; save('locked'); ui?.toast(settings.locked ? '镜头已锁定' : '镜头已解锁'); return; } if (a === 'inspect') { this.m.cam.wantInsp = true; this.m.cam.orbit = 0; return; }
    if (!this.me) return; const s = /^(skill|spell)(\d)$/.exec(a); if (s) { const i = +s[2]; if (s[1] === 'skill' && (e.ctrlKey || e.altKey || (!this.me.skills[i] && this.me.points))) { ui.learn(i); return; } this.begin(s[1], i); return; }
    if (a === 'recall') this.m.cmd({ t: 'recall' }); if (a === 'shop') ui.shop(); if (a === 'quickbuy') ui.quickBuy(); if (a === 'stop') this.m.cmd({ t: 'stop' }); if (a === 'aa') this.m.cmd({ t: 'aa' }); if (a === 'amove') { this.amove = true; ui.cursor('atk'); } if (SIG[a]) { const g = this.cursor(); this.m.cmd({ t: 'signal', kind: SIG[a], x: g.x, z: g.z }); }
  }
  keyUp(e) { const a = this.act(e.code); if (!a) return; this.down.delete(a); if (a === 'focus') this.hold = false; if (a === 'board') this.m.ui?.board(false); if (a === 'inspect') this.m.cam.wantInsp = false; const s = /^(skill|spell)(\d)$/.exec(a); if (s && this.aim && this.aim.k === s[1] && this.aim.i === +s[2] && settings.cast === 'release') this.fire(); }
  def(k, i) { if (k === 'skill') return this.me.hero.skills[i]; const s = SPELLS[this.me.spells[i]]; return s && { ...s, tt: s.target || 'self', w: 0.7, r: s.range }; }
  ready(k, i) { const u = this.me, s = this.m.sim; return u.alive && (k === 'skill' ? u.skills[i] > 0 && u.cds[i] <= s.time + 0.25 && u.mp >= s.skillCost(u, i) : u.spellCd[i] <= s.time); }
  begin(k, i) { const d = this.def(k, i); if (!d || !this.me.alive) return; if (!this.ready(k, i)) { this.m.ui.deny(k, i); return; } if (d.tt === 'self' || settings.cast === 'quick') { this.aim = { k, i, d }; if (d.tt === 'self' && settings.cast !== 'quick' && d.range > 1 && k === 'skill') { this.aim.flash = 0.25; } this.fire(); return; } this.aim = { k, i, d }; }
  cancel() { this.aim = null; this.amove = false; this.m.ind.hide(); this.m.ui?.cursor(''); }
  cursor() { return this.m.cam.ground(this.mx, this.my, this.m.cam.f.y); }
  /** resolve the point / direction / unit the current aim refers to */
  resolve(d, v) {
    const u = this.me, p = this.m.heroPos(u); let g = v ? (v.l > 0.12 ? { x: p.x + v.x * (d.range || 6), z: p.z + v.z * (d.range || 6) } : null) : this.cursor(); let t = null; const s = this.m.sim, R = (d.range || 6) + 1.5;
    if (d.tt === 'unit' || !g) { let b = 1e9; for (const h of s.heroes) { if (!h.alive || (d.ally ? h.team !== u.team : h.team === u.team || !s.canSee(u.team, h))) continue; const dh = Math.hypot(h.x - p.x, h.z - p.z); if (dh > R && (!g || d.tt !== 'unit')) continue; const q = g ? Math.hypot(h.x - g.x, h.z - g.z) : dh + h.hp / h.maxHp * 2; if (q < b) { b = q; t = h; } } if (!g) g = t ? { x: t.x, z: t.z } : { x: p.x + Math.sin(u.dir) * (d.range || 6), z: p.z + Math.cos(u.dir) * (d.range || 6) }; if (d.tt === 'unit' && t && !v && Math.hypot(t.x - g.x, t.z - g.z) > 5 && d.ally) t = u; }
    let dx = g.x - p.x, dz = g.z - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (d.tt === 'point' && l > d.range) g = { x: p.x + dx * d.range, z: p.z + dz * d.range }; return { x: g.x, z: g.z, dx, dz, id: t?.id, t };
  }
  fire(v) { const a = this.aim; if (!a) return; const r = this.resolve(a.d, v ?? a.v); this.aim = null; this.m.ind.hide(); const ok = a.k === 'skill' ? this.m.cmd({ t: 'cast', slot: a.i, x: r.x, z: r.z, id: a.d.tt === 'unit' ? r.id : undefined }) : this.m.cmd({ t: 'spell', slot: a.i, x: r.x, z: r.z }); if (!ok && a.k === 'spell') this.m.ui.toast('附近没有可用目标'); this.dirSent = null; return ok; }
  pick() { // unit under cursor
    const g = this.cursor(), s = this.m.sim; let b = 1e9, r = null; for (const u of s.units) { if (!u.alive || u === this.me || u.f.untarget || !this.m.see(u)) continue; const p = u.kind === 'tower' ? 2.2 : u.r + 0.75, d = Math.min(Math.hypot(u.x - g.x, u.z - g.z), Math.hypot(u.x - g.x, u.z - 1 - g.z)) - p; const w = d + (this.me && u.team === this.me.team ? 1 : 0) - (u.kind === 'hero' ? 0.6 : 0); if (d < 0 && w < b) { b = w; r = u; } } return r;
  }
  pd(e) {
    this.m.skipFlyIn();
    this.m.app.audio?.unlock(); this.m.ui?.closePopups?.(); if (e.pointerType === 'touch') { this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); } if (!this.m.me && this.ptr.size === 1) { this.mx = e.clientX; this.my = e.clientY; } return; } this.mx = e.clientX; this.my = e.clientY; this.btn[e.button] = true; if (e.button === 1) { e.preventDefault(); return; }
    if (!this.me) { if (e.button === 0) { const u = this.pick(); if (u?.kind === 'hero') { this.m.follow = u; this.m.specMode = 'follow'; this.m.ui?.specChanged?.(); } else this.btn[1] = true; } return; }
    if (this.aim) { if (e.button === 0) this.fire(); else this.cancel(); this.btn[e.button] = false; return; } if (this.m.cam.wantInsp) return;
    if (e.button === 2 || (e.button === 0 && this.amove)) { if (this.scheme === 'action' && e.button === 2) return; this.order(true, e.button === 0); this.amove = false; this.m.ui.cursor(''); return; } if (e.button === 0) { const u = this.pick(); if (this.scheme === 'action') this.lmb(); else if (u) { this.m.target = u; this.m.targetT = this.m.t + 4; } }
  }
  order(first, am) { const u = this.pick(), g = this.cursor(); if (u && u.team !== this.me.team && first) { this.m.cmd({ t: 'attack', id: u.id }); this.m.target = u; this.m.targetT = this.m.t; this.m.ind.moveTo(u.x, u.z, true); } else { this.m.cmd({ t: am ? 'amove' : 'move', x: g.x, z: g.z }); if (first) this.m.ind.moveTo(g.x, g.z, am); } this.ot = 0.14; }
  lmb() { const u = this.pick(); if (u && u.team !== this.me.team && !this.joyOn()) this.m.cmd({ t: 'attack', id: u.id }); else this.m.cmd({ t: 'aa' }); this.at = 0.25; }
  joyOn() { const d = this.down; return d.has('up') || d.has('down') || d.has('left') || d.has('right') || !!this.joy; }
  pu(e) { if (e.pointerType === 'touch') { this.ptr.delete(e.pointerId); this.pinch = null; return; } this.btn[e.button] = false; if (!this.m.me) this.btn[1] = false; }
  touchMove(e) { const p = this.ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.zoom((this.pinch - d) * 0.003); this.pinch = d; } else if (!this.m.me || !settings.locked) { if (!this.m.me) this.unlock(); this.m.cam.pan(-dx * 0.06 * this.m.cam.z, -dy * 0.06 * this.m.cam.z); } }
  update(dt) {
    const m = this.m, me = this.me; if (m.ended || m.paused) return; const ui = m.ui?.blocking;
    if (me && !ui && this.btn[2] && this.scheme !== 'action' && !this.aim) { this.ot -= dt; if (this.ot <= 0 && !(me.order.type === 'attack')) this.order(false); } if (me && this.btn[0] && this.scheme === 'action' && !this.aim) { this.at -= dt; if (this.at <= 0) this.lmb(); }
    if (me) { let x = 0, z = 0; if (this.scheme === 'action') { const d = this.down; x = (d.has('right') ? 1 : 0) - (d.has('left') ? 1 : 0); z = (d.has('down') ? 1 : 0) - (d.has('up') ? 1 : 0); } if (this.joy) { x = this.joy.x; z = this.joy.z; } if (x || z) { const k = x.toFixed(2) + z.toFixed(2); if (this.dirSent !== k || (me.order.type !== 'dir' && !me.order.back && !me.cast && !me.wind)) { m.cmd({ t: 'dir', dx: x, dz: z }); this.dirSent = k; } } else if (this.dirSent) { m.cmd({ t: 'dir', dx: 0, dz: 0 }); this.dirSent = false; } }
    const free = !me ? m.specMode === 'free' : !settings.locked && !this.hold; if (this.scheme !== 'mobile' && settings.edge && this.inside && document.hasFocus() && !ui) { const b = 10, ex = this.mx < b ? -1 : this.mx > innerWidth - b ? 1 : 0, ey = this.my < b ? -1 : this.my > innerHeight - b ? 1 : 0; if ((ex || ey) && free) { const s = 34 * dt * settings.camSpeed * m.cam.z; m.cam.pan(ex * s, ey * s); } } this.hT = (this.hT || 0) - dt; if (this.hT <= 0 && this.scheme !== 'mobile') { this.hT = 0.08; this.hover = this.pick(); m.ui?.cursor(this.amove || (this.hover && me && this.hover.team !== me.team) ? 'atk' : this.aim ? 'aim' : ''); }
  }
  aimFrame() { const a = this.aim; if (!a || !this.me?.alive) { if (!a) this.m.ind.hide(); else this.cancel(); return; } const p = this.m.heroPos(this.me), r = this.resolve(a.d, a.v); this.m.ind.skill(this.m, p.x, p.z, a.d, r, r.t, !a.cancel && this.ready(a.k, a.i)); }
  dispose() { this.ac.abort(); this.m.ind.hide(); }
}
