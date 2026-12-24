import * as T from 'three';

// Tiny billboards always face the lens. One immutable instance buffer covers
// the airborne dust, impact shower, weapon glints and second curtain call.
const vertex=`
  attribute vec4 seed;
  uniform vec3 hilt,tip,metal,tint;
  uniform float t,h,glow,win,stride;
  uniform int hero;
  varying vec2 local;
  varying vec4 light;
  const float tau=6.283185;
  void main(){
    vec3 p;
    float j=seed.x,k=seed.y,m=seed.z,s=mod(seed.w,2.)*2.-1.;
    float a=tau*m,w=.015+j*.02,height=w,spin=.0,power=1.;
    float group=floor(seed.w/stride);
    vec3 color=mix(tint,metal,smoothstep(.29,.74,k));
    if(group<2.){
      float f=fract(k+t*(.082+.085*j));
      float radius=.84+.91*m;
      p=vec3(radius*cos(a+.3*t),.04+2.64*mix(1.-f,f,win),radius*sin(a+.3*t));
      power=sin(f*3.141593)*(.38+.27*sin(t*3.2+a));
      spin=t+seed.w;
    }else if(group<3. && t>1.93 && t<3.35){
      float f=smoothstep(2.06,3.09,t-.18*j);
      float along=mix(1.-f,f,win);
      float turn=a+7.2*f;
      p=mix(hilt,tip,along)+vec3(cos(turn),sin(turn),.78)*(.034+.044*j);
      w=.037+.037*k;height=w;spin=turn*.35;
      power=glow*sin(f*3.141593);
    }else if(t>2.77){
      // Islands of light travel up both rims in the direction of the seal.
      // On defeat the loose fragments return to the floor.
      float f=smoothstep(2.9,3.97,t-.38*k);
      float angle=mix(1.-f,f,win)*2.82+.12;
      float radius=.94+.13*sin(5.*f+a)+.41*smoothstep(.58,1.,f);
      p=vec3(radius*s*sin(angle),1.09-radius*cos(angle),-.66+.52*j);
      p.x+=.18*cos(a);p.y+=.21*sin(a);
      power=sin(3.141593*f)*(.54+.46*glow);
      spin=angle*s-1.57;
      w=.023+.026*j;height=w*(1.+1.35*k);
    }else{
      float f=smoothstep(-.23,.98,h-.22*j);
      float energy=1.-(1.-f)*(1.-f);
      float radial=.33+energy*(.45+k*.94);
      p=vec3(radial*cos(a),1.02+radial*sin(a),-.43+.65*m);
      spin=a-1.57;
      if(win<.5){
        p.y=2.43-2.29*f+.3*sin(a+2.*f);
        p.x=s*(.39+1.06*k+.17*sin(a+3.*f));
        spin=.22*s;
      }else if(hero==0){
        p=vec3(s*(.46+k*.86),.13+f*(1.22+1.33*j),-.48+.83*m);
        spin=-.24*s;
      }else if(hero==1){
        float turn=a+3.*energy;
        p.x=cos(turn)*radial;p.y=1.27+sin(turn)*radial*.69;
        spin=turn;
      }else if(hero==2){
        p.x=.93*cos(a+2.5*f);p.y=.36+energy*1.35+.52*sin(a+3.*f);
        spin=1.31;
      }else if(hero==3){
        p.x=s*(.25+radial);p.y=.78+energy*(.18+1.12*j);
        spin=-s*(1.53-.72*j);
      }else if(hero==4){
        p.x=s*radial*.91;p.y=.14+1.33*f+.11*sin(a+7.*f);
        spin=s*.28;
      }else{
        p.x=s*radial;p.y=.06+sin(f*3.141593)*(.27+j*1.12);
        spin=s*(f-.5)*2.5;
      }
      w=.017+.024*j;height=w*(1.3+3.7*k);
      power=sin(3.141593*f)*(.38+.62*glow);
    }
    // Skip dormant particles before rasterization. Use the lens plane so
    // a three-quarter view protects the eyes as well as a front portrait.
    if(power<.002){gl_Position=vec4(2.,2.,0.,1.);return;}
    vec4 view=modelViewMatrix*vec4(p,1.);
    vec4 axis=modelViewMatrix*vec4(0.,p.y,0.,1.);
    float protect=(1.-smoothstep(.48,.82,abs(view.x-axis.x)))*smoothstep(.38,.83,p.y);
    view.z=mix(view.z,min(axis.z-.48,view.z),protect);
    float cs=cos(spin),sn=sin(spin);
    local=position.xy;
    view.xy+=mat2(cs,sn,-sn,cs)*local*vec2(w,height);
    gl_Position=projectionMatrix*view;
    light=vec4(color,power);
  }`;

const fragment=`
  varying vec2 local;
  varying vec4 light;
  void main(){
    vec2 d=abs(local);
    float r=dot(d,d);
    float bloom=max(0.,1.-r);
    float core=max(0.,1.-r*26.);
    float spike=max(.0,1.-min(d.x,d.y)*16.)*bloom;
    gl_FragColor=vec4(light.rgb*(1.9+core)+vec3(core),light.a*(core+.36*spike+.16*bloom*bloom));
  }`;

export function sparks(lite,won,id,tint){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);
  const seed=[];
  g.instanceCount=lite?88:192;
  // Generate uncorrelated coordinates once. Reset the seed on every replay.
  let state=731;
  const random=()=>(state=state*16807%2147483647)/2147483647;
  for(let i=0;i<g.instanceCount;i++)seed.push(random(),random(),random(),i);
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4));
  const kind={jianchen:0,yueying:1,lingxiao:2,zhuguang:3,leisun:4,zhenyue:5};
  const mat=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    uniforms:{
      tint:{value:new T.Color(tint)},metal:{value:new T.Color(won?0xffc562:0xbbdcff)},
      stride:{value:g.instanceCount/8},hero:{value:kind[id]},win:{value:+won},hilt:{value:new T.Vector3()},tip:{value:new T.Vector3()},
      h:{value:0},t:{value:0},glow:{value:1}
    }
  });
  const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=2;
  return m;
}
