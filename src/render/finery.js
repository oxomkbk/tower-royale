/** Jewellery and ceremonial dress, authored in metres around each avatar's
 *  actual joints. Everything is baked into the existing gear skin at load. */
import * as T from 'three';
import { GEO, TR } from './wardrobe.js';

const Metal=[.92,.27,0], Enamel=[.3,.27,.04], Jewel=[.21,.15,.24];
const blend=(a,b,f)=>'#'+new T.Color(a).lerp(new T.Color(b),f).getHexString();
const bead=new T.SphereGeometry(1,7,5);
const cut=new T.OctahedronGeometry(1);
const ARC=Math.PI*2;

// A folded leaf with a fine raised midrib. Its facets are deliberately retained.
function leaf() {
  const p=[0,0,0, -.86,.32,.12, -.8,.58,.19, 0,1,0, .8,.58,.19, .86,.32,.12, 0,.42,.61];
  const g=new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p,3));
  const ix=[];
  for(let i=0;i<6;i++)ix.push(i,6,(i+1)%6);
  g.setIndex(ix);
  const f=g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}
const petal=leaf();

export function finery(t) {
  const {L,P,J}=t, H=J.Head, crown=L.crown;
  const edge=P.trim, inlay=blend(P.dark,P.main,.33), sky=blend(P.glow,'#f6fbff',.46);
  const place=(g,mat,col,pbr=Metal)=>t.add(g,mat,'Head',{col,pbr});
  function point(x,y,z) { return [x+H.x,y+H.y,z+H.z]; }
  const peg=(g,x,y,z,rx,ry,rz,s,col,pbr)=>place(g,TR(...point(x,y,z),rx,ry,rz,s),col,pbr);
  function pearl(x,y,z,r,col=edge,pbr=Metal) {
    peg(bead,x,y,z,0,0,0,r,col,pbr);
  }
  function wire(pts,r,col=edge) {
    place(GEO.tube(pts.map(p=>point(...p)),r,Math.max(6,pts.length*2),4),null,col);
  }
  function inset(x,y,z,angle,w,len,col,ry=0,rx=0) {
    const root=TR(...point(x,y,z),rx,ry,angle);
    place(petal,root.clone().scale(new T.Vector3(w,len,w)),edge);
    place(petal,root.multiply(TR(0,len*.13,w*.37,0,0,0,[w*.61,len*.68,w*.78])),col,Enamel);
  }
  function jewel(x,y,z,r,ry=0,accent=P.glow){
    peg(cut,x,y,z,0,ry,0,[r*1.12,r*1.58,r*.8],edge);
    peg(cut,x+Math.sin(ry)*r*.43,y,z+Math.cos(ry)*r*.43,0,ry,0,[r*.8,r*1.15,r*.97],accent,Jewel);
  }

  // Each silhouette has its own rhythm. The feathers on a comb run parallel,
  // while a flower opens radially and a star has a second, shorter set of rays.
  const blossom=(x,y,z,ry,n,w,l,ink)=>{
    const o=TR(...point(x,y,z),0,ry,0);
    for(let i=0;i<n;i++) {
      const angle=ARC*i/n;
      const len=l*(i%2===0?1:.78);
      place(petal,o.clone().multiply(TR(0,0,0,0,0,angle,[w,len,w*.74])),edge);
      place(petal,o.clone().multiply(TR(0,0,w*.34,0,0,angle,[w*.57,len*.77,w*.46])),ink,Enamel);
    }
    jewel(x,y,z+w*.6,.009,ry,sky);
  };
  const drops=(s,x,y,z,l)=>{
    wire([[s*x,y,z],[s*(x+.005),y-l*.5,z+.003],[s*(x+.002),y-l,z+.007]],.0016);
    pearl(s*(x+.004),y-l*.43,z+.003,.0048,sky,Jewel);
    jewel(s*(x+.002),y-l,z+.009,.0085,s*.3);
    pearl(s*x,y-l-.016,z+.009,.0038);
  };
  if(crown==='guan') {
    // A lacquered crown with a two-layer fan, jade plaque and capped hairpin.
    const battle=L.top==='armor';
    for(const s of [-1,1]){
      for(let j=0;j<3;j++) {
        inset(s*(.018+j*.005),.217-j*.003,.013-j*.013,-s*(.42+j*.22),.017,(battle ? .09 : .075)-.009*j,
          j%2 ? P.glow : inlay,s*.32,-.2);
      }
      pearl(s*.089,.248,-.031,.009);
      pearl(s*.099,.248,-.031,.006,P.glow,Jewel);
      wire([[s*.034,.23,.007],[s*.058,.245,-.004],[s*.087,.247,-.031]],.002);
    }
    inset(0,.207,.026,0,.031,.101,inlay);
    jewel(0,.246,.043,.014);
    for (const s of [-1,1]) {
      wire([[0,.138,.124],[s*.042,.154,.103],[s*.077,.166,.073],[s*.092,.173,.023]],.0037);
      for(let i=0;i<3;i++) inset(s*(.008+i*.016),.139+i*.008,.122-i*.008,-s*(.81+.07*i),.009,.043-i*.002,i===1 ? P.glow : inlay,s*(.32+i*.21),-.22);
      if(!battle) drops(s,.096,.049,.041,.088);
    }
    jewel(0,.143,.127,.011);
  } else if(crown==='moon') {
    for(const s of [-1,1]){
      inset(s*.075,.156,.102,-s*1.06,.015,.087,inlay,s*.36,-.24);
      inset(s*.078,.144,.105,-s*1.53,.012,.066,P.glow,s*.5,-.24);
      drops(s,.129,.145,.078,.072);
    }
    jewel(0,.147,.126,.013);
  } else if(crown==='star') {
    for(const s of [-1,1]) {
      blossom(s*.099,.162,.071,s*.61,8,.012,.05,inlay);
      drops(s,.112,.15,.08,.163);
      wire([[s*.096,.161,.065],[s*.065,.153,.082],[s*.032,.136,.108],[0,.124,.113]],.0019);
      pearl(s*.034,.137,.108,.004,sky,Jewel);
    }
    jewel(0,.125,.114,.009);
  } else if(crown==='lotus') {
    for(const s of [-1,1]) {
      blossom(s*.089,.162,.078,s*.41,7,.014,.039,'#ffb6cb');
      drops(s,.107,.15,.072,.141);
      for(let j=0;j<2;j++) inset(s*.096,.168,.055,-s*(.46+j*.65),.018,.073,P.sub,s*.34,-.34);
    }
  } else if(crown==='phoenix') {
    for(const s of [-1,1]) {
      for(let j=0;j<4;j++){
        const y=.15+j*.01, x=.035+j*.013;
        inset(s*x,y,.113-j*.011,-s*(.38+j*.26),.014,.073-j*.008,j%2?inlay:P.sub,s*.41,-.05);
      }
      jewel(s*.105,.164,.072,.009,s*.5);
      drops(s,.107,.159,.072,.18);
      wire([[0,.141,.119],[s*.036,.15,.118],[s*.067,.163,.094],[s*.099,.17,.063]],.003);
    }
    inset(0,.141,.12,0,.018,.07,P.main,0,-.15);
    jewel(0,.151,.129,.012);
  } else if(crown==='band'||crown==='wing') {
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++) inset(s*.084,.16-j*.009,.08,-s*(.5+j*.42),.012,.081-j*.01,j%2?inlay:P.sub,s*.46,-.25);
      jewel(s*.09,.143,.082,.01,s*.6);
      if(crown==='wing') drops(s,.1,.128,.068,.109);
    }
    if(crown==='band') {
      wire([[-.095,.154,.059],[-.055,.137,.093],[0,.14,.115],[.055,.137,.093],[.095,.154,.059]],.004);
      jewel(0,.139,.119,.013);
    }
  } else if(crown==='horn'||crown==='ice') {
    for(const s of [-1,1]){
      for(let j=0;j<4;j++) inset(s*(.012+j*.022),.142+j*.005,.12-j*j*.006,-s*(.22+j*.25),.017,.062+j*.009,
        j%2? inlay : P.main,s*j*.2,-.23);
      jewel(s*.077,.157,.082,.011,s*.46);
      if(crown==='horn') {
        peg(bead,s*.097,.169,.018,0,0,0,[.023,.029,.031],inlay);
        peg(GEO.tor(.025,.004,ARC,12),s*.107,.172,.017,0,Math.PI/2,.02,1,edge);
      }
    }
    jewel(0,.156,.123,.018);
  }
  if(L.top==='robe') collar(t,sky);
  if (L.top==='robe' || L.top==='armor' || L.top==='light') mantle(t);
}

