import * as T from 'three';

const tau=Math.PI*2;
const smooth=T.MathUtils.smoothstep;

// Gold filigree, lacquer and polished highlights share one mipmapped plate.
// Draw in a 1024-unit workshop space, centred on the figure. The silhouettes
// are cut specifically for each weapon; only the outer graduation is shared.
function engraving(id,lite){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=lite?512:1024;
  const c=canvas.getContext('2d');
  c.fillRect(0,0,canvas.width,canvas.height);
  c.scale(canvas.width/1024,canvas.height/1024);
  c.translate(512,512);
  c.lineJoin=c.lineCap='round';
  c.globalCompositeOperation='lighter';
  const etch='#f00',enamel='#090',rim='#00f';
  function path(p,w=3,color=etch,fill){
    const a=new Path2D(p);
    if(fill){c.fillStyle=fill;c.fill(a)}
    c.strokeStyle=color;c.lineWidth=w;c.stroke(a);
  }
  function arc(x,y,r,w=3,color=etch,from=0,to=tau){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.arc(x,y,r,from,to);c.stroke();
  }
  function star(x,y,w,h,color=rim){
    c.fillStyle=color;c.beginPath();
    c.moveTo(x,y-h);c.quadraticCurveTo(x+w*.19,y-h*.13,x+w,y);
    c.quadraticCurveTo(x+w*.19,y+h*.13,x,y+h);
    c.quadraticCurveTo(x-w*.19,y+h*.13,x-w,y);
    c.quadraticCurveTo(x-w*.19,y-h*.13,x,y-h);c.fill();
  }
  function repeat(n,step,f){
    for(let i=0;i<n;i++){c.save();c.rotate(step*i);f(i);c.restore()}
  }
  function mirror(f){
    f();c.save();c.scale(-1,1);f();c.restore();
  }
  // Outer rule and twelve stations of the armillary.
  arc(0,0,356,2,rim);arc(0,0,363,4);arc(0,0,429,2);
  repeat(144,tau/144,i=>{
    if(i%12===0){
      arc(0,-395,14,2);star(0,-395,12,30);return;
    }
    const l=i%3===0?23:9;
    c.fillStyle=i%3?etch:rim;c.fillRect(-1.65,-416,3.3,l);
  });
  repeat(12,tau/12,()=>{
    arc(0,0,442,5,etch,.04,.35);arc(0,0,448,2,rim,.12,.44);
    arc(0,0,379,2,etch,.065,.455);
    path('M-71 -426 Q-15 -425 0 -472 Q15 -425 71 -426 L0 -441Z',2,etch,enamel);
    star(0,-464,6,27);arc(0,-413,3,4,rim);
  });
  const patterns={
    jianchen(){
      repeat(9,tau/9,()=>{
        path('M0 -493 L14 -337 L9 -274 L-9 -274 L-14 -337Z',4,etch,enamel);
        path('M0 -477 L0 -307 M-15 -317 L0 -292 L15 -317',3,rim);
        path('M0 -246 L-23 -278 Q-65 -288 -72 -244 Q-45 -271 -14 -249 L0 -231 L14 -249 Q45 -271 72 -244 Q65 -288 23 -278Z',3,etch,enamel);
        star(0,-269,11,34);
        path('M22 -316 Q66 -342 77 -290 Q66 -318 35 -312 Q104 -301 75 -230',2,rim);
      });
    },
    lingxiao(){
      // Paired dragon crests and trailing cloud scrolls.
      repeat(4,Math.PI/2,()=>{
        path('M-230 -278 Q-164 -392 -59 -382 L-147 -413 Q-33 -420 42 -376 L103 -367 L148 -327 L194 -313 L212 -277 L150 -285 L133 -268 L130 -298 L61 -295 L113 -244 L34 -272 L10 -253 L14 -286 Q-49 -267 -88 -224 Q-88 -266 -51 -288 Q-166 -259 -193 -178 Q-208 -249 -109 -303 Q-170 -307 -230 -278Z',4,etch,enamel);
        path('M68 -336 Q-2 -458 -113 -463 L-60 -437 Q-159 -461 -218 -414 Q-107 -442 -15 -380 M-17 -342 Q-109 -394 -210 -334 M82 -322 L111 -312 L100 -306Z',3,rim);
        star(99,-315,24,10);
        path('M171 -296 C177 -239 92 -237 62 -195 S-18 -187 4 -162 M171 -291 Q215 -188 114 -161',3,rim);
      });
    },
    yueying(){
      repeat(2,Math.PI,()=>{
        path('M-311 154 C-218 347 139 375 276 86 C306 405 -223 498 -311 154Z',4,etch,enamel);
        path('M-275 214 Q2 495 261 146 M-124 304 Q8 379 124 297',3,rim);
        repeat(7,.113,i=>{
          c.rotate(-.339);const l=i===3?118:93;
          path(`M0 -354 Q-42 -388 0 ${-354-l} Q42 -388 0 -354Z`,3,etch,enamel);
          star(0,-391,6,35);
        });
      });
      repeat(8,tau/8,()=>{star(0,-231,11,38);arc(0,-274,6,3)});
    },
    zhuguang(){
      mirror(()=>{
        repeat(9,.172,i=>{
          c.rotate(.27);
          path('M0 -198 C-9 -254 -110 -296 -35 -479 C-34 -387 73 -345 0 -198Z',3,etch,enamel);
          path('M0 -198 Q27 -338 -34 -467 M-45 -388 L-10 -350 L6 -395',3,rim);
          if(i%2===0){arc(-8,-328,12,3,rim);star(-8,-328,8,27)}
        });
        path('M0 -264 L34 -331 L0 -488 L0 -259 Q27 -207 98 -208 Q27 -234 0 -264Z',4,etch,enamel);
      });
    },
    leisun(){
      repeat(6,tau/6,()=>{
        path('M30 -493 L-71 -328 L-11 -340 L-77 -205 L77 -372 L13 -357Z',5,etch,enamel);
        path('M12 -429 L-42 -344 M32 -339 L-40 -257 M118 -382 L152 -331 L122 -273 L91 -324Z',3,rim);
        arc(121,-326,13,4,rim);star(121,-326,13,33);
        path('M112 -305 L73 -240 L30 -227 L74 -216 L-18 -156',3,etch);
      });
    },
    zhenyue(){
      repeat(4,Math.PI/2,()=>{
        path('M-274 -231 L-203 -290 L-154 -277 L-94 -390 L-70 -363 L0 -479 L50 -390 L73 -401 L112 -335 L149 -366 L221 -265 L254 -275 L274 -231 L132 -237 L0 -281 L-123 -238Z',4,etch,enamel);
        path('M-161 -275 L-92 -353 L-112 -285 L0 -442 L-23 -352 L0 -368 L-10 -322 L57 -300 M78 -394 L59 -359 L101 -330 M150 -356 L134 -315 L149 -311 L128 -274 L210 -259',4,rim);
        path('M-205 -223 H-150 V-206 H-95 V-240 H-48 V-220 H-75 M205 -223 H150 V-206 H95 V-240 H48 V-220 H75',4,etch);
        star(0,-250,24,31);
      });
    }
  };
  patterns[id]();
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=lite?1:4;
  return map;
}

