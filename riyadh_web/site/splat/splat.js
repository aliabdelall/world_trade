// Gaussian splat renderer: EWA splatting, three.js r169, WebGL2/GLSL3.
//
// Each Gaussian is drawn as a screen-space quad sized to 3 sigma of its projected 2D covariance,
// with the Gaussian falloff evaluated in the fragment shader. Order matters for alpha blending,
// so a worker keeps the draw order sorted back-to-front by view depth.
//
// Splat data lives in float textures rather than per-instance attributes: that way a re-sort
// rewrites only one index buffer (4 bytes per splat) instead of the whole vertex stream.

import * as THREE from 'three';

const SH_C0 = 0.28209479177387814;

// ---------------------------------------------------------------------- loaders

export function parseSplat(buf) {
  // .splat: 32 bytes per Gaussian - 3f position, 3f scale, 4u8 colour+alpha, 4u8 quaternion.
  const n = Math.floor(buf.byteLength / 32);
  const f = new Float32Array(buf), u = new Uint8Array(buf);
  const pos = new Float32Array(n * 3), scale = new Float32Array(n * 3);
  const rot = new Float32Array(n * 4), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const fo = i * 8, uo = i * 32;
    pos[i * 3] = f[fo]; pos[i * 3 + 1] = f[fo + 1]; pos[i * 3 + 2] = f[fo + 2];
    scale[i * 3] = f[fo + 3]; scale[i * 3 + 1] = f[fo + 4]; scale[i * 3 + 2] = f[fo + 5];
    col[i * 4] = u[uo + 24] / 255; col[i * 4 + 1] = u[uo + 25] / 255;
    col[i * 4 + 2] = u[uo + 26] / 255; col[i * 4 + 3] = u[uo + 27] / 255;
    // Quaternion bytes are (w,x,y,z) mapped from [-1,1]; normalise, sign is irrelevant.
    let w = (u[uo + 28] - 128) / 128, x = (u[uo + 29] - 128) / 128,
        y = (u[uo + 30] - 128) / 128, z = (u[uo + 31] - 128) / 128;
    const L = Math.hypot(w, x, y, z) || 1;
    rot[i * 4] = w / L; rot[i * 4 + 1] = x / L; rot[i * 4 + 2] = y / L; rot[i * 4 + 3] = z / L;
  }
  return { n, pos, scale, rot, col };
}

export function parsePly(buf) {
  // Standard 3DGS binary ply. Stored values are log-scale, logit-opacity and SH DC coefficients.
  const bytes = new Uint8Array(buf);
  const head = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 200000)));
  const endTok = 'end_header\n';
  const endIx = head.indexOf(endTok);
  if (endIx < 0) throw new Error('not a ply file (no end_header)');
  const header = head.slice(0, endIx);
  if (!/format binary_little_endian/.test(header))
    throw new Error('only binary_little_endian ply is supported');
  const n = parseInt(/element vertex (\d+)/.exec(header)[1], 10);

  const SZ = { double: 8, float: 4, float32: 4, float64: 8, int: 4, int32: 4, uint: 4, uint32: 4,
               short: 2, int16: 2, ushort: 2, uint16: 2, uchar: 1, uint8: 1, char: 1, int8: 1 };
  const props = [];
  let stride = 0;
  for (const line of header.split('\n')) {
    const m = /^property\s+(\S+)\s+(\S+)\s*$/.exec(line.trim());
    if (!m) continue;
    const size = SZ[m[1]];
    if (!size) throw new Error('unsupported ply property type ' + m[1]);
    props.push({ name: m[2], type: m[1], off: stride });
    stride += size;
  }
  const dv = new DataView(buf, endIx + endTok.length);
  const at = {};
  for (const p of props) at[p.name] = p;
  for (const req of ['x', 'y', 'z', 'scale_0', 'rot_0', 'opacity', 'f_dc_0'])
    if (!at[req]) throw new Error('ply is missing ' + req + ' - is it a 3D Gaussian splat file?');

  const rd = (p, i) => {
    const o = i * stride + p.off;
    switch (p.type) {
      case 'double': case 'float64': return dv.getFloat64(o, true);
      case 'uchar': case 'uint8': return dv.getUint8(o);
      case 'char': case 'int8': return dv.getInt8(o);
      case 'short': case 'int16': return dv.getInt16(o, true);
      case 'ushort': case 'uint16': return dv.getUint16(o, true);
      case 'int': case 'int32': return dv.getInt32(o, true);
      case 'uint': case 'uint32': return dv.getUint32(o, true);
      default: return dv.getFloat32(o, true);
    }
  };

  const pos = new Float32Array(n * 3), scale = new Float32Array(n * 3);
  const rot = new Float32Array(n * 4), col = new Float32Array(n * 4);
  const sig = (v) => 1 / (1 + Math.exp(-v));
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rd(at.x, i); pos[i * 3 + 1] = rd(at.y, i); pos[i * 3 + 2] = rd(at.z, i);
    scale[i * 3] = Math.exp(rd(at.scale_0, i));
    scale[i * 3 + 1] = Math.exp(rd(at.scale_1, i));
    scale[i * 3 + 2] = Math.exp(rd(at.scale_2, i));
    let w = rd(at.rot_0, i), x = rd(at.rot_1, i), y = rd(at.rot_2, i), z = rd(at.rot_3, i);
    const L = Math.hypot(w, x, y, z) || 1;
    rot[i * 4] = w / L; rot[i * 4 + 1] = x / L; rot[i * 4 + 2] = y / L; rot[i * 4 + 3] = z / L;
    col[i * 4] = 0.5 + SH_C0 * rd(at.f_dc_0, i);
    col[i * 4 + 1] = 0.5 + SH_C0 * rd(at.f_dc_1, i);
    col[i * 4 + 2] = 0.5 + SH_C0 * rd(at.f_dc_2, i);
    col[i * 4 + 3] = sig(rd(at.opacity, i));
  }
  return { n, pos, scale, rot, col };
}

