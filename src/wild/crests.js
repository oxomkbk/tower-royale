/** Large silhouettes share the finer attack geometry's indexed mesh
 * and cast clock. All curves are baked once.
 * Units are metres except for the assassin's normalised dash axis. */
const {sin,cos,PI:pi,abs}=Math,tau=2*pi;
const sides=[-1,1];

// A dark counter-face, a bright face and a narrow polished ridge.
// 'place' handles each motif's own motion and plane in casting space.
function vane(f,n,place){
  for(const side of sides)f.strip(n,(t,k)=>{
    const ridge=k===-1;
    place(t,ridge?0:side,ridge?.46:side<0?.015:.12,ridge?.82:side<0?.05:.27,.94);
  });
  f.strip(n,(t,k)=>place(t,.057*k,.92,1.83,.88));
}

function gate(f,grand){
  // An armillary portal assembles from separate turquoise enamel plates.
  // The X glints on impact. R builds over two volleys, then the blade falls.
  const r=grand?2.18:1.5,cy=grand?2.95:2.18,z=grand?5.55:2.32;
  const hit=grand?.36:.38,end=grand?1.41:1.18;
  const n=grand?24:16;
  for(let i=0;i<n;i++){
    const a=i*tau/n,side=i<n/2?1:-1;
    const beat=[hit-(grand?.35:.205)+.044*cos(a*4)**2,hit+.035*sin(a)**2,end-.038*abs(sin(a))];
    function plate(theta,d,depth,hue,lum,opacity,gear=1){
      const x=sin(theta)*d,y=cos(theta)*d;
      const folded=theta+side*.65;
      f.dot([x,y+cy,z+depth],[.23*d*sin(folded),cy+.23*d*cos(folded),z-1],
        [x*.27,cy+.27*y-.32,z+depth-.88],beat,hue,lum,opacity,0,0,0,1,cy,gear,.09);
    }
    for(let band=0;band<3;band++)f.strip(6,(t,s)=>{
      const w=sin(pi*t),d=band===0?.03+s*(.074+.083*w):band===1?-.105+.026*s:.19+.014*s;
      plate(a+(t-.5)*tau/n*.96,r+d,0,band?.89:.05,band?1.77:s<0?.035:.38,band?.92:.86,band===1?-1.7:1);
    });
    const long=i%4===0;
    f.strip(3,(t,s,j)=>{
      const width=[.082,.13,.045,0][j];
      plate(a+s*width/r,r+.12+t*r*(long?.42:.19),-.23*t,.16+.14*s,s<0?.19:1.17,.92);
    });
    f.strip(2,(t,s)=>plate(a+.061*s*sin(pi*t),r-.39+.46*t,-.04,1,2.1,.93));
    // Needle-thin spokes draw a stellated polygon in the gap.
    if(grand)f.strip(1,(t,s)=>plate(a+t*tau*4/n,r-.19+.011*s,0,.28,1.82,.74,-1.7));
  }
  if(!grand)return;
  // A central two-handed greatsword. The tip accelerates into the third
  // pulse, stays planted, then its outline breaks upwards.
  function blade(x,y,zOffset,tint,k,opacity){
    f.dot([x,y,z+zOffset],[x*.85,6.8+.87*y,z+zOffset],
      [x*.18,y*.67+1,z+.26],[.24,.59,1.32],tint,-k,opacity);
  }
  vane(f,6,(t,s,c,k,o)=>{
    const width=t===1?0:Math.min(.485,1.39*t)*(.87+.19*cos(t*6*pi));
    blade(width*s,.09+3.63*t,abs(s)*.32-.38,c,k,o);
  });
  for(const d of sides){
    for(let j=0;j<3;j++)vane(f,9,(t,s,c,k,o)=>{
      const x=d*(.08+(1.52-j*.26)*t);
      const y=3.34-.12*j+t*t*(.9-.27*j)+.11*sin(pi*t)+.133*s*(1-t);
      blade(x,y,-.43+.31*t,.62+.36*c,k,o);
    });
    f.strip(4,(t,s)=>blade(d*(.13+s*.022)*sin(pi*t),.72+t*2.58,-.46,.98,2.4,.96));
  }
  f.strip(1,(t,s)=>blade(.094*s,3.38+1.07*t,-.29,.79,1.22,.93));
  for(const [y,r] of [[3.38,.42],[4.61,.22]]){
    for(let layer=0;layer<3;layer++)f.strip(2,(t,s)=>{
      const w=r*(1-layer*.31);
      blade(.65*s*sin(t*pi)*w,y+(t*2-1)*w,-.52,.95-.44*layer,[1.6,.042,2.43][layer],.99);
    });
  }
}

