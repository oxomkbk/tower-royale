/** Asset loading with progress, shared PBR material factory. */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const base = import.meta.env.BASE_URL + 'assets/';
export const A = { tex: {}, glb: {}, hdr: {}, aniso: 8 };
const SETS = ['grass', 'forest', 'river', 'cliff', 'brick', 'marble', 'roof', 'wood', 'block', 'bark', 'metal', 'sand'];
const GLBS = ['chr/UAL1', 'chr/UAL2', 'chr/Male_Base', 'chr/Female_Base', 'chr/Male_Ranger', 'chr/Female_Ranger', 'chr/Male_Peasant', 'chr/Female_Peasant', 'chr/Hair_Beard', 'chr/Hair_Buns', 'chr/Hair_Long', 'chr/Hair_SimpleParted', 'chr/Hair_Buzzed',
  'chr/av_f', 'chr/av_m', 'chr/hair', 'mob/Wolf', 'env/rock_moss_set_01', 'env/rock_moss_set_02', 'env/namaqualand_boulder_02', 'env/fern_02', 'env/shrub_02', 'env/tree_stump_01'];
const CHR = ['av_f_face', 'av_m_face', 'av_f_body', 'av_m_body', 'hair_c', 'hair_n'];

export async function loadAssets(onProgress) {
  const gl = new GLTFLoader(), tl = new T.ImageBitmapLoader(), hl = new HDRLoader(); tl.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const jobs = []; let done = 0; const run = (p) => jobs.push(p); const retry = async (f) => { for (let i = 0; ; i++) try { const v = await f(); done++; onProgress?.(done / total); return v; } catch (e) { if (i >= 2) throw e; } };
  const total = SETS.length * 2 + GLBS.length + CHR.length + 1;
  for (const k of CHR) run(retry(() => tl.loadAsync(`${base}chr/${k}.webp`)).then((im) => { A.tex[k] = im; }));
  for (const s of SETS) for (const k of ['c', 'n']) run(retry(() => tl.loadAsync(`${base}tex/${s}_${k}.webp`)).then((im) => { A.tex[`${s}_${k}`] = im; }));
  for (const g of GLBS) run(retry(() => gl.loadAsync(`${base}${g}.glb`)).then((m) => { A.glb[g.split('/')[1]] = m; }));
  run(loadHdr('day').then(() => { done++; onProgress?.(done / total); }));
  async function loadHdr(k) { A.hdr[k] = await hl.loadAsync(`${base}hdr/${k}.hdr`); A.hdr[k].mapping = T.EquirectangularReflectionMapping; }
  A.loadHdr = async (k) => { if (!A.hdr[k]) await loadHdr(k); return A.hdr[k]; };
  await Promise.all(jobs);
}
const texCache = new Map();
export function tex(name) { // name e.g. 'marble_c'
  if (texCache.has(name)) return texCache.get(name); const t = new T.Texture(A.tex[name]); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = A.aniso; t.colorSpace = name.endsWith('_c') ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; texCache.set(name, t); return t;
}
/** normal maps are stored as (nx, ny, roughness) to save a texture fetch */
export function packNR(mat) {
  const prev = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * texture2D(normalMap, vNormalMapUv).b * 1.6, .04, 1.);')
      .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)));')); }; return mat;
}
export function pbr(set, o = {}) { const { ns = 1, ...rest } = o; return packNR(new T.MeshStandardMaterial({ map: tex(set + '_c'), normalMap: tex(set + '_n'), normalScale: new T.Vector2(ns, ns), roughness: 1, metalness: 0, ...rest })); }
/** 2D texture array built from loaded bitmaps (terrain splatting) */
export function texArray(names, srgb, size = 1024) {
  const c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(size * size * 4 * names.length);
  names.forEach((n, i) => { g.drawImage(A.tex[n], 0, 0, size, size); d.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); });
  const t = new T.DataArrayTexture(d, size, size, names.length); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = A.aniso; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t;
}
