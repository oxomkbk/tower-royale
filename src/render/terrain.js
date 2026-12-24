/** Splat-mapped terrain (7 PBR layers in texture arrays), river water and waterfalls. */
import * as T from 'three';
import { TOWERS, HALF, walkSdf, laneDist, pathDist, baseDist, pitDist, riverDist, RIVER_HW, riverOffset, WATER_Y } from '../sim/map.js';
import { fbm, noise, smooth, lerp } from './noise.js';
import { texArray } from './assets.js';

export const EXT = 112;
export { WATER_Y };
const lane01 = (x, z) => smooth(0.6, -2.2, laneDist(x, z));

export function heightExact(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z)), rd = riverDist(x, z), t = (x + z) / Math.SQRT2, inside = m < HALF + 4; let h = (fbm(x * 0.35, z * 0.35, 3) - 0.5) * 0.14;
  const dip = smooth(RIVER_HW + 0.8, RIVER_HW - 3, rd), ln = inside ? lane01(x, z) : 0, pit = smooth(-1.2, -3.4, pitDist(x, z));
  h = lerp(h, 0.06, pit); h -= 1.05 * dip * (1 - ln * 0.82) * (1 - pit); const ring = smooth(1, -1.5, pitDist(x, z)) * (1 - pit); h = Math.min(h, lerp(h, -0.8, ring * (1 - ln)));
  const bs = smooth(-0.2, -3.2, baseDist(x, z)); h = lerp(h, 1.05, bs);
  let d = walkSdf(x, z); if (m > HALF - 3.5) d = Math.max(d, m - (HALF - 3.5)); const rv = smooth(RIVER_HW + 2.5, RIVER_HW, rd);
  if (d > 0) {
    let c = 1.9 + fbm(x * 0.12 + 5, z * 0.12, 4) * 2.4 + Math.min(d, 7) * 0.32 + (noise(x * 0.9, z * 0.9) - 0.5) * 0.7; const o = m - HALF;
    if (o > 0) { const south = smooth(40, 78, z), east = smooth(60, 90, x) * 0.35, f = (1 - south) * (1 - east); c += smooth(0, 34, o) * (8 + fbm(x * 0.045, z * 0.045, 5) * 40) * f + o * 0.04; }
    const w = smooth(0.05, 1.7, d); let hh = lerp(h, c, w);
    if (m > HALF - 4 && rv > 0) { if (t < 0) hh = lerp(hh, smooth(-97.5, -100.5, t) * 12 - 0.9, rv * smooth(-112, -100, t) ); else hh = lerp(hh, -1.4, rv); }
    h = hh;
  }
  return h;
}
const HR = 2.5, HN = Math.round(EXT * 2 * HR) + 1; const H = new Float32Array(HN * HN);
for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) H[j * HN + i] = heightExact(i / HR - EXT, j / HR - EXT);
export function groundY(x, z) { let u = (x + EXT) * HR, v = (z + EXT) * HR; u = Math.max(0, Math.min(HN - 1.001, u)); v = Math.max(0, Math.min(HN - 1.001, v)); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * HN + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + HN] * (1 - a) + H[k + HN + 1] * a) * b; }
/** feet height: units wade instead of sinking to the river bed */
export const unitY = (x, z) => Math.max(groundY(x, z), WATER_Y - 0.24);

export const shared = { irradiance: {value:null}, lampPower: {value:0}, time: { value: 0 }, wind: { value: 1 }, sunDir: { value: new T.Vector3(0.4, 0.8, 0.3) }, sunCol: { value: new T.Color(1, 0.95, 0.85) }, hero: { value: new T.Vector3(0, -100, 0) }, occ: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, -100, 0, 0)) }, msaa: { value: 1 } };

