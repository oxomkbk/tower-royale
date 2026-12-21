/** Coiled jade guardian. One sculpt per faction, reused by the tour and matches.
 * The ridged scales are laid out against a continuous spine frame so that
 * the fins stay on the back even as the tail reverses direction. */
import * as T from 'three';
import { Batch, place, mul, tube, aureole } from './archkit.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const golden=new T.Color(1.64,1.27,.84);
const pearl=new T.Color(1.61,1.39,1.07);
const profile=[
  [-4.27,5.69,1.46],[-4.51,5.48,.09],[-4.29,4.53,-1.96],
  [-2.31,3.44,-4.08],[.27,3.07,-4.54],[2.81,3.91,-3.68],
  [4.32,4.3,-1.21],[4.74,3.74,1.08],[3.67,2.69,3.2],
  [1.46,2.02,4.47],[-.96,1.88,4.54],[-2.76,2.49,4.09],
  [-3.49,3.22,4.06],[-3.22,3.75,4.34]
];
const curve=new T.CatmullRomCurve3(profile.map(a=>V(...a)));
const spine=t=>curve.getPointAt(Math.min(1,Math.max(0,t)));
const radius=t=>.71*(1-.88*t**1.7);
const axis=V(0,1,0);
function frame(t){
  const Tn=curve.getTangentAt(t),B=Tn.clone().cross(axis).normalize();
  const up=B.clone().cross(Tn);
  return (a,h)=>spine(t).addScaledVector(up,h*Math.cos(a)).addScaledVector(B,h*Math.sin(a));
}
function scales(){
  const positions=[],indices=[];
  for(let i=0;i<73;i++){
    const t=i/76;
    const f=frame(t),r=radius(t);
    for(let j=0;j<11;j++){
      const a=j*Math.PI*2/11+(i%2)*.285;
      const id=positions.length/3;
      const offset=.007*(.56+r);
      const tip=frame(t+offset*1.7);
      const root=frame(Math.max(0,t-offset));
      for(const p of [root(a,.91*r),f(a-.358,.97*r),f(a,1.16*r),f(a+.358,.97*r),tip(a,r*1.045)]){
        positions.push(p.x,p.y,p.z);
      }
      for(const k of [0,2,1,0,3,2,1,2,4,2,3,4])indices.push(id+k);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);
  g.computeVertexNormals();return g;
}
export function guardian(team){
  const B=new Batch(),glaze=team?'redGlaze':'blueGlaze',light=team?'glowR':'glowB';
  const ivory=team?'stone':'jade';
  const scaleTint=team?new T.Color(1.89,1.38,1.06):new T.Color(1.03,2.02,2.07);
  const ball=new T.SphereGeometry(1,18,12);
  const sweep=(key,path,r,transform=null,tint=0xffffff,n=13,taper=t=>1.18-1.15*t)=>
    B.add(key,tube(path,r,n,7,taper),transform,tint);
  B.add(glaze,tube(profile,.655,115,14,t=>radius(t)/.71),null,0x7992a1);
  B.add(glaze,scales(),null,scaleTint);
  // Gold lateral lines with a fine luminous seam immediately below.
  for(const side of [-1,1]){
    for(const [a,key,r] of [[1.79,'gold',.069],[2.03,light,.032],[2.8,'gold',.036]]){
      const points=Array.from({length:74},(_,i)=>{
        const t=i/73;
        return frame(t)(side*a,radius(t)*1.065).toArray();
      });
      sweep(key,points,r,null,golden,99,t=>1-.72*t);
    }
  }
  for(let j=0;j<36;j++){
    const t=.016+j*.026,r=radius(t);
    const sail=[[0,.95],[.009,1.47],[.026,1.88],[.044,2.21]].map(([d,h])=>
      frame(Math.min(.999,t+d))(.1*Math.sin(j),r*h).toArray());
    sweep(j%3===0?'gold':ivory,sail,.173*r/.71,null,pearl,8);
    const ridge=frame(t);
    B.add('gold',ball,place(...ridge(0,r*1.02).toArray(),0,[.155*r,.17*r,.155*r]),golden);
  }
  const head=place(...profile[0],.59,1.04,.148,-.072);
  const local=(...a)=>mul(head,place(...a));
  const dome=(key,x,y,z,w,h,d,c,rx=0,rz=0)=>B.add(key,ball,local(x,y,z,0,[w,h,d],rx,rz),c);
  // Skull, long bridge of the nose and underbite with a dark mouth recess.
  dome(glaze,0,.06,0,.805,.71,.97,scaleTint);
  dome(ivory,0,-.36,.78,.53,.256,.97,pearl,.016);
  dome(glaze,0,-.227,.89,.55,.123,.99,0x25131e,-.051);
  dome(glaze,0,.038,.85,.59,.301,.931,scaleTint);
  dome('gold',0,.13,1.52,.447,.195,.363,golden);
  dome(ivory,0,.21,1.34,.39,.139,.48,pearl);
  for(const sign of [-1,1]){
    const line=(key,pts,r,c=golden,n=12,taper)=>sweep(key,pts.map(([x,y,z])=>[x*sign,y,z]),r,head,c,n,taper);
    dome('gold',.19*sign,.31,1.598,.151,.081,.173,golden);
    dome(glaze,.19*sign,.38,1.637,.082,.036,.11,0x291223);
    for(let j=0;j<4;j++){
      const q=j*.115;
      line('gold',[[.33+q,.513,.27],[.451+q,.45,.113],[.496+q,.345,-.19],[.419+q,.21,-.43]],.033);
      line(ivory,[[.496,-.016-q*.4,.64],[.703,-.128-q,.23],[.854,-.13-q,-.056]],.04,pearl);
    }
    // Soft almond eyes within a black socket and a descending brow.
    dome(glaze,.583*sign,.174,.53,.238,.192,.286,0x22172d,0,.38*sign);
    dome('glowG',.646*sign,.166,.61,.186,.109,.209,pearl,0,.48*sign);
    dome(glaze,.768*sign,.17,.741,.029,.097,.033,0x130c0c);
    line('gold',[[.31,.26,.99],[.55,.38,.71],[.79,.52,.39],[1.15,.6,.14],[1.42,.88,.04]],.156);
    line(ivory,[[.48,-.04,.8],[.78,-.068,.48],[1.02,.025,.31],[1.38,.22,.11]],.085,pearl);
    // Stag horns with distinct branch tips, swept ears and flame-shaped mane.
    line('gold',[[.45,.38,-.27],[.62,.91,-.71],[.82,1.17,-1.43],[1.04,1.76,-1.81],[1.35,1.97,-2.31]],.195);
    line('gold',[[.69,1.02,-1.1],[.93,1.32,-.94],[1.08,1.79,-.94]],.103);
    line('gold',[[.88,1.29,-1.54],[.78,1.54,-1.87],[.714,1.93,-2.03]],.078);
    line(glaze,[[.55,.21,-.18],[1.04,.43,-.44],[1.42,.65,-.91]],.238,scaleTint);
    for(let j=0;j<7;j++){
      const y=.38-.158*j;
      const tips=[[.61,y,.13],[.96,y-.03,-.35],[1.24,y+.16-.035*j,-.81],[1.42+.13*Math.sin(j*2),y+.54-.153*j,-1.72+j*.098]];
      const strand=tips.map(([x,y,z])=>[x+.053,y+.072,z+.105]);
      line(j%3===1?light:'gold',strand,.032,golden);
      line(j%3===1?'gold':ivory,tips,.194,pearl);
    }
    line(ivory,[[.41,-.12,1.38],[.446,-.32,1.385],[.41,-.461,1.46]],.084,pearl);
    line('gold',[[.51,.03,1.38],[.78,.076,1.59],[1.24,-.14,1.74],[1.8,-.53,1.43],[2.26,-.49,.92],[2.51,.12,.55],[2.32,.51,.83]],.049,golden,27);
    line(ivory,[[.27,-.51,1.31],[.38,-.8,1.4],[.37,-1.18,1.27],[.18,-1.38,.93]],.132,pearl);
  }
  for(let k=-1;k<=1;k++){
    sweep(k===0?'gold':ivory,[[.19*k,.52,.63],[.33*k,.77,.04],[.37*k,.86,-.43],[.4*k,1.26,-.99]],.163,head,pearl);
  }
  for(let i=0;i<5;i++){
    const z=.48+i*.17;
    sweep('gold',[[-.33,.295,z],[0,.386,z+.09],[.33,.295,z]],.036,head,golden,7,t=>1.-Math.abs(.5-t));
  }
  dome(light,0,.608,.54,.149,.208,.14,pearl,.59);
  const orb=local(0,-.88,2.23);
  B.add(light,ball,mul(orb,place(0,0,0,0,.3)));
  B.add('gold',new T.TorusGeometry(.4,.023,6,40),mul(orb,place(0,0,0,0,1,1.27)),golden);
  aureole(B,orb,light,2.28);
  const obj=B.build({fade:true});
  obj.rotation.y=team?Math.PI:0;
  return obj;
}