const vertexShader=`
  uniform bool ground;
  varying vec2 st;
  void main(){
    st=uv*2.-1.;
    vec3 p=position;
    if(!ground)p.z+=.19*dot(st,st);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragmentShader=`
  uniform sampler2D plate;
  uniform bool ground;
  uniform vec3 metal,ink,shadow;
  uniform float crest,phase,light,win,opening,fracture;
  varying vec2 st;
  void main(){
    if(ground){
      vec3 glyph=texture2D(plate,st*.5+.5).rgb;
      float a=max(glyph.r,max(glyph.b,glyph.g*.55));
      gl_FragColor=vec4(1.75*metal+ink*glyph.g,crest*a);
      return;
    }
    float radius=length(st);
    if(radius>1. || radius<.245)discard;
    // Split the cold seal into unequal, independently dropping pieces.
    // A radial seam keeps the engraved marks on each plate rigid.
    float angle=atan(st.x,st.y)/3.141593;
    float sweep=abs(angle);
    vec2 p=st*.5+.5;
    float shell=1.;
    if(win<.5){
      float wedge=angle*9.+.19*sin(radius*22.+angle*17.);
      float chip=fract(floor(wedge)*.61803);
      float edge=abs(fract(wedge)-.5);
      shell=(1.-smoothstep(.46,.499,edge))*(.56+.44*chip);
      p.y+=fracture*(chip*chip*.122-.014);
      p.x-=fracture*sign(st.x)*(.45-chip)*.093;
    }
    vec3 glyph=texture2D(plate,p).rgb;
    float travel=mix(sweep,1.-sweep,win);
    float wash=opening*1.22-travel;
    float reveal=smoothstep(.0,.22,wash);
    float tracer=1.-smoothstep(.0,.19,abs(wash-.1));
    vec3 halo=texture2D(plate,p,4.).rgb;
    float glint=1.-smoothstep(.0,.09,abs(radius-.87+.159*sin(phase+st.x*4.1+st.y)));
    float line=max(glyph.r,glyph.b);
    float fog=smoothstep(.28,.61,radius)*(1.-smoothstep(.65,.93,radius))*.22;
    float haze=dot(halo,vec3(.48,.22,.33));
    float a=clamp(.85*line+.76*glyph.g+.5*haze+fog,.0,1.);
    vec3 lacquer=mix(shadow*.38,ink*1.48,smoothstep(.52,.94,radius));
    vec3 base=metal*(1.72*glyph.r+.26*haze)+lacquer*(glyph.g+.93*haze+.15)
      +mix(ink,vec3(1.,.95,.85),.48)*glyph.b*2.12;
    base+=light*(tracer*1.6+glint)*line*(metal+vec3(.46));
    gl_FragColor=vec4(base,crest*a*reveal*shell);
  }`;

// Condense before the strike, then open a second time as the lens widens.
// The low-opacity remainder is transferred to the floor at report time.
export class CourtSeal {
  constructor(scene,id,won,lite,scheme){
    this.plate=engraving(id,lite);
    this.won=won;
    const metal=new T.Color(won?0xffb846:0x99c8f4);
    this.u={
      ground:{value:false},plate:{value:this.plate},metal:{value:metal},ink:{value:scheme.c},shadow:{value:scheme.shade},
      fracture:{value:0},
      win:{value:+won},light:{value:1},opening:{value:0},crest:{value:0},phase:{value:0}
    };
    const mat=new T.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,vertexShader,fragmentShader});
    this.dial=new T.Mesh(new T.PlaneGeometry(2.5,2.5,12,12),mat);
    this.dial.renderOrder=-7;
    this.dial.rotation.order='YXZ';
    this.dial.position.set(0,won?1.14:1.03,-.91);
    this.floor=new T.Mesh(new T.PlaneGeometry(2.88,2.88),new T.ShaderMaterial({
      uniforms:{...this.u,ground:{value:true},crest:{value:0}},vertexShader,fragmentShader,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    this.floor.rotation.x=-Math.PI/2;this.floor.position.y=.015;
    scene.add(this.dial,this.floor);
  }
  frame(t,h,glow,answer,azimuth){
    const {dial,floor,u,won}=this;
    const first=smooth(t,0,.43)*(1-smooth(h,-.19,.53));
    const late=smooth(t,2.81,3.48);
    const rest=smooth(t,3.55,4.44);
    const shock=smooth(h,-.1,.12)*(1-smooth(h,.2,.81));
    u.crest.value=(.49*first+.12*shock+.72*answer+.16*late*(1-rest))*(.79+.21*glow);
    dial.visible=u.crest.value>.006;
    if(dial.visible){
      u.phase.value=t*3.1;u.light.value=glow;
      u.fracture.value=t<2?smooth(t,.2,.91):.23+.77*smooth(t,3.13,4.29);
      u.opening.value=t<2?smooth(t,0,.68):late;
      const r=.72+.18*smooth(t,.04,.57)+.14*shock-.36*smooth(h,.3,.88)+.46*late;
      dial.scale.setScalar(r*(won?1:.91));
      const turn=azimuth*.013;
      dial.rotation.y=turn;
      dial.position.x=-.91*Math.sin(turn);dial.position.z=-.91*Math.cos(turn);
      dial.rotation.z=(won?1:-1)*(.19*(1-smooth(t,.04,1.31))-.14*(1-late));
    }
    floor.rotation.z=t*(won?.13:-.077);
    floor.scale.setScalar(.55+.45*smooth(t,0,1.06)+.11*answer);
    floor.material.uniforms.crest.value=(won?.42:.31)+glow*(.29*shock+.31*answer)-rest*.12;
  }
  dispose(){
    this.plate.dispose();
    this.floor.geometry.dispose();this.floor.material.dispose();
    this.dial.geometry.dispose();this.dial.material.dispose();
  }
}
