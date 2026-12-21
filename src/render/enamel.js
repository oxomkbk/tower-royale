/** Surface relief for architecture. These run inside the existing packed
 * normal/roughness PBR pass, so shadowing and occlusion still apply.
 * Author-space UV tags distinguish roof sheets from trim and silk lamps
 * from solid glints within the same draw call. All source maps repeat. */
import * as T from 'three';
import { pbr } from './assets.js';

const relief = {
  // Glazed half-round tiles. The vertical lip catches light on one side
  // and casts a narrow contact shadow on the next course.
  roof: /* glsl */`
    vec2 pitch = vec2((vMapUv.x-128.)*5.35,vMapUv.y*4.15);
    vec2 du = fwidth(pitch);
    float tile = step(100.,vMapUv.x)*(1.-smoothstep(.21,.62,max(du.x,du.y)));
    vec2 p = fract(pitch);
    float rib = cos(6.283185*p.x);
    float roll = .5+.5*rib;
    float lip = 1.-smoothstep(.025,.1,abs(p.y-.905));
    float seam = 1.-smoothstep(.015,.18,p.y);
    float trough = 1.-smoothstep(.02,.13,abs(p.x-.5));
    float mottling = fract(dot(floor(pitch),vec2(.618,.414)));
    diffuseColor.rgb *= mix(vec3(1.), vec3(.93,1.05,1.12)*
      (.73+.47*roll+.22*mottling+.42*lip-.43*seam-.30*trough),tile);
    bevel = tile * vec2(.46*sin(6.283185*p.x), .36*lip-.27*seam);
    polish = tile * (.12+.11*roll-.14*seam);`,
  // Staggered ashlar, recessed mortar and cool stains below the joint.
  stone: /* glsl */`
    vec2 courses = vMapUv*vec2(3.,6.);
    vec2 fw = fwidth(courses);
    float lod = 1.-smoothstep(.17,.51,max(fw.x,fw.y));
    courses.x += .5*mod(floor(courses.y),2.);
    vec2 center = fract(courses)-.5;
    vec2 d = (.5-abs(center))*vec2(1.,.5);
    float edge = min(d.x,d.y)+.008*(grain-1.);
    float grout = (1.-smoothstep(.004,.021,edge))*lod;
    float block = fract(dot(floor(courses),vec2(.731,.389)));
    diffuseColor.rgb *= (1.+.19*lod*(block-.5)-.63*grout);
    diffuseColor.rgb *= mix(vec3(1.),vec3(.54,.74,.62),
      .78*smoothstep(.99,1.55,stain+.16*grain)*lod*(1.-smoothstep(.02,.21,edge)));
    bevel = .53*lod*sign(center)*(1.-smoothstep(vec2(.005),vec2(.031),d));`,
  // Overlapping arcs in the enamel, with a double gold wire inlay.
  glaze: /* glsl */`
    vec2 p = vMapUv*vec2(6.1,9.4);
    float lod = 1.-smoothstep(.08,.32,max(fwidth(p.x),fwidth(p.y)));
    p.x += .5*mod(floor(p.y),2.);
    vec2 q = fract(p)-vec2(.5,0.);
    q.y *= .71;
    float curve = length(q)-.50;
    float wire = smoothstep(.0,.078,q.y)*(1.-smoothstep(.016,.049,min(abs(curve),abs(curve+.108))));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.89,.52,.155),.72*wire*lod);
    bevel = lod*.24*wire*q;
    polish = .078;`,
  metal: /* glsl */`
    float oxide = smoothstep(1.12,1.89,stain*.81+grain*.32);
    diffuseColor.rgb *= mix(vec3(1.13,1.053,.97),vec3(.45,.74,.79),oxide);
    polish = .079-.19*oxide;`,
  wood: /* glsl */`
    float veins = vMapUv.x*78.+1.36*grain+.94*stain;
    float detail = 1.-smoothstep(.15,.48,fwidth(vMapUv.x)*78.);
    float fibre = sin(6.283185*veins);
    diffuseColor.rgb *= mix(vec3(1.), vec3(1.13,1.032,.88)*(.96+.166*fibre),detail);
    bevel.x = .06*detail*fibre;
    polish = .072-.036*fibre*detail;`,
};

export function finish(set, color, options = {}) {
  const ref = { marble:.34, metal:.032, roof:.123, wood:.031 }[set];
  const art = set === 'marble' ? (options.metalness ? 'glaze' : 'stone') : set;
  const material = pbr(set, {vertexColors:true,color,...options});
  const pack = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'arch-relief-' + art;
  material.onBeforeCompile = (shader,renderer) => {
    pack.call(material,shader,renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
        float stain = dot(texture2D(map,vMapUv).rgb,vec3(.33,.5,.17))/${ref};
        float grain = dot(texture2D(map,vMapUv*3.17).rgb,vec3(.32,.52,.16))/${ref};
        diffuseColor.rgb *= clamp(.44+.415*stain+.145*grain,.51,1.48);
        vec2 bevel = vec2(0.);
        float polish = 0.;
        ${relief[art]}`)
      .replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy * normalScale + bevel;')
      .replace('#include <metalnessmap_fragment>', `
        roughnessFactor = clamp(roughnessFactor-polish,.15,1.);
        #include <metalnessmap_fragment>`);
  };
  return material;
}

// Lamp and casement masks share the emissive geometry batch. Store the
// number of lacquer ribs in the U span. A high offset flags a flat sash.
export function shade(B,key,geo,matrix,panels=6,window=false) {
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setX(i,(window?192:128)+panels*uv.getX(i));
  B.add(key,geo,matrix,0xffffff,true);
}

export function lanternLight(options) {
  const mat=new T.MeshStandardMaterial({ vertexColors:true,...options });
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLantern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLantern=uv;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLantern;')
      .replace('#include <emissivemap_fragment>', /* glsl */`
        vec2 fw = fwidth(vLantern);
        if(vLantern.x > 100.) {
          bool sash = vLantern.x>180.;
          vec2 q = vec2(fract(vLantern.x)-.5,vLantern.y-.5);
          float lod = 1.-smoothstep(.13,.48,max(fw.x,fw.y*4.));
          float bars = smoothstep(.422,.475,abs(q.x));
          float bands = abs(q.y)-.357;
          float gold = 1.-smoothstep(.017,.034,abs(bands));
          float crest = abs(q.x*.35)+abs(q.y);
          float piping = 1.-smoothstep(.016,.034,abs(crest-.104));
          if(sash) {
            float diamonds = abs(q.x)+abs(fract(q.y*3.+.5)-.5);
            piping = 1.-smoothstep(.035,.09,abs(diamonds-.5));
          }
          float shade = max(max(bars,piping),gold);
          float light = 1.-smoothstep(.06,.52,abs(q.y));
          vec3 silk = mix(vec3(.46,.21,.12),vec3(1.83,1.53,1.2),light);
          totalEmissiveRadiance *= mix(silk,vec3(.047,.023,.014),shade*lod);
          diffuseColor.rgb += vec3(.6,.31,.09)*max(gold,piping)*lod;
        }
      `);
  };
  return mat;
}
