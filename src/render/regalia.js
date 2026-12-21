/** Heraldic shoulder dress. Dimensions are in avatar space, before skinning.
 * The whole relief, including its stone settings, is part of the gear batch. */
import * as T from 'three';
import { F } from './fabric.js';
import { TR } from './wardrobe.js';

const gold=[.91,.28,.02], lacquer=[.35,.31,.015], fire=[.12,.21,.96];
const mix=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k);
const cabochon=new T.DodecahedronGeometry(1), crystal=new T.OctahedronGeometry(1);
const bezel=new T.TorusGeometry(1,.108,5,16), orbit=new T.TorusGeometry(1,.031,4,32);

// Each row gives the span, rise, sweep, half-width and curl of one plume.
// Different profiles keep the characters recognisable in silhouette alone.
const styles={
  dragon:{plumes:[[.22,.21,.14,.048,-.041],[.31,.103,.19,.066,-.028],[.26,-.032,.21,.06,.044]], motif:F.scale},
  guan:{plumes:[[.168,.164,.21,.035,-.033],[.237,.034,.25,.056,-.021],[.174,-.08,.23,.036,.047]], motif:F.bamboo},
  moon:{plumes:[[.128,.207,.13,.036,.06],[.244,.128,.16,.044,-.059],[.21,-.074,.21,.034,.028]], motif:F.wave},
  star:{plumes:[[.123,.234,.135,.025,0],[.271,.12,.183,.042,0],[.183,.002,.205,.026,0]], motif:F.star, arc:true},
  band:{plumes:[[.118,.19,.136,.046,.013],[.227,.12,.16,.065,.046],[.21,-.011,.18,.049,.054]], motif:F.feather},
  horn:{plumes:[[.145,.197,.122,.074,0],[.267,.142,.168,.086,.018],[.275,-.02,.18,.067,.031]], motif:F.lamellar},
  lotus:{plumes:[[.086,.227,.145,.053,-.008],[.218,.166,.156,.073,.007],[.24,.012,.186,.06,.04],[.153,-.124,.19,.046,.023]], motif:F.lotus},
  phoenix:{plumes:[[.142,.246,.188,.038,-.035],[.317,.248,.22,.042,-.072],[.407,.137,.246,.058,-.074],[.361,-.002,.26,.055,-.016],[.274,-.104,.21,.052,.033]], motif:F.flame},
  wing:{plumes:[[.217,.197,.177,.037,-.025],[.293,.087,.205,.042,-.01],[.254,-.038,.222,.034,.003],[.148,-.11,.165,.031,.02]], motif:F.plate},
  ice:{plumes:[[.139,.277,.12,.044,0],[.278,.224,.173,.047,0],[.348,.102,.2,.054,0],[.21,-.074,.201,.043,0]], motif:F.plate}
};

