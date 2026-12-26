// Shared vertex-shader gait for the ark's animals (three r180). No skeletons: everything is driven by the
// custom attributes baked into the GLBs, so a species can be drawn with one InstancedMesh.
//   _rig  vec4 = leg weight 0..1, phase offset (cycles), foot/hip x (m), hip height (m)
//   _body vec2 = head+neck weight 0..1, tail weight 0..1
//   _wing float = signed, 0 at the body, +1/-1 at the tips (sign of z)
// Model space: metres, Y up, facing +X, soles at y = 0.
import * as THREE from 'three';

const GAIT = /* glsl */`
#ifndef ARK_GAIT
#define ARK_GAIT
attribute vec4 _rig; attribute vec2 _body;
#ifdef USE_INSTANCING
attribute vec4 aAnim;
#else
uniform vec4 aAnim;
#endif
uniform float uTime; uniform vec4 uGait; uniform vec4 uPivot; uniform vec4 uMove;
// uGait = half step (m), stance fraction, cycles per second, hip height | uPivot = head x,y, tail x,y | uMove = nod, sway, idle, body bob
vec2 arkRot(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
void arkWalk(inout vec3 p, inout vec3 n){
  float walk = aAnim.y, w = _rig.x, base = aAnim.x + uTime*uGait.z, hipH = uGait.w, turn = 0.0;
  float seed = aAnim.x*6.2832;
  float legK = 1.0 - w;                                   // how much a vertex belongs to the trunk
  vec3 q = p;
  if (w > 0.0) {
    float hy = _rig.w, D = uGait.y, cyc = fract(base + _rig.y), S = uGait.x*aAnim.z*walk, xf, lift = 0.0;
    if (cyc < D) xf = mix(S, -S, cyc/D);                  // planted: the sole moves back at constant speed
    else { float u = (cyc - D)/(1.0 - D), m = -2.0*S*(1.0 - D)/D, u2 = u*u, u3 = u2*u;
           xf = (2.0*u3 - 3.0*u2 + 1.0)*(-S) + (u3 - 2.0*u2 + u)*m + (3.0*u2 - 2.0*u3)*S + (u3 - u2)*m;
           lift = sin(3.14159*u); lift *= lift*walk*min(1.0, .4 + .6*aAnim.z); }
    float th = atan(xf, hy*.92), t = p.y/hy, front = step(0.02, _rig.z);
    vec2 r = vec2(p.x - _rig.z, p.y - hy); float a, sum = 0.0;
    // joints, lowest first: fetlock/ankle, carpus/hock, elbow/stifle
    float knee = mix(.26, -.92, front)*lift, stif = mix(-.62, .14, front)*lift;
    float foot = -th*.95 - (knee + stif)*.45 - .38*lift;
    a = foot*(1.0 - smoothstep(.04, .17, t)); r.y += hy*.9;  r = arkRot(r, a*w); r.y -= hy*.9;  sum += a;
    float kh = mix(.40, .45, front);
    a = knee*(1.0 - smoothstep(kh - .12, kh + .12, t)); r.y += hy*(1.0 - kh); r = arkRot(r, a*w); r.y -= hy*(1.0 - kh); sum += a;
    a = stif*(1.0 - smoothstep(.56, .84, t)); r.y += hy*.3; r = arkRot(r, a*w); r.y -= hy*.3; sum += a;
    r.y *= 1.0 + w*(1.0/cos(th) - 1.0);                   // keeps planted soles on y = 0
    r = arkRot(r, th*w); sum += th;
    q.xy = r + vec2(_rig.z, hy); turn = sum*w;
  }
  float ph = base*6.2832, up = clamp(p.y/hipH, 0.0, 1.0), slow = uTime*(1.1 + .25*sin(seed*3.0)) + seed;
  float rise = legK*smoothstep(.35, 1.0, up + legK*.2);
  q.y += rise*hipH*uMove.w*sin(ph*2.0 + .9)*walk;
  q.z += up*hipH*(.010*sin(ph)*walk + .012*uMove.z*sin(slow*.43)*(1.0 - walk));       // weight shift, soles stay put
  float chest = legK*smoothstep(.5, .9, up)*(1.0 - _body.x)*(1.0 - _body.y);
  q.z *= 1.0 + .012*uMove.z*chest*sin(slow*1.7); q.y += .0035*uMove.z*hipH*chest*sin(slow*1.7);
  if (_body.x > 0.0) {                                    // neck bends along its length: nod, then look
    float nod = _body.x*(uMove.x*sin(ph*2.0 - .5)*walk + .03*uMove.z*sin(slow*.61 + 1.0));
    q.xy = arkRot(q.xy - uPivot.xy, nod) + uPivot.xy; turn += nod;
    float yaw = _body.x*(aAnim.w + .05*uMove.z*sin(slow*.37)*(1.0 - .6*walk));
    vec2 v = arkRot(vec2(q.x - uPivot.x, -q.z), yaw); q.x = v.x + uPivot.x; q.z = -v.y;
    n.xy = arkRot(n.xy, turn); v = arkRot(vec2(n.x, -n.z), yaw); n.x = v.x; n.z = -v.y;
  } else n.xy = arkRot(n.xy, turn);
  if (_body.y > 0.0) q.z += _body.y*hipH*uMove.y*mix(sin(slow*.8 - _body.y*1.6)*sin(slow*.23 + 1.0), sin(ph - _body.y*1.4), walk*.7);
  p = q;
}
#endif`;

