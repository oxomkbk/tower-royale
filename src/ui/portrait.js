/** Shared hero busts. Render each skin once, from its actual skinned model. */
import * as T from 'three';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { LOOKS } from '../data/looks.js';
import { Rand } from '../render/noise.js';

const cache = {};
let studio;
const N = 352;
export const portrait = (id, skin = 0) => cache[id + skin] || cache[id + 0] || '';
portrait.has = (id, skin = 0) => !!cache[id + skin];
// Shipped portraits are baked from the same models with tools/bake-portraits.py.
// If a skin has just been added, keep the in-engine renderer as a fallback.
export async function loadPortraits(ids) {
  await Promise.all(ids.flatMap(id => LOOKS[id].skins.map(async (_, skin) => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + 'assets/portraits/' + id + skin + '.webp';
    try {
      await image.decode();
      cache[id + skin] = image.src;
    } catch { /* makePortraits will draw it when requested */ }
  })));
}
export function makePortraits(stage, list, force = false) {
  for (const [id, skin] of list) if (force || !portrait.has(id, skin)) cache[id + skin] = shoot(stage, id, skin);
  return cache;
}

// Shoulder yaw, gaze relative to torso, camera distance, pitch. Keep both eyes
// readable at minimap scale, and leave space for each headdress above the brow.
const framing = {
  lingxiao: [ .57, -.36, 1.25, -.025],
  yueying:  [-.64,  .33, 1.145, .038],
  xingli:   [ .36, -.24, 1.09,  .035],
  zhuguang: [-.52,  .17, 1.12, -.046],
  zhenyue:  [ .53, -.29, 1.38, -.042],
  lingxi:   [-.34,  .22, 1.13,  .006],
  yanhuang: [ .58, -.37, 1.32, -.013],
  jianchen: [-.62,  .32, 1.24,  .030],
  leisun:   [ .51, -.28, 1.08,  .004],
  xuanming: [-.44,  .27, 1.34,  .016],
};

