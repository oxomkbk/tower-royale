import { Resonance } from './resonance.js';
import { CanyonWakes } from './canyon-wakes.js';
import {prepareFracture} from './fracture.js';
/** Skill effects: GPU-evaluated particles, ground shaders, slash arcs, energy meshes, projectile and area visuals. Everything is pooled. */
import * as T from 'three';
import { Confluence } from './confluence.js';
import { comets } from './comets.js';
import { FOUNTAINS } from '../sim/map.js';
import { GEO, TR } from './wardrobe.js';
import { creature } from './creatures.js';
import { groundY, unitY, shared } from './terrain.js';
import { palette } from '../data/looks.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sealTexture, SEAL, Ribbon, Ghosts, helixGeo, lotusGeo, peakGeo } from './vfxkit.js';
const _h = {};
/** vivid HDR colour: keeps hue through the filmic tone curve instead of clipping to white */
const C = (c, k = 1) => { const q = new T.Color(c); q.getHSL(_h); if (_h.s > 0.12) q.setHSL(_h.h, Math.min(1, _h.s * 1.6), Math.min(_h.l, 0.52)); return q.multiplyScalar(k * 0.62); }, C2 = (c2, c, k) => C(c2, k).lerp(C(c, k), 0.5), R = (a, b) => a + (b - a) * Math.random(), TAU = Math.PI * 2, V = (x, y, z) => new T.Vector3(x, y, z);
/** dark crust with glowing cracks instead of a flat orange lump */
const lavaMat = (m) => { m.emissiveIntensity = 1.5; m.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vLP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;'); s.fragmentShader = 'varying vec3 vLP;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'vec3 lq=vLP*3.1; float lv=abs(sin(lq.x+sin(lq.y*1.3)*1.4)*sin(lq.y*1.1+sin(lq.z*1.2)*1.5)*sin(lq.z+sin(lq.x*1.1)*1.3)); totalEmissiveRadiance*=.06+1.5*smoothstep(.16,.0,lv);'); }; m.customProgramCacheKey = () => 'lava1'; return m; };
export const P = { glow: 0, spark: 1, smoke: 2, flame: 3, star: 4, shard: 5, petal: 6, ring: 7, snow: 8, drop: 9, rune: 10, feather: 11, bolt: 12, moon: 13, rock: 14, disc: 15 };

function atlas() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const g = c.getContext('2d'); const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S, ((i / 4) | 0) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, ((i / 4) | 0) * S + S / 2); g.fillStyle = g.strokeStyle = '#fff'; f(); g.restore(); }, rad = (r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([a, b]) => q.addColorStop(a, `rgba(255,255,255,${b})`)); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); };
  cell(0, () => rad(62, [[0, 1], [0.15, 0.75], [0.4, 0.22], [1, 0]])); cell(1, () => { g.scale(1, 0.11); rad(60, [[0, 1], [0.4, 0.85], [1, 0]]); }); cell(2, () => { for (let i = 0; i < 34; i++) { const a = R(0, 7), d = R(0, 34), r = R(12, 26), x = Math.cos(a) * d, y = Math.sin(a) * d; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); } });
  cell(3, () => { for (let i = 0; i < 26; i++) { const y = 40 - i * 3.2, w = 30 * Math.pow(1 - i / 27, 0.8), x = Math.sin(i * 0.5) * 6; const q = g.createRadialGradient(x, y, 0, x, y, w + 6); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-64, -64, 128, 128); } }); cell(4, () => { rad(34, [[0, 1], [0.3, 0.4], [1, 0]]); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 7 : 58; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }); cell(5, () => { g.beginPath(); g.moveTo(0, -56); g.lineTo(17, -10); g.lineTo(7, 50); g.lineTo(-15, 18); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(0, -56); g.lineTo(17, -10); g.lineTo(7, 50); g.fill(); }); cell(6, () => { g.beginPath(); g.moveTo(0, -42); g.bezierCurveTo(40, -30, 34, 26, 0, 46); g.bezierCurveTo(-34, 26, -40, -30, 0, -42); g.fill(); }); cell(7, () => { g.lineWidth = 7; g.shadowColor = '#fff'; g.shadowBlur = 14; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke(); }); cell(8, () => { g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 50); for (const y of [22, 36]) { g.moveTo(0, y); g.lineTo(11, y + 10); g.moveTo(0, y); g.lineTo(-11, y + 10); } g.stroke(); } }); cell(9, () => { const q = g.createRadialGradient(-6, -2, 2, 0, 8, 40); q.addColorStop(0, '#fff'); q.addColorStop(0.5, 'rgba(255,255,255,.35)'); q.addColorStop(0.85, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, -50); g.bezierCurveTo(18, -14, 34, 2, 30, 22); g.bezierCurveTo(24, 50, -24, 50, -30, 22); g.bezierCurveTo(-34, 2, -18, -14, 0, -50); g.fill(); });
  cell(10, () => { g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 2 * (TAU / 5); g.lineTo(Math.cos(a) * 48, Math.sin(a) * 48); } g.stroke(); }); cell(11, () => { g.beginPath(); g.moveTo(0, -58); g.bezierCurveTo(26, -20, 22, 30, 2, 56); g.bezierCurveTo(-22, 30, -24, -20, 0, -58); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -50); g.lineTo(2, 56); g.stroke(); }); cell(12, () => { g.lineWidth = 7; g.lineJoin = 'miter'; g.shadowColor = '#fff'; g.shadowBlur = 10; g.beginPath(); g.moveTo(8, -58); g.lineTo(-14, -14); g.lineTo(10, -8); g.lineTo(-10, 56); g.stroke(); }); cell(13, () => { g.beginPath(); g.arc(0, 0, 52, -1.4, 1.4); g.arc(-26, 0, 58, 1.1, -1.1, true); g.fill(); }); cell(14, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = 34 + (i % 3) * 9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(40, 10); g.lineTo(10, 42); g.lineTo(-30, 24); g.fill(); }); cell(15, () => rad(56, [[0, 1], [0.7, 0.95], [1, 0]]));
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; return t;
}
class Particles {
  constructor(scene, map, add, max) {
    this.max = max; this.i = 0; this.dirty = [1e9, -1]; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.buf = new T.InstancedInterleavedBuffer(new Float32Array(max * 20), 20).setUsage(T.DynamicDrawUsage); ['aP', 'aV', 'aC', 'aS', 'aK'].forEach((n, k) => g.setAttribute(n, new T.InterleavedBufferAttribute(this.buf, 4, k * 4))); for (let i = 0; i < max; i++) this.buf.array[i * 20 + 3] = -99; g.instanceCount = max;
    this.u = { t: { value: 0 }, map: { value: map } }; this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: this.u, vertexShader: `uniform float t; attribute vec4 aP,aV,aC,aS,aK; varying vec2 vU; varying vec4 vC; void main(){ float a=t-aP.w,k=a/aV.w; if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float dr=max(aK.z,.001); vec3 p=aP.xyz+aV.xyz*(1.-exp(-dr*a))/dr; p.y+=.5*aK.y*a*a; p.y=max(p.y,.04); float s=mix(aS.x,aS.y,1.-(1.-k)*(1.-k)); vec4 v=viewMatrix*vec4(p,1.); vec2 q=position.xy; if(aK.w>0.){ vec3 ve=aV.xyz*exp(-dr*a); ve.y+=aK.y*a; vec2 d=(viewMatrix*vec4(ve,0.)).xy; float l=length(d); d=l>.01?d/l:vec2(0.,1.); q=vec2(q.x*s*(1.+aK.w*l*.12),q.y*s); q=vec2(d.x*q.x-d.y*q.y,d.y*q.x+d.x*q.y); } else { float r=aS.z+aS.w*a; q=mat2(cos(r),sin(r),-sin(r),cos(r))*q*s; } v.xy+=q; gl_Position=projectionMatrix*v; float c=mod(aK.x,4.),w=floor(aK.x/4.); vU=(vec2(c,3.-w)+position.xy*.96+.5)/4.; float f=smoothstep(0.,.08,k)*(1.-k*k); vC=vec4(aC.rgb,aC.a*f); }`, fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec4 vC; void main(){ vec4 m=texture2D(map,vU); float a=m.a*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb*mix(.55,1.,m.r),a); }` })); this.m.frustumCulled = false; this.m.renderOrder = add ? 9 : 8; scene.add(this.m);
  }
  put(x, y, z, vx, vy, vz, life, c, a, s0, s1, rot, rs, type, grav, drag, st, delay = 0) { const i = this.i; this.i = (i + 1) % this.max; const d = this.buf.array, o = i * 20; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.u.t.value + delay; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = a; d[o + 12] = s0; d[o + 13] = s1; d[o + 14] = rot; d[o + 15] = rs; d[o + 16] = type; d[o + 17] = grav; d[o + 18] = drag; d[o + 19] = st; if (i < this.dirty[0]) this.dirty[0] = i; if (i > this.dirty[1]) this.dirty[1] = i; }
  flush() { const [a, b] = this.dirty; if (b >= 0) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(a * 20, (b - a + 1) * 20); this.buf.needsUpdate = true; this.dirty = [1e9, -1]; } }
}
/* ---------- shaders ---------- */
const NOISE = `float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.3+vn(p*4.3+7.)*.2; }`;
const DISC = { ring: 0, rune: 1, warn: 2, glow: 3, frost: 4, crack: 5, water: 6, net: 7, sword: 8, range: 9, lotus: 10, fire: 11, seal: 12 };
const discMat = () => new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 0 }, p: { value: 0 }, a: { value: 1 }, c: { value: new T.Color() }, c2: { value: new T.Color() }, time: shared.time, r: { value: 1 }, uSeal: { value: sealTexture() }, lay: { value: 0 } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 q; void main(){ q=position.xz*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 q; uniform highp sampler2DArray uSeal; uniform float lay; uniform float k,p,a,time,r; uniform vec3 c,c2; ${NOISE} float ln(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w,w+f*1.5,abs(d)); }
  void main(){ float d=length(q); if(d>1.) discard; float an=atan(q.y,q.x),px=1./r; vec3 col=c; float al=0.,ad=1.;
  if(k<.5){ float e=p;
    float wake=smoothstep(e-.22,e,d)*(1.-smoothstep(e,e+.025,d));
    float lace=pow(max(0.,cos(an*12.+time*3.)),14.);
    float dash=smoothstep(.47,.51,fract(an*4.456+p));
    float strand=.039*sin(an*8.-p*4.)*(1.-p);
    al=(1.-p)*(wake*.76+ln(d-e,.013)*1.15+ln(d-e*.85+strand,.007)*(.45+.65*dash)+lace*wake);
    col=mix(c,c2,smoothstep(e-.085,e,d)); }
  else if(k<1.5){ float t=time*.5; float g=ln(d-.97,.006)+ln(d-.91,.004)+ln(d-.6,.008)+ln(d-.3,.006); float s=abs(fract(an/6.2832*12.+t*.5)-.5); g+=step(.6,d)*step(d,.91)*ln(s-(d-.6)*1.1,.008)*.6; float w=abs(fract(an/6.2832*6.-t)-.5); g+=step(.3,d)*step(d,.6)*ln(w-(.6-d)*1.3,.012)*.7; float f=abs(fract(an/6.2832*24.+t)-.5); g+=step(.91,d)*step(d,.97)*step(f,.15)*.5; al=g+.10*(1.-d*d)+.22*smoothstep(.75,1.,d); col=mix(c,c2,clamp(g*.6,0.,1.)); al*=.8*smoothstep(0.,.15,p)*smoothstep(1.,.85,p); }
  else if(k<2.5){
    // The stationary outer ring is the real radius. The radial wipe is time.
    float edge=ln(d-.979,.013);
    float counter=abs(fract(an*3.819718+.5)-.5);
    float tooth=(1.-smoothstep(.26,.3,counter+abs(d-.891)*4.8));
    float tick=ln(d-.932,.006)*smoothstep(.13,.19,counter);
    float front=ln(d-p*.964,.009);
    float charge=smoothstep(.12,.97,p);
    float sweep=pow(max(0.,cos(an*3.-p*5.)),9.);
    al=.078+.096*step(d,p)+edge*.91+tick*.51+front*.67
      +(.34+.44*charge)*tooth+smoothstep(.69,1.,d)*(.14+.21*sweep);
    ad=.4;
    col=mix(c,c2,clamp(front*.67+edge*.51+tooth*.46,0.,1.));
  }
  else if(k<3.5){ al=pow(max(0.,1.-d),1.6)*(1.-p); }
  else if(k<4.5){ float n=fb(q*5.); float cr=1.-smoothstep(0.,.05,abs(fb(q*7.+3.)-.5)); al=smoothstep(1.,.65,d+n*.35)*(.5+cr*.6)*smoothstep(1.,.7,p); col=mix(c,c2,cr); ad=.6; }
  else if(k<5.5){ float n=fb(q*6.); float s=abs(fract(an/6.2832*7.+n*.35)-.5); float cr=smoothstep(.07*(1.-d),0.,s)+smoothstep(.03,0.,abs(fb(q*8.)-.5))*.6; al=cr*smoothstep(1.,.3,d)*smoothstep(1.,.6,p); float hot=1.-smoothstep(0.,.5,p); gl_FragColor=vec4(c*al*hot*2.,al*.75*a); return; }
  else if(k<6.5){ float e=0.; for(int i=0;i<3;i++){ float f=fract(p*1.2-float(i)*.22); e+=ln(d-f,.02)*(1.-f); } al=(e+.25*(1.-d)*(1.+.4*sin(fb(q*4.+time)*12.)))*smoothstep(1.,.75,p)*smoothstep(0.,.06,p); col=mix(c,c2,e); }
  else if(k<7.5){ vec2 g=abs(fract(q*4.+vec2(vn(q*6.+time*6.),vn(q*6.-time*5.))*.16)-.5); float l=smoothstep(.07,0.,min(g.x,g.y)); al=(l*.9*(.6+.4*sin(time*30.+d*20.))+.12)*smoothstep(1.,.9,d)+ln(d-.97,.02); al*=smoothstep(1.,.85,p); col=mix(c,c2,l); }
  else if(k<8.5){ float t=time*.9; float s=abs(fract(an/6.2832*8.+t)-.5)*d; float b=smoothstep(.03,0.,s)*step(.35,d)*step(d,.9); al=b+ln(d-.96,.015)+ln(d-.34,.01)+.1*(1.-d); al*=smoothstep(1.,.9,p); col=mix(c,c2,b); }
  else if(k<9.5){ al=ln(d-.985,.008)*.9+smoothstep(.9,1.,d)*.16+.03; ad=.3; }
  else if(k<10.5){ float pe=abs(cos(an*4.+time*.4)); float e=.35+.6*pow(pe,.6); float pe2=abs(sin(an*4.+time*.4)); float e2=.25+.45*pow(pe2,.6); al=ln(d-e,.014)+ln(d-e2,.012)+.2*step(d,e)*smoothstep(.1,.9,d)+.12*step(d,e2); al*=smoothstep(1.,.8,p)*smoothstep(0.,.1,p); col=mix(c,c2,ln(d-e,.02)); }
  else if(k>11.5){ float w=d<.33?0.:(d<.757?-time*.35:time*.22); float cs=cos(w),sn=sin(w); mat2 M=mat2(cs,sn,-sn,cs); vec2 u=M*vec2(q.x,-q.y); vec2 gx=dFdx(q),gy=dFdy(q); gx.y=-gx.y; gy.y=-gy.y; float s=textureGrad(uSeal,vec3(u*.5+.5,lay),M*gx*.5,M*gy*.5).r; float open=clamp(p*(r>2.?7.:5.),0.,1.); float wipe=smoothstep(open+.02,open-.06,d*.98); float edge=smoothstep(.1,0.,abs(d-open))*step(open,.99); float end=smoothstep(1.,.78,p); float turn=an*1.909859+time*.29;
    float scallop=abs(fract(turn)-.5);
    float petal=ln(abs(d-.692)+scallop*.147-.067,.003);
    float rays=pow(max(0.,cos(an*8.-time*2.7)),16.)*smoothstep(.44,.95,d);
    float fire=pow(max(0.,cos(an*3.+time*2.1)),4.);
    float filigree=(petal*.45+rays*.22+ln(d-.907,.009)*fire*.54);
    al=(s*(.85+.36*fire)+edge*.78+filigree)*max(wipe,edge)*end;
    col=mix(c,c2,smoothstep(.45,1.,s)*.64);
    col=mix(col,vec3(1.28,.74,.235),clamp(filigree*.93+fire*.14,0.,.7));
    ad=.19; }
  else { float n=fb(q*3.+vec2(0.,-time*1.2)); float m=smoothstep(1.,.5,d+n*.5); al=m*(.55+n)*smoothstep(1.,.8,p); col=mix(c,c2,n*m); ad=.8; }
  al=clamp(al*a,0.,1.5); gl_FragColor=vec4(col*al,min(1.,al*(1.-ad*.75))); }` });
