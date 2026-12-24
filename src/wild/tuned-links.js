/** The second X has one silhouette per weapon. All the strands in one
 * release, including up to five segments of chain lightning, share a draw. */
import * as T from 'three';
import {edgeTint} from './contact.js';

const {PI,sin,cos}=Math;
const key=hero=>'wild-tuned-'+hero;
const cache=new Map();
const specs={
  jianchen:[0,.46,0xd3ffff],
  lingxiao:[1,.39,0xffeb85],
  yueying:[2,.49,0xffb5ec],
  zhuguang:[3,.31,0xffdf62],
  zhenyue:[4,.58,0xffdb56],
  leisun:[5,.47,0x90faff]
};
const polar=(a,r,y)=>[sin(a)*r,y,cos(a)*r];
const build={
  jianchen(strip){
    // Six swept blades interlock at the actual outside edge of the cut.
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      for(const s of [-1,1])strip(22,(t,k,w)=>{
        const r=4.36-(.21+.09*s)*(1-t)-(.19+k*.17)*w;
        return [...polar(a+t*1.27,r,.93+s*(.13+w*.18)+k*.061*w),.26*t,s<0?.07:.92];
      });
      strip(4,(t,k,w)=>[...polar(a+.11*k*w,3.18+1.18*t,.86+.33*t),.13+.11*t,.77]);
    }
  },
  lingxiao(strip){
    // Braided flutes and barbs converge on the long spear point.
    for(const side of [-1,1]){
      strip(30,(t,k,w)=>{
        const a=side*PI*.5+9*t;
        const r=(.75+k*.14)*w;
        return [r*cos(a),1+r*sin(a)*.72,.28+t*5.92,.28*t,.14];
      });
      strip(10,(t,k,w)=>[side*(.46*(1-t)+.18*w),1+.17*w*k,4.41+t*1.79,.21+.11*t,.89]);
      strip(12,(t,k,w)=>[.14*k*w,1+side*.16*w,.12+t*6.08,.25*t,.83]);
    }
  },
  yueying(strip){
    // Two cloaks fold together along the resolved retreat, following its
    // elevation change. Their edges remain split around the silhouette.
    for(const s of [-1,1])for(let j=0;j<3;j++)strip(28,(t,k,w)=>{
      const a=(j-.7)*.59+4.3*t;
      const x=s*(.31+(.83+.21*j+.139*k)*w);
      const y=.92+sin(a)*w*(.81+.21*k)+s*.28;
      return [x,y,t,t*.31+.04*j,j===1?.82:.15];
    });
  },
  zhuguang(strip){
    // Five quills open on the five fired lanes. The real projectiles
    // and their own trails take over immediately beyond the bow.
    for(let i=-2;i<=2;i++)for(const s of [-1,1])strip(15,(t,k,w)=>{
      const a=i*.19,r=.21+t*3.57;
      const spread=s*(.037*k+.094)*w;
      return [sin(a)*r+cos(a)*spread,s*w*(.24+.085*k),cos(a)*r-sin(a)*spread,
        t*.21,s<0?.15:.96];
    });
  },
  zhenyue(strip){
    // Pairs of fractured plates forced upwards along an octagonal rim.
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      for(let j=0;j<3;j++)strip(5,(t,k,w)=>{
        const d=a+(j+t-.98)*.247,r=4.58+.34*sin(j*7.4+i*3.4)+k*.13*w;
        return [...polar(d,r,.16+(.56+.33*k)*w*(j===1?1.46:.72)),
          .19+.046*j,j===1?.94:.23];
      });
      strip(12,(t,k,w)=>[...polar(a+.13*sin(t*43+i)*w,.62+4.38*t,
        .12+w*(.14*k+.16)),.24*t,.56]);
    }
  },
  leisun(strip){
    // z encodes a fraction along the actual segment. The last two loops
    // collapse to a small diamond at that endpoint as the current passes.
    for(let i=0;i<5;i++)for(const s of [-1,1]){
      strip(18,(t,k,w,j)=>{
        const a=.28*sin(i*5+j*2.37)+.11*cos(j*5.2);
        return [(a+s*.16+.077*k)*w,(s*.17+sin(j*3.92)*.17+k*.067)*w,
          t,.063*i+.13*t,s<0?.14:.94,i];
      });
      strip(8,(t,k,w)=>[s*(.59+.085*k)*(1-Math.abs(2*t-1)),1.67*t-.835,1,
        .063*i+.133,.89,i]);
    }
  }
};
function shape(hero){
  if(cache.has(hero))return cache.get(hero);
  const pos=[],ink=[],idx=[];
  build[hero]((n,point)=>{
    for(let j=0;j<=n;j++){
      const t=j/n,base=pos.length/3;
      for(let k=-1;k<=1;k++){
        const [x,y,z,delay,light,branch=0]=point(t,k,sin(PI*t),j);
        pos.push(x,y,z);ink.push(delay,k,light,branch);
      }
      if(j)idx.push(base-3,base-2,base,base-2,base+1,base,
        base-2,base-1,base+1,base-1,base+2,base+1);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('foil',new T.Float32BufferAttribute(ink,4));
  g.setIndex(idx);cache.set(hero,g);
  return g;
}
function enamel(hero){
  const [style,,trim]=specs[hero];
  return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{style:{value:style},trim:{value:new T.Color(trim)},tint:{value:new T.Color()},
      age:{value:0},gain:{value:0},count:{value:0},span:{value:new T.Vector2()},
      way:{value:Array.from({length:6},()=>new T.Vector3())}},
    vertexShader:/*glsl*/`
      attribute vec4 foil;
      uniform float age,gain,style,count;
      uniform vec2 span;
      uniform vec3 tint,trim,way[6];
      varying vec4 ink;
      varying float edge;
      void main(){
        float t=clamp((age-foil.x)/(1.-foil.x),0.,1.);
        float rise=smoothstep(.0,.24,t);
        float fall=smoothstep(.29,1.,t);
        vec3 p=position;
        float show=1.;
        if(style<.5){
          p.xz*=.74+.26*rise;
          p.y+=.31*fall;
        }else if(style<1.5){
          p.xy=vec2(0.,1.)+(p.xy-vec2(0.,1.))*(1.-.79*fall);
        }else if(style<2.5){
          p.x*=.61+.39*rise;
          p.y+=span.y*p.z+fall*.74;
          p.z*=span.x;
        }else if(style<3.5){
          p.y+=length(p.xz)*span.y;
          p.xz*=span.x;
        }else if(style<4.5){
          p.y*=.14+.86*rise*(1.-fall);
          p.xz*=.86+.14*rise;
        }else{
          int i=int(foil.w+.5);
          vec3 a=way[i],b=way[i+1];
          vec2 axis=b.xz-a.xz;
          vec2 side=vec2(axis.y,-axis.x)/max(.01,length(axis));
          p=mix(a,b,p.z)+vec3(side.x*p.x,p.y,side.y*p.x)*(.63+.37*rise-.39*fall);
          show=step(foil.w+.5,count);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float a=gain*show*smoothstep(.8,2.51,-view.z)*smoothstep(0.,.075,t)*(1.-fall);
        vec3 color=mix(tint,trim,foil.z)*(.92+.59*(1.-smoothstep(.04,.33,t)));
        ink=vec4(color,a);edge=foil.y;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:/*glsl*/`
      varying vec4 ink;
      varying float edge;
      void main(){
        float core=1.-smoothstep(.06,.46,abs(edge));
        float rim=1.-smoothstep(.04,.22,abs(edge-.72));
        gl_FragColor=vec4(ink.rgb*(.63+.62*core+.41*rim),ink.a*(.32+.61*core+.39*rim));
      }`});
}

export function prepareTuned(fx){
  for(const hero in specs)if(!fx.pool[key(hero)]?.length)
    fx.mesh(key(hero),shape(hero),()=>enamel(hero),.01,(_,m)=>{m.position.y=-80});
}
export function tunedRelease(fx,e,local){
  const {u,start,points,yaw}=e,hero=u.hero;
  if(!specs[hero]||hero==='leisun'&&!points?.length)return;
  const {m}=fx.mesh(key(hero),shape(hero),()=>enamel(hero),specs[hero][1],
    (t,m)=>{m.material.uniforms.age.value=t},{order:7});
  const v=m.material.uniforms;
  v.tint.value.set(local?edgeTint[hero]:'#ff6743');
  v.gain.value=(local?1:.61)*(fx.flash===false?.41:1)*(.54+.46*(fx.crowd??1));
  m.position.set(u.x,u.y,u.z);
  m.rotation.y=yaw;
  if(hero==='yueying'){
    const dx=u.x-start.x,dz=u.z-start.z;
    m.position.set(start.x,start.y,start.z);
    m.rotation.y=Math.atan2(dx,dz);
    v.span.value.set(Math.hypot(dx,dz),u.y-start.y);
  }else if(hero==='zhuguang'){
    const angle=e.pitch??u.pitch??0;
    m.position.y+=1.24;
    v.span.value.set(cos(angle),sin(angle));
  }else if(hero==='leisun'){
    m.rotation.y=0;
    const way=v.way.value;
    way[0].set(0,1.11,0);
    v.count.value=Math.min(5,points.length);
    for(let i=1;i<way.length;i++){
      const p=points[i-1];
      if(p)way[i].set(p.x-u.x,p.y-u.y+1.04,p.z-u.z);
      else way[i].copy(way[i-1]);
    }
  }
}
