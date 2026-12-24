/** Impact pressure, shared by the two camera modes. A hollow core keeps
 * the struck silhouette, weapon and aiming point legible. Every band and
 * trailing shard belongs to the same pooled draw. */
import * as T from 'three';

const key='contact-fracture';
const profiles={
  jianchen:0, yueying:1, lingxiao:2, zhuguang:3, zhenyue:4, leisun:5,
  xingli:0, lingxi:1, yanhuang:3, xuanming:4
};
const metal=['#119ecc','#ab48ea','#f4861a','#ec351c','#ab3b12','#5033fd'];
const edge=['#a9ffef','#ff92df','#fff297','#ffce59','#ffba4c','#62fbff'];
let shell;
function geometry(){
  if(shell)return shell;
  const positions=[],tri=[];
  // Twelve curved shock fronts and two fans of pointed shards. Splitting
  // each strip into two faces gives it a bright lip and a dark underside.
  for(let i=0;i<48;i++){
    const n=i<12?20:6;
    for(let k=0;k<=n;k++){
      const j=positions.length/3;
      for(let s=0;s<3;s++)positions.push(k/n,s,i);
      if(k)tri.push(j-3,j,j+1,j-3,j+1,j-2,j-2,j+1,j+2,j-2,j+2,j-1);
    }
  }
  shell=new T.BufferGeometry();
  shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  shell.setIndex(tri);
  return shell;
}

