/** 岚带. Drift along the waterline and through gaps between the gardens.
 * A single static batch borrows the same tileable noise as the water.
 * The two banks move at different speeds to keep the parallax readable.
 */
import * as T from 'three';
import {riverOffset,WATER_Y} from '../sim/map.js';

const tones={
  aurora:[0x72d3ec,0xffdcac],
  sakura:[0xaca7f5,0xffc7c6],
  sunset:[0xc07fa2,0xffc67e]
};

export function riverSilk(clock,noise,floor){
  const pos=[],uv=[],params=[],index=[];
  function ribbon(x,z,angle,r,height,seed,bank){
    const start=pos.length/3;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    for(let i=0;i<=16;i++){
      const u=i/16,d=(u-.5)*2*r;
      const bend=Math.sin(u*6+seed)*1.12;
      const X=x+dx*d-dz*bend,Z=z+dz*d+dx*bend;
      const base=bank?WATER_Y:Math.min(floor(X,Z),1.1);
      for(const j of [0,1]){
        pos.push(X,base-.14+j*height,Z);
        uv.push(u,j);
        params.push(seed,bank?1:.68);
      }
      if(i){
        const a=start+i*2;
        index.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
  }
  for(let n=-9;n<=9;n++){
    const t=n*8.6,s=riverOffset(t)+(n%2?3.5:-3.2);
    ribbon((t+s)*Math.SQRT1_2,(t-s)*Math.SQRT1_2,.78+.28*Math.cos(n*2),10,2.45,n*2.7,true);
  }
  for(const side of [-1,1])for(let k=0;k<12;k++){
    const t=(k-5.5)*11.7, s=side*(k%2?17.2:34);
    ribbon((t+s)*Math.SQRT1_2,(t-s)*Math.SQRT1_2,.12+k*1.71,10,3.6,k+side*6.8,false);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('current',new T.Float32BufferAttribute(params,2));
  g.setIndex(index);
  const uniforms={clock,grain:{value:noise},cool:{value:new T.Color()},warm:{value:new T.Color()},strength:{value:1}};
  const mat=new T.ShaderMaterial({
    uniforms, transparent:true, side:T.DoubleSide, depthWrite:false, forceSinglePass:true, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 current;
      uniform float clock, strength;
      varying vec4 v;
      void main(){
        float t=clock*.31+current.x;
        vec3 p=position;
        p.y+=uv.y*(.27*sin(uv.x*9.+t)+.32*sin(t*.51+uv.x*6.));
        float d=distance(cameraPosition,p);
        float vis=smoothstep(7.,17.,d)*(1.-smoothstep(31.,49.,d))*strength*current.y;
        v=vec4(uv,current.x,vis);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D grain;
      uniform vec3 cool,warm;
      varying vec4 v;
      void main(){
        if(v.w<=.001) discard;
        vec2 p=v.xy, drift=vec2(clock*.013+v.z,clock*.003);
        vec3 fog=texture2D(grain,p*vec2(.74,.26)+drift).rgb;
        vec2 fold=texture2D(grain,p*vec2(.44,.39)-drift*.61+fog.r*.041).rg;
        float h=p.y+.32*(fog.r-.5)+.18*(fold.x-.5);
        float body=1.-smoothstep(.03,.42,abs(h-.29));
        float edge=1.-smoothstep(.0,.08,abs(h-.46+.15*(fog.g-.5)));
        float strand=1.-smoothstep(.0,.025,abs(h-.54+.18*(fold.y-.5)));
        float gap=smoothstep(.31,.67,fog.g*.38+fog.r*.4+fold.x*.22);
        float a=gap*v.w*smoothstep(.0,.27,min(p.x,1.-p.x))*smoothstep(.0,.14,p.y);
        vec3 light=mix(cool,warm,smoothstep(.48,.72,fold.y)*.92);
        gl_FragColor=vec4(light,a*(.34*body+.16*edge+.16*strand));
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='烟水流岚';
  mesh.renderOrder=3;
  let theme;
  mesh.userData.update=(sky,combat,dt)=>{
    if(theme!==sky||!theme){
      theme=sky;
      const [cool,warm]=tones[sky]||tones.aurora;
      uniforms.cool.value.set(cool);
      uniforms.warm.value.set(warm);
    }
    uniforms.strength.value=T.MathUtils.damp(uniforms.strength.value,combat?.5:1,4,dt);
  };
  return mesh;
}