const FLY = /* glsl */`
#ifndef ARK_FLY
#define ARK_FLY
attribute float _wing;
#ifdef USE_INSTANCING
attribute vec4 aAnim;
#else
uniform vec4 aAnim;
#endif
uniform float uTime; uniform vec4 uWing;                  // root half width, hinge y, half span, beats per second
vec2 arkRot(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
void arkFly(inout vec3 p, inout vec3 n){                  // aAnim = phase, flap amount (0 = glide), flap size, bank (rad)
  float ph = (aAnim.x + uTime*uWing.w)*6.2832, f = aAnim.y*aAnim.z, w = abs(_wing), sg = sign(_wing);
  float inner = .52*f*cos(ph) + .06*f, up = max(0.0, sin(ph));          // down-stroke while sin > 0
  float outer = f*(.42*cos(ph - .95) - .16) - .05*(1.0 - f) + .02*sin(ph*.21);
  vec2 r = vec2(abs(p.z) - uWing.x, p.y - uWing.y); float arm = .42*uWing.z, a2 = outer*smoothstep(.30, .62, w), a1 = inner*smoothstep(0.0, .16, w);
  if (w > 0.0) {
    r.x -= arm; r = arkRot(r, a2); r.x += arm; r = arkRot(r, a1);
    p.z = sg*(r.x + uWing.x); p.y = r.y + uWing.y;
    p.x += w*w*uWing.z*(.10*f*sin(ph + .5));                            // tips sweep forward on the way down
    vec2 m = arkRot(vec2(n.z*sg, n.y), a1 + a2); n.z = m.x*sg; n.y = m.y;
  }
  p.y -= uWing.z*.07*f*cos(ph - .25);                                   // body rises against the stroke
  vec2 b = arkRot(vec2(-p.z, p.y), aAnim.w); p.z = -b.x; p.y = b.y; b = arkRot(vec2(-n.z, n.y), aAnim.w); n.z = -b.x; n.y = b.y;
}
#endif`;

function patch(material, uniforms, src, fn) {
  const depth = material.isMeshDepthMaterial || material.isMeshDistanceMaterial, prev = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    let v = shader.vertexShader.replace('#include <common>', '#include <common>\n' + src);
    if (depth) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 arkN = vec3(0.0, 1.0, 0.0); ${fn}(transformed, arkN);`);
    else v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 arkP = position; ${fn}(arkP, objectNormal);`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = arkP;');
    shader.vertexShader = v;
  };
  const key = material.customProgramCacheKey ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => key + '|' + fn;
  return material;
}
export const patchWalk = (material, uniforms) => patch(material, uniforms, GAIT, 'arkWalk');
export const patchFly = (material, uniforms) => patch(material, uniforms, FLY, 'arkFly');

/** Uniforms for one species. `entry` is its record in cast.json, `uTime` a shared { value: seconds }. */
export function walkUniforms(entry, uTime = { value: 0 }) {
  const V = (...a) => new THREE.Vector4(...a), one = { value: V(0, 0, 1, 0) };
  if (entry.flies) { const w = entry.wing; return { uTime, uWing: { value: V(w.root, w.hinge_y, w.half_span, w.beats_hz) }, aAnim: one }; }
  const g = entry.gait; return { uTime, uGait: { value: V(g.half_step_m, g.stance, g.cycles_hz, g.hip_m) }, uPivot: { value: V(...g.head, ...g.tail) }, uMove: { value: V(g.nod, g.sway, 1, g.bob) }, aAnim: one };
}

/** Ready InstancedMesh (colour + shadow materials patched) from a loaded GLB scene. Returns { mesh, anim, uniforms }.
 *  anim is the InstancedBufferAttribute aAnim: setXYZW(i, phase, walk, stride, look) then needsUpdate = true. */
export function makeHerd(scene, entry, count, uTime) {
  let src; scene.traverse(o => { if (o.isMesh && !src) src = o; });
  const uniforms = walkUniforms(entry, uTime), p = entry.flies ? patchFly : patchWalk, geo = src.geometry.clone();
  const anim = new THREE.InstancedBufferAttribute(new Float32Array(count*4), 4); anim.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i++) anim.setXYZW(i, (i*.377) % 1, 0, 1, 0);
  geo.setAttribute('aAnim', anim);
  const cut = { alphaTest: src.material.alphaTest || 0, map: src.material.alphaTest ? src.material.map : null, side: src.material.side };
  const mesh = new THREE.InstancedMesh(geo, p(src.material.clone(), uniforms), count);
  mesh.customDepthMaterial = p(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...cut }), uniforms);
  mesh.customDistanceMaterial = p(new THREE.MeshDistanceMaterial(cut), uniforms);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, anim, uniforms };
}
