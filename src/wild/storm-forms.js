/** Hammer and crossbow casts. All mesh times are seconds. The charge
 * appears when the cast begins, while a bastion or lightning cage is
 * instantiated only for a pulse confirmed by the arena. */
const {sin,cos,PI:pi}=Math,turn=2*pi;

// Angle, count and position are shared with the marks under each pillar
// and each arc. They stay in the space of the cast, not the moving hero.
export function volleyPattern(hero,wave){
  if(hero==='zhenyue')return {count:8,yaw:wave*pi/8,radius:wave?5.52:3.73};
  return {count:6,yaw:wave*turn/18,radius:[3.19,4.28,5.68][wave]??5.68};
}

export function stormForms(polar){
  // Two fluted iron faces, a bevel on each collar and an octagonal core.
  // The ghost head clears the centre of the landing circle as it breaks.
  function hammer(f){
    const rows=[[0,.63],[.33,.63],[.41,.76],[.49,.73],[.54,.57],[1,.57],
      [1.09,.78],[1.28,.78],[1.34,.65],[1.37,.29],[1.42,.27],[1.44,0]];
    const point=(x,y,z,mix,value,alpha=.86)=>{
      const p=[x,.86+y,z+.54];
      f.dot(p,[x*.66,5.92+y,z-1.75],[x*1.27,.25+y*.23,z+1.1],
        [.088,.39,.613],mix,-value,alpha);
    };
    for(const sign of [-1,1]){
      for(let i=0;i<12;i++)f.strip(rows.length-1,(_,s,j)=>{
        const [w,r]=rows[j],a=(i+(s+1)*.5)*turn/12;
        const edge=j===2||j===3||j===6||j===8||j===10;
        point(sign*w,r*cos(a),r*sin(a),edge?.97:j<5?.64:.12,edge?1.87:i%2?.62:.19);
      });
      for(let i=0;i<6;i++)f.strip(6,(t,s)=>{
        const a=i*turn/6+pi/12+s*.093*sin(t*pi);
        point(sign*(.54+.48*t),.594*cos(a),.594*sin(a),.8,2.56);
      });
    }
    for(let i=0;i<8;i++)f.strip(7,(t,s,j)=>{
      const r=[.19,.22,.14,.11,.16,.24,.09,0][j],a=(i+(s+1)*.5)*turn/8;
      point(r*sin(a),2.24*t,r*cos(a)-.83*t,j===3?.11:.74,i%2?1.55:.29);
    });
    // Pointed converging fall lines. The beaded top is distinct from
    // the low open seam left by the hammer on the ground.
    for(let j=0;j<12;j++)f.strip(9,(t,s)=>{
      const a=j*turn/12+.32*t,w=s*(.02+.055*sin(t*pi));
      const h=1.14+t*(2+.8*cos(a*3));
      f.dot(polar(a,1.4+.48*t,h,w),polar(a,2.2,6.1+t,w),
        polar(a,1.74+.57*t,.15,w*.28),[.18+.036*t,.39,.58],.92,-2.12,.82);
    });
  }

  // Stone guard plates with split gold caps and inset triangular seals.
  // The walls open away from the landing instead of filling the centre.
  function bastion(f){
    const n=volleyPattern('zhenyue',0).count;
    for(let i=0;i<n;i++){
      const a=i*turn/n,sway=.6+.4*cos(a),h=1.04+1.45*sway;
      const beat=[0,.122+.032*(i%2),.64+.051*cos(i*5.67)];
      const point=(x,y,z,c,k)=>{
        f.dot(polar(a,1+z,y,x),polar(a,.88+z,-.19+.11*y,.62*x),
          polar(a,1.02+z+.125*y,-.29+.23*y,x),beat,c,k,.9);
      };
      // Radius is supplied as the horizontal scale of the draw, so the
      // same geometry paints both the inner and outer wave.
      const levels=[[0,.16,.084],[.14,.16,.074],[.21,.145,.077],[.61,.134,.063],
        [.67,.163,.085],[.72,.159,.088],[.75,.096,.071],[.88,.084,.057],[1,0,.008]];
      for(let j=0;j<8;j++)f.strip(levels.length-1,(_,s,q)=>{
        const b=(j+(s+1)*.5)*pi/4;
        const [y,w,d]=levels[q],trim=[1,4,5,7].includes(q);
        point(w*sin(b),y*h,d*cos(b)+.061*y,trim?.9:.09,trim?1.62:j%2?.35:.14);
      });
      for(const sign of [-1,1])for(let j=0;j<2;j++)f.strip(6,(t,s)=>{
        point(sign*(.12*t+.004*s),h*(.19+.11*j+.31*t),-.07+.055*t,.94,2.18);
      });
      for(let band=0;band<2;band++)f.strip(16,(t,s)=>{
        const b=a+(t-.5)*turn/n, r=1+band*.057+s*.015*sin(pi*t);
        const y=.14+.27*band+.2*sin(pi*t);
        f.dot(polar(b,r,y),polar(b,r*.33,.09),polar(b,r*1.11,.22+1.4*t),
          [0,.09,.49+.05*band],band?.085:.81,band?1.9:2.31,.83);
      });
    }
  }

  // Paired hand guards open while a pulsed conductor grows along local
  // +Z. Only the depth of the rail stretches to the actual wall stop.
  function rail(f){
    for(const sign of [-1,1]){
      for(let j=0;j<5;j++)f.strip(10,(t,s)=>{
        const a=(j-2)*.46,q=sin(pi*t)*s;
        const w=.4+t*(1.9-.17*Math.abs(j));
        const x=sign*(w*cos(a)-q*.104*sin(a)),y=w*sin(a)+q*.118*cos(a);
        f.dot([x,y,.017+.026*t],[x*.27,y*.11,.023],[x*.23,y*.21,.064],
          [.02+.047*t,.159,.327],j%2?.07:.69,s<0?.59:2.73,.88);
      });
      for(let layer=0;layer<2;layer++)f.strip(48,(t,s,i)=>{
        const peak=sin(pi*t);
        const a=13.9*t+sign*.33;
        const r=.12+peak*(.45+.11*sin(85.1*i))+.05*sin(13.27*i);
        const x=sign*r*cos(a),y=sign*r*sin(a);
        const w=s*(layer?.029:.173);
        f.dot([x+w,y+.45*w,t],[x*.38,y*.26,t],[x*1.44+w,y*1.42,t],
          [.149+.113*t,.202+.108*t,.419+.114*t],layer?.94:.14,2.72,.91,layer?0:s);
      });
    }
    // Concentric accelerator bars crossing the core. The lightning edge
    // has an opaque ribbon so it remains legible down the firing axis.
    for(let j=0;j<5;j++)for(let side=0;side<3;side++)f.strip(16,(t,s)=>{
      const depth=(j+.5)/5,hit=.19+.109*depth;
      const a=(side+.9*t)*turn/3+j*.43,r=.49+.17*sin(pi*t)+s*.036;
      f.dot([r*cos(a),r*sin(a),depth],[.23*cos(a),.23*sin(a),depth],
        [1.13*cos(a+.4),1.13*sin(a+.4),depth+.038],
        [hit-.046,hit,hit+.148],t,.98+1.65*t,.79);
    });
    for(let j=0;j<2;j++)f.strip(24,(t,s)=>{
      const p=s*.076;
      f.dot([j?p:0,j?0:p,t],[0,0,t],[0,0,t],[.18+t*.097,.21+t*.1,.47],.94,3.15,.94);
    });
  }

  // Six inward lightning forks, a braided outer wire and a lattice of
  // ground current converging on each conductive mark. One draw per wave.
  function tempest(f){
    const n=volleyPattern('leisun',0).count;
    for(let i=0;i<n;i++){
      const a=i*turn/n;
      for(let layer=0;layer<2;layer++){
        f.strip(18,(t,s,j)=>{
          const jag=.094*sin(11.39*j+6.23*i)*sin(pi*t);
          const w=s*(layer?.006:.038)*(1-.48*t);
          const z=1-.75*t*t+.059*sin(18.6*j+i)*sin(pi*t);
          const h=.12+t*(5.77+1.35*sin(5*i));
          f.dot(polar(a,z,h,jag+w),polar(a,z*.88,h,jag),polar(a,z+.19,h*1.18,jag+w),
            [0,.036+.022*t,.217+.017*i],layer?.98:.17,2.77,layer?.96:.68,layer?0:s);
        });
        f.strip(23,(t,s,j)=>{
          const b=a+t*turn/n;
          const r=1+.049*sin(16.7*j+i)+s*(layer?.008:.048);
          const h=.19+.24*sin(pi*t)+.12*sin(18.48*j+i);
          f.dot(polar(b,r,h),polar(b,r*.85,h),polar(b,r+.14,h+.79),
            [.022,.093,.346],layer?.88:.17,2.2,.94,layer?0:s);
        });
      }
      for(let j=0;j<3;j++)f.strip(12,(t,s,k)=>{
        const r=.11+.89*t,w=(.112*sin(k*14.43+i)+.4*(j-1))*sin(t*pi)+.008*s;
        f.dot(polar(a,r,.15+.19*sin(k*7.5+i)**2,w),polar(a,r,.07,w*.19),polar(a,r,.49,w),
          [.012,.071+.051*t,.32+.046*j],j===1?.93:.32,2,.88);
      });
    }
  }
  return {hammer,bastion,rail,tempest};
}
