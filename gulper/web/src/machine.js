// The rig. Geometry arrives baked from Blender; everything here is in Blender's own axes (forward -X, up +Z) under one rotated group.
import * as THREE from 'three';
const D = Math.PI/180, M4 = () => new THREE.Matrix4();
const Rx = d => M4().makeRotationX(d*D), Ry = d => M4().makeRotationY(d*D), Rz = d => M4().makeRotationZ(d*D), T = (x, y, z) => M4().makeTranslation(x, y, z), S = s => M4().makeScale(s, s, s);
const mul = (...a) => a.reduce((p, q) => p.multiply(q), M4()), at = (x, r, a) => mul(T(x, r*Math.cos(a*D), r*Math.sin(a*D)), Rx(a-90));
export const U = { part: { value: 0 }, lampHeat: { value: 1 }, led: { value: 1 }, time: { value: 0 }, detail: { value: null } };

export function noiseTex() {      // small tiling normal+height noise for close-up micro surface
  const n = 256, h = new Float32Array(n*n); let a = 1;
  for (const f of [8, 16, 32, 64, 128]) { const g = Array.from({ length: f*f }, () => Math.random()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x/n*f, v = y/n*f, i = u|0, j = v|0, p = u-i, q = v-j, s = p*p*(3-2*p), t = q*q*(3-2*q), G = (X, Y) => g[(Y%f)*f+X%f]; h[y*n+x] += a*((G(i,j)*(1-s)+G(i+1,j)*s)*(1-t)+(G(i,j+1)*(1-s)+G(i+1,j+1)*s)*t); } a *= .62; }
  const d = new Uint8Array(n*n*4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const H = (X, Y) => h[((Y+n)%n)*n+(X+n)%n], k = (y*n+x)*4; d[k] = 128+(H(x-1,y)-H(x+1,y))*150; d[k+1] = 128+(H(x,y-1)-H(x,y+1))*150; d[k+2] = Math.min(255, H(x,y)*100); d[k+3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// baked occlusion also darkens direct light in crevices; triplanar micro detail keeps macro shots from going soft; part colours for the teardown
export function finish(mat, aniso, detail = 5.5, amt = .22) {
  if (mat.userData.done) return mat; mat.userData.done = 1; for (const k of ['map', 'normalMap', 'roughnessMap']) if (mat[k]) { mat[k].anisotropy = aniso; }
  if (mat.roughnessMap) { mat.aoMap = mat.roughnessMap; mat.aoMapIntensity = 1; } mat.vertexColors = false; mat.envMapIntensity = 1; mat.side = THREE.FrontSide;
  mat.onBeforeCompile = s => { s.uniforms.uPart = U.part; s.uniforms.uDet = U.detail;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _partcolor; varying vec3 vPC, vOP, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPC = _partcolor; vOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPC, vOP, vON; uniform float uPart; uniform sampler2D uDet;
      vec3 triD(){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x+w.y+w.z; vec3 p = vOP*${detail.toFixed(2)}; return texture2D(uDet, p.yz).xyz*w.x+texture2D(uDet, p.xz).xyz*w.y+texture2D(uDet, p.xy).xyz*w.z; }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 dt = triD(); diffuseColor.rgb *= .84+.42*dt.z; diffuseColor.rgb = mix(diffuseColor.rgb, vPC*.55, uPart);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+(dt.z-.42)*.42, .06, 1.); roughnessFactor = mix(roughnessFactor, .5, uPart);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.-uPart;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal+vec3((dt.xy-.5)*${amt.toFixed(2)}, 0.));`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#ifdef USE_AOMAP\nfloat aD = mix(1., ambientOcclusion, .62); reflectedLight.directDiffuse *= aD; reflectedLight.directSpecular *= aD; reflectedLight.indirectSpecular *= mix(1., ambientOcclusion, .45);\n#endif'); };
  mat.customProgramCacheKey = () => 'g'+detail+amt+(mat.emissive?.getHex() ? 'e' : ''); return mat;
}
const toFloat = g => { for (const k of ['position', 'normal', 'tangent', 'uv', '_partcolor', 'color']) { const a = g.attributes[k]; if (!a) continue; if (k === 'color') { g.deleteAttribute(k); continue; } if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
  const f = new Float32Array(a.count*a.itemSize), G = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i*a.itemSize+c] = a[G[c]](i); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } return g; };
export function sections(gltf, park) {     // {name: [{geometry, material}]} in Blender axes, parked parts moved home
  gltf.scene.updateMatrixWorld(true); const root = gltf.scene.getObjectByName(gltf.rootName), out = {}, back = M4().makeRotationX(Math.PI/2);
  for (const s of root.children) { const n = s.name, list = out[n] = []; s.traverse(o => { if (!o.isMesh) return; const g = toFloat(o.geometry.clone()); g.applyMatrix4(back.clone().multiply(o.matrixWorld)); if (park[n]) g.translate(0, -park[n], 0); g.computeBoundingSphere(); list.push({ geometry: g, material: o.material }); }); }
  return out;
}
export class Machine {
  constructor(sec, P, aniso) {
    this.P = P; this.group = new THREE.Group(); this.rig = new THREE.Group(); this.rig.rotation.x = -Math.PI/2; this.group.add(this.rig); this.node = {}; this.inst = {}; this.glow = {};
    const prep = m => { if (m.name.startsWith('glow')) { const k = m.name.split('_')[1]; if (m.userData.g) return m; m.userData.g = 1; m.emissive.set(k === 'amber' ? 0xff4a08 : k === 'cob' ? 0xfff0dc : 0xdfeaff); (this.glow[k] ||= []).push(m); m.map = m.normalMap = m.roughnessMap = m.metalnessMap = null; m.metalness = 0; m.roughness = .4; return m; } return finish(m, aniso); };
    const solid = n => { const g = this.node[n] = new THREE.Group(); for (const q of sec[n]) { const m = new THREE.Mesh(q.geometry, prep(q.material)); m.castShadow = m.receiveShadow = true; g.add(m); } this.rig.add(g); };
    const many = (n, c) => { const g = this.node[n] = new THREE.Group(); this.inst[n] = sec[n].map(q => { const m = new THREE.InstancedMesh(q.geometry, prep(q.material), c); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }); this.rig.add(g); };
    ['face', 'collar', 'hull', 'frame', 'systems'].forEach(solid); many('petal', 12); many('link', 8); many('joint', 10); many('claw', 1); many('lamp', 3); many('nozzle', 3); many('prop', 3);
    // optics: black, additive glass, so only reflections add light
    const glass = (o) => new THREE.MeshPhysicalMaterial({ color: 0, roughness: .02, metalness: 0, ior: 1.9, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, envMapIntensity: 1.7, specularIntensity: 1, ...o });
    const cap = (R, r, seg = 64) => { const th = Math.asin(r/R), g = new THREE.SphereGeometry(R, seg, 24, 0, Math.PI*2, 0, th); g.rotateZ(Math.PI/2); g.translate(R*Math.cos(th), 0, 0); return g; };
    this.eye = new THREE.Group(); this.node.face.add(this.eye);
    for (const [x, R, r, c] of [[-1.105, .42, .268, 0x3a1c66], [-1.0, .62, .25, 0x10503c], [-.90, .34, .19, 0x5a2a10]]) { const m = new THREE.Mesh(cap(R, r), glass({ iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 420], specularColor: new THREE.Color(c).multiplyScalar(4).addScalar(.35) })); m.position.x = x; this.eye.add(m); }
    this.retina = new THREE.Mesh(new THREE.CircleGeometry(.155, 64), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, t: U.time }, vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float k, t; void main(){ float r = length(u), a = atan(u.y,u.x); float ring = smoothstep(.03,.0,abs(r-.62))+.6*smoothstep(.02,.0,abs(r-.36))+.35*smoothstep(.012,.0,abs(r-.86)); float fil = pow(.5+.5*sin(a*64.+sin(r*30.)*2.),3.)*smoothstep(.95,.4,r)*smoothstep(.3,.42,r); float sw = pow(max(0.,cos(a-t*1.3)),24.)*smoothstep(.36,.62,r)*step(r,.62);
        vec3 c = vec3(.10,.55,.70)*(ring*2.4+fil*.28+sw*1.4)+vec3(.5,.9,1.)*exp(-r*r*26.)*3.; gl_FragColor = vec4((c+vec3(.002,.005,.007))*k, 1.); }` })); this.retina.rotation.y = -Math.PI/2; this.retina.position.x = -.79; this.eye.add(this.retina);
    // nine crescent leaves, each pivoting on the rim of the bore: the textbook iris
    const N = 9, r0 = .2, r1 = .262, A = 2.75, sh = new THREE.Shape(); sh.absarc(0, 0, r1, 0, A, false); sh.absarc(0, 0, r0, A, 0, true); const lg = new THREE.ExtrudeGeometry(sh, { depth: .0016, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0006, bevelSegments: 1, curveSegments: 40 }); lg.translate(-(r0+r1)/2, 0, 0); lg.applyMatrix4(M4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    this.leaf = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ color: 0x3a3e42, metalness: 1, roughness: .34 }), N); this.leaf.frustumCulled = false; this.eye.add(this.leaf);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.125, 40, 28, 0, Math.PI*2, 0, Math.PI*.56), glass({})); dome.rotation.x = Math.PI/2; dome.position.set(.42, 0, 1.695); this.node.systems.add(dome);
    const lens = new THREE.InstancedMesh(cap(.32, .127, 40), glass({ envMapIntensity: 1.2 }), 3); lens.frustumCulled = false; this.lens = lens; this.node.lamp.add(lens);
    const loader = this.node; this.lampPos = new THREE.Vector3(); this.lampDir = new THREE.Vector3(); this.belly = [new THREE.Vector3(), new THREE.Vector3()]; this.bellyDir = new THREE.Vector3(); this.spin = 0; this.angles = [98, 122, 150, 178, 212];
    for (const [x, y, z] of [[P.thruster.side_at[0], P.thruster.side_at[1], 0]]) this.side = [x, y];
  }
  set(n, i, m) { for (const q of this.inst[n]) { q.setMatrixAt(i, m); q.instanceMatrix.needsUpdate = true; } }
  update(s, dt, time) {
    const P = this.P, E = s.explode, off = (n, x, y, z) => this.node[n].position.set(x*E, y*E, z*E); U.time.value = time;
    off('face', -3.1, 0, 0); off('collar', -1.75, 0, 0); off('frame', .15, 0, 0); off('hull', 3.2, 0, 0); off('systems', .15, 0, 1.35); off('link', .15, 0, 1.75); off('joint', .15, 0, 1.75);
    for (let k = 0; k < 12; k++) { const w = Math.sin(time*.7+k*1.7)*1.1; this.set('petal', k, mul(at(-.955-2.35*E, 1.228+.28*E, 15+30*k), Ry(-(s.jaw+w+s.ripple*Math.sin(k/12*Math.PI*2+time*1.6))))); }
    const y = s.yaw, p = new THREE.Vector3(...P.arm.base), Y = Rz(y); let j = 0;
    for (const a0 of this.angles) { const a = a0+s.arm[j]+Math.sin(time*.45+j*.9)*(.5+j*.35), sc = P.arm.scales[j], R = mul(T(p.x, p.y, p.z), Y, Ry(-a), S(sc)); this.set('joint', j, R); this.set('link', j, R); p.add(new THREE.Vector3(Math.cos(a*D), 0, Math.sin(a*D)).multiplyScalar(P.arm.link_len*sc).applyMatrix4(Y)); j++; }
    let g = new THREE.Vector3(-.52, 0, -1.02), ga = [236, 176, 208], X = T(.15*E, 0, -.9*E);     // the salvage hand under the chin
    ga.forEach((a0, i) => { const a = a0+s.grip*[-6, 22, -10][i]+Math.sin(time*.5+i)*1.5, R = mul(T(g.x, g.y, g.z), Ry(-a), S(.62)); const L = mul(T(-E*0, 0, -1.75*E), X, R); this.set('joint', 6+i, L); this.set('link', 5+i, L); g.add(new THREE.Vector3(Math.cos(a*D), 0, Math.sin(a*D)).multiplyScalar(.31)); if (i === 2) { this.set('joint', 9, mul(T(0, 0, -1.75*E), X, T(g.x, g.y, g.z), S(.5))); this.set('claw', 0, mul(X, T(g.x-.03, g.y, g.z), Ry(-a+180), Rx(time*6), S(.62))); } });
    this.set('joint', 5, mul(T(p.x, p.y, p.z), Y, S(.7)));
    const Lm = mul(T(p.x+.15*E, p.y, p.z+1.75*E), Y, Rz(s.lampYaw+Math.sin(time*.31)*1.6), Ry(s.lampPitch+Math.sin(time*.4)*1.2), T(-.04, 0, 0)); this.set('lamp', 0, Lm);
    this.rig.updateMatrixWorld(true); const W = this.rig.matrixWorld; this.lampPos.set(-.30, 0, 0).applyMatrix4(Lm).applyMatrix4(W); this.lampDir.set(-1, 0, 0).transformDirection(Lm).transformDirection(W); this.lampFront = new THREE.Vector3(-.5, 0, 0).applyMatrix4(Lm).applyMatrix4(W);
    const mats = [Lm]; [1, -1].forEach((q, i) => { const m = mul(T(-.86+.15*E, q*.38, -1.27-.9*E), Rz(q*6), Ry(-20), S(.72)); this.set('lamp', i+1, m); mats.push(m); this.belly[i].set(-.32, 0, 0).applyMatrix4(m).applyMatrix4(W); if (!i) this.bellyDir.set(-1, 0, 0).transformDirection(m).transformDirection(W); });
    mats.forEach((m, i) => this.lens.setMatrixAt(i, mul(m, T(-.462, 0, 0)))); this.lens.instanceMatrix.needsUpdate = true;
    this.spin += dt*(1.2+s.thrust*26); const [sx, sy] = this.side, rr = P.thruster.rear_at, rs = P.thruster.rear_scale;
    [[sx, sy, 1, 1], [sx, -sy, 1, -1], [rr[0], 0, rs, 1]].forEach(([x, yy, sc, d], i) => { const m = mul(T(x+(i === 2 ? 4.7 : .15)*E, yy*(1+E*.45), 0), S(sc)); this.set('nozzle', i, m); this.set('prop', i, mul(m, Rx(this.spin*d*57.3))); });
    for (let k = 0; k < 9; k++) this.leaf.setMatrixAt(k, mul(Rx(40*k), T(-.93-k*.0028, .231, 0), Rx(s.iris))); this.leaf.instanceMatrix.needsUpdate = true;
    this.retina.material.uniforms.k.value = s.retina;
    for (const m of this.glow.led || []) m.emissiveIntensity = s.led; for (const m of this.glow.cob || []) m.emissiveIntensity = s.cob; const b = Math.pow(Math.max(0, Math.sin(time*2.1)), 14); this.beacon = b; for (const m of this.glow.amber || []) m.emissiveIntensity = 1.6+b*9;
  }
}