const energyMat = (o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { c: { value: new T.Color() }, c2: { value: new T.Color() }, a: { value: 1 }, p: { value: 0 }, time: shared.time, body: { value: 0.15 }, wave: { value: 0 }, flap: { value: 0 }, tile: { value: new T.Vector2(1, 1) }, dir: { value: 0 } }, vertexShader: `uniform float time,wave,flap; varying vec2 vU; varying vec3 vN,vV,vP; void main(){ vU=uv; vP=position; vec3 q=position; q.x+=sin(q.z*.55-time*9.)*wave; q.y+=cos(q.z*.45-time*8.)*wave*.6+abs(q.x)*sin(time*11.)*flap; vec4 m=modelViewMatrix*vec4(q,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform vec3 c,c2; uniform float a,p,time,body,dir; uniform vec2 tile; varying vec2 vU; varying vec3 vN,vV,vP; ${NOISE} void main(){ float f=pow(max(0.,1.-abs(dot(normalize(vN),normalize(vV)))),1.8); ${o.frag || 'float al=body+f*1.2; vec3 col=mix(c,c2,f);'} al*=a; if(al<.003) discard; vec3 rgb=col*al; rgb/=1.+max(0.,max(rgb.r,max(rgb.g,rgb.b))-1.22)*.32; gl_FragColor=vec4(rgb,clamp(al*${o.op ?? '.35'},0.,1.)); }` });
const FR = {
  ghost: {}, solid: { op: '1.', frag: 'float al=1.; vec3 col=mix(c,c2,f*.8)*(0.75+.5*max(0.,dot(normalize(vN),normalize(vec3(.3,.8,.5)))));' },
  arc: { op: '.3', frag: 'float h=1.-abs(vU.x-p)/.55; h*=step(vU.x,p+.02); float e=pow(max(0.,vU.y),2.2)*smoothstep(1.,.95,vU.y); float n=fb(vec2(vU.x*7.-time*5.,vU.y*16.)); float st=smoothstep(.35,.75,vn(vec2(vU.x*2.5-time*3.,vU.y*34.))); float hairs=pow(.5+.5*sin(81.*vU.y+5.*n+vU.x*11.-time*4.),8.);float rim=.7*(1.-smoothstep(.014,.093,abs(vU.y-.93)))+.40*hairs+1.15*(1.-smoothstep(0.,.025,abs(vU.y-.945))); float al=max(0.,h)*(e*(.35+n*.5+st*.75)+rim*1.1)*(1.-smoothstep(.75,1.5,p))*1.8; vec3 col=mix(c,c2,clamp(rim+smoothstep(.7,.95,vU.y)*.5,0.,1.));' },
  // Keep the cores of the summoned creatures readable at the centre of a cast.
  // Place scale rows in model space so the luminous rim can move independently.
  spirit: { op: '.89', frag: `
    vec2 g=vec2(vP.z*1.92, vP.x*2.46+vP.y*1.31);
    g.x+=step(1.,mod(g.y,2.))*.5;
    vec2 q=fract(g)-.5;
    float d=length((q-vec2(0.,.19))*vec2(.89,.81));
    float ridge=1.-smoothstep(.0,.073+fwidth(d)*.45,abs(d-.42));
    float crest=smoothstep(.1,.8,normalize(vN).y*.65+normalize(vN).z*.4);
    float spark=pow(max(.0,dot(normalize(vN),normalize(vec3(-.26,.71,.65)))),10.);
    float waves=fb(vP.zx*.68+vec2(time*2.7,0.));
    float glint=pow(.5+.5*sin(vP.z*2.1-time*8.+vP.x*2.),5.);
    float al=.82+.18*f;
    vec3 enamel=c*(.088+.31*crest+.31*waves*waves+.35*ridge);
    float sweep=ridge*(.05+.37*glint)+f*f*.81+spark*.58;
    vec3 col=mix(enamel,c2,clamp(sweep,.0,.93));
    col+=c*f*.25+(.064+.085*waves)*ridge;
  ` },
  flow: { op: '.2', frag: 'float hd=p*1.7; float h=smoothstep(hd-.75,hd,vU.x)*step(vU.x,hd); float e=1.-abs(vU.y-.5)*2.; float n=fb(vec2(vU.x*12.-time*4.,vU.y*3.)); float w=sin(23.*vU.x-time*4.)*.22;float al=h*(pow(max(0.,e),4.)*1.63+e*n*.64+.94*exp(-abs(vU.y-.5+w)*38.))*(1.-smoothstep(.7,1.,p)); vec3 col=mix(c,c2,pow(max(0.,e),3.));' },
  petal: { op: '.45', frag: 'float ed=1.-abs(vU.x-.5)*2.; float al=(.16+f*.5+smoothstep(.16,.02,ed)*.8+pow(max(0.,vU.y),3.)*.5)*smoothstep(0.,.12,p)*smoothstep(1.,.7,p); vec3 col=mix(c,c2,pow(max(0.,vU.y),1.6));' },
  wind: { op: '.15', frag: 'float n=vn(vec2(vU.x*tile.x-time*1.6+vU.y*2.,vU.y*tile.y*6.)); float st=smoothstep(.55,.95,n); float al=(st*.8+f*.12)*smoothstep(0.,.15,vU.y)*smoothstep(1.,.35,vU.y)*smoothstep(0.,.08,p)*smoothstep(1.,.85,p); vec3 col=mix(c,c2,st);' },
  beam: { op: '.25', frag: 'float n=fb(vec2(vU.x*tile.x,vU.y*tile.y-time*3.5)); float al=(.22+n*n*1.5)*pow(clamp(1.12-f*1.12-.0,0.,1.),4.)*1.25*smoothstep(0.,.12,vU.y)*smoothstep(1.,.45,vU.y)*(1.-p*p); vec3 col=mix(c,c2,n);' },
  shield: { op: '.23', frag: 'vec2 st=vU*vec2(12.,7.); st.x+=st.y*.4; float marble=abs(cos(st.x*3.14159)*cos(st.y*3.14159)); float pulse=1.-smoothstep(0.,.11,abs(fract(vU.y-time*.31)-.5)); float al=f*f*.84+.014+(.075+.24*pulse)*smoothstep(.89,1.,marble)+.34*pulse*f; vec3 col=mix(c,c2,f);' },
  bolt: { op: '.1', frag: 'float d=abs(vU.y-.5)*2.; float al=(smoothstep(.35,0.,d)*1.6+pow(max(0.,1.-d),2.)*.5)*(1.-p); vec3 col=mix(c,c2,smoothstep(.4,0.,d));' },
};
const arcGeo = (span, r0, r1) => { const n = 28, g = new T.PlaneGeometry(1, 1, n, 3), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = (u.getX(i) - 0.5) * span, v = u.getY(i), t = Math.sin(Math.PI * (0.08 + u.getX(i) * 0.84)), r = r1 - (1 - v) * (r1 - r0) * (0.35 + t * 0.65); p.setXYZ(i, Math.sin(a) * r, 0, Math.cos(a) * r); } g.computeVertexNormals(); return g; };
const strip = (n) => new T.PlaneGeometry(1, 1, n, 1);