function setup() {
  const sc = new T.Scene();
  const rt = new T.WebGLRenderTarget(N, N, { samples: 4, type: T.HalfFloatType });
  const key = new T.DirectionalLight(0xffe5cf, 2.7);
  key.position.set(-1.5, 2, 2.65);
  const rim = new T.DirectionalLight(0xffffff, 6.2);
  rim.position.set(2.4, 1.6, -1.8);
  sc.add(key, rim, new T.HemisphereLight(0xdbe9ff, 0x774754, .65));
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { t: { value: rt.texture } }, depthTest: false, depthWrite: false, blending: T.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D t;
      void main() {
        vec4 c = texture2D(t,v);
        vec3 x = c.rgb * (.76 / max(.16, c.a));
        x = clamp((x * (2.51*x + .03)) / (x * (2.43*x + .59) + .14), 0., 1.);
        x = mix(vec3(dot(x,vec3(.27,.64,.09))), x, 1.15);
        gl_FragColor = vec4(pow(max(x, vec3(0.)),vec3(.475)), c.a);
      }`,
  }));
  quad.frustumCulled = false;
  const qs = new T.Scene();
  qs.add(quad);
  function surface(read) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    return cv.getContext('2d', { willReadFrequently: read });
  }
  return {
    sc, key, rim, cam: new T.PerspectiveCamera(24, 1, .1, 20), rt, qs,
    qc: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    out: new T.WebGLRenderTarget(N, N), px: new Uint8Array(N*N*4),
    inset: surface(true), card: surface(false), image: new ImageData(N,N),
  };
}

function shoot(stage, id, skin) {
  const s = studio ??= setup();
  const [yaw, gaze, d, pitch] = framing[id] || [.5, -.26, 1.15, 0];
  const m = new HeroModel(id, skin, { shadow: false }), an = new Animator(m);
  const { P, L } = m;
  s.sc.environment = stage.scene.environment;
  s.sc.environmentIntensity = .52;
  s.rim.color.set(P.glow).lerp(new T.Color(0xffffff), .14);
  s.rim.position.x = -Math.sign(yaw) * 2.5;
  s.key.position.x = Math.sign(yaw) * 1.65;
  s.sc.add(m.group);
  an.debug('idle', .37);
  m.group.rotation.y = yaw;
  m.look = { y: gaze, p: pitch };
  m.gaze = m.gazeT = 1;
  m.t = 0;
  m.cloth.t = 1;
  for (const n of ['hand_l', 'hand_r']) m.b[n].scale.setScalar(.0001);
  for (let i = 0; i < 5; i++) m.motion(.033);
  const h = m.bonePos('Head'), k = L.scale || 1;
  s.cam.position.set(h.x, h.y+.085*k, h.z+d*k);
  s.cam.lookAt(h.x + Math.sign(yaw)*.013*k, h.y + (['guan', 'ice', 'horn', 'phoenix', 'moon'].includes(m.L.crown) ? .079 : .054)*k, h.z);
  const r = stage.r, target = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate;
  const clear = r.getClearColor(new T.Color()), alpha = r.getClearAlpha();
  try {
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(s.rt); r.setClearColor(0, 0); r.clear(); r.render(s.sc, s.cam);
    r.setRenderTarget(s.out); r.clear(); r.render(s.qs, s.qc);
    r.readRenderTargetPixels(s.out, 0, 0, N, N, s.px);
  } finally {
    r.setRenderTarget(target); r.setClearColor(clear, alpha); r.shadowMap.autoUpdate = shadows;
    an.dispose(); m.dispose();
  }

  for (let y=0; y<N; y++) s.image.data.set(s.px.subarray((N-1-y)*N*4, (N-y)*N*4), y*N*4);
  s.inset.putImageData(s.image, 0, 0);
  const g = s.card;
  paintBackdrop(g, P, yaw, id);
  g.drawImage(s.inset.canvas, 0, 0);
  const shade = g.createLinearGradient(0, N*.62, 0, N);
  shade.addColorStop(0, '#03112700'); shade.addColorStop(1, '#0311268c');
  g.fillStyle = shade; g.fillRect(0,0,N,N);
  return g.canvas.toDataURL('image/webp', .94);
}

function paintBackdrop(g, p, yaw, id) {
  // An ink landscape lit from behind the head, with a gilded astrolabe.
  const hue = (col, t) => '#' + new T.Color(col).multiplyScalar(t).getHexString();
  const rand = new Rand(id.length*143 + id.charCodeAt(0));
  const tau = Math.PI*2;
  g.save(); g.scale(N,N);
  if (yaw > 0) { g.translate(1,0); g.scale(-1,1); }
  const radial = g.createRadialGradient(.63,.42,.02, .59,.46,.68);
  radial.addColorStop(0, hue(p.glow, .95));
  radial.addColorStop(.55, hue(p.glow, .3));
  radial.addColorStop(.88, hue(p.dark, .48));
  radial.addColorStop(1, '#081522');
  g.fillStyle = radial; g.fillRect(0,0,1,1);
  g.save(); g.translate(.5,.465);
  g.strokeStyle = p.trim;
  for (const r of [.332,.34,.387]) {
    g.lineWidth = r === .34 ? .006 : .002;
    g.globalAlpha = r === .34 ? .58 : .42;
    g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
  }
  g.globalAlpha = .74; g.lineWidth = .003;
  for(let j=0;j<72;j++) {
    g.rotate(tau/72);
    g.beginPath();g.moveTo(.344,0);g.lineTo(j%6 ? .357 : .386, 0);g.stroke();
  }
  g.restore();
  for(let j=0;j<3;j++) {
    g.fillStyle = hue(p.dark, .55-j*.17);
    g.globalAlpha = .47+j*.2;
    g.beginPath();g.moveTo(0,1);
    let h = .47 + .115*j;
    for(let i=0;i<=72;i++){
      h = Math.max(-.11,Math.min(.1,h*.84+rand.r(-.045,.045)));
      g.lineTo(i/72,.48+j*.118+h+.09*Math.sin(i*.27+j));
    }
    g.lineTo(1,1);g.closePath();g.fill();
  }
  g.fillStyle = '#fff4ce';
  for(let i=0;i<48;i++){
    const x = rand.n(), y = rand.n(), r=rand.r(.001,.006);
    g.globalAlpha = rand.r(.35,1);
    g.beginPath(); g.moveTo(x,y-r*2);g.lineTo(x+r,y);
    g.lineTo(x,y+r*2);g.lineTo(x-r,y);g.closePath();g.fill();
  }
  g.restore();
}
