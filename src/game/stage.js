/** Owns the WebGL renderer, the battlefield scene, post pipeline, quality control and frame statistics. */
import * as T from 'three';
import { World } from '../render/world.js';
import { Pipeline } from '../render/pipeline.js';
import { Vfx } from '../render/vfx.js';
import { UnitsView } from '../render/units.js';
import { SIZE } from '../sim/map.js';
import { shared } from '../render/terrain.js';
import { settings, onSettings } from './settings.js';

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = false; r.setPixelRatio(1);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(38, 1, 0.5, 620); this.pipe = new Pipeline(r); this.time = 0; this.dyn = 1; this.ft = []; this.stat = { fps: 0, ms: 0, cpu: 0, calls: 0, tris: 0, low: 0 };
    this.fow = new Uint8Array(SIZE * SIZE * 4).fill(255); this.fowF = new Float32Array(SIZE * SIZE).fill(255); this.fowT = new T.DataTexture(this.fow, SIZE, SIZE); this.fowT.magFilter = this.fowT.minFilter = T.LinearFilter; this.fowT.needsUpdate = true; this.pipe.u.tFow.value = this.fowT;
    addEventListener('resize', () => this.resize()); onSettings((c) => c === 'gfx' && this.applyGfx());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  }
  async init(step) { this.world = new World(this.scene, this.r); this.pipe.world = this.world; await this.world.build(step); this.vfx = new Vfx(this.scene); this.pipe.lights=this.vfx.lights; this.vfx.onSplash = (x, z, r) => this.world.water.ripple(x, z, Math.min(2.4, r * 0.5)); this.units = new UnitsView(this.scene, this.vfx, this.world); await this.setTheme(settings.theme==='auto' ? 'aurora' : settings.theme); this.applyGfx(); }
  async setTheme(k) { await this.world.setTheme(k); this.world.grade(this.pipe.u); this.baseExp = this.pipe.u.exposure.value; this.exposure(); this.capture = true; }
  /** top-down render of the finished battlefield, used as the tactical map */
  mapShot(N = 512) {
    if (this.mapC && this.mapK === this.world.themeKey) return this.mapC; const r = this.r, p = new Pipeline(r), q = this.pipe.u, rt = new T.WebGLRenderTarget(N, N), cam = new T.OrthographicCamera(-72, 72, 72, -72, 1, 200); for (const k of ['exposure', 'sat', 'contrast']) p.u[k].value = q[k].value; p.u.tint.value.copy(q.tint.value); p.u.tFow.value = this.fowT; p.u.haze.value = 0; p.u.vig.value = 0; p.u.exposure.value *= 1.05; p.samples = 4; p.ao = false; p.bloomOn = false; p.setSize(N, N); cam.position.set(0, 120, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const hid = []; for (const x of [this.units.heroes, this.units.mobs]) void x; for (const m of this.vfx.s.children) if (m.renderOrder >= 4 && m.renderOrder <= 10 && m.visible) { hid.push(m); m.visible = false; }
    this.world.update(0.01, new T.Vector3(), this.time); r.shadowMap.needsUpdate = true; p.render(this.scene, cam, rt); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(null); for (const m of hid) m.visible = true; p.dispose(); rt.dispose(); const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); this.mapK = this.world.themeKey; return (this.mapC = c);
  }
  exposure() { this.pipe.u.exposure.value = this.baseExp * settings.exposure; }
  applyGfx() {
    const g = settings.gfx, p = this.pipe, w = this.world; p.useAir = g.env > 0; p.samples = g.aa; shared.msaa.value = g.aa > 0 ? 1 : 0; p.bloomOn = g.bloom; p.u.tBloom.value = null; p.ao = !!g.ao; p.w = 0; const sh = [[0, 26], [1024, 26], [2048, 30], [4096, 34]][g.shadow]; w.sun.castShadow = g.shadow > 0; if (g.shadow) w.setShadow(sh[0], sh[1]); w.foliage.grass.traverse((m) => { if (m.isInstancedMesh) { m.userData.n ??= m.count; m.count = Math.floor(m.userData.n * g.grass); } });
    w.water.mat.uniforms.refl.value = g.water ? 1 : 0.35; w.weather=g.env; w.shower.geometry.instanceCount=g.env>1?1600:1000;
    w.petals.visible = g.env > 0; w.flies.visible = g.env > 0; if(w.spirits) w.spirits.visible=g.env>0; this.units.charShadow = g.char > 1; for (const e of this.units.heroes.values()) for (const m of e.m.meshes) m.castShadow = g.char > 1; this.vfx.q = g.particles; this.vfx.flash = settings.flash; this.r.shadowMap.needsUpdate = true; this.dyn = 1; this.exposure(); this.resize(true);
  }
  showcase(active) {
    if (!!this.showing === active) return;
    this.showing = active;
    this.ft.length = 0;
    this.resize();
  }
  resize(force) {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    const res = Math.min(dpr, settings.gfx.res);
    // The isolated hero stage is cheap. Keep costume details smooth on 1x displays.
    const detail = this.showing && settings.preset === 'smart' && settings.gfx.dyn && res === 1
      ? Math.max(1, Math.min(1.35, Math.sqrt(2.55e6 / (w*h)))) : res;
    const k = detail * this.dyn; this.r.setSize(Math.round(w * k), Math.round(h * k), false); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (force) this.pipe.w = 0; this.pipe.setSize(Math.round(w * k), Math.round(h * k)); this.scale = k; }
  /** eased fog of war from the simulation's vision grid; null = fully revealed */
  fog(grid, dt) { const a = this.fowF, o = this.fow, k = 1 - Math.exp(-dt * 6); if (grid) for (let i = 0; i < a.length; i++) { a[i] += ((grid[i] ? 255 : 0) - a[i]) * k; o[i * 4] = a[i]; } this.pipe.u.fowOn.value = grid ? 1 : 0; if (grid) this.fowT.needsUpdate = true; }
  frame(dt, focus, battleStep) {
    this.fi = (this.fi || 0) + 1; const sm = this.r.shadowMap; sm.autoUpdate = false; if (this.shadowEvery === 1 || this.fi % 2 === 0 || this.world.focus.distanceToSquared(focus) > 1) sm.needsUpdate = true; /* shadow depth refreshes every other frame */
    const t0 = performance.now(); this.time += dt; this.cam.updateMatrixWorld(); this.world.update(dt, focus, this.time, this.cam, battleStep); this.pipe.u.time.value = this.time; shared.hero.value?.copy?.(focus);
    if(this.capture){
      this.capture=false;this.capT=this.time;
      this.world.water.capture(this.r,this.scene);
    }else if(settings.gfx.water===2&&this.time-(this.capT||0)>20&&
      (!sm.needsUpdate||this.shadowEvery===1||this.fi%4===1)){
      // Fit one face between shadow passes instead of six scenes at once.
      if(this.world.water.refreshFace(this.r,this.scene))this.capT=this.time;
    }
    this.r.info.reset();
    this.world.visibility.before(this.cam,this.world.sunDir,this.world.sun.castShadow);
    try{ this.pipe.render(this.scene,this.cam); }
    finally{ this.world.visibility.after(); }
    this.stat.calls = this.r.info.render.calls; this.stat.tris = this.r.info.render.triangles; this.stat.cpu += (performance.now() - t0 - this.stat.cpu) * 0.08;
  }
  /** real frame-time tracking + dynamic resolution for the smart preset */
  measure(ms) { const f = this.ft; f.push(ms); if (f.length < 45) return; const s = [...f].sort((a, b) => a - b), avg = f.reduce((a, b) => a + b) / f.length, med = s[s.length >> 1]; this.stat.ms = avg; this.stat.fps = 1000 / avg; this.stat.low = 1000 / s[Math.floor(s.length * 0.97)]; f.length = 0; if (!settings.gfx.dyn || document.hidden || !document.hasFocus()) return; if (this.rest > 0) { this.rest--; return; } const tgt = 1000 / (settings.fps || 60); let d = this.dyn; if (med > tgt * 1.22) { if (this.was && med > this.was * 0.94) { this.was = 0; this.rest = 40; d = 1; } /* not pixel bound: lowering resolution does not help */ else { this.was = med; d = Math.max(0.6, d - 0.1); } } else { this.was = 0; if (med < tgt * 1.06 && d < 1 && (this.good = (this.good || 0) + 1) > 4) { d = Math.min(1, d + 0.05); this.good = 0; } } if (Math.abs(d - this.dyn) > 0.01) { if (d < this.dyn) this.good = -6; this.dyn = d; this.resize(); } }
}
