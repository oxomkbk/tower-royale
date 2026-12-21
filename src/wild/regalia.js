/** Close-up outfits for the four playable adventurers.
 * One extra skinned draw per nearby character. The main costume, its floating
 * weapons and the embroidery all follow the same animated body. The two
 * trailing silks have their own bones so the hero and ghost rigs stay intact.
 */
import * as T from 'three';
import { Cloth } from '../render/cloth.js';
import { cut, outfits } from './regalia-cut.js';

const euler=new T.Euler();
const clamp=T.MathUtils.clamp;
// Re-cutting the same few thousand vertices on each character switch would
// stall the first frame. Only the unanimated tailoring data is reusable.
const patterns=new WeakMap();

// Let the floating scabbards lag a turn by a fraction of a second. The
// points keep separate channels at rest, streamline during a sprint, then
// flare in pairs on a cast. The hilt caps share these six existing bones.
function fan(current,a,dt) {
  const {u,m}=a, t=m.t;
  const swing=clamp(Math.max(a.motion.weight*.34,a.power,a.spin>0?1:0),0,1);
  const travel=clamp((u.speed||0)*.092+(u.glide?.66:0),0,1);
  const target=Math.max(travel,a.draw);
  const delta=a.dir-current.angle;
  const turn=clamp(Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(.008,dt),-6,6);
  current.angle=a.dir;
  current.sway+=(turn-current.sway)*(1-Math.exp(-dt*8));
  current.run+=(target-current.run)*(1-Math.exp(-dt*9));
  current.open+=(swing-current.open)*(1-Math.exp(-dt*14));
  const {sway,open,run}=current;
  for(let i=0;i<6;i++){
    const bone=m.x[i], k=(i-2.5)*.36, s=Math.sin(k), c=Math.cos(k);
    const fall=u.dead ? T.MathUtils.smoothstep(u.deadTime-i*.038,0,.4) : 0;
    const float=.028*Math.sin(t*2.5+i*.91);
    const radius=.66-.154*run+.325*open;
    const x=s*radius+.019*sway;
    const y=T.MathUtils.lerp(1.134+.285*c+.19*open*(1.16-c*.68)-run*.132+float,.686,fall);
    const z=-.389-.064*Math.abs(k)-.123*run+.021*sway*s;
    const pitch=(.137+.54*run+.07*open+.023*Math.sin(t*1.65+i))*(1-fall);
    const roll=(-k*(.46-.088*run-.275*open)+sway*.028)*(1-fall);
    bone.matrix.makeRotationFromEuler(euler.set(pitch,-s*.22,roll)).setPosition(x,y,z);
    bone.matrixWorld.multiplyMatrices(m.body.matrixWorld,bone.matrix);
  }
}

export class Regalia {
  constructor() {
    this.patterns=new Set();
    this.worn=new Map();
  }
  equip(a) {
    const {m}=a, style=outfits[m.id];
    if(!style || this.worn.has(a))return;
    let pattern=patterns.get(m.a);
    if(!pattern){
      pattern=cut(m,style);
      patterns.set(m.a,pattern);
    }
    this.patterns.add(pattern);
    const {geometry,chains}=pattern;
    const bones=m.skel.bones.slice(), inverse=m.skel.boneInverses.slice(), separate=[];
    for(const chain of chains)for(const p of chain.pts.slice(0,-1)){
      const bone=new T.Bone();
      bone.matrixAutoUpdate=bone.matrixWorldAutoUpdate=false;
      bones.push(bone);
      separate.push(bone);
      inverse.push(new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
    }
    const skin=new T.Skeleton(bones,inverse);
    const silk=new Cloth(chains,separate,m.a.av,{map:m.b,body:m.body});
    const mesh=new T.SkinnedMesh(geometry,m.mats.gear);
    mesh.name='行装 · '+style.name;
    mesh.bind(skin,new T.Matrix4());
    mesh.frustumCulled=false;mesh.receiveShadow=true;
    m.body.add(mesh);
    this.worn.set(a,{mesh,skin,silk,angle:a.dir,sway:0,run:0,open:0});
    // Hero materials are per-instance. Keep eyes, fabric and face readable
    // under the moonlit sky, without mutating the cached avatar or its atlas.
    m.u.trim.value.set(style.trim);
    m.u.rim.value.lerp(new T.Color(style.ice),.39);
    m.mats.face.emissive.setRGB(.049,.026,.016);
    m.mats.body.emissive.setRGB(.033,.018,.012);
    m.mats.hair.emissive.copy(new T.Color(m.P.hair2)).multiplyScalar(.092);
  }
  frame(a,dt,d) {
    const current=this.worn.get(a);
    if(!current)return;
    const {mesh,silk}=current, {m,u}=a;
    mesh.visible=d<19 && m.u.dis.value<1;
    if(!mesh.visible){silk.cold=true;return}
    if(m.L.orb==='swords')fan(current,a,dt);
    const scale=m.group.scale.y*m.body.scale.y;
    const breeze=.69+.044*Math.min(12,u.speed||0)+(u.glide?.51:0);
    silk.update(dt,scale,m.group.matrixWorld.elements[13],breeze);
  }
  remove(a) {
    const slot=this.worn.get(a);
    if(!slot)return;
    slot.mesh.removeFromParent();
    slot.skin.dispose();
    this.worn.delete(a);
  }
  dispose() {
    for(const a of this.worn.keys())this.remove(a);
    for(const pattern of this.patterns)pattern.geometry.dispose();
    this.patterns.clear();
  }
}
