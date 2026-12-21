/** Building blocks for hero spell identity: engraved seals, ribbon trails, after-images and ultimate signatures. */
import * as T from 'three';
const TAU = Math.PI * 2;
/** seal layer and motif per hero */
export const SEAL = { lingxiao: 0, yueying: 1, xingli: 2, zhuguang: 3, zhenyue: 4, lingxi: 5, yanhuang: 6, jianchen: 7, leisun: 8, xuanming: 9 };
const DEFS = [['龍', 'scale', '乾坤震巽坎離艮兌'], ['月', 'moon', '朔弦望晦影夜寂寒'], ['星', 'star', '角亢氐房心尾箕斗'], ['日', 'ray', '晨曦旭昭陽曜輝光'], ['嶽', 'hex', '岱華衡恆嵩山河鎮'], ['水', 'lotus', '滄瀾潮汐淵澤雨露'], ['炎', 'flame', '焚熾熔燁焰烈煌燼'], ['劍', 'blade', '天地玄黃宇宙洪荒'], ['雷', 'bolt', '霆霹靂震驚電光鳴'], ['冰', 'flake', '霜雪凜寒冬凝凍冽']];
let seals = null;
export function sealTexture() {
  if (seals) return seals; const S = 1024, N = DEFS.length, out = new Uint8Array(S * S * N), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), F = '"STKaiti","KaiTi","Songti SC","SimSun",serif';
  DEFS.forEach(([core, motif, ring], L) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.scale(S / 2, S / 2); g.strokeStyle = g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const circ = (r, w, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.globalAlpha = 1; }, around = (n, f, o = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + o) / n) * TAU); f(i); g.restore(); } }, path = (p, fill, w = 0.008) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) g.fill(); else { g.lineWidth = w; g.stroke(); } }, txt = (s, y, px) => { g.save(); g.translate(0, y); g.scale(1 / 200, 1 / 200); g.font = `700 ${px * 200}px ${F}`; g.fillText(s, 0, 0); g.restore(); };
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(0.55, 'rgba(255,255,255,.02)'); gr.addColorStop(0.93, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.fillStyle = '#fff';
    circ(0.965, 0.016); circ(0.935, 0.005, 0.8); circ(0.77, 0.008); circ(0.745, 0.004, 0.7); around(8, (i) => txt(ring[i], -0.852, 0.135)); around(8, () => { g.beginPath(); g.arc(0, -0.852, 0.02, 0, 7); g.fill(); for (const s of [-1, 1]) path([[s * 0.04, -0.852], [s * 0.075, -0.868], [s * 0.11, -0.852], [s * 0.075, -0.836]], 1); }, 0.5); around(72, (i) => { g.globalAlpha = i % 6 ? 0.45 : 1; g.fillRect(-0.002, -0.965, 0.004, i % 6 ? 0.016 : 0.03); });
    if (motif === 'scale' || motif === 'hex') { around(8, (i) => { const yin = (i * 5 + L) % 8; for (let k = 0; k < 3; k++) { const y = -0.69 + k * 0.045; if ((yin >> k) & 1) g.fillRect(-0.09, y, 0.18, 0.024); else { g.fillRect(-0.09, y, 0.078, 0.024); g.fillRect(0.012, y, 0.078, 0.024); } } }); path(Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8 + 1 / 16) * TAU) * 0.56, Math.sin((i / 8 + 1 / 16) * TAU) * 0.56])); if (motif === 'hex') around(8, () => path([[-0.12, -0.36], [0, -0.53], [0.12, -0.36]])); else around(16, () => { g.lineWidth = 0.006; g.beginPath(); g.arc(0, -0.43, 0.09, Math.PI, TAU); g.stroke(); }); }
    if (motif === 'star') { for (const o of [0, 0.5]) around(8, () => path([[0, -0.72], [0.045, -0.46], [0, -0.4], [-0.045, -0.46]], !o), o); for (let k = 0; k < 2; k++) path(Array.from({ length: 4 }, (_, i) => [Math.cos(((i + k / 2) / 4) * TAU) * 0.58, Math.sin(((i + k / 2) / 4) * TAU) * 0.58])); around(28, (i) => { g.beginPath(); g.arc(0, -0.62 - ((i * 7) % 5) * 0.022, 0.006 + (i % 3) * 0.004, 0, 7); g.fill(); }, 0.3); }
    if (motif === 'moon') { around(8, (i) => { g.beginPath(); g.arc(0, -0.62, 0.075, 0, 7); g.lineWidth = 0.006; g.stroke(); g.beginPath(); const k = Math.cos((i / 8) * TAU) * 0.075; g.arc(0, -0.62, 0.075, -Math.PI / 2, Math.PI / 2); g.ellipse(0, -0.62, Math.abs(k), 0.075, 0, Math.PI / 2, -Math.PI / 2, k > 0); g.fill(); }); around(3, () => { g.beginPath(); g.arc(0, -0.1, 0.42, -2.5, -0.64); g.arc(0, 0.02, 0.44, -0.8, -2.34, true); g.fill(); }); }
    if (motif === 'ray') { around(24, (i) => path([[-0.022, -0.46], [0, i % 2 ? -0.6 : -0.73], [0.022, -0.46]], i % 2 === 0)); circ(0.44, 0.012); }
    if (motif === 'lotus') for (const [n, r0, r1, w] of [[12, 0.4, 0.73, 0.13], [8, 0.22, 0.52, 0.14]]) around(n, () => { g.lineWidth = 0.009; g.beginPath(); g.moveTo(0, -r0); g.bezierCurveTo(w, -r0 - 0.08, w, -r1 + 0.1, 0, -r1); g.bezierCurveTo(-w, -r1 + 0.1, -w, -r0 - 0.08, 0, -r0); g.stroke(); g.globalAlpha = 0.14; g.fill(); g.globalAlpha = 1; });
    if (motif === 'flame') around(12, (i) => { const k = i % 2 ? 0.8 : 1; g.beginPath(); g.moveTo(-0.07, -0.44); g.bezierCurveTo(-0.14 * k, -0.58, 0.02, -0.6, 0.03, -0.73 * k - 0.0); g.bezierCurveTo(0.12, -0.6, 0.02, -0.55, 0.07, -0.44); g.closePath(); g.globalAlpha = i % 2 ? 0.5 : 1; g.fill(); g.globalAlpha = 1; });
    if (motif === 'blade') { around(8, () => path([[-0.022, -0.3], [-0.022, -0.63], [0, -0.73], [0.022, -0.63], [0.022, -0.3]], 1)); around(8, () => path([[-0.07, -0.4], [0.07, -0.4], [0.05, -0.375], [-0.05, -0.375]], 1)); around(8, () => path([[-0.01, -0.36], [0, -0.6], [0.01, -0.36]], 0, 0.005), 0.5); }
    if (motif === 'bolt') around(8, (i) => path([[0.03, -0.73], [-0.05, -0.55], [0.005, -0.56], [-0.03, -0.38], [0.06, -0.6], [0.005, -0.59]], i % 2 === 0));
    if (motif === 'flake') around(6, () => { g.lineWidth = 0.014; g.beginPath(); g.moveTo(0, -0.28); g.lineTo(0, -0.73); for (const y of [-0.42, -0.53, -0.63]) for (const s of [-1, 1]) { g.moveTo(0, y); g.lineTo(s * 0.09, y - 0.07); } g.stroke(); });
    circ(0.31, 0.009); circ(0.285, 0.004, 0.7); g.globalAlpha = 0.9; txt(core, 0.012, 0.36); g.globalAlpha = 1;
    const d = g.getImageData(0, 0, S, S).data, o = L * S * S; for (let i = 0; i < S * S; i++) out[o + i] = d[i * 4];
  });
  const t = new T.DataArrayTexture(out, S, S, N); t.format = T.RedFormat; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return (seals = t);
}
const NZ = `float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;
/** camera-independent ribbon that follows a moving point */
export class Ribbon {
  constructor(scene, time) { const N = (this.N = 26), g = new T.BufferGeometry(), uv = [], ix = []; this.p = new Float32Array(N * 6); for (let i = 0; i < N; i++) { uv.push(i / (N - 1), 0, i / (N - 1), 1); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); } } g.setAttribute('position', (this.at = new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage))); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.tangent = new T.BufferAttribute(new Float32Array(N*6),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('axis',this.tangent);
    this.u = { c: { value: new T.Color() }, c2: { value: new T.Color() }, a: { value: 1 }, time, s: { value: 0 } }; this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: this.u, vertexShader: `
      attribute vec3 axis; varying vec2 v;
      void main(){
        v=uv;
        vec4 p=viewMatrix*vec4(position,1.);
        vec3 d=mat3(viewMatrix)*axis;
        vec2 tangent=d.xy-p.xy*d.z/min(-.001,p.z);
        vec2 normal=vec2(-tangent.y,tangent.x)/max(.0001,length(tangent));
        p.xy+=normal*(uv.y-.5)*length(axis);
        gl_Position=projectionMatrix*p;
      }`, fragmentShader: `varying vec2 v; uniform vec3 c,c2; uniform float a,time,s; ${NZ} void main(){ float k=1.-v.x, signedD=v.y*2.-1., d=abs(signedD);
      float drift=12.*v.x+time*6.+s;
      float grain=vn(vec2(v.x*7.+time*9.+s,v.y*4.));
      float core=1.-smoothstep(.01,.26*k+.07,d);
      float thread=abs(signedD+.54*sin(drift));
      float cord=exp(-thread*24.);
      float ripples=exp(-abs(signedD-.64*sin(drift+1.14))*22.);
      float beads=exp(-30.*abs(fract(drift*.67)-.5))*exp(-thread*7.);
      float mist=pow(max(0.,1.-d),1.76)*(.32+grain*.47);
      float edge=exp(-36.*abs(d-.84));
      float al=(core*.93+mist+.56*cord+.49*ripples+.21*edge+.79*beads)*k*a;
      vec3 col=mix(c,c2,.91*core*k);
      col=mix(col,vec3(1.42,.82,.245),clamp(.59*cord+.38*beads,0.,1.));
      gl_FragColor=vec4(col*al,min(.88,al*.37)); }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); this.H = []; for (let i = 0; i < N; i++) this.H.push(new T.Vector3()); }
  start(x, y, z, w, c, c2, get) { this.u.c.value.copy(c); this.u.c2.value.copy(c2); this.u.a.value = 1; this.u.s.value = Math.random() * 99; this.w = w; this.get = get; this.out = 0; this.m.visible = true; for (const h of this.H) h.set(x, y, z); this.acc = 0; return this; }
  update(dt) { const q = this.out ? null : this.get?.(); if (!q) { this.out += dt; this.u.a.value = Math.max(0, 1 - this.out / 0.25); if (this.out > 0.25) { this.m.visible = false; return false; } } const H = this.H; this.acc += dt; if (q) { if (this.acc > 0.014) { this.acc = 0; const l = H.pop(); l.copy(q); H.unshift(l); } else H[0].copy(q); } else if (this.acc > 0.014) { this.acc = 0; const l = H.pop(); l.copy(H[0]); H.unshift(l); } const p=this.p, tangent=this.tangent.array;
    let sx=1,sy=0,sz=0;
    for(let i=0;i<this.N;i++) {
      const a=H[Math.max(0,i-1)], b=H[Math.min(this.N-1,i+1)];
      const dx=a.x-b.x, dy=a.y-b.y, dz=a.z-b.z, l=Math.sqrt(dx*dx+dy*dy+dz*dz);
      if(l>.001){sx=dx/l;sy=dy/l;sz=dz/l;}
      const w=this.w*(1-i/this.N*.81)*1.26;
      for(let j=0;j<2;j++){
        const n=i*6+j*3;
        p[n]=H[i].x;p[n+1]=H[i].y;p[n+2]=H[i].z;
        tangent[n]=sx*w;tangent[n+1]=sy*w;tangent[n+2]=sz*w;
      }
    }
    this.at.needsUpdate=true;
    this.tangent.needsUpdate=true;
    return true; }
}
/** frozen translucent copy of a hero's current pose (shadow clones, dash after-images) */
const ghostMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: true, side: T.FrontSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { c: { value: new T.Color() }, c2: { value: new T.Color() }, a: { value: 1 } }, vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN,vV; varying float vy; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 w=modelMatrix*vec4(transformed,1.); vy=w.y; vec4 m=viewMatrix*w; vN=normalize((viewMatrix*modelMatrix*vec4(objectNormal,0.)).xyz); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`, fragmentShader: 'varying vec3 vN,vV; varying float vy; uniform vec3 c,c2; uniform float a; void main(){ float f=pow(max(0.,1.-abs(dot(normalize(vN),normalize(vV)))),1.5); float al=(.26+f*.95+.12*sin(vy*26.))*a; gl_FragColor=vec4(mix(c,c2,f*.7)*al,al*.55); }' });
export class Ghosts {
  constructor(scene) { this.s = scene; this.L = []; this.free = []; }
  /** M = HeroModel; mat optionally relocates the pose in world space */
  add(M, c, c2, life = 0.4, a = 1, mat = null) { if (!M?.group.visible || this.L.length > 16) return; const n = M.skel.bones.length; let g = this.free.pop(); if (!g) { g = { mat: ghostMat(), meshes: [] }; for (let i = 0; i < 4; i++) { const m = new T.SkinnedMesh(undefined, g.mat); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.bindMode = 'detached'; m.renderOrder = 5; m.visible = false; m.raycast = () => {}; m.morphTargetInfluences = [0, 0, 0, 0]; m.morphTargetDictionary = {}; this.s.add(m); g.meshes.push(m); } } if (!g.sk || g.n !== n) { g.sk?.dispose(); g.sk = new T.Skeleton(Array.from({ length: n }, () => new T.Bone())); g.sk.update = () => {}; g.sk.computeBoneTexture(); g.n = n; } M.skel.update(); g.sk.boneMatrices.set(M.skel.boneMatrices.subarray(0, n * 16)); g.sk.boneTexture.needsUpdate = true; let i = 0; for (const s of M.meshes) { if (s.name === 'eyes') continue; const m = g.meshes[i++]; if (!m) break; m.geometry = s.geometry; m.skeleton = g.sk; m.bindMatrix.identity(); m.bindMatrixInverse.identity(); if (mat) m.matrixWorld.copy(mat); else m.matrixWorld.identity(); m.visible = true; } for (; i < 4; i++) g.meshes[i].visible = false; g.mat.uniforms.c.value.copy(c); g.mat.uniforms.c2.value.copy(c2); g.t = 0; g.life = life; g.a = a; this.L.push(g); }
  update(dt) { for (let i = this.L.length - 1; i >= 0; i--) { const g = this.L[i]; g.t += dt; const k = 1 - g.t / g.life; if (k <= 0) { for (const m of g.meshes) m.visible = false; this.free.push(g); this.L.splice(i, 1); } else g.mat.uniforms.a.value = g.a * k; } }
  clear() { for (const g of this.L) { for (const m of g.meshes) m.visible = false; this.free.push(g); } this.L.length = 0; }
}
/* ---------- special geometry ---------- */
const sheet = (n, f) => { const p = [], uv = [], ix = []; for (let i = 0; i <= n; i++) for (const v of [0, 1]) { p.push(...f(i / n, v)); uv.push(i / n, v); } for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
export const helixGeo = (turns = 1.6, w = 0.16) => sheet(64, (k, v) => { const a = k * TAU * turns, r = 1 - k * 0.35; return [Math.cos(a) * r, k + (v - 0.5) * w * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.1)), Math.sin(a) * r]; });
export const lotusGeo = () => { const P = [], N = [], U = [], I = []; for (const [n, o, r, h, tilt] of [[8, 0, 1, 0.55, 0.2], [8, 0.5, 0.72, 0.8, 0.5], [6, 0.2, 0.42, 0.95, 0.9]]) for (let i = 0; i < n; i++) { const a = ((i + o) / n) * TAU, b = P.length / 3; for (let u = 0; u <= 7; u++) for (let v = 0; v <= 4; v++) { const k = u / 7, s = v / 2 - 1, w = 0.34 * r * Math.sin(Math.PI * Math.pow(k, 0.75)) + 0.004, rr = 0.1 + k * r * (1 - tilt * k * 0.4), y = h * k * k + s * s * 0.1 * Math.sin(k * 3.1), x = s * w; P.push(Math.cos(a) * rr - Math.sin(a) * x, y, Math.sin(a) * rr + Math.cos(a) * x); U.push(v / 4, k); } for (let u = 0; u < 7; u++) for (let v = 0; v < 4; v++) { const q = b + u * 5 + v; I.push(q, q + 1, q + 5, q + 5, q + 1, q + 6); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); void N; return g; };
export const peakGeo = () => { const n = 22, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z), R = Math.abs(Math.sin(a * 3.5 + 1)) * 0.3 + Math.abs(Math.sin(a * 7)) * 0.12; p.setY(i, Math.max(0, (1 - d) * (1.35 + R) - R * d * 0.6 + Math.sin(x * 11 + z * 7) * 0.05 * (1 - d)) * 1.3); if (d > 1) p.setXYZ(i, x / d, 0, z / d); } g.computeVertexNormals(); return g; };
/* ---------- ultimate signatures: played on the cast, e.t seconds before release ---------- */
const V = (x, y, z) => new T.Vector3(x, y, z);
export function signature(v, id, h, e, y) {
  const x = h.x, z = h.z, [c, c2, tr] = v.colors(h.u), dir = Math.atan2(e.dx || Math.sin(h.dir), e.dz || Math.cos(h.dir)), fx = Math.sin(dir), fz = Math.cos(dir), at = () => ({ x: h.x, z: h.z }), seal = SEAL[id];
  v.flourish(2,x,y+.11,z,3.3,Math.max(.8,e.t+.44),c,h.u.team);
  v.disc('seal', x, z, 3.3, { c, c2: tr, seal, dur: Math.max(0.95, e.t + 0.6), follow: at }); v.light(x, y + 2.5, z, c, 55, 0.7);
  switch (id) {
    case 'lingxiao': v.helix(x, y, z, 2.1, 5.5, '#ffb52e', '#fff3c0', { dur: 0.75 }); v.helix(x, y, z, 1.6, 4.5, c, '#fff', { dur: 0.75, ry: 3 }); v.wall(x, z, dir, 2.6, seal, '#ffc24a', '#fff', 0.8, 1.2); break;
    case 'yueying': for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.5; v.clone(h, 0.5 + i * 0.06, 0.85, Math.sin(a) * 1.5, Math.cos(a) * 1.5, a); } v.burst(x, y + 1, z, { n: 18, c, type: 13, s: 0.6, sp: 7, life: 0.6 }); break;
    case 'xingli': v.helix(x, y, z, 1.8, 5, c, '#fff', { dur: 0.9 }); v.wall(x, z, dir, 2.5, seal, c, '#ffe9a6', 1, 1.1); v.burst(x, y, z, { n: 34, c, c2: '#ffe9a6', type: 4, s: 0.45, sp: 1.5, vy: 6, life: 1, r: 2 }); break;
    case 'zhuguang': v.wall(x, z, dir, 2.8, seal, '#ffb02e', '#fff3c0', 0.9, 1.5); v.burst(x + fx, y + 1.6, z + fz, { n: 30, c: '#ffc84a', c2: '#fff', type: 1, s: 0.5, sp: -9, r: 0.2, life: 0.5, drag: 0.5 }); break;
    case 'zhenyue': v.dust(x, z, 3); v.burst(x, y, z, { n: 20, c: '#8a7a62', type: 14, s: 0.35, s1: 0.2, sp: 5, vy: 7, g: -18, life: 0.9, alpha: 1, k: 0.9, r: 1.4 }); v.peak(x, z, e, c, tr); break;
    case 'lingxi': v.lotus(x, y, z, 4.6, '#38d8d0', '#ffd0e4', 1.7); v.helix(x, y, z, 2.2, 4, '#7dffe8', '#fff', { dur: 1 }); break;
    case 'yanhuang': v.phoenixRise(x, y, z, dir, c); v.helix(x, y, z, 2, 5, '#ff6a1c', '#ffe08a', { dur: 0.8 }); v.burst(x, y, z, { n: 26, c: '#ff6a1c', c2: '#ffd36b', type: 3, s: 1, s1: 0.2, vy: 5, sp: 1.4, life: 0.8, r: 1.5 }); break;
    case 'jianchen': v.wall(x, z, dir, 2.4, seal, c, '#fff', 1.9, 1.2); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.34; v.hoverSword(h, dir, Math.sin(a) * 2.7, 1.5 + Math.cos(a) * 1.9, i * 0.04, 1.7); } break;
    case 'leisun': for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; v.bolt(V(x + Math.cos(a) * 1.2, y + 12, z + Math.sin(a) * 1.2), V(x + Math.cos(a) * 2.8, y, z + Math.sin(a) * 2.8), c, { w: 0.6, dur: 0.3, delay: i * 0.05 }); } v.wall(x, z, dir, 2.3, seal, c, '#fff07a', 1, 1); break;
    case 'xuanming': v.helix(x, y, z, 2.2, 4.5, c, '#fff', { dur: 1 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; v.spikes(x + Math.cos(a) * 2.4, z + Math.sin(a) * 2.4, 0.2, 1, 'ice', { s: 0.8, dur: 1, delay: i * 0.02 }); } break;
  }
}
/** lighter per-skill accent */
export function accent(v, id, h, e, y) { const [c, c2, tr] = v.colors(h.u); v.flourish(2,h.x,y+.08,h.z,1.55,.47,c,h.u.team,.68); v.disc('seal', h.x, h.z, 1.55, { c, c2: tr, seal: SEAL[id], dur: Math.max(0.45, e.t + 0.25), a: 0.8, follow: () => ({ x: h.x, z: h.z }) }); if (e.t > 0.1) v.burst(h.x, y + 1.2, h.z, { n: 10, c, c2, type: 0, s: 0.35, sp: -3, r: 1.1, life: 0.35, drag: 0.2 }); }