function collar(t,sky) {
  const {P,J}=t, n=J.neck_01.y;
  // Curved cords use the same surface sampler and bone weights as the lapels.
  const pts=[[-1.93,n-.018,.038],[-1.51,n-.013,.045],[-1.13,n-.016,.039],[-.94,n-.028,.036],
             [-.72,n-.039,.035],[-.50,n-.049,.033],[-.26,n-.059,.03],[0,n-.068,.031]];
  for(const sign of [-1,1]){
    t.cord('t',pts.map(([a,y,off])=>[a*sign,y,off]),.003,{rad:5});
    for(const j of [3,5]){
      const [a,y,off]=pts[j];
      const o=t.S.at('t',a*sign,y,off,t.o);
      t.add(bead,TR(...o.p.toArray(),0,0,0,.005),'spine_03',{col:sky,pbr:Jewel});
    }
  }
  const y=n-.071, o=t.S.at('t',0,y,.035,t.o), z=o.p.z;
  const add=(g,m,col,pbr)=>t.add(g,m,'spine_03',{col,pbr});
  add(cut,TR(0,y,z,0,0,0,[.018,.027,.012]),P.trim,Metal);
  add(cut,TR(0,y,z+.007,0,0,0,[.013,.021,.013]),P.sub,Enamel);
  add(bead,TR(0,y,z+.019,0,0,0,.006),P.glow,Jewel);
  const count=t.L.crown==='lotus'?7:8;
  for(let i=0;i<count;i++){
    const a=ARC*i/count;
    add(petal,TR(0,y,z-.001,0,0,a,[.008,i%2 ? .024 : .033,.011]),P.trim,Metal);
  }
}

