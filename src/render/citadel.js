/** High cliff courts and river observatories. All foundations are outside
 * the simulation. Decks, corridors and moon gates remain open to the camera.
 * There is one spatial batch per site, no update loop or extra lights. */
import * as T from 'three';
import { shade } from './enamel.js';
import {gates} from './stargates.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, place, mul, tube, lathe, prism, bracket, octRoof, roof, aureole } from './archkit.js';
import { groundY } from './terrain.js';

const PI=Math.PI, tau=2*Math.PI, sides=[-1,1];
const shadow=0x4c555b, ink=0x7f9399, ivory=new T.Color(1.5,1.31,1.07);
const sienna=0xe3a579, umber=0x8e6d61;
const block=new T.BoxGeometry(1,1,1);
const screen=new T.PlaneGeometry(1,1);
const quarter=new T.TorusGeometry(.83,.045,4,18,PI);

// A single minified texture for the close-set, backlit timber lattice. The
// broad rails and the projecting window sills are modelled separately.
function casement(){
  const c=document.createElement('canvas'); c.width=384; c.height=512;
  const ctx=c.getContext('2d');
  const light=ctx.createRadialGradient(194,314,10,192,272,302);
  for(const [t,k] of [[0,'#ffe7af'],[.45,'#eb9d51'],[.83,'#8c3b1c'],[1,'#431a19']]) light.addColorStop(t,k);
  ctx.fillStyle=light; ctx.fillRect(0,0,384,512);
  ctx.strokeStyle='#341515'; ctx.fillStyle='#321313'; ctx.lineWidth=9;
  for(let i=0;i<=384;i+=48)ctx.fillRect(i-4,0,8,512);
  for(const y of [0,37,98,412,475,512])ctx.fillRect(0,y-6,384,12);
  ctx.lineWidth=6;
  for(let x=24;x<384;x+=48) for(const y of [68,444]){
    ctx.save(); ctx.translate(x,y); ctx.rotate(PI/4); ctx.strokeRect(-16,-16,32,32); ctx.restore();
  }
  ctx.translate(192,256); ctx.fillStyle='#fabe75'; ctx.lineWidth=10;
  ctx.beginPath();ctx.arc(0,0,108,0,tau);ctx.fill();ctx.stroke();
  for(let i=0;i<8;i++){
    ctx.rotate(PI/4); ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(0,-102);ctx.lineTo(-26,-61);ctx.lineTo(0,-19);ctx.lineTo(26,-61);ctx.closePath();ctx.stroke();
  }
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=4; texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffddbb,
    color:0x806644,emissiveIntensity:1.08,roughness:.49,side:T.DoubleSide});
}

