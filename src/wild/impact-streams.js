/** World-space follow-through for the local weapon. Confirmed contacts
 * only. One instanced draw across the last cut and up to three targets
 * of a finishing volley. The old cuts can finish while a new one starts. */
import * as T from 'three';

const key='wild-impulse';
const styles={
  jianchen:[0,0x0083ce,0x8dffec],
  yueying: [1,0x6b25cb,0xff73ca],
  lingxiao:[2,0xe62c0c,0xffdb51],
  zhuguang:[3,0xf21021,0xffac24],
  zhenyue: [4,0x963307,0xffb92e],
  leisun:  [5,0x3723f4,0x64ffff]
};
const slots=4, batches=new WeakMap();
let sheet;
function surface(){
  if(sheet)return sheet;
  const xyz=[],faces=[];
  // Broad folded ribbons in front, then shorter ballistic splinters.
  // The last two rows form a bright, narrow bevel on a darker surface.
  for(let strip=0;strip<30;strip++){
    const segments=strip<8?20:4;
    for(let i=0;i<=segments;i++){
      const n=xyz.length/3;
      for(const side of [-1,-.27,.64,1])xyz.push(i/segments,side,strip);
      if(i)for(let j=n;j<n+3;j++)faces.push(j-4,j,j+1,j-4,j+1,j-3);
    }
  }
  sheet=new T.InstancedBufferGeometry();
  sheet.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  sheet.setIndex(faces);
  sheet.instanceCount=slots;
  return sheet;
}
const vectors=()=>({value:Array.from({length:slots},()=>new T.Vector4())});
const colors=()=>({value:Array.from({length:slots},()=>new T.Color())});
function paint(){
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0},root:vectors(),span:vectors(),style:vectors(),body:colors(),rim:colors(),
      budget:{value:new T.Vector4()}},
    vertexShader:/* glsl */`
      uniform vec4 root[4],span[4],style[4];
      uniform vec4 budget;
      uniform vec3 body[4],rim[4];
      uniform float clock;
      varying vec4 pigment;
      mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      float noise1d(float n){return fract(sin(n*35.61+5.72)*2345.12);}
      void main(){
        int id=gl_InstanceID;
        vec4 start=root[id], timed=span[id], paint=style[id];
        float age=(clock-timed.x)/max(timed.y,.01);
        float t=position.x,s=position.y,i=position.z;
        float form=paint.x,mode=paint.y,roll=paint.z;
        bool finisher=mode>3.5;
        bool chip=i>=8.;
        float side=mod(i,2.)*2.-1.;
        float pair=floor(i*.5);
        float q=noise1d(i+timed.w),v=noise1d(i+71.+timed.w);
        bool melee=mode<=2.;
        // The short contact flash is already visible. Let the heavier
        // material break loose after the blade has actually pushed in.
        float bite=melee?(form==4.?.094:mode==2.?.034:.061):.0;
        float delay=(chip?.06+.19*q:pair*.034)+bite;
        if(age<delay||age>=1.||paint.w<=.0||i>=budget[id]){
          gl_Position=vec4(2.,2.,2.,1.);pigment=vec4(0.);return;
        }
        float k=(age-delay)/(1.-delay);
        float travel=1.-pow(1.-k,4.);
        float width=sin(t*3.141593);
        float bevel=1.-abs(s);
        float op,light;
        vec3 p;
        if(chip){
          // Earlier chips fly along the cutting plane. Later fragments
          // tumble, darken and fall back under gravity.
          float az=6.28318*v,reach=(.65+2.7*q)*travel;
          float radius=(.035+.088*v)*(form==4.?1.46:1.);
          float lead=1.-k*.74;
          float lengthScale=lead*(.17+.56*v);
          float pitch=az+k*(6.+3.*q);
          vec3 shard=vec3((t-.5)*lengthScale,s*radius*width,bevel*radius*width);
          shard.yz=spin(pitch)*shard.yz;
          shard.xy=spin(.6*pitch)*shard.xy;
          if(finisher||mode>2.5){
            p=vec3(cos(az)*reach,k*(3.7+4.6*v),sin(az)*reach);
            p.z+=.51*travel;
          }else{
            p=vec3(side*reach,(v-.5)*1.6*travel,(.18+q)*travel);
            p.xy=spin(roll)*p.xy;
            p.y+=1.16*k;
            if(form==4.)p.y-=.84*travel;
            if(mode==1.)p.y+=1.68*travel;
          }
          p.y-=k*k*(finisher?8.4:3.73);
          if(form==3.)p.y+=k*k*2.32;
          p+=shard;
          op=(.54+.43*q)*(1.-smoothstep(.43,.98,k));
          light=.18+.73*t+.38*v;
        }else{
          // Draw the leading edge early, then let the tail catch up.
          // A cut takes ~60ms to bite and the much slower plume is the
          // consequence of that hit, never a second damage telegraph.
          float head=melee?.09+.91*smoothstep(.0,form==4.?.34:.26,k):
            .18+.82*smoothstep(.0,.24,k);
          float along=mix(.89*smoothstep(.19,.91,k),head,t);
          float edge=(.23-.043*pair)*width*(1.-smoothstep(.3,1.,k));
          float a=side*(.49+1.41*pair);
          float r=.16+along*(1.42+pair*.29);
          if(!finisher){
            float arc=side*along*(1.67+.34*pair);
            float swell=sin(3.14159*along);
            p=vec3(arc,s*.72*edge+(.36-.2*pair)*swell,along*(.95+.21*pair)+bevel*edge);
            if(form==0.)p.y+=side*swell*.31;
            if(form==1.)p.xy=spin(side*(.42+.51*along)+.56*pair)*p.xy;
            if(form==2.){
              p.z+=along*1.29;
              p.x*=.69;
              p.xy=spin(2.73*along+pair*.48)*p.xy;
            }
            if(form==3.)p.y+=along*along*1.43+.15*swell;
            if(form==4.)p.y+=s*edge-.76*along*along;
            if(form==5.)p.y+=(noise1d(floor(20.*t)+a)-.5)*.73*swell;
            if(mode==2.)p.xy=spin(pair<2.?.68:-.6)*p.xy;
            p.xy=spin(roll)*p.xy;
            // The final launcher rises with the departing victim.
            p.y+=mode==1.?1.57*travel:.24*travel;
            if(melee){
              float compression=sin(3.14159*smoothstep(.0,.31,k));
              p.z-=compression*.13;
              p.xy*=1.-.31*compression;
              if(mode==0.)p.y-=smoothstep(.08,.61,k)*(form==4.?.98:.49);
            }
          }else if(form==0.){
            // A rising fan with sword-straight facets.
            float lift=along*(4.44-.58*pair);
            p=vec3(side*(along*(.47+.72*pair)+s*edge),lift-.55,along*(pair*.41-.26)+bevel*edge);
          }else if(form==1.){
            // Two interlocking crescents turn past the departing blades.
            float orbit=along*3.98-1.24+travel*.86;
            p=vec3(side*(r+s*edge)*cos(orbit),.59+sin(orbit)*r,
              (.61-.41*pair)*travel+side*sin(orbit)*1.04+bevel*edge);
            p.xy=spin(.21*side+.13*pair)*p.xy;
          }else if(form==2.){
            // Two screw flights climb from below the feet of the victim.
            float twist=side*1.57+along*5.63+pair*.57-travel*1.09;
            float radius=.26+(.85+pair*.26)*sin(along*2.47)+s*edge;
            p=vec3(cos(twist)*radius,along*(5.84-.62*pair)-1.06+bevel*edge,sin(twist)*radius);
          }else if(form==3.){
            // Firebird pinions unfold from the landing point.
            p=vec3(side*along*(3.12-.45*pair),
              (.17+.38*pair)*sin(along*4.)+along*2.56+s*edge,
              along*(.93-.64*pair)+bevel*edge);
            p.y+=1.35*k*k;
          }else if(form==4.){
            // A staggered crown of slabs, lifting then breaking outwards.
            float radius=.24+travel*(.67+.27*pair)+along*.93+s*edge*1.92;
            p=vec3(cos(a)*radius,-1.+along*(3.4+.75*q)*sin(k*2.55+.51)+bevel*edge,sin(a)*radius);
            p.y-=1.9*k*k;
          }else{
            // Split, notched discharges rooted at the confirmed hit.
            float jag=noise1d(floor(t*20.)+a)-.5;
            p=vec3(side*along*(.28+pair*.61)+s*edge+width*jag*.74,
              along*(5.45-.64*pair)-.36,bevel*edge+along*(.59-.32*pair)+.25*jag);
          }
          op=(1.-.146*pair)*(1.-smoothstep(.23,finisher?.93:.73,k));
          light=.28+.71*t+.31*sin(t*3.14159);
        }
        p*=timed.z;
        p.xz=spin(-start.w)*p.xz;
        vec4 view=viewMatrix*vec4(start.xyz+p,1.);
        float enamel=s<-.5?.05:s<.1?.44:1.13;
        vec3 col=mix(body[id]*enamel*light,rim[id]*(2.21-.87*k),step(.93,s));
        col+=rim[id]*.36*bevel*light;
        float fade=smoothstep(.92,2.83,-view.z);
        pigment=vec4(col,op*paint.w*fade*smoothstep(0.,.032,k));
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:'varying vec4 pigment;void main(){gl_FragColor=pigment;}'
  });
  m.forceSinglePass=true;
  return m;
}

function tick(k,m,t=0){m.material.uniforms.clock.value=t}
function create(fx){
  const e=fx.mesh(key,surface(),paint,.01,tick,{order:8});
  for(const row of e.m.material.uniforms.style.value)row.w=0;
  return e;
}
export function prepareStreams(fx){
  if(!fx.pool[key]?.length)create(fx);
}
function batch(fx){
  let b=batches.get(fx);
  if(!b){
    b={entry:null,sites:[],time:-1,owner:null,weaponTime:-1};
    batches.set(fx,b);
  }
  return b;
}
function send(fx,hero,site,mode,bank,scale,gain){
  const b=batch(fx);
  let e=b.entry;
  // clear() returns the mesh to the shared stage pool even when an
  // expedition is interrupted during hit-stop.
  if(!e||e.dead||!fx.live.includes(e))b.entry=e=create(fx);
  const u=e.m.material.uniforms,clock=e.t||0;
  let index=0,oldest=Infinity;
  for(let i=0;i<slots;i++){
    const span=u.span.value[i];
    if(!u.style.value[i].w||clock>=span.x+span.y){index=i;break}
    if(span.x<oldest){index=i;oldest=span.x}
  }
  const [form,metal,rim]=styles[hero];
  const duration=mode===4?.678:mode===1?.506:.417;
  const strength=gain*(fx.flash===false?.36:1)*(.51+.49*(fx.crowd??1));
  u.root.value[index].set(site.x,site.y,site.z,site.yaw);
  u.span.value[index].set(clock,duration,scale,(fx.time%8)*1.31+index*.57);
  u.style.value[index].set(form,mode,bank,strength);
  u.budget.value.setComponent(index,mode<=2&&(fx.crowd<.72||fx.q<.7)?16:30);
  u.body.value[index].set(metal);
  u.rim.value[index].set(rim);
  e.life=Math.max(e.life,clock+duration);
}

// The arena emits each victim before it emits the enclosing pulse, all
// within the same presentation frame. Keep the surface coordinates, never
// attach a plume to a target that has already moved or started a dodge.
export function recordStrike(fx,e,site,bank){
  const {u,combo,heavy,riposte,counter}=e;
  if(e.blocked||!styles[u.hero])return;
  const b=batch(fx);
  if(e.volley){
    if(!heavy)return;
    if(b.owner!==u||b.time!==fx.time){
      b.sites.length=0;
      b.owner=u;b.time=fx.time;
    }
    if(b.sites.length===3)return;
    for(const p of b.sites)if((p.x-site.x)**2+(p.z-site.z)**2<2.25)return;
    b.sites.push(site);
    return;
  }
  if(!heavy&&!riposte&&!counter&&!e.broke)return;
  const age=fx.time-b.weaponTime;
  if(age>=0&&age<.071)return;
  b.weaponTime=fx.time;
  const mode=riposte||counter?2:combo===4?1:combo?0:3;
  const guard=e.armored&&!e.broke;
  send(fx,u.hero,site,mode,bank,guard?.69:mode===2?1.17:1,guard?.59:.95);
}

export function releaseStreams(fx,e){
  const b=batches.get(fx);
  if(!b||!e.last||b.owner!==e.u||b.time!==fx.time)return;
  const limit=Math.min(e.hits,b.sites.length,fx.q<.7||fx.live.length>54?1:3);
  for(let i=0;i<limit;i++)send(fx,e.u.hero,b.sites[i],4,0,i?.74:1,i?.64:1);
  b.sites.length=0;b.owner=null;
}