const FOUND = TOWERS.filter((t) => t.tier < 4);
/** offset to the closest lane tower: drives the circular foundation paving */
function towerOff(x, z) { let b = 1e9, o = [99, 99]; for (const t of FOUND) { const dx = x - t.x, dz = z - t.z, d = dx * dx + dz * dz; if (d < b) { b = d; o = [dx, dz]; } } return o; }
// Ground-only light and contact atlas. Baked once, shared by the shore and the
// terrain. Objects stamp into it before first render, without per-object decals.
export function groundAtlas() {
  const size = 1024, data = new Uint8Array(size * size * 4);
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  // 0 occlusion, 1 beaten footpath, 2 wild ground cover, 3 lantern spill.
  function stamp(x, z, radius, intensity, channel = 0, core = 0) {
    const scale = size / (2 * EXT);
    const cx = (x + EXT) * scale - 0.5, cz = (z + EXT) * scale - 0.5;
    const r = radius * scale;
    for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(size-1, cz + r); j++) {
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(size-1, cx + r); i++) {
        const k = (j * size + i) * 4 + channel, d = (i-cx)**2 + (j-cz)**2;
        if (d < r*r) data[k] = Math.max(data[k], 255 * intensity * smooth(1, core, Math.sqrt(d) / r));
      }
    }
  }
  return { data, size, tex, stamp };
}
function controlTextures(atlas) {
  const N = atlas.size, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4), c = 255;
  // Lane and path geometry have both diagonal symmetries. Noise, props and
  // tower locations remain independent. Cache distances on the folded grid.
  const laneGrid = new Float32Array(N * N / 2).fill(NaN);
  const pathGrid = new Float32Array(laneGrid.length);
  const fields = atlas.data;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N * EXT * 2 - EXT, z = (j + 0.5) / N * EXT * 2 - EXT, k = (j * N + i) * 4, m = Math.max(Math.abs(x), Math.abs(z)); const n = fbm(x * 0.28, z * 0.28, 4) - 0.5, n2 = fbm(x * 0.09 + 40, z * 0.09, 3) - 0.5, d = m > HALF - 3.5 ? Math.max(walkSdf(x, z), m - HALF + 3.5) : walkSdf(x, z), rd = riverDist(x, z);
    const inn = m < HALF;
    let ld = 99, pd = 99, td2 = 1e5;
    if (inn) {
      const u = Math.abs(x) > Math.abs(z) ? i : j, v = u === i ? j : i;
      const slot = u < N / 2 ? u * N + v : (N-1-u)*N + (N-1-v);
      if (Number.isNaN(laneGrid[slot])) {
        laneGrid[slot] = laneDist(x,z);
        pathGrid[slot] = pathDist(x,z);
      }
      ld = laneGrid[slot]; pd = pathGrid[slot];
      for (const tower of FOUND) {
        const dx = x - tower.x, dz = z - tower.z;
        td2 = Math.min(td2, dx*dx + dz*dz);
      }
    }
    const lane = Math.max(smooth(.24,-1.04,ld+n*1.83), smooth(5, 4.3, Math.sqrt(td2) + n));
    const brick = smooth(1.5, -0.6, ld + n * 4) * (1 - lane);
    const pitD = inn ? pitDist(x,z) : 99;
    const base = inn ? smooth(0.2, -0.5, baseDist(x,z)) : 0, pit = smooth(-1.4, -2.2, pitD);
    let river = smooth(RIVER_HW + 1.4, RIVER_HW - 0.8, rd + n * 2.4) * (1 - lane);
    river = Math.max(river, smooth(0.6, -0.6, pitD) * (1 - pit) * (1 - lane));
    const forest = Math.max(smooth(0.4, -1.2, pd + n * 2.6), smooth(-0.02, 0.2, n2) * 0.9);
    let cliff = smooth(-.19,.68,d+n*.64) * smooth(3.46,1.3,d+n*4.1);
    if (!inn) cliff = Math.max(cliff, smooth(5, 13, groundY(x, z) + n * 10));
    const plaza = d < 0.4 ? Math.max(base,pit) : 0;
    let remaining = 1 - plaza;
    a[k+3] = c * plaza;
    b[k+1] = c * remaining * cliff; remaining *= 1 - cliff;
    a[k+2] = c * remaining * lane; remaining *= 1 - lane;
    b[k+2] = c * remaining * brick; remaining *= 1 - brick;
    b[k] = c * remaining * river; remaining *= 1 - river;
    a[k+1] = c * remaining * forest; a[k] = c * remaining * (1 - forest);
    b[k+3] = fbm(x * 0.055, z * 0.055, 4) * c;

    // A continuous contact band along the foot of each escarpment gives
    // depth even on the shadowless preset. Dust trails join lane and camp.
    fields[k] = c * smooth(-2.5, .31, d + n * .38) * smooth(1.6, .38, d) * (.48 + n * .26);
    fields[k+1] = c * smooth(-.3, -2.8, pd + n * 1.85 + n2 * .85);
    fields[k+2] = c * smooth(-.16, .24, n + n2 * .5);

  }
  return [a, b].map((d) => { const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.anisotropy = 4; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; });
}

