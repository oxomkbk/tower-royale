/** Hero model: avatar head/hands/hair + tailored costume on the animation skeleton, with simulated cloth and a living face. */
import * as T from 'three';
import { hairClasp } from './regalia.js';
import { A } from './assets.js'; import { shared } from './terrain.js'; import { LOOKS, palette } from '../data/looks.js';
import { avatar, hairMesh, faceGeo } from './body.js'; import { Tailor, dress, F, dark, lite, smooth, lerp } from './tailor.js'; import { fabric } from './fabric.js'; import { Cloth } from './cloth.js'; import { GEO, TR } from './wardrobe.js'; import { Rand } from './noise.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), TAU = Math.PI * 2, cache = new Map(), gtex = {};
const ZERO = {}, ID = new T.Quaternion(), EU = new T.Euler();
const hex = (c) => '#' + new T.Color(c).getHexString();
/* ---------- face painting ---------- */
// Paint the two iris islands using the original alpha silhouette. Work in atlas
// space, so blink and expression morphs carry the iris and catchlights with them.
function paintEyes(g, sex, P, m) {
  const iris = new T.Color(m.iris || P.glow);
  const shade = (k) => hex(iris.clone().multiplyScalar(k));
  const light = hex(iris.clone().lerp(new T.Color(0xfff5cc), .48));
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.beginPath(); g.rect(1024,0,1024,512); g.clip();
  const dot = (x,y,rx,ry,col)=>{
    g.fillStyle=col; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,TAU); g.fill();
  };
  for (const cx of [1280,1792]) {
    g.save(); g.translate(cx,256); g.scale(1,1.09);
    const q=g.createLinearGradient(0,-110,0,105);
    q.addColorStop(0, '#070e20'); q.addColorStop(.36, shade(.09));
    q.addColorStop(.57, shade(.38)); q.addColorStop(.82, shade(.91)); q.addColorStop(1,light);
    g.fillStyle=q; g.fillRect(-236,-230,472,460);
    const rayCount=44;
    g.lineWidth=2;
    for (let i=0; i<rayCount; i++) {
      g.rotate(TAU/rayCount);
      g.strokeStyle = i%2 ? '#05132842' : '#f8fdf431';
      g.beginPath();g.moveTo(43+(i%4)*4,0);g.lineTo(91+7*Math.sin(i*4),0);g.stroke();
    }
    const rim = g.createRadialGradient(0,0,0,0,0,120);
    rim.addColorStop(0, '#0b0c1b00'); rim.addColorStop(.72,'#08102100');
    rim.addColorStop(.88,'#0c0f2682');rim.addColorStop(1,'#0c0c19');
    dot(0,0,163,163,rim);
    dot(0,-9,48,57,shade(.09));
    dot(0,-12,40,53,'#081328');
    dot(-44,-36,20,17,'#fffff7');
    dot(-62,-18,9,7,'#fff9ebd0');
    dot(36,40,8,9,'#fffffc');
    dot(23,54,4,4,'#ffffda');
    g.strokeStyle=light;g.lineWidth=6;g.lineCap='round';
    g.beginPath();g.arc(0,0,84,.81,1.97);g.stroke();
    g.restore();
  }
  g.restore();
  g.save(); g.globalCompositeOperation='source-atop';
  // Anchor lashes and brows in ink even for pale or silver hair.
  g.fillStyle = hex(new T.Color(m.line || P.hair).multiplyScalar(.19).lerp(new T.Color('#150b1c'),.84));
  g.fillRect(1024,512,1024,256);
  g.fillStyle = hex(new T.Color(P.hair).multiplyScalar(.28).lerp(new T.Color('#401e26'),.42));
  g.fillRect(1024,768,512,256);
  g.restore();
  // Hairline and cheek shading leave the eye whites on their own UV island.
  g.save(); g.beginPath(); g.rect(0,0,1024,1024); g.clip();
  const glaze=g.createRadialGradient(512,636,60,512,620,465);
  glaze.addColorStop(0, '#ffcea500');glaze.addColorStop(.44,'#d3695610');
  glaze.addColorStop(.74,sex==='f' ? '#97393b35' : '#6f394d39');
  glaze.addColorStop(1,'#5a1b3754');
  g.fillStyle=glaze;g.fillRect(0,0,1024,1024);
  g.restore();
}
function paintFace(sex, L, P) {
  // The view never needs the 2K source sheet at full size. Paint directly
  // into the final atlas to avoid retaining a 2K canvas per skin.
  const c = document.createElement('canvas'); c.width = L.lo ? 512 : 1024; c.height = c.width / 2;
  const g=c.getContext('2d'), m=L.make || {};
  const rgb = (h) => { const k = parseInt(hex(h).slice(1), 16); return [k >> 16, (k >> 8) & 255, k & 255]; };
  g.scale(c.width/2048,c.height/1024);
  g.imageSmoothingQuality = 'high';
  g.drawImage(A.tex[`av_${sex}_face`],0,0);
  paintEyes(g,sex,P,m);
  const blush = (x, y, rx, ry, col, al) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1), [r, G, b] = rgb(col); q.addColorStop(0, `rgba(${r},${G},${b},${al})`); q.addColorStop(1, `rgba(${r},${G},${b},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }; g.save(); g.beginPath(); g.rect(0, 0, 1024, 1024); g.clip(); const f = sex === 'f', sh = m.shadow || (f ? P.sub : '#7a4038'), al = m.sa ?? (f ? 0.34 : 0.16); for (const s of [-1, 1]) { blush(512 + s * 178, 545, 78, 34, sh, al); blush(512 + s * 218, 552, 52, 30, m.shadow2 || '#d8405a', f ? 0.42 : 0.2); blush(512 + s * 200, 690, 96, 60, '#ff6a6a', f ? 0.2 : 0.07); } blush(512,677,40,18,'#ba6352',.28); blush(512,657,19,13,'#fffaed',.38); blush(512,785,76,14,'#984042',.28);
    blush(512,770,71,9,'#6e2729',.38);
    blush(512,778,35,6,'#ffcfac',.67);
    for(const d of [-1,1]) {
      blush(512+d*159,605,97,19,'#ce705a',.16);
      blush(512+d*214,640,54,12,'#fff1cc',.34);
    } if (f || m.lip) { blush(512, 772, 60, 17, m.lip || '#d4304a', 0.72); blush(512, 781, 40, 9, '#ff9aa8', 0.4); }
  if (m.mark) { g.translate(512, 410); g.scale(m.ms || 1, m.ms || 1); g.fillStyle = m.mc || P.glow; g.strokeStyle = m.mc || P.glow; g.lineWidth = 5; g.lineCap = 'round'; g.shadowColor = m.mc || P.glow; g.shadowBlur = 8; const pet = (a, l, w2) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w2, -l * 0.5, 0, -l); g.quadraticCurveTo(-w2, -l * 0.5, 0, 0); g.fill(); g.restore(); }; if (m.mark === 'lotus') for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) pet(a, 42 - Math.abs(a) * 12, 11); else if (m.mark === 'flame') { pet(0, 60, 14); pet(-0.6, 36, 9); pet(0.6, 36, 9); g.beginPath(); g.arc(0, 8, 5, 0, 7); g.fill(); } else if (m.mark === 'star') { for (let i = 0; i < 4; i++) pet((i * TAU) / 4, i % 2 ? 24 : 42, 8); } else if (m.mark === 'moon') { g.beginPath(); g.arc(0, -14, 22, 0.2, Math.PI - 0.2); g.quadraticCurveTo(0, 10, 21, -10); g.fill(); g.beginPath(); g.arc(0, -24, 5, 0, 7); g.fill(); } else if (m.mark === 'ice') { for (let i = 0; i < 6; i++) pet((i * TAU) / 6, 34, 5); } else if (m.mark === 'bolt') { g.beginPath(); g.moveTo(6, -48); g.lineTo(-12, -14); g.lineTo(0, -16); g.lineTo(-6, 16); g.lineTo(14, -22); g.lineTo(2, -20); g.fill(); } else { pet(0, 50, 7); pet(Math.PI, 14, 6); } }
  g.restore(); if (m.scar) { g.strokeStyle = 'rgba(150,70,60,.6)'; g.lineWidth = 5; g.beginPath(); g.moveTo(650, 470); g.lineTo(700, 650); g.stroke(); } const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const img = (k, srgb, rep) => { if (gtex[k]) return gtex[k]; const t = new T.Texture(A.tex[k]); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return (gtex[k] = t); };
/* ---------- hair ---------- */
function buildHair(t, av, L, P) {
  const pos = [], nor = [], uv = [], col = [], si = [], sw = [], sway = [], ix = [], H = av.J.Head, h = L.hairdo, a = new T.Color(P.hair), b = new T.Color(P.hair2), c = new T.Color(), HI = av.idx.Head; let chb = null, cht = null; const backL = h.back || 0, y0 = H.y + 0.03;
  if (backL) chb = [-1, 0, 1].map((x) => t.chain('Head', [0, 1, 2, 3, 4].map((i) => V(x * (0.075 + i * 0.006), y0 - (backL * i) / 4, H.z - 0.085 - (1 - Math.abs(x)) * 0.02 - i * 0.012)), { type: 'hair' })); if (h.tail) { const q = h.tail; cht = t.chain('Head', [0, 1, 2, 3, 4].map((i) => { const k = i / 4; return V((q.x || 0) * (1 + k), H.y + q.y - q.len * Math.pow(k, 1.25) + Math.sin(Math.min(1, k * 2.2) * Math.PI) * 0.02, H.z + q.z - 0.02 - Math.sin(Math.min(1, k * 1.7) * 1.57) * 0.12); }), { type: 'tail' }); }
  const wb = (x, y) => { if (!chb || y > y0) return [[HI, 1]]; const q = ((y0 - y) / backL) * 4, f = T.MathUtils.clamp(x / 0.08 + 1, 0, 1.999), i = f | 0, k = f - i, s = smooth(0, 0.4, q), L_ = [...t.cw(chb[i], q, (1 - k) * s), ...t.cw(chb[i + 1], q, k * s)]; if (s < 1) L_.push([HI, 1 - s]); return L_.sort((p, r) => r[1] - p[1]).slice(0, 4); };
  const vert = (x, y, z, nx, ny, nz, u, v, W, k, sy = 0, sh = 1) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); c.copy(a).lerp(b, k).multiplyScalar(sh); col.push(c.r, c.g, c.b); let s = 0; for (let i = 0; i < 4; i++) s += W[i]?.[1] || 0; for (let i = 0; i < 4; i++) { si.push(W[i]?.[0] || 0); sw.push(W[i] ? W[i][1] / s : 0); } sway.push(sy); };
  const tip = h.tip ?? 0.35, ymin = H.y - Math.max(backL, 0.12);
  { const s = av.scalp, n0 = pos.length / 3; for (let i = 0; i < s.n; i++) vert(...[0, 1, 2].map((k) => s.pos[i * 3 + k] + s.nor[i * 3 + k] * 0.004), s.nor[i * 3], s.nor[i * 3 + 1], s.nor[i * 3 + 2], 0.5, 0.05, [[HI, 1]], 0, 0, 0.55); for (const i of s.idx) ix.push(i + n0); }
  for (const [name, o] of Object.entries(h.src)) { const g = hairMesh(name), k = o.k ?? (av.sex === 'f' ? 0.965 : 0.95), dy = o.dy || 0, dz = o.dz || 0; g.strands.forEach((st, si_) => { const [at, n, , y_, z_, , , z1] = st; if (o.skip?.includes(si_) || (o.only && !o.only(st, si_))) return; void y_; void z_; void z1; const map = new Map(); for (let i = at; i < at + n; i++) { const v = g.idx[i]; if (!map.has(v)) { map.set(v, pos.length / 3); let x = g.pos[v * 3] * k, y = g.pos[v * 3 + 1] * k + dy, z = g.pos[v * 3 + 2] * k + dz; const below = Math.max(0, -y - 0.03); if (h.len && below > 0) y -= below * (h.len - 1); x += H.x; y += H.y; z += H.z; const W = z < H.z - 0.0 || below > 0.02 ? wb(x - H.x, y) : [[HI, 1]], t_ = smooth(H.y + 0.06, ymin, y); vert(x, y, z, g.nor[v * 3], g.nor[v * 3 + 1], g.nor[v * 3 + 2], g.uv[v * 2], g.uv[v * 2 + 1], W, t_ * tip * 1.6, t_ * 0.25, 0.78 + 0.3 * smooth(-0.04, 0.1, g.pos[v * 3 + 1])); } ix.push(map.get(v)); } }); }
  // generated locks: flattened tapering strands along a spine
  const R = new Rand(17), lock = (pts, w, W, o = {}) => { const cv = new T.CatmullRomCurve3(pts), n = o.n || 14, m = 5, n0 = pos.length / 3, p = V(), tg = V(), N = V(), B = V(), u0 = R.n() * 0.7; for (let i = 0; i <= n; i++) { const k = i / n; cv.getPointAt(k, p); cv.getTangentAt(k, tg); N.set(p.x - H.x * 1, 0, p.z - (H.z + (o.cz ?? 0.02))); N.addScaledVector(tg, -N.dot(tg)).normalize(); B.crossVectors(tg, N); const q = w * Math.sin(Math.min(1, k * 5 + 0.45) * 1.5708) * Math.pow(1 - k, 0.45) + 0.0008; for (let j = 0; j <= m; j++) { const a_ = (j / m) * Math.PI - Math.PI / 2, s = Math.sin(a_), c_ = Math.cos(a_), x = p.x + B.x * s * q + N.x * c_ * q * 0.42, y = p.y + B.y * s * q + N.y * c_ * q * 0.42, z = p.z + B.z * s * q + N.z * c_ * q * 0.42; vert(x, y, z, N.x * c_ + B.x * s * 0.7, N.y * c_ + B.y * s * 0.7, N.z * c_ + B.z * s * 0.7, u0 + (j / m) * 0.28, 1 - k, W(k, x, y, z), k * (o.tip ?? tip * 2.2), k * 0.5, 0.82 + 0.25 * Math.sin(u0 * 40)); } } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a_ = n0 + i * (m + 1) + j, b_ = a_ + m + 1; ix.push(a_, b_, a_ + 1, b_, b_ + 1, a_ + 1); } };
  if (backL && !h.noGen) for (let i = 0; i < (h.backN || 22); i++) { const f = (i + 0.5) / (h.backN || 22) - 0.5, an = f * 2.5, x = Math.sin(an) * 0.094, z = H.z - 0.02 - Math.cos(an) * 0.088, l = backL * R.r(0.86, 1.06) * (1 - Math.abs(f) * 0.25), sw_ = R.r(-0.012, 0.012); lock([V(x * 0.75, H.y + 0.12, z * 0.75 + (H.z - 0.02) * 0.25), V(x, H.y + 0.04, z), V(x * 0.95, H.y - 0.06, z - 0.004), V(x * 0.92 + sw_, H.y - l * 0.5, z - 0.02), V(x * 0.82 + sw_ * 2, H.y - l, z - 0.03)], R.r(0.016, 0.024), (k, X, Y) => wb(X - H.x, Y)); }
  if (h.src.long) {
    // Sweep the outer locks from the parting into the simulated lengths.
    // The two meshes overlap over the crown so the scalp stays covered.
    for(let j=-5;j<=5;j++){
      const angle=j*.24, X=Math.sin(angle), Z=-Math.cos(angle);
      const at=(r,y)=>V(H.x+r*X,H.y+y,H.z-.012+r*Z);
      const len=.19+.056*Math.cos(j*.71);
      lock([at(.022,.197),at(.074,.174),at(.104,.121),
            at(.113,.06),at(.119,-.015),at(.123,-len)],
        .022,(k,x,y)=>wb(x-H.x,y),{n:9,tip:.18});
    }
  }
  if (h.side) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const l = h.side * (1 - i * 0.2); const W = (k, x, y) => { const q = smooth(H.y + 0.02, H.y - 0.15, y); return [[HI, 1 - q * 0.65], [av.idx.spine_03, q * 0.65]]; }; lock([V(s * 0.078, H.y + 0.13, H.z + 0.045 - i * 0.014), V(s * 0.094, H.y + 0.06, H.z + 0.052 - i * 0.02), V(s * 0.092, H.y - 0.03, H.z + 0.052 - i * 0.02), V(s * 0.084, H.y - l * 0.6, H.z + 0.085 - i * 0.02), V(s * 0.09, H.y - l, H.z + 0.11 - i * 0.02)], 0.0125, W, { n: 16 }); }
  if (cht) { const q = h.tail, cv = new T.CatmullRomCurve3(cht.pts), n = q.n || 22; for (let i = 0; i < n; i++) { const an = (i / n) * TAU * 2.4, r = 0.012 + 0.03 * Math.sqrt(i / n), l = R.r(0.8, 1), P_ = []; for (let j = 0; j <= 5; j++) { const k = (j / 5) * l, p = cv.getPoint(k), s = 0.35 + 1.5 * Math.sin(Math.min(1, k * 1.5 + 0.1) * 2.2) + (j > 3 ? R.r(-0.3, 0.5) : 0); P_.push(p.add(V(Math.cos(an) * r * s * (q.w || 1), Math.sin(an) * r * 0.25, Math.sin(an) * r * s * 0.8))); } lock(P_, R.r(0.014, 0.022) * (q.w || 1), (k) => { const z = k * l * 4, s = smooth(0, 0.35, z), L_ = t.cw(cht, z, s); if (s < 1) L_.push([HI, 1 - s]); return L_; }, { n: 18, cz: -0.12 }); } const by = H.y + q.y, bz = H.z + q.z;
    hairClasp(t,q.x||0,by,bz);
     for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU; lock([V(Math.cos(an) * 0.088, H.y + 0.13 + Math.max(0, -Math.sin(an)) * 0.02, H.z - 0.005 + Math.sin(an) * 0.1), V(Math.cos(an) * 0.066, lerp(H.y + 0.18, by, 0.5), lerp(H.z + Math.sin(an) * 0.08, bz, 0.45)), V(Math.cos(an) * 0.014 + (q.x || 0), by, bz)], 0.02, () => [[HI, 1]], { n: 8, tip: 0, cz: 0 }); } t.add(GEO.cyl(0.03, 0.022, 0.045, 14), TR((q.x || 0), by + 0.004, bz - 0.006, -0.9), 'Head', { col: P.trim, pbr: [0.95, 0.25, 0] }); t.add(GEO.tor(0.028, 0.005), TR((q.x || 0), by + 0.018, bz - 0.022, 0.65), 'Head', { col: P.glow, pbr: [0.1, 0.1, 0.5] }); }
  if (h.bun) for (const [x, y, z, r] of h.bun) { const n = 14; for (let i = 0; i < n; i++) { const an = (i / n) * TAU, P_ = []; for (let j = 0; j <= 6; j++) { const k = (j / 6) * Math.PI * 0.96 + 0.06; P_.push(V(x + Math.sin(k) * Math.cos(an + k * 0.5) * r, H.y + y + Math.cos(k) * r * 0.85, H.z + z + Math.sin(k) * Math.sin(an + k * 0.5) * r)); } const cz = z, cx = x; lock(P_, r * 0.36, () => [[HI, 1]], { n: 10, tip: 0.12, cz, cx }); } t.add(GEO.tor(r * 0.82, 0.006), TR(x, H.y + y - r * 0.55, H.z + z, Math.PI / 2), 'Head', { col: P.trim, pbr: [0.95, 0.25, 0] }); }
  // Feather the silhouette at the temples with two layers of loose locks.
  // These follow the head; the long side locks use the shoulder blend above.
  for(const side of [-1,1]) {
    const front=av.sex==='m' ? .122 : .116;
    const local=(x,y,z)=>V(H.x+x*side,H.y+y,H.z+z);
    for(let j=0;j<4;j++) {
      const x=.061+j*.009, l=(j%2 ? .016 : .026)+j*.019;
      lock([local(.018+j*.012,.164,front-.051),
            local(x-.018,.127,front-.024-j*.007),
            local(x+.007,.092,front-.041-j*.007),
            local(x+.016,.041-l*.4,front-.049-j*.007),
            local(x+.01,-l,front-.05-j*.008)],
           .014-j*.002,()=>[[HI,1]],{n:9,tip:.28});
    }
    if (L.crown==='guan'||L.crown==='ice') for(let j=0;j<3;j++) {
      lock([local(.013,.145,.084),
            local(.047+j*.005,.114,.099-j*.006),
            local(.078+j*.006,.10-j*.011,.078-j*.006),
            local(.112+j*.005,.12-j*.026,.024-j*.02)],
            .009-j*.002,()=>[[HI,1]],{n:7,tip:.34});
    }
  }
  if (h.beard) {
    // Taper the sideburns into the chin and leave the mouth clear.
    const head = () => [[HI, 1]], p = (x, y, z) => V(H.x + x, H.y + y, H.z + z);
    for (let i = -9; i <= 9; i++) {
      const f = i / 9, k = Math.abs(f), x = Math.sin(f * 1.2) * .061;
      lock([p(x, -.018 + k*k*.027, .080 - k*k*.034),
            p(x, -.033 + k*k*.021, .089 - k*k*.024),
            p(x * .74, -.054 + k*k*.023, .093 - k*k*.025),
            p(x * .4, -.094 + k*.043 + R.r(-.003,.006), .105 - k*.028)],
           .012, head, { n: 7, tip: .35 });
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) lock([
        p(side*.003, .000 + i*.002, .092), p(side*.015, .0003 - i*.003, .096),
        p(side*.027, -.006 - i*.004, .089), p(side*.042, -.018 - i*.005, .08)
      ], .0053, head, { n: 6, tip: .13 });
    }
  }
  const g = new T.BufferGeometry(), at = (n, x, k) => g.setAttribute(n, new T.BufferAttribute(x, k)); at('position', new Float32Array(pos), 3); at('normal', new Float32Array(nor), 3); at('uv', new Float32Array(uv), 2); at('color', new Float32Array(col), 3); at('sway', new Float32Array(sway), 1); at('skinIndex', new Uint16Array(si), 4); at('skinWeight', new Float32Array(sw), 4); g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1)); return g;
}
/* ---------- shading ---------- */
function patch(m, u, kind) {
  const gear = kind === 'gear', hair = kind === 'hair', skin = kind === 'skin' || kind === 'face', sway = gear || hair; if (gear) m.defines = { ...(m.defines || {}), FAB: 1 };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: shared.time, uFlash: u.flash, uRim: u.rim, uDis: u.dis, uGlow: u.glow, uPow: u.pow, uTrim: u.trim }, gear ? { uFab: { value: fabric() } } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; varying vec3 vRest; ${sway ? 'attribute float sway;' : ''} ${gear ? 'attribute vec4 fab; varying vec4 vFab; varying vec2 vFu;' : ''} ${hair ? 'varying vec2 vFu;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position; ${gear ? 'vFab=fab; vFu=uv;' : ''} ${hair ? 'vFu=uv;' : ''}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${sway ? 'transformed+=objectNormal*sway*.011*sin(uTime*2.4+position.y*7.+position.x*9.+position.z*6.);' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uDis,uPow; uniform vec4 uFlash; uniform vec3 uRim,uGlow,uTrim; varying vec3 vRest; ${gear ? 'uniform highp sampler2DArray uFab; varying vec4 vFab; varying vec2 vFu; vec4 gF; float gA;' : ''} ${hair ? 'varying vec2 vFu;' : ''} float hh(vec3 p){ return fract(sin(dot(floor(p*46.),vec3(12.9,78.2,37.7)))*43758.5); }
      vec3 bend(vec3 n, vec2 uv, vec2 nm, float k){ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition); vec2 a=dFdx(uv),b=dFdy(uv); vec3 c1=cross(q1,n),c0=cross(n,q0); vec3 t=-(c1*a.x+c0*b.x), w=-(c1*a.y+c0*b.y); float d=max(dot(t,t),dot(w,w)); float s=d==0.?0.:inversesqrt(d); return normalize(n+(t*nm.x+w*nm.y)*s*k); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nif(uDis>0.){ float d=hh(vRest)*.35+clamp(vRest.y*.36,0.,.65); if(d<uDis) discard; } ${gear ? 'gF=vFab.x<-.5?vec4(1.,.5,.5,0.):texture(uFab,vec3(vFu,floor(vFab.x+.5))); gA=gF.a; float fiber = 1.0-gF.r; diffuseColor.rgb=mix(diffuseColor.rgb*gF.r*(1.-.4*fiber),uTrim*(gF.r*.66+.27),gA);' : ''}`)
      .replace('#include <roughnessmap_fragment>', gear ? 'float roughnessFactor=clamp(mix(vFab.z+(1.-gF.r)*.18,.335,gA),.265,1.);' : '#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>', gear ? 'float metalnessFactor=mix(vFab.y*.89,.83,gA);' : '#include <metalnessmap_fragment>')
      .replace('#include <normal_fragment_maps>', gear ? 'if(vFab.x>-.5) normal=bend(normal,vFu,gF.gb*2.-1.,.72);' : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n float ndv=clamp(dot(normalize(vViewPosition),normal),0.,1.), fr=pow(1.-ndv,3.); float up=smoothstep(-.25,.85,normal.y); totalEmissiveRadiance+=uRim*${skin ? '.063' : hair ? '.19' : '.26'}*smoothstep(.42,.86,1.-ndv)*up*(.22+diffuseColor.rgb)+diffuseColor.rgb*${skin ? '.048' : kind === 'eyes' ? '.185' : '.072'}; totalEmissiveRadiance+=uFlash.rgb*uFlash.a*(.3+fr); totalEmissiveRadiance+=uGlow*uPow*fr*1.1; ${gear ? 'totalEmissiveRadiance+=diffuseColor.rgb*vFab.w*(.78+.14*sin(uTime*2.8+vRest.y*6.)); totalEmissiveRadiance+=diffuseColor.rgb*(1.-metalnessFactor)*pow(1.-ndv,2.2)*.15;' : ''} ${skin ? 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.219,.161,.164)+diffuseColor.rgb*vec3(.2,.06,.04)*pow(1.-ndv,1.5);' : ''} if(uDis>0.){ float d=hh(vRest)*.35+clamp(vRest.y*.36,0.,.65); totalEmissiveRadiance+=uGlow*4.*(1.-smoothstep(0.,.09,d-uDis)); }`);
    if (hair) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition); vec2 d1=dFdx(vFu),d2=dFdy(vFu); vec3 Th=normalize(-(dp2*d1.x-dp1*d2.x)+1e-5); Th=normalize(Th-normal*dot(Th,normal)+1e-5); float sh=(diffuseColor.r+diffuseColor.g)*.35+sin(vFu.x*70.)*.05; vec3 vd=normalize(vViewPosition);\n#if NUM_DIR_LIGHTS > 0\n vec3 hv=normalize(directionalLights[0].direction+vd); vec3 T2=normalize(Th+normal*(sh-.25)); float th=dot(T2,hv), sp=pow(sqrt(max(0.,1.-th*th)),110.); vec3 T3=normalize(Th+normal*(sh+.02)); float t3=dot(T3,hv), sp2=pow(sqrt(max(0.,1.-t3*t3)),26.); float vis=smoothstep(-.1,.4,dot(normal,directionalLights[0].direction)); reflectedLight.directSpecular+=directionalLights[0].color*vis*((.016+.016*uGlow)*sp+(.014*uGlow+diffuseColor.rgb*.17)*sp2);\n#endif\n }`);
    // A soft shoulder on the reflected light preserves local colour when a
    // showcase light gets close. Spell / hit cues remain uncompressed HDR.
    const finish = gear ? `
      float silk=(1.-metalnessFactor)*(1.-smoothstep(.52,.76,roughnessFactor));
      // Broad reflections hold the shape of gilded edges at game distance.
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float band=1.-smoothstep(.04,.46,abs(ray.y+.19*ray.x-.39));
      float sheen=pow(max(0.,.44-.56*ray.y),3.);
      float gem=smoothstep(.32,.94,vFab.w);
      vec3 horizon=vec3(1.,.87,.62)*band+vec3(.33,.64,1.)*sheen;
      vec3 foil=diffuseColor.rgb*metalnessFactor*(.11+.45*horizon);
      vec3 silkEdge=mix(diffuseColor.rgb,uGlow,.13)*silk*(.38*fr+.088*band);
      vec3 enamel=mix(uGlow,vec3(1.),.58)*gem*(.105+.86*band*band+.73*fr);
      vec3 textile=totalDiffuse*.9+totalSpecular+foil+silkEdge+enamel;
      float peak=max(textile.r,max(textile.g,textile.b));
      outgoingLight=textile*(1./(1.+max(peak-.28,0.)*.37))+totalEmissiveRadiance;
    ` : skin ? `
      float bounce=.5-.5*normal.y;
      vec3 warmFill=vec3(.18,.076,.046)*diffuseColor.rgb*bounce;
      vec3 baseLight=totalDiffuse*.87+totalSpecular*.57+warmFill;
      float peak=max(baseLight.r,max(baseLight.g,baseLight.b));
      outgoingLight=baseLight/(1.+max(peak-.45,0.)*.55)+totalEmissiveRadiance;
    ` : hair ? `
      // Suppress individual fibres once the group of strands projects
      // to less than a couple of pixels. Keep the broad highlight.
      float width=fwidth(vFu.x);
      float fine=1.-smoothstep(.001,.011,width);
      float fibres=sin(362.*vFu.x+vFu.y*3.)*.55+sin(208.*vFu.x)*.45;
      float splay=abs(normal.y-.42-.16*normal.x);
      float satin=1.-smoothstep(.036,.25,splay);
      vec3 strandLight=mix(vec3(.66,.78,1.),uGlow,.46);
      vec3 tress=totalDiffuse*.89*(1.+.19*fine*fibres)+totalSpecular*vec3(.79,.82,.93)
         + strandLight*(.115*fr+.032*satin*satin)*(.86+.3*fibres*fine);
      float peak=max(tress.r,max(tress.g,tress.b));
      outgoingLight=tress/(1.+max(peak-.35,0.)*.42)+totalEmissiveRadiance;
    ` : `
      outgoingLight=totalDiffuse*.68+diffuseColor.rgb*.38+totalSpecular*.22+totalEmissiveRadiance;
    `;
    s.fragmentShader=f.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'h6' + kind; return m;
}
/* ---------- assembly ---------- */
export function heroAssets(id, skin = 0) {
  const key = id + skin; if (cache.has(key)) return cache.get(key); const L = LOOKS[id], P = palette(id, skin), av = avatar(L.sex), t = new Tailor(av, L, P), vis = dress(t); L.extras?.(t, P); const hair = buildHair(t, av, L, P), gear = t.build(); const b = av.body, ix = []; for (let i = 0; i < b.idx.length; i += 3) { let k = 0; for (let q = 0; q < 3; q++) { const v = b.idx[i + q]; if (vis(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2], av.surf.dom[v])) k++; } if (k) ix.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]); } const bg = new T.BufferGeometry(); for (const [n, a, k] of [['position', b.pos, 3], ['normal', b.nor, 3], ['uv', b.uv, 2], ['skinIndex', b.si, 4], ['skinWeight', b.sw, 4]]) bg.setAttribute(n, new T.BufferAttribute(a, k)); bg.setIndex(ix);
  const face = L.face || {}, out = { L, P, av, s: { names: av.names, rest: av.restL, root: av.root, idx: av.idx }, key, chains: t.chains, geo: { body: bg, face: faceGeo(av, 'face', face), eyes: faceGeo(av, 'eyes', face), hair, gear }, tex: { face: paintFace(L.sex, L, P) } }; for (const g of Object.values(out.geo)) g.boundingSphere = new T.Sphere(V(0, 1, 0), 2.6); cache.set(key, out); return out;
}
export class HeroModel {
  constructor(id, skin = 0, { shadow = true } = {}) {
    const a = (this.a = heroAssets(id, skin)), av = a.av; this.id = id; this.L = a.L; this.P = a.P; this.group = new T.Group(); this.body = new T.Group(); this.group.add(this.body); const root = av.root.clone(true); this.body.add(root); const map = {}; root.traverse((b) => { if (b.isBone) map[b.name] = b; }); this.b = map; this.rootBone = root; const bones = av.names.map((n) => map[n]), inv = av.restL.map((m) => m.clone().invert()), extra = [];
    for (const c of a.chains) for (let i = 0; i < c.pts.length - 1; i++) { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; extra.push(b); bones.push(b); inv.push(c.type === 'orb' ? new T.Matrix4() : new T.Matrix4().makeTranslation(-c.pts[i].x, -c.pts[i].y, -c.pts[i].z)); } this.x = extra.slice(0, 6); const sk = (this.skel = new T.Skeleton(bones, inv)); this.cloth = new Cloth(a.chains, extra, av, { map, body: this.body });
    const u = (this.u = { flash: { value: new T.Vector4(1, 1, 1, 0) }, rim: { value: new T.Color(0.9, 0.95, 1) }, dis: { value: 0 }, lag: { value: new T.Vector4() }, glow: { value: new T.Color(a.P.glow) }, pow: { value: 0 }, trim: { value: new T.Color(a.P.trim) } }), std = (o) => new T.MeshStandardMaterial(o), sx = a.L.sex; const tone = new T.Color(a.P.skin);
    const M = { body: patch(std({ map: img(`av_${sx}_body`, 1), roughness: 0.58, color: tone }), u, 'skin'), face: patch(std({ map: a.tex.face, roughness: 0.66, color: tone }), u, 'face'), eyes: patch(std({ map: a.tex.face, roughness: 0.44, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), u, 'eyes'), hair: patch(std({ map: img('hair_c', 1, 1), normalMap: img('hair_n', 0, 1), normalScale: new T.Vector2(0.43, 0.43), vertexColors: true, roughness: 0.54, side: T.DoubleSide }), u, 'hair'), gear: patch(std({ vertexColors: true, side: T.DoubleSide, metalness: 1, roughness: 1 }), u, 'gear') };
    this.meshes = []; for (const [k, g] of Object.entries(a.geo)) { const m = new T.SkinnedMesh(g, M[k]); m.name = k; m.bind(sk, new T.Matrix4()); m.castShadow = shadow && k !== 'eyes'; m.receiveShadow = k !== 'eyes' && k !== 'face'; m.frustumCulled = false; m.boundingSphere = new T.Sphere(V(0, 1, 0), 3); this.body.add(m); this.meshes.push(m); if (k === 'eyes') m.renderOrder = 2; } this.fm = this.meshes.filter((m) => m.name === 'face' || m.name === 'eyes'); this.mats = M; this.body.scale.set((a.L.wide || 1) * a.L.scale, a.L.scale, (a.L.wide || 1) * a.L.scale); this.t = Math.random() * 9; this.blink = 2; this.mood = 0; this.fade = false;
  }
  setOpacity(o) { const tr = o < 0.99; if (tr === this.fade && !tr) return; this.fade = tr; for (const k in this.mats) { const m = this.mats[k]; m.transparent = tr || k === 'eyes'; m.opacity = o; m.depthWrite = k !== 'eyes'; } for (const m of this.meshes) m.castShadow = !tr && m.name !== 'eyes'; }
  /** cloth, floating accessories and facial life; call after the animator */
  motion(dt, vx = 0, vz = 0, yaw = 0, vy = 0) { this.t += dt; const t = this.t, g = this.group; g.updateWorldMatrix(true, false); this.level(dt); this.body.updateMatrixWorld(true); const s = this.body.scale.y * g.scale.y; this.cloth.update(dt, s, this.group.matrixWorld.elements[13], 1); void vx; void vz; void yaw; void vy;
    const W = this.body.matrixWorld, X = this.x, L = this.L, e = new T.Euler(), q = new T.Quaternion(), p = V(), o1 = V(1, 1, 1); const set = (b, x, y, z, rx, ry, rz) => { b.matrix.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), o1); b.matrixWorld.multiplyMatrices(W, b.matrix); }; if (L.orb === 'swords') X.forEach((b, i) => { const a = (i - 2.5) * 0.36; set(b, Math.sin(a) * 0.6, 1.15 + Math.cos(a) * 0.3 + Math.sin(t * 1.6 + i) * 0.03, -0.36 - Math.abs(a) * 0.05, 0.16, 0, -a * 0.95 + Math.sin(t + i) * 0.03); }); else { const a = t * 0.9; X.forEach((b, i) => { const r = i ? a + i * 1.2566 : a; set(b, Math.sin(r) * 0.58, (i ? 1.0 + i * 0.06 : 1.15) + Math.sin(t * 1.5 + i) * 0.06, Math.cos(r) * 0.58, i ? t : t * 0.7, i ? r : t, 0); }); }
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.8 + Math.random() * 3.6; const bl = this.blink < 0 ? Math.sin((-this.blink / 0.16) * Math.PI) : 0; for (const m of this.fm) { const I = m.morphTargetInfluences; I[0] = Math.max(bl, this.dead ? 1 : 0); I[1] = this.smile || (this.expression ?? 0) * .18; I[2] = (this.shout || 0) * 0.7; I[3] = Math.max(this.mood, this.shout || 0) * 0.8;
      I[4] = (this.expression ?? 0) * (1 - I[2]);
      I[5] = (this.expression ?? 0) * .38; }
  }
  /** keeps the gaze up and forward whatever the body is doing; `look` adds a target yaw/pitch */
  level(dt) { const k = (this.gaze = lerp(this.gaze ?? 0.75, this.dead ? 0 : this.gazeT ?? 0.75, 1 - Math.exp(-dt * 8))); if (k < 0.02) return; const H = this.b.Head, N = this.b.neck_01; this.body.updateMatrixWorld(true); const q0 = H.getWorldQuaternion(this._q0 ??= new T.Quaternion()), r = (this._r ??= new T.Quaternion().setFromRotationMatrix(this.a.av.rest.Head)), bq = this.group.getWorldQuaternion(this._bq ??= new T.Quaternion()), look = this.look || ZERO; const want = (this._w ??= new T.Quaternion()).setFromEuler(EU.set(look.p || 0, look.y || 0, look.r || 0, 'YXZ')).premultiply(bq).multiply(r), d = (this._d ??= new T.Quaternion()).copy(q0).invert().premultiply(want); d.slerp(ID, 1 - k); const hd = (this._h ??= new T.Quaternion()).copy(d).slerp(ID, 0.5); for (const b of [N, H]) { const p = b.parent.getWorldQuaternion(this._p ??= new T.Quaternion()), w = b.getWorldQuaternion(this._ww ??= new T.Quaternion()); w.premultiply(hd); b.quaternion.copy(p.invert().multiply(w)); b.updateMatrixWorld(true); } }
  bonePos(n, v = new T.Vector3()) { return v.setFromMatrixPosition(this.b[n].matrixWorld); }
  dispose() { for (const m of Object.values(this.mats)) m.dispose(); this.skel.dispose(); this.group.removeFromParent(); }
}