export function regalia(t) {
  const {J,L,P}=t, heavy=L.top==='armor';
  const style=styles[heavy && L.crown==='guan' ? 'dragon' : L.crown];
  if (!style) return;
  const {plumes,motif,arc}=style;
  const ice=L.crown==='ice', petals=L.crown==='lotus', metal=heavy || L.crown==='wing';
  const deep=mix(P.dark,P.main,.24), pale=mix(P.glow,'#fffde8',.37);
  const shoulder=J.upperarm_l;
  if(L.hairdo.back) hairChain(t);
  for (const side of [-1,1]) {
    const w=[['spine_03',.78],['clavicle_'+(side>0?'l':'r'),.22]];
    const x=shoulder.x-(heavy ? .023 : .036), y=shoulder.y+(heavy ? .051 : .032), z=shoulder.z-(heavy ? .088 : .053);
    const socket=TR(side*x,y-.024,z+.019,.57,-side*.46,0);
    const foot=(g,m,col,pbr)=>t.add(g,socket.clone().multiply(m),w,{col,pbr});
    foot(cabochon,TR(0,0,.018,0,0,0,[.065,.055,.084]),P.trim,gold);
    foot(cabochon,TR(0,0,.025,0,0,0,[.061,.059,.084]),deep,lacquer);
    foot(crystal,TR(0,.032,.063,0,0,0,[.031,.041,.043]),P.glow,[.32,.27,.38]);
    for(let i=0;i<plumes.length;i++){
      const [dx,dy,dz,width,curl]=plumes[i], len=Math.hypot(dx,dy);
      const c=i%2===0 ? P.main : P.sub;
      const rounded=petals || L.crown==='band';
      // A rolled, convex surface with a raised centre vein. Both the gold
      // border and the enamel use the same parameterisation at the folds.
      function profile(u,v,q,lift) {
        const h=Math.sin(Math.PI*v), r=2*u-1;
        const taper=rounded ? Math.pow(h,.61)*(.6+.68*v) : metal ? Math.min(v*2.44,.95,(1-v)*2.18) : h*(1.16-.46*v);
        const off=r*width*(.028+taper), ridge=(1-Math.abs(r))*(.25+h)*width*.38;
        q[0]=side*(x+dx*v-off*dy/len);
        q[1]=y-i*.011+dy*v+off*dx/len+h*curl+ridge*.6;
        q[2]=z-i*.008-dz*v-ridge-lift-off*.34;
      }
      const front=side<0;
      const enamel=ice ? pale : mix(c,P.glow,petals ? .38 : .14);
      t.sheet(4,7,(u,v,q)=>profile(u,v,q,0),()=>w,{col:P.trim,col2:ice?pale:P.trim,pbr:gold,flip:front});
      for(const sign of [1,-1]){
        t.sheet(4,7,(u,v,q)=>profile(.104+.792*u,.064+.856*v,q,.005*sign),()=>w,
          {col:deep,col2:enamel,lay:motif,pbr:ice?[.46,.22,.3]:lacquer,flip:sign>0?front:!front});
      }
      t.sheet(2,6,(u,v,q)=>{
        const f=.16+.77*v;
        profile(.5+(u-.5)*(.092+.124*v),f,q,.009);
      },()=>w,{col:P.glow,col2:pale,pbr:[.16,.25,.58],flip:front});
    }
    // Rear-facing brooch tilted towards the tactical camera. The cut stone
    // sits in a dark bowl so its coloured core reads against pale costumes.
    const seat=TR(side*(x+.052),y-.018,z-.073,.54,-side*.49,0);
    const mount=(geo,mat,col,pbr)=>t.add(geo,seat.clone().multiply(mat),w,{col,pbr});
    const r=heavy ? .061 : .047;
    mount(cabochon,TR(0,0,0,0,0,0,[r*1.09,r*1.21,r*.77]),deep,lacquer);
    mount(bezel,TR(0,0,-.017,0,0,0,[r,r*1.12,r]),P.trim,gold);
    mount(crystal,TR(0,0,-.036,0,0,0,[r*.75,r*1.37,.025]),P.trim,gold);
    mount(crystal,TR(0,0,-.047,0,0,0,[r*.57,r*1.02,.023]),P.glow,fire);
    mount(crystal,TR(0,.007,-.067,0,0,0,[.007,.014,.005]),pale,fire);
    if(arc) {
      const halo=TR(side*.087,.087,-.03,.26,.17);
      mount(orbit,halo.clone().multiply(TR(0,0,0,0,0,0,.139)),P.trim,gold);
      for(let i=0;i<4;i++){
        const a=Math.PI*.5*i;
        mount(crystal,halo.clone().multiply(TR(.139*Math.cos(a),.139*Math.sin(a),0,0,0,a,[.028,.015,.013])),pale,fire);
      }
    }
  }
}

// Inlaid clasp on the back of tied hair. Nested shapes remain legible even
// when the knot is only a handful of pixels across in the combat camera.
export function hairClasp(t,x,y,z){
  const {P,L}=t, base=TR(x,y+.018,z-.022,.65);
  const add=(g,m,col,pbr)=>t.add(g,base.clone().multiply(m),'Head',{col,pbr});
  add(cabochon,TR(0,0,-.005,0,0,0,[.031,.031,.018]),P.dark,lacquer);
  const count=L.crown==='moon'?6:9;
  for(let i=0;i<count;i++){
    const a=Math.PI*2*i/count,r=i%2 ? .036 : .041;
    add(crystal,TR(-r*Math.sin(a),r*Math.cos(a),-.003,0,0,a,[.009,i%2 ? .014 : .026,.009]),P.trim,gold);
  }
  add(crystal,TR(0,0,-.018,0,0,0,[.017,.029,.014]),P.glow,fire);
}

// A fine chain draped from the temples over untied hair.
function hairChain(t){
  const {P,J,L}=t, head=J.Head, star=L.crown==='star';
  const arc=[],r=star ? .129 : .114;
  for(let i=-8;i<=8;i++){
    const a=i*.183;
    const x=head.x+r*Math.sin(a), z=head.z-.017-r*Math.cos(a);
    const y=head.y+.149-.055*Math.cos(a);
    arc.push(new T.Vector3(x,y,z));
    if(i%2===0){
      const s=i===0 ? .014 : .006;
      t.add(crystal,TR(x,y,z,0,-a,0,[s,s*1.72,s]),'Head',{col:P.glow,pbr:fire});
      if(star)t.add(crystal,TR(x,y,z,0,-a,0,[s*1.48,s*.41,s*.63]),'Head',{col:P.trim,pbr:gold});
    }
  }
  t.tube(arc,.0027,()=>[['Head',1]],{col:P.trim,pbr:gold,rad:4});
}