export function buildTerrain(atlas = groundAtlas()) {
  const g = new T.Group(); g.name = 'terrain'; const names = ['grass', 'forest', 'river', 'cliff', 'brick']; const tc = texArray(names.map((n) => n + '_c'), true), tn = texArray(names.map((n) => n + '_n'), false), [ca, cb] = controlTextures(atlas);
  g.userData.materialMask=ca;
  const mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uBanks=shared.occ;
    Object.assign(s.uniforms, { tc: { value: tc }, tn: { value: tn }, ca: { value: ca }, cb: { value: cb }, uTime: shared.time, uGround: { value: atlas.tex }, uLamp:shared.lampPower,uRadiance:shared.irradiance,uSun: shared.sunCol });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aux; varying vec3 vW; varying vec3 vN; varying vec4 vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal; vX = aux;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tc, tn; uniform sampler2D ca, cb, uGround; uniform float uTime; uniform highp sampler3D uRadiance; uniform float uLamp; uniform vec3 uSun; varying vec3 vW; varying vec3 vN; varying vec4 vX; vec3 gN; float gR;
      uniform vec4 uBanks[4];
      // layers: 0 grass, 1 forest floor, 2 lane paving, 3 plaza paving, 4 river bed, 5 cliff, 6 verge. 2 and 3 are laid procedurally so slabs never repeat.
      const int LAY[7] = int[7](0,1,-1,-1,2,3,4); const float SC[7] = float[7](.19,.17,.1,.1,.22,.09,.2); const float KC[7] = float[7](.5,.5,0.,0.,.6,.42,.3);
      const vec3 PAL[7] = vec3[7](vec3(.112,.172,.066),vec3(.085,.132,.062),vec3(.2),vec3(.2),vec3(.15,.168,.16),vec3(.205,.212,.196),vec3(.172,.164,.132));
      float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float wrapI(float i, float n){ return n>1e5?i:mod(i,n); }
      float cellEdge(float i, float r, float n){ return (h21(vec2(wrapI(i,n),r)+3.7)-.5)*.46; }
      /** one dressed slab: xy = distance-to-joint and id hash, zw = direction to the nearest edge */
      vec4 slab(float x, float L, float y, float rh, float n){ float r=floor(y/rh), fy=y-r*rh; x+=n>1e5?h21(vec2(r,5.1))*7.:floor(h21(vec2(r,1.3))*n); float i=floor(x); float e0=cellEdge(i,r,n); if(x-i<e0) i-=1.; else if(x-i>1.+cellEdge(i+1.,r,n)) i+=1.; float a=i+cellEdge(i,r,n), b=i+1.+cellEdge(i+1.,r,n); float dl=(x-a)*L, dr=(b-x)*L, db=rh-fy; vec2 d=vec2(min(dl,dr),min(fy,db)); vec2 s=vec2(dl<dr?-1.:1.,fy<db?-1.:1.); const float c=.13; bool k=d.x<c&&d.y<c; float D=k?c-length(vec2(c)-d):min(d.x,d.y); vec2 g=k?normalize(vec2(c)-d+1e-4)*s:(d.x<d.y?vec2(s.x,0.):vec2(0.,s.y)); return vec4(D,h21(vec2(wrapI(i,n),r)),g); }
      vec4 ringSlab(vec2 o, float rh, float L, out vec2 er){ float R=length(o)+1e-4, th=atan(o.y,o.x)/6.28318+.5, rm=(floor(R/rh)+.5)*rh, n=max(5.,floor(6.28318*rm/L)); vec4 q=slab(th*n,6.28318*R/n,R,rh,n); er=o/R; return q; }
      float line(float d, float w, float aa){ return (1.-smoothstep(max(0.,w-aa),w+aa,abs(d)))*min(1.,2.*w/max(aa,.0001)); }`)
      .replace('#include <map_fragment>', /* glsl */`
      // Only a raised third-person lens can cut the near lip of a bank.
      // Keep the floor and the slope behind the player fully opaque.
      if(uBanks[0].w>1. && vW.y>uBanks[0].y+1.1){
        vec3 v=vW-cameraPosition, aim=uBanks[0].xyz+vec3(0.,1.84,0.)-cameraPosition;
        float t=dot(v,aim)/max(.01,dot(aim,aim));
        if(t>0. && t<.93){
          float r=length(v-t*aim);
          float pass=(1.-smoothstep(1.36,2.1,r))*(1.-smoothstep(.66,.93,t));
          if(pass*smoothstep(1.,1.08,uBanks[0].w)>h21(floor(gl_FragCoord.xy)))discard;
        }
      }
      vec2 cuv = (vW.xz+${EXT.toFixed(1)})/${(EXT * 2).toFixed(1)}; vec4 A = texture2D(ca,cuv), B = texture2D(cb,cuv); float W[7]; W[0]=A.r;W[1]=A.g;W[2]=A.b;W[3]=A.a;W[4]=B.r;W[5]=B.g;W[6]=B.b;
      vec3 n0 = normalize(vN); float steep = smoothstep(.82,.62,n0.y); if(steep>0.){ for(int i=0;i<7;i++) W[i]*=1.-steep; W[5]+=steep; }
      bool side = n0.y<.68; vec2 P = side ? (abs(n0.x)>abs(n0.z) ? vec2(vW.z,-vW.y) : vec2(vW.x,-vW.y)) : vW.xz; vec2 dX=dFdx(vW.xz), dY=dFdy(vW.xz); float px=max(length(dX),length(dY)); if(side){ dX=dFdx(abs(n0.x)>abs(n0.z)?vec2(vW.z,-vW.y):vec2(vW.x,-vW.y)); dY=dFdy(abs(n0.x)>abs(n0.z)?vec2(vW.z,-vW.y):vec2(vW.x,-vW.y)); dX=clamp(dX,-.4,.4); dY=clamp(dY,-.4,.4); }
      vec4 groundField = texture2D(uGround,cuv);
      vec3 lampShine=vec3(0.);
      float macro=B.a; vec3 col=vec3(0.), nr=vec3(0.); float sum=0.; float mx=0.; for(int i=0;i<7;i++) mx=max(mx,W[i]); mx-=.17; // layers clearly below the strongest one cannot show: skip them before any texture is read
      for(int i=0;i<7;i++){ if(W[i]<.015||W[i]+.06<mx) continue; float sc=SC[i]; vec3 lc, ln; float w2;
        if(LAY[i]<0){ // dressed stone: rows follow the lane, rings surround towers, plazas and pits
          vec2 q=vW.xz, er=vec2(1.,0.); vec4 S; float tr=vX.w<7.?length(vX.yz):99., edge=0., band=0., inlay=0.; bool mid=abs(q.x+q.y)<14.; float grain=textureGrad(cb,q*.105,dX*.105,dY*.105).a, blot=textureGrad(cb,q*.021+.3,dX*.021,dY*.021).a; q+=(grain-.5)*.07;
          bool court = i==3;
          float springRadius = length(q-vec2(-63.5,63.5)*sign(q.y-q.x));
          bool spring = court && springRadius < 6.7;
          bool bridge = !court && dot(q,q)<20.25;
          float radius = 0.;
          if(court || bridge) {
            bool pit = abs(q.x+q.y)>30.;
            vec2 center = bridge ? vec2(0.) : pit ? vec2(31.)*sign(q.x+q.y) :
              vec2(-1.,1.)*sign(q.y-q.x)*(spring ? 63.5 : 54.);
            vec2 o=q-center;
            radius=length(o);
            S=ringSlab(o,(spring || bridge) ? 1.5 : 1.7,2.5,er);
            edge=smoothstep(15.,19.,radius)*.7;
          }
          else if(tr<4.5){ S=ringSlab(q-vW.xz+vX.yz,1.1,1.7,er); band=step(3.95,tr); inlay=line(tr-3.82,.03,px); edge=.45; }
          else { if(mid){ S=slab((q.x+q.y)*.70711/2.4,2.4,(q.x-q.y)*.70711,1.5,1e6); S.zw=vec2(S.z+S.w,S.z-S.w)*.70711; } else if(abs(q.x)>abs(q.y)) S=slab(q.x/2.4,2.4,q.y,1.5,1e6); else { S=slab(q.y/2.4,2.4,q.x,1.5,1e6); S.zw=S.wz; } edge=smoothstep(-3.2,-.5,vX.x); band=smoothstep(.36+px,.36,abs(vX.x+1.62)); inlay=line(vX.x+2.08,.028,px); }
          if(court||bridge||tr<4.5) S.zw=er*S.w+vec2(-er.y,er.x)*S.z; if(i==2&&tr>=4.5&&band>.5) S.x=min(S.x,.36-abs(vX.x+1.62));
          float w=.024+edge*.014, j=smoothstep(w+px,max(0.,w-px*.5),S.x)*min(1.,w*2.4/max(px,.001)), bev=(1.-smoothstep(w,w+.093,S.x))*(1.-smoothstep(.092,.129,px));
          vec3 st=mix(vec3(.137,.17,.19),vec3(.214,.219,.204),smoothstep(.35,.9,fract(S.y*7.3)))*(1.+(S.y-.5)*.17)*(.9+(grain-.5)*.42+(blot-.5)*.5); st*=1.-band*.22; st*=1.+bev*.32*dot(S.zw,vec2(.5,-.8));
          // Two scales of weathering. Veining stays in local stone, tucked
          // under the hand-cut rim, so broad bands remain easy to read.
          vec2 veinUV=q*mat2(.25,.17,-.12,.48)+S.y*5.6;
          vec3 vein=textureGrad(tc,vec3(veinUV,3.),dX*.35,dY*.35).rgb;
          float grit=dot(vein,vec3(.36,.48,.16));
          float quartz=1.-smoothstep(.0,.065,abs(grain+blot*.37+grit*.19-.72));
          st*=.85+min(.39,grit*1.25)+.082*quartz;
          float etch=line(S.x-.122,.014,px);
          st*=1.-etch*(.034+edge*.11+.086*step(.86,S.y));
          float worn=smoothstep(.36,.5,grain*.6+blot*.4); float crack=0.; if(fract(S.y*13.7)>.84&&px<.05) crack=line(textureGrad(cb,q*.06+floor(S.y*97.)*.37,dX*.06,dY*.06).a-.5,.003,px*.05)*smoothstep(.05,.02,px)*smoothstep(.0,.12,S.x); st*=1.-crack*.28;
          st=mix(st,vec3(.07,.076,.074),j*(.42+edge*.3)); float moss=smoothstep(.56,.7,blot*.75+grain*.3+edge*.24-.06)*(.14+edge*.4+j*.5); st=mix(st,vec3(.13,.16,.098)*(.75+grain*.5),clamp(moss,0.,.6));
          // A bronze key pattern runs along each verge and around tower foundations.
          // The centre remains quiet, avoiding look-alike spell or danger markers.
          vec3 teamSlate = mix(vec3(.038,.085,.109),vec3(.116,.066,.057),smoothstep(-4.,4.,q.x-q.y));
          vec3 bronze = vec3(.52,.337,.126);
          float trace = 0.;
          float seam = 0.;
          if (spring || bridge) {
            float outline = bridge ? 4.2 : 6.16;
            vec3 ink = bridge ? vec3(.068,.104,.122) : teamSlate;
            float t = abs(radius-outline);
            band = 1.-smoothstep(.22,.26+px,t);
            trace = max(line(t-.202,.037,px),line(radius-1.55,.032,px));
            seam = line(radius-2.95,.039,px);
            st = mix(st,ink,bridge?.29:.62);
            st *= 1.-.20*band;
            inlay=0.;
          } else if (court) {
            float t = min(abs(radius-10.1),abs(radius-18.1));
            band = 1.-smoothstep(.42,.45+px,t);
            trace = line(t-.39,.04,px);
            seam = line(radius-13.55,.054,px);
            st *= vec3(.83,.94,1.05) * mix(.9,1.1,smoothstep(9.,13.,radius));
          } else if (tr<4.5) {
            band = 1.-smoothstep(.35,.38+px,abs(tr-3.86));
            trace = line(abs(tr-3.86)-.31,.034,px);
          } else {
            float y = vX.x + 1.63;
            float along = mid ? (q.x-q.y)*.70711 : abs(q.x)>abs(q.y)? q.y : q.x;
            float u = abs(fract(along*.50)-.5)*2.;
            float rhomb = abs(y)+u*.64;
            trace=max(line(abs(y)-.32,.038,px),line(rhomb-.22,.026,px));
            trace=max(trace,line(y+.56,.027,px));
            // Repeated scalloped lotus scroll along the outer edge.
            vec2 petal=vec2((u-.62)*.74,abs(y)*1.18-.06);
            float scroll=abs(length(petal+vec2(0.,.15))-.315);
            trace=max(trace,line(scroll,.019,px)*smoothstep(.11,.30,u));
            float bead=line(abs(y)+u*.58-.087,.037,px);
            trace=max(trace,bead);
            st*=1.-line(abs(y)-.413,.034,px)*.33;
            seam=line(y-.52,.045,px)*smoothstep(.35,.55,u);
            st *= mix(vec3(.83,.94,1.03), vec3(.80,.825,.83),edge);
          }
          float patina = clamp(.64+.33*worn-blot*.12-grain*.04-j*.32,.16,.97);
          if(court || bridge || tr<4.5){
            float arc=abs(fract(atan(er.x,er.y)*3.81972)-.5)*2.;
            float rim=tr<4.5&&!court&&!bridge ? tr-3.86 :
              radius-(spring?6.16:bridge?4.2:radius<14.?10.1:18.1);
            trace=max(trace,line(abs(rim)+arc*.23-.157,.026,px)*band);
            trace=max(trace,line(abs(rim)-.51,.023,px));
          }
          st=mix(st,teamSlate*(.72+grain*.53),band*(.69-j*.24));
          inlay=max(trace,max(seam*.91,inlay*.5))*patina;
          st=mix(st,bronze,inlay); st+=vec3(.015,.052,.042)*band*(1.-trace);
          vec3 micro=textureGrad(tn,vec3(veinUV*1.42,3.),dX*.54,dY*.54).rgb;
          float pools=smoothstep(.38,.59,blot*.63+grain*.29+S.y*.083+grit*.21)*(1.-j);
          float chips=smoothstep(.51,.73,abs(micro.x-.5)+abs(micro.y-.5)+grain*.53);
          // Water gathers in pits below the burnished lip of each stone.
          float glaze=smoothstep(.24,.82,pools+.22*grain)*(1.-bev);
          vec2 grooves=(micro.xy-.5)*(.48-.31*glaze);
          vec2 rippleUV=q*mat2(1.047,.64,-.64,1.047);
          float rseed=h21(floor(rippleUV));
          float rt=fract(uTime*(.83+.47*rseed)+19.*rseed);
          vec2 dr=fract(rippleUV)-.5+(fract(vec2(10.59,33.2)*rseed)-.5)*.37;
          float drlen=length(dr);
          float nrim=line(drlen-.323*rt,.012,max(.005,px*1.27));
          float raindrop=nrim*pow(1.-rt,1.62)*glaze*smoothstep(1.,1.5,uLamp)*step(.72,rseed);
          grooves+=dr*raindrop*.73;
          float strata=sin(grain*21.+grit*7.+q.x*.47+q.y*.86);
          st*=.99+.21*quartz+.23*(S.y-.5)+.45*(grit-.22)-.31*pools+.049*strata;
          st=mix(st,vec3(.015,.027,.046),clamp(.43*j+.37*chips,0.,1.));
          st+=vec3(.14,.121,.099)*line(S.x-.06,.016,px)*(.33+.45*S.y);
          // Lamp streaks in the glaze are visible even outside the screen.
          vec3 eye=normalize(cameraPosition-vW);
          vec2 path=-eye.xz/max(.36,eye.y)+grooves*2.4;
          vec2 stp=vW.xz+path*2.3;
          vec3 lamp=textureLod(uRadiance,vec3(stp/160.+.5,(vW.y+4.3)/14.),0.).rgb;
          float sheen=.52*pools+.04+.35*band+inlay*.5;
          // Thread the gilding with a travelling pool of coloured light. The
          // verges mirror their faction but the lane centre is reserved for combat.
          float side=mix(0.,1.,smoothstep(-12.,12.,q.x-q.y));
          vec3 silk=mix(vec3(.022,.65,1.15),vec3(1.34,.21,.032),side);
          float theta=length(q)*.64+uTime*1.61;
          float crest=pow(max(0.,.5+.5*cos(theta)),8.);
          float running=crest*(.22+.78*pow(.5+.5*sin(theta*4.),2.));
          float rim=band*(1.-j*.85);
          vec3 streak=silk*(running*(.67*inlay+.106*rim)+.08*rim);
          vec3 gleam=mix(vec3(.23,.122,.035),vec3(.67,.32,.059),crest);
          float sparkle=pow(max(.0,1.-abs(micro.y-.5)*4.),4.)*chips;
          vec3 sky=mix(vec3(.06,.23,.34),vec3(.40,.18,.105),side);
          float glint=clamp(.5+grooves.x*1.82-grooves.y*1.33,0.,1.);
          lampShine+=uLamp*W[i]*(lamp*lamp*sheen*.79+gleam*inlay+streak+
            sky*(glaze*(.028+.22*glint*glint)+raindrop*.46+sparkle*.061));
          st*=mix(vec3(1.),vec3(.56,.72,.79),glaze);
          st*=1.-.24*line(S.x-.109,.026,px)*(.35+.65*edge);
          st+=vec3(.064,.047,.025)*line(S.x-.145,.016,px)*(.2+.8*edge);
          
          lc=st; vec2 gr=vec2(textureGrad(cb,(q+vec2(.06,0.))*.105,dX*.105,dY*.105).a-grain,textureGrad(cb,(q+vec2(0.,.06))*.105,dX*.105,dY*.105).a-grain)*1.5; vec2 nn=S.zw*bev*.45-gr*(1.-j)+grooves; ln=vec3(nn.x*.5+.5,.5-nn.y*.5,.47-inlay*.21+j*.36-band*.095+grain*.067-.323*glaze); w2=max(0.,W[i]-mx); col+=lc*w2; nr+=ln*w2; sum+=w2; continue; }
        float f=float(LAY[i]); vec2 gx=dX*sc*1.7, gy=dY*sc*1.7; vec3 m=textureLod(tc,vec3(.5,.5,f),9.).rgb; vec3 c=textureGrad(tc,vec3(P*sc,f),gx,gy).rgb/m, c2=textureGrad(tc,vec3(P.yx*sc*.23+.37,f),gx.yx*.23,gy.yx*.23).rgb/m; c=mix(c,c2,.42); float lum=dot(c,vec3(.34,.5,.16)); c=mix(vec3(lum),c,.35); c=mix(vec3(1.),c,KC[i]);
        lc=PAL[i]*c; ln=textureGrad(tn,vec3(P*sc,f),dX*sc,dY*sc).rgb; ln.rg=mix(vec2(.5),ln.rg,i==5?.8:.55);
        if(i==0) lc=mix(lc,lc*vec3(1.16,1.04,.82),smoothstep(.5,.72,macro)); else if(i==5){ float mo=smoothstep(.72,.95,n0.y)*smoothstep(.36,.56,macro); lc=mix(lc*mix(vec3(.82,.88,.95),vec3(1.06,1.02,.95),smoothstep(-.5,3.4,vW.y)),vec3(.1,.145,.068),mo*.7); }
        w2=max(0.,W[i]+(W[i]<.97?min(.06,lum*.06)*smoothstep(0.,.25,W[i]):0.)-mx); col+=lc*w2; nr+=ln*w2; sum+=w2; }
      col/=sum; nr/=sum;
      float field = groundField.b;
      float verdure = min(1.,W[0]+W[1]);
      // The upper edge of ledges is softened by moss, the exposed rock picks
      // up cold slate strata. Bands follow world height through projection seams.
      if(W[5]>.03) {
        float grain = textureGrad(cb,vW.xz*.135,dX*.135,dY*.135).a;
        float stratum = fract(vW.y*.82+macro*1.4+field*.22+grain*.37);
        float ledge = mix(smoothstep(.0,.12,stratum)*(1.-smoothstep(.84,1.,stratum)),.87,smoothstep(.12,.45,px));
        vec3 detail=textureGrad(tn,vec3(P*.43,3.),dX*.43,dY*.43).rgb;
        float fissure=smoothstep(.035,.31,abs(detail.y-.5));
        float moss = smoothstep(.42,.85,field*.51+grain*.55+n0.y*.26+fissure*.19);
        nr.xy+=(detail.xy-.5)*.46*W[5];
        col*=1.-.22*fissure*W[5];
        vec3 shale = mix(vec3(.26,.38,.48),vec3(.69,.81,.85),
                         clamp((vW.y*.21+grain*.46-.18),.0,1.));
        shale *= .5+ledge*.56;
        shale = mix(shale,vec3(.28,.61,.33),moss*.88);
        col*=mix(vec3(1.),shale,W[5]);
        nr.b=mix(nr.b,.62,W[5]*(1.-ledge));
      }
      if(verdure>.03){
        vec3 green = mix(vec3(.3,.63,.9),vec3(1.03,1.32,.88),field);
        float path=smoothstep(.18,.97,groundField.g+(.5-field)*.25);
        float tufts=textureGrad(cb,P*.23,dX*.23,dY*.23).a;
        green*=.67+smoothstep(.18,.73,tufts)*.56;
        vec2 b=textureGrad(tn,vec3(P*.54,1.),dX*.54,dY*.54).xy-.5;
        nr.xy+=b*verdure*.235;
        float blades=smoothstep(.38,.76,tufts+b.y*.48)*field;
        green=mix(green,green*vec3(1.32,1.27,.66),blades);
        lampShine+=vec3(.009,.034,.017)*verdure*blades*(.45+uLamp);
        green=mix(green,vec3(1.74,1.24,1.42),smoothstep(.05,.83,path+.34*(tufts-.5))*.75);
        col*=mix(vec3(1.),green,verdure);
      }
      col*=(.74+macro*.49)*(1.-groundField.r*.82);
      float cs0=texture2D(cb,cuv*.55+vec2(.22+.2*sin(uTime*.021),.22+.2*cos(uTime*.017))).a; col*=mix(.73,1.15,smoothstep(.4,.56,cs0));
      float wet = smoothstep(.12,-.22,vW.y)*(1.-steep); col*=1.-wet*.42; nr.b=mix(nr.b,.2,wet*.75);
      if(vW.y<${(WATER_Y - 0.05).toFixed(2)} && max(abs(vW.x),abs(vW.z))<76.){ vec2 q=vW.xz*1.1; float ti=uTime*.7; for(int k=0;k<3;k++){ q+=vec2(sin(q.y*1.7+ti),cos(q.x*1.5-ti*1.1))*.55; } float ca2=pow(max(0.,.5+.5*sin(q.x*1.6)*cos(q.y*1.6)),5.); col+=ca2*vec3(.2,.32,.31)*.35; col*=vec3(.7,.92,.9); }
      diffuseColor.rgb=col; vec2 xy=nr.xy*2.-1.; gN = side ? (abs(n0.x)>abs(n0.z) ? normalize(n0+vec3(0.,xy.y,xy.x)*.9) : normalize(n0+vec3(xy.x,xy.y,0.)*.9)) : normalize(n0+vec3(xy.x,0.,-xy.y)*1.05); gR=nr.b;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 spill=mix(vec3(.07,.34,.52),vec3(.60,.14,.04),step(0.,vW.x-vW.z));
        if(length(vW.xz)<14.) spill=vec3(.62,.32,.08);
        totalEmissiveRadiance+=lampShine+spill*groundField.a*groundField.a*(1.-groundField.r)*mix(.72,.18,smoothstep(.36,.83,uSun.g));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR*1.25+.04, .08, 1.);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);');
  };
  const CH = 8, step = 0.7, per = Math.round(EXT * 2 / CH / step), st = EXT * 2 / CH / per, e = 0.4;
  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const pos = [], nor = [], idx = [], aux = [], x0 = -EXT + ci * EXT * 2 / CH, z0 = -EXT + cj * EXT * 2 / CH; for (let j = 0; j <= per; j++) for (let i = 0; i <= per; i++) { const x = x0 + i * st, z = z0 + j * st, n = new T.Vector3(groundY(x - e, z) - groundY(x + e, z), e * 2, groundY(x, z - e) - groundY(x, z + e)).normalize(); pos.push(x, groundY(x, z), z); nor.push(n.x, n.y, n.z); const o = towerOff(x, z); aux.push(Math.max(-8, Math.min(8, laneDist(x, z))), o[0], o[1], Math.hypot(o[0], o[1])); }
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) { const a = j * (per + 1) + i; idx.push(a, a + per + 1, a + 1, a + 1, a + per + 1, a + per + 2); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('aux', new T.Float32BufferAttribute(aux, 4)); G.setIndex(idx); G.computeBoundingSphere(); const m = new T.Mesh(G, mat); m.receiveShadow = true; m.castShadow = true; m.renderOrder = 1; /* after everything that can cover it */ m.matrixAutoUpdate = false; g.add(m);
  }
  return g;
}

