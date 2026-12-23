// Everything that is not the machine: studio reflections, water full of falling snow, the wake, the seabed and the wreck
import * as THREE from 'three';
import { CONES } from './post.js';
import { finish } from './machine.js';
export function studio(renderer) {    // reflections come from soft boxes, never from a dark room (skill: "a dim environment map")
  const s = new THREE.Scene(), box = (w, h, p, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float y = normalize(p).y; gl_FragColor = vec4(mix(vec3(.002,.005,.008), vec3(.03,.07,.095), smoothstep(-.3,1.,y)), 1.); }' })));
  box(9, 5, [-4, 12, 5], 0xeaf4ff, 7); box(2.2, 12, [-13, 3, 7], 0xdfeeff, 3.2); box(1.2, 14, [9, 4, 13], 0xd4e6f8, 2.6); box(12, 3, [12, 7, -10], 0xa9cbe8, 4); box(1, 9, [-9, 1, -12], 0xb9d6f0, 2.6); box(7, .7, [-10, -5, 6], 0xffe2b8, 1.2);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .012).texture; g.dispose(); return t;
}
const LIT = `uniform vec3 cPos[${CONES}], cDir[${CONES}], cCol[${CONES}]; uniform vec2 cCos[${CONES}];
vec3 lit(vec3 p){ vec3 s = vec3(0.); for (int i = 0; i < ${CONES}; i++) { vec3 l = p-cPos[i]; float r = length(l); s += cCol[i]*smoothstep(cCos[i].x, cCos[i].y, dot(l/r, cDir[i]))/(r*r+.12)*exp(-r*vec3(.2,.1,.085)); } return s; }`;
export function snow(n, cones, box = 11) {     // marine snow: always round the camera, lit only where light really falls
  const g = new THREE.BufferGeometry(), a = new Float32Array(n*3), b = new Float32Array(n*2); for (let i = 0; i < n; i++) { a[i*3] = Math.random()*box; a[i*3+1] = Math.random()*box; a[i*3+2] = Math.random()*box; b[i*2] = Math.random(); b[i*2+1] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(b, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...cones, time: { value: 0 }, h: { value: 800 }, amb: { value: 1 }, drift: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec2 rnd; uniform float time, h, amb; uniform vec3 drift; varying vec3 vC; varying float vS; ${LIT}
      void main(){ vec3 p = position-drift; p.y -= time*(.035+.05*rnd.x); p += .12*vec3(sin(time*.31+rnd.x*40.), sin(time*.23+rnd.y*30.), cos(time*.27+rnd.x*20.)); vec3 c = cameraPosition; p = mod(p-c, ${box.toFixed(1)})-${(box/2).toFixed(1)}+c;
        vec4 mv = viewMatrix*vec4(p, 1.); float d = -mv.z, sz = .0034+.011*pow(rnd.y, 6.); float px = sz*h/max(d, .05), blur = clamp(1.1/d, 0., 3.)*2.2, tot = max(px+blur, 1.4); vS = blur/(px+blur);
        gl_PointSize = min(tot, 46.); gl_Position = projectionMatrix*mv; float e = px*px/(tot*tot); vC = (lit(p)*2.2+vec3(.05,.085,.10)*amb)*min(e*1.6+.02, 1.)*smoothstep(${(box/2).toFixed(1)}, ${(box/2-2).toFixed(1)}, length(p-c))*smoothstep(.15,.6,d); }`,
    fragmentShader: `varying vec3 vC; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = mix(exp(-r*r*3.5), smoothstep(1., .82, r)*(.65+.35*r), vS); gl_FragColor = vec4(vC*a, 1.); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
export function wake(n) {     // bubbles torn off the blades; one emitter per thruster, in Blender axes under the rig
  const g = new THREE.BufferGeometry(), a = new Float32Array(n*3), b = new Float32Array(n*4); for (let i = 0; i < n; i++) { const e = i%5 ? 0 : i%2 ? 1 : 2; a.set(e ? [1.42, e === 1 ? 1.68 : -1.68, 0] : [2.78, 0, 0], i*3); b.set([Math.random(), Math.random(), Math.random(), e ? .36 : .5], i*4); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('r', new THREE.BufferAttribute(b, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, k: { value: 0 }, h: { value: 800 } },
    vertexShader: `attribute vec4 r; uniform float time, k, h; varying float vA; void main(){ float l = fract(r.x+time*(.16+.22*r.z)), a = r.y*6.283+l*7.-time*2.; float R = r.w*sqrt(r.z)*(1.-.25*l)+l*l*.35; vec3 p = position+vec3(l*(1.2+2.6*k)*(.7+.6*r.y), cos(a)*R, sin(a)*R+l*l*.7);
      vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; float s = (.004+.015*pow(r.y, 6.))*h/-mv.z; gl_PointSize = clamp(s, 1.6, 40.); vA = smoothstep(0., .05, l)*pow(1.-l, 1.4)*k*min(1., s*s/2.5); }`,
    fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q)*2.; float rim = smoothstep(1., .85, r)*(.16+.84*pow(r, 5.)), hi = smoothstep(.22, .0, length(q-vec2(-.15,-.2))); gl_FragColor = vec4((vec3(.35,.60,.72)*rim+vec3(1.4)*hi)*vA*.5, 1.); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
export function seabed(tex) {
  const N = innerWidth < 900 ? 170 : 260, L = 64, g = new THREE.PlaneGeometry(L, L, N, N); g.rotateX(-Math.PI/2);
  const h = (x, z) => { const f = (a, b, s, k) => Math.sin(x*a+s)*Math.sin(z*b+s*1.7)*k; const mound = .75*Math.exp(-(((x+16)/9.5)**2+((z)/4.6)**2)); return f(.21,.17,1,.28)+f(.47,.39,4,.13)+f(1.1,.9,2,.05)+mound*(.7+.3*Math.sin(x*.9)*Math.sin(z*1.1)); };
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); for (const k in tex) { tex[k].wrapS = tex[k].wrapT = THREE.RepeatWrapping; tex[k].repeat.set(20, 20); tex[k].anisotropy = 8; } tex.map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ ...tex, color: 0x8f8a7c, roughness: 1, normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: .22 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <map_fragment>', `vec3 A = texture2D(map, vMapUv).rgb, B = texture2D(map, vMapUv*.173+.3).rgb; diffuseColor.rgb *= mix(A, B, .45)*(.55+.9*texture2D(map, vMapUv*.041).g); vec2 wk = vW.xz-vec2(-16., 0.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.05,.56,.32), .75*exp(-dot(wk*vec2(.11,.24), wk*vec2(.11,.24))));`); };
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.h = h; return o;
}
export function wreckage(sec, bed, aniso) {
  const g = new THREE.Group(), W = new THREE.Group(); W.rotation.set(-Math.PI/2, 0, 0); const tilt = new THREE.Group(); tilt.add(W); tilt.position.set(-7.6, -1.0, -.4); tilt.rotation.set(.20, -.30, .035, 'YXZ'); g.add(tilt);
  for (const n of ['shell', 'bones']) for (const q of sec[n]) { const mt = finish(q.material, aniso, 1.3, .5); mt.side = THREE.DoubleSide; mt.envMapIntensity = .35; const m = new THREE.Mesh(q.geometry, mt); m.castShadow = m.receiveShadow = true; W.add(m); }
  let seed = 5; const R = () => (seed = (seed*16807)%2147483647)/2147483647, h = bed.userData.h;
  ['rock0', 'rock1', 'rock2'].forEach(n => { for (const q of sec[n]) { const c = 46, m = new THREE.InstancedMesh(q.geometry, finish(q.material, aniso, 2.2, .5), c), M = new THREE.Matrix4(); q.material.envMapIntensity = .25; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    for (let i = 0; i < c; i++) { const x = -22+R()*30, side = R() < .5 ? -1 : 1, z = side*(2.2+R()*11), s = .05+.62*Math.pow(R(), 4); M.compose(new THREE.Vector3(x, h(x, z)+s*.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+R()*.5, 0, R()*6.3)), new THREE.Vector3(s, s*(.7+R()*.5), s*(.6+R()*.6))); m.setMatrixAt(i, M); } g.add(m); } });
  return g;
}