// ---------------------------------------------------------------------- shaders

const VERT = /* glsl */`
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;   // RawShaderMaterial gets no auto prefix: declare the built-ins
uniform mat4 projectionMatrix;
in vec2 corner;             // unit quad, [-1,1]
in float splatIndex;        // which Gaussian this instance draws, rewritten by the sorter
uniform sampler2D tCenter;  // xyz = position, w = opacity
uniform sampler2D tCovA;    // cov3d xx, xy, xz, yy
uniform sampler2D tCovB;    // cov3d yz, zz
uniform sampler2D tColor;
uniform vec2 viewport;      // pixels
uniform int texW;
uniform float alphaScale;
uniform float sizeScale;   // scales the 3D covariance, so the falloff stays consistent
out vec4 vColor;
out vec2 vPos;              // position inside the Gaussian, in sigma units

void main() {
  int id = int(splatIndex);
  ivec2 uv = ivec2(id % texW, id / texW);
  vec4 c = texelFetch(tCenter, uv, 0);
  vec4 a = texelFetch(tCovA, uv, 0);
  vec2 b = texelFetch(tCovB, uv, 0).xy;

  vec4 view = modelViewMatrix * vec4(c.xyz, 1.0);
  float z = -view.z;                       // three.js looks down -Z; z is positive in front
  if (z < 0.2) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }   // behind the eye: cull

  // Focal lengths in pixels, straight from the projection matrix.
  float fx = projectionMatrix[0][0] * viewport.x * 0.5;
  float fy = projectionMatrix[1][1] * viewport.y * 0.5;

  // Jacobian of the perspective projection at this point.
  mat3 J = mat3(
    fx / z, 0.0,    0.0,
    0.0,    fy / z, 0.0,
    fx * view.x / (z * z), fy * view.y / (z * z), 0.0);

  mat3 W = mat3(modelViewMatrix);
  mat3 T = J * W;
  float s2 = sizeScale * sizeScale;
  mat3 Vrk = mat3(a.x, a.y, a.z,
                  a.y, a.w, b.x,
                  a.z, b.x, b.y) * s2;
  mat3 cov = T * Vrk * transpose(T);

  // Low-pass: a Gaussian thinner than a pixel would alias, so floor it at ~0.3 px variance.
  float c00 = cov[0][0] + 0.3;
  float c01 = cov[0][1];
  float c11 = cov[1][1] + 0.3;

  // Eigenvalues and axes of the 2x2 screen-space covariance.
  float mid = 0.5 * (c00 + c11);
  float det = c00 * c11 - c01 * c01;
  float disc = sqrt(max(mid * mid - det, 0.01));
  float l1 = mid + disc;
  float l2 = max(mid - disc, 0.01);
  if (l1 < 0.02) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }

  vec2 d1 = normalize(abs(c01) < 1e-7 ? (c00 >= c11 ? vec2(1.0, 0.0) : vec2(0.0, 1.0))
                                      : vec2(l1 - c11, c01));
  vec2 d2 = vec2(-d1.y, d1.x);

  // The quad reaches 3 sigma, which holds >98% of the mass; beyond that the exp is negligible.
  vec2 offset = corner.x * 3.0 * sqrt(l1) * d1 + corner.y * 3.0 * sqrt(l2) * d2;

  vec4 clip = projectionMatrix * view;
  gl_Position = vec4(clip.xy + offset / viewport * 2.0 * clip.w, clip.z, clip.w);

  vec4 rgba = texelFetch(tColor, uv, 0);
  vColor = vec4(rgba.rgb, rgba.a * c.w * alphaScale);
  vPos = corner * 3.0;
}
`;

