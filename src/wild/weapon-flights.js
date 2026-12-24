/** Enamelled weapon silhouettes. One instanced draw per contact, including
 * a full crown of twelve. Opaque coloured cores survive over bright stone,
 * with just a knife-width of HDR on the rim. */
import * as T from 'three';

const forms={
  jianchen:['#0bc8ed','#caffff',1.12],
  yueying: ['#b04fff','#ffdcff',1.03],
  lingxiao:['#ffa203','#fff9ac',1.18],
  zhuguang:['#ff4109','#ffdc62',1.08],
  zhenyue: ['#dc4409','#ffd970',.94],
  leisun:  ['#5537ff','#79faff',1.09]
};
const aliases={xingli:'jianchen',lingxi:'yueying',yanhuang:'zhuguang',xuanming:'leisun'};
const cache=new Map();
const key=id=>'flight-'+id;
function shape(id){
  if(cache.has(id))return cache.get(id);
  const xyz=[],shade=[],indices=[];
  // Control points along a bevelled spine. The two faces meet at a crest.
  function blade(points,shine=1){
    const first=xyz.length/3;
    for(const [i,[x,y,w,h=0]] of points.entries()){
      const start=points[Math.max(i-1,0)],end=points[Math.min(i+1,points.length-1)];
      const dx=end[0]-start[0],dy=end[1]-start[1],r=w/Math.hypot(dx,dy);
      for(const v of [-1,-.75,0,.77,1])
        xyz.push(x-v*dy*r,y+v*dx*r,h+(1-Math.abs(v))*w*.61);
      shade.push(1.42,.49*shine,.82*shine,.09*shine,1.23);
      if(i)for(let j=0;j<4;j++){
        const a=first+5*(i-1)+j;
        indices.push(a,a+5,a+1,a+5,a+6,a+1);
      }
    }
  }
  const pair=fn=>{fn(1);fn(-1)};
  if(id==='jianchen'){
    blade([[0,0,.028],[.25,0,.023],[.32,0,.097],[.84,0,.053],[1,0,0]]);
    pair(s=>blade([[.19,.20*s,0],[.27,.1*s,.04],[.25,0,.049]]));
    blade([[.23,0,0,.06],[.32,0,.036,.072],[.93,0,0,.039]],1.8);
  }else if(id==='yueying'){
    for(let j=0;j<2;j++){
      const arc=[];
      for(let i=0;i<=9;i++){
        const t=i/9,a=t*2.65-1.14;
        arc.push([.44+(.54-j*.15)*Math.sin(a),(.52-j*.2)*Math.cos(a)-.18,
          Math.sin(t*Math.PI)*(.093-j*.057)]);
      }
      blade(arc);
    }
    blade([[.15,-.21,0],[.26,-.13,.061],[.45,-.18,0]],1.56);
  }else if(id==='lingxiao'){
    blade([[0,0,.012],[.35,0,.051],[.49,0,.024],[.62,0,.125],[1,0,0]]);
    pair(s=>blade([[.12,.18*s,0],[.4,.12*s,.061],[.56,.045*s,0]]));
    pair(s=>blade([[.17,.059*s,0],[.26,.077*s,.025],[.34,.035*s,0]],1.55));
  }else if(id==='zhuguang'){
    blade([[0,-.15,0],[.24,-.04,.041],[.65,.04,.05],[1,.24,0]]);
    for(let i=0;i<5;i++){
      const x=.17+.117*i,y=-.05+.027*i;
      blade([[x,y,0],[x+.082,y+.112,.049],[x+.29,y+.213,0]],.68+i*.12);
      blade([[x,y,0],[x+.09,y-.047,.036],[x+.273,y-.016,0]]);
    }
  }else if(id==='zhenyue'){
    blade([[0,0,.031],[.13,.01,.115],[.32,0,.07],[.38,0,0]],.32);
    blade([[.23,0,0],[.44,.02,.169],[.56,.03,.212],[.85,0,.173],[.97,-.03,.071]],.29);
    blade([[.38,.13,0,.13],[.58,-.05,.033,.15],[.6,.035,.022,.15],[.81,-.1,0,.13]],1.78);
    pair(s=>blade([[.09,.21*s,0],[.26,.147*s,.048],[.41,.18*s,0]],.58));
  }else{
    blade([[0,.11,0],[.46,-.051,.102],[.39,.147,.085],[1,-.115,0]],1.34);
    pair(s=>blade([[.32,.08*s,0],[.47,.206*s,.041],[.62,.153*s,.02],[.82,.19*s,0]]));
  }
  const g=new T.InstancedBufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('glint',new T.Float32BufferAttribute(shade,1));
  g.instanceCount=12;
  cache.set(id,g);
  return g;
}