function precinct(root,windowMat,site){
  const {x,z,y,yaw,team,kind}=site;
  const red=team===1, tile=team==null?'roofG':red?'roofR':'roofB';
  const enamel=red?'redGlaze':'blueGlaze';
  const glow=team==null?'glowG':red?'glowR':'glowB';
  const batch=new Batch(), panes=[];
  const base=place(x,y,z,yaw), global=new T.Vector3();
  const solid=(key,x,y,z,w,h,d,tint,ry=0,rz=0,rx=0)=>
    batch.add(key,block,place(x,y,z,ry,[w,h,d],rx,rz),tint);
  function disc(key,x,y,z,r,w,tint,n=48){
    batch.add(key,new T.TorusGeometry(r,w,6,n),place(x,y,z),tint);
  }
  function drum(key,x,y,z,b,t,h,tint,n=8){
    batch.add(key,prism(n,b,t,h),place(x,y,z),tint);
  }
  function foundation(u,v,w,d,top=0){
    // Staggered buttresses are seated below the local terrain at each foot.
    // A single giant ground slab would hang clear of the steep riverbanks.
    let lo=0;
    for(const a of sides) for(const b of sides){
      global.set(u+a*w*.5,0,v+b*d*.5).applyMatrix4(base);
      lo=Math.min(lo,groundY(global.x,global.z)-y-1.25);
    }
    const h=top-lo, width=w*.93;
    if(h>6 && kind==='palace'){
      const wall=v+d*.435;
      // Recesses beneath the terrace break up the long masonry silhouette.
      // The rear remains buried against the slope.
      const skew=top-4.72;
      solid('stone',u,top-3.056,wall+.036,w*.588,3.4,.12,ink);
      const stoneArch=new T.TorusGeometry(1.85,.217,5,18,PI);
      batch.add('stone',stoneArch,place(u,skew,wall+.16),ivory);
      for(const s of sides) {
        solid('stone',u+s*1.85,skew-1.171,wall+.15,.39,2.34,.452,ivory);
        solid('gold',u+s*1.85,skew-.04,wall+.154,.558,.13,.581,umber);
      }
      solid('stone',u,skew-2.347,wall+.05,w*.85,.236,.48,shadow);
      solid(enamel,u,top-2.25,wall+.123,.992,.992,.128,0xf4edd1,0,PI/4);
      solid('gold',u,top-2.25,wall+.193,.57,.57,.139,sienna,0,PI/4);
      solid(glow,u,top-2.25,wall+.273,.273,.273,.114,0xffffff,0,PI/4);
    }
    solid('block',u,lo+h*.5,v,width,h,d*.87,0xb6ab90);
    for(const side of sides){
      solid('stone',u+side*w*.435,lo+h*.5,v+d*.372,.13*w,h,d*.18,ink);
      solid('stone',u+side*w*.435,top-1.46,v+d*.372,.158*w,.3,d*.207,ivory);
    }
    solid('stone',u,top-.73,v,w*.97,.81,d*.94,ink);
    solid('stone',u,top-.359,v,w*.986,.19,d*.975,shadow);
    solid('gold',u,top-.285,v,w*.99,.08,d*.979,umber);
    solid('stone',u,top-.127,v,w,.255,d,ivory);
  }
  function pillar(u,v,h=4.3,r=.233,floor=0){
    drum('stone',u,floor+.18,v,r*1.76,r*1.54,.36,ivory);
    drum('gold',u,floor+.38,v,r*1.37,r*1.49,.1,sienna);
    drum('lacquer',u,floor+h*.5+.12,v,r*.86,r,h-.24,0xfde6ce,10);
    for(const a of [.61,h-.69]) drum('gold',u,floor+a,v,r*1.07,r*1.07,.086);
    solid(enamel,u,floor+h-.21,v,r*2.9,.42,r*2.9);
  }
  function lamp(u,h,v,s=1){
    const top=place(u,h,v,0,s), at=(a,b,c)=>mul(top,place(a,b,c));
    batch.add('gold',prism(5,.023,.021,.51),at(0,-.248,0));
    batch.add('gold',lathe([[.38,-.64],[.375,-.56],[.112,-.49],[.06,-.42]],8),top);
    shade(batch,'glowG',lathe([[.235,-1.42],[.393,-1.25],[.41,-1],[.391,-.78],[.272,-.59]],12),top,12);
    batch.add('gold',prism(8,.154,.345,.161),at(0,-1.435,0));
    batch.add('lacquer',prism(5,.111,.044,.46),at(0,-1.714,0));
    for(const side of sides) batch.add('gold',prism(4,.025,.024,.67),at(.3*side,-1,.218));
    aureole(batch,mul(top,place(0,-1,.13,-yaw)), 'glowG',3.6);
  }
  function windows(u,h,v,w,count,high,face=1){
    const step=w/count;
    for(let i=0;i<count;i++){
      const c=u+(i-(count-1)*.5)*step;
      panes.push(screen.clone().applyMatrix4(place(c,h,v,face===1?0:PI,[step-.095,high,1])));
    }
    for(let i=0;i<=count;i++) solid('lacquer',u-w*.5+i*step,h,v,.151,high+.18,.243);
    for(const d of sides) solid('lacquer',u,h+d*high*.5,v,w+.26,.159,.289);
    solid('gold',u,h-high*.5-.104,v,w+.33,.062,.335);
  }
  function rail(u,v,len,h=0,ry=0){
    const n=Math.ceil(len/2.6);
    const at=(a,b,w,y,d)=>place(u+a*Math.cos(ry),h+b,v-a*Math.sin(ry),ry,[w,y,d]);
    for(let i=0;i<=n;i++) {
      const x=len*(i/n-.5);
      batch.add('stone',block,at(x,.52,.247,1.04,.247),ivory);
      batch.add('gold',block,at(x,1.03,.307,.105,.307));
    }
    batch.add('stone',block,at(0,.233,len,.16,.154),ink);
    batch.add('stone',block,at(0,.869,len,.158,.189),ivory);
    for(let i=0;i<n;i++) {
      const a=len*((i+.5)/n-.5);
      const m=at(a,.555,1,1,1);
      for(const [key,k,thick] of [[enamel,.42,.117],['gold',.308,.132],[enamel,.248,.143],['gold',.092,.159]])
        batch.add(key,block,mul(m,place(0,0,0,0,[k,k,thick],0,PI/4)));
      for(const s of sides){
        const x=len/n*.308*s;
        batch.add('gold',block,mul(m,place(x,0,0,0,[.064,.55,.091])));
        for(const d of sides)
          batch.add(enamel,block,mul(m,place(x*.689,d*.116,0,0,[.068,.387,.086],0,-d*s*.729)));
      }
    }
  }
  function crown(u,h,v,w,d,rise,up,ridge=.47){
    const support=place(u,h,v);
    roof(batch,support,w,d,rise,{key:tile,up,ridge});
    for(const sign of sides){
      const cx=u+sign*ridge*w*.5;
      const crest=[[cx-sign*.88,h+rise+.032,v],[cx,h+rise+.16,v],
        [cx+sign*.54,h+rise+.83,v],[cx+sign*.172,h+rise+1.14,v],[cx-sign*.02,h+rise+.735,v]];
      batch.add('gold',tube(crest,.119,10,6,t=>1.27-t),null,sienna);
      for(const face of sides){
        const rim=[];
        for(let j=0;j<=10;j++){
          const a=j/10, b=Math.pow(a,5)*up;
          rim.push([u+sign*w*.5*a*(1+.05*b),h+b,v+face*(d*.5+.20*b)]);
        }
        batch.add('gold',tube(rim,.058,13,4));
        batch.add(enamel,tube(rim.map(([x,y,z])=>[x,y-.105,z-face*.06]),.115,13,5));
      }
    }
    solid('lacquer',u,h-.14,v,w*.895,.26,d*.828,umber);
    solid('gold',u,h-.29,v,w*.869,.066,d*.816,sienna);
    // A painted frieze follows the eave line, with individual exposed
    // timber tails and a coffered ceiling underneath the canopy.
    for(const face of sides){
      const z=v+face*d*.418;
      solid(enamel,u,h-.191,z,w*.907,.236,.163);
      solid('gold',u,h-.285,z,w*.909,.042,.199);
      const count=Math.ceil(w*.71);
      for(let i=0;i<count;i++){
        const x=u+((i+.5)/count-.5)*w*.908;
        solid('lacquer',x,h-.188,z,.166,.139,d*.134,0xffcdbe);
        solid('gold',x,h-.188,z+d*.069*face,.102,.089,.029);
      }
    }
  }

  function moonGate(){
    const h=4.41;
    // An open astronomical dial, carried between two piers. Keep all
    // spokes outside the clear aperture so it also works as a picture frame.
    disc(enamel,0,h,0,3.96,.464,0xfcf4d2,72);
    disc('gold',0,h,.279,4.261,.092);
    disc('gold',0,h,.317,3.695,.119);
    disc(glow,0,h,.026,3.52,.039);
    disc('gold',0,h,-.337,3.675,.058);
    disc('gold',0,h,-.337,4.224,.078);
    disc(glow,0,h,-.14,3.532,.032);
    for(let i=0;i<16;i++) {
      const a=tau*(i+.5)/16, rotation=place(0,h,0,0,1,0,a);
      const tile=(w,length,z)=>mul(rotation,place(0,3.979,z,0,[w,length,.049],0,PI/4));
      batch.add('gold',block,tile(.348,.348,-.475),sienna);
      batch.add(glow,block,tile(.194,.194,-.505));
      for(const s of sides){
        batch.add('gold',block,mul(rotation,place(s*.474,3.934,-.461,0,[.513,.048,.065],0,-s*.122)));
      }
    }
    for(let j=0;j<32;j++){
      const theta=tau*j/32,m=place(0,h,0,0,1,0,theta);
      const point=(w,d,y=3.97,z=.462,angle=0)=>mul(m,place(0,y,z,0,[w,d,.069],0,angle));
      if(j%4){
        batch.add('gold',block,point(.048,j%2?.205:.367),sienna);
      }else{
        batch.add('gold',block,point(.413,.413,3.97,.47,PI/4));
        batch.add(glow,block,point(.239,.239,3.97,.52,PI/4));
      }
    }
    for(const s of sides){
      const u=s*4.92;
      pillar(u,.38,8.8,.341); pillar(u,-1.94,8.78,.342);
      solid('gold',u,2.12,.38,1.015,.136,.969);
      solid(enamel,u,4.211,.35,.69,3.73,.768);
      solid('gold',u,6.23,.38,1.01,.145,.915);
      bracket(batch,place(u,8.82,1,0,1.42),tile,'glowG',false);
      const curves=[
        [[4.89,.64],[3.5,1.29],[2.47,2.38],[2.71,2.99],[3.25,2.73],[3.07,2.42]],
        [[4.91,7.81],[4.05,7.29],[3.37,6.35],[3.89,5.89],[4.19,6.34],[3.93,6.44]]
      ];
      for(const arc of curves) {
        const pts=arc.map(([x,y])=>[x*s,y,.17]);
        batch.add(enamel,tube(pts,.169,14,6,t=>1.28-t));
        batch.add('gold',tube(pts.map(([x,y])=>[x,y,.31]),.056,14,5,t=>1.28-t));
      }
      lamp(s*5.68,8.71,2.04,1.29);
    }
    // Stacked upper hall with projecting balconies and carved screens.
    solid('lacquer',0,8.89,0,12.32,.45,5.23);
    solid('gold',0,8.677,0,12.41,.078,5.29);
    crown(0,9.18,0,15.4,7.6,1.44,.94);
    for(const face of sides){
      solid(enamel,0,8.539,2.421*face,11.993,.176,.171);
      solid('gold',0,8.451,2.421*face,12.037,.042,.183);
      for(let i=-5;i<=5;i++){
        const x=i*1.053;
        solid('gold',x,8.537,2.505*face,.181,.181,.086,0xffffff,0,PI/4);
        if(face===1)solid('lacquer',x,8.574,0,.195,.135,5.14);
      }
    }
    for(const side of sides) {
      windows(0,11,2.31*side,9.7,6,2.12,side);
      solid(enamel,0,9.75,2.31*side,9.84,.69,.23);
      for(const d of sides){
        const x=5.032*d;
        pillar(x,side*2.473,3.51,.198,9.11);
        bracket(batch,place(x,12.62,side*2.61,side<0?PI:0,1.07),tile,'glowG',false);
      }
    }
    crown(0,12.63,0,13.02,7.08,2.45,.86,.49);
    for(const s of sides){
      lamp(s*5.443,12.63,3.015,.853);
      batch.add('gold',quarter,place(s*2.2,14.961,0,0,.768));
    }
    drum('gold',0,15.29,0,.638,.383,.56);
    drum(enamel,0,15.74,0,.369,.387,.42);
    batch.add(glow,new T.OctahedronGeometry(.422),place(0,16.268,0,0,[1,1.41,1]));
    drum('gold',0,16.982,0,.142,.01,.83);
    aureole(batch,place(0,16.28,0,-yaw),glow,4.89);
  }

  function gallery(side){
    const u=side*10.92;
    // Both ends of the gallery are open, with a clear central aisle.
    for(const front of sides) {
      for(let j=0;j<4;j++){
        const x=side*(5.56+j*3.62);
        pillar(x,front*1.64,4.69,.235);
        bracket(batch,place(x,4.68,front*1.66,front===1?0:PI,.9),tile,'glowG',false);
        if(front===1)lamp(x,4.43,2.27,.91);
      }
      solid('lacquer',u,4.311,front*1.64,11.36,.306,.35);
      solid('gold',u,4.113,front*1.64,11.35,.09,.31);
    }
    for(let j=0;j<3;j++){
      const x=side*(7.37+j*3.62);
      if(j!==1){
        windows(x,2.031,-1.846,3.432,2,2.523);
        solid('lacquer',x,.406,-1.84,3.6,.817,.36);
        solid(enamel,x,3.792,-1.84,3.632,.961,.34);
      }
      for(const s of sides)solid('gold',x+s*.783,3.92,1.697,1.105,.067,.139,sienna,0,s*.237);
    }
    crown(u,4.7,0,12.74,5.861,2.038,.824,.63);
    rail(u,3.125,10.97);
    rail(u,-3.165,10.97);
    // Gold pendants and brackets below the bluff, visible from the arena.
    for(let i=0;i<3;i++){
      const x=side*(7.32+i*3.65);
      solid('lacquer',x,-2.69,3.574,.475,3.755,.563,umber,0,0,.48);
      lamp(x,-.45,4.71,.928);
    }
  }
  function palace(){
    for(let j=-2;j<=2;j++) foundation(j*6.76,0,6.757,8.324);
    solid('gold',0,.021,3.723,33.358,.023,.087,sienna);
    for(const s of sides){
      solid(enamel,0,.014,s*1.234,33.26,.022,.239);
      gallery(s);
    }
    moonGate();
    // Two concentric threshold bands remain flush with the paving.
    for(const r of [2.263,2.678])
      batch.add('gold',new T.TorusGeometry(r,.042,4,48).rotateX(PI/2),place(0,.015,0));
    for(let j=0;j<8;j++) {
      const a=j*PI/4;
      solid(enamel,Math.cos(a)*2.47,.023,Math.sin(a)*2.47,.223,.029,.223,0xf7c679,PI/4-a);
    }
  }


  // Bell pavilions run in pairs at the ends of the river bridge. The
  // solitary hill belvedere carries a much larger ceremonial bronze bell.
  function caisson(u,h,r,large){
    // Eight radiating red roof beams, crossed lintels, inset gold stars.
    drum(enamel,u,h-.112,0,r*.61,r*.68,.168);
    drum('gold',u,h-.198,0,r*.559,r*.561,.048);
    drum('lacquer',u,h-.216,0,r*.49,r*.524,.062);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      const radial=(angle,radius,dy,key,w,b,d,tint=0xffffff,twist=0)=>
        solid(key,u+Math.sin(angle)*radius,h+dy,Math.cos(angle)*radius,w,b,d,tint,angle,twist);
      radial(a,r*.92,-.251,enamel,r*.79,.28,.213);
      radial(a,r*.92,-.415,'gold',r*.79,.053,.244);
      radial(a,r*.73,-.169,'lacquer',.154,.176,r*.85);
      radial(a,r*.77,-.258,'gold',.045,.044,r*.72);
      radial(a,r*.931,-.318,'gold',.305,.305,.271,0xffffff,.785);
      radial(a,r*.94,-.318,'glowG',.163,.163,.273,0xffffff,.785);
      for(const s of sides){
        radial(a+s*.249,r*.955,-.506,'lacquer',r*.298,.157,.214,0xe8b497,-s*.523);
      }
      const c=a+PI/8;
      radial(c,r*.79,-.222,'lacquer',.255,.231,r*.81);
      radial(c,r*.688,-.337,'gold',.089,.04,r*.567);
      if(large)radial(c,r*.543,-.24,'gold',.176,.095,.18);
    }
  }
  function belvedere(u,high,large=false){
    const r=large?4.51:3.13;
    const h=large?6.77:4.86;
    const size=large?9.73:7.2;
    foundation(u,0,size,size,high);
    const n=8;
    for(let j=0;j<n;j++){
      const angle=(j+.5)*tau/n;
      const x=u+Math.cos(angle)*r, z=Math.sin(angle)*r;
      pillar(x,z,h+.01,large?.24:.173,high);
      if(large||j%2===0){
        // Suspend the silk shade beyond the pillar so the paper and
        // tassels remain visible from both sides of the gallery.
        const reach=large?.815:.57;
        const dx=Math.cos(angle)*reach,dz=Math.sin(angle)*reach;
        solid('lacquer',x+dx*.5,high+h-.372,z+dz*.5,.145,.176,reach+.32,0xffffff,PI/2-angle);
        lamp(x+dx,high+h-.318,z+dz,large?1.21:.81);
      }
      if(j%2===1)rail(u+Math.cos(angle+PI/8)*r*.942,Math.sin(angle+PI/8)*r*.942,
        .712*r,high,PI/2-angle-PI/8);
    }
    const above=high+h, at=(...a)=>place(u,above,0,...a);
    caisson(u,above,r,large);
    octRoof(batch,at(),r*1.356,large?2.338:1.768,{key:tile,n,top:large?1.83:.32,up:large?.812:.61,carved:true});
    if(large){
      drum('lacquer',u,above+2.301,0,1.811,1.79,1.701);
      drum('gold',u,above+2.75,0,1.837,1.872,.102);
      octRoof(batch,place(u,above+3.021,0),3.328,1.92,{key:tile,n,up:.62,carved:true});
    }
    const finial=above+(large?4.85:1.742);
    batch.add('gold',lathe([[.49,0],[.42,.231],[.15,.292],[.231,.55],[.12,.76],[0,1.5]],8),place(u,finial,0));
    aureole(batch,place(u,finial+.35,0,-yaw),'glowG',2.03);
    for(const radius of [r*.636,r*.773]){
      batch.add('gold',new T.TorusGeometry(radius,.039,4,32).rotateX(PI/2),place(u,high+.004,0),sienna);
    }
    for(let j=0;j<16;j++){
      const a=tau*j/16, l=r*.709;
      solid(j%2?'gold':enamel,u+Math.cos(a)*l,high+.018,Math.sin(a)*l,.225,.031,.225,0xffffff,PI/4-a);
    }
    if(!large)return;

    // Flared bronze skirt with raised bosses, suspension ring and amber core.
    const bell=high+1.96;
    batch.add('bronze',lathe([[1.34,.09],[1.54,0],[1.581,.189],[1.392,.329],
      [1.123,2.28],[.95,2.47],[.63,2.74],[0,2.82]],24),place(u,bell,0));
    batch.add('gold',new T.TorusGeometry(.496,.121,6,24),place(u,bell+3.052,0));
    solid('lacquer',u,bell+3.494,0,.29,.29,7.56);
    for(const s of sides){
      const z=3.37*s;
      const bottom=bell+3.494;
      solid('lacquer',u,(bottom+above)*.5,z,.235,above-bottom,.242);
      for(const y of [bottom,bottom+.275,above-.449])
        solid('gold',u,y,z,.375,.059,.354);
      solid(enamel,u,bottom,z,.368,.358,.419,0xffffff,0,.785);
      solid('gold',u,bottom,z,.24,.24,.446,0xffffff,0,.785);
    }
    drum('glowG',u,bell-.126,0,.237,.46,.56);
    aureole(batch,place(u,bell-.18,0,-yaw),'glowG',3.88);
    for(const [offset,width] of [[.206,1.556],[.484,1.379],[1.91,1.188],[2.197,1.148]]){
      batch.add('gold',new T.TorusGeometry(width,.048,5,24).rotateX(PI/2),place(u,bell+offset,0),sienna);
    }
    for(let i=0;i<18;i++) {
      const a=tau*i/18;
      for(let j=0;j<3;j++){
        const q=1.342-j*.062;
        batch.add('gold',new T.OctahedronGeometry(j===1?.134:.096),place(u+Math.cos(a)*q,bell+.739+j*.44,Math.sin(a)*q),sienna);
      }
    }
  }

  function viaduct(){
    const span=9.35,n=16;
    const tread=t=>[span*t,-2.225*t*t];
    for(let i=0;i<n;i++){
      const [x0,y0]=tread(i*2/n-1), [x1,y1]=tread((i+1)*2/n-1);
      const w=Math.hypot(x1-x0,y1-y0),x=(x0+x1)*.5, yy=(y0+y1)*.5;
      const slope=Math.atan2(y1-y0,x1-x0);
      solid('lacquer',x,yy-.318,0,w+.08,.533,3.516,umber,0,slope);
      solid('stone',x,yy-.071,0,w-.012,.182,3.221,ivory,0,slope);
      for(const side of sides){
        const z=side*1.696;
        solid(enamel,x,yy+.029,1.306*side,w+.012,.028,.192,0xffffff,0,slope);
        solid('gold',x,yy+.041,1.306*side,w+.01,.035,.036,0xffffff,0,slope);
        solid('gold',x,yy-.105,z,w+.074,.081,.132,sienna,0,slope);
        solid('lacquer',x,yy+.973,z,w+.065,.162,.172,0xffffff,0,slope);
        solid(enamel,x,yy+.265,z,w+.043,.182,.117,0xffffff,0,slope);
        solid('gold',x,yy+.601,z,.418,.418,.106,0xffffff,0,.785);
        solid(enamel,x,yy+.601,z,.303,.303,.141,0xffffff,0,.785);
        solid('glowG',x,yy+.601,z,.106,.106,.158,0xffffff,0,.785);
        for(const e of sides)
          solid('gold',x+e*.336,yy+.595+e*.336*Math.tan(slope),z,.048,.651,.076,0xffffff,0,slope);
        solid('lacquer',x0,y0+.334,z,.175,1.696,.227);
        drum('gold',x0,y0+1.219,z,.148,.044,.21);
        if(i%3===2)lamp(x0,y0-.425,z,.946);
      }
    }
    for(const side of sides){
      const ribs=[];
      for(let i=0;i<=10;i++){
        const t=i/5-1;
        ribs.push([t*span,-1.11-3.624*t*t,1.447*side]);
      }
      batch.add(enamel,tube(ribs,.38,16,6));
      batch.add('gold',tube(ribs.map(([x,y,z])=>[x,y,z+side*.334]),.078,16,4));
      // Water-facing medallions below the crown of the arch.
      const face=side*1.832;
      disc('gold',0,-1.16,face,.414,.061,sienna,16);
      solid(enamel,0,-1.16,face,.553,.553,.069,0xffffff,0,.785);
      solid('gold',0,-1.16,face,.317,.317,.109,sienna,0,.785);
      for(const t of [-.9,-.75,-.54,-.31,.31,.54,.75,.9]){
        const depth=1.08+1.39*t*t;
        solid('lacquer',t*span,-depth*.5-t*t*2.21,side*1.46,.236,depth,.366);
      }
      belvedere(12.927*side,-2.22);
    }
  }

  if(kind==='palace')palace();
  else if(kind==='bridge')viaduct();
  else belvedere(0,0,true);
  const group=batch.build();
  if(panes.length){
    const mesh=new T.Mesh(mergeGeometries(panes,false),windowMat);
    mesh.receiveShadow=true; group.add(mesh);
  }
  group.name=site.name;
  group.position.set(x,y,z);group.rotation.y=yaw;
  group.updateMatrix(); group.matrixAutoUpdate=false;
  root.add(group);
}

export function citadel(){
  const root=new T.Group();
  root.name='citadel';
  const windows=casement();
  const sites=[
    {kind:'bridge', name:'听澜桥',x:74.3,z:73.4,y:10.91,yaw:PI/4},
    {kind:'bell', name:'南林钟台',x:-29,z:88.5,y:15.6,yaw:PI},
    ...gates
  ];
  for(const site of sites) precinct(root,windows,site);
  return root;
}

