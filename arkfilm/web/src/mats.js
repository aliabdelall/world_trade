// Shared uniforms and the material patches: timber (tint, baked occlusion, wetness, planks that fly off), lantern light by position, glowing windows
import * as THREE from 'three'; import { FIN } from './sky.js';
export const U = { time: { value: 0 }, peel: { value: 0 }, level: { value: 0 }, mirror: { value: 0 }, wet: { value: 0 }, lampK: { value: 1 }, lampMode: { value: 0 }, glow: { value: 1 }, flash: { value: 0 }, clay: { value: 0 }, inside: { value: .2 } };
export const LAMPS = /* glsl */`
uniform float lampK, lampMode, time;
float fl(float s){ return .86+.08*sin(time*7.3+s*17.)+.06*sin(time*12.7+s*41.); }
vec3 lamp1(vec3 P, vec3 N, vec3 L, float I, float s){ vec3 d = L-P; float r2 = dot(d, d); return vec3(1., .55, .25)*I*fl(s)*max(0., dot(N, d)*inversesqrt(r2)*.72+.28)/(r2+.12); }
vec3 lamps(vec3 P, vec3 N){          // P in the ship's own frame: lanterns sit on a 5 m rhythm, so light comes from the few nearest ones
  vec3 c = vec3(0.); if (lampK < .01) return c;
  if (lampMode > 1.5) { float z = P.z-20., k = floor(z/12.+.5); for (int i = -1; i <= 1; i++) { float q = k+float(i); if (q < 0.) continue; float zz = 20.+q*12., y = 11.-4.*clamp((zz-13.9)/32.1, 0., 1.)+2.05; for (int s = -1; s <= 1; s += 2) c += lamp1(P, N, vec3(-5.+1.85*float(s), y, zz), 2.6, q*2.+float(s)); }
    c += lamp1(P, N, vec3(-5., 14.6, 13.), 16., 3.); return c*lampK; }
  bool g = lampMode > .5 || (P.y > 10.9 && P.y < 16.5); float base = lampMode > .5 ? 0. : g ? 10.97 : floor(P.y/2.743)*2.743, x0 = floor((P.x+32.5)/5.)*5.-32.5;
  for (int i = -1; i <= 1; i++) { float x = x0+2.62+float(i)*5.; if (lampMode < .5 && abs(x) > 33.) continue;
    if (g) { c += lamp1(P, N, vec3(x, base+3.2, 7.4), 7.5, x); c += lamp1(P, N, vec3(x, base+3.2, -7.4), 7.5, x+3.); c += lamp1(P, N, vec3(x, base+3.7, 0.), 9., x+5.); }
    else { c += lamp1(P, N, vec3(x, base+1.85, 10.), 3.2, x+base); c += lamp1(P, N, vec3(x, base+1.85, 0.), 3.0, x+base+2.); } }
  return c*lampK; }`;
const VD = p => `${p ? '#define PEEL\nattribute vec3 _plk;' : ''}\nvarying vec3 vLP; varying vec3 vWP; uniform float peel; mat3 pM = mat3(1.); vec3 pC = vec3(0.), pO = vec3(0.); float pS = 1.;`;
const VP = `#ifdef PEEL
if (_plk.z > .001 && peel > .001) { float w = peel*1.75-abs(_plk.x)*1.15-(1.-_plk.y)*.22-_plk.z*.28, t = clamp(w/.55, 0., 1.), e = t*t*(3.-2.*t), a = e*(_plk.z-.5)*2.6, b = e*(fract(_plk.z*7.3)-.5)*1.7;
  pM = mat3(cos(a), 0., sin(a), 0., 1., 0., -sin(a), 0., cos(a))*mat3(1., 0., 0., 0., cos(b), sin(b), 0., -sin(b), cos(b)); pS = 1.-smoothstep(.72, 1., t); pC = vec3(_plk.x*70., _plk.y*25., 13.6); pO = vec3(_plk.x*46.*e*e, e*(4.+_plk.z*13.)*(_plk.y-.25), 24.*e*(.6+.7*_plk.z)); }
#endif`;
const VX = `#ifdef PEEL
transformed = pM*(transformed-pC)*pS+pC+pO;
#endif
#include <project_vertex>
{ vec4 q = vec4(transformed, 1.);
#ifdef USE_INSTANCING
q = instanceMatrix*q;
#endif
vLP = q.xyz; vWP = (modelMatrix*q).xyz; }`;
const vert = (s, peel) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n'+VD(peel)).replace('#include <uv_vertex>', '#include <uv_vertex>\n'+VP).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef PEEL\nobjectNormal = pM*objectNormal;\n#endif').replace('#include <project_vertex>', VX); };
export function patch(m, o = {}) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, U, o.uniforms); s.defines = s.defines || {};
    vert(s, o.peel);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FIN}\nvarying vec3 vLP; varying vec3 vWP; uniform float level, mirror, wet, flash, clay, inside, glow;\n${o.inside || o.lamp ? LAMPS : 'uniform float time;'}\nfloat aoV = 1.;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = min(fin(gl_FragColor.rgb), vec3(24.));')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (mirror > .5 && vWP.y > level+.05) discard;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.ao === false ? '' : `aoV = vColor.a; aoV = mix(aoV, aoV*aoV, .35);`}\n${o.wood ? `float lum = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb *= vec3(${o.wood.join()});
        ${o.wet ? 'float wl = 1.-smoothstep(5.2, 8.6, vLP.y+sin(vLP.x*.35)*.35+sin(vLP.x*1.7)*.12); diffuseColor.rgb *= mix(vec3(1.), vec3(.42, .43, .36), wl); diffuseColor.rgb *= 1.-.45*wet;' : ''}` : ''}\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42), clay);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.wood ? `roughnessFactor = clamp(1.02-lum*.9, .55, 1.); ${o.wet ? 'roughnessFactor *= 1.-.52*max(wl, wet);' : ''}` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.inside || o.lamp ? 'vec3 nW = inverseTransformDirection(normal, viewMatrix); reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor)*lamps(vLP, nW)*3.14159*mix(.35, 1., aoV);' : ''}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= aoV; reflectedLight.indirectSpecular *= aoV*aoV; reflectedLight.directDiffuse *= mix(.55, 1., aoV);\n${o.inside ? 'reflectedLight.indirectDiffuse *= inside; reflectedLight.indirectSpecular *= inside;' : ''}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.peel, o.wood, o.wet, o.inside, o.lamp, o.ao, o.key || '']); return m;
}
export function glowMat(peel, k = 1) {        // windows and lantern glass: brightness per pane in vertex red
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.toneMapped = false; patchGlow(m, peel, k); return m;
}
function patchGlow(m, peel, k) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    vert(s, peel);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP, vLP; uniform float level, mirror, glow, time;').replace('#include <color_fragment>', `if (mirror > .5 && vWP.y > level+.05) discard; float q = vColor.r*vColor.r, f = .9+.1*sin(time*6.+vLP.x*3.1+vLP.y*5.7); vec3 h = mix(vec3(1., .30, .07), vec3(1., .56, .24), q); float grime = .75+.25*sin(vLP.x*9.+sin(vLP.y*7.)*2.); diffuseColor.rgb = h*(.25+2.6*q)*f*grime*glow*${k.toFixed(2)};`); };
  m.customProgramCacheKey = () => 'glow'+peel+k;
}