function paint(){
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{
      age:{value:0},seed:{value:0},form:{value:0},mode:{value:0},gain:{value:0},
      enamel:{value:new T.Color()},rim:{value:new T.Color()}
    },
    vertexShader:`
      uniform float age,seed,form,mode,gain;
      uniform vec3 enamel,rim;
      varying vec4 ink;
      float rnd(float i){return fract(sin(i*51.231+seed)*5435.42);}
      void main(){
        float t=position.x,s=position.y,i=position.z;
        bool ring=i<12.;
        bool wave=mode==1.;
        bool parry=mode==2.;
        bool dodge=mode==3.;
        float q=rnd(i),a=rnd(i+3.72);
        float d=ring?(.083*mod(i,2.)):.187*q;
        float k=clamp((age-d)/(1.-d),0.,1.);
        float surge=1.-pow(1.-k,4.);
        float u=sin(t*3.14159265);
        float side=s<1.?-1.:s<2.?.6:1.;
        float spin=1.-2.*mod(i,2.);
        vec3 p;
        float alpha;
        if(ring){
          float w=floor(i*.5);
          float arc=(w+t*.88)*1.0472;
          float advance=surge*(1.-.24*mod(i,2.));
          float r=.18+.83*advance;
          float width=(.035+.071*(1.-k))*u;
          float h=.38*advance+.3*u;
          if(form==0.){
            // Faceted sword edges.
            r+=.15*abs(t*2.-1.);
            h+=.24*u;
          }else if(form==1.){
            // Two opposing sweeps of sickles.
            arc+=t*.63+.95*spin*advance;
            r+=.35*(t-.51);
            h+=.43*t;
          }else if(form==2.){
            // A corkscrew running down the axis of the lance.
            arc+=1.87*advance+.52*t;
            r*=.98;
            h+=.96*t;
          }else if(form==3.){
            h+=.34*(sin(arc*3.+5.*k)+1.)*u;
            r+=.19*u;
            arc+=.38*t;
          }else if(form==4.){
            // Broken stone plates rise and fall with a stagger.
            width*=1.67;
            h+=(.44+.65*q)*sin(k*3.14159)*u;
            r+=.16*abs(t*2.-1.);
          }else{
            float fault=sin(i*14.+floor(20.*t)*6.91);
            h+=.41*fault*u+.26;
            r+=.15*fault*u;
          }
          if(parry){
            r=.24+.97*advance+.09*sin(arc*12.);
            h=.22-.58*r*r+1.25*k*k;
            width*=1.04;
          }
          r+=side*width;
          vec2 path=vec2(cos(arc),sin(arc))*r;
          p=vec3(path,h+side*width*1.42);
          if(wave){
            // Leave the shoulder side low. The far rim kicks upwards.
            float rise=.043+.15*h*(.55+.45*sin(arc))+.83*side*width;
            p=vec3(.86*path.x,rise,.86*path.y);
          }else if(dodge){
            float y=t*2.5-1.21;
            p=vec3(spin*(.34+.14*w+.51*advance+width*side)*(.4+.6*u),
              y+.17*sin(i),-.96*k-.12*w+.35*cos(t*3.1416));
          }
          alpha=(.59+.41*u)*(1.-smoothstep(.21,.84,k));
        }else{
          float rad=(i-12.)*2.39996+q*.47;
          float lengthScale=wave?.36:.66;
          float speed=.87+1.37*a;
          float dist=(.13+surge*speed)-(1.-t)*(lengthScale+.32*q)*(1.-k);
          float wide=(.029+.07*q)*u*(1.-k)*side;
          float bend=.15*sin(t*3.1416)*spin;
          float alt=.23+.35*q+surge*(.52+a+lengthScale*t);
          if(form==1.||form==3.)rad+=spin*.68*t*k;
          if(form==2.)alt*=1.57;
          if(form==4.)wide*=1.6;
          if(form==5.)bend*=sin(floor(t*6.)*2.68+i)*1.8;
          vec2 ray=vec2(cos(rad),sin(rad));
          vec2 tang=vec2(-ray.y,ray.x);
          vec2 xy=ray*max(.1,dist)+tang*(wide+bend);
          p=vec3(xy,alt+wide*1.47);
          if(parry)p.z*=1.25;
          if(dodge)p.z*=-.48;
          if(wave)p=vec3(xy.x*.61,alt*.22+wide*.65,xy.y*.61);
          p.y+=k*(wave?.35:.98)-k*k*(wave?.73:1.88);
          alpha=(.42+.58*t)*(1.-smoothstep(.35,.82+.18*a,k));
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float op=smoothstep(.0,.061,k)*alpha*gain*smoothstep(.84,2.97,-view.z);
        float highlight=smoothstep(.35,.98,q)*(.2+.65*step(4.5,form));
        vec3 body=mix(enamel*.12,enamel*1.16+rim*highlight,step(.5,s));
        vec3 edgeColor=(rim*2.25+vec3(.53,.38,.19))*(1.27-.51*k);
        ink=vec4(mix(body,edgeColor,step(1.5,s)),op);
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:`varying vec4 ink;void main(){gl_FragColor=ink;}`
  });
  material.forceSinglePass=true;
  return material;
}
export function prepareFracture(fx){
  if(!fx.pool[key]?.length)fx.mesh(key,geometry(),paint,.01,(_,m)=>{m.position.y=-80});
}

const advance=(k,m)=>{m.material.uniforms.age.value=k};
const duration=[.308,.548,.363,.334];
// 0 weapon, 1 ground eruption, 2 parry, 3 slipstream.
export function fracture(fx,hero,x,y,z,yaw,size,mode=0,bank=0,hue=null){
  const shape=profiles[hero]??0;
  const e=fx.mesh(key,geometry(),paint,duration[mode],advance,{order:8});
  const {m}=e,p=m.material.uniforms;
  p.mode.value=mode;
  p.form.value=shape;
  p.seed.value=((fx.time||0)%13)*2.17;
  p.enamel.value.set(mode===2?'#116aad':mode===3?'#0d898f':hue||metal[shape]);
  p.rim.value.set(mode===2?'#ffda62':mode===3?'#7affe1':edge[shape]);
  p.gain.value=(fx.flash===false?.33:.86)*(.4+.6*(fx.crowd??1));
  m.position.set(x,y,z);
  m.rotation.set(0,yaw,bank,'YXZ');
  m.scale.setScalar(size);
  return e;
}
