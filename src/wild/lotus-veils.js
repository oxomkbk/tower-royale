/** Silk pennants, wind chimes and mist beneath the floating lotus decks.
 * All attachments are instanced with the deck coordinates in one draw. */
import * as T from 'three';

function geometry(decks){
  const p=[],type=[],idx=[];
  function strip(segments,kind,offset){
    let i=p.length/3;
    for(let j=0;j<=segments;j++){
      p.push(-1,j/segments,kind,1,j/segments,kind);
      type.push(offset,offset);
      if(j)idx.push(i-2,i-1,i,i-1,i+1,i);
      i+=2;
    }
  }
  for(let i=0;i<8;i++){
    strip(19,0,i);
    strip(1,1,i);
    strip(6,2,i);
    strip(18,3,i);
    strip(24,4,i);
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('strand',new T.Float32BufferAttribute(type,1));
  g.setIndex(idx);
  g.setAttribute('deck',new T.InstancedBufferAttribute(
    new Float32Array(decks.flatMap(({x,y,z,r})=>[x,y,z,r])),4));
  g.instanceCount=decks.length;
  return g;
}

const vs=/* glsl */`
  attribute vec4 deck;
  attribute float strand;
  uniform float clock,wind;
  uniform vec4 wave[4];
  uniform vec4 spread;
  varying vec4 cloth;
  varying vec2 field;
  void main(){
    float u=position.x,t=position.y,style=position.z;
    float seed=dot(deck.xz,vec2(.73,.31));
    float a=strand*.785398+seed*.006;
    vec2 radial=vec2(sin(a),cos(a));
    vec2 side=vec2(radial.y,-radial.x);
    float q=clock*.93+seed+a;
    float beat=sin(q)+.39*sin(2.36*q);
    float shortCord=mod(strand,2.);
    vec3 p=deck.xyz;
    float brightness=.79;
    if(style<2.5){
      // All three components share exactly the same position at their
      // junction. Gusts move the loose ends more than the fixed clasps.
      float r=(.96-.061*shortCord)*deck.w;
      float drop=style<.5?t:style<1.5?1.+t*.16:1.16+t*.28;
      float height=1.62-.57*shortCord+.071*deck.y;
      float phase=q*1.91-3.68*drop;
      p.xz+=radial*r;
      float tension=0.;
      for(int j=0;j<4;j++){
        if(wave[j].w>1.48)continue;
        float age=clamp(wave[j].w-.031*distance(wave[j].xz,p.xz),0.,1.);
        float distanceToWave=distance(p.xyz,wave[j].xyz);
        tension+=sin(3.14159*age)*(1.-smoothstep(.0,spread[j]+6.,distanceToWave));
      }
      float sway=wind*(.41+.18*beat)*drop+.18*sin(phase)*drop;
      float tug=drop*drop*(.19+.17*sin(q)+.44*tension);
      float width=style<.5?.198-.057*shortCord:style<1.5?.014:.083;
      if(style>1.5)width*=.55+.73*sin(t*3.14159);
      float twist=(.36+.38*sin(phase))*drop;
      p.xz+=side*(u*width*cos(twist)+.16*beat*drop)+radial*(tug+u*width*sin(twist));
      p.xz+=vec2(.81,.34)*sway;
      p.y-=.144+drop*height-.107*sway-.08*tug;
      brightness=.74+.29*cos(phase-.6)+.25*tension;
    }else if(style<3.5){
      // Open, comet-like filaments beneath the central cut crystal.
      float angle=a+.46*clock-2.4*t;
      float r=.28+2.31*t+.15*sin(q-3.7*t)+u*.019*sin(3.14159*t);
      p.xz+=vec2(sin(angle),cos(angle))*r;
      p.y-=1.18+(2.3+.42*beat)*t+.17*sin(7.*t+q)-.041*u*sin(3.14159*t);
      brightness=.6+.38*sin(angle+q);
    }else{
      // Low-density mist scallops between chimes, with a clear middle.
      float angle=a+(u+1.)*.3926991;
      float r=.95+1.97*t+.19*t*sin(2.*angle+.56*clock);
      p.xz+=vec2(sin(angle),cos(angle))*r;
      p.y-=.66+3.92*t+.29*sin(angle*3.+q)*t;
      u=angle;
      brightness=.56+.22*beat;
    }
    vec4 v=viewMatrix*vec4(p,1.);
    cloth=vec4(u,t,style,brightness);
    field.x=smoothstep(1.2,4.2,-v.z)*(1.-smoothstep(27.,56.,-v.z));
    field.y=shortCord;
    gl_Position=projectionMatrix*v;
  }`;

const fs=/* glsl */`
  varying vec4 cloth;
  varying vec2 field;
  uniform float clock;
  uniform vec3 dye;
  void main(){
    float u=cloth.x,t=cloth.y,style=cloth.z,light=cloth.w;
    vec3 gilt=vec3(1.91,.96,.21),jade=vec3(.12,1.36,1.25);
    vec3 col;
    float opacity;
    if(style<.5){
      float edge=abs(u);
      vec2 uv=vec2(u,t*5.5);
      // Narrow double piping and a row of woven diamond eyes. Widen
      // the outlines at distance to avoid shimmer on oblique silks.
      float aa=max(.029,fwidth(u)*.58);
      float eye=abs(fract(uv.y)-.5)+edge*.56;
      float line=1.-smoothstep(.03,.03+aa,abs(eye-.34));
      float border=1.-smoothstep(.027,.034+aa,abs(edge-.81));
      float tip=smoothstep(.936,.96,t);
      float bead=1.-smoothstep(.035,.123+aa,eye);
      float motif=max(max(border,tip),max(.7*line,bead));
      vec3 silk=mix(dye,vec3(.011,.25,.32),field.y);
      col=mix(silk*(1.+.27*cos(6.*t+.5*u)),gilt,motif)*light;
      col+=jade*bead;
      opacity=.85;
    }else if(style<1.5){
      col=gilt*light;
      opacity=.84;
    }else if(style<2.5){
      float bands=step(.53,t)*step(t,.62)+step(.86,t);
      col=mix(jade,gilt,bands)*light*(.78+.18*cos(6.28*u));
      opacity=.82;
    }else if(style<3.5){
      col=mix(jade,gilt,field.y)*1.64;
      opacity=sin(3.14159*t)*light;
    }else{
      float d=u*12.+t*3.5-clock*.61;
      float waves=.6+.24*sin(d)+.14*sin(d*2.24);
      col=mix(jade,vec3(.48,.54,1.6),t);
      opacity=.18*waves*light*sin(3.14159*t);
    }
    gl_FragColor=vec4(col,opacity*field.x);
  }`;

export function lotusVeils(clock,decks,leaves){
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    uniforms:{clock,wind:leaves.wind,wave:{value:leaves.wave},spread:{value:leaves.radius},
      dye:{value:new T.Color(0x234890)}},
    vertexShader:vs,fragmentShader:fs
  });
  const mesh=new T.Mesh(geometry(decks),m);
  mesh.frustumCulled=false;mesh.renderOrder=3;
  return mesh;
}