// lifetimes in seconds, instance count, motion
const gestures={
  1:[.26,2,1],2:[.29,3,2],3:[.34,4,3],4:[.46,6,4],
  riposte:[.45,6,5],guard:[.25,4,6],parry:[.48,8,7],
  perfect:[.57,8,8],break:[.47,8,9],ult:[.79,12,10],
  dash:[.41,8,11],shot:[.32,4,12],counter:[.41,6,13],art:[.57,8,14]
};

function enamel(id){
  const [c,r,len]=forms[id];
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{
      base:{value:new T.Color(c)},rim:{value:new T.Color(r)},reach:{value:len},
      weapon:{value:Object.keys(forms).indexOf(id)},
      age:{value:0},gain:{value:1},count:{value:1},mode:{value:1},travel:{value:new T.Vector3()}
    },
    vertexShader:`
      attribute float glint;
      uniform float age,gain,count,mode,reach,weapon;
      uniform vec3 travel;
      varying float line,opacity;
      mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
      void main(){
        float slot=float(gl_InstanceID);
        if(slot>=count){ gl_Position=vec4(2.,2.,2.,1.);opacity=0.;line=0.;return; }
        float side=mod(slot,2.)*2.-1.,pair=floor(slot*.5);
        float rank=(pair+.5)*2./count;
        if(mode==6.||mode==7.||mode==9.||mode==10.)rank=.19+.15*side;
        float delay=mode==11.?rank*.50:rank*.12;
        float t=clamp((age-delay)/(1.-delay),0.,1.);
        float fire=1.-pow(1.-t,3.);
        float bloom=.26+.74*smoothstep(0.,.17,t);
        float len=(1.-.61*rank)*reach*bloom*(1.-smoothstep(.44,1.,t));
        vec3 p=position,origin=vec3(0.);
        float angle=0.,twist=side*(.26+rank*.8-t*1.8),tilt=.23;
        if(mode<=2.){ // two opposite cuts: follow the exit edge of the blade
          float a=mode==1.?1.:-1.;
          len*=1.18-.16*slot;
          origin=vec3(a*(.26+fire*.93),(.22*slot-.17)*fire,.08+rank*.42);
          angle=(1.-a)*1.5708+a*(slot*.44-.25+.34*t);
        }else if(mode<=5.){
          float lift=mode==3.?-1.:1.;
          float spread=mode==5.?abs(.81-1.96*fire):.21+.69*fire;
          origin=vec3(side*spread*(1.-rank*.42),lift*(fire*.32+rank*.18),.54*fire);
          angle=1.5708*lift-side*lift*(.36+rank*1.16-.45*fire);
          if(mode==5.){
            tilt=1.16-.81*fire;
            angle=1.5708-side*(.77+rank*1.76-.57*fire);
            origin.y+=.28-rank*.76;
          }
          len*=mode==3.?1.11:1.45;
        }else if(mode<=9.){
          angle=(slot+.5)*6.283185/count+.56*(1.-fire);
          float r=.27+.47*fire;
          float forward=.09;
          if(mode==7.){forward=1.35*t*t;r+=.27*fire;tilt=1.14*t;}
          if(mode==8.){ // wings fold up around the dodge
            angle=1.5708-side*(.52+rank*1.53-.54*fire);
            forward=-.42*fire;len*=1.51;r+=.34*fire;
          }
          if(mode==9.){forward=fire*rank;r+=fire*.84;twist+=7.*t;}
          origin=vec3(cos(angle)*r,sin(angle)*r,forward);
          if(mode==6.||mode==7.)angle+=1.14*(1.-t);
          if(mode==9.){angle+=side*t*3.;origin.y-=1.72*t*t;}
        }else if(mode==10.){ // ground eruption, sized in fractions of the actual radius
          float azimuth=slot*.523599+.19*(1.-fire);
          float incline=.74+fire*.67+side*.23;
          if(weapon==1.)azimuth+=fire*.66;
          if(weapon==2.)incline+=.32*side;
          if(weapon==3.)incline+=.32*sin(slot+7.*t);
          if(weapon==4.)incline-=t*.71;
          p*=len*.39;
          p.xy=spin(incline)*p.xy;
          p.yz=spin(.74*side+.35*t)*p.yz;
          p+=vec3(.19+.64*fire,.012+.121*sin(3.14159*t),0.);
          p.xz=spin(azimuth)*p.xz;
        }else if(mode==11.){ // roll trail: each pair stays at its place on the traversed segment
          origin=travel*rank+vec3(side*(.21+.48*fire),.22+rank*.76+.26*sin(3.14159*t),0.);
          angle=1.5708-side*(1.42-.65*fire);
          tilt=-.86;
          len*=1.13;
        }else if(mode==12.){
          origin=vec3(side*(.21+.53*fire),(.5-pair)*fire,.67*fire);
          tilt=1.14-.48*fire;
          angle=1.5708-side*(1.04+pair*.94);
        }else if(mode==13.){ // perfect dodge punish: strike through a diagonal in two directions
          angle=.64+side*.27*(pair-1.)+(1.-side)*1.5708;
          len*=1.62;
          origin=vec3(cos(angle),sin(angle),.43)*(.25+.71*fire);
        }else{
          // The first resolved victim anchors the skill. Keep the middle
          // clear to read guard, launch and recovery through the burst.
          len*=1.53;
          float arc=slot*.785398;
          if(weapon==0.){
            origin=vec3(side*(.54+1.4*rank),1.86-1.47*fire,rank*1.12);
            angle=-1.5708+side*(.07+.34*rank);
          }else if(weapon==1.){
            angle=arc-2.65*fire;
            origin=vec3(cos(angle)*1.31,sin(angle)*1.19,rank)*(.29+fire);
            angle+=1.41;
          }else if(weapon==2.){
            origin=vec3(side*(.31+rank*1.61),-.84+1.39*fire*(1.-rank),rank*.76);
            angle=1.5708-side*(1.11*rank-.29*fire);
          }else if(weapon==3.){
            angle=1.5708-side*(.33+rank*1.49-.55*t);
            origin=vec3(side*(.28+.88*fire),(.74-rank)*fire,.86*rank);
            len*=1.27;
          }else if(weapon==4.){
            angle=arc+side*3.*t;
            origin=vec3(.83+1.22*fire,-.83+1.57*fire*(1.-rank),0.);
            origin.xz=spin(arc+.25)*origin.xz;
          }else{
            angle=arc+.13*sin(18.*t+slot);
            origin=vec3(cos(angle),.84*sin(angle),rank)*(.46+.56*fire);
            len*=1.22;
          }
        }
        if(mode!=10.){
          // Blades catch the light on return, the hooked pair wheels,
          // feathers flutter upward and the stone facets fall.
          if(weapon==0.)twist+=.32*sin(6.*t);
          if(weapon==1.)angle+=side*(t-.28)*2.83;
          if(weapon==2.)tilt+=.54*(.42-t);
          if(weapon==3.){twist+=.65*sin(14.*t+slot);origin.y+=.97*t*t;}
          if(weapon==4.){angle+=side*(t-.28)*1.8;origin.y+=t*(.33-2.32*t);}
          if(weapon==5.)origin.y+=.08*sin(19.*t+slot);
          p*=len;
          p.yz=spin(twist)*p.yz;
          p.xz=spin(tilt)*p.xz;
          p.xy=spin(angle)*p.xy;
          p+=origin;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        line=glint+.13*cos(slot+8.*t);
        opacity=gain*smoothstep(0.,.042,t)*(1.-smoothstep(.38,.98,t))*smoothstep(.85,2.5,-view.z);
      }`,
    fragmentShader:`
      varying float line,opacity;
      uniform vec3 base,rim;
      void main(){
        vec3 enamel=base*(.26+line*.7);
        vec3 c=mix(enamel,rim*1.56,smoothstep(.46,1.29,line));
        gl_FragColor=vec4(c,opacity);
        #include <colorspace_fragment>
      }`
  });
  m.forceSinglePass=true;
  return m;
}

