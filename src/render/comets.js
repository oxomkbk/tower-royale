/** Tangent-aligned, tapered trails. Pooled with the rest of Vfx. A single
 * draw per event rather than a mesh for each thread or particle. */
import * as T from 'three';
const points=[],indices=[];
for(let k=0;k<48;k++){
  const base=points.length/3;
  for(let i=0;i<=22;i++){
    for(const side of [-1,1])points.push(i/22,side,k);
    if(i===22)break;
    const q=base+i*2;indices.push(q,q+1,q+2,q+1,q+3,q+2);
  }
}
const geo=new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
geo.setIndex(indices);

function trailMaterial(){
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{progress:{value:0},tint:{value:new T.Color()},effect:{value:0},strength:{value:1}},
    vertexShader:/* glsl */`
      uniform float progress,effect;
      varying vec2 uvTrail;
      varying float opacity,hue;
      vec3 arc(float t,float number,float seed){
        float a=number*2.39996;
        if(effect<.5){
          // Launch from the outer edge of the fountain and braid inwards.
          float r=1.-.46*t+.12*seed;
          a+=t*(1.14+seed*.94);
          return vec3(r*cos(a),(.35+.87*seed)*sin(t*2.61)+.06,r*sin(a));
        }
        float drag=(1.-exp(-2.1*t))*.95;
        float r=drag*(.49+.62*seed);
        a+=.6*t*sin(number*73.);
        return vec3(cos(a)*r,drag*(.33+.98*fract(seed*19.))-t*t*.73,sin(a)*r);
      }
      void main(){
        float i=position.z,seed=fract(sin(i*319.+3.)*71.73);
        float phase=(progress-seed*.26)*1.36;
        float t=clamp(phase-(1.-position.x)*(.18+.27*seed),0.,1.);
        vec3 p=arc(t,i,seed);
        vec4 v=modelViewMatrix*vec4(p,1.);
        vec3 next=(modelViewMatrix*vec4(arc(t+.013,i,seed),1.)).xyz;
        vec2 d=normalize(next.xy-v.xy+vec2(.000001));
        float size=(.032+.061*seed)*(.04+position.x*.96)*min(1.,length(modelMatrix[0].xyz)/3.);
        v.xy+=vec2(-d.y,d.x)*size*position.y;
        uvTrail=position.xy;
        opacity=smoothstep(.01,.16,t)*(1.-smoothstep(.64,1.,t))*(1.-smoothstep(1.,1.14,phase));
        hue=seed;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:/* glsl */`
      varying vec2 uvTrail;
      varying float opacity,hue;
      uniform vec3 tint; uniform float strength;
      void main(){
        float x=uvTrail.x, y=abs(uvTrail.y);
        float streak=exp(-y*7.)+exp(-y*y*4.)*.24;
        float flick=exp(-22.*(1.-x));
        vec3 c=mix(tint,vec3(1.55,.89,.29),smoothstep(.48,.79,hue));
        c=mix(c,vec3(1.2,1.1,.81),.53*flick);
        gl_FragColor=vec4(c*streak*opacity*x*(1.+3.2*flick)*strength,1.);
      }`
  });
  m.forceSinglePass=true;
  return m;
}
export function comets(v,x,y,z,r,h,c,life,fountain=false,delay=0){
  if(v.q<.55 || v.crowd<.42)return;
  let init=false;
  v.mesh('cometSpray',geo,trailMaterial,life,(t,m)=>{
    if(!init){
      m.position.set(x,y,z);m.scale.set(r,h,r);
      const u=m.material.uniforms;
      u.tint.value.set(c);u.effect.value=fountain?0:1;
      u.strength.value=(v.flash?.93:.39)*v.crowd;
      init=true;
    }
    m.material.uniforms.progress.value=t;
  },{delay});
}
