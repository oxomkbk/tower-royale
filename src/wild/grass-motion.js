// Both vegetation LODs share the four wind fronts with FallenPetals.
// Offset in view space after instancing, so every patch bends away from the
// contact in world space, independent of the rotation of each grass tuft.
const wind=/*glsl*/`
  uniform vec4 gustOrigin[4],gustRange,footprint;
  varying float vPressure;
  vec3 reactToFoot(vec3 w,float tip){
    vPressure=0.;
    vec2 foot=w.xz-footprint.xy;
    if(dot(foot,foot)>576.||tip<.01)return vec3(0.);
    float power=footprint.w*(1.-smoothstep(.06,1.02,dot(foot,foot)))*
      (1.-smoothstep(.32,1.22,abs(w.y-footprint.z)));
    vec2 push=foot*power*1.67;
    for(int i=0;i<4;i++){
      vec4 hit=gustOrigin[i];
      vec3 d=w-hit.xyz;
      float r=gustRange[i];
      float dd=dot(d,d);
      if(hit.w>.97||dd>r*r)continue;
      float dist=sqrt(dd);
      float age=(hit.w-.04*dist);
      if(age<=0.||age>.63)continue;
      float k=(1.-smoothstep(r*.64,r,dist))*(1.-smoothstep(.11,.62,age));
      float spring=sin(age*11.)*k;
      push+=d.xz*(spring/max(.2,dist));
      vPressure+=max(0.,spring)*tip;
    }
    push*=tip;
    return vec3(clamp(push.x,-1.,1.)*.57,-.27*min(dot(push,push),1.),clamp(push.y,-1.,1.)*.57);
  }
`;

export function bendGrass(foliage,petals){
  const changed=[],materials=new Map();
  const uniforms={gustOrigin:{value:petals.wave},gustRange:{value:petals.radius},
    footprint:{value:petals.stride}};
  foliage.grass.traverse(o=>{
    const base=o.material,near=o.name==='garden-closeup';
    if(!o.isMesh||(!near&&base!==foliage.grassMat))return;
    let m=materials.get(base);
    if(!m){
      m=base.clone();
      m.customProgramCacheKey=()=>near?'wild-grass-near':'wild-grass-field';
      m.onBeforeCompile=(s,renderer)=>{
        base.onBeforeCompile(s,renderer);
        Object.assign(s.uniforms,uniforms);
        s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
          ${wind}`).replace('#include <project_vertex>',`#include <project_vertex>
          vec3 grassPoint=${near?'transformed':'(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz'};
          vec3 bend=reactToFoot(grassPoint,smoothstep(.02,${near?'.43':'.64'},position.y));
          mvPosition.xyz+=mat3(viewMatrix)*bend;
          gl_Position=projectionMatrix*mvPosition;`);
        s.fragmentShader='varying float vPressure;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
            totalEmissiveRadiance+=min(vPressure,1.4)*vec3(.34,.84,.43);`);
      };
      materials.set(base,m);
    }
    changed.push([o,base]);o.material=m;
  });
  return ()=>{
    for(const [o,base] of changed)o.material=base;
    for(const m of materials.values())m.dispose();
  };
}
