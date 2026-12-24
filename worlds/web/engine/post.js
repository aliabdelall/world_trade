// HDR pipeline: scene (MSAA + depth) -> volumetric light at low res -> compose -> depth of field -> bloom -> grade
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const COMMON = `precision highp float; varying vec2 v;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }`;
export const CONES = 3;
export const coneUniforms = () => ({
  cPos: { value: Array.from({ length: CONES }, () => new THREE.Vector3()) }, cDir: { value: Array.from({ length: CONES }, () => new THREE.Vector3(1, 0, 0)) },
  cCol: { value: Array.from({ length: CONES }, () => new THREE.Vector3()) }, cCos: { value: Array.from({ length: CONES }, () => new THREE.Vector2(.9, .95)) } });

export class Pipeline {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.cones = coneUniforms();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const m = (fs, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + fs, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false });
    const U = v => ({ value: v });
    this.vol = m(`
      uniform sampler2D tD, tSh; uniform mat4 iP, cW, shM; uniform vec3 cam, water, waterTop; uniform vec2 res; uniform float time, sigma, floorY, silt, shOn, top; uniform vec3 absorb, sigC;
      uniform vec3 cPos[N], cDir[N], cCol[N]; uniform vec2 cCos[N];
      const vec4 UP = vec4(255./256., 255./65536., 255./16777216., 1./16777216.);
      float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
      bool cone(vec3 o, vec3 d, vec3 p, vec3 a, float c, float tm, out float t0, out float t1){
        vec3 co = o-p; float c2 = c*c, dv = dot(d,a), cv = dot(co,a), A = dv*dv-c2, B = 2.*(dv*cv-dot(d,co)*c2), C = cv*cv-dot(co,co)*c2, D = B*B-4.*A*C;
        t0 = 0.; t1 = tm; if (D < 0.) return false; D = sqrt(D); float x = (-B-D)/(2.*A), y = (-B+D)/(2.*A); if (x > y) { float s = x; x = y; y = s; }
        bool fx = cv+x*dv > 0., fy = cv+y*dv > 0.;
        if (A < 0.) { if (!fx && !fy) return false; t0 = x; t1 = y; if (!fx||!fy) { if (fy) { t0 = y; t1 = tm; if (dv < 0.) { t0 = 0.; t1 = y; } } else { t0 = x; t1 = tm; if (dv < 0.) { t0 = 0.; t1 = x; } } } }
        else { if (dv > 0.) { t0 = y; t1 = tm; } else { t0 = 0.; t1 = x; } }
        t0 = max(t0, 0.); t1 = min(t1, tm); return t1 > t0; }
      void main(){
        float z = texture2D(tD, v).r; vec4 q = iP*vec4(v*2.-1., z*2.-1., 1.); q.xyz /= q.w; float tm = min(length(q.xyz), 34.);
        vec3 d = normalize((cW*vec4(q.xyz, 0.)).xyz); float j = fract(ign(gl_FragCoord.xy)+time*.61803);
        vec3 S = vec3(0.);
        for (int i = 0; i < N; i++) {
          if (cCol[i].r+cCol[i].b < .001) continue; float a, b; if (!cone(cam, d, cPos[i], cDir[i], cCos[i].x, tm, a, b)) continue;
          float tc = dot(cPos[i]-cam, d), h = max(length(cam+d*tc-cPos[i]), .02), A = atan((a-tc)/h), B = atan((b-tc)/h);
          float mu = dot(d, cDir[i]), g = .62, ph = (1.-g*g)/pow(1.+g*g+2.*g*mu, 1.5)*.6+.42;    // brighter when the beam comes at the lens
          for (int s = 0; s < STEPS; s++) {
            float th = mix(A, B, (float(s)+j)/float(STEPS)), t = tc+h*tan(th); vec3 p = cam+d*t, l = p-cPos[i]; float r = length(l);
            float e = smoothstep(cCos[i].x, cCos[i].y, dot(l/r, cDir[i])); float sh = 1.;
            if (i == 0 && shOn > .5) { vec4 sc = shM*vec4(p, 1.); sc.xyz /= sc.w; if (sc.x > 0. && sc.x < 1. && sc.y > 0. && sc.y < 1. && sc.z < 1.) sh = step(sc.z-.0008, dot(texture2D(tSh, sc.xy), UP)); }
            vec3 w = p*1.1+vec3(time*.05, time*-.03, time*.04); float dn = .35+1.3*n3(w)*n3(w*2.7+7.)*1.7;
            dn += silt*exp(-max(p.y-floorY, 0.)*1.1)*2.2*(.4+n3(p*.7+time*.06));
            // equiangular: 1/r^2 cancels against the pdf, so thin beams stay smooth with few samples
            S += cCol[i]*e*e*sh*dn*ph*exp(-absorb*(r+t))*(B-A)/h/float(STEPS)*(r*r/(r*r+.02));
          } }
        float fd = z >= 1. ? 90. : length(q.xyz); vec3 T = exp(-sigma*sigC*fd); if (z >= 1.) T = vec3(0.);
        vec3 wc = mix(water, waterTop, smoothstep(-.35, .6, d.y));  S = S*.12+wc*(1.-T); gl_FragColor = vec4(S, 1.); }`,
      { tD: U(null), tSh: U(null), iP: U(new THREE.Matrix4()), cW: U(new THREE.Matrix4()), shM: U(new THREE.Matrix4()), cam: U(new THREE.Vector3()), water: U(new THREE.Vector3(.004, .011, .016)), waterTop: U(new THREE.Vector3(.004, .011, .016)), absorb: U(new THREE.Vector3(.125, .085, .075)), sigC: U(new THREE.Vector3(1, 1, 1)), top: U(0),
        res: U(new THREE.Vector2()), time: U(0), sigma: U(.05), floorY: U(-99), silt: U(0), shOn: U(0), ...this.cones }, { N: CONES, STEPS: q.steps });
    if (q.volume) this.vol = m(q.volume.glsl, { ...this.vol.uniforms, ...q.volume.uniforms }, q.volume.defines);
    this.blur = m(`uniform sampler2D t, tD; uniform mat4 iP; uniform vec2 px; float dz(vec2 u){ float z = texture2D(tD, u).r; vec4 q = iP*vec4(u*2.-1., z*2.-1., 1.); return z >= 1. ? 400. : -q.z/q.w; } void main(){ vec4 c = vec4(0.); float w = 0., d0 = dz(v); for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 u = v+vec2(x,y)*px; float k = exp(-float(x*x+y*y)*.28)/(1.+abs(dz(u)-d0)/(.06+d0*.03)); c += texture2D(t, u)*k; w += k; } gl_FragColor = c/w; }`, { t: U(null), tD: U(null), iP: this.vol.uniforms.iP, px: U(new THREE.Vector2()) });
    this.comp = m(`uniform sampler2D tC, tD, tV; uniform mat4 iP; uniform float sigma, focus, aper, maxC; uniform vec2 vpx; uniform vec3 sigC;
      float dz(vec2 u){ float z = texture2D(tD, u).r; vec4 q = iP*vec4(u*2.-1., z*2.-1., 1.); return z >= 1. ? 400. : -q.z/q.w; }
      void main(){ float z = texture2D(tD, v).r; vec4 q = iP*vec4(v*2.-1., z*2.-1., 1.); float d = length(q.xyz/q.w); vec3 T = exp(-sigma*sigC*d);
        vec4 V = vec4(0.); float W = 0.; vec2 g = (floor(v/vpx)+.5)*vpx; float dc = z >= 1. ? 400. : d; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 u = g+vec2(i,j)*vpx, e = (u-v)/vpx; float w = exp(-dot(e,e)*.9)/(.008+abs(dz(u)-dc)/(1.+dc*.12)); V += texture2D(tV, u)*w; W += w; } V /= W;
        vec3 c = min(texture2D(tC, v).rgb, vec3(60.)); if (z >= 1.) T = vec3(1.);
        gl_FragColor = vec4(c*T*V.a+V.rgb, clamp(aper*(d-focus)/max(d, .05), -1., 1.)*maxC); }`,
      { tC: U(null), tD: U(null), tV: U(null), iP: U(new THREE.Matrix4()), vpx: U(new THREE.Vector2()), sigC: this.vol.uniforms.sigC, sigma: U(.05), focus: U(5), aper: U(0), maxC: U(12) });
    this.dof = m(`uniform sampler2D t; uniform vec2 px; uniform float maxC;
      void main(){ vec4 c0 = texture2D(t, v); vec3 c = c0.rgb; float w = 1.; float a0 = abs(c0.a), rot = ign(gl_FragCoord.xy)*6.2832;
        for (int i = 1; i <= TAPS; i++) { float r = sqrt((float(i)-.5)/float(TAPS))*maxC, a = float(i)*2.39996+rot; vec4 s = texture2D(t, v+vec2(cos(a),sin(a))*r*px);
          float k = abs(s.a); if (s.a > c0.a) k = min(k, a0*2.); float q = smoothstep(r-1.2, r+1.2, k); c += mix(c/w, s.rgb, q); w += 1.; }
        gl_FragColor = vec4(c/w, 1.); }`, { t: U(null), px: U(new THREE.Vector2()), maxC: U(12) }, { TAPS: q.taps });
    this.down = m(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 a = texture2D(t,v+px*vec2(-1,-1)).rgb,b = texture2D(t,v+px*vec2(1,-1)).rgb,c = texture2D(t,v+px*vec2(-1,1)).rgb,d = texture2D(t,v+px*vec2(1,1)).rgb,e = texture2D(t,v).rgb;
        vec3 s = (a+b+c+d)*.2+e*.2; if (first > .5) { float l = max(s.r,max(s.g,s.b)); s *= smoothstep(.75, 2.2, l); s = min(s, vec3(24.)); } gl_FragColor = vec4(s,1.); }`, { t: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.up = m(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) s += texture2D(t, v+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor = vec4(texture2D(b, v).rgb+s/16.*.92, 1.); }`, { t: U(null), b: U(null), px: U(new THREE.Vector2()) });
    this.fin = m(`uniform sampler2D t, tB; uniform float time, expo, bloom, fade, asp, vig, sat, flash; uniform vec3 shade, gain; 
      vec3 aces(vec3 x){ x = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; x = (x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x, 0., 1.); }
      void main(){ vec2 c = v-.5; float r2 = dot(c*vec2(min(asp,1.6),1.), c*vec2(min(asp,1.6),1.)); vec2 ca = c*r2*.0045;
        vec3 x = vec3(texture2D(t, v-ca).r, texture2D(t, v).g, texture2D(t, v+ca).b)+texture2D(tB, v).rgb*bloom;
        x *= expo*gain*(1.-vig*smoothstep(.12, .85, r2)); x += flash; x = aces(x); float l = dot(x, vec3(.2126,.7152,.0722));
        x = mix(x, x*shade, 1.-smoothstep(0., .45, l)); x = max(mix(vec3(l), x, sat), 0.);
        x = pow(max(x*fade, 0.), vec3(1./2.2)); float g = ign(gl_FragCoord.xy+fract(time*7.13)*517.)-.5; gl_FragColor = vec4(x+g*mix(.030, .014, l), 1.); }`,
      { t: U(null), tB: U(null), time: U(0), expo: U(1), bloom: U(.2), fade: U(0), asp: U(1), vig: U(.62), sat: U(1.08), flash: U(0), shade: U(new THREE.Vector3(.9, 1, 1.08)), gain: U(new THREE.Vector3(1, 1, 1)) });
  }
  size(w, h) {
    if (this.q.fxaa) { this.F?.dispose(); this.F = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); this.fx ||= new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px; float L(vec2 o){ return dot(texture2D(t, v+o*px).rgb, vec3(.299,.587,.114)); }
      void main(){ vec3 c = texture2D(t, v).rgb; float m = dot(c, vec3(.299,.587,.114)), a = L(vec2(-1.,-1.)), b = L(vec2(1.,-1.)), d = L(vec2(-1.,1.)), e = L(vec2(1.,1.)), lo = min(m, min(min(a,b),min(d,e))), hi = max(m, max(max(a,b),max(d,e))); if (hi-lo < max(.05, hi*.11)) { gl_FragColor = vec4(c, 1.); return; }
        vec2 g = vec2(-((a+b)-(d+e)), (a+d)-(b+e)); float r = 1./(min(abs(g.x), abs(g.y))+max((a+b+d+e)*.03125, .0078)); g = clamp(g*r, -8., 8.)*px; vec3 A = .5*(texture2D(t, v+g*(1./3.-.5)).rgb+texture2D(t, v+g*(2./3.-.5)).rgb), B = A*.5+.25*(texture2D(t, v-g*.5).rgb+texture2D(t, v+g*.5).rgb); float l = dot(B, vec3(.299,.587,.114)); gl_FragColor = vec4(l < lo || l > hi ? A : B, 1.); }` }); }
    for (const k of ['A', 'V', 'V2', 'C', 'D']) this[k]?.dispose(); this.mips?.forEach(m => { m.d.dispose(); m.u.dispose(); });
    const o = { type: THREE.HalfFloatType, depthBuffer: false }, f = (a, b) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), o);
    this.A = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa }); this.A.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.V = f(w/this.q.volDiv, h/this.q.volDiv); this.V2 = f(w/this.q.volDiv, h/this.q.volDiv); this.C = f(w, h); this.D = f(w, h);
    this.mips = []; for (let i = 0, a = w/2, b = h/2; i < 6; i++, a /= 2, b /= 2) this.mips.push({ d: f(a, b), u: f(a, b) }); this.w = w; this.h = h;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, s) {
    const r = this.r, px = (m, t) => m.uniforms.px.value.set(1/t.width, 1/t.height); r.setRenderTarget(this.A); r.render(scene, camera);
    const v = this.vol.uniforms; v.tD.value = this.A.depthTexture; v.iP.value.copy(camera.projectionMatrixInverse); v.cW.value.copy(camera.matrixWorld); v.cam.value.setFromMatrixPosition(camera.matrixWorld);
    v.time.value = s.time; v.sigma.value = s.sigma; v.floorY.value = s.floorY; v.silt.value = s.silt; const sh = s.lamp?.shadow || {}; v.shOn.value = sh.map ? 1 : 0; this.before?.(v, camera, s); if (sh.map) { v.tSh.value = sh.map.texture; v.shM.value.copy(sh.matrix); }
    this.pass(this.vol, this.V); this.blur.uniforms.t.value = this.V.texture; this.blur.uniforms.tD.value = this.A.depthTexture; px(this.blur, this.V); this.pass(this.blur, this.V2);
    const c = this.comp.uniforms, mc = this.h*.011; c.tC.value = this.A.texture; c.tD.value = this.A.depthTexture; c.tV.value = this.V2.texture; c.vpx.value.set(1/this.V.width, 1/this.V.height); c.iP.value.copy(camera.projectionMatrixInverse); c.sigma.value = s.sigma; c.focus.value = s.focus; c.aper.value = s.aper; c.maxC.value = mc;
    this.pass(this.comp, this.C); let src = this.C; if (s.aper > .02) { this.dof.uniforms.t.value = this.C.texture; px(this.dof, this.C); this.dof.uniforms.maxC.value = mc; this.pass(this.dof, this.D); src = this.D; }
    let t = src; this.mips.forEach((m, i) => { this.down.uniforms.t.value = t.texture; px(this.down, t); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, m.d); t = m.d; });
    for (let i = this.mips.length-2; i >= 0; i--) { this.up.uniforms.t.value = t.texture; this.up.uniforms.b.value = this.mips[i].d.texture; px(this.up, t); this.pass(this.up, this.mips[i].u); t = this.mips[i].u; }
    const f = this.fin.uniforms; f.t.value = src.texture; f.tB.value = t.texture; f.time.value = s.time; f.expo.value = s.expo; f.bloom.value = s.bloom; f.fade.value = s.fade; f.flash.value = s.flash || 0; f.asp.value = this.w/this.h; this.pass(this.fin, this.F || null); if (this.F) { this.fx.uniforms.t.value = this.F.texture; this.fx.uniforms.px.value.set(1/this.w, 1/this.h); this.pass(this.fx, null); }
  }
}
