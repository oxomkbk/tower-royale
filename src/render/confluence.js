/** Small, view-independent combat ornaments. One shared draw for all heroes.
 * Per-instance radius never exceeds the caller's effect radius. The visual
 * stages are contact, eruption, casting ring and the rising defeat motes. */
import * as T from 'three';
const MAX = 28, STRIDE = 12;
const tint = new T.Color();
function form() {
  const pos=[], index=[];
  // Swept bands, folded shards and two axes of the contact flare.
  for(let id=0;id<25;id++){
    const segments=id<5?28:id<23?5:6;
    const k=pos.length/3;
    for(let j=0;j<=segments;j++){
      for(const s of [-1,1])pos.push(j/segments,s,id);
      if(!j) continue;
      const q=k+2*j;
      index.push(q-2,q-1,q,q,q-1,q+1);
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  return g;
}
export class Confluence {
  constructor(scene) {
    this.geom=form();
    this.buf=new T.InstancedInterleavedBuffer(new Float32Array(MAX*STRIDE),STRIDE).setUsage(T.DynamicDrawUsage);
    for(const [i,k] of ['site','style','tint'].entries()) {
      this.geom.setAttribute(k,new T.InterleavedBufferAttribute(this.buf,4,i*4));
    }
    this.time={value:0};
    this.mesh=new T.Mesh(this.geom,new T.ShaderMaterial({
      uniforms:{clock:this.time}, transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true,blending:T.CustomBlending,
      blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:/* glsl */`
        uniform float clock;
        attribute vec4 site, style, tint;
        varying vec2 uvFx;
        varying vec3 aura;
        varying float gain,facet;
        const float tau=6.2831853;
        void main(){
          float p=clamp((clock-style.x)/style.y,0.,1.);
          float stage=style.z;
          float id=position.z, t=position.x, s=position.y;
          float f=fract(sin(id*74.1+1.)*91.8);
          float age=clamp((p-f*.075)*1.09,0.,1.);
          float thrust=1.-pow(1.-age,3.);
          bool impact=stage<.5;
          bool isSeal=stage==2.;
          bool ascend=stage==3.;
          float size=site.w;
          vec3 team=mix(vec3(.034,.64,1.15),vec3(1.22,.064,.023),step(.5,tint.w));
          vec3 metal=vec3(1.39,.73,.205);
          vec3 jewel=mix(tint.rgb,team,tint.w<0.?0.:.68);
          uvFx=position.xy;
          gain=style.w*(1.-smoothstep(.46,1.,age));
          facet=0.;
          vec3 q;
          vec2 offset=vec2(0.);
          if(id<5.){
            // Nested golden calligraphic strokes. Their tips rise above the
            // sigil so it still reads from a low-angle photo camera.
            float sweep=isSeal?(1.24+.31*f):(.77+f*1.27);
            float a=id*2.51327+t*sweep+age*(isSeal?1.42:1.95)+site.x*.13;
            float crest=sin(t*3.14159);
            float r=(isSeal?.91:.73+.19*f)*thrust;
            float width=(.022+.029*f)*crest*(1.-age*.48);
            float lift=isSeal?.105+.22*f:.08+.29*f;
            float y=(lift*crest*(.48+.52*thrust)+.023)*thrust;
            if(ascend)y+=age*(.5+f);
            q=vec3(cos(a)*(r+width*s), y+width*s, sin(a)*(r+width*s));
            if(impact)q.y-=.17;
            gain*=smoothstep(.01,.19,age)*(.29+.75*t)*crest;
            aura=mix(jewel,metal,step(3.5,id)*.74);
          }else if(id<23.){
            float a=(id-5.)*2.39996+site.z*.77;
            float height=.29+.77*fract(id*.628);
            float r=(.51+.41*f)*thrust, y=height*4.*age*(1.-age);
            float lengthScale=.18*(1.-age)+.028;
            if(isSeal){
              a=(id-5.)*tau/18.+age*1.25;
              r=.916*thrust;
              y=.068+.124*thrust+.058*cos(3.*a);
              lengthScale=.09+.054*f;
            }else if(ascend){
              y=(.35+age*2.36)*height;
              a+=1.9*age;
              lengthScale=.13+.096*f;
            }else if(impact){
              y=(f-.37)*thrust*.76-age*age*.4;
            }
            float w=(isSeal?.023:.035)*(.61+.55*f)*(1.-abs(2.*t-1.));
            float dr=(t-.5)*lengthScale;
            r+=dr*(isSeal||ascend?.15:1.);
            q=vec3(cos(a)*r-sin(a)*w*s, y+dr*(impact?f-.4:1.4)+w*s*.39, sin(a)*r+cos(a)*w*s);
            gain*=smoothstep(.014,.11,age);
            aura=mix(jewel,metal,step(.43,f));
            facet=1.;
          }else{
            // A short four-point glint, aligned to the screen at contact.
            q=vec3(0.);
            float a=site.z*.22+id*1.5708;
            float x=(t-.5)*(.62+f*.81)*(.72+age*.8);
            float y=s*.053*(1.-abs(2.*t-1.));
            offset=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(x,y);
            aura=mix(jewel,metal,.46);
            gain*=1.-smoothstep(.015,.38,p);
            if(isSeal||ascend)gain=0.;
          }
          vec4 v=viewMatrix*vec4(site.xyz+q*size,1.);
          v.xy+=offset*size;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:/* glsl */`
        varying vec2 uvFx;
        varying vec3 aura;
        varying float gain,facet;
        void main(){
          float d=abs(uvFx.y);
          float hot=exp(-d*5.4)+.46*exp(-22.*abs(d-.71));
          float alpha=gain*mix(.20*(1.-d)+hot,.55+.46*step(0.,uvFx.y),facet);
          vec3 rgb=mix(aura,vec3(1.24,1.22,1.07),hot*.42);
          gl_FragColor=vec4(rgb*alpha,min(.76,alpha*.53));
        }`
    }));
    this.mesh.name='流光 · 阵纹与玉屑';
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=7;
    scene.add(this.mesh);
    this.clear();
  }
  clear(){
    this.geom.instanceCount=0;
    this.mesh.visible=false;
    this.dirty=false;
  }
  emit(time,stage,x,y,z,r,life,c,team,gain) {
    if(this.geom.instanceCount>=MAX || !(r>0) || !Number.isFinite(life)) return;
    const i=this.geom.instanceCount++*STRIDE;
    const a=this.buf.array;
    a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=r;
    a[i+4]=time;a[i+5]=Math.max(.05,life);a[i+6]=stage;a[i+7]=gain;
    tint.set(c).toArray(a,i+8);
    a[i+11]=team??-1;
    this.dirty=true;
  }
  update(t) {
    this.time.value=t;
    const a=this.buf.array;
    for(let j=this.geom.instanceCount-1;j>=0;j--){
      const i=j*STRIDE;
      if(t<a[i+4]+a[i+5])continue;
      const last=--this.geom.instanceCount*STRIDE;
      if(i!==last)a.copyWithin(i,last,last+STRIDE);
      this.dirty=true;
    }
    this.mesh.visible=this.geom.instanceCount>0;
    if(this.dirty)this.buf.needsUpdate=true;
    this.dirty=false;
  }
}
