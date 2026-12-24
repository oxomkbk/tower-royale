import {BufferAttribute} from 'three';
import {faceGeo} from '../render/body.js';
import {sample} from './curtain-score.js';

const channels=['EYE_Close','EYE_Joy','MTH_A','BRW_Angry','MTH_Fun','BRW_Fun',
  'EYE_Angry','EYE_Sorrow','BRW_Sorrow','MTH_Angry','MTH_Up','MTH_Down'];
const clamp=x=>Math.min(1,Math.max(0,x));
function blink(t){
  // Lids sweep down much faster than they open.
  const k=clamp(1-Math.abs(t)/(t<0?.063:.128));
  return k*k*(3-2*k);
}


// Only the on-stage actor carries these extra deltas. The eye mesh also
// contains the liner and brows; move just the two iris UV islands.
function closeup(av,mesh,style){
  const geo=faceGeo(av,mesh.name,style,channels);
  const pos=geo.attributes.position,uv=geo.attributes.uv,H=av.J.Head;
  const deltas=Array.from({length:5},()=>new BufferAttribute(new Float32Array(pos.count*3),3));
  const [pan,lift,round,wide,asym]=deltas;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)-H.x,y=pos.getY(i)-H.y,z=pos.getZ(i)-H.z;
    if(mesh.name==='eyes'){
      if(uv.getX(i)>.5&&uv.getY(i)<.48){
        // Preserve the corneal curve and keep the rim beneath the eyelids.
        pan.setXYZ(i,.0036,0,-(x-.039*Math.sign(x))*.071);
        lift.setXYZ(i,0,.0023,-(y-.054)*.05);
      }else if(y>.07){
        asym.setY(i,clamp((y-.07)*52)*(x>0?.0018:-.0007));
      }
    }else{
      const h=y+(av.sex==='m'?.009:0);
      const k=clamp((.034-Math.abs(x))/.014)*clamp((.023-Math.abs(h))/.012)*clamp((z-.048)/.016);
      if(k<=0)continue;
      // The teeth and dark inner lip share this cage, so the opening cannot
      // separate from its lining as round vowels transition into a smile.
      round.setXYZ(i,-x*k*.23,-h*k*.09,k*.0027);
      wide.setXYZ(i,x*k*.134,-h*k*.14,-k*.00075);
      asym.setY(i,k*x*.081);
    }
  }
  geo.morphAttributes.position.push(...deltas);
  return geo;
}

// Eye-lines lead the head. Values move attention between the weapon, the
// opponent and a mark off camera before the close-up returns to the viewer.
const eyes={
  jianchen:[[-.7,-.63,.14,.7],[-.44,-.85,-.56,-.65]],
  lingxiao:[[-.54,.73,-.57,.29],[-.63,-.78,.11,-.65]],
  yueying:[[.71,.23,-.75,.11],[.38,-.87,-.68,-.19]],
  zhuguang:[[.24,.83,.51,.57],[-.33,-.84,-.43,-.86]],
  zhenyue:[[.4,.2,-.61,-.36],[.68,-.67,.41,-.74]],
  leisun:[[-.55,-.56,.71,.45],[-.7,-.92,.78,.23]]
};
function attention(id,won){
  const [x,y,u,v]=eyes[id][won?0:1];
  return [[0,x,y],[.31,x,y],[.44,u,v],[.78,u,v],[.91,0,-.17],
    [1.13,x*.59,y*.61],[1.45,x*.59,y*.61],[1.59,won?0:u,won?.14:v],
    [1.96,won?.09:u,won?.08:v],[2.13,0,0],[2.39,-.06,.08],[2.53,0,0],
    [2.84,0,0],[3.04,won?.12:x*.61,won?.22:y*.45],[3.5,.04,0],[4.45,0,0]];
}

export class CurtainFace{
  constructor(m,won){
    this.faces=m.fm;
    for(const mesh of this.faces){
      mesh.geometry=closeup(m.a.av,mesh,m.L.face);
      mesh.updateMorphTargets();
    }
    this.attention=attention(m.id,won);
    this.side=m.id==='leisun'||m.id==='lingxiao'?-1:1;
    this.eyeKey=[];
    this.reset();
  }
  reset(){
    this.open=this.pout=this.wide=this.pan=this.lift=this.brow=0;
  }
  play(t,dt,script,smile,effort,voice,elapsed,call,direction){
    const sad=Math.max(0,-smile),warm=Math.max(0,smile),beats=script.blink;
    const idle=t-5-beats[0];
    let close=idle>0?blink(idle%3.64-1):0;
    for(const beat of beats)close=Math.max(close,blink(t-beat));
    // Coarticulation: an approaching lip closure can precede its syllable,
    // while the open vowel releases a little more slowly than the jaw.
    let pout=0,spread=0,seal=0,open=0;
    for(const [at,shape] of call.phonemes){
      const d=elapsed-at;
      if(d<-.18||d>.22)continue;
      const w=clamp(1-Math.abs(d)/(d<0?.13:.17));
      if(shape==='m')seal=Math.max(seal,clamp(1-Math.abs(d+.02)/.076));
      else if(shape==='o'||shape==='u')pout=Math.max(pout,w);
      else if(shape==='a')open=Math.max(open,w);
      else spread=Math.max(spread,w);
    }
    const active=clamp(voice*3.1);
    const want=voice*(1-seal)*(.85+open*.21-spread*.24);
    this.open+=(want-this.open)*(1-Math.exp(-dt*(seal>.1?87:want>this.open?53:33)));
    const mouth=clamp(this.open),soft=(1-close)*(1-.7*effort);
    const flutter=1-Math.exp(-31*dt);
    this.pout+=(pout*active-this.pout)*flutter;
    this.wide+=(spread*active-this.wide)*flutter;
    this.brow+=(voice-this.brow)*(1-Math.exp(-9*dt));
    const [x,y]=sample(this.attention,t,this.eyeKey);
    const toward=clamp(t-.66)*clamp((4.25-t)*1.4);
    const yaw=Math.max(-1,Math.min(1,x+direction*toward*1.13+.061*Math.sin(t*4.9)));
    this.pan+=(yaw-this.pan)*flutter;
    this.lift+=(y+.062*Math.sin(t*3.73)-this.lift)*flutter;
    for(const mesh of this.faces){
      const f=mesh.morphTargetInfluences;
      f[0]=close;
      f[1]=warm*soft*.72;
      f[2]=clamp(mouth*(.71+effort*.18)+sad*.042)*(1-seal);
      f[3]=clamp(effort*.84+this.brow*.15-sad*.28);
      f[4]=warm*(.87-.5*mouth)*(1-.57*this.pout);
      f[5]=warm*.53+this.brow*.3;
      f[6]=effort*(1-close)*.46;
      f[7]=sad*soft*.76;
      f[8]=sad*(.9-.29*effort);
      f[9]=effort*(.34-mouth*.19);
      f[10]=warm*.14+this.wide*.15;
      f[11]=sad*.27;
      f[12]=this.pan*(1-close);
      f[13]=this.lift*(1-close);
      f[14]=this.pout;f[15]=this.wide;
      f[16]=this.side*(warm*.75+this.brow*.37-sad*.41);
    }
  }
  dispose(){for(const mesh of this.faces)mesh.geometry.dispose()}
}
