/** Small reliefs left by resolved hits. A strip's cross section stores
 * colour mix, brightness, edge coverage and response to nearby footsteps.
 * Dimensions are local metres. +Z follows the cut or the projectile. */
import * as T from 'three';

const {sin,cos,PI:pi}=Math,sides=[-1,1];

function frost(strip){
  // Six dendrites grow independent, folded quartz blades.
  for(let i=0;i<6;i++){
    const a=pi*i/3,dx=cos(a),dz=sin(a),length=i%2?.53:.78;
    for(const face of sides)strip(4,(t,k)=>{
      const w=k<0?0:face*.105*sin(t*pi),d=length*t;
      const h=.24*t*t+.086*sin(pi*t)*(k<0?1:.2);
      return [d*dx-w*dz,h,d*dz+w*dx,t*.46,k<0?1.21:face<0?.13:.42,.92,t];
    });
    for(const sign of sides)strip(3,(t,k)=>{
      const r=length*(.53+.21*t),w=sign*(.19*t+.029*k*sin(pi*t));
      return [r*dx-w*dz,.09+.048*t,r*dz+w*dx,.42+.5*t,1.22,.93,t];
    });
  }
  for(let i=0;i<6;i++)strip(2,(t,k)=>{
    const a=(i+(1+k)*.5)*pi/3,r=.096*sin(pi*t);
    return [r*cos(a),.54*t,r*sin(a),t*.82,i%2?.35:1.04,.96,t];
  });
}
function scales(strip){
  // Repeating scalloped bas-relief, a black enamel belly and gold lip.
  for(let j=0;j<3;j++){
    const off=.36*j-.43;
    for(const face of sides)strip(9,(t,k)=>{
      const x=face*(k+1)*.24*sin(t*pi);
      return [x,.14*t+.21*sin(pi*t)*(k<0?1:.11),off+t*.76-.26*Math.abs(x),
        .03+.43*t,k<0?.87:face<0?.029:.17,.94,t];
    });
    for(let rim=0;rim<2;rim++)strip(16,(t,k)=>{
      const a=(t-.5)*3.35,d=sin(a);
      return [d*(.434-rim*.084),.052+.21*cos(a)+k*.017,
        off+.29+.43*cos(a)-.119*rim+k*.018,.84-rim*.5,rim?.62:1.43,.95,.7];
    });
  }
  for(const face of sides)strip(4,(t,k)=>[
    k<0?0:face*.126*sin(pi*t),.14+t*.42+(k<0?.12:0)*sin(pi*t),.1+.73*t,
    .24+t*.65,k<0?1.32:face<0?.09:.32,.98,t]);
}
function moth(strip){
  for(const hand of sides){
    // Curved silver reflection and four expanding lobes.
    strip(19,(t,k)=>{
      const a=t*3.55-.96,w=.75+k*.068*sin(t*pi);
      return [hand*w*cos(a),.012,w*sin(a),.7,.87,.57,0];
    });
    for(const l of sides){
      const wing=(t,k,s)=>{
        const x=(l<0?.45:.63)*t+.19*k*sin(pi*t);
        const z=(l<0?.41:.56)*t-.19*k*sin(pi*t)+.04*cos(5*pi*t);
        return [hand*x*s,.04+.18*t+.087*sin(pi*t),l*z*s];
      };
      for(let layer=0;layer<2;layer++)strip(10,(t,k)=>[
        ...wing(t,k,1-layer*.13),layer?(.47+l*.41):.1,layer?(k>0?1.24:.34):.059,.93,t]);
      strip(5,(t,k)=>[...wing(t,k*.048,.88),.86,1.38,.94,t]);
      strip(8,(t,k)=>[...wing(.55+.11*cos(pi*t),k*.37*sin(pi*t),.93),.17,1.5,.98,.6]);
    }
    strip(7,(t,k)=>[hand*(.21*t*t+k*.016),.081+.069*t,.4*t,.8,1.1,.97,t]);
  }
  strip(4,(t,k)=>[k*.046*sin(pi*t),.11,(t-.47)*.59,.3,1.26,.97,.5]);
}
function plume(strip){
  // A split curved quill, one dark outer vane and overlapping hot barbs.
  const bend=t=>.25*sin(pi*t)-.2*t;
  for(const sign of sides){
    strip(18,(t,k)=>{
      const w=(k+1)*.197*sin(t*pi);
      return [bend(t)+sign*w,.24*t*t+.096*sin(pi*t)-.12*w,1.91*t-.84,
        .52-.36*k,k<0?1.16:.063,.88,t];
    });
    for(let j=0;j<8;j++)strip(5,(t,k)=>{
      const q=.064+j*.101+.16*t;
      const w=(.53*t+k*.062*sin(pi*t))*sin(pi*q);
      return [bend(q)+sign*w,.26*q*q+.12*sin(q*pi)-.11*w,1.91*q-.84,
        .94-.91*t,k>0?.48:1.39,.89,q];
    });
  }
  strip(17,(t,k)=>[bend(t)+k*.027*(1-t),.29*t*t+.138*sin(t*pi),1.91*t-.84,
    .89,1.39,.92,t]);
}

