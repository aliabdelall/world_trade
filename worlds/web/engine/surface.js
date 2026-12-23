// Baked surfaces: crevice shading on direct light, triplanar micro detail, part colours, and section loading
import * as THREE from 'three';
export const D = Math.PI/180, M4 = () => new THREE.Matrix4(), Rx = d => M4().makeRotationX(d*D), Ry = d => M4().makeRotationY(d*D), Rz = d => M4().makeRotationZ(d*D), T = (x, y = 0, z = 0) => M4().makeTranslation(x, y, z), S = (x, y = x, z = x) => M4().makeScale(x, y, z), mul = (...a) => a.reduce((p, q) => p.multiply(q), M4());
export const V = (x, y, z) => new THREE.Vector3(x, z, -y);      // Blender axes to three
export const U = { part: { value: 0 }, detail: { value: null }, time: { value: 0 } };
export function rng(s) { return () => { s |= 0; s = s+0x6D2B79F5|0; let t = Math.imul(s^s>>>15, 1|s); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export function noiseTex() {
  const n = 256, h = new Float32Array(n*n), R = rng(3); let a = 1;
  for (const f of [8, 16, 32, 64, 128]) { const g = Array.from({ length: f*f }, R); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x/n*f, v = y/n*f, i = u|0, j = v|0, p = u-i, q = v-j, s = p*p*(3-2*p), t = q*q*(3-2*q), G = (X, Y) => g[(Y%f)*f+X%f]; h[y*n+x] += a*((G(i,j)*(1-s)+G(i+1,j)*s)*(1-t)+(G(i,j+1)*(1-s)+G(i+1,j+1)*s)*t); } a *= .62; }
  const d = new Uint8Array(n*n*4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const H = (X, Y) => h[((Y+n)%n)*n+(X+n)%n], k = (y*n+x)*4; d[k] = 128+(H(x-1,y)-H(x+1,y))*150; d[k+1] = 128+(H(x,y-1)-H(x,y+1))*150; d[k+2] = Math.min(255, H(x,y)*100); d[k+3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function finish(mat, { aniso = 4, detail = 5.5, amt = .2, extra = '' } = {}) {
  if (mat.userData.done) return mat; mat.userData.done = 1; for (const k of ['map', 'normalMap', 'roughnessMap']) if (mat[k]) mat[k].anisotropy = aniso;
  if (mat.roughnessMap) { mat.aoMap = mat.roughnessMap; mat.aoMapIntensity = 1; } mat.vertexColors = false; mat.side = THREE.FrontSide;
  mat.onBeforeCompile = s => { s.uniforms.uPart = U.part; s.uniforms.uDet = U.detail;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _partcolor; varying vec3 vPC, vOP, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPC = _partcolor; vOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPC, vOP, vON; uniform float uPart; uniform sampler2D uDet;
      vec3 triD(){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x+w.y+w.z; vec3 p = vOP*${detail.toFixed(2)}; return texture2D(uDet, p.yz).xyz*w.x+texture2D(uDet, p.xz).xyz*w.y+texture2D(uDet, p.xy).xyz*w.z; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nvec3 dt = triD(); diffuseColor.rgb *= .84+.42*dt.z; diffuseColor.rgb = mix(diffuseColor.rgb, vPC*.55, uPart);${extra}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+(dt.z-.42)*.3, .06, 1.); roughnessFactor = mix(roughnessFactor, .5, uPart);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.-uPart;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal+vec3((dt.xy-.5)*${amt.toFixed(2)}, 0.));`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef USE_AOMAP\nfloat aD = mix(1., ambientOcclusion, .62); reflectedLight.directDiffuse *= aD; reflectedLight.directSpecular *= aD; reflectedLight.indirectSpecular *= mix(1., ambientOcclusion, .45);\n#endif'); };
  mat.customProgramCacheKey = () => 'w'+detail+amt+extra.length; return mat;
}
const toFloat = g => { g.deleteAttribute('color'); for (const k of ['position', 'normal', 'tangent', 'uv', '_partcolor']) { const a = g.attributes[k]; if (!a || (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)) continue; const f = new Float32Array(a.count*a.itemSize), G = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i*a.itemSize+c] = a[G[c]](i); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } return g; };
export function sections(gltf, park = {}) {     // {name: [{geometry, material}]} in Blender axes, parked parts brought home
  gltf.scene.updateMatrixWorld(true); let root = gltf.scene; while (root.children.length === 1 && !root.isMesh) root = root.children[0]; if (!root.children.length) root = gltf.scene; const out = {}, back = M4().makeRotationX(Math.PI/2);
  for (const s of root.children) { const list = out[s.name] = []; s.traverse(o => { if (!o.isMesh) return; const g = toFloat(o.geometry.clone()); g.applyMatrix4(back.clone().multiply(o.matrixWorld)); const p = park[s.name]; if (p) g.translate(-p[0], -p[1], -p[2]); g.computeBoundingSphere(); if (!g.attributes._partcolor) g.setAttribute('_partcolor', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.5), 3)); list.push({ geometry: g, material: o.material }); }); }
  return out;
}
// a rig in Blender axes under one three group. glow: {glow1: colour}
export function rig(sec, glow, opt) {
  const group = new THREE.Group(), base = new THREE.Group(); base.rotation.x = -Math.PI/2; group.add(base); const node = {}, inst = {}, lit = {};
  const prep = m => { if (!m.name.startsWith('glow')) return finish(m, opt); const k = m.name.split('.')[0]; if (!m.userData.g) { m.userData.g = 1; m.emissive.set(glow[k] || 0xffffff); m.map = m.normalMap = m.roughnessMap = m.metalnessMap = null; m.color.set(0x111111); m.metalness = 0; m.roughness = .4; (lit[k] ||= []).push(m); } return m; };
  return { group, base, node, inst, lit, light(k, v) { for (const m of lit[k] || []) m.emissiveIntensity = v; },
    solid(n, name = n, mirror = false) { const g = node[name] = new THREE.Group(); for (const q of sec[n]) { const m = new THREE.Mesh(q.geometry, prep(q.material)); m.castShadow = m.receiveShadow = true; g.add(m); } if (mirror) g.scale.y = -1; base.add(g); return g; },
    many(n, c, name = n) { const g = node[name] = new THREE.Group(); inst[name] = sec[n].map(q => { const m = new THREE.InstancedMesh(q.geometry, prep(q.material), c); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }); base.add(g); return g; },
    set(n, i, m) { for (const q of inst[n]) { q.setMatrixAt(i, m); q.instanceMatrix.needsUpdate = true; } } };
}
export const glass = o => new THREE.MeshPhysicalMaterial({ color: 0, roughness: .03, metalness: 0, ior: 1.8, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 1.5, specularIntensity: 1, ...o });
export function studio(renderer, sky, boxes) {     // sky: [below, horizon, above] linear rgb; boxes: [w, h, position, colour, strength]
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: sky.map(c => new THREE.Vector3(...c)) } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a[3]; void main(){ float y = normalize(p).y; gl_FragColor = vec4(y < 0. ? mix(a[1], a[0], smoothstep(0.,.35,-y)) : mix(a[1], a[2], smoothstep(0.,.8,y)), 1.); }' })));
  for (const [w, h, p, c, k] of boxes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .012).texture; g.dispose(); return t;
}
export function bake3D(n = 48, seed = 7) {       // tiling 3D noise: r = billows, g = fine
  const R = rng(seed), d = new Uint8Array(n*n*n*2), lat = f => { const g = new Float32Array(f*f*f).map(R); return (x, y, z) => { x *= f; y *= f; z *= f; const i = x|0, j = y|0, k = z|0, s = q => q*q*(3-2*q), u = s(x-i), v = s(y-j), w = s(z-k), G = (a, b, c) => g[((c%f)*f+(b%f))*f+a%f], L = (a, b, t) => a+(b-a)*t; return L(L(L(G(i,j,k),G(i+1,j,k),u),L(G(i,j+1,k),G(i+1,j+1,k),u),v),L(L(G(i,j,k+1),G(i+1,j,k+1),u),L(G(i,j+1,k+1),G(i+1,j+1,k+1),u),v),w); }; };
  const A = lat(4), B = lat(8), C = lat(16), E = lat(24); let i = 0; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = [x/n, y/n, z/n], bl = v => 1-Math.abs(v*2-1); d[i++] = 255*Math.min(1, .5*bl(A(...p))+.3*bl(B(...p))+.2*C(...p)); d[i++] = 255*(.6*C(...p)+.4*E(...p)); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function motes(n, box, { size = .004, fall = .02, wind = [0, 0, 0], color = [1, 1, 1], cones, amb = .1, streak = 0 } = {}) {   // dust, rain, sparks: always round the camera
  const g = new THREE.BufferGeometry(), R = rng(9), a = new Float32Array(n*3).map(() => R()*box), b = new Float32Array(n*2).map(R); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(b, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...(cones || {}), time: { value: 0 }, h: { value: 800 }, amb: { value: amb }, wind: { value: new THREE.Vector3(...wind) }, col: { value: new THREE.Vector3(...color) } }, defines: cones ? { CONES: 3 } : {},
    vertexShader: `attribute vec2 rnd; uniform float time, h, amb; uniform vec3 wind, col; varying vec3 vC; varying float vS;
      #ifdef CONES
      uniform vec3 cPos[3], cDir[3], cCol[3]; uniform vec2 cCos[3]; vec3 lit(vec3 p){ vec3 s = vec3(0.); for (int i = 0; i < 3; i++) { vec3 l = p-cPos[i]; float r = length(l); s += cCol[i]*smoothstep(cCos[i].x, cCos[i].y, dot(l/r, cDir[i]))/(r*r+.12); } return s; }
      #endif
      void main(){ vec3 p = position+wind*time*(.6+.8*rnd.x); p.y -= time*${fall.toFixed(3)}*(.6+rnd.x); p += .12*vec3(sin(time*.31+rnd.x*40.), sin(time*.23+rnd.y*30.), cos(time*.27+rnd.x*20.)); vec3 c = cameraPosition; p = mod(p-c, ${box.toFixed(1)})-${(box/2).toFixed(1)}+c;
        vec4 mv = viewMatrix*vec4(p, 1.); float d = -mv.z, sz = ${size.toFixed(4)}*(.5+3.*pow(rnd.y, 6.)); float px = sz*h/max(d, .05), blur = clamp(1.1/d, 0., 3.)*2.2, tot = max(px+blur, 1.4); vS = blur/(px+blur); gl_PointSize = min(tot, 46.); gl_Position = projectionMatrix*mv; float e = px*px/(tot*tot); vec3 L = col*amb;
        #ifdef CONES
        L += lit(p)*2.;
        #endif
        vC = L*min(e*1.6+.02, 1.)*smoothstep(${(box/2).toFixed(1)}, ${(box*.32).toFixed(1)}, length(p-c))*smoothstep(.15,.6,d); }`,
    fragmentShader: 'varying vec3 vC; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = mix(exp(-r*r*3.5), smoothstep(1., .82, r)*(.65+.35*r), vS); gl_FragColor = vec4(vC*a, 1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
