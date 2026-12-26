// Photographed skies stored as log-encoded strips; the same lookup feeds the dome, the sea's reflections, the fog and the image-based light
import * as THREE from 'three'; import INFO from './skies.json';
// One invalid pixel (NaN or infinity) is spread by the bloom into black blocks. Tested on the bits, because phone GPU compilers may drop isnan().
export const FIN = /* glsl */`vec3 fin(vec3 c){ uvec3 b = floatBitsToUint(c)&0x7f800000u; return any(equal(b, uvec3(0x7f800000u))) ? vec3(0.) : clamp(c, 0., 90.); }
`;
export const S = { tSky: { value: null }, skyRot: { value: 0 }, skyK: { value: 1 }, skyTint: { value: new THREE.Vector3(1, 1, 1) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Vector3(1, 1, 1) }, flash: { value: 0 }, flashDir: { value: new THREE.Vector3(1, .2, 0) } };
export const SKY = /* glsl */`
uniform sampler2D tSky; uniform float skyRot, skyK, flash; uniform vec3 skyTint, flashDir;
vec3 skyAt(vec3 d, float lod){ float u = atan(d.z, d.x)*.15915494+.5+skyRot, el = asin(clamp(d.y, -1., 1.))*57.29578; vec3 y = textureLod(tSky, vec2(u, 1.-clamp((90.-el)/96., .001, .995)), lod).rgb; vec3 c = (exp2(y*8.91)-1.)*.125*skyK*skyTint;
  float a = max(0., dot(normalize(d+vec3(0., .02, 0.)), normalize(flashDir))); return c+flash*vec3(.55, .66, 1.)*(.05+1.5*pow(a, 14.)+.35*pow(a, 3.))*(.4+2.2*dot(y, vec3(.33))); }`;
export const dome = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: S, toneMapped: false,
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww; }', fragmentShader: SKY+'varying vec3 d; void main(){ gl_FragColor = vec4(skyAt(normalize(d), 0.), 1.); }' })); m.frustumCulled = false; m.renderOrder = -5; return m; };
export class Skies {
  constructor(r, base, small, get) { this.r = r; this.pm = new THREE.PMREMGenerator(r); this.tex = {}; this.env = {}; this.load = n => this.tex[n] ??= get(base+`sky_${n}${small ? '_s' : ''}.jpg`).then(t => { t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; r.initTexture(t); return t; }); this.sc = new THREE.Scene(); this.sc.add(dome()); this.now = ''; }
  // n: which photograph, az: where its sun should stand (radians, 0 = the bow, pi/2 = the open side)
  set(scene, n, L) { const i = INFO[n], t = this.got?.[n]; if (!t) return false; const key = n+L.az; if (this.now === key) return true; this.now = key; S.tSky.value = t; S.skyRot.value = i.u-.5-L.az/(2*Math.PI); S.skyK.value = L.k; S.skyTint.value.set(...(L.tint || [1, 1, 1])); const e = (L.el ?? i.el)*Math.PI/180; S.sunDir.value.set(Math.cos(e)*Math.cos(L.az), Math.sin(e), Math.cos(e)*Math.sin(L.az)); S.sunCol.value.set(...L.sun);
    if (!this.env[key]) { const f = S.flash.value; S.flash.value = 0; this.env[key] = this.pm.fromScene(this.sc, 0, .1, 10).texture; S.flash.value = f; } scene.environment = this.env[key]; return true; }
  async all(names) { this.got = {}; await Promise.all(names.map(async n => { this.got[n] = await this.load(n); })); }
}