export class Vfx {
  constructor(scene) {
    this.chorus = new Confluence(scene);
    this.resonance = new Resonance(scene);
    this.wakes = new CanyonWakes(scene);
    this.s = scene; const map = atlas(); this.add = new Particles(scene, map, true, 6400); this.norm = new Particles(scene, map, false, 1800); this.live = []; this.pool = {}; this.projs = new Map(); this.areas = new Map(); this.q = 1; this.lights = [0, 1, 2].map(() => { const l = new T.PointLight(0xffffff, 0, 16, 1.6); l.position.y = -50; scene.add(l); return { l, t: 0, d: 1, i: 0 }; }); this.li = 0; this.time = 0; this.flash = true; this.sc = scene; this.rib = []; this.ribF = []; this.ghosts = new Ghosts(scene);
    const b = GEO.blade; this.G = { disc: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), arc: arcGeo(3.0, 0.45, 1), arc2: arcGeo(6.2, 0.55, 1), sph: new T.SphereGeometry(1, 28, 18), cyl: new T.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), cone: new T.CylinderGeometry(1, 0.35, 1, 28, 1, true).translate(0, 0.5, 0), spike: new T.ConeGeometry(0.5, 2, 5).translate(0, 1, 0).toNonIndexed(), knife: b([[0, -0.5], [0.12, -0.1], [0.05, 0.1, 0, 0.7], [-0.05, 0.1, -0.12, -0.1], [0, -0.5]], 0.03, 0.02).rotateX(Math.PI / 2), arrow: mergeGeometries([GEO.cyl(0.025, 0.025, 1, 6), GEO.cone(0.09, 0.28, 6).translate(0, 0.6, 0), GEO.box(0.2, 0.22, 0.01).translate(0, -0.42, 0), GEO.box(0.01, 0.22, 0.2).translate(0, -0.42, 0)].map((g) => g.toNonIndexed())).rotateX(Math.PI / 2), sword: mergeGeometries([b([[-0.07, 0], [0.07, 0], [0.05, 1.1], [0, 1.3], [-0.05, 1.1]], 0.03, 0.03), GEO.box(0.36, 0.07, 0.08), GEO.cyl(0.035, 0.035, 0.3, 6).translate(0, -0.18, 0)].map((g) => { g = g.toNonIndexed(); return g; })).rotateX(Math.PI / 2), star: (() => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.2 : 0.5; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } return new T.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 1 }); })(), rock: (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.3 * Math.sin(p.getX(i) * 5 + p.getY(i) * 7 + p.getZ(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; })(), strip: strip(1), helix: helixGeo(), lotus: lotusGeo(), peak: peakGeo(), plane: new T.PlaneGeometry(2, 2) };
    for (const [k, n] of [['dragon', 'dragon'], ['phoenix', 'bird']]) { const c = creature(n), g = c.parts[0].geo.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (k === 'dragon') g.translate(0, 0, -14); else g.translate(0, -1.3, 0); this.G[k] = g; }
    const ice = { color: 0xa8e6ff, emissive: 0x2a8fd0, emissiveIntensity: 0.55, roughness: 0.12, transparent: true, opacity: 0.88, flatShading: true }; this.M = { ice: new T.MeshStandardMaterial(ice), rock: new T.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9, flatShading: true, emissive: 0x3a2408, emissiveIntensity: 0.5 }), lava: lavaMat(new T.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.9, flatShading: true, emissive: 0xff5a14, emissiveIntensity: 1.4 })), violet: new T.MeshStandardMaterial({ color: 0x6a3fb8, roughness: 0.15, flatShading: true, emissive: 0x7a30ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }), steel: new T.MeshStandardMaterial({ color: 0xeaf6ff, metalness: 0.85, roughness: 0.2, emissive: 0x4aa8e0, emissiveIntensity: 0.6 }) };
  }
  /** One permanent material per effect shader. Short-lived skill materials share these programs, so a cast never compiles one mid-fight. */
  prewarm(render) {
    prepareFracture(this);
    if (!this.keep) { const g = (this.keep = new T.Group()), q = this.G.disc, put = (m) => { const o = new T.Mesh(q, m); o.frustumCulled = false; o.scale.setScalar(1e-4); g.add(o); return o; }; for (const k in FR) put(energyMat(FR[k])); put(discMat()); for (const k in this.M) { const o = put(this.M[k]); o.castShadow = o.receiveShadow = true; } const r = new Ribbon(this.sc, shared.time); r.m.visible = false; this.ribF.push(r); this.ribKeep = r.m; this.s.add(g); }
    this.keep.visible = this.ribKeep.visible = this.resonance.mesh.visible = this.chorus.mesh.visible = true;
    this.wakes.mesh.visible=true;
    this.wakes.geom.instanceCount=1;
    render();
    this.wakes.clear();
    this.keep.visible = this.ribKeep.visible = this.resonance.mesh.visible = this.chorus.mesh.visible = false;
  }
  colors(u) { if (!u?.hero) return u?.team === 1 ? ['#ff7a3a', '#ffe0a0', '#ff5a28'] : u?.team === 0 ? ['#3ac8ff', '#d8fbff', '#2aa0ff'] : ['#a070ff', '#e8d8ff', '#8050ff']; const k = u.hero.id + (u.skin || 0); return ((this.cc ??= {})[k] ??= (() => { const p = palette(u.hero.id, u.skin || 0), g = new T.Color(p.glow), w = '#' + g.clone().lerp(new T.Color('#fff'), 0.65).getHexString(); return [p.glow, w, p.trim]; })()); }
  // Decorative strokes are capped independently of the warning floor.
  flourish(stage,x,y,z,r,life,c,team,weight=1) {
    if(this.chorus.geom.instanceCount >= Math.ceil((stage===0?12:28)*this.q))return;
    this.chorus.emit(this.time,stage,x,y,z,r,life,c,team,
      weight*this.crowd*(this.flash?1:.52));
  }
  /* ----- primitives ----- */
  /** 1 in a duel, down to .55 in a full brawl: decoration thins out so units and warnings stay readable */
  get crowd() { return Math.max(0.55, Math.min(1, 1.12 - this.live.length * 0.011)); }
  burst(x, y, z, o) { const n = (o.n || 12) > 3 ? Math.ceil(o.n === undefined ? 12 * this.q * this.crowd : o.n * this.q * this.crowd) : Math.ceil((o.n || 12) * this.q), c1 = C(o.c || '#fff', o.k ?? 2.2), c2 = C2(o.c2 || o.c || '#fff', o.c || '#fff', o.k ?? 2.2), S = o.alpha ? this.norm : this.add, K = o.alpha ? 1 : 0.35 + 0.5 * this.crowd, c = new T.Color(); for (let i = 0; i < n; i++) { const a = R(0, TAU), e = o.flat ? R(-0.1, 0.25) : R(-0.2, 1) * (o.up ?? 1), sp = (o.sp ?? 5) * R(0.35, 1), h = Math.sqrt(Math.max(0, 1 - Math.min(1, e * e))), rr = (o.r || 0) * Math.sqrt(Math.random()); c.copy(c1).lerp(c2, Math.random()); c.multiplyScalar(K); S.put(x + Math.cos(a) * rr, y + R(0, o.h || 0), z + Math.sin(a) * rr, Math.cos(a) * h * sp + (o.vx || 0), e * sp + (o.vy || 0), Math.sin(a) * h * sp + (o.vz || 0), (o.life ?? 0.6) * R(0.6, 1.15), c, o.a ?? 1, (o.s ?? 0.3) * R(0.6, 1.2), (o.s1 ?? 0) * R(0.7, 1.2), R(0, TAU), o.rs ?? R(-3, 3), o.type ?? 0, o.g ?? 0, o.drag ?? 2.5, o.st ?? (o.type === P.spark ? 1 : 0), (o.delay || 0) + (o.jit ? R(0, o.jit) : 0)); } }
  one(x, y, z, o) { this.burst(x, y, z, { n: 1 / this.q, sp: 0, drag: 0, rs: 0, ...o }); }
  mesh(key, geo, mk, life, fn, o = {}) { const L = (this.pool[key] ??= []); let m = L.pop(); if (!m) { m = new T.Mesh(geo, mk()); m.frustumCulled = false; this.s.add(m); } m.visible = true; m.renderOrder = o.order ?? 7; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.castShadow = !!o.shadow; const e = { m, key, t: -(o.delay || 0), life, fn, dead: false }; if (e.t < 0) m.visible = false; else fn(0, m, 0); this.live.push(e); return e; }
  free(e) { e.dead = true; }
  disc(kind, x, z, r, o = {}) { const y = o.y ?? groundY(x, z) + 0.09; return this.mesh('disc', this.G.disc, discMat, o.dur ?? 0.7, (k, m, t) => { const u = m.material.uniforms; if (o.follow) { const q = o.follow(); if (q) { m.position.set(q.x, (q.gy ?? groundY(q.x, q.z)) + 0.09, q.z); } } if (o.upd) o.upd(u, k, t, m); else u.p.value = k; }, { order: 4 + (kind === 'warn' ? 1 : 0), ...o, init: 1 }).m && this.last((m) => { const u = m.material.uniforms; u.k.value = DISC[kind]; u.lay.value = o.seal ?? 0; u.c.value.copy(C(o.c || '#fff', o.k ?? 1.6)); u.c2.value.copy(C2(o.c2 || o.c || '#fff', o.c || '#fff', o.k2 ?? 1.9)); u.a.value = (o.a ?? 1) * (kind === 'warn' || o.follow ? 1 : 0.9 * this.crowd); u.p.value = 0; u.r.value = r; m.position.set(x, y, z); m.scale.set(r * 2, 1, r * 2); m.rotation.y = o.ry || 0; }); }
  last(f) { const e = this.live[this.live.length - 1]; f(e.m); return e; }
  energy(key, geo, fr, life, fn, o = {}) { const e = this.mesh('e-' + key + fr, geo, () => energyMat(FR[fr]), life, (k, m, t) => { m.material.uniforms.p.value = k; fn?.(k, m, t, m.material.uniforms); }, o); const u = e.m.material.uniforms; u.c.value.copy(C(o.c || '#fff', o.k ?? 1.8)); u.c2.value.copy(C2(o.c2 || '#fff', o.c || '#fff', o.k2 ?? 2.2)); u.a.value = (o.a ?? 1) * this.crowd; u.body.value = o.body ?? 0.15; u.wave.value = o.wave || 0; u.flap.value = o.flap || 0; u.tile.value.set(...(o.tile || [3, 2])); if (o.pos) e.m.position.copy(o.pos); if (o.scale) e.m.scale.copy(o.scale); if (e.t >= 0) fn?.(0, e.m, 0, u); return e; }
  slash(x, y, z, dir, r, c, c2, o = {}) { return this.energy(o.full ? 'arc2' : 'arc', this.G[o.full ? 'arc2' : 'arc'], 'arc', o.dur ?? 0.32, (k, m, t, u) => { u.p.value = k * 1.5; const s = r * (0.82 + k * 0.22); m.scale.set(s * (o.flip ? -1 : 1), 1, s); if (o.follow) { const q = o.follow(); m.position.set(q.x, q.y, q.z); } }, { c, c2, k: 2.1, k2: 2.6, pos: V(x, y, z), delay: o.delay, a: o.a ?? 1 }) && this.last((m) => { m.rotation.set(o.tx || 0, dir, o.tilt || 0, 'YXZ'); }); }
  pillar(x, z, r, h, c, c2, o = {}) { const y = groundY(x, z); return this.energy('cyl', this.G.cyl, 'beam', o.dur ?? 0.8, (k, m) => { const g = Math.min(1, k * 7), s = r * (0.7 + k * 0.5); m.scale.set(s, h * g, s); m.rotation.y = k * 3; }, { c, c2, pos: V(x, y, z), a: o.a ?? 1.3, tile: [8, 2], delay: o.delay }); }
  spikes(x, z, r, n, mat, o = {}) { for (let i = 0; i < n; i++) { const a = R(0, TAU), d = r * Math.sqrt(Math.random()) * 0.9, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = (o.s ?? 1) * R(0.55, 1.1) * (1.15 - d / r * 0.5), y = groundY(px, pz) - 0.1, rx = Math.sin(a) * 0.35 * (d / r) + R(-0.12, 0.12), rz = -Math.cos(a) * 0.35 * (d / r) + R(-0.12, 0.12); this.mesh('spike' + mat, this.G.spike, () => this.M[mat], o.dur ?? 1, (k, m, t) => { const g = Math.min(1, t / 0.09), e = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1; m.position.set(px, y - (1 - e) * 1.6 * s, pz); m.rotation.set(rx, a, rz); m.scale.set(s * 0.75, s * (0.1 + g * 0.95), s * 0.75); }, { delay: (o.delay || 0) + R(0, o.jit ?? 0.08), shadow: true }); } }
  bolt(a, b, c, o = {}) { const n = 11; const L = (this.pool.bolt ??= []); let m = L.pop(); if (!m) { m = new T.Mesh(strip(n), energyMat(FR.bolt)); m.frustumCulled = false; this.s.add(m); } m.visible = true; m.renderOrder = 10; const u = m.material.uniforms; u.c.value.copy(C(c, 2.1)); u.c2.value.copy(C('#fff', 2.6)); u.a.value = (o.a ?? 1) * this.crowd; u.p.value = 0; const w = Math.min(0.55, (o.w ?? 0.5) * 0.7), p = m.geometry.attributes.position, d = b.clone().sub(a), sd = V(-d.z, 0, d.x); if (sd.lengthSq() < 0.01) sd.set(1, 0, 0); sd.normalize(); const amp = Math.min(0.9, d.length() * 0.09), gen = () => { for (let i = 0; i <= n; i++) { const t = i / n, e = i && i < n ? 1 : 0, x = a.x + d.x * t + sd.x * R(-amp, amp) * e, y = a.y + d.y * t + R(-amp, amp) * 0.6 * e, z = a.z + d.z * t + sd.z * R(-amp, amp) * e, W = w * (0.5 + Math.sin(t * Math.PI) * 0.5) * 0.5; p.setXYZ(i, x + sd.x * W, y + W * 0.4, z + sd.z * W); p.setXYZ(i + n + 1, x - sd.x * W, y - W * 0.4, z - sd.z * W); } p.needsUpdate = true; }; gen(); let nx = 0.05; this.live.push({ m, key: 'bolt', t: -(o.delay || 0), life: o.dur ?? 0.28, dead: false, fn: (k, q, t) => { u.p.value = k * k; if (t > nx) { nx = t + 0.05; gen(); } } }); if (o.delay) m.visible = false; }
  light(x, y, z, c, i = 30, d = 0.4) { i = Math.min(26, i * 0.42) * this.crowd; if (!this.flash) i *= 0.35; const L = this.lights[this.li++ % 3]; L.l.color.set(c); L.l.position.set(x, y, z); L.t = d; L.d = d; L.i = i; }
  ring(x, z, r, c, c2, o = {}) { return this.disc('ring', x, z, r, { c, c2, dur: 0.45, k: 1.35, k2: 1.7, ...o }); }
  model(geo, frag, c, c2, o = {}) { const m = new T.Mesh(geo, frag === 'steel' || frag === 'ice' || frag === 'rock' || frag === 'lava' ? this.M[frag] : energyMat(FR[frag])); if (m.material.uniforms) { const u = m.material.uniforms; u.c.value.copy(C(c, o.k ?? 2)); u.c2.value.copy(C2(c2, c, o.k2 ?? 2.4)); u.body.value = o.body ?? 0.5; u.wave.value = o.wave || 0; u.flap.value = o.flap || 0; u.a.value = o.a ?? 1; } m.frustumCulled = false; m.renderOrder = 7; m.scale.setScalar(o.s ?? 1); return m; }

  ribbon(get, w, c, c2, k = 1.6) { const q = get(); if (!q) return; const r = this.ribF.pop() || new Ribbon(this.sc, shared.time); this.rib.push(r.start(q.x, q.y, q.z, w, C(c, k), C2(c2, c, k * 1.3), get)); return r; }
  helix(x, y, z, r, h, c, c2, o = {}) { this.energy('helix', this.G.helix, 'flow', o.dur ?? 0.8, (k, m) => { m.scale.set(r * (0.75 + k * 0.4), h, r * (0.75 + k * 0.4)); m.rotation.y = (o.ry || 0) - k * 3.5; }, { c, c2, pos: V(x, y, z), k: 2, k2: 2.6, delay: o.delay }); }
  /** upright seal hovering behind the caster */
  wall(x, z, dir, r, seal, c, c2, dur, back) { const y = groundY(x, z); this.disc('seal', x, z, r, { c, c2, seal, dur, y: y + 2, a: 0.85, order: 6, upd: (u, k, t, m) => { u.p.value = k; m.position.set(x - Math.sin(dir) * back * 0.4, y + 2.3, z - back); m.rotation.set(Math.PI / 2 - 0.45, Math.sin(dir) * 0.25, 0, 'YXZ'); } }); }
  clone(h, life, a, ox, oz, ry = 0) { const M = h.m, g = M.group; g.updateWorldMatrix(true, true); const q = new T.Matrix4().makeTranslation(h.x + ox, 0, h.z + oz).multiply(new T.Matrix4().makeRotationY(ry)).multiply(new T.Matrix4().makeTranslation(-h.x, 0, -h.z)), [c, c2] = this.colors(h.u); this.ghosts.add(M, C(c, 1.5), C2(c2, c, 2), life, a, q); }
  lotus(x, y, z, r, c, c2, dur) { this.energy('lotus', this.G.lotus, 'petal', dur, (k, m) => { const o = 1 - Math.pow(1 - Math.min(1, k * 2.6), 3); m.scale.set(r * (0.25 + o * 0.75), r * (0.75 - o * 0.35), r * (0.25 + o * 0.75)); m.rotation.y = k * 0.8; }, { c, c2, pos: V(x, y + 0.05, z), k: 1.5, k2: 2.2 }); }
  peak(x, z, e, c, c2) { const d = Math.min(9.5, Math.hypot(e.x - x, e.z - z)), l = Math.hypot(e.dx, e.dz) || 1, px = x + (e.dx / l) * d, pz = z + (e.dz / l) * d, y = groundY(px, pz); this.energy('peak', this.G.peak, 'spirit', 1.15, (k, m, t, u) => { const f = Math.min(1, t / 0.72); m.position.set(px, y + (1 - f * f) * 11, pz); m.scale.set(4.2, 4.4, 4.2); u.a.value = Math.min(1, t * 4) * (t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.35) : 1) * 0.9; }, { c: '#d88a2a', c2: '#ffe9b0', k: 1.3, k2: 2.2 }); void c; void c2; }
  phoenixRise(x, y, z, dir, c) { this.energy('phr', this.G.phoenix, 'spirit', 0.95, (k, m, t, u) => { m.position.set(x - Math.sin(dir) * 1.2, y + 1.4 + k * 3.4, z - Math.cos(dir) * 1.2); m.rotation.y = dir; m.scale.setScalar(1.2 + k * 1.5); u.a.value = Math.min(1, t * 6) * (1 - k * k); }, { c, c2: '#fff0b0', flap: 0.3, k: 1.8, k2: 2.6 }); }
  hoverSword(h, dir, ox, oy, delay, dur) { this.mesh('hsw', this.G.sword, () => energyMat(FR.solid), dur, (k, m, t) => { const u = m.material.uniforms, [c, c2] = this.colors(h.u); u.c.value.copy(C(c2, 1.5)); u.c2.value.set(2.4, 2.6, 2.8); const g = Math.min(1, t * 6) * (k > 0.85 ? (1 - k) / 0.15 : 1), s = Math.sin(dir), q = Math.cos(dir); void c; m.position.set(h.x + q * ox - s * 1.1, groundY(h.x, h.z) + oy + Math.sin(t * 5 + ox) * 0.08, h.z - s * ox - q * 1.1); m.rotation.set(-0.12, dir, 0, 'YXZ'); m.scale.setScalar(Math.max(0.01, g) * 1.5); }, { delay }); }

  /* ----- projectiles ----- */
  projAdd(p) {
    const [c, c2, tr] = this.colors(p.src), g = new T.Group(), G = this.G, v = p.vis, h0 = 1.25; let tail = { type: P.glow, s: 0.55, n: 1, c, life: 0.3 }, spin = 0, y = h0; const M = (...a) => { const m = this.model(...a); g.add(m); return m; };
    switch (v) {
      case 'crescent': { const m = M(G.arc, 'arc', c, c2, { k: 2.4, k2: 3.5 }); m.material.uniforms.p.value = 0.5; m.material.fragmentShader = m.material.fragmentShader.replace('max(0.,h)', '1.'); m.scale.setScalar(1.9); m.position.z = -0.9; const q = M(G.arc, 'arc', tr, '#ffffff', { k: 2 }); q.material.uniforms.p.value = 0.5; q.material.fragmentShader = q.material.fragmentShader.replace('max(0.,h)', '1.'); q.scale.setScalar(1.6); q.rotation.z = 0.5; q.position.z = -0.8; tail = { type: P.spark, s: 0.5, n: 3, c: c2, w: 1.4, life: 0.35 }; break; }
      case 'dragon': M(G.dragon, 'spirit', '#ff9d1e', '#fff3c0', { s: 0.5, wave: 1.05, body: 0.42, k: 1.92, k2: 2.55 }); y = 1.9; tail = { type: P.spark, s: 0.8, n: 6, c: '#ffcf5a', w: 2.4, life: 0.6 }; break;
      case 'waterdragon': M(G.dragon, 'spirit', '#1aa4dc', '#e0ffff', { s: 0.28, wave: 1.16, body: 0.5, k: 1.5, k2: 2.4 }); y = 1.4; tail = { type: P.drop, s: 0.35, n: 4, c: '#9af0ff', w: 1.2, g: -9, life: 0.5 }; break;
      case 'phoenix': M(G.phoenix, 'spirit', c, '#fff0b0', { s: 3.1, flap: 0.22, body: 0.5, k: 2, k2: 3 }); y = 1.7; tail = { type: P.flame, s: 1.3, n: 6, c, c2: '#ffd36b', w: 3, life: 0.7, vy: 1.5 }; break;
      case 'knife': case 'phknife': M(G.knife, 'solid', c2, '#fff', { s: 1 }); M(G.sph, 'ghost', c, c2, { s: 0.22 }); tail = { type: P.glow, s: 0.4, n: 1, c, life: 0.22 }; break;
      case 'star': M(G.star, 'solid', '#ffe9a6', '#fff', { s: 1.05, k: 1.8 }); M(G.sph, 'ghost', c, c2, { s: 0.6, body: 0.3 }); spin = 9; tail = { type: P.star, s: 0.6, n: 3, c, c2: '#ffe9a6', w: 0.5, life: 0.55 }; break;
      case 'starbolt': M(G.star, 'solid', c2, '#fff', { s: 0.5 }); spin = 9; tail = { type: P.star, s: 0.35, n: 1, c, life: 0.3 }; break;
      case 'arrow': case 'sunbolt': M(G.arrow, 'solid', v === 'arrow' ? '#ffe9b0' : '#ffd76a', '#fff', { s: v === 'arrow' ? 1 : 1.35 }); tail = { type: P.glow, s: v === 'arrow' ? 0.28 : 0.5, n: v === 'arrow' ? 1 : 2, c: tr, life: 0.2 }; break;
      case 'sunarrow': M(G.arrow, 'solid', '#fff0b0', '#fff', { s: 3.4, k: 2.5 }); M(G.sph, 'ghost', '#ffb72e', '#fff3c0', { s: 1 }).scale.set(0.9, 0.9, 2.4); tail = { type: P.spark, s: 0.9, n: 6, c: '#ffd35a', w: 1, life: 0.5 }; y = 1.5; break;
      case 'waterbolt': M(G.sph, 'ghost', '#35c8f0', '#e8ffff', { s: 0.28, body: 0.8 }); tail = { type: P.drop, s: 0.25, n: 1, c: '#9af0ff', life: 0.3, g: -5 }; break;
      case 'fireball': M(G.sph, 'ghost', c, '#fff0b0', { s: 0.42, body: 0.9 }); tail = { type: P.flame, s: 0.8, n: 3, c, c2: '#ffd36b', w: 0.3, life: 0.4, vy: 1 }; break;
      case 'firebolt': M(G.sph, 'ghost', '#ff7a2c', '#fff0b0', { s: 0.25, body: 0.9 }); tail = { type: P.flame, s: 0.5, n: 1, c: '#ff8a3c', life: 0.3, vy: 1 }; break;
      case 'bigsword': M(G.sword, 'solid', c2, '#fff', { s: 2.3 }); M(G.sph, 'ghost', c, c2, { s: 1 }).scale.set(0.5, 0.5, 1.8); tail = { type: P.spark, s: 0.6, n: 3, c, w: 0.5, life: 0.35 }; break;
      case 'flysword': M(G.sword, 'solid', c2, '#fff', { s: 0.85 }); tail = { type: P.glow, s: 0.35, n: 1, c, life: 0.25 }; break;
      case 'ultsword': M(G.sword, 'solid', c2, '#fff', { s: 1.5 }); tail = { type: P.spark, s: 0.6, n: 2, c, w: 0.3, life: 0.3 }; break;
      case 'thunderbolt': case 'thunderlance': { const k = v === 'thunderlance' ? 1.6 : 0.8; M(G.arrow, 'solid', c2, '#fff', { s: 1.2 * k }); M(G.sph, 'ghost', c, '#fff07a', { s: 1 }).scale.set(0.3 * k, 0.3 * k, 1.1 * k); tail = { type: P.bolt, s: 0.5 * k, n: k > 1 ? 4 : 1, c, c2: '#fff07a', w: 0.5 * k, life: 0.25 }; break; }
      case 'towershot': M(G.sph, 'ghost', c, '#fff', { s: 0.5, body: 1 }); tail = { type: P.glow, s: 1.1, n: 3, c, life: 0.35 }; y = 5; break;
      case 'cannon': M(G.sph, 'ghost', c, '#fff', { s: 0.38, body: 1 }); tail = { type: P.smoke, s: 0.7, n: 1, c: '#888', life: 0.5, alpha: 1 }; break;
      case 'windbolt': M(G.arc, 'arc', '#7dffd0', '#fff', { s: 0.6 }).material.uniforms.p.value = 0.6; spin = 14; tail = { type: P.feather, s: 0.3, n: 1, c: '#7dffd0', life: 0.35 }; break;
      default: M(G.sph, 'ghost', c, '#fff', { s: 0.2, body: 1 }); tail = { type: P.glow, s: 0.35, n: 1, c, life: 0.2 };
    }
    const u = p.src; if (p.target || ['arrow', 'sunbolt', 'starbolt', 'minionbolt'].includes(v)) y = u.kind === 'tower' ? 5.8 : u.kind === 'minion' && v !== 'cannon' ? 1.1 : y; g.visible = false; this.s.add(g); const e = { p, g, y0: y + unitY(p.x, p.z), y, tail, spin, acc: 0, total: p.total || 1, lx: p.x, lz: p.z, big: ['dragon', 'phoenix', 'sunarrow', 'thunderlance'].includes(v) }; this.projs.set(p.id, e); const RW = { crescent: 3.4, dragon: 4.2, waterdragon: 2.2, phoenix: 5, knife: 0.42, phknife: 0.42, star: 1.5, starbolt: 0.5, arrow: 0.3, sunbolt: 0.5, sunarrow: 2.2, waterbolt: 0.5, fireball: 0.9, firebolt: 0.5, bigsword: 1.5, flysword: 0.5, ultsword: 0.8, thunderbolt: 0.5, thunderlance: 1.3, towershot: 1.1, windbolt: 0.5 }[v]; if(RW) {
      e.trailWidth=RW;
      e.trailColor=v==='dragon'?'#ffb52e':v==='arrow'||v==='sunbolt'||v==='sunarrow'?'#ffc04a':c;
      e.trailTip=c2;
    }
    // Defer the emitter position until the mixer has sampled the release.
    const actor=u.kind==='hero'&&this.heroes?.get(u.id);
    if(actor){
      actor.duel.projectile(p,this.simTime);
      if(actor.vis&&!p.returnTo&&Math.hypot(p.x-u.x,p.z-u.z)<2.5)e.launch=actor;
    }
    return e;
  }
  launchProjectile(e){
    const h=e.launch,p=e.p,u=h.u,pos=e.g.position;
    e.launch=null;
    if(!h.vis||!h.m.group.visible||!u.alive)return;
    const dir=p.target?Math.atan2(p.target.x-u.x,p.target.z-u.z):Math.atan2(p.dx,p.dz);
    let x=u.x,y=e.y0,z=u.z;
    if(!u.hero.melee){
      // The rig's bow and spell hand are on the left. Bolts and knives
      // emerge from the weapon hand. Matrix worlds are fresh after cloth.
      const hand=u.hero.id==='leisun'?'hand_r':'hand_l';
      const t=h.m.b[hand].matrixWorld.elements;
      if(Math.hypot(t[12]-x,t[14]-z)<2.2){
        x=t[12];y=t[13];z=t[14];
        e.offX=x-pos.x;e.offY=y-pos.y;e.offZ=z-pos.z;
        e.lift=.093;
      }
    }
    this.wakes.release(this,u,y,dir,p.target?1.62:2.19,x,z);
  }
  projUpdate(dt, alpha, visible) {
    for (const [id, e] of this.projs) { const p = e.p; if (!p.alive) { e.g.removeFromParent(); this.projs.delete(id); continue; }
      const x = p.px + (p.x - p.px) * alpha, z = p.pz + (p.z - p.pz) * alpha; let y; if (p.target) { const d = Math.hypot(p.target.x - x, p.target.z - z), k = Math.max(0, Math.min(1, 1 - d / Math.max(0.5, e.total))), ty = unitY(p.target.x, p.target.z) + (p.target.kind === 'tower' ? 3 : p.target.kind === 'minion' ? 0.8 : 1.25); y = e.y0 + (ty - e.y0) * k + Math.sin(k * Math.PI) * (p.vis === 'cannon' ? 1.6 : 0.3); } else y = unitY(x, z) + e.y; const vx = x - e.lx, vz = z - e.lz; e.g.position.set(x, y, z); const see = visible(p); e.g.visible = see; if (p.target && (vx || vz)) e.g.rotation.y = Math.atan2(vx, vz); else if (p.dx || p.dz) e.g.rotation.y = Math.atan2(p.dx, p.dz); if (e.spin) e.g.children[0].rotation.z += e.spin * dt; if (p.vis === 'bigsword' || p.vis === 'ultsword') e.g.rotation.z = Math.sin(this.time * 10) * 0.2;
      // Never draw a line from the origin on spawn or across hidden terrain.
      if(!see){e.tracking=false;e.launch=null;e.lift=0;}
      if (see) {
        if(e.launch)this.launchProjectile(e);
        if(e.lift>0){
          const blend=(e.lift/.093)**2, pos=e.g.position;
          pos.x+=e.offX*blend;pos.y+=e.offY*blend;pos.z+=e.offZ*blend;
          e.lift-=dt;
        }
        if(e.trailWidth && !e.tracking && this.rib.length<46){
          e.tracking=true;
          this.ribbon(()=>p.alive && this.projs.get(id)===e && e.g.visible ? e.g.position : null,
            e.trailWidth,e.trailColor,e.trailTip);
        }
        const t = e.tail; e.acc += dt * 60 * this.q; while (e.acc > 1) { e.acc -= 1; const k = Math.random(); this.burst(e.lx + vx * k, y, e.lz + vz * k, { n: t.n, c: t.c, c2: t.c2 || t.c, type: t.type, s: t.s, s1: t.s * 0.2, life: t.life, r: t.w || 0.05, h: t.w ? t.w * 0.4 : 0, sp: t.w ? 1.5 : 0.3, g: t.g || 0, vy: t.vy || 0, alpha: t.alpha, a: 0.75, k: t.alpha ? 0.7 : 1.7, vx: -vx * 3, vz: -vz * 3 }); } } e.lx = x; e.lz = z; }
  }
  hit(ev,p){
    const {x,z,vis}=ev,y=unitY(x,z)+1.1,[c,c2]=this.colors(p?.src);
    if(!ev.hit||p?.tx!=null){
      // Maximum range, a return flight or a dead target: let the tail
      // evaporate without an impact ring, bright core or debris.
      this.burst(x,y,z,{n:3,c,c2,type:P.glow,s:.17,sp:1.3,life:.18,a:.34});
      return;
    }
    const special=/^(dragon|phoenix|waterdragon|sunarrow|crescent|bigsword|ultsword|thunderlance)$/.test(vis);
    const full=p?.src?.kind==='hero'&&this.wakes.impact(this,p.src,x,y,z,
      Math.atan2(p.dx,p.dz),p.target?(p.crit?2.04:1.43):2.41);
    const col=vis==='dragon'?'#ffc14a':vis==='waterdragon'?'#6fe8ff':c;
    if(full&&special&&this.crowd>.7){
      this.flourish(1,x,y-.65,z,2.58,.61,col,p.src.team);
      if(this.flash&&!this.resonance.calm)comets(this,x,y,z,2.82,1.85,col,.62);
    }
    const n=full?(special?16:8):vis==='minionbolt'?3:5;
    const push=special?5.2:3;
    this.burst(x,y,z,{n,c:col,c2,type:vis==='waterdragon'?P.drop:P.spark,
      s:full?.43:.27,sp:full?7:4,life:full?.39:.25,g:-8,
      vx:(p?.dx||0)*push,vz:(p?.dz||0)*push,vy:1.4});
    if(full&&this.flash&&!this.resonance.calm)
      this.one(x,y,z,{c:col,s:special?2.4:1.3,s1:.25,life:.16,k:1.35});
  }

  /* ----- areas ----- */
  areaAdd(a, src, hostile) {
    const sl = SEAL[src?.hero?.id] ?? 4;
    const [c, c2, tr] = this.colors(src), o = { c, c2, tr, a, src, list: [], acc: 0, t: 0 }, total = Math.max(0.05, a.delay) + a.dur; const keep = (e) => (o.list.push(e), e); const fol = a.follow ? () => a : null;
    if (a.warn && a.delay > 0.12) keep(this.disc('warn', a.x, a.z, a.r, { c: hostile ? '#ff3a24' : '#3ac8ff', c2: hostile ? '#ffb08a' : '#c8f6ff', k: 1.23, k2: 1.55, dur: a.delay, follow: fol }));
    const d = a.delay; switch (a.vis) {
      case 'runes': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c, c2: tr, dur: total + 0.2 })); break; case 'meteorfield': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c, c2: '#ffe9a6', dur: total + 0.3 })); break; case 'goldring': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c: tr, c2: '#fff', dur: d, follow: fol, a: 0.7 })); break;
      case 'healfield': this.lotus(a.x, groundY(a.x, a.z), a.z, a.r * 0.55, '#38d8c0', '#ffd0e4', total); keep(this.disc('water', a.x, a.z, a.r, { c: '#2ad8b8', c2: '#e0fff4', dur: total })); keep(this.disc('seal', a.x, a.z, a.r * 0.95, { seal: sl, c: '#66ffd8', c2: '#ffd0e4', dur: total, a: 0.6 })); break; case 'firefield': keep(this.disc('fire', a.x, a.z, a.r * 1.1, { c: '#ff5a1c', c2: '#ffd36b', dur: total, a: 0.8 })); break; case 'swordfield': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c, c2: '#fff', dur: total, follow: fol })); for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; keep(this.mesh('fsw', this.G.sword, () => this.M.steel, total, (k, m, t) => { const q = an + t * 1.3, s = Math.min(1, t * 5) * (k > 0.9 ? (1 - k) * 10 : 1); m.position.set(a.x + Math.cos(q) * a.r * 0.82, groundY(a.x, a.z) + 2.1 - Math.min(1, t * 4) * 0.9, a.z + Math.sin(q) * a.r * 0.82); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(Math.max(0.01, s) * 1.25); }, { shadow: true })); } break;
      case 'elecnet': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c, c2: '#fff07a', dur: total + 0.3, a: 0.8 })); keep(this.disc('net', a.x, a.z, a.r, { a: 0.55, c, c2: '#fff7b0', dur: total + 0.3 })); break; case 'blizzard': keep(this.energy('cyl', this.G.cyl, 'wind', total, (k, m) => { m.position.set(a.x, groundY(a.x, a.z), a.z); m.scale.set(a.r, 3.2, a.r); }, { c: '#5ab8f0', c2: '#fff', tile: [14, 2], k: 1.2, k2: 1.8 })); keep(this.disc('frost', a.x, a.z, a.r, { c: '#5ab8f0', c2: '#e8fbff', dur: total, follow: () => a, a: 0.75 })); keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c: '#8fe4ff', c2: '#fff', dur: total, follow: () => a, a: 0.55 })); break; case 'arrowrain': keep(this.disc('seal', a.x, a.z, a.r, { seal: sl, c: tr, c2: c, dur: total + 0.2, a: 0.6 })); break;
      case 'meteor': case 'bigmeteor': { const big = a.vis === 'bigmeteor', s = big ? 2.1 : 0.75, h = 18; keep(this.mesh('met', this.G.rock, () => this.M.lava, Math.max(0.1, d), (k, m, t) => { const q = 1 - k, y = groundY(a.x, a.z) + q * h + s * 0.4; m.position.set(a.x - q * 7, y, a.z - q * 4); m.rotation.set(t * 5, t * 4, 0); m.scale.setScalar(s); if (k < 1) this.burst(m.position.x, y, m.position.z, { n: big ? 4 : 2, c, c2: '#ffe9a6', type: P.flame, s: s * 1.8, s1: 0.2, life: 0.45, r: s * 0.6, sp: 1, vy: 3 }); }, { shadow: true })); break; }
      case 'shockwave': case 'rockspike': case 'azureburst': case 'lightningstrike': case 'crystalfall': case 'quake': break; default:
    } this.areas.set(a.id, o); if (a.delay <= 0.12 && a.dur === 0) void 0; return o;
  }
  areaHit(ev) {
    const o = this.areas.get(ev.id), [c, c2, tr] = o ? [o.c, o.c2, o.tr] : ['#fff', '#fff', '#fff'], x = ev.x, z = ev.z, r = ev.r, y = groundY(x, z);
    // Damage-over-time ticks share one eruption to avoid a full-screen wash.
    if(o && r>1 && (o.started==null || this.time-o.started>.72)){
      o.started=this.time;
      const heal=ev.vis==='healfield';
      const floor=Math.max(y,unitY(x,z))+.18;
      if(ev.n>0 && o.src?.kind==='hero'){
        this.wakes.impact(this,o.src,x,floor,z,o.src.dir,Math.min(4.2,r*1.14));
      }else this.flourish(heal?2:1,x,floor,z,r,heal ? .94 : .66,c,o.src?.team,.9);
    }
    switch (ev.vis) {
      case 'goldring': this.slash(x, y + 1, z, 0, r, tr, '#fff', { full: 1, dur: 0.4 }); this.ring(x, z, r, tr, '#fff'); this.burst(x, y + 0.5, z, { n: 26, c: tr, c2, type: P.spark, s: 0.5, sp: 13, life: 0.45, flat: 1 }); break;
      case 'nova': this.disc('seal', x, z, r, { seal: SEAL[o?.src?.hero?.id] ?? 2, c, c2: '#ffe9a6', dur: 0.7 }); this.ring(x, z, r, c, c2, { dur: 0.55 }); this.energy('sph', this.G.sph, 'shield', 0.5, (k, m, t, u) => { m.scale.setScalar(r * (0.4 + k * 0.65)); u.a.value = 1 - k; }, { c, c2, pos: V(x, y + 0.8, z) }); this.burst(x, y + 1, z, { n: 24, c, c2: '#ffe9a6', type: P.star, s: 0.55, sp: 10, life: 0.6 }); break;
      case 'meteor': case 'bigmeteor': { const b = ev.vis === 'bigmeteor'; this.boom(x, z, r, c, '#ffe9a6', b ? 1.8 : 0.8); break; }
      case 'arrowrain': for (let i = 0; i < 14; i++) { const a = R(0, TAU), d = r * Math.sqrt(Math.random()), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, dl = R(0, 0.35); this.mesh('rain', this.G.arrow, () => energyMat(FR.solid), 0.55, (k, m, t) => { const q = Math.max(0, 1 - t / 0.18); m.material.uniforms.c.value.copy(C('#ffdf8a', 1.6)); m.material.uniforms.c2.value.set(3, 3, 2.5); m.position.set(px - q * 2, groundY(px, pz) + 0.35 + q * 9, pz - q * 1.5); m.rotation.set(1.35, 0, 0.15); m.scale.setScalar(k > 0.8 ? (1 - k) * 5 : 1.1); }, { delay: dl }); } this.burst(x, y + 0.1, z, { n: 12, c: tr, type: P.spark, s: 0.35, sp: 4, life: 0.4, r, jit: 0.35 }); break;
      case 'rockspike': this.spikes(x, z, r, Math.round(6 + r * 3), o?.src?.type === 'overlord' ? 'violet' : 'rock', { s: 0.7 + r * 0.28 }); this.dust(x, z, r); this.disc('crack', x, z, r * 1.3, { c: '#ffb45a', dur: 1.6 }); break; case 'quake': this.ring(x, z, r, '#ffc46a', '#fff0c0', { dur: 0.6 }); this.disc('crack', x, z, r * 1.2, { c: '#ffb04a', dur: 2 }); this.spikes(x, z, r * 0.9, 14, 'rock', { s: 1.2 }); this.dust(x, z, r * 1.2); this.light(x, 3, z, '#ffb04a', 60); break;
      case 'healfield': this.burst(x, y, z, { n: 8, c: '#8affd8', c2: '#ffd0e4', type: P.petal, s: 0.3, s1: 0.1, sp: 1, vy: 2, life: 0.9, r, drag: 0.6 }); break; case 'splash': this.splash(x, z, r); break; case 'firepillar': this.pillar(x, z, r * 0.8, 6.5, '#ff5a1c', '#ffe08a', { dur: 0.85 }); this.pillar(x, z, r * 0.4, 8, '#ffb03a', '#fff6d0', { dur: 0.7 }); this.boom(x, z, r, '#ff6a1c', '#ffd36b', 0.8); break; case 'fireburst': this.boom(x, z, r, c, '#ffd36b', 0.8); break; case 'firefield': this.burst(x, y, z, { n: 12, c: '#ff6a1c', c2: '#ffd36b', type: P.flame, s: 0.9, s1: 0.2, vy: 2.6, sp: 0.6, life: 0.6, r }); break;
      case 'swordspin': this.slash(x, y + 1, z, R(0, 6), r, c, '#fff', { full: 1, dur: 0.3 }); this.slash(x, y + 1.4, z, R(0, 6), r * 0.8, c2, '#fff', { full: 1, dur: 0.3, tilt: 0.15 }); break; case 'swordfield': this.slash(x, y + 0.8, z, R(0, 6), r, c, '#fff', { full: 1, dur: 0.35, a: 0.7 }); break; case 'elecnet': this.burst(x, y + 0.2, z, { n: 10, c, c2: '#fff07a', type: P.bolt, s: 0.7, sp: 2, life: 0.3, r }); break;
      case 'frostspin': this.slash(x, y + 1, z, 0, r, c, '#fff', { full: 1, dur: 0.42 }); this.slash(x, y + 0.7, z, 2, r * 0.7, '#bfe8ff', '#fff', { full: 1, dur: 0.36, flip: 1 }); this.burst(x, y + 0.6, z, { n: 26, c, c2: '#fff', type: P.snow, s: 0.4, sp: 10, life: 0.6, flat: 1 }); this.disc('frost', x, z, r, { c: '#5ab8f0', c2: '#e8fbff', dur: 1.1, a: 0.7 }); break; case 'icespike': this.spikes(x, z, r * 0.75, 5, 'ice', { s: 1.25, dur: 0.95, jit: 0.03 }); this.burst(x, y + 0.4, z, { n: 8, c: '#bff0ff', type: P.shard, s: 0.28, sp: 5, g: -12, life: 0.6 }); break; case 'blizzard': this.burst(x, y, z, { n: 18, c: '#dff6ff', c2: '#8fd8ff', type: P.snow, s: 0.35, sp: 4, life: 0.8, r, h: 3 }); this.slash(x, y + 1.2, z, R(0, 6), r * R(0.6, 1), '#7fd4ff', '#fff', { full: 1, dur: 0.5, a: 0.55 }); break;
      case 'azureburst': this.boom(x, z, r, '#2ad0ff', '#e0ffff', 0.7); this.pillar(x, z, r * 0.6, 3.5, '#2ad0ff', '#e0ffff', { dur: 0.5 }); break; case 'shockwave': this.ring(x, z, r, c, '#fff', { dur: 0.7 }); this.ring(x, z, r * 0.7, c2, '#fff', { dur: 0.5, delay: 0.08 }); this.dust(x, z, r); this.disc('crack', x, z, r * 0.8, { c, dur: 1.6 }); this.light(x, 3, z, c, 70); break; case 'lightningstrike': this.strike(x, z, r, '#7ac8ff'); break; case 'crystalfall': this.spikes(x, z, r * 0.8, 7, 'violet', { s: 1.2 }); this.boom(x, z, r, '#a060ff', '#f0e0ff', 0.6); break;
      default: this.ring(x, z, r, c, c2); this.burst(x, y + 0.6, z, { n: 14, c, c2, type: P.spark, s: 0.4, sp: 8, life: 0.4 }); }
  }
  areaEnd(id) { const o = this.areas.get(id); if (!o) return; for (const e of o.list) if (e.life - e.t > 0.35) { e.life = e.t + 0.3; } this.areas.delete(id); }
  boom(x, z, r, c, c2, k = 1) { const y = groundY(x, z); this.ring(x, z, r * 1.15, c, c2, { dur: 0.5 }); this.disc('crack', x, z, r * 0.95, { c, dur: 1.5 }); this.one(x, y + 0.9, z, { c, s: r * 2.6, s1: r, life: 0.22, k: 1.8 }); this.burst(x, y + 0.4, z, { n: 22 * k, c, c2, type: P.spark, s: 0.6, sp: 11 * Math.sqrt(k), life: 0.55, g: -10 }); this.burst(x, y + 0.3, z, { n: 12 * k, c, c2, type: P.flame, s: r * 0.55, s1: r * 0.2, sp: 4, vy: 2, life: 0.5, r: r * 0.5 }); this.burst(x, y + 0.2, z, { n: 7 * k, c: '#6b6258', type: P.smoke, s: r * 0.5, s1: r * 1.2, sp: 2.5, vy: 1, life: 1, alpha: 1, a: 0.35, k: 0.8, r: r * 0.5 }); this.light(x, y + 2, z, c, 45 * k, 0.4); }
  dust(x, z, r) { const y = groundY(x, z); this.burst(x, y + 0.1, z, { n: 12, c: '#b8a68a', type: P.smoke, s: r * 0.3, s1: r * 0.8, sp: 5, flat: 1, life: 0.9, alpha: 1, a: 0.4, k: 0.9, r: r * 0.5 }); this.burst(x, y + 0.2, z, { n: 12, c: '#8a7a62', type: P.rock, s: 0.26, s1: 0.2, sp: 7, g: -16, life: 0.8, alpha: 1, k: 0.8, r: r * 0.5 }); }
  splash(x, z, r) { const y = groundY(x, z); this.disc('water', x, z, r, { c: '#35c8f0', c2: '#f0ffff', dur: 0.9 }); this.burst(x, y + 0.3, z, { n: 26, c: '#7fe8ff', c2: '#fff', type: P.drop, s: 0.32, s1: 0.15, sp: 8, g: -15, life: 0.8, r: r * 0.4 }); this.pillar(x, z, r * 0.6, 2.6, '#35c8f0', '#fff', { dur: 0.5, a: 0.9 }); this.onSplash?.(x, z, r); }
  strike(x, z, r, c) { const y = groundY(x, z); this.bolt(V(x + R(-3, 3), y + 17, z + R(-3, 3)), V(x, y, z), c, { w: 1.5, dur: 0.36 }); this.bolt(V(x + R(-2, 2), y + 13, z + R(-2, 2)), V(x, y, z), c, { w: 0.8, dur: 0.28, delay: 0.05 }); this.ring(x, z, r * 1.2, c, '#fff', { dur: 0.35 }); this.burst(x, y + 0.2, z, { n: 14, c, c2: '#fff', type: P.spark, s: 0.45, sp: 9, life: 0.4, g: -8 }); this.disc('crack', x, z, r, { c, dur: 1 }); this.light(x, 3, z, c, 70, 0.28); }

  /* ----- named effects ----- */
  arrive(u, lead = false){
    const {x,z}=u, y=groundY(x,z), [c,c2]=this.colors(u);
    const d=lead ? .09 : .17+.12*(u.id%5), gold='#ffda87';
    this.disc('seal',x,z,1.48,{c,c2:gold,a:.86,k:1.5,seal:SEAL[u.hero.id],delay:d,dur:2.25});
    this.pillar(x,z,.58,4.55,c,c2,{a:.58,dur:1.55,delay:d});
    this.helix(x,y,z,.84,3.1,c,gold,{dur:1.58,ry:u.id*.84,delay:d});
    this.burst(x,y+.07,z,{n:32,c,c2:gold,r:.95,h:1,type:P.star,sp:.58,vy:1.6,drag:.2,
      s:.18,s1:.05,life:1.35,delay:d,jit:.92,k:2.6});
    if(lead) {
      const source=FOUNTAINS[u.team];
      comets(this,source.x,y,source.z,5.62,3.89,'#43ceff',2.23,true,.025);
      this.ring(x,z,4.65,'#55edff',gold,{dur:1.3,delay:.17});
      this.light(x,y+2.8,z,'#8deaff',25,1.3);
    }
  }
  fx(e, get) {
    const x = e.x, z = e.z, r = e.r || 2, y = x === undefined ? 0 : groundY(x, z); let c = '#9fe8ff', c2 = '#fff'; if (e.c) [c, c2] = this.colors({ hero: { id: e.c }, skin: 0 });
    switch (e.k) {
      case 'burst': this.ring(x, z, r, c, c2); this.burst(x, y + 1, z, { n: 22, c: '#ffd36a', c2: c, type: P.spark, s: 0.5, sp: 10, life: 0.45, g: -6 }); this.light(x, 2, z, c, 30); break; case 'smoke': this.burst(x, y + 0.6, z, { n: 22, c: '#4a3a78', c2: '#8f78d8', type: P.smoke, s: 1, s1: 2.4, sp: 3, life: 1, alpha: 1, a: 0.6, k: 0.8, r: 0.8 }); this.burst(x, y + 1, z, { n: 10, c, type: P.moon, s: 0.5, sp: 4, life: 0.6 }); break;
      case 'moonslash': { const yh = this.heroOf?.('yueying', x, z); if (yh) { const w = yh.m.group.visible; yh.m.group.visible = true; const a = e.a || R(0, 6); this.clone(yh, 0.38, 1, x - yh.x - Math.sin(a) * 1.7, z - yh.z - Math.cos(a) * 1.7, a - yh.dir); yh.m.group.visible = w; } } this.slash(x, y + 1.1, z, e.a || 0, r, '#a57bff', '#f4ecff', { dur: 0.34, tilt: R(-0.6, 0.6) }); this.slash(x, y + 1.2, z, (e.a || 0) + 2.4, r * 0.9, '#dfe6ff', '#fff', { dur: 0.3, tilt: R(-0.6, 0.6), delay: 0.04 }); this.one(x, y + 1.1, z, { type: P.moon, c: '#c9a8ff', s: 2.6, s1: 3.2, life: 0.25 }); break;
      case 'starburst': this.ring(x, z, r, '#6aa8ff', '#fff'); this.burst(x, y + 1, z, { n: 24, c: '#8ec4ff', c2: '#ffe9a6', type: P.star, s: 0.6, sp: 9, life: 0.6 }); this.one(x, y + 1, z, { type: P.star, c: '#cfe4ff', s: 4, s1: 1, life: 0.25 }); this.light(x, 2, z, '#8ec4ff', 35); break; case 'sunburst': this.boom(x, z, r, '#ffb02e', '#fff3c0', 1.4); this.pillar(x, z, r * 0.45, 9, '#ffc84a', '#fff', { dur: 0.6 }); break;
      case 'wardring': this.ring(x, z, r, '#f0b04a', '#8fffc0', { dur: 0.7 }); this.disc('seal', x, z, r, { seal: 4, c: '#f0b04a', c2: '#8fffc0', dur: 1.2, a: 0.7 }); this.spikes(x, z, r * 0.95, 8, 'rock', { s: 0.6 }); break; case 'tidal': for (let i = 0; i < 3; i++) this.disc('water', x, z, r * (0.5 + i * 0.25), { c: '#2ac8d8', c2: '#f0ffff', dur: 1.4, delay: i * 0.12 }); this.disc('seal', x, z, r, { seal: 5, c: '#4fe8d8', c2: '#ffd9e8', dur: 2, a: 0.8 }); this.burst(x, y, z, { n: 60, c: '#8af0ff', c2: '#ffd0e4', type: P.petal, s: 0.4, sp: 13, life: 1.1, flat: 1 }); this.pillar(x, z, 1.5, 7, '#2ad8d0', '#b8fff4', { dur: 0.9, a: 0.55 }); this.onSplash?.(x, z, r); break;
      case 'clone': { const h = get && this.heroes?.get(e.id); if (h) { this.ghosts.add(h.m, C('#8fe0ff', 1.6), C('#fff', 2), 0.75, 1); } } this.burst(x, y + 1, z, { n: 14, c: '#8fe0ff', c2: '#fff', type: P.glow, s: 0.7, sp: 1.5, h: 0.8, life: 0.7 }); for (let i = 0; i < 3; i++) this.mesh('csw', this.G.sword, () => this.M.steel, 0.7, (k, m) => { const a = (i / 3) * TAU; m.position.set(x + Math.cos(a) * 0.6, y + 1.8 - k * 0.6, z + Math.sin(a) * 0.6); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar((1 - k) * 1.2); }); break;
      case 'thundercall': this.disc('seal', x, z, r, { seal: 8, c: '#7a8cff', c2: '#fff07a', dur: 1.4 }); this.disc('net', x, z, r, { c: '#7a8cff', c2: '#fff07a', dur: 0.8 }); this.strike(x, z, r * 0.6, '#9aa6ff'); break; case 'lightning': this.strike(x, z, r, '#9aa6ff'); break; case 'icebloom': this.spikes(x, z, r * 0.85, Math.round(5 + r * 3.5), 'ice', { s: 1 + r * 0.08, dur: 1.2 }); this.ring(x, z, r * 1.15, '#7fd4ff', '#fff'); this.disc('frost', x, z, r, { c: '#5ab8f0', c2: '#e8fbff', dur: 1.6 }); this.burst(x, y + 0.6, z, { n: 18, c: '#cff4ff', type: P.snow, s: 0.4, sp: 7, life: 0.7 }); break;
      case 'chain': { let q = null; (e.pts || []).forEach((p, i) => { const v = V(p.x ?? p[0], 0, p.z ?? p[1]); v.y = groundY(v.x, v.z) + 1.1; if (q) this.bolt(q, v, '#a8b4ff', { w: 0.55, delay: i * 0.04 }); this.burst(v.x, v.y, v.z, { n: 5, c: '#c8d0ff', type: P.spark, s: 0.35, sp: 5, life: 0.3 }); q = v; }); break; }
      case 'echo': this.disc('seal', x, z, r, { seal: 1, c: '#b48bff', c2: '#fff', dur: 0.6, a: 0.8 }); this.ring(x, z, r, '#b48bff', '#fff', { dur: 0.45 }); this.burst(x, y + 0.8, z, { n: 14, c: '#b48bff', type: P.rune, s: 0.5, sp: 5, life: 0.5 }); break; case 'frostnova': this.ring(x, z, r, '#7fd4ff', '#fff'); this.disc('frost', x, z, r, { c: '#5ab8f0', c2: '#fff', dur: 1 }); break; case 'sunfire': { const u = get?.(e.id); if (u) this.ring(u.x, u.z, 4.2, '#ff6a2c', '#ffd36b', { dur: 0.6, a: 0.5 }); break; }
      case 'flash': this.burst(x, y + 1, z, { n: 22, c: '#ffe27a', c2: '#fff', type: P.spark, s: 0.45, sp: 7, life: 0.45 }); this.one(x, y + 1, z, { c: '#ffe9a0', s: 3.2, s1: 0.4, life: 0.25 }); this.ring(x, z, 1.8, '#ffe27a', '#fff', { dur: 0.35 }); break; case 'execute': this.slash(x, y + 1.2, z, 0.8, 2.4, '#ff3a2a', '#ffe0c0', { tilt: 0.9, dur: 0.35 }); this.slash(x, y + 1.2, z, -0.8, 2.4, '#ff3a2a', '#ffe0c0', { tilt: -0.9, dur: 0.35, delay: 0.06 }); this.light(x, 2, z, '#ff4a3a', 30); break; case 'smite': this.strike(x, z, 2, '#ffb15c'); break;
      case 'nova': this.ring(x, z, r, c, c2, { dur: 0.5 }); this.burst(x, y + 0.6, z, { n: 18, c, type: P.star, s: 0.45, sp: 8, life: 0.5 }); break; case 'recall': this.pillar(x, z, 1.3, 9, '#5ad8ff', '#fff', { dur: 0.8 }); this.burst(x, y, z, { n: 26, c: '#8fe8ff', type: P.spark, s: 0.4, sp: 2, vy: 7, life: 0.8, r: 1 }); break; case 'fireburst': this.boom(x, z, r, '#ff6a1c', '#ffd36b', 1); this.burst(x, y + 1, z, { n: 16, c: '#ff9a3c', type: P.feather, s: 0.5, sp: 5, life: 0.8 }); break;
      case 'dragonbreath': { const m = get?.(e.id); if (!m) break; this.breath = { m, dx: e.dx, dz: e.dz, t: 0, d: e.t + 0.8, at: e.t }; break; } default:
    }
  }
  melee(u, t, e) {
    const [c,c2,tr]=this.colors(u), y=unitY(t.x,t.z)+(t.kind==='minion'?.7:1.15);
    if(u.kind!=='hero'){
      this.burst(t.x,y,t.z,{n:3,c,type:P.spark,s:.25,sp:4,life:.22});
      return;
    }
    const d=Math.atan2(t.x-u.x,t.z-u.z), big=e.crit||e.vis;
    // Match the stroke to the animation combo, including cancelled windups.
    const actor=this.heroes?.get(u.id), an=actor?.an;
    const attacks=an?.st?.atk??u.hero.atk;
    const move=actor?.duel?.stroke??attacks[((an?.combo||u.atkN||1)-1)%attacks.length];
    const heavy=move==='smash'||move==='slash3', thrust=move==='thrust'||move==='stab';
    const reach=Math.min(3.6,u.range+.6), hand=unitY(u.x,u.z)+1.15;
    if(actor?.vis){
      const wake=this.wakes.release(this,u,hand,d,reach*(heavy?1.12:1));
      if(!wake||(!thrust&&this.crowd>.66)){
        const tilt=move==='smash'?1.06:move==='slash2'?-.49:move==='slash3'?.12:.37;
        this.slash(u.x,hand,u.z,d,reach,big?tr:c,c2,{
          tilt,dur:heavy?.31:.23,flip:move==='slash2',full:move==='slash3'
        });
      }
    }
    this.burst(t.x,y,t.z,{n:big?14:7,c,c2,type:P.spark,s:.4,sp:big?10:7,life:.32,g:-8});
    this.one(t.x,y,t.z,{c:big?tr:c,s:big?2.4:1.4,s1:.2,life:.14,k:1.4});
    if(this.flash)this.one(t.x,y,t.z,{type:P.star,c:c2,c2:'#fff',s:big?3:1.7,s1:.3,life:.16,k:2.2});
    if(big)this.ring(t.x,t.z,1.8,tr,'#fff',{dur:.28});
  }
  death(u) { const y = unitY(u.x, u.z), [c, c2] = this.colors(u); if (u.kind === 'hero') {
      this.flourish(3,u.x,y+.22,u.z,2.26,1.42,c,u.team);
      this.burst(u.x, y + 1, u.z, { n: 30, c, c2, type: P.glow, s: 0.45, sp: 2, vy: 2.5, life: 1.3, r: 0.6, h: 1 }); this.ring(u.x, u.z, 2.6, c, c2, { dur: 0.7 }); } else if (u.kind === 'minion') this.burst(u.x, y + 0.6, u.z, { n: 7, c, c2, s: 0.35, sp: 1, vy: 2, life: 0.7, r: 0.3 }); else if (u.kind === 'monster') this.burst(u.x, y + 1, u.z, { n: u.epic ? 80 : 18, c: u.type === 'ember' || u.type === 'fire' ? '#ff8a3c' : '#8affd8', c2: '#fff', s: u.epic ? 1 : 0.5, sp: u.epic ? 8 : 3, vy: 2, life: 1.2, r: u.r }); }
  towerFall(x, z, team, big) { const c = team ? '#ff6a36' : '#3ac8ff'; this.flourish(3,x,groundY(x,z)+.15,z,big?5:3.6,1.65,c,team); comets(this,x,groundY(x,z)+2,z,big?11:6,big?10:5,c,big?2.4:1.45);
    this.boom(x, z, big ? 9 : 5, c, '#fff', big ? 3 : 2); this.dust(x, z, big ? 8 : 5); for (let i = 0; i < 3; i++) this.ring(x, z, (big ? 14 : 8) * (0.5 + i * 0.25), c, '#fff', { dur: 0.9, delay: i * 0.15 }); this.pillar(x, z, big ? 3 : 1.6, big ? 26 : 14, c, '#fff', { dur: big ? 2.2 : 1.2 }); this.burst(x, groundY(x, z) + 3, z, { n: big ? 90 : 40, c, c2: '#fff', type: P.shard, s: 0.6, s1: 0.3, sp: big ? 18 : 11, g: -12, life: 1.6 }); }
  update(dt) {
    this.wakes.update(dt);
    this.time += dt; this.chorus.update(this.time); this.resonance.update(dt); this.add.u.t.value = this.norm.u.t.value = this.time; const L = this.live; for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.t += dt; if (e.t < 0) continue; if (e.dead || e.t >= e.life) { e.m.visible = false; (this.pool[e.key] ??= []).push(e.m); L[i] = L[L.length - 1]; L.pop(); continue; } e.m.visible = true; e.fn(e.t / e.life, e.m, e.t); }
    for (const l of this.lights) { if (l.t > 0) { l.t -= dt; l.l.intensity = Math.max(0, l.t / l.d) * l.i; } else l.l.intensity = 0; } const b = this.breath; if (b) { b.t += dt; if (b.t > b.d || !b.m.alive) this.breath = null; else if (b.t > b.at * 0.55) { const y = groundY(b.m.x, b.m.z); for (let i = 0; i < 3; i++) this.burst(b.m.x + b.dx * 3.4, y + 3.2, b.m.z + b.dz * 3.4, { n: 3, c: '#2ad0ff', c2: '#e0ffff', type: i ? P.flame : P.spark, s: 1.1, s1: 2.4, sp: 2.5, vx: b.dx * 16, vz: b.dz * 16, vy: -4.5, life: 0.6, drag: 1 }); } }
    for (let i = this.rib.length - 1; i >= 0; i--) if (!this.rib[i].update(dt)) { this.ribF.push(this.rib[i]); this.rib.splice(i, 1); } this.ghosts.update(dt); this.add.flush(); this.norm.flush();
  }
  clear() { this.wakes.clear(); this.chorus.clear(); this.resonance.clear(); this.ghosts.clear(); for (const r of this.rib) { r.m.visible = false; this.ribF.push(r); } this.rib.length = 0; for (const e of this.live) { e.m.visible = false; (this.pool[e.key] ??= []).push(e.m); } this.live.length = 0; for (const e of this.projs.values()) { e.g.removeFromParent(); } this.projs.clear(); this.areas.clear(); this.breath = null; }
}
