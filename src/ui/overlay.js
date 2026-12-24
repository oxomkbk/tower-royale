/** Canvas layer for world-anchored UI: health bars, names, damage numbers. */
import { settings } from '../game/settings.js';
import { unitY } from '../render/terrain.js';
const COL = { phys: ['#fff0c8', '#ff9a3c'], magic: ['#f2e6ff', '#a274ff'], true: ['#ffffff', '#c9dbe6'], heal: ['#eaffea', '#43e07c'], gold: ['#fff6c9', '#f2b632'], crit: ['#fff3b0', '#ff4a1c'], hurt: ['#ffd0c0', '#ff2f1f'] };
const NAME = '"Microsoft YaHei","PingFang SC",sans-serif';
const OWN = ['#9bf6c8','#39d69e','#16895f'], ALLY = ['#aeedff','#44c3f9','#247aad'], FOE = ['#ffb89f','#f56648','#b33627'];
export class Overlay {
  constructor(m, host) { this.m = m; this.c = document.createElement('canvas'); this.c.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:-1'; host.append(this.c); this.g = this.c.getContext('2d'); this.nums = []; this.o = {}; this.lag = new Map(); this.size(); this.rs = () => this.size(); addEventListener('resize', this.rs); }
  size() { const d = Math.min(2, devicePixelRatio || 1); this.d = d; this.c.width = innerWidth * d; this.c.height = innerHeight * d; this.c.style.width = innerWidth + 'px'; this.c.style.height = innerHeight + 'px'; this.k = Math.max(0.72, Math.min(1.2, innerHeight / 900)); }
  num(x, y, z, txt, type, big, me) { if (!settings.dmgNum) return; if (this.nums.length > 34) this.nums.shift(); const last = this.nums.findLast?.((n) => n.type === type && !n.big && !big && n.t < 0.28 && Math.hypot(n.x - x, n.z - z) < 0.6 && typeof txt === 'number' && typeof n.v === 'number'); if (last) { last.v += txt; last.t = Math.min(last.t, 0.06); return; } this.nums.push({ x, y, z, v: txt, type, big, me, t: 0, dx: (Math.random() - 0.5) * 46, dy: Math.random() * 14 }); }
  text(g, s, x, y, c, w = 3) { g.lineWidth = w; g.strokeStyle = 'rgba(3,9,14,.88)'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
  plate(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  frame(dt) {
    const { m, g, o, k } = this, cam = m.cam, sim = m.sim, U = m.st.units; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); if (this.hidden) return; g.textAlign = 'center'; g.textBaseline = 'middle'; const zs = k * Math.max(0.78, Math.min(1.15, 1 / Math.sqrt(cam.z))), BK = 'rgba(8,13,18,.88)'; const HS = []; const px = (v) => Math.round(v * this.d) / this.d;
    for (const u of sim.units) {
      if (!u.alive || !(m.reveal || m.see(u)) || u.f.untarget) continue; if (Math.hypot(u.x - cam.f.x, u.z - cam.f.z) > 34 * cam.z + 6) continue; const hero = u.kind === 'hero', e = hero ? U.heroes.get(u.id) : U.mobs.get(u.id); if (hero && e && !e.m.group.visible) continue; const x = e?.x ?? u.x, z = e?.z ?? u.z, y = (hero ? e?.y : unitY(x, z)) + U.headY(u); cam.project(x, y, z, o); if (!o.on) continue;
      const ally = m.team === null ? u.team === 0 : u.team === m.team, r = Math.max(0, u.hp / u.maxHp); let L = this.lag.get(u.id); if (L === undefined) L = r; L = L > r ? Math.max(r, L - dt * Math.max(0.35, (L - r) * 2.5)) : r; this.lag.set(u.id, L); const tc = ally ? '#4fb0ee' : '#e8583c';
      if (hero) { HS.push({ u, r, L, ally, x: o.x, y: o.y, own: u === m.me || (!m.me && u === m.follow) }); continue; }
      if (u.kind === 'tower' || u.kind === 'monster') { if (u.kind === 'monster' && r > 0.999 && !u.aggro) continue; const big = u.epic || u.kind === 'tower', safe = u.kind === 'tower' && !sim.towerVulnerable(u); if (safe && r > 0.999) continue; const W = (u.epic ? 190 : u.kind === 'tower' ? 124 : 70) * zs, H = (big ? 8 : 5) * zs, X = px(o.x - W / 2), Y = px(o.y); g.fillStyle = BK; this.plate(g, X - 1.5, Y - 1.5, W + 3, H + 3, 2.5); g.fillStyle = '#f4ead8'; g.fillRect(X, Y, W * L, H); g.fillStyle = safe ? '#8b98a1' : u.kind === 'monster' ? '#e2ad4e' : tc; g.fillRect(X, Y, W * r, H); if (big && r < 0.999) { g.font = `600 ${13 * zs}px system-ui`; this.text(g, `${u.epic ? u.name + '  ' : ''}${Math.ceil(u.hp)}`, o.x, Y - 10 * zs, '#f1eee6'); } } else { if (ally && r > 0.999) continue; const W = (u.type === 'super' ? 56 : 40) * zs, H = 4 * zs, X = px(o.x - W / 2), Y = px(o.y); g.fillStyle = BK; g.fillRect(X - 1, Y - 1, W + 2, H + 2); g.fillStyle = tc; g.fillRect(X, Y, W * r, H); }
    }
    // hero plates: nearest to the camera keeps its place, the ones behind step up instead of overlapping; your own is drawn last
    HS.sort((a, b) => b.y - a.y); const W = 112 * zs, H = 10 * zs, top = settings.names ? 31 * zs : 15 * zs; for (let i = 1; i < HS.length; i++) for (let j = 0; j < i; j++) if (Math.abs(HS[i].x - HS[j].x) < W * 1.12 && HS[i].y > HS[j].y - top - 8 * zs && HS[i].y < HS[j].y + top) HS[i].y = HS[j].y - top - 8 * zs; HS.sort((a, b) => a.own - b.own);
    for (const { u, L, ally, x: ox, y: oy, own } of HS) {
      const X = px(ox - W / 2 + 10 * zs), Y = px(oy - H), sh = u.buffs.reduce((a, b) => a + (b.shield > 0 ? b.shield : 0), 0), tot = Math.max(u.maxHp, u.hp + sh), HH = H + (u.maxMp ? 5 * zs : 0), me = u === m.me, q = 20 * zs; g.fillStyle = BK; this.plate(g,X - q - 2,Y - 2,W + q + 4,HH + 4,3);
      const selected=u===m.target&&m.t<m.targetT+4;
      if(own||selected){
        const tint=own?(u.hp<u.maxHp*.32?'#ff9e6c':'#ffe4a5'):ally?ALLY[0]:FOE[0];
        g.strokeStyle=tint;g.lineWidth=1.3;g.stroke();
        // A physical marker remains legible even if names are disabled or
        // the hero is silenced. Its silhouette differs for self and target.
        const left=X+W+3*zs,middle=Y+HH*.5;
        g.beginPath();
        if(own){
          g.moveTo(left,middle-7*zs);
          g.lineTo(left+8*zs,middle);
          g.lineTo(left,middle+7*zs);
          g.lineTo(left+2.5*zs,middle);
        }else{
          g.moveTo(left+8*zs,middle-7*zs);
          g.lineTo(left,middle);
          g.lineTo(left+8*zs,middle+7*zs);
          g.lineTo(left+6*zs,middle);
        }
        g.closePath();g.strokeStyle='#051327';g.lineWidth=2;g.stroke();g.fillStyle=tint;g.fill();
      }
      const c = me ? OWN : ally ? ALLY : FOE; g.fillStyle = '#f4ead8'; g.fillRect(X, Y, W * L * (u.maxHp / tot), H); const gr = g.createLinearGradient(0, Y, 0, Y + H); gr.addColorStop(0, c[0]); gr.addColorStop(.36, c[1]); gr.addColorStop(1, c[2]); g.fillStyle = gr; g.fillRect(X, Y, (W * u.hp) / tot, H); if (sh > 0) { g.fillStyle = '#e6eef4'; g.fillRect(X + (W * u.hp) / tot, Y, (W * sh) / tot, H); } g.fillStyle = 'rgba(4,9,13,.55)'; for (let h = 1000; h < tot; h += 1000) g.fillRect(px(X + (W * h) / tot), Y, 1, H * 0.6);
      if (u.maxMp) { g.fillStyle = '#4a8fd0'; g.fillRect(X, Y + H + 1.5, (W * u.mp) / u.maxMp, 3 * zs); } const R = 12 * zs, cx = X - q/2 - 2, cy = Y + HH/2;
      g.fillStyle = '#061825'; g.strokeStyle = own ? '#ffde94' : c[1]; g.lineWidth = Math.max(1,zs * 1.5);
      g.beginPath(); g.arc(cx,cy,R,0,Math.PI * 2); g.fill(); g.stroke();
      g.font = `700 ${Math.max(10,13*zs)}px system-ui`; g.fillStyle = own ? '#ffe4a5' : '#fff'; g.fillText(u.level,cx,cy+.5);
      const cc = u.f.stun ? '眩晕' : u.f.root ? '禁锢' : u.f.silence ? '沉默' : ''; if (cc) { g.font = `600 ${15 * zs}px "PingFang SC",sans-serif`; this.text(g, cc, X + W / 2 - q / 2, Y - 11 * zs, '#ffd67e'); } else if (settings.names) { g.font = `600 ${Math.max(11,14*zs)}px ${NAME}`; this.text(g, u.name, X + W / 2 - q / 2, Y - 12 * zs, own ? '#ffe5a3' : ally ? '#d6f5ff' : '#ffded3', 3); }
      if (u.recall) { const p = (sim.time - u.recall.start) / 6; g.fillStyle = BK; g.fillRect(X, Y + HH + 5, W, 4); g.fillStyle = '#8fe0ff'; g.fillRect(X, Y + HH + 5, W * p, 4); }
    }
    if (this.lag.size > 240) this.lag.clear();
    if (!settings.dmgNum) this.nums.length = 0; for (const n of this.nums) { n.t += dt; const life = n.big ? 1 : 0.8, p = n.t / life; cam.project(n.x, n.y, n.z, o); if (!o.on) continue; const s = (n.big ? 30 : n.me ? 20 : 18) * zs * (n.t < 0.12 ? 1.7 - n.t * 5.8 : 1); g.globalAlpha = Math.max(0, Math.min(1, (1 - p) * 2.6)); g.font = `800 ${s}px "Avenir Next","Helvetica Neue",system-ui`; const v = typeof n.v === 'number' ? (n.type === 'heal' ? '+' : '') + Math.round(n.v) : n.v, C = n.me && n.type !== 'heal' ? COL.hurt : n.big ? COL.crit : COL[n.type] || COL.true, x = o.x + n.dx * Math.min(1, p * 2.2), y = o.y - 16 - n.dy - 54 * zs * (1 - (1 - p) ** 2); g.lineWidth = 4.5; g.strokeStyle = 'rgba(26,8,2,.92)'; g.lineJoin = 'round'; g.strokeText(v, x, y); const q = g.createLinearGradient(0, y - s * 0.4, 0, y + s * 0.4); q.addColorStop(0.15, C[0]); q.addColorStop(0.85, C[1]); g.fillStyle = q; g.fillText(v, x, y); } this.nums = this.nums.filter((n) => n.t < (n.big ? 1 : 0.8)); g.globalAlpha = 1;
  }
  dispose() { removeEventListener('resize', this.rs); this.c.remove(); }
}