function lotus(f,polar){
  gate(f,false);
  // Petals open from the buried point of impact. Those behind the player
  // stay short so that the fighter's torso remains visible.
  for(let i=0;i<14;i++){
    const a=(i+.5)*tau/14,height=(i%2?1.83:2.5)*(.62+.38*cos(a));
    vane(f,9,(t,s,c,k,o)=>{
      const r=.34+2.83*t,w=s*.59*sin(pi*t);
      f.dot(polar(a,r,.08+height*t*t,w),polar(a,.75*r,.09,w*.26),
        polar(a+.54,r*1.12,.41+height*t,w*.15),[.374,.52+.026*(i%2),1.07+.09*cos(a)],c,k,o*.81,0,t*6,.11*t);
    });
  }
}

function spears(f,polar){
  // Obsidian spearheads burst from the outer lip of the fracture.
  for(let i=-4;i<=4;i++){
    const a=i*.38,h=(i%2?4.35:2.91)*(1-.1*abs(i)),r=3.79+.23*cos(i*3);
    const beat=[.25+.013*abs(i),.385+.018*abs(i),1.16-.037*abs(i)];
    function shard(t,w,d,tint,k,o){
      const y=h*t;
      f.dot(polar(a,r+.22*y+d,y,w),polar(a,r+d,-.28+.06*y,w*.51),
        polar(a,r+.53*y+d,-1+y*.31,w*.65),beat,tint,k,o);
    }
    for(const face of sides)f.strip(5,(t,s,j)=>{
      const edge=s===1;
      shard([0,.37,.54,.61,.71,1][j],edge?face*[.22,.31,.13,.54,.48,0][j]:0,
        edge?0:-.34*(1-t),edge?.07:.42,edge?.038:face<0?.18:.52,.98);
    });
    for(let j=-1;j<=1;j++)f.strip(4,(t,s)=>{
      shard(.19+.81*t+.041*abs(j),j*.18*sin(pi*t)+s*.027*(1-t),-.37,1,2.18,.94);
    });
    for(let j=0;j<2;j++)f.strip(27,(t,s)=>{
      const b=t*tau+j*pi,w=.83*sin(pi*t);
      shard(t*.84+s*.018*sin(pi*t),w*cos(b),w*sin(b),.81,1.42,.89);
    });
  }
}

function pearl(f){
  // A pair of solar flares feed the pearl where the dragons meet.
  // Thin curving whiskers and tongues of fire flow behind their cheeks.
  for(const d of sides){
    // The shock lifts two sheets of forked fire into the jaws. A broken,
    // fast core and a broad penumbra trace exactly the same path.
    for(let j=0;j<3;j++)for(let layer=0;layer<2;layer++){
      f.strip(26,(t,s,i)=>{
        const bend=sin(pi*t),w=s*(layer?.031:.18)*bend;
        const x=1.43+(2.12+.93*j)*(1-t)+bend*(.2*sin(17*i+4*j)+.51)+w;
        const y=.14+3.32*t*t+bend*(.26*cos(9*i+j*7)+j*.39)-w;
        const z=4.1+(.18-1.6*j)*(1-t);
        f.dot([d*x,y,z],[d*x*.84,.08+y*.2,z*.77],[d*(x+.34),y+1.84,z+.12],
          [.235+.12*t,.34+.13*t,.54+.17*t],layer?.97:.22,layer?2.15:1.12,
          layer?.91:.62,layer?0:s,i*.57,.16*bend);
      });
    }
    for(let i=0;i<14;i++){
      const u=i/13;
      vane(f,10,(t,s,c,k,o)=>{
        const w=s*.116*sin(pi*t);
        const x=2.22+t*(1.2+.9*sin(u*pi))+.23*sin(t*tau+u*3);
        const y=3.34+.46*cos(pi*u)+t*(1.44-3.78*u)+.3*sin(8*t+u*5)+w;
        const z=3.72-.93*t+.27*cos(u*tau);
        f.dot([d*x,y,z],[d*(1.87+.48*x),.22+.33*y,z*.31],
          [d*(x+1.36),y+1.53,z+1.04],[.307,.467,1.31],c,k,o,0,7*t+u*4,.25*t,2,d,1);
      });
    }
    for(let i=0;i<8;i++)f.strip(24,(t,s)=>{
      const a=t*tau+i*tau/8,w=.13+.24*sin(pi*t);
      const x=d*(1.34-1.22*t),y=3.58+w*cos(a)+s*(i%3?.028:.107),z=4.18+w*sin(a);
      f.dot([x,y,z],[d*2,.85+y*.38,z*.49],[x*.46,2.49+y,z+.26],
        [.334+.074*t,.472+.05*t,1.12],i%2?.97:.23,2.12,.91,s,5*t,.075*sin(pi*t),2,d,1-t);
    });
  }
  const orb=(x,y,z,hue,k,opacity)=>{
    f.dot([x,3.58+y,4.22+z],[x*.1,2.74,4.14],[x*.18,3.18+y*.18,4.3+z],
      [.31,.494,1.38],hue,k,opacity,0,0,0,1,3.58,-2.65,.1);
  };
  for(let i=0;i<12;i++)f.strip(12,(t,s)=>{
    const a=(i+(s+1)*.5)*tau/12,b=t*pi;
    orb(.61*sin(b)*sin(a),.61*cos(b),.61*sin(b)*cos(a),.09+.85*sin(b)**4,.49+.46*sin(a),.98);
  });
  for(let i=0;i<3;i++)f.strip(48,(t,s)=>{
    const a=t*tau,theta=tau*i/3;
    const x=cos(a)*.89,y=.33*sin(a)+.026*s;
    orb(x*cos(theta)-y*sin(theta),x*sin(theta)+y*cos(theta),.74*sin(a),1,2.32,.96);
  });
  for(let i=0;i<12;i++)f.strip(8,(t,s)=>{
    const a=tau*i/12+.71*t,d=.67+t*(.72+.34*(i%2)),w=s*.087*sin(pi*t);
    orb(d*cos(a)-w*sin(a),d*sin(a)+w*cos(a),.5*t,.19+.76*t,1.9,.92);
  });
}

