/** Ground skill indicators: cast range, direction arrow, target circle, unit lock, move marker. */
import * as T from 'three';
import { groundY, shared } from './terrain.js';
const mat = (fs, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: o.dt ?? true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { c: { value: new T.Color(0x6fe4ff) }, time: shared.time, a: { value: 1 }, sz: { value: new T.Vector2(1, 1) }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float time,a,t; uniform vec2 sz; ${fs}` });
const plane = (s = 24) => new T.PlaneGeometry(1, 1, s, s).rotateX(-Math.PI / 2);
export class Indicator {
  constructor(scene) {
    this.g = new T.Group(); scene.add(this.g); const mk = (fs, seg) => { const m = new T.Mesh(plane(seg), mat(fs)); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; this.g.add(m); return m; };
    const C = 'vec2 q=u*2.-1.; float d=length(q); if(d>1.) discard; float w=2.2/sz.x;';
    this.range = mk(`void main(){ ${C} float e=smoothstep(1.-w*1.6,1.-w*.8,d)*smoothstep(1.,1.-w*.3,d); float an=atan(q.y,q.x); e*=.65+.35*sin(an*40.+time*2.); gl_FragColor=vec4(c*1.2,(e*.75+smoothstep(.8,1.,d)*.10+.03)*a); }`, 40);
    this.circle = mk(`void main(){ ${C} float e=smoothstep(1.-w*2.6,1.-w*1.4,d)*smoothstep(1.,1.-w*.4,d); float an=atan(q.y,q.x)/6.2832; float r2=smoothstep(w,0.,abs(d-.72))*step(.45,fract(an*8.+time*.15)); float x=smoothstep(w*.8,0.,min(abs(q.x),abs(q.y)))*step(d,.22); gl_FragColor=vec4(c*1.5,(e+r2*.6+x*.8+.16+.12*d)*a); }`, 24);
    this.arrow = mk(`void main(){ float L=sz.y,W=sz.x; float y=(1.-u.y)*L; float x=abs(u.x-.5)*W; y=u.y*L; float hl=min(1.8,L*.3); float hw=W*.5; float sh=hw*.72; float ed; if(y<L-hl){ ed=sh-x; } else { float k=(L-y)/hl; ed=hw*k-x; } if(ed<0.) discard; float e=smoothstep(.16,.05,ed); float fl=.5+.5*sin(y*2.4-time*9.); gl_FragColor=vec4(c*1.5,(.17+.14*fl*smoothstep(0.,L,y)+e*.75)*smoothstep(0.,.8,y)*a); }`, 30);
    this.lock = mk(`void main(){ ${C} float an=atan(q.y,q.x)/6.2832; float s=abs(fract(an*4.+time*.25)-.5); float e=smoothstep(.12,.05,abs(d-.84))*step(.16,s); gl_FragColor=vec4(c*1.6,e*a); }`, 8);
    this.move = mk(`void main(){ ${C} float p=t; float e=smoothstep(.16,.02,abs(d-(1.-p)*.8)); float ch=0.; for(int i=0;i<4;i++){ float an=float(i)*1.5708+.785; vec2 r=mat2(cos(an),-sin(an),sin(an),cos(an))*q; float y=r.y-(.25+.5*(1.-p)); ch+=step(abs(y)+abs(r.x)*.9,.14); } gl_FragColor=vec4(c*1.6,(e*.8+min(1.,ch))*(1.-p)); }`, 4); this.mt = 9;
  }
  put(m, x, z, w, l, ry = 0) { m.visible = true; m.material.uniforms.sz.value.set(w, l); const p = m.geometry.attributes.position, b = (m.userData.b ??= p.array.slice()), c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < p.count; i++) { const a = b[i * 3] * w, q = b[i * 3 + 2] * l, X = x + a * c + q * s, Z = z - a * s + q * c; p.setXYZ(i, X, groundY(X, Z) + 0.1, Z); } p.needsUpdate = true; }
  /** kind: dir | point | self | unit */
  skill(o, hx, hz, k, aim, target, ok) { const c = ok ? 0x5fdcff : 0xff5a46, g = this; g.hide(); for (const m of [g.range, g.circle, g.arrow, g.lock]) m.material.uniforms.c.value.set(c); const R = k.range || k.r || 0; if (R && R < 30) g.put(g.range, hx, hz, R * 2, R * 2); if (k.tt === 'dir') { const L = Math.min(R || 6, 24), dx = aim.dx, dz = aim.dz, W = Math.max(1.3, (k.w || 0.8) * 2); g.put(g.arrow, hx + dx * L * 0.5, hz + dz * L * 0.5, W, L, Math.atan2(dx, dz) + Math.PI); } else if (k.tt === 'point') g.put(g.circle, aim.x, aim.z, (k.r || 2) * 2, (k.r || 2) * 2); else if (k.tt === 'unit' && target) g.put(g.lock, target.x, target.z, target.r * 4 + 1, target.r * 4 + 1); void o; }
  hide() { for (const m of [this.range, this.circle, this.arrow, this.lock]) m.visible = false; }
  moveTo(x, z, atk) { this.move.material.uniforms.c.value.set(atk ? 0xff5a46 : 0x7dffb0); this.put(this.move, x, z, 2, 2); this.mt = 0; }
  update(dt) { this.mt += dt * 2.4; this.move.visible = this.mt < 1; this.move.material.uniforms.t.value = Math.min(1, this.mt); }
}
