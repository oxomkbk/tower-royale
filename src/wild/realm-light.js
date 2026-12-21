/** The warning curtain follows the exact radius in the rules. The pale
 * filaments fade at eye height so another fighter stays visible across it. */
import * as T from 'three';

export function storm(clock) {
  const material = new T.ShaderMaterial({
    transparent: true, side: T.DoubleSide, forceSinglePass: true, depthWrite: false,
    uniforms: { clock, danger: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 field;
      void main() {
        vec4 w = modelMatrix * vec4(position,1.);
        field = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 field;
      uniform float clock, danger;
      void main() {
        float range = distance(field,cameraPosition);
        float t = clock, h = field.y;
        vec2 p = field.xz;
        float wave = sin(dot(p,vec2(.53,.86))+.6*t) + sin(dot(p,vec2(-.27,.19))-.8*t);
        float phase = 2.85*p.x + 1.79*p.y + wave + .075*h + .29*sin(t-h*.48);
        float curtain = .5 + .5*sin(phase);
        float pulse = .5 + .5*sin(h*1.11 - t*1.89 + wave*.92);
        float rays = smoothstep(.81,.99,curtain) * (.24 + .76*pulse);
        float halo = .65 + .25*wave;
        float foot = h - (.28 + .11*wave);
        float ground = exp(-abs(foot)*.98);
        float filament = exp(-abs(foot)*21.) + .45*exp(-abs(foot-.21)*28.);
        float crest = h - 11. - wave*1.43 - sin(.38*p.y+.47*t)*1.55;
        float corona = exp(-abs(crest)*1.3);
        vec3 violet = mix(vec3(.31,.16,1.52),vec3(.89,.052,.43),danger);
        vec3 azure = mix(vec3(.10,.81,1.53),vec3(1.7,.31,.071),danger);
        vec3 color = mix(violet,azure,.17+.33*curtain+.21*halo+.23*pulse);
        color += vec3(.83,.85,1.32)*(filament + corona*.35);
        float alpha = .095 + .092*curtain + .19*rays + .26*ground + .34*filament + .105*corona;
        alpha *= smoothstep(.55,2.28,range)*(1.-smoothstep(1.7,8.5,crest));
        alpha *= 1.-.74*smoothstep(27.,75.,range);
        gl_FragColor = vec4(color,alpha);
      }`
  });
  const mesh = new T.Mesh(new T.CylinderGeometry(1, 1, 28, 192, 1, true), material);
  mesh.renderOrder = 1;
  return mesh;
}

// A vertical shaft, soft lantern halo and rising fireflies at each active
// pickup. One blended draw, animation stays on the GPU.
export function sparks(clock) {
  const positions = [], indices = [];
  for (let i = 0; i < 11; i++) {
    positions.push(-1,-1,i, 1,-1,i, 1,1,i, -1,1,i);
    const j = 4 * i;
    indices.push(j,j+1,j+2, j,j+2,j+3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock;
      varying vec2 coord;
      varying vec3 ink;
      varying float alpha;
      varying float shape;
      void main() {
        float i = position.z;
        vec3 p = instanceMatrix[3].xyz;
        float seed = p.x*2.8 + p.z*4.3;
        float dist = distance(p,cameraPosition);
        coord = position.xy;
        ink = instanceColor;
        shape = i;
        alpha = smoothstep(.62,2.,dist) * (1. - smoothstep(28.,44.,dist));
        vec2 size;
        if (i < .5) {
          p.y += .20 + (1.+coord.y) * 1.86;
          size = vec2(.085+dist*.0015,0.);
          alpha *= .42;
        } else if (i < 1.5) {
          p.y += .84 + .08*sin(seed+clock*2.);
          size = vec2(.82);
          alpha *= .47;
        } else {
          float life = fract(i*.618 + clock*(.36+.05*sin(i*4.)) + seed);
          float a = seed + i*3.9 + 1.8*life;
          p += vec3(sin(a)*(.46-.18*life),.25+life*1.73,cos(a)*(.46-.18*life));
          size = vec2(.035,.063)*(1.+.021*dist);
          alpha *= sin(life*3.14159);
          ink = instanceColor*1.29 + vec3(.53,.35,.16);
        }
        vec4 v = viewMatrix * vec4(p,1.);
        v.xy += size*coord;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 coord;
      varying vec3 ink;
      varying float alpha;
      varying float shape;
      void main() {
        float light;
        if (shape < .5) {
          float q = 1.-abs(coord.x);
          light = q*q*q * (1.-smoothstep(-.97,1.,coord.y));
        } else {
          float q = max(0.,1.-dot(coord,coord));
          light = q*q*q;
        }
        gl_FragColor = vec4(ink,alpha*light);
      }`
  });
  return { geometry, material };
}
