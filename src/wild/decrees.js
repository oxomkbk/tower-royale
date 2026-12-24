/** Each ultimate is a single indexed draw. Position, source and release
 * coordinates stay in casting space. The vertex shader drives all three
 * poses from absolute dates in seconds, including the secondary strikes. */
import {meteor} from './skill-reliefs.js';
const {PI:pi,cos,sin}=Math, tau=2*pi;

export function decreeForms(sword,polar){
  function circle(f,r,time,end,n=16){
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      f.strip(12,(t,s)=>{
        const angle=a+t*tau/n, w=sin(pi*t), width=.026+.081*w*w;
        const p=polar(angle,r+s*width,.14+.038*w);
        f.dot(p,polar(angle,r*.63,.16),polar(angle,r+.12,.18+1.04*w),
          [time-.107,time,end],.46+.4*w,1.85,.82);
      });
      f.strip(2,(t,s)=>{
        const angle=a+tau/n*.5;
        const p=polar(angle,r-.59*t,.15,s*.12*sin(pi*t));
        f.dot(p,polar(angle,r*.5,.14),polar(angle,r,.29+t*.95),
          [time-.12,time,end],1,2.24,.9);
      });
    }
  }

  function mandate(f){
    // The outer points frame the duellists. The inner, lower blades sink
    // before the tall ones arrive, leaving a gap through the middle.
    for(const [wave,n,r,hit] of [[0,8,2.93,.14],[1,12,4.53,.36],[2,16,5.87,.59]]){
      circle(f,r+.22,hit,hit+.52,n);
      for(let i=0;i<n;i++){
        const a=(i+.5)*tau/n;
        const front=.71+.29*cos(a);
        const h=front*(1.62+1.18*wave+(i%2?.48:0));
        sword(f,a,r,h,.092+.039*wave,.12,hit-.135,hit,hit+.39+wave*.09,true);
        for(const side of [-1,1])f.strip(12,(t,s)=>{
          const b=a+side*.27*t, w=.037*s*sin(t*pi);
          f.dot(polar(b,r+.11*t,.08+h*t*t,w),polar(a,r,.13,w),
            polar(b,r+.32,h*t+.49,w),[hit-.018,hit+.121+.068*t,hit+.37+.16*t],
            side<0?.16:.94,2.21,.79);
        });
      }
    }
  }

  function dragons(f){
    circle(f,6.74,.34,.92,24);
    for(const sign of [-1,1]){
      // A tapering spine in a rising spiral. A pair of swept ridges on
      // each side of the belly reads as scales even without a texture.
      function spine(t,side,height,tone,k){
        const angle=2.96-2.41*t;
        const r=4.36+.26*sin(5*pi*t)+side;
        const y=.17+t*t*3.1+.3*sin(t*tau)+height;
        f.dot([sign*sin(angle)*r,y,cos(angle)*r],
          [sign*sin(angle+.78)*r*.58,.07+.11*y,cos(angle+.78)*r*.58],
          [sign*sin(angle+.22)*r*1.07,y+1.48,cos(angle+.22)*r+1.49],
          [.216+.103*t,.355+.112*t,.79+.52*t],tone,k,.87,0,0,0,2,sign,t);
      }
      const radius=t=>(.12+.25*sin(2.4*t)+.12*t)*(.91+.09*cos(54*pi*t));
      for(let j=0;j<10;j++){
        f.strip(88,(t,s)=>{
          const a=(j+(s+1)*.5)*tau/10, r=radius(t);
          const facet=.69+.31*cos(54*pi*t+j*pi);
          spine(t,sin(a)*r,cos(a)*r,.23+.21*cos(a),(j%2?.26:.82)*facet);
        });
      }
      // Scalloped scales along both flanks, with an open silhouette
      // around the jaw. The lit rims stop short of the belly.
      for(const side of [-1,1])for(let j=0;j<17;j++){
        const base=.18+j*.046;
        f.strip(8,(q,s)=>{
          const t=base+.024*sin(q*pi)+.0027*s;
          const angle=.39+q*2.12,r=radius(t)+.017;
          spine(t,side*r*sin(angle),r*cos(angle),.95,1.26);
        });
      }
      for(let j=0;j<20;j++){
        const b=.07+j*.046;
        f.strip(7,(q,s)=>{
          const t=b+.026*s-.079*q;
          spine(t,.044*s,radius(t)*(.74+q*1.42),.34+.56*q,.34+q*1.43);
        });
      }
      for(const side of [-1,1])f.strip(64,(t,s)=>{
        const a=t*5.1*pi+s*.041;
        spine(t,side*.57*sin(a),.58*cos(a),.97,1.92);
      });
      // Head axes face inwards. The jaw, brows, whiskers and branching
      // antlers share the final trajectory, with independent silhouettes.
      function head(x,y,z,hue,k){
        const X=sign*(2.28-.85*x+.52*z),Y=3.27+y+.18*x,Z=3.72+.52*x+.85*z;
        f.dot([X,Y,Z],[sign*2.92+.43*X-1.05*sign,.14+.29*Y,.45*Z-.62],
          [X+1.36*sign,Y+1.53,Z+1.04],[.319,.467,1.31],hue,k,.93,0,0,0,2,sign,1);
      }
      const jaw=[[-.25,0,.39],[.09,.14,.58],[.46,.12,.55],[.69,.04,.35],[1.07,.09,.35],[1.21,.11,.16]];
      for(let n=0;n<10;n++)f.strip(5,(_,s,j)=>{
        const [x,y,w]=jaw[j],a=(n+(s+1)*.5)*tau/10;
        head(x,y+cos(a)*w,sin(a)*w,.25+.22*cos(a),n%2?.56:.97);
      });
      for(const s of [-1,1]){
        f.strip(2,(t,k)=>head(.28+t*.32,.24-.1*t+k*.075*sin(pi*t),s*(.58-.15*t),1,3.2));
        f.strip(4,(t,k)=>head(.61+t*.59,-.018-.065*sin(pi*t)+k*.029,s*(.43-.14*t),.07,.13));
        for(const i of [0,1])f.strip(1,(t,k)=>head(.77+i*.23+k*.064*(1-t),-.046-.164*t,s*.386,.98,1.64));
        f.strip(5,(t,k)=>head(.1+.57*t,.51-.31*t+k*.08,s*(.44+.14*sin(pi*t)),.28,.19));
        for(let branch=0;branch<2;branch++)f.strip(9,(t,k)=>{
          const x=branch?.09-.48*t:.18-1.09*t;
          head(x,.44+(branch?.94:.71)*t+.09*sin(t*pi),s*(.29+.44*t)+k*.103*(1-t),.94,1.88);
        });
        f.strip(27,(t,k)=>{
          head(1.02-2.86*t,.08-.67*sin(t*pi*1.43)+k*.033*(1-t),s*(.27+.65*sin(t*pi)+.43*t),1,2.67);
        });
      }
    }
  }

  // Longitudinal coordinates are normalised, so the mirrored cuts stop
  // at the real wall even on a short dash. A second edge travels back.
  function lunar(f){
    for(const hand of [-1,1]){
      const second=hand>0, hit=second?.39:.19;
      for(let i=0;i<3;i++)f.strip(64,(t,k)=>{
        const a=t*pi, r=2.09+.15*i, w=k*(i?.036:.32)*sin(a);
        const x=hand*(r*sin(a*1.47-.64)+w);
        const y=.64+1.19*cos(a*1.68+.52)-w+.21*i;
        const z=second?1-t:t;
        f.dot([x,y,z],[x*.13,y*.36,z],[x*1.58,y*.94+.11,z],
          [hit-.18+.126*t,hit-.08+.093*t,hit+.24+.14*t],second?.92:.05,
          i?2.19:1.52,.87,i?0:k);
      });
      for(let j=0;j<6;j++){
        const z=(j+.46)/6, offset=(second?1-z:z)*.084;
        const beat=[hit-.115+offset,hit-.04+offset,hit+.35+offset];
        for(let i=0;i<3;i++)f.strip(22,(t,s)=>{
          const w=sin(t*pi),a=(t-.5)*3.11;
          const x=hand*(2.53*sin(a)-.71*s*w*(i?.042:.34));
          const y=.24+1.53*sin(a)+s*w*(i?.043:.31)+.16*i;
          const q=z+.074*cos(a);
          f.dot([x,y,q],[x*.22,0,z],[x*1.31,y*1.42+.33,q],beat,
            second?.94:.04,i?1.93:1.29,i?.49:.41,i?0:s);
        });
      }
      for(let j=0;j<33;j++){
        const z=(j+.5)/33, x=hand*(1.66+.51*cos(27*j)), y=.36+sin(j*2.4);
        f.strip(2,(t,s)=>{
          const a=t-.5,w=s*.087*sin(t*pi);
          f.dot([x+.19*a+w,y+.49*a-w,z-.027*a],[x*.6,0,z],[x*1.73-w,y*1.7+.77,z],
            [hit-.079,hit+.05,hit+.38+.15*sin(j*5)],.5+.43*s,s<0?1.43:2.48,.78);
        });
      }
    }
  }

  function rainfall(f){
    // Falling cores are tipped towards the caster. Streamers peel away on
    // impact to show the boundary and avoid a white wall at the target.
    for(let wave=0;wave<3;wave++){
      const time=.32+.24*wave,n=6+wave*2;
      circle(f,4.84,time,time+.39,n*2);
      for(let i=0;i<n;i++){
          const {angle:a,radius:r}=meteor(wave,i),hit=time+.018*sin(i*3.4);
        const x=r*sin(a),z=r*cos(a),size=(r<1?1.86:.88+.21*sin(a));
        const drop=10.5+3.19*cos(i*3.4);
        for(let j=0;j<4;j++)f.strip(15,(t,s)=>{
          const h=t*size*4.8, theta=j*pi*.5+4.3*t;
          const w=size*((1-t)*.086+.23*sin(t*pi))*(j?.48:1.23);
          const dx=.32*h+cos(theta)*w, dz=.28*h+sin(theta)*w;
          const p=x+dx+w*s;
          f.dot([p,.22+h,z+dz],[p+drop*.32,drop+h,z+dz+drop*.28],
            [x+sin(a)*h,.13+.33*t,z+cos(a)*h],[hit-.254,hit,hit+.146],
            .96-.76*t,j?-1.89:-2.92,.93,s);
        });
        for(let j=0;j<6;j++)f.strip(9,(t,s)=>{
          const b=j*tau/6,w=sin(pi*t)*s*.104;
          const dx=t*cos(b)+w,dz=t*sin(b)+w,h=sin(1.54*t)*(.89+size*.92+.44*sin(8*j));
          f.dot([x+dx,h,z+dz],[x,.14,z],[x+2*dx,h*.53,z+2*dz],
            [hit-.014,hit+.11,hit+.41],.9-.74*t,2.54,.93,s);
        });
      }
    }
  }

  function pulse(f){
    // A counter-rotating armature overhead charges the six discharge
    // sites. Actual strikes are separate meshes driven by resolved pulses.
    circle(f,6.16,.18,.78,12);
    for(let j=0;j<12;j++)for(let layer=0;layer<2;layer++){
      const a=j*tau/12,sign=layer?1:-1;
      f.strip(13,(t,s)=>{
        const b=a+.433*t,r=1.49+layer*.59+s*.061*sin(t*pi);
        const h=3.52+.22*sin(b*6)+.21*layer;
        f.dot(polar(b,r,h),polar(b,.35,1.72),polar(b,r*1.38,h+1.89),
          [.007,.14,.917],layer?.87:.16,2.15,.88,0,a,.082,5,sign*2.21);
      });
      f.strip(3,(t,s)=>{
        const r=1.92+.67*t,w=s*.136*sin(pi*t),h=3.42+.5*t;
        f.dot(polar(a,r,h,w),polar(a,.58,1.61),polar(a+.26*sign,r*1.51,h+.82,w),
          [.032,.176,.89],layer?.07:.95,1.46,.77,0,a,.129,5,sign*2.21);
      });
    }
  }
  return {mandate,dragons,lunar,rainfall,pulse};
}