function eclipse(f,ult){
  const hit=ult?.39:.22,end=ult?1.21:.93;
  // An eclipsing pair on the return stroke. Keep the negative space
  // around the reticle open, even when the dash is stopped by a wall.
  for(const side of sides){
    if(!ult&&side<0)continue;
    for(let j=0;j<4;j++)f.strip(44,(t,s)=>{
      const a=(t-.5)*4.3-.42,arch=sin(t*pi);
      const d=2.17+arch*(j===0?s*.26:j===1?-.25+s*.026:j===2?.26+s*.035:.52+s*.014);
      const x=side*d*cos(a),y=.72-d*sin(a),z=.94+.05*arch;
      f.dot([x,y,z],[x*.43,.3+y*.21,.83],[x*1.36,.72+(y-.72)*1.36,z],
        [hit-(ult?.23:.14)+.09*t,hit+.09*t,end-.19-.16*t],side<0?.12:.93,
        j===0?(s<0?.02:.77):j===3?1.92:2.85,j===3?.72:.98,0,0,0,1,.72,side*1.19,.014);
    });
  }
  // Butterfly pairs unfold from opposite sides of each cut. The upper
  // lobes have notched swallowtails and separate jewel-coloured eyes.
  const n=ult?14:6;
  for(let i=0;i<n;i++){
    const d=i%2?-1:1,u=i/(n-1),big=i>=n-2;
    const z=big?.98:u*.94,x=d*(big?1.94:1.48+.71*sin(i*8.7)),y=big?.76:.44+.83*cos(6.9*i);
    const b=big?hit:.065+.143*u,beat=[b-.057,b+.09,end-.083*(i%3)];
    const r=big?(ult?1.09:.85):.23+.24*cos(i*4.18)**2,tilt=d*(.43+.23*cos(i*8));
    function wing(w,v,hue,k,o){
      const xx=r*(w*cos(tilt)-v*sin(tilt)),yy=r*(v*cos(tilt)+w*sin(tilt));
      f.dot([x+xx,y+yy,z-.014*abs(w)],[x*.46,.1+.42*yy,z-.043],
        [x*1.76+.38*xx,y+1.24+yy,z],beat,hue,k,o,0,i+abs(w)*2.6,r*.12*abs(w),
        3,r*w*cos(tilt),r*w*sin(tilt),i*2.7);
    }
    for(const hand of sides){
      for(const l of sides){
        for(let layer=0;layer<2;layer++)f.strip(9,(t,s)=>{
          const shape=sin(pi*t)**.74*(.32+.041*cos(7*pi*t));
          const w=hand*(t*(l>0?.93:.69)+.09*s*shape);
          const v=l*(t*(l>0?.94:.63)+s*shape+(l>0?0:.32*t**9));
          wing(w*(1-layer*.15),v*(1-layer*.15),layer?(l>0?.95:.1):.21,
            layer?s>0?1.72:.19:.029,.98);
        });
        if(big)for(let j=0;j<3;j++)f.strip(6,(t,s)=>{
          const q=t*.73+.09;
          wing(hand*q*(l>0?.91:.66),l*(q*(l>0?.93:.62)+(j-1)*.15*sin(pi*q)+.014*s),.1,1.97,.83);
        });
      }
      for(let j=0;j<2;j++)f.strip(8,(t,s)=>{
        const r=j?.067:.113;
        wing(hand*(.6+r*cos(pi*t)),.62+s*r*sin(pi*t),.97,j?2.6:.06,.98);
      });
      if(big)f.strip(6,(t,s)=>wing(hand*(.23*t*t+s*.012),.1+.36*t,.81,2.7,.91));
    }
    f.strip(2,(t,s)=>wing(.064*s*sin(t*pi),.69*t-.36,.5,3.2,.98));
  }
}

