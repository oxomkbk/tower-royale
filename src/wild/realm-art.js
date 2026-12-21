/** Local procedural art. Each object uses one indexed mesh with vertex-level
 * inlays, so the whole set of decks can be rendered as a single instance batch. */
import * as T from 'three';
import {cutaway} from './cutaway.js';

const TAU = Math.PI * 2;
const jade = [0x11716f, .27, .25, .12];
const lacquer = [0x172b47, .25, .28, .08];
const slate = [0x38536a, .18, .44, .06];
const gold = [0xf9c368, .73, .32, .10];
const brass = [0xb37332, .62, .41, .07];
const ivory = [0xe2dfc0, .18, .36, .10];
const lamp = [0xffab44, .03, .27, 2.65];
const enamel = [0x48efff, .16, .24, 1.69];

export const TONES = { armor: 0x66daff, edge: 0xff9b37, heal: 0x4effa3, charge: 0xce81ff };

class Forge {
  pos = [];
  index = [];
  rgb = [];
  finish = [];

  vertex(x, y, z, surface) {
    const [hex, metal, rough, shine] = surface;
    if (hex !== this.hex) {
      this.color = new T.Color(hex);
      this.hex = hex;
    }
    this.pos.push(x, y, z);
    this.rgb.push(this.color.r, this.color.g, this.color.b);
    this.finish.push(metal, rough, shine);
    return this.pos.length / 3 - 1;
  }
  // Revolve a bottom-to-top profile. Each band has its own crisp bevel;
  // normals on the circumference are shared, including across the seam.
  turn(n, profile, material, x = 0, z = 0) {
    for (let j = 1; j < profile.length; ++j) {
      const [r0, y0] = profile[j - 1];
      const [r1, y1, mat = material] = profile[j];
      const base = this.pos.length / 3;
      for (let i = 0; i < n; ++i) {
        const a = TAU * i / n, s = Math.sin(a), c = Math.cos(a);
        const k = this.vertex(x + s * r0, y0, z + c * r0, mat);
        this.vertex(x + s * r1, y1, z + c * r1, mat);
        const next = base + 2 * ((i + 1) % n);
        if (r0) this.index.push(k, next, k + 1);
        if (r1) this.index.push(next, next + 1, k + 1);
      }
    }
  }
  // Six-pointed cabochon. A low crown on top reads as a cut metal or gem
  // edge even at the shallow angle of a shoulder camera.
  cut(mat, x, y, z, w, h, d, yaw = 0, tilt = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = Math.cos(tilt), q = Math.sin(tilt);
    const point = (i,j,k) => {
      const u = i * p - j * q, v = i * q + j * p;
      return this.vertex(x + u * c + k * s, y + v, z - u * s + k * c, mat);
    };
    const rim = [[w,0,0], [0,0,-d], [-w,0,0], [0,0,d]];
    for (let i = 0; i < 4; i++) {
      const a = rim[i], b = rim[(i + 1) % 4];
      this.index.push(point(...a), point(...b), point(0,h,0));
      this.index.push(point(...b), point(...a), point(0,-h,0));
    }
  }
  // Scalloped bronze garland around the outside, triangular cross-section.
  filigree(n, radius, offset, drop) {
    const cross = [[.024,0],[-.017,-.026],[-.017,.026]];
    const base = this.pos.length / 3;
    for (let j = 0; j < n; j++) {
      const a = TAU * j / n;
      const y = offset - Math.abs(Math.sin(4*a)) * drop;
      for (const [r,h] of cross) {
        this.vertex((radius+r)*Math.sin(a), y+h, (radius+r)*Math.cos(a), gold);
      }
      const k = base + 3*j, next = base + 3*((j+1)%n);
      for (let i = 0; i < 3; ++i) {
        const b = (i+1)%3;
        this.index.push(k+i, k+b, next+i, k+b, next+b, next+i);
      }
    }
  }
  finishMesh() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('alloy', new T.Float32BufferAttribute(this.finish, 3));
    g.setIndex(this.index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export function material(shoulder=new T.Vector3()) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.22 });
  m.onBeforeCompile = s => {
    cutaway(s,shoulder);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 alloy; varying vec3 vAlloy; varying vec3 vBase;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlloy = alloy; vBase = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAlloy; varying vec3 vBase;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAlloy.x;')
      .replace('#include <roughnessmap_fragment>', `
        // Subsurface waves and strands in the stone under a satin finish.
        float ridge = dot(vBase,vec3(8.4,-3.1,6.3)) + sin(dot(vBase,vec3(6.6,9.0,-3.2)))*1.8;
        float vein = smoothstep(.78,.99,cos(ridge + .4*sin(ridge*2.7)));
        float roughnessFactor = vAlloy.y + .07 * vein;
        diffuseColor.rgb *= 1. + (.06 * sin(ridge*2.7) + .19 * vein) * (1.-vAlloy.x);
      `)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vAlloy.z;');
  };
  return m;
}