const FRAG = /* glsl */`
precision highp float;
in vec4 vColor;
in vec2 vPos;
out vec4 outColor;
void main() {
  float p = -0.5 * dot(vPos, vPos);
  if (p < -5.6) discard;                  // below ~1/270 of peak: not worth a blend
  float a = vColor.a * exp(p);
  if (a < 0.003) discard;
  outColor = vec4(vColor.rgb * a, a);     // premultiplied
}
`;

// ---------------------------------------------------------------------- the object

export class SplatMesh extends THREE.Mesh {
  constructor(data, renderer) {
    const n = data.n;
    const texW = 2048;
    const texH = Math.max(1, Math.ceil(n / texW));
    const cap = texW * texH;

    const center = new Float32Array(cap * 4);
    const covA = new Float32Array(cap * 4);
    const covB = new Float32Array(cap * 4);
    const color = new Float32Array(cap * 4);

    // Precompute the 3D covariance R S S^T R^T once on the CPU; it never changes.
    for (let i = 0; i < n; i++) {
      center[i * 4] = data.pos[i * 3];
      center[i * 4 + 1] = data.pos[i * 3 + 1];
      center[i * 4 + 2] = data.pos[i * 3 + 2];
      center[i * 4 + 3] = 1.0;

      const w = data.rot[i * 4], x = data.rot[i * 4 + 1],
            y = data.rot[i * 4 + 2], z = data.rot[i * 4 + 3];
      const r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - w * z), r02 = 2 * (x * z + w * y);
      const r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x);
      const r20 = 2 * (x * z - w * y), r21 = 2 * (y * z + w * x), r22 = 1 - 2 * (x * x + y * y);
      const sx = data.scale[i * 3], sy = data.scale[i * 3 + 1], sz = data.scale[i * 3 + 2];
      // M = R * S, then cov = M M^T
      const m00 = r00 * sx, m01 = r01 * sy, m02 = r02 * sz;
      const m10 = r10 * sx, m11 = r11 * sy, m12 = r12 * sz;
      const m20 = r20 * sx, m21 = r21 * sy, m22 = r22 * sz;
      covA[i * 4] = m00 * m00 + m01 * m01 + m02 * m02;        // xx
      covA[i * 4 + 1] = m00 * m10 + m01 * m11 + m02 * m12;    // xy
      covA[i * 4 + 2] = m00 * m20 + m01 * m21 + m02 * m22;    // xz
      covA[i * 4 + 3] = m10 * m10 + m11 * m11 + m12 * m12;    // yy
      covB[i * 4] = m10 * m20 + m11 * m21 + m12 * m22;        // yz
      covB[i * 4 + 1] = m20 * m20 + m21 * m21 + m22 * m22;    // zz

