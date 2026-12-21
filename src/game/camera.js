/** Battle camera: lock / free / edge scroll / zoom / shake / spectator director / cinematics / third-person inspect. */
import * as T from 'three';
import { unitY } from '../render/terrain.js';
import { settings } from './settings.js';
import { HALF } from '../sim/map.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ease = (t) => t * t * (3 - 2 * t);
export class CameraRig {
  constructor(cam) { this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cam = cam; this.f = V(); this.yaw = 0; this.zoom = settings.zoom; this.z = this.zoom; this.sh = 0; this.look = V(); this.free = V(); this.mode = 'follow'; this.edge = [0, 0]; this.insp = 0; }
  reset(x, z, flip) { this.f.set(x, unitY(x, z), z); this.free.copy(this.f); this.yaw = flip ? Math.PI : 0; this.cine = null; this.kick=null; this.sh = 0; this.insp = 0; }
  shake(p, d = 0) { if (!this.reduce && settings.shake) this.sh = Math.min(1, this.sh + p * Math.max(0, 1 - d / 26)); }
  pan(dx, dz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.free.x = T.MathUtils.clamp(this.free.x + dx * c + dz * s, -HALF + 4, HALF - 4); this.free.z = T.MathUtils.clamp(this.free.z - dx * s + dz * c, -HALF + 4, HALF - 4); }
  jump(x, z) { this.free.x = T.MathUtils.clamp(x, -HALF, HALF); this.free.z = T.MathUtils.clamp(z, -HALF, HALF); }
  /** cinematic: [{p:[x,y,z], l:[x,y,z], t}] */
  play(keys, done) { this.cine = { keys, i: 0, t: 0, done, p: this.cam.position.clone(), l: this.look.clone() }; }
  update(dt, target, hero) {
    this.z += (this.zoom - this.z) * (1 - Math.exp(-dt * 9)); const C = this.cine;
    if (C) { const k = C.keys[C.i]; C.t += dt; const u = ease(Math.min(1, C.t / k.t)); this.cam.position.lerpVectors(C.p, V(...k.p), u); this.look.lerpVectors(C.l, V(...k.l), u); this.cam.lookAt(this.look); this.f.copy(this.look); this.f.y = 0; if (C.t >= k.t) { C.p.set(...k.p); C.l.set(...k.l); C.t = 0; if (++C.i >= C.keys.length) { C.i--; C.t = k.t; if (!C.fin) { C.fin = 1; C.done?.(); } } } this.applyShake(dt); return; }
    const tx = target ? target.x : this.free.x, tz = target ? target.z : this.free.z; if (target) this.free.set(tx, 0, tz); const k = 1 - Math.exp(-dt * (target ? 14 : 10)); this.f.x += (tx - this.f.x) * k; this.f.z += (tz - this.f.z) * k; this.f.y += (unitY(this.f.x, this.f.z) - this.f.y) * (1 - Math.exp(-dt * 5));
    const h = 18.6 * this.z, b = 14.6 * this.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); const P = V(this.f.x + s * b, this.f.y + h, this.f.z + c * b), L = V(this.f.x - s * 1.4, this.f.y + 0.6, this.f.z - c * 1.4); this.insp += ((this.wantInsp && hero ? 1 : 0) - this.insp) * (1 - Math.exp(-dt * 5)); if (this.insp > 0.01 && hero) { const d = hero.dir + (this.orbit || 0), e = this.insp; P.lerp(V(hero.x - Math.sin(d) * 6.2, hero.y + 3.1, hero.z - Math.cos(d) * 6.2), e); L.lerp(V(hero.x + Math.sin(d) * 3, hero.y + 1.7, hero.z + Math.cos(d) * 3), e); P.y = Math.max(P.y, unitY(P.x, P.z) + 0.8); } this.cam.position.copy(P); this.look.copy(L); this.cam.lookAt(L); this.applyShake(dt);
  }
  impact(hit,target) {
    if(this.reduce || !settings.shake || this.cine || this.insp>.15)return;
    if(this.kick && this.kick.t<.2)return;
    this.kick={...hit,t:0,point:V(target.x,hit.y+1.3,target.z)};
  }
  // Drift back through the rest pose once. Do not re-aim the targeting ray.
  applyShake(dt) {
    const k=this.kick;
    if(k){
      k.t+=dt;
      if(k.t>=.27 || !settings.shake)this.kick=null;
      else{
        const w=.19*k.power*Math.sin(39*k.t)*Math.exp(-15*k.t);
        this.cam.position.x+=k.x*w;this.cam.position.z+=k.z*w;
        this.cam.position.y+=w*.36;
      }
    }
    if (this.sh > 0.002) { const a = this.sh * this.sh * 0.75, t = performance.now() * 0.03; this.cam.position.x += Math.sin(t * 1.7) * a; this.cam.position.y += Math.sin(t * 2.3 + 1) * a; this.cam.position.z += Math.cos(t * 1.9) * a; this.sh *= Math.exp(-dt * 6); } this.cam.updateMatrixWorld(); }
  ripple(u) {
    u.w=0;
    const k=this.kick;
    if(!k || !settings.flash || !settings.shake)return;
    const p=(this.contactNDC??=V()).copy(k.point).project(this.cam);
    if(p.z<1 && p.z>-1 && Math.max(Math.abs(p.x),Math.abs(p.y))<1.)
      u.set(.5+.5*p.x,.5+.5*p.y,k.t/.27,k.power);
  }
  /** ray from screen pixel onto a horizontal plane */
  ground(px, py, y = 0) { const v = V((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); const o = this.cam.position; let t = v.y < -0.01 ? (y - o.y) / v.y : 200; let x = o.x + v.x * t, z = o.z + v.z * t; const g = unitY(x, z); if (Math.abs(g - y) > 0.1 && v.y < -0.01) { t = (g - o.y) / v.y; x = o.x + v.x * t; z = o.z + v.z * t; } return { x, z }; }
  project(x, y, z, out) { const v = this._v ??= V(); v.set(x, y, z).project(this.cam); out.x = (v.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - v.y * 0.5) * innerHeight; out.on = v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.15 && v.y < 1.2; return out; }
}