export function prepareFlights(fx){
  for(const id in forms)if(!fx.pool[key(id)]?.length)
    fx.mesh(key(id),shape(id),()=>enamel(id),.01,(_,m)=>{m.position.y=-80});
}

export function flight(fx,hero,kind,x,y,z,yaw,size=1,bank=0,actor=null){
  const id=aliases[hero]||hero;
  if(!forms[id]||!gestures[kind])return null;
  const [life,count,mode]=gestures[kind];
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  let moving=kind==='dash'&&actor;
  return fx.mesh(key(id),shape(id),()=>enamel(id),life,(k,m)=>{
    const u=m.material.uniforms;
    u.age.value=k;
    if(!k){
      u.mode.value=mode;
      u.count.value=count;
      u.travel.value.setScalar(0);
      u.gain.value=(fx.flash===false?.48:.94)*(.68+.32*(fx.crowd??1));
      m.position.set(x,y,z);
      m.rotation.set(0,yaw,bank,'YXZ');
      m.scale.setScalar(size);
    }
    if(moving){
      if(!actor.dash||actor.dead||actor.shadowStep){moving=false;return}
      const dx=actor.x-x,dz=actor.z-z;
      u.travel.value.set(cs*dx-sn*dz,actor.y-y,sn*dx+cs*dz);
    }
  },{order:8});
}