/* ------------------------------------------------ water ------------------------------------------------ */
function rippleNormals() { // tiling normal map from summed directional waves
  const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), W = []; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 42; i++) { const f = 2 + Math.floor(r() * r() * 22), a = r() * 6.283; W.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.283, 1 / (f * 0.8 + 1)]); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0; for (const [a, b, p, k] of W) v += (1 - Math.abs(Math.sin(((a * i + b * j) / N) * Math.PI + p))) * k; h[j * N + i] = v; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)], b = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i], k = (j * N + i) * 4; const l = Math.hypot(a * 3, b * 3, 1); d[k] = (-a * 3 / l * 0.5 + 0.5) * 255; d[k + 1] = (-b * 3 / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l) * 255; d[k + 3] = 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function noiseTexture(N = 256) { const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; const w = (f, o) => { const u = i / N * f, v = j / N * f; const mix = (a, b, t) => a + (b - a) * t, fx = smooth(0, 1, i / N), fy = smooth(0, 1, j / N); return mix(mix(fbm(u + o, v + o, 4), fbm(u + o - f, v + o, 4), fx), mix(fbm(u + o, v + o - f, 4), fbm(u + o - f, v + o - f, 4), fx), fy); }; d[k] = w(6, 3) * 255; d[k + 1] = w(12, 31) * 255; d[k + 2] = w(24, 77) * 255; d[k + 3] = 255; } const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

