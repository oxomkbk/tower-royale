/** Ground marks under units: soft contact shadow for everyone, a thin team ring for heroes, a brighter ring with a heading notch for the hero you control or watch. */
import * as T from 'three';
import { unitY } from './terrain.js';
const CAP = 160, C = { me: new T.Color('#ffe3a0'), ally: new T.Color('#4fb4f0'), foe: new T.Color('#f0553a') };
export class Marks {
  constructor(scene) {
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.a = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.b = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.c = new T.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); const G = new T.InstancedBufferGeometry(); G.index = g.index; G.setAttribute('position', g.attributes.position); for (const [k, v] of [['a', this.a], ['b', this.b], ['c', this.c]]) { v.setUsage(T.DynamicDrawUsage); G.setAttribute(k, v); } G.instanceCount = 0; this.g = G;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 a,b; attribute vec3 c; varying vec2 p; varying vec4 B; varying vec3 col; void main(){ p=position.xz*a.w*2.; B=b; col=c; gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(p.x,.09,p.y),1.); }',
      // b: x ring radius (0 = none), y strength, z heading, w shadow radius
      fragmentShader: `
        varying vec2 p;
        varying vec4 B;
        varying vec3 col;
        void main(){
          float r=length(p), aa=fwidth(r)+.001;
          float sh=.62*(1.-smoothstep(.02,B.w,r));
          float k=0., shine=0.;
          if(B.x>0.){
            bool tracked=B.y>.8;
            float width=tracked?.049:.036;
            k=(1.-smoothstep(width-aa*.5,width+aa,abs(r-B.x)))*B.y;
            k+=.084*B.y*smoothstep(B.x*.67,B.x,r)*step(r,B.x);
            if(tracked){
              vec2 h=vec2(sin(B.z),cos(B.z));
              vec2 q=vec2(dot(p,h),dot(p,vec2(h.y,-h.x)));
              float s=abs(q.y),d=q.x-B.x-.108;
              float pointer=max(-d,s-(.32-d)*.66);
              k=max(k,1.-smoothstep(-aa,aa,pointer));
              vec2 rim=abs(q);
              float gap=max(rim.x,rim.y);
              float wing=1.-smoothstep(.99,1.12,gap);
              float edge=abs(r-B.x-.128);
              k+=.68*wing*(1.-smoothstep(.009,.024+aa,edge));
              shine=.24*exp(-abs(r-B.x)*11.)+k*k*.21;
              float cut=abs(s-B.x-.14)+abs(q.x)*.64;
              shine+=.94*(1.-smoothstep(.06,.08+aa,cut));
              sh+=.54*(1.-smoothstep(.064,.19,abs(r-B.x)));
            }
          }
          k=min(k,1.);
          gl_FragColor=vec4(col*(k*.95+shine),max(sh*(1.-k),k*.85));
        }` });
    this.m = new T.Mesh(G, m); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  update(heroes, mobs, team, focusUnit, me) {
    let n = 0; const put = (x, z, half, ring, str, yaw, sh, c) => { if (n >= CAP) return; this.a.setXYZW(n, x, unitY(x, z), z, half); this.b.setXYZW(n, ring, str, yaw, sh); this.c.setXYZ(n, c.r, c.g, c.b); n++; };
    for (const e of heroes) { const u = e.u; if (!e.m.group.visible || e.dead || !u.alive) continue; const own = u === me || (!me && u === focusUnit), foe = team === null || team === undefined ? u.team === 1 : u.team !== team; put(e.x, e.z, 1.8, u.f?.stealth ? 0 : 1.11, own ? 1 : 0.7, e.dir, 1.38, u === me ? C.me : foe ? C.foe : C.ally); }
    for (const m of mobs) if (m.seen && !m.die && m.x !== undefined) put(m.x, m.z, 1.2, 0, 0, 0, m.u.kind === 'monster' ? Math.min(2.2, (m.u.r || 0.8) * 1.3) : 0.72, C.ally);
    this.g.instanceCount = n; for (const b of [this.a, this.b, this.c]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } this.m.visible = n > 0;
  }
}
