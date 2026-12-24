/** Limit cutaways to geometry between the hero and the lens. All solid
 * surfaces keep their shadow passes, walkability and projectile collision. */
export function cutaway(shader,shoulder){
  shader.uniforms.uShoulder={value:shoulder};
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLensPosition;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvLensPosition=mvPosition.xyz;');
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLensPosition; uniform vec3 uShoulder;')
    .replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        // Camera-to-shoulder capsule. The ground beneath a standing hero
        // stays solid, even when looking down from over a deck.
        vec3 rayToHero=(viewMatrix*vec4(uShoulder,1.)).xyz;
        float atHero=dot(vLensPosition,rayToHero)/max(.01,dot(rayToHero,rayToHero));
        if(atHero<1.12){
          float above=dot(vLensPosition-rayToHero,viewMatrix[1].xyz);
          float radius=length(vLensPosition-rayToHero*clamp(atHero,0.,1.));
          float mask=smoothstep(-1.,-.54,above)*(1.-smoothstep(.97,1.12,atHero));
          float hole=mask*(1.-smoothstep(1.16,2.16,radius));
          hole=max(hole,1.-smoothstep(.64,1.22,length(vLensPosition)));
          float pixel=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(pixel<hole)discard;
        }
      `);
}

// The grove also renders in the lobby. Keep its original shared materials
// intact and bind the specialisation only for the third-person session.
export function rockCutaways(group,shoulder){
  const cache=new Map(),previous=new Map();
  for(const mesh of group?.children||[]){
    const original=mesh.material;
    // The moss ledges on the river bank share neither material nor normal
    // map packing with the scanned boulders. Preserve both shader variants.
    const shale=mesh.geometry?.userData?.shale;
    if(!mesh.isInstancedMesh||!shale&&original?.customProgramCacheKey?.()!=='rock')continue;
    if(!cache.has(original)){
      const local=original.clone();
      local.customProgramCacheKey=()=>shale?'wild-shale':'wild-rock';
      local.onBeforeCompile=(shader,renderer)=>{
        original.onBeforeCompile(shader,renderer);
        cutaway(shader,shoulder);
      };
      cache.set(original,local);
    }
    previous.set(mesh,original);
    mesh.material=cache.get(original);
  }
  return ()=>{
    for(const [mesh,original] of previous)mesh.material=original;
    for(const material of cache.values())material.dispose();
  };
}