export class Water {
  constructor(noiseTex, atlas = groundAtlas()) {
    this.group = new T.Group(); const N = 560, h = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const y = groundY((i + 0.5) / N * EXT * 2 - EXT, (j + 0.5) / N * EXT * 2 - EXT); h[(j * N + i) * 4] = Math.max(0, Math.min(255, (y + 2) / 2.5 * 255)); // Store a second height range for projected bank reflections.
      h[(j*N+i)*4+1]=Math.min(255,Math.max(0,(y-WATER_Y)*32));
      h[(j * N + i) * 4 + 3] = 255; } const ht = new T.DataTexture(h, N, N); ht.magFilter = ht.minFilter = T.LinearFilter; ht.needsUpdate = true;
    this.cubeRT = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.ripples = Array.from({ length: 16 }, () => new T.Vector4(0, 0, -99, 0)); this.ri = 0;
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uRadiance:shared.irradiance,uLamp:shared.lampPower,time: shared.time, sunDir: shared.sunDir, sunCol: shared.sunCol, hm: { value: ht }, contact: { value: atlas.tex }, nm: { value: rippleNormals() }, ns: { value: noiseTex }, env: { value: this.cubeRT.texture }, deep: { value: new T.Color(0.022, 0.15, 0.2) }, shal: { value: new T.Color(0.13, 0.42, 0.4) }, rip: { value: this.ripples }, refl: { value: 1 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */`varying vec3 vW; uniform highp sampler3D uRadiance;uniform float uLamp;uniform sampler2D hm,nm,ns,contact; uniform samplerCube env; uniform float time,refl; uniform vec3 sunDir,sunCol,deep,shal; uniform vec4 rip[16];
        void main(){ vec2 uv=(vW.xz+${EXT.toFixed(1)})/${(EXT * 2).toFixed(1)}; float b=texture2D(hm,uv).r*2.5-2.; float dep=${WATER_Y.toFixed(2)}-b; if(dep<.005) discard;
          vec2 fl=normalize(vec2(1.,1.)); vec2 p=vW.xz; vec3 n1=texture2D(nm,p*.085-fl*time*.035).xyz*2.-1., n2=texture2D(nm,p.yx*.17+vec2(.3,-.2)*time*.06-fl*time*.02).xyz*2.-1., n3=texture2D(nm,p*.4-fl*time*.1).xyz*2.-1.; vec2 nn=(n1.xy*.5+n2.xy*.35+n3.xy*.22)*.55;
          float rf=0.; for(int i=0;i<16;i++){ float a=time-rip[i].z; if(a>0.&&a<1.6){ vec2 d=p-rip[i].xy; float l=length(d), r=a*2.6*rip[i].w, w=exp(-(l-r)*(l-r)*10.24)*(1.-a/1.6); nn+=d/(l+.01)*w*.55; rf+=w*.5; } }
          vec3 N=normalize(vec3(nn.x,1.,nn.y)); vec3 V=normalize(cameraPosition-vW); float F=.03+.97*pow(max(0.,1.-max(dot(N,V),0.)),4.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sky=textureLod(env,R,1.65).rgb;
          sky/=1.+.21*max(sky.r,max(sky.g,sky.b));
          // Parallax from the reflected ray crossing the far cliff and
          // tree contact atlas. No additional scene pass or depth copy.
          vec2 slope=R.xz/max(.4,R.y);
          vec2 offsetUV=uv+(slope*2.7+nn*.65)/224.;
          float shore=texture2D(hm,offsetUV).g;
          vec4 roots=texture2D(contact,offsetUV);
          float silhouette=smoothstep(.08,.41,shore+roots.r*.28);
          float farShore=texture2D(hm,uv+slope*4.4/224.).g;
          silhouette=max(silhouette,.71*smoothstep(.24,.56,farShore));
          sky=mix(sky,vec3(.023,.112,.105)*(.46+roots.b),silhouette); float a=1.-exp(-dep*3.4); vec3 body=mix(shal,deep,smoothstep(.1,.75,dep+nn.x*.2)); vec3 HV=normalize(V+sunDir); float sp=pow(max(dot(N,HV),0.),636.)*1.23+pow(max(dot(N,HV),0.),94.)*.115;
          float L=max(.15,dot(sunCol,vec3(.33))); vec4 bank=texture2D(contact,uv);
          float flow = texture2D(ns,p*.055-fl*time*.012).r;
          vec3 bodyDeep = mix(deep*vec3(.33,.74,1.08),shal*vec3(.40,.92,.94),smoothstep(.32,.78,flow)*.56);
          body = mix(shal,bodyDeep,smoothstep(.04,.83,dep+nn.x*.27));
          vec3 c=body*L*(.75+nn.y*.81)+sky*(.103+F)*refl*1.11+sunCol*sp;
          vec3 lantern=textureLod(uRadiance,vec3(.5+(vW.xz+slope*2.8+nn*1.1)/160.,.33),0.).rgb;
          c+=lantern*lantern*uLamp*(.26+F+nn.x*.62)*refl;
          c*=1.-bank.r*.86;
          c*=1.-silhouette*.39;
          vec2 ray=vec2(p.x*.61,p.y*2.6)+vec2(-time*.135,time*.032);
          float drifts=texture2D(ns,ray*.104+nn*.042).g;
          float glint=smoothstep(.72,.94,drifts+dot(nn,vec2(.31,.29))*.97);
          c+=glint*vec3(.79,.88,.82)*sunCol*(1.-silhouette)*1.14;
          // Two advected fields fold into a drifting lattice. Only the
          // intersections light up. Keep still pools dark under the trees.
          vec2 stream=vec2(dot(p,vec2(.707)),dot(p,vec2(.707,-.707)));
          vec2 tide=stream*vec2(.078,.154)+nn*.042;
          vec2 cr=texture2D(ns,tide+vec2(-.048,.02)*time).rg;
          vec2 cr2=texture2D(ns,tide.yx*.76+cr*.31+vec2(.024,-.03)*time).bg;
          vec2 cells=abs(cr-cr2);
          float edge=min(cells.x,cells.y);
          float web=(1.-smoothstep(.0,.037,edge))*(.39+.61*flow);
          float crestLight=sin(2.1*stream.y+4.4*flow+cr.g*2.+time*.68);
          float glow=smoothstep(.53,1.,crestLight);
          vec3 ribbon=mix(vec3(.028,.063,.32),vec3(.015,.85,1.05),glow);
          float current=smoothstep(.45,.95,uLamp)*(1.-.68*bank.r)*(1.-.55*silhouette);
          c+=current*(ribbon*(.056+.12*glow+web*.38)+vec3(.68,.42,.1)*web*glint*2.);
          c+=current*vec3(.112,.66,.73)*(1.-smoothstep(.05,.42,dep))*(.42+.44*glow);
          c+=vec3(.012,.092,.085)*(1.-smoothstep(.1,.72,dep))*L;
          c+=vec3(.48,.23,.06)*bank.a*bank.a*(.62+nn.x); float fn=texture2D(ns,p*.16-fl*time*.05).g, fn2=texture2D(ns,p*.4+time*.04).b; float foam=smoothstep(.175,.02,dep+(fn-.5)*.32)*smoothstep(.32,.69,fn2+.08);
          float crest=dep+.11*sin(time*1.18+p.x*.68)+.25*(fn-.5);
          foam+=.51*(1.-smoothstep(.0,.044,abs(crest-.28)))*smoothstep(.3,.62,fn2);
          c+=vec3(.05,.19,.15)*L*pow(max(0.,sin(flow*23.+fn*11.+fn2*6.+time*.56)),9.)*.37; foam+=smoothstep(.62,.78,fn)*smoothstep(.5,.7,fn2)*.28; foam=min(1.,foam*.77*(1.-bank.r)+rf*.6); c=mix(c,vec3(.92,1.,1.)*L*.95,foam*.8); gl_FragColor=vec4(c,clamp(a*.755+F*.5+foam*.6+sp,0.,1.)*smoothstep(.005,.06,dep)); }` });
    const pos = [], idx = []; const n = 120; for (let i = 0; i <= n; i++) { const t = -99.5 + (i / n) * 206, pw = 8.6 + 6 * Math.max(smooth(16, 9, Math.abs(Math.abs(t) - 43.8)), t > 92 ? smooth(92, 106, t) * 8 : 0), o = riverOffset(t); for (const s of [-pw, 0, pw]) { const q = s + o; pos.push((t + q) / Math.SQRT2, WATER_Y, (t - q) / Math.SQRT2); } } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere(); this.mesh = new T.Mesh(g, this.mat); this.mat.side = T.DoubleSide; this.mesh.renderOrder = 1; this.group.add(this.mesh);
    this.fallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time: shared.time, ns: { value: noiseTex }, sunCol: shared.sunCol, k: { value: 1 } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D ns; uniform float time; uniform vec3 sunCol; void main(){ vec2 u=vUv; float v=u.y; float a=texture2D(ns,vec2(u.x*1.6,v*.35+time*.42)).r, b=texture2D(ns,vec2(u.x*4.2+.3,v*.5+time*.75)).g, c=texture2D(ns,vec2(u.x*9.,v*.8+time*1.1)).b; float s=smoothstep(.3,.72,a*.45+b*.35+c*.28); float e=smoothstep(0.,.12,u.x+(a-.5)*.12)*smoothstep(1.,.88,u.x+(b-.5)*.12); vec3 col=mix(vec3(.16,.5,.58),vec3(.95,1.,1.),s); col=mix(col,vec3(1.),smoothstep(.16,0.,v)*.7); float L=max(.22,dot(sunCol,vec3(.33))); gl_FragColor=vec4(col*L*1.05,e*(.62+s*.38)*smoothstep(0.,.03,v)); }` });
    this.addFall(-70.2, -70.2, 10.2, 12.6, Math.PI * 0.25, -0.8); // the river source
  }
  addFall(x, z, w, h, rot, y0, depth = 2.4) { const g = new T.PlaneGeometry(w, h, 10, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + h / 2) / h, u = p.getX(i) / w; p.setZ(i, Math.pow(Math.max(0, 1 - v), 0.45) * depth - Math.abs(u) * 0.8 + Math.sin(u * 14) * 0.12); p.setY(i, v * h); } const m = new T.Mesh(g, this.fallMat); m.position.set(x, y0, z); m.rotation.y = rot; m.renderOrder = 2; this.group.add(m); return m; }
  ripple(x, z, s = 1) { const r = this.ripples[this.ri = (this.ri + 1) % 16]; r.set(x, z, shared.time.value, s); }
  capture(renderer,scene){
    // Replacing the sky needs all six sides immediately, under the loading
    // screen. Discard an unfinished periodic update from the previous sky.
    this.face=0;
    const c=this.probe??=new T.CubeCamera(.5,400,this.cubeRT);
    c.position.set(0,2.2,0);c.renderTarget=this.cubeRT;
    const visible=this.group.visible;
    this.group.visible=false;
    try{c.update(renderer,scene)}finally{this.group.visible=visible}
  }
  refreshFace(r,scene){
    // Only high-end presets refresh periodically. Render into a spare cube
    // so the river never samples half a reflection or incomplete mipmaps.
    const camera=this.probe,face=this.face;
    if(!camera){this.capture(r,scene);return true}
    const rt=this.spare??=new T.WebGLCubeRenderTarget(256,{
      type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    });
    const old=r.getRenderTarget(),i=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
    const visible=this.group.visible,xr=r.xr.enabled,mips=rt.texture.mipmapsAutoUpdate;
    const shadow=r.shadowMap.needsUpdate,automatic=r.shadowMap.autoUpdate;
    try{
      this.group.visible=false;
      r.xr.enabled=false;r.shadowMap.autoUpdate=r.shadowMap.needsUpdate=false;
      rt.texture.mipmapsAutoUpdate=face===5&&mips;
      r.setRenderTarget(rt,face);
      r.render(scene,camera.children[face]);
    }finally{
      this.group.visible=visible;
      rt.texture.mipmapsAutoUpdate=mips;
      r.setRenderTarget(old,i,level);
      r.xr.enabled=xr;r.shadowMap.autoUpdate=automatic;r.shadowMap.needsUpdate=shadow;
    }
    this.face=(face+1)%6;
    if(this.face)return false;
    rt.texture.needsPMREMUpdate=true;
    this.spare=this.cubeRT;this.cubeRT=rt;
    this.mat.uniforms.env.value=rt.texture;
    return true;
  }
}