function phoenix(f,ult){
  // X fans open at the bow hand. On R a second pair of wings unfolds at
  // the actual impact point and rises over the three waves of arrows.
  const beat=ult?[.12,.36,1.47]:[.003,.125,.63];
  const scale=ult?1.24:.95,base=ult?2.97:.22;
  function bird(x,y,z,hue,k,o,flex=0,lag=0,wing=0){
    const X=x*scale,Y=base+scale*y,Z=z*scale+(ult?1.84:.14);
    const start=ult?[X*.26,1.24+.42*y,.32+z*.35]:[X*.23,Y*.56,Z-.6];
    const lift=ult?[X*.7,Y+1.53-abs(x)*.27,Z+1.72]:[X*.21,Y*.42+.63,3.36+z];
    f.dot([X,Y,Z],start,lift,[beat[0]+lag,beat[1]+.77*lag,beat[2]],
      hue,k,o,0,4+abs(x)*.93-y*.31,flex*scale*.54,wing?4:0,wing,abs(x)*.33,base);
  }
  for(const d of sides){
    // Long streaming tail feathers curl away from the shot line.
    for(let i=0;i<5;i++){
      const u=i/4;
      vane(f,21,(t,s,c,k,o)=>{
        const bend=sin(t*pi),w=.151*s*bend;
        const x=(1.61+2.22*u)*t+.56*sin(t*tau)+w;
        const y=-(ult?1.94:.87)*t+.52*u-.64*bend+(1.18+u*.6)*t**5+.6*w;
        bird(d*x,y,1.16*bend-.32*t,c,k,o,.44*t,.066*u);
      });
    }
    // Multiple coverts overlap each primary. A dark trailing edge keeps
    // the silhouette against bright scenery even through the bloom pass.
    for(let row=0;row<2;row++){
      const n=row?9:15;
      for(let i=0;i<n;i++){
        const u=i/(n-1),L=(row?.62:1)*(1-.39*u);
        vane(f,11,(t,s,c,k,o)=>{
          const bend=sin(t*pi),w=(row?.125:.186)*s*bend;
          const x=.23+L*(3.62*t+.61*bend)+w*(u-.67);
          const y=(row?.27:.03)-.57*u+L*((2.01-3.69*u)*t-.27*bend)+w;
          const z=-.31*t*t+.58*bend+.43*u-row*.23+abs(w)*.63;
          bird(d*x,y,z,c+.11*row,k,o,abs(x)*.183,.036*u+.024*t,d);
        });
      }
    }
  }
  if(!ult)return;
  // Raised breast, S-neck and curved hooked beak in profile.
  const neck=[[0,-.76,.07],[0,-.17,.38],[.06,.17,.32],[.16,.42,.19],
    [.05,.73,.15],[-.17,.92,.24],[-.29,1.09,.2],[-.31,1.19,.01]];
  for(let j=0;j<12;j++)f.strip(7,(t,s,i)=>{
    const [x,y,w]=neck[i],a=(j+(s+1)*.5)*tau/12;
    bird(x+w*sin(a),y,w*cos(a)-.23,.33+.29*sin(a),.54+.42*cos(a)+.07*(j%2),.99);
  });
  f.strip(5,(t,s)=>bird(-.31-.41*t,1.02-.21*t*t+.097*s*(1-t),-.36,.91,1.12+.52*s,1));
  for(let j=0;j<3;j++)vane(f,9,(t,s,c,k,o)=>{
    bird(-.24+(.76+j*.26)*t,1.08+.42*sin(2.18*t)+.17*t*j+.063*s*sin(pi*t),-.16,c,k,o,.15*t);
  });
  for(let j=0;j<2;j++)f.strip(6,(t,s)=>{
    bird(-.4+.28*t,.98+.105*t+(j?.03:.081)*s*sin(pi*t),-.49,.84,j?3.46:.013,1);
  });
}

export function crestForms(polar){
  return {
    garden:f=>lotus(f,polar), mandate:f=>gate(f,true),
    fault:f=>spears(f,polar), dragons:pearl,
    crossing:f=>eclipse(f,false), lunar:f=>eclipse(f,true),
    pinions:f=>phoenix(f,false), rainfall:f=>phoenix(f,true)
  };
}