export const SPAN = 3.6;
export function deck() {
  const f = new Forge();
  // Upside-down lotus bowl and central suspended jewel.
  f.turn(48, [
    [0,-.95], [.57,-.95,brass], [.74,-.88,gold], [.89,-.78], [1.42,-.73,jade],
    [1.55,-.62,brass], [1.60,-.57,enamel], [2.18,-.53], [2.72,-.49,jade],
    [2.88,-.33,gold], [3.1,-.27], [3.32,-.27,brass], [3.48,-.25,gold],
    [3.55,-.20], [3.56,-.157,enamel], [3.56,-.08], [3.6,-.049,gold],
    [3.55,0,gold], [3.43,0], [3.40,0,gold], [3.11,0,jade], [3.065,0,gold],
    [2.97,0], [2.94,0,brass], [2.18,0,slate], [2.14,0,gold], [1.81,0],
    [1.775,0,enamel], [1.72,0], [1.68,0,gold], [1.03,0,jade], [.98,0,gold],
    [.65,0], [.61,0,gold], [0,0,slate],
  ], lacquer);
  f.filigree(64, 3.39, -.16, .64);
  f.cut(enamel,0,-.94,0,.55,.63,.55);
  for (let i = 0; i < 16; i++) {
    const a = TAU * i / 16, s = Math.sin(a), c = Math.cos(a);
    const petal = (m,r,y,w,h,d) => f.cut(m,s*r,y,c*r,w,h,d,a);
    // Gold cloisonné outlines with inset jade on the playable face.
    petal(gold, 2.53, .001, .31, .015, .62);
    petal(jade, 2.53, .012, .224, .012, .50);
    petal(i % 2 ? ivory : enamel, 2.53, .023, .085, .012, .24);
    petal(brass, 3.25, .003, .13, .018, .16);
    petal(i % 2 ? gold : ivory, 1.32, .003, .14, .015, .33);
    // Faceted lotus sepals below deck. No solid central pillar.
    petal(i % 2 ? lacquer : jade, 2.16, -.43, .53, .31, 1.33);
    petal(i % 2 ? brass : gold, 2.12, -.64, .11, .133, .91);
    petal(gold, 3.49, -.16, .102, .16, .129);
    if (i % 2) {
      petal(gold,3.39,-.82,.098,.14,.054);
      petal(lamp,3.39,-.82,.064,.078,.076);
      petal(jade,3.39,-1.03,.044,.151,.042);
    } else if (i % 4 === 0) {
      const x = 3.07*s, z = 3.07*c;
      f.turn(8, [
        [0,-1.27], [.055,-1.16], [.052,-1.04], [.11,-1.03,gold], [.15,-.95,lamp],
        [.15,-.76,lamp], [.1,-.70,lamp], [.18,-.69,gold], [.04,-.6], [.035,-.23,gold],
      ], brass, x, z);
    } else if (i % 2 === 0) {
      petal(gold,3,-.47,.19,.19,.16);
      petal(enamel,3,-.69,.132,.38,.13);
    }
  }
  return f.finishMesh();
}

// A hovering relic above a gold-banded reliquary. Shape as well as hue
// identifies the pickup so the four kinds remain distinct in moonlight.
export function shrine(kind) {
  const f = new Forge(), glow = [TONES[kind], .09, .32, 1.6];
  f.turn(12, [
    [0,-.065],[.45,-.065],[.48,.026],[.47,.055,gold],[.43,.076],[.38,.10],
    [.38,.14,glow],[.42,.19],[.405,.23,gold],[.31,.23],[.23,.24,brass],[0,.24,glow],
  ], lacquer);
  for (let i = 0; i < 8; ++i) {
    const a = i * TAU / 8, x = Math.sin(a)*.36, z = Math.cos(a)*.36;
    f.cut(gold,x,.235,z,.098,.132,.102,a);
    if (i % 2 === 0) f.cut(glow,x,.318,z,.056,.109,.056,a);
  }
  return f.finishMesh();
}

export function treasure(kind) {
  const f = new Forge(), glow = [TONES[kind], .08, .22, 1.54];
  if (kind === 'edge') {
    f.cut(gold,0,.08,0,.135,.445,.065);
    f.cut(glow,0,.09,0,.089,.384,.098);
    f.cut(gold,0,-.16,0,.267,.071,.082);
    f.cut(glow,0,-.16,0,.092,.085,.114);
    f.turn(8,[[0,-.39],[.043,-.39,gold],[.04,-.175]],lacquer);
    f.cut(gold,0,-.4,0,.069,.075,.07);
  } else if (kind === 'armor') {
    f.cut(gold,0,.012,0,.316,.436,.127);
    f.cut(glow,0,.023,0,.25,.357,.17);
    f.cut(lacquer,0,.024,0,.168,.25,.204);
    f.cut(gold,0,.024,0,.1,.15,.224);
    for (const sign of [1,-1]) f.cut(ivory,.205*sign,.122,0,.094,.28,.1,0,-.61*sign);
  } else if (kind === 'heal') {
    f.turn(12, [
      [0,-.264],[.105,-.264,gold],[.18,-.2],[.212,-.085],[.182,-.005],
      [.1,.056],[.104,.091,gold],[.143,.161],[.14,.204],[.057,.301],
      [.067,.33,gold],[.05,.33,gold],[.05,.39,brass],[0,.39,brass],
    ],glow);
    f.cut(gold,.13,.045,0,.12,.053,.069);
    f.cut(lacquer,.21,-.082,0,.044,.16,.04,0,.18);
  } else {
    f.cut(glow,0,0,0,.17,.46,.17);
    f.cut(gold,0,0,0,.23,.14,.23);
    for (let i = 0; i < 3; i++) {
      const a = i*TAU/3;
      f.cut(glow,.26*Math.sin(a),-.019,.26*Math.cos(a),.067,.19,.067,a,.35);
    }
  }
  return f.finishMesh();
}
