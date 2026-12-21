/** Clean see-through treatment: scenery standing between the camera and a visible hero thins out smoothly.
    With MSAA the fade is resolved through sample coverage, so there is no screen-door pattern. */
import { shared } from './terrain.js';
export const OCC_HEAD = /* glsl */`uniform vec4 uOcc[4]; uniform float uMsaa; float occIgn(){ return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); }
 float occFade(vec3 p, float lo){
   vec3 delta=p-cameraPosition;
   float f=1.;
   // A third-person tower cutaway can pass through the lens. Fade the
   // near shell too, where the projected hero mask starts too far away.
   // Other views never raise the weight above one.
   if(uOcc[0].w>1.){
     float nearLens=1.-smoothstep(.52,2.4,dot(delta,delta));
     f-=nearLens*smoothstep(1.,1.10,uOcc[0].w);
   }
   for(int i=0;i<4;i++){
     if(uOcc[i].w<=0.||p.y<uOcc[i].y+1.25) continue;
     vec3 a=uOcc[i].xyz+vec3(0.,1.1,0.)-cameraPosition;
     float t=dot(delta,a)/max(dot(a,a),.0001);
     if(t>.08&&t<.965) f=min(f,mix(1.,mix(lo,1.,smoothstep(1.5,3.3,length(delta-a*t))),uOcc[i].w));
   }
   return max(0.,f);
 }
 void occApply(inout vec4 c, float f){ if(f>.995) return; float n=occIgn(); if(uMsaa<.5){ if(f<n) discard; return; } float a=floor(f*4.+n)*.25; if(a<.2) discard; c.a*=a; }`;
export const occUniforms = (u) => { u.uOcc = shared.occ; u.uMsaa = shared.msaa; };
export function occlude(mat, key, lo = 0.16) {
  const prev = mat.onBeforeCompile; mat.alphaToCoverage = true;
  mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); occUniforms(s.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; ${OCC_HEAD}`).replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a=1.; occApply(gl_FragColor, occFade(vWP, ${lo.toFixed(2)}));`); };
  mat.customProgramCacheKey = () => 'occ-' + key; return mat;
}