      color[i * 4] = data.col[i * 4];
      color[i * 4 + 1] = data.col[i * 4 + 1];
      color[i * 4 + 2] = data.col[i * 4 + 2];
      color[i * 4 + 3] = data.col[i * 4 + 3];
    }

    const mk = (arr) => {
      const t = new THREE.DataTexture(arr, texW, texH, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.needsUpdate = true;
      return t;
    };

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('corner', new THREE.BufferAttribute(
      new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    const order = new Float32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    const orderAttr = new THREE.InstancedBufferAttribute(order, 1);
    orderAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('splatIndex', orderAttr);
    geo.instanceCount = n;
    // The splats cover the scene; a wrong auto-computed sphere would cull the whole thing.
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tCenter: { value: mk(center) }, tCovA: { value: mk(covA) },
        tCovB: { value: mk(covB) }, tColor: { value: mk(color) },
        viewport: { value: new THREE.Vector2(1, 1) },
        texW: { value: texW },
        alphaScale: { value: 1.0 },
        sizeScale: { value: 1.0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,              // shader already premultiplies
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });

    super(geo, mat);
    this.frustumCulled = false;
    this.count = n;
    this.orderAttr = orderAttr;
    this.positions = data.pos;

    this._lastDir = new THREE.Vector3(1e9, 0, 0);
    this._mv = new THREE.Matrix4();
    this._busy = false;
    this._startWorker();
  }

  _startWorker() {
    // Counting sort on a 16-bit depth key: linear time, and stable enough that the order does
    // not shimmer between frames the way a comparison sort on near-equal depths would.
    const src = `
      let pos = null, n = 0;
      self.onmessage = (e) => {
        const d = e.data;
        if (d.pos) { pos = new Float32Array(d.pos); n = pos.length / 3; return; }
        if (!pos) return;
        const m = d.view;                       // depth = -(m2*x + m6*y + m10*z + m14)
        const depth = new Int32Array(n);
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i < n; i++) {
          const z = -(m[2] * pos[i*3] + m[6] * pos[i*3+1] + m[10] * pos[i*3+2] + m[14]);
          const q = z * 1000 | 0;
          depth[i] = q;
          if (q < lo) lo = q;
          if (q > hi) hi = q;
        }
        const BINS = 65536;
        const span = Math.max(hi - lo, 1);
        const counts = new Uint32Array(BINS);
        const bin = new Uint16Array(n);
        for (let i = 0; i < n; i++) {
          const b = ((depth[i] - lo) / span * (BINS - 1)) | 0;
          bin[i] = b; counts[b]++;
        }
        // Far to near: walk the bins from the high end so distant splats are drawn first.
        const start = new Uint32Array(BINS);
        let acc = 0;
        for (let b = BINS - 1; b >= 0; b--) { start[b] = acc; acc += counts[b]; }
        const out = new Uint32Array(n);
        const cur = start.slice();
        for (let i = 0; i < n; i++) out[cur[bin[i]]++] = i;
        self.postMessage({ order: out.buffer }, [out.buffer]);
      };`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    this.worker = new Worker(url);
    URL.revokeObjectURL(url);
    const p = this.positions.slice();
    this.worker.postMessage({ pos: p.buffer }, [p.buffer]);
    this.worker.onmessage = (e) => {
      const ord = new Uint32Array(e.data.order);
      const arr = this.orderAttr.array;
      for (let i = 0; i < ord.length; i++) arr[i] = ord[i];
      this.orderAttr.needsUpdate = true;
      this._busy = false;
      this.sorts = (this.sorts || 0) + 1;
    };
  }

  // Call once per frame. Re-sorts only when the view direction has actually moved, because a
  // sort of a few hundred thousand splats is not free and the order is stable under small moves.
  update(camera, width, height, force = false) {
    this.material.uniforms.viewport.value.set(width, height);
    if (this._busy || !this.worker) return;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    if (!force && dir.distanceTo(this._lastDir) < 0.01) return;
    this._lastDir.copy(dir);
    this._busy = true;
    camera.updateMatrixWorld();
    this.updateMatrixWorld();
    this._mv.copy(camera.matrixWorld).invert().multiply(this.matrixWorld);
    this.worker.postMessage({ view: Array.from(this._mv.elements) });
  }

  setSizeScale(v) { this.material.uniforms.sizeScale.value = v; }

  setAlphaScale(v) { this.material.uniforms.alphaScale.value = v; }

  dispose() {
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    this.geometry.dispose();
    for (const k of ['tCenter', 'tCovA', 'tCovB', 'tColor']) this.material.uniforms[k].value.dispose();
    this.material.dispose();
  }
}
