/** Low planting along the contour of each island and on the waterline.
 * The capsule-shaped cover used for stealth lives in foliage.js. Everything
 * here stays below that silhouette and outside the running surface. */
import * as T from 'three';
import { HALF, RIVER_HW, laneDist, walkSdf, pitDist, baseDist, riverDist, riverOffset, bushAt } from '../sim/map.js';
import { groundY, WATER_Y } from './terrain.js';
import { Rand, fbm } from './noise.js';
import { pbr } from './assets.js';

const TAU = 2*Math.PI;
function plant(seed, flower) {
  const rand = new Rand(seed);
  const positions = [], colors = [], indices = [], normals = [];
  function vertex(x, y, z, color, angle) {
    positions.push(x,y,z);
    colors.push(color.r,color.g,color.b);
    normals.push(.48*Math.cos(angle), .88, .48*Math.sin(angle));
  }
  // Fold each leaf along its middle. A dark base, pale rib and differently
  // angled sides keep the leaves distinct when viewed from the overhead camera.
  for (let j=0; j<11; j++) {
    const a=j*2.399+rand.r(-.45,.45), c=Math.cos(a), s=Math.sin(a);
    const spread=rand.r(.32,.68), h=rand.r(.35,.68)+.32-spread*.48, w=rand.r(.064,.108);
    const bottom = new T.Color(0x0a2424);
    const tip = new T.Color(rand.pick([0x8eac60,0x468b74,0x75ad63,0x81994f]));
    const i = positions.length / 3;
    vertex(c*.03,-.09,s*.03,bottom,a);
    for (const v of [-1,0,1]) {
      const u = .38*spread;
      const col = bottom.clone().lerp(tip, v===0?.77:v>0?.43:.26);
      vertex(c*u-s*w*v,h*.88+(v===0?.047:0),s*u+c*w*v,col,a+v*.82);
    }
    vertex(c*spread,h*.7,s*spread,tip,a);
    indices.push(i,i+1,i+2, i,i+2,i+3, i+1,i+2,i+4, i+2,i+3,i+4);
  }
  // Paired sprays of flowers arranged along a stem with darker calyxes.
  if (flower) for(let k=0;k<2;k++) {
    const a=k*TAU/2+.4, c=Math.cos(a), s=Math.sin(a), h=rand.r(.64,.89);
    const first = positions.length/3;
    for(const t of [0,1]) for (const v of [-1,1]) {
      vertex(t*c*.24-s*.018*v, h*t-.04, t*s*.24+c*.018*v, new T.Color(0x69915e),a);
    }
    indices.push(first,first+1,first+2,first+1,first+3,first+2);
    for(let f=0; f<6; f++) {
      const t=.58+.075*f, b=f*2.4, dx=Math.cos(b), dz=Math.sin(b);
      const x=c*.24*t, y=h*t-.04, z=s*.24*t, len=.15-.012*f, w=len*.53;
      const i=positions.length/3, tip=new T.Color(0xffdbc7);
      vertex(x,y,z,new T.Color(0xb44679),b);
      for(const v of [-1,1]) vertex(x+dx*len*.76-dz*w*v,y+.026,z+dz*len*.76+dx*w*v,new T.Color(0xf690a2),b);
      vertex(x+dx*len,y+len*.74,z+dz*len,tip,b);
      indices.push(i,i+1,i+2,i+1,i+2,i+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  return g;
}

// Faceted, slightly broken ledges with a moss-coloured lip and a dark lower
// course. The same few shapes are turned, sunk and scaled at varying heights.
function shale() {
  const g=new T.IcosahedronGeometry(1,1);
  g.userData.shale=true;
  const p=g.attributes.position, col=[], c=new T.Color();
  const moss = new T.Color(0x547b44), quartz = new T.Color(0x8d9293);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=Math.sin(x*9+y*13+z*24)*.06+Math.cos(x*3-y*6+z*7)*.13;
    p.setXYZ(i,x*(1.+n+.12*y),.68*y+.16*x+.04*z+n,.78*z*(.98+n));
    c.set(0x424d52).lerp(quartz,.4+y*.55);
    if(y>.34)c.lerp(moss,.51+n);
    col.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  return g;
}

export function borderGardens(put, target, atlas, material) {
  const R=new Rand(9238), stone=[], garden=[[],[]];
  function plantAt(x,z,scale,flower,angle=0) {
    const y=groundY(x,z);
    garden[flower?1:0].push({x,z,y:y-.075,s:scale,rx:angle,ry:R.n()*TAU,
      c:R.pick([0xffe2f2,0x99e8ed,0xf5f8cd,0xc2fbff])});
    atlas?.stamp(x,z,scale*.93,.52);
  }
  function rockAt(x,z,scale,h) {
    const y=groundY(x,z)-h*scale*.33;
    stone.push({x,y,z,s:scale,sy:h,ry:R.n()*TAU,rx:R.r(-.24,.24),
      c:R.pick([0xf3f3db,0xf0f3ff,0xcad5db,0xeef0f1])});
    atlas?.stamp(x,z,scale*1.48,.63,0,.22);
  }
  // Sparse ledges grow together in drifts, with low plants rooted beside
  // them. Keep the central part of all paths clear.
  for(let i=0;i<27500;i++){
    const x=R.r(-HALF,HALF), z=R.r(-HALF,HALF), d=walkSdf(x,z);
    if (d<-.86 || d>1.78 || Math.abs(x)>HALF-1.3 || Math.abs(z)>HALF-1.3) continue;
    const density=fbm(x*.23,z*.23+29,2);
    if (density<.35 || R.n()>density+.18 || bushAt(x,z)) continue;
    if (d>.36 && d<1.32) {
      const scale=R.r(.58,1.26);
      rockAt(x,z,scale,R.r(.84,1.32));
      // Arm each exposed shelf with a smaller offset ledge, a tuft of
      // roots and the occasional flush of blossoms above the lip.
      const a=R.n()*TAU;
      const u=x+Math.cos(a)*scale*.6, v=z+Math.sin(a)*scale*.6;
      if(walkSdf(u,v)>.14 && laneDist(u,v)>-.1){
        if(R.n()<.57) rockAt(u,v,scale*R.r(.44,.66),R.r(.81,1.32));
        else plantAt(u,v,scale*.89,R.n()>.6,R.r(-.7,.7));
      }
      continue;
    }
    if ((d<.15||d>1.32) && baseDist(x,z)>-1.5 && groundY(x,z)>WATER_Y-.08) {
      plantAt(x,z,R.r(.54,1.05),density>.59 && R.n()<.64);
      if (density>.54 && laneDist(x,z)>.7){
        for(let j=0;j<3;j++){
          const u=x+R.r(-.54,.54),v=z+R.r(-.56,.56);
          if(groundY(u,v)>WATER_Y && !bushAt(u,v))
            plantAt(u,v,R.r(.4,.8),R.n()<.38,R.r(-.26,.26));
        }
      }
    }
  }
  // Islands of bank planting instead of a solid line at a fixed distance.
  // A few half-submerged stones continue each drift into the shallows.
  for(let side of [-1,1]) for(let t=-94;t<94;t+=R.r(1.3,3.5)){
    if(R.n()<.14) continue;
    for(let j=0;j<13;j++){
      const v=t+R.r(-1.6,1.6), u=riverOffset(v)+side*(RIVER_HW+R.r(-1.64,.21));
      const x=(v+u)*Math.SQRT1_2, z=(v-u)*Math.SQRT1_2;
      if (laneDist(x,z)<.33 || pitDist(x,z)<.16 || bushAt(x,z)) continue;
      const y=groundY(x,z);
      if(y<WATER_Y-.21)continue;
      if (y<WATER_Y-.04 || R.n()<.56) rockAt(x,z,R.r(.19,.57),R.r(.6,1.1));
      else plantAt(x,z,R.r(.47,.93),R.n()<.38);
    }
  }
  // Small beds on safer shoulders, with distinct gaps between them.
  for (let i=0;i<4900;i++){
    const x=R.r(-HALF,HALF), z=R.r(-HALF,HALF);
    if(walkSdf(x,z)>-1 || fbm(x*.18+32,z*.18,2)<.61 ||
       laneDist(x,z)<.4 || riverDist(x,z)<RIVER_HW+.5 || baseDist(x,z)<1 || pitDist(x,z)<1 || bushAt(x,z)) continue;
    for(let j=0;j<6;j++){
      const u=x+R.r(-.75,.75), v=z+R.r(-.76,.76);
      if (laneDist(u,v)>.31 && !bushAt(u,v)) plantAt(u,v,R.r(.51,.9),j<4,R.r(-.32,.32));
    }
  }
  put(target,[[shale(), pbr('cliff',{color:new T.Color(4.6,4.8,6.5),vertexColors:true,ns:.78})]],stone,{chunk:24,cast:false});
  garden.forEach((list,i)=>put(target,[[plant(100+i,i),material]],list,{chunk:24,cast:false}));
}