// Cut basalt plates carry a hot seam beneath each edge. A heavy step
// makes the edge lift and exposes the gold in the fracture underneath.
function basalt(strip){
  for(let j=0;j<3;j++){
    const x=(j-1)*.41,z=j===1?.16:-.13,h=j===1?.49:.29;
    for(let i=0;i<6;i++)strip(4,(t,k)=>{
      const a=(i+(1+k)*.5)*pi/3;
      const r=t===0?1:t===.75?.83:t===1?0:.92;
      const w=sin(a)*.208*r,d=cos(a)*.49*r;
      const y=t*h*(1+.69*d);
      const rim=t===.75;
      return [x+w*(1+.67*d),y,z+d+.19*t,rim?.98:.13,
        rim?1.97:t===0?.66:(i%2?.147:.039),.97,t];
    });
    for(const sign of sides)strip(6,(t,k)=>[
      x+sign*(.092*sin(11*t)+.014*k),.008,z+(1.66*t-.89),.83,1.79,.87,.04]);
  }
}

// Paired magnetic prongs and a hovering core suspended by two forks.
// Each fork's centreline is explicit so it never becomes a flat decal.
function conductor(strip){
  for(const sign of sides){
    for(let row=0;row<2;row++)strip(7,(t,k)=>{
      const x=sign*((row?.13:.27)*sin(t*pi)+.082*t+.037*k*sin(pi*t));
      return [x,t*(row?.31:.57),.38*t-.29,t,k<0?.27:1.54,.89,t];
    });
    for(let j=0;j<2;j++)strip(9,(t,k)=>{
      const x=sign*(.22*sin(8*t+j)+.031*k)*sin(pi*t);
      const h=.033+.047*cos(19*t+j);
      return [x,Math.max(.001,h),1.74*t-.85,.71+.25*sin(7*t),1.82,.89,t*.12];
    });
  }
  for(let j=0;j<6;j++)strip(2,(t,k)=>{
    const a=(j+(k+1)*.5)*pi/3,r=.122*sin(t*pi);
    return [r*cos(a),.28+.365*t,r*sin(a)+.08,.24+t*.61,j%2?.53:2.34,.97,t];
  });
}

// The central red streak and the quill beneath it share a landing point.
export function meteor(wave,i){
  const angle=(i+.33*wave)*2*pi/(6+wave*2);
  const radius=wave===2&&!i?.15:1.41+2.92*(.5+.5*cos(19.35*i+wave*2.5));
  return {angle,radius};
}

const designs={jianchen:frost,lingxiao:scales,yueying:moth,zhuguang:plume,
  zhenyue:basalt,leisun:conductor};
export function relief(hero,limit){
  const g=new T.InstancedBufferGeometry(),p=[],color=[],ix=[];
  designs[hero]((n,point)=>{
    for(let i=0;i<=n;i++){
      const id=p.length/3;
      for(const k of sides){
        const [x,y,z,hue,value,a,flex]=point(i/n,k);
        p.push(x,y,z);color.push(hue,value,a,flex);
      }
      if(i)ix.push(id-2,id-1,id,id,id-1,id+1);
    }
  });
  g.setIndex(ix);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('reliefInk',new T.Float32BufferAttribute(color,4));
  for(const key of ['rootPose','lifetime','medium','surge']){
    const a=new T.InstancedBufferAttribute(new Float32Array(limit*4),4);
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(key,a);
  }
  g.instanceCount=0;
  return g;
}