/** A graduated spray of kingfisher feathers and an enamel clasp. These are
 * part of the costume mesh. The feather tips turn up clear of the elbow. */
function mantle(t) {
  const {P,L,J}=t, armored=L.top==='armor';
  const x=J.upperarm_l.x, y=J.upperarm_l.y, z=J.upperarm_l.z;
  const dark=blend(P.main,P.dark,.73), pale=blend(P.sub,'#fff8db',.24);
  const count=armored?9:6;
  for (const d of [-1,1]) {
    const side=d>0?'l':'r';
    const W=[['clavicle_'+side,.77],['upperarm_'+side,.23]];
    const center=TR(d*(x-.009),y+(armored ? .044:.03),z+(armored ? .114:.071),0,d*.42,0);
    const place=(g,m,col,pbr=Metal)=>t.add(g,center.clone().multiply(m),W,{col,pbr});
    for(let i=0;i<count;i++) {
      const f=i/(count-1), l=(armored ? .191:.126)*(1-f*.37);
      const angle=-d*(.51+1.7*f), bend=armored?-.83:-.77;
      const basis=TR(0,0,-.019-i*.003,bend,d*(.44+.4*(1-f)),angle);
      place(petal,basis.clone().scale(new T.Vector3(.028,l,.022)),P.trim);
      place(petal,basis.clone().multiply(TR(0,.004,.007,0,0,0,[.024,l*.88,.018])),i%3?dark:pale,Enamel);
      place(petal,basis.clone().multiply(TR(0,.01,.015,0,0,0,[.005,l*.70,.009])),i%2?P.sub:P.trim);
    }
    for(let i=0;i<8;i++) {
      place(petal,TR(0,0,0,0,0,i*ARC/8,[.014,.045,.019]),P.trim);
    }
    place(bead,TR(0,0,.007,0,0,0,[.026,.029,.014]),dark,Enamel);
    place(cut,TR(0,0,.018,0,0,0,[.014,.021,.012]),P.glow,Jewel);
    if (!armored) {
      const down=[[0,-.024,0],[.014*d,-.053,-.01],[.016*d,-.081,-.015]];
      place(GEO.tube(down,.002,5,4),new T.Matrix4(),P.trim);
      place(cut,TR(...down[2],0,0,0,[.007,.014,.007]),P.glow,Jewel);
    }
  }
}
