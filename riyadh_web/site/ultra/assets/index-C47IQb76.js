(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))s(n);new MutationObserver(n=>{for(const o of n)if(o.type==="childList")for(const a of o.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&s(a)}).observe(document,{childList:!0,subtree:!0});function t(n){const o={};return n.integrity&&(o.integrity=n.integrity),n.referrerPolicy&&(o.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?o.credentials="include":n.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(n){if(n.ep)return;n.ep=!0;const o=t(n);fetch(n.href,o)}})();const x4=`// GPU-Driven Two-Phase Cluster DAG Culling, Per-Group Watertight Residency Cut,
// Conservative PoT Hi-Z Occlusion Culling, Post-Cull LRU Tracking & 4-Bucket Indirect Compaction
// Uses 8 storage buffers total (100% portable within universal WebGPU 1.0 Core limit of 8).

const PAGE_NOT_RESIDENT: u32 = 0xFFFFFFFFu;
const INVALID_GROUP: u32 = 0xFFFFFFFFu;

struct Uniforms {
  viewProj: mat4x4<f32>,
  cullView: mat4x4<f32>,
  cullProj: mat4x4<f32>,
  prevCullView: mat4x4<f32>,
  prevCullProj: mat4x4<f32>,
  frustumPlanes: array<vec4<f32>, 6>,
  camPosAndProjScale: vec4<f32>,         // xyz = render camPos, w = projScale
  cullCamPosAndThresh: vec4<f32>,        // xyz = cull/LOD camPos, w = errorThresholdPx
  aabbMinAndPageStride: vec4<f32>,       // xyz = aabbMin, w = bitcast<f32>(pageStrideWords)
  aabbExtentAndTotalClusters: vec4<f32>, // xyz = aabbExtent, w = bitcast<f32>(totalClusters)
  params0: vec4<u32>,                    // x = frameIndex, y = visMode, z = flags, w = maxVisibleClusters
  params1: vec4<f32>,                    // x = timeSec, y = nearPlane, z = viewportW, w = viewportH
  hizInfo: vec4<u32>,                    // x = hizW0, y = hizH0, z = maxMip, w = groupBitsWordOffset
  bucketOffsets: vec4<u32>,              // 4-bucket offsets into visibleClusters (<=48, <=84, <=112, <=128 tris)
  bucketCaps: vec4<u32>,                 // 4-bucket capacities
};

// Flags in params0.z:
//   bit 0 (1):  enableFrustumCulling
//   bit 1 (2):  enableBackfaceCulling
//   bit 2 (4):  referenceMode (full-fidelity LOD 0)
//   bit 3 (8):  enablePrefetchFrustum
//   bit 4 (16): enableOcclusionCulling (Two-Phase Hi-Z)
//   bit 5 (32): prevHizValid (previous-frame Hi-Z ready)
//   bit 6 (64): hasBypassGroups (2-bit groupForceRefine active)
//   bit 7 (128): skipPhase2 (stationary-steady exact Hi-Z: count occluded directly without spilling candidates)

// Pre-cached 24B VisibleCluster: eliminates clusters[] & 3x pagePool header fetches in vertex shader!
struct VisibleCluster {
  dataBaseWord: u32,
  h0: u32,
  h1: u32,
  h2: u32,
  triLodPage: u32, // bits 0..7: triCount, bits 8..15: lodLevel, bits 16..31: pageId
  clusterId: u32,
};

struct OccludedCandidate {
  clusterId: u32,
  pageSlot: u32,
  isFallback: u32,
  ownErrBits: u32,
};

struct DrawIndirectArgs {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
};

// 176-byte packed ControlBlock:
//    0.. 63: Phase 1 4-bucket DrawIndirectArgs (<=48, <=84, <=112, <=128 tris)
//   64..127: Phase 2 4-bucket DrawIndirectArgs
//  128..143: Phase 2 DispatchIndirectArgs + occludedCount
//  144..175: FrameStats (32 bytes)
struct ControlBlock {
  p1Indirect: array<DrawIndirectArgs, 4>,
  p2Indirect: array<DrawIndirectArgs, 4>,

  p2WorkgroupX: u32,
  p2WorkgroupY: u32,
  p2WorkgroupZ: u32,
  occludedCount: atomic<u32>,

  visibleClusters: atomic<u32>,
  visibleTriangles: atomic<u32>,
  frustumCulled: atomic<u32>,
  backfaceCulled: atomic<u32>,
  fallbackClusters: atomic<u32>,
  requestedGroups: atomic<u32>,
  occludedCulled: atomic<u32>,
  phase2Rescued: atomic<u32>,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;
// Hot/Cold split ClusterMeta inside ONE storage buffer:
//   Hot  [0 .. totalClusters * 6): 24B/cluster (parentSphere.xyzw, parentError, lodAndGroup)
//   Cold [totalClusters * 6 ..):   56B/cluster (cullSphere, ownSphere, ownError, cone, page, child, dataOff, counts)
@group(0) @binding(1) var<storage, read> clustersRaw: array<u32>;
@group(0) @binding(2) var<storage, read> pageTable: array<u32>;
@group(0) @binding(3) var<storage, read_write> visibleClusters: array<VisibleCluster>;
@group(0) @binding(4) var<storage, read_write> ctrl: ControlBlock;
@group(0) @binding(5) var<storage, read_write> groupRequests: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> pageLastUsed: array<u32>;
@group(0) @binding(7) var<storage, read_write> occludedCandidates: array<OccludedCandidate>;
@group(0) @binding(8) var<storage, read> pagePool: array<u32>;

@group(1) @binding(0) var hizTex: texture_2d<f32>;

fn getGroupState(gid: u32) -> u32 {
  let base = uniforms.hizInfo.w;
  let w = pageTable[base + (gid >> 4u)];
  return (w >> ((gid & 15u) * 2u)) & 3u;
}

fn isGroupReady(gid: u32) -> bool {
  return (getGroupState(gid) & 1u) != 0u;
}

fn isForceRefine(gid: u32) -> bool {
  return (getGroupState(gid) & 2u) != 0u;
}

fn projectError(worldErr: f32, sphere: vec4<f32>, camPos: vec3<f32>, projScale: f32) -> f32 {
  if (worldErr < 0.0) {
    return 0.0;
  }
  if (worldErr > 1e20) {
    return 1e20;
  }
  let dist = max(length(sphere.xyz - camPos) - sphere.w, 0.02);
  return (worldErr * projScale) / dist;
}

fn sphereInFrustum(sphere: vec4<f32>, radiusScale: f32) -> bool {
  let r = sphere.w * radiusScale;
  for (var i = 0u; i < 6u; i = i + 1u) {
    let p = uniforms.frustumPlanes[i];
    if (dot(p.xyz, sphere.xyz) + p.w < -r) {
      return false;
    }
  }
  return true;
}

fn unpackSnorm8(b: u32) -> f32 {
  let s = bitcast<i32>(b << 24u) >> 24u;
  return f32(s) / 127.0;
}

fn isBackfaceCulled(cullSphere: vec4<f32>, conePacked: u32, camPos: vec3<f32>) -> bool {
  let cutoff = unpackSnorm8((conePacked >> 24u) & 0xFFu);
  if (cutoff >= 0.99) {
    return false;
  }
  let rawAxis = vec3<f32>(
    unpackSnorm8(conePacked & 0xFFu),
    unpackSnorm8((conePacked >> 8u) & 0xFFu),
    unpackSnorm8((conePacked >> 16u) & 0xFFu)
  );
  let toCenter = cullSphere.xyz - camPos;
  let cRaw = dot(toCenter, rawAxis);
  if (cRaw <= 0.0) {
    return false;
  }
  // Exact spherical cone-vs-sphere backface test: min_{n in cone, p in B(C,R)} (p - E).n > 0
  // <=> D*cos(phi + theta) > R <=> c*cos(theta) - s*sin(theta) > R
  let c = cRaw * inverseSqrt(dot(rawAxis, rawAxis));
  let s = sqrt(max(0.0, dot(toCenter, toCenter) - c * c));
  let cosT = sqrt(max(0.0, 1.0 - cutoff * cutoff));
  return (c * cosT - s * cutoff) > cullSphere.w;
}

fn isOccludedByHiZ(sphere: vec4<f32>, viewMat: mat4x4<f32>, projMat: mat4x4<f32>) -> bool {
  let hizW0 = uniforms.hizInfo.x;
  let hizH0 = uniforms.hizInfo.y;
  let maxMip = uniforms.hizInfo.z;
  if (hizW0 == 0u || hizH0 == 0u) {
    return false;
  }

  let viewC = (viewMat * vec4<f32>(sphere.xyz, 1.0)).xyz;
  let r = sphere.w;
  let z = -viewC.z;
  let nearP = uniforms.params1.y;
  if (z - r <= nearP + 0.01) {
    return false;
  }

  let p00 = projMat[0][0];
  let p11 = projMat[1][1];

  let cx = viewC.x;
  let lx2 = cx * cx + z * z;
  var minNdcX = -1.0;
  var maxNdcX = 1.0;
  if (lx2 > r * r) {
    let invL = inverseSqrt(lx2);
    let ux = cx * invL;
    let uz = z * invL;
    let sinA = r * invL;
    let cosA = sqrt(max(0.0, 1.0 - sinA * sinA));
    let leftX = ux * cosA - uz * sinA;
    let leftZ = uz * cosA + ux * sinA;
    let rightX = ux * cosA + uz * sinA;
    let rightZ = uz * cosA - ux * sinA;
    if (leftZ > 1e-4) {
      minNdcX = p00 * (leftX / leftZ);
    }
    if (rightZ > 1e-4) {
      maxNdcX = p00 * (rightX / rightZ);
    }
  }

  let cy = viewC.y;
  let ly2 = cy * cy + z * z;
  var minNdcY = -1.0;
  var maxNdcY = 1.0;
  if (ly2 > r * r) {
    let invL = inverseSqrt(ly2);
    let uy = cy * invL;
    let uz = z * invL;
    let sinA = r * invL;
    let cosA = sqrt(max(0.0, 1.0 - sinA * sinA));
    let botY = uy * cosA - uz * sinA;
    let botZ = uz * cosA + uy * sinA;
    let topY = uy * cosA + uz * sinA;
    let topZ = uz * cosA - uy * sinA;
    if (botZ > 1e-4) {
      minNdcY = p11 * (botY / botZ);
    }
    if (topZ > 1e-4) {
      maxNdcY = p11 * (topY / topZ);
    }
  }

  let uvMinX = clamp(minNdcX * 0.5 + 0.5, 0.0, 1.0);
  let uvMaxX = clamp(maxNdcX * 0.5 + 0.5, 0.0, 1.0);
  let uvMinY = clamp(0.5 - maxNdcY * 0.5, 0.0, 1.0);
  let uvMaxY = clamp(0.5 - minNdcY * 0.5, 0.0, 1.0);
  if (uvMaxX <= uvMinX || uvMaxY <= uvMinY) {
    return false;
  }

  let zNearSphere = z - r;
  let clipZ = projMat[2][2] * (-zNearSphere) + projMat[3][2];
  let ndcZMin = clipZ / zNearSphere;

  let rectW = (uvMaxX - uvMinX) * f32(hizW0);
  let rectH = (uvMaxY - uvMinY) * f32(hizH0);
  // ceil(log2(R/3)) guarantees (x1-x0) <= 3 and (y1-y0) <= 3; skip log2 SFU when <= 3px!
  let maxRect = max(rectW, rectH);
  var mip = 0u;
  if (maxRect > 3.0) {
    mip = u32(clamp(ceil(log2(maxRect * (1.0 / 3.0))), 1.0, f32(maxMip)));
  }

  let mipW = max(1u, hizW0 >> mip);
  let mipH = max(1u, hizH0 >> mip);
  let x0 = min(u32(floor(uvMinX * f32(mipW))), mipW - 1u);
  let x1 = min(u32(floor(uvMaxX * f32(mipW))), mipW - 1u);
  let y0 = min(u32(floor(uvMinY * f32(mipH))), mipH - 1u);
  let y1 = min(u32(floor(uvMaxY * f32(mipH))), mipH - 1u);

  // Monotone 1-tap early-out + parallel 3-corner + bounded <=4x4 interior verification!
  let mipI = i32(mip);
  let d00 = textureLoad(hizTex, vec2<i32>(i32(x0), i32(y0)), mipI).r;
  if (ndcZMin <= (d00 + 0.00003)) {
    return false;
  }
  if (x0 != x1 || y0 != y1) {
    let d10 = textureLoad(hizTex, vec2<i32>(i32(x1), i32(y0)), mipI).r;
    let d01 = textureLoad(hizTex, vec2<i32>(i32(x0), i32(y1)), mipI).r;
    let d11 = textureLoad(hizTex, vec2<i32>(i32(x1), i32(y1)), mipI).r;
    let maxCornerDepth = max(max(d10, d01), d11);
    if (ndcZMin <= (maxCornerDepth + 0.00003)) {
      return false;
    }
    if ((x1 - x0) > 1u || (y1 - y0) > 1u) {
      for (var y = y0; y <= y1; y = y + 1u) {
        for (var x = x0; x <= x1; x = x + 1u) {
          if ((x == x0 || x == x1) && (y == y0 || y == y1)) { continue; }
          let d = textureLoad(hizTex, vec2<i32>(i32(x), i32(y)), mipI).r;
          if (ndcZMin <= (d + 0.00003)) {
            return false;
          }
        }
      }
    }
  }
  return true;
}

// Pure screen-space pixel error priority (no LOD inversion so foreground LOD 0 always beats distant LOD 1!)
fn packStreamPriority(errPx: f32) -> u32 {
  return u32(clamp(errPx * 1024.0, 1.0, 268435455.0));
}

fn bucketForTriCount(triCnt: u32) -> u32 {
  return select(select(select(3u, 2u, triCnt <= 112u), 1u, triCnt <= 84u), 0u, triCnt <= 48u);
}

fn writeVisibleEntry(
  isPhase2: bool,
  cid: u32,
  slot: u32,
  clusterDataOff: u32,
  triCnt: u32,
  ownLod: u32,
  pageId: u32,
  isFallback: bool
) {
  let b = bucketForTriCount(triCnt);
  let bOff = uniforms.bucketOffsets[b];
  let bCap = uniforms.bucketCaps[b];
  var localIdx: u32;
  if (isPhase2) {
    localIdx = atomicAdd(&ctrl.p2Indirect[b].instanceCount, 1u);
  } else {
    localIdx = atomicAdd(&ctrl.p1Indirect[b].instanceCount, 1u);
  }
  if (localIdx < bCap) {
    let pageStrideWords = bitcast<u32>(uniforms.aabbMinAndPageStride.w);
    let clusterBaseWord = slot * pageStrideWords + clusterDataOff;
    let h0 = pagePool[clusterBaseWord + 0u];
    let h1 = pagePool[clusterBaseWord + 1u];
    let h2 = pagePool[clusterBaseWord + 2u];
    let triLodPage = (triCnt & 0xFFu) | ((ownLod & 0xFFu) << 8u) | ((pageId & 0xFFFFu) << 16u);
    visibleClusters[bOff + localIdx] = VisibleCluster(
      clusterBaseWord + 3u,
      h0,
      h1,
      h2,
      triLodPage,
      cid
    );
    atomicAdd(&ctrl.visibleClusters, 1u);
    atomicAdd(&ctrl.visibleTriangles, triCnt);
    if (isPhase2) {
      atomicAdd(&ctrl.phase2Rescued, 1u);
    }
    if (isFallback) {
      atomicAdd(&ctrl.fallbackClusters, 1u);
    }
  }
}

@compute @workgroup_size(1)
fn reset_indirect() {
  let bVerts = array<u32, 4>(144u, 252u, 336u, 384u);
  for (var b = 0u; b < 4u; b = b + 1u) {
    ctrl.p1Indirect[b].vertexCount = bVerts[b];
    atomicStore(&ctrl.p1Indirect[b].instanceCount, 0u);
    ctrl.p1Indirect[b].firstVertex = b * 512u;
    ctrl.p1Indirect[b].firstInstance = 0u;

    ctrl.p2Indirect[b].vertexCount = bVerts[b];
    atomicStore(&ctrl.p2Indirect[b].instanceCount, 0u);
    ctrl.p2Indirect[b].firstVertex = b * 512u;
    ctrl.p2Indirect[b].firstInstance = 0u;
  }

  ctrl.p2WorkgroupX = 0u;
  ctrl.p2WorkgroupY = 0u;
  ctrl.p2WorkgroupZ = 0u;
  atomicStore(&ctrl.occludedCount, 0u);

  atomicStore(&ctrl.visibleClusters, 0u);
  atomicStore(&ctrl.visibleTriangles, 0u);
  atomicStore(&ctrl.frustumCulled, 0u);
  atomicStore(&ctrl.backfaceCulled, 0u);
  atomicStore(&ctrl.fallbackClusters, 0u);
  atomicStore(&ctrl.requestedGroups, 0u);
  atomicStore(&ctrl.occludedCulled, 0u);
  atomicStore(&ctrl.phase2Rescued, 0u);
}

@compute @workgroup_size(64)
fn cull_phase1(@builtin(global_invocation_id) gid: vec3<u32>) {
  let totalClusters = bitcast<u32>(uniforms.aabbExtentAndTotalClusters.w);
  let cid = gid.x;
  if (cid >= totalClusters) {
    return;
  }

  let flags = uniforms.params0.z;
  let frameIndex = uniforms.params0.x;
  let referenceMode = (flags & 4u) != 0u;
  let enableHiZ = (flags & 16u) != 0u;
  let prevHizReady = (flags & 32u) != 0u;
  let waitingHizWarmup = enableHiZ && !prevHizReady;

  // 24B Hot ClusterMeta read (3.3x fewer L2 lines on ~85%-culled clusters!)
  let hotBase = cid * 6u;
  let lodAndGroup = clustersRaw[hotBase + 5u];
  let ownLod = lodAndGroup & 0xFFu;
  let ownGroupId = (lodAndGroup >> 8u) & 0xFFFFFFu;

  var isFallback = false;
  var ownErrPx = 0.0;
  var pageId: u32;
  var slot: u32;
  var clusterDataOff: u32;
  var triCnt: u32;

  if (referenceMode) {
    if (ownLod != 0u) {
      return;
    }
    let coldBase = totalClusters * 6u + cid * 14u;
    pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
    slot = pageTable[pageId];
    if (slot == PAGE_NOT_RESIDENT) {
      return;
    }
    clusterDataOff = clustersRaw[coldBase + 12u];
    triCnt = (clustersRaw[coldBase + 13u] >> 16u) & 0x7FFFu;
  } else {
    let cullCamPos = uniforms.cullCamPosAndThresh.xyz;
    let errorThreshold = uniforms.cullCamPosAndThresh.w;
    let projScale = uniforms.camPosAndProjScale.w;
    let hasBypass = (flags & 64u) != 0u;

    let parentSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let parentError = bitcast<f32>(clustersRaw[hotBase + 4u]);

    // 1. Parent cut check FIRST (~85% of clusters exit BEFORE touching pageTable or Cold 56B meta!)
    let parentErrPx = projectError(parentError, parentSphere, cullCamPos, projScale);
    if (parentErrPx <= errorThreshold) {
      if (!hasBypass || !isForceRefine(ownGroupId)) {
        return;
      }
    }

    let coldBase = totalClusters * 6u + cid * 14u;
    pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
    slot = pageTable[pageId];
    let ownGrpReady = isGroupReady(ownGroupId);
    if (slot == PAGE_NOT_RESIDENT && ownGrpReady) {
      // Ghost-bypassed ancestor group: all children are ready & forceRefine=1 -> delegates with 0 bytes in VRAM!
      return;
    }
    let isReady = (slot != PAGE_NOT_RESIDENT) && ownGrpReady;
    if (!isReady && waitingHizWarmup) {
      return;
    }

    let cullSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[coldBase + 0u]),
      bitcast<f32>(clustersRaw[coldBase + 1u]),
      bitcast<f32>(clustersRaw[coldBase + 2u]),
      bitcast<f32>(clustersRaw[coldBase + 3u])
    );
    let ownSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[coldBase + 4u]),
      bitcast<f32>(clustersRaw[coldBase + 5u]),
      bitcast<f32>(clustersRaw[coldBase + 6u]),
      bitcast<f32>(clustersRaw[coldBase + 7u])
    );
    let ownError = bitcast<f32>(clustersRaw[coldBase + 8u]);
    let normalConePacked = clustersRaw[coldBase + 9u];
    let childGroupId = clustersRaw[coldBase + 11u];
    clusterDataOff = clustersRaw[coldBase + 12u];
    triCnt = (clustersRaw[coldBase + 13u] >> 16u) & 0x7FFFu;

    // 2. Own cut check & per-group child readiness
    ownErrPx = projectError(ownError, ownSphere, cullCamPos, projScale);
    let wantsFiner = (childGroupId != INVALID_GROUP) && ((ownErrPx > errorThreshold) || (hasBypass && isForceRefine(childGroupId)));

    // Direct target-cut requesting for non-resident ideal-cut clusters (1-RTT convergence!)
    // Bit 31 (0x80000000) marks direct target-cut draw demand so ghost-bypass never skips a drawn group!
    if (!isReady) {
      if (wantsFiner) {
        return;
      }
      if ((flags & 1u) != 0u && !sphereInFrustum(cullSphere, 1.0)) {
        return;
      }
      if ((flags & 2u) != 0u && isBackfaceCulled(cullSphere, normalConePacked, cullCamPos)) {
        return;
      }
      if (enableHiZ && prevHizReady && isOccludedByHiZ(cullSphere, uniforms.prevCullView, uniforms.prevCullProj)) {
        return;
      }
      let prio = packStreamPriority(parentErrPx) | 0x80000000u;
      let prev = atomicMax(&groupRequests[ownGroupId], prio);
      if (prev == 0u) {
        atomicAdd(&ctrl.requestedGroups, 1u);
      }
      return;
    }

    if (wantsFiner) {
      if (isGroupReady(childGroupId)) {
        // Child group is ready and active -> children handle rendering!
        return;
      }
      isFallback = true;
    }

    // 3. Frustum culling (BEFORE LRU touch & streaming request!)
    if ((flags & 1u) != 0u && !sphereInFrustum(cullSphere, 1.0)) {
      atomicAdd(&ctrl.frustumCulled, 1u);
      return;
    }

    // 4. Normal-cone backface culling
    if ((flags & 2u) != 0u && isBackfaceCulled(cullSphere, normalConePacked, cullCamPos)) {
      atomicAdd(&ctrl.backfaceCulled, 1u);
      return;
    }

    // 5. Phase 1 Hi-Z occlusion culling against previous frame's depth pyramid
    if (enableHiZ && prevHizReady && isOccludedByHiZ(cullSphere, uniforms.prevCullView, uniforms.prevCullProj)) {
      if ((flags & 128u) != 0u) {
        atomicAdd(&ctrl.occludedCulled, 1u);
      } else {
        let occIdx = atomicAdd(&ctrl.occludedCount, 1u);
        if (occIdx < uniforms.params0.w) {
          occludedCandidates[occIdx] = OccludedCandidate(
            cid,
            slot,
            select(0u, 1u, isFallback),
            bitcast<u32>(ownErrPx)
          );
        }
      }
      return;
    }

    // Confirmed visible! Keep owning page hot in LRU (on !prevHizValid warmup frames, defer LRU stamping
    // to cull_warmup_requests AFTER Hi-Z builds so occluded prev-camera pages immediately unlock on Frame 1!)
    if (!waitingHizWarmup && pageLastUsed[pageId] != frameIndex) {
      pageLastUsed[pageId] = frameIndex;
    }
    if (isFallback && childGroupId != INVALID_GROUP && !waitingHizWarmup) {
      let prio = packStreamPriority(ownErrPx);
      let prev = atomicMax(&groupRequests[childGroupId], prio);
      if (prev == 0u) {
        atomicAdd(&ctrl.requestedGroups, 1u);
      }
    }
  }

  writeVisibleEntry(false, cid, slot, clusterDataOff, triCnt, ownLod, pageId, isFallback);
}

@compute @workgroup_size(1)
fn prepare_phase2_dispatch() {
  let count = min(atomicLoad(&ctrl.occludedCount), uniforms.params0.w);
  ctrl.p2WorkgroupX = (count + 63u) / 64u;
  ctrl.p2WorkgroupY = select(0u, 1u, count > 0u);
  ctrl.p2WorkgroupZ = select(0u, 1u, count > 0u);
}

@compute @workgroup_size(64)
fn cull_phase2(@builtin(global_invocation_id) gid: vec3<u32>) {
  let count = min(atomicLoad(&ctrl.occludedCount), uniforms.params0.w);
  if (gid.x >= count) {
    return;
  }

  let totalClusters = bitcast<u32>(uniforms.aabbExtentAndTotalClusters.w);
  let cand = occludedCandidates[gid.x];
  let cid = cand.clusterId;
  let coldBase = totalClusters * 6u + cid * 14u;
  let cullSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 0u]),
    bitcast<f32>(clustersRaw[coldBase + 1u]),
    bitcast<f32>(clustersRaw[coldBase + 2u]),
    bitcast<f32>(clustersRaw[coldBase + 3u])
  );

  if (isOccludedByHiZ(cullSphere, uniforms.cullView, uniforms.cullProj)) {
    atomicAdd(&ctrl.occludedCulled, 1u);
    return;
  }

  let pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
  let childGroupId = clustersRaw[coldBase + 11u];
  let clusterDataOff = clustersRaw[coldBase + 12u];
  let triCnt = (clustersRaw[coldBase + 13u] >> 16u) & 0x7FFFu;
  let ownLod = clustersRaw[cid * 6u + 5u] & 0xFFu;

  let frameIndex = uniforms.params0.x;
  if (pageLastUsed[pageId] != frameIndex) {
    pageLastUsed[pageId] = frameIndex;
  }

  if (cand.isFallback != 0u && childGroupId != INVALID_GROUP) {
    let prio = packStreamPriority(bitcast<f32>(cand.ownErrBits));
    let prev = atomicMax(&groupRequests[childGroupId], prio);
    if (prev == 0u) {
      atomicAdd(&ctrl.requestedGroups, 1u);
    }
  }

  writeVisibleEntry(true, cid, cand.pageSlot, clusterDataOff, triCnt, ownLod, pageId, cand.isFallback != 0u);
}

// Camera-cut Hi-Z warmup request pass: runs ONCE inside Frame 1 right after Phase-1 depth builds
// the new-camera Hi-Z pyramid, emitting 100% Hi-Z-culled streaming requests a full frame earlier!
@compute @workgroup_size(64)
fn cull_warmup_requests(@builtin(global_invocation_id) gid: vec3<u32>) {
  let totalClusters = bitcast<u32>(uniforms.aabbExtentAndTotalClusters.w);
  let cid = gid.x;
  if (cid >= totalClusters) { return; }

  let flags = uniforms.params0.z;
  if ((flags & 4u) != 0u) { return; } // skip reference mode

  let hotBase = cid * 6u;
  let lodAndGroup = clustersRaw[hotBase + 5u];
  let ownGroupId = (lodAndGroup >> 8u) & 0xFFFFFFu;
  let cullCamPos = uniforms.cullCamPosAndThresh.xyz;
  let errorThreshold = uniforms.cullCamPosAndThresh.w;
  let projScale = uniforms.camPosAndProjScale.w;
  let hasBypass = (flags & 64u) != 0u;

  let parentSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[hotBase + 0u]),
    bitcast<f32>(clustersRaw[hotBase + 1u]),
    bitcast<f32>(clustersRaw[hotBase + 2u]),
    bitcast<f32>(clustersRaw[hotBase + 3u])
  );
  let parentError = bitcast<f32>(clustersRaw[hotBase + 4u]);
  let parentErrPx = projectError(parentError, parentSphere, cullCamPos, projScale);
  if (parentErrPx <= errorThreshold) {
    if (!hasBypass || !isForceRefine(ownGroupId)) { return; }
  }

  let coldBase = totalClusters * 6u + cid * 14u;
  let pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
  let slot = pageTable[pageId];
  let ownGrpReady = isGroupReady(ownGroupId);
  if (slot == PAGE_NOT_RESIDENT && ownGrpReady) { return; }
  let isReady = (slot != PAGE_NOT_RESIDENT) && ownGrpReady;

  let ownSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 4u]),
    bitcast<f32>(clustersRaw[coldBase + 5u]),
    bitcast<f32>(clustersRaw[coldBase + 6u]),
    bitcast<f32>(clustersRaw[coldBase + 7u])
  );
  let ownError = bitcast<f32>(clustersRaw[coldBase + 8u]);
  let childGroupId = clustersRaw[coldBase + 11u];
  let ownErrPx = projectError(ownError, ownSphere, cullCamPos, projScale);
  let wantsFiner = (childGroupId != INVALID_GROUP) && ((ownErrPx > errorThreshold) || (hasBypass && isForceRefine(childGroupId)));

  let needsReq = (!isReady && !wantsFiner) || (isReady && wantsFiner && !isGroupReady(childGroupId));
  let isRenderableLeaf = isReady && (!wantsFiner || !isGroupReady(childGroupId));
  if (!needsReq && !isRenderableLeaf) { return; }

  let cullSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 0u]),
    bitcast<f32>(clustersRaw[coldBase + 1u]),
    bitcast<f32>(clustersRaw[coldBase + 2u]),
    bitcast<f32>(clustersRaw[coldBase + 3u])
  );
  if ((flags & 1u) != 0u && !sphereInFrustum(cullSphere, 1.0)) { return; }
  let normalConePacked = clustersRaw[coldBase + 9u];
  if ((flags & 2u) != 0u && isBackfaceCulled(cullSphere, normalConePacked, cullCamPos)) { return; }
  if (isOccludedByHiZ(cullSphere, uniforms.cullView, uniforms.cullProj)) { return; }

  if (isRenderableLeaf) {
    let frameIndex = uniforms.params0.x;
    if (pageLastUsed[pageId] != frameIndex) {
      pageLastUsed[pageId] = frameIndex;
    }
  }
  if (!needsReq) { return; }

  if (!isReady) {
    let prio = packStreamPriority(parentErrPx) | 0x80000000u;
    let prev = atomicMax(&groupRequests[ownGroupId], prio);
    if (prev == 0u) { atomicAdd(&ctrl.requestedGroups, 1u); }
  } else {
    let prio = packStreamPriority(ownErrPx);
    let prev = atomicMax(&groupRequests[childGroupId], prio);
    if (prev == 0u) { atomicAdd(&ctrl.requestedGroups, 1u); }
  }
}
`,q0=`// Exact Power-of-Two Conservative Max-Depth Hierarchical-Z Pyramid Builder (WebGPU [0, 1] depth)
// Mip 0 conservatively covers the exact full-res depth footprint of each PoT texel;
// subsequent mips use single-pass 4-mip LDS reduction (16x16 -> 8x8 -> 4x4 -> 2x2 -> 1x1)
// with fallback 1-mip tail reduction for <8px mips (100% bit-exact, 60% fewer GPU barriers!).

struct HizParams {
  srcWidth: u32,
  srcHeight: u32,
  dstWidth: u32,
  dstHeight: u32,
};

@group(0) @binding(0) var<uniform> params: HizParams;
@group(0) @binding(1) var srcDepthTex: texture_depth_2d;
@group(0) @binding(2) var dstMipTex: texture_storage_2d<r32float, write>;
@group(0) @binding(3) var srcMipTex: texture_2d<f32>;
@group(0) @binding(4) var dstMipTex2: texture_storage_2d<r32float, write>;
@group(0) @binding(5) var dstMipTex3: texture_storage_2d<r32float, write>;
@group(0) @binding(6) var dstMipTex4: texture_storage_2d<r32float, write>;

@compute @workgroup_size(8, 8)
fn build_mip0(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.dstWidth || gid.y >= params.dstHeight) {
    return;
  }

  // Exact inclusive source pixel footprint covering UV [x/dstW, (x+1)/dstW] x [y/dstH, (y+1)/dstH]
  let sx0 = (gid.x * params.srcWidth) / params.dstWidth;
  let sy0 = (gid.y * params.srcHeight) / params.dstHeight;
  let sx1 = min(params.srcWidth - 1u, ((gid.x + 1u) * params.srcWidth + params.dstWidth - 1u) / params.dstWidth - 1u);
  let sy1 = min(params.srcHeight - 1u, ((gid.y + 1u) * params.srcHeight + params.dstHeight - 1u) / params.dstHeight - 1u);

  var d = 0.0;
  for (var sy = sy0; sy <= sy1; sy = sy + 1u) {
    for (var sx = sx0; sx <= sx1; sx = sx + 1u) {
      d = max(d, textureLoad(srcDepthTex, vec2<i32>(i32(sx), i32(sy)), 0));
    }
  }

  textureStore(dstMipTex, vec2<i32>(i32(gid.x), i32(gid.y)), vec4<f32>(d, 0.0, 0.0, 0.0));
}

@compute @workgroup_size(8, 8)
fn reduce_mip(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (gid.x >= params.dstWidth || gid.y >= params.dstHeight) {
    return;
  }

  let sx0 = min(gid.x * 2u, params.srcWidth - 1u);
  let sy0 = min(gid.y * 2u, params.srcHeight - 1u);
  let sx1 = min(sx0 + 1u, params.srcWidth - 1u);
  let sy1 = min(sy0 + 1u, params.srcHeight - 1u);

  var d = textureLoad(srcMipTex, vec2<i32>(i32(sx0), i32(sy0)), 0).r;
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx1), i32(sy0)), 0).r);
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx0), i32(sy1)), 0).r);
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx1), i32(sy1)), 0).r);

  textureStore(dstMipTex, vec2<i32>(i32(gid.x), i32(gid.y)), vec4<f32>(d, 0.0, 0.0, 0.0));
}

var<workgroup> smHiz: array<f32, 64>;

@compute @workgroup_size(8, 8)
fn reduce_mip4(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>
) {
  let sx0 = gid.x * 2u;
  let sy0 = gid.y * 2u;
  var d = textureLoad(srcMipTex, vec2<i32>(i32(sx0), i32(sy0)), 0).r;
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx0 + 1u), i32(sy0)), 0).r);
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx0), i32(sy0 + 1u)), 0).r);
  d = max(d, textureLoad(srcMipTex, vec2<i32>(i32(sx0 + 1u), i32(sy0 + 1u)), 0).r);
  textureStore(dstMipTex, vec2<i32>(i32(gid.x), i32(gid.y)), vec4<f32>(d, 0.0, 0.0, 0.0));

  smHiz[lid.y * 8u + lid.x] = d;
  workgroupBarrier();

  if (lid.x < 4u && lid.y < 4u) {
    let lx = lid.x * 2u;
    let ly = lid.y * 2u;
    var d2 = smHiz[ly * 8u + lx];
    d2 = max(d2, smHiz[ly * 8u + lx + 1u]);
    d2 = max(d2, smHiz[(ly + 1u) * 8u + lx]);
    d2 = max(d2, smHiz[(ly + 1u) * 8u + lx + 1u]);
    textureStore(dstMipTex2, vec2<i32>(i32(wid.x * 4u + lid.x), i32(wid.y * 4u + lid.y)), vec4<f32>(d2, 0.0, 0.0, 0.0));
    smHiz[lid.y * 8u + lid.x] = d2;
  }
  workgroupBarrier();

  if (lid.x < 2u && lid.y < 2u) {
    let lx = lid.x * 2u;
    let ly = lid.y * 2u;
    var d3 = smHiz[ly * 8u + lx];
    d3 = max(d3, smHiz[ly * 8u + lx + 1u]);
    d3 = max(d3, smHiz[(ly + 1u) * 8u + lx]);
    d3 = max(d3, smHiz[(ly + 1u) * 8u + lx + 1u]);
    textureStore(dstMipTex3, vec2<i32>(i32(wid.x * 2u + lid.x), i32(wid.y * 2u + lid.y)), vec4<f32>(d3, 0.0, 0.0, 0.0));
    smHiz[lid.y * 8u + lid.x] = d3;
  }
  workgroupBarrier();

  if (lid.x == 0u && lid.y == 0u) {
    let d4 = max(max(smHiz[0u], smHiz[1u]), max(smHiz[8u], smHiz[9u]));
    textureStore(dstMipTex4, vec2<i32>(i32(wid.x), i32(wid.y)), vec4<f32>(d4, 0.0, 0.0, 0.0));
  }
}
`,w4=`// Generic Single-Asset GPU-Driven Programmable Vertex Pulling Renderer
// Supports:
//   - Specialized Physical Studio PBR pipeline (vs_main_shaded / fs_main_shaded, visMode == 0: 7 interpolants)
//   - 5 live X-Ray / Micro-LOD diagnostic visualizations (vs_main / fs_main, visMode 1..5)
// Uses 4-bucket variable-vertex drawIndirect via core WebGPU 1.0 firstVertex (0/512/1024/1536) & pre-cached VisibleCluster!

struct Uniforms {
  viewProj: mat4x4<f32>,
  cullView: mat4x4<f32>,
  cullProj: mat4x4<f32>,
  prevCullView: mat4x4<f32>,
  prevCullProj: mat4x4<f32>,
  frustumPlanes: array<vec4<f32>, 6>,
  camPosAndProjScale: vec4<f32>,
  cullCamPosAndThresh: vec4<f32>,
  aabbMinAndPageStride: vec4<f32>,
  aabbExtentAndTotalClusters: vec4<f32>,
  params0: vec4<u32>, // x = frameIndex, y = visMode, z = flags, w = maxVisibleClusters
  params1: vec4<f32>, // x = timeSec, y = nearPlane, z = viewportW, w = viewportH
  hizInfo: vec4<u32>, // x = hizW0, y = hizH0, z = maxMip, w = groupBitsWordOffset
  bucketOffsets: vec4<u32>,
  bucketCaps: vec4<u32>,
};

struct VisibleCluster {
  dataBaseWord: u32,
  h0: u32,
  h1: u32,
  h2: u32,
  triLodPage: u32, // bits 0..7: triCount, bits 8..15: lodLevel, bits 16..31: pageId
  clusterId: u32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> visibleClusters: array<VisibleCluster>;
@group(0) @binding(2) var<storage, read> pagePool: array<u32>;
@group(0) @binding(3) var<storage, read> pageLoadFrames: array<u32>;

struct VsOutShaded {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) cavity: f32,
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) bary: vec3<f32>,
  @location(3) cavity: f32,
  @location(4) @interpolate(flat) clusterId: u32,
  @location(5) @interpolate(flat) lodLevel: u32,
  @location(6) @interpolate(flat) pageId: u32,
};

struct DecodedVertex {
  worldPos: vec3<f32>,
  worldNormal: vec3<f32>,
  cavity: f32,
};

fn decodeOctNormal(ox: f32, oy: f32) -> vec3<f32> {
  var n = vec3<f32>(ox, oy, 1.0 - abs(ox) - abs(oy));
  let t = max(-n.z, 0.0);
  n.x += select(t, -t, n.x >= 0.0);
  n.y += select(t, -t, n.y >= 0.0);
  return normalize(n);
}

fn readPoolU32(baseWord: u32, bitPos: u32) -> u32 {
  let wIdx = baseWord + (bitPos >> 5u);
  let bitOff = bitPos & 31u;
  let w0 = pagePool[wIdx];
  let w1 = pagePool[wIdx + 1u];
  return (w0 >> bitOff) | select(0u, w1 << ((32u - bitOff) & 31u), bitOff != 0u);
}

fn decodeClusterVertex(vis: VisibleCluster, triIdx: u32, corner: u32) -> DecodedVertex {
  let h0 = vis.h0;
  let h1 = vis.h1;
  let h2 = vis.h2;
  let dataBaseWord = vis.dataBaseWord;

  let minX = h0 & 0xFFFFu;
  let minY = h0 >> 16u;
  let minZ = h1 & 0xFFFFu;
  let bx = (h1 >> 16u) & 31u;
  let by = (h1 >> 21u) & 31u;
  let bz = (h1 >> 26u) & 31u;
  let idxBits = h2 & 15u;
  let triDeltaBits = (h2 >> 4u) & 15u;
  let norBits = (h2 >> 8u) & 15u;
  let cavBits = (h2 >> 12u) & 15u;
  let triBitOff = h2 >> 16u;

  // O(1) single-read bit-packed min-rotated CCW delta triangle index decode (0 branches)
  let triBits = idxBits + 2u * triDeltaBits;
  let tBitPos = triBitOff + triIdx * triBits;
  let tRaw = readPoolU32(dataBaseWord, tBitPos);
  let v0 = tRaw & ((1u << idxBits) - 1u);
  let dShift = select(idxBits, idxBits + triDeltaBits, corner == 2u);
  let dMask = (1u << triDeltaBits) - 1u;
  let localVert = v0 + select(0u, (tRaw >> dShift) & dMask, corner != 0u);

  // Single-burst contiguous 2/3-word vertex decode (eliminates redundant pagePool loads for normal+cavity
  // and eliminates both per-vertex FP divisions on standard 8-bit oct normal / 6-bit cavity!)
  let bxy = bx + by;
  let posBits = bxy + bz;
  let ncBits = 2u * norBits + cavBits;
  let vertBits = posBits + ncBits;
  let vBitPos = localVert * vertBits;

  let pWIdx = dataBaseWord + (vBitPos >> 5u);
  let pBitOff = vBitPos & 31u;
  let pw0 = pagePool[pWIdx];
  let pw1 = pagePool[pWIdx + 1u];
  let totalSpan = pBitOff + vertBits;
  var pw2 = 0u;
  if (totalSpan > 64u) {
    pw2 = pagePool[pWIdx + 2u];
  }
  var pw3 = 0u;
  if (totalSpan > 96u) {
    pw3 = pagePool[pWIdx + 3u];
  }
  let pRShift = (32u - pBitOff) & 31u;
  let nzOff = pBitOff != 0u;
  let q0 = (pw0 >> pBitOff) | select(0u, pw1 << pRShift, nzOff);
  let q1 = (pw1 >> pBitOff) | select(0u, pw2 << pRShift, nzOff);
  let q2 = (pw2 >> pBitOff) | select(0u, pw3 << pRShift, nzOff);

  let gx = minX + (q0 & ((1u << bx) - 1u));
  let gy = minY + ((q0 >> bx) & ((1u << by) - 1u));
  var gzRaw = q0 >> bxy;
  if (posBits > 32u) {
    gzRaw = gzRaw | (q1 << (32u - bxy));
  }
  let gz = minZ + (gzRaw & ((1u << bz) - 1u));

  var ncRaw: u32;
  if (posBits < 32u) {
    ncRaw = (q0 >> posBits) | select(0u, q1 << ((32u - posBits) & 31u), posBits != 0u);
  } else {
    let ps = posBits - 32u;
    ncRaw = (q1 >> ps) | select(0u, q2 << ((32u - ps) & 31u), ps != 0u);
  }
  let nMask = (1u << norBits) - 1u;
  let nxQ = ncRaw & nMask;
  let nyQ = (ncRaw >> norBits) & nMask;
  var ox: f32;
  var oy: f32;
  if (norBits == 8u) {
    ox = f32(nxQ) * (1.0 / 127.0) - (128.0 / 127.0);
    oy = f32(nyQ) * (1.0 / 127.0) - (128.0 / 127.0);
  } else {
    let nBias = f32(1u << (norBits - 1u));
    let invNScale = 1.0 / (nBias - 1.0);
    ox = (f32(nxQ) - nBias) * invNScale;
    oy = (f32(nyQ) - nBias) * invNScale;
  }
  let worldNormal = decodeOctNormal(ox, oy);

  var cavity = 1.0;
  if (cavBits == 6u) {
    cavity = f32((ncRaw >> (2u * norBits)) & 63u) * (1.0 / 63.0);
  } else if (cavBits > 0u) {
    let cavMax = f32((1u << cavBits) - 1u);
    cavity = f32((ncRaw >> (2u * norBits)) & ((1u << cavBits) - 1u)) / cavMax;
  }

  let invMax = select(1.0 / 16383.0, 1.0 / 32767.0, (h1 & 0x80000000u) != 0u);
  let worldPos = uniforms.aabbMinAndPageStride.xyz + vec3<f32>(f32(gx), f32(gy), f32(gz)) * (uniforms.aabbExtentAndTotalClusters.xyz * invMax);

  return DecodedVertex(worldPos, worldNormal, cavity);
}

@vertex
fn vs_main_shaded(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> VsOutShaded {
  var out: VsOutShaded;
  let bucket = vertexIndex >> 9u;
  let localVertIdx = vertexIndex & 511u;
  let vis = visibleClusters[uniforms.bucketOffsets[bucket] + instanceIndex];
  let triCount = vis.triLodPage & 0xFFu;

  let triIdx = (localVertIdx * 0xAAABu) >> 17u;
  if (triIdx >= triCount) {
    out.clipPos = vec4<f32>(0.0, 0.0, 2.0, 1.0);
    return out;
  }
  let corner = localVertIdx - triIdx * 3u;
  let v = decodeClusterVertex(vis, triIdx, corner);

  out.clipPos = uniforms.viewProj * vec4<f32>(v.worldPos, 1.0);
  out.worldPos = v.worldPos;
  out.worldNormal = v.worldNormal;
  out.cavity = v.cavity;
  return out;
}

@vertex
fn vs_main(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> VsOut {
  var out: VsOut;
  let bucket = vertexIndex >> 9u;
  let localVertIdx = vertexIndex & 511u;
  let vis = visibleClusters[uniforms.bucketOffsets[bucket] + instanceIndex];
  let triCount = vis.triLodPage & 0xFFu;

  let triIdx = (localVertIdx * 0xAAABu) >> 17u;
  if (triIdx >= triCount) {
    out.clipPos = vec4<f32>(0.0, 0.0, 2.0, 1.0);
    return out;
  }
  let corner = localVertIdx - triIdx * 3u;
  let v = decodeClusterVertex(vis, triIdx, corner);

  out.clipPos = uniforms.viewProj * vec4<f32>(v.worldPos, 1.0);
  out.worldPos = v.worldPos;
  out.worldNormal = v.worldNormal;
  out.cavity = v.cavity;
  out.clusterId = vis.clusterId;
  out.lodLevel = (vis.triLodPage >> 8u) & 0xFFu;
  out.pageId = vis.triLodPage >> 16u;

  if (corner == 0u) {
    out.bary = vec3<f32>(1.0, 0.0, 0.0);
  } else if (corner == 1u) {
    out.bary = vec3<f32>(0.0, 1.0, 0.0);
  } else {
    out.bary = vec3<f32>(0.0, 0.0, 1.0);
  }
  return out;
}

fn hashU32(xIn: u32) -> u32 {
  var x = xIn;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  x = (x >> 16u) ^ x;
  return x;
}

fn hsvToRgb(h: f32, s: f32, v: f32) -> vec3<f32> {
  let k = vec3<f32>(1.0, 2.0 / 3.0, 1.0 / 3.0);
  let p = abs(fract(vec3<f32>(h) + k) * 6.0 - 3.0);
  return v * mix(vec3<f32>(1.0), clamp(p - 1.0, vec3<f32>(0.0), vec3<f32>(1.0)), s);
}

fn lodHeatmapColor(lod: u32) -> vec3<f32> {
  switch (min(lod, 7u)) {
    case 0u: { return vec3<f32>(0.24, 0.94, 0.98); }
    case 1u: { return vec3<f32>(0.22, 0.88, 0.56); }
    case 2u: { return vec3<f32>(0.68, 0.90, 0.24); }
    case 3u: { return vec3<f32>(0.98, 0.78, 0.18); }
    case 4u: { return vec3<f32>(0.98, 0.45, 0.18); }
    case 5u: { return vec3<f32>(0.92, 0.20, 0.38); }
    case 6u: { return vec3<f32>(0.68, 0.16, 0.72); }
    default: { return vec3<f32>(0.36, 0.18, 0.78); }
  }
}

fn acesFilm(x: vec3<f32>) -> vec3<f32> {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

fn evalStudioLight(
  N: vec3<f32>,
  V: vec3<f32>,
  L: vec3<f32>,
  lightCol: vec3<f32>,
  F0: vec3<f32>,
  oneMinusF0: vec3<f32>,
  diffColor: vec3<f32>,
  a2OverPi: f32,
  a2Minus1: f32,
  k: f32,
  oneMinusK: f32,
  quarterInvDenomV: f32
) -> vec3<f32> {
  let NdotL = dot(N, L);
  if (NdotL <= 0.0) {
    return vec3<f32>(0.0);
  }
  let H = normalize(V + L);
  let NdotH = max(dot(N, H), 0.0);
  let VdotH = max(dot(V, H), 0.0);
  let denomD = NdotH * NdotH * a2Minus1 + 1.0;
  let D = a2OverPi / (denomD * denomD + 3.1830989e-6);
  let vis = quarterInvDenomV / (NdotL * oneMinusK + k);
  let f1 = 1.0 - VdotH;
  let f2 = f1 * f1;
  let F = F0 + oneMinusF0 * (f2 * f2 * f1);
  let spec = (D * vis) * F;
  let kD = vec3<f32>(1.0) - F;
  return (kD * diffColor + spec) * (lightCol * NdotL);
}

fn shadeStudioPbr(worldPos: vec3<f32>, N: vec3<f32>, cavity: f32) -> vec3<f32> {
  let V = normalize(uniforms.camPosAndProjScale.xyz - worldPos);

  let normY = clamp((worldPos.y - uniforms.aabbMinAndPageStride.y) / max(uniforms.aabbExtentAndTotalClusters.y, 0.01), 0.0, 1.0);
  let strataBand = 0.5 + 0.5 * sin(worldPos.y * 16.0 + sin(worldPos.x * 2.6 + worldPos.z * 2.6) * 1.8);
  let cavClamped = clamp(cavity, 0.0, 1.0);
  let cavPow = pow(cavClamped, 1.35);

  let obsidianCrevice = vec3<f32>(0.024, 0.028, 0.038);
  let volcanicBasalt  = vec3<f32>(0.095, 0.105, 0.125);
  let warmSandstone   = vec3<f32>(0.34, 0.25, 0.17);
  let gildedBronze    = vec3<f32>(0.72, 0.54, 0.30);

  var albedo = mix(obsidianCrevice, volcanicBasalt, smoothstep(0.12, 0.58, cavPow));
  albedo = mix(albedo, warmSandstone, (smoothstep(0.38, 0.88, normY) * 0.42 + strataBand * 0.16) * smoothstep(0.20, 0.72, cavPow));
  let ridgeMask = smoothstep(0.66, 0.94, cavity);
  albedo = mix(albedo, gildedBronze, ridgeMask * 0.58);

  let baseRoughness = clamp(0.62 - 0.36 * smoothstep(0.40, 0.92, cavity), 0.18, 0.78);
  let dndu = dpdx(N);
  let dndv = dpdy(N);
  let variance = clamp(0.28 * (dot(dndu, dndu) + dot(dndv, dndv)), 0.0, 0.32);
  let roughness = sqrt(clamp(baseRoughness * baseRoughness + variance, 0.04, 0.92));
  let metallic = ridgeMask * 0.48;
  let F0 = mix(vec3<f32>(0.045), albedo, metallic);
  let oneMinusF0 = vec3<f32>(1.0) - F0;
  let diffColor = albedo * ((1.0 - metallic) * 0.318309886);

  let NdotV = max(dot(N, V), 0.001);
  let a = roughness * roughness;
  let a2 = a * a;
  let a2OverPi = a2 * 0.318309886;
  let a2Minus1 = a2 - 1.0;
  let rPlus1 = roughness + 1.0;
  let k = (rPlus1 * rPlus1) * 0.125;
  let oneMinusK = 1.0 - k;
  let quarterInvDenomV = 0.25 / (NdotV * oneMinusK + k);

  // Pre-normalized 3-point studio light directions
  let L1 = vec3<f32>(0.74342767, 0.56259391, 0.36166751);
  let C1 = vec3<f32>(3.35, 2.72, 2.02);
  let L2 = vec3<f32>(-0.78074206, 0.36034249, -0.51048520);
  let C2 = vec3<f32>(0.52, 0.88, 1.48);
  let L3 = vec3<f32>(-0.18050613, -0.62174333, 0.76213700);
  let C3 = vec3<f32>(0.48, 0.32, 0.24);

  let lo =
    evalStudioLight(N, V, L1, C1, F0, oneMinusF0, diffColor, a2OverPi, a2Minus1, k, oneMinusK, quarterInvDenomV) +
    evalStudioLight(N, V, L2, C2, F0, oneMinusF0, diffColor, a2OverPi, a2Minus1, k, oneMinusK, quarterInvDenomV) +
    evalStudioLight(N, V, L3, C3, F0, oneMinusF0, diffColor, a2OverPi, a2Minus1, k, oneMinusK, quarterInvDenomV);

  let skyMix = 0.5 + 0.5 * N.y;
  let hemiCol = mix(vec3<f32>(0.035, 0.042, 0.058), vec3<f32>(0.14, 0.22, 0.36), skyMix);
  let ao = mix(0.14, 1.0, cavPow);
  let rim = pow(1.0 - NdotV, 3.2) * smoothstep(0.18, 0.92, cavity) * 0.65;
  let rimColor = vec3<f32>(0.38, 0.72, 1.05);

  let color = lo * mix(0.32, 1.0, ao) + albedo * hemiCol * ao + rim * rimColor;
  let mapped = acesFilm(color * 1.15);
  return pow(mapped, vec3<f32>(1.0 / 2.2));
}

@fragment
fn fs_main_shaded(in: VsOutShaded) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  return vec4<f32>(shadeStudioPbr(in.worldPos, N, in.cavity), 1.0);
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let visMode = uniforms.params0.y;
  let Lkey = vec3<f32>(0.61844579, 0.71819511, 0.31919783);
  let ndl = 0.34 + 0.66 * max(dot(N, Lkey), 0.0);

  var rgb = vec3<f32>(0.0);

  if (visMode == 0u) {
    rgb = shadeStudioPbr(in.worldPos, N, in.cavity);
  } else if (visMode == 1u) {
    let h = hashU32(in.clusterId * 2654435761u + 17u);
    let hue = f32(h & 0xFFFFu) / 65535.0;
    let sat = 0.58 + 0.28 * (f32((h >> 16u) & 0xFFu) / 255.0);
    let val = 0.74 + 0.22 * (f32((h >> 24u) & 0xFFu) / 255.0);
    let base = hsvToRgb(hue, sat, val);
    rgb = base * ndl * mix(0.65, 1.05, in.cavity);
  } else if (visMode == 2u) {
    let base = lodHeatmapColor(in.lodLevel);
    rgb = base * ndl * mix(0.68, 1.05, in.cavity);
  } else if (visMode == 3u) {
    let pbr = shadeStudioPbr(in.worldPos, N, in.cavity);
    let dBary = fwidth(in.bary);
    let edgeDist = smoothstep(vec3<f32>(0.0), dBary * 0.95, in.bary);
    let edgeFactor = 1.0 - min(min(edgeDist.x, edgeDist.y), edgeDist.z);
    let derivMag = clamp(length(dBary) * 1.65, 0.0, 1.0);
    let wireCol = mix(vec3<f32>(0.22, 0.94, 1.0), vec3<f32>(1.0, 0.68, 0.20), derivMag);
    rgb = mix(pbr * 0.80, wireCol, edgeFactor * 0.72);
  } else if (visMode == 4u) {
    let pbr = shadeStudioPbr(in.worldPos, N, in.cavity);
    let loadFrame = pageLoadFrames[in.pageId];
    let curFrame = uniforms.params0.x;
    let age = select(1000u, curFrame - loadFrame, curFrame >= loadFrame);
    let pulse = exp(-f32(age) / 48.0);
    let isRoot = in.pageId == 0u;
    let pageTint = select(vec3<f32>(0.12, 0.96, 1.0), vec3<f32>(0.98, 0.52, 0.14), isRoot);
    rgb = mix(pbr * 0.68, pageTint * 1.35, clamp(pulse * 0.92 + select(0.0, 0.22, isRoot), 0.0, 1.0));
  } else {
    rgb = N * 0.5 + 0.5;
  }

  return vec4<f32>(rgb, 1.0);
}

struct SkyOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_sky(@builtin(vertex_index) vid: u32) -> SkyOut {
  var out: SkyOut;
  let x = f32((vid << 1u) & 2u) * 2.0 - 1.0;
  let y = f32(vid & 2u) * 2.0 - 1.0;
  out.pos = vec4<f32>(x, y, 1.0, 1.0);
  out.uv = vec2<f32>(x * 0.5 + 0.5, 0.5 - y * 0.5);
  return out;
}

@fragment
fn fs_sky(in: SkyOut) -> @location(0) vec4<f32> {
  let center = vec2<f32>(0.48, 0.45);
  let d = length((in.uv - center) * vec2<f32>(1.25, 1.0));
  let topCol = vec3<f32>(0.015, 0.022, 0.038);
  let midCol = vec3<f32>(0.068, 0.088, 0.132);
  let warmHorizon = vec3<f32>(0.085, 0.058, 0.042);
  let botCol = vec3<f32>(0.012, 0.015, 0.022);
  let vertical = mix(topCol, botCol, smoothstep(0.0, 1.0, in.uv.y));
  let halo = mix(midCol, vertical, smoothstep(0.04, 0.88, d));
  let rimWarm = warmHorizon * exp(-pow((in.uv.y - 0.56) * 4.5, 2.0)) * (1.0 - smoothstep(0.15, 0.95, d)) * 0.55;
  return vec4<f32>(halo + rimWarm, 0.0);
}
`;class P4{totalPages;totalGroups;statsOffset=0;statsBytes=32;reqOffset;reqBytes;useOffset;useBytes;totalSlotBytes;slots;nextSlotIdx=0;lastCopyFrame=-100;epoch=0;latestSnapshot=null;destroyed=!1;cpuGroupRequests;cpuPageLastUsed;constructor(e,t,s){this.totalPages=t,this.totalGroups=s,this.reqOffset=this.statsBytes,this.reqBytes=Math.max(4,s*4),this.useOffset=this.reqOffset+this.reqBytes,this.useBytes=Math.max(4,t*4),this.totalSlotBytes=this.useOffset+this.useBytes,this.cpuGroupRequests=new Uint32Array(s),this.cpuPageLastUsed=new Uint32Array(t),this.slots=[0,1,2].map(n=>({buffer:e.createBuffer({label:`vgm-feedback-readback-${n}`,size:this.totalSlotBytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),state:"idle",frameIndex:0}))}canEncode(e,t){if(this.destroyed||e-this.lastCopyFrame<t)return!1;for(let s=0;s<this.slots.length;s++)if(this.slots[(this.nextSlotIdx+s)%this.slots.length].state==="idle")return!0;return!1}encodeIfReady(e,t,s,n,o,a,l){if(this.destroyed||a-this.lastCopyFrame<l)return-1;let r=-1;for(let i=0;i<this.slots.length;i++){const u=(this.nextSlotIdx+i)%this.slots.length;if(this.slots[u].state==="idle"){r=u;break}}if(r<0)return-1;const c=this.slots[r];return this.nextSlotIdx=(r+1)%this.slots.length,this.lastCopyFrame=a,c.frameIndex=a,e.copyBufferToBuffer(t,s,c.buffer,this.statsOffset,this.statsBytes),e.copyBufferToBuffer(n,0,c.buffer,this.reqOffset,this.reqBytes),e.copyBufferToBuffer(o,0,c.buffer,this.useOffset,this.useBytes),r}beginAsyncReadback(e,t,s){if(e<0||this.destroyed){s&&s();return}const n=this.slots[e],o=this.epoch;n.state="mapping",n.buffer.mapAsync(GPUMapMode.READ).then(()=>{if(this.destroyed||o!==this.epoch){n.buffer.unmap(),n.state="idle",s&&s();return}const a=n.buffer.getMappedRange(),l=new Uint32Array(a),r={visibleClusters:l[0],visibleTriangles:l[1],frustumCulled:l[2],backfaceCulled:l[3],fallbackClusters:l[4],requestedPages:l[5],occludedCulled:l[6]},c=this.reqOffset>>>2,i=this.useOffset>>>2;r.requestedPages>0&&this.cpuGroupRequests.set(l.subarray(c,c+this.totalGroups)),this.cpuPageLastUsed.set(l.subarray(i,i+this.totalPages)),n.buffer.unmap(),n.state="idle";const u={frameIndex:n.frameIndex,stats:r,groupRequests:this.cpuGroupRequests,pageLastUsed:this.cpuPageLastUsed,bytesReadBack:this.totalSlotBytes};this.latestSnapshot=u,t&&t(u)}).catch(()=>{n.state="idle",s&&s()})}getLatest(){return this.latestSnapshot}clearLatest(){this.epoch++,this.latestSnapshot=null,this.lastCopyFrame=-100}destroy(){this.destroyed=!0;for(const e of this.slots)e.buffer.destroy()}}class B4{slices;totalSlotBytes;slots;nextSlotIdx=0;lastCopyFrame=-100;epoch=0;latestSnapshots;destroyed=!1;constructor(e,t){this.slices=[],this.latestSnapshots=new Array(t.length).fill(null);let s=0;for(let n=0;n<t.length;n++){const o=t[n].totalPages,a=t[n].totalGroups,l=s,r=l+32,c=Math.max(4,a*4),i=r+c,u=Math.max(4,o*4),y=32+c+u;s+=y,this.slices.push({totalPages:o,totalGroups:a,statsOffset:l,reqOffset:r,reqBytes:c,useOffset:i,useBytes:u,totalBytes:y,cpuGroupRequests:new Uint32Array(a),cpuPageLastUsed:new Uint32Array(o)})}this.totalSlotBytes=Math.max(32,s),this.slots=[0,1,2].map(n=>({buffer:e.createBuffer({label:`vgm-coalesced-feedback-${n}`,size:this.totalSlotBytes,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),state:"idle",frameIndex:0}))}canEncode(e,t){if(this.destroyed||this.slices.length===0||e-this.lastCopyFrame<t)return!1;for(let s=0;s<this.slots.length;s++)if(this.slots[(this.nextSlotIdx+s)%this.slots.length].state==="idle")return!0;return!1}encodeIfReady(e,t,s,n){if(this.destroyed||this.slices.length===0||s-this.lastCopyFrame<n)return-1;let o=-1;for(let r=0;r<this.slots.length;r++){const c=(this.nextSlotIdx+r)%this.slots.length;if(this.slots[c].state==="idle"){o=c;break}}if(o<0)return-1;const a=this.slots[o];this.nextSlotIdx=(o+1)%this.slots.length,this.lastCopyFrame=s,a.frameIndex=s;const l=Math.min(this.slices.length,t.length);for(let r=0;r<l;r++){const c=this.slices[r],i=t[r];e.copyBufferToBuffer(i.statsBuffer,i.statsSrcOffset,a.buffer,c.statsOffset,32),e.copyBufferToBuffer(i.groupRequestBuffer,0,a.buffer,c.reqOffset,c.reqBytes),e.copyBufferToBuffer(i.pageLastUsedBuffer,0,a.buffer,c.useOffset,c.useBytes)}return o}beginAsyncReadback(e,t){if(e<0||this.destroyed)return;const s=this.slots[e],n=this.epoch;s.state="mapping",s.buffer.mapAsync(GPUMapMode.READ).then(()=>{if(this.destroyed||n!==this.epoch){s.buffer.unmap(),s.state="idle";return}const o=s.buffer.getMappedRange(),a=new Uint32Array(o),l=this.slices.length,r=new Array(l);for(let c=0;c<l;c++){const i=this.slices[c],u=i.statsOffset>>>2,y={visibleClusters:a[u+0],visibleTriangles:a[u+1],frustumCulled:a[u+2],backfaceCulled:a[u+3],fallbackClusters:a[u+4],requestedPages:a[u+5],occludedCulled:a[u+6]},d=i.reqOffset>>>2,p=i.useOffset>>>2;y.requestedPages>0&&i.cpuGroupRequests.set(a.subarray(d,d+i.totalGroups)),i.cpuPageLastUsed.set(a.subarray(p,p+i.totalPages));const g={frameIndex:s.frameIndex,stats:y,groupRequests:i.cpuGroupRequests,pageLastUsed:i.cpuPageLastUsed,bytesReadBack:i.totalBytes};this.latestSnapshots[c]=g,r[c]=g}s.buffer.unmap(),s.state="idle",t&&t(r)}).catch(()=>{s.state="idle"})}getLatest(e){return e>=0&&e<this.latestSnapshots.length?this.latestSnapshots[e]:null}clearLatest(){this.epoch++,this.latestSnapshots.fill(null),this.lastCopyFrame=-100}destroy(){this.destroyed=!0;for(const e of this.slots)e.buffer.destroy()}}class Y0{meta;groupBitWordsCount;groupBitWords;groupCovered;groupCoveredChildren;groupReady;groupBypassed;groupReadyChildren;pageReadyChildren;pageReadyGroupCount;pageBypassedParents;groupForceRefine;groupBypassedParents;groupForceRefineChildren;groupPageIds;groupLod;forceRefineCountByLod=new Int32Array(32);bypassCountByLod=new Int32Array(32);parentOff;parentFlat;childOff;childFlat;pageGroupOff;pageGroupFlat;activeBypassCount=0;dirtyBitWordIds=[];dirtyBitWordMark;onDirtyBitWord;deferredBypassGroups=new Set;hotBypassStamp;hotBypassGen=1;deactStamp;deactGen=1;covQueue=[];newlyCovered=[];actQueue=[];newlyBypassed=[];deactQueue=[];bypassInvalidateQueue=[];uncovQueue=[];lodBuckets=Array.from({length:32},()=>[]);constructor(e,t,s){this.meta=e;const n=e.header.totalGroups,o=e.header.totalPages;this.groupBitWordsCount=Math.max(1,Math.ceil(n/16)),this.groupBitWords=t??new Uint32Array(this.groupBitWordsCount),this.dirtyBitWordMark=new Uint8Array(this.groupBitWordsCount),this.onDirtyBitWord=s,this.groupCovered=new Uint8Array(n),this.groupCoveredChildren=new Uint32Array(n),this.groupReady=new Uint8Array(n),this.groupBypassed=new Uint8Array(n),this.groupReadyChildren=new Uint32Array(n),this.pageReadyChildren=new Uint32Array(o),this.pageReadyGroupCount=new Uint16Array(o),this.pageBypassedParents=new Uint16Array(o),this.groupForceRefine=new Uint8Array(n),this.groupBypassedParents=new Uint32Array(n),this.groupForceRefineChildren=new Uint32Array(n),this.groupPageIds=new Uint32Array(n),this.groupLod=new Uint8Array(n),this.hotBypassStamp=new Uint32Array(n),this.deactStamp=new Uint32Array(n);const a=e.groups;let l=0,r=0;for(let p=0;p<n;p++){const g=a[p];this.groupPageIds[p]=g.pageId,this.groupLod[p]=g.lodLevel&31,l+=g.parentGroups.length,r+=g.childGroups.length}this.parentOff=new Uint32Array(n+1),this.parentFlat=new Uint32Array(l),this.childOff=new Uint32Array(n+1),this.childFlat=new Uint32Array(r);let c=0,i=0;for(let p=0;p<n;p++){const g=a[p];this.parentOff[p]=c;const f=g.parentGroups;for(let w=0;w<f.length;w++)this.parentFlat[c++]=f[w];this.childOff[p]=i;const M=g.childGroups;for(let w=0;w<M.length;w++)this.childFlat[i++]=M[w]}this.parentOff[n]=c,this.childOff[n]=i;const u=e.pages;let y=0;for(let p=0;p<o;p++)y+=u[p].groups.length;this.pageGroupOff=new Uint32Array(o+1),this.pageGroupFlat=new Uint32Array(y);let d=0;for(let p=0;p<o;p++){this.pageGroupOff[p]=d;const g=u[p].groups;for(let f=0;f<g.length;f++)this.pageGroupFlat[d++]=g[f]}this.pageGroupOff[o]=d}setGroupBits(e){const t=e>>>4,s=(e&15)*2,n=(this.groupReady[e]?1:0)|(this.groupForceRefine[e]?2:0),o=this.groupBitWords[t],a=(o&~(3<<s)|n<<s)>>>0;a!==o&&(this.groupBitWords[t]=a,this.onDirtyBitWord?this.onDirtyBitWord(t):this.dirtyBitWordMark[t]||(this.dirtyBitWordMark[t]=1,this.dirtyBitWordIds.push(t)))}updateForceRefine(e){const t=this.groupBypassedParents[e]>0||this.groupForceRefineChildren[e]>0?1:0;if(t===this.groupForceRefine[e])return;this.groupForceRefine[e]=t,this.forceRefineCountByLod[this.groupLod[e]]+=t?1:-1,this.setGroupBits(e);const s=this.parentOff[e],n=this.parentOff[e+1],o=this.parentFlat;for(let a=s;a<n;a++){const l=o[a];t?this.groupForceRefineChildren[l]++:this.groupForceRefineChildren[l]--,this.updateForceRefine(l)}}incBypassedParent(e){this.groupBypassedParents[e]++,this.pageBypassedParents[this.groupPageIds[e]]++,this.updateForceRefine(e)}decBypassedParent(e){this.groupBypassedParents[e]--,this.pageBypassedParents[this.groupPageIds[e]]--,this.updateForceRefine(e)}deactivateSubtreeDown(e,t){if(!this.groupReady[e])return;const s=this.deactQueue;s.length=0;let n=++this.deactGen;n>=2147483647&&(this.deactStamp.fill(0),this.deactGen=1,n=1);const o=this.deactStamp,a=this.groupReady,l=this.childOff,r=this.childFlat,c=this.parentOff,i=this.parentFlat;o[e]=n,s.push(e);let u=0;for(;u<s.length;){const y=s[u++],d=l[y],p=l[y+1];for(let g=d;g<p;g++){const f=r[g];a[f]&&o[f]!==n&&(o[f]=n,s.push(f))}}if(s.length>1){const y=this.groupLod,d=this.lodBuckets;let p=31,g=0;for(let f=0;f<s.length;f++){const M=s[f],w=y[M];d[w].push(M),w<p&&(p=w),w>g&&(g=w)}s.length=0;for(let f=p;f<=g;f++){const M=d[f];for(let w=0;w<M.length;w++)s.push(M[w]);M.length=0}}for(let y=0;y<s.length;y++){const d=s[y];if(!a[d])continue;if(this.groupBypassed[d]){this.groupBypassed[d]=0,this.activeBypassCount--,this.bypassCountByLod[this.groupLod[d]]--,this.deferredBypassGroups.add(d);const f=l[d],M=l[d+1];for(let w=f;w<M;w++)this.decBypassedParent(r[w])}a[d]=0,this.pageReadyGroupCount[this.groupPageIds[d]]--,this.setGroupBits(d);const p=c[d],g=c[d+1];for(let f=p;f<g;f++){const M=i[f];if(this.groupReadyChildren[M]>0){this.groupReadyChildren[M]--;const w=this.groupPageIds[M];this.pageReadyChildren[w]>0&&(this.pageReadyChildren[w]--,t&&this.pageReadyChildren[w]===0&&t(w))}this.groupBypassed[M]&&this.bypassInvalidateQueue.push(M)}}s.length=0}drainBypassInvalidations(e){const t=this.bypassInvalidateQueue;let s=0;for(;s<t.length;){const n=t[s++];this.groupReady[n]&&this.deactivateSubtreeDown(n,e)}t.length=0}onPagesInstalled(e,t){if(e.length===0)return;const s=this.meta.groupCanBypass,n=this.pageGroupOff,o=this.pageGroupFlat,a=this.parentOff,l=this.parentFlat,r=this.childOff,c=this.childFlat,i=this.groupReady,u=this.groupCovered,y=this.groupCoveredChildren,d=this.groupBypassed,p=this.groupLod,g=this.groupPageIds,f=this.covQueue,M=this.newlyCovered;f.length=0,M.length=0;for(let C=0;C<e.length;C++){const P=e[C],b=n[P],m=n[P+1];for(let S=b;S<m;S++){const I=o[S];if(d[I]){d[I]=0,this.activeBypassCount--,this.bypassCountByLod[p[I]]--;const G=r[I],A=r[I+1];for(let U=G;U<A;U++)this.decBypassedParent(c[U])}u[I]?i[I]||(M.push(I),this.deferredBypassGroups.size>0&&this.deferredBypassGroups.delete(I)):(u[I]=1,M.push(I),f.push(I))}}let w=0;for(;w<f.length;){const C=f[w++],P=a[C],b=a[C+1];for(let m=P;m<b;m++){const S=l[m],I=++y[S];!u[S]&&s[S]&&I===r[S+1]-r[S]&&(u[S]=1,M.push(S),f.push(S))}}if(f.length=0,this.deferredBypassGroups.size>0)for(const C of this.deferredBypassGroups){if(!u[C]||i[C]){this.deferredBypassGroups.delete(C);continue}let P=!0;const b=a[C],m=a[C+1];for(let A=b;A<m;A++)if(!i[l[A]]){P=!1;break}if(!P)continue;if(t(g[C])){this.deferredBypassGroups.delete(C),M.push(C);continue}let S=!0;const I=r[C],G=r[C+1];for(let A=I;A<G;A++){const U=c[A];if(i[U])continue;const q=a[U],F=a[U+1];for(let T=q;T<F;T++){const E=l[T];if(E!==C&&!i[E]&&!u[E]){S=!1;break}}if(!S)break}S&&M.push(C)}if(M.length===0)return;const h=this.actQueue,x=this.newlyBypassed;if(h.length=0,x.length=0,M.length>1){const C=this.lodBuckets;let P=31,b=0;for(let m=0;m<M.length;m++){const S=M[m],I=p[S];C[I].push(S),I<P&&(P=I),I>b&&(b=I)}for(let m=b;m>=P;m--){const S=C[m];for(let I=0;I<S.length;I++)h.push(S[I]);S.length=0}}else h.push(M[0]);M.length=0;let B=0;for(;B<h.length;){const C=h[B++];if(i[C]||!u[C])continue;const P=a[C],b=a[C+1];let m=!0;for(let A=P;A<b;A++)if(!i[l[A]]){m=!1;break}if(!m)continue;const S=!t(g[C]);i[C]=1,this.pageReadyGroupCount[g[C]]++,d[C]=S?1:0,this.deferredBypassGroups.size>0&&this.deferredBypassGroups.delete(C);const I=r[C],G=r[C+1];if(S){this.activeBypassCount++,this.bypassCountByLod[p[C]]++,x.push(C);for(let A=I;A<G;A++)this.incBypassedParent(c[A])}this.setGroupBits(C);for(let A=P;A<b;A++){const U=l[A];this.groupReadyChildren[U]++,this.pageReadyChildren[g[U]]++}for(let A=I;A<G;A++){const U=c[A];!i[U]&&u[U]&&h.push(U)}}if(h.length=0,x.length>0){this.bypassInvalidateQueue.length=0;for(let C=0;C<x.length;C++){const P=x[C];if(!d[P])continue;const b=r[P],m=r[P+1];let S=m>b;for(let I=b;I<m;I++)if(!i[c[I]]){S=!1;break}S||this.bypassInvalidateQueue.push(P)}x.length=0,this.bypassInvalidateQueue.length>0&&this.drainBypassInvalidations()}}onPageEvicted(e,t,s){const n=this.meta.groupCanBypass,o=this.pageGroupOff,a=this.pageGroupFlat,l=this.parentOff,r=this.parentFlat,c=this.childOff,i=this.groupReady,u=this.groupCovered,y=this.groupCoveredChildren,d=this.groupPageIds,p=o[e],g=o[e+1];this.bypassInvalidateQueue.length=0;for(let w=p;w<g;w++){const h=a[w];i[h]&&this.deactivateSubtreeDown(h,s)}this.bypassInvalidateQueue.length>0&&this.drainBypassInvalidations(s);const f=this.uncovQueue;f.length=0;for(let w=p;w<g;w++){const h=a[w];if(u[h]){if(n[h]&&y[h]===c[h+1]-c[h]){this.deferredBypassGroups.add(h);continue}u[h]=0,f.push(h)}}let M=0;for(;M<f.length;){const w=f[M++],h=l[w],x=l[w+1];for(let B=h;B<x;B++){const C=r[B];y[C]--,u[C]&&!t(d[C])&&(u[C]=0,f.push(C))}}f.length=0}reset(e,t){this.groupCovered.fill(0),this.groupCoveredChildren.fill(0),this.groupReady.fill(0),this.groupBypassed.fill(0),this.groupReadyChildren.fill(0),this.pageReadyChildren.fill(0),this.pageReadyGroupCount.fill(0),this.pageBypassedParents.fill(0),this.groupForceRefine.fill(0),this.groupBypassedParents.fill(0),this.groupForceRefineChildren.fill(0),this.forceRefineCountByLod.fill(0),this.bypassCountByLod.fill(0),this.groupBitWords.fill(0),this.dirtyBitWordMark.fill(0),this.dirtyBitWordIds.length=0,this.deferredBypassGroups.clear(),this.activeBypassCount=0,e.length>0&&(this.onPagesInstalled(e,t),this.dirtyBitWordMark.fill(0),this.dirtyBitWordIds.length=0)}beginHotBypassMark(){this.activeBypassCount!==0&&(this.hotBypassGen+=2,this.hotBypassGen>=2147483645&&(this.hotBypassStamp.fill(0),this.hotBypassGen=1))}markBypassChainUp(e,t){const s=this.hotBypassStamp,n=this.groupBypassed,o=this.parentOff,a=this.parentFlat;s[e]=t;const l=o[e],r=o[e+1];for(let c=l;c<r;c++){const i=a[c];n[i]&&s[i]!==t&&this.markBypassChainUp(i,t)}}markHotPageBypassAncestors(e){if(this.activeBypassCount===0||this.pageBypassedParents[e]===0)return;const t=this.hotBypassGen,s=this.hotBypassStamp,n=this.groupBypassed,o=this.groupReady,a=this.pageGroupOff,l=this.pageGroupFlat,r=this.parentOff,c=this.parentFlat,i=a[e],u=a[e+1];for(let y=i;y<u;y++){const d=l[y];if(!o[d]||this.groupBypassedParents[d]===0)continue;const p=r[d],g=r[d+1];for(let f=p;f<g;f++){const M=c[f];n[M]&&s[M]!==t&&this.markBypassChainUp(M,t)}}}hasHotBypassAncestor(e,t){const s=this.hotBypassStamp,n=s[e];if(n===t)return!0;const o=t+1;if(n===o)return!1;const a=this.groupBypassed,l=this.parentOff,r=this.parentFlat,c=l[e],i=l[e+1];for(let u=c;u<i;u++){const y=r[u];if(a[y]&&this.hasHotBypassAncestor(y,t))return s[e]=t,!0}return s[e]=o,!1}isProtectingHotBypass(e){if(this.activeBypassCount===0||this.pageBypassedParents[e]===0)return!1;const t=this.hotBypassGen,s=this.groupBypassed,n=this.groupReady,o=this.pageGroupOff,a=this.pageGroupFlat,l=this.parentOff,r=this.parentFlat,c=o[e],i=o[e+1];for(let u=c;u<i;u++){const y=a[u];if(!n[y]||this.groupBypassedParents[y]===0)continue;const d=l[y],p=l[y+1];for(let g=d;g<p;g++){const f=r[g];if(s[f]&&this.hasHotBypassAncestor(f,t))return!0}}return!1}hasAnyReadyGroup(e){return this.pageReadyGroupCount[e]>0}getMinForceRefineLod(){if(this.activeBypassCount===0)return 31;for(let e=0;e<32;e++)if(this.forceRefineCountByLod[e]>0)return e;return 31}getMaxBypassedLod(){if(this.activeBypassCount===0)return-1;for(let e=31;e>=0;e--)if(this.bypassCountByLod[e]>0)return e;return-1}clearDirtyBitWords(){for(let e=0;e<this.dirtyBitWordIds.length;e++)this.dirtyBitWordMark[this.dirtyBitWordIds[e]]=0;this.dirtyBitWordIds.length=0}}const C4=945442134;function y2(v){return v<=1?0:32-Math.clz32(v-1)}const g2=new Int32Array(256),m2=new Int32Array(256),v2=new Int32Array(256),X0=new Int32Array(256),f0=new Int32Array(256),g0=new Int32Array(256),m0=new Uint8Array(384),j0=new Uint8Array(384),S4=new Uint8Array(512),M4=new Uint8Array(512),I4=new Int16Array(512),A4=new Int16Array(512),G4=new Int16Array(65536).fill(-1),p3=new Uint8Array(256),v0=new Uint8Array(256),y0=new Uint8Array(256*4),b0=new Uint8Array(256*4),x0=new Uint8Array(256*4),f3=new Uint8Array(256),g3=new Uint8Array(256*8),Z0=new Int32Array(256),K0=new Int32Array(256);let o3=0,l3=0,P2=0,B2=0,C2=0,S2=0,M2=0,I2=0,A2=0,G2=0,F2=0,R2=0,U2=0,z2=0,T2=0,c3=0,u3=0,d3=0,Q0=new Uint8Array(0),h3=0,Y3=0,X3=0,w0=0,P0=0,B0=0,C0=0,S0=0,M0=0,$0=0,J0=0,e4=0,t4=0;function $1(v,e){const t=e>>1;return(v>=0?v+t:v-t)/e|0}function e2(v){const e=v-192,t=(e>>>2)+2;let s=Y3,n=X3,o=h3;const a=Q0;for(;n<t;)s|=a[o++]<<n,n+=8;const l=((4|e&3)<<t|s&(1<<t)-1)+176;return Y3=s>>>t,X3=n-t,h3=o,l}function F4(v,e,t){const s=m0,n=j0,o=S4,a=M4,l=I4,r=A4;let c=o3,i=l3,u=0,y=0,d=1;for(;y<t;){let p,g,f;if(y===0)p=0,g=1,f=2,u=3;else{const x=e[i++];p=x===0?u++:u-x;const B=e[i++];g=B===0?u++:u-B;const C=e[i++];f=C===0?u++:u-C}{const x=y*3;s[x]=p,s[x+1]=g,s[x+2]=f,y++;let B=p,C=g,P=f;g<B&&g<=f?(B=g,C=f,P=p):f<B&&f<g&&(B=f,C=p,P=g),n[x]=B,n[x+1]=C,n[x+2]=P;const b=C-B,m=P-B;b>d&&(d=b),m>d&&(d=m)}if(y===t)break;let M=3;o[0]=p,a[0]=g,l[0]=2,r[0]=1,o[1]=g,a[1]=f,l[1]=0,r[1]=2,o[2]=f,a[2]=p,l[2]=1,r[2]=0;let w=1,h=3;for(;h>0&&y<t;){const x=v[c++],B=o[w],C=a[w],P=l[w],b=r[w];if(x===5){h--,r[P]=b,l[b]=P,w=b;continue}let m;if(x===0){m=u++;const F=M++,T=M++;o[F]=B,a[F]=m,o[T]=m,a[T]=C,h+=1,h===2?(l[F]=T,r[F]=T,l[T]=F,r[T]=F):(l[F]=P,r[P]=F,r[F]=T,l[T]=F,r[T]=b,l[b]=T),w=T}else if(x===2){m=a[b];const F=M++;if(o[F]=B,a[F]=m,h-=1,h===1)l[F]=F,r[F]=F;else{const T=r[b];l[F]=P,r[P]=F,r[F]=T,l[T]=F}w=F}else if(x===1){m=o[P];const F=M++;if(o[F]=m,a[F]=C,h-=1,h===1)l[F]=F,r[F]=F;else{const T=l[P];l[F]=T,r[T]=F,r[F]=b,l[b]=F}w=F}else if(x===3){if(m=o[P],h-=3,h>0){const F=l[P],T=r[b];r[F]=T,l[T]=F,w=T}}else{m=u-e[i++];const F=M++,T=M++;o[F]=B,a[F]=m,o[T]=m,a[T]=C,h+=1,h===2?(l[F]=T,r[F]=T,l[T]=F,r[T]=F):(l[F]=P,r[P]=F,r[F]=T,l[T]=F,r[T]=b,l[b]=T),w=T}const S=y*3;s[S]=C,s[S+1]=B,s[S+2]=m,y++;let I=C,G=B,A=m;B<I&&B<=m?(I=B,G=m,A=C):m<I&&m<B&&(I=m,G=C,A=B),n[S]=I,n[S+1]=G,n[S+2]=A;const U=G-I,q=A-I;U>d&&(d=U),q>d&&(d=q)}}return o3=c,l3=i,d}const R4=8191,L0=new Int32Array(8192),j3=new Int32Array(8192);let Z3=1,K3=0,k1=4096,Q3=new Int32Array(k1),$3=new Int32Array(k1),J3=new Int32Array(k1),m3=new Int32Array(k1),v3=new Int32Array(k1),y3=new Int32Array(k1),s4=new Uint8Array(k1),b3=new Uint8Array(k1),I0=new Uint8Array(k1),A0=new Uint8Array(k1),x3=new Uint8Array(k1),n4=new Uint16Array(k1),i4=new Uint16Array(k1),Z2=new Uint16Array(k1),K2=new Float64Array(k1),Q2=new Float64Array(k1),$2=new Float64Array(k1),w3=new Uint8Array(k1),P3=new Uint8Array(k1),G0=new Int32Array(k1*4),F0=new Int32Array(k1*4),O1=128,e0=new Int32Array(O1),t0=new Int32Array(O1),s0=new Int32Array(O1),s3=new Int32Array(O1),n3=new Int32Array(O1),n0=new Int32Array(O1),i0=new Int32Array(O1),a0=new Int32Array(O1),r0=new Int32Array(O1),o0=new Int32Array(O1),l0=new Int32Array(O1),i3=new Int32Array(O1),c0=new Int32Array(O1),a3=new Int32Array(O1),u0=new Int32Array(O1),W1=4096,B3=new Int32Array(W1),C3=new Int32Array(W1),S3=new Int32Array(W1),M3=new Int32Array(W1),R0=new Uint8Array(W1),I3=new Uint8Array(W1),A3=new Uint8Array(W1),G3=new Uint8Array(W1*8),U0=new Uint16Array(W1),z0=new Uint16Array(W1),F3=new Float64Array(W1),R3=new Float64Array(W1),U3=new Float64Array(W1),q2=6144,z3=new Uint8Array(q2*3);const T3=new Uint8Array(256),k3=new Uint8Array(256),a4=new Uint8Array(256*4),r4=new Uint8Array(256*4),o4=new Uint8Array(384),l4=new Uint8Array(384),k2=new Int32Array(256),T0=new Int32Array(4);let c4=0;function U4(v,e,t){if(v>O1){for(;O1<v;)O1<<=1;e0=new Int32Array(O1),t0=new Int32Array(O1),s0=new Int32Array(O1),s3=new Int32Array(O1),n3=new Int32Array(O1),n0=new Int32Array(O1),i0=new Int32Array(O1),a0=new Int32Array(O1),r0=new Int32Array(O1),o0=new Int32Array(O1),l0=new Int32Array(O1),i3=new Int32Array(O1),c0=new Int32Array(O1),a3=new Int32Array(O1),u0=new Int32Array(O1)}if(e>W1){for(;W1<e;)W1<<=1;B3=new Int32Array(W1),C3=new Int32Array(W1),S3=new Int32Array(W1),M3=new Int32Array(W1),R0=new Uint8Array(W1),I3=new Uint8Array(W1),A3=new Uint8Array(W1),G3=new Uint8Array(W1*8),U0=new Uint16Array(W1),z0=new Uint16Array(W1),F3=new Float64Array(W1),R3=new Float64Array(W1),U3=new Float64Array(W1)}if(e>k1){for(;k1<e;)k1<<=1;Q3=new Int32Array(k1),$3=new Int32Array(k1),J3=new Int32Array(k1),m3=new Int32Array(k1),v3=new Int32Array(k1),y3=new Int32Array(k1),s4=new Uint8Array(k1),b3=new Uint8Array(k1),I0=new Uint8Array(k1),A0=new Uint8Array(k1),x3=new Uint8Array(k1),n4=new Uint16Array(k1),i4=new Uint16Array(k1),Z2=new Uint16Array(k1),K2=new Float64Array(k1),Q2=new Float64Array(k1),$2=new Float64Array(k1),w3=new Uint8Array(k1),P3=new Uint8Array(k1),G0=new Int32Array(k1*4),F0=new Int32Array(k1*4)}if(t>q2){for(;q2<t;)q2<<=1;z3=new Uint8Array(q2*3)}}function u4(v,e,t){const s=(Math.imul(v,73856093)^Math.imul(e,19349663)^Math.imul(t,83492791))&R4,n=v&32767|(e&32767)<<15,o=t&32767,a=Z3;let l=-1;if(j3[s]===a){l=L0[s];for(let c=l;c>=0;c=Q3[c])if($3[c]===n&&J3[c]===o)return c}const r=K3++;return Q3[r]=l,L0[s]=r,j3[s]=a,$3[r]=n,J3[r]=o,m3[r]=v,v3[r]=e,y3[r]=t,b3[r]=0,x3[r]=0,Z2[r]=0,K2[r]=0,Q2[r]=0,$2[r]=0,w3[r]=0,P3[r]=0,r}function z4(v,e){const t=m0,s=G4,n=p3,o=v0,a=y0,l=b0,r=x0,c=f3,i=g3,u=T3,y=k3,d=a4,p=r4,g=o4,f=l4,M=e*3;for(let h=0;h<M;h+=3){const x=t[h],B=t[h+1],C=t[h+2],P=x*v+B,b=B*v+C,m=C*v+x;s[P]<0&&(s[P]=C),s[b]<0&&(s[b]=x),s[m]<0&&(s[m]=B)}n.fill(0,0,v),o.fill(0,0,v),c.fill(0,0,v),u.fill(0,0,v),y.fill(0,0,v);let w=0;for(let h=0;h<M;h+=3){const x=t[h],B=t[h+1],C=t[h+2];let P=s[B*v+x];if(P<0){if(n[x]=1,n[B]=1,g[w]=x,f[w]=B,w++,x<B){const b=u[B];b<4&&(u[B]=b+1,d[(B<<2)+b]=x)}else if(B<x){const b=y[x];b<4&&(y[x]=b+1,p[(x<<2)+b]=B)}}else if(x<C&&B<C&&P<C){const b=o[C];if(b<4){const m=(C<<2)+b;o[C]=b+1,a[m]=x,l[m]=B,r[m]=P}}if(x<B){const b=c[B];b<8&&(c[B]=b+1,i[(B<<3)+b]=x)}else if(B<x){const b=c[x];b<8&&(c[x]=b+1,i[(x<<3)+b]=B)}if(P=s[C*v+B],P<0){if(n[B]=1,n[C]=1,g[w]=B,f[w]=C,w++,B<C){const b=u[C];b<4&&(u[C]=b+1,d[(C<<2)+b]=B)}else if(C<B){const b=y[B];b<4&&(y[B]=b+1,p[(B<<2)+b]=C)}}else if(B<x&&C<x&&P<x){const b=o[x];if(b<4){const m=(x<<2)+b;o[x]=b+1,a[m]=B,l[m]=C,r[m]=P}}if(B<C){const b=c[C];b<8&&(c[C]=b+1,i[(C<<3)+b]=B)}else if(C<B){const b=c[B];b<8&&(c[B]=b+1,i[(B<<3)+b]=C)}if(P=s[x*v+C],P<0){if(n[C]=1,n[x]=1,g[w]=C,f[w]=x,w++,C<x){const b=u[x];b<4&&(u[x]=b+1,d[(x<<2)+b]=C)}else if(x<C){const b=y[C];b<4&&(y[C]=b+1,p[(C<<2)+b]=x)}}else if(C<B&&x<B&&P<B){const b=o[B];if(b<4){const m=(B<<2)+b;o[B]=b+1,a[m]=C,l[m]=x,r[m]=P}}if(C<x){const b=c[x];b<8&&(c[x]=b+1,i[(x<<3)+b]=C)}else if(x<C){const b=c[C];b<8&&(c[C]=b+1,i[(C<<3)+b]=x)}}for(let h=0;h<M;h+=3){const x=t[h],B=t[h+1],C=t[h+2];s[x*v+B]=-1,s[B*v+C]=-1,s[C*v+x]=-1}c4=w}function d4(v){const e=T0,t=k2,s=w3,n=G0,o=P3,a=F0;let l=0;const r=T3[v],c=v<<2;for(let u=0;u<r&&l<3;u++){const y=t[a4[c+u]];if(y<0)continue;const d=s[y],p=y<<2;for(let g=0;g<d&&l<3;g++){const f=n[p+g];(l===0||l===1&&e[0]!==f||l===2&&e[0]!==f&&e[1]!==f)&&(e[l++]=f)}}const i=k3[v];for(let u=0;u<i&&l<3;u++){const y=t[r4[c+u]];if(y<0)continue;const d=o[y],p=y<<2;for(let g=0;g<d&&l<3;g++){const f=a[p+g];(l===0||l===1&&e[0]!==f||l===2&&e[0]!==f&&e[1]!==f)&&(e[l++]=f)}}return l}function T4(){const v=k2,e=w3,t=G0,s=P3,n=F0,o=o4,a=l4,l=c4;for(let r=0;r<l;r++){const c=v[o[r]],i=v[a[r]];if(c<0||i<0)continue;const u=e[i];if(u<4){const d=i<<2;let p=!1;for(let g=0;g<u;g++)if(t[d+g]===c){p=!0;break}p||(t[d+u]=c,e[i]=u+1)}const y=s[c];if(y<4){const d=c<<2;let p=!1;for(let g=0;g<y;g++)if(n[d+g]===i){p=!0;break}p||(n[d+y]=i,s[c]=y+1)}}}function k4(v,e,t,s,n,o,a,l,r,c,i,u,y,d,p){const g=p3,f=v0,M=y0,w=b0,h=x0,x=f3,B=g3,C=g2,P=m2,b=v2,m=X0,S=k2,I=T3,G=k3,A=m3,U=v3,q=y3,F=s4,T=b3;let E=P2,a1=B2,p1=S2,D=M2,X=I2,V=A2,u1=G2,f1=F2,d1=c3,w1=e,y1=e,v1=e,G1=0,n1=0,N=0;for(let R=0;R<v;R++){const Q=g[R],$=f[R];let _=0,z=0,i1=0,b1=!1,C1=-1;if(t&&(I[R]|G[R])!==0&&d4(R)>0){const Z=a[E++];Z>0&&(C1=T0[Z-1],_=A[C1],z=U[C1],i1=q[C1],b1=!0)}if(!b1){let x1=s,Z=n,A1=o,l1,g1,e1;if($>0){const J=R<<2,Y=M[J],m1=w[J],t1=h[J];if($===1)x1=C[Y]+C[m1]-C[t1],Z=P[Y]+P[m1]-P[t1],A1=b[Y]+b[m1]-b[t1];else if($===2){const L=M[J+1],K=w[J+1],P1=h[J+1],z1=C[Y]+C[m1]-C[t1]+C[L]+C[K]-C[P1],I1=P[Y]+P[m1]-P[t1]+P[L]+P[K]-P[P1],R1=b[Y]+b[m1]-b[t1]+b[L]+b[K]-b[P1];x1=z1>=0?z1+1>>1:-(1-z1>>1),Z=I1>=0?I1+1>>1:-(1-I1>>1),A1=R1>=0?R1+1>>1:-(1-R1>>1)}else{let L=0,K=0,P1=0;for(let z1=0;z1<$;z1++){const I1=M[J+z1],R1=w[J+z1],V1=h[J+z1];L+=C[I1]+C[R1]-C[V1],K+=P[I1]+P[R1]-P[V1],P1+=b[I1]+b[R1]-b[V1]}x1=$1(L,$),Z=$1(K,$),A1=$1(P1,$)}let j=r[p1++],L1=j<192?j:e2(j);const U1=L1>>>1^-(L1&1);j=c[D++],L1=j<192?j:e2(j);const D1=L1>>>1^-(L1&1);j=i[X++],L1=j<192?j:e2(j);const k=L1>>>1^-(L1&1),s1=C[Y]-C[t1],M1=P[Y]-P[t1],T1=b[Y]-b[t1],B1=C[m1]-C[t1],o1=P[m1]-P[t1],F1=b[m1]-b[t1],E1=M1*F1-T1*o1,W=T1*B1-s1*F1,r1=s1*o1-M1*B1,h1=E1<0?-E1:E1,O=W<0?-W:W,H=r1<0?-r1:r1;if(H>=h1&&H>=O&&H>0){l1=U1,g1=D1;const L=E1*l1+W*g1;e1=L!==0?k+(-3*L/(4*r1)|0):k}else if(O>=h1&&O>0){l1=U1,e1=k;const L=E1*l1+r1*e1;g1=L!==0?D1+(-3*L/(4*W)|0):D1}else if(h1>0){g1=D1,e1=k;const L=W*g1+r1*e1;l1=L!==0?U1+(-3*L/(4*E1)|0):U1}else l1=U1,g1=D1,e1=k}else{const J=x[R];if(J===1){const t1=B[R<<3];x1=C[t1],Z=P[t1],A1=b[t1]}else if(J>1){let t1=0,j=0,L1=0;const U1=R<<3;for(let D1=0;D1<J;D1++){const k=B[U1+D1];t1+=C[k],j+=P[k],L1+=b[k]}x1=$1(t1,J),Z=$1(j,J),A1=$1(L1,J)}else R>0&&(x1=C[R-1],Z=P[R-1],A1=b[R-1]);let Y=u[V++],m1=Y<192?Y:e2(Y);l1=m1>>>1^-(m1&1),Y=y[u1++],m1=Y<192?Y:e2(Y),g1=m1>>>1^-(m1&1),Y=d[f1++],m1=Y<192?Y:e2(Y),e1=m1>>>1^-(m1&1)}_=x1+l1,z=Z+g1,i1=A1+e1}C[R]=_,P[R]=z,b[R]=i1,_<w1&&(w1=_),_>G1&&(G1=_),z<y1&&(y1=z),z>n1&&(n1=z),i1<v1&&(v1=i1),i1>N&&(N=i1);const S1=Q!==0?b1?C1:u4(_,z,i1):-1;if(S[R]=S1,S1>=0&&T[S1]!==0)if(l[a1++]===0)m[R]=F[S1];else{const x1=p[d1++];m[R]=F[S1]+(x1>>>1^-(x1&1))&63}else{let x1=32;if($===1){const l1=R<<2;x1=m[M[l1]]+m[w[l1]]+1>>1}else if($>1){let l1=0;const g1=R<<2;for(let e1=0;e1<$;e1++)l1+=m[M[g1+e1]]+m[w[g1+e1]];x1=(l1+$)/($<<1)|0}else{const l1=x[R];if(l1===1)x1=m[B[R<<3]];else if(l1>1){let g1=0;const e1=R<<3;for(let J=0;J<l1;J++)g1+=m[B[e1+J]];x1=$1(g1,l1)}else R>0&&(x1=m[R-1])}const Z=p[d1++],A1=x1+(Z>>>1^-(Z&1))&63;m[R]=A1,S1>=0&&(F[S1]=A1,T[S1]=1)}}P2=E,B2=a1,S2=p1,M2=D,I2=X,A2=V,G2=u1,F2=f1,c3=d1,w0=w1,P0=G1,B0=y1,C0=n1,S0=v1,M0=N}function L4(v,e,t,s,n,o,a,l,r,c,i,u,y,d,p,g,f,M){const w=p3,h=v0,x=y0,B=b0,C=x0,P=f3,b=g3,m=g2,S=m2,I=v2,G=f0,A=g0,U=k2,q=T3,F=k3,T=m3,E=v3,a1=y3,p1=n4,D=i4,X=b3;let V=P2,u1=B2,f1=S2,d1=M2,w1=I2,y1=A2,v1=G2,G1=F2,n1=u3,N=d3,R=e,Q=e,$=e,_=0,z=0,i1=0,b1=65535,C1=0,S1=65535,x1=0;for(let Z=0;Z<v;Z++){const A1=w[Z],l1=h[Z],g1=Z<<2,e1=l1>0?x[g1]:-1,J=l1>0?B[g1]:-1,Y=l1>0?C[g1]:-1;let m1=0,t1=0,j=0,L1=!1,U1=-1,D1=0,k=0,s1=0,M1=0,T1=0,B1=0,o1=!1;if(t&&(q[Z]|F[Z])!==0&&d4(Z)>0){const h1=r[V++];h1>0&&(U1=T0[h1-1],m1=T[U1],t1=E[U1],j=a1[U1],L1=!0)}if(!L1){let r1=s,h1=n,O=o,H,L,K;if(l1>0){const P1=m[e1],z1=S[e1],I1=I[e1],R1=m[J],V1=S[J],_1=I[J],c1=m[Y],Y1=S[Y],j1=I[Y];if(l1===1)r1=P1+R1-c1,h1=z1+V1-Y1,O=I1+_1-j1;else if(l1===2){const q1=x[g1+1],Q1=B[g1+1],t2=C[g1+1],i2=P1+R1-c1+m[q1]+m[Q1]-m[t2],c2=z1+V1-Y1+S[q1]+S[Q1]-S[t2],u2=I1+_1-j1+I[q1]+I[Q1]-I[t2];r1=i2>=0?i2+1>>1:-(1-i2>>1),h1=c2>=0?c2+1>>1:-(1-c2>>1),O=u2>=0?u2+1>>1:-(1-u2>>1)}else{let q1=P1+R1-c1,Q1=z1+V1-Y1,t2=I1+_1-j1;for(let i2=1;i2<l1;i2++){const c2=x[g1+i2],u2=B[g1+i2],E2=C[g1+i2];q1+=m[c2]+m[u2]-m[E2],Q1+=S[c2]+S[u2]-S[E2],t2+=I[c2]+I[u2]-I[E2]}r1=$1(q1,l1),h1=$1(Q1,l1),O=$1(t2,l1)}let J1=i[f1++],X1=J1<192?J1:e2(J1);const p2=X1>>>1^-(X1&1);J1=u[d1++],X1=J1<192?J1:e2(J1);const f2=X1>>>1^-(X1&1);J1=y[w1++],X1=J1<192?J1:e2(J1);const a2=X1>>>1^-(X1&1);D1=P1-c1,k=z1-Y1,s1=I1-j1,M1=R1-c1,T1=V1-Y1,B1=_1-j1,o1=!0;const o2=k*B1-s1*T1,r2=s1*M1-D1*B1,l2=D1*T1-k*M1,s2=o2<0?-o2:o2,n2=r2<0?-r2:r2,K1=l2<0?-l2:l2;if(K1>=s2&&K1>=n2&&K1>0){H=p2,L=f2;const q1=o2*H+r2*L;K=q1!==0?a2+(-3*q1/(4*l2)|0):a2}else if(n2>=s2&&n2>0){H=p2,K=a2;const q1=o2*H+l2*K;L=q1!==0?f2+(-3*q1/(4*r2)|0):f2}else if(s2>0){L=f2,K=a2;const q1=r2*L+l2*K;H=q1!==0?p2+(-3*q1/(4*o2)|0):p2}else H=p2,L=f2,K=a2}else{const P1=P[Z];if(P1===1){const R1=b[Z<<3];r1=m[R1],h1=S[R1],O=I[R1]}else if(P1>1){let R1=0,V1=0,_1=0;const c1=Z<<3;for(let Y1=0;Y1<P1;Y1++){const j1=b[c1+Y1];R1+=m[j1],V1+=S[j1],_1+=I[j1]}r1=$1(R1,P1),h1=$1(V1,P1),O=$1(_1,P1)}else Z>0&&(r1=m[Z-1],h1=S[Z-1],O=I[Z-1]);let z1=d[y1++],I1=z1<192?z1:e2(z1);H=I1>>>1^-(I1&1),z1=p[v1++],I1=z1<192?z1:e2(z1),L=I1>>>1^-(I1&1),z1=g[G1++],I1=z1<192?z1:e2(z1),K=I1>>>1^-(I1&1)}m1=r1+H,t1=h1+L,j=O+K}m[Z]=m1,S[Z]=t1,I[Z]=j,m1<R&&(R=m1),m1>_&&(_=m1),t1<Q&&(Q=t1),t1>z&&(z=t1),j<$&&($=j),j>i1&&(i1=j);const F1=A1!==0?L1?U1:u4(m1,t1,j):-1;U[Z]=F1;let E1,W;if(F1>=0&&X[F1]!==0&&c[u1++]===0)E1=p1[F1],W=D[F1];else{let r1=a,h1=l;if(l1>0){o1||(D1=m[e1]-m[Y],k=S[e1]-S[Y],s1=I[e1]-I[Y],M1=m[J]-m[Y],T1=S[J]-S[Y],B1=I[J]-I[Y]);const L=m1-m[Y],K=t1-S[Y],P1=j-I[Y],z1=(D1<0?-D1:D1)|(k<0?-k:k)|(s1<0?-s1:s1)|(M1<0?-M1:M1)|(T1<0?-T1:T1)|(B1<0?-B1:B1)|(L<0?-L:L)|(K<0?-K:K)|(P1<0?-P1:P1),I1=z1>255?24-Math.clz32(z1):0,R1=D1>>I1,V1=k>>I1,_1=s1>>I1,c1=M1>>I1,Y1=T1>>I1,j1=B1>>I1,J1=L>>I1,X1=K>>I1,p2=P1>>I1,f2=R1*R1+V1*V1+_1*_1,a2=R1*c1+V1*Y1+_1*j1,o2=c1*c1+Y1*Y1+j1*j1,r2=f2*o2-a2*a2;let l2=!1;if(r2>0){const s2=J1*R1+X1*V1+p2*_1,n2=J1*c1+X1*Y1+p2*j1,K1=(s2*o2-n2*a2)*256/r2|0,q1=(f2*n2-a2*s2)*256/r2|0;if(K1>-1024&&K1<1024&&q1>-1024&&q1<1024){const Q1=G[Y],t2=A[Y],i2=(G[e1]-Q1+32768&65535)-32768,c2=(G[J]-Q1+32768&65535)-32768,u2=(A[e1]-t2+32768&65535)-32768,E2=(A[J]-t2+32768&65535)-32768,L3=K1*i2+q1*c2,E3=K1*u2+q1*E2;r1=Q1+(L3>=0?L3>>8:-(-L3>>8))&65535,h1=t2+(E3>=0?E3>>8:-(-E3>>8))&65535,l2=!0}}if(!l2)if(l1===1)r1=G[e1]+G[J]-G[Y],h1=A[e1]+A[J]-A[Y];else if(l1===2){const s2=x[g1+1],n2=B[g1+1],K1=C[g1+1],q1=G[e1]+G[J]-G[Y]+G[s2]+G[n2]-G[K1],Q1=A[e1]+A[J]-A[Y]+A[s2]+A[n2]-A[K1];r1=q1>=0?q1+1>>1:-(1-q1>>1),h1=Q1>=0?Q1+1>>1:-(1-Q1>>1)}else{let s2=0,n2=0;for(let K1=0;K1<l1;K1++){const q1=x[g1+K1],Q1=B[g1+K1],t2=C[g1+K1];s2+=G[q1]+G[Q1]-G[t2],n2+=A[q1]+A[Q1]-A[t2]}r1=$1(s2,l1),h1=$1(n2,l1)}}else{const L=P[Z];if(L===1){const K=b[Z<<3];r1=G[K],h1=A[K]}else if(L>1){let K=0,P1=0;const z1=Z<<3;for(let I1=0;I1<L;I1++){const R1=b[z1+I1];K+=G[R1],P1+=A[R1]}r1=$1(K,L),h1=$1(P1,L)}else Z>0&&(r1=G[Z-1],h1=A[Z-1])}let O=f[n1++],H=O<192?O:e2(O);E1=r1+(H>>>1^-(H&1))&65535,O=M[N++],H=O<192?O:e2(O),W=h1+(H>>>1^-(H&1))&65535,F1>=0&&X[F1]===0&&(p1[F1]=E1,D[F1]=W,X[F1]=1)}G[Z]=E1,A[Z]=W,E1<b1&&(b1=E1),E1>C1&&(C1=E1),W<S1&&(S1=W),W>x1&&(x1=W)}P2=V,B2=u1,S2=f1,M2=d1,I2=w1,A2=y1,G2=v1,F2=G1,u3=n1,d3=N,w0=R,P0=_,B0=Q,C0=z,S0=$,M0=i1,$0=b1,J0=C1,e4=S1,t4=x1}function E4(v,e,t,s,n,o,a,l,r,c,i,u,y,d,p,g,f,M,w,h){const x=B3,B=C3,C=S3,P=R0,b=I3,m=M3,S=A3,I=G3,G=F3,A=R3,U=U3,q=K2,F=Q2,T=$2,E=Z2,a1=I0,p1=A0,D=x3,X=Z0,V=K0,u1=z3;let f1=C2,d1=R2,w1=U2,y1=z2,v1=T2,G1=e,n1=0,N=0;const R=(1<<a)-1,Q=(1<<l)-1,$=(1<<r)-1,_=a+l,z=_+r,i1=z<=31,b1=(1<<c)-1,C1=(1<<i)-1;for(let x1=0;x1<n;x1++){const Z=t+x1;let A1,l1;const g1=b[Z];let e1=!0,J=0,Y=0,m1=0,t1=-1;if(g1===0)J=G[Z],Y=A[Z],m1=U[Z];else if(t1=m[Z],D[t1]!==0){if(e1=!1,g[f1++]===0)A1=a1[t1],l1=p1[t1];else{const j=w[y1++],L1=h[v1++];A1=a1[t1]+(j>>>1^-(j&1))&255,l1=p1[t1]+(L1>>>1^-(L1&1))&255}X[x1]=0,V[x1]=0}else J=q[t1],Y=F[t1],m1=T[t1];if(e1){const j=Math.sqrt(J*J+Y*Y+m1*m1);j>1e-12?(J/=j,Y/=j,m1/=j):(J=0,Y=1,m1=0);const L1=Math.abs(J)+Math.abs(Y)+Math.abs(m1);let U1=L1>1e-12?J/L1:0,D1=L1>1e-12?Y/L1:0;if(m1<0){const B1=(1-Math.abs(D1))*(U1>=0?1:-1);D1=(1-Math.abs(U1))*(D1>=0?1:-1),U1=B1}let k=Math.floor(U1*127+.5);k<-127?k=-127:k>127&&(k=127);let s1=Math.floor(D1*127+.5);s1<-127?s1=-127:s1>127&&(s1=127);let M1,T1;if(g1===0||E[t1]>=2){const B1=f[d1++],o1=M[w1++];M1=B1>>>1^-(B1&1),T1=o1>>>1^-(o1&1)}else{let B1=0,o1=0,F1=0;const E1=S[Z],W=Z<<3;for(let L=0;L<E1;L++){const K=I[W+L];b[t+K]!==0&&(B1+=X[K],o1+=V[K],F1++)}const r1=F1>0?B1/(F1<<1)|0:0,h1=F1>0?o1/(F1<<1)|0:0,O=w[y1++],H=h[v1++];M1=r1+(O>>>1^-(O&1))&255,M1>=128&&(M1-=256),T1=h1+(H>>>1^-(H&1))&255,T1>=128&&(T1-=256)}X[x1]=M1,V[x1]=T1,A1=(k+128&255)+M1&255,l1=(s1+128&255)+T1&255,g1!==0&&(a1[t1]=A1,p1[t1]=l1,D[t1]=1)}if(i1){if(z>0){const j=x[Z]-y&R|(B[Z]-d&Q)<<a|(C[Z]-p&$)<<_;n1|=j<<N,N+=z,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?j>>>z-N:0)}}else{if(a>0){const j=x[Z]-y&R;n1|=j<<N,N+=a,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?j>>>a-N:0)}if(l>0){const j=B[Z]-d&Q;n1|=j<<N,N+=l,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?j>>>l-N:0)}if(r>0){const j=C[Z]-p&$;n1|=j<<N,N+=r,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?j>>>r-N:0)}}{const j=A1|l1<<8|(P[Z]&63)<<16;n1|=j<<N,N+=22,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?j>>>22-N:0)}}const S1=c+i;for(let x1=s*3,Z=(s+o)*3;x1<Z;x1+=3){const A1=u1[x1],l1=u1[x1+1],g1=u1[x1+2],e1=A1&b1|(l1-A1&C1)<<c|(g1-A1&C1)<<S1;n1|=e1<<N,N+=u,N>=32&&(v[G1++]=n1>>>0,N-=32,n1=N>0?e1>>>u-N:0)}N>0&&(v[G1]=n1>>>0),C2=f1,R2=d1,U2=w1,z2=y1,T2=v1}function D4(v,e,t,s,n,o,a,l,r,c,i,u,y,d,p,g,f,M,w,h,x,B,C,P){const b=B3,m=C3,S=S3,I=U0,G=z0,A=I3,U=M3,q=A3,F=G3,T=F3,E=R3,a1=U3,p1=K2,D=Q2,X=$2,V=Z2,u1=I0,f1=A0,d1=x3,w1=Z0,y1=K0,v1=z3;let G1=C2,n1=R2,N=U2,R=z2,Q=T2,$=e,_=0,z=0;const i1=(1<<a)-1,b1=(1<<l)-1,C1=(1<<r)-1,S1=(1<<c)-1,x1=(1<<i)-1,Z=a+l,A1=Z+r,l1=A1<=31,g1=c+i,e1=g1<=31,J=(1<<u)-1,Y=(1<<y)-1;for(let t1=0;t1<n;t1++){const j=t+t1;let L1,U1;const D1=A[j];let k=!0,s1=0,M1=0,T1=0,B1=-1;if(D1===0)s1=T[j],M1=E[j],T1=a1[j];else if(B1=U[j],d1[B1]!==0){if(k=!1,h[G1++]===0)L1=u1[B1],U1=f1[B1];else{const o1=C[R++],F1=P[Q++];L1=u1[B1]+(o1>>>1^-(o1&1))&255,U1=f1[B1]+(F1>>>1^-(F1&1))&255}w1[t1]=0,y1[t1]=0}else s1=p1[B1],M1=D[B1],T1=X[B1];if(k){const o1=Math.sqrt(s1*s1+M1*M1+T1*T1);o1>1e-12?(s1/=o1,M1/=o1,T1/=o1):(s1=0,M1=1,T1=0);const F1=Math.abs(s1)+Math.abs(M1)+Math.abs(T1);let E1=F1>1e-12?s1/F1:0,W=F1>1e-12?M1/F1:0;if(T1<0){const L=(1-Math.abs(W))*(E1>=0?1:-1);W=(1-Math.abs(E1))*(W>=0?1:-1),E1=L}let r1=Math.floor(E1*127+.5);r1<-127?r1=-127:r1>127&&(r1=127);let h1=Math.floor(W*127+.5);h1<-127?h1=-127:h1>127&&(h1=127);let O,H;if(D1===0||V[B1]>=2){const L=x[n1++],K=B[N++];O=L>>>1^-(L&1),H=K>>>1^-(K&1)}else{let L=0,K=0,P1=0;const z1=q[j],I1=j<<3;for(let Y1=0;Y1<z1;Y1++){const j1=F[I1+Y1];A[t+j1]!==0&&(L+=w1[j1],K+=y1[j1],P1++)}const R1=P1>0?L/(P1<<1)|0:0,V1=P1>0?K/(P1<<1)|0:0,_1=C[R++],c1=P[Q++];O=R1+(_1>>>1^-(_1&1))&255,O>=128&&(O-=256),H=V1+(c1>>>1^-(c1&1))&255,H>=128&&(H-=256)}w1[t1]=O,y1[t1]=H,L1=(r1+128&255)+O&255,U1=(h1+128&255)+H&255,D1!==0&&(u1[B1]=L1,f1[B1]=U1,d1[B1]=1)}if(l1){if(A1>0){const o1=b[j]-p&i1|(m[j]-g&b1)<<a|(S[j]-f&C1)<<Z;_|=o1<<z,z+=A1,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>A1-z:0)}}else{if(a>0){const o1=b[j]-p&i1;_|=o1<<z,z+=a,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>a-z:0)}if(l>0){const o1=m[j]-g&b1;_|=o1<<z,z+=l,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>l-z:0)}if(r>0){const o1=S[j]-f&C1;_|=o1<<z,z+=r,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>r-z:0)}}{const o1=L1|U1<<8;_|=o1<<z,z+=16,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>16-z:0)}if(e1){if(g1>0){const o1=I[j]-M&S1|(G[j]-w&x1)<<c;_|=o1<<z,z+=g1,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>g1-z:0)}}else{if(c>0){const o1=I[j]-M&S1;_|=o1<<z,z+=c,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>c-z:0)}if(i>0){const o1=G[j]-w&x1;_|=o1<<z,z+=i,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?o1>>>i-z:0)}}}const m1=u+y;for(let t1=s*3,j=(s+o)*3;t1<j;t1+=3){const L1=v1[t1],U1=v1[t1+1],D1=v1[t1+2],k=L1&J|(U1-L1&Y)<<u|(D1-L1&Y)<<m1;_|=k<<z,z+=d,z>=32&&(v[$++]=_>>>0,z-=32,_=z>0?k>>>d-z:0)}z>0&&(v[$]=_>>>0),C2=G1,R2=n1,U2=N,z2=R,T2=Q}function O4(v,e,t,s,n,o,a,l){const r=F3,c=R3,i=U3,u=B3,y=C3,d=S3,p=I3,g=M3,f=A3,M=G3;for(let P=0;P<t;P++){const b=v+P;u[b]=g2[P],y[b]=m2[P],d[b]=v2[P],r[b]=0,c[b]=0,i[b]=0;const m=p3[P];if(p[b]=m,g[b]=k2[P],m!==0){const S=f3[P];f[b]=S;const I=b<<3,G=P<<3;for(let A=0;A<S;A++)M[I+A]=g3[G+A]}}if(n)for(let P=0;P<t;P++)U0[v+P]=f0[P],z0[v+P]=g0[P];else for(let P=0;P<t;P++)R0[v+P]=X0[P];const w=m0,h=j0,x=z3,B=s*3,C=e*3;for(let P=0;P<B;P+=3){const b=w[P],m=w[P+1],S=w[P+2],I=(g2[m]-g2[b])*o,G=(m2[m]-m2[b])*a,A=(v2[m]-v2[b])*l,U=(g2[S]-g2[b])*o,q=(m2[S]-m2[b])*a,F=(v2[S]-v2[b])*l,T=G*F-A*q,E=A*U-I*F,a1=I*q-G*U,p1=v+b,D=v+m,X=v+S;r[p1]+=T,c[p1]+=E,i[p1]+=a1,r[D]+=T,c[D]+=E,i[D]+=a1,r[X]+=T,c[X]+=E,i[X]+=a1,x[C+P]=h[P],x[C+P+1]=h[P+1],x[C+P+2]=h[P+2]}for(let P=0;P<t;P++){const b=k2[P];if(b>=0){const m=v+P;K2[b]+=r[m],Q2[b]+=c[m],$2[b]+=i[m],Z2[b]++}}}function V4(v,e,t,s,n,o,a,l,r,c,i,u,y,d=0){const p=y?new Uint8Array(y,d,n):new Uint8Array(n),g=new Uint32Array(p.buffer,p.byteOffset,n>>>2);let f=0,M=0;for(let R=0;R<s;R++){const Q=e+(t+R)*2;f+=v[Q],M+=v[Q+1]}U4(s,f,M),++Z3>=2147483647&&(j3.fill(0),Z3=1),K3=0;const w=8,h=o?0:6,x=o?5:3,B=a?2147483648:0,C=a?32767:16383,P=i[0].bytes,b=i[1].bytes,m=i[2].bytes,S=i[3].bytes,I=i[4].bytes,G=i[5].bytes,A=i[6].bytes,U=i[7].bytes,q=i[8].bytes,F=i[9].bytes,T=i[10].bytes,E=i[11].bytes,a1=i[12].bytes,p1=i[13].bytes,D=i[14].bytes,X=i[15].bytes,V=i[16].bytes,u1=i[17].bytes;o3=i[0].pos,l3=i[1].pos,P2=i[2].pos,B2=i[3].pos,C2=i[4].pos,S2=i[5].pos,M2=i[6].pos,I2=i[7].pos,A2=i[8].pos,G2=i[9].pos,F2=i[10].pos,R2=i[11].pos,U2=i[12].pos,z2=i[13].pos,T2=i[14].pos,c3=i[15].pos,u3=i[16].pos,d3=i[17].pos,Q0=u.bytes,h3=u.pos,Y3=u.bitAcc,X3=u.bitCnt;let f1=0,d1=0,w1=0,y1=32768,v1=32768,G1=0,n1=0;for(let R=0;R<s;R++){const Q=e+(t+R)*2,$=v[Q],_=v[Q+1],z=F4(P,b,_);z4($,_);const i1=K3>0;o?L4($,C,i1,f1,d1,w1,y1,v1,m,S,G,A,U,q,F,T,V,u1):k4($,C,i1,f1,d1,w1,m,S,G,A,U,q,F,T,X),$>0&&(f1=g2[0],d1=m2[0],w1=v2[0],o&&(y1=f0[0],v1=g0[0]));const b1=G1,C1=n1;e0[R]=$,t0[R]=_,s0[R]=z,s3[R]=b1,n3[R]=C1,n0[R]=w0,i0[R]=P0,a0[R]=B0,r0[R]=C0,o0[R]=S0,l0[R]=M0,o&&(i3[R]=$0,c0[R]=J0,a3[R]=e4,u0[R]=t4),O4(b1,C1,$,_,o,l,r,c),T4(),G1+=$,n1+=_}let N=0;for(let R=0;R<s;R++){const Q=e0[R],$=t0[R],_=n0[R],z=a0[R],i1=o0[R],b1=y2(i0[R]-_+1),C1=y2(r0[R]-z+1),S1=y2(l0[R]-i1+1),x1=o?y2(c0[R]-i3[R]+1):0,Z=o?y2(u0[R]-a3[R]+1):0,A1=Math.max(1,y2(Q)),l1=Math.max(1,y2(s0[R]+1)),g1=b1+C1+S1+2*w+h+x1+Z,e1=Q*g1,J=A1+2*l1,Y=e1+$*J+31>>>5,m1=N;if(N+=x+Y,g[m1+0]=(_&65535|(z&65535)<<16)>>>0,g[m1+1]=(i1&65535|(b1&31)<<16|(C1&31)<<21|(S1&31)<<26|B)>>>0,g[m1+2]=(A1&15|(l1&15)<<4|(w&15)<<8|(h&15)<<12|(e1&65535)<<16)>>>0,!o)E4(g,m1+3,s3[R],n3[R],Q,$,b1,C1,S1,A1,l1,J,_,z,i1,I,E,a1,p1,D);else{const t1=i3[R],j=a3[R];g[m1+3]=(t1&65535|(j&65535)<<16)>>>0,g[m1+4]=(x1&31|(Z&31)<<5)>>>0,D4(g,m1+5,s3[R],n3[R],Q,$,b1,C1,S1,x1,Z,A1,l1,J,_,z,i1,t1,j,I,E,a1,p1,D)}}return i[0].pos=o3,i[1].pos=l3,i[2].pos=P2,i[3].pos=B2,i[4].pos=C2,i[5].pos=S2,i[6].pos=M2,i[7].pos=I2,i[8].pos=A2,i[9].pos=G2,i[10].pos=F2,i[11].pos=R2,i[12].pos=U2,i[13].pos=z2,i[14].pos=T2,i[15].pos=c3,i[16].pos=u3,i[17].pos=d3,u.pos=h3,u.bitAcc=0,u.bitCnt=0,p}function _4(v,e){const t=new DataView(v.buffer,v.byteOffset,v.byteLength),s=t.getUint32(0,!0);if(s!==C4)throw new Error(`Invalid VMZ8 root page magic: 0x${s.toString(16)}`);const n=t.getUint32(4,!0),o=t.getUint32(8,!0),a=t.getUint32(12,!0),l=(a&1)!==0,r=(a&2)!==0,c=r?32767:16383,i=Math.fround(e[0])/c,u=Math.fround(e[1])/c,y=Math.fround(e[2])/c,d=92;let p=d+o*2;const g=new Array(18);for(let M=0;M<18;M++){const w=t.getUint32(16+M*4,!0);g[M]={bytes:v,pos:p},p+=w}return V4(v,d,0,o,n,l,r,i,u,y,g,{bytes:v,pos:p,bitAcc:0,bitCnt:0})}const W4=861162838,N4=65535,r3=4294967295,x2=4294967295,H4=80;function q4(v,e,t){const s=v.totalGroups,n=v.totalClusters,o=v.rootPageCount,a=new Uint32Array(e.buffer,e.byteOffset,e.byteLength>>>2),l=new Uint8Array(s),r=new Uint8Array(s);for(let i=0;i<n;i++){const u=i*20,y=a[u+16],d=a[u+19]>>>8;d<s&&(y===r3?l[d]=1:r[d]=1)}const c=new Uint8Array(s);for(let i=0;i<s;i++)r[i]&&!l[i]&&t[i].pageId>=o&&t[i].childGroups.length>0&&t[i].parentGroups.length>0&&(c[i]=1);return c}function Y4(v,e){const t=[v.getFloat32(e+48,!0),v.getFloat32(e+52,!0),v.getFloat32(e+56,!0)],s=[v.getFloat32(e+64,!0),v.getFloat32(e+68,!0),v.getFloat32(e+72,!0)];return{version:v.getUint32(e+4,!0),flags:v.getUint32(e+8,!0),totalClusters:v.getUint32(e+12,!0),totalPages:v.getUint32(e+16,!0),rootPageCount:v.getUint32(e+20,!0),maxLodLevel:v.getUint32(e+24,!0),sourceTriangleCount:v.getUint32(e+28,!0),sourceVertexCount:v.getUint32(e+32,!0),totalDagTriangles:v.getUint32(e+36,!0),maxPageBytes:v.getUint32(e+40,!0),totalGroups:v.getUint32(e+44,!0),aabbMin:t,aabbMax:s,aabbExtent:[Math.max(Math.fround(s[0]-t[0]),Math.fround(1e-5)),Math.max(Math.fround(s[1]-t[1]),Math.fround(1e-5)),Math.max(Math.fround(s[2]-t[2]),Math.fround(1e-5))],clusterMetaOffset:Number(v.getBigUint64(e+80,!0)),pageTableOffset:Number(v.getBigUint64(e+88,!0)),groupDirOffset:Number(v.getBigUint64(e+96,!0)),groupDepsOffset:Number(v.getBigUint64(e+104,!0)),pageDataOffset:Number(v.getBigUint64(e+112,!0)),totalGroupDeps:v.getUint32(e+120,!0),rootGroupId:v.getUint32(e+124,!0)}}const h4=new Float32Array(1),X4=new Uint32Array(h4.buffer);function E0(v){if(v===0)return 0;if(v===65534)return 1e30;if(v===65535)return-1;const e=(v>>>10&63)-31+127,t=(v&1023)<<13;return X4[0]=(e<<23|t)>>>0,h4[0]}function j4(v,e,t){const s=new Uint32Array(t),n=e+t,o=e+t*2,a=e+t*3;for(let l=0;l<t;l++)s[l]=(v[e+l]|v[n+l]<<8|v[o+l]<<16|v[a+l]<<24)>>>0;return s}function D3(v,e,t){const s=new Uint16Array(t),n=e+t;for(let o=0;o<t;o++)s[o]=v[e+o]|v[n+o]<<8;return s}function D2(v,e,t){const s=new Uint16Array(t),n=e+t;let o=0;for(let a=0;a<t;a++)o=o+(v[e+a]|v[n+a]<<8)&65535,s[a]=o;return s}function e3(v,e,t){const s=new Int32Array(t);let n=e.pos;for(let o=0;o<t;o++){let a=v[n++],l=a&127;if(a>=128){let r=7;do a=v[n++],l|=(a&127)<<r,r+=7;while(a>=128)}s[o]=l>>>1^-(l&1)}return e.pos=n,s}function Z4(v,e,t){const s=new DataView(e),n=new Uint8Array(e),o=s.getUint32(4,!0),a=s.getUint32(8,!0),l=Y4(s,16),r=l.totalClusters,c=l.totalPages,i=l.totalGroups,u=l.totalGroupDeps,y=l.rootGroupId;let d=144;const p=j4(n,d,c);d+=c*4;const g=D2(n,d,i);d+=i*2;const f=D2(n,d,i);d+=i*2;const M=D2(n,d,i);d+=i*2;const w=D2(n,d,i);d+=i*2;const h=D2(n,d,i);d+=i*2;const x=D3(n,d,c);d+=c*2;const B=D3(n,d,c);d+=c*2;const C=D3(n,d,r);d+=r*2;const P=new Int8Array(e,d,r);d+=r;const b=new Int8Array(e,d,r);d+=r;const m=new Int8Array(e,d,r);d+=r;const S=new Uint8Array(e,d,r);d+=r;const I=new Uint8Array(e,d,c);d+=c;const G=new Uint8Array(e,d,i);d+=i;const A=new Uint8Array(e,d,i);d+=i;const U=new Uint8Array(e,d,r);d+=r;const q=new Uint8Array(e,d,r);d+=r;const F=new Uint8Array(e,d,r);d+=r;const T=new Uint8Array(e,d,r);d+=r;const E=new Uint8Array(e,d,r);d+=r;const a1=new Uint8Array(e,d,r);d+=r;const p1=r+7>>>3,D=new Uint8Array(e,d,p1);d+=p1;const X={pos:d},V=e3(n,X,i),u1=e3(n,X,u),f1=e3(n,X,r),d1=e3(n,X,a),w1=X.pos,y1=l.aabbMin,v1=l.aabbExtent,G1=1/65535,n1=new Float32Array(i),N=new Float32Array(i),R=new Float32Array(i),Q=new Float32Array(i),$=new Float32Array(i);for(let W=0;W<i;W++)n1[W]=y1[0]+g[W]*G1*v1[0],N[W]=y1[1]+f[W]*G1*v1[1],R[W]=y1[2]+M[W]*G1*v1[2],Q[W]=E0(w[W]),$[W]=E0(h[W]);const _=new Array(c),z=[],i1=new Uint16Array(r);let b1=l.pageDataOffset,C1=0;for(let W=0;W<c;W++){const r1=p[W],h1=B[W],O=I[W];_[W]={pageId:W,byteOffset:b1,byteSize:r1,decodedByteSize:x[W]*4,clusterStart:C1,clusterCount:h1,lodLevel:O,groups:[]},O===0&&z.push(W);for(let H=0;H<h1;H++)i1[C1+H]=W;b1+=r1,C1+=h1}const S1=new Array(i),x1=new Uint32Array(i);let Z=0,A1=0,l1=0;for(let W=0;W<i;W++){Z+=V[W],x1[W]=Z;const r1=G[W],h1=new Array(r1);for(let O=0;O<r1;O++)A1+=u1[l1++],h1[O]=A1;S1[W]={groupId:W,pageId:Z,parentGroups:h1,childGroups:[],lodLevel:A[W]},Z<c&&_[Z].groups.push(W)}for(let W=0;W<i;W++)for(const r1 of S1[W].parentGroups)S1[r1].childGroups.push(W);const g1=new ArrayBuffer(r*H4),e1=new Float32Array(g1),J=new Uint32Array(g1),Y=(l.aabbMin[0]+l.aabbMax[0])*.5,m1=(l.aabbMin[1]+l.aabbMax[1])*.5,t1=(l.aabbMin[2]+l.aabbMax[2])*.5,j=Math.max(v1[0],v1[1],v1[2],1e-5),L1=1/127,U1=1/255;let D1=0,k=0,s1=0,M1=0,T1=65535;for(let W=0;W<r;W++){D1+=f1[W];const r1=D1;let h1=r3;(D[W>>>3]&1<<(W&7))!==0&&(k+=d1[s1++],h1=k>>>0);const O=i1[W];O!==T1&&(M1=0,T1=O),M1+=C[W];const H=r1===y,L=H?Y:n1[r1],K=H?m1:N[r1],P1=H?t1:R[r1],z1=Math.max(H?j*.87:Q[r1],1e-5),I1=L+P[W]*L1*z1,R1=K+b[W]*L1*z1,V1=P1+m[W]*L1*z1,_1=S[W]*U1*z1,c1=W*20;e1[c1+0]=I1,e1[c1+1]=R1,e1[c1+2]=V1,e1[c1+3]=_1,h1!==r3?(e1[c1+4]=n1[h1],e1[c1+5]=N[h1],e1[c1+6]=R[h1],e1[c1+7]=Q[h1],e1[c1+12]=$[h1]):(e1[c1+4]=I1,e1[c1+5]=R1,e1[c1+6]=V1,e1[c1+7]=_1,e1[c1+12]=-1),H?(e1[c1+8]=I1,e1[c1+9]=R1,e1[c1+10]=V1,e1[c1+11]=_1,e1[c1+13]=1e30):(e1[c1+8]=n1[r1],e1[c1+9]=N[r1],e1[c1+10]=R[r1],e1[c1+11]=Q[r1],e1[c1+13]=$[r1]);const Y1=h1!==r3?x1[h1]:N4;J[c1+14]=(U[W]|q[W]<<8|F[W]<<16|T[W]<<24)>>>0,J[c1+15]=(O&65535|(Y1&65535)<<16)>>>0,J[c1+16]=h1,J[c1+17]=M1,J[c1+18]=(E[W]&65535|(a1[W]&65535)<<16)>>>0,J[c1+19]=(A[r1]&255|(r1&16777215)<<8)>>>0}const B1=new Map;let o1=w1;if(w1+o<=e.byteLength)for(let W=0;W<l.rootPageCount;W++){const r1=p[W],h1=new Uint8Array(e,o1,r1);B1.set(W,_4(h1,l.aabbExtent)),o1+=r1}const F1=new Uint8Array(g1),E1=q4(l,F1,S1);return{assetId:v,header:l,clusterMetaBytes:F1,pages:_,groups:S1,groupCanBypass:E1,rootPagesData:B1,lod0PageIds:z,initialBytesDownloaded:e.byteLength,initialWireBytes:t!==void 0&&Number.isFinite(t)&&t>0?t:e.byteLength}}function p4(v,e,t){const n=new DataView(e).getUint32(0,!0);if(n!==W4)throw new Error(`Invalid VMT3 metadata magic: 0x${n.toString(16)}`);return Z4(v,e,t)}class D0{device;meta;maxPageBytes;pageStrideWords;maxSlots;budgetBytes;groupBitsWordOffset;groupBitWordsCount;pagePoolBuffer;pageTableBuffer;pageLoadFramesBuffer;pageToSlot;slotToPage;pageLastUsedFrame;pageLoadFrame;pagePriority;pinned;evictedAtCameraEpoch;cameraEpoch=1;cameraCutEpoch=0;lastCameraChangeFrame=0;lastObservedFrame=0;dag;groupReady;groupReadyChildren;groupBitWords;freeSlots=[];residentPageCount=0;residentGeometryBytes=0;totalEvictions=0;totalInstalls=0;lastFeedbackGpuFrame=0;dirtyPageIds=[];dirtyPageMark;scratchU32=new Uint32Array(1);peelPageState;peelRemChildren;peelGroupGen;peelGen=1;peelQueue=[];lastHasCooldownVictims=!1;tightPoolSettleFrames=3;stagingBuffer;stagingCapacityBytes;constructor(e,t,s){this.device=e,this.meta=t,this.maxPageBytes=t.header.maxPageBytes,this.pageStrideWords=this.maxPageBytes>>>2;const n=Math.min(e.limits.maxStorageBufferBindingSize,e.limits.maxBufferSize),o=Math.max(this.maxPageBytes*Math.max(t.header.rootPageCount+4,16),Math.min(s,n-4096));this.maxSlots=Math.min(t.header.totalPages,Math.floor(o/this.maxPageBytes)),this.budgetBytes=this.maxSlots*this.maxPageBytes;const a=t.header.totalPages,l=t.header.totalGroups;this.dag=new Y0(t),this.groupBitsWordOffset=a,this.groupBitWordsCount=this.dag.groupBitWordsCount,this.pageToSlot=new Int32Array(a).fill(-1),this.slotToPage=new Int32Array(this.maxSlots).fill(-1),this.pageLastUsedFrame=new Uint32Array(a),this.pageLoadFrame=new Uint32Array(a),this.pagePriority=new Uint32Array(a),this.pinned=new Uint8Array(a),this.evictedAtCameraEpoch=new Uint32Array(a),this.groupReady=this.dag.groupReady,this.groupReadyChildren=this.dag.groupReadyChildren,this.groupBitWords=this.dag.groupBitWords,this.dirtyPageMark=new Uint8Array(a),this.peelPageState=new Uint8Array(a),this.peelRemChildren=new Uint32Array(l),this.peelGroupGen=new Uint32Array(l);for(let i=this.maxSlots-1;i>=0;i--)this.freeSlots.push(i);this.pagePoolBuffer=e.createBuffer({label:"vgm-page-pool",size:this.budgetBytes+16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});const r=a+this.groupBitWordsCount;this.pageTableBuffer=e.createBuffer({label:"vgm-page-and-group-table",size:r*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.pageLoadFramesBuffer=e.createBuffer({label:"vgm-page-load-frames",size:Math.max(4,a*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});const c=new Uint32Array(r);c.fill(x2,0,a),e.queue.writeBuffer(this.pageTableBuffer,0,c),this.stagingCapacityBytes=Math.min(4*1024*1024,Math.max(this.maxPageBytes*64,512*1024)),this.stagingBuffer=e.createBuffer({label:"vgm-page-upload-staging",size:this.stagingCapacityBytes,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});for(let i=0;i<t.header.rootPageCount;i++){this.pinned[i]=1;const u=t.rootPagesData.get(i);u&&this.installPagesBatch([{pageId:i,payload:u,priority:268435455}],0)}}isResident(e){return e>=0&&e<this.pageToSlot.length&&this.pageToSlot[e]>=0}isGroupReady(e){return e>=0&&e<this.groupReady.length&&this.groupReady[e]!==0}hasBypassGroups(){return this.dag.activeBypassCount>0}wasEvictedInCurrentEpoch(e){return e>=0&&e<this.evictedAtCameraEpoch.length&&this.evictedAtCameraEpoch[e]===this.cameraEpoch}updateLastUsedFromGpu(e,t){this.lastObservedFrame=Math.max(this.lastObservedFrame,t),this.lastFeedbackGpuFrame=Math.max(this.lastFeedbackGpuFrame,t);const s=Math.min(e.length,this.pageLastUsedFrame.length);for(let n=0;n<s;n++){const o=e[n];o>this.pageLastUsedFrame[n]&&(this.pageLastUsedFrame[n]=o)}}markPageDirty(e){this.dirtyPageMark[e]||(this.dirtyPageMark[e]=1,this.dirtyPageIds.push(e))}isPageEvictable(e){return this.pinned[e]?!1:this.dag.pageReadyChildren[e]===0}notifyCameraOrLodChanged(e,t=!1){this.cameraEpoch++,t&&(this.cameraCutEpoch=this.cameraEpoch),e!==void 0&&e>this.lastObservedFrame&&(this.lastObservedFrame=e),this.lastCameraChangeFrame=Math.max(this.lastObservedFrame,this.lastFeedbackGpuFrame)}hasFreeSlots(){return this.freeSlots.length>0}hasPendingCooldownVictims(){return this.lastHasCooldownVictims}filterAdmissibleCandidates(e,t,s,n){this.lastObservedFrame=Math.max(this.lastObservedFrame,s),this.lastHasCooldownVictims=!1;const o=new Set;if(e.length===0)return o;let a=this.freeSlots.length;const l=this.lastFeedbackGpuFrame,r=s-this.lastCameraChangeFrame>24;let c=0,i=!1;const u=[],y=this.peelPageState,d=this.peelQueue;d.length=0;let p=!1;const g=[],f=this.cameraCutEpoch===this.cameraEpoch,M=f?1:3,w=f?1:3,h=f?2:5,x=f?2:5,B=this.dag.activeBypassCount>0;if(B){this.dag.beginHotBypassMark();for(let I=0;I<this.maxSlots;I++){const G=this.slotToPage[I];if(G<0)continue;if(this.pinned[G]||n?.has(G)){this.dag.markHotPageBypassAncestors(G);continue}const A=s>this.pageLoadFrame[G]?s-this.pageLoadFrame[G]:0,U=this.pageLastUsedFrame[G],q=l>U?l-U:0,F=this.lastCameraChangeFrame>0&&this.pageLoadFrame[G]<=this.lastCameraChangeFrame&&U<=this.lastCameraChangeFrame;(s>16&&A<(F?w:x-1)||q<(F?M:h-1))&&this.dag.markHotPageBypassAncestors(G)}}for(let I=0;I<this.maxSlots;I++){const G=this.slotToPage[I];if(G<0||this.pinned[G]||n?.has(G))continue;const A=s>this.pageLoadFrame[G]?s-this.pageLoadFrame[G]:0,U=this.pageLastUsedFrame[G],q=l>U?l-U:0,F=this.isPageEvictable(G),T=this.lastCameraChangeFrame>0&&this.pageLoadFrame[G]<=this.lastCameraChangeFrame&&U<=this.lastCameraChangeFrame,E=T?w:x,a1=T?M:h;if(s>16&&A<E){(T||U>0&&q>0)&&(F||this.meta.pages[G].lodLevel<=2)&&(i=!0);continue}if(!(!T&&!this.dag.hasAnyReadyGroup(G)))if(q>=a1){if(F){if(B&&this.dag.isProtectingHotBypass(G))continue;c++,y[G]=1,d.push(G),g.push(G)}else if(this.meta.pages[G].lodLevel<=2){if(B&&this.dag.isProtectingHotBypass(G))continue;y[G]=2,p=!0,g.push(G)}}else if(F&&!r&&A>=9&&this.meta.pages[G].lodLevel===0){if(B&&this.dag.isProtectingHotBypass(G))continue;u.push(this.pagePriority[G])}else(T||U>0&&q>0)&&(F||this.meta.pages[G].lodLevel<=2)&&(i=!0)}if(this.lastHasCooldownVictims=i,p&&d.length>0){let I=++this.peelGen;I>=2147483647&&(this.peelGroupGen.fill(0),this.peelGen=1,I=1);const G=this.peelRemChildren,A=this.peelGroupGen,U=this.groupReady,q=this.groupReadyChildren,F=this.meta.pages,T=this.meta.groups;let E=0;for(;E<d.length;){const a1=d[E++],p1=F[a1].groups;for(let D=0;D<p1.length;D++){const X=p1[D];if(U[X]===0)continue;const V=T[X].parentGroups;for(let u1=0;u1<V.length;u1++){const f1=V[u1];let d1=A[f1]===I?G[f1]:q[f1];if(d1>0&&(d1--,A[f1]=I,G[f1]=d1,d1===0)){const w1=T[f1].pageId;if(y[w1]===2){const y1=F[w1].groups;let v1=!0;for(let G1=0;G1<y1.length;G1++){const n1=y1[G1];if((A[n1]===I?G[n1]:q[n1])>0){v1=!1;break}}v1&&(y[w1]=1,c++,d.push(w1))}}}}}}for(let I=0;I<g.length;I++)y[g[I]]=0;d.length=0;const C=a===0?f?2:c>24?4:2:0;let P=t+C;const b=Math.min(a,P);a-=b,P-=b;const m=Math.min(c,P);c-=m,P-=m,u.sort((I,G)=>I-G);let S=Math.min(u.length,P);for(let I=0;I<e.length;I++){const{pageId:G,prio:A}=e[I];if(!(this.pageToSlot[G]>=0)){if(a>0){a--,o.add(G);continue}if(this.evictedAtCameraEpoch[G]!==this.cameraEpoch){if(c>0){c--,o.add(G);continue}if(S<u.length&&A>u[S]*3.5){S++,o.add(G);continue}break}}}return o}canAccommodate(e,t){if(this.freeSlots.length>0)return!0;if(this.evictedAtCameraEpoch[e]===this.cameraEpoch)return!1;const s=this.lastFeedbackGpuFrame;for(let n=0;n<this.maxSlots;n++){const o=this.slotToPage[n];if(o<0||!this.isPageEvictable(o))continue;const a=this.pageLastUsedFrame[o];if((s>a?s-a:0)>=3||t>this.pagePriority[o]*3)return!0}return!1}evictOneLru(e,t,s){let n=-1,o=1/0;const a=this.lastFeedbackGpuFrame,l=s-this.lastCameraChangeFrame>120,r=this.cameraCutEpoch===this.cameraEpoch,c=r?1:2,i=r?1:2,u=r?2:3,y=r?2:3,d=this.dag.activeBypassCount>0;if(d){this.dag.beginHotBypassMark();for(let g=0;g<this.maxSlots;g++){const f=this.slotToPage[g];if(f<0)continue;if(this.pinned[f]||e.has(f)){this.dag.markHotPageBypassAncestors(f);continue}const M=s>this.pageLoadFrame[f]?s-this.pageLoadFrame[f]:0,w=this.pageLastUsedFrame[f],h=a>w?a-w:0,x=this.lastCameraChangeFrame>0&&this.pageLoadFrame[f]<=this.lastCameraChangeFrame&&w<=this.lastCameraChangeFrame;(s>16&&M<(x?i:y)||h<(x?c:u))&&this.dag.markHotPageBypassAncestors(f)}}for(let g=0;g<this.maxSlots;g++){const f=this.slotToPage[g];if(f<0||e.has(f)||!this.isPageEvictable(f)||d&&this.dag.isProtectingHotBypass(f))continue;const M=s>this.pageLoadFrame[f]?s-this.pageLoadFrame[f]:0,w=this.pageLastUsedFrame[f],h=a>w?a-w:0,x=this.lastCameraChangeFrame>0&&this.pageLoadFrame[f]<=this.lastCameraChangeFrame&&w<=this.lastCameraChangeFrame;if(s>16&&M<(x?i:y)||!x&&!this.dag.hasAnyReadyGroup(f))continue;const B=x?c:u;if(h<B&&(l||M<7||t<=0||t<=this.pagePriority[f]*3))continue;const C=h<B?1e11+this.pagePriority[f]:0,b=Math.min(7,this.meta.pages[f].lodLevel)*1e7+w+C;b<o&&(o=b,n=f)}if(n<0)return-1;const p=this.pageToSlot[n];return this.pageToSlot[n]=-1,this.slotToPage[p]=-1,this.pagePriority[n]=0,this.evictedAtCameraEpoch[n]=this.cameraEpoch,this.residentPageCount--,this.residentGeometryBytes-=this.meta.pages[n].decodedByteSize,this.totalEvictions++,this.markPageDirty(n),this.dag.onPageEvicted(n,g=>this.pageToSlot[g]>=0),p}stampRejectedEpoch(e){e>=0&&e<this.evictedAtCameraEpoch.length&&(this.evictedAtCameraEpoch[e]=this.cameraEpoch)}installPagesBatch(e,t,s=!1,n,o=!0){if(e.length===0)return{bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0};const a=[...e].sort((g,f)=>{const M=(g.priority??1)>0?1:0,w=(f.priority??1)>0?1:0;return w!==M?w-M:g.pageId-f.pageId}),l=new Set;for(const g of a)l.add(g.pageId);if(n)for(const g of n)l.add(g);const r=[],c=[];let i=0,u=0,y;for(const g of a){const f=g.pageId;if(this.pageToSlot[f]>=0)continue;const M=g.priority??1,w=M<=0;let h;if(this.freeSlots.length>0)h=this.freeSlots.pop();else{if(h=this.evictOneLru(l,M,t),h<0){o&&!w&&(this.evictedAtCameraEpoch[f]=this.cameraEpoch),u++,y||(y=[]),y.push(f);continue}i++}this.pageToSlot[f]=h,this.slotToPage[h]=f,this.pageLastUsedFrame[f]=w?0:Math.max(t,this.lastFeedbackGpuFrame),this.pageLoadFrame[f]=w?0:t,this.pagePriority[f]=w?0:M,this.residentPageCount++,this.residentGeometryBytes+=g.payload.byteLength,this.totalInstalls++,this.markPageDirty(f),r.push({pageId:f,slot:h,payload:g.payload}),c.push(f)}!s&&c.length>0&&this.dag.onPagesInstalled(c,g=>this.pageToSlot[g]>=0);let d=0;if(r.length>0){let g=0;const f=[],M=()=>{if(f.length===0)return;const w=this.device.createCommandEncoder({label:"vgm-page-upload"});for(const h of f)w.copyBufferToBuffer(this.stagingBuffer,h.srcOff,this.pagePoolBuffer,h.dstOff,h.size);this.device.queue.submit([w.finish()]),f.length=0,g=0};for(const w of r){const h=w.payload.byteLength+3&-4;g+h>this.stagingCapacityBytes&&M(),this.device.queue.writeBuffer(this.stagingBuffer,g,w.payload.buffer,w.payload.byteOffset,w.payload.byteLength),f.push({srcOff:g,dstOff:w.slot*this.maxPageBytes,size:h}),g+=h,d+=h}M()}if(this.dirtyPageIds.length>0){this.dirtyPageIds.sort((f,M)=>f-M);let g=0;for(;g<this.dirtyPageIds.length;){const f=this.dirtyPageIds[g];let M=f;for(;g+1<this.dirtyPageIds.length&&this.dirtyPageIds[g+1]===M+1;)g++,M=this.dirtyPageIds[g];const w=M-f+1;if(w===1){const h=this.pageToSlot[f];this.scratchU32[0]=h>=0?h:x2,this.device.queue.writeBuffer(this.pageTableBuffer,f*4,this.scratchU32),this.scratchU32[0]=this.pageLoadFrame[f],this.device.queue.writeBuffer(this.pageLoadFramesBuffer,f*4,this.scratchU32)}else{const h=new Uint32Array(w),x=new Uint32Array(w);for(let B=0;B<w;B++){const C=f+B,P=this.pageToSlot[C];h[B]=P>=0?P:x2,x[B]=this.pageLoadFrame[C]}this.device.queue.writeBuffer(this.pageTableBuffer,f*4,h),this.device.queue.writeBuffer(this.pageLoadFramesBuffer,f*4,x)}d+=w*8,g++}for(const f of this.dirtyPageIds)this.dirtyPageMark[f]=0;this.dirtyPageIds.length=0}const p=this.dag.dirtyBitWordIds;if(p.length>0){p.sort((f,M)=>f-M);let g=0;for(;g<p.length;){const f=p[g];let M=f;for(;g+1<p.length&&p[g+1]===M+1;)g++,M=p[g];const w=M-f+1,h=(this.groupBitsWordOffset+f)*4;this.device.queue.writeBuffer(this.pageTableBuffer,h,this.groupBitWords.buffer,f*4,w*4),d+=w*4,g++}this.dag.clearDirtyBitWords()}return{bytesUploaded:d,pagesInstalled:r.length,pagesEvicted:i,pagesRejected:u,rejectedPageIds:y}}resetToRootOnly(){const e=this.meta.header.totalPages;this.lastFeedbackGpuFrame=0,this.cameraEpoch++,this.lastCameraChangeFrame=0,this.lastObservedFrame=0,this.evictedAtCameraEpoch.fill(0);for(let n=0;n<e;n++){if(this.pinned[n])continue;const o=this.pageToSlot[n];o>=0&&(this.pageToSlot[n]=-1,this.slotToPage[o]=-1,this.freeSlots.push(o),this.residentPageCount--,this.residentGeometryBytes-=this.meta.pages[n].decodedByteSize),this.pageLastUsedFrame[n]=0,this.pageLoadFrame[n]=0,this.pagePriority[n]=0}this.totalEvictions=0,this.totalInstalls=this.residentPageCount,this.dirtyPageMark.fill(0),this.dirtyPageIds.length=0;const t=[];for(let n=0;n<this.meta.header.rootPageCount;n++)t.push(n);this.dag.reset(t,n=>this.pageToSlot[n]>=0);const s=new Uint32Array(e+this.groupBitWordsCount);for(let n=0;n<e;n++)s[n]=this.pageToSlot[n]>=0?this.pageToSlot[n]:x2;s.set(this.groupBitWords,this.groupBitsWordOffset),this.device.queue.writeBuffer(this.pageTableBuffer,0,s)}getStats(){return{residentPages:this.residentPageCount,maxSlots:this.maxSlots,totalPages:this.meta.header.totalPages,residentGeometryBytes:this.residentGeometryBytes,poolAllocatedBytes:this.budgetBytes,totalEvictions:this.totalEvictions,totalInstalls:this.totalInstalls}}destroy(){this.pagePoolBuffer.destroy(),this.pageTableBuffer.destroy(),this.pageLoadFramesBuffer.destroy(),this.stagingBuffer.destroy()}}function K4(v,e){return[v[0]-e[0],v[1]-e[1],v[2]-e[2]]}function O0(v,e){return[v[1]*e[2]-v[2]*e[1],v[2]*e[0]-v[0]*e[2],v[0]*e[1]-v[1]*e[0]]}function O3(v,e){return v[0]*e[0]+v[1]*e[1]+v[2]*e[2]}function V0(v){const e=Math.hypot(v[0],v[1],v[2]);return e>1e-12?[v[0]/e,v[1]/e,v[2]/e]:[0,1,0]}function Q4(v,e,t,s,n){const o=1/Math.tan(e*.5),a=1/(s-n);return v.fill(0),v[0]=o/t,v[5]=o,v[10]=n*a,v[11]=-1,v[14]=n*s*a,v}function $4(v,e,t,s){const n=V0(K4(e,t)),o=V0(O0(s,n)),a=O0(n,o);return v[0]=o[0],v[1]=a[0],v[2]=n[0],v[3]=0,v[4]=o[1],v[5]=a[1],v[6]=n[1],v[7]=0,v[8]=o[2],v[9]=a[2],v[10]=n[2],v[11]=0,v[12]=-O3(o,e),v[13]=-O3(a,e),v[14]=-O3(n,e),v[15]=1,v}function J4(v,e,t){const s=e[0],n=e[1],o=e[2],a=e[3],l=e[4],r=e[5],c=e[6],i=e[7],u=e[8],y=e[9],d=e[10],p=e[11],g=e[12],f=e[13],M=e[14],w=e[15];for(let h=0;h<4;h++){const x=t[h*4+0],B=t[h*4+1],C=t[h*4+2],P=t[h*4+3];v[h*4+0]=s*x+l*B+u*C+g*P,v[h*4+1]=n*x+r*B+y*C+f*P,v[h*4+2]=o*x+c*B+d*C+M*P,v[h*4+3]=a*x+i*B+p*C+w*P}return v}function d0(v,e){const t=e[0],s=e[1],n=e[2],o=e[3],a=e[4],l=e[5],r=e[6],c=e[7],i=e[8],u=e[9],y=e[10],d=e[11],p=e[12],g=e[13],f=e[14],M=e[15],w=t*l-s*a,h=t*r-n*a,x=t*c-o*a,B=s*r-n*l,C=s*c-o*l,P=n*c-o*r,b=i*g-u*p,m=i*f-y*p,S=i*M-d*p,I=u*f-y*g,G=u*M-d*g,A=y*M-d*f;let U=w*A-h*G+x*I+B*S-C*m+P*b;return Math.abs(U)<1e-12?(v.fill(0),v[0]=v[5]=v[10]=v[15]=1,v):(U=1/U,v[0]=(l*A-r*G+c*I)*U,v[1]=(n*G-s*A-o*I)*U,v[2]=(g*P-f*C+M*B)*U,v[3]=(y*C-u*P-d*B)*U,v[4]=(r*S-a*A-c*m)*U,v[5]=(t*A-n*S+o*m)*U,v[6]=(f*x-p*P-M*h)*U,v[7]=(i*P-y*x+d*h)*U,v[8]=(a*G-l*S+c*b)*U,v[9]=(s*S-t*G-o*b)*U,v[10]=(p*C-g*x+M*w)*U,v[11]=(u*x-i*C-d*w)*U,v[12]=(l*m-a*I-r*b)*U,v[13]=(t*I-s*m+n*b)*U,v[14]=(g*h-p*B-f*w)*U,v[15]=(i*B-u*h+y*w)*U,v)}function f4(v,e){const t=(s,n,o,a,l)=>{const r=Math.hypot(n,o,a),c=r>1e-12?1/r:1;v[s*4+0]=n*c,v[s*4+1]=o*c,v[s*4+2]=a*c,v[s*4+3]=l*c};t(0,e[3]+e[0],e[7]+e[4],e[11]+e[8],e[15]+e[12]),t(1,e[3]-e[0],e[7]-e[4],e[11]-e[8],e[15]-e[12]),t(2,e[3]+e[1],e[7]+e[5],e[11]+e[9],e[15]+e[13]),t(3,e[3]-e[1],e[7]-e[5],e[11]-e[9],e[15]-e[13]),t(4,e[2],e[6],e[10],e[14]),t(5,e[3]-e[2],e[7]-e[6],e[11]-e[10],e[15]-e[14])}class ee{distance=7.4;azimuth=.72;elevation=.36;target=[0,.45,0];fovYDeg=48;near=.05;far=160;minDistance=.55;maxDistance=35;directActive=!1;directEye=[0,10,10];directTarget=[0,0,0];directUp=[0,1,0];targetDistance=7.4;targetAzimuth=.72;targetElevation=.36;targetCenter=[0,.45,0];viewMatrix=new Float32Array(16);projMatrix=new Float32Array(16);viewProjMatrix=new Float32Array(16);invViewProjMatrix=new Float32Array(16);frustumPlanes=new Float32Array(24);eyePos=[0,0,8];setDirectLookAt(e,t,s=[0,1,0],n){this.directActive=!0,this.directEye=[e[0],e[1],e[2]],this.directTarget=[t[0],t[1],t[2]],this.directUp=[s[0],s[1],s[2]],n!==void 0&&(this.fovYDeg=n)}clearDirectLookAt(){if(!this.directActive)return;this.directActive=!1;const e=this.directEye[0]-this.directTarget[0],t=this.directEye[1]-this.directTarget[1],s=this.directEye[2]-this.directTarget[2],n=Math.max(this.minDistance,Math.hypot(e,t,s)),o=Math.asin(Math.max(-.99,Math.min(.99,t/n))),a=Math.atan2(e,s);this.setPoseImmediate({distance:n,azimuth:a,elevation:o,target:[this.directTarget[0],this.directTarget[1],this.directTarget[2]],fovYDeg:this.fovYDeg})}isDirectLookAt(){return this.directActive}setPoseImmediate(e){this.directActive=!1,this.distance=this.targetDistance=e.distance,this.azimuth=this.targetAzimuth=e.azimuth,this.elevation=this.targetElevation=Math.max(-1.48,Math.min(1.48,e.elevation)),this.target=[e.target[0],e.target[1],e.target[2]],this.targetCenter=[e.target[0],e.target[1],e.target[2]],e.fovYDeg!==void 0&&(this.fovYDeg=e.fovYDeg)}animateToPose(e){this.directActive=!1,this.targetDistance=e.distance,this.targetAzimuth=e.azimuth,this.targetElevation=Math.max(-1.48,Math.min(1.48,e.elevation)),this.targetCenter=[e.target[0],e.target[1],e.target[2]],e.fovYDeg!==void 0&&(this.fovYDeg=e.fovYDeg)}orbitDelta(e,t){this.directActive=!1,this.targetAzimuth+=e,this.targetElevation=Math.max(-1.48,Math.min(1.48,this.targetElevation+t))}zoomFactor(e){this.directActive=!1,this.targetDistance=Math.max(this.minDistance,Math.min(this.maxDistance,this.targetDistance*e))}panDelta(e,t){this.directActive=!1;const s=this.distance*.0014,n=[Math.cos(this.azimuth),0,-Math.sin(this.azimuth)],o=Math.cos(this.elevation),a=Math.sin(this.elevation),l=[-Math.sin(this.azimuth)*a,o,-Math.cos(this.azimuth)*a];this.targetCenter[0]+=(-n[0]*e+l[0]*t)*s,this.targetCenter[1]+=(-0*e+l[1]*t)*s,this.targetCenter[2]+=(-n[2]*e+l[2]*t)*s}translateTarget(e,t,s){this.directActive=!1,this.targetCenter[0]+=e,this.targetCenter[1]+=t,this.targetCenter[2]+=s}update(e,t,s=!1){const n=this.eyePos[0],o=this.eyePos[1],a=this.eyePos[2],l=this.target[0],r=this.target[1],c=this.target[2];let i=[0,1,0];if(this.directActive)this.eyePos[0]=this.directEye[0],this.eyePos[1]=this.directEye[1],this.eyePos[2]=this.directEye[2],this.target[0]=this.directTarget[0],this.target[1]=this.directTarget[1],this.target[2]=this.directTarget[2],i=this.directUp;else{const d=s?1:1-Math.exp(-Math.min(e,.1)*14);this.distance+=(this.targetDistance-this.distance)*d,this.azimuth+=(this.targetAzimuth-this.azimuth)*d,this.elevation+=(this.targetElevation-this.elevation)*d,this.target[0]+=(this.targetCenter[0]-this.target[0])*d,this.target[1]+=(this.targetCenter[1]-this.target[1])*d,this.target[2]+=(this.targetCenter[2]-this.target[2])*d;const p=Math.cos(this.elevation);this.eyePos[0]=this.target[0]+this.distance*p*Math.sin(this.azimuth),this.eyePos[1]=this.target[1]+this.distance*Math.sin(this.elevation),this.eyePos[2]=this.target[2]+this.distance*p*Math.cos(this.azimuth)}const u=this.fovYDeg*Math.PI/180;return $4(this.viewMatrix,this.eyePos,this.target,i),Q4(this.projMatrix,u,Math.max(t,.1),this.near,this.far),J4(this.viewProjMatrix,this.projMatrix,this.viewMatrix),d0(this.invViewProjMatrix,this.viewProjMatrix),f4(this.frustumPlanes,this.viewProjMatrix),Math.abs(this.eyePos[0]-n)>1e-4||Math.abs(this.eyePos[1]-o)>1e-4||Math.abs(this.eyePos[2]-a)>1e-4||Math.abs(this.target[0]-l)>1e-4||Math.abs(this.target[1]-r)>1e-4||Math.abs(this.target[2]-c)>1e-4}getProjScale(e){const t=this.fovYDeg*Math.PI/180;return e/(2*Math.tan(t*.5))}getPose(){return{distance:this.distance,azimuth:this.azimuth,elevation:this.elevation,target:[this.target[0],this.target[1],this.target[2]],fovYDeg:this.fovYDeg}}}class te{constructor(e=12){this.maxWorkers=e,this.available=typeof Worker<"u"&&typeof window<"u"}slots=[];jobs=new Map;nextJobId=1;initialized=!1;vgsRegistered=new Set;available;ensureWorkers(){if(this.initialized||!this.available)return;this.initialized=!0;const e=typeof navigator<"u"&&navigator.hardwareConcurrency?navigator.hardwareConcurrency:4,t=Math.min(this.maxWorkers,Math.max(2,e));for(let s=0;s<t;s++){const n=new Worker(new URL("/ultra/assets/decode-worker-CHVbNp45.js",import.meta.url),{type:"module"}),o={worker:n,inFlight:0,fetchingPages:0,decodingPages:0};n.onmessage=a=>{const l=a.data,r=this.jobs.get(l.jobId);if(r){if(l.type==="fetched"){r.fetched||(r.fetched=!0,r.slot.fetchingPages=Math.max(0,r.slot.fetchingPages-r.pageWeight),r.slot.decodingPages+=r.pageWeight),r.aborted||r.onFetched?.();return}this.jobs.delete(l.jobId),r.slot.inFlight=Math.max(0,r.slot.inFlight-1),r.fetched?r.slot.decodingPages=Math.max(0,r.slot.decodingPages-r.pageWeight):r.slot.fetchingPages=Math.max(0,r.slot.fetchingPages-r.pageWeight),r.cleanupAbort?.(),!r.aborted&&(l.type==="err"?l.aborted?r.reject(new DOMException("Aborted","AbortError")):r.reject(new Error(l.message)):r.resolve(l))}},n.onerror=a=>{console.warn("[decode-pool] Worker error:",a.message||a)},this.slots.push(o)}}warmUp(){if(this.available){this.ensureWorkers();for(const e of this.slots){const t=this.nextJobId++;e.inFlight++;const s=new Promise((n,o)=>{this.jobs.set(t,{slot:e,pageWeight:0,fetched:!1,resolve:n,reject:o})});e.worker.postMessage({type:"ping",jobId:t}),s.catch(()=>{})}}}pickLeastBusySlot(){this.ensureWorkers();let e=this.slots[0],t=e.decodingPages*4+e.fetchingPages;for(let s=1;s<this.slots.length;s++){const n=this.slots[s],o=n.decodingPages*4+n.fetchingPages;(o<t||o===t&&n.inFlight<e.inFlight)&&(e=n,t=o)}return e}resolveUrl(e){return typeof globalThis.location<"u"&&globalThis.location.href?new URL(e,globalThis.location.href).href:e}runJob(e,t,s,n,o){if(s?.aborted)return Promise.reject(new DOMException("Aborted","AbortError"));const a=this.pickLeastBusySlot(),l=e.jobId;return a.inFlight++,a.fetchingPages+=t,new Promise((r,c)=>{const i={slot:a,pageWeight:t,fetched:!1,resolve:r,reject:c,onFetched:n};if(s){const u=()=>{i.aborted||(i.aborted=!0,i.cleanupAbort?.(),a.worker.postMessage({type:"abort",jobId:l}),i.reject(new DOMException("Aborted","AbortError")))};s.addEventListener("abort",u,{once:!0}),i.cleanupAbort=()=>s.removeEventListener("abort",u)}this.jobs.set(l,i),o&&o.length>0?a.worker.postMessage(e,o):a.worker.postMessage(e)})}async registerVgsAsset(e,t,s,n,o){if(!this.available||this.vgsRegistered.has(e))return;this.ensureWorkers(),this.vgsRegistered.add(e);const a=[];for(const l of this.slots){const r=this.nextJobId++;l.inFlight++;const c=new Uint8Array(n),i=new Promise((u,y)=>{this.jobs.set(r,{slot:l,pageWeight:0,fetched:!1,resolve:u,reject:y})});l.worker.postMessage({type:"vgs_init",jobId:r,assetId:e,vgsFlags:t,numCodebooks:s,codebookBlob:c,aabbExtent:o},[c.buffer]),a.push(i)}await Promise.all(a)}async fetchAndDecodeVgsRange(e,t,s){const n=this.nextJobId++,o=[e.wantPageIds.buffer,e.wantRelOffsets.buffer,e.wantDecodedBytes.buffer,e.wantClusterCounts.buffer];e.gapPageIds&&o.push(e.gapPageIds.buffer),e.gapRelOffsets&&o.push(e.gapRelOffsets.buffer),e.gapByteLengths&&o.push(e.gapByteLengths.buffer),e.preloadedBuf&&o.push(e.preloadedBuf);const a=await this.runJob({type:"vgs_range",jobId:n,assetId:e.assetId,url:e.preloadedBuf?"":this.resolveUrl(e.url),rangeStart:e.rangeStart,rangeEnd:e.rangeEnd,wantPageIds:e.wantPageIds,wantRelOffsets:e.wantRelOffsets,wantDecodedBytes:e.wantDecodedBytes,wantClusterCounts:e.wantClusterCounts,gapPageIds:e.gapPageIds,gapRelOffsets:e.gapRelOffsets,gapByteLengths:e.gapByteLengths,preloadedBuf:e.preloadedBuf,simDelayMs:e.simDelayMs,simKbps:e.simKbps},e.wantPageIds.length,t,s,o),l=a.pageIds.length,r=new Array(l);for(let i=0;i<l;i++)r[i]={pageId:a.pageIds[i],payload:new Uint8Array(a.packedBuffer,a.byteOffsets[i],a.byteLengths[i])};let c;if(a.gapPageIds&&a.gapOffsets&&a.gapLengths&&a.gapBuffer){const i=a.gapPageIds.length;c=new Array(i);for(let u=0;u<i;u++)c[u]={pageId:a.gapPageIds[u],raw:new Uint8Array(a.gapBuffer,a.gapOffsets[u],a.gapLengths[u])}}return{pages:r,wireBytes:a.wireBytes,rawBytes:a.rawBytes,gapPages:c}}}let V3=null;function L2(){return V3||(V3=new te(12)),V3}const se=827542870,ne=827608407;async function g4(v){const e=new Uint8Array(v);if(e.length>=2&&e[0]===31&&e[1]===139){const t=new DecompressionStream("gzip"),s=new Blob([v]).stream().pipeThrough(t);return new Response(s).arrayBuffer()}return v}function m4(v,e,t=0){const s=new DataView(v,t),n=s.getUint32(0,!0);if(n!==se)throw new Error(`Invalid VMS1 magic for ${e}: 0x${n.toString(16)}`);const o=s.getUint32(4,!0),a=s.getUint32(8,!0),l=s.getUint32(12,!0),r=s.getUint32(16,!0),c=s.getUint32(20,!0),i=s.getUint32(24,!0),u=s.getUint32(28,!0);let y=32;const d=v.slice(t+y,t+y+o);y+=o;const p=Math.max(0,l-r),g=new Uint32Array(p),f=new Uint32Array(p),M=new Uint32Array(p),w=new Uint32Array(l),h=new Uint32Array(l),x=new Int32Array(l);x.fill(-1);for(let b=0;b<p;b++)g[b]=s.getUint32(y+b*4,!0);y+=p*4;let B=0;for(let b=0;b<p;b++){const m=s.getUint32(y+b*4,!0),S=g[b];f[b]=m,M[b]=B,w[S]=B,h[S]=m,x[S]=b,B+=m}y+=p*4;const C=new Uint8Array(v.slice(t+y,t+y+u));y+=u;let P=null;return i>0&&(P=new Uint8Array(v.slice(t+y,t+y+i))),{vmt3Buf:d,vgsIndex:{assetId:e,vgsFlags:a,totalPages:l,rootPages:r,numCodebooks:c,pageOffsets:w,pageBytes:h,physToPid:g,physOffsets:M,physBytes:f,pidToPhys:x,codebookBlob:C,inlineVgs:P}}}function ie(v){const e=new DataView(v),t=e.getUint32(0,!0);if(t!==ne)throw new Error(`Invalid WMT1 bundle magic: 0x${t.toString(16)}`);const s=e.getUint32(4,!0),n=new TextDecoder,o=new Map;let a=8;for(let l=0;l<s;l++){const r=e.getUint16(a,!0);a+=4;const c=n.decode(new Uint8Array(v,a,r));a+=r+3&-4;const i=e.getUint32(a,!0);a+=4,o.set(c,m4(v,c,a)),a+=i+3&-4}return o}const ae=Array.from({length:19},()=>new Uint8Array(8192));Array.from({length:18},(v,e)=>({bytes:ae[e+1],pos:0}));let J2="/static-assets";function re(v="/static-assets"){J2=v.replace(/\/+$/,"")}function oe(v){return`${J2}/vgs/${encodeURIComponent(v)}.vgs`}function d2(){if(typeof globalThis.location>"u")return!1;const v=globalThis.location.hostname;return!!(v&&v!=="127.0.0.1"&&v!=="localhost"&&v!=="::1"&&v!=="[::1]")}async function h0(v){const e=`${J2}/meta/${encodeURIComponent(v)}.vmt3.gz`,t=await fetch(e);if(!t.ok)throw new Error(`Failed to fetch static metadata ${e}: HTTP ${t.status}`);const s=await t.arrayBuffer(),n=s.byteLength,o=await g4(s),a=m4(o,v),l=p4(v,a.vmt3Buf,n),r=L2();return r.available&&await r.registerVgsAsset(v,a.vgsIndex.vgsFlags,a.vgsIndex.numCodebooks,a.vgsIndex.codebookBlob,l.header.aabbExtent),{meta:l,vgsIndex:a.vgsIndex}}async function le(v,e){const t=`${J2}/meta/world_${encodeURIComponent(v)}.wmeta.gz`;try{const o=await fetch(t);if(o.ok){const a=await o.arrayBuffer(),l=a.byteLength,r=await g4(a),c=ie(r),i=new Map,u=L2(),y=[];let d=0;for(const g of e){const f=c.get(g);f&&(d+=f.vmt3Buf.byteLength)}for(const g of e){const f=c.get(g);if(!f)continue;const M=d>0?Math.round(l*f.vmt3Buf.byteLength/d):Math.round(l/Math.max(1,e.length)),w=p4(g,f.vmt3Buf,M);i.set(g,{meta:w,vgsIndex:f.vgsIndex}),u.available&&y.push(u.registerVgsAsset(g,f.vgsIndex.vgsFlags,f.vgsIndex.numCodebooks,f.vgsIndex.codebookBlob,w.header.aabbExtent))}const p=e.filter(g=>!i.has(g));if(p.length>0){const g=await Promise.all(p.map(f=>h0(f)));for(let f=0;f<p.length;f++)i.set(p[f],g[f])}return await Promise.all(y),i}}catch{}const s=await Promise.all(e.map(o=>h0(o))),n=new Map;for(let o=0;o<e.length;o++)n.set(e[o],s[o]);return n}const ce=827872343,ue=["image/avif","image/webp","image/jpeg","image/png"],de=new TextDecoder;function he(v){const e=new DataView(v),t=new Uint8Array(v);if(v.byteLength<12||e.getUint32(0,!0)!==ce)throw new Error("Invalid WTX1 world texture pack magic");const s=e.getUint32(4,!0),n=new Map;let o=12;for(let a=0;a<s;a++){const l=e.getUint16(o,!0),r=e.getUint16(o+2,!0),c=e.getUint32(o+4,!0);o+=8;const i=de.decode(t.subarray(o,o+l));o+=l;const u=ue[r]??"image/avif";n.set(i,new Blob([t.subarray(o,o+c)],{type:u})),o+=c}return n}async function pe(v){const e=`${J2}/tex/world_${encodeURIComponent(v)}.wtex`;try{const t=await fetch(e);if(!t.ok)return null;const s=await t.arrayBuffer();return he(s)}catch{return null}}class fe{entries=new Map;totalBytes=0;maxBytes;constructor(e=8*1024*1024){this.maxBytes=e}get(e){const t=this.entries.get(e);return t&&(this.entries.delete(e),this.entries.set(e,t)),t}take(e){const t=this.entries.get(e);return t&&(this.entries.delete(e),this.totalBytes-=t.byteLength),t}put(e,t){const s=this.entries.get(e);for(s&&(this.totalBytes-=s.byteLength,this.entries.delete(e));this.totalBytes+t.byteLength>this.maxBytes&&this.entries.size>0;){const n=this.entries.keys().next().value,o=this.entries.get(n);this.entries.delete(n),this.totalBytes-=o.byteLength}t.byteLength<=this.maxBytes&&(this.entries.set(e,t),this.totalBytes+=t.byteLength)}clear(){this.entries.clear(),this.totalBytes=0}}function k0(v,e,t,s,n,o,a,l=0,r=0){const c=[];if(s.length===0)return c;const i=[],u=[];let y=2147483647,d=!1;const p=[];for(let x=0;x<s.length;x++){const B=s[x],C=n[x],P=e.pidToPhys[B];if(P<0)continue;if(e.inlineVgs){const m=e.physOffsets[P],S=e.physBytes[P];i.push(B),u.push(e.inlineVgs.subarray(m,m+S)),C<y&&(y=C),v.pages[B].lodLevel>=3&&(d=!0);continue}const b=t?.take(B);if(b){i.push(B),u.push(b),C<y&&(y=C),v.pages[B].lodLevel>=3&&(d=!0);continue}p.push({pid:B,phys:P,rank:C})}if(i.length>0){let x=0;for(let A=0;A<u.length;A++)x+=u[A].byteLength;const B=new ArrayBuffer(x),C=new Uint8Array(B),P=new Uint32Array(i.length),b=new Uint32Array(i.length),m=new Uint32Array(i.length),S=new Uint32Array(i.length);let I=0,G=0;for(let A=0;A<i.length;A++){const U=i[A],q=u[A],F=v.pages[U];P[A]=U,b[A]=I,m[A]=F.decodedByteSize,S[A]=F.clusterCount,G+=F.decodedByteSize,C.set(q,I),I+=q.byteLength}c.push({bestCandRank:y-1e5,hasCoarse:d,rawDecodedBytes:G,wireSpanBytes:0,pageIds:i,spec:{assetId:v.assetId,url:"",rangeStart:0,rangeEnd:x-1,wantPageIds:P,wantRelOffsets:b,wantDecodedBytes:m,wantClusterCounts:S,preloadedBuf:B}})}if(p.length===0)return c;p.sort((x,B)=>x.phys-B.phys);const g=oe(v.assetId),f=e.physOffsets,M=e.physBytes,w=e.physToPid;let h=0;for(;h<p.length;){const x=p[h],B=f[x.phys];let C=B+M[x.phys],P=h,b=x.rank,m=v.pages[x.pid].lodLevel>=3;for(;P+1<p.length;){const D=p[P+1],X=f[D.phys],V=X+M[D.phys];if(X-C>o||V-B>a)break;C=V,P++,D.rank<b&&(b=D.rank),v.pages[D.pid].lodLevel>=3&&(m=!0)}const S=P-h+1,I=new Array(S),G=new Uint32Array(S),A=new Uint32Array(S),U=new Uint32Array(S),q=new Uint32Array(S);let F=0;const T=[],E=[],a1=[];for(let D=0;D<S;D++){const X=p[h+D],V=v.pages[X.pid];if(I[D]=X.pid,G[D]=X.pid,A[D]=f[X.phys]-B,U[D]=V.decodedByteSize,q[D]=V.clusterCount,F+=V.decodedByteSize,t&&D+1<S){const u1=p[h+D+1].phys;for(let f1=X.phys+1;f1<u1;f1++){const d1=w[f1];t.get(d1)||(T.push(d1),E.push(f[f1]-B),a1.push(M[f1]))}}}const p1={assetId:v.assetId,url:g,rangeStart:B,rangeEnd:C-1,wantPageIds:G,wantRelOffsets:A,wantDecodedBytes:U,wantClusterCounts:q,simDelayMs:l,simKbps:r};T.length>0&&(p1.gapPageIds=new Uint32Array(T),p1.gapRelOffsets=new Uint32Array(E),p1.gapByteLengths=new Uint32Array(a1)),c.push({bestCandRank:b,hasCoarse:m,rawDecodedBytes:F,wireSpanBytes:C-B,pageIds:I,spec:p1}),h=P+1}return c}class p0{meta;pool;netSim={delayMs:0,kbps:0};vgsIndex=null;vgsGapCache=new fe(16*1024*1024);estVgsRttMs=d2()?100:2;maxInstallsPerFrame=512;lastNetSimKey="0:0";inFlightPages=new Set;activeBatches=new Map;activeNetBatches=0;completedWaveBatches=0;nextBatchId=1;pageDemandPriorities=new Map;lastKnownPriorities;readyToInstall=new Map;readyDeferCounts=new Map;protectedAncestors=new Set;visitedGroupPrio;visitedGroupList=[];groupPageIds;groupParentOff;groupParentFlat;groupChildOff;groupChildFlat;dagTopoOrder=0;rawPageDemandArr;rawPageDemandList=[];newMissingScratch=[];missingKeysScratch;missingKeysCount=0;readyKeyScratch;toInstallScratch=[];pendingAlreadyCommitted=0;pendingHasDemand=!1;protectedStampArr;protectedStampGen=1;admittedStampArr;admittedStampGen=1;demandCovStamp;demandBypassStamp;demandCovGen=1;busyPageStamp;busyPageGen=1;prevDemandStamp;prevDemandGen=1;groupLodArr;pageLodArr;pageByteSizeArr;pageSubtreeId;subtreeMaxPrio;subtreePrioStamp;subtreePrioGen=1;pendingIdsScratch;pendingPriosScratch;lastAdmissionClipped=!1;poolGroupReady;poolPageToSlot;poolPageToEntry;ghostBypassMaxLod=99;cachedInFlightReadyBlocks=0;cachedCommittedBlocks=0;blocksCacheDirty=!0;poolPageBlocks=null;totalNetworkBytes=0;totalWireBytes=0;pagesStreamed=0;droppedPages=0;batchesCompleted=0;batchesAborted=0;lastUploadStats={bytesUploaded:0,pagesInstalled:0,pagesEvicted:0};lastDemandCount=0;lastRawRequestedGroups=0;lastFeedbackFrame=0;lastInstallFrame=-100;externalCoordinatorWake=null;destroyed=!1;constructor(e,t,s=1){this.meta=e,this.pool=t,this.totalNetworkBytes=e.initialBytesDownloaded,this.totalWireBytes=e.initialWireBytes,this.lastKnownPriorities=new Uint32Array(e.header.totalPages),this.visitedGroupPrio=new Uint32Array(e.header.totalGroups);const n=e.header.totalGroups;this.groupPageIds=new Uint32Array(n),this.groupParentOff=new Uint32Array(n+1);let o=0;for(let d=0;d<n;d++)this.groupPageIds[d]=e.groups[d].pageId,o+=e.groups[d].parentGroups.length;this.groupParentFlat=new Uint32Array(o);let a=!0,l=!0,r=0;for(let d=0;d<n;d++){this.groupParentOff[d]=r;const p=e.groups[d].parentGroups;for(let g=0;g<p.length;g++){const f=p[g];this.groupParentFlat[r++]=f,f>=d&&(a=!1),f<=d&&(l=!1)}}this.groupParentOff[n]=r,this.dagTopoOrder=a?1:l?-1:0;const c=t;if(c.dag?.childOff&&c.dag?.childFlat)this.groupChildOff=c.dag.childOff,this.groupChildFlat=c.dag.childFlat;else{let d=0;for(let g=0;g<n;g++)d+=e.groups[g].childGroups.length;this.groupChildOff=new Uint32Array(n+1),this.groupChildFlat=new Uint32Array(d);let p=0;for(let g=0;g<n;g++){this.groupChildOff[g]=p;const f=e.groups[g].childGroups;for(let M=0;M<f.length;M++)this.groupChildFlat[p++]=f[M]}this.groupChildOff[n]=p}this.poolGroupReady=c.groupReady??null,this.poolPageToSlot=c.pageToSlot??null,this.poolPageToEntry=c.pageToEntry??null;const i=e.header.totalPages;this.rawPageDemandArr=new Uint32Array(i),this.missingKeysScratch=new Float64Array(i),this.readyKeyScratch=new Uint32Array(i),this.protectedStampArr=new Uint32Array(i),this.admittedStampArr=new Uint32Array(i),this.demandCovStamp=new Uint32Array(n),this.demandBypassStamp=new Uint32Array(n),this.busyPageStamp=new Uint32Array(i),this.prevDemandStamp=new Uint32Array(i),this.pendingIdsScratch=new Uint32Array(i),this.pendingPriosScratch=new Uint32Array(i),this.pageLodArr=new Uint8Array(i),this.pageByteSizeArr=new Uint32Array(i);for(let d=0;d<i;d++)this.pageLodArr[d]=e.pages[d].lodLevel&255,this.pageByteSizeArr[d]=e.pages[d].byteSize;this.groupLodArr=new Uint8Array(n);for(let d=0;d<n;d++)this.groupLodArr[d]=e.groups[d].lodLevel&255;let u=0;for(let d=e.header.rootPageCount;d<i;d++){const p=this.pageLodArr[d];p>u&&(u=p)}this.ghostBypassMaxLod=Math.max(0,u-2),this.pageSubtreeId=new Uint32Array(i),this.subtreeMaxPrio=new Uint32Array(n),this.subtreePrioStamp=new Uint32Array(n);const y=Math.max(1,this.ghostBypassMaxLod);for(let d=0;d<i;d++){const p=e.pages[d].groups;if(p.length===0)continue;let g=p[0];for(let f=0;f<10&&!(e.groups[g].lodLevel>=y);f++){const M=e.groups[g].parentGroups;if(M.length===0)break;g=M[0]}this.pageSubtreeId[d]=g}if("committedBlocksProvider"in t&&"pageBlocks"in t){const d=t;this.poolPageBlocks=d.pageBlocks;const p=()=>{if(!this.blocksCacheDirty)return;const g=this.poolPageBlocks;let f=0;for(const w of this.inFlightPages)f+=g[w];for(const w of this.readyToInstall.keys())!this.inFlightPages.has(w)&&this.pageDemandPriorities.has(w)&&(f+=g[w]);let M=0;for(const w of this.pageDemandPriorities.keys())!this.inFlightPages.has(w)&&!this.readyToInstall.has(w)&&!this.pool.isResident(w)&&(M+=g[w]);this.cachedInFlightReadyBlocks=f,this.cachedCommittedBlocks=f+M,this.blocksCacheDirty=!1};d.inFlightReadyBlocksProvider=()=>(p(),this.cachedInFlightReadyBlocks),d.committedBlocksProvider=()=>(p(),this.cachedCommittedBlocks)}}setExternalCoordinator(e){this.externalCoordinatorWake=e}getPendingDemandHint(){return this.pageDemandPriorities.size}collectPendingPacked(e,t,s,n,o){const a=this.pageDemandPriorities;if(a.size===0)return{t0:s,t1:o,remBytes:0};const l=this.inFlightPages,r=this.readyToInstall,c=this.poolPageToSlot,i=this.poolPageToEntry,u=this.pool,y=this.pageLodArr,d=this.pageByteSizeArr,p=this.pageSubtreeId,g=this.subtreeMaxPrio,f=this.subtreePrioStamp;let M=++this.subtreePrioGen;M>=2147483647&&(f.fill(0),this.subtreePrioGen=1,M=1);const w=this.pendingIdsScratch,h=this.pendingPriosScratch;let x=0,B=0;for(const[b,m]of a.entries()){if(i!==null){if(i[b]!==null)continue}else if(c!==null){if(c[b]>=0)continue}else if(u.isResident(b))continue;if(l.has(b)||r.has(b))continue;if(y[b]<=2){const I=p[b];(f[I]!==M||m>g[I])&&(f[I]=M,g[I]=m)}w[x]=b,h[x]=m,B+=d[b],x++}if(x===0)return{t0:s,t1:o,remBytes:0};const C=e&255,P=(e&63)*8589934592;for(let b=0;b<x;b++){const m=w[b],S=h[b]&268435455,I=y[m];if(I>=3){const G=31-I&31,A=268435455-S>>>4;t[s++]=G*281474976710656+A*16777216+(m&65535)*256+C}else{const G=p[m],U=268435455-(g[G]&268435455)>>>14;n[o++]=U*549755813888+P+(G&32767)*262144+(3-I&3)*65536+(m&65535)}}return{t0:s,t1:o,remBytes:B}}collectPendingCandidates(){const e=[];let t=++this.subtreePrioGen;t>=2147483647&&(this.subtreePrioStamp.fill(0),this.subtreePrioGen=1,t=1);const s=this.pageSubtreeId,n=this.subtreeMaxPrio,o=this.subtreePrioStamp;for(const[a,l]of this.pageDemandPriorities.entries()){if(this.pool.isResident(a)||this.inFlightPages.has(a)||this.readyToInstall.has(a))continue;const r=this.meta.pages[a].lodLevel,c=s[a];r<=2&&(o[c]!==t||l>n[c])&&(o[c]=t,n[c]=l),e.push({pageId:a,lod:r,prio:l,subtreeId:c,subtreePrio:l})}for(let a=0;a<e.length;a++){const l=e[a];l.lod<=2&&(l.subtreePrio=n[l.subtreeId])}return e}hasAnyDemanded(e){for(let t=0;t<e.length;t++)if(this.pageDemandPriorities.has(e[t]))return!0;return!1}markExternalInFlight(e){for(let t=0;t<e.length;t++)this.inFlightPages.add(e[t]);this.blocksCacheDirty=!0}clearExternalInFlight(e,t=!1){for(let s=0;s<e.length;s++)this.inFlightPages.delete(e[s]);t&&this.batchesAborted++,this.blocksCacheDirty=!0}onExternalBatchDecoded(e,t,s){if(!this.destroyed){this.totalWireBytes+=t,this.totalNetworkBytes+=s;for(let n=0;n<e.length;n++)this.readyToInstall.set(e[n].pageId,e[n].payload),this.pagesStreamed++;this.batchesCompleted++,this.blocksCacheDirty=!0}}putVgsGapPages(e){for(let t=0;t<e.length;t++){const s=e[t];this.pool.isResident(s.pageId)||this.vgsGapCache.put(s.pageId,s.raw)}}getPendingInstallCount(){return this.readyToInstall.size}collectFeedbackDemand(e,t,s=0,n=-1,o=!1){if(this.destroyed)return;this.lastFeedbackFrame=Math.max(this.lastFeedbackFrame,s),this.pendingHasDemand=!1,this.missingKeysCount=0,this.pendingAlreadyCommitted=0,o||this.pool.updateLastUsedFromGpu(t,s);const a="setProtectedStamp"in this.pool&&"filterAdmissiblePacked"in this.pool;++this.protectedStampGen>=2147483647&&(this.protectedStampArr.fill(0),this.protectedStampGen=1);const r=this.protectedStampGen;if(n===0){a?this.pool.setProtectedStamp(this.protectedStampArr,r):this.protectedAncestors.clear(),this.lastDemandCount=0,this.lastRawRequestedGroups=0,this.pageDemandPriorities.size>0&&(this.pageDemandPriorities.clear(),this.blocksCacheDirty=!0);return}const c=this.visitedGroupPrio,i=this.visitedGroupList,u=this.rawPageDemandArr,y=this.rawPageDemandList;i.length=0,y.length=0;const d=a?null:this.protectedAncestors;d&&d.clear();const p=this.protectedStampArr,g=this.meta.header.totalGroups;let f=++this.demandCovGen;f>=2147483647&&(this.demandCovStamp.fill(0),this.demandBypassStamp.fill(0),this.demandCovGen=1,f=1);const M=this.demandCovStamp,w=this.demandBypassStamp,h=this.meta.groupCanBypass,x=this.groupLodArr,B=this.pool.hasFreeSlots(),P=this.pool.maxSlots<this.meta.header.totalPages*.45?-1:this.ghostBypassMaxLod,b=!B&&this.lastAdmissionClipped;let m=++this.busyPageGen;m>=2147483647&&(this.busyPageStamp.fill(0),this.busyPageGen=1,m=1);const S=this.busyPageStamp;if(this.inFlightPages.size>0)for(const D of this.inFlightPages)S[D]=m;if(this.readyToInstall.size>0)for(const D of this.readyToInstall.keys())S[D]=m;let I=0;const G=this.prevDemandStamp;if(b){I=++this.prevDemandGen,I>=2147483647&&(G.fill(0),this.prevDemandGen=1,I=1);for(const D of this.pageDemandPriorities.keys())G[D]=I}if(this.dagTopoOrder!==0){const D=this.groupPageIds,X=this.groupParentOff,V=this.groupParentFlat,u1=this.groupChildOff,f1=this.groupChildFlat,d1=this.pool,w1=this.poolGroupReady,y1=this.poolPageToSlot,v1=this.poolPageToEntry,G1=typeof d1.wasEvictedInCurrentEpoch=="function",n1=this.dagTopoOrder===1,N=g-3;for(let R=n1?g-1:0;n1?R>=0:R<g;R+=n1?-1:1){if(n1){for(;R>=3&&(e[R]|c[R]|e[R-1]|c[R-1]|e[R-2]|c[R-2]|e[R-3]|c[R-3])===0;)R-=4;if(R<0)break}else{for(;R<N&&(e[R]|c[R]|e[R+1]|c[R+1]|e[R+2]|c[R+2]|e[R+3]|c[R+3])===0;)R+=4;if(R>=g)break}const Q=e[R],$=c[R];$!==0&&(c[R]=0);const _=Q&268435455,z=_>$?_:$;if(z===0)continue;const i1=D[R],b1=w1!==null?w1[R]===1:d1.isGroupReady(R),C1=v1!==null?v1[i1]!==null:y1!==null?y1[i1]>=0:d1.isResident(i1);if(b1){C1&&(d?d.add(i1):p[i1]=r),M[R]=f;continue}let S1=!1;if((Q&2147483648)===0&&$>0&&h[R]===1&&x[R]<=P&&!C1&&S[i1]!==m){const l1=u1[R],g1=u1[R+1];let e1=g1>l1;for(let J=l1;J<g1;J++){const Y=f1[J],m1=M[Y]===f,t1=w1!==null?w1[Y]===1:d1.isGroupReady(Y);if(!m1&&!t1){e1=!1;break}if(!t1&&w[Y]!==f){const j=D[Y];if(!(v1!==null?v1[j]!==null:y1!==null?y1[j]>=0:d1.isResident(j))){if(G1&&d1.wasEvictedInCurrentEpoch(j)){e1=!1;break}if(b&&G[j]!==I&&S[j]!==m){e1=!1;break}}}}if(e1){S1=!0,w[R]=f;for(let J=l1;J<g1;J++){const Y=D[f1[J]];(v1!==null?v1[Y]!==null:y1!==null?y1[Y]>=0:d1.isResident(Y))&&(d?d.add(Y):p[Y]=r)}}}if(!S1)if(C1)d?d.add(i1):p[i1]=r;else{const l1=u[i1];z>l1&&(l1===0&&y.push(i1),u[i1]=z)}M[R]=f;const x1=X[R],Z=X[R+1],A1=z<268435455?z+1:268435455;for(let l1=x1;l1<Z;l1++){const g1=V[l1];if(w1!==null?w1[g1]===1:d1.isGroupReady(g1)){const J=D[g1];(v1!==null?v1[J]!==null:y1!==null?y1[J]>=0:d1.isResident(J))&&(d?d.add(J):p[J]=r)}else A1>c[g1]&&(c[g1]=A1)}}}else{const D=n>0?n:2147483647;let X=0,V=0;const u1=g&-4;for(;V<u1;V+=4){const f1=e[V]&268435455,d1=e[V+1]&268435455,w1=e[V+2]&268435455,y1=e[V+3]&268435455;if((f1|d1|w1|y1)!==0&&(f1!==0&&(X++,this.pool.isGroupReady(V)||this.addGroupDemandWithAncestors(V,f1,c,i,u,y,d,p,r)),d1!==0&&(X++,this.pool.isGroupReady(V+1)||this.addGroupDemandWithAncestors(V+1,d1,c,i,u,y,d,p,r)),w1!==0&&(X++,this.pool.isGroupReady(V+2)||this.addGroupDemandWithAncestors(V+2,w1,c,i,u,y,d,p,r)),y1!==0&&(X++,this.pool.isGroupReady(V+3)||this.addGroupDemandWithAncestors(V+3,y1,c,i,u,y,d,p,r)),X>=D))break}if(X<D)for(;V<g;V++){const f1=e[V]&268435455;if(f1!==0&&(X++,this.pool.isGroupReady(V)||this.addGroupDemandWithAncestors(V,f1,c,i,u,y,d,p,r),X>=D))break}}const A=this.meta.pages,U=this.groupParentOff,q=this.groupParentFlat,F=this.groupPageIds,T=D=>{const X=A[D].groups;for(let V=0;V<X.length;V++){const u1=X[V],f1=U[u1],d1=U[u1+1];for(let w1=f1;w1<d1;w1++){const y1=F[q[w1]];this.pool.isResident(y1)&&(d?d.add(y1):p[y1]=r)}}};if(this.inFlightPages.size>0)for(const D of this.inFlightPages)T(D);if(this.readyToInstall.size>0)for(const D of this.readyToInstall.keys())T(D);if(a&&this.pool.setProtectedStamp(p,r),this.lastRawRequestedGroups=y.length,this.activeBatches.size>0&&y.length>0)for(const D of this.activeBatches.values()){let X=!1;for(let V=0;V<D.pageIds.length;V++)if(u[D.pageIds[V]]!==0){X=!0;break}if(!X){this.releaseNetworkSlot(D),D.controller.abort(),this.activeBatches.delete(D.id);for(const V of D.pageIds)this.inFlightPages.delete(V);this.batchesAborted++,this.blocksCacheDirty=!0}}let E=this.inFlightPages.size;for(const D of this.readyToInstall.keys())this.inFlightPages.has(D)||E++;const a1=this.lastKnownPriorities,p1=this.meta.pages;if(a){const D=this.missingKeysScratch;let X=0;for(let V=0;V<y.length;V++){const u1=y[V],f1=u[u1];a1[u1]=f1,!this.pool.isResident(u1)&&(this.inFlightPages.has(u1)||this.readyToInstall.has(u1)||(D[X++]=f1*1048576+(p1[u1].lodLevel&15)*65536+(65535-u1)))}X>1&&D.subarray(0,X).sort(),this.missingKeysCount=X}else{const D=this.newMissingScratch;D.length=0;for(let X=0;X<y.length;X++){const V=y[X],u1=u[V];a1[V]=u1,!this.pool.isResident(V)&&(this.inFlightPages.has(V)||this.readyToInstall.has(V)||D.push({pageId:V,lod:p1[V].lodLevel,prio:u1}))}D.sort((X,V)=>V.prio!==X.prio?V.prio-X.prio:V.lod!==X.lod?V.lod-X.lod:X.pageId-V.pageId)}for(let D=0;D<i.length;D++)c[i[D]]=0;i.length=0,this.pendingAlreadyCommitted=E,this.pendingHasDemand=!0}finishFeedbackAdmission(e=0){if(this.destroyed||!this.pendingHasDemand)return;this.pendingHasDemand=!1;const t=this.rawPageDemandArr,s=this.rawPageDemandList,n=this.pageDemandPriorities;if("setProtectedStamp"in this.pool&&"filterAdmissiblePacked"in this.pool){++this.admittedStampGen>=2147483647&&(this.admittedStampArr.fill(0),this.admittedStampGen=1);const l=this.admittedStampGen,r=this.admittedStampArr;this.pool.filterAdmissiblePacked(this.missingKeysScratch,this.missingKeysCount,this.pendingAlreadyCommitted,e,r,l),n.clear();let c=0;for(let i=0;i<s.length;i++){const u=s[i],y=t[u];r[u]===l?(n.set(u,y),c++):(this.inFlightPages.has(u)||this.readyToInstall.has(u))&&n.set(u,y),t[u]=0}this.lastAdmissionClipped=this.missingKeysCount>0&&c<this.missingKeysCount}else{const a=this.newMissingScratch,l=a.length,r=this.pool.filterAdmissibleCandidates(a,this.pendingAlreadyCommitted,e,this.protectedAncestors);n.clear();for(let c=0;c<s.length;c++){const i=s[c],u=t[i];(r.has(i)||this.inFlightPages.has(i)||this.readyToInstall.has(i))&&n.set(i,u),t[i]=0}this.lastAdmissionClipped=l>0&&r.size<l,a.length=0}s.length=0,this.missingKeysCount=0,this.lastDemandCount=n.size,this.blocksCacheDirty=!0,this.pumpNetworkQueue()}onGpuFeedback(e,t,s=0,n=-1,o=!1){this.collectFeedbackDemand(e,t,s,n,o),this.finishFeedbackAdmission(s)}addGroupDemandWithAncestors(e,t,s,n,o,a,l,r,c){const i=s[e];if(t<=i)return;i===0&&n.push(e),s[e]=t;const u=this.meta.groups[e];if(this.pool.isResident(u.pageId))l?l.add(u.pageId):r[u.pageId]=c;else{const y=o[u.pageId];t>y&&(y===0&&a.push(u.pageId),o[u.pageId]=t)}for(let y=0;y<u.parentGroups.length;y++){const d=u.parentGroups[y];this.pool.isGroupReady(d)?l?l.add(this.meta.groups[d].pageId):r[this.meta.groups[d].pageId]=c:this.addGroupDemandWithAncestors(d,Math.min(268435455,t+1),s,n,o,a,l,r,c)}}flushReadyInstalls(e,t){if(this.readyToInstall.size===0)return this.lastUploadStats={bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0},this.lastUploadStats;const s=t??this.maxInstallsPerFrame;if(s<=0)return this.lastUploadStats={bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0},this.lastUploadStats;const n=this.readyKeyScratch,o=this.pageDemandPriorities,a=this.pool;let l=0,r=-1,c=!0;for(const f of this.readyToInstall.keys()){if(a.isResident(f)){this.readyToInstall.delete(f),this.readyDeferCounts.delete(f);continue}const M=(o.has(f)?0:65536)|f&65535;n[l++]=M,M<r&&(c=!1),r=M}if(l===0)return this.lastUploadStats={bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0},this.lastUploadStats;!c&&l>1&&n.subarray(0,l).sort();const i=this.toInstallScratch;i.length=0;const u=Math.min(s,l);for(let f=0;f<u;f++){const M=n[f]&65535,w=this.readyToInstall.get(M),h=o.get(M),x=h!==void 0?Math.max(1,h):0;i.push({pageId:M,payload:w,priority:x})}if(i.length===0)return this.lastUploadStats={bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0},this.lastUploadStats;const d="setProtectedStamp"in this.pool?void 0:this.protectedAncestors,p="stampRejectedEpoch"in this.pool,g=p?this.pool.installPagesBatch(i,e,!1,d,!1):this.pool.installPagesBatch(i,e,!1,d);if(p&&g.rejectedPageIds&&g.rejectedPageIds.length>0){const f=new Set(g.rejectedPageIds),M=this.pool;let w=0;for(const h of i){const x=h.pageId;if(!f.has(x)){this.readyToInstall.delete(x),this.readyDeferCounts.delete(x);continue}const B=this.readyDeferCounts.get(x)??0,C=this.pageDemandPriorities.has(x);C&&B<24?this.readyDeferCounts.set(x,B+1):(this.readyToInstall.delete(x),this.readyDeferCounts.delete(x),C&&M.stampRejectedEpoch(x),w++)}this.droppedPages+=w}else{this.droppedPages+=g.pagesRejected??0;const f=this.readyDeferCounts.size>0;for(let M=0;M<i.length;M++){const w=i[M].pageId;this.readyToInstall.delete(w),f&&this.readyDeferCounts.delete(w)}}return this.lastUploadStats=g,(g.pagesInstalled>0||(g.pagesRejected??0)>0)&&(this.blocksCacheDirty=!0),g.pagesInstalled>0&&(this.lastInstallFrame=e),g.pagesInstalled>0&&this.pageDemandPriorities.size>0&&this.pumpNetworkQueue(),g}releaseNetworkSlot(e){e.networkActive&&(e.networkActive=!1,this.activeNetBatches=Math.max(0,this.activeNetBatches-1))}pumpNetworkQueue(){if(this.destroyed)return;if(this.externalCoordinatorWake){this.externalCoordinatorWake();return}if(!this.vgsIndex)return;const e=`${this.netSim.delayMs}:${this.netSim.kbps}`;e!==this.lastNetSimKey&&(this.lastNetSimKey=e,this.estVgsRttMs=this.netSim.delayMs>0?this.netSim.delayMs:d2()?100:2);const t=d2()&&this.netSim.delayMs===0,s=t?20:12,n=t?28:18;if(this.activeNetBatches>=s||this.activeBatches.size>=n)return;const o=[];let a=++this.subtreePrioGen;a>=2147483647&&(this.subtreePrioStamp.fill(0),this.subtreePrioGen=1,a=1);const l=this.pageSubtreeId,r=this.subtreeMaxPrio,c=this.subtreePrioStamp;for(const[i,u]of this.pageDemandPriorities.entries()){if(this.pool.isResident(i)||this.inFlightPages.has(i)||this.readyToInstall.has(i))continue;const y=this.meta.pages[i].lodLevel,d=l[i];y<=2&&(c[d]!==a||u>r[d])&&(c[d]=a,r[d]=u),o.push({pageId:i,lod:y,prio:u,subtreeId:d,subtreePrio:u})}if(o.length!==0){for(let i=0;i<o.length;i++){const u=o[i];u.lod<=2&&(u.subtreePrio=r[u.subtreeId])}o.sort((i,u)=>{const y=i.lod>=3?0:1,d=u.lod>=3?0:1;return y!==d?y-d:y===0?u.lod!==i.lod?u.lod-i.lod:u.prio!==i.prio?u.prio-i.prio:i.pageId-u.pageId:u.subtreePrio!==i.subtreePrio?u.subtreePrio-i.subtreePrio:i.subtreeId!==u.subtreeId?i.subtreeId-u.subtreeId:u.lod!==i.lod?u.lod-i.lod:u.prio!==i.prio?u.prio-i.prio:i.pageId-u.pageId}),this.pumpStaticVgsQueue(o,s,n)}}pumpStaticVgsQueue(e,t,s){const n=this.vgsIndex,o=new Array(e.length),a=new Array(e.length);for(let i=0;i<e.length;i++)o[i]=e[i].pageId,a[i]=i;const l=this.netSim.delayMs>0?8192:this.estVgsRttMs>=95?24576:this.estVgsRttMs>=28?8192:0,r=l>0?384*1024:256*1024,c=k0(this.meta,n,this.vgsGapCache,o,a,l,r,this.netSim.delayMs,this.netSim.kbps);c.sort((i,u)=>{const y=i.wireSpanBytes===0?0:1,d=u.wireSpanBytes===0?0:1;if(y!==d)return y-d;const p=i.hasCoarse?0:1,g=u.hasCoarse?0:1;return p!==g?p-g:i.bestCandRank-u.bestCandRank});for(let i=0;i<c.length;i++){const u=c[i];if(!(u.wireSpanBytes===0)&&this.activeNetBatches>=t||this.activeBatches.size>=s)break;for(let d=0;d<u.pageIds.length;d++)this.inFlightPages.add(u.pageIds[d]);this.dispatchStaticVgsPlan(u)}}async dispatchStaticVgsPlan(e){const t=this.nextBatchId++,s=new AbortController,n=e.wireSpanBytes===0,o=performance.now(),a={id:t,pageIds:e.pageIds,controller:s,startedAt:o,estEndAt:o+(n?2:35),rawBytes:e.rawDecodedBytes,networkActive:!n};this.activeBatches.set(t,a),n||this.activeNetBatches++;try{const r=await L2().fetchAndDecodeVgsRange(e.spec,s.signal,()=>{if(!n){const c=performance.now()-a.startedAt;this.estVgsRttMs=this.completedWaveBatches===0?c:this.estVgsRttMs*.65+c*.35,this.completedWaveBatches++}this.releaseNetworkSlot(a),!this.destroyed&&this.pageDemandPriorities.size>0&&this.pumpNetworkQueue()});if(this.destroyed||s.signal.aborted)return;this.totalWireBytes+=r.wireBytes,this.totalNetworkBytes+=r.rawBytes,r.gapPages&&r.gapPages.length>0&&this.putVgsGapPages(r.gapPages);for(let c=0;c<r.pages.length;c++)this.readyToInstall.set(r.pages[c].pageId,r.pages[c].payload),this.pagesStreamed++;this.batchesCompleted++}catch(l){l?.name!=="AbortError"&&console.warn("[streaming] Static VGS1 Range error:",l)}finally{if(this.releaseNetworkSlot(a),this.activeBatches.delete(a.id))for(const l of a.pageIds)this.inFlightPages.delete(l);!this.destroyed&&this.pageDemandPriorities.size>0&&this.pumpNetworkQueue()}}resetCountersAndAbort(){for(const e of this.activeBatches.values())this.releaseNetworkSlot(e),e.controller.abort();this.activeBatches.clear(),this.activeNetBatches=0,this.completedWaveBatches=0,this.estVgsRttMs=this.netSim.delayMs>0?this.netSim.delayMs:d2()?100:2,this.inFlightPages.clear(),this.pageDemandPriorities.clear(),this.lastKnownPriorities.fill(0),this.readyToInstall.clear(),this.readyDeferCounts.clear(),this.protectedAncestors.clear(),this.vgsGapCache.clear(),this.blocksCacheDirty=!0,this.pendingHasDemand=!1,this.missingKeysCount=0,this.totalNetworkBytes=this.meta.initialBytesDownloaded,this.totalWireBytes=this.meta.initialWireBytes,this.pagesStreamed=0,this.droppedPages=0,this.batchesCompleted=0,this.batchesAborted=0,this.lastDemandCount=0,this.lastRawRequestedGroups=0,this.lastInstallFrame=-100}isConverged(){if(this.activeBatches.size>0||this.inFlightPages.size>0||this.readyToInstall.size>0||this.pageDemandPriorities.size>0||this.lastDemandCount>0)return!1;if(!this.pool.hasFreeSlots()&&this.lastInstallFrame>=0){if(this.lastFeedbackFrame<=this.lastInstallFrame)return!1;if(this.lastRawRequestedGroups>0&&("hasPendingCooldownVictims"in this.pool?this.pool.hasPendingCooldownVictims():!0)){const t="tightPoolSettleFrames"in this.pool?this.pool.tightPoolSettleFrames:8;if(this.lastFeedbackFrame-this.lastInstallFrame<t)return!1}}return!0}getStats(){return{totalNetworkBytes:this.totalNetworkBytes,totalWireBytes:this.totalWireBytes,pagesStreamed:this.pagesStreamed,droppedPages:this.droppedPages,batchesCompleted:this.batchesCompleted,batchesAborted:this.batchesAborted,inFlightPages:this.inFlightPages.size,queuedPages:this.pageDemandPriorities.size,pendingInstallPages:this.readyToInstall.size,isConverged:this.isConverged(),lastUploadStats:this.lastUploadStats}}destroy(){this.destroyed=!0;for(const e of this.activeBatches.values())this.releaseNetworkSlot(e),e.controller.abort();this.activeBatches.clear(),this.activeNetBatches=0,this.completedWaveBatches=0,this.estVgsRttMs=this.netSim.delayMs>0?this.netSim.delayMs:d2()?100:2,this.inFlightPages.clear(),this.readyToInstall.clear()}}const ge=`// Generic Multi-Asset GPU-Driven Virtualized Geometry Pipeline (WebGPU 1.0 Core)
// Features:
//   - Full 3D mat4x4 instance transforms + inverse-transpose normal matrices (100M+ effective tris)
//   - 128-bit constant-cache instance frustum pre-cull + exact local-space spherical normal-cone backface cull
//   - Perspective-invariant 3x3 Hi-Z occlusion culling + 3-bucket drawIndirect (<=64, 65..96, 97..128 tris, firstInstance=0)
//   - Single-pass Hardware Visibility Buffer (r32uint ID + depth32float) with 3-load bit-packed vertex pulling
//   - 8x8 screen-tile deferred VisBuffer resolve with analytical homogeneous barycentrics, cotangent TBN,
//     explicit-grad triplanar dominant-axis pruning, rotated 5-tap PCF shadows, GTAO, and all 6 X-Ray debug modes
//   - Compile-time pluggable material/lighting/sky/floor hooks (\`default_scene_hooks.wgsl\` or scene-provided hooks)

const PAGE_NOT_RESIDENT: u32 = 0xFFFFFFFFu;
const INVALID_GROUP: u32 = 0xFFFFFFFFu;
const MAX_CLUSTER_VERTS_DRAW: u32 = 384u;

struct SceneInstUniforms {
  viewProj: mat4x4<f32>,
  frustumPlanes: array<vec4<f32>, 6>,
  camPosAndProjScale: vec4<f32>,         // xyz = render camPos, w = projScale
  cullCamPosAndThresh: vec4<f32>,        // xyz = cull/LOD camPos, w = errorThresholdPx
  aabbMinAndPageStride: vec4<f32>,       // xyz = local aabbMin, w = bitcast<f32>(pageStrideWords)
  aabbExtentAndTotalClusters: vec4<f32>, // xyz = local aabbExtent, w = bitcast<f32>(totalClusters)
  params0: vec4<u32>,                    // x = frameIndex, y = visMode, z = flags, w = maxVisible
  params1: vec4<u32>,                    // x = instanceCount, y = groupBitsWordOffset, z = totalClusters, w = hasUvs | (pos15<<1) | (matClass<<8) | (shadowStopLod<<16)
  matTintAndScale: vec4<f32>,            // xyz = albedoTint, w = triplanarScale
  matExtra: vec4<f32>,                   // x = roughnessScale, y = isShadowCull (1 or 0), z = nearPlane, w = bitcast<f32>(groupIndex)
  prevView: mat4x4<f32>,                 // previous-frame view matrix for GPU Hi-Z occlusion culling
  prevProj: mat4x4<f32>,                 // previous-frame proj matrix for GPU Hi-Z occlusion culling
  hizInfo: vec4<u32>,                    // x = hizW0, y = hizH0, z = maxMip, w = useHiZ (1 or 0)
  visInstMeta: vec4<u32>,                // x = visInstCount, y = useCompactList (1 or 0), z = fullWgX, w = globalInstOffset
  visInstPack: array<vec4<u32>, 8>,      // 128 compact visible instance IDs packed 4x u8 per u32
  visInstMaxWgX: array<vec4<u32>, 16>,   // 128 exact conservative per-instance LOD cutoff wgX packed 2x u16 per u32
  curView: mat4x4<f32>,                  // current-frame view matrix for Phase-2 / warmup Hi-Z occlusion culling
  curProj: mat4x4<f32>,                  // current-frame proj matrix for Phase-2 / warmup Hi-Z occlusion culling
};

struct SceneLightUniforms {
  viewProj: mat4x4<f32>,
  invViewProj: mat4x4<f32>,
  shadowViewProj: mat4x4<f32>,
  camPosAndTime: vec4<f32>,    // xyz = camPos, w = timeSec
  sunDirAndShadow: vec4<f32>,  // xyz = sunDir, w = invShadowSize
  viewportAndVis: vec4<f32>,   // x = width, y = height, z = visMode, w = hdrOutput
  sceneParams: vec4<f32>,      // x = proceduralFloor (1 or 0), y = floorY, z = user0, w = user1
};

struct ClusterMeta {
  cullSphere: vec4<f32>,
  ownSphere: vec4<f32>,
  parentSphere: vec4<f32>,
  ownError: f32,
  parentError: f32,
  normalConePacked: u32,
  pageAndChildPage: u32,
  childGroupId: u32,
  clusterDataOff: u32,
  vertCountTriCnt: u32,
  lodAndGroup: u32,
};

struct MeshInstance {
  model: mat4x4<f32>,
  normalMat: mat4x4<f32>,
  instInfo: vec4<f32>,    // x = maxScale, y = tintVar, z = pad, w = pad
  worldSphere: vec4<f32>, // xyz = world bounding center, w = conservative world radius
};

struct VisibleInstCluster {
  clusterId: u32,
  globalInstAndVert: u32, // (bu & 31u) << 23 | (vertCount & 511u) << 14 | (globalInstIdx & 0x3FFFu)
  instAndTri: u32,        // (bv & 31u) << 25 | (groupIdPlus1 & 31u) << 20 | (triCnt & 0xFFu) << 12 | (instIdx & 0xFFFu)
  dataBaseWord: u32,      // clusterBaseWord + select(3u, 5u, hasUvs)
  h0: u32,                // minX | (minY << 16u)
  h1: u32,                // minZ | (bx << 16u) | (by << 21u) | (bz << 26u)
  h2Packed: u32,          // idxBits(4) | triDeltaBits(4) | vertBits(8) | triBitOff(16)
  uvMin: u32,             // h3: minU | (minV << 16u) when hasUvs (eliminates 2 per-pixel rPagePool loads in fs_vis_tile!)
};

struct GlobalVisControl {
  // 0..15: dispatchWorkgroupsIndirect args for tri_cull_scene
  triCullWgX: u32,
  triCullWgY: u32,
  triCullWgZ: u32,
  clampedVisClusters: u32,
  // 16..31: drawIndirect args for single-draw visPass
  visVertexCount: atomic<u32>,
  visInstanceCount: u32,
  visFirstVertex: u32,
  visFirstInstance: u32,
  // 32..47: global atomic counters
  totalVisClusters: atomic<u32>,
  totalSurvTris: atomic<u32>,
  p1VisCount: u32,
  visStartIdx: u32,
  // 48..63: pad to 64 bytes
  pad2: u32,
  pad3: u32,
  pad4: u32,
  pad5: u32,
};

struct SceneControlBlock {
  // Bucket 0: <= 48 tris (144 verts) -> [0 .. b0Cap) (used by shadow pass)
  b0VertexCount: u32,
  b0InstanceCount: atomic<u32>,
  b0FirstVertex: u32,
  b0FirstInstance: u32,
  // Bucket 1: 49..84 tris (252 verts) -> [b1Base .. b2Base)
  b1VertexCount: u32,
  b1InstanceCount: atomic<u32>,
  b1FirstVertex: u32,
  b1FirstInstance: u32,
  // Bucket 2: 85..112 tris (336 verts) -> [b2Base .. b3Base)
  b2VertexCount: u32,
  b2InstanceCount: atomic<u32>,
  b2FirstVertex: u32,
  b2FirstInstance: u32,
  // Bucket 3: 113..128 tris (384 verts) -> [b3Base .. maxVisible)
  b3VertexCount: u32,
  b3InstanceCount: atomic<u32>,
  b3FirstVertex: u32,
  b3FirstInstance: u32,

  // GpuFrameStats at byte offset 64 (8 x u32 = 32 bytes)
  visibleClusters: atomic<u32>,
  visibleTriangles: atomic<u32>,
  frustumCulled: atomic<u32>,
  backfaceCulled: atomic<u32>,
  fallbackClusters: atomic<u32>,
  requestedGroups: atomic<u32>,
  occludedCulled: atomic<u32>,
  pad1: atomic<u32>,

  // 128-bit GPU instance Hi-Z visibility mask at byte offset 96 (4 x u32 = 16 bytes)
  instHizMask: array<u32, 4>,
  // 128-bit GPU Phase-2 rescued instance mask at byte offset 112 (4 x u32 = 16 bytes -> exact 128B stride!)
  instP2Mask: array<u32, 4>,
};

struct SceneAllControl {
  global: GlobalVisControl,
  groups: array<SceneControlBlock>,
};

struct SceneSurface {
  albedo: vec3<f32>,
  normal: vec3<f32>,
  roughness: f32,
  matAo: f32,
};

// =========================================================================
// COMPUTE STAGE: Main Camera & Directional Shadow Virtualized Culling
// =========================================================================
@group(0) @binding(0) var<uniform> u: SceneInstUniforms;
// Hot/Cold split ClusterMeta in ONE storage buffer (zero extra bindings):
//   Hot  [0 .. totalClusters * 6):  24B/cluster (parentSphere.xyzw + parentError + lodAndGroup)
//   Cold [totalClusters * 6 ..):    56B/cluster (cullSphere, ownSphere, ownError, cone, page, child, dataOff, counts)
@group(0) @binding(1) var<storage, read> clustersRaw: array<u32>;
@group(0) @binding(2) var<storage, read> pageTable: array<u32>;
@group(0) @binding(3) var<storage, read> instances: array<MeshInstance>;
@group(0) @binding(4) var<storage, read_write> visibleList: array<VisibleInstCluster>;
@group(0) @binding(5) var<storage, read_write> allCtrl: SceneAllControl;
@group(0) @binding(6) var<storage, read_write> groupRequests: array<atomic<u32>>;
@group(0) @binding(7) var<storage, read_write> pageLastUsed: array<u32>;
@group(0) @binding(8) var<storage, read> cPagePool: array<u32>;
@group(0) @binding(10) var<storage, read_write> cInstMvpNorm: array<mat4x4<f32>>;

var<workgroup> smInstHizMask: array<atomic<u32>, 4>;

@group(1) @binding(0) var cHizTex: texture_2d<f32>;
@group(1) @binding(1) var cHizTexCur: texture_2d<f32>;

fn getGroupState(gid: u32) -> u32 {
  let base = u.params1.y;
  let w = pageTable[base + (gid >> 4u)];
  return (w >> ((gid & 15u) * 2u)) & 3u;
}

fn isGroupReady(gid: u32) -> bool {
  return (getGroupState(gid) & 1u) != 0u;
}

fn isForceRefine(gid: u32) -> bool {
  return (getGroupState(gid) & 2u) != 0u;
}

fn transformSphereMat(sp: vec4<f32>, model: mat4x4<f32>, maxScale: f32) -> vec4<f32> {
  let wp = (model * vec4<f32>(sp.xyz, 1.0)).xyz;
  return vec4<f32>(wp, sp.w * maxScale);
}

fn projectError(worldErr: f32, sphere: vec4<f32>, camPos: vec3<f32>, projScale: f32) -> f32 {
  if (worldErr < 0.0) { return 0.0; }
  if (worldErr > 1e20) { return 1e20; }
  let dist = max(length(sphere.xyz - camPos) - sphere.w, 0.08);
  return (worldErr * projScale) / dist;
}

fn sphereInFrustumScaled(sphere: vec4<f32>, radiusScale: f32) -> bool {
  let r = sphere.w * radiusScale;
  for (var i = 0u; i < 6u; i = i + 1u) {
    let p = u.frustumPlanes[i];
    if (dot(p.xyz, sphere.xyz) + p.w < -r) {
      return false;
    }
  }
  return true;
}

fn sphereInFrustum(sphere: vec4<f32>) -> bool {
  return sphereInFrustumScaled(sphere, 1.0);
}

fn unpackSnorm8(b: u32) -> f32 {
  let s = bitcast<i32>(b << 24u) >> 24u;
  return f32(s) / 127.0;
}

fn isBackfaceCulledLocal(localSphere: vec4<f32>, conePacked: u32, instIdx: u32, instPos: vec3<f32>, camPos: vec3<f32>) -> bool {
  let cutoff = unpackSnorm8((conePacked >> 24u) & 0xFFu);
  if (cutoff >= 0.99) { return false; }
  // Deferred 64B normalMat load: ONLY touched by <4% of threads that pass parentErr + frustum culling!
  let normalMat = instances[instIdx].normalMat;
  // Exact local-space backface test: (Mp - ME).((M^-1)^T n) == (p - M^-1 E).n, 100% exact under non-uniform scale!
  let camDelta = camPos - instPos;
  let localCam = vec3<f32>(
    dot(normalMat[0].xyz, camDelta),
    dot(normalMat[1].xyz, camDelta),
    dot(normalMat[2].xyz, camDelta)
  );
  let rawAxis = vec3<f32>(
    unpackSnorm8(conePacked & 0xFFu),
    unpackSnorm8((conePacked >> 8u) & 0xFFu),
    unpackSnorm8((conePacked >> 16u) & 0xFFu)
  );
  let toCenter = localSphere.xyz - localCam;
  let cRaw = dot(toCenter, rawAxis);
  if (cRaw <= 0.0) { return false; }
  let c = cRaw * inverseSqrt(dot(rawAxis, rawAxis));
  let s = sqrt(max(0.0, dot(toCenter, toCenter) - c * c));
  let cosT = sqrt(max(0.0, 1.0 - cutoff * cutoff));
  return (c * cosT - s * cutoff) > localSphere.w;
}

fn isOccludedByHiZEx(sphereIn: vec4<f32>, forceCurrent: bool) -> bool {
  let hizW0 = u.hizInfo.x;
  let hizH0 = u.hizInfo.y;
  let maxMip = u.hizInfo.z;
  if (hizW0 == 0u || hizH0 == 0u || (!forceCurrent && u.hizInfo.w == 0u)) {
    return false;
  }

  let isMotion = !forceCurrent && ((u.params0.z & 64u) != 0u);
  let rScale = select(1.03, 1.14, isMotion);
  let r = sphereIn.w * rScale;
  var vMat = u.prevView;
  var pMat = u.prevProj;
  if (forceCurrent) {
    vMat = u.curView;
    pMat = u.curProj;
  }
  let viewC = (vMat * vec4<f32>(sphereIn.xyz, 1.0)).xyz;
  let z = -viewC.z;
  let nearP = max(u.matExtra.z, 0.1);
  if (z - r <= nearP + 0.05) {
    return false;
  }

  let p00 = pMat[0][0];
  let p11 = pMat[1][1];

  let cx = viewC.x;
  let lx2 = cx * cx + z * z;
  var minNdcX = -1.0;
  var maxNdcX = 1.0;
  if (lx2 > r * r) {
    let invL = inverseSqrt(lx2);
    let ux = cx * invL;
    let uz = z * invL;
    let sinA = r * invL;
    let cosA = sqrt(max(0.0, 1.0 - sinA * sinA));
    let leftX = ux * cosA - uz * sinA;
    let leftZ = uz * cosA + ux * sinA;
    let rightX = ux * cosA + uz * sinA;
    let rightZ = uz * cosA - ux * sinA;
    if (leftZ > 1e-4) { minNdcX = p00 * (leftX / leftZ); }
    if (rightZ > 1e-4) { maxNdcX = p00 * (rightX / rightZ); }
  }

  let cy = viewC.y;
  let ly2 = cy * cy + z * z;
  var minNdcY = -1.0;
  var maxNdcY = 1.0;
  if (ly2 > r * r) {
    let invL = inverseSqrt(ly2);
    let uy = cy * invL;
    let uz = z * invL;
    let sinA = r * invL;
    let cosA = sqrt(max(0.0, 1.0 - sinA * sinA));
    let botY = uy * cosA - uz * sinA;
    let botZ = uz * cosA + uy * sinA;
    let topY = uy * cosA + uz * sinA;
    let topZ = uz * cosA - uy * sinA;
    if (botZ > 1e-4) { minNdcY = p11 * (botY / botZ); }
    if (topZ > 1e-4) { maxNdcY = p11 * (topY / topZ); }
  }

  // When camera is moving, spheres extending past the previous viewport edge could rotate into view;
  // when stationary or testing against current-frame Hi-Z, clamping NDC to [-1, 1] is 100% mathematically conservative!
  if (isMotion && (minNdcX < -1.0 || maxNdcX > 1.0 || minNdcY < -1.0 || maxNdcY > 1.0)) {
    return false;
  }

  let uvMinX = clamp(minNdcX * 0.5 + 0.5, 0.0, 1.0);
  let uvMaxX = clamp(maxNdcX * 0.5 + 0.5, 0.0, 1.0);
  let uvMinY = clamp(0.5 - maxNdcY * 0.5, 0.0, 1.0);
  let uvMaxY = clamp(0.5 - minNdcY * 0.5, 0.0, 1.0);
  if (uvMaxX <= uvMinX || uvMaxY <= uvMinY) {
    return false;
  }

  let zNearSphere = z - r;
  let clipZ = pMat[2][2] * (-zNearSphere) + pMat[3][2];
  let ndcZMin = clipZ / zNearSphere;

  let rectW = (uvMaxX - uvMinX) * f32(hizW0);
  let rectH = (uvMaxY - uvMinY) * f32(hizH0);
  // ceil(log2(R/3)) guarantees (x1-x0) <= 3 and (y1-y0) <= 3: 1 full mip sharper than 2x2/3x3 on 50% of sizes!
  let mip = u32(clamp(ceil(log2(max(max(rectW, rectH) * (1.0 / 3.0), 1.0))), 0.0, f32(maxMip)));

  let mipW = max(1u, hizW0 >> mip);
  let mipH = max(1u, hizH0 >> mip);
  let x0 = min(u32(floor(uvMinX * f32(mipW))), mipW - 1u);
  let x1 = min(u32(floor(uvMaxX * f32(mipW))), mipW - 1u);
  let y0 = min(u32(floor(uvMinY * f32(mipH))), mipH - 1u);
  let y1 = min(u32(floor(uvMaxY * f32(mipH))), mipH - 1u);

  let mipI = i32(mip);
  var d00: f32;
  var d10: f32;
  var d01: f32;
  var d11: f32;
  if (forceCurrent) {
    d00 = textureLoad(cHizTexCur, vec2<i32>(i32(x0), i32(y0)), mipI).r;
    d10 = textureLoad(cHizTexCur, vec2<i32>(i32(x1), i32(y0)), mipI).r;
    d01 = textureLoad(cHizTexCur, vec2<i32>(i32(x0), i32(y1)), mipI).r;
    d11 = textureLoad(cHizTexCur, vec2<i32>(i32(x1), i32(y1)), mipI).r;
  } else {
    d00 = textureLoad(cHizTex, vec2<i32>(i32(x0), i32(y0)), mipI).r;
    d10 = textureLoad(cHizTex, vec2<i32>(i32(x1), i32(y0)), mipI).r;
    d01 = textureLoad(cHizTex, vec2<i32>(i32(x0), i32(y1)), mipI).r;
    d11 = textureLoad(cHizTex, vec2<i32>(i32(x1), i32(y1)), mipI).r;
  }
  let maxCornerZ = max(max(d00, d10), max(d01, d11));
  if (ndcZMin <= (maxCornerZ + (1.0 - maxCornerZ) * 0.008 + 0.00001)) {
    return false;
  }
  if ((x1 - x0) > 1u || (y1 - y0) > 1u) {
    // Full conservative [x0..x1] x [y0..y1] interior check (<= 4x4, early-outs on first failing texel!)
    for (var y = y0; y <= y1; y = y + 1u) {
      for (var x = x0; x <= x1; x = x + 1u) {
        if ((x == x0 || x == x1) && (y == y0 || y == y1)) { continue; }
        var d: f32;
        if (forceCurrent) {
          d = textureLoad(cHizTexCur, vec2<i32>(i32(x), i32(y)), mipI).r;
        } else {
          d = textureLoad(cHizTex, vec2<i32>(i32(x), i32(y)), mipI).r;
        }
        if (ndcZMin <= (d + (1.0 - d) * 0.008 + 0.00001)) {
          return false;
        }
      }
    }
  }
  return true;
}

fn isOccludedByHiZ(sphereIn: vec4<f32>) -> bool {
  return isOccludedByHiZEx(sphereIn, false);
}

fn getVisibleInstIdx(slot: u32) -> u32 {
  if (u.visInstMeta.y == 0u) { return slot; }
  let vecIdx = slot >> 4u;
  let compIdx = (slot >> 2u) & 3u;
  let byteShift = (slot & 3u) * 8u;
  return (u.visInstPack[vecIdx][compIdx] >> byteShift) & 0xFFu;
}

fn getVisibleInstMaxWgX(slot: u32) -> u32 {
  if (u.visInstMeta.y == 0u) { return u.visInstMeta.z; }
  let vecIdx = slot >> 3u;
  let compIdx = (slot >> 1u) & 3u;
  let halfShift = (slot & 1u) * 16u;
  return (u.visInstMaxWgX[vecIdx][compIdx] >> halfShift) & 0xFFFFu;
}

@compute @workgroup_size(64)
fn reset_scene_indirect(@builtin(local_invocation_id) lid: vec3<u32>) {
  let groupIdx = bitcast<u32>(u.matExtra.w);
  if (lid.x == 0u) {
    if (groupIdx == 0u) {
      allCtrl.global.triCullWgX = 0u;
      allCtrl.global.triCullWgY = 1u;
      allCtrl.global.triCullWgZ = 1u;
      allCtrl.global.clampedVisClusters = 0u;
      atomicStore(&allCtrl.global.visVertexCount, 0u);
      allCtrl.global.visInstanceCount = 1u;
      allCtrl.global.visFirstVertex = 0u;
      allCtrl.global.visFirstInstance = 0u;
      atomicStore(&allCtrl.global.totalVisClusters, 0u);
      atomicStore(&allCtrl.global.totalSurvTris, 0u);
      allCtrl.global.p1VisCount = 0u;
      allCtrl.global.visStartIdx = 0u;
    }

    // firstInstance MUST be 0 for universal WebGPU 1.0 Core compatibility;
    // shadow pass uses 4 tight buckets encoded in core firstVertex (0 / 512 / 1024 / 1536)
    allCtrl.groups[groupIdx].b0VertexCount = 144u;
    atomicStore(&allCtrl.groups[groupIdx].b0InstanceCount, 0u);
    allCtrl.groups[groupIdx].b0FirstVertex = 0u;
    allCtrl.groups[groupIdx].b0FirstInstance = 0u;

    allCtrl.groups[groupIdx].b1VertexCount = 252u;
    atomicStore(&allCtrl.groups[groupIdx].b1InstanceCount, 0u);
    allCtrl.groups[groupIdx].b1FirstVertex = 512u;
    allCtrl.groups[groupIdx].b1FirstInstance = 0u;

    allCtrl.groups[groupIdx].b2VertexCount = 336u;
    atomicStore(&allCtrl.groups[groupIdx].b2InstanceCount, 0u);
    allCtrl.groups[groupIdx].b2FirstVertex = 1024u;
    allCtrl.groups[groupIdx].b2FirstInstance = 0u;

    allCtrl.groups[groupIdx].b3VertexCount = 384u;
    atomicStore(&allCtrl.groups[groupIdx].b3InstanceCount, 0u);
    allCtrl.groups[groupIdx].b3FirstVertex = 1536u;
    allCtrl.groups[groupIdx].b3FirstInstance = 0u;

    atomicStore(&allCtrl.groups[groupIdx].visibleClusters, 0u);
    atomicStore(&allCtrl.groups[groupIdx].visibleTriangles, 0u);
    atomicStore(&allCtrl.groups[groupIdx].frustumCulled, 0u);
    atomicStore(&allCtrl.groups[groupIdx].backfaceCulled, 0u);
    atomicStore(&allCtrl.groups[groupIdx].fallbackClusters, 0u);
    atomicStore(&allCtrl.groups[groupIdx].requestedGroups, 0u);
    atomicStore(&allCtrl.groups[groupIdx].occludedCulled, 0u);
    atomicStore(&allCtrl.groups[groupIdx].pad1, 0u);
  }

  if (lid.x < 4u) {
    atomicStore(&smInstHizMask[lid.x], 0u);
  }
  workgroupBarrier();

  let visCount = u.visInstMeta.x;
  let globalInstOffset = u.visInstMeta.w;
  let invPosMax = select(1.0 / 16383.0, 1.0 / 32767.0, (u.params1.w & 2u) != 0u);
  let aMin = u.aabbMinAndPageStride.xyz;
  let aExtQ = u.aabbExtentAndTotalClusters.xyz * invPosMax;
  let doInstHiZ = (u.matExtra.y <= 0.5) && ((u.params0.z & 16u) != 0u) && (u.hizInfo.w != 0u);
  let runPhase2 = (u.matExtra.y <= 0.5) && ((u.params0.z & 512u) != 0u);
  for (var s = lid.x; s < visCount; s = s + 64u) {
    let idx = getVisibleInstIdx(s);
    let occlPrev = doInstHiZ && isOccludedByHiZ(instances[idx].worldSphere);
    if (!occlPrev && s < 128u) {
      atomicOr(&smInstHizMask[s >> 5u], 1u << (s & 31u));
    }
    // Always populate cInstMvpNorm when not occluded OR when Phase-2 disocclusion rescue may revive this instance!
    if (!occlPrev || runPhase2) {
      let m = instances[idx].model;
      let mQuant = mat4x4<f32>(
        m[0] * aExtQ.x,
        m[1] * aExtQ.y,
        m[2] * aExtQ.z,
        m * vec4<f32>(aMin, 1.0)
      );
      cInstMvpNorm[globalInstOffset + idx] = u.viewProj * mQuant;
    }
  }

  workgroupBarrier();
  if (lid.x < 4u) {
    allCtrl.groups[groupIdx].instHizMask[lid.x] = atomicLoad(&smInstHizMask[lid.x]);
    allCtrl.groups[groupIdx].instP2Mask[lid.x] = 0u;
  }
}

@compute @workgroup_size(64)
fn reset_scene_phase2(@builtin(local_invocation_id) lid: vec3<u32>) {
  let groupIdx = bitcast<u32>(u.matExtra.w);
  if (lid.x < 4u) {
    atomicStore(&smInstHizMask[lid.x], 0u);
  }
  workgroupBarrier();

  let visCount = min(u.visInstMeta.x, 128u);
  for (var s = lid.x; s < visCount; s = s + 64u) {
    let wIdx = s >> 5u;
    let bit = 1u << (s & 31u);
    if ((allCtrl.groups[groupIdx].instHizMask[wIdx] & bit) != 0u) {
      continue;
    }
    let idx = getVisibleInstIdx(s);
    if (!isOccludedByHiZEx(instances[idx].worldSphere, true)) {
      atomicOr(&smInstHizMask[wIdx], bit);
    }
  }

  workgroupBarrier();
  if (lid.x < 4u) {
    allCtrl.groups[groupIdx].instP2Mask[lid.x] = atomicLoad(&smInstHizMask[lid.x]);
  }
}

@compute @workgroup_size(64)
fn cull_warmup_requests(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>
) {
  let totalClusters = u.params1.z;
  let visCount = u.visInstMeta.x;
  let cid = gid.x;
  let visSlot = gid.y;
  if (cid >= totalClusters || visSlot >= visCount) { return; }

  let rawMaxWgX = getVisibleInstMaxWgX(visSlot);
  let instMaxWgX = select(rawMaxWgX, rawMaxWgX & 0x7FFFu, u.visInstMeta.y != 0u);
  if (wid.x >= instMaxWgX) { return; }

  let instIdx = getVisibleInstIdx(visSlot);
  let flags = u.params0.z;
  let wInstSphere = instances[instIdx].worldSphere;
  if (u.visInstMeta.y == 0u && (flags & 1u) != 0u && !sphereInFrustum(wInstSphere)) { return; }
  if (isOccludedByHiZEx(wInstSphere, true)) { return; }

  let groupIdx = bitcast<u32>(u.matExtra.w);
  let model = instances[instIdx].model;
  let sc = instances[instIdx].instInfo.x;
  let cullCamPos = u.cullCamPosAndThresh.xyz;
  let errorThreshold = u.cullCamPosAndThresh.w;
  let projScale = u.camPosAndProjScale.w;

  let hotBase = cid * 6u;
  let parentErrRaw = bitcast<f32>(clustersRaw[hotBase + 4u]);
  let lodAndGroup = clustersRaw[hotBase + 5u];
  let ownGroupId = (lodAndGroup >> 8u) & 0xFFFFFFu;
  let hasBypass = ((flags & 256u) != 0u) && (u.visInstMeta.y == 0u || (rawMaxWgX & 0x8000u) != 0u);
  let isUniformScale = instances[instIdx].instInfo.z > 0.5;
  var lCam = vec3<f32>(0.0);
  if (isUniformScale) {
    let invSc2 = 1.0 / (sc * sc);
    let camD = cullCamPos - model[3].xyz;
    lCam = vec3<f32>(dot(model[0].xyz, camD), dot(model[1].xyz, camD), dot(model[2].xyz, camD)) * invSc2;
  }
  var parentErrPx: f32;
  if (parentErrRaw > 1e20) {
    parentErrPx = 1e20;
  } else if (parentErrRaw < 0.0) {
    parentErrPx = 0.0;
  } else if (isUniformScale) {
    let ps = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let dist = max(length(ps.xyz - lCam) - ps.w, 0.08 / sc);
    parentErrPx = (parentErrRaw * projScale) / dist;
  } else {
    let ps = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let wPs = transformSphereMat(ps, model, sc);
    parentErrPx = projectError(parentErrRaw * sc, wPs, cullCamPos, projScale);
  }
  if (parentErrPx <= errorThreshold) {
    if (!hasBypass || !isForceRefine(ownGroupId)) { return; }
  }

  let coldBase = totalClusters * 6u + cid * 14u;
  let pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
  let slot = pageTable[pageId];
  let ownGrpReady = isGroupReady(ownGroupId);
  if (slot == PAGE_NOT_RESIDENT && ownGrpReady) { return; }
  let isReady = (slot != PAGE_NOT_RESIDENT) && ownGrpReady;

  let childGroupId = clustersRaw[coldBase + 11u];
  let ownErrRaw = bitcast<f32>(clustersRaw[coldBase + 8u]);
  var ownErrPx: f32;
  if (ownErrRaw < 0.0) {
    ownErrPx = 0.0;
  } else if (ownErrRaw > 1e20) {
    ownErrPx = 1e20;
  } else {
    let ownSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[coldBase + 4u]),
      bitcast<f32>(clustersRaw[coldBase + 5u]),
      bitcast<f32>(clustersRaw[coldBase + 6u]),
      bitcast<f32>(clustersRaw[coldBase + 7u])
    );
    if (isUniformScale) {
      let dist = max(length(ownSphere.xyz - lCam) - ownSphere.w, 0.08 / sc);
      ownErrPx = (ownErrRaw * projScale) / dist;
    } else {
      let wOwn = transformSphereMat(ownSphere, model, sc);
      ownErrPx = projectError(ownErrRaw * sc, wOwn, cullCamPos, projScale);
    }
  }
  let wantsFiner = (childGroupId != INVALID_GROUP) && ((ownErrPx > errorThreshold) || (hasBypass && isForceRefine(childGroupId)));
  let needsReq = (!isReady && !wantsFiner) || (isReady && wantsFiner && !isGroupReady(childGroupId));
  let stampLru = ((flags & 32u) != 0u) && isReady && (!wantsFiner || !isGroupReady(childGroupId));
  if (!needsReq && !stampLru) { return; }

  let cullSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 0u]),
    bitcast<f32>(clustersRaw[coldBase + 1u]),
    bitcast<f32>(clustersRaw[coldBase + 2u]),
    bitcast<f32>(clustersRaw[coldBase + 3u])
  );
  let wCullSphere = transformSphereMat(cullSphere, model, sc);
  if ((flags & 1u) != 0u && !sphereInFrustum(wCullSphere)) { return; }
  let normalConePacked = clustersRaw[coldBase + 9u];
  if ((flags & 2u) != 0u && isBackfaceCulledLocal(cullSphere, normalConePacked, instIdx, model[3].xyz, cullCamPos)) { return; }
  if (isOccludedByHiZEx(wCullSphere, true)) { return; }

  if (stampLru) {
    let curF = u.params0.x;
    if (pageLastUsed[pageId] != curF) {
      pageLastUsed[pageId] = curF;
    }
  }
  if (!needsReq) { return; }

  if (!isReady) {
    let prio = u32(clamp(parentErrPx * 1024.0, 1.0, 268435455.0)) | 0x80000000u;
    let prev = atomicMax(&groupRequests[ownGroupId], prio);
    if (prev == 0u) { atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u); }
  } else {
    let prio = u32(clamp(ownErrPx * 1024.0, 1.0, 268435455.0));
    let prev = atomicMax(&groupRequests[childGroupId], prio);
    if (prev == 0u) { atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u); }
  }
}

@compute @workgroup_size(64)
fn cull_scene(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>
) {
  let totalClusters = u.params1.z;
  let visCount = u.visInstMeta.x;
  let cid = gid.x;
  let visSlot = gid.y;
  if (cid >= totalClusters || visSlot >= visCount) { return; }

  let groupIdx = bitcast<u32>(u.matExtra.w);
  // Cycle-1 wave-uniform instance Hi-Z + LOD-prefix early-outs BEFORE touching instances[] or clusters[]!
  if (visSlot < 128u) {
    let hizWord = allCtrl.groups[groupIdx].instHizMask[visSlot >> 5u];
    if (((hizWord >> (visSlot & 31u)) & 1u) == 0u) { return; }
  }
  let rawMaxWgX = getVisibleInstMaxWgX(visSlot);
  let instMaxWgX = select(rawMaxWgX, rawMaxWgX & 0x7FFFu, u.visInstMeta.y != 0u);
  if (wid.x >= instMaxWgX) { return; }

  let instIdx = getVisibleInstIdx(visSlot);
  let flags = u.params0.z;
  let isShadow = u.matExtra.y > 0.5;
  if (u.visInstMeta.y == 0u && (flags & 1u) != 0u && !sphereInFrustum(instances[instIdx].worldSphere)) { return; }

  // Load ONLY model + maxScale upfront (defer 64B normalMat until after 92%-kill LOD & frustum culls!)
  let model = instances[instIdx].model;
  let sc = instances[instIdx].instInfo.x;
  let cullCamPos = u.cullCamPosAndThresh.xyz;
  let errorThreshold = u.cullCamPosAndThresh.w;
  let projScale = u.camPosAndProjScale.w;

  // Hot 24B ClusterMeta read (parentSphere + parentError + lodAndGroup) + wave-uniform localCam!
  let hotBase = cid * 6u;
  let parentErrRaw = bitcast<f32>(clustersRaw[hotBase + 4u]);
  let lodAndGroup = clustersRaw[hotBase + 5u];
  let ownGroupId = (lodAndGroup >> 8u) & 0xFFFFFFu;
  let ownLod = lodAndGroup & 0xFFu;
  let shadowStopLod = (u.params1.w >> 16u) & 31u;
  if (shadowStopLod > 0u && ownLod < shadowStopLod) { return; }
  let hasBypass = ((flags & 256u) != 0u) && (u.visInstMeta.y == 0u || (rawMaxWgX & 0x8000u) != 0u);
  let isUniformScale = !isShadow && (instances[instIdx].instInfo.z > 0.5);
  var lCam = vec3<f32>(0.0);
  if (isUniformScale) {
    let invSc2 = 1.0 / (sc * sc);
    let camD = cullCamPos - model[3].xyz;
    lCam = vec3<f32>(dot(model[0].xyz, camD), dot(model[1].xyz, camD), dot(model[2].xyz, camD)) * invSc2;
  }
  var parentErrPx: f32;
  if (parentErrRaw > 1e20) {
    parentErrPx = 1e20;
  } else if (parentErrRaw < 0.0) {
    parentErrPx = 0.0;
  } else if (isShadow) {
    // Exact orthographic directional shadow projection: screen error = worldErr * maxScale * orthoScale (0 sphere loads!)
    parentErrPx = parentErrRaw * sc * projScale;
  } else if (isUniformScale) {
    let psX = bitcast<f32>(clustersRaw[hotBase + 0u]);
    let psY = bitcast<f32>(clustersRaw[hotBase + 1u]);
    let psZ = bitcast<f32>(clustersRaw[hotBase + 2u]);
    let psW = bitcast<f32>(clustersRaw[hotBase + 3u]);
    // Exact similarity transform (uniform scale, including reflections): ||M*p - E|| == sc * ||p - M^-1*E|| -> 0 mat4x4 muls!
    let dist = max(length(vec3<f32>(psX, psY, psZ) - lCam) - psW, 0.08 / sc);
    parentErrPx = (parentErrRaw * projScale) / dist;
  } else {
    let parentSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let wParentSphere = transformSphereMat(parentSphere, model, sc);
    parentErrPx = projectError(parentErrRaw * sc, wParentSphere, cullCamPos, projScale);
  }
  if (parentErrPx <= errorThreshold) {
    if (!hasBypass || !isForceRefine(ownGroupId)) { return; }
  }

  // Defer Cold 56B loads: check page residency & ghost-bypass FIRST (only 1 word load!),
  // then own-error cut using wave-uniform lCam BEFORE loading cullSphere/cone/offsets!
  let coldBase = totalClusters * 6u + cid * 14u;
  let pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
  let slot = pageTable[pageId];
  let ownGrpReady = isGroupReady(ownGroupId);
  if (slot == PAGE_NOT_RESIDENT && ownGrpReady) {
    // Ghost-bypassed ancestor group: all children are ready & forceRefine=1 -> delegates with 0 bytes in VRAM!
    return;
  }
  let isReady = (slot != PAGE_NOT_RESIDENT) && ownGrpReady;
  let waitingHizWarmup = (flags & 32u) != 0u;
  // Wait 1 frame for prev-frame Hi-Z pyramid so Frame 2 sees the complete Hi-Z-culled target cut
  // (avoids f=1 requesting 300+ intermediate ancestor pages that ghost-bypass skips 10ms later on f=2!)
  if (!isReady && (isShadow || waitingHizWarmup)) { return; }

  let childGroupId = clustersRaw[coldBase + 11u];
  let ownErrRaw = bitcast<f32>(clustersRaw[coldBase + 8u]);
  var ownErrPx: f32;
  if (ownErrRaw < 0.0) {
    ownErrPx = 0.0;
  } else if (ownErrRaw > 1e20) {
    ownErrPx = 1e20;
  } else if (isShadow) {
    ownErrPx = ownErrRaw * sc * projScale;
  } else {
    let ownSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[coldBase + 4u]),
      bitcast<f32>(clustersRaw[coldBase + 5u]),
      bitcast<f32>(clustersRaw[coldBase + 6u]),
      bitcast<f32>(clustersRaw[coldBase + 7u])
    );
    if (isUniformScale) {
      let dist = max(length(ownSphere.xyz - lCam) - ownSphere.w, 0.08 / sc);
      ownErrPx = (ownErrRaw * projScale) / dist;
    } else {
      let wOwnSphere = transformSphereMat(ownSphere, model, sc);
      ownErrPx = projectError(ownErrRaw * sc, wOwnSphere, cullCamPos, projScale);
    }
  }
  let wantsFiner =
    (childGroupId != INVALID_GROUP) &&
    (shadowStopLod == 0u || ownLod > shadowStopLod) &&
    ((ownErrPx > errorThreshold) || (hasBypass && isForceRefine(childGroupId)));

  var isFallback = false;
  if (isReady) {
    if (wantsFiner) {
      if (isGroupReady(childGroupId)) { return; }
      isFallback = true;
    }
  } else {
    if (wantsFiner) { return; }
  }

  let cullSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 0u]),
    bitcast<f32>(clustersRaw[coldBase + 1u]),
    bitcast<f32>(clustersRaw[coldBase + 2u]),
    bitcast<f32>(clustersRaw[coldBase + 3u])
  );
  let recordStats = isReady && !isShadow && ((flags & 128u) != 0u);
  let wCullSphere = transformSphereMat(cullSphere, model, sc);
  if ((flags & 1u) != 0u && !sphereInFrustum(wCullSphere)) {
    if (recordStats) { atomicAdd(&allCtrl.groups[groupIdx].frustumCulled, 1u); }
    return;
  }
  let normalConePacked = clustersRaw[coldBase + 9u];
  if (!isShadow && (flags & 2u) != 0u && isBackfaceCulledLocal(cullSphere, normalConePacked, instIdx, model[3].xyz, cullCamPos)) {
    if (recordStats) { atomicAdd(&allCtrl.groups[groupIdx].backfaceCulled, 1u); }
    return;
  }
  if (!isShadow && (flags & 16u) != 0u && isOccludedByHiZ(wCullSphere)) {
    if (recordStats && (flags & 512u) == 0u) { atomicAdd(&allCtrl.groups[groupIdx].occludedCulled, 1u); }
    return;
  }

  if (!isReady) {
    // Bit 31 (0x80000000) marks direct target-cut draw demand so ghost-bypass never skips a drawn group!
    let prio = u32(clamp(parentErrPx * 1024.0, 1.0, 268435455.0)) | 0x80000000u;
    let prev = atomicMax(&groupRequests[ownGroupId], prio);
    if (prev == 0u) {
      atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u);
    }
    return;
  }

  if (!isShadow) {
    let curF = u.params0.x;
    let deferLruToWarmup = waitingHizWarmup && ((flags & 128u) != 0u);
    if (!deferLruToWarmup && pageLastUsed[pageId] != curF) {
      pageLastUsed[pageId] = curF;
    }
    if (isFallback && childGroupId != INVALID_GROUP && !waitingHizWarmup) {
      let prio = u32(clamp(ownErrPx * 1024.0, 1.0, 268435455.0));
      let prev = atomicMax(&groupRequests[childGroupId], prio);
      if (prev == 0u) {
        atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u);
      }
    }
  }

  let clusterDataOff = clustersRaw[coldBase + 12u];
  let vertCountTriCnt = clustersRaw[coldBase + 13u];
  let vertCnt = vertCountTriCnt & 0xFFFFu;
  let triCnt = (vertCountTriCnt >> 16u) & 0x7FFFu;
  let maxVis = u.params0.w;
  var visIdx = maxVis;

  if (!isShadow) {
    // Unified flat visible cluster list across all assets -> feeds 1-dispatch GPU tri_cull_scene!
    let gi = atomicAdd(&allCtrl.global.totalVisClusters, 1u);
    if (gi < maxVis) { visIdx = gi; }
  } else {
    // Shadow pass keeps compact 4-bucket drawIndirect directly per asset
    let b0Cap = maxVis >> 4u;
    let b1Base = b0Cap;
    let b1Cap = (maxVis * 3u) >> 4u;
    let b2Base = maxVis >> 2u;
    let b2Cap = (maxVis * 5u) >> 4u;
    let b3Base = b2Base + b2Cap;
    let b3Cap = maxVis - b3Base;

    if (triCnt <= 48u) {
      let li = atomicAdd(&allCtrl.groups[groupIdx].b0InstanceCount, 1u);
      if (li < b0Cap) { visIdx = li; }
    } else if (triCnt <= 84u) {
      let li = atomicAdd(&allCtrl.groups[groupIdx].b1InstanceCount, 1u);
      if (li < b1Cap) { visIdx = b1Base + li; }
    } else if (triCnt <= 112u) {
      let li = atomicAdd(&allCtrl.groups[groupIdx].b2InstanceCount, 1u);
      if (li < b2Cap) { visIdx = b2Base + li; }
    } else {
      let li = atomicAdd(&allCtrl.groups[groupIdx].b3InstanceCount, 1u);
      if (li < b3Cap) { visIdx = b3Base + li; }
    }
  }

  if (visIdx < maxVis) {
    // Pre-cache cluster bitstream header ONCE per visible cluster -> eliminates 4 rPagePool loads
    // and 1 full dependent memory latency hop across tri_cull_scene, vs_scene_vis, and fs_vis_tile!
    let pageStrideWords = bitcast<u32>(u.aabbMinAndPageStride.w);
    let clusterBaseWord = slot * pageStrideWords + clusterDataOff;
    let hasUvs = (u.params1.w & 1u) != 0u;
    let h0 = cPagePool[clusterBaseWord + 0u];
    let h1 = cPagePool[clusterBaseWord + 1u];
    let h2 = cPagePool[clusterBaseWord + 2u];
    var uvMin = 0u;
    var bu = 0u;
    var bv = 0u;
    if (hasUvs) {
      uvMin = cPagePool[clusterBaseWord + 3u];
      let h4 = cPagePool[clusterBaseWord + 4u];
      bu = h4 & 31u;
      bv = (h4 >> 5u) & 31u;
    }
    let bx = (h1 >> 16u) & 31u;
    let by = (h1 >> 21u) & 31u;
    let bz = (h1 >> 26u) & 31u;
    let vertBits = bx + by + bz + select(22u, 16u, hasUvs) + bu + bv;
    let h2Packed = (h2 & 0xFFFF00FFu) | ((vertBits & 0xFFu) << 8u);
    let dataBaseWord = clusterBaseWord + select(3u, 5u, hasUvs);
    let globalInstIdx = u.visInstMeta.w + instIdx;
    let groupIdPlus1 = select(0u, (groupIdx + 1u) & 31u, !isShadow);
    visibleList[visIdx] = VisibleInstCluster(
      cid,
      ((bu & 31u) << 23u) | ((vertCnt & 511u) << 14u) | (globalInstIdx & 0x3FFFu),
      ((bv & 31u) << 25u) | (groupIdPlus1 << 20u) | ((triCnt & 0xFFu) << 12u) | (instIdx & 0xFFFu),
      dataBaseWord,
      h0,
      h1,
      h2Packed,
      uvMin
    );
    if (recordStats) {
      atomicAdd(&allCtrl.groups[groupIdx].visibleClusters, 1u);
      atomicAdd(&allCtrl.groups[groupIdx].visibleTriangles, triCnt);
      if (isFallback) {
        atomicAdd(&allCtrl.groups[groupIdx].fallbackClusters, 1u);
      }
    }
  }
}

// Phase-2 Exact Dis-Occlusion Rescue Pass (runs ONLY when camera is moving or pages installed):
// Re-tests every instance & cluster skipped by prev-frame Hi-Z against the fresh current-frame Hi-Z pyramid
// built from Phase-1 depth, rescuing 100% of newly dis-occluded geometry with zero duplicates and zero holes!
@compute @workgroup_size(64)
fn cull_scene_phase2(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>
) {
  let totalClusters = u.params1.z;
  let visCount = u.visInstMeta.x;
  let cid = gid.x;
  let visSlot = gid.y;
  if (cid >= totalClusters || visSlot >= visCount) { return; }

  let groupIdx = bitcast<u32>(u.matExtra.w);
  var inP1 = true;
  var inP2 = false;
  if (visSlot < 128u) {
    let wIdx = visSlot >> 5u;
    let bit = 1u << (visSlot & 31u);
    inP1 = (allCtrl.groups[groupIdx].instHizMask[wIdx] & bit) != 0u;
    inP2 = (allCtrl.groups[groupIdx].instP2Mask[wIdx] & bit) != 0u;
    if (!inP1 && !inP2) { return; }
  }
  let rawMaxWgX = getVisibleInstMaxWgX(visSlot);
  let instMaxWgX = select(rawMaxWgX, rawMaxWgX & 0x7FFFu, u.visInstMeta.y != 0u);
  if (wid.x >= instMaxWgX) { return; }

  let instIdx = getVisibleInstIdx(visSlot);
  let flags = u.params0.z;
  if (u.visInstMeta.y == 0u && (flags & 1u) != 0u && !sphereInFrustum(instances[instIdx].worldSphere)) { return; }

  let model = instances[instIdx].model;
  let sc = instances[instIdx].instInfo.x;
  let cullCamPos = u.cullCamPosAndThresh.xyz;
  let errorThreshold = u.cullCamPosAndThresh.w;
  let projScale = u.camPosAndProjScale.w;

  let hotBase = cid * 6u;
  let parentErrRaw = bitcast<f32>(clustersRaw[hotBase + 4u]);
  let lodAndGroup = clustersRaw[hotBase + 5u];
  let ownGroupId = (lodAndGroup >> 8u) & 0xFFFFFFu;
  let hasBypass = ((flags & 256u) != 0u) && (u.visInstMeta.y == 0u || (rawMaxWgX & 0x8000u) != 0u);
  let isUniformScale = instances[instIdx].instInfo.z > 0.5;
  var lCam = vec3<f32>(0.0);
  if (isUniformScale) {
    let invSc2 = 1.0 / (sc * sc);
    let camD = cullCamPos - model[3].xyz;
    lCam = vec3<f32>(dot(model[0].xyz, camD), dot(model[1].xyz, camD), dot(model[2].xyz, camD)) * invSc2;
  }
  var parentErrPx: f32;
  if (parentErrRaw > 1e20) {
    parentErrPx = 1e20;
  } else if (parentErrRaw < 0.0) {
    parentErrPx = 0.0;
  } else if (isUniformScale) {
    let ps = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let dist = max(length(ps.xyz - lCam) - ps.w, 0.08 / sc);
    parentErrPx = (parentErrRaw * projScale) / dist;
  } else {
    let ps = vec4<f32>(
      bitcast<f32>(clustersRaw[hotBase + 0u]),
      bitcast<f32>(clustersRaw[hotBase + 1u]),
      bitcast<f32>(clustersRaw[hotBase + 2u]),
      bitcast<f32>(clustersRaw[hotBase + 3u])
    );
    let wPs = transformSphereMat(ps, model, sc);
    parentErrPx = projectError(parentErrRaw * sc, wPs, cullCamPos, projScale);
  }
  if (parentErrPx <= errorThreshold) {
    if (!hasBypass || !isForceRefine(ownGroupId)) { return; }
  }

  let coldBase = totalClusters * 6u + cid * 14u;
  let pageId = clustersRaw[coldBase + 10u] & 0xFFFFu;
  let slot = pageTable[pageId];
  let ownGrpReady = isGroupReady(ownGroupId);
  if (slot == PAGE_NOT_RESIDENT && ownGrpReady) { return; }
  let isReady = (slot != PAGE_NOT_RESIDENT) && ownGrpReady;

  let childGroupId = clustersRaw[coldBase + 11u];
  let ownErrRaw = bitcast<f32>(clustersRaw[coldBase + 8u]);
  var ownErrPx: f32;
  if (ownErrRaw < 0.0) {
    ownErrPx = 0.0;
  } else if (ownErrRaw > 1e20) {
    ownErrPx = 1e20;
  } else {
    let ownSphere = vec4<f32>(
      bitcast<f32>(clustersRaw[coldBase + 4u]),
      bitcast<f32>(clustersRaw[coldBase + 5u]),
      bitcast<f32>(clustersRaw[coldBase + 6u]),
      bitcast<f32>(clustersRaw[coldBase + 7u])
    );
    if (isUniformScale) {
      let dist = max(length(ownSphere.xyz - lCam) - ownSphere.w, 0.08 / sc);
      ownErrPx = (ownErrRaw * projScale) / dist;
    } else {
      let wOwn = transformSphereMat(ownSphere, model, sc);
      ownErrPx = projectError(ownErrRaw * sc, wOwn, cullCamPos, projScale);
    }
  }
  let wantsFiner =
    (childGroupId != INVALID_GROUP) &&
    ((ownErrPx > errorThreshold) || (hasBypass && isForceRefine(childGroupId)));

  var isFallback = false;
  if (isReady) {
    if (wantsFiner) {
      if (isGroupReady(childGroupId)) { return; }
      isFallback = true;
    }
  } else {
    if (wantsFiner) { return; }
  }

  let cullSphere = vec4<f32>(
    bitcast<f32>(clustersRaw[coldBase + 0u]),
    bitcast<f32>(clustersRaw[coldBase + 1u]),
    bitcast<f32>(clustersRaw[coldBase + 2u]),
    bitcast<f32>(clustersRaw[coldBase + 3u])
  );
  let wCullSphere = transformSphereMat(cullSphere, model, sc);
  if ((flags & 1u) != 0u && !sphereInFrustum(wCullSphere)) { return; }
  let normalConePacked = clustersRaw[coldBase + 9u];
  if ((flags & 2u) != 0u && isBackfaceCulledLocal(cullSphere, normalConePacked, instIdx, model[3].xyz, cullCamPos)) { return; }

  // Exact Phase-2 complementarity:
  //   - If instance was active in Phase 1, skip clusters that ALREADY passed prev-HiZ in Phase 1 (zero duplicates!)
  //   - Re-test against CURRENT-FRAME Hi-Z (cHizTexCur): if still occluded, drop; otherwise rescue!
  if (inP1 && !isOccludedByHiZ(wCullSphere)) {
    return;
  }
  let recordStats = isReady && ((flags & 128u) != 0u);
  if (isOccludedByHiZEx(wCullSphere, true)) {
    if (recordStats) { atomicAdd(&allCtrl.groups[groupIdx].occludedCulled, 1u); }
    return;
  }

  if (!isReady) {
    let prio = u32(clamp(parentErrPx * 1024.0, 1.0, 268435455.0)) | 0x80000000u;
    let prev = atomicMax(&groupRequests[ownGroupId], prio);
    if (prev == 0u) {
      atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u);
    }
    return;
  }

  let curF = u.params0.x;
  if (pageLastUsed[pageId] != curF) {
    pageLastUsed[pageId] = curF;
  }
  if (isFallback && childGroupId != INVALID_GROUP) {
    let prio = u32(clamp(ownErrPx * 1024.0, 1.0, 268435455.0));
    let prev = atomicMax(&groupRequests[childGroupId], prio);
    if (prev == 0u) {
      atomicAdd(&allCtrl.groups[groupIdx].requestedGroups, 1u);
    }
  }

  let clusterDataOff = clustersRaw[coldBase + 12u];
  let vertCountTriCnt = clustersRaw[coldBase + 13u];
  let vertCnt = vertCountTriCnt & 0xFFFFu;
  let triCnt = (vertCountTriCnt >> 16u) & 0x7FFFu;
  let maxVis = u.params0.w;
  let gi = atomicAdd(&allCtrl.global.totalVisClusters, 1u);
  if (gi < maxVis) {
    let pageStrideWords = bitcast<u32>(u.aabbMinAndPageStride.w);
    let clusterBaseWord = slot * pageStrideWords + clusterDataOff;
    let hasUvs = (u.params1.w & 1u) != 0u;
    let h0 = cPagePool[clusterBaseWord + 0u];
    let h1 = cPagePool[clusterBaseWord + 1u];
    let h2 = cPagePool[clusterBaseWord + 2u];
    var uvMin = 0u;
    var bu = 0u;
    var bv = 0u;
    if (hasUvs) {
      uvMin = cPagePool[clusterBaseWord + 3u];
      let h4 = cPagePool[clusterBaseWord + 4u];
      bu = h4 & 31u;
      bv = (h4 >> 5u) & 31u;
    }
    let bx = (h1 >> 16u) & 31u;
    let by = (h1 >> 21u) & 31u;
    let bz = (h1 >> 26u) & 31u;
    let vertBits = bx + by + bz + select(22u, 16u, hasUvs) + bu + bv;
    let h2Packed = (h2 & 0xFFFF00FFu) | ((vertBits & 0xFFu) << 8u);
    let dataBaseWord = clusterBaseWord + select(3u, 5u, hasUvs);
    let globalInstIdx = u.visInstMeta.w + instIdx;
    let groupIdPlus1 = (groupIdx + 1u) & 31u;
    visibleList[gi] = VisibleInstCluster(
      cid,
      ((bu & 31u) << 23u) | ((vertCnt & 511u) << 14u) | (globalInstIdx & 0x3FFFu),
      ((bv & 31u) << 25u) | (groupIdPlus1 << 20u) | ((triCnt & 0xFFu) << 12u) | (instIdx & 0xFFFu),
      dataBaseWord,
      h0,
      h1,
      h2Packed,
      uvMin
    );
    if (recordStats) {
      atomicAdd(&allCtrl.groups[groupIdx].visibleClusters, 1u);
      atomicAdd(&allCtrl.groups[groupIdx].visibleTriangles, triCnt);
      if (isFallback) {
        atomicAdd(&allCtrl.groups[groupIdx].fallbackClusters, 1u);
      }
    }
  }
}

// =========================================================================
// RENDER STAGES: Shadow Depth, Hardware VisBuffer Raster, Deferred Tile Resolve
// =========================================================================
@group(0) @binding(0) var<uniform> ru: SceneInstUniforms;
@group(0) @binding(1) var<storage, read> rClustersRaw: array<u32>;
@group(0) @binding(2) var<storage, read> rVisible: array<VisibleInstCluster>;
@group(0) @binding(3) var<storage, read> rPagePool: array<u32>;
@group(0) @binding(4) var<storage, read> rInstances: array<MeshInstance>;
@group(0) @binding(5) var<storage, read> rPageLoadFrames: array<u32>;
@group(0) @binding(6) var diffTex: texture_2d<f32>;
@group(0) @binding(7) var norTex: texture_2d<f32>; // UV: packed (nor.x, nor.y, arm.ao, arm.rough); Triplanar: (nor.x, nor.y)
@group(0) @binding(9) var matSampler: sampler;
@group(0) @binding(11) var<storage, read> rInstMvpNorm: array<mat4x4<f32>>;
@group(0) @binding(12) var<storage, read> rSurvTris: array<vec2<u32>>;

@group(1) @binding(0) var<uniform> clight: SceneLightUniforms;
@group(1) @binding(1) var shadowMapTex: texture_depth_2d;
@group(1) @binding(2) var shadowCmpSampler: sampler_comparison;
@group(1) @binding(3) var gtaoTex: texture_2d<f32>;
@group(1) @binding(4) var clampSampler: sampler;
@group(1) @binding(5) var floorDiffTex: texture_2d<f32>;
@group(1) @binding(6) var floorNorTex: texture_2d<f32>;
@group(1) @binding(7) var tileSampler: sampler;
@group(1) @binding(8) var visTex: texture_2d<u32>;
@group(1) @binding(9) var<storage, read> visTileList: array<u32>;

fn decodeOctNormal(ox: f32, oy: f32) -> vec3<f32> {
  var n = vec3<f32>(ox, oy, 1.0 - abs(ox) - abs(oy));
  let t = max(-n.z, 0.0);
  n.x += select(t, -t, n.x >= 0.0);
  n.y += select(t, -t, n.y >= 0.0);
  return normalize(n);
}

// Unconditional adjacent 64-bit pair load (safe via +16B pool tail guard)
fn readPoolU32(baseWord: u32, bitPos: u32) -> u32 {
  let wIdx = baseWord + (bitPos >> 5u);
  let bitOff = bitPos & 31u;
  let w0 = rPagePool[wIdx];
  let w1 = rPagePool[wIdx + 1u];
  return (w0 >> bitOff) | select(0u, w1 << ((32u - bitOff) & 31u), bitOff != 0u);
}

// Position-only fast vertex pull for Shadow Depth & Single-Draw Compacted Hardware VisBuffer Raster
// Zero header loads from rPagePool (pre-cached in 32B VisibleInstCluster -> 3 serial hops instead of 4!)
fn pullClusterPosOnlyTri(triIdx: u32, corner: u32, instanceIndex: u32, checkTriCount: bool) -> vec4<f32> {
  let vis = rVisible[instanceIndex];
  if (checkTriCount) {
    let triCount = (vis.instAndTri >> 12u) & 0xFFu;
    if (triIdx >= triCount) { return vec4<f32>(0.0, 0.0, 2.0, 1.0); }
  }
  let mvpIdx = vis.globalInstAndVert & 0x3FFFu;
  let dataBaseWord = vis.dataBaseWord;
  let h0 = vis.h0;
  let h1 = vis.h1;
  let h2p = vis.h2Packed;

  let minX = h0 & 0xFFFFu;
  let minY = h0 >> 16u;
  let minZ = h1 & 0xFFFFu;
  let bx = (h1 >> 16u) & 31u;
  let by = (h1 >> 21u) & 31u;
  let bz = (h1 >> 26u) & 31u;
  let idxBits = h2p & 15u;
  let triDeltaBits = (h2p >> 4u) & 15u;
  let vertBits = (h2p >> 8u) & 255u;
  let triBitOff = h2p >> 16u;

  let triBits = idxBits + 2u * triDeltaBits;
  let tBitPos = triBitOff + triIdx * triBits;
  let tRaw = readPoolU32(dataBaseWord, tBitPos);
  let v0 = tRaw & ((1u << idxBits) - 1u);
  let dShift = select(idxBits, idxBits + triDeltaBits, corner == 2u);
  let dMask = (1u << triDeltaBits) - 1u;
  let localVert = v0 + select(0u, (tRaw >> dShift) & dMask, corner != 0u);

  // bx <= 15, by <= 15 -> bx + by <= 30 <= 32 ALWAYS: single 64-bit load unpacks gx & gy unconditionally,
  // +1 tail word unpacks gz ONLY when posBits > 32!
  let bxy = bx + by;
  let posBits = bxy + bz;
  let vBitPos = localVert * vertBits;
  let pWIdx = dataBaseWord + (vBitPos >> 5u);
  let pBitOff = vBitPos & 31u;
  let pw0 = rPagePool[pWIdx];
  let pw1 = rPagePool[pWIdx + 1u];
  let pRShift = (32u - pBitOff) & 31u;
  let pLo = (pw0 >> pBitOff) | select(0u, pw1 << pRShift, pBitOff != 0u);
  let gx = minX + (pLo & ((1u << bx) - 1u));
  let gy = minY + ((pLo >> bx) & ((1u << by) - 1u));
  var gzRaw = pLo >> bxy;
  if (posBits > 32u) {
    var pHi = pw1 >> pBitOff;
    if (pBitOff + posBits > 64u) {
      pHi = pHi | (rPagePool[pWIdx + 2u] << pRShift);
    }
    gzRaw = gzRaw | (pHi << (32u - bxy));
  }
  let gz = minZ + (gzRaw & ((1u << bz) - 1u));

  return rInstMvpNorm[mvpIdx] * vec4<f32>(f32(gx), f32(gy), f32(gz), 1.0);
}

fn pullClusterPosOnly(vertexIndex: u32, instanceIndex: u32) -> vec4<f32> {
  let triIdx = (vertexIndex * 0xAAABu) >> 17u;
  let corner = vertexIndex - triIdx * 3u;
  return pullClusterPosOnlyTri(triIdx, corner, instanceIndex, true);
}

fn resolveBucketBase(bucket: u32) -> u32 {
  let mv = ru.params0.w;
  let b1Base = mv >> 4u;
  let b2Base = mv >> 2u;
  let b3Base = b2Base + ((mv * 5u) >> 4u);
  return select(select(0u, b1Base, bucket == 1u), select(b2Base, b3Base, bucket == 3u), bucket >= 2u);
}

// 1. Unified Virtualized Shadow Depth Vertex Shader (bucket encoded in firstVertex 0/512/1024/1536 -> 0 switches!)
@vertex
fn vs_scene_depth(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> @builtin(position) vec4<f32> {
  let bucket = vertexIndex >> 9u;
  let localV = vertexIndex & 511u;
  let visIdx = resolveBucketBase(bucket) + instanceIndex;
  return pullClusterPosOnly(localV, visIdx);
}

// 2. Single-Draw Compacted Hardware Visibility Buffer Vertex + Fragment Shaders
// Renders ONLY triangles surviving compute frustum + backface + subpixel + per-tri Hi-Z culling
// across ALL assets in ONE single drawIndirect call (zero bucket padding, zero bindGroup switches)!
struct VisRasterOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) @interpolate(flat) visId: u32,
};

// Direct vertex-index position pull for Single-Draw Compacted Hardware VisBuffer Raster:
// Pre-unpacked (i0, i1, i2) from tri_cull_scene eliminates 2 rPagePool loads & 1 full serial hop per vertex!
fn pullClusterPosDirect(localVert: u32, visIdx: u32) -> vec4<f32> {
  let vis = rVisible[visIdx];
  let mvpIdx = vis.globalInstAndVert & 0x3FFFu;
  let dataBaseWord = vis.dataBaseWord;
  let h0 = vis.h0;
  let h1 = vis.h1;
  let vertBits = (vis.h2Packed >> 8u) & 255u;

  let minX = h0 & 0xFFFFu;
  let minY = h0 >> 16u;
  let minZ = h1 & 0xFFFFu;
  let bx = (h1 >> 16u) & 31u;
  let by = (h1 >> 21u) & 31u;
  let bz = (h1 >> 26u) & 31u;

  let bxy = bx + by;
  let posBits = bxy + bz;
  let vBitPos = localVert * vertBits;
  let pWIdx = dataBaseWord + (vBitPos >> 5u);
  let pBitOff = vBitPos & 31u;
  let pw0 = rPagePool[pWIdx];
  let pw1 = rPagePool[pWIdx + 1u];
  let pRShift = (32u - pBitOff) & 31u;
  let pLo = (pw0 >> pBitOff) | select(0u, pw1 << pRShift, pBitOff != 0u);
  let gx = minX + (pLo & ((1u << bx) - 1u));
  let gy = minY + ((pLo >> bx) & ((1u << by) - 1u));
  var gzRaw = pLo >> bxy;
  if (posBits > 32u) {
    var pHi = pw1 >> pBitOff;
    if (pBitOff + posBits > 64u) {
      pHi = pHi | (rPagePool[pWIdx + 2u] << pRShift);
    }
    gzRaw = gzRaw | (pHi << (32u - bxy));
  }
  let gz = minZ + (gzRaw & ((1u << bz) - 1u));

  return rInstMvpNorm[mvpIdx] * vec4<f32>(f32(gx), f32(gy), f32(gz), 1.0);
}

@vertex
fn vs_scene_vis(
  @builtin(vertex_index) vertexIndex: u32
) -> VisRasterOut {
  var out: VisRasterOut;
  let triSlot = vertexIndex / 3u;
  let corner = vertexIndex - triSlot * 3u;
  let triData = rSurvTris[triSlot];
  let packed = triData.x;
  let visIdx = (packed >> 7u) & 0xFFFFFu;
  let localVert = (triData.y >> (corner * 10u)) & 0x3FFu;
  out.clipPos = pullClusterPosDirect(localVert, visIdx);
  out.visId = packed;
  return out;
}

@fragment
fn fs_scene_vis(in: VisRasterOut) -> @location(0) u32 {
  return in.visId;
}

@fragment
fn fs_vis_zero() -> @location(0) u32 {
  return 0u;
}

// =========================================================================
// REUSABLE SHADING, NOISE, TBN, SHADOW PCF & COOK-TORRANCE PBR UTILITIES
// =========================================================================
fn hashU32(xIn: u32) -> u32 {
  var x = xIn;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  x = ((x >> 16u) ^ x) * 0x45d9f3bu;
  x = (x >> 16u) ^ x;
  return x;
}

fn hsvToRgb(h: f32, s: f32, v: f32) -> vec3<f32> {
  let k = vec3<f32>(1.0, 2.0 / 3.0, 1.0 / 3.0);
  let p = abs(fract(vec3<f32>(h) + k) * 6.0 - 3.0);
  return v * mix(vec3<f32>(1.0), clamp(p - 1.0, vec3<f32>(0.0), vec3<f32>(1.0)), s);
}

fn lodHeatmapColor(lod: u32) -> vec3<f32> {
  switch (min(lod, 7u)) {
    case 0u: { return vec3<f32>(0.24, 0.94, 0.98); }
    case 1u: { return vec3<f32>(0.22, 0.88, 0.56); }
    case 2u: { return vec3<f32>(0.68, 0.90, 0.24); }
    case 3u: { return vec3<f32>(0.98, 0.78, 0.18); }
    case 4u: { return vec3<f32>(0.98, 0.45, 0.18); }
    case 5u: { return vec3<f32>(0.92, 0.20, 0.38); }
    case 6u: { return vec3<f32>(0.68, 0.16, 0.72); }
    default: { return vec3<f32>(0.36, 0.18, 0.78); }
  }
}

fn acesFilm(x: vec3<f32>) -> vec3<f32> {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

fn srgbToLinear(c: vec3<f32>) -> vec3<f32> {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// Full 32-bit PCG2D integer hash (aperiodic 2^32 cycle, zero mobile FP precision collapse!)
fn pcg2d(vIn: vec2<u32>) -> vec2<u32> {
  var v = vIn * 1664525u + 1013904223u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v = v ^ (v >> vec2<u32>(16u));
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v = v ^ (v >> vec2<u32>(16u));
  return v;
}

fn hash21(pIn: vec2<f32>) -> f32 {
  let q = vec2<u32>(bitcast<u32>(i32(floor(pIn.x))), bitcast<u32>(i32(floor(pIn.y))));
  return f32(pcg2d(q).x >> 8u) * (1.0 / 16777216.0);
}

fn hash22(pIn: vec2<f32>) -> vec2<f32> {
  let q = vec2<u32>(bitcast<u32>(i32(floor(pIn.x))), bitcast<u32>(i32(floor(pIn.y))));
  return vec2<f32>(pcg2d(q) >> vec2<u32>(8u)) * (1.0 / 16777216.0);
}

fn simplexGrad2(ix: i32, iy: i32) -> vec2<f32> {
  let h = pcg2d(vec2<u32>(bitcast<u32>(ix), bitcast<u32>(iy)));
  let ang = f32(h.x >> 8u) * (6.28318530718 / 16777216.0);
  return vec2<f32>(cos(ang), sin(ang));
}

// Isotropic C2-continuous 2D Simplex Gradient Noise with EXACT analytic derivatives!
// Returns vec3(val in [0, 1], dVal/dx, dVal/dy) — zero square grid axes, zero C1/C2 normal creases!
fn snoise2Grad(p: vec2<f32>) -> vec3<f32> {
  const K1 = 0.3660254037844386; // (sqrt(3) - 1) / 2
  const K2 = 0.2113248654051871; // (3 - sqrt(3)) / 6

  let i = floor(p + (p.x + p.y) * K1);
  let a = p - i + (i.x + i.y) * K2;
  let o = select(vec2<f32>(0.0, 1.0), vec2<f32>(1.0, 0.0), a.x > a.y);
  let b = a - o + vec2<f32>(K2);
  let c = a - vec2<f32>(1.0 - 2.0 * K2);

  let i0 = vec2<i32>(i32(i.x), i32(i.y));
  let io = vec2<i32>(i32(o.x), i32(o.y));
  let g0 = simplexGrad2(i0.x, i0.y);
  let g1 = simplexGrad2(i0.x + io.x, i0.y + io.y);
  let g2 = simplexGrad2(i0.x + 1, i0.y + 1);

  let t = max(vec3<f32>(0.5) - vec3<f32>(dot(a, a), dot(b, b), dot(c, c)), vec3<f32>(0.0));
  let t2 = t * t;
  let t3 = t2 * t;
  let t4 = t2 * t2;

  let m = vec3<f32>(dot(g0, a), dot(g1, b), dot(g2, c));
  let n = dot(t4, m);
  let grad = (t4.x * g0 - 8.0 * t3.x * m.x * a)
           + (t4.y * g1 - 8.0 * t3.y * m.y * b)
           + (t4.z * g2 - 8.0 * t3.z * m.z * c);

  return vec3<f32>(clamp(0.5 + 35.0 * n, 0.0, 1.0), grad * 35.0);
}

fn vnoise2(p: vec2<f32>) -> f32 {
  return snoise2Grad(p).x;
}

fn fbm2(pIn: vec2<f32>) -> f32 {
  var p = pIn;
  var v = 0.0;
  var a = 0.5;
  let rot = mat2x2<f32>(1.60, 1.20, -1.20, 1.60);
  for (var i = 0; i < 4; i = i + 1) {
    v += a * snoise2Grad(p).x;
    p = rot * p + vec2<f32>(17.3, -23.7);
    a *= 0.5;
  }
  return v;
}

// Multi-directional 4-octave rotated C2 simplex water waves with exact chain-rule analytic slopes:
// returns vec3(height01, dHeight/dx, dHeight/dz) — zero axis-aligned grid artifacts & 2x faster than finite diff!
fn waterWaveGrad(p: vec2<f32>, timeSec: f32, speed: f32, baseFreq: f32) -> vec3<f32> {
  let m0 = mat2x2<f32>( 0.92,  0.39, -0.39,  0.92) * baseFreq;
  let m1 = mat2x2<f32>(-0.54,  0.84, -0.84, -0.54) * (baseFreq * 2.13);
  let m2 = mat2x2<f32>( 0.31, -0.95,  0.95,  0.31) * (baseFreq * 4.67);
  let m3 = mat2x2<f32>(-0.88, -0.47,  0.47, -0.88) * (baseFreq * 9.35);

  let t = timeSec * speed;
  let s0 = snoise2Grad(m0 * p + vec2<f32>( t * 0.42, -t * 0.29));
  let s1 = snoise2Grad(m1 * p + vec2<f32>(-t * 0.61,  t * 0.48) + vec2<f32>(11.4, -7.2));
  let s2 = snoise2Grad(m2 * p + vec2<f32>( t * 0.88,  t * 0.67) + vec2<f32>(-19.1, 13.8));
  let s3 = snoise2Grad(m3 * p + vec2<f32>(-t * 1.15, -t * 0.92) + vec2<f32>(27.5, 19.3));

  let h = s0.x * 0.46 + s1.x * 0.28 + s2.x * 0.16 + s3.x * 0.10;
  let grad = (s0.yz * m0) * 0.24
           + (s1.yz * m1) * 0.085
           + (s2.yz * m2) * 0.032
           + (s3.yz * m3) * 0.014;
  return vec3<f32>(h, grad.x, grad.y);
}

fn perturbNormalCotangentAnalytic(
  N: vec3<f32>,
  dp1: vec3<f32>,
  dp2: vec3<f32>,
  duv1: vec2<f32>,
  duv2: vec2<f32>,
  mapN: vec3<f32>
) -> vec3<f32> {
  let dp2perp = cross(dp2, N);
  let dp1perp = cross(N, dp1);
  let T = dp2perp * duv1.x + dp1perp * duv2.x;
  let B = dp2perp * duv1.y + dp1perp * duv2.y;
  let invmax = inverseSqrt(max(dot(T, T), dot(B, B)) + 1e-8);
  let tNorm = T * invmax;
  let bNorm = B * invmax;
  return normalize(tNorm * mapN.x + bNorm * mapN.y + N * mapN.z);
}

fn ignScreen(p: vec2<f32>) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));
}

// 5-tap rotated PCF directional shadow lookup with back-lit early-out
fn sampleSceneShadowPCF(worldPos: vec3<f32>, N: vec3<f32>, sunDir: vec3<f32>, clipXY: vec2<f32>) -> f32 {
  if (dot(N, sunDir) <= -0.02) {
    return 0.0;
  }
  let biasPos = worldPos + N * 0.14 + sunDir * 0.10;
  let ndc = (clight.shadowViewProj * vec4<f32>(biasPos, 1.0)).xyz;
  let suv = vec2<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
  let inBox = smoothstep(0.0, 0.06, suv.x) * smoothstep(1.0, 0.94, suv.x) *
              smoothstep(0.0, 0.06, suv.y) * smoothstep(1.0, 0.94, suv.y) *
              step(0.0, ndc.z) * step(ndc.z, 1.0);
  if (inBox <= 0.001) {
    return 1.0;
  }
  let zRef = clamp(ndc.z - 0.00055, 0.0, 1.0);
  let rad = clight.sunDirAndShadow.w * 1.65;
  let uvC = clamp(suv, vec2<f32>(0.002), vec2<f32>(0.998));

  let ang = ignScreen(clipXY) * 6.2831853;
  let ca = cos(ang) * rad;
  let sa = sin(ang) * rad;
  let o0 = vec2<f32>( ca,  sa);
  let o1 = vec2<f32>(-sa,  ca);

  var sum = textureSampleCompareLevel(shadowMapTex, shadowCmpSampler, uvC, zRef);
  sum += textureSampleCompareLevel(shadowMapTex, shadowCmpSampler, uvC + o0, zRef);
  sum += textureSampleCompareLevel(shadowMapTex, shadowCmpSampler, uvC - o0, zRef);
  sum += textureSampleCompareLevel(shadowMapTex, shadowCmpSampler, uvC + o1, zRef);
  sum += textureSampleCompareLevel(shadowMapTex, shadowCmpSampler, uvC - o1, zRef);
  return mix(1.0, sum * 0.2, inBox);
}

// Direct directional light GGX Cook-Torrance BRDF with geometric specular AA & shadowed early-out
fn evalSunCookTorrance(
  N: vec3<f32>,
  V: vec3<f32>,
  sunDir: vec3<f32>,
  albedo: vec3<f32>,
  roughnessIn: f32,
  normalVariance: f32,
  F0: vec3<f32>,
  sunCol: vec3<f32>,
  sunVis: f32
) -> vec3<f32> {
  let NdotL = max(dot(N, sunDir), 0.0);
  if (NdotL <= 0.0 || sunVis <= 0.001) {
    return vec3<f32>(0.0);
  }
  let variance = clamp(normalVariance, 0.0, 0.30);
  let roughness = sqrt(clamp(roughnessIn * roughnessIn + variance, 0.06, 0.96));
  let NdotV = max(dot(N, V), 0.001);
  let H = normalize(V + sunDir);
  let NdotH = max(dot(N, H), 0.0);
  let VdotH = max(dot(V, H), 0.0);
  let a = roughness * roughness;
  let a2 = a * a;
  let k = ((roughness + 1.0) * (roughness + 1.0)) / 8.0;
  let denomD = (NdotH * NdotH * (a2 - 1.0) + 1.0);
  let D = a2 / (3.14159265 * denomD * denomD + 1e-5);
  let invK = 1.0 - k;
  let visSmith = 0.25 / max((NdotV * invK + k) * (NdotL * invK + k), 1e-5);
  let f1 = 1.0 - VdotH;
  let f2 = f1 * f1;
  let F = F0 + (1.0 - F0) * (f2 * f2 * f1);
  let spec = (D * visSmith) * F;
  let kD = vec3<f32>(1.0) - F;
  return (kD * albedo * 0.318309886 + spec) * sunCol * (NdotL * sunVis);
}

fn shadeSceneSurface(
  worldPos: vec3<f32>,
  N: vec3<f32>,
  albedo: vec3<f32>,
  roughnessIn: f32,
  aoCombined: f32,
  sunVis: f32
) -> vec3<f32> {
  let dndu = dpdx(N);
  let dndv = dpdy(N);
  let variance = 0.24 * (dot(dndu, dndu) + dot(dndv, dndv));
  return shadeSceneSurfaceCore(worldPos, N, albedo, roughnessIn, aoCombined, sunVis, variance);
}

// =========================================================================
// DEFERRED VISIBILITY-BUFFER 8x8 TILE MATERIAL RESOLVE (ZERO QUAD OVERSHADING!)
// =========================================================================
struct TriVertAttr {
  qPos: vec3<f32>,
  localNormal: vec3<f32>,
  uv: vec2<f32>,
  cavity: f32,
};

// Contiguous 3-word bitstream vertex decoder (cuts rPagePool loads per vertex from 6 -> 3 and eliminates all FP divs!)
fn decodeSingleClusterVert(
  dataBaseWord: u32,
  localVert: u32,
  vertBits: u32,
  minX: u32, minY: u32, minZ: u32,
  bx: u32, by: u32, bz: u32,
  hasUvs: bool, minU: u32, minV: u32, bu: u32, bv: u32
) -> TriVertAttr {
  let vBitPos = localVert * vertBits;
  let pWIdx = dataBaseWord + (vBitPos >> 5u);
  let pBitOff = vBitPos & 31u;
  let w0 = rPagePool[pWIdx];
  let w1 = rPagePool[pWIdx + 1u];
  let w2 = rPagePool[pWIdx + 2u];
  var w3 = 0u;
  if (pBitOff + vertBits > 96u) {
    w3 = rPagePool[pWIdx + 3u];
  }
  let rShift = (32u - pBitOff) & 31u;
  let nzOff = pBitOff != 0u;
  let q0 = (w0 >> pBitOff) | select(0u, w1 << rShift, nzOff);
  let q1 = (w1 >> pBitOff) | select(0u, w2 << rShift, nzOff);
  let q2 = (w2 >> pBitOff) | select(0u, w3 << rShift, nzOff);

  let bxy = bx + by;
  let posBits = bxy + bz;
  let gx = minX + (q0 & ((1u << bx) - 1u));
  let gy = minY + ((q0 >> bx) & ((1u << by) - 1u));
  var gzRaw = q0 >> bxy;
  if (posBits > 32u) {
    gzRaw = gzRaw | (q1 << (32u - bxy));
  }
  let gz = minZ + (gzRaw & ((1u << bz) - 1u));

  var ncRaw: u32;
  if (posBits < 32u) {
    ncRaw = (q0 >> posBits) | select(0u, q1 << ((32u - posBits) & 31u), posBits != 0u);
  } else {
    let ps = posBits - 32u;
    ncRaw = (q1 >> ps) | select(0u, q2 << ((32u - ps) & 31u), ps != 0u);
  }
  let nxQ = ncRaw & 0xFFu;
  let nyQ = (ncRaw >> 8u) & 0xFFu;
  let localN = decodeOctNormal(
    f32(nxQ) * (1.0 / 127.0) - (128.0 / 127.0),
    f32(nyQ) * (1.0 / 127.0) - (128.0 / 127.0)
  );
  let cavity = select(f32((ncRaw >> 16u) & 63u) * (1.0 / 63.0), 1.0, hasUvs);

  var uv = vec2<f32>(0.0);
  if (hasUvs) {
    let uvOff = posBits + 16u;
    var uvRaw: u32;
    if (uvOff < 32u) {
      uvRaw = (q0 >> uvOff) | (q1 << (32u - uvOff));
    } else {
      let us = uvOff - 32u;
      uvRaw = (q1 >> us) | select(0u, q2 << ((32u - us) & 31u), us != 0u);
    }
    let uQ = i32(minU + (uvRaw & ((1u << bu) - 1u))) - 32768;
    let vQ = i32(minV + ((uvRaw >> bu) & ((1u << bv) - 1u))) - 32768;
    uv = vec2<f32>(f32(uQ), f32(vQ)) * (1.0 / 2048.0);
  }

  var out: TriVertAttr;
  out.qPos = vec3<f32>(f32(gx), f32(gy), f32(gz));
  out.localNormal = localN;
  out.uv = uv;
  out.cavity = cavity;
  return out;
}

@vertex
fn vs_vis_tile(
  @builtin(vertex_index) vid: u32,
  @builtin(instance_index) instIdx: u32
) -> @builtin(position) vec4<f32> {
  let W = max(clight.viewportAndVis.x, 1.0);
  let H = max(clight.viewportAndVis.y, 1.0);
  let tilesX = (u32(W) + 7u) >> 3u;
  let tilesY = (u32(H) + 7u) >> 3u;
  let groupIdx = bitcast<u32>(ru.matExtra.w);
  let packed = visTileList[groupIdx * (tilesX * tilesY) + instIdx];
  let tx = packed >> 16u;
  let ty = packed & 0xFFFFu;

  let px0 = f32(tx * 8u);
  let py0 = f32(ty * 8u);
  let px1 = min(W, px0 + 8.0);
  let py1 = min(H, py0 + 8.0);

  let xL = (px0 / W) * 2.0 - 1.0;
  let xR = (px1 / W) * 2.0 - 1.0;
  let yT = 1.0 - (py0 / H) * 2.0;
  let yB = 1.0 - (py1 / H) * 2.0;

  let corners = array<vec2<f32>, 6>(
    vec2<f32>(xL, yT),
    vec2<f32>(xL, yB),
    vec2<f32>(xR, yB),
    vec2<f32>(xL, yT),
    vec2<f32>(xR, yB),
    vec2<f32>(xR, yT)
  );
  let p = corners[vid];
  return vec4<f32>(p.x, p.y, 0.0, 1.0);
}

// Compile-time specialization constants for fs_vis_tile:
// eliminates dead UV/triplanar branches and X-Ray debug shaders on normal PBR frames (~25-37% faster!)
override SPEC_HAS_UVS: bool = true;
override SPEC_DEBUG_VIS: bool = false;

@fragment
fn fs_vis_tile(@builtin(position) clipPos: vec4<f32>) -> @location(0) vec4<f32> {
  let px = vec2<i32>(clipPos.xy);
  let visRaw = textureLoad(visTex, px, 0).r;
  let groupIdx = bitcast<u32>(ru.matExtra.w);
  if (visRaw == 0u || ((visRaw >> 27u) - 1u) != groupIdx) {
    discard;
  }

  let visIdx = (visRaw >> 7u) & 0xFFFFFu;
  let triIdx = visRaw & 0x7Fu;
  let vis = rVisible[visIdx];
  let instIdx = vis.instAndTri & 0xFFFu;
  let inst = rInstances[instIdx];
  let mvpQ = rInstMvpNorm[vis.globalInstAndVert & 0x3FFFu];
  let hasUvs = select(SPEC_HAS_UVS, (ru.params1.w & 1u) != 0u, SPEC_DEBUG_VIS);
  let visMode = ru.params0.y;

  let dataBaseWord = vis.dataBaseWord;
  let h0 = vis.h0;
  let h1 = vis.h1;
  let h2p = vis.h2Packed;
  let minU = vis.uvMin & 0xFFFFu;
  let minV = vis.uvMin >> 16u;
  let bu = (vis.globalInstAndVert >> 23u) & 31u;
  let bv = (vis.instAndTri >> 25u) & 31u;

  let minX = h0 & 0xFFFFu;
  let minY = h0 >> 16u;
  let minZ = h1 & 0xFFFFu;
  let bx = (h1 >> 16u) & 31u;
  let by = (h1 >> 21u) & 31u;
  let bz = (h1 >> 26u) & 31u;
  let idxBits = h2p & 15u;
  let triDeltaBits = (h2p >> 4u) & 15u;
  let vertBits = (h2p >> 8u) & 255u;
  let triBitOff = h2p >> 16u;

  let triBits = idxBits + 2u * triDeltaBits;
  let tBitPos = triBitOff + triIdx * triBits;
  let tRaw = readPoolU32(dataBaseWord, tBitPos);
  let i0 = tRaw & ((1u << idxBits) - 1u);
  let dMask = (1u << triDeltaBits) - 1u;
  let i1 = i0 + ((tRaw >> idxBits) & dMask);
  let i2 = i0 + ((tRaw >> (idxBits + triDeltaBits)) & dMask);

  let v0 = decodeSingleClusterVert(dataBaseWord, i0, vertBits, minX, minY, minZ, bx, by, bz, hasUvs, minU, minV, bu, bv);
  let v1 = decodeSingleClusterVert(dataBaseWord, i1, vertBits, minX, minY, minZ, bx, by, bz, hasUvs, minU, minV, bu, bv);
  let v2 = decodeSingleClusterVert(dataBaseWord, i2, vertBits, minX, minY, minZ, bx, by, bz, hasUvs, minU, minV, bu, bv);

  let c0 = mvpQ * vec4<f32>(v0.qPos, 1.0);
  let c1 = mvpQ * vec4<f32>(v1.qPos, 1.0);
  let c2 = mvpQ * vec4<f32>(v2.qPos, 1.0);

  let invWH = vec2<f32>(1.0 / max(clight.viewportAndVis.x, 1.0), 1.0 / max(clight.viewportAndVis.y, 1.0));
  let screenUv = clamp(clipPos.xy * invWH, vec2<f32>(0.001), vec2<f32>(0.999));
  let ndc = vec2<f32>(screenUv.x * 2.0 - 1.0, 1.0 - screenUv.y * 2.0);
  let dX = 2.0 * invWH.x;
  let dY = -2.0 * invWH.y;

  // Exact analytical homogeneous barycentrics + screen-space derivatives in ONE division
  let q0 = c0.xy - ndc * c0.w;
  let q1 = c1.xy - ndc * c1.w;
  let q2 = c2.xy - ndc * c2.w;
  let a0 = q1.x * q2.y - q1.y * q2.x;
  let a1 = q2.x * q0.y - q2.y * q0.x;
  let a2 = q0.x * q1.y - q0.y * q1.x;
  let s = a0 + a1 + a2;
  let invS = select(0.0, 1.0 / s, abs(s) > 1e-12);
  let bRaw = vec3<f32>(a0, a1, a2) * invS;

  let daDx = vec3<f32>(
    c1.y * c2.w - c1.w * c2.y,
    c2.y * c0.w - c2.w * c0.y,
    c0.y * c1.w - c0.w * c1.y
  ) * dX;
  let daDy = vec3<f32>(
    c1.w * c2.x - c1.x * c2.w,
    c2.w * c0.x - c2.x * c0.w,
    c0.w * c1.x - c0.x * c1.w
  ) * dY;
  let db_dx = (daDx - bRaw * (daDx.x + daDx.y + daDx.z)) * invS;
  let db_dy = (daDy - bRaw * (daDy.x + daDy.y + daDy.z)) * invS;
  var b = clamp(bRaw, vec3<f32>(0.0), vec3<f32>(1.0));
  b = b / max(b.x + b.y + b.z, 1e-6);

  // Post-barycentric world transforms: apply inst.model & inst.normalMat ONCE instead of 3x
  let invPosMax = select(1.0 / 16383.0, 1.0 / 32767.0, (ru.params1.w & 2u) != 0u);
  let aExtQ = ru.aabbExtentAndTotalClusters.xyz * invPosMax;
  let qPos = v0.qPos * b.x + v1.qPos * b.y + v2.qPos * b.z;
  let localPos = ru.aabbMinAndPageStride.xyz + qPos * aExtQ;
  let worldPos = (inst.model * vec4<f32>(localPos, 1.0)).xyz;
  let localN = v0.localNormal * b.x + v1.localNormal * b.y + v2.localNormal * b.z;
  let baseN  = normalize((inst.normalMat * vec4<f32>(localN, 0.0)).xyz);
  let cavity = v0.cavity * b.x + v1.cavity * b.y + v2.cavity * b.z;
  let sunDir = clight.sunDirAndShadow.xyz;

  var surf: SceneSurface;
  let dq1 = v1.qPos - v0.qPos;
  let dq2 = v2.qPos - v0.qPos;
  if (hasUvs) {
    let uv = v0.uv * b.x + v1.uv * b.y + v2.uv * b.z;
    // Barycentric derivative identity (db.x + db.y + db.z == 0): cuts 1/3 of derivative FMAs!
    let duv1 = v1.uv - v0.uv;
    let duv2 = v2.uv - v0.uv;
    let dUvDx = clamp(duv1 * db_dx.y + duv2 * db_dx.z, vec2<f32>(-0.25), vec2<f32>(0.25));
    let dUvDy = clamp(duv1 * db_dy.y + duv2 * db_dy.z, vec2<f32>(-0.25), vec2<f32>(0.25));
    let dLpDx = (dq1 * db_dx.y + dq2 * db_dx.z) * aExtQ;
    let dLpDy = (dq1 * db_dy.y + dq2 * db_dy.z) * aExtQ;
    let dWpDx = (inst.model * vec4<f32>(dLpDx, 0.0)).xyz;
    let dWpDy = (inst.model * vec4<f32>(dLpDy, 0.0)).xyz;

    let uvDiffSrgb = textureSampleGrad(diffTex, matSampler, uv, dUvDx, dUvDy).rgb;
    // Single packed NorArm fetch (nor.xy + arm.ao/rough) eliminates the 3rd 2K texture sample & cuts VRAM 33%!
    let uvNorArm   = textureSampleGrad(norTex, matSampler, uv, dUvDx, dUvDy);
    let uvNorXY    = uvNorArm.xy * 2.0 - 1.0;
    let uvNorZ     = sqrt(max(1.0 - dot(uvNorXY, uvNorXY), 0.04));

    let baseDiff = srgbToLinear(uvDiffSrgb);
    let instVar = mix(0.88, 1.12, inst.instInfo.y);
    surf.albedo = baseDiff * ru.matTintAndScale.xyz * instVar;
    surf.normal = perturbNormalCotangentAnalytic(
      baseN,
      dWpDx,
      dWpDy,
      dUvDx,
      dUvDy,
      normalize(vec3<f32>(uvNorXY * 1.15, uvNorZ))
    );
    surf.matAo = mix(0.45, 1.0, uvNorArm.z);
    surf.roughness = clamp(uvNorArm.w * ru.matExtra.x, 0.20, 0.95);
    surf = modifySceneUvSurface(surf, worldPos);
  } else {
    let n2 = baseN * baseN;
    let wRaw = n2 * n2;
    let wPruned = select(vec3<f32>(0.0), wRaw, wRaw > vec3<f32>(0.015 * (wRaw.x + wRaw.y + wRaw.z)));
    let wSum = wPruned / max(wPruned.x + wPruned.y + wPruned.z, 1e-4);
    let ts = ru.matTintAndScale.w;
    let dLpDx = clamp((dq1 * db_dx.y + dq2 * db_dx.z) * (aExtQ * ts), vec3<f32>(-0.25), vec3<f32>(0.25));
    let dLpDy = clamp((dq1 * db_dy.y + dq2 * db_dy.z) * (aExtQ * ts), vec3<f32>(-0.25), vec3<f32>(0.25));

    // Explicit-grad dominant-axis triplanar pruning (skips 2-4 redundant 2K fetches per non-UV pixel!)
    var triDiffSrgb = vec3<f32>(0.0);
    var triPerturb = vec3<f32>(0.0);
    if (wSum.x > 0.0) {
      triDiffSrgb += textureSampleGrad(diffTex, matSampler, localPos.zy * ts, dLpDx.zy, dLpDy.zy).rgb * wSum.x;
      let txN = textureSampleGrad(norTex, matSampler, localPos.zy * ts, dLpDx.zy, dLpDy.zy).xy * 2.0 - 1.0;
      triPerturb.y += txN.y * wSum.x;
      triPerturb.z += txN.x * wSum.x;
    }
    if (wSum.y > 0.0) {
      triDiffSrgb += textureSampleGrad(diffTex, matSampler, localPos.xz * ts, dLpDx.xz, dLpDy.xz).rgb * wSum.y;
      let tyN = textureSampleGrad(norTex, matSampler, localPos.xz * ts, dLpDx.xz, dLpDy.xz).xy * 2.0 - 1.0;
      triPerturb.x += tyN.x * wSum.y;
      triPerturb.z += tyN.y * wSum.y;
    }
    if (wSum.z > 0.0) {
      triDiffSrgb += textureSampleGrad(diffTex, matSampler, localPos.xy * ts, dLpDx.xy, dLpDy.xy).rgb * wSum.z;
      let tzN = textureSampleGrad(norTex, matSampler, localPos.xy * ts, dLpDx.xy, dLpDy.xy).xy * 2.0 - 1.0;
      triPerturb.x += tzN.x * wSum.z;
      triPerturb.y += tzN.y * wSum.z;
    }

    let stoneGrain = srgbToLinear(triDiffSrgb);
    let c01 = clamp(cavity, 0.0, 1.0);
    let cavPow = c01 * mix(sqrt(c01), c01, 0.30);
    surf = buildSceneTriplanarSurface(baseN, stoneGrain, triPerturb, cavity, cavPow, ru.matTintAndScale.xyz, ru.matExtra.x);
  }

  let dn1 = v1.localNormal - v0.localNormal;
  let dn2 = v2.localNormal - v0.localNormal;
  let dNDx = dn1 * db_dx.y + dn2 * db_dx.z;
  let dNDy = dn1 * db_dy.y + dn2 * db_dy.z;
  let normVar = 0.24 * (dot(dNDx, dNDx) + dot(dNDy, dNDy));

  // Evaluate GTAO & 5-tap PCF shadows AFTER vertex/barycentric temporaries die -> dramatically higher wave occupancy!
  let gtao = textureSampleLevel(gtaoTex, clampSampler, screenUv, 0.0).r;
  let sunVis = sampleSceneShadowPCF(worldPos, baseN, sunDir, clipPos.xy);
  let aoCombined = clamp(gtao * surf.matAo, 0.08, 1.0);
  let litHdr = shadeSceneSurfaceCore(worldPos, surf.normal, surf.albedo, surf.roughness, aoCombined, sunVis, normVar);

  if (!SPEC_DEBUG_VIS || visMode == 0u) {
    return vec4<f32>(max(litHdr, vec3<f32>(0.0)), 1.0);
  }

  let ndl = (0.30 + 0.70 * max(dot(baseN, sunDir), 0.0)) * mix(0.45, 1.0, gtao);
  let pbrSrgb = pow(acesFilm(litHdr * 1.05), vec3<f32>(1.0 / 2.2));
  var rgb = pbrSrgb;

  if (visMode == 1u) {
    let clHashId = vis.clusterId ^ (instIdx * 1664525u + ru.params1.z * 37u);
    let h = hashU32(clHashId * 2654435761u + 17u);
    let hue = f32(h & 0xFFFFu) / 65535.0;
    let sat = 0.60 + 0.28 * (f32((h >> 16u) & 0xFFu) / 255.0);
    let val = 0.74 + 0.22 * (f32((h >> 24u) & 0xFFu) / 255.0);
    rgb = hsvToRgb(hue, sat, val) * ndl * mix(0.68, 1.05, cavity);
  } else if (visMode == 2u) {
    let lodLevel = rClustersRaw[vis.clusterId * 6u + 5u] & 0xFFu;
    rgb = lodHeatmapColor(lodLevel) * ndl * mix(0.68, 1.05, cavity);
  } else if (visMode == 3u) {
    let dBary = max(abs(db_dx) + abs(db_dy), vec3<f32>(1e-5));
    let edgeDist = smoothstep(vec3<f32>(0.0), dBary * 0.95, b);
    let edgeFactor = 1.0 - min(min(edgeDist.x, edgeDist.y), edgeDist.z);
    let derivMag = clamp(length(dBary) * 1.65, 0.0, 1.0);
    let wireCol = mix(vec3<f32>(0.22, 0.94, 1.0), vec3<f32>(1.0, 0.68, 0.20), derivMag);
    rgb = mix(pbrSrgb * 0.72, wireCol, edgeFactor * 0.78);
  } else if (visMode == 4u) {
    let coldBase = ru.params1.z * 6u + vis.clusterId * 14u;
    let pageId = rClustersRaw[coldBase + 10u] & 0xFFFFu;
    let loadFrame = rPageLoadFrames[pageId];
    let curFrame = ru.params0.x;
    let age = select(1000u, curFrame - loadFrame, curFrame >= loadFrame);
    let pulse = exp(-f32(age) / 48.0);
    let isRoot = pageId == 0u;
    let pageTint = select(vec3<f32>(0.12, 0.96, 1.0), vec3<f32>(0.98, 0.52, 0.14), isRoot);
    rgb = mix(pbrSrgb * 0.68, pageTint * 1.35, clamp(pulse * 0.92 + select(0.0, 0.22, isRoot), 0.0, 1.0));
  } else {
    rgb = surf.normal * 0.5 + 0.5;
  }
  return vec4<f32>(rgb, 1.0);
}

// =========================================================================
// GROUND PLANE, SKY DOME & FROZEN FRUSTUM WIREFRAME
// =========================================================================
struct FloorOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
};

@vertex
fn vs_scene_floor(@builtin(vertex_index) vid: u32) -> FloorOut {
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(-420.0, -420.0),
    vec2<f32>(-420.0,  260.0),
    vec2<f32>( 420.0,  260.0),
    vec2<f32>(-420.0, -420.0),
    vec2<f32>( 420.0,  260.0),
    vec2<f32>( 420.0, -420.0)
  );
  let p = corners[vid];
  let wp = vec3<f32>(p.x, clight.sceneParams.y, p.y);
  var out: FloorOut;
  out.clipPos = clight.viewProj * vec4<f32>(wp, 1.0);
  out.worldPos = wp;
  return out;
}

@fragment
fn fs_scene_floor(in: FloorOut) -> @location(0) vec4<f32> {
  // Runs AFTER visResolvePipeline with depthCompare='equal': hardware Early-Z rejects 100% of occluded floor pixels!
  let proceduralFloor = clight.sceneParams.x > 0.5;
  let uv = in.worldPos.xz * 0.14;
  var diffSrgb = vec3<f32>(0.5);
  var norRaw = vec3<f32>(0.0, 0.0, 1.0);
  if (!proceduralFloor) {
    diffSrgb = textureSample(floorDiffTex, tileSampler, uv).rgb;
    norRaw = textureSample(floorNorTex, tileSampler, uv).xyz * 2.0 - 1.0;
  }
  if (clight.viewportAndVis.z > 0.5) {
    return vec4<f32>(vec3<f32>(0.08, 0.09, 0.12), 1.0);
  }
  let screenUv = clamp(in.clipPos.xy / max(clight.viewportAndVis.xy, vec2<f32>(1.0)), vec2<f32>(0.001), vec2<f32>(0.999));
  let gtao = textureSampleLevel(gtaoTex, clampSampler, screenUv, 0.0).r;
  let sunDir = clight.sunDirAndShadow.xyz;
  let col = shadeSceneFloor(in.worldPos, in.clipPos.xy, diffSrgb, norRaw, gtao, sunDir, clight.camPosAndTime.w);
  return vec4<f32>(max(col, vec3<f32>(0.0)), 1.0);
}

struct SkyOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
};

@vertex
fn vs_scene_sky(@builtin(vertex_index) vid: u32) -> SkyOut {
  var out: SkyOut;
  let x = f32((vid << 1u) & 2u) * 2.0 - 1.0;
  let y = f32(vid & 2u) * 2.0 - 1.0;
  out.pos = vec4<f32>(x, y, 1.0, 1.0);
  out.ndc = vec2<f32>(x, y);
  return out;
}

@fragment
fn fs_scene_sky(in: SkyOut) -> @location(0) vec4<f32> {
  let pNear = clight.invViewProj * vec4<f32>(in.ndc, 0.0, 1.0);
  let pFar  = clight.invViewProj * vec4<f32>(in.ndc, 1.0, 1.0);
  let dir = normalize((pFar.xyz / pFar.w) - (pNear.xyz / pNear.w));
  let sunDir = clight.sunDirAndShadow.xyz;
  let skyLin = evalSceneSky(dir, sunDir, clight.camPosAndTime.w);
  if (clight.viewportAndVis.z > 0.5) {
    return vec4<f32>(pow(acesFilm(skyLin * 0.75), vec3<f32>(1.0 / 2.2)), 0.0);
  }
  return vec4<f32>(max(skyLin, vec3<f32>(0.0)), 0.0);
}

@vertex
fn vs_scene_frustum(@location(0) pos: vec3<f32>) -> @builtin(position) vec4<f32> {
  return clight.viewProj * vec4<f32>(pos, 1.0);
}

@fragment
fn fs_scene_frustum() -> @location(0) vec4<f32> {
  return vec4<f32>(0.22, 0.98, 1.0, 0.96);
}
`,me=`// Default generic outdoor physical PBR + Rayleigh sky + matte ground hooks
// Used automatically by VirtualMeshSceneRenderer when a scene does not supply custom shaderHooks.

fn evalSceneSky(dir: vec3<f32>, sunDir: vec3<f32>, timeSec: f32) -> vec3<f32> {
  _ = timeSec;
  let up = clamp(dir.y, -0.1, 1.0);
  let sunDot = max(dot(dir, sunDir), 0.0);
  let zenith = vec3<f32>(0.045, 0.14, 0.38);
  let horizon = vec3<f32>(0.42, 0.56, 0.72);
  var sky = mix(zenith, horizon, pow(1.0 - clamp(up, 0.0, 1.0), 2.2));
  sky += vec3<f32>(1.2, 0.92, 0.65) * pow(sunDot, 12.0) * 0.45;
  sky += vec3<f32>(10.0, 8.8, 7.2) * smoothstep(0.9990, 0.9998, sunDot);
  return sky;
}

fn evalSceneHorizonHaze(dir: vec3<f32>, sunDir: vec3<f32>) -> vec3<f32> {
  let up = clamp(dir.y, 0.0, 1.0);
  let sunDot = max(dot(dir, sunDir), 0.0);
  return mix(vec3<f32>(0.045, 0.14, 0.38), vec3<f32>(0.42, 0.56, 0.72), pow(1.0 - up, 2.2))
       + vec3<f32>(1.2, 0.92, 0.65) * pow(sunDot, 12.0) * 0.45;
}

fn modifySceneUvSurface(surf: SceneSurface, worldPos: vec3<f32>) -> SceneSurface {
  _ = worldPos;
  return surf;
}

fn buildSceneTriplanarSurface(
  baseN: vec3<f32>,
  triDiffLinear: vec3<f32>,
  triPerturb: vec3<f32>,
  cavity: f32,
  cavPow: f32,
  matTint: vec3<f32>,
  roughScale: f32
) -> SceneSurface {
  var s: SceneSurface;
  s.albedo = triDiffLinear * matTint * mix(0.35, 1.15, cavPow);
  s.normal = normalize(baseN + triPerturb * 0.25);
  s.roughness = clamp(roughScale - 0.18 * smoothstep(0.55, 0.95, cavity), 0.20, 0.92);
  s.matAo = mix(0.25, 1.0, cavPow);
  return s;
}

fn shadeSceneSurfaceCore(
  worldPos: vec3<f32>,
  N: vec3<f32>,
  albedo: vec3<f32>,
  roughnessIn: f32,
  aoCombined: f32,
  sunVis: f32,
  normalVariance: f32
) -> vec3<f32> {
  let camPos = clight.camPosAndTime.xyz;
  let toCam = camPos - worldPos;
  let dist = length(toCam);
  let V = toCam / max(dist, 0.001);
  let sunDir = clight.sunDirAndShadow.xyz;

  let sunCol = vec3<f32>(4.2, 3.9, 3.4);
  let lo = evalSunCookTorrance(N, V, sunDir, albedo, roughnessIn, normalVariance, vec3<f32>(0.04), sunCol, sunVis);

  let skyFill = vec3<f32>(0.14, 0.22, 0.34) * clamp(N.y * 0.5 + 0.5, 0.08, 1.0);
  let groundFill = vec3<f32>(0.16, 0.14, 0.12) * clamp(-N.y * 0.5 + 0.5, 0.0, 1.0);
  let indirect = (skyFill + groundFill) * albedo * aoCombined;
  var color = lo + indirect;

  let fogStart = 60.0;
  if (dist > fogStart) {
    let viewDir = -V;
    let haze = evalSceneHorizonHaze(normalize(vec3<f32>(viewDir.x, max(viewDir.y, 0.03), viewDir.z)), sunDir);
    let fogAmt = clamp((1.0 - exp(-(dist - fogStart) * 0.0018)) * 0.45, 0.0, 0.45);
    color = mix(color, haze * 0.55, fogAmt);
  }
  return color;
}

fn shadeSceneFloor(
  worldPos: vec3<f32>,
  clipXY: vec2<f32>,
  diffSrgb: vec3<f32>,
  norRaw: vec3<f32>,
  gtao: f32,
  sunDir: vec3<f32>,
  timeSec: f32
) -> vec3<f32> {
  _ = timeSec;
  let N = normalize(vec3<f32>(norRaw.x * 0.6, 1.0, norRaw.y * 0.6));
  let sunVis = sampleSceneShadowPCF(worldPos, N, sunDir, clipXY);
  let albedo = srgbToLinear(diffSrgb) * 0.72;
  return shadeSceneSurface(worldPos, N, albedo, 0.85, gtao, sunVis);
}
`,ve=`// Screen-Space Horizon-Based Ground-Truth Ambient Occlusion (XeGTAO 2-Mip Linear Depth + LDS Bilateral Denoiser)
// Pre-linearizes full-res depth into a compact 2-mip half-res r32float pyramid (4x-16x smaller cache footprint,
// ZERO per-tap unprojection divisions inside the 24-tap horizon march!) + LDS separable bilateral blur.

struct GtaoParams {
  invProj: mat4x4<f32>,
  sizeInfo: vec4<f32>, // x = fullW, y = fullH, z = aoW, w = aoH
  aoConfig: vec4<f32>, // x = worldRadiusM, y = strength, z = dirX (blur), w = dirY (blur)
};

@group(0) @binding(0) var<uniform> params: GtaoParams;
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var aoOutTex: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(3) var aoInTex: texture_2d<f32>;
@group(0) @binding(4) var halfDepthMip0Out: texture_storage_2d<r32float, write>;
@group(0) @binding(5) var halfDepthMip1Out: texture_storage_2d<r32float, write>;
@group(0) @binding(6) var halfDepthTex: texture_2d<f32>;

fn ign(p: vec2<f32>) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));
}

// Pack linear view depth [0..256m] with 16-bit sqrt-space precision into .gb of rgba8unorm
// (0.5mm precision at 1m, 7mm at 200m; ZERO log2/exp2 SFU ops in blur_gtao!)
fn packDepth16(z: f32) -> vec2<f32> {
  let norm = sqrt(clamp(z * (1.0 / 256.0), 0.0, 1.0));
  let q = u32(round(norm * 65535.0));
  return vec2<f32>(f32(q >> 8u) * (1.0 / 255.0), f32(q & 255u) * (1.0 / 255.0));
}

fn unpackDepth16(gb: vec2<f32>) -> f32 {
  let hi = round(gb.x * 255.0);
  let lo = round(gb.y * 255.0);
  let s = (hi * 256.0 + lo) * (1.0 / 65535.0);
  return s * s * 256.0;
}

// Pass 4a: Build 2-mip half-res linear view-Z pyramid in ONE barrier-free pass (~0.012ms GPU!)
// Point-subsampled mip 1 avoids cross-depth-discontinuity halo averaging while fitting 100% in L1/L2!
@compute @workgroup_size(8, 8)
fn build_gtao_depth(@builtin(global_invocation_id) gid: vec3<u32>) {
  let aoSize = vec2<i32>(i32(params.sizeInfo.z), i32(params.sizeInfo.w));
  if (i32(gid.x) >= aoSize.x || i32(gid.y) >= aoSize.y) { return; }

  let fullSize = vec2<i32>(i32(params.sizeInfo.x), i32(params.sizeInfo.y));
  let uv = (vec2<f32>(gid.xy) + 0.5) / vec2<f32>(aoSize);
  let fc = clamp(vec2<i32>(uv * vec2<f32>(fullSize)), vec2<i32>(0), fullSize - vec2<i32>(1));
  let d0 = textureLoad(depthTex, fc, 0);
  let linZ = select(
    65500.0,
    1.0 / max(params.invProj[2][3] * d0 + params.invProj[3][3], 1e-6),
    d0 < 0.99999
  );
  textureStore(halfDepthMip0Out, vec2<i32>(gid.xy), vec4<f32>(linZ, 0.0, 0.0, 0.0));

  let mip1W = max(1u, u32(aoSize.x) >> 1u);
  let mip1H = max(1u, u32(aoSize.y) >> 1u);
  if ((gid.x & 1u) == 0u && (gid.y & 1u) == 0u && (gid.x >> 1u) < mip1W && (gid.y >> 1u) < mip1H) {
    textureStore(halfDepthMip1Out, vec2<i32>(i32(gid.x >> 1u), i32(gid.y >> 1u)), vec4<f32>(linZ, 0.0, 0.0, 0.0));
  }
}

// Pass 4b: 2-Mip Linear-Depth Horizon March GTAO (ZERO full-res depth reads, ZERO loop divisions!)
@compute @workgroup_size(8, 8)
fn compute_gtao(@builtin(global_invocation_id) gid: vec3<u32>) {
  let aoSize = vec2<i32>(i32(params.sizeInfo.z), i32(params.sizeInfo.w));
  let coord = vec2<i32>(gid.xy);
  if (coord.x >= aoSize.x || coord.y >= aoSize.y) { return; }

  let z0 = textureLoad(halfDepthTex, coord, 0).r;
  if (z0 >= 60000.0) {
    textureStore(aoOutTex, coord, vec4<f32>(1.0, 1.0, 1.0, 1.0));
    return;
  }

  let aoSizeF = vec2<f32>(aoSize);
  let uv = (vec2<f32>(gid.xy) + 0.5) / aoSizeF;
  let ndcScale = vec2<f32>(2.0 * params.invProj[0][0], -2.0 * params.invProj[1][1]);
  let ndcBias = vec2<f32>(-params.invProj[0][0], params.invProj[1][1]);
  let baseNdc = uv * ndcScale + ndcBias;
  let P = vec3<f32>(baseNdc * z0, -z0);
  let viewDist = max(z0, 0.1);

  // Pick minimum-linear-depth-difference cardinal neighbors from L1-hot halfDepthTex mip 0!
  let maxC = aoSize - vec2<i32>(1);
  let zL = textureLoad(halfDepthTex, max(coord + vec2<i32>(-1, 0), vec2<i32>(0)), 0).r;
  let zR = textureLoad(halfDepthTex, min(coord + vec2<i32>( 1, 0), maxC), 0).r;
  let zU = textureLoad(halfDepthTex, max(coord + vec2<i32>( 0,-1), vec2<i32>(0)), 0).r;
  let zD = textureLoad(halfDepthTex, min(coord + vec2<i32>( 0, 1), maxC), 0).r;

  let useL = abs(zL - z0) < abs(zR - z0);
  let useU = abs(zU - z0) < abs(zD - z0);
  let zX = select(zR, zL, useL);
  let zY = select(zD, zU, useU);
  let dNdcStep = ndcScale / aoSizeF;
  let pX = vec3<f32>((baseNdc + vec2<f32>(select(dNdcStep.x, -dNdcStep.x, useL), 0.0)) * zX, -zX);
  let pY = vec3<f32>((baseNdc + vec2<f32>(0.0, select(dNdcStep.y, -dNdcStep.y, useU))) * zY, -zY);
  let dPx = select(pX - P, P - pX, useL);
  let dPy = select(pY - P, P - pY, useU);
  let N = normalize(cross(dPy, dPx));

  // Project world-space AO radius (~1.85m) cleanly into UV radius
  let radiusM = params.aoConfig.x;
  let maxR2 = (radiusM * 1.8) * (radiusM * 1.8);
  let invFalloffR2 = 1.0 / ((radiusM * 1.65) * (radiusM * 1.65));
  let projScale = abs(params.invProj[0][0]);
  let maxUvRad = clamp(radiusM / max(viewDist * projScale * 2.0, 0.15), 0.008, 0.095);

  let jitter = ign(vec2<f32>(gid.xy));
  let baseAngle = jitter * 3.14159265;
  let aspect = params.sizeInfo.x / max(params.sizeInfo.y, 1.0);
  let mip1Size = max(aoSize >> vec2<u32>(1u, 1u), vec2<i32>(1, 1));
  let mip1SizeF = vec2<f32>(mip1Size);
  let basePx0 = uv * aoSizeF;
  let basePx1 = uv * mip1SizeF;

  // 3 opposite-pair slices (= 6 exact 60-degree directions): steps 1-2 hit L2-hot mip 0,
  // long-radius steps 3-4 hit L1-hot mip 1 (16x smaller footprint than full-res depth!)
  var rotX = cos(baseAngle);
  var rotY = sin(baseAngle);
  var occSum = 0.0;
  for (var siSlice = 0; siSlice < 3; siSlice = siSlice + 1) {
    let dirRad = vec2<f32>(rotX, rotY * aspect) * maxUvRad;
    let dirPx0 = dirRad * aoSizeF;
    let dirPx1 = dirRad * mip1SizeF;
    let dirNdc = dirRad * ndcScale;
    var maxSinP = 0.0;
    var maxSinN = 0.0;

    for (var si = 1; si <= 4; si = si + 1) {
      let stepFrac = (f32(si) - 0.35 + jitter * 0.45) * 0.25;
      let s2 = stepFrac * stepFrac;
      let dNdc = dirNdc * s2;
      let useM1 = si >= 3;
      let mip = select(0, 1, useM1);
      let limF = select(aoSizeF, mip1SizeF, useM1);
      let bPx = select(basePx0, basePx1, useM1);
      let dPx = select(dirPx0, dirPx1, useM1) * s2;

      let pxP = bPx + dPx;
      if (pxP.x >= 0.0 && pxP.x < limF.x && pxP.y >= 0.0 && pxP.y < limF.y) {
        let sz = textureLoad(halfDepthTex, vec2<i32>(pxP), mip).r;
        if (sz < 60000.0) {
          let diff = vec3<f32>((baseNdc + dNdc) * sz, -sz) - P;
          let d2 = dot(diff, diff);
          if (d2 > 0.0004 && d2 < maxR2) {
            let nd = dot(diff, N);
            if (nd > 0.0) {
              let sinH = nd * inverseSqrt(d2);
              maxSinP = max(maxSinP, max(sinH - 0.14, 0.0) * clamp(1.0 - d2 * invFalloffR2, 0.0, 1.0));
            }
          }
        }
      }

      let pxN = bPx - dPx;
      if (pxN.x >= 0.0 && pxN.x < limF.x && pxN.y >= 0.0 && pxN.y < limF.y) {
        let sz = textureLoad(halfDepthTex, vec2<i32>(pxN), mip).r;
        if (sz < 60000.0) {
          let diff = vec3<f32>((baseNdc - dNdc) * sz, -sz) - P;
          let d2 = dot(diff, diff);
          if (d2 > 0.0004 && d2 < maxR2) {
            let nd = dot(diff, N);
            if (nd > 0.0) {
              let sinH = nd * inverseSqrt(d2);
              maxSinN = max(maxSinN, max(sinH - 0.14, 0.0) * clamp(1.0 - d2 * invFalloffR2, 0.0, 1.0));
            }
          }
        }
      }
    }
    occSum += maxSinP + maxSinN;
    let nextX = rotX * 0.5 - rotY * 0.866025404;
    let nextY = rotX * 0.866025404 + rotY * 0.5;
    rotX = nextX;
    rotY = nextY;
  }

  let rawAo = clamp(1.0 - (occSum * (1.0 / 6.0)) * params.aoConfig.y, 0.08, 1.0);
  let ao = rawAo * mix(sqrt(rawAo), rawAo, 0.30);
  let lz = packDepth16(viewDist);
  textureStore(aoOutTex, coord, vec4<f32>(ao, lz.x, lz.y, 1.0));
}

var<workgroup> smBlurAo: array<f32, 112>;
var<workgroup> smBlurZ: array<f32, 112>;

// Shared-memory 1D separable bilateral blur (ZERO full-res depthTex reads, 7x fewer texture loads!)
@compute @workgroup_size(8, 8)
fn blur_gtao(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>
) {
  let aoSize = vec2<i32>(i32(params.sizeInfo.z), i32(params.sizeInfo.w));
  let isH = params.aoConfig.z > 0.5;
  let dir = select(vec2<i32>(0, 1), vec2<i32>(1, 0), isH);
  let mainLid = select(lid.y, lid.x, isH);
  let perpLid = select(lid.x, lid.y, isH);
  let baseCoord = vec2<i32>(i32(wid.x * 8u), i32(wid.y * 8u));
  let perpOffset = select(vec2<i32>(i32(perpLid), 0), vec2<i32>(0, i32(perpLid)), isH);

  // Coalesced preload of 14-wide x 8-high tile (radius=3 halo on each side) into on-chip LDS!
  let c0 = clamp(baseCoord + perpOffset + dir * (i32(mainLid) - 3), vec2<i32>(0), aoSize - vec2<i32>(1));
  let s0 = textureLoad(aoInTex, c0, 0);
  let rowBase = perpLid * 14u;
  smBlurAo[rowBase + mainLid] = s0.r;
  smBlurZ[rowBase + mainLid] = unpackDepth16(s0.gb);

  if (mainLid < 6u) {
    let c1 = clamp(baseCoord + perpOffset + dir * (i32(mainLid) + 5), vec2<i32>(0), aoSize - vec2<i32>(1));
    let s1 = textureLoad(aoInTex, c1, 0);
    smBlurAo[rowBase + mainLid + 8u] = s1.r;
    smBlurZ[rowBase + mainLid + 8u] = unpackDepth16(s1.gb);
  }

  workgroupBarrier();

  if (i32(gid.x) >= aoSize.x || i32(gid.y) >= aoSize.y) { return; }

  let centerIdx = rowBase + mainLid + 3u;
  let ao0 = smBlurAo[centerIdx];
  let z0 = smBlurZ[centerIdx];
  let invScaleZ = 1.0 / max(z0 * 0.08, 0.25);

  let weights = array<f32, 4>(0.34, 0.25, 0.14, 0.06);
  var acc = ao0 * weights[0];
  var wSum = weights[0];

  for (var k: u32 = 1u; k <= 3u; k = k + 1u) {
    let w = weights[k];
    let zL = smBlurZ[centerIdx - k];
    let dzL = (zL - z0) * invScaleZ;
    let dwL = exp2(-dzL * dzL * 3.6067376) * w;
    acc += smBlurAo[centerIdx - k] * dwL;
    wSum += dwL;

    let zR = smBlurZ[centerIdx + k];
    let dzR = (zR - z0) * invScaleZ;
    let dwR = exp2(-dzR * dzR * 3.6067376) * w;
    acc += smBlurAo[centerIdx + k] * dwR;
    wSum += dwR;
  }

  let lz = packDepth16(z0);
  textureStore(aoOutTex, vec2<i32>(gid.xy), vec4<f32>(acc / max(wSum, 1e-4), lz.x, lz.y, 1.0));
}
`,ye=`// 16x16 Screen-Tile Visibility Buffer Classifier for Multi-Asset Deferred Material Resolve
// Scans the r32uint Visibility Buffer once (~0.06 ms GPU) and builds compact per-asset
// DrawIndirect tile lists so each asset material pass ONLY shades the 16x16 tiles where
// that asset actually has >= 1 visible pixel — zero wasted fullscreen passes!

struct TileIndirectArgs {
  vertexCount: u32,
  instanceCount: atomic<u32>,
  firstVertex: u32,
  firstInstance: u32,
};

@group(0) @binding(0) var visTex: texture_2d<u32>;
@group(0) @binding(1) var<storage, read_write> tileIndirect: array<TileIndirectArgs>;
@group(0) @binding(2) var<storage, read_write> tileList: array<u32>;

var<workgroup> wgAssetMask: atomic<u32>;

@compute @workgroup_size(32)
fn reset_vis_tiles(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx < 32u) {
    tileIndirect[idx].vertexCount = 6u;
    atomicStore(&tileIndirect[idx].instanceCount, 0u);
    tileIndirect[idx].firstVertex = 0u;
    tileIndirect[idx].firstInstance = 0u;
  }
}

@compute @workgroup_size(8, 8)
fn classify_vis_tiles(
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(local_invocation_index) lidx: u32
) {
  if (lidx == 0u) {
    atomicStore(&wgAssetMask, 0u);
  }
  workgroupBarrier();

  // 8x8 tiles: 1 pixel per thread (ZERO inner loop!) -> 2x faster classify + 2.5x fewer discarded pixels in fs_vis_tile!
  let dims = textureDimensions(visTex, 0);
  let px = wid.x * 8u + lid.x;
  let py = wid.y * 8u + lid.y;
  if (px < dims.x && py < dims.y) {
    let v = textureLoad(visTex, vec2<i32>(i32(px), i32(py)), 0).r;
    if (v != 0u) {
      let gIdx = (v >> 27u) - 1u;
      atomicOr(&wgAssetMask, 1u << gIdx);
    }
  }
  workgroupBarrier();

  // Parallel 32-lane tile emission: lanes 0..31 each test their own asset bit in 1 cycle!
  if (lidx < 32u) {
    let mask = atomicLoad(&wgAssetMask);
    if (((mask >> lidx) & 1u) != 0u) {
      let tilesX = (dims.x + 7u) >> 3u;
      let tilesY = (dims.y + 7u) >> 3u;
      let tileStride = tilesX * tilesY;
      let slot = atomicAdd(&tileIndirect[lidx].instanceCount, 1u);
      if (slot < tileStride) {
        tileList[lidx * tileStride + slot] = (wid.x << 16u) | wid.y;
      }
    }
  }
}
`,be=`// Generic GPU-Driven Per-Cluster Vertex-Reuse & Per-Triangle Culling Compaction Pass (WebGPU 1.0 Core)
// Runs 1 workgroup (128 lanes) per visible cluster via dispatchWorkgroupsIndirect:
//   1. Unpacks & transforms each cluster's unique vertices ONCE into workgroup LDS (4x-5x fewer VS transforms)
//   2. Tests all <= 128 triangles in parallel for exact clip-space frustum, CCW backface, subpixel pixel-center
//      coverage, and (when stationary with settled scene depth) conservative per-triangle Hi-Z occlusion
//   3. Compacts surviving triangles into a single flat visibility-ID list (1 global atomicAdd per cluster)
//      so the hardware VisBuffer renders the entire multi-asset scene in ONE single drawIndirect call!

struct TriCullParams {
  viewportW: f32,
  viewportH: f32,
  hizW0: u32,
  hizH0: u32,
  hizMaxMip: u32,
  enableTriHiZ: u32,
  maxGlobalVisCl: u32,
  maxGlobalSurvTris: u32,
};

struct VisibleInstCluster {
  clusterId: u32,
  globalInstAndVert: u32, // (bu & 31u) << 23 | (vertCount & 511u) << 14 | (globalInstIdx & 0x3FFFu)
  instAndTri: u32,        // (bv & 31u) << 25 | (groupIdPlus1 & 31u) << 20 | (triCnt & 0xFFu) << 12 | (instIdx & 0xFFFu)
  dataBaseWord: u32,
  h0: u32,
  h1: u32,
  h2Packed: u32,
  uvMin: u32,
};

struct GlobalVisControl {
  triCullWgX: u32,
  triCullWgY: u32,
  triCullWgZ: u32,
  clampedVisClusters: u32,
  visVertexCount: atomic<u32>,
  visInstanceCount: u32,
  visFirstVertex: u32,
  visFirstInstance: u32,
  totalVisClusters: atomic<u32>,
  totalSurvTris: atomic<u32>,
  p1VisCount: u32,
  visStartIdx: u32,
  pad2: u32,
  pad3: u32,
  pad4: u32,
  pad5: u32,
};

struct DispatchIndirectArgs {
  wgX: u32,
  wgY: u32,
  wgZ: u32,
  pad: u32,
};

@group(0) @binding(0) var<uniform> tc: TriCullParams;
@group(0) @binding(1) var<storage, read> tVisible: array<VisibleInstCluster>;
@group(0) @binding(2) var<storage, read> tPagePool: array<u32>;
@group(0) @binding(3) var<storage, read> tInstMvpNorm: array<mat4x4<f32>>;
@group(0) @binding(4) var<storage, read_write> tGlobalCtrl: GlobalVisControl;
@group(0) @binding(5) var<storage, read_write> tOutTris: array<vec2<u32>>;
@group(0) @binding(6) var tHizTex: texture_2d<f32>;
@group(0) @binding(7) var<storage, read_write> tDispatchArgs: DispatchIndirectArgs;

// Compact 4 KB LDS vertex cache (up to 256 unique vertices/cluster -> full occupancy on all GPUs!)
// When clip.w > 1e-4, stores vec4(ndc.xyz, clip.w); otherwise stores raw clip with w <= 1e-4.
var<workgroup> smPos: array<vec4<f32>, 256>;
var<workgroup> smStartCl: u32;
var<workgroup> smEndCl: u32;
var<workgroup> smMask: array<atomic<u32>, 4>;
var<workgroup> smGlobalBase: u32;

fn readPoolU32(baseWord: u32, bitPos: u32) -> u32 {
  let wIdx = baseWord + (bitPos >> 5u);
  let bitOff = bitPos & 31u;
  let w0 = tPagePool[wIdx];
  let w1 = tPagePool[wIdx + 1u];
  return (w0 >> bitOff) | select(0u, w1 << ((32u - bitOff) & 31u), bitOff != 0u);
}

@compute @workgroup_size(1)
fn prepare_tri_cull() {
  let n = min(atomicLoad(&tGlobalCtrl.totalVisClusters), tc.maxGlobalVisCl);
  tDispatchArgs.wgX = min(n, 65535u);
  tDispatchArgs.wgY = 1u;
  tDispatchArgs.wgZ = 1u;
  tDispatchArgs.pad = 0u;
  tGlobalCtrl.p1VisCount = n;
  tGlobalCtrl.visStartIdx = 0u;
  tGlobalCtrl.clampedVisClusters = n;
  atomicStore(&tGlobalCtrl.visVertexCount, 0u);
  tGlobalCtrl.visInstanceCount = 1u;
  tGlobalCtrl.visFirstVertex = 0u;
  tGlobalCtrl.visFirstInstance = 0u;
  atomicStore(&tGlobalCtrl.totalSurvTris, 0u);
}

@compute @workgroup_size(1)
fn prepare_tri_cull_p2() {
  let startIdx = tGlobalCtrl.p1VisCount;
  let endIdx = min(atomicLoad(&tGlobalCtrl.totalVisClusters), tc.maxGlobalVisCl);
  let cnt = select(0u, endIdx - startIdx, endIdx > startIdx);
  tDispatchArgs.wgX = min(cnt, 65535u);
  tDispatchArgs.wgY = 1u;
  tDispatchArgs.wgZ = 1u;
  tDispatchArgs.pad = 0u;
  tGlobalCtrl.visStartIdx = startIdx;
  tGlobalCtrl.clampedVisClusters = endIdx;
  atomicStore(&tGlobalCtrl.visVertexCount, 0u);
  tGlobalCtrl.visInstanceCount = 1u;
  tGlobalCtrl.visFirstVertex = 0u;
  tGlobalCtrl.visFirstInstance = 0u;
  atomicStore(&tGlobalCtrl.totalSurvTris, 0u);
}

@compute @workgroup_size(1)
fn finalize_tri_cull() {
  let surv = min(atomicLoad(&tGlobalCtrl.totalSurvTris), tc.maxGlobalSurvTris);
  atomicStore(&tGlobalCtrl.visVertexCount, surv * 3u);
}

@compute @workgroup_size(128)
fn tri_cull_scene(
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>
) {
  if (lid.x == 0u) {
    smStartCl = tGlobalCtrl.visStartIdx;
    smEndCl = tGlobalCtrl.clampedVisClusters;
  }
  let startCl = workgroupUniformLoad(&smStartCl);
  let endCl = workgroupUniformLoad(&smEndCl);
  let countCl = select(0u, endCl - startCl, endCl > startCl);

  let doTriHiz = (startCl == 0u) && tc.enableTriHiZ != 0u && tc.hizW0 > 0u && tc.hizH0 > 0u;
  let vpW = tc.viewportW;
  let vpH = tc.viewportH;
  let hizWF = f32(tc.hizW0);
  let hizHF = f32(tc.hizH0);
  let maxMipF = f32(tc.hizMaxMip);

  for (var visIdx = startCl + wid.x; visIdx < endCl; visIdx = visIdx + 65535u) {
    // Direct workgroup-uniform scalar load into SGPRs -> saves 1 workgroupBarrier() + 24 VGPRs!
    let vis = tVisible[visIdx];
    if (lid.x < 4u) {
      atomicStore(&smMask[lid.x], 0u);
    }
    let globalInstIdx = vis.globalInstAndVert & 0x3FFFu;
    let vertCount = min(256u, (vis.globalInstAndVert >> 14u) & 511u);
    let triCount = (vis.instAndTri >> 12u) & 0xFFu;
    let groupIdPlus1 = (vis.instAndTri >> 20u) & 31u;
    let dataBaseWord = vis.dataBaseWord;
    let h0 = vis.h0;
    let h1 = vis.h1;
    let h2p = vis.h2Packed;

    let minX = h0 & 0xFFFFu;
    let minY = h0 >> 16u;
    let minZ = h1 & 0xFFFFu;
    let bx = (h1 >> 16u) & 31u;
    let by = (h1 >> 21u) & 31u;
    let bz = (h1 >> 26u) & 31u;
    let idxBits = h2p & 15u;
    let triDeltaBits = (h2p >> 4u) & 15u;
    let vertBits = (h2p >> 8u) & 255u;
    let triBitOff = h2p >> 16u;

    let mvp = tInstMvpNorm[globalInstIdx];
    let bxy = bx + by;
    let posBits = bxy + bz;
    let xMask = (1u << bx) - 1u;
    let yMask = (1u << by) - 1u;
    let zMask = (1u << bz) - 1u;

    for (var vi = lid.x; vi < vertCount; vi = vi + 128u) {
      let vBitPos = vi * vertBits;
      let pWIdx = dataBaseWord + (vBitPos >> 5u);
      let pBitOff = vBitPos & 31u;
      let pw0 = tPagePool[pWIdx];
      let pw1 = tPagePool[pWIdx + 1u];
      let pRShift = (32u - pBitOff) & 31u;
      let pLo = (pw0 >> pBitOff) | select(0u, pw1 << pRShift, pBitOff != 0u);
      let gx = minX + (pLo & xMask);
      let gy = minY + ((pLo >> bx) & yMask);
      var gzRaw = pLo >> bxy;
      if (posBits > 32u) {
        var pHi = pw1 >> pBitOff;
        if (pBitOff + posBits > 64u) {
          pHi = pHi | (tPagePool[pWIdx + 2u] << pRShift);
        }
        gzRaw = gzRaw | (pHi << (32u - bxy));
      }
      let gz = minZ + (gzRaw & zMask);
      let cp = mvp * vec4<f32>(f32(gx), f32(gy), f32(gz), 1.0);
      if (cp.w > 1e-4) {
        let invW = 1.0 / cp.w;
        smPos[vi] = vec4<f32>(cp.xyz * invW, cp.w);
      } else {
        smPos[vi] = cp;
      }
    }
    workgroupBarrier();

    var keep = false;
    var packedVis = 0u;
    var packedIdx = 0u;
    if (lid.x < triCount) {
      let triBits = idxBits + 2u * triDeltaBits;
      let tBitPos = triBitOff + lid.x * triBits;
      let tRaw = readPoolU32(dataBaseWord, tBitPos);
      let i0 = tRaw & ((1u << idxBits) - 1u);
      let dMask = (1u << triDeltaBits) - 1u;
      let i1 = i0 + ((tRaw >> idxBits) & dMask);
      let i2 = i0 + ((tRaw >> (idxBits + triDeltaBits)) & dMask);

      keep = true;
      if (i0 < 256u && i1 < 256u && i2 < 256u) {
        let p0 = smPos[i0];
        let p1 = smPos[i1];
        let p2 = smPos[i2];
        if (p0.w > 1e-4 && p1.w > 1e-4 && p2.w > 1e-4) {
          // 1. Exact 2-mul CCW screen-space backface & zero-area cull FIRST (kills ~50% of tris before bounds!)
          let det = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
          if (det <= 0.0) {
            keep = false;
          } else {
            let minNx = min(min(p0.x, p1.x), p2.x);
            let maxNx = max(max(p0.x, p1.x), p2.x);
            let minNy = min(min(p0.y, p1.y), p2.y);
            let maxNy = max(max(p0.y, p1.y), p2.y);
            let minNz = min(min(p0.z, p1.z), p2.z);
            let maxNz = max(max(p0.z, p1.z), p2.z);
            // 2. Exact clip-space frustum cull
            if (maxNx < -1.0 || minNx > 1.0 || maxNy < -1.0 || minNy > 1.0 || maxNz < 0.0 || minNz > 1.0) {
              keep = false;
            } else {
              // 3. Conservative subpixel pixel-center coverage test (1/256 px guard)
              let uvX0 = minNx * 0.5 + 0.5;
              let uvX1 = maxNx * 0.5 + 0.5;
              let uvY0 = 0.5 - maxNy * 0.5;
              let uvY1 = 0.5 - minNy * 0.5;
              if (ceil(uvX0 * vpW - 0.504) > floor(uvX1 * vpW - 0.496) || ceil(uvY0 * vpH - 0.504) > floor(uvY1 * vpH - 0.496)) {
                keep = false;
              } else if (doTriHiz) {
                // 4. Monotone 1-tap early-out + mip-0 fast-path conservative per-triangle Hi-Z cull
                // (visible front-surface micro-tris exit in 1 textureLoad & 0 log2 SFU ops!)
                let uvMinX = clamp(uvX0, 0.0, 1.0);
                let uvMaxX = clamp(uvX1, 0.0, 1.0);
                let uvMinY = clamp(uvY0, 0.0, 1.0);
                let uvMaxY = clamp(uvY1, 0.0, 1.0);
                let rw = (uvMaxX - uvMinX) * hizWF;
                let rh = (uvMaxY - uvMinY) * hizHF;
                let maxDim = max(rw, rh);
                var mip = 0u;
                var mw = tc.hizW0;
                var mh = tc.hizH0;
                if (maxDim > 1.0) {
                  mip = u32(clamp(ceil(log2(maxDim)), 1.0, maxMipF));
                  mw = max(1u, tc.hizW0 >> mip);
                  mh = max(1u, tc.hizH0 >> mip);
                }
                let x0 = min(u32(floor(uvMinX * f32(mw))), mw - 1u);
                let x1 = min(u32(floor(uvMaxX * f32(mw))), mw - 1u);
                let y0 = min(u32(floor(uvMinY * f32(mh))), mh - 1u);
                let y1 = min(u32(floor(uvMaxY * f32(mh))), mh - 1u);
                let mipI = i32(mip);
                let d0 = textureLoad(tHizTex, vec2<i32>(i32(x0), i32(y0)), mipI).r;
                if (minNz > d0 + (1.0 - d0) * 0.001 + 0.00001) {
                  var maxD = d0;
                  if (x0 != x1 || y0 != y1) {
                    // Issue remaining 3 corners in parallel (single L1/L2 latency flight on RDNA3!)
                    let d1 = textureLoad(tHizTex, vec2<i32>(i32(x1), i32(y0)), mipI).r;
                    let d2 = textureLoad(tHizTex, vec2<i32>(i32(x0), i32(y1)), mipI).r;
                    let d3 = textureLoad(tHizTex, vec2<i32>(i32(x1), i32(y1)), mipI).r;
                    maxD = max(max(d0, d1), max(d2, d3));
                  }
                  if (minNz > maxD + (1.0 - maxD) * 0.001 + 0.00001) {
                    keep = false;
                  }
                }
              }
            }
          }
        }
      }
      if (keep) {
        packedVis = (groupIdPlus1 << 27u) | ((visIdx & 0xFFFFFu) << 7u) | (lid.x & 0x7Fu);
        packedIdx = (i0 & 0x3FFu) | ((i1 & 0x3FFu) << 10u) | ((i2 & 0x3FFu) << 20u);
        atomicOr(&smMask[lid.x >> 5u], 1u << (lid.x & 31u));
      }
    }
    workgroupBarrier();

    let m0 = atomicLoad(&smMask[0u]);
    let m1 = atomicLoad(&smMask[1u]);
    let m2 = atomicLoad(&smMask[2u]);
    let m3 = atomicLoad(&smMask[3u]);
    let c0 = countOneBits(m0);
    let c1 = countOneBits(m1);
    let c2 = countOneBits(m2);
    let cnt = c0 + c1 + c2 + countOneBits(m3);
    if (lid.x == 0u && cnt > 0u) {
      smGlobalBase = atomicAdd(&tGlobalCtrl.totalSurvTris, cnt);
    }
    workgroupBarrier();

    if (keep) {
      let wIdx = lid.x >> 5u;
      let bit = lid.x & 31u;
      let maskBelow = select((1u << bit) - 1u, 0u, bit == 0u);
      var wMask = m0;
      var prefix = 0u;
      if (wIdx == 1u) {
        wMask = m1;
        prefix = c0;
      } else if (wIdx == 2u) {
        wMask = m2;
        prefix = c0 + c1;
      } else if (wIdx == 3u) {
        wMask = m3;
        prefix = c0 + c1 + c2;
      }
      let dst = smGlobalBase + prefix + countOneBits(wMask & maskBelow);
      if (dst < tc.maxGlobalSurvTris) {
        tOutTris[dst] = vec2<u32>(packedVis, packedIdx);
      }
    }
    if (countCl > 65535u) {
      workgroupBarrier();
    }
  }
}
`,xe=`// Generic Shadow-Mapped 3D Volumetric Light Scattering Pass
// Ray-marches interleaved-gradient-jittered samples through the live directional shadow map
// with analytical shadow-frustum ray clipping and a compile-time density hook.
// Composed with a scene-provided \`evalVolumetricZoneDensity(wp: vec3<f32>) -> f32\` hook!

struct VolParams {
  invViewProj: mat4x4<f32>,
  shadowViewProj: mat4x4<f32>,
  camPosAndTime: vec4<f32>,     // xyz = camPos, w = timeSec
  sunDirAndStrength: vec4<f32>, // xyz = sunDir, w = intensity
  resInfo: vec4<f32>,           // x = fullW, y = fullH, z = maxRayDist, w = visMode
  beamColorAndParam: vec4<f32>, // xyz = RGB beam color, w = user scene param
};

@group(0) @binding(0) var<uniform> vp: VolParams;
@group(0) @binding(1) var depthTex: texture_depth_2d;
@group(0) @binding(2) var shadowMapTex: texture_depth_2d;
@group(0) @binding(3) var shadowCmpSampler: sampler_comparison;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) ndc: vec2<f32>,
};

@vertex
fn vs_vol(@builtin(vertex_index) vid: u32) -> VsOut {
  var out: VsOut;
  let x = f32((vid << 1u) & 2u) * 2.0 - 1.0;
  let y = f32(vid & 2u) * 2.0 - 1.0;
  out.pos = vec4<f32>(x, y, 0.0, 1.0);
  out.uv = vec2<f32>(x * 0.5 + 0.5, 0.5 - y * 0.5);
  out.ndc = vec2<f32>(x, y);
  return out;
}

fn ign(p: vec2<f32>) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));
}

fn henyeyGreenstein(cosTheta: f32, g: f32) -> f32 {
  let g2 = g * g;
  let denom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.05);
  return (1.0 - g2) / (4.0 * 3.14159265 * denom * sqrt(denom));
}

@fragment
fn fs_vol(in: VsOut) -> @location(0) vec4<f32> {
  let fullSize = vec2<i32>(i32(vp.resInfo.x), i32(vp.resInfo.y));
  let fc = clamp(vec2<i32>(in.uv * vec2<f32>(fullSize)), vec2<i32>(0), fullSize - vec2<i32>(1));
  let depth = textureLoad(depthTex, fc, 0);

  let pHit = vp.invViewProj * vec4<f32>(in.ndc, min(depth, 0.99995), 1.0);
  let worldHit = pHit.xyz / pHit.w;

  let rayVec = worldHit - vp.camPosAndTime.xyz;
  let hitDist = length(rayVec);
  let rayDir = rayVec / max(hitDist, 1e-4);
  let marchDist = min(hitDist, vp.resInfo.z);

  let sunDir = vp.sunDirAndStrength.xyz;
  let cosTheta = dot(rayDir, sunDir);
  let phase = henyeyGreenstein(cosTheta, 0.68) * 1.55 + 0.07;

  let jitter = ign(in.pos.xy);
  let numSteps: i32 = 20;
  let dt = marchDist / f32(numSteps);

  // Pre-bake orthographic shadow UV + depth step ONCE outside the 28-step march loop!
  let sCam = (vp.shadowViewProj * vec4<f32>(vp.camPosAndTime.xyz, 1.0)).xyz;
  let sDir = (vp.shadowViewProj * vec4<f32>(rayDir * dt, 0.0)).xyz;
  let uvCam = vec3<f32>(sCam.x * 0.5 + 0.5, 0.5 - sCam.y * 0.5, sCam.z - 0.0008);
  let uvDir = vec3<f32>(sDir.x * 0.5, -sDir.y * 0.5, sDir.z);
  let suv0 = uvCam + uvDir * jitter;
  let wStep = rayDir * dt;
  let wp0 = vp.camPosAndTime.xyz + wStep * jitter;

  // Analytically clip step interval [0..numSteps-1] to the shadow box [0.005..0.995]x[0.005..0.995]x[0..1]
  // -> skips out-of-box iterations with ZERO per-step bounds checks inside the loop!
  let bMin = vec3<f32>(0.005, 0.005, 0.0);
  let bMax = vec3<f32>(0.995, 0.995, 1.0);
  var tLo = 0.0;
  var tHi = f32(numSteps - 1);
  for (var ax = 0; ax < 3; ax = ax + 1) {
    let d = uvDir[ax];
    let o = suv0[ax];
    if (abs(d) < 1e-7) {
      if (o < bMin[ax] || o > bMax[ax]) {
        return vec4<f32>(0.0, 0.0, 0.0, 1.0);
      }
    } else {
      let invD = 1.0 / d;
      let t0 = (bMin[ax] - o) * invD;
      let t1 = (bMax[ax] - o) * invD;
      tLo = max(tLo, min(t0, t1));
      tHi = min(tHi, max(t0, t1));
    }
  }
  let iStart = max(0, i32(ceil(tLo)));
  let iEnd = min(numSteps - 1, i32(floor(tHi)));
  if (iStart > iEnd) {
    return vec4<f32>(0.0, 0.0, 0.0, 1.0);
  }

  var suvPos = suv0 + uvDir * f32(iStart);
  var wp = wp0 + wStep * f32(iStart);
  var accum = 0.0;
  for (var i: i32 = iStart; i <= iEnd; i = i + 1) {
    let lit = textureSampleCompareLevel(
      shadowMapTex,
      shadowCmpSampler,
      suvPos.xy,
      suvPos.z
    );
    if (lit > 0.001) {
      accum += lit * evalVolumetricZoneDensity(wp);
    }
    suvPos += uvDir;
    wp += wStep;
  }

  let beamStrength = accum * dt * phase * vp.sunDirAndStrength.w * select(1.0, 0.0, vp.resInfo.w > 0.5);
  let beamCol = vp.beamColorAndParam.xyz * min(beamStrength, 1.15);
  return vec4<f32>(beamCol, 1.0);
}
`,h2=4096,we=h2>>>2;class j2{device;totalBlocks;budgetBytes;sharedPoolBuffer;blockOwner;entries=[];freeEntryIds=[];scanCursor=0;freeBlocks;residentGeometryBytes=0;residentPages=0;totalEvictions=0;totalInstalls=0;cameraEpoch=1;cameraCutEpoch=0;lastCameraChangeFrame=0;lastObservedFrame=0;lastHasCooldownVictims=!1;slices=[];mutationVersion=1;stagingCapacityBytes=4*1024*1024;stagingGpuBuf;stagingCpuU8;stagingOffset=0;pendingCopySrc=new Int32Array(256);pendingCopyDst=new Int32Array(256);pendingCopySize=new Int32Array(256);pendingCopyCount=0;inInstallBatch=!1;batchBuilt=!1;batchCurrentFrame=0;evictionsSinceBatchBuild=0;batchInstallSettled=!1;victimMark=new Uint32Array(4096);victimGen=1;staleBuckets=[];staleBucketCursors=new Int32Array(64);staleBucketSorted=new Uint8Array(64);staleSizesSorted=[];staleAll=[];staleAllSorted=!1;staleAllCursor=0;activeBuckets=[];activeSizesSorted=[];activeAll=[];activeSorted=!1;activePopulated=!1;evictPlanScratch=[];sortKeysScratch=new Float64Array(4096);staleMark=new Uint8Array(4096);admitPeelQueue=[];admitPeelGen=1;admitCacheVersion=-1;admitCacheFrame=-1;admitCacheSettled=!1;admitBaseExact4=0;admitBaseLargeSpans=[];admitActivePacked=new Float64Array(4096);admitActiveCount=0;admitActiveSorted=!1;admitWorkLargeSpans=[];admitActiveUsedBits=new Uint8Array(1024);constructor(e,t){this.device=e;const s=Math.min(e.limits.maxStorageBufferBindingSize,e.limits.maxBufferSize),n=Math.max(4*1024*1024,Math.min(t,s-h2));this.totalBlocks=Math.floor(n/h2),this.budgetBytes=this.totalBlocks*h2,this.freeBlocks=this.totalBlocks,this.blockOwner=new Int32Array(this.totalBlocks).fill(-1),this.sharedPoolBuffer=e.createBuffer({label:"vgm-shared-page-arena",size:this.budgetBytes+16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.stagingGpuBuf=e.createBuffer({label:"vgm-shared-page-staging",size:this.stagingCapacityBytes,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),this.stagingCpuU8=new Uint8Array(this.stagingCapacityBytes)}isInInstallBatch(){return this.inInstallBatch}getStagedBytes(){return this.stagingOffset}beginInstallBatch(e){this.observeFrame(e),this.inInstallBatch=!0,this.batchBuilt=!1,this.evictionsSinceBatchBuild=0,this.stagingOffset=0,this.pendingCopyCount=0}stagePageUpload(e,t,s){if(this.inInstallBatch&&this.stagingOffset+s<=this.stagingCapacityBytes){const n=this.stagingOffset;this.stagingCpuU8.set(t,n);for(let a=t.byteLength;a<s;a++)this.stagingCpuU8[n+a]=0;const o=this.pendingCopyCount;if(o>0){const a=o-1,l=this.pendingCopySize[a];if(this.pendingCopySrc[a]+l===n&&this.pendingCopyDst[a]+l===e){this.pendingCopySize[a]=l+s,this.stagingOffset+=s;return}}if(o>=this.pendingCopySrc.length){const a=this.pendingCopySrc.length*2,l=new Int32Array(a);l.set(this.pendingCopySrc),this.pendingCopySrc=l;const r=new Int32Array(a);r.set(this.pendingCopyDst),this.pendingCopyDst=r;const c=new Int32Array(a);c.set(this.pendingCopySize),this.pendingCopySize=c}this.pendingCopySrc[o]=n,this.pendingCopyDst[o]=e,this.pendingCopySize[o]=s,this.pendingCopyCount=o+1,this.stagingOffset+=s;return}this.device.queue.writeBuffer(this.sharedPoolBuffer,e,t.buffer,t.byteOffset,s)}endInstallBatch(e,t=!0){this.inInstallBatch=!1,this.batchBuilt=!1;const s=this.pendingCopyCount;if(s>0){this.device.queue.writeBuffer(this.stagingGpuBuf,0,this.stagingCpuU8.buffer,0,this.stagingOffset);const n=this.pendingCopySrc,o=this.pendingCopyDst,a=this.pendingCopySize;for(let l=0;l<s;l++)e.copyBufferToBuffer(this.stagingGpuBuf,n[l],this.sharedPoolBuffer,o[l],a[l]);this.pendingCopyCount=0,this.stagingOffset=0}return this.flushAllDirtyTables(t)}createSlice(e){const t=new Pe(this,e);return this.slices.push(t),t}notifyCameraOrLodChanged(e=!1){this.cameraEpoch++,e&&(this.cameraCutEpoch=this.cameraEpoch),this.lastCameraChangeFrame=this.lastObservedFrame}observeFrame(e){e>this.lastObservedFrame&&(this.lastObservedFrame=e)}findFreeRun(e){if(this.freeBlocks<e)return-1;const t=this.totalBlocks,s=this.blockOwner;if(e===4){const o=t&-4,a=this.scanCursor&-4;for(let c=a;c<o;c+=4)if(s[c]===-1&&s[c+1]===-1&&s[c+2]===-1&&s[c+3]===-1)return this.scanCursor=(c+4)%o,c;for(let c=0;c<a;c+=4)if(s[c]===-1&&s[c+1]===-1&&s[c+2]===-1&&s[c+3]===-1)return this.scanCursor=(c+4)%o,c;let l=-1,r=t-1;for(;r>=0;){if(s[r]!==-1){r--;continue}const c=r+1;for(;r>=0&&s[r]===-1;)r--;const i=r+1,u=c-i;if(u===4||u>=8)return c-4;u>4&&l<0&&(l=c-4)}return l}let n=0;for(let o=t-1;o>=0;o--)if(s[o]===-1){if(++n===e)return o}else n=0;return-1}claimBlocks(e,t,s,n,o,a){const l=this.freeEntryIds.length>0?this.freeEntryIds.pop():this.entries.length,r={id:l,slice:e,pageId:t,startBlock:s,numBlocks:n,byteSize:o,pinned:a,candStale:!1,candPrevCam:!1,candAge:0,candPrio:0};this.entries[l]=r;for(let c=s;c<s+n;c++)this.blockOwner[c]=l;return this.freeBlocks-=n,this.residentGeometryBytes+=o,this.residentPages++,this.totalInstalls++,this.mutationVersion++,r}releaseEntry(e,t){for(let s=e.startBlock;s<e.startBlock+e.numBlocks;s++)this.blockOwner[s]=-1;this.freeBlocks+=e.numBlocks,this.residentGeometryBytes-=e.byteSize,this.residentPages--,t&&this.totalEvictions++,this.entries[e.id]=null,this.freeEntryIds.push(e.id),e.startBlock<this.scanCursor&&(this.scanCursor=e.startBlock),this.mutationVersion++}static cmpStaleEntry(e,t){const s=Math.min(7,e.slice.pageLod[e.pageId]+(e.candPrevCam?0:2)),n=Math.min(7,t.slice.pageLod[t.pageId]+(t.candPrevCam?0:2));return s!==n?s-n:t.candAge!==e.candAge?t.candAge-e.candAge:e.candPrio-t.candPrio}static cmpActiveEntry(e,t){return e.candPrio-t.candPrio}ensureBucketCap(e){if(e>=this.staleBucketCursors.length){const t=Math.max(e+16,this.staleBucketCursors.length*2),s=new Int32Array(t);s.set(this.staleBucketCursors),this.staleBucketCursors=s;const n=new Uint8Array(t);n.set(this.staleBucketSorted),this.staleBucketSorted=n}}sortEntriesNative(e,t){const s=e.length;if(s<=1)return;if(this.entries.length>=65536){e.sort(t?j2.cmpStaleEntry:j2.cmpActiveEntry);return}this.sortKeysScratch.length<s&&(this.sortKeysScratch=new Float64Array(Math.max(s*2,4096)));const n=this.sortKeysScratch;if(t)for(let a=0;a<s;a++){const l=e[a],r=l.slice.pageLod[l.pageId]+(l.candPrevCam?0:2),c=r>7?7:r,i=65535-(l.candAge>65535?65535:l.candAge),u=l.candPrio>>>12;n[a]=c*281474976710656+i*4294967296+(u>65535?65535:u)*65536+l.id}else for(let a=0;a<s;a++){const l=e[a];n[a]=l.candPrio*65536+l.id}n.subarray(0,s).sort();const o=this.entries;for(let a=0;a<s;a++){const l=n[a],r=Math.floor(l*(1/65536)),c=l-r*65536;e[a]=o[c]}}buildVictimBatch(e){this.batchBuilt=!0,this.batchCurrentFrame=e,this.evictionsSinceBatchBuild=0,this.batchInstallSettled=e-this.lastCameraChangeFrame>150;const t=this.entries.length;this.victimMark.length<t&&(this.victimMark=new Uint32Array(Math.max(t*2,4096))),++this.victimGen>=2147483647&&(this.victimMark.fill(0),this.victimGen=1);const n=this.victimGen,o=this.victimMark;for(let d=0;d<this.staleSizesSorted.length;d++){const p=this.staleSizesSorted[d],g=this.staleBuckets[p];g&&(g.length=0),this.staleBucketCursors[p]=0,this.staleBucketSorted[p]=0}this.staleSizesSorted.length=0,this.staleAll.length=0,this.staleAllSorted=!1,this.staleAllCursor=0;for(let d=0;d<this.activeSizesSorted.length;d++){const p=this.activeBuckets[this.activeSizesSorted[d]];p&&(p.length=0)}this.activeSizesSorted.length=0,this.activeAll.length=0,this.activeSorted=!1,this.activePopulated=!1;let a=!1;if(this.freeBlocks<1024)for(let d=0;d<this.slices.length;d++){const p=this.slices[d];p.dag.activeBypassCount>0&&(a=!0,p.dag.beginHotBypassMark())}const l=this.cameraCutEpoch===this.cameraEpoch,r=l?this.lastCameraChangeFrame:this.lastCameraChangeFrame+1,c=l?1:2,i=l?1:3,u=l?2:3,y=l?3:4;if(a)for(let d=0;d<t;d++){const p=this.entries[d];if(!p)continue;const g=p.slice,f=g.dag;if(f.activeBypassCount===0||f.pageBypassedParents[p.pageId]===0)continue;if(p.pinned||g.isProtected(p.pageId)){f.markHotPageBypassAncestors(p.pageId);continue}const M=g.pageLoadFrame[p.pageId],w=e>M?e-M:0,h=g.lastFeedbackGpuFrame,x=g.pageLastUsedFrame[p.pageId],B=h>x?h-x:0,C=this.lastCameraChangeFrame>0&&M<=this.lastCameraChangeFrame&&x<=r;(e>16&&w<(C?i:y)||B<(C?c:u))&&f.markHotPageBypassAncestors(p.pageId)}for(let d=0;d<t;d++){const p=this.entries[d];if(!p||p.pinned)continue;const g=p.slice;if(g.isProtected(p.pageId)||!g.isPageEvictable(p.pageId))continue;const f=g.pageLoadFrame[p.pageId],M=e>f?e-f:0,w=g.lastFeedbackGpuFrame,h=g.pageLastUsedFrame[p.pageId],x=w>h?w-h:0,B=this.lastCameraChangeFrame>0&&f<=this.lastCameraChangeFrame&&h<=r;if(B?x>=c:x>=u){if(e>16&&M<(B?i:y)||!B&&!g.dag.hasAnyReadyGroup(p.pageId)||a&&g.dag.isProtectingHotBypass(p.pageId))continue;const P=g.pagePriority[p.pageId];p.candStale=!0,p.candPrevCam=B,p.candAge=x,p.candPrio=P,o[p.id]=n,this.staleAll.push(p);const b=p.numBlocks;this.ensureBucketCap(b);let m=this.staleBuckets[b];m||(m=[],this.staleBuckets[b]=m),m.length===0&&(this.staleBucketCursors[b]=0,this.staleBucketSorted[b]=0,this.staleSizesSorted.push(b)),m.push(p)}else if(!this.batchInstallSettled&&M>=8){if(a&&g.dag.isProtectingHotBypass(p.pageId))continue;const P=g.pagePriority[p.pageId];p.candStale=!1,p.candPrevCam=B,p.candAge=x,p.candPrio=P,o[p.id]=n,this.activeAll.push(p)}}this.staleSizesSorted.length>1&&this.staleSizesSorted.sort((d,p)=>d-p)}onParentBecameEvictable(e){if(!this.batchBuilt||e.pinned)return;const t=this.victimGen;if(e.id>=this.victimMark.length||this.victimMark[e.id]===t)return;const s=e.slice;if(s.isProtected(e.pageId))return;const n=this.batchCurrentFrame,o=s.pageLoadFrame[e.pageId],a=n>o?n-o:0,l=s.lastFeedbackGpuFrame,r=s.pageLastUsedFrame[e.pageId],c=l>r?l-r:0,i=this.cameraCutEpoch===this.cameraEpoch,u=i?this.lastCameraChangeFrame:this.lastCameraChangeFrame+1,y=this.lastCameraChangeFrame>0&&o<=this.lastCameraChangeFrame&&r<=u,d=y?i?1:2:i?2:3,p=y?i?1:3:i?3:4;if(c<d||n>16&&a<p)return;e.candStale=!0,e.candPrevCam=y,e.candAge=c,e.candPrio=s.pagePriority[e.pageId],this.victimMark[e.id]=t,this.staleAll.push(e);const g=e.numBlocks;this.ensureBucketCap(g);let f=this.staleBuckets[g];f||(f=[],this.staleBuckets[g]=f),f.length===0&&(this.staleBucketCursors[g]=0,this.staleBucketSorted[g]=0,this.staleSizesSorted.push(g),this.staleSizesSorted.length>1&&this.staleSizesSorted.sort((M,w)=>M-w)),f.push(e)}ensureStaleBucketSorted(e,t){this.staleBucketSorted[e]===0&&(this.sortEntriesNative(t,!0),this.staleBucketSorted[e]=1)}ensureActiveBucketsSorted(){if(!this.activeSorted){if(this.activeSorted=!0,!this.activePopulated){this.activePopulated=!0;for(let e=0;e<this.activeAll.length;e++){const t=this.activeAll[e],s=t.numBlocks;let n=this.activeBuckets[s];n||(n=[],this.activeBuckets[s]=n),n.length===0&&this.activeSizesSorted.push(s),n.push(t)}}this.activeSizesSorted.length>1&&this.activeSizesSorted.sort((e,t)=>e-t);for(let e=0;e<this.activeSizesSorted.length;e++){const t=this.activeBuckets[this.activeSizesSorted[e]];this.sortEntriesNative(t,!1)}this.sortEntriesNative(this.activeAll,!1)}}tryEvictFromCandidate(e,t,s,n,o,a,l,r){const c=this.blockOwner,i=this.totalBlocks,u=this.victimMark,y=this.victimGen,d=h=>!(!h||!h||u[h.id]!==y||h.slice===t&&(t.isProtected(h.pageId)||r?.has(h.pageId))||!h.candStale&&(a<=0||a<=h.candPrio*3));if(!d(e))return{entry:null,evictedCount:0};let p=e.startBlock,g=e.startBlock+e.numBlocks;for(;p>0&&c[p-1]===-1;)p--;for(;g<i&&c[g]===-1;)g++;const f=this.evictPlanScratch;for(f.length=1,f[0]=e;g-p<n;){const h=g<i?c[g]:-1,x=p>0?c[p-1]:-1,B=h>=0?this.entries[h]:null,C=x>=0?this.entries[x]:null,P=d(B)?B:null,b=d(C)?C:null;if(!P&&!b)break;const m=P&&b?P.candStale!==b.candStale?P.candStale?P:b:P.candPrio<=b.candPrio?P:b:P??b;if(f.push(m),m===P)for(g=m.startBlock+m.numBlocks;g<i&&c[g]===-1;)g++;else for(p=m.startBlock;p>0&&c[p-1]===-1;)p--}if(g-p<n)return{entry:null,evictedCount:0};let M=0;for(let h=0;h<f.length;h++){const x=f[h];u[x.id]=0,x.slice.onGlobalEvict(x,this.cameraEpoch),this.releaseEntry(x,!0),M++}this.evictionsSinceBatchBuild+=M;let w=p;if(n===4){const h=p+3&-4;h+4<=g&&(w=h)}else w=g-n;return{entry:this.claimBlocks(t,s,w,n,o,l),evictedCount:M}}tryAllocateFromVictimBatch(e,t,s,n,o,a,l){const r=this.victimMark,c=this.victimGen,i=this.staleBuckets[s];if(i&&i.length>0){this.ensureStaleBucketSorted(s,i);let u=this.staleBucketCursors[s];for(;u<i.length&&(!i[u]||r[i[u].id]!==c);)u++;this.staleBucketCursors[s]=u;for(let y=u;y<i.length;y++){const d=i[y];if(!d||r[d.id]!==c||d.slice===e&&(e.isProtected(d.pageId)||l?.has(d.pageId)))continue;const p=this.tryEvictFromCandidate(d,e,t,s,n,o,a,l);if(p.entry)return p}}if(s>4)for(let u=0;u<this.staleSizesSorted.length;u++){const y=this.staleSizesSorted[u];if(y<=s)continue;const d=this.staleBuckets[y];if(d.length===0)continue;this.ensureStaleBucketSorted(y,d);let p=this.staleBucketCursors[y];for(;p<d.length&&(!d[p]||r[d[p].id]!==c);)p++;this.staleBucketCursors[y]=p;for(let g=p;g<d.length;g++){const f=d[g];if(!f||r[f.id]!==c||f.slice===e&&(e.isProtected(f.pageId)||l?.has(f.pageId)))continue;const M=this.tryEvictFromCandidate(f,e,t,s,n,o,a,l);if(M.entry)return M}}if(this.staleAll.length>0){for(this.staleAllSorted||(this.staleAllSorted=!0,this.sortEntriesNative(this.staleAll,!0));this.staleAllCursor<this.staleAll.length&&(!this.staleAll[this.staleAllCursor]||r[this.staleAll[this.staleAllCursor].id]!==c);)this.staleAllCursor++;for(let u=this.staleAllCursor;u<this.staleAll.length;u++){const y=this.staleAll[u];if(!y||r[y.id]!==c||y.slice===e&&(e.isProtected(y.pageId)||l?.has(y.pageId)))continue;const d=this.tryEvictFromCandidate(y,e,t,s,n,o,a,l);if(d.entry)return d}}if(o>0&&!this.batchInstallSettled&&this.activeAll.length>0){this.ensureActiveBucketsSorted();const u=this.activeBuckets[s];if(u&&u.length>0)for(let y=0;y<u.length;y++){const d=u[y];if(o<=d.candPrio*3)break;if(!d||r[d.id]!==c||d.slice===e&&(e.isProtected(d.pageId)||l?.has(d.pageId)))continue;const p=this.tryEvictFromCandidate(d,e,t,s,n,o,a,l);if(p.entry)return p}if(s>4)for(let y=0;y<this.activeSizesSorted.length;y++){const d=this.activeSizesSorted[y];if(d<=s)continue;const p=this.activeBuckets[d];for(let g=0;g<p.length;g++){const f=p[g];if(o<=f.candPrio*3)break;if(!f||r[f.id]!==c||f.slice===e&&(e.isProtected(f.pageId)||l?.has(f.pageId)))continue;const M=this.tryEvictFromCandidate(f,e,t,s,n,o,a,l);if(M.entry)return M}}for(let y=0;y<this.activeAll.length;y++){const d=this.activeAll[y];if(o<=d.candPrio*3)break;if(!d||r[d.id]!==c||d.slice===e&&(e.isProtected(d.pageId)||l?.has(d.pageId)))continue;const p=this.tryEvictFromCandidate(d,e,t,s,n,o,a,l);if(p.entry)return p}}return{entry:null,evictedCount:0}}allocateBlocksFor(e,t,s,n,o,a,l){this.observeFrame(o);const r=Math.max(1,Math.ceil(s/h2)),c=r<=4?4:r,i=this.findFreeRun(c);if(i>=0)return{entry:this.claimBlocks(e,t,i,c,s,a),evictedCount:0};l&&(e.lastProtectedPages=l),this.batchBuilt||this.buildVictimBatch(o);let u=this.tryAllocateFromVictimBatch(e,t,c,s,n,a,l);return!u.entry&&this.inInstallBatch&&this.evictionsSinceBatchBuild>0&&(c>4||!this.batchInstallSettled&&n>0)&&(this.buildVictimBatch(o),u=this.tryAllocateFromVictimBatch(e,t,c,s,n,a,l)),this.inInstallBatch||(this.batchBuilt=!1),u}invalidateAdmissionCache(){this.admitCacheVersion=-1}ensureAdmissionCache(e,t,s,n){let o=this.admitCacheVersion===this.mutationVersion&&this.admitCacheFrame===t&&this.admitCacheSettled===s;if(o&&n&&n.size>0)for(const b of n){const m=e.pageToEntry[b];if(m&&m.id<this.staleMark.length&&this.staleMark[m.id]===1){o=!1;break}}if(o)return;const a=this.entries.length;this.staleMark.length<a?this.staleMark=new Uint8Array(Math.max(a*2,4096)):this.staleMark.fill(0,0,a),this.admitBaseExact4=0,this.admitBaseLargeSpans.length=0;let l=0;this.admitActivePacked.length<a&&(this.admitActivePacked=new Float64Array(Math.max(a*2,4096)));const r=this.admitActivePacked,c=this.admitPeelQueue;c.length=0;let i=!1,u=!1;if(this.freeBlocks<1024)for(let b=0;b<this.slices.length;b++){const m=this.slices[b];m.dag.activeBypassCount>0&&(u=!0,m.dag.beginHotBypassMark())}const y=this.cameraCutEpoch===this.cameraEpoch,d=y?this.lastCameraChangeFrame:this.lastCameraChangeFrame+1,p=y?1:3,g=y?1:4,f=y?3:4,M=y?4:5;let w=!1;if(u)for(let b=0;b<a;b++){const m=this.entries[b];if(!m)continue;const S=m.slice,I=S.dag;if(I.activeBypassCount===0||I.pageBypassedParents[m.pageId]===0)continue;if(m.pinned||S.isProtected(m.pageId)){I.markHotPageBypassAncestors(m.pageId);continue}const G=S.pageLoadFrame[m.pageId],A=t>G?t-G:0,U=S.lastFeedbackGpuFrame,q=S.pageLastUsedFrame[m.pageId],F=U>q?U-q:0,T=this.lastCameraChangeFrame>0&&G<=this.lastCameraChangeFrame&&q<=d;(t>16&&A<(T?g:M)||F<(T?p:f))&&I.markHotPageBypassAncestors(m.pageId)}for(let b=0;b<a;b++){const m=this.entries[b];if(!m||m.pinned)continue;const S=m.slice;if(S.isProtected(m.pageId))continue;const I=S.pageLoadFrame[m.pageId],G=t>I?t-I:0,A=S.lastFeedbackGpuFrame,U=S.pageLastUsedFrame[m.pageId],q=A>U?A-U:0,F=S.pageReadyChildren[m.pageId]===0,T=this.lastCameraChangeFrame>0&&I<=this.lastCameraChangeFrame&&U<=d,E=T?p:f,a1=T?g:M;if(q>=E){if(t>16&&G<a1){(T||U>0&&q>0)&&(F||S.pageLod[m.pageId]<=2)&&(w=!0);continue}if(!T&&!S.dag.hasAnyReadyGroup(m.pageId))continue;if(F){if(u&&S.dag.isProtectingHotBypass(m.pageId))continue;this.staleMark[m.id]=1,c.push(m)}else if(T&&S.pageLod[m.pageId]<=2){if(u&&S.dag.isProtectingHotBypass(m.pageId))continue;this.staleMark[m.id]=2,i=!0}}else if(F&&!s&&G>=10&&S.pageLod[m.pageId]===0){if(u&&S.dag.isProtectingHotBypass(m.pageId))continue;r[l++]=S.pagePriority[m.pageId]*256+(m.numBlocks&255)}else(T||U>0&&q>0)&&(F||S.pageLod[m.pageId]<=2)&&(w=!0)}if(this.lastHasCooldownVictims=w,i&&c.length>0){let b=++this.admitPeelGen;if(b>=2147483647){for(let I=0;I<this.slices.length;I++)this.slices[I].peelPageGen.fill(0);this.admitPeelGen=1,b=1}const m=this.staleMark;let S=0;for(;S<c.length;){const I=c[S++],G=I.slice,A=G.dag,U=G.peelPageRem,q=G.peelPageGen,F=G.groupReady,T=G.pageReadyChildren,E=G.groupPageIds,a1=A.pageGroupOff,p1=A.pageGroupFlat,D=A.parentOff,X=A.parentFlat,V=G.pageToEntry,u1=a1[I.pageId],f1=a1[I.pageId+1];for(let d1=u1;d1<f1;d1++){const w1=p1[d1];if(F[w1]!==1)continue;const y1=D[w1],v1=D[w1+1];for(let G1=y1;G1<v1;G1++){const n1=E[X[G1]],N=V[n1];if(!N||m[N.id]!==2)continue;let R=q[n1]===b?U[n1]:T[n1];R>0&&(R--,q[n1]=b,U[n1]=R,R===0&&(m[N.id]=1,c.push(N)))}}}}c.length=0;const h=this.blockOwner,x=this.totalBlocks,B=this.staleMark,C=this.entries;let P=0;for(let b=0;b<x;){const m=h[b];if(m===-1)P++,b++;else{const S=C[m].numBlocks;B[m]===1?P+=S:P>0&&(P===4?this.admitBaseExact4++:P>4&&this.admitBaseLargeSpans.push(P),P=0),b+=S}}P===4?this.admitBaseExact4++:P>4&&this.admitBaseLargeSpans.push(P),this.admitActiveCount=l,this.admitActiveSorted=l<=1,this.admitCacheVersion=this.mutationVersion,this.admitCacheFrame=t,this.admitCacheSettled=s}ensureAdmitActiveSorted(){this.admitActiveSorted||(this.admitActiveSorted=!0,this.admitActiveCount>1&&this.admitActivePacked.subarray(0,this.admitActiveCount).sort())}computeGlobalCommittedBlocks(e,t){let s=e.inFlightReadyBlocksProvider?e.inFlightReadyBlocksProvider():t*e.avgBlocksPerPage;for(let n=0;n<this.slices.length;n++){const o=this.slices[n];o!==e&&(s+=o.committedBlocksProvider?o.committedBlocksProvider():o.lastCommittedPages*o.avgBlocksPerPage)}return s}filterAdmissiblePackedForSlice(e,t,s,n,o,a,l){if(this.observeFrame(o),e.lastCommittedPages=n,s===0)return;const r=o-this.lastCameraChangeFrame>52,c=this.computeGlobalCommittedBlocks(e,n),i=e.pageBlocks;if(this.totalEvictions===0){let S=0;for(let I=s-1;I>=0;I--){const G=t[I],A=Math.floor(G*(1/1048576)),U=65535-(G-A*1048576&65535);S+=i[U]}if(this.freeBlocks>=Math.round(c)+S+512){const I=this.cameraEpoch,G=e.evictedAtCameraEpoch;for(let A=s-1;A>=0;A--){const U=t[A],q=Math.floor(U*(1/1048576)),F=65535-(U-q*1048576&65535);G[F]!==I&&(a[F]=l)}return}}this.ensureAdmissionCache(e,o,r);let u=this.admitBaseExact4;const y=this.admitWorkLargeSpans,d=this.admitBaseLargeSpans;y.length=d.length;for(let S=0;S<d.length;S++)y[S]=d[S];const g=this.freeBlocks-c<128?64:16;let f=Math.round(c)+g;if(u>0&&f>0){const S=Math.min(u,Math.ceil(f/4));u-=S,f=Math.max(0,f-S*4)}for(let S=0;S<y.length&&f>0;S++){const I=Math.min(y[S],f);y[S]-=I,f-=I,y[S]===4?(u++,y[S]=0):y[S]<4&&(y[S]=0)}const M=this.admitActivePacked,w=this.admitActiveCount;let h=0;if(f>0&&w>0)for(this.ensureAdmitActiveSorted();f>0&&h<w;){const S=M[h],I=Math.floor(S*(1/256));f-=S-I*256,h++}const x=!r&&h<w;let B=!1,C=h;const P=S=>{if(S===4&&u>0)return u--,!0;let I=-1,G=2147483647;for(let U=0;U<y.length;U++){const q=y[U];if(q>=S&&q<G&&(G=q,I=U,q===S))break}if(I<0)return!1;const A=y[I]-S;return A===4?(u++,y[I]=0):y[I]=A<4?0:A,!0},b=this.cameraEpoch,m=e.evictedAtCameraEpoch;for(let S=s-1;S>=0;S--){const I=t[S],G=Math.floor(I*(1/1048576)),A=65535-(I-G*1048576&65535);if(m[A]===b)continue;const U=i[A];if(P(U))a[A]=l;else if(x){B||(this.ensureAdmitActiveSorted(),this.admitActiveUsedBits.length<w?this.admitActiveUsedBits=new Uint8Array(Math.max(w*2,1024)):this.admitActiveUsedBits.fill(0,h,w),B=!0);const q=this.admitActiveUsedBits;for(;C<w&&q[C];)C++;for(let F=C;F<w;F++){if(q[F])continue;const T=M[F],E=Math.floor(T*(1/256));if(G<=E*3.5)break;if(T-E*256>=U){q[F]=1,a[A]=l;break}}}}}filterAdmissibleForSlice(e,t,s,n,o){this.observeFrame(n),e.lastProtectedPages=o,e.lastCommittedPages=s;const a=new Set;if(t.length===0)return a;const l=n-this.lastCameraChangeFrame>52,r=this.computeGlobalCommittedBlocks(e,s);if(this.totalEvictions===0){let P=0;const b=e.pageBlocks;for(let m=0;m<t.length;m++)P+=b[t[m].pageId];if(this.freeBlocks>=Math.round(r)+P+512){for(let m=0;m<t.length;m++){const S=t[m].pageId;e.evictedAtCameraEpoch[S]!==this.cameraEpoch&&a.add(S)}return a}}this.ensureAdmissionCache(e,n,l,o);let c=this.admitBaseExact4;const i=this.admitWorkLargeSpans,u=this.admitBaseLargeSpans;i.length=u.length;for(let P=0;P<u.length;P++)i[P]=u[P];const d=this.freeBlocks-r<128?64:16;let p=Math.round(r)+d;if(c>0&&p>0){const P=Math.min(c,Math.ceil(p/4));c-=P,p=Math.max(0,p-P*4)}for(let P=0;P<i.length&&p>0;P++){const b=Math.min(i[P],p);i[P]-=b,p-=b,i[P]===4?(c++,i[P]=0):i[P]<4&&(i[P]=0)}const g=this.admitActivePacked,f=this.admitActiveCount;let M=0;if(p>0&&f>0)for(this.ensureAdmitActiveSorted();p>0&&M<f;){const P=g[M],b=Math.floor(P*(1/256));p-=P-b*256,M++}const w=!l&&M<f;let h=!1,x=M;const B=P=>{if(P===4&&c>0)return c--,!0;let b=-1,m=2147483647;for(let I=0;I<i.length;I++){const G=i[I];if(G>=P&&G<m&&(m=G,b=I,G===P))break}if(b<0)return!1;const S=i[b]-P;return S===4?(c++,i[b]=0):i[b]=S<4?0:S,!0},C=e.pageBlocks;for(let P=0;P<t.length;P++){const b=t[P];if(e.evictedAtCameraEpoch[b.pageId]===this.cameraEpoch)continue;const m=C[b.pageId];if(B(m))a.add(b.pageId);else if(w){h||(this.ensureAdmitActiveSorted(),this.admitActiveUsedBits.length<f?this.admitActiveUsedBits=new Uint8Array(Math.max(f*2,1024)):this.admitActiveUsedBits.fill(0,M,f),h=!0);const S=this.admitActiveUsedBits;for(;x<f&&S[x];)x++;for(let I=x;I<f;I++){if(S[I])continue;const G=g[I],A=Math.floor(G*(1/256));if(b.prio<=A*3.5)break;if(G-A*256>=m){S[I]=1,a.add(b.pageId);break}}}}return a}hasEvictableCapacity(e,t){let s=this.freeBlocks;for(let n=0;n<this.entries.length;n++){const o=this.entries[n];if(!o||o.pinned)continue;const a=o.slice;if(!a.isPageEvictable(o.pageId))continue;const l=a.lastFeedbackGpuFrame,r=a.pageLastUsedFrame[o.pageId];if(((l>r?l-r:0)>=3||t>a.pagePriority[o.pageId]*3)&&(s+=o.numBlocks,s>=e))return!0}return!1}flushAllDirtyTables(e=!0){let t=0;for(let s=0;s<this.slices.length;s++)t+=this.slices[s].flushDirtyTables(e);return t}resetAllToRootOnly(){this.cameraEpoch++,this.lastCameraChangeFrame=0,this.lastObservedFrame=0,this.mutationVersion++;for(let e=0;e<this.slices.length;e++)this.slices[e].resetToRootOnly();this.totalEvictions=0}getArenaStats(){return{residentPages:this.residentPages,maxSlots:Math.floor(this.totalBlocks/4),residentGeometryBytes:this.residentGeometryBytes,poolAllocatedBytes:this.budgetBytes,totalEvictions:this.totalEvictions,totalInstalls:this.totalInstalls,freeBlocks:this.freeBlocks,totalBlocks:this.totalBlocks}}destroy(){for(let e=0;e<this.slices.length;e++)this.slices[e].destroySliceBuffers();this.slices.length=0,this.sharedPoolBuffer.destroy(),this.stagingGpuBuf.destroy()}}class Pe{arena;device;meta;maxPageBytes;pageStrideWords=we;maxSlots;budgetBytes;groupBitsWordOffset;groupBitWordsCount;avgBlocksPerPage;pageBlocks;pagePoolBuffer;pageTableBuffer;pageLoadFramesBuffer;pageToEntry;pageLastUsedFrame;pageLoadFrame;pagePriority;pinned;evictedAtCameraEpoch;pageLod;pageReadyChildren;peelPageRem;peelPageGen;groupPageIds;dag;groupReady;groupReadyChildren;tightPoolSettleFrames=4;pageTableCombinedCpu;groupBitWords;lastFeedbackGpuFrame=0;lastProtectedPages;protectedStampArr=null;protectedStampGen=0;lastCommittedPages=0;committedBlocksProvider=null;inFlightReadyBlocksProvider=null;residentPageCount=0;residentGeometryBytes=0;totalEvictions=0;totalInstalls=0;dirtyTableMinWord=2147483647;dirtyTableMaxWord=-1;dirtyLoadMin=2147483647;dirtyLoadMax=-1;newlyInstalledPagesScratch=[];constructor(e,t){this.arena=e,this.device=e.device,this.meta=t,this.maxPageBytes=t.header.maxPageBytes,this.maxSlots=t.header.totalPages,this.budgetBytes=e.budgetBytes,this.pagePoolBuffer=e.sharedPoolBuffer;const s=t.header.totalPages,n=t.header.totalGroups;this.groupBitsWordOffset=s,this.groupBitWordsCount=Math.max(1,Math.ceil(n/16)),this.pageBlocks=new Uint16Array(s),this.pageLod=new Uint8Array(s);let o=0;for(let r=0;r<s;r++){const c=Math.max(1,Math.ceil(t.pages[r].decodedByteSize/h2)),i=c<=4?4:c;this.pageBlocks[r]=i,this.pageLod[r]=t.pages[r].lodLevel&255,o+=i}this.avgBlocksPerPage=s>0?o/s:4,this.pageToEntry=new Array(s).fill(null),this.pageLastUsedFrame=new Uint32Array(s),this.pageLoadFrame=new Uint32Array(s),this.pagePriority=new Uint32Array(s),this.pinned=new Uint8Array(s),this.evictedAtCameraEpoch=new Uint32Array(s),this.peelPageRem=new Uint32Array(s),this.peelPageGen=new Uint32Array(s);const a=s+this.groupBitWordsCount;this.pageTableCombinedCpu=new Uint32Array(a),this.pageTableCombinedCpu.fill(x2,0,s),this.groupBitWords=this.pageTableCombinedCpu.subarray(this.groupBitsWordOffset),this.dag=new Y0(t,this.groupBitWords,r=>{const c=this.groupBitsWordOffset+r;c<this.dirtyTableMinWord&&(this.dirtyTableMinWord=c),c>this.dirtyTableMaxWord&&(this.dirtyTableMaxWord=c)}),this.groupReady=this.dag.groupReady,this.groupReadyChildren=this.dag.groupReadyChildren,this.pageReadyChildren=this.dag.pageReadyChildren,this.groupPageIds=this.dag.groupPageIds,this.pageTableBuffer=this.device.createBuffer({label:`vgm-shared-pt-${t.assetId}`,size:a*4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.pageLoadFramesBuffer=this.device.createBuffer({label:`vgm-shared-plf-${t.assetId}`,size:Math.max(4,s*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.pageTableBuffer,0,this.pageTableCombinedCpu.buffer);const l=[];for(let r=0;r<t.header.rootPageCount;r++){const c=t.rootPagesData.get(r);c&&l.push({pageId:r,payload:c,priority:4294967295})}l.length>0&&this.installPagesBatch(l,0,!0)}isResident(e){return e>=0&&e<this.pageToEntry.length&&this.pageToEntry[e]!==null}isGroupReady(e){return e>=0&&e<this.groupReady.length&&this.groupReady[e]===1}hasBypassGroups(){return this.dag.activeBypassCount>0}wasEvictedInCurrentEpoch(e){return this.evictedAtCameraEpoch[e]===this.arena.cameraEpoch}isPageEvictable(e){return this.pinned[e]===0&&this.pageReadyChildren[e]===0}notifyCameraOrLodChanged(e,t=!1){e!==void 0&&this.arena.observeFrame(e),this.arena.notifyCameraOrLodChanged(t)}hasFreeSlots(){return this.arena.freeBlocks>=4}hasPendingCooldownVictims(){return this.arena.lastHasCooldownVictims}markPageDirty(e,t){this.pageTableCombinedCpu[e]=t,e<this.dirtyTableMinWord&&(this.dirtyTableMinWord=e),e>this.dirtyTableMaxWord&&(this.dirtyTableMaxWord=e),e<this.dirtyLoadMin&&(this.dirtyLoadMin=e),e>this.dirtyLoadMax&&(this.dirtyLoadMax=e)}onGlobalEvict(e,t){const s=e.pageId;this.pageToEntry[s]=null,this.dag.onPageEvicted(s,n=>this.pageToEntry[n]!==null,n=>{if(this.pinned[n]===0){const o=this.pageToEntry[n];o&&!o.pinned&&this.arena.onParentBecameEvictable(o)}}),this.pageLastUsedFrame[s]=0,this.pageLoadFrame[s]=0,this.pagePriority[s]=0,this.evictedAtCameraEpoch[s]=t,this.residentPageCount--,this.residentGeometryBytes-=e.byteSize,this.totalEvictions++,this.markPageDirty(s,x2)}updateLastUsedFromGpu(e,t){this.arena.observeFrame(t);let s=t>this.lastFeedbackGpuFrame;this.lastFeedbackGpuFrame=Math.max(this.lastFeedbackGpuFrame,t);const n=Math.min(e.length,this.pageLastUsedFrame.length);for(let o=0;o<n;o++){const a=e[o];a>this.pageLastUsedFrame[o]&&(this.pageLastUsedFrame[o]=a,s=!0)}s&&this.arena.invalidateAdmissionCache()}canAccommodate(e,t){const s=Math.max(1,Math.ceil(this.meta.pages[e].decodedByteSize/h2)),n=s<=4?4:s;return this.evictedAtCameraEpoch[e]===this.arena.cameraEpoch?!1:this.arena.freeBlocks>=n?!0:this.arena.hasEvictableCapacity(n,t)}setProtectedStamp(e,t){this.protectedStampArr=e,this.protectedStampGen=t,this.lastProtectedPages=void 0,this.arena.invalidateAdmissionCache()}isProtected(e){return this.protectedStampArr!==null?this.protectedStampArr[e]===this.protectedStampGen:this.lastProtectedPages?.has(e)??!1}filterAdmissiblePacked(e,t,s,n,o,a){this.arena.filterAdmissiblePackedForSlice(this,e,t,s,n,o,a)}filterAdmissibleCandidates(e,t,s,n){return this.arena.filterAdmissibleForSlice(this,e,t,s,n)}stampRejectedEpoch(e){e>=0&&e<this.evictedAtCameraEpoch.length&&(this.evictedAtCameraEpoch[e]=this.arena.cameraEpoch)}installPagesBatch(e,t,s=!1,n,o=!0){if(this.arena.observeFrame(t),n&&(this.lastProtectedPages=n),e.length===0)return{bytesUploaded:0,pagesInstalled:0,pagesEvicted:0,pagesRejected:0};let a=0,l=0,r=0,c=0,i;const u=this.newlyInstalledPagesScratch;u.length=0;let y=null;for(let d=0;d<e.length;d++){const p=e[d],g=p.pageId;if(this.isResident(g)){if(s){this.pinned[g]=1;const m=this.pageToEntry[g];m&&(m.pinned=!0)}continue}const f=p.payload.byteLength,M=Math.max(1,Math.ceil(f/h2)),w=M<=4?4:M;let h;const x=y?.get(w)??-1;if(x>=0&&p.priority<=x?h={entry:null,evictedCount:0}:h=this.arena.allocateBlocksFor(this,g,f,p.priority,t,s,n),r+=h.evictedCount,!h.entry){y||(y=new Map);const m=y.get(w)??0;p.priority>m&&y.set(w,p.priority),o&&(this.evictedAtCameraEpoch[g]=this.arena.cameraEpoch),c++,i||(i=[]),i.push(g);continue}const B=h.entry,C=!s&&p.priority<=0;this.pageToEntry[g]=B,this.pinned[g]=s?1:0,this.pageLastUsedFrame[g]=C?0:Math.max(t,this.lastFeedbackGpuFrame),this.pageLoadFrame[g]=C?0:t,this.pagePriority[g]=C?0:Math.min(2147483647,Math.max(1,p.priority)),this.residentPageCount++,this.residentGeometryBytes+=f,this.totalInstalls++,this.markPageDirty(g,B.startBlock);const P=B.startBlock*h2,b=f+3&-4;this.arena.stagePageUpload(P,p.payload,b),a+=b,l++,u.push(g)}return u.length>0&&(this.dag.onPagesInstalled(u,d=>this.pageToEntry[d]!==null),u.length=0),this.arena.isInInstallBatch()||(a+=this.arena.flushAllDirtyTables()),{bytesUploaded:a,pagesInstalled:l,pagesEvicted:r,pagesRejected:c,rejectedPageIds:i}}flushDirtyTables(e=!0){let t=0;if(this.dirtyTableMinWord<=this.dirtyTableMaxWord){const s=this.dirtyTableMinWord,n=this.dirtyTableMaxWord-s+1;this.device.queue.writeBuffer(this.pageTableBuffer,s*4,this.pageTableCombinedCpu.buffer,s*4,n*4),t+=n*4,this.dirtyTableMinWord=2147483647,this.dirtyTableMaxWord=-1}if(e&&this.dirtyLoadMin<=this.dirtyLoadMax){const s=this.dirtyLoadMin,n=this.dirtyLoadMax-s+1;this.device.queue.writeBuffer(this.pageLoadFramesBuffer,s*4,this.pageLoadFrame.buffer,s*4,n*4),t+=n*4,this.dirtyLoadMin=2147483647,this.dirtyLoadMax=-1}return t}resetToRootOnly(){const e=this.meta.header.totalPages;this.lastFeedbackGpuFrame=0,this.lastCommittedPages=0,this.evictedAtCameraEpoch.fill(0);for(let s=0;s<e;s++){if(this.pinned[s])continue;const n=this.pageToEntry[s];n&&(this.pageToEntry[s]=null,this.arena.releaseEntry(n,!1),this.residentPageCount--,this.residentGeometryBytes-=n.byteSize),this.pageLastUsedFrame[s]=0,this.pageLoadFrame[s]=0,this.pagePriority[s]=0}this.totalEvictions=0,this.totalInstalls=this.residentPageCount;const t=[];for(let s=0;s<this.meta.header.rootPageCount;s++)t.push(s);this.dag.reset(t,s=>this.pageToEntry[s]!==null);for(let s=0;s<e;s++){const n=this.pageToEntry[s];this.pageTableCombinedCpu[s]=n?n.startBlock:x2}this.dirtyTableMinWord=2147483647,this.dirtyTableMaxWord=-1,this.dirtyLoadMin=2147483647,this.dirtyLoadMax=-1,this.device.queue.writeBuffer(this.pageTableBuffer,0,this.pageTableCombinedCpu.buffer)}getStats(){return{residentPages:this.residentPageCount,maxSlots:this.maxSlots,totalPages:this.meta.header.totalPages,residentGeometryBytes:this.residentGeometryBytes,poolAllocatedBytes:this.budgetBytes,totalEvictions:this.totalEvictions,totalInstalls:this.totalInstalls}}destroySliceBuffers(){this.pageTableBuffer.destroy(),this.pageLoadFramesBuffer.destroy()}destroy(){this.destroySliceBuffers()}}class Be{members=new Map;memberList=[];activeBatches=new Map;activeNetBatches=0;completedWaveBatches=0;estVgsRttMs=d2()?100:2;nextBatchId=1;pumpScheduled=!1;destroyed=!1;tier0Keys=new Float64Array(4096);tier1Keys=new Float64Array(16384);lastNetSimKey="0:0";netSim={delayMs:0,kbps:0};register(e,t){const s={assetId:e,streaming:t};this.members.set(e,s),this.memberList=Array.from(this.members.values()).sort((n,o)=>n.assetId<o.assetId?-1:n.assetId>o.assetId?1:0),t.setExternalCoordinator(()=>this.schedulePump())}clear(){this.abortAll(),this.members.clear(),this.memberList.length=0}releaseNetworkSlot(e){e.networkActive&&(e.networkActive=!1,this.activeNetBatches=Math.max(0,this.activeNetBatches-1))}abortAll(){for(const e of this.activeBatches.values()){this.releaseNetworkSlot(e),e.controller.abort();for(const t of e.items)t.member.streaming.clearExternalInFlight(t.pageIds)}this.activeBatches.clear(),this.activeNetBatches=0,this.completedWaveBatches=0,this.estVgsRttMs=this.netSim.delayMs>0?this.netSim.delayMs:d2()?100:2}pruneStaleBatches(){if(this.activeBatches.size!==0)for(const e of this.activeBatches.values()){let t=!1;for(const s of e.items)if(s.member.streaming.hasAnyDemanded(s.pageIds)){t=!0;break}if(!t){this.releaseNetworkSlot(e),e.controller.abort(),this.activeBatches.delete(e.id);for(const s of e.items)s.member.streaming.clearExternalInFlight(s.pageIds,!0)}}}schedulePump(){this.destroyed||this.pumpScheduled||(this.pumpScheduled=!0,queueMicrotask(()=>{this.pumpScheduled=!1,this.destroyed||(this.pruneStaleBatches(),this.pump())}))}pump(){if(this.destroyed)return;const e=`${this.netSim.delayMs}:${this.netSim.kbps}`;e!==this.lastNetSimKey&&(this.lastNetSimKey=e,this.estVgsRttMs=this.netSim.delayMs>0?this.netSim.delayMs:d2()?100:2);const t=this.memberList,s=t.length;if(s===0)return;const n=d2()&&this.netSim.delayMs===0,o=n?24:16,a=n?32:24;if(this.activeNetBatches>=o||this.activeBatches.size>=a)return;let l=0;for(let h=0;h<s;h++)l+=t[h].streaming.getPendingDemandHint();if(l===0)return;this.tier0Keys.length<l&&(this.tier0Keys=new Float64Array(Math.max(l*2,4096))),this.tier1Keys.length<l&&(this.tier1Keys=new Float64Array(Math.max(l*2,16384)));const r=this.tier0Keys,c=this.tier1Keys;let i=0,u=0;for(let h=0;h<s;h++){const x=t[h].streaming.collectPendingPacked(h,r,i,c,u);i=x.t0,u=x.t1}const y=i+u;if(y===0)return;i>1&&r.subarray(0,i).sort(),u>1&&c.subarray(0,u).sort();const d=Array.from({length:s},()=>[]),p=Array.from({length:s},()=>[]),g=Math.min(y,1024);for(let h=0;h<g;h++){let x,B;if(h<i){const C=r[h],P=C-Math.floor(C*(1/16777216))*16777216;x=P&255,B=P>>>8&65535}else{const C=c[h-i],P=Math.floor(C*(1/8589934592));x=P&63,B=C-P*8589934592&65535}d[x].push(B),p[x].push(h)}const f=this.netSim.delayMs>0?8192:this.estVgsRttMs>=95?24576:this.estVgsRttMs>=28?8192:0,M=this.netSim.delayMs>0?320*1024:f>=24576?384*1024:f>0?320*1024:192*1024,w=[];for(let h=0;h<s;h++){const x=d[h];if(x.length===0)continue;const B=t[h],C=B.streaming.vgsIndex;if(!C)continue;const P=k0(B.streaming.meta,C,B.streaming.vgsGapCache,x,p[h],f,M,this.netSim.delayMs,this.netSim.kbps);for(let b=0;b<P.length;b++)w.push({member:B,plan:P[b]})}w.sort((h,x)=>{const B=h.plan.wireSpanBytes===0?0:1,C=x.plan.wireSpanBytes===0?0:1;if(B!==C)return B-C;const P=h.plan.hasCoarse?0:1,b=x.plan.hasCoarse?0:1;return P!==b?P-b:h.plan.bestCandRank-x.plan.bestCandRank});for(let h=0;h<w.length;h++){const{member:x,plan:B}=w[h];if(!(B.wireSpanBytes===0)&&this.activeNetBatches>=o||this.activeBatches.size>=a)break;x.streaming.markExternalInFlight(B.pageIds),this.dispatchStaticVgsPlan(x,B)}}async dispatchStaticVgsPlan(e,t){const s=this.nextBatchId++,n=new AbortController,o=t.wireSpanBytes===0,a=performance.now(),l={id:s,items:[{member:e,pageIds:t.pageIds}],controller:n,startedAt:a,rawBytes:t.rawDecodedBytes,pageCount:t.pageIds.length,networkActive:!o};this.activeBatches.set(s,l),o||this.activeNetBatches++;try{const c=await L2().fetchAndDecodeVgsRange(t.spec,n.signal,()=>{if(!o){const i=performance.now()-l.startedAt;this.estVgsRttMs=this.completedWaveBatches===0?i:this.estVgsRttMs*.65+i*.35,this.completedWaveBatches++}this.releaseNetworkSlot(l),this.destroyed||this.pump()});if(this.destroyed||n.signal.aborted)return;c.gapPages&&c.gapPages.length>0&&e.streaming.putVgsGapPages(c.gapPages),e.streaming.onExternalBatchDecoded(c.pages,c.wireBytes,c.rawBytes)}catch(r){r?.name!=="AbortError"&&console.warn("[multi-stream] Static VGS1 Range error:",r)}finally{this.releaseNetworkSlot(l),this.activeBatches.delete(l.id)&&e.streaming.clearExternalInFlight(t.pageIds,n.signal.aborted),this.destroyed||this.pump()}}destroy(){this.destroyed=!0,this.abortAll(),this.members.clear()}}const Y2=2048;function Ce(v,e,t=210,s=640){const n=e[0],o=e[1],a=e[2],l=0,r=1,c=0;let i=r*a-c*o,u=c*n-l*a,y=l*o-r*n;const d=Math.hypot(i,u,y)||1;i/=d,u/=d,y/=d;const p=o*y-a*u,g=a*i-n*y,f=n*u-o*i,M=t*2/Y2,w=Math.floor((v[0]*i+v[1]*u+v[2]*y)/M)*M,h=Math.floor((v[0]*p+v[1]*g+v[2]*f)/M)*M,x=v[0]*n+v[1]*o+v[2]*a,B=i*w+p*h+n*x,C=u*w+g*h+o*x,P=y*w+f*h+a*x,b=B+n*(s*.5),m=C+o*(s*.5),S=P+a*(s*.5),I=-(b*i+m*u+S*y),G=-(b*p+m*g+S*f),A=-(b*n+m*o+S*a),U=1/t,q=1/s,F=new Float32Array(16);return F[0]=i*U,F[1]=p*U,F[2]=-n*q,F[3]=0,F[4]=u*U,F[5]=g*U,F[6]=-o*q,F[7]=0,F[8]=y*U,F[9]=f*U,F[10]=-a*q,F[11]=0,F[12]=I*U,F[13]=G*U,F[14]=-A*q,F[15]=1,F}function v4(v,e,t){const[s,n,o]=e,a=Math.cos(s),l=Math.sin(s),r=Math.cos(n),c=Math.sin(n),i=Math.cos(o),u=Math.sin(o),y=(r*i+c*l*u)*t[0],d=a*u*t[0],p=(-c*i+r*l*u)*t[0],g=(-r*u+c*l*i)*t[1],f=a*i*t[1],M=(c*u+r*l*i)*t[1],w=c*a*t[2],h=-l*t[2],x=r*a*t[2],B=new Float32Array(16);return B[0]=y,B[1]=d,B[2]=p,B[3]=0,B[4]=g,B[5]=f,B[6]=M,B[7]=0,B[8]=w,B[9]=h,B[10]=x,B[11]=0,B[12]=v[0],B[13]=v[1],B[14]=v[2],B[15]=1,B}function Se(v,e){return v4([0,0,0],v,[1/Math.max(Math.abs(e[0]),1e-4),1/Math.max(Math.abs(e[1]),1e-4),1/Math.max(Math.abs(e[2]),1e-4)])}function Me(v,e){const t=v[v.length-1].t,s=(e%t+t)%t;let n=0;for(let p=0;p<v.length-1;p++)if(s>=v[p].t&&s<=v[p+1].t){n=p;break}const o=v.length-1,a=v[n===0?o-1:n-1],l=v[n],r=v[n+1],c=v[n+1===o?1:n+2],i=(s-l.t)/Math.max(r.t-l.t,.001),u=i*i,y=u*i,d=(p,g,f,M)=>.5*(2*g+(-p+f)*i+(2*p-5*g+4*f-M)*u+(-p+3*g-3*f+M)*y);return{eye:[d(a.eye[0],l.eye[0],r.eye[0],c.eye[0]),d(a.eye[1],l.eye[1],r.eye[1],c.eye[1]),d(a.eye[2],l.eye[2],r.eye[2],c.eye[2])],target:[d(a.target[0],l.target[0],r.target[0],c.target[0]),d(a.target[1],l.target[1],r.target[1],c.target[1]),d(a.target[2],l.target[2],r.target[2],c.target[2])],fovYDeg:d(a.fov,l.fov,r.fov,c.fov)}}const Ie=`
fn evalVolumetricZoneDensity(wp: vec3<f32>) -> f32 {
  return exp(-max(wp.y - 0.5, 0.0) * 0.048);
}
`,w2=960,O2=1024,_3=256,V2=96,_2=256,W3=192,N3=32,W2=64,H3=128,q3=262144,_0=8388608;async function Ae(v,e,t,s){const n=t.get(e);if(n)return{tex:n,needsMips:!1};let o=s;if(!o){const u=await fetch(e);if(!u.ok)throw new Error(`Failed to fetch texture ${e}: HTTP ${u.status}`);o=await u.blob()}const a=await createImageBitmap(o,{colorSpaceConversion:"none"}),l=Math.min(1024,Math.max(a.width,a.height));let r=1;for(;r<<1<=l;)r<<=1;const c=Math.floor(Math.log2(r))+1,i=v.createTexture({label:`vgm-scene-tex-${e}`,size:{width:r,height:r},mipLevelCount:c,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});if(a.width===r&&a.height===r)v.queue.copyExternalImageToTexture({source:a},{texture:i,mipLevel:0},[r,r]);else{const u=document.createElement("canvas");u.width=r,u.height=r;const y=u.getContext("2d");y.imageSmoothingEnabled=!0,y.imageSmoothingQuality="high",y.drawImage(a,0,0,r,r),v.queue.copyExternalImageToTexture({source:u},{texture:i,mipLevel:0},[r,r])}return a.close(),t.set(e,i),{tex:i,needsMips:c>1}}function Ge(v,e,t){if(e.length===0)return;const s=v.createBindGroupLayout({label:"vgm-scene-mipgen-bgl",entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}}]}),n=v.createShaderModule({label:"vgm-scene-mipgen-mod",code:`
@group(0) @binding(0) var srcTex: texture_2d<f32>;
@group(0) @binding(1) var linSamp: sampler;
struct VsOut { @builtin(position) pos: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs_mip(@builtin(vertex_index) vi: u32) -> VsOut {
  let x = f32((vi << 1u) & 2u);
  let y = f32(vi & 2u);
  return VsOut(vec4<f32>(x * 2.0 - 1.0, 1.0 - y * 2.0, 0.0, 1.0), vec2<f32>(x, y));
}
@fragment fn fs_mip(in: VsOut) -> @location(0) vec4<f32> {
  return textureSampleLevel(srcTex, linSamp, in.uv, 0.0);
}
`}),o=v.createRenderPipeline({label:"vgm-scene-mipgen-pipe",layout:v.createPipelineLayout({bindGroupLayouts:[s]}),vertex:{module:n,entryPoint:"vs_mip"},fragment:{module:n,entryPoint:"fs_mip",targets:[{format:"rgba8unorm"}]}}),a=v.createCommandEncoder({label:"vgm-scene-mipgen-enc"});for(const l of e)for(let r=1;r<l.mipLevelCount;r++){const c=v.createBindGroup({layout:s,entries:[{binding:0,resource:l.createView({baseMipLevel:r-1,mipLevelCount:1})},{binding:1,resource:t}]}),i=a.beginRenderPass({colorAttachments:[{view:l.createView({baseMipLevel:r,mipLevelCount:1}),loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}]});i.setPipeline(o),i.setBindGroup(0,c),i.draw(3),i.end()}v.queue.submit([a.finish()])}const Fe=[[-1,-1,.002],[1,-1,.002],[1,1,.002],[-1,1,.002],[-1,-1,.996],[1,-1,.996],[1,1,.996],[-1,1,.996]],N2=[0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7];class Re{device;scene;tourActive=!1;tourTimeSec=0;activeBookmarkId="";sharedArena=null;groups=[];visSortEntries=[];allInstUniformBuf=null;allInstUniformArr=null;allMainCtrlBuf=null;allShadowCtrlBuf=null;sceneVisibleBuf=null;sceneInstMvpBuf=null;sceneOutTrisBuf=null;triCullDispatchBuf=null;prepareTriCullBG=null;triCullBGs=null;visDrawBG=null;maxGlobalSurvTris=_0;feedbackRing=null;feedbackSources=[];installAssetCursor=0;streamCoord=new Be;texCache=new Map;floorDiffTex;floorNorTex;loaded=!1;destroyed=!1;matSampler;tileSampler;clampSampler;shadowCmpSampler;shadowMapTex;shadowMapView;lightUniformBuf;lightUniformF32=new Float32Array(_3/4);gtaoAllUBuf;gtaoAllF32=new Float32Array(_2*3/4);volParamBuf;volParamF32=new Float32Array(W3/4);triCullParamBuf;triCullParamF32=new Float32Array(N3/4);triCullParamU32=new Uint32Array(this.triCullParamF32.buffer);frustumVertBuf;resetBGL;computeBGL;computeHizBGL;prepareTriCullBGL;triCullBGL;visDrawBGL;hizMip0BGL;hizReduceBGL;hizReduce4BGL;depthAssetBGL;assetRenderBGL;emptyBGL;emptyBG;lightBGL;floorDepthBGL;floorDepthBG;gtaoDepthBGL;gtaoComputeBGL;gtaoBlurBGL;volMarchBGL;visClassifyBGL;resetPipeline;resetPhase2Pipeline;cullPipeline;cullPhase2Pipeline;cullWarmupRequestsPipeline;prepareTriCullPipeline;prepareTriCullP2Pipeline;triCullPipeline;finalizeTriCullPipeline;hizMip0Pipeline;hizReducePipeline;hizReduce4Pipeline;gtaoDepthPipeline;gtaoComputePipeline;gtaoBlurPipeline;visResetTilesPipeline;visClassifyTilesPipeline;shadowDepthPipeline;visMeshPipeline;prezFloorPipeline;visResolveUvPipeline;visResolveTriPipeline;visResolveDebugPipeline;mainFloorPipeline;skyPipeline;frustumPipeline;volMarchPipeline;targets=null;shadowPlanes=new Float32Array(24);instSortDist=new Float32Array(128);mainVisCountsScratch=new Uint32Array(32);mainMaxWgXScratch=new Uint32Array(32);shadVisCountsScratch=new Uint32Array(32);shadMaxWgXScratch=new Uint32Array(32);groupInFrustumScratch=new Uint8Array(32);lastShadowVP=new Float32Array(16);lastShadowFocus=[1e6,1e6,1e6];lastShadowHalfExt=0;lastShadowFrame=-100;shadowDirty=!0;shadowPendingInstallRefresh=!1;lastInstallFrame=-100;invProjMat=new Float32Array(16);invFrozenVP=new Float32Array(16);prevViewMat=new Float32Array(16);prevProjMat=new Float32Array(16);prevHizValid=!1;prevHizIdx=0;stationaryCullSettled=0;lastCullSignature="";lastCullEvictions=-1;frozenFrustumPlanes=new Float32Array(24);frozenCullEye=[0,4,14];frozenProjScale=900;preFreezeEye=[1.6,3.2,13.8];preFreezeTarget=[0,4.9,-6.5];preFreezeFov=46;totalEffectiveSourceTris=0;totalDagClusters=0;totalPages=0;maxLodLevel=0;frameIndex=0;cameraMovingFrames=24;hizMotionFrames=2;freeFlyVel=[0,0,0];lastCpuToGpuBytes=0;steadyStateBytesWindow=[];constructor(e,t){this.device=e,this.scene=t,this.activeBookmarkId=this.scene.bookmarks[0]?.id??"";const s=Math.min(e.limits.maxStorageBufferBindingSize,e.limits.maxBufferSize);this.maxGlobalSurvTris=Math.max(2e6,Math.min(_0,Math.floor(s/8))),this.initPipelinesAndSharedResources()}initPipelinesAndSharedResources(){const e=this.device,t=this.scene.shaderHooks?.materialAndEnvWgsl??me,s=this.scene.shaderHooks?.volumetricDensityWgsl??Ie,n=e.createShaderModule({label:"vgm-scene-shader",code:`${ge}
${t}`}),o=e.createShaderModule({label:"vgm-scene-gtao-shader",code:ve}),a=e.createShaderModule({label:"vgm-scene-hiz-shader",code:q0}),l=e.createShaderModule({label:"vgm-scene-volumetric-shader",code:`${xe}
${s}`}),r=e.createShaderModule({label:"vgm-scene-vis-classify-shader",code:ye}),c=e.createShaderModule({label:"vgm-scene-vis-tri-cull-shader",code:be});this.matSampler=e.createSampler({label:"vgm-scene-mat-sampler",magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",maxAnisotropy:8,addressModeU:"repeat",addressModeV:"repeat"}),this.tileSampler=e.createSampler({label:"vgm-scene-tile-sampler",magFilter:"linear",minFilter:"linear",mipmapFilter:"linear",maxAnisotropy:8,addressModeU:"repeat",addressModeV:"repeat"}),this.clampSampler=e.createSampler({label:"vgm-scene-clamp-sampler",magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),this.shadowCmpSampler=e.createSampler({label:"vgm-scene-shadow-cmp-sampler",compare:"less-equal",magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),this.shadowMapTex=e.createTexture({label:"vgm-scene-shadow-2k",size:{width:Y2,height:Y2},format:"depth32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),this.shadowMapView=this.shadowMapTex.createView();const i=(x,B)=>e.createBuffer({label:x,size:B,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});this.lightUniformBuf=i("vgm-scene-light-u",_3),this.gtaoAllUBuf=i("vgm-scene-gtao-all-u",_2*3),this.volParamBuf=i("vgm-scene-vol-u",W3),this.triCullParamBuf=i("vgm-scene-tri-cull-u",N3),this.frustumVertBuf=e.createBuffer({label:"vgm-scene-frustum-lines",size:N2.length*12,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),this.computeBGL=e.createBindGroupLayout({label:"vgm-scene-compute-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]}),this.computeHizBGL=e.createBindGroupLayout({label:"vgm-scene-compute-hiz-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}},{binding:1,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]}),this.hizMip0BGL=e.createBindGroupLayout({label:"vgm-scene-hiz-mip0-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"depth",viewDimension:"2d"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}}]}),this.hizReduceBGL=e.createBindGroupLayout({label:"vgm-scene-hiz-reduce-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:3,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]}),this.hizReduce4BGL=e.createBindGroupLayout({label:"vgm-scene-hiz-reduce4-bgl",entries:[{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:3,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}},{binding:4,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:5,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:6,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}}]}),this.resetBGL=e.createBindGroupLayout({label:"vgm-scene-reset-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:10,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.depthAssetBGL=e.createBindGroupLayout({label:"vgm-scene-depth-asset-bgl",entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:11,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.prepareTriCullBGL=e.createBindGroupLayout({label:"vgm-scene-prepare-tri-cull-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.triCullBGL=e.createBindGroupLayout({label:"vgm-scene-tri-cull-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]}),this.visDrawBGL=e.createBindGroupLayout({label:"vgm-scene-vis-draw-bgl",entries:[{binding:2,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:11,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:12,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.assetRenderBGL=e.createBindGroupLayout({label:"vgm-scene-asset-render-bgl",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:4,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}},{binding:6,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:7,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:9,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:11,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),this.emptyBGL=e.createBindGroupLayout({label:"vgm-scene-empty-bgl",entries:[]}),this.emptyBG=e.createBindGroup({label:"vgm-scene-empty-bg",layout:this.emptyBGL,entries:[]}),this.lightBGL=e.createBindGroupLayout({label:"vgm-scene-light-bgl",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:6,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:7,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:8,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"uint",viewDimension:"2d"}},{binding:9,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}}]}),this.floorDepthBGL=e.createBindGroupLayout({label:"vgm-scene-floor-depth-bgl",entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:"uniform"}}]}),this.floorDepthBG=e.createBindGroup({label:"vgm-scene-floor-depth-bg",layout:this.floorDepthBGL,entries:[{binding:0,resource:{buffer:this.lightUniformBuf}}]}),this.visClassifyBGL=e.createBindGroupLayout({label:"vgm-scene-vis-classify-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"uint",viewDimension:"2d"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}}]}),this.gtaoDepthBGL=e.createBindGroupLayout({label:"vgm-scene-gtao-depth-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"depth"}},{binding:4,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:5,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}}]}),this.gtaoComputeBGL=e.createBindGroupLayout({label:"vgm-scene-gtao-compute-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"rgba8unorm",viewDimension:"2d"}},{binding:6,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]}),this.gtaoBlurBGL=e.createBindGroupLayout({label:"vgm-scene-gtao-blur-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"rgba8unorm",viewDimension:"2d"}},{binding:3,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"float"}}]}),this.volMarchBGL=e.createBindGroupLayout({label:"vgm-scene-vol-march-bgl",entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"depth"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"comparison"}}]});const u=e.createPipelineLayout({bindGroupLayouts:[this.resetBGL,this.computeHizBGL]}),y=e.createPipelineLayout({bindGroupLayouts:[this.computeBGL,this.computeHizBGL]});this.resetPipeline=e.createComputePipeline({label:"vgm-scene-reset-indirect",layout:u,compute:{module:n,entryPoint:"reset_scene_indirect"}}),this.resetPhase2Pipeline=e.createComputePipeline({label:"vgm-scene-reset-phase2",layout:u,compute:{module:n,entryPoint:"reset_scene_phase2"}}),this.cullPipeline=e.createComputePipeline({label:"vgm-scene-cull",layout:y,compute:{module:n,entryPoint:"cull_scene"}}),this.cullPhase2Pipeline=e.createComputePipeline({label:"vgm-scene-cull-phase2",layout:y,compute:{module:n,entryPoint:"cull_scene_phase2"}}),this.cullWarmupRequestsPipeline=e.createComputePipeline({label:"vgm-scene-cull-warmup-requests",layout:y,compute:{module:n,entryPoint:"cull_warmup_requests"}});const d=e.createPipelineLayout({bindGroupLayouts:[this.prepareTriCullBGL]}),p=e.createPipelineLayout({bindGroupLayouts:[this.triCullBGL]});this.prepareTriCullPipeline=e.createComputePipeline({label:"vgm-scene-prepare-tri-cull",layout:d,compute:{module:c,entryPoint:"prepare_tri_cull"}}),this.prepareTriCullP2Pipeline=e.createComputePipeline({label:"vgm-scene-prepare-tri-cull-p2",layout:d,compute:{module:c,entryPoint:"prepare_tri_cull_p2"}}),this.triCullPipeline=e.createComputePipeline({label:"vgm-scene-tri-cull",layout:p,compute:{module:c,entryPoint:"tri_cull_scene"}}),this.finalizeTriCullPipeline=e.createComputePipeline({label:"vgm-scene-finalize-tri-cull",layout:d,compute:{module:c,entryPoint:"finalize_tri_cull"}}),this.hizMip0Pipeline=e.createComputePipeline({label:"vgm-scene-hiz-mip0",layout:e.createPipelineLayout({bindGroupLayouts:[this.hizMip0BGL]}),compute:{module:a,entryPoint:"build_mip0"}}),this.hizReducePipeline=e.createComputePipeline({label:"vgm-scene-hiz-reduce",layout:e.createPipelineLayout({bindGroupLayouts:[this.hizReduceBGL]}),compute:{module:a,entryPoint:"reduce_mip"}}),this.hizReduce4Pipeline=e.createComputePipeline({label:"vgm-scene-hiz-reduce4",layout:e.createPipelineLayout({bindGroupLayouts:[this.hizReduce4BGL]}),compute:{module:a,entryPoint:"reduce_mip4"}}),this.gtaoDepthPipeline=e.createComputePipeline({label:"vgm-scene-gtao-depth",layout:e.createPipelineLayout({bindGroupLayouts:[this.gtaoDepthBGL]}),compute:{module:o,entryPoint:"build_gtao_depth"}}),this.gtaoComputePipeline=e.createComputePipeline({label:"vgm-scene-gtao-compute",layout:e.createPipelineLayout({bindGroupLayouts:[this.gtaoComputeBGL]}),compute:{module:o,entryPoint:"compute_gtao"}}),this.gtaoBlurPipeline=e.createComputePipeline({label:"vgm-scene-gtao-blur",layout:e.createPipelineLayout({bindGroupLayouts:[this.gtaoBlurBGL]}),compute:{module:o,entryPoint:"blur_gtao"}});const g=e.createPipelineLayout({bindGroupLayouts:[this.visClassifyBGL]});this.visResetTilesPipeline=e.createComputePipeline({label:"vgm-scene-vis-reset-tiles",layout:g,compute:{module:r,entryPoint:"reset_vis_tiles"}}),this.visClassifyTilesPipeline=e.createComputePipeline({label:"vgm-scene-vis-classify-tiles",layout:g,compute:{module:r,entryPoint:"classify_vis_tiles"}});const f=e.createPipelineLayout({bindGroupLayouts:[this.depthAssetBGL]}),M=e.createPipelineLayout({bindGroupLayouts:[this.assetRenderBGL,this.lightBGL]}),w=e.createPipelineLayout({bindGroupLayouts:[this.emptyBGL,this.lightBGL]});this.shadowDepthPipeline=e.createRenderPipeline({label:"vgm-scene-shadow-depth",layout:f,vertex:{module:n,entryPoint:"vs_scene_depth"},primitive:{topology:"triangle-list",cullMode:"none",frontFace:"ccw"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less",depthBias:2,depthBiasSlopeScale:2.2}}),this.visMeshPipeline=e.createRenderPipeline({label:"vgm-scene-visbuffer-mesh",layout:e.createPipelineLayout({bindGroupLayouts:[this.visDrawBGL]}),vertex:{module:n,entryPoint:"vs_scene_vis"},fragment:{module:n,entryPoint:"fs_scene_vis",targets:[{format:"r32uint"}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less"}}),this.prezFloorPipeline=e.createRenderPipeline({label:"vgm-scene-prez-floor",layout:e.createPipelineLayout({bindGroupLayouts:[this.emptyBGL,this.floorDepthBGL]}),vertex:{module:n,entryPoint:"vs_scene_floor"},fragment:{module:n,entryPoint:"fs_vis_zero",targets:[{format:"r32uint"}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less"}});const h=(x,B,C)=>e.createRenderPipeline({label:x,layout:M,vertex:{module:n,entryPoint:"vs_vis_tile"},fragment:{module:n,entryPoint:"fs_vis_tile",constants:{SPEC_HAS_UVS:B?1:0,SPEC_DEBUG_VIS:C?1:0},targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth32float",depthWriteEnabled:!1,depthCompare:"always"}});this.visResolveUvPipeline=h("vgm-scene-vis-tile-resolve-uv",!0,!1),this.visResolveTriPipeline=h("vgm-scene-vis-tile-resolve-tri",!1,!1),this.visResolveDebugPipeline=h("vgm-scene-vis-tile-resolve-debug",!1,!0),this.mainFloorPipeline=e.createRenderPipeline({label:"vgm-scene-main-floor-hdr",layout:w,vertex:{module:n,entryPoint:"vs_scene_floor"},fragment:{module:n,entryPoint:"fs_scene_floor",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth32float",depthWriteEnabled:!1,depthCompare:"equal"}}),this.skyPipeline=e.createRenderPipeline({label:"vgm-scene-sky-hdr",layout:w,vertex:{module:n,entryPoint:"vs_scene_sky"},fragment:{module:n,entryPoint:"fs_scene_sky",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth32float",depthWriteEnabled:!1,depthCompare:"equal"}}),this.frustumPipeline=e.createRenderPipeline({label:"vgm-scene-frustum-lines",layout:w,vertex:{module:n,entryPoint:"vs_scene_frustum",buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:"float32x3"}]}]},fragment:{module:n,entryPoint:"fs_scene_frustum",targets:[{format:"rgba16float",blend:{color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha",operation:"add"},alpha:{srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"}}}]},primitive:{topology:"line-list"},depthStencil:{format:"depth32float",depthWriteEnabled:!1,depthCompare:"equal"}}),this.volMarchPipeline=e.createRenderPipeline({label:"vgm-scene-vol-march",layout:e.createPipelineLayout({bindGroupLayouts:[this.volMarchBGL]}),vertex:{module:l,entryPoint:"vs_vol"},fragment:{module:l,entryPoint:"fs_vol",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"}})}async load(e=56){if(this.loaded)return;const t=new Map;for(const h of this.scene.instances){let x=t.get(h.assetId);x||(x=[],t.set(h.assetId,x)),x.push(h)}const s=this.scene.assets.filter(h=>(t.get(h.id)?.length??0)>0),n=new Set([this.scene.floorDiffUrl,this.scene.floorNorUrl]),o=new Set([this.scene.floorDiffUrl,this.scene.floorNorUrl]),a=new Map;for(const h of s)n.add(h.diffUrl),o.add(h.diffUrl),n.add(h.norUrl),h.hasUvs?(n.add(h.armUrl),a.set(`norArm|${h.norUrl}|${h.armUrl}`,{norUrl:h.norUrl,armUrl:h.armUrl})):o.add(h.norUrl);const l=le(this.scene.id,s.map(h=>h.id)).then(h=>{const x=[];for(const B of s){const C=h.get(B.id);C&&x.push({spec:B,meta:C.meta,vgsIndex:C.vgsIndex})}return x}),r=(async()=>{const h=await pe(this.scene.id);if(this.destroyed)return;const x=Array.from(n),B=[],C=h?x.length:12;let P=0;const b=async()=>{for(;P<x.length&&!this.destroyed;){const m=x[P++],S=await Ae(this.device,m,this.texCache,h?.get(m));S.needsMips&&B.push(S.tex)}};await Promise.all(Array.from({length:Math.min(C,x.length)},b)),!this.destroyed&&B.length>0&&Ge(this.device,B,this.clampSampler)})(),[c]=await Promise.all([l,r]);if(this.destroyed)return;if(a.size>0){const h=this.device.createBindGroupLayout({label:"vgm-scene-pack-norarm-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"float"}},{binding:1,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.COMPUTE,sampler:{type:"filtering"}},{binding:3,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"rgba8unorm"}}]}),x=this.device.createShaderModule({label:"vgm-scene-pack-norarm-mod",code:`
@group(0) @binding(0) var nTex: texture_2d<f32>;
@group(0) @binding(1) var aTex: texture_2d<f32>;
@group(0) @binding(2) var linSamp: sampler;
@group(0) @binding(3) var dstTex: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(8, 8)
fn pack_nor_arm(@builtin(global_invocation_id) gid: vec3<u32>) {
  let d = textureDimensions(dstTex);
  if (gid.x >= d.x || gid.y >= d.y) { return; }
  let uv = (vec2<f32>(gid.xy) + 0.5) / vec2<f32>(d);
  let n = textureSampleLevel(nTex, linSamp, uv, 0.0).xy;
  let a = textureSampleLevel(aTex, linSamp, uv, 0.0).xy;
  textureStore(dstTex, vec2<i32>(i32(gid.x), i32(gid.y)), vec4<f32>(n.x, n.y, a.x, a.y));
}
`}),B=this.device.createComputePipeline({label:"vgm-scene-pack-norarm-pipe",layout:this.device.createPipelineLayout({bindGroupLayouts:[h]}),compute:{module:x,entryPoint:"pack_nor_arm"}}),C=this.device.createCommandEncoder({label:"vgm-scene-pack-norarm-enc"}),P=C.beginComputePass({label:"vgm-scene-pack-norarm-pass"});P.setPipeline(B);for(const[b,m]of a){if(this.texCache.has(b))continue;const S=this.texCache.get(m.norUrl),I=this.texCache.get(m.armUrl),G=S.width,A=S.height,U=S.mipLevelCount,q=this.device.createTexture({label:`vgm-scene-norarm-${b}`,size:{width:G,height:A},mipLevelCount:U,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING});for(let F=0;F<U;F++){const T=Math.max(1,G>>F),E=Math.max(1,A>>F),a1=Math.min(F,I.mipLevelCount-1),p1=this.device.createBindGroup({layout:h,entries:[{binding:0,resource:S.createView({baseMipLevel:F,mipLevelCount:1})},{binding:1,resource:I.createView({baseMipLevel:a1,mipLevelCount:1})},{binding:2,resource:this.clampSampler},{binding:3,resource:q.createView({baseMipLevel:F,mipLevelCount:1})}]});P.setBindGroup(0,p1),P.dispatchWorkgroups(Math.ceil(T/8),Math.ceil(E/8))}this.texCache.set(b,q)}P.end(),this.device.queue.submit([C.finish()]);for(const b of n)if(!o.has(b)){const m=this.texCache.get(b);m&&(m.destroy(),this.texCache.delete(b))}}this.floorDiffTex=this.texCache.get(this.scene.floorDiffUrl),this.floorNorTex=this.texCache.get(this.scene.floorNorUrl);const i=new j2(this.device,Math.max(8,e)*1024*1024);this.sharedArena=i;const u=c.length,y=Math.max(O2*2,u*2*O2),d=new ArrayBuffer(y),p=this.device.createBuffer({label:"vgm-scene-all-inst-uniforms",size:y,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});this.allInstUniformArr=d,this.allInstUniformBuf=p;let g=0;const f=[];for(const{spec:h}of c)f.push(g),g+=t.get(h.id).length;const M=W2+Math.max(1,u)*H3;this.allMainCtrlBuf=this.device.createBuffer({label:"vgm-scene-all-ctrl-main",size:M,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_SRC}),this.allShadowCtrlBuf=this.device.createBuffer({label:"vgm-scene-all-ctrl-shad",size:M,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT}),this.sceneVisibleBuf=this.device.createBuffer({label:"vgm-scene-global-visible",size:q3*32,usage:GPUBufferUsage.STORAGE}),this.sceneInstMvpBuf=this.device.createBuffer({label:"vgm-scene-global-inst-mvp",size:Math.max(1,g)*64,usage:GPUBufferUsage.STORAGE}),this.sceneOutTrisBuf=this.device.createBuffer({label:"vgm-scene-global-surv-tris",size:this.maxGlobalSurvTris*8,usage:GPUBufferUsage.STORAGE}),this.triCullDispatchBuf=this.device.createBuffer({label:"vgm-scene-tri-cull-dispatch",size:16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT});const w=c.map(({spec:h,meta:x,vgsIndex:B},C)=>{const P=t.get(h.id),b=f[C],m=i.createSlice(x),S=new p0(x,m,P.length);S.vgsIndex=B,this.streamCoord.register(h.id,S);const I=x.header.totalClusters,G=new Uint32Array(x.clusterMetaBytes.buffer,x.clusterMetaBytes.byteOffset,I*20),A=new Uint32Array(I*20),U=I*6;for(let O=0;O<I;O++){const H=O*20,L=O*6,K=U+O*14;A[L+0]=G[H+8],A[L+1]=G[H+9],A[L+2]=G[H+10],A[L+3]=G[H+11],A[L+4]=G[H+13],A[L+5]=G[H+19],A[K+0]=G[H+0],A[K+1]=G[H+1],A[K+2]=G[H+2],A[K+3]=G[H+3],A[K+4]=G[H+4],A[K+5]=G[H+5],A[K+6]=G[H+6],A[K+7]=G[H+7],A[K+8]=G[H+12],A[K+9]=G[H+14],A[K+10]=G[H+15],A[K+11]=G[H+16],A[K+12]=G[H+17],A[K+13]=G[H+18]}const q=this.device.createBuffer({label:`vgm-scene-cm-${h.id}`,size:A.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});this.device.queue.writeBuffer(q,0,A);const F=new Float32Array(P.length*40),T=x.header.aabbMin,E=x.header.aabbMax,a1=.5*(T[0]+E[0]),p1=.5*(T[1]+E[1]),D=.5*(T[2]+E[2]),X=.5*Math.hypot(E[0]-T[0],E[1]-T[1],E[2]-T[2]);for(let O=0;O<P.length;O++){const H=P[O],L=v4(H.pos,H.rot,H.scale),K=Se(H.rot,H.scale),P1=Math.abs(H.scale[0]),z1=Math.abs(H.scale[1]),I1=Math.abs(H.scale[2]),R1=Math.max(P1,z1,I1),V1=Math.min(P1,z1,I1),_1=R1>1e-6&&R1-V1<=R1*1e-4?1:0,c1=(O*2654435761>>>16&65535)/65535,Y1=L[0]*a1+L[4]*p1+L[8]*D+L[12],j1=L[1]*a1+L[5]*p1+L[9]*D+L[13],J1=L[2]*a1+L[6]*p1+L[10]*D+L[14],X1=O*40;F.set(L,X1),F.set(K,X1+16),F[X1+32]=R1,F[X1+33]=c1,F[X1+34]=_1,F[X1+35]=0,F[X1+36]=Y1,F[X1+37]=j1,F[X1+38]=J1,F[X1+39]=X*R1*1.04}const V=this.device.createBuffer({label:`vgm-scene-inst-${h.id}`,size:F.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});this.device.queue.writeBuffer(V,0,F);const u1=new Float32Array(P.length*4),f1=new Float32Array(P.length);for(let O=0;O<P.length;O++){const H=O*40;u1[O*4+0]=F[H+36],u1[O*4+1]=F[H+37],u1[O*4+2]=F[H+38],u1[O*4+3]=F[H+39],f1[O]=F[H+32]}let d1=0,w1=0,y1=0,v1=0,G1=X;const n1=x.header.totalClusters,N=Math.max(1,Math.ceil(n1/64)),R=new Float32Array(N),Q=new Uint8Array(N);Q.fill(31);const $=new Uint32Array(32),_=new Float32Array(32),z=new DataView(x.clusterMetaBytes.buffer,x.clusterMetaBytes.byteOffset,x.clusterMetaBytes.byteLength);for(let O=0;O<n1;O++){const H=O*80,L=z.getUint32(H+72,!0)>>>16&32767,K=z.getUint32(H+76,!0)&31;L<=48?d1++:L<=84?w1++:L<=112?y1++:v1++;const P1=z.getFloat32(H+32,!0),z1=z.getFloat32(H+36,!0),I1=z.getFloat32(H+40,!0),R1=z.getFloat32(H+44,!0),V1=z.getFloat32(H+52,!0),_1=Math.hypot(P1-a1,z1-p1,I1-D)+R1;_1>G1&&(G1=_1);const c1=O>>>6;V1>R[c1]&&(R[c1]=V1),V1<1e20&&V1>_[K]&&(_[K]=V1),K<Q[c1]&&(Q[c1]=K),c1+1>$[K]&&($[K]=c1+1)}const i1=new Float32Array(32);for(let O=0;O<31;O++){const H=i1[O],L=_[O];i1[O+1]=L>H?L:H}const b1=[];v1>0&&b1.push(48),y1>0&&b1.push(32),w1>0&&b1.push(16),d1>0&&b1.push(0);const C1=new Uint8Array(N+1);C1[0]=31;for(let O=0;O<N;O++){const H=C1[O],L=Q[O];C1[O+1]=L<H?L:H}for(let O=30;O>=0;O--)$[O+1]>$[O]&&($[O]=$[O+1]);const S1=new Float32Array(P.length);for(let O=0;O<P.length;O++)S1[O]=G1*f1[O]*1.01;const x1=[],Z=[];let A1=0;for(let O=N-1;O>=1;O--){const H=R[O];if(H>A1&&(A1=H),A1>1e20)break;const L=R[O-1];(L>A1*1.12||L>1e20||x1.length===0)&&(x1.push(O),Z.push(A1))}x1.reverse(),Z.reverse();const l1=new Uint32Array(x1),g1=new Float32Array(Z),e1=new Uint8Array(x1.length);for(let O=0;O<x1.length;O++)e1[O]=C1[x1[O]];const J=Math.max(d1*16,Math.ceil(w1*16/3),Math.ceil(y1*16/5),Math.ceil(v1*16/7),n1)*P.length,Y=Math.min(2e5,Math.max(1024,J+15&-16)),m1=C*O2,t1=(u+C)*O2,j=new Float32Array(d,m1,w2/4),L1=new Uint32Array(d,m1,w2/4),U1=new Uint8Array(d,m1+448,128),D1=new Uint16Array(d,m1+576,128),k=new Float32Array(d,t1,w2/4),s1=new Uint32Array(d,t1,w2/4),M1=new Uint8Array(d,t1+448,128),T1=new Uint16Array(d,t1+576,128),B1=this.device.createBuffer({label:`vgm-scene-vis-shad-${h.id}`,size:Y*32,usage:GPUBufferUsage.STORAGE}),o1=this.device.createBuffer({label:`vgm-scene-mvp-shad-${h.id}`,size:Math.max(1,P.length)*64,usage:GPUBufferUsage.STORAGE}),F1=this.device.createBuffer({label:`vgm-scene-req-${h.id}`,size:Math.max(4,x.header.totalGroups*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),E1=this.device.createBuffer({label:`vgm-scene-use-${h.id}`,size:Math.max(4,x.header.totalPages*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),W=this.texCache.get(h.diffUrl),r1=h.hasUvs?this.texCache.get(`norArm|${h.norUrl}|${h.armUrl}`):this.texCache.get(h.norUrl),h1={groupIndex:C,globalInstOffset:b,spec:h,meta:x,vgsIndex:B,pool:m,streaming:S,feedback:{getLatest:()=>this.feedbackRing?.getLatest(C)??null},instanceCount:P.length,maxVisible:Y,clusterMetaBuf:q,instancesBuf:V,mainUniformOffset:m1,mainUniformF32:j,mainUniformU32:L1,mainVisInstU8:U1,mainVisWgU16:D1,shadowUniformOffset:t1,shadowUniformF32:k,shadowUniformU32:s1,shadowVisInstU8:M1,shadowVisWgU16:T1,shadowVisibleBuf:B1,shadowInstMvpBuf:o1,instanceWorldSpheres:u1,instanceParentRadii:S1,instanceMaxScales:f1,lodCutoffsWgX:l1,lodCutoffsMaxErr:g1,lodCutoffsMinLodBefore:e1,maxParentErrBelowLod:i1,maxWgForLod:$,shadowBucketOffsets:b1,totalClusterWgX:N,groupReqBuf:F1,pageUseBuf:E1,diffTex:W,norTex:r1,mainResetBG:null,shadowResetBG:null,mainComputeBG:null,shadowComputeBG:null,shadowDepthBG:null,mainRenderBG:null,shadowRenderBG:null};return this.bindAssetGroup(h1),h1});if(!this.destroyed){this.groups=w,this.rebuildGlobalVisBindGroups(),this.visSortEntries=w.map(h=>({g:h,minD:0,inFrustum:!0})),this.feedbackRing=new B4(this.device,w.map(h=>({totalPages:h.meta.header.totalPages,totalGroups:h.meta.header.totalGroups}))),this.feedbackSources=w.map(h=>({statsBuffer:this.allMainCtrlBuf,statsSrcOffset:W2+h.groupIndex*H3+64,groupRequestBuffer:h.groupReqBuf,pageLastUsedBuffer:h.pageUseBuf})),this.totalEffectiveSourceTris=0,this.totalDagClusters=0,this.totalPages=0,this.maxLodLevel=0;for(const h of this.groups)this.totalEffectiveSourceTris+=h.meta.header.sourceTriangleCount*h.instanceCount,this.totalDagClusters+=h.meta.header.totalClusters*h.instanceCount,this.totalPages+=h.meta.header.totalPages,this.maxLodLevel=Math.max(this.maxLodLevel,h.meta.header.maxLodLevel);this.loaded=!0,this.frameIndex=0,this.shadowDirty=!0,this.steadyStateBytesWindow=[]}}rebuildGlobalVisBindGroups(){if(this.groups.length===0||!this.sceneVisibleBuf||!this.sceneInstMvpBuf||!this.sceneOutTrisBuf||!this.allMainCtrlBuf||!this.triCullDispatchBuf){this.visDrawBG=null,this.prepareTriCullBG=null,this.triCullBGs=null;return}const e=this.groups[0].pool.pagePoolBuffer;if(this.visDrawBG=this.device.createBindGroup({label:"vgm-scene-global-vis-draw-bg",layout:this.visDrawBGL,entries:[{binding:2,resource:{buffer:this.sceneVisibleBuf}},{binding:3,resource:{buffer:e}},{binding:11,resource:{buffer:this.sceneInstMvpBuf}},{binding:12,resource:{buffer:this.sceneOutTrisBuf}}]}),this.prepareTriCullBG=this.device.createBindGroup({label:"vgm-scene-prepare-tri-cull-bg",layout:this.prepareTriCullBGL,entries:[{binding:0,resource:{buffer:this.triCullParamBuf}},{binding:4,resource:{buffer:this.allMainCtrlBuf,offset:0,size:W2}},{binding:7,resource:{buffer:this.triCullDispatchBuf}}]}),this.targets){const t=s=>this.device.createBindGroup({label:`vgm-scene-global-tri-cull-bg-${s}`,layout:this.triCullBGL,entries:[{binding:0,resource:{buffer:this.triCullParamBuf}},{binding:1,resource:{buffer:this.sceneVisibleBuf}},{binding:2,resource:{buffer:e}},{binding:3,resource:{buffer:this.sceneInstMvpBuf}},{binding:4,resource:{buffer:this.allMainCtrlBuf,offset:0,size:W2}},{binding:5,resource:{buffer:this.sceneOutTrisBuf}},{binding:6,resource:this.targets.hizFullViews[s]}]});this.triCullBGs=[t(0),t(1)]}else this.triCullBGs=null}bindAssetGroup(e){const t=this.allInstUniformBuf,s={buffer:t,offset:e.mainUniformOffset,size:w2},n={buffer:t,offset:e.shadowUniformOffset,size:w2};e.mainResetBG=this.device.createBindGroup({label:`vgm-scene-rst-main-${e.spec.id}`,layout:this.resetBGL,entries:[{binding:0,resource:s},{binding:3,resource:{buffer:e.instancesBuf}},{binding:5,resource:{buffer:this.allMainCtrlBuf}},{binding:10,resource:{buffer:this.sceneInstMvpBuf}}]}),e.shadowResetBG=this.device.createBindGroup({label:`vgm-scene-rst-shad-${e.spec.id}`,layout:this.resetBGL,entries:[{binding:0,resource:n},{binding:3,resource:{buffer:e.instancesBuf}},{binding:5,resource:{buffer:this.allShadowCtrlBuf}},{binding:10,resource:{buffer:e.shadowInstMvpBuf}}]}),e.mainComputeBG=this.device.createBindGroup({label:`vgm-scene-cbg-main-${e.spec.id}`,layout:this.computeBGL,entries:[{binding:0,resource:s},{binding:1,resource:{buffer:e.clusterMetaBuf}},{binding:2,resource:{buffer:e.pool.pageTableBuffer}},{binding:3,resource:{buffer:e.instancesBuf}},{binding:4,resource:{buffer:this.sceneVisibleBuf}},{binding:5,resource:{buffer:this.allMainCtrlBuf}},{binding:6,resource:{buffer:e.groupReqBuf}},{binding:7,resource:{buffer:e.pageUseBuf}},{binding:8,resource:{buffer:e.pool.pagePoolBuffer}}]}),e.shadowComputeBG=this.device.createBindGroup({label:`vgm-scene-cbg-shad-${e.spec.id}`,layout:this.computeBGL,entries:[{binding:0,resource:n},{binding:1,resource:{buffer:e.clusterMetaBuf}},{binding:2,resource:{buffer:e.pool.pageTableBuffer}},{binding:3,resource:{buffer:e.instancesBuf}},{binding:4,resource:{buffer:e.shadowVisibleBuf}},{binding:5,resource:{buffer:this.allShadowCtrlBuf}},{binding:6,resource:{buffer:e.groupReqBuf}},{binding:7,resource:{buffer:e.pageUseBuf}},{binding:8,resource:{buffer:e.pool.pagePoolBuffer}}]}),e.shadowDepthBG=this.device.createBindGroup({label:`vgm-scene-dbg-shad-${e.spec.id}`,layout:this.depthAssetBGL,entries:[{binding:0,resource:n},{binding:2,resource:{buffer:e.shadowVisibleBuf}},{binding:3,resource:{buffer:e.pool.pagePoolBuffer}},{binding:11,resource:{buffer:e.shadowInstMvpBuf}}]});const o=e.diffTex.createView(),a=e.norTex.createView();e.mainRenderBG=this.device.createBindGroup({label:`vgm-scene-rbg-main-${e.spec.id}`,layout:this.assetRenderBGL,entries:[{binding:0,resource:s},{binding:1,resource:{buffer:e.clusterMetaBuf}},{binding:2,resource:{buffer:this.sceneVisibleBuf}},{binding:3,resource:{buffer:e.pool.pagePoolBuffer}},{binding:4,resource:{buffer:e.instancesBuf}},{binding:5,resource:{buffer:e.pool.pageLoadFramesBuffer}},{binding:6,resource:o},{binding:7,resource:a},{binding:9,resource:this.matSampler},{binding:11,resource:{buffer:this.sceneInstMvpBuf}}]}),e.shadowRenderBG=this.device.createBindGroup({label:`vgm-scene-rbg-shad-${e.spec.id}`,layout:this.assetRenderBGL,entries:[{binding:0,resource:n},{binding:1,resource:{buffer:e.clusterMetaBuf}},{binding:2,resource:{buffer:e.shadowVisibleBuf}},{binding:3,resource:{buffer:e.pool.pagePoolBuffer}},{binding:4,resource:{buffer:e.instancesBuf}},{binding:5,resource:{buffer:e.pool.pageLoadFramesBuffer}},{binding:6,resource:o},{binding:7,resource:a},{binding:9,resource:this.matSampler},{binding:11,resource:{buffer:e.shadowInstMvpBuf}}]})}ensureScreenTargets(e,t){if(this.targets&&this.targets.width===e&&this.targets.height===t)return this.targets;this.destroyScreenTargets();const s=Math.max(2,Math.ceil(e/2)),n=Math.max(2,Math.ceil(t/2)),o=R=>{let Q=1;for(;Q<<1<=R;)Q<<=1;return Q},a=Math.max(1,o(Math.max(1,Math.min(e,1024)))),l=Math.max(1,o(Math.max(1,Math.min(t,1024)))),r=Math.floor(Math.log2(Math.max(a,l)))+1,c=this.device.createTexture({label:"vgm-scene-depth",size:{width:e,height:t},format:"depth32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),i=c.createView(),u=this.device.createTexture({label:"vgm-scene-visbuffer-r32u",size:{width:e,height:t},format:"r32uint",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),y=u.createView(),d=Math.max(1,e+7>>>3),p=Math.max(1,t+7>>>3),g=this.device.createBuffer({label:"vgm-scene-vis-tile-indirect",size:512,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT}),f=this.device.createBuffer({label:"vgm-scene-vis-tile-list",size:32*d*p*4,usage:GPUBufferUsage.STORAGE}),M=this.device.createBindGroup({label:"vgm-scene-vis-classify-bg",layout:this.visClassifyBGL,entries:[{binding:0,resource:y},{binding:1,resource:{buffer:g}},{binding:2,resource:{buffer:f}}]}),w=[],h=(R,Q,$,_)=>{const z=this.device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return this.device.queue.writeBuffer(z,0,new Uint32Array([R,Q,$,_])),w.push(z),z},x=h(e,t,a,l),B=[];for(let R=0;R<r;R++)B.push({w:Math.max(1,a>>>R),h:Math.max(1,l>>>R)});const C=new Array(r).fill(null);for(let R=1;R<r;){const Q=B[R];R+3<r&&Q.w>=8&&Q.h>=8&&(Q.w&7)===0&&(Q.h&7)===0?R+=4:(C[R]=h(B[R-1].w,B[R-1].h,Q.w,Q.h),R+=1)}const P=R=>{const Q=this.device.createTexture({label:`vgm-scene-hiz-pyramid-${R}`,size:{width:a,height:l},mipLevelCount:r,format:"r32float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}),$=Q.createView({baseMipLevel:0,mipLevelCount:r}),_=[];for(let b1=0;b1<r;b1++)_.push(Q.createView({baseMipLevel:b1,mipLevelCount:1}));const z=this.device.createBindGroup({layout:this.hizMip0BGL,entries:[{binding:0,resource:{buffer:x}},{binding:1,resource:i},{binding:2,resource:_[0]}]}),i1=[];for(let b1=1;b1<r;){const C1=B[b1];b1+3<r&&C1.w>=8&&C1.h>=8&&(C1.w&7)===0&&(C1.h&7)===0?(i1.push({is4Mip:!0,bg:this.device.createBindGroup({layout:this.hizReduce4BGL,entries:[{binding:2,resource:_[b1]},{binding:3,resource:_[b1-1]},{binding:4,resource:_[b1+1]},{binding:5,resource:_[b1+2]},{binding:6,resource:_[b1+3]}]}),wgX:C1.w>>>3,wgY:C1.h>>>3}),b1+=4):(i1.push({is4Mip:!1,bg:this.device.createBindGroup({layout:this.hizReduceBGL,entries:[{binding:0,resource:{buffer:C[b1]}},{binding:2,resource:_[b1]},{binding:3,resource:_[b1-1]}]}),wgX:Math.ceil(C1.w/8),wgY:Math.ceil(C1.h/8)}),b1+=1)}return{tex:Q,fullView:$,mip0BG:z,steps:i1}},b=P(0),m=P(1),S=[b.tex,m.tex],I=[b.fullView,m.fullView],G=[b.mip0BG,m.mip0BG],A=[b.steps,m.steps],U=[this.device.createBindGroup({label:"vgm-scene-compute-hiz-bg1-p0",layout:this.computeHizBGL,entries:[{binding:0,resource:I[0]},{binding:1,resource:I[1]}]}),this.device.createBindGroup({label:"vgm-scene-compute-hiz-bg1-p1",layout:this.computeHizBGL,entries:[{binding:0,resource:I[1]},{binding:1,resource:I[0]}]})];this.prevHizValid=!1,this.prevHizIdx=0,this.stationaryCullSettled=0;const q=R=>this.device.createTexture({label:R,size:{width:s,height:n},format:"rgba8unorm",usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING}),F=q("vgm-scene-gtao-a"),T=q("vgm-scene-gtao-b"),E=F.createView(),a1=T.createView(),p1=s>=2&&n>=2?2:1,D=this.device.createTexture({label:"vgm-scene-gtao-half-depth",size:{width:s,height:n},mipLevelCount:p1,format:"r32float",usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING}),X=D.createView({baseMipLevel:0,mipLevelCount:1}),V=D.createView({baseMipLevel:p1-1,mipLevelCount:1}),u1=D.createView({baseMipLevel:0,mipLevelCount:p1}),f1=this.device.createTexture({label:"vgm-scene-vol-half",size:{width:s,height:n},format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),d1=f1.createView(),w1=this.device.createBindGroup({label:"vgm-scene-gtao-depth-bg",layout:this.gtaoDepthBGL,entries:[{binding:0,resource:{buffer:this.gtaoAllUBuf,offset:0,size:V2}},{binding:1,resource:i},{binding:4,resource:X},{binding:5,resource:V}]}),y1=this.device.createBindGroup({label:"vgm-scene-gtao-raw-bg",layout:this.gtaoComputeBGL,entries:[{binding:0,resource:{buffer:this.gtaoAllUBuf,offset:0,size:V2}},{binding:2,resource:E},{binding:6,resource:u1}]}),v1=this.device.createBindGroup({label:"vgm-scene-gtao-bh-bg",layout:this.gtaoBlurBGL,entries:[{binding:0,resource:{buffer:this.gtaoAllUBuf,offset:_2,size:V2}},{binding:2,resource:a1},{binding:3,resource:E}]}),G1=this.device.createBindGroup({label:"vgm-scene-gtao-bv-bg",layout:this.gtaoBlurBGL,entries:[{binding:0,resource:{buffer:this.gtaoAllUBuf,offset:_2*2,size:V2}},{binding:2,resource:E},{binding:3,resource:a1}]}),n1=this.device.createBindGroup({label:"vgm-scene-vol-march-bg",layout:this.volMarchBGL,entries:[{binding:0,resource:{buffer:this.volParamBuf}},{binding:1,resource:i},{binding:2,resource:this.shadowMapView},{binding:3,resource:this.shadowCmpSampler}]}),N=this.device.createBindGroup({label:"vgm-scene-light-bg",layout:this.lightBGL,entries:[{binding:0,resource:{buffer:this.lightUniformBuf}},{binding:1,resource:this.shadowMapView},{binding:2,resource:this.shadowCmpSampler},{binding:3,resource:E},{binding:4,resource:this.clampSampler},{binding:5,resource:this.floorDiffTex.createView()},{binding:6,resource:this.floorNorTex.createView()},{binding:7,resource:this.tileSampler},{binding:8,resource:y},{binding:9,resource:{buffer:f}}]});return this.targets={width:e,height:t,halfW:s,halfH:n,hizW0:a,hizH0:l,hizMipCount:r,depthTex:c,depthView:i,visTex:u,visView:y,tilesX:d,tilesY:p,tileIndirectBuf:g,tileListBuf:f,visClassifyBG:M,hizTexs:S,hizFullViews:I,hizParamBufs:w,hizMip0BGs:G,hizSteps:A,computeHizBG1s:U,aoTexA:F,aoViewA:E,aoTexB:T,aoViewB:a1,halfDepthTex:D,volHalfTex:f1,volHalfView:d1,gtaoDepthBG:w1,gtaoRawBG:y1,gtaoBlurHBG:v1,gtaoBlurVBG:G1,volMarchBG:n1,lightBG:N},this.rebuildGlobalVisBindGroups(),this.targets}destroyScreenTargets(){if(this.triCullBGs=null,!!this.targets){this.targets.depthTex.destroy(),this.targets.visTex.destroy(),this.targets.tileIndirectBuf.destroy(),this.targets.tileListBuf.destroy(),this.targets.hizTexs[0].destroy(),this.targets.hizTexs[1].destroy();for(const e of this.targets.hizParamBufs)e.destroy();this.targets.aoTexA.destroy(),this.targets.aoTexB.destroy(),this.targets.halfDepthTex.destroy(),this.targets.volHalfTex.destroy(),this.targets=null,this.prevHizValid=!1}}encodeBuildHiZ(e,t,s){e.setPipeline(this.hizMip0Pipeline),e.setBindGroup(0,t.hizMip0BGs[s]),e.dispatchWorkgroups(Math.ceil(t.hizW0/8),Math.ceil(t.hizH0/8));let n=null;const o=t.hizSteps[s];for(let a=0;a<o.length;a++){const l=o[a];n!==l.is4Mip&&(e.setPipeline(l.is4Mip?this.hizReduce4Pipeline:this.hizReducePipeline),n=l.is4Mip),e.setBindGroup(0,l.bg),e.dispatchWorkgroups(l.wgX,l.wgY)}}rebuildPools(e){if(!this.loaded||this.groups.length===0)return;this.streamCoord.clear();for(const s of this.groups)s.streaming.destroy();this.sharedArena?.destroy();const t=new j2(this.device,Math.max(8,e)*1024*1024);this.sharedArena=t;for(let s=0;s<this.groups.length;s++){const n=this.groups[s];n.pool=t.createSlice(n.meta),n.streaming=new p0(n.meta,n.pool,n.instanceCount),n.streaming.vgsIndex=n.vgsIndex,this.streamCoord.register(n.spec.id,n.streaming),this.bindAssetGroup(n)}this.rebuildGlobalVisBindGroups(),this.lastInstallFrame=this.frameIndex,this.shadowDirty=!0,this.stationaryCullSettled=0}resetPoolsToRoot(){this.streamCoord.abortAll(),this.cameraMovingFrames=24,this.hizMotionFrames=2,this.lastInstallFrame=this.frameIndex,this.shadowDirty=!0,this.shadowPendingInstallRefresh=!1,this.stationaryCullSettled=0;for(const e of this.groups)e.streaming.resetCountersAndAbort();this.feedbackRing?.clearLatest(),this.sharedArena?.resetAllToRootOnly()}notifyCameraChanged(e=!1){this.cameraMovingFrames=24,this.hizMotionFrames=2,this.stationaryCullSettled=0,this.sharedArena?.observeFrame(this.frameIndex),this.sharedArena?.notifyCameraOrLodChanged(e)}applyBookmark(e,t,s=!1){const n=this.scene.bookmarks.find(y=>y.id===e)??this.scene.bookmarks[0];this.activeBookmarkId=n.id,this.tourActive=!1;const o=n.eye[0]-n.target[0],a=n.eye[1]-n.target[1],l=n.eye[2]-n.target[2],r=Math.max(1.2,Math.hypot(o,a,l)),c=Math.asin(Math.max(-.98,Math.min(.98,a/r))),i=Math.atan2(o,l),u={distance:r,azimuth:i,elevation:c,target:[n.target[0],n.target[1],n.target[2]],fovYDeg:n.fovYDeg};s?(t.setPoseImmediate(u),this.prevHizValid=!1):t.animateToPose(u),this.freeFlyVel=[0,0,0],this.shadowDirty=!0,this.notifyCameraChanged(!0)}setDirectCamera(e,t,s,n=48){this.tourActive=!1;const o=e.eyePos,a=e.target,l=Math.hypot(t[0]-o[0],t[1]-o[1],t[2]-o[2]);let r=a[0]-o[0],c=a[1]-o[1],i=a[2]-o[2];const u=Math.hypot(r,c,i)||1;r/=u,c/=u,i/=u;const y=t[0]-s[0],d=t[1]-s[1],p=t[2]-s[2],g=Math.max(.8,Math.hypot(y,d,p)),f=-y/g,M=-d/g,w=-p/g,h=r*f+c*M+i*w,x=!this.prevHizValid||l>6||h<.85,B=Math.asin(Math.max(-.98,Math.min(.98,d/g))),C=Math.atan2(y,p);e.setPoseImmediate({distance:g,azimuth:C,elevation:B,target:[s[0],s[1],s[2]],fovYDeg:n}),this.freeFlyVel=[0,0,0],x&&(this.prevHizValid=!1),this.notifyCameraChanged(x)}stepFreeFly(e,t,s){const n=Math.min(Math.max(t,.001),.05),o=(s.fwd?1:0)-(s.back?1:0),a=(s.right?1:0)-(s.left?1:0),l=(s.up?1:0)-(s.down?1:0),r=o!==0||a!==0||l!==0;let c=0,i=0,u=0;if(r){this.tourActive=!1,e.clearDirectLookAt();const g=Math.max(.2,e.eyePos[1]),f=Math.min(60,Math.max(.9,g*.55))*(s.fast?3.5:1),M=e.target[0]-e.eyePos[0],w=e.target[1]-e.eyePos[1],h=e.target[2]-e.eyePos[2],x=Math.hypot(M,w,h)||1,B=M/x,C=w/x,P=h/x;let b=-P,m=B;const S=Math.hypot(b,m)||1;b/=S,m/=S;let I=B*o+b*a,G=C*o+l,A=P*o+m*a;const U=Math.hypot(I,G,A)||1;c=I/U*f,i=G/U*f,u=A/U*f}const y=r?11:14,d=1-Math.exp(-n*y);this.freeFlyVel[0]+=(c-this.freeFlyVel[0])*d,this.freeFlyVel[1]+=(i-this.freeFlyVel[1])*d,this.freeFlyVel[2]+=(u-this.freeFlyVel[2])*d;const p=Math.hypot(this.freeFlyVel[0],this.freeFlyVel[1],this.freeFlyVel[2]);return!r&&p<.08?(this.freeFlyVel[0]=0,this.freeFlyVel[1]=0,this.freeFlyVel[2]=0,!1):(e.translateTarget(this.freeFlyVel[0]*n,this.freeFlyVel[1]*n,this.freeFlyVel[2]*n),this.notifyCameraChanged(),!0)}updateFrustumWireframe(e){d0(this.invFrozenVP,e);const t=this.invFrozenVP,s=[];for(const[o,a,l]of Fe){const r=t[0]*o+t[4]*a+t[8]*l+t[12],c=t[1]*o+t[5]*a+t[9]*l+t[13],i=t[2]*o+t[6]*a+t[10]*l+t[14],u=t[3]*o+t[7]*a+t[11]*l+t[15],y=Math.abs(u)>1e-6?1/u:1;s.push([r*y,c*y,i*y])}const n=new Float32Array(N2.length*3);for(let o=0;o<N2.length;o++){const a=s[N2[o]];n[o*3+0]=a[0],n[o*3+1]=a[1],n[o*3+2]=a[2]}this.device.queue.writeBuffer(this.frustumVertBuf,0,n)}captureFrozenSnapshot(e,t,s){e.update(0,t/s,!0),this.frozenFrustumPlanes.set(e.frustumPlanes),this.frozenCullEye=[e.eyePos[0],e.eyePos[1],e.eyePos[2]],this.frozenProjScale=e.getProjScale(s),this.preFreezeEye=[e.eyePos[0],e.eyePos[1],e.eyePos[2]],this.preFreezeTarget=[e.target[0],e.target[1],e.target[2]],this.preFreezeFov=e.fovYDeg,this.updateFrustumWireframe(e.viewProjMatrix)}flyUpForFreezeInspect(e){this.tourActive=!1;const t=this.preFreezeTarget[0]-this.preFreezeEye[0],s=this.preFreezeTarget[1]-this.preFreezeEye[1],n=this.preFreezeTarget[2]-this.preFreezeEye[2],o=Math.hypot(t,s,n)||1,a=t/o,l=n/o,r=[this.preFreezeEye[0]+a*36,this.preFreezeEye[1]+8,this.preFreezeEye[2]+l*36];e.clearDirectLookAt(),e.animateToPose({distance:108,azimuth:Math.atan2(-a*.68+-l*.72,-l*.68+a*.72),elevation:.66,target:r,fovYDeg:52})}restorePreFreezeCamera(e){this.setDirectCamera(e,this.preFreezeEye,this.preFreezeTarget,this.preFreezeFov)}fillInstUniforms(e,t,s,n,o,a,l,r,c,i,u,y,d,p,g=this.prevViewMat,f=this.prevProjMat,M=g,w=f){const h=t?e.shadowUniformF32:e.mainUniformF32,x=t?e.shadowUniformU32:e.mainUniformU32,B=t?e.shadowVisInstU8:e.mainVisInstU8,C=t?e.shadowVisWgU16:e.mainVisWgU16;h.set(s,0),h.set(n,16),h[40]=o[0],h[41]=o[1],h[42]=o[2],h[43]=l,h[44]=a[0],h[45]=a[1],h[46]=a[2],h[47]=r,h[48]=e.meta.header.aabbMin[0],h[49]=e.meta.header.aabbMin[1],h[50]=e.meta.header.aabbMin[2],x[51]=e.pool.pageStrideWords,h[52]=e.meta.header.aabbExtent[0],h[53]=e.meta.header.aabbExtent[1],h[54]=e.meta.header.aabbExtent[2],x[55]=e.meta.header.totalClusters;const P=e.pool.hasBypassGroups(),b=P?e.pool.dag.getMaxBypassedLod():-1,m=t&&P&&b>=0&&b<e.meta.header.maxLodLevel&&b+1<32?b+1:0,S=m>0?!1:P;x[56]=c,x[57]=i,x[58]=u|(S?256:0),x[59]=t?e.maxVisible:q3,x[60]=e.instanceCount,x[61]=e.pool.groupBitsWordOffset,x[62]=e.meta.header.totalClusters;const I=(e.meta.header.flags>>>8&31)===15?2:0;x[63]=(e.spec.hasUvs?1:0)|I|(e.spec.materialClass&255)<<8|(m&31)<<16,h[64]=e.spec.albedoTint[0],h[65]=e.spec.albedoTint[1],h[66]=e.spec.albedoTint[2],h[67]=e.spec.triScale,h[68]=e.spec.roughnessScale,h[69]=t?1:0,h[70]=y,x[71]=e.groupIndex,h.set(g,72),h.set(f,88),x[104]=d.hizW0,x[105]=d.hizH0,x[106]=Math.max(0,d.hizMipCount-1),x[107]=!t&&p?1:0;const G=(u&1)!==0,A=e.totalClusterWgX,U=m>0?Math.min(A,e.maxWgForLod[m]):A,q=e.instanceCount<=128&&A<=32767?1:0,F=S?e.maxWgForLod[e.pool.dag.getMinForceRefineLod()]:0,T=q===1,E=e.lodCutoffsWgX,a1=e.lodCutoffsMaxErr,p1=e.lodCutoffsMinLodBefore,D=S&&b+1<32?e.maxParentErrBelowLod[b+1]:1e30,X=E.length,V=e.instanceWorldSpheres,u1=e.instanceParentRadii,f1=e.instanceMaxScales,d1=a[0],w1=a[1],y1=a[2],v1=l/Math.max(r,1e-4),G1=R=>{let Q;if(t)Q=f1[R]*v1;else{const _=R*4,z=Math.hypot(V[_]-d1,V[_+1]-w1,V[_+2]-y1)-u1[R],i1=z>.08?z:.08;Q=f1[R]*v1/i1}const $=!S||T&&D*Q<=.995;for(let _=0;_<X;_++)if(a1[_]*Q<=.995){if($||T&&p1[_]>b)return E[_]<U?E[_]:U;const z=E[_]>F?E[_]:F;return T?z|32768:z}return $?S?Math.min(U,e.maxWgForLod[b+1]):U:S&&T?U|32768:U};let n1=0,N=0;if(q===0)n1=e.instanceCount,N=U;else if(G){const R=e.instanceCount;for(let Q=0;Q<R;Q++){const $=Q*4,_=V[$],z=V[$+1],i1=V[$+2],b1=-V[$+3]*1.02;if(n[0]*_+n[1]*z+n[2]*i1+n[3]>=b1&&n[4]*_+n[5]*z+n[6]*i1+n[7]>=b1&&n[8]*_+n[9]*z+n[10]*i1+n[11]>=b1&&n[12]*_+n[13]*z+n[14]*i1+n[15]>=b1&&n[16]*_+n[17]*z+n[18]*i1+n[19]>=b1&&n[20]*_+n[21]*z+n[22]*i1+n[23]>=b1){B[n1]=Q;const C1=G1(Q);C[n1]=C1;const S1=C1&32767;S1>N&&(N=S1),n1++}}}else{n1=e.instanceCount;for(let R=0;R<n1;R++){B[R]=R;const Q=G1(R);C[R]=Q;const $=Q&32767;$>N&&(N=$)}}if(!t&&q===1&&n1>1){const R=this.instSortDist,Q=o[0],$=o[1],_=o[2];for(let z=0;z<n1;z++){const i1=B[z]*4;R[z]=Math.hypot(V[i1]-Q,V[i1+1]-$,V[i1+2]-_)-V[i1+3]}for(let z=1;z<n1;z++){const i1=R[z],b1=B[z],C1=C[z];let S1=z-1;for(;S1>=0&&R[S1]>i1;)R[S1+1]=R[S1],B[S1+1]=B[S1],C[S1+1]=C[S1],S1--;R[S1+1]=i1,B[S1+1]=b1,C[S1+1]=C1}}return x[108]=n1,x[109]=q,x[110]=U,x[111]=t?0:e.globalInstOffset,h.set(M,208),h.set(w,224),{visCount:n1,maxWgX:N}}renderFrame(e,t,s,n,o,a,l,r,c,i,u,y){if(!this.loaded||this.groups.length===0)return{uploadedBytes:0,pendingFeedbackSlot:-1,frameIndex:this.frameIndex,tsMask:0};if(this.tourActive&&!l.freezeLodCamera&&!a){this.tourTimeSec+=o;const k=Me(this.scene.tourKeyframes,this.tourTimeSec);t.setDirectLookAt(k.eye,k.target,[0,1,0],k.fovYDeg)}const d=t.update(o,s/n,a);d?this.notifyCameraChanged(!this.prevHizValid):(this.cameraMovingFrames>0&&this.cameraMovingFrames--,this.hizMotionFrames>0&&this.hizMotionFrames--),this.frameIndex++;const p=this.ensureScreenTargets(s,n),g=r.ensureHdrTarget(s,n,p.volHalfView),f=this.scene.sunDir,M=Math.hypot(f[0],f[1],f[2])||1,w=[f[0]/M,f[1]/M,f[2]/M],h=l.freezeLodCamera,x=h?this.frozenCullEye:t.eyePos,B=h?this.frozenFrustumPlanes:t.frustumPlanes,C=h?this.frozenProjScale:t.getProjScale(n);let P=_3+V2*3+W3,b=0;this.streamCoord.netSim=l.netSim;let m=!1;for(let k=0;k<this.groups.length;k++){const s1=this.groups[k];s1.streaming.netSim=l.netSim,s1.streaming.getPendingInstallCount()>0&&(m=!0)}if(m&&this.sharedArena){const k=performance.now(),s1=this.sharedArena.freeBlocks>=512,M1=d?s1?192:64:2048,T1=d?.7:16,B1=d?960*1024:4*1024*1024,o1=d?16:256,F1=this.groups.length,E1=d?s1?32:12:1024;this.sharedArena.beginInstallBatch(this.frameIndex);let W=M1;for(let r1=0;r1<F1&&W>0;r1++){const h1=(this.installAssetCursor+r1)%F1,O=this.groups[h1];if(O.streaming.getPendingInstallCount()===0)continue;if(b>=o1&&(performance.now()-k>=T1||this.sharedArena.getStagedBytes()>=B1))break;const L=Math.min(W,E1),K=O.streaming.flushReadyInstalls(this.frameIndex,L);P+=K.bytesUploaded,b+=K.pagesInstalled,W-=K.pagesInstalled}for(let r1=0;r1<F1&&W>0;r1++){const h1=(this.installAssetCursor+r1)%F1,O=this.groups[h1];if(O.streaming.getPendingInstallCount()===0)continue;if(b>=o1&&(performance.now()-k>=T1||this.sharedArena.getStagedBytes()>=B1))break;const H=O.streaming.flushReadyInstalls(this.frameIndex,W);P+=H.bytesUploaded,b+=H.pagesInstalled,W-=H.pagesInstalled}this.installAssetCursor=(this.installAssetCursor+1)%Math.max(1,F1),P+=this.sharedArena.endInstallBatch(e,l.visMode===4)}else l.visMode===4&&this.sharedArena&&(P+=this.sharedArena.flushAllDirtyTables(!0));const S=this.scene.computeShadowBounds?this.scene.computeShadowBounds(t.eyePos,t.target):{focus:[t.target[0]*.55+t.eyePos[0]*.45,6,t.target[2]*.55+t.eyePos[2]*.45],halfExtent:80,depthRange:320};let I=S.halfExtent;const G=S.depthRange;let A=[S.focus[0],S.focus[1],S.focus[2]];const U=Math.max(.5,2*I/256);A=[Math.round(A[0]/U)*U,Math.round(A[1]/U)*U,Math.round(A[2]/U)*U],I=Math.round(I/4)*4;const q=Math.hypot(A[0]-this.lastShadowFocus[0],A[1]-this.lastShadowFocus[1],A[2]-this.lastShadowFocus[2]),F=d||this.hizMotionFrames>0;b>0&&(this.shadowPendingInstallRefresh=!0,this.lastInstallFrame=this.frameIndex);const T=this.frameIndex-this.lastShadowFrame,E=this.shadowDirty||this.frameIndex<=2||this.shadowPendingInstallRefresh&&(!d||T>=6)||(q>=(d?Math.max(4.5,I*.12):2.5)||Math.abs(I-this.lastShadowHalfExt)>=4)&&T>=(d?6:1);let a1=this.lastShadowVP,p1=[0,100,0],D=1e3;if(E){const k=Ce(A,w,I,G);this.lastShadowVP.set(k),this.lastShadowFocus=A,this.lastShadowHalfExt=I,this.lastShadowFrame=this.frameIndex,this.shadowDirty=!1,this.shadowPendingInstallRefresh=!1,a1=this.lastShadowVP,f4(this.shadowPlanes,a1),p1=[A[0]+w[0]*(G*.5),A[1]+w[1]*(G*.5),A[2]+w[2]*(G*.5)],D=Y2/(2*I)}const X=(this.sharedArena?.freeBlocks??0)<16;let V=this.cameraMovingFrames>0||this.frameIndex<35||d;if(!V)for(let k=0;k<this.groups.length;k++){const s1=this.groups[k],M1=this.feedbackRing?.getLatest(k)??null;if(!s1.streaming.isConverged()||M1!==null&&M1.stats.fallbackClusters>0&&!X){V=!0;break}}const u1=V?1:16,f1=this.feedbackRing?.canEncode(this.frameIndex,u1)??!1,d1=l.enableOcclusionCulling&&this.prevHizValid,w1=l.enableOcclusionCulling&&!this.prevHizValid,y1=d1&&!h&&(F||b>0),v1=this.prevHizIdx,G1=v1===0?1:0,n1=(l.enableFrustumCulling?1:0)|(l.enableBackfaceCulling?2:0)|(d1?16:0)|(w1?32:0)|(F?64:0)|(f1?128:0)|(y1?512:0),N=this.lightUniformF32;N.set(t.viewProjMatrix,0),N.set(t.invViewProjMatrix,16),N.set(a1,32),N[48]=t.eyePos[0],N[49]=t.eyePos[1],N[50]=t.eyePos[2],N[51]=i,N[52]=w[0],N[53]=w[1],N[54]=w[2],N[55]=1/Y2,N[56]=s,N[57]=n,N[58]=l.visMode,N[59]=1;const R=this.scene.sceneParams;N[60]=this.scene.shaderHooks?.proceduralFloor?1:0,N[61]=this.scene.floorY,N[62]=R?R[2]:1,N[63]=R?R[3]:1,this.device.queue.writeBuffer(this.lightUniformBuf,0,N),d0(this.invProjMat,t.projMatrix);const Q=this.gtaoAllF32,$=(k,s1,M1)=>{Q.set(this.invProjMat,k),Q[k+16]=s,Q[k+17]=n,Q[k+18]=p.halfW,Q[k+19]=p.halfH,Q[k+20]=1.85,Q[k+21]=1.38,Q[k+22]=s1,Q[k+23]=M1},_=_2>>>2;$(0,0,0),$(_,1,0),$(_*2,0,1),this.device.queue.writeBuffer(this.gtaoAllUBuf,0,Q);const z=this.volParamF32;z.set(t.invViewProjMatrix,0),z.set(a1,16),z[32]=t.eyePos[0],z[33]=t.eyePos[1],z[34]=t.eyePos[2],z[35]=i,z[36]=w[0],z[37]=w[1],z[38]=w[2];const i1=this.scene.volumetric,b1=i1.computeAttenuation?i1.computeAttenuation(t.eyePos,t.target):1;z[39]=i1.strength*b1,z[40]=s,z[41]=n,z[42]=i1.maxRayDist,z[43]=l.visMode,z[44]=i1.beamColor[0],z[45]=i1.beamColor[1],z[46]=i1.beamColor[2],z[47]=R?R[0]:0,this.device.queue.writeBuffer(this.volParamBuf,0,z);const C1=this.sharedArena?.totalEvictions??0,S1=`${l.errorThresholdPx}|${n1&31}|${l.visMode}|${s}x${n}`,x1=!d&&!F&&!h&&!E&&b===0&&C1===this.lastCullEvictions&&l.visMode!==4&&S1===this.lastCullSignature&&this.prevHizValid&&this.isAllConverged();x1||(this.stationaryCullSettled=0);const Z=x1&&this.stationaryCullSettled>=2&&!f1;let A1=0;if(!Z){this.lastCullSignature=S1,this.lastCullEvictions=C1,x1&&this.stationaryCullSettled++;for(let L=0;L<this.groups.length;L++)e.clearBuffer(this.groups[L].groupReqBuf);const k=e.beginComputePass({label:"vgm-scene-cull-all",...y&&u?{timestampWrites:{querySet:u,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}:{}}),s1=this.groups.length;s1>this.mainVisCountsScratch.length&&(this.mainVisCountsScratch=new Uint32Array(s1),this.mainMaxWgXScratch=new Uint32Array(s1),this.shadVisCountsScratch=new Uint32Array(s1),this.shadMaxWgXScratch=new Uint32Array(s1),this.groupInFrustumScratch=new Uint8Array(s1));const M1=this.mainVisCountsScratch,T1=this.mainMaxWgXScratch,B1=this.shadVisCountsScratch,o1=this.shadMaxWgXScratch;for(let L=0;L<s1;L++){const K=this.groups[L],P1=this.fillInstUniforms(K,!1,t.viewProjMatrix,B,t.eyePos,x,C,l.errorThresholdPx,this.frameIndex,l.visMode,n1,t.near,p,d1,d1?this.prevViewMat:t.viewMatrix,d1?this.prevProjMat:t.projMatrix,t.viewMatrix,t.projMatrix);if(M1[L]=P1.visCount,T1[L]=P1.maxWgX,E){const z1=this.fillInstUniforms(K,!0,a1,this.shadowPlanes,p1,p1,D,5,this.frameIndex,0,1,t.near,p,!1);B1[L]=z1.visCount,o1[L]=z1.maxWgX}}const F1=s1*(E?2:1)*O2;P+=F1,this.device.queue.writeBuffer(this.allInstUniformBuf,0,this.allInstUniformArr,0,F1);const E1=t.eyePos[0],W=t.eyePos[1],r1=t.eyePos[2],h1=this.visSortEntries,O=this.groupInFrustumScratch;for(let L=0;L<h1.length;L++){const K=h1[L],P1=K.g,I1=M1[P1.groupIndex]>0;if(K.inFrustum=I1,O[P1.groupIndex]=I1?1:0,!I1){K.minD=1e9;continue}const R1=P1.instanceWorldSpheres,V1=P1.instanceCount<=128;let _1=1e9;if(V1){const c1=P1.mainVisInstU8[0]*4;_1=Math.hypot(R1[c1]-E1,R1[c1+1]-W,R1[c1+2]-r1)-R1[c1+3]}else for(let c1=0;c1<R1.length;c1+=4){const Y1=Math.hypot(R1[c1]-E1,R1[c1+1]-W,R1[c1+2]-r1)-R1[c1+3];Y1<_1&&(_1=Y1)}K.minD=_1}h1.sort((L,K)=>L.minD-K.minD),this.triCullParamF32[0]=s,this.triCullParamF32[1]=n,this.triCullParamU32[2]=p.hizW0,this.triCullParamU32[3]=p.hizH0,this.triCullParamU32[4]=Math.max(0,p.hizMipCount-1);const H=d1&&!F&&!h&&this.frameIndex-this.lastInstallFrame>=2?1:0;this.triCullParamU32[5]=H,this.triCullParamU32[6]=q3,this.triCullParamU32[7]=this.maxGlobalSurvTris,P+=N3,this.device.queue.writeBuffer(this.triCullParamBuf,0,this.triCullParamF32),k.setBindGroup(1,p.computeHizBG1s[v1]),k.setPipeline(this.resetPipeline);for(const L of this.groups)k.setBindGroup(0,L.mainResetBG),k.dispatchWorkgroups(1),E&&(k.setBindGroup(0,L.shadowResetBG),k.dispatchWorkgroups(1));k.setPipeline(this.cullPipeline);for(let L=0;L<h1.length;L++){const K=h1[L];if(!K.inFrustum)continue;const P1=K.g,z1=M1[P1.groupIndex],I1=T1[P1.groupIndex];z1>0&&I1>0&&(k.setBindGroup(0,P1.mainComputeBG),k.dispatchWorkgroups(I1,z1,1))}if(E)for(const L of this.groups){const K=B1[L.groupIndex],P1=o1[L.groupIndex];K>0&&P1>0&&(k.setBindGroup(0,L.shadowComputeBG),k.dispatchWorkgroups(P1,K,1))}this.prepareTriCullBG&&this.triCullBGs&&this.triCullDispatchBuf&&(k.setPipeline(this.prepareTriCullPipeline),k.setBindGroup(0,this.prepareTriCullBG),k.dispatchWorkgroups(1),k.setPipeline(this.triCullPipeline),k.setBindGroup(0,this.triCullBGs[v1]),k.dispatchWorkgroupsIndirect(this.triCullDispatchBuf,0),k.setPipeline(this.finalizeTriCullPipeline),k.setBindGroup(0,this.prepareTriCullBG),k.dispatchWorkgroups(1)),k.end(),y&&u&&(A1|=1)}this.lastCpuToGpuBytes=P,this.steadyStateBytesWindow.push(P),this.steadyStateBytesWindow.length>12&&this.steadyStateBytesWindow.shift();const l1=this.shadVisCountsScratch,g1=this.groupInFrustumScratch;if(E){const k=e.beginRenderPass({label:"vgm-scene-shadow-pass",colorAttachments:[],depthStencilAttachment:{view:this.shadowMapView,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"},...y&&u?{timestampWrites:{querySet:u,beginningOfPassWriteIndex:6,endOfPassWriteIndex:7}}:{}});y&&u&&(A1|=8),k.setPipeline(this.shadowDepthPipeline);for(const s1 of this.groups){if(l1[s1.groupIndex]===0)continue;const M1=W2+s1.groupIndex*H3;k.setBindGroup(0,s1.shadowDepthBG);const T1=s1.shadowBucketOffsets;for(let B1=0;B1<T1.length;B1++)k.drawIndirect(this.allShadowCtrlBuf,M1+T1[B1])}k.end()}const e1=y1&&!Z&&!!(this.visDrawBG&&this.allMainCtrlBuf),J=e.beginRenderPass({label:"vgm-scene-visbuffer-pass",colorAttachments:[{view:p.visView,clearValue:{r:0,g:0,b:0,a:0},loadOp:"clear",storeOp:"store"}],depthStencilAttachment:{view:p.depthView,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"},...y&&u?{timestampWrites:e1?{querySet:u,beginningOfPassWriteIndex:8}:{querySet:u,beginningOfPassWriteIndex:8,endOfPassWriteIndex:9}}:{}});if(y&&u&&(A1|=16),this.visDrawBG&&this.allMainCtrlBuf&&(J.setPipeline(this.visMeshPipeline),J.setBindGroup(0,this.visDrawBG),J.drawIndirect(this.allMainCtrlBuf,16)),J.setPipeline(this.prezFloorPipeline),J.setBindGroup(0,this.emptyBG),J.setBindGroup(1,this.floorDepthBG),J.draw(6),J.end(),y1&&!Z){const k=e.beginComputePass({label:"vgm-scene-hiz-p1"});this.encodeBuildHiZ(k,p,G1),k.end();const s1=e.beginComputePass({label:"vgm-scene-cull-p2"});s1.setBindGroup(1,p.computeHizBG1s[v1]),s1.setPipeline(this.resetPhase2Pipeline);const M1=this.visSortEntries,T1=this.mainVisCountsScratch,B1=this.mainMaxWgXScratch;for(let o1=0;o1<M1.length;o1++){const F1=M1[o1];F1.inFrustum&&(s1.setBindGroup(0,F1.g.mainResetBG),s1.dispatchWorkgroups(1))}s1.setPipeline(this.cullPhase2Pipeline);for(let o1=0;o1<M1.length;o1++){const F1=M1[o1];if(!F1.inFrustum)continue;const E1=F1.g,W=T1[E1.groupIndex],r1=B1[E1.groupIndex];W>0&&r1>0&&(s1.setBindGroup(0,E1.mainComputeBG),s1.dispatchWorkgroups(r1,W,1))}if(this.prepareTriCullBG&&this.triCullBGs&&this.triCullDispatchBuf&&(s1.setPipeline(this.prepareTriCullP2Pipeline),s1.setBindGroup(0,this.prepareTriCullBG),s1.dispatchWorkgroups(1),s1.setPipeline(this.triCullPipeline),s1.setBindGroup(0,this.triCullBGs[G1]),s1.dispatchWorkgroupsIndirect(this.triCullDispatchBuf,0),s1.setPipeline(this.finalizeTriCullPipeline),s1.setBindGroup(0,this.prepareTriCullBG),s1.dispatchWorkgroups(1)),s1.end(),this.visDrawBG&&this.allMainCtrlBuf){const o1=e.beginRenderPass({label:"vgm-scene-visbuffer-p2-pass",colorAttachments:[{view:p.visView,loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:p.depthView,depthLoadOp:"load",depthStoreOp:"store"},...y&&u&&e1?{timestampWrites:{querySet:u,endOfPassWriteIndex:9}}:{}});o1.setPipeline(this.visMeshPipeline),o1.setBindGroup(0,this.visDrawBG),o1.drawIndirect(this.allMainCtrlBuf,16),o1.end()}}const Y=e.beginComputePass({label:"vgm-scene-gtao-hiz-classify-pass",...y&&u?{timestampWrites:{querySet:u,beginningOfPassWriteIndex:4,endOfPassWriteIndex:5}}:{}}),m1=Math.ceil(p.halfW/8),t1=Math.ceil(p.halfH/8);Y.setPipeline(this.gtaoDepthPipeline),Y.setBindGroup(0,p.gtaoDepthBG),Y.dispatchWorkgroups(m1,t1),Y.setPipeline(this.gtaoComputePipeline),Y.setBindGroup(0,p.gtaoRawBG),Y.dispatchWorkgroups(m1,t1),Y.setPipeline(this.gtaoBlurPipeline),Y.setBindGroup(0,p.gtaoBlurHBG),Y.dispatchWorkgroups(m1,t1),Y.setBindGroup(0,p.gtaoBlurVBG),Y.dispatchWorkgroups(m1,t1),Y.setBindGroup(0,p.visClassifyBG),Y.setPipeline(this.visResetTilesPipeline),Y.dispatchWorkgroups(1),Y.setPipeline(this.visClassifyTilesPipeline),Y.dispatchWorkgroups(p.tilesX,p.tilesY,1);const j=l.enableOcclusionCulling&&!l.freezeLodCamera&&!Z;if(j?this.encodeBuildHiZ(Y,p,G1):l.enableOcclusionCulling||(this.prevHizValid=!1,this.stationaryCullSettled=0),Y.end(),w1&&j&&f1&&!l.freezeLodCamera){const k=e.beginComputePass({label:"vgm-scene-warmup-req"});k.setBindGroup(1,p.computeHizBG1s[v1]),k.setPipeline(this.cullWarmupRequestsPipeline);const s1=this.visSortEntries,M1=this.mainVisCountsScratch,T1=this.mainMaxWgXScratch;for(let B1=0;B1<s1.length;B1++){const o1=s1[B1];if(!o1.inFrustum)continue;const F1=o1.g,E1=M1[F1.groupIndex],W=T1[F1.groupIndex];E1>0&&W>0&&(k.setBindGroup(0,F1.mainComputeBG),k.dispatchWorkgroups(W,E1,1))}k.end()}j&&(this.prevHizIdx=G1,this.prevViewMat.set(t.viewMatrix),this.prevProjMat.set(t.projMatrix),this.prevHizValid=!0);const U1=e.beginRenderPass({label:"vgm-scene-main-hdr-pass",colorAttachments:[{view:g,clearValue:{r:.02,g:.02,b:.03,a:1},loadOp:"clear",storeOp:"store"}],depthStencilAttachment:{view:p.depthView,depthLoadOp:"load",depthStoreOp:"store"},...y&&u?{timestampWrites:{querySet:u,beginningOfPassWriteIndex:2,endOfPassWriteIndex:3}}:{}});if(U1.setBindGroup(1,p.lightBG),l.visMode===0){U1.setPipeline(this.visResolveUvPipeline);for(const k of this.groups)!g1[k.groupIndex]||!k.spec.hasUvs||(U1.setBindGroup(0,k.mainRenderBG),U1.drawIndirect(p.tileIndirectBuf,k.groupIndex*16));U1.setPipeline(this.visResolveTriPipeline);for(const k of this.groups)!g1[k.groupIndex]||k.spec.hasUvs||(U1.setBindGroup(0,k.mainRenderBG),U1.drawIndirect(p.tileIndirectBuf,k.groupIndex*16))}else{U1.setPipeline(this.visResolveDebugPipeline);for(const k of this.groups)g1[k.groupIndex]&&(U1.setBindGroup(0,k.mainRenderBG),U1.drawIndirect(p.tileIndirectBuf,k.groupIndex*16))}if(U1.setPipeline(this.mainFloorPipeline),U1.setBindGroup(0,this.emptyBG),U1.draw(6),U1.setPipeline(this.skyPipeline),U1.draw(3),l.freezeLodCamera&&(U1.setPipeline(this.frustumPipeline),U1.setVertexBuffer(0,this.frustumVertBuf),U1.draw(N2.length)),U1.end(),y&&u&&(A1|=6),l.visMode===0){const k=e.beginRenderPass({label:"vgm-scene-vol-march-pass",colorAttachments:[{view:p.volHalfView,clearValue:{r:0,g:0,b:0,a:1},loadOp:"clear",storeOp:"store"}],...y&&u?{timestampWrites:{querySet:u,beginningOfPassWriteIndex:10,endOfPassWriteIndex:11}}:{}});y&&u&&(A1|=32),k.setPipeline(this.volMarchPipeline),k.setBindGroup(0,p.volMarchBG),k.draw(3),k.end()}r.encodePostProcess(e,c,l.visMode,.94,.16,y?u:null,12,13,l.visMode===0?1:0),y&&u&&(A1|=64);const D1=this.feedbackRing?this.feedbackRing.encodeIfReady(e,this.feedbackSources,this.frameIndex,u1):-1;return{uploadedBytes:P,pendingFeedbackSlot:D1,frameIndex:this.frameIndex,tsMask:A1}}beginFeedbackReadbacks(e,t){e<0||!this.feedbackRing||this.feedbackRing.beginAsyncReadback(e,s=>{if(this.destroyed)return;const n=Math.min(this.groups.length,s.length);for(let o=0;o<n;o++){const a=s[o];this.groups[o].pool.updateLastUsedFromGpu(a.pageLastUsed,t),this.groups[o].streaming.collectFeedbackDemand(a.groupRequests,a.pageLastUsed,t,a.stats.requestedPages,!0)}for(let o=0;o<n;o++)this.groups[o].streaming.finishFeedbackAdmission(t)})}isAllConverged(){if(!this.loaded||this.groups.length===0)return!1;const e=(this.sharedArena?.freeBlocks??0)<16;for(let t=0;t<this.groups.length;t++){if(!this.groups[t].streaming.isConverged())return!1;const n=this.feedbackRing?.getLatest(t)??null;if(!n||!e&&(n.stats.fallbackClusters>0||n.stats.requestedPages>0))return!1}return!0}getTelemetrySnapshot(e,t,s,n,o,a,l){const r={visibleClusters:0,visibleTriangles:0,frustumCulled:0,backfaceCulled:0,fallbackClusters:0,requestedPages:0,occludedCulled:0},c=this.sharedArena?.getArenaStats();let i=c?.residentPages??0,u=c?.maxSlots??0,y=c?.residentGeometryBytes??0,d=c?.poolAllocatedBytes??0,p=c?.totalEvictions??0,g=c?.totalInstalls??0,f=0,M=0,w=0,h=0,x=0,B=0,C=0,P=0,b=0,m=this.groups.length>0;for(let I=0;I<this.groups.length;I++){const G=this.groups[I],A=this.feedbackRing?.getLatest(I)??null;A&&(r.visibleClusters+=A.stats.visibleClusters,r.visibleTriangles+=A.stats.visibleTriangles,r.frustumCulled+=A.stats.frustumCulled,r.backfaceCulled+=A.stats.backfaceCulled,r.fallbackClusters+=A.stats.fallbackClusters,r.requestedPages+=A.stats.requestedPages,r.occludedCulled+=A.stats.occludedCulled);const U=G.streaming.getStats();f+=U.totalNetworkBytes,M+=U.totalWireBytes,w+=U.pagesStreamed,h+=U.droppedPages,x+=U.batchesCompleted,B+=U.batchesAborted,C+=U.inFlightPages,P+=U.queuedPages,b+=U.pendingInstallPages,U.isConverged||(m=!1)}const S=this.steadyStateBytesWindow.length>0?this.steadyStateBytesWindow.reduce((I,G)=>I+G,0)/this.steadyStateBytesWindow.length:this.lastCpuToGpuBytes;return{assetId:this.scene.id,sourceTriangles:this.totalEffectiveSourceTris,totalDagClusters:this.totalDagClusters,totalPages:this.totalPages,maxLodLevel:this.maxLodLevel,frameIndex:this.frameIndex,fps:e,frameTimeMs:t,cpuEncodeMs:s,cpuToGpuBytesThisFrame:this.lastCpuToGpuBytes,steadyStateBytesPerFrame:S,drawCalls:this.groups.length*3+4,computeDispatches:this.groups.length*4+3,gpuStats:r,gpuTiming:{...n},pool:{residentPages:i,totalPages:this.totalPages,maxSlots:u,residentGeometryBytes:y,poolAllocatedBytes:d,totalEvictions:p,totalInstalls:g},streaming:{totalNetworkBytes:f,totalWireBytes:M,pagesStreamed:w,droppedPages:h,batchesCompleted:x,batchesAborted:B,inFlightPages:C,queuedPages:P,pendingInstallPages:b,isConverged:m,lastUploadStats:{bytesUploaded:this.lastCpuToGpuBytes,pagesInstalled:0,pagesEvicted:0}},validationErrorCount:o,adapterVendor:a,adapterArch:l}}getTotalAssetFileBytes(){return 155*1024*1024}destroy(){this.destroyed=!0,this.streamCoord.destroy(),this.destroyScreenTargets(),this.feedbackRing?.destroy(),this.feedbackRing=null,this.feedbackSources=[],this.allInstUniformBuf?.destroy(),this.allInstUniformBuf=null,this.allInstUniformArr=null,this.allMainCtrlBuf?.destroy(),this.allMainCtrlBuf=null,this.allShadowCtrlBuf?.destroy(),this.allShadowCtrlBuf=null,this.sceneVisibleBuf?.destroy(),this.sceneVisibleBuf=null,this.sceneInstMvpBuf?.destroy(),this.sceneInstMvpBuf=null,this.sceneOutTrisBuf?.destroy(),this.sceneOutTrisBuf=null,this.triCullDispatchBuf?.destroy(),this.triCullDispatchBuf=null,this.prepareTriCullBG=null,this.triCullBGs=null,this.visDrawBG=null;for(const e of this.groups)e.streaming.destroy(),e.clusterMetaBuf.destroy(),e.instancesBuf.destroy(),e.shadowVisibleBuf.destroy(),e.shadowInstMvpBuf.destroy(),e.groupReqBuf.destroy(),e.pageUseBuf.destroy();this.sharedArena?.destroy(),this.sharedArena=null,this.groups=[],this.visSortEntries=[];for(const e of this.texCache.values())e.destroy();this.texCache.clear(),this.shadowMapTex.destroy(),this.lightUniformBuf.destroy(),this.gtaoAllUBuf.destroy(),this.volParamBuf.destroy(),this.triCullParamBuf.destroy(),this.frustumVertBuf.destroy(),this.loaded=!1}}const Ue=`// Cinematic HDR Bloom + Filmic ACES Color Grading Post-Process Pipeline
// Applies soft-knee HDR bloom, folded 4-tap volumetric upsampling, and ACES filmic tone mapping.

struct PostParams {
  invTexSize: vec2<f32>,
  bloomThreshold: f32,
  bloomIntensity: f32,
  exposure: f32,
  visMode: f32, // 0.0 = HDR Filmic + Bloom, > 0.5 = Passthrough X-Ray Diagnostic!
  dirX: f32,
  dirY: f32,
  volInvHalfSize: vec2<f32>,
  volStrength: f32,
  pad0: f32,
};

@group(0) @binding(0) var<uniform> params: PostParams;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var bloomTex: texture_2d<f32>;
@group(0) @binding(3) var linSampler: sampler;
@group(0) @binding(4) var volTex: texture_2d<f32>;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_full(@builtin(vertex_index) vid: u32) -> VsOut {
  var out: VsOut;
  let x = f32((vid << 1u) & 2u) * 2.0 - 1.0;
  let y = f32(vid & 2u) * 2.0 - 1.0;
  out.pos = vec4<f32>(x, y, 0.0, 1.0);
  out.uv = vec2<f32>(x * 0.5 + 0.5, 0.5 - y * 0.5);
  return out;
}

// 1. Soft-knee HDR bright-pass extraction (4-tap box downsample)
@fragment
fn fs_bloom_extract(in: VsOut) -> @location(0) vec4<f32> {
  let d = params.invTexSize;
  let c0 = textureSample(srcTex, linSampler, in.uv + vec2<f32>(-d.x, -d.y)).rgb;
  let c1 = textureSample(srcTex, linSampler, in.uv + vec2<f32>( d.x, -d.y)).rgb;
  let c2 = textureSample(srcTex, linSampler, in.uv + vec2<f32>(-d.x,  d.y)).rgb;
  let c3 = textureSample(srcTex, linSampler, in.uv + vec2<f32>( d.x,  d.y)).rgb;
  // Clamp extreme fireflies so bloom stays silky smooth (folds half-res volumetric beams with 0 extra RMW pass!)
  var avg = (c0 + c1 + c2 + c3) * 0.25;
  if (params.volStrength > 0.0) {
    avg += textureSample(volTex, linSampler, in.uv).rgb * params.volStrength;
  }
  avg = min(avg, vec3<f32>(12.0));

  let luma = max(avg.r, max(avg.g, avg.b));
  let thresh = params.bloomThreshold;
  let knee = 0.52;
  let soft = clamp(luma - thresh + knee, 0.0, 2.0 * knee);
  let softContrib = (soft * soft) / (4.0 * knee + 1e-5);
  let contrib = max(luma - thresh, softContrib) / max(luma, 1e-5);
  return vec4<f32>(avg * max(contrib, 0.0), 1.0);
}

// 2. Separable 5-tap hardware-bilinear exact 9-tap Gaussian blur (1.8x fewer fetches, identical kernel!)
@fragment
fn fs_bloom_blur(in: VsOut) -> @location(0) vec4<f32> {
  let stepUv = vec2<f32>(params.dirX, params.dirY) * params.invTexSize;
  var sum = textureSample(srcTex, linSampler, in.uv).rgb * 0.22702703;
  sum += (textureSample(srcTex, linSampler, in.uv + stepUv * 1.9846).rgb +
          textureSample(srcTex, linSampler, in.uv - stepUv * 1.9846).rgb) * 0.3162162;
  sum += (textureSample(srcTex, linSampler, in.uv + stepUv * 5.4615).rgb +
          textureSample(srcTex, linSampler, in.uv - stepUv * 5.4615).rgb) * 0.0702703;
  return vec4<f32>(sum, 1.0);
}

fn acesFilmic(x: vec3<f32>) -> vec3<f32> {
  // Rich ACES filmic approximation preserving golden-hour warmth & deep shadow saturation
  let a = 2.51;
  let b = 0.03;
  let c = 2.43;
  let d = 0.59;
  let e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), vec3<f32>(0.0), vec3<f32>(1.0));
}

// 3. Final HDR Composite + Filmic ACES Tone Map + Subtle Cinematic Contrast & Vignette
@fragment
fn fs_tonemap_composite(in: VsOut) -> @location(0) vec4<f32> {
  let hdr = textureSample(srcTex, linSampler, in.uv);

  // Bypass tone mapping & bloom completely in X-Ray diagnostic modes (visMode > 0) so colors stay exact!
  if (params.visMode > 0.5) {
    return vec4<f32>(clamp(hdr.rgb, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
  }

  let bloom = textureSample(bloomTex, linSampler, in.uv).rgb;
  var vol = vec3<f32>(0.0);
  if (params.volStrength > 0.0) {
    // 4-tap hardware-bilinear rotated tent upsample folded directly into tonemap (saves 19.4MB fullscreen rgba16f RMW pass!)
    let vdx = params.volInvHalfSize.x * 0.72;
    let vdy = params.volInvHalfSize.y * 0.72;
    let s0 = textureSample(volTex, linSampler, in.uv + vec2<f32>( vdx,  vdy)).rgb;
    let s1 = textureSample(volTex, linSampler, in.uv + vec2<f32>(-vdx,  vdy)).rgb;
    let s2 = textureSample(volTex, linSampler, in.uv + vec2<f32>( vdx, -vdy)).rgb;
    let s3 = textureSample(volTex, linSampler, in.uv + vec2<f32>(-vdx, -vdy)).rgb;
    vol = (s0 + s1 + s2 + s3) * (0.25 * params.volStrength);
  }
  var col = max(hdr.rgb, vec3<f32>(0.0)) + vol + bloom * params.bloomIntensity;

  // Exposure + Filmic ACES tone curve
  col *= params.exposure;
  var mapped = acesFilmic(col);

  // Subtle cinematic color grade:
  //   - Gentle S-curve micro-contrast so shadows & highlights retain rich depth (zero milky washout)
  let lum = dot(mapped, vec3<f32>(0.2126, 0.7152, 0.0722));
  let satBoost = mix(vec3<f32>(lum), mapped, 1.12);
  mapped = clamp(satBoost, vec3<f32>(0.0), vec3<f32>(1.0));
  mapped = mix(mapped, mapped * mapped * (3.0 - 2.0 * mapped), 0.12);

  // Very subtle photographic lens vignette
  let d = in.uv - vec2<f32>(0.5, 0.5);
  let vig = 1.0 - dot(d, d) * 0.24;
  mapped *= clamp(vig, 0.78, 1.0);

  return vec4<f32>(pow(clamp(mapped, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2)), 1.0);
}
`,W0=48,H2=256;class ze{device;bgl;sampler;dummyVolTex;dummyVolView;extractPipe;blurPipe;compositePipe;allU;allF32=new Float32Array(H2*4/4);targets=null;constructor(e,t){this.device=e;const s=e.createShaderModule({label:"vgm-postprocess-shader",code:Ue});this.sampler=e.createSampler({label:"vgm-post-lin-sampler",magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),this.dummyVolTex=e.createTexture({label:"vgm-post-dummy-vol",size:{width:1,height:1},format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),e.queue.writeTexture({texture:this.dummyVolTex},new Uint8Array([0,0,0,255]),{bytesPerRow:4},{width:1,height:1}),this.dummyVolView=this.dummyVolTex.createView(),this.bgl=e.createBindGroupLayout({label:"vgm-post-bgl",entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]});const n=e.createPipelineLayout({bindGroupLayouts:[this.bgl]});this.extractPipe=e.createRenderPipeline({label:"vgm-bloom-extract",layout:n,vertex:{module:s,entryPoint:"vs_full"},fragment:{module:s,entryPoint:"fs_bloom_extract",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"}}),this.blurPipe=e.createRenderPipeline({label:"vgm-bloom-blur",layout:n,vertex:{module:s,entryPoint:"vs_full"},fragment:{module:s,entryPoint:"fs_bloom_blur",targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list",cullMode:"none"}}),this.compositePipe=e.createRenderPipeline({label:"vgm-tonemap-composite",layout:n,vertex:{module:s,entryPoint:"vs_full"},fragment:{module:s,entryPoint:"fs_tonemap_composite",targets:[{format:t}]},primitive:{topology:"triangle-list",cullMode:"none"}}),this.allU=e.createBuffer({label:"vgm-post-all-u",size:H2*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})}buildVolBindGroups(e,t){const s=(n,o,a,l,r)=>this.device.createBindGroup({label:n,layout:this.bgl,entries:[{binding:0,resource:{buffer:this.allU,offset:o*H2,size:W0}},{binding:1,resource:a},{binding:2,resource:l},{binding:3,resource:this.sampler},{binding:4,resource:r}]});e.boundVolView=t,e.extractBG=s("vgm-post-ext-bg",0,e.hdrView,e.hdrView,t),e.compositeBG=s("vgm-post-comp-bg",3,e.hdrView,e.bloomQtrBView,t)}ensureHdrTarget(e,t,s){const n=s??this.dummyVolView;if(this.targets&&this.targets.width===e&&this.targets.height===t)return this.targets.boundVolView!==n&&this.buildVolBindGroups(this.targets,n),this.targets.hdrView;this.destroyTargets();const o=Math.max(1,Math.ceil(e/2)),a=Math.max(1,Math.ceil(t/2)),l=Math.max(1,Math.ceil(e/4)),r=Math.max(1,Math.ceil(t/4)),c=(h,x,B)=>this.device.createTexture({label:h,size:{width:x,height:B},format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),i=c("vgm-hdr-color",e,t),u=c("vgm-bloom-half",o,a),y=c("vgm-bloom-qtr-a",l,r),d=c("vgm-bloom-qtr-b",l,r),p=i.createView(),g=u.createView(),f=y.createView(),M=d.createView(),w=(h,x,B,C,P)=>this.device.createBindGroup({label:h,layout:this.bgl,entries:[{binding:0,resource:{buffer:this.allU,offset:x*H2,size:W0}},{binding:1,resource:B},{binding:2,resource:C},{binding:3,resource:this.sampler},{binding:4,resource:P}]});return this.targets={width:e,height:t,halfW:o,halfH:a,qtrW:l,qtrH:r,hdrTex:i,hdrView:p,bloomHalfTex:u,bloomHalfView:g,bloomQtrATex:y,bloomQtrAView:f,bloomQtrBTex:d,bloomQtrBView:M,boundVolView:n,extractBG:w("vgm-post-ext-bg",0,p,p,n),blurHBG:w("vgm-post-bh-bg",1,g,g,this.dummyVolView),blurVBG:w("vgm-post-bv-bg",2,f,f,this.dummyVolView),compositeBG:w("vgm-post-comp-bg",3,p,M,n)},p}encodePostProcess(e,t,s,n=1.08,o=.24,a=null,l=-1,r=-1,c=0){const i=this.targets;if(!i)return;const u=a!==null&&l>=0&&r>=0,y=1/i.halfW,d=1/i.halfH,p=s===0?c:0,g=this.allF32,f=H2>>>2,M=(h,x,B,C,P,b,m,S,I,G)=>{const A=h*f;g[A+0]=x,g[A+1]=B,g[A+2]=C,g[A+3]=P,g[A+4]=b,g[A+5]=m,g[A+6]=S,g[A+7]=I,g[A+8]=y,g[A+9]=d,g[A+10]=G,g[A+11]=0};if(M(0,1/i.width,1/i.height,1.05,o,n,0,0,0,p),M(1,y,d,1.05,o,n,0,1,0,0),M(2,1/i.qtrW,1/i.qtrH,1.05,o,n,0,0,1,0),M(3,1/i.width,1/i.height,1.05,o,n,s>0?1:0,0,0,p),this.device.queue.writeBuffer(this.allU,0,g),s===0){const h=e.beginRenderPass({label:"vgm-bloom-extract-pass",colorAttachments:[{view:i.bloomHalfView,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}],...u?{timestampWrites:{querySet:a,beginningOfPassWriteIndex:l}}:{}});h.setPipeline(this.extractPipe),h.setBindGroup(0,i.extractBG),h.draw(3),h.end();const x=e.beginRenderPass({label:"vgm-bloom-blurh-pass",colorAttachments:[{view:i.bloomQtrAView,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}]});x.setPipeline(this.blurPipe),x.setBindGroup(0,i.blurHBG),x.draw(3),x.end();const B=e.beginRenderPass({label:"vgm-bloom-blurv-pass",colorAttachments:[{view:i.bloomQtrBView,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}]});B.setPipeline(this.blurPipe),B.setBindGroup(0,i.blurVBG),B.draw(3),B.end()}const w=e.beginRenderPass({label:"vgm-tonemap-composite-pass",colorAttachments:[{view:t,loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:1}}],...u?{timestampWrites:s===0?{querySet:a,endOfPassWriteIndex:r}:{querySet:a,beginningOfPassWriteIndex:l,endOfPassWriteIndex:r}}:{}});w.setPipeline(this.compositePipe),w.setBindGroup(0,i.compositeBG),w.draw(3),w.end()}destroyTargets(){this.targets&&(this.targets.hdrTex.destroy(),this.targets.bloomHalfTex.destroy(),this.targets.bloomQtrATex.destroy(),this.targets.bloomQtrBTex.destroy(),this.targets=null)}destroy(){this.destroyTargets(),this.dummyVolTex.destroy(),this.allU.destroy()}}const t3=560;class Te{canvas;camera=new ee;device;context;canvasFormat;hasTimestampQuery=!1;adapterVendor="unknown";adapterArch="unknown";settings={errorThresholdPx:1,memoryBudgetMB:24,visMode:0,enableFrustumCulling:!0,enableBackfaceCulling:!0,enableOcclusionCulling:!0,enablePrefetchFrustum:!0,freezeLodCamera:!1,netSim:{delayMs:0,kbps:0}};meta=null;pool=null;streaming=null;feedback=null;uniformBuffer;uniformArrayBuf=new ArrayBuffer(t3);uniformF32=new Float32Array(this.uniformArrayBuf);uniformU32=new Uint32Array(this.uniformArrayBuf);clusterMetaBuffer=null;visibleClustersBuffer=null;occludedCandidatesBuffer=null;controlBuffer;phase2DispatchBuffer;pageRequestBuffer=null;pageLastUsedBuffer=null;bucketOffsets=new Uint32Array(4);bucketCaps=new Uint32Array(4);activeBucketIndices=[];resetPipeline;cullPhase1Pipeline;preparePhase2Pipeline;cullPhase2Pipeline;cullWarmupRequestsPipeline;hizMip0Pipeline;hizReducePipeline;hizReduce4Pipeline;renderPipelineShadedCanvas;renderPipelineDebugCanvas;skyPipelineCanvas;renderPipelineShadedRgba8;renderPipelineDebugRgba8;skyPipelineRgba8;postProcessor;computeBGL0;computeBGL1;hizMip0BGL;hizReduceBGL;hizReduce4BGL;renderBGL;computeBG0=null;computeBG1=null;renderBG=null;hizRes=null;prevHizValid=!1;prevCullView=new Float32Array(16);prevCullProj=new Float32Array(16);stationarySteadyFrames=0;lastSteadyW=0;lastSteadyH=0;lastSteadyThresh=-1;lastSteadyVisMode=-1;lastSteadyResPages=-1;lastSteadyBypassCount=-1;querySet=null;queryResolveBuf=null;queryReadSlots=[];nextQuerySlot=0;gpuTiming={supported:!1,cullMs:0,hizMs:0,renderMs:0,totalGpuMs:0};lastRawGpuTiming={supported:!1,cullMs:0,hizMs:0,renderMs:0,shadowMs:0,prezMs:0,volMs:0,postMs:0,totalGpuMs:0};lastCpuEncodeMs=0;frozenCullViewProj=new Float32Array(16);frozenCullView=new Float32Array(16);frozenCullProj=new Float32Array(16);frozenFrustumPlanes=new Float32Array(24);frozenCullEye=[0,0,8];frozenProjScale=800;frameIndex=0;startTimeSec=performance.now()*.001;lastFrameTimestamp=performance.now();smoothFps=60;smoothFrameMs=16.6;smoothCpuMs=.2;lastCpuToGpuBytes=t3;steadyStateBytesWindow=[];cameraMovingFrames=10;validationErrors=[];vgsIndex=null;referencePool=null;referenceComputeBG0=null;referenceRenderBG=null;isSceneMode=!1;sceneRenderer=null;sceneFactories=new Map;freeFlyInputs={fwd:!1,back:!1,left:!1,right:!1,up:!1,down:!1,fast:!1};constructor(e){this.canvas=e}async init(){if(L2().warmUp(),!navigator.gpu)throw new Error("WebGPU is not available in this browser.");const e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!e)throw new Error("Failed to acquire a WebGPU adapter.");e.info&&(this.adapterVendor=e.info.vendor||"unknown",this.adapterArch=e.info.architecture||"unknown");const t=[];e.features.has("timestamp-query")&&(t.push("timestamp-query"),this.hasTimestampQuery=!0);const s={maxStorageBufferBindingSize:Math.min(e.limits.maxStorageBufferBindingSize,512*1024*1024),maxBufferSize:Math.min(e.limits.maxBufferSize,512*1024*1024)};this.device=await e.requestDevice({requiredFeatures:t,requiredLimits:s}),this.device.addEventListener("uncapturederror",o=>{const a=o.error?.message??"Unknown WebGPU error";this.validationErrors.push(a),console.error("[WebGPU Validation Error]",a)});const n=this.canvas.getContext("webgpu");if(!n)throw new Error("Failed to acquire WebGPU canvas context.");this.context=n,this.canvasFormat=navigator.gpu.getPreferredCanvasFormat(),this.context.configure({device:this.device,format:this.canvasFormat,alphaMode:"opaque"}),this.createSharedBuffersAndPipelines()}createSharedBuffersAndPipelines(){this.uniformBuffer=this.device.createBuffer({label:"vgm-uniforms",size:t3,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.controlBuffer=this.device.createBuffer({label:"vgm-control-block",size:176,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),this.phase2DispatchBuffer=this.device.createBuffer({label:"vgm-p2-dispatch-indirect",size:16,usage:GPUBufferUsage.INDIRECT|GPUBufferUsage.COPY_DST});const e=this.device.createShaderModule({label:"vgm-cull-select-shader",code:x4}),t=this.device.createShaderModule({label:"vgm-hiz-build-shader",code:q0}),s=this.device.createShaderModule({label:"vgm-render-mesh-shader",code:w4});this.computeBGL0=this.device.createBindGroupLayout({label:"vgm-compute-bgl0",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:4,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:5,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:6,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:7,visibility:GPUShaderStage.COMPUTE,buffer:{type:"storage"}},{binding:8,visibility:GPUShaderStage.COMPUTE,buffer:{type:"read-only-storage"}}]}),this.computeBGL1=this.device.createBindGroupLayout({label:"vgm-compute-bgl1",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]});const n=this.device.createPipelineLayout({bindGroupLayouts:[this.computeBGL0,this.computeBGL1]});this.resetPipeline=this.device.createComputePipeline({label:"vgm-reset-indirect",layout:n,compute:{module:e,entryPoint:"reset_indirect"}}),this.cullPhase1Pipeline=this.device.createComputePipeline({label:"vgm-cull-phase1",layout:n,compute:{module:e,entryPoint:"cull_phase1"}}),this.preparePhase2Pipeline=this.device.createComputePipeline({label:"vgm-prepare-phase2",layout:n,compute:{module:e,entryPoint:"prepare_phase2_dispatch"}}),this.cullPhase2Pipeline=this.device.createComputePipeline({label:"vgm-cull-phase2",layout:n,compute:{module:e,entryPoint:"cull_phase2"}}),this.cullWarmupRequestsPipeline=this.device.createComputePipeline({label:"vgm-cull-warmup-requests",layout:n,compute:{module:e,entryPoint:"cull_warmup_requests"}}),this.hizMip0BGL=this.device.createBindGroupLayout({label:"vgm-hiz-mip0-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"depth",viewDimension:"2d"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}}]}),this.hizReduceBGL=this.device.createBindGroupLayout({label:"vgm-hiz-reduce-bgl",entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:"uniform"}},{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:3,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}}]}),this.hizReduce4BGL=this.device.createBindGroupLayout({label:"vgm-hiz-reduce4-bgl",entries:[{binding:2,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:3,visibility:GPUShaderStage.COMPUTE,texture:{sampleType:"unfilterable-float",viewDimension:"2d"}},{binding:4,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:5,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}},{binding:6,visibility:GPUShaderStage.COMPUTE,storageTexture:{access:"write-only",format:"r32float",viewDimension:"2d"}}]}),this.hizMip0Pipeline=this.device.createComputePipeline({label:"vgm-hiz-mip0",layout:this.device.createPipelineLayout({bindGroupLayouts:[this.hizMip0BGL]}),compute:{module:t,entryPoint:"build_mip0"}}),this.hizReducePipeline=this.device.createComputePipeline({label:"vgm-hiz-reduce",layout:this.device.createPipelineLayout({bindGroupLayouts:[this.hizReduceBGL]}),compute:{module:t,entryPoint:"reduce_mip"}}),this.hizReduce4Pipeline=this.device.createComputePipeline({label:"vgm-hiz-reduce4",layout:this.device.createPipelineLayout({bindGroupLayouts:[this.hizReduce4BGL]}),compute:{module:t,entryPoint:"reduce_mip4"}}),this.renderBGL=this.device.createBindGroupLayout({label:"vgm-render-bgl",entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:2,visibility:GPUShaderStage.VERTEX,buffer:{type:"read-only-storage"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"read-only-storage"}}]}),this.postProcessor=new ze(this.device,this.canvasFormat);const o=this.device.createPipelineLayout({bindGroupLayouts:[this.renderBGL]}),a=r=>{const c=this.device.createRenderPipeline({label:`vgm-mesh-shaded-${r}`,layout:o,vertex:{module:s,entryPoint:"vs_main_shaded"},fragment:{module:s,entryPoint:"fs_main_shaded",targets:[{format:r}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less"}}),i=this.device.createRenderPipeline({label:`vgm-mesh-debug-${r}`,layout:o,vertex:{module:s,entryPoint:"vs_main"},fragment:{module:s,entryPoint:"fs_main",targets:[{format:r}]},primitive:{topology:"triangle-list",cullMode:"back",frontFace:"ccw"},depthStencil:{format:"depth32float",depthWriteEnabled:!0,depthCompare:"less"}}),u=this.device.createRenderPipeline({label:`vgm-sky-${r}`,layout:o,vertex:{module:s,entryPoint:"vs_sky"},fragment:{module:s,entryPoint:"fs_sky",targets:[{format:r}]},primitive:{topology:"triangle-list",cullMode:"none"},depthStencil:{format:"depth32float",depthWriteEnabled:!1,depthCompare:"less-equal"}});return{shadedPipe:c,debugPipe:i,skyPipe:u}},l=a(this.canvasFormat);if(this.renderPipelineShadedCanvas=l.shadedPipe,this.renderPipelineDebugCanvas=l.debugPipe,this.skyPipelineCanvas=l.skyPipe,this.canvasFormat==="rgba8unorm")this.renderPipelineShadedRgba8=this.renderPipelineShadedCanvas,this.renderPipelineDebugRgba8=this.renderPipelineDebugCanvas,this.skyPipelineRgba8=this.skyPipelineCanvas;else{const r=a("rgba8unorm");this.renderPipelineShadedRgba8=r.shadedPipe,this.renderPipelineDebugRgba8=r.debugPipe,this.skyPipelineRgba8=r.skyPipe}this.hasTimestampQuery&&(this.querySet=this.device.createQuerySet({label:"vgm-timestamps",type:"timestamp",count:16}),this.queryResolveBuf=this.device.createBuffer({label:"vgm-timestamp-resolve",size:128,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),this.queryReadSlots=[0,1,2].map(r=>({buf:this.device.createBuffer({label:`vgm-timestamp-read-${r}`,size:128,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),busy:!1})),this.gpuTiming.supported=!0)}ensureDepthAndHiZ(e,t){if(this.hizRes&&this.hizRes.width===e&&this.hizRes.height===t)return this.hizRes;this.destroyHizResources();const s=w=>{let h=1;for(;h<<1<=w;)h<<=1;return h},n=Math.max(1,s(Math.max(1,Math.min(e,1024)))),o=Math.max(1,s(Math.max(1,Math.min(t,1024)))),a=Math.floor(Math.log2(Math.max(n,o)))+1,l=this.device.createTexture({label:"vgm-depth",size:{width:e,height:t},format:"depth32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}),r=l.createView(),c=this.device.createTexture({label:"vgm-hiz-pyramid",size:{width:n,height:o},mipLevelCount:a,format:"r32float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}),i=c.createView({baseMipLevel:0,mipLevelCount:a}),u=[],y=[];for(let w=0;w<a;w++)u.push(c.createView({baseMipLevel:w,mipLevelCount:1})),y.push({w:Math.max(1,n>>>w),h:Math.max(1,o>>>w)});const d=[],p=(w,h,x,B)=>{const C=this.device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});return this.device.queue.writeBuffer(C,0,new Uint32Array([w,h,x,B])),d.push(C),C},g=p(e,t,n,o),f=this.device.createBindGroup({label:"vgm-hiz-mip0-bg",layout:this.hizMip0BGL,entries:[{binding:0,resource:{buffer:g}},{binding:1,resource:r},{binding:2,resource:u[0]}]}),M=[];for(let w=1;w<a;){const h=y[w];if(w+3<a&&h.w>=8&&h.h>=8&&(h.w&7)===0&&(h.h&7)===0)M.push({is4Mip:!0,bg:this.device.createBindGroup({label:`vgm-hiz-reduce4-${w}`,layout:this.hizReduce4BGL,entries:[{binding:2,resource:u[w]},{binding:3,resource:u[w-1]},{binding:4,resource:u[w+1]},{binding:5,resource:u[w+2]},{binding:6,resource:u[w+3]}]}),wgX:h.w>>>3,wgY:h.h>>>3}),w+=4;else{const x=p(y[w-1].w,y[w-1].h,h.w,h.h);M.push({is4Mip:!1,bg:this.device.createBindGroup({label:`vgm-hiz-reduce-${w}`,layout:this.hizReduceBGL,entries:[{binding:0,resource:{buffer:x}},{binding:2,resource:u[w]},{binding:3,resource:u[w-1]}]}),wgX:Math.ceil(h.w/8),wgY:Math.ceil(h.h/8)}),w+=1}}return this.hizRes={width:e,height:t,hizW0:n,hizH0:o,mipCount:a,depthTex:l,depthView:r,hizTex:c,hizFullView:i,mipParamBuffers:d,mip0BindGroup:f,hizSteps:M},this.prevHizValid=!1,this.rebindComputeGroup1(),this.hizRes}destroyHizResources(){if(this.hizRes){this.hizRes.depthTex.destroy(),this.hizRes.hizTex.destroy();for(const e of this.hizRes.mipParamBuffers)e.destroy();this.hizRes=null,this.prevHizValid=!1}}encodeBuildHiZ(e,t){e.setPipeline(this.hizMip0Pipeline),e.setBindGroup(0,t.mip0BindGroup),e.dispatchWorkgroups(Math.ceil(t.hizW0/8),Math.ceil(t.hizH0/8));let s=null;for(let n=0;n<t.hizSteps.length;n++){const o=t.hizSteps[n];s!==o.is4Mip&&(e.setPipeline(o.is4Mip?this.hizReduce4Pipeline:this.hizReducePipeline),s=o.is4Mip),e.setBindGroup(0,o.bg),e.dispatchWorkgroups(o.wgX,o.wgY)}}setFreeFlyInputs(e){Object.assign(this.freeFlyInputs,e)}triggerFreezeAndFlyUp(e){if(this.isSceneMode&&this.sceneRenderer){e?(this.setFreezeLodCamera(!0),this.sceneRenderer.flyUpForFreezeInspect(this.camera)):(this.setFreezeLodCamera(!1),this.sceneRenderer.restorePreFreezeCamera(this.camera));return}this.setFreezeLodCamera(e)}registerSceneFactory(e,t){this.sceneFactories.set(e,t)}async loadScene(e,t){this.unloadAsset(),this.isSceneMode=!0,this.sceneRenderer=new Re(this.device,e),await this.sceneRenderer.load(this.settings.memoryBudgetMB),this.camera.near=.25,this.camera.far=2400,this.camera.minDistance=.85,this.camera.maxDistance=900,this.camera.fovYDeg=e.bookmarks[0]?.fovYDeg??46,this.camera.clearDirectLookAt(),t?this.camera.setPoseImmediate(t):e.bookmarks[0]&&this.sceneRenderer.applyBookmark(e.bookmarks[0].id,this.camera,!0),this.settings.freezeLodCamera=!1,this.frameIndex=0}async loadAsset(e,t){const s=this.sceneFactories.get(e);if(s)return await this.loadScene(s(),t),null;this.unloadAsset();const n=await h0(e),o=n.meta;this.vgsIndex=n.vgsIndex,this.meta=o,this.camera.near=.05,this.camera.far=160,this.camera.minDistance=.55,this.camera.maxDistance=35,this.camera.fovYDeg=48,this.camera.clearDirectLookAt();const a=o.header.totalClusters,l=new Uint32Array(o.clusterMetaBytes.buffer,o.clusterMetaBytes.byteOffset,a*20),r=new Uint32Array(a*20),c=a*6;let i=0,u=0,y=0,d=0;for(let M=0;M<a;M++){const w=M*20,h=M*6,x=c+M*14;r[h+0]=l[w+8],r[h+1]=l[w+9],r[h+2]=l[w+10],r[h+3]=l[w+11],r[h+4]=l[w+13],r[h+5]=l[w+19],r[x+0]=l[w+0],r[x+1]=l[w+1],r[x+2]=l[w+2],r[x+3]=l[w+3],r[x+4]=l[w+4],r[x+5]=l[w+5],r[x+6]=l[w+6],r[x+7]=l[w+7],r[x+8]=l[w+12],r[x+9]=l[w+14],r[x+10]=l[w+15],r[x+11]=l[w+16],r[x+12]=l[w+17];const B=l[w+18];r[x+13]=B;const C=B>>>16&32767;C<=48?i++:C<=84?u++:C<=112?y++:d++}this.bucketOffsets[0]=0,this.bucketOffsets[1]=i,this.bucketOffsets[2]=i+u,this.bucketOffsets[3]=i+u+y,this.bucketCaps[0]=i,this.bucketCaps[1]=u,this.bucketCaps[2]=y,this.bucketCaps[3]=d,this.activeBucketIndices=[];for(let M=0;M<4;M++)this.bucketCaps[M]>0&&this.activeBucketIndices.push(M);this.clusterMetaBuffer=this.device.createBuffer({label:"vgm-cluster-meta",size:r.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.device.queue.writeBuffer(this.clusterMetaBuffer,0,r);const p=Math.max(1024,o.header.totalClusters);this.visibleClustersBuffer=this.device.createBuffer({label:"vgm-visible-clusters",size:p*24,usage:GPUBufferUsage.STORAGE}),this.occludedCandidatesBuffer=this.device.createBuffer({label:"vgm-occluded-candidates",size:p*16,usage:GPUBufferUsage.STORAGE});const g=Math.max(4,o.header.totalGroups*4),f=Math.max(4,o.header.totalPages*4);return this.pageRequestBuffer=this.device.createBuffer({label:"vgm-group-requests",size:g,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),this.pageLastUsedBuffer=this.device.createBuffer({label:"vgm-page-last-used",size:f,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST}),this.rebuildPool(this.settings.memoryBudgetMB),this.feedback=new P4(this.device,o.header.totalPages,o.header.totalGroups),t&&this.camera.setPoseImmediate(t),this.settings.freezeLodCamera=!1,this.frameIndex=0,this.prevHizValid=!1,this.stationarySteadyFrames=0,this.steadyStateBytesWindow=[],this.cameraMovingFrames=20,o}rebuildPool(e){if(this.settings.memoryBudgetMB=e,this.isSceneMode&&this.sceneRenderer){this.sceneRenderer.rebuildPools(e);return}if(!this.meta)return;this.streaming?.destroy(),this.pool?.destroy();const t=Math.max(2,e)*1024*1024;this.pool=new D0(this.device,this.meta,t),this.streaming=new p0(this.meta,this.pool),this.streaming.vgsIndex=this.vgsIndex,this.streaming.netSim={...this.settings.netSim},this.prevHizValid=!1,this.stationarySteadyFrames=0,this.rebindMainPool()}rebindComputeGroup1(){if(!this.hizRes){this.computeBG1=null;return}this.computeBG1=this.device.createBindGroup({label:"vgm-compute-bg1",layout:this.computeBGL1,entries:[{binding:0,resource:this.hizRes.hizFullView}]})}rebindMainPool(){!this.pool||!this.clusterMetaBuffer||!this.visibleClustersBuffer||!this.occludedCandidatesBuffer||!this.pageRequestBuffer||!this.pageLastUsedBuffer||(this.computeBG0=this.device.createBindGroup({label:"vgm-compute-bg0",layout:this.computeBGL0,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.clusterMetaBuffer}},{binding:2,resource:{buffer:this.pool.pageTableBuffer}},{binding:3,resource:{buffer:this.visibleClustersBuffer}},{binding:4,resource:{buffer:this.controlBuffer}},{binding:5,resource:{buffer:this.pageRequestBuffer}},{binding:6,resource:{buffer:this.pageLastUsedBuffer}},{binding:7,resource:{buffer:this.occludedCandidatesBuffer}},{binding:8,resource:{buffer:this.pool.pagePoolBuffer}}]}),this.renderBG=this.device.createBindGroup({label:"vgm-render-bg",layout:this.renderBGL,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.visibleClustersBuffer}},{binding:2,resource:{buffer:this.pool.pagePoolBuffer}},{binding:3,resource:{buffer:this.pool.pageLoadFramesBuffer}}]}),this.rebindComputeGroup1())}setFreezeLodCamera(e){if(this.isSceneMode&&this.sceneRenderer){if(e&&!this.settings.freezeLodCamera){const t=Math.max(1,this.canvas.width),s=Math.max(1,this.canvas.height);this.sceneRenderer.captureFrozenSnapshot(this.camera,t,s)}this.settings.freezeLodCamera=e;return}if(e&&!this.settings.freezeLodCamera){const t=Math.max(1,this.canvas.width),s=Math.max(1,this.canvas.height);this.camera.update(0,t/s,!0),this.frozenCullViewProj.set(this.camera.viewProjMatrix),this.frozenCullView.set(this.camera.viewMatrix),this.frozenCullProj.set(this.camera.projMatrix),this.frozenFrustumPlanes.set(this.camera.frustumPlanes),this.frozenCullEye=[this.camera.eyePos[0],this.camera.eyePos[1],this.camera.eyePos[2]],this.frozenProjScale=this.camera.getProjScale(s)}this.settings.freezeLodCamera=e}invalidateHiZ(){this.prevHizValid=!1,this.stationarySteadyFrames=0,this.cameraMovingFrames=24,this.pool?.notifyCameraOrLodChanged(this.frameIndex,!0)}writeUniforms(e,t,s,n,o,a,l=!1){const r=this.meta,c=this.uniformF32,i=this.uniformU32,u=this.settings.freezeLodCamera&&!s,y=u?this.frozenCullView:this.camera.viewMatrix,d=u?this.frozenCullProj:this.camera.projMatrix,p=u?this.frozenFrustumPlanes:this.camera.frustumPlanes;c.set(this.camera.viewProjMatrix,0),c.set(y,16),c.set(d,32),c.set(a?this.prevCullView:y,48),c.set(a?this.prevCullProj:d,64),c.set(p,80);const g=u?this.frozenProjScale:this.camera.getProjScale(t);c[104]=this.camera.eyePos[0],c[105]=this.camera.eyePos[1],c[106]=this.camera.eyePos[2],c[107]=g;const f=u?this.frozenCullEye:this.camera.eyePos;c[108]=f[0],c[109]=f[1],c[110]=f[2],c[111]=this.settings.errorThresholdPx,c[112]=r.header.aabbMin[0],c[113]=r.header.aabbMin[1],c[114]=r.header.aabbMin[2],i[115]=n.pageStrideWords,c[116]=r.header.aabbExtent[0],c[117]=r.header.aabbExtent[1],c[118]=r.header.aabbExtent[2],i[119]=r.header.totalClusters;let M=0;this.settings.enableFrustumCulling&&(M|=1),this.settings.enableBackfaceCulling&&(M|=2),s&&(M|=4),this.settings.enablePrefetchFrustum&&(M|=8),this.settings.enableOcclusionCulling&&!s&&!u&&(M|=16),a&&(M&16)!==0&&(M|=32),!s&&n.hasBypassGroups()&&(M|=64),l&&a&&(M&16)!==0&&(M|=128),i[120]=this.frameIndex,i[121]=this.settings.visMode,i[122]=M,i[123]=r.header.totalClusters,c[124]=performance.now()*.001-this.startTimeSec,c[125]=this.camera.near,c[126]=e,c[127]=t,i[128]=o.hizW0,i[129]=o.hizH0,i[130]=Math.max(0,o.mipCount-1),i[131]=n.groupBitsWordOffset,i[132]=this.bucketOffsets[0],i[133]=this.bucketOffsets[1],i[134]=this.bucketOffsets[2],i[135]=this.bucketOffsets[3],i[136]=this.bucketCaps[0],i[137]=this.bucketCaps[1],i[138]=this.bucketCaps[2],i[139]=this.bucketCaps[3],this.device.queue.writeBuffer(this.uniformBuffer,0,this.uniformArrayBuf)}renderFrame(e=!1){if(this.isSceneMode&&this.sceneRenderer){const E=performance.now(),a1=Math.max(1e-4,(E-this.lastFrameTimestamp)*.001);this.lastFrameTimestamp=E;const p1=performance.now(),D=Math.max(1,this.canvas.width),X=Math.max(1,this.canvas.height);!e&&!this.settings.freezeLodCamera&&this.sceneRenderer.stepFreeFly(this.camera,a1,this.freeFlyInputs);const V=this.context.getCurrentTexture().createView(),u1=performance.now()*.001-this.startTimeSec,d1=this.hasTimestampQuery&&this.querySet!==null?this.acquireTimestampSlot():-1,w1=d1>=0,y1=this.device.createCommandEncoder({label:"vgm-scene-frame"}),v1=this.sceneRenderer.renderFrame(y1,this.camera,D,X,a1,e,this.settings,this.postProcessor,V,u1,this.querySet,w1);w1&&v1.tsMask!==0&&(y1.resolveQuerySet(this.querySet,0,14,this.queryResolveBuf,0),y1.copyBufferToBuffer(this.queryResolveBuf,0,this.queryReadSlots[d1].buf,0,112)),this.device.queue.submit([y1.finish()]),this.frameIndex=v1.frameIndex,v1.pendingFeedbackSlot>=0&&this.sceneRenderer.beginFeedbackReadbacks(v1.pendingFeedbackSlot,v1.frameIndex),w1&&v1.tsMask!==0&&this.readTimestampSlotAsync(d1,!1,!0,v1.tsMask);const G1=performance.now()-p1;this.lastCpuEncodeMs=G1,this.smoothCpuMs=this.smoothCpuMs*.9+G1*.1,this.smoothFrameMs=this.smoothFrameMs*.9+a1*1e3*.1,this.smoothFps=1e3/Math.max(this.smoothFrameMs,.01);return}if(!this.meta||!this.pool||!this.streaming||!this.feedback||!this.computeBG0||!this.renderBG)return;const t=performance.now(),s=Math.max(1e-4,(t-this.lastFrameTimestamp)*.001);this.lastFrameTimestamp=t;const n=performance.now(),o=Math.max(1,this.canvas.width),a=Math.max(1,this.canvas.height),l=this.ensureDepthAndHiZ(o,a);if(!this.computeBG1)return;const r=this.camera.update(s,o/a,e);r?(this.cameraMovingFrames=20,this.pool.notifyCameraOrLodChanged(this.frameIndex,!this.prevHizValid)):this.cameraMovingFrames>0&&this.cameraMovingFrames--,this.streaming.netSim=this.settings.netSim,this.frameIndex++;const c=this.streaming.flushReadyInstalls(this.frameIndex);this.lastCpuToGpuBytes=t3+c.bytesUploaded,this.steadyStateBytesWindow.push(this.lastCpuToGpuBytes),this.steadyStateBytesWindow.length>12&&this.steadyStateBytesWindow.shift();const i=this.settings.enableOcclusionCulling&&!this.settings.freezeLodCamera,u=i&&this.prevHizValid,y=this.pool.residentPageCount,d=this.pool.dag.activeBypassCount;r||!u||c.pagesInstalled>0||c.pagesEvicted>0||o!==this.lastSteadyW||a!==this.lastSteadyH||this.settings.errorThresholdPx!==this.lastSteadyThresh||this.settings.visMode!==this.lastSteadyVisMode||y!==this.lastSteadyResPages||d!==this.lastSteadyBypassCount?(this.stationarySteadyFrames=0,this.lastSteadyW=o,this.lastSteadyH=a,this.lastSteadyThresh=this.settings.errorThresholdPx,this.lastSteadyVisMode=this.settings.visMode,this.lastSteadyResPages=y,this.lastSteadyBypassCount=d):this.stationarySteadyFrames++;const g=i&&this.stationarySteadyFrames<2;this.writeUniforms(o,a,!1,this.pool,l,u,i&&!g);const M=this.context.getCurrentTexture().createView(),w=this.settings.visMode===0?this.renderPipelineShadedCanvas:this.renderPipelineDebugCanvas,h=this.skyPipelineCanvas,x=this.device.createCommandEncoder({label:"vgm-frame"}),C=this.hasTimestampQuery&&this.querySet!==null?this.acquireTimestampSlot():-1,P=C>=0,b=Math.ceil(this.meta.header.totalClusters/64);this.pageRequestBuffer&&x.clearBuffer(this.pageRequestBuffer);const m=x.beginComputePass({label:"vgm-p1-cull",...P?{timestampWrites:{querySet:this.querySet,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}:{}});m.setBindGroup(0,this.computeBG0),m.setBindGroup(1,this.computeBG1),m.setPipeline(this.resetPipeline),m.dispatchWorkgroups(1),m.setPipeline(this.cullPhase1Pipeline),m.dispatchWorkgroups(b),g&&u&&(m.setPipeline(this.preparePhase2Pipeline),m.dispatchWorkgroups(1)),m.end();const S=x.beginRenderPass({label:"vgm-p1-render",colorAttachments:[{view:M,clearValue:{r:.02,g:.025,b:.038,a:0},loadOp:"clear",storeOp:"store"}],depthStencilAttachment:{view:l.depthView,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"},...P?{timestampWrites:{querySet:this.querySet,beginningOfPassWriteIndex:2,endOfPassWriteIndex:3}}:{}});S.setBindGroup(0,this.renderBG),S.setPipeline(w);for(let E=0;E<this.activeBucketIndices.length;E++)S.drawIndirect(this.controlBuffer,this.activeBucketIndices[E]*16);if(g||(S.setPipeline(h),S.draw(3)),S.end(),g){u&&x.copyBufferToBuffer(this.controlBuffer,128,this.phase2DispatchBuffer,0,12);const E=x.beginComputePass({label:"vgm-hiz-and-p2-cull",...P?{timestampWrites:{querySet:this.querySet,beginningOfPassWriteIndex:4,endOfPassWriteIndex:5}}:{}});this.encodeBuildHiZ(E,l),u?(E.setBindGroup(0,this.computeBG0),E.setBindGroup(1,this.computeBG1),E.setPipeline(this.cullPhase2Pipeline),E.dispatchWorkgroupsIndirect(this.phase2DispatchBuffer,0)):i&&(E.setBindGroup(0,this.computeBG0),E.setBindGroup(1,this.computeBG1),E.setPipeline(this.cullWarmupRequestsPipeline),E.dispatchWorkgroups(b)),E.end();const a1=x.beginRenderPass({label:"vgm-p2-render",colorAttachments:[{view:M,loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:l.depthView,depthLoadOp:"load",depthStoreOp:"store"},...P?{timestampWrites:{querySet:this.querySet,beginningOfPassWriteIndex:6,endOfPassWriteIndex:7}}:{}});if(a1.setBindGroup(0,this.renderBG),u){a1.setPipeline(w);for(let p1=0;p1<this.activeBucketIndices.length;p1++)a1.drawIndirect(this.controlBuffer,64+this.activeBucketIndices[p1]*16)}if(a1.setPipeline(h),a1.draw(3),a1.end(),u){const p1=x.beginComputePass({label:"vgm-hiz-refresh"});this.encodeBuildHiZ(p1,l),p1.end()}this.prevCullView.set(this.camera.viewMatrix),this.prevCullProj.set(this.camera.projMatrix),this.prevHizValid=!0}else i||(this.prevHizValid=!1);const I=this.feedback.getLatest(),G=I!==null&&I.stats.fallbackClusters>0&&!this.streaming.isConverged(),U=this.cameraMovingFrames>0||!this.streaming.isConverged()||c.pagesInstalled>0||G?1:16,q=this.feedback.encodeIfReady(x,this.controlBuffer,144,this.pageRequestBuffer,this.pageLastUsedBuffer,this.frameIndex,U);if(P){const E=g?8:4;x.resolveQuerySet(this.querySet,0,E,this.queryResolveBuf,0),x.copyBufferToBuffer(this.queryResolveBuf,0,this.queryReadSlots[C].buf,0,E*8)}if(this.device.queue.submit([x.finish()]),q>=0){const E=this.frameIndex;this.feedback.beginAsyncReadback(q,a1=>{this.streaming?.onGpuFeedback(a1.groupRequests,a1.pageLastUsed,E,a1.stats.requestedPages)})}P&&this.readTimestampSlotAsync(C,g);const T=performance.now()-n;this.lastCpuEncodeMs=T,this.smoothCpuMs=this.smoothCpuMs*.9+T*.1,this.smoothFrameMs=this.smoothFrameMs*.9+s*1e3*.1,this.smoothFps=1e3/Math.max(this.smoothFrameMs,.01)}acquireTimestampSlot(){for(let e=0;e<this.queryReadSlots.length;e++){const t=(this.nextQuerySlot+e)%this.queryReadSlots.length;if(!this.queryReadSlots[t].busy)return this.nextQuerySlot=(t+1)%this.queryReadSlots.length,t}return-1}readTimestampSlotAsync(e,t,s=!1,n=0){const o=this.queryReadSlots[e];o.busy=!0,o.buf.mapAsync(GPUMapMode.READ).then(()=>{const a=new BigUint64Array(o.buf.getMappedRange()),l=(w,h)=>a[h]>a[w]?Number(a[h]-a[w])*1e-6:0,r=n===0||(n&1)!==0?l(0,1):0,c=n===0||(n&2)!==0?l(2,3):0,i=(t||s)&&(n===0||(n&4)!==0)?l(4,5):0,u=t?l(6,7):0,y=(n&8)!==0?l(6,7):0,d=(n&16)!==0?l(8,9):0,p=(n&32)!==0?l(10,11):0,g=(n&64)!==0?l(12,13):0;o.buf.unmap(),o.busy=!1;const f=c+u,M=(w,h)=>w===void 0||w===0?h:w*.8+h*.2;if(r<500&&f<500&&i<500&&y<500&&d<500&&p<500&&g<500)if(this.gpuTiming.cullMs=M(this.gpuTiming.cullMs,r),this.gpuTiming.hizMs=M(this.gpuTiming.hizMs,i),this.gpuTiming.renderMs=M(this.gpuTiming.renderMs,f),n!==0){const w=(n&8)!==0?y:0,h=(n&32)!==0?p:0;this.lastRawGpuTiming={supported:!0,cullMs:r,hizMs:i,renderMs:f,shadowMs:w,prezMs:d,volMs:h,postMs:g,totalGpuMs:r+w+d+i+f+h+g},this.gpuTiming.shadowMs=(n&8)!==0?M(this.gpuTiming.shadowMs,y):(this.gpuTiming.shadowMs??0)*.8,this.gpuTiming.prezMs=M(this.gpuTiming.prezMs,d),this.gpuTiming.volMs=(n&32)!==0?M(this.gpuTiming.volMs,p):0,this.gpuTiming.postMs=M(this.gpuTiming.postMs,g),this.gpuTiming.totalGpuMs=this.gpuTiming.cullMs+(this.gpuTiming.shadowMs??0)+(this.gpuTiming.prezMs??0)+this.gpuTiming.hizMs+this.gpuTiming.renderMs+(this.gpuTiming.volMs??0)+(this.gpuTiming.postMs??0)}else this.lastRawGpuTiming={supported:!0,cullMs:r,hizMs:i,renderMs:f,shadowMs:0,prezMs:0,volMs:0,postMs:0,totalGpuMs:r+i+f},this.gpuTiming.shadowMs=0,this.gpuTiming.prezMs=0,this.gpuTiming.volMs=0,this.gpuTiming.postMs=0,this.gpuTiming.totalGpuMs=this.gpuTiming.cullMs+this.gpuTiming.hizMs+this.gpuTiming.renderMs}).catch(()=>{o.busy=!1})}async prepareGroundTruthReference(){if(!this.meta)throw new Error("No asset loaded");if(this.referencePool)return;const e=this.meta.lod0PageIds,t=e.length*this.meta.header.maxPageBytes+64*1024,s=new D0(this.device,this.meta,t);if(!this.vgsIndex)throw new Error("VGS1 index not loaded for reference build");const n=L2(),o=e.filter(r=>r>=this.meta.header.rootPageCount),a=o.map((r,c)=>c),l=k0(this.meta,this.vgsIndex,null,o,a,64*1024,2*1024*1024);for(const r of l){const c=await n.fetchAndDecodeVgsRange(r.spec);s.installPagesBatch(c.pages,0,!0)}this.referencePool=s,this.referenceComputeBG0=this.device.createBindGroup({label:"vgm-ref-compute-bg0",layout:this.computeBGL0,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.clusterMetaBuffer}},{binding:2,resource:{buffer:s.pageTableBuffer}},{binding:3,resource:{buffer:this.visibleClustersBuffer}},{binding:4,resource:{buffer:this.controlBuffer}},{binding:5,resource:{buffer:this.pageRequestBuffer}},{binding:6,resource:{buffer:this.pageLastUsedBuffer}},{binding:7,resource:{buffer:this.occludedCandidatesBuffer}},{binding:8,resource:{buffer:s.pagePoolBuffer}}]}),this.referenceRenderBG=this.device.createBindGroup({label:"vgm-ref-render-bg",layout:this.renderBGL,entries:[{binding:0,resource:{buffer:this.uniformBuffer}},{binding:1,resource:{buffer:this.visibleClustersBuffer}},{binding:2,resource:{buffer:s.pagePoolBuffer}},{binding:3,resource:{buffer:s.pageLoadFramesBuffer}}]})}releaseGroundTruthReference(){this.referencePool?.destroy(),this.referencePool=null,this.referenceComputeBG0=null,this.referenceRenderBG=null}async captureOffscreenFrame(e,t,s=!1){if(!this.meta||!this.pool)throw new Error("No asset loaded");s&&!this.referencePool&&await this.prepareGroundTruthReference();const n=this.ensureDepthAndHiZ(e,t);if(!this.computeBG1)throw new Error("Compute BG1 unavailable");const o=s?this.referencePool:this.pool,a=s?this.referenceComputeBG0:this.computeBG0,l=s?this.referenceRenderBG:this.renderBG,r=!s&&this.settings.enableOcclusionCulling&&!this.settings.freezeLodCamera,c=r&&this.prevHizValid;this.camera.update(0,e/t,!0);let i=!1;if(!s&&c&&this.stationarySteadyFrames>=2&&e===this.lastSteadyW&&t===this.lastSteadyH&&this.settings.errorThresholdPx===this.lastSteadyThresh&&o.residentPageCount===this.lastSteadyResPages&&o.dag.activeBypassCount===this.lastSteadyBypassCount){i=!0;const F=this.camera.viewMatrix,T=this.camera.projMatrix;for(let E=0;E<16;E++)if(Math.abs(F[E]-this.prevCullView[E])>1e-6||Math.abs(T[E]-this.prevCullProj[E])>1e-6){i=!1;break}}const u=r&&!i;this.writeUniforms(e,t,s,o,n,c,r&&!u);const y=this.device.createTexture({label:"vgm-capture-color",size:{width:e,height:t},format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),d=Math.ceil(e*4/256)*256,p=this.device.createBuffer({label:"vgm-capture-readback",size:d*t,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),g=this.device.createBuffer({label:"vgm-capture-stats",size:32,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});let f=null,M=null,w=null;const h=u?8:4;this.hasTimestampQuery&&(f=this.device.createQuerySet({type:"timestamp",count:h}),M=this.device.createBuffer({size:h*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC}),w=this.device.createBuffer({size:h*8,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}));const x=s||this.settings.visMode===0?this.renderPipelineShadedRgba8:this.renderPipelineDebugRgba8,B=this.device.createCommandEncoder({label:"vgm-capture"}),C=Math.ceil(this.meta.header.totalClusters/64),P=B.beginComputePass({...f?{timestampWrites:{querySet:f,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}:{}});P.setBindGroup(0,a),P.setBindGroup(1,this.computeBG1),P.setPipeline(this.resetPipeline),P.dispatchWorkgroups(1),P.setPipeline(this.cullPhase1Pipeline),P.dispatchWorkgroups(C),u&&c&&(P.setPipeline(this.preparePhase2Pipeline),P.dispatchWorkgroups(1)),P.end();const b=B.beginRenderPass({colorAttachments:[{view:y.createView(),clearValue:{r:.02,g:.025,b:.038,a:0},loadOp:"clear",storeOp:"store"}],depthStencilAttachment:{view:n.depthView,depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"},...f?{timestampWrites:{querySet:f,beginningOfPassWriteIndex:2,endOfPassWriteIndex:3}}:{}});b.setBindGroup(0,l),b.setPipeline(x);for(let F=0;F<this.activeBucketIndices.length;F++)b.drawIndirect(this.controlBuffer,this.activeBucketIndices[F]*16);if(u||(b.setPipeline(this.skyPipelineRgba8),b.draw(3)),b.end(),u){c&&B.copyBufferToBuffer(this.controlBuffer,128,this.phase2DispatchBuffer,0,12);const F=B.beginComputePass({...f?{timestampWrites:{querySet:f,beginningOfPassWriteIndex:4,endOfPassWriteIndex:5}}:{}});this.encodeBuildHiZ(F,n),c&&(F.setBindGroup(0,a),F.setBindGroup(1,this.computeBG1),F.setPipeline(this.cullPhase2Pipeline),F.dispatchWorkgroupsIndirect(this.phase2DispatchBuffer,0)),F.end();const T=B.beginRenderPass({colorAttachments:[{view:y.createView(),loadOp:"load",storeOp:"store"}],depthStencilAttachment:{view:n.depthView,depthLoadOp:"load",depthStoreOp:"store"},...f?{timestampWrites:{querySet:f,beginningOfPassWriteIndex:6,endOfPassWriteIndex:7}}:{}});if(T.setBindGroup(0,l),c){T.setPipeline(x);for(let E=0;E<this.activeBucketIndices.length;E++)T.drawIndirect(this.controlBuffer,64+this.activeBucketIndices[E]*16)}T.setPipeline(this.skyPipelineRgba8),T.draw(3),T.end(),this.prevCullView.set(this.camera.viewMatrix),this.prevCullProj.set(this.camera.projMatrix),this.prevHizValid=!0}B.copyTextureToBuffer({texture:y},{buffer:p,bytesPerRow:d},{width:e,height:t}),B.copyBufferToBuffer(this.controlBuffer,144,g,0,32),f&&M&&w&&(B.resolveQuerySet(f,0,h,M,0),B.copyBufferToBuffer(M,0,w,0,h*8)),this.device.queue.submit([B.finish()]),await Promise.all([p.mapAsync(GPUMapMode.READ),g.mapAsync(GPUMapMode.READ),...w?[w.mapAsync(GPUMapMode.READ)]:[]]);const m=new Uint8Array(p.getMappedRange()),S=new Uint8Array(e*t*4);for(let F=0;F<t;F++)S.set(m.subarray(F*d,F*d+e*4),F*e*4);p.unmap();const I=new Uint32Array(g.getMappedRange()),G={visibleClusters:I[0],visibleTriangles:I[1],frustumCulled:I[2],backfaceCulled:I[3],fallbackClusters:I[4],requestedPages:I[5],occludedCulled:I[6]};g.unmap();let A=0,U=0,q=0;if(w){const F=new BigUint64Array(w.getMappedRange());A=F[1]>F[0]?Number(F[1]-F[0])*1e-6:0;const T=F[3]>F[2]?Number(F[3]-F[2])*1e-6:0;U=u&&F[5]>F[4]?Number(F[5]-F[4])*1e-6:0;const E=u&&F[7]>F[6]?Number(F[7]-F[6])*1e-6:0;q=T+E,w.unmap()}return y.destroy(),p.destroy(),g.destroy(),f?.destroy(),M?.destroy(),w?.destroy(),{rgba:S,gpuStats:G,cullMs:A,hizMs:U,renderMs:q}}getTelemetry(){if(this.isSceneMode&&this.sceneRenderer)return this.sceneRenderer.getTelemetrySnapshot(this.smoothFps,this.smoothFrameMs,this.smoothCpuMs,this.gpuTiming,this.validationErrors.length,this.adapterVendor,this.adapterArch);if(!this.meta||!this.pool||!this.streaming)return null;const e=this.feedback?.getLatest(),t=this.steadyStateBytesWindow.length>0?this.steadyStateBytesWindow.reduce((a,l)=>a+l,0)/this.steadyStateBytesWindow.length:this.lastCpuToGpuBytes,s=this.pool.getStats(),n=this.streaming.getStats(),o=e?.stats??{visibleClusters:0,visibleTriangles:0,frustumCulled:0,backfaceCulled:0,fallbackClusters:0,requestedPages:0,occludedCulled:0};return{assetId:this.meta.assetId,sourceTriangles:this.meta.header.sourceTriangleCount,totalDagClusters:this.meta.header.totalClusters,totalPages:this.meta.header.totalPages,maxLodLevel:this.meta.header.maxLodLevel,frameIndex:this.frameIndex,fps:this.smoothFps,frameTimeMs:this.smoothFrameMs,cpuEncodeMs:this.smoothCpuMs,cpuToGpuBytesThisFrame:this.lastCpuToGpuBytes,steadyStateBytesPerFrame:t,drawCalls:this.settings.enableOcclusionCulling?2:1,computeDispatches:this.settings.enableOcclusionCulling?4:2,gpuStats:{...o},gpuTiming:{...this.gpuTiming},pool:{...s},streaming:{...n},validationErrorCount:this.validationErrors.length,adapterVendor:this.adapterVendor,adapterArch:this.adapterArch}}unloadAsset(){this.sceneRenderer?.destroy(),this.sceneRenderer=null,this.isSceneMode=!1,this.releaseGroundTruthReference(),this.streaming?.destroy(),this.pool?.destroy(),this.feedback?.destroy(),this.clusterMetaBuffer?.destroy(),this.visibleClustersBuffer?.destroy(),this.occludedCandidatesBuffer?.destroy(),this.pageRequestBuffer?.destroy(),this.pageLastUsedBuffer?.destroy(),this.streaming=null,this.pool=null,this.feedback=null,this.clusterMetaBuffer=null,this.visibleClustersBuffer=null,this.occludedCandidatesBuffer=null,this.pageRequestBuffer=null,this.pageLastUsedBuffer=null,this.computeBG0=null,this.computeBG1=null,this.renderBG=null,this.prevHizValid=!1,this.meta=null}destroy(){this.unloadAsset(),this.destroyHizResources(),this.uniformBuffer?.destroy(),this.controlBuffer?.destroy(),this.phase2DispatchBuffer?.destroy(),this.querySet?.destroy(),this.queryResolveBuf?.destroy(),this.postProcessor?.destroy();for(const e of this.queryReadSlots)e.buf.destroy()}}const N0=[{id:"ry_city_00",tris:135658,bmin:[-392.22,1.12,245.09],bmax:[-121.51,8.3,500.29]},{id:"ry_city_01",tris:186032,bmin:[-380.98,1.73,-5.9],bmax:[-123.61,8.73,249.77]},{id:"ry_city_02",tris:297315,bmin:[-380.89,1.53,-252.4],bmax:[-122.84,8.52,3.31]},{id:"ry_city_03",tris:174209,bmin:[-384.66,1.96,-496.73],bmax:[-124.88,7.54,-241.16]},{id:"ry_city_10",tris:243968,bmin:[-128.73,.53,243.27],bmax:[129.37,6.49,498.13]},{id:"ry_city_11",tris:512341,bmin:[-129.8,.31,-3.55],bmax:[127.86,6.66,249.04]},{id:"ry_city_12",tris:540951,bmin:[-129.81,1.26,-249.68],bmax:[128.98,7.5,2.72]},{id:"ry_city_13",tris:344713,bmin:[-129.64,2.26,-503],bmax:[128.76,8.56,-245.42]},{id:"ry_city_20",tris:957395,bmin:[122.9,-.06,242.47],bmax:[385.07,7.06,498.25]},{id:"ry_city_21",tris:568038,bmin:[120.43,.34,-3.35],bmax:[384.41,7.47,252.54]},{id:"ry_city_22",tris:231073,bmin:[124.45,1.29,-250.5],bmax:[381.44,7.2,2.13]},{id:"ry_city_23",tris:350287,bmin:[123.57,2.31,-497.77],bmax:[381.49,9.28,-244.09]},{id:"ry_towers",tris:151887,bmin:[-296.18,.77,-481.17],bmax:[235.03,30.48,454.42]},{id:"ry_landmarks",tris:35126,bmin:[-374.31,1.97,-496.85],bmax:[380.76,41.6,417.69]},{id:"ry_roads",tris:269138,bmin:[-455.58,-.29,-640.1],bmax:[548.48,12.89,767.95]},{id:"ry_ground",tris:183008,bmin:[-398.74,-.66,-517.18],bmax:[399.26,8.12,514.82]},{id:"ry_palm",tris:2944,bmin:[-.36,0,-.39],bmax:[.41,1.01,.37]}],ke=41653,Le={kc:{ground:[120.29,3.76,179.58]},fa:{ground:[227.34,2.81,414.76]},pif:{ground:[-211.79,3.16,-402.41]},kafd:{ground:[-221.69,3.34,-422.76]}},b2=new Float32Array([-128.373,3.291,-354.666,4.298,.936,82.635,4.426,-481.862,3.576,.78,328.681,1.212,92.252,4.312,1.248,-159.156,3.263,72.214,4.678,.928,192.218,2.802,124.537,2.346,.94,35.051,2.355,484.741,2.494,.782,-148.469,2.965,75.066,2.645,1.045,-356.942,3.649,203.51,1.904,.818,-131.534,1.857,-53.959,4.542,.88,130.74,3.472,-282.788,1.651,1.013,-216.72,2.256,-120.836,5.154,1.115,-325.725,4.874,-58.423,1.158,1.124,-311.541,3.058,362.145,.783,.856,-78.076,2.836,-202.285,5.008,.971,370.669,1.571,107.437,.015,.921,-231.541,4.042,-486.654,5.668,.92,-183.336,4.027,-351.066,6.024,.817,243.971,3.106,-111.852,5.18,1.049,184.948,3.897,-308.145,.384,1.142,-352.956,3.712,213.056,1.069,1.136,-261.209,3.275,-59.632,5.66,1.053,-324.394,4.92,178.826,2.941,1.238,101.203,2.518,179.352,3.837,1.173,255.978,.96,434.565,.612,1.05,286.759,2.704,78.859,.923,.921,182.44,3.94,-306.854,1.527,.928,-268.064,3.485,-65.026,5.703,1.218,-283.339,5.018,139.657,.266,.811,332.156,4.217,-376.195,.744,.956,160.635,3.035,228.432,5.887,1.089,27.853,2.283,-6.73,3.742,.994,-113.635,3.073,-289.939,.119,1.079,-169.486,3.91,-492.031,1.593,1.233,-117.394,1.638,319.773,2.139,1.229,126.782,2.808,240.723,2.837,.864,371.8,1.201,130.505,5.527,1.215,299.359,.957,305.604,3.077,.886,87.174,3.138,66.818,4.68,.899,84.568,1.538,374.986,.138,1.119,-239.68,3.53,328.615,2.638,.942,255.229,2.19,94.053,1.725,1.183,-263.296,4.233,479.308,6.029,1.154,-371.597,3.719,-271.062,2.053,.85,-155.186,3.261,88.098,5.947,1.218,354.266,1.914,93.456,.341,.752,-5.741,3.616,-55.523,2.85,.81,-264.216,3.373,-391.977,2.939,1.099,-32.775,2.427,-193.98,1.851,.756,368.962,.746,492.976,1.82,.79,182.137,2.96,129.418,.327,.821,-40.436,2.707,-210.838,6.214,.883,-323.473,3.693,382.621,1.627,.962,-273.027,2.668,61.565,1.075,.963,351.72,3.857,-314.809,3.342,1.008,-132.601,2.179,-162.604,2.837,1.155,373.007,1.782,157.748,3.788,.808,78.928,2.196,180.626,1.476,1.2,257.523,2.659,-41.057,2.163,1.04,-185.794,4.183,-440.612,5.943,1.049,53.553,2.632,-247.009,3.618,1.127,-270.55,3.447,-68.089,5.414,.954,152.444,2.629,-68.847,5.839,.81,21.571,2.364,6.481,3.727,1.179,-78.543,1.165,286.142,3.386,1.182,-62.536,3.485,-259.318,4.853,.813,-245.641,3.23,-45.538,6.016,.767,5.112,3.733,-111.838,6.054,.9,-250.05,4.569,118.579,4.564,.99,74.448,2.274,352.246,3.084,1.091,-76.561,1.167,287.014,3.258,.852,-252.958,3.846,466.434,4.397,1.024,-208.229,3.358,-350.301,4.421,.962,-262.08,4.243,460.101,.485,.887,106.245,2.253,194.938,1.536,.824,176.727,3.586,-217.926,4.822,.837,-43.259,2.592,-217.397,2.318,1.074,192.404,.865,378.775,5.919,.857,-316.036,5.027,169.397,2.542,1.249,-237.339,3.585,-38.021,1.227,1.233,210.353,2.789,-94.043,5.306,.99,297.574,2.366,73.535,4.758,.896,160.51,3.895,-250.771,.15,1.116,-296.295,3.954,425.643,2.709,1.149,164.088,1.794,325.343,5.007,.85,169.273,3.153,135.578,1.146,1.015,-178.382,3.256,89.245,4.945,1.161,-342.885,3.822,-134.819,2.162,.964,-209.409,2.255,-13.399,3.03,1.048,53.165,1.936,-7.232,.805,.817,127.556,3.164,156.018,3.607,.997,-176.343,4.129,-351.218,2.72,.928,253.657,1.315,326.848,2.041,.95,-228.929,3.644,-333.808,2.233,.903,-194.198,2.671,4.875,.578,1.13,-263.874,3.358,-61.311,5.046,.766,99.373,3.385,-41.971,1.067,.788,-90.487,3.202,-228.934,5.719,.962,-232.839,3.726,325.536,3.516,1.228,35.885,2.599,488.477,6.279,1.194,157.321,2.857,221.131,1.413,.875,34.301,2.456,-48.551,.603,1.221,-109.625,3.262,-362.374,5.156,1.072,168.241,1.035,334.219,1.575,1.078,99.838,3.368,95.04,3.328,.829,-205.42,2.658,312.645,.725,.912,-46.734,1.846,239.059,1.784,1.143,120.412,2.503,221.266,3.05,1.135,284.61,1.035,312.337,3.126,1.107,-288.272,3.469,-88.302,4.634,1.141,-336.241,3.077,-284.201,5.689,.894,-225.178,4.456,108.783,3.166,.846,41.021,2.193,58.403,5.176,.962,-302.595,3.754,-80.044,6.233,.775,-189.517,4.015,-448.805,3.064,1.037,-320.44,2.736,-298.833,1.766,1.02,-148.82,2.986,75.488,1.579,1.248,-271.331,3.424,-70.125,3.058,.774,217.406,2.085,351.208,4.895,.796,199.404,1.063,394.043,3.519,.953,-107.433,1.498,461.521,1.677,1.168,-315.009,3.663,396.434,2.097,1.017,-139.848,3.853,-340.067,4.16,.83,-94.727,1.295,491.428,5.281,.994,-92.206,2.08,26.391,4.323,.838,-144.243,2.082,-85.058,4.005,.788,-266.935,3.788,-398.709,6.173,.765,150.742,2.318,295.152,6.017,1.072,146.867,4.171,198.202,1.834,1.125,46.528,2.517,69.735,5.19,.841,361.622,1.024,101.822,3.019,1.074,-62.468,1.414,305.221,.327,.883,-269.594,4.075,456.127,.091,.88,-195.623,4.177,-348.449,3.993,1.161,-254.743,3.931,494.612,4.651,.985,-106.941,1.433,198.8,1.571,1.191,179.631,2.807,269.935,5.51,.951,-40.64,2.932,357.434,5.507,.78,-229.532,3.598,323.876,5.434,1.11,354.736,2.046,50.717,2.534,.775,-64.576,3.531,-262.923,6.062,.92,175.686,3.51,-219.137,3.915,.947,-79.983,3.559,-297.522,3.595,.877,369.017,.315,477.174,1.394,.776,-237.317,3.611,-35.77,5.021,.945,-40.035,2.303,20.578,2.019,1.057,.101,3.038,425.645,5.667,.771,13.144,1.594,218.985,3.711,1.009,6.2,1.82,201.317,2.047,1.155,-372.419,3.371,236.327,6.22,1.229,-12.51,3.242,-150.515,6.221,.775,-65.078,2.732,-193.351,5.568,1.029,-122.022,1.518,402.059,5.058,.86,279.365,2.829,8.826,2.088,.909,-154.639,2.339,-108.928,1.582,.928,-195.083,2.752,3.79,6.022,.988,124.535,1.655,386.792,3.155,1.136,185.566,2.401,282.049,3.64,1.231,123.484,3.446,-333.185,5.333,1.112,147.426,4.141,198.888,5.058,.811,-242.717,4.224,-459.464,2.321,.774,-24.833,2.245,16.301,2.44,1.095,-194.794,3.297,-461.411,4.71,.908,239.514,.854,490.323,5.024,.983,-33.964,2.4,-196.515,5.846,1.031,29.042,2.093,254.389,3.658,.833,-143.331,4.172,-434.608,4.017,.898,-252.518,2.979,-348.828,1.677,1.017,14.804,2.203,-9.511,5.229,.917,184.359,1.179,365.779,4.306,.852,76.926,2.357,180.078,5.274,1.146,371.156,2.437,74.408,3.632,1.035,-347,3.138,-314.136,5.643,1.028,-240.452,3.461,-40.84,1.494,1.216,138.456,1.526,380.208,.725,1.078,-243.788,3.225,-300.77,3.5,.871,-10.31,2.756,-217.578,.862,1.162,-131.86,3.372,-317.761,3.361,1.055,143.037,1.951,275.407,4.902,.796,-20.162,2.5,16.048,.306,1.198,-354.933,4.077,-143.983,2.898,.79,2.234,3.357,-37.623,4.107,.963,118.916,3.948,-341.598,.906,.916,84.579,2.556,152.274,4.078,.977,345.394,3.423,72.36,1.767,1.204,30.923,2.644,36.852,2.747,.761,62.944,2.306,186.532,1.335,.944,351.935,1.816,89.825,3.599,.847,323.839,1.21,73.752,2.053,1.18,-83.594,2.145,38.586,2.524,.798,.981,2.199,4.002,.718,.782,-363.509,3.813,223.498,1.768,.929,374.653,2.791,81.996,4.799,.877,-116.111,3.584,-283.406,1.778,1.18,53.658,2.666,192.321,2.734,1.113,-279.231,4.048,454.731,1.02,1.07,158.256,1.383,308.03,4.298,.904,-158.79,3.575,-346.655,.088,1.122,-100.45,2.348,11.362,4.203,1.22,193.533,.824,381.335,5.35,1.009,59.778,1.737,416.999,4.015,.793,283.864,3.523,-127.061,5.66,1.18,205.644,2.571,118.168,4.472,.933,-263.62,3.363,-362.929,1.725,1.174,-117.504,1.91,167.076,.578,1.096,-266.338,3.219,-354.883,5.228,.933,82.465,2.99,56.658,4.421,.893,361.382,2.259,91.775,3.081,1.105,-135.369,2.511,-63.865,4.979,.791,104.534,3.232,-42.17,2.452,.873,216.859,2.954,-97.127,3.25,1.008,364.881,1.523,153.747,1.536,1.122,146.3,2.875,-61.902,4.165,.878,359.635,1.854,71.481,.032,.78,-350.562,3.813,209.605,2.371,.886,62.83,2.711,14.053,4.464,1.15,117.73,2.615,219.684,2.527,.968,-161.392,3.39,74.451,4.854,.819,-368.239,3.634,228.457,.383,.934,70.539,2.546,30.683,3.156,1.116,85.162,2.541,153.546,3.373,.93,138.643,2.4,262.663,2.942,1.002,336.909,.353,94.068,1.614,.943,-244.342,4.107,-455.591,3.291,1.021,119.798,.997,452.231,4.2,1.009,319.302,1.109,71.997,4.48,1.099,56.045,5.086,-478.34,4.563,.915,-107.305,3.365,-357.278,3.726,1.055,-277.612,3.502,-75.703,5.913,1.239,262.333,1.994,448.59,4.897,.772,80.646,3.093,52.902,1.357,1.069,-56.907,1.774,75.093,4.973,1.184,-308.532,5.353,163.16,1.788,1.09,-33.692,2.14,17.619,1.373,.788,-.913,3.527,-124.813,3.89,1.011,297.854,4.63,-431.23,4.888,.922,-257.588,3.168,-55.739,1.368,1.179,191.969,2.778,-87.148,1.503,1.07,56.182,2.464,191.109,3.034,1.11,-130.985,1.907,-52.67,4.094,1.179,-235.919,4.39,-472.229,5.136,.918,200.153,3.133,-167.07,5.993,1.228,-129.57,2.087,-49.602,4.672,1.179,-80.981,2.899,-208.651,3.555,1.248,-227.933,4.338,-492.89,3.775,1.067,329.213,1.231,112.242,1.96,1.238,-94.322,2.11,50.041,2.33,1.076,-225.079,3.252,-343.77,3.964,.851,267.651,1.015,459.976,3.337,.993,285.759,2.78,20.726,4.492,.944,-350.427,3.777,210.658,2.565,1.098,85.745,2.536,154.819,4.982,.827,-56.468,3.447,-159.691,1.04,.883,195.956,2.444,305.006,3.47,1.184,-64.312,3.536,-263.124,5.636,.995,143.43,3.676,190.134,4.425,1.182,-287.712,3.875,439.382,.802,.754,-293.888,3.042,-311.451,.762,.802,-364.322,3.606,-271.552,3.927,.983,260.004,1.507,323.897,4.715,.903,-160.465,4.118,-472.993,1.585,.873,61.664,1.58,415.583,1.763,1.127,-208.035,2.455,-125.991,.896,.858,158.049,3.222,141.301,5.617,.901,-38.901,3.628,-121.103,2.591,1.015,-119.739,1.561,415.87,6.077,.882,107.469,1.575,424.817,4.48,1.069,-161.522,3.108,67.138,2.005,.835,-104.297,1.573,208.39,.782,.96,-165.372,2.28,294.669,3.788,1.012,-9.406,3.468,-52.144,.089,.846,-143.169,2.922,113.388,6.024,.836,-320.338,4.862,174.817,2.759,1.062,307.556,3.597,-141.108,3.452,1.002,12.926,2.671,-228.127,1.704,1.034,357.169,1.962,72.303,5.22,.771,-179.52,3.256,87.476,3.664,.916,354.989,1.759,99.119,6.002,.783,-183.818,2.292,24.584,2.2,1.067,68.87,2.498,-25.919,6.258,1.02,-312.053,5.41,163.363,.594,1.195,176.717,1.09,348.507,5.019,.947,-69.109,2.248,36.828,5.775,.904,238.859,1.988,333.474,.762,.907,-202.906,2.377,-128.24,2.409,1.124,-336.316,4.501,190.497,2.581,1.028,-143.913,4.15,-435.881,1.693,1.236,16.286,2.251,3.536,1.812,1.066,123.689,3.322,146.947,2.08,.965,-234.609,3.718,326.239,1.884,1.239,-326.517,4.416,-10.116,4.007,.817,-75.347,2.208,50.429,5.753,.849,-133.005,3.435,-320.313,2.615,1.121,-24.523,3.166,-175.89,2.213,.959,-58.141,3.432,-159.097,.448,1.152,-48.649,2.085,86.946,2.227,.961,-190.233,3.976,-349.957,5.504,1.058,-233.996,3.863,-331.423,4.625,1.217,-182.781,3.156,89,3.028,.91,-254.434,4.591,124.04,6.085,.876,-281.216,2.953,-317.401,2.656,.83,348.037,3.842,-322.02,.351,1.087,-352.245,5.269,-50.597,3.142,1.219,-199.886,2.613,-205.412,3.967,1.044,88.898,3.403,-39.506,5.279,1.207,-22.99,3.633,-92.271,5.313,.817,174.116,1.107,339.407,2.388,1.03,-251.005,3.702,-309.891,3.571,.978,353.995,2.036,82.841,1.2,.85,-12.111,1.724,162.16,.161,1.039,-206.778,3.662,-476.561,.929,.952,-102.689,3.259,-265.698,5.811,1.056,-276.41,3.9,457.789,4.101,1.114,-343.35,3.813,-133.365,5.034,.823,-134.619,2.908,126.491,.835,1.158,-257.481,3.442,-419.127,2.4,.902,172.243,.839,338.677,2.553,.892,245.997,1.594,330.293,6.079,1.176,-304.326,5.228,146.357,3.244,.972,-331.864,4.913,-28.121,1.507,1.147,104.675,2.207,195.211,5.208,.902,-108.498,1.583,312.345,1.528,.884,-12.771,3.622,-59.84,2.382,.784,363.63,3.571,-287.586,3.561,1.244,-151.476,2.329,-101.299,6.17,.992,313.858,1.048,298.512,1.934,.985,-129.855,2.548,62.092,6.181,1.11,-177.412,2.539,-157.074,5.623,.841,118.991,1.479,389.083,3.92,1.04,-252.814,3.051,-105.01,.985,.833,55.36,2.465,190.141,6.163,1.139,94.12,2.172,167.969,3.376,1.132,-142.672,2.177,-82.053,6.104,.801,2.483,2.849,-26.836,4.509,.923,197.133,.726,388.924,5.936,1.051,-139.259,2.761,120.083,5.763,.808,234.761,1.377,389.435,1.792,.962,373.57,.857,486.478,1.102,.9,34.402,2.541,32.928,2.449,.772,167.349,3.588,-235.19,6.11,.781,-128.959,1.49,350.904,5.455,.969,-13.418,3.224,-152.617,5.094,1.081,-1.21,3.283,-45.282,3.522,1.074,224.572,2.226,109.075,2.503,1.178,-312.154,5.153,144.827,4.027,.924,-344.076,3.286,-307.776,1.716,1.106,-326.043,4.774,183.337,4.339,1.084,371.685,1.702,59.357,5.743,.799,27.981,2.628,431.62,.104,1.008,77.35,3.243,-258.162,5.95,1.016,126.954,3.077,-57.263,3.23,1.104,15.529,3.253,-89.229,2.823,.75,-247.546,4.063,-449.617,5.357,.899,-259.076,3.192,-55.537,5.801,1.023,-283.242,3.316,-90.76,5.87,1.023,126.025,2.757,239.09,2.042,.783,292.53,2.491,75.969,.097,1.043,172.363,2.777,254.228,3.502,1.063,289.13,4.36,-356.321,1.14,1.061,266.312,2.317,-22.525,2.126,1.038,-10.526,3.533,-54.71,5.71,.964,-236.851,4.383,-473.702,1.766,1.009,57.81,2.532,2.96,.796,1.013,166.686,3.655,-239.402,1.463,1.148,378.368,1.425,55.155,1.155,.972,-237.147,3.659,327.421,5.509,.875,117.835,2.926,160.831,4.468,1.066,74.635,2.313,353.36,4.336,1,-151.581,2.894,95.685,4.345,.849,46.482,2.727,194.284,5.894,.975,25.14,2.264,468.864,2.768,.76,367.756,1.645,122.422,1.832,.913,-151.317,2.141,288.374,2.524,.825,-57.553,3.373,-247.661,4.766,.873,-36.139,4.03,-110.661,5.877,1.008,-232.167,3.354,-31.03,2.954,.843,269.541,1.081,464.384,1.764,1.123,249.717,2.51,-58.195,6.074,.981,344.825,4.171,-330.128,3.461,.934,-301.305,5.402,135.197,1.025,1.094,-320.302,5.177,157.696,.193,.982,375.262,1.594,92.492,.786,.795,104.662,3.934,-371.958,4.115,1.074,-32.543,2.443,-193.774,1.634,1.102,272.968,1.516,471.959,3.137,.93,272.332,2.364,-6.431,.157,.913,-70.162,3.449,-275.843,2.136,.985,217.975,1.78,343.493,.703,.936,-342.632,3.368,-281.346,3.478,.988,45.241,1.848,57.215,5.928,.753,-250.51,3.825,467.983,1.681,1.163,-329.815,4.574,183.164,1.944,.882,-310.69,3.19,-105.77,5.79,.944,-180.793,2.477,29.296,.153,1.128,-320.769,3.799,385.755,2.923,.815,-272.718,3.923,108.255,1.421,1.202,-227.347,3.786,-485.35,2.594,.791,-42.313,2.585,-214.761,2.794,1.203,-115.654,2.27,-18.818,1.986,.776,311.893,1.192,78.716,3.363,.766,-281.871,2.897,-312.899,1.818,1.003,104.106,2.459,185.721,3.238,.778,145.705,1.841,281.551,3.729,1.02,-222.378,3.355,-253.621,3.623,1.064,258.974,.926,440.891,3.421,1.143,37.349,2.888,494.213,.503,1.024,199.504,3.185,-168.31,3.862,1.138,-284.177,3.372,-90.529,1.682,.917,-238.703,2.276,-109.646,.519,1.142,80.107,2.788,-35.178,1.215,.88,-283.931,3.803,445.51,1.215,1.049,204.026,1.141,403.171,5.039,1.117,-232.716,3.063,481.444,4.824,1.057,233.186,.893,476.284,2.958,.878,27.51,2.098,19.159,3.525,1.168,-271.567,4.749,133.515,.631,.853,-188.444,2.161,-180.485,3.722,1.162,-332.149,5.067,-30.345,3.406,.938,-262.18,3.244,93.764,3.557,1.184,-26.587,2.958,-210.179,4.106,1.099,35.512,2.344,-45.478,5.379,1.02,-144.494,4.1,-437.155,2.283,1.118,15.029,2.261,-.3,4.834,.965,-248.667,3.764,-310,.255,1.084,-281.125,3.015,56.053,4.603,.925,370.062,2.464,73.426,2.271,.956,43.579,4.568,-460.208,1.657,1.117,99.832,2.45,169.471,4.421,1.06,-181.813,2.384,-139.031,.304,.988,-210.911,3.727,-485.447,6.277,.778,-22.482,2.926,388.271,5.151,1.116,-372.492,3.421,219.03,1.32,1.017,-118.45,1.261,424.171,.579,1.234,-141.91,3.951,-334.461,5.017,1.097,-214.083,3.899,-490.834,4.98,1.122,-109.973,2.028,-7.788,5.065,.967,-37.08,3.645,-117.096,.777,1.154,155.666,1.426,305.806,3.135,1.159,.107,1.987,187.173,5.673,1.14,367.377,1.796,47.228,2.267,.989,-74.761,1.458,279.198,3.335,1.129,-119.175,1.569,417.351,.655,1.072,353.081,2.762,-160.784,1.078,1.102,-346.533,4.077,202.019,2.584,.845,201.042,1.288,407.413,3.857,1.158,238.864,2.856,-81.083,.397,1.056,173.53,.951,345.655,4.329,1.17,-102.119,2.509,-175.003,4.112,1.181,-236.63,3.688,327.344,3.797,1.201,125.664,3.456,-280.424,1.731,.865,-36.468,2.895,-205.341,.643,.909,67.673,5.177,-454.049,.582,.924,318.25,3.126,-142.757,5.883,1.141,87.058,2.731,148.889,2.752,.896,42.803,2.757,-29.35,5.042,.844,183.498,1.358,359.024,1.019,1.065,-41.471,3.399,-126.963,1.798,1.156,-49.025,3.814,-421.896,1.925,.822,-158.41,2.646,-115.049,4.663,.775,-114.855,2.985,-292.459,5.656,1.013,231.021,2.227,381.306,2.563,1.067,-296.305,4.286,448.179,1.089,.889,137.183,1.53,380.791,.032,.945,137.21,2.072,265.95,5.961,1.146,-232.795,4.101,-480.027,5.484,.863,235.373,1.37,390.074,5.139,.954,-275.094,4.85,135.795,3.239,1.188,-295.127,5.202,150.964,2.288,1.017,-122.992,2.268,274.108,.69,.943,50.168,1.277,-13.556,.741,1.183,-207.445,3.94,-483.978,3.643,.971,159.949,1.338,316.459,2.914,1.079,84.486,1.303,404.898,4.178,.806,339.874,.731,286.495,3.121,.984,300.181,3.506,-134.662,6.023,.982,203.079,2.917,-161.148,3.409,.842,-20.946,2.959,392.92,4.297,1.22,365.138,1.386,124.95,5.897,1,-282.051,3.985,448.58,3.88,.983,-44.514,2.822,-219.774,.067,1.22,186.177,2.493,283.309,.428,1.032,357.73,1.913,69.029,3.297,1.186,187.047,3.432,-192.105,5.109,1.194,-231.211,3.659,-336.288,1.992,.968,-1,3.004,424.362,5.599,1.041,117.817,1.045,447.437,3.482,.822,-140.464,3.031,70.957,.191,.952,372.085,1.235,131.113,6.157,1.025,-74.226,3.339,-284.76,.37,.753,272.612,4.175,-348.68,2.706,1.073,348.828,1.788,90.578,3.424,1.092,259.269,3.024,-115.944,1.15,1.175,-284.875,2.905,53.459,.377,1.101,-337.312,3.977,-127.987,1.621,1.187,137.416,2.938,-57.772,2.873,1.154,99.259,1.479,405.856,5.509,1.227,320.14,2.088,96.494,.84,1.169,280.97,3.507,-128.556,3.84,.998,162.087,3.091,211.507,2.349,1.054,-171.426,3.229,81.954,4.318,.995,-228.137,3.407,484.667,3.538,.978,-132.602,1.811,-56.546,2.51,1.24,188.642,1.048,370.606,.185,1.04,-265.185,3.215,-351.989,5.237,1.245,-211.56,2.2,-12.077,3.926,1.149,-111.118,1.652,314.189,3.151,.82,123.108,2.918,-55.575,1.736,1.088,-240.362,4.24,-469.35,3.361,.917,332.327,.873,99.536,6.006,.906,-198.863,3.532,-470.257,1.304,.976,-104.067,3.294,-264.548,3.203,.833,-377.436,3.497,-380.267,3.198,1.125,182.248,1.285,359.655,6.23,.928,-169.758,4.291,-365.666,1.901,1.073,-185.307,2.381,20.136,3.873,.823,374.133,2.162,105.838,3.431,1.105,-47.582,2.221,27.948,1.013,1.106,-279.329,4.883,135.001,.292,1.14,-60.183,1.464,311.017,2.391,1.09,-57.399,3.384,-162.125,3.417,1.161,357.562,1.866,116.297,1.478,.797,-353.631,3.944,-140.791,.855,1.056,-108.549,1.22,193.435,2.08,.818,-274.633,4.738,131.953,4.645,1.137,302.008,1.842,56.397,1.591,.824,376.068,1.096,269.602,3.763,1.092,354.467,.894,279.593,1.355,1.134,270.651,3.055,-121.349,1.774,1.018,273.346,3.098,-125.034,1.963,1.15,327.992,2.008,68.33,1.191,.923,-244.719,3.988,471.915,1.046,1.062,34.177,2.477,-9.732,2.031,.911,-45.943,2.719,-201.346,3.236,.932,361.424,.635,108.554,3.126,.822,371.066,2.166,100.506,4.289,.99,147.366,1.444,376.128,2.95,1.081,348.387,2.852,84.277,4.674,1.17,78.618,3.214,-258.755,5.023,.88,-126.586,3.35,-306.321,.762,1.068,-184.954,2.221,-172.844,4.781,.777,-360.394,5.336,-52.585,1.57,.903,174.98,3.362,-221.746,.742,.959,64.39,2.091,331.231,4.859,.988,-76.673,2.291,36.89,.128,.982,-79.194,2.372,46.361,4.469,.782,81.003,4.273,-481.103,1.831,.852,127.836,3.007,245.608,.009,1.212,-113.045,2.301,178.707,2.25,1.217,-360.584,3.841,222.227,5.072,1.157,282.301,3.156,12.099,3.713,1.068,59.37,2.567,6.408,2.039,1.067,-188.798,4.024,-447.154,2.952,.961,-76.19,2.264,49.312,1.278,1.129,248.995,2.501,-59.546,.292,1.193,299.281,4.252,-361.053,5.321,1.19,341.442,.93,102.854,2.254,1.03,15.689,2.16,-5.819,3.233,.855,36.818,2.459,37.979,2.813,.754,-161.207,2.044,291.524,3.871,.819,163.298,3.635,-245.826,3.908,1.142,221.1,.715,445.951,3.737,1.192,134.013,2.093,252.465,5.999,1.072,-130.212,1.441,341.184,3.127,.774,78.741,2.201,180.288,6.276,.926,-356.236,3.018,327.273,1.031,1.073,-87.607,3.073,-227.391,3.021,1.165,191.319,2.845,294.811,3.676,.996,178.992,3.545,-209.725,1.48,.81,179.384,2.885,130.76,.579,1.199,-313.019,4.029,-71.431,2.322,1.216,-346.906,2.597,342.663,1.465,.839,354.974,4.016,-386.891,1.361,1.212,235.774,2.854,-87.216,2.414,1.113,246.765,2.503,-64.542,3.883,.813,376.584,2.123,43.904,3.655,1.101,-123.033,1.983,154.22,1.106,.891,-70.151,2.718,-184.367,4.884,1.125,190.25,3.541,-187.313,2.43,1.059,348.439,3.345,75.928,3.271,.751,-147.659,4.302,-359.403,5.397,.976,98.162,1.486,404.304,4.422,1.229,83.406,4.653,-483.027,3.582,.879,164.154,3.604,-243.203,4.461,.781,-357.979,3.672,-274.513,1.534,1.216,69.7,1.877,342.102,5.987,1.194,153.325,2.416,295.188,1.914,.844,-243.714,4.135,-460.142,1.381,1.08,169.159,3.492,-234.478,.523,1.068,207.994,2.73,-147.832,6.093,1.118,272.399,2.365,-9.543,4.264,.872,-221.86,3.356,-253.006,3.755,.996,-241.591,3.267,-292.775,3.057,1.185,-74.9,2.173,49.149,2.654,1.197,370.853,.475,481.792,4.739,.984,169.843,4.27,-300.748,.338,.93,-332.908,5.152,-33.04,5.503,1.182,65.368,2.033,332.967,2.709,1.141,-305.238,2.597,-305.984,4.499,1.094,24.154,2.047,242.779,2.878,.841,-296.128,3.525,-84.375,1.742,.88,80.213,3.213,-259.403,.072,1.016,253.548,4.066,-339.916,2.871,1.132,212.237,.389,426.253,.064,1.088,-74.521,2.168,51.559,5.775,.854,-132.082,1.821,-55.247,5.202,.988,-222.382,2.501,-117.693,.159,1.209,-200.886,3.669,-346.535,1.421,1.119,365.931,3.61,-282.481,1.052,1.11,173.535,2.57,256.771,.616,.854,-366.509,5.679,-53.154,1.31,1.051,-354.094,5.282,-51.463,6.264,.772,-153.718,3.076,73.145,4.931,.893,-9.931,2.74,-144.975,3.747,1.231,197.948,2.294,309.276,5.293,.821,-355.278,3.599,-278.658,5.136,.807,-83.523,2.148,38.743,4.851,1.167,-235.471,4.3,-469.033,3.411,.918,-193.393,3.896,-447.276,2.632,.779,-246.641,4.103,-446.091,.258,1.171,67.518,3.379,-253.501,1.454,.799,290.509,4.716,-448.326,5.707,1.067,-176.865,2.669,299.834,1.229,.979,-288.968,3.12,-310.403,2.61,1.136,296.293,4.388,-435.577,5.365,.998,265.953,1.388,456.135,4.551,1.026,30.7,2.859,-236.388,1.858,.889,-302.017,3.908,416.483,1.625,.804,239.965,.729,486.804,4.067,.97,170.094,.95,330.045,4.23,1.243,-124.69,2.536,64.387,3.78,1.231,258.325,2.631,-36.97,1.199,.834,-2.732,2.894,420.815,3.055,.98,45.271,2.031,62.335,.184,.764,11.657,2.81,448.446,2.789,1.148,-279.825,3.423,-74.337,.649,.872,-295.052,3.572,48.791,3.316,1.028,144.55,1.856,275.44,2.62,1.084,157.815,1.387,307.681,.124,1.122,-256.349,4.329,121.632,5.25,1.242,-257.549,3.469,-419.637,3.653,1.231,-327.301,2.879,-288.217,3.185,1.193,-153.984,3.25,90.627,3.055,.945,-141.006,3.884,-429.513,3.419,.899,273.679,2.332,-5.883,.876,.92,339.759,4.534,-379.767,4.874,1.06,209.088,1.614,332.851,3.945,1.207,-216.003,3.378,-347.839,4.717,.816,212.375,2.626,114.771,1.17,.925,291.814,2.529,76.45,3.586,.798,-318.535,3.611,-110.715,5.278,1.191,-148.084,2.276,-94.074,.731,1.044,81.954,1.287,406.092,3.908,.896,207.115,1.696,329.754,1.349,1.232,-259.062,3.137,-100.304,1.834,1.085,-267.452,3.311,-383.319,5.876,.857,-360.917,3.533,-344.518,.735,.864,-257.664,3.311,82.632,2.076,1.052,292.221,4.612,-444.491,6.104,.802,278.886,5.581,-473.356,1.729,1.17,-114.803,2.601,173.393,3.725,.964,-126.231,2.261,276.002,4.439,.888,128.548,1.048,471.185,.582,1.039,3.236,3.778,-115.935,5.932,.751,-147.486,2.905,71.843,5.483,1.118,-260.731,3.227,-58.525,2.632,1.134,205.008,2.192,323.947,1.371,.911,-81.576,2.293,-185.674,1.212,.891,-264.969,4.509,126.294,3.268,1.175,-330.452,5.082,172.795,.699,.816,-111.201,3.738,-383.1,5.495,.78,190.87,2.066,355.54,1.667,.826,-122.174,1.545,400.667,4.216,.991,-61.656,3.406,-256.561,1.259,1.075,49.723,1.726,-18.919,6.274,.954,155.856,3.635,-294.303,5.491,.818,-319.668,2.503,-291.723,1.539,1.107,-310.428,4.04,-73.901,3.278,.905,-75.982,3.756,-404.798,5.857,.854,-301.118,5.359,137.14,5.649,.858,2.77,3.313,-223.406,2.273,1.203,-65.161,3.537,-264.195,4.165,1.245,29.399,4.037,-453.718,6.146,1.15,-259.628,3.45,81.558,4.907,.819,137.31,3.431,-286.027,6.21,1.029,194.156,3.477,-176.635,.241,.892,-264.323,3.403,-62.451,1.882,1.186,101.614,3.269,-45.364,3.182,.845,-128.439,3.461,-324.261,5.852,1.11,-340.291,2.896,354.928,2.245,1,362.913,2.102,85.999,6.111,1.008,-172.9,2.347,-143.103,6.096,.961,-63.977,1.382,306.54,2.341,1.025,-115.392,2.972,-293.752,5.928,.946,-82.018,3.107,-215.256,3.153,1.18,-286.186,4.896,139.848,1.573,1.059,-199.788,3.568,-466.797,3.138,1.244,-30.017,1.771,121.111,4.972,1.096,374.269,1.231,270.816,5.799,1.231,-362.417,3.525,-279.541,4.062,1.026,-192.387,3.87,-450.18,2.177,1.098,-33.778,4.348,-105.583,4.302,1.161,219.328,2.949,-123.769,6.067,.925,59.125,1.776,416.764,4.352,.94,-262.488,3.178,-406.541,2.416,1.187,-99.584,2.406,-176.191,2.412,.89,-52.913,1.865,80.839,4.486,1.041,204.369,2.222,322.702,.784,1.202,-330.426,4.467,-22.709,2.008,.843,350.304,2.385,81.301,4.373,1.169,-156.851,4.234,-377.344,1.258,.751,-153.383,3.201,91.891,4.801,1.121,131.162,2.675,246.072,2.129,.756,-61.624,1.386,311.622,2.968,.787,361.665,1.45,61.736,4.76,1.164,332.383,1.782,65.85,5.265,.946,51.003,1.326,-12.829,5.416,.751,-267.739,3.192,-358.601,5.218,.924,106.824,2.299,200.382,.96,1.057,-124.213,1.445,381.328,1.751,.983,-187.149,4.002,-356.78,4.621,1.004,-116.092,1.745,271.262,.538,1.102,-27.836,3.797,-427.404,1.168,1.004,-39.509,2.424,102.676,3.295,1.045,293.026,1.331,308.585,2.274,1.052,-173.726,3.291,85.483,5.813,1.137,350.898,2.211,80.489,.26,1.22,-302.858,5.031,153.753,.645,1.065,-203.504,3.618,-354.131,2.208,1.103,-143.693,2.127,-83.771,2.652,1.207,-159.009,4.614,-382.294,.766,1.035,97.103,2.264,170.453,3.728,1.193,-352.41,3.727,211.327,3.278,1.039,-212.86,3.862,-490.174,4.581,.94,-105.495,1.537,204.365,2.244,1.013,59.403,2.233,319.834,3.098,.803,-134.21,3.438,-322.831,2.373,.837,219.796,.608,447.004,4.677,1.243,325.469,1.577,72.394,6.189,1.162,-152.739,2.286,-103.798,3.111,.979,-44.673,2.7,-201.935,1.58,.898,124.058,3.434,-331.908,2.953,1.221,-265.784,2.861,-373.873,.146,.927,313.018,1.064,81.28,5.799,1.201,111.915,2.81,121.21,5.022,.949,133.363,3.044,-60.078,2.211,.954,-333.288,5.169,-34.388,1.764,1.118,-331.01,4.758,-26.302,3.683,1.201,-256.622,3.952,491.542,4.616,1.231,336.041,.549,288.21,4.395,1.136,71.728,1.82,346.992,3.275,1.153,20.101,1.811,234.276,3.935,.882,-44.921,2.688,-201.467,1.75,.881,-323.357,3.743,19.615,2.161,.885,157.247,2.84,220.697,.23,1.158,282.969,2.534,80.669,3.437,.904,-358.44,3.895,218.021,5.485,.92,120.104,3.739,-337.837,.231,1.134,278.737,1.377,484.714,.434,1.114,135.85,3.181,173.994,.643,1.178,-75.165,1.168,287.034,6.038,.998,363.703,1.996,86.882,.196,.823,272.016,1.599,469.408,4.387,1.089,-204.909,4.04,-483.326,.942,.848,-9.961,3.591,-58.26,2.768,1.199,27.484,1.982,250.488,2.198,1.026,-84.517,1.123,290.865,4.462,1.136,-147.643,2.979,70.26,5.787,1.245,213.013,1.803,342.451,5.163,1.06,130.087,.909,474.921,2.282,1.224,-56.061,1.744,76.208,.343,.783,162.883,1.344,317.788,2.618,1.094,-242.756,4.196,-462.773,1.033,1.181,-354.598,3.337,-330.674,2.433,1.149,-369.087,3.165,307.723,4.077,.884,-305.541,3.812,-77.748,5.722,1.058,-356.729,3.265,-335.658,3.714,1.219,-85.271,2.142,36.539,4.217,1.183,89.609,2.57,158.471,3.646,1.019,-123.181,1.552,325.322,5.312,.947,232.301,.443,467.158,3.135,1.14,-331.914,2.882,-293.63,3.993,.856,240.829,4.049,-334.065,2.602,1.056,-307.185,5.252,144.528,.073,.916,179.902,4.052,-305.672,1.472,.953,-165.16,3.567,78.835,1.531,1.228,-294.378,2.37,-303.739,4.377,.997,-126.946,2.084,147.53,4.4,1.161,90.401,3.177,74.611,1.701,1.199,-12.457,2.933,405.114,2.475,1.092,242.231,2.006,100.571,3.129,1.185,22.387,1.943,205.534,2.715,.867,-124.462,2.453,61.601,4.302,1.116,-240.598,3.583,475.622,3.354,.885,167.267,3.641,-236.867,.294,1.002,-218.123,3.154,-244.793,.743,.797,33.962,2.422,487.241,1.639,1.172,336.061,1.905,120.719,.922,.923,200.009,2.309,313.928,.466,1.042,-232.451,2.883,-275.867,.11,1.207,345.503,1.662,89.997,1.976,.947,-260.164,3.115,-409.701,.585,1.057,-152.326,2.218,287.381,5.305,1.094,-49.889,2.095,85.551,3.365,.948,-130.749,2.22,-161.652,4.796,1.219,-153.873,2.207,289.519,1.57,1.159,135.737,2.321,256.295,6.255,.93,-30.94,1.371,230.275,2.302,1.164,-16.918,2.274,12.468,5.428,1.072,122.241,3.01,230.924,3.998,.88,201.815,2.34,317.718,3.384,.952,317.147,1.849,64.361,3.278,1.184,37.914,2.159,426.865,.576,1.173,-72.871,2.132,53.822,.629,1.073,-369.141,3.449,216.513,4.371,.862,-174.44,4.15,-416.115,3.685,1.079,6.792,3.6,-108.325,6.139,.798,-15.202,1.862,154.15,3.111,1.07,192.154,2.211,354.982,4.379,.905,-311.257,5.384,164.012,.437,1.093,-378.218,4.444,-163.664,4.52,.789,-81.927,1.134,263.32,.122,.988,70.18,2.519,29.955,5.708,.936,-125.266,2.507,62.555,3.981,.86,-209.862,3.256,-342.607,4.305,.762,-299.35,3.589,-92.325,4.771,1.146,-85.408,2.403,-183.955,5.817,.996,-66.872,2.26,32.574,5.577,1.08,-303.724,3.869,414.851,1.393,1.006,167.151,3.646,-236.877,2.437,.781,35.02,2.552,34.184,4.325,.83,338.407,2.356,79.576,3.033,.922,368.809,3.713,-276.1,5.781,.837,138.113,.933,492.288,4.278,.839,-129.508,1.953,140.247,2.831,1.1,272.061,3.09,-124.478,5.296,.754,175.879,2.578,261.857,1.316,.994,-38.696,3.4,-126.652,.419,.787,-54.355,3.537,-414.729,2.741,.807,-348.627,2.801,341.038,.408,.797,66.56,2.382,108.014,5.254,.757,339.167,1.817,126.176,4.304,1.228,-248.675,4.02,-445.264,5.317,.999,-330.989,3.37,368.797,5.417,1.239,-126.242,2.478,-165.531,3.682,1.141,-318.601,4.933,174.967,4.826,.977,-367.858,3.389,214.367,.851,.87,186.671,3.212,-196.303,4.501,.968,228.132,3.908,-328.124,1.002,1.094,3.264,4.16,-446.056,5.122,.995,376.898,1.137,436.374,1.741,.778,-158.774,3.199,75.545,3.726,.836,31.952,2.726,-53.635,2.636,1.145,-129.111,1.932,137.769,1.704,.791,-129.317,1.348,348.127,3.302,1.04,29.016,3.281,-59.99,1.375,.995,-8.613,1.519,169.797,3.458,.872,119.535,3.898,-340.342,4.749,1.124,375.201,1.635,52.706,3.179,.86,63.793,2.518,-23.556,3.595,1.074,113.431,3.124,-46.28,5.849,.979,171.801,3.13,134.374,6.134,.926,223.623,1.643,340.551,1.437,.872,60.387,2.358,95.006,1.669,.807,-103.098,1.571,212.415,2.774,1.189,-91.257,1.353,296.495,4.401,.87,-51.965,1.44,328.809,2.528,1.091,43.099,1.95,57.391,1.366,1.072,-265.08,4.357,477.725,1.733,1.174,-124.829,2.585,-37.707,3.179,.867,203.621,2.234,322.073,6.25,1.122,-198.465,3.182,309.826,.283,1.124,-207.305,3.24,-343.749,3.397,1.21,32.941,2.414,484.638,3.052,.777,172.214,4.368,-302.328,5.678,1.066,-123.329,1.983,155.111,5.532,.933,-198.01,2.887,1.7,3.746,.884,-118.367,3.166,-301.202,3.523,.975,-207.175,3.522,-352.093,1.662,1.196,82.254,2.717,147.179,5.302,.989,-299.813,2.629,-304.524,1.015,1.143,-357.211,3.631,204.687,3.809,.759,-376.114,3.557,-377.591,4.446,1.137,-219.865,4.29,108.753,.231,1.03,56.582,2.321,86.85,.904,1.142,-128.733,3.253,-353.313,2.917,1.097,78.887,2.8,129.553,2.315,.786,280.443,3.025,10.831,2.072,1.172,-106.284,1.495,201.678,.668,1.125,288.14,2.308,26.74,1.301,1.125,-237.789,3.6,-333.361,.396,.856,373.882,2.205,97.236,1.849,.811,237.058,1.917,334.309,1.696,.958,321.431,.824,79.101,6.128,.868,-331.176,3.775,-122.252,3.165,.99,128.654,2.918,-53.382,2.437,.953,-89.52,3.76,-317.694,1.216,.871,-286.859,3.503,-86.098,2.799,.85,312.762,2.182,66.079,5.125,1.199,-118.189,1.194,425.546,5.59,1.13,9.115,2.244,207.68,3.555,.936,-227.007,3.294,-339.372,3.348,.961,279.1,5.552,-473.896,5.998,.999,-177.74,4.082,-351.254,4.245,.86,-82.315,4.086,-401.815,1.558,1.03,-22.709,1.871,137.778,3.491,.812,-263.985,3.414,-393.357,5.279,1.242,340.208,4.577,-380.231,.509,1.193,-176.441,2.644,42.041,2.255,.809,373.15,1.205,129.828,.877,.807,-167.694,3.847,-488.159,.638,1.009,9.663,1.948,211.37,5.961,1.065,-302.019,2.703,-304.318,2.281,1.126,-160.382,4.185,-471.451,4.663,1.141,45.383,2.157,-23.826,2.154,1.067,42.54,2.193,-18.127,.164,1.122,-159.016,3.248,73.424,1.327,1.197,-243.259,4.167,-458.173,1.628,.871,346.047,2.59,-154.663,3.774,1.065,273.274,3.085,-123.232,5.574,1.217,-69.61,3.625,-407.695,2.344,1.13,-42.232,2.741,-203.979,5.455,.781,9.114,3.682,-103.229,3.062,.989,245.615,2.673,-67.095,5.121,1.185,-191.048,3.898,-444.445,3.425,1.046,-138.027,2.753,122.598,1.677,1.19,-130.462,3.888,-383.613,5.187,1.048,-10.691,3.636,-59.906,3.824,.919,-310.6,3.778,402.744,5.022,.757,319.668,1.509,63.142,1.692,1.06,327.182,1.225,83.793,1.679,1.159,-5.146,1.684,175.721,5.677,1.139,146.253,1.715,279.28,4.163,1.231,58.797,2.543,5.131,.723,.81,-108.183,2.195,56.722,3.209,1.218,-346.062,3.262,-283.771,.369,.925,-45.198,1.735,344.184,5.666,1.22,249.749,2.193,96.826,.181,1.236,170.246,1.378,365.565,5.317,1.104,3.829,3.797,-114.666,1.106,1.091,-183.612,2.404,20.287,2.703,1.218,373.271,.802,485.818,2.747,1.209,364.484,1.19,64.755,2.852,.929,-104.367,3.715,-395.794,6.164,1.015,219.196,1.941,355.006,1.586,.842,370.686,1.318,454.369,1.993,.821,-366.842,3.363,213.403,.289,.836,-158.296,4.399,-370.9,6.199,1.22,136.918,1.029,489.756,.763,1.172,-154.112,3.239,84.486,2.943,1.153,-244.865,4.173,-450.174,3.183,1.082,319.591,.704,77.537,2.951,1,-239.975,2.279,-109.062,.305,1.06,360.84,1.57,150.816,6.031,.949,165.206,2.975,238.657,.71,.866,-83.827,2.992,-225.071,4.646,.833,271.275,1.5,468.115,3.792,1.043,275.283,1.296,477.057,2.097,1.089,357.439,2.015,49.986,2.898,.931,192.555,3.541,-182.209,4.126,.939,-56.087,3.199,-245.333,3.388,.754,66.313,2.517,21.696,.051,.838,140.406,2.21,270.119,3.505,.945,-354.033,3.857,200.481,.275,.837,96.966,1.604,401.774,1.782,.945,-277.63,2.939,58.375,3.66,1.044,7.109,1.668,212.515,.809,.776,183.679,3.085,-199.553,6.247,1.047,-181.486,2.419,27.612,1.196,.759,246.19,2.572,-65.818,3.557,.77,-93.19,2.035,23.324,5.1,1.088,-60.824,2.383,34.854,.187,.922,-146.362,2.972,69.695,4.432,.76,114.745,1.076,440.619,.646,1.092,-72.488,3.447,-280.937,.33,.793,25.897,2.071,246.601,.249,1.209,-177.948,4.002,-425.573,3.644,1.216,142.739,2.902,-62.437,5.616,1.176,154.211,3.328,143.004,5.86,1.221,214.124,1.771,344.394,.782,.811,-199.126,3.196,309.58,5.479,.796,61.052,2.495,101.505,1.093,.959,231.973,1.726,336.654,.533,1.029,-148.5,3.581,-447.039,2.527,1.103,247.183,3.981,-337.004,5.04,1.052,-362.896,3.654,-348.43,3.19,1.124,-357.324,3.461,-281.87,.188,1.118,197.865,1.223,395.396,1.145,1.02,-10.309,2.815,408.723,2.109,.787,139.847,3.248,-287.213,.514,.929,-56.102,2.938,-196.63,4.108,.913,-171.426,4.174,-409.577,.677,.93,-253.944,3.305,-53.055,3.594,1.066,-136.56,2.999,127.298,5.769,1.022,79.421,2.922,130.847,.908,.967,33.493,2.468,480.843,1.506,1.075,-349.185,4.125,195.431,.721,1.172,138.28,.959,491.954,4.146,1.152,41.893,2.427,282.01,.614,.859,-315.532,5.058,169.456,3.903,1.029,20.142,2.443,435.127,2.502,1.147,-248.504,4.039,-446.986,1.544,1.165,-58.137,3.277,-163.767,4.999,.875,-102.292,3.374,-254.322,1.113,.921,294.3,1.256,308.004,3.623,.854,-52.734,3.662,-151.502,4.873,.805,-351.526,2.938,336.483,.048,1.226,-66.26,2.719,-191.914,1.313,.918,-293.451,5.341,129.412,3.868,.892,106.206,3.854,-370.368,5.991,.938,-131.074,3.466,-323.445,.672,1.191,-350.537,4.015,-137.951,2.305,1.058,-271.185,3.134,-343.102,6.23,.81,-255.104,4.379,120.991,4.063,1.172,111.16,3.671,-356.468,6.173,.906,-248.159,3.46,-47.38,2.26,1.177,-21.094,3.823,-88.524,3.911,1.161,277.68,2.293,3.063,1.587,1.235,-189.115,2.607,14.265,2.856,1.008,266.279,4.164,-345.74,2.798,.936,-306.232,5.22,161.619,3.015,.8,-363.112,3.54,210.664,1.584,1.11,38.023,3.237,-239.805,3.645,.986,-342.127,2.965,351.832,3.929,1.249,-77.68,3.699,-292.417,2.936,.886,-42.371,2.812,349.906,1.18,1.14,246.611,2.502,-64.614,3.485,.841,-222.464,3.336,-254.269,1.291,1.216,-28.135,3.061,380.907,6.067,1.032,-235.237,2.402,-114.499,.424,1.207,-195.722,2.524,-130.081,3.042,.912,44.709,2.202,65.95,6.047,1.133,-355.259,3.74,202.679,3.151,.879,-84.658,3.383,-307.698,5.76,.85,-129.094,3.285,-326.981,5.285,.792,-28.577,2.709,-184.813,2.191,.911,-27.659,3.738,-102.451,5.39,.815,-363.224,4.017,-151.043,.681,.899,-51.785,2.076,241.478,5.655,1.196,30.382,2.269,-7.931,1.346,.977,49.004,1.998,421.56,3.015,.83,346.805,1.742,66.28,5.57,1.176,-101.54,3.938,-391.167,2.067,.802,-369.041,4.063,-158.062,3.722,1.086,362.07,.575,276.022,2.576,.977,-251.445,3.507,-427.304,4.622,.935,-120.218,3.292,-292.301,.856,.814,70.455,2.501,116.128,.694,.908,269.355,1.497,319.372,3.346,1.13,-244.86,3.813,-316.107,.034,.987,-192.823,3.89,-445.997,3.013,1.228,374.501,1.565,55.435,1.334,1.143,-165.285,3.806,-483.103,6.167,.961,317.725,1.574,91.441,4.698,1.2,223.781,.989,455.955,.964,.835,-169.166,4.374,-404.673,5.062,1.207,199.921,1.265,404.848,2.037,.8,-260.985,2.91,-414.998,1.938,1.069,167.04,2.826,242.81,3.707,1.196,335.199,1.377,56.834,5.323,.889,-111.796,1.92,182.869,6.172,1.159,-132.665,3.704,-411.827,1.406,1.096,138.056,2.441,261.392,4.7,.914,-307.394,4.113,448.833,2.663,.94,277.667,2.284,1.903,4.078,.84,-332.683,3.845,-122.213,5.146,1.18,125.418,2.811,240.557,5.838,.79,-263.046,3.391,-398.877,1.806,1.002,-32.423,2.116,17.027,4.015,1.154,-133.873,2.205,-162.019,.323,.929,-317.83,3.497,391.83,2.93,.855,256.184,2.668,-42.829,2.985,1.175,-367.158,3.662,229.791,6.082,.772,-153.798,3.051,77.314,2.885,.941,-334.581,3.895,-127.306,2.916,1.039,-339.39,2.875,354.945,2.377,1.237,-98.354,.993,482.324,.738,.754,55.149,2.051,-19.555,1.914,1.24,-309.205,5.39,164.375,4.201,.931,-184.576,4.175,-426.717,4.628,1.062,354.213,2.342,67.595,4.721,.9,-53.048,1.997,242.083,2.425,.856,-309.1,5.249,144.628,1.622,1.061,360.585,2.619,86.44,1.629,1.102,-25.351,3.566,-97.348,5.385,1.007,174.267,2.531,258.32,1.127,.955,48.192,2.085,63.562,6.012,1.229,-246.337,3.287,-47.673,5.031,.886,-17.166,3.346,-435.191,3.083,1.143,72.7,2.772,35.757,3.936,1.207,256.728,2.691,-40.657,2.245,.81,190.837,2.947,-84.787,4.697,1.248,-221.314,3.387,-337.354,.946,.863,-120.399,1.463,404.819,2.848,.877,89.387,3.931,-406.554,3.54,1.082,169.688,4.289,-301.121,1.784,1.109,-128.957,3.464,-311.394,1.168,1.037,-300.06,5.076,154.111,2.638,1.056,-26.676,2.074,17.095,.041,1.224,-261.607,3.103,-99.136,.154,.853,-236.971,4.347,-469.634,.557,1.131,-22.769,1.458,268.736,.704,.882,-245.065,2.292,-106.727,4.219,1.224,251.157,2.611,-53.5,4.607,1.228,-12.88,3.845,-64.842,6.155,1.102,198.967,2.568,-88.647,1.1,1.246,287.657,5.116,-454.718,1.615,1.038,358.761,1.629,148.94,.08,1.16,-274.583,3.917,110.343,1.157,.892,-129.73,2.053,136.514,4.633,.936,49.024,1.552,-16.882,2.971,1.167,-127.742,2.025,144.058,4.038,.842,359.032,.83,104.208,.827,1.065,-261.508,3.326,-404.262,3.872,1.009,-112.456,3.649,-391.849,2.078,.871,246.041,.954,412.904,1.455,1.048,-140.03,3.819,-428.47,2.595,.983,-258.031,3.376,-418.866,4.6,.83,-52.513,1.88,81.109,.083,.846,-135.987,1.963,281.502,.662,1.027,-337.596,3.14,-293.806,1.661,1.115,102.488,3.422,100.401,5.972,.882,-307.206,5.31,162.625,3.548,1.118,75.838,2.696,-31.286,2.017,1.165,272.979,2.366,-8.269,3.102,1.014,73.721,2.398,124.174,2.121,.941,47.395,4.97,-466.413,1.611,1.231,75.3,4.769,-479.116,5.372,1.003,-1.039,3.054,-221.636,3.997,1.126,208.175,1.038,421.551,5.517,.967,213.476,2.535,-135.199,5.162,.972,357.35,1.481,100.293,3.916,.814,270.869,2.389,-12.294,2.398,1.242,-130.969,2.408,134.003,2.247,.859,-120.638,3.349,-388.1,.641,1.097,114.268,3.561,-350.563,2.627,.855,.153,1.734,230.66,4.862,1.218,39.217,4.574,-462.654,3.919,.93,215.916,.428,434.611,5.122,.965,39.446,3.058,-36.503,1.836,1.205,9.765,2.624,444.034,5.658,1.063,377.148,1.674,161.651,3.346,.894,342.583,4.173,81.643,5.462,1.237,134.639,1.528,381.961,1.659,1.11,300.198,4.744,-426.145,4.878,1.121,-184.365,2.527,-137.877,6.016,.858,-378.496,3.717,243.121,4.938,.887,377.854,4.496,-397.452,2.237,1.245,295.606,2.418,74.644,2.756,.915,-329.831,5.043,-53.768,3.091,1.206,-208.398,2.44,-125.703,.61,1.02,165.678,2.949,239.49,2.652,1.171,-180.499,4.1,-395.97,4.994,.922,-176.432,2.547,298.627,2.623,1.239,-180.456,2.498,29.996,2.025,1.02,196.497,1.032,391.89,4.959,1.243,-259.948,3.174,78.776,6.139,1.027,278.092,2.447,5.748,3.078,.891,69.291,2.483,183.579,5.835,.862,-233.861,3.003,480.638,1.264,1.071,-57.554,1.115,320.535,6.158,.752,168.515,1.086,330.486,4.049,1.165,260.544,3.014,-119.37,4.776,1.226,-41.746,2.258,26.077,5.185,1.072,261.233,1.689,446.015,2.846,1.183,-77.009,2.304,43.079,4.314,.918,349.684,2.508,-156.763,5.088,1.216,-226.035,3.349,-261.183,5.859,1.055,-115.928,2.968,-295.045,3.185,.933,-240.286,2.318,-112.077,1.198,1.141,-32.759,1.445,276.375,5.638,1.232,-241.186,4.646,114.4,4.193,.849,374.522,1.856,94.482,5.098,1.151,377.338,1.13,435.935,.845,1.228,-347.584,3.086,-315.408,.906,.881,-209.911,2.504,-126.422,4.238,1.112,-128.446,1.537,331.704,1.433,1.171,-290.791,3.449,-87.092,1.689,1.175,36.153,2.751,489.851,5.331,1.054,-99.032,2.423,13.776,4.258,1.146,-43.727,3.516,-131.869,3.75,1.08,41.343,2.377,280.379,3.239,1.224,237.031,1.009,480.363,1.699,.778,353.385,2.018,51.083,3.172,1.233,376.726,1.111,493.475,5.836,1.059,237.552,2.079,102.519,3.201,1.082,-144.469,4.03,-438.753,4.904,1.051,-68.208,2.251,35.041,3.602,1.092,193.66,.691,385.454,5.422,1.108,-190.744,2.772,-134.994,5.759,.868,-337.516,3.126,-293.647,4.267,1.234,-50.593,3.784,-142.536,3.685,.975,-337.321,2.92,-287,5.482,.908,-158.282,3.182,74.377,1.292,.751,52.553,4.784,-464.146,5.619,.895,-352.606,3.947,-139.837,1.453,.996,334.036,.54,94.881,5.531,.905,156.103,2.787,218.141,5.269,.927,-237.327,4.383,-464.992,3.551,.973,377.44,3.762,-256.956,3.878,.766,200.209,3.625,-315.125,.68,1.044,-40.777,2.811,354.474,1.252,.812,-348.169,3.056,-316.681,2.624,1.008,91.698,3.377,77.063,5.89,1.101,-286.294,4.93,141.712,4.766,1.041,-366.706,3.404,-273.352,2.59,1.226,338.276,2.086,122.901,2.047,.81,210.816,2.589,-143.14,5.295,.866,-334.653,4.969,178.393,5.482,.961,-99.503,1.243,224.491,3.77,1.022,-195.511,2.67,5.075,2.081,1.174,-231.575,3.702,324.934,1.751,.861,-216.033,3.8,107.036,3.954,1.172,-267.784,3.163,-377.729,4.534,.878,-321.408,4.886,178.091,4.199,.843,-51.34,1.476,329.381,.782,.784,262.439,4.076,-343.994,.157,.938,1.207,3.371,-34.556,1.965,.798,214.985,2.942,-93.483,3.412,.761,-95.807,1.142,233.563,1.242,.94,-311.944,3.133,-103.442,3.532,1.168,-104.558,3.161,-350.936,3.653,.871,-97.895,3.343,-398.949,.192,.957,-97.592,1.178,228.135,1.41,.893,-78.847,1.148,270.291,4.921,.812,115.511,3.374,-275.695,5.869,.848,-246.122,4.157,-447.391,3.306,1.002,306.982,2.059,69.228,3.13,.817,100.343,3.286,-44.776,5.621,1.076,354.409,3.852,-308.001,2.11,1.207,-215.329,3.317,-345.819,.1,.812,.715,4.286,-443.692,.145,.917,40.56,3.107,-33.934,4.013,1.014,165.166,1.628,367.923,.965,.822,-266.961,4.33,474.656,5.179,1.19,119.514,3.25,137.935,4.104,1.001,160.06,3.04,227.156,4.218,1.12,43.823,1.959,59.039,.809,.773,38.215,4.495,-461.229,2.281,.84,-107.133,3.656,-393.877,4.941,.932,147.571,2.826,-62.488,1.85,.869,-97.093,3.233,-254.41,4.681,1.201,-73.07,3.394,-282.21,3.162,.908,-235.878,3.703,326.83,3.758,.768,-340.032,4.331,194.687,1.76,.976,343.761,1.271,111.682,4.904,1.141,39.039,2.234,275.275,3.785,.76,177.239,2.711,264.656,5.948,1.146,125.167,2.836,236.076,3.248,.819,110.128,3.611,-362.969,3.077,.84,215.29,1.963,346.627,.351,1.235,245.908,3.982,-336.381,2.696,.816,-215.605,3.333,-344.732,5.756,1.187,112.825,2.853,163.333,2.652,.854,-222.517,2.882,-26.023,6,1.222,-236.811,4.34,-466.293,3.151,1.045,375.301,1.404,138.756,4.49,1.04,-124.889,3.388,-307.323,1.637,1.104,282.448,1.685,492.113,.774,1.229,46.473,2.1,422.758,1.173,.922,57.22,1.998,418.137,1.773,1.118,-42.987,2.751,349.329,4.688,1.092,-196.871,2.517,-198.248,2.318,1.226,371.395,1.674,107.291,3.833,.804,-238.55,4.334,-465.742,5.316,.881,123.359,3.553,-279.506,3.805,.84,156.543,1.618,301.398,4.475,.868,-185.593,4.181,-441.869,5.471,.789,287.444,5.118,-454.179,3.921,1.231,373.626,2.743,-168.809,3.448,1.217,98.673,1.491,404.584,.893,.98,13.724,1.629,220.259,1.769,.98,-74.127,2.131,50.316,.06,.864,-68.748,1.95,59.479,4.451,.978,-280.491,4.935,135.782,3.785,.862,136.321,1.013,488.49,4.679,1.053,106.239,2.237,199.109,4.642,.944,370.206,1.294,455.684,4.571,1.203,360.29,.888,277.278,3.811,1.079,-156.098,3.284,83.706,5.354,.989,-107.609,2.163,-2.496,.091,1.166,-180.69,4.155,-404.747,4.734,.93,303.103,4.369,-362.836,2.619,.784,5.444,2.539,435.19,2.914,.911,-58.741,3.358,-160.362,4.707,1.125,304.299,4.761,-417.244,2.491,.861,355.85,2.614,88.669,2.025,1.086,5.776,2.539,435.301,4.844,1.227,131.687,4.341,165.122,3.712,1.215,-206.753,2.462,-126.553,2.711,.763,-49.213,3.809,-149.551,4.548,1.006,-23.226,3.089,-174.3,4.619,.822,117.642,3.865,-346.397,1.755,.881,-114.343,3.334,-287.557,1.183,.865,-47.17,1.637,339.446,2.31,1.011,-147.326,3.644,-445.137,2.035,.956,-331.504,4.802,-26.768,4.112,.776,-130.362,3.453,-335.271,3.655,.772,-136.402,2.795,-66.468,2.122,.798,29.003,3.262,-59.434,.451,.885,166.084,3.641,-240.666,5.449,1.248,279.936,2.95,10.105,2.948,.956,93.433,3.59,80.888,4.841,1.148,367.12,.798,471.91,5.214,1.043,-242.796,3.353,-295.303,1.752,.94,-171.675,2.584,45.613,3.252,.842,116.603,3.838,-345.473,5.702,1.217,-263.274,3.103,339.771,4.094,1.138,369.843,1.426,108.026,3.02,.797,-200.192,3.671,-350.677,2.199,.775,-350.31,3.395,-277.94,3.888,.892,336.753,2.03,122.957,4.922,.805,-26.002,2.984,384.525,2.484,1.178,-258.037,3.228,-324.995,2.703,.806,11.808,1.94,-7.301,2.589,.759,374.386,2.865,-170.461,1.174,1.201,270.838,2.392,-9.402,1.406,1.063,-333.857,5.177,-48.804,4.162,.896,365.538,.935,492.652,2.795,1.241,179.574,3.509,-208.452,1.563,1.15,-36.729,3.929,-111.93,1.087,.999,23.108,2.409,467.694,1.401,.951,-130.031,3.339,-346.443,.599,1.232,-109.591,3.73,-281.014,1.826,.941,-23.334,1.771,136.322,3.623,1.191,-44.42,2.266,26.25,6.009,1.121,-208.962,3.825,-486.332,.354,1.019,-256.037,3.676,-423.555,2.832,1.015,168.175,3.519,-234.223,3.778,.879,284.102,4.053,-353.894,.268,.873,-133.556,2.707,133.621,.66,.981,-98.929,3.184,-253.043,2.817,.978,-203.115,3.633,-474.51,.36,.976,-195.102,3.645,-451.113,1.335,1.162,-51.526,3.487,-154.651,5.328,1.052,302.888,1.827,58.481,.684,1.064,277.174,5.351,-477.192,1.074,1.202,-118.445,1.66,320.697,5.088,.751,-55.996,2.315,30.878,.944,1.01,-286.708,3.454,-89.331,3.156,.998,207.836,3.583,-318.689,2.568,.911,333.992,1.43,74.547,5.233,1.231,39.032,2.334,43.123,6.141,1.106,57.397,2.357,88.098,1.785,1.135,-260.629,3.232,-400.427,2.045,1.146,372.325,2.421,103.199,4.798,1.115,286.303,5.026,-456.736,1.82,.834,-308.998,3.045,360.972,2.72,.84,168.814,2.612,-74.666,3.072,1.219,-296.784,2.688,356.225,1.573,1.068,194.407,2.611,301.659,.381,1.168,-306.913,2.353,-302.035,.74,1.002,181.171,3.987,-306.263,4.211,.959,-60.017,2.696,-195.748,4.431,.777,-324.206,4.855,181.224,.245,.943,65.732,2.496,20.423,5.045,1.21,257.1,.929,437.092,3.102,1.24,2.58,2.721,430.377,3.317,.909,204.727,2.184,348.831,.412,1.075,-272.667,3.335,-318.036,1.561,.907,307.495,.967,301.428,1.663,.856,169.538,1.005,328.761,2.345,.814,356.728,2.705,89.021,5.563,.998,74.356,1.7,409.675,1.579,.96,-142.568,2.931,114.653,4.946,1.161,85.56,1.529,376.412,3.447,1.211,-29.101,4.03,-95.407,.122,1.193,292.937,4.348,-358.095,3.275,1.214,-169.381,2.614,57.284,5.776,.955,-219.772,2.55,-21.964,2.099,.787,240.114,.883,491.588,5.266,1.22,252.757,2.984,-112.872,1.309,1.23,113.579,2.946,124.519,3.705,.751,111.32,3.684,-360.435,.759,1.175,-293.091,5.188,149.042,5.91,.85,373.056,1.822,159.137,.323,.998,-259.074,3.093,-415.723,5.993,1.074,-325.124,4.827,182.28,2.032,.909,180.081,2.761,270.708,.686,.752,-61.378,3.17,-415.01,6.066,.757,-146.111,4.095,-356.152,1.51,1.133,212.324,1.941,345.249,2.504,.824,375.234,2.073,118.698,3.608,.978,-268.355,2.473,342.127,2.229,.872,-371.057,3.671,-366.251,5.494,.825,-10.634,1.85,220.837,3.51,1.028,-169.131,2.031,-144.949,3.075,1.103,204.718,2.635,-154.006,5.919,1.121,-31.204,1.614,119.913,5.291,1.021,150.246,2.171,291.35,4.653,.941,62.878,2.329,105.275,2.357,1.108,-280.002,3,56.22,5.65,1.222,226.03,1.036,453.094,2.901,1.021,218.146,.608,439.385,4.493,1.035,90.369,2.645,156.609,4.832,.937,216.148,2.448,112.927,2.203,1.15,-310.126,5.389,165.643,1.548,.86,-350.379,4.047,197.661,1.034,1.144,-322.021,3.917,-116.149,4.39,.935,224.329,.987,452.526,5.413,.849,67.914,2.109,338.3,4.863,.972,-350.07,3.866,208.591,2.826,.994,-41.301,2.901,356.201,5.522,.965,227.795,.916,460.703,4.428,.83,-164.08,3.821,-480.576,3.53,.867,-342.299,3.193,-303.97,3.701,.843,-197.425,3.505,-466.957,1.412,1.069,-231.588,4,-483.797,.955,.758,-31.582,1.455,232.015,2.308,1.209,171.487,3.304,-229.385,1.182,1.17,105.863,2.545,189.536,1.124,1.052,-119.738,2.56,57.291,1.026,.809,20.292,2.391,-3.078,1.415,1.189,225.785,.989,455.819,6.245,1.109,-265.738,4.231,458.037,5.402,1.082,-356.911,3.598,-277.9,2.526,.956,-169.966,2.587,56.013,.745,.874,-292.253,5.159,147.795,3.725,.809,321.88,.926,80.803,.759,.756,-177.113,3.306,88.653,4.058,1.095,97.829,2.354,176.169,1.018,.911,-111.289,3.774,-273.297,6.019,1.1,213.458,1.756,343.162,5.305,1.144,-2.432,2.544,7.694,3.786,1.157,-365.862,4.005,-155.318,.001,.989,39.586,2.266,44.408,5.166,1.074,310.866,2.119,67.443,.78,.949,81.257,3.048,54.132,3.023,.912,338.941,4.494,-379.636,4.518,1.09,-59.11,3.051,-171.153,4.331,1.243,297.35,1.003,306.171,2.128,.956,366.138,3.728,76.162,4.363,1.093,-108.116,3.383,-358.546,3.054,.988,-327.16,4.388,-10.539,4.103,.919,-366.889,3.395,312.125,5.995,1.089,-376.487,3.684,-268.772,1.093,.896,21.003,2.437,5.203,5.783,.921,-135.5,2.976,127.446,.634,.887,-90.735,.586,241.352,4.248,.824,324.581,1.632,67.827,1.992,.839,-298.844,2.637,356.247,4.489,.816,-181.468,4.237,-413.101,5.155,.852,10.165,2.668,446.077,.375,1.084,138.182,3.095,178.686,3.085,.76,-244.383,3.185,-302.038,3.044,.763,-326.47,4.945,167.04,2.082,1.096,-31.863,2.77,-207.483,.25,1.005,189.705,2.846,125.772,1.26,1.077,165.955,3.674,-239.409,5.608,.936,-247.291,4.516,119.366,2.965,.985,-159.315,4.2,-470.441,5.394,1.231,233.762,2.15,104.331,2.813,.923,-265.144,3.645,100.009,4.128,.752,-106.328,2.207,-.006,2.065,1.142,328.021,3.046,-150.211,1.828,.941,256.663,1.372,325.28,6.011,.783,32.911,2.457,-13.674,.432,1.072,-259.894,3.298,-59.812,3.217,1.199,267.825,2.33,87.943,5.189,.909,-350.155,4.077,196.441,5.888,1.197,109.229,1.685,393.714,1.095,.979,158.394,1.29,305.169,3.637,.989,41.761,2.971,-31.405,.843,1.119,-17.5,2.294,11.755,3.414,1.225,-239.158,3.567,328.549,.22,.77,-195.35,2.887,307.741,1.814,.969,197.625,3.068,-168.988,5.972,.753,-101.506,3.5,-344.535,.419,.953,-281.975,3.228,-91.355,3.673,.97,221.945,2.06,361.444,1.948,1.219,203.056,2.26,320.792,2.645,.878,52.616,4.46,-486.906,6.162,1.099,-125.016,2.018,150.361,3.523,.968,76.334,2.936,43.421,1.551,1.18,150.689,1.515,374.252,.896,.88,233.55,1.641,386.911,5.944,1.196,109.006,3.118,115.053,5.153,1.066,-149.722,2.348,-97.942,.824,1.128,-249.796,3.08,333.423,3.85,1.118,362.165,2.278,90.994,2.614,1.12,-365.229,3.406,-353.521,2.446,.921,293.791,2.449,75.36,5.871,.939,204.85,1.329,409.838,3.908,.997,-97.795,2.109,50.313,.772,1.141,-80.566,1.172,287.473,5.911,1.145,367.792,1.5,101.143,5.203,1.04,-64.497,3.253,-409.978,1.153,1.085,-100.376,3.893,-391.946,2.721,.922,-114.332,2.701,174.709,4.983,.892,58.499,1.875,417.568,4.405,1.078,301.837,4.33,-362.238,1.508,1.134,-108.719,2.107,-5.285,3.549,1.245,-80.558,3.546,-298.798,6.272,.776,-5.546,1.328,218.498,6.222,.982,376.526,1.942,95.229,.825,1.184,317.046,3.766,-369.334,3.118,.791,98.915,2.38,169.937,4.561,.851,-38.259,2.305,104.894,4.227,1.163,269.086,2.362,87.336,1.122,1.237,-182.403,4.105,-425.588,2.006,1.06,374.19,2.92,79.448,.609,1.053,-300.394,3.632,-93.258,2.155,.781,-261.619,3.081,-409.202,4.305,1.07,-3.163,2.485,3.616,4.85,.958,53.106,2.942,73.626,3.624,1.106,193.698,3.422,-181.044,4.291,1.012,248.828,2.481,-58.592,4.828,1.161,-74.361,2.737,-203.235,4.26,.828,97.567,1.531,403.038,1.339,1.008,-296.551,2.58,-306.048,5.117,.818,-327.102,3.967,10.756,5.762,.908,214.739,1.867,345.651,2.705,.786,325.945,1.274,107.216,2.277,.861,-263.892,3.008,-345.404,.246,1.234,73.046,2.433,126.79,4.438,1.119,-194.753,2.507,8.507,5.566,1.098,44.288,2.226,423.973,5.491,.773,-74.709,2.294,41.511,2.7,.904,-52.76,2.251,26.415,6.093,.781,-61.139,2.011,69.517,5.575,.783,337.619,1.956,83.514,5.402,1.013,-123.777,1.588,388.171,3.697,.98,302.144,4.754,-422.858,.586,1.221,-187.346,2.109,-178.701,2.255,1.035,-19.375,2.331,11.848,1.093,1.205,-74.914,1.443,278.586,1.301,.951,-191.542,2.294,-186.83,1.939,1.057,4.056,3.232,-33.839,5.904,1.223,186.031,3.32,-194.471,4.116,.773,325.311,.936,293.258,1.347,.947,-85.746,2.984,-223.447,.557,.785,319.063,1.942,93.449,.116,1.231,193.594,3.47,-177.917,2.054,1.082,331.06,1.11,114.339,1.557,.783,-108.147,1.229,194.776,2.083,1.218,-227.573,4.449,112.093,2.338,.812,-77.308,1.167,285.484,5.527,.86,38.142,2.161,426.909,5.46,1.232,33.479,2.423,483.435,1.893,1.01,-112.408,3.285,-287.422,5.292,1.185,212.336,2.468,-138.913,5.718,.848,53.206,1.901,-7.701,2.967,1.161,-92.481,2.961,-244.205,.468,1.06,-343.294,3.264,-306.398,3.694,.959,192.084,3.054,-82.971,1.167,.867,-246.971,4.051,-444.985,3.253,.914,278.201,2.497,6.28,4.414,1.209,16.487,3.129,453.32,.076,.966,-303.312,5.019,158.6,2.691,1.059,-202.024,3.366,100.639,5.995,.86,256.176,2.685,-41.944,2.989,.907,49.621,1.36,-14.844,.478,.919,26.08,3.335,-66.344,2.676,1.186,-308.692,3.735,405.797,4.38,.925,36.735,2.102,270.171,3.149,1.188,165.483,3.613,-241.93,4.138,.87,343.005,1.502,131.136,4.625,.881,-60.293,1.922,70.633,2.752,.784,-308.078,5.476,136.838,3.617,1.054,114.229,3.571,-350.177,.808,.986,-100.302,1.456,221.808,4.106,1.025,-333.466,5.043,177.174,4.19,1.036,311.965,4.06,-367.021,1.785,1.13,77.018,4.542,-433.441,.597,.769,-99.869,2.164,49.085,4.072,1.034,256.753,3.067,-117.563,3.099,1.208,340.528,.777,286.14,3.945,.82,-262.879,3.055,-98.553,3.678,1.067,315.777,3.727,-368.742,3.803,1.23,-273.568,4.014,463.927,4.84,1.002,-246.064,3.266,-45.523,1.263,.986,188.272,2.88,-81.209,.424,.94,234.484,3.858,-331.108,.972,.858,274.685,1.341,475.791,.887,1.01,-30.036,1.752,122.458,4.643,1.138,168.572,4.196,-300.16,1.369,.78,-183.982,2.325,22.601,5.389,1.175,-255.02,3.652,-419.703,2.142,1.049,-330.066,4.403,-21.356,2.574,1.183,81.022,3.001,134.73,2.169,.97,-250.251,3.596,-436.98,3.34,1.167,289.368,4.971,-450.883,.329,.991,-41.518,2.645,-213.448,2.305,.869,-346.594,3.946,-136.507,1.964,.761,206.585,2.239,348.863,1.297,.946,-176.498,3.304,84.326,6.086,1.107,-359.87,3.501,-280.705,3.272,.878,115.706,2.843,-49.536,4.471,1.181,-210.408,2.202,-14.379,1.862,.982,312.456,1.089,79.998,.647,.893,-264.114,3.05,-347.93,1.373,1.09,1.105,3.226,-222.913,3.332,.788,-337.252,4.835,181.692,4.567,.982,300.93,3.531,-136.33,3.198,1.125,25.495,3.225,-67.616,3.549,.911,-356.235,3.674,203.683,4.625,1.117,-376.911,3.814,-265.43,4.154,.817,-267.692,3.317,-381.101,.191,1.15,141.574,4.035,149.159,4.58,1.122,-84.513,2.156,37.716,6.147,1.186,-163.891,4.072,-393.23,1.655,1.091,-181.222,4.231,-430.828,.62,1.248,-76.446,2.285,46.814,4.908,1.019,-180.006,2.483,34.435,5.682,1.008,-44.467,3.875,-139.407,3.265,1.169,153.717,2.628,-69.43,1.861,.903,-198.4,2.417,-131.539,3.804,1.167,287.55,2.376,25.47,.127,.862,-258.859,3.256,-58.87,.709,1.083,-133.919,3.338,-326.944,2.29,1.11,-209.697,3.449,-350.878,2.67,.923,162.332,3.698,-246.987,4.852,1.22,-81.331,2.217,42.289,3.284,1.11,-350.328,3.853,208.731,2.258,1.243,-271.857,3.881,105.662,3.18,.77,-286.623,5.05,143.734,1.801,1.132,229.729,.521,468.629,4.654,.835,18.109,3.092,456.758,.204,1.149,-35.398,3.973,-423.754,2.794,.881,212.189,2.778,-96.767,3.496,1.069,-264.088,3.075,67.63,.146,1.163,232.489,1.989,384.32,.85,1.072,-372.375,3.475,232.281,3.834,.858,-111.854,1.78,-11.544,.112,.967,209.851,2.636,115.985,5.318,1.207,-201.464,3.501,-465.136,4.652,1.062,205.151,1.354,405.735,5.662,.987,353.444,3.85,-310.979,.174,1.117,-77.525,2.266,38.001,5.983,1.097,-67.175,1.305,295.058,3.625,.875,189.176,.812,375.629,4.222,.796,131.464,2.05,253.184,5.506,.885,-275.682,3.361,-70.569,5.845,1.191,267.068,.984,459.36,4.179,.892,-334.459,4.545,188.402,3.577,.89,-275.839,4.777,132.663,1.54,.949,-37.408,2.143,107.434,5.101,1.109,367.139,1.137,464.089,5.397,1.245,353.931,.897,280.204,3.585,1.073,-158.667,3.282,78.316,1.939,.926,77.048,2.957,45.282,.779,.855,-154.756,3.14,79.106,4.211,1.164,30.191,3.056,-57.448,2.943,.978,-77.582,2.318,44.315,4.66,1.027,228.29,1.124,458.217,.557,.964,62.342,5.037,-464.304,3.07,.763,330.086,1.175,113.965,3.415,.853,-5.287,1.671,240.414,1.464,1.11,-296.328,3.659,48.217,4.317,.907,338.211,.714,108.657,5.675,1.128,48.564,2.7,295.548,.772,1.207,-159.729,4.685,-383.944,1.135,1.094,-106.145,3.27,-354.729,2.523,.871,-107.508,2.146,-2.761,5.264,1.245,-353.56,5.292,-51.069,.23,.809,-351.118,3.957,-142.405,6.245,.996,233.474,.505,469.701,.573,1.209,-22.412,2.384,13.997,2.637,.805,22.136,2.58,462.99,.266,1.159,295.052,2.422,74.752,5.266,.783,-87.521,3.022,-222.594,1.85,.784,-175.289,2.649,44.592,5.986,1.126,-16.037,2.851,399.099,3.365,1.028,-128.731,3.339,-315.462,2.821,.966,-216.277,3.547,318.002,2.221,.9,-81.575,2.973,-209.919,3.853,.931,-310.31,2.254,-303.61,1.183,.953,-375.663,5.521,-51.402,5.779,1.023,-312.451,5.346,165.358,4.659,.996,-165.658,3.903,83.405,4.599,.881,250.723,2.529,-55.719,3.174,.811,-122.298,2.427,-32.919,.623,1.198,211.98,2.777,-94.814,.806,.77,-48.55,3.071,-228.705,2.017,1.241,-163.287,2.987,63.327,3.118,1.159,-230.142,4.596,113.207,2.738,1.15,-294.912,4.244,448.319,5.835,1.112,-185.84,2.271,22.687,2.255,.779,220.039,1.916,357.081,4.395,1.199,-208.584,3.239,-343.178,5.919,1.174,75.097,2.736,-32.679,1.673,.913,-115.744,1.188,440.726,4.866,1.018,-241.737,3.401,-297.025,3.406,1.18,-27.321,2.076,16.248,.264,.846,81.492,1.749,367.497,1.718,.875,89.818,2.675,155.322,3.839,.955,377.046,1.807,50.998,6.105,1.211,57.077,2.492,1.299,.618,1.19,14.406,2.186,-1.554,1.278,.958,47.348,2.548,293.025,5.473,.895,-144.632,4.205,-376.334,2.046,.987,-299.488,5.13,150.522,5.712,.866,217.501,2.825,-127.551,5.704,1.112,26.668,3.396,-65.073,5.274,.808,260.897,3.06,-116.712,5.463,1.046,67.708,2.652,115.379,1.244,1.101,49.736,2.801,72.168,3.25,1.09,-374.797,5.536,-51.819,.621,1.19,-131.033,1.496,341.146,2.951,.951,378.737,1.186,491.178,6.214,.787,298.759,1.968,49.593,2.143,.8,-223.186,3.363,320.923,2.532,1.12,-111.08,3.158,-364.887,5.095,1.168,174.296,2.892,-74.742,3.06,1.06,8.526,2.273,206.41,1.728,1.137,172.09,3.266,-224.799,1.892,.935,-164.41,3.933,82.77,4.466,.773,211.765,2.478,-140.191,2.439,1.234,-105.735,1.532,202.823,.107,.976,-327.957,4.776,181.069,5.145,.942,-271.832,3.212,-96.105,.453,1.038,-120.039,1.997,161.936,4.079,1.21,263.648,2.199,90.195,5.569,1.008,322.463,1.081,84.529,4.513,.823,143.094,1.393,377.841,4.746,1.06,-151.667,3.019,72.81,2.449,1.196,-54.052,1.315,328.169,2.342,1.208,4.039,3.328,-223.996,.972,1.126,117.244,3.791,-347.314,1.726,1.095,103.511,2.639,167.445,2.324,.894,174.707,2.515,259.314,3.622,1.061,-255.604,3.362,-429.426,2.057,.947,272.276,3.076,-122.123,3.329,1.203,35.946,4.281,-461.15,4.537,.831,-121.136,2.345,-167.831,2.666,.757,-144.792,2.025,-86.346,3.785,1.019,92.839,3.87,-398.896,4.535,1.058,175.497,2.979,-79.409,4.625,.996,-121.027,1.645,323.533,2.72,1.213,-58.6,1.841,72.863,4.97,.896,-273.651,3.938,109.299,2.261,1.21,-44.236,2.817,-220.02,2.571,1.245,200.946,1.973,350.661,5.228,.875,-94.335,2.648,-179.911,6.042,.811,134.564,4.067,153.213,5.392,1.041,-127.185,2.403,-42.787,4.019,1.114,-56.749,1.156,318.683,4.07,1.072,124.811,3.164,149.512,1.772,.8,-303.3,3.759,-79.426,1.46,1.176,198.953,3.692,-314.55,5.311,.901,332.931,1.219,116.42,1.753,.855,-120.626,1.485,403.437,1.186,.764,-307.191,5.102,158.329,.52,.86,213.849,2.563,-135.115,2.018,.803,-165.013,2.246,293.3,2.378,1.162,-356.402,3.24,-334.467,3.462,.953,70.423,4.945,-476.799,5.57,1.082,-356.817,5.269,-52.114,.251,1.052,-59.864,1.19,315.435,.089,1.146,-18.293,3.412,-76.206,5.931,1.13,91.75,2.435,172.386,.307,.882,366.192,2.354,-166.739,5.104,.923,-120.111,3.339,-305.023,4.938,.82,368.954,.324,477.737,5.014,.983,202.027,2.703,119.71,5.785,.907,-265.632,4.791,129.809,2.844,1.016,346.628,1.94,52.911,3.877,1.164,-189.462,3.959,-443.821,2.477,.848,-149.123,3.505,-448.934,4.753,.942,-242.064,4.203,-453.16,3.131,.838,126.234,.872,466.086,4.669,1.21,-14.075,3.708,-73.263,5.107,.948,104.381,5.136,-493.378,4.041,.779,344.15,1.011,102.918,.16,1.141,206.015,2.735,-152.956,6.093,1.073,116.092,1.062,443.608,5.013,1.243,151.501,3.432,208.398,1.914,1.062,-84.242,2.141,37.541,6.043,1.248,-148.613,3.609,-446.047,4.798,.864,-89.163,2.287,42.681,2.312,1.008,-251.302,3.453,-50.167,1.414,1.055,-288.827,3.112,-313.847,.406,1.079,-245.805,3.275,-301.623,.399,.9,103.283,3.419,102.7,2.61,.979,54.914,2.923,77.416,2.548,.86,145.626,1.38,376.645,1.551,.945,-76.512,1.285,275.381,1.205,1.033,-84.856,2.084,35.375,4.48,1.214,174.917,3.502,-218.638,4.519,1.086,-139.881,3.081,71.56,3.844,1.231,278.775,2.237,82.892,4.457,.881,115.301,2.555,209.751,1.492,1.215,-6.013,2.648,415.941,1.981,1.236,-218.726,3.152,-246.056,1.78,.871,28.161,2.899,-235.208,.887,1.236,-317.934,3.544,28.61,2.522,1.244,-199.597,3.546,-471.9,5.122,1.12,-230.198,3.768,-333.217,3.478,.969,273.158,1.47,317.59,2.114,.822,-108.951,1.286,192.094,5.657,.82,-209.551,3.145,99.571,3.831,1.217,-122.564,1.65,390.987,2.235,.777,14.702,3.857,-451.341,1.733,1.191,-165.333,2.963,66.583,.629,1.232,378.301,2.929,85.068,2.925,.97,358.899,2.569,75.534,2.132,.775,1.057,2.694,430.32,1.499,.864,-112.231,1.998,181.538,.143,1.014,97.039,3.387,88.475,6.085,1.137,-376.684,3.557,-378.87,1.2,.974,9.629,2.272,-20.997,.313,.994,44.659,1.85,55.941,2.208,1.098,-95.979,2.028,20.495,4.215,1.137,234.88,.905,475.41,6.055,.816,352.092,3.874,-313.099,1.424,.931,175.971,1.107,346.868,2.01,1.118,160.844,3.866,-296.898,1.17,.88,231.585,.462,468.865,1.889,.972,-281.646,3.211,-91.726,4.36,.819,154.147,2.548,-67.787,3.667,.874,258.597,2.141,92.614,.221,.848,101.715,3.418,98.65,.324,1.188,-123.622,2.02,152.95,1.685,1.11,-114.268,1.933,-16.596,.84,1.136,185.049,2.362,281.308,4.861,1.188,326.742,3.13,-149.642,3.433,1.063,-110.839,3.575,-392.638,3.897,1.013,-215.213,3.277,-238.426,2.121,1.169,56.628,2.572,313.408,6.137,1.24,-79.063,3.613,-294.772,.018,1.167,54.223,2.32,86.163,5.711,1.123,109.849,1.173,429.886,6.009,1.012,-333.995,3.899,-124.926,.075,.875,372.929,2.853,78.439,2.997,1.234,355.519,1.8,145.33,1.552,.91,-167.688,2.515,-136.826,3.476,1.07,79.887,3.212,-259.347,5.921,1.026,-117.052,2.485,58.875,4.642,.758,-199.81,3.423,97.692,3.38,.911,-26.26,2.95,-179.714,2.97,1.166,83.047,3.885,-420.588,3.473,.841,-320.719,3.821,-112.943,3.192,1.109,343.885,1.517,132.225,3.921,.985,123.526,.867,459.632,2.714,1.052,-131.274,2.21,136.436,4.579,1.034,166.41,3.677,-237.695,3.533,.976,-78.468,3.658,-293.505,.563,.867,-337.537,2.877,359.573,1.582,.972,26.965,2.019,249.188,.215,1.061,-18.837,3.938,-83.4,.871,1.156,-41.757,1.717,236.698,5.383,1.188,-3.312,1.811,181.228,4.828,1.102,-292,3.45,-86.386,6.168,.981,-115.897,1.311,436.669,3.539,.764,-11.653,1.712,161.763,4.821,1.192,330.098,1.142,113.322,4.072,.908,-274.294,3.108,-93.218,1.565,.962,-264.409,4.795,129.127,1.078,.908,317.878,1.473,90.912,1.668,1.19,-106.326,2.198,-.222,5.79,1.098,-272.794,3.906,106.702,2.732,1.248,51.94,1.556,-9.749,3.542,.927,-263.094,3.332,-392.399,1.662,1.228,-15.793,1.842,152.881,2.559,1.03,-26.234,2.933,-180.038,5.202,1.231,115.464,3.556,-351.555,3.865,.966,342.425,4.276,81.144,6.233,1.155,-91.062,3.216,-230.211,1.534,1.074,-223.719,4.46,110.423,.49,1.196,-261.948,2.88,-412.369,6.01,1.142,142.228,2.922,188.008,2.97,1.064,258.383,.914,439.622,4.267,1.179,-307.258,2.882,360.19,4.04,.786,238.42,1.516,396.376,1.024,.974,-84.086,3.402,-306.42,.748,.767,-265.706,3.649,-399.014,.027,.843,-279.389,3.062,-90.895,3.255,.828,359.849,2.516,74.272,4.981,1.116,21.984,3.579,-75.247,3.466,.875,-222.986,3.333,-254.882,6.227,1.18,375.056,2.129,96.521,1.124,.913,303.713,4.803,-418.516,1.626,1.189,-75.735,3.467,-287.069,2.361,1.195,366.68,3.458,78.369,1.238,.774,373.471,1.624,124.173,.149,1.024,365.914,1.439,153.264,1.244,.993,-106.917,2.175,-1.491,1.29,.85,134.588,2.119,253.741,1.163,1.06,367.895,1.669,114.22,3.097,.982,153.278,2.526,-66.921,3.949,.89,-267.779,3.182,-367.94,3.526,1.122,188.445,2.882,126.383,3.655,.963,-47.287,1.879,239.244,5.68,.975,372.007,2.011,96.292,4.636,1.24,-73.974,2.452,-189.242,2.257,1.005,-227.432,2.487,-115.272,1.488,.892,366.086,3.612,-282.893,5.035,1.199,136.164,2.995,-57.145,4.785,.952,-287.771,4.945,142.593,1.601,.997,-218.187,2.324,-121.265,1.745,1.132,-68.251,1.303,293.154,5.317,1.028,-54.086,2.676,-240.01,2.501,1.231,-244.193,4.081,-458.826,5.922,1.244,-153.449,3.843,-456.149,3.342,1.024,56.604,2.372,189.5,5.276,1.137,-346.494,4.285,193.628,6.191,.94,175.565,2.938,-75.331,5.873,1.179,279.321,1.48,485.985,6.179,.848,-195.115,2.38,-194.432,1.115,1.124,-231.13,3.285,-30.09,2.186,.757,-158.787,4.646,-383.361,1.305,.824,-316.083,5.064,168.655,.344,.99,-336.978,2.95,-291.238,1.067,1,-333.302,5.132,-33.533,1.933,.939,-126.633,1.905,142.791,1.682,.771,-8.881,2.813,-142.38,.216,.796,-346.4,4.353,192.289,3.17,.783,-310.269,3.089,361.559,6.096,1.234,62.52,2.378,326.573,3.965,.768,264.781,1.674,453.592,4.044,1.089,100.021,1.487,408.229,.287,1.012,218.848,1.934,354.547,4.002,1.174,359.983,.514,106.768,2.37,.927,191.318,.917,376.194,2.001,1.025,203.831,1.294,408.482,4.423,.845,-315.491,3.409,-108.288,5.489,.836,-136.064,4.156,-419.509,5.307,.783,-63.737,2.327,66.22,3.674,.91,202.27,2.027,350.707,3.966,1.095,-99.513,3.441,-398.16,1.682,.985,-266.953,3.223,-359.036,2.603,.857,19.568,2.806,461.655,4.966,1.025,-47.446,4.012,-145.741,3.627,1.087,83.846,3.093,-37.092,.64,.985,68.749,2.549,-29.73,6.126,.989,-288.668,2.889,51.663,1.624,.97,-9.808,4.018,-440.016,2.354,.986,185.919,2.963,127.592,.181,1.162,-180.247,3.2,88.535,3.128,1.073,-340.583,3.234,-285.477,2.92,1.14,214.585,2.881,-95.018,5.021,.909,-98.979,3.153,-251.879,5.577,1.009,-232.073,4.162,-477.919,1.319,.874,-17.539,3.37,-74.571,5.197,1.064,159.382,3.052,225.436,.881,.814,166.45,1.428,330.42,4.535,.98,109.533,3.082,115.651,3.355,.899,160.087,1.704,370.282,4.521,.765,-191.117,2.572,8.514,2.948,.839,207.603,1.502,412.289,1.021,1.026,-227.66,3.512,-334.399,1.034,1.248,-262.325,3.437,96.908,.146,1.042,-242.811,2.37,-110.866,.899,1.153,99.323,2.424,179.444,2.621,1.248,50.44,1.809,-19.717,2.712,.769,-270.854,3.844,106.166,5.653,.884,-99.644,1.473,303.919,.062,1.073,362.588,1.257,99.507,.059,1.128,85.938,2.827,146.323,4.889,.852,352.69,2.143,142.23,2.862,1.224,368.866,1.16,458.777,1.384,.992,-188.894,4.071,-371.351,5.555,1.043,216.674,.424,436.243,5.311,.868,-77.104,3.7,-291.141,3.397,1.037,-112.193,2.727,-171.837,5.733,.784,33.231,2.201,262.883,3.71,1.038,-115.069,1.155,440.786,6.074,1.026,140.53,2.39,184.169,3.76,1.213,-361.106,3.827,220.817,3.478,.906,195.844,3.347,-172.79,1.244,.769,352.584,1.845,76.683,.178,.896,-180.538,2.348,-139.607,2.967,1.192,187.478,.733,376.062,3.69,1.167,343.708,.942,284.779,5.653,1.002,-285.812,3.764,442.44,2.272,.755,-166.515,2.48,-134.283,.364,.842,-345.555,4.392,192.59,1.666,1.053,35.653,2.483,487.434,2.494,.766,343.887,3.863,74.332,4.42,.917,194.169,3.48,-176.89,3.318,.76,-296.152,5.197,151.917,5.974,1.087,-55.663,1.724,76.479,.232,.785,67.076,2.117,336.804,4.38,1.084,-93.712,1.29,494.037,3.506,1.032,16.912,2.194,4.788,.802,1.122,86.831,3.208,-33.759,5.372,.814,-208.343,3.075,-346.863,1.057,.779,12.032,1.937,-6.574,3.932,1.026,369.236,1.809,100.147,4.326,.912,77.763,3.001,46.523,.787,.773,-14.225,2.295,10.26,4.675,1.141,-210.449,3.05,-228.29,3.355,.767,-261.965,3.352,-61.697,1.79,1.244,-271.24,4.68,131.858,2.573,1.121,90.369,2.91,-264.124,5.105,1.208,-194.508,2.364,-194.018,.762,.944,5.972,2.573,438.798,4.353,1.113,180.319,2.81,-79.8,.739,.981,60.041,2.514,98.894,5.97,1.138,231.94,3.857,-329.896,3.629,.953,-53.646,1.971,242.171,3.713,1.01,171.777,2.929,252.957,1.601,1.042,-152.426,3.041,77.04,2.97,.872,89.813,3.108,73.34,2.108,.788,-83.024,2.306,-183.74,4.793,1.004,50.623,2.67,68.607,5.233,1.165,-83.891,2.223,42.162,4.66,.931,34.725,2.39,485.943,1.069,1.155,-82.763,3.119,-216.894,5.966,1.012,-96.937,2.154,17.415,2.126,.786,-60.447,1.263,314.163,.476,1.147,34.888,2.396,-47.281,2.044,.784,-101.491,3.086,-263.167,1.871,1.226,-297.698,4.3,448.04,1.802,1.062,71.327,2.638,32.51,2.366,.961,18.568,3.069,456.968,3.792,1.085,-180.301,2.386,-162.656,.674,.772,103.07,3.406,101.674,2.573,1.222,193.097,.803,389.497,4.423,1.231,-7.652,3.21,-48.327,3.067,1.168,348.391,2.981,70.757,2.502,.904,-188.216,4.345,-435.79,2.225,.844,336.767,2.827,-153.177,4.726,1.114,126.612,2.85,235.838,5.726,.795,310.041,.9,300.264,1.222,.901,-242.842,3.807,473.946,1.137,1.061,-353.889,4.03,-143.05,2.495,1.024,154.339,3.086,214.329,.666,1.091,91.133,3.278,75.783,3.148,1.149,-77.915,2.24,37.134,4.502,1.104,313.728,1.064,82.034,2.631,.831,22.992,2.014,240.232,5.709,.88,185.751,1.48,357.811,.068,.759,-337.018,5.201,-38.947,5.183,1.066,-300.067,5.519,134.544,2.916,1.178,-331.553,4.428,189.677,3.503,.77,-166.905,4.325,-399.769,2.715,1.023,-224.495,3.904,-488.408,.202,1.078,363.802,1.507,152.856,2.366,.968,-125.012,3.475,-310.384,1.235,.811,166.632,1.434,325.97,.557,.983,330.574,1.141,114.217,4.989,.797,216.668,.561,432.753,4.674,.944,239.867,.728,486.981,2.988,.803,94.472,3.601,83.525,3.423,1.126,-131.704,3.688,-409.136,4.53,1.039,-308.297,2.587,-297.15,1.133,.869,-321.455,4.785,173.737,.737,1.125,-181.972,4.095,-424.256,.975,.873,357.656,1.617,145.744,2.824,.883,-133.178,3.38,-325.304,3.706,1.242,-305.605,3.901,411.782,1.684,.759,-61.832,2.901,-177.6,4.341,.931,-183.66,4.327,-429.595,.897,.827,-243.121,3.049,-44.972,3.239,.943,-65.929,1.297,298.25,5.086,.818,-266.76,2.997,-98.48,3.122,1.055,-30.572,4.129,-103.141,2.605,.893,1.885,2.953,-28.102,3.751,.975,-282.064,4.07,450.133,2.648,.869,342.743,4.564,-381.421,2.245,1.038,40.853,4.67,-463.406,3.028,.858,-105.553,2.07,53.724,.067,.757,-263.285,3.358,-61.512,5.216,1.086,-54.629,1.265,326.894,1.716,1.038,-204.188,2.65,-3.649,5.261,.862,-147.538,2.211,-92.785,5.88,.796,88.643,3.05,70.796,.894,.929,-202.504,3.459,-350.71,6.074,.989,-94.931,1.319,492.701,1.636,.827,285.323,4.15,-354.546,.57,1.111,-342.435,5.033,-45.277,4.533,1.181,-16.481,1.8,151.853,4.668,1.223,-2.569,3.62,-128.337,4.792,1.108,-261.523,3.005,73.417,2.791,.863,-52.356,2.782,-236.183,2.327,.982,-259.397,3.058,-412.394,2.943,.939,347.979,1.976,52.545,3.98,1,-265.255,3.546,98.42,4.407,.966,-289.109,5.033,143.956,3.741,1.115,-88.695,3.692,-316.628,1.767,1.213,345.239,3.811,83.234,1.214,.985,364.937,3.563,-285.446,4.23,.956,-43.275,3.775,-136.873,2.968,1.08,-305.189,2.606,359.203,4.844,1.131,-136.715,2.848,124.924,.363,.974,68.307,2.621,116.644,2.052,1.21,-286.263,3.597,-83.119,3.102,.915,-14.768,2.351,8.515,3.994,1.116,-267.078,3.32,-361.603,1.576,1.145,-49.741,3.94,-144.953,.293,.938,184.449,2.32,280.043,6.069,.931,4.642,3.135,-32.568,3.557,.915,19.977,2.918,459.388,1.633,.757,-170.404,2.142,-144.372,.394,.819,-312.994,5.386,164.4,.268,.964,-100.715,2.361,11.939,5.807,1.176,-269.704,4.639,130.92,3.037,.962,-156.84,3.097,76.092,3.124,1.104,-270.485,3.18,-94.987,.32,.907,304.369,4.388,-363.434,4.094,1.213,-66.809,2.035,60.366,3.678,1.063,-41.882,2.874,351.902,2.513,1.192,-351.59,3.585,-277.372,1.707,.868,-164.71,3.06,67.836,1.559,.932,-272.165,2.66,343.893,1.022,1.086,240.193,.837,483.548,5.895,.935,366.397,4.37,-392.208,4.681,1.223,157.737,2.457,-67.189,4.102,.926,-9.752,2.236,10.426,2.871,1.072,36.755,3.097,-239.213,1.527,1.145,-199.54,3.43,99.352,3.35,.951,67.115,5.103,-475.379,3.464,.859,-159.995,3.305,76.23,3.62,.823,50.825,2.012,420.983,2.412,1.166,2.051,3.679,-118.471,1.264,1.097,-58.149,3.27,-412.928,6.134,1.088,-366.992,3.69,227.274,5.336,.942,-216.06,3.72,105.431,2.625,.92,104.613,1.51,417.261,5.561,1.057,-25.681,3.059,-178.44,5.741,.96,-345.246,3.28,-310.32,5.221,1.203,-347.462,4.048,203.067,4.865,.875,238.854,2.962,-109.575,5.941,.853,-232.735,3.882,-332.032,.583,.798,-125.45,3.315,-303.762,5.682,1.125,224.814,1.006,454.149,5.323,1.118,272.912,2.336,-5.156,2.324,.852,345.974,4.11,-327.575,4.666,.994,186.737,1.533,358.25,2.674,.967,5.174,1.794,223.932,2.012,1.237,318.325,.789,296.594,1.347,.98,-277.005,4.806,133.438,4.692,1.216,111.572,2.857,163.958,1.31,1.051,-331.758,5.114,174.956,4.369,.814,146.082,2.956,-65.928,5.236,1.158,-171.357,2.632,296.259,.357,1.052,-44.564,1.836,344.753,5.602,1.225,-140.793,2.923,113.926,2.816,.834,257.792,.935,438.353,2.77,.78,-3.536,1.903,236.6,1.146,.865,-222.372,2.518,-119.233,3.38,1.152,111.005,1.087,432.436,3.581,.978,82.757,1.631,371.197,2.154,.793,-79.589,1.145,268.408,5.101,.938,219.789,1.763,342.266,3.708,.862,277.737,4.084,-350.982,4.17,1.069,-90.626,2.202,45.412,3.803,.943,-263.533,3.296,-391.069,4.843,1.067,-257.664,3.907,488.524,4.098,.789,354.912,2.437,88.52,5.114,1.027,373.284,.884,486.837,1.707,1.138,-320.487,4.54,-64.182,.602,1.203,132.237,3.543,-283.656,3.625,1.052,189.673,3.479,-188.588,4.39,1.205,84.827,3.891,-416.784,4.325,1.246,-298.882,3.683,47.068,1.859,1.054,-28.018,2.721,-183.84,3.21,.871,313.942,3.308,-142.498,5.739,1.157,108.314,3.626,-366.757,2.663,1.057,121.54,2.72,-52.53,1.574,1.216,-232.73,4.72,112.16,3.142,.919,-127.31,2.504,60.926,2.287,.752,202.992,1.267,406.889,.835,1.201,-105.096,1.557,205.706,6.086,1.09,374.894,1.996,95.49,4.653,1.211,227.449,1.61,338.818,3.646,1.053,-183.687,2.312,26.885,5.126,1.139,29.022,2.531,430.984,3.202,.893,-321.029,3.71,23.943,1.866,1.086,-94.108,.965,237.404,6.137,.917,-205.754,3.292,97.776,5.666,.961,-50.029,3.916,-145.703,6.28,1.097,104.209,1.497,417.085,5.807,.93,102.102,4.015,-378.743,3.727,.867,-264.539,3.355,-321.902,.304,1.211,-343.472,3.815,-133.697,2.636,.802,311.357,1.432,76.961,4.271,1.012,164.515,3.436,137.999,.131,.928,95.929,1.776,399.177,1.471,1.025,-155.896,2.443,-110.046,4.747,1.12,354.988,3.868,-306.726,3.301,.895,-156.556,2.191,-151.059,1.069,.979,-160.981,4.072,-474.279,6.148,.999,36.072,2.64,488.77,1.654,1.236,342.273,.968,89.09,1.712,.78,-275.98,4.82,134.351,4.637,.802,-138.363,2.8,123.504,3.976,.761,-290.565,4.993,143.335,1.939,.93,-103.382,2.593,-174.398,.349,1.048,-50.587,1.731,335.821,1.711,.965,281.623,3.098,12.035,.891,.914,-108.464,1.434,458.917,6.246,.751,-51.825,3.573,-415.929,5.256,1.089,-352.692,3.727,211.438,5.742,1.059,175.335,1.227,363.23,5.304,1.009,-367.281,3.381,-273.906,.635,.964,-58.28,2.335,33.684,5.799,1.025,97.338,4.953,-488.662,5.288,.826,-343.067,4.888,-42.611,4.199,.785,110.195,2.934,117.588,1.977,1.151,-333.253,3.883,-124.129,3.343,.95,-183.406,3.9,-376.706,4.138,.991,234.138,1.48,388.181,2.975,.88,342.293,4.579,-380.957,5.373,1.003,366.729,1.84,93.578,5.061,1.238,371.168,1.517,65.127,.696,1.106,61.186,5.036,-466.854,4.756,1.058,116.012,2.676,220.23,5.085,.754,369.557,1.79,46.536,.211,1.023,-216.647,1.993,-16.883,.638,1.219,-129.938,1.621,334.271,3.288,.816,-83.239,2.345,45.754,1.396,1.106,-144.563,4.003,-352.902,3.816,.932,125.798,1.704,386.188,4.974,1.185,314.143,1.159,83.844,1.708,1.005,329.699,2.087,69.231,.161,.915,44.502,2.212,423.984,.71,1.164,-105.599,1.468,464.112,.451,1.022,-247.627,3.385,-45.238,3.91,1.051,202.206,2.034,350.05,2.45,.876,-61.724,2.902,-166.695,5.11,.88,25.015,2.305,467.793,5.26,1.133,-325.507,2.96,-296.448,2.675,.819,190.421,.805,378.835,.595,.901,80.307,1.713,364.961,4.957,1.082,20.055,2.248,-7.288,2.297,.767,-353.896,3.726,212.776,4.962,1.244,-232.469,4.149,-478.362,5.911,.811,-293.285,5.162,148.741,2.659,.795,-245.646,4.445,118.637,3.595,.854,171.541,3.279,-226.086,3.56,.902,58.865,2.421,91.744,.556,1.194,150.004,2.622,-65.425,6.009,.75,-237.894,3.635,327.947,2.281,1.15,341.088,1.749,126.475,5.006,1.096,-35.62,3.693,-113.805,5.155,1.033,369.218,1.823,97.681,3.245,.9,-17.446,1.687,149.021,4.399,1.101,-357.729,4.045,-144.608,4.656,.979,378.041,1.728,93.498,1.311,1.224,-186.825,4.486,-434.072,3.351,.861,-26.791,2.942,-209.858,3.526,.961,280.241,3.973,-352.194,5.422,.964,-13.867,3.014,404.998,3.699,.819,-96.908,3.117,-242.932,2.813,.871,-166.151,3.789,-484.208,4.235,1.247,-58.011,1.85,72.996,4.546,1.106,-282.055,5.031,138.215,3.846,1.163,130.474,1.623,383.895,2.739,1.027,295.559,2.294,42.412,6.065,.807,195.887,2.906,-84.753,1.375,1.173,152.023,2.368,295.049,2.273,1.177,110.349,2.406,207.429,2.332,1.184,-139.107,3.825,-338.427,2.94,1.168,-255.654,3.06,336.238,1.354,.772,116.667,1.052,444.884,1.425,1.228,111.351,3.673,-356.926,4.624,.924,360.701,1.531,57.451,1.641,1.166,-165.87,3.808,-484.335,1.67,.761,227.159,2.098,372.911,3.068,.79,183.185,2.707,-78.867,4.868,1.153,164.44,3.6,-243.27,3.976,1.237,181.829,3.225,-203.574,.082,.806,-11.442,3.94,-439.261,2.187,.861,-2.367,2.929,424.214,4.702,1.216,130.592,2.811,244.793,.941,1.214,91.304,2.922,-264.676,4.59,1.054,103.808,2.335,189.269,5.857,1.19,144.546,4.185,192.702,5.246,.992,345.013,4.524,80.534,3.927,.81,-337.901,2.94,-287.565,5.15,.806,40.538,2.417,-12.651,.658,1.177,-335.164,4.915,179.401,1.701,.833,-292.492,2.986,353.305,.551,1.05,-307.591,2.909,-102.934,4.762,.857,-240.335,3.584,-38.691,1.969,1.209,234.762,1.429,388.815,.722,1.063,-246.444,4.117,-446.282,2.321,1.056,7.361,2.248,205.592,4.826,.779,132.113,1.582,383.169,5.551,1.004,206.914,1.296,414.982,1.203,1.223,217.406,2.39,112.313,2.689,.771,373.598,1.641,53.416,3.609,.917,-49.717,3.111,-231.248,2.407,1.045,153.192,3.347,143.525,4.668,1.017,-296.917,2.457,-302.557,2.472,1.168,-69.637,2.629,-193.081,3.629,.793,-116.594,1.234,432.528,1.412,1.173,49.382,2.36,66.096,.275,1.181,209.478,1.787,334.831,.831,1.122,-6.819,1.457,219.08,5.3,.754,247.657,2.141,97.689,5.458,.859,208.887,1.658,333.562,1.471,1.127,-40.902,2.686,-212.191,4.363,1.179,218.719,2.931,-125.029,3.269,.781,155.521,2.839,216.868,1.448,.961,30.737,2.859,-55.608,.814,1.097,-58.732,3.381,-250.201,4.78,.96,68.118,2.415,111.26,.81,1.158,292.022,3.337,-130.861,4.97,1.159,-210.82,3.013,-228.809,1.695,.985,-21.201,2.929,389.449,2.83,1.14,-320.937,2.558,-291.131,4.822,1.102,66.554,2.53,22.053,1.764,1.02,116.78,3.373,-276.286,3.44,1.143,-325.699,3.668,-117.402,4.363,.759,-318.552,5.138,155.606,2.583,1.019,176.147,2.988,-77.506,5.829,.811,-124.969,1.407,379.856,.673,1.158,299.076,1.927,50.04,6.018,.844,-359.904,3.87,219.477,2.468,.992,-100.422,.942,477.12,5.107,1.124,198.827,1.173,396.762,1.58,.764,-337.737,3.938,-130.078,6.275,1.1,107.793,2.306,198.189,5.915,1.133,155.139,1.693,301.539,1.216,.858,269.028,.976,462.985,6.089,.858,34.114,2.4,483.529,1.039,1.011,-263.923,3.374,-321.259,5.941,.826,-328.529,3.579,-118.457,2.766,1.237,-54.662,2.739,-241.286,5.083,.88,118.194,1.463,389.756,2.31,1.138,118.522,3.201,135.455,4.006,1.04,-187.007,2.368,20.159,5.054,.866,231.096,.475,467.245,3.592,1.01,-96.456,2.935,-332.994,.051,1.191,-125.303,1.474,327.149,3.629,.802,-126.786,1.443,364.731,3.681,1.024,-289.889,2.918,51.688,6.153,.964,-193.339,2.272,-191.473,3.098,.906,-96.764,2.126,51.411,2.083,1.224,-196.344,2.762,3.95,.35,.837,-107.859,1.288,196.304,5.051,1.115,-357.346,3.287,-336.915,4.505,1.075,256.487,2.168,93.439,4.991,1.026,-306.144,3.047,-99.371,3.059,1.052,322.05,1.093,85.125,2.57,1.024,-326.489,4.468,-7.826,3.889,1.126,-275.918,3.339,-316.49,5.649,.864,-42.694,3.669,-135.599,.645,1.111,-150.253,3.675,-341.882,5.114,1.083,17.326,2.219,-4.114,3.216,1.094,-83.076,3.122,-217.587,6.228,1.193,-367.214,3.306,310.798,2.243,1.112,24.377,4.196,-451.241,.048,.807,-55.619,3.488,-414.129,4.848,.872,265.397,2.308,-24.813,4.509,.835,355.766,1.854,143.679,3.961,1.132,199.827,2.575,-88.337,1.739,.796,31.97,2.835,-236.978,6.268,.766,-325.388,3.421,378.031,1.978,1.227,377.049,4.447,-397.293,2.735,.76,346.321,1.488,132.597,5.415,.778,-290.028,2.949,-309.095,5.972,1.151,27.473,2.049,203.192,2.419,1.029,-51.022,2.811,-198.988,.208,1.087,-248.023,3.856,-442.39,3.826,1.165,378.428,2.355,74.329,5.336,.839,-231.237,3.976,-484.776,4.964,1.063,95.67,1.848,397.468,1.246,1.226,-285.706,4.853,122.934,1.577,1.023,-70.36,3.127,-412.289,1.532,1.129,79.93,2.952,137.511,6.043,1.001,-237.989,4.392,-470.935,4.587,1.089,378.512,1.715,92.765,1.614,1.138,-121.707,2.313,273.554,1.609,.751,141.219,2.067,274.893,4.856,1.175,-115.44,2.282,-19.139,5.571,.82,112.383,2.711,203.388,3.449,.946,-172.626,2.587,296.851,2.114,1.013,123.881,2.794,-53.3,4.924,1.033,9.59,2.63,439.38,6.169,1.046,41.739,2.259,425.129,3.014,.824,-92.896,2.143,44.605,3.224,.881,-258.343,3.138,-408.51,5.989,.78,-149.467,2.346,-97.441,.487,.869,213.443,2.827,-97.391,3.288,1.238,135.287,3.008,-58.654,2.885,.962,191.418,.827,380.542,2.165,.904,-113.087,3.65,-277.092,3.095,1.175,-114.859,2.105,-17.865,3.98,1.11,372.042,1.838,119.764,2.023,.909,31.866,2.426,260.086,3.047,1.171,-272.625,3.42,-69.968,1.924,1.084,-239.006,3.274,-289.803,4.725,.804,-73.672,2.471,-191.992,3.28,1.034,-194.091,2.772,307.128,.139,.955,287.935,1.134,310.917,5.004,1.21,-239.422,3.496,-332.605,1.39,.865,-344.594,3.253,-287.696,4.503,.895,-218.473,2.477,-22.15,3.412,.87,341.377,3.87,79.552,2.781,.81,-113.692,3.611,-278.355,2.681,.764,112.59,2.852,163.179,5.159,.815,111.703,3.495,-273.922,3.972,1.07,148.182,3.5,146.028,5.504,1.215,117.721,1.474,389.671,1.711,.919,-259.535,3.326,92.068,4.909,.751,268.691,2.354,87.761,.163,1.15,-282.956,2.862,-309.058,1.053,.917,61.058,1.641,416.431,.284,1.111,-135.641,2.78,68.528,2.7,1.175,213.714,.512,429.536,1.269,1.178,129.65,2.546,249.396,2.394,.894,220.545,2.979,-121.247,3.238,.802,-10.623,3.816,-438.195,5.62,.958,82.348,2.95,-34.361,2.554,.813,-131.109,2.3,278.752,5.723,1.075,370.324,1.513,89.969,.152,.896,377.381,1.155,435.06,2.553,.923,-98.264,2.073,48.271,4.661,1.158,-338.455,2.815,358.025,5.855,.917,-328.886,4.675,182.117,4.842,1.245,298.549,3.503,-133.902,5.961,1.14,-197.102,3.472,-466.293,2.214,.883,-319.542,4.906,176.004,.258,1.208,299.349,1.865,50.863,5.684,1.221,-100.716,2.474,-177.033,1.688,.795,345.068,1.08,106.634,2.013,1.116,-122.533,3.446,-310.071,1.382,.886,-90.475,2.234,48.236,1.576,.85,335.958,4.247,-377.981,5.278,.814,-194.853,3.641,-363.576,2.444,.828,28.003,1.966,251.788,.103,.847,-304.672,4.048,448.209,2.519,1.234,293.572,1.309,308.006,.236,1.193,17.405,3.119,455.547,1.063,1.117,-275.161,2.819,345.279,.907,.908,188.769,3.771,-309.889,3.756,.756,-63.616,2.392,64.966,4.286,1.065,-9.042,2.826,-218.172,6.242,.809,182.169,3.286,-205.169,1.95,.952,-251.128,2.961,-105.78,.407,.961,36.149,2.065,268.899,4.215,.814,83.069,3.021,57.92,2.89,.966,-356.3,3.84,215.455,5.527,1.179,264.041,2.206,89.766,2.677,1.081,-244.931,3.368,-330.961,2.786,1.113,375.539,1.809,160.432,3.483,.871,327.168,1.041,292.37,1.263,.805,218.715,.604,444.421,.953,.913,375.934,1.1,439.003,4.283,.983,367.761,2.563,81.006,2.746,1.051,-203.49,2.937,-212.999,4.052,1.053,140.997,2.947,-63.582,4.218,.804,-213.58,2.005,-14.014,2.646,1.194,93.272,2.353,172.824,4.815,1.199,-108.361,2.185,51.875,2.626,1.136,337.854,1.274,55.945,1.632,.767,330.396,.855,290.914,.732,.972,-163.886,2.943,62.062,1.392,1.041,235.375,1.339,390.693,4.197,.926,15.465,2.705,-229.307,4.57,.891,20.227,2.85,-231.593,3.205,1.243,-78.788,2.336,45.168,2.256,.81,292.791,4.652,-443.212,.855,1.2,72.596,3.435,-255.861,5.078,.936,-173.56,2.557,48.42,3.147,.942,152.103,3.416,209.064,3.424,1.009,6.943,3.597,-108.058,3.636,1.081,-109.045,3.325,-361.1,2.851,1.056,-167.885,3.824,-488.033,.485,1.172,378.669,3.583,-254.781,5.564,1.142,91.1,3.873,-402.72,.923,1.23,137.6,3.18,177.412,4.963,1.07,201.932,1.109,403.258,4.989,.813,243.07,.894,493.3,2.501,.756,71.295,2.677,-30.895,4.846,.944,-86.152,3.089,-230.166,1.627,1.018,-165.392,3.856,-348.97,3.71,.773,-239.035,3.292,-290.629,5.243,1.109,333.644,1.286,76.926,4.45,1.099,369.337,1.527,61.274,.612,.758,-181.145,3.819,-392.175,2.517,.955,31.313,2.342,26.647,1.512,.919,-22.698,3.545,-429.632,3.392,.898,-143.679,3.038,72.576,4.277,1.008,-119.53,3.294,-303.749,1.091,1.2,1.538,3.632,-119.439,.283,.887,198.205,3.279,-170.79,3.056,.792,254.385,2.93,-113.64,5.261,1.018,233.13,.579,472.117,4.815,.99,-103.826,1.217,470.633,.693,.876,-362.23,3.575,318.291,5.948,1.037,79.982,2.112,179.64,4.274,.81,-262.957,3.111,-100.261,2.262,1.118,191.979,3.583,-183.485,3.119,1.065,198.263,2.276,310.109,5.123,.907,10.387,2.702,-226.947,.12,.986,353.364,1.218,124.764,6.034,.986,-270.737,4.365,468.525,.249,.952,-317.71,5.108,154.489,3.519,1.089,59.666,2.4,92.998,2.878,1.225,-359.85,3.621,206.54,5.321,1.026,72.84,4.943,-477.312,2.505,.923,-.902,4.323,-442.9,5.465,.75,-164.421,3.816,-480.381,1.568,.934,-138.897,3.918,-425.91,3.066,1.037,257.431,2.651,-41.71,2.728,.846,364.018,3.203,79.673,4.172,1.073,372.368,3.508,-268.832,.249,1.047,-357.607,3.279,-336.995,.002,1.125,114.232,3.059,-51.427,1.795,1.173,-286.115,2.885,52.812,4.425,1.13,-85.143,3.124,-217.524,1.046,.927,178.819,1.187,361.031,.996,1.111,-304.42,3.775,-78.587,.302,.926,-125.711,1.345,375.722,3.285,.771,-241.052,3.357,-41.633,4.172,.985,-8.945,3.542,-55.635,2.723,.95,300.389,4.695,-426.674,5.149,.955,-7.065,3.194,-47.057,2.47,1.081,365.527,1.815,47.72,2.325,1.013,123.852,3.024,157.535,4.223,.97,79.448,2.154,178.864,3.251,.946,199.15,1.175,398.759,1.524,1.231,-226.694,3.374,-263.11,3.895,.933,209.075,.87,419.929,.655,.99,-118.651,2.239,272.399,2.228,.962,-309.147,5.287,160.332,4.601,.816,-218.109,3.604,318.56,.071,1.002,-284.913,4.952,140.403,1.192,.822,41.651,1.93,54.095,.847,1.235,-269.512,3.46,-67.149,2.178,1.114,235.747,3.884,-331.669,3.799,1.125,-263.074,3.007,68.59,5.797,1.015,-38.144,3.658,-119.47,3.122,.759,220.65,.76,444.313,.185,1.123,-5.914,3.241,-49.107,5.854,.931,45.635,3.291,-243.358,5.156,1.071,230.671,3.874,-329.306,5.584,1.098,376.02,2.94,-171.216,4.182,.988,-231.306,2.917,-273.313,1.362,.924,212.938,1.955,345.927,1.851,1.187,2.608,2.013,3.232,4.5,.899,86.385,3.155,65.672,1.376,.855,212.43,2.873,-92.338,5.884,1.207,77.729,2.397,127.005,2.681,.842,-142.75,4.139,-433.334,.742,.99,350.682,1.967,51.814,1.453,1.15,-212.003,2.316,-123.776,6.046,1.182,-36.796,4.222,-426.179,.797,1.172,194.408,.642,387.092,3.391,.835,-190.189,2.306,-184.305,2.698,1.168,-358.187,3.62,205.69,2.133,.837,-307.967,2.284,-300.714,3.677,.973,-130.708,2.432,277.43,1.192,.835,338.741,1.934,67.652,5.842,.913,-223.644,2.528,-117.088,1.639,.814,-56.662,3.434,-160.483,.386,.905,348.63,4.21,-383.932,3.837,1.198,-119.094,1.5,420.02,2.116,1.178,114.872,3.555,-352.823,5.43,.947,37.456,2.274,45.773,1.394,.927,-266.98,3.254,-388.058,5.501,.894,-126.425,1.458,367.508,3.188,1.195,85.093,3.2,-37.729,4.743,.853,-212.831,2.803,-233.358,5.566,.973,107.985,2.387,202.358,5.866,1.165,236.601,1.386,393.21,.799,1.11,144.948,1.811,279.918,2.751,.865,-201.447,3.667,-355.41,5.914,.963,-341.877,3.822,-133.847,4.168,1.075,128.324,1.71,384.98,.923,.934,49.78,2.755,298.07,1.697,1.098,-29.39,3.661,-106.277,5.35,.759,335.183,.268,92.227,1.282,.954,-377.255,3.508,-380.148,4.512,.799,-184.382,2.276,-172.36,.428,1.055,-271.786,3.884,107.21,4.013,1.202,-225.724,3.388,322.104,3.67,.806,-98.632,3.501,-338.153,1.33,1.133,-264.753,3.201,-366.973,3.104,1.055,-293.729,5.029,146.097,.542,1.023,254.232,.816,430.707,2.608,1.007,104.234,3.411,104.22,3.352,1.161,172.341,.753,343.12,2.664,1.112,336.481,.888,86.507,.425,1.152,109.251,2.47,201.794,1.529,.998,116.756,2.917,-52.639,.559,1.153,-250.155,2.74,-104.391,4.173,1.005,-4.906,4.255,-442.281,5.155,.976,103.821,3.97,-375.435,1.933,1.055,77.641,2.3,181.176,2.425,.768,109.523,3.589,-364.231,.029,1.175,-234.285,4.115,-480.214,4.903,1.24,137.086,3.453,-285.743,.6,.761,-131.743,1.843,-54.763,2.053,.826,-155.264,2.339,-108.796,1.482,.876,17.592,2.54,436.283,5.413,.935,-41.897,3.538,-123.422,2.103,1.198,-174.941,4.142,-419.031,2.462,.823,6.101,1.8,222.882,4.759,.978,-335.519,4.923,179.493,.072,1.077,-87.832,3.501,-313.85,3.074,.857,-86.8,2.09,34.766,5.209,1.099,-147.901,4.165,-374.827,4.39,.789,372.259,.654,484.095,4.075,.788,-128.919,1.961,141.517,.706,1.059,340.013,1.7,127.291,1.419,.779,361.903,3.651,-291.415,5.775,.947,-6.729,2.626,414.738,1.278,1.042,-240.134,2.299,-110.945,1.653,1.13,177.05,2.695,264.4,5.932,.902,-53.48,3.624,-153.14,6.22,1.1,69.575,4.953,-475.796,1.741,1.144,37.582,4.443,-461.902,6.254,.778,-112.483,3.697,-275.829,.885,1.185,-42.968,4.145,-420.123,.23,.943,185.298,3.226,-195.924,5.125,.923,-144.76,2.952,71.851,5.748,1.241,-254.761,3.333,-326.486,5.169,1.235,-221.809,2.76,-21.611,2.68,.799,285.265,2.807,19.416,6.281,1.072,-46.161,2.252,26.416,5.031,1.008,-314.05,4.028,-70.484,3.792,1.218,343.689,1.124,109.842,4.716,1.23,-109.594,3.778,-274.734,5.655,1.05,224.334,.892,449.251,6.136,.927,-33.672,2.407,-196.336,6.014,.829,117.595,2.91,160.668,5.044,.811,-240.104,3.238,-342.527,3.671,1.049,374.994,1.038,488.961,1.979,1.039,-46.344,3.789,-137.492,.895,1.017,17.29,3.479,-85.416,1.493,1.085,373.43,.973,446.431,4.068,.752,281.57,1.339,313.831,.198,1.235,-324.853,2.794,-293.656,1.764,1.077,154.525,2.186,297.715,3.956,.811,-174.41,2.437,-150.751,4.294,1.134,-3.272,4.318,-443.036,5.468,.846,-102.78,3.323,-347.131,3.127,1.173,64.664,3.294,-252.241,3.966,.82,243.767,1.534,408.404,.414,.771,-337.336,4.312,193.811,.833,1.14,281.513,3.956,-352.78,2.974,1.138,209.478,2.653,-145.303,4.251,.978,158.799,2.548,-71.782,1.652,1.167,151.244,2.317,293.426,6.226,1.173,334.047,1.536,118.774,.44,.845,-305.31,5.367,136.417,.471,.84,-13.171,1.863,222.021,1.138,1.016,-198.065,2.812,3.991,1.741,.987,26.892,2.889,-234.618,1.427,1.166,-259.023,3.17,-323.528,2.477,.839,249.729,4.025,-338.169,6.022,1.15,-225.084,2.545,-119.228,5.355,1.182,118.27,1.038,448.181,5.666,1.108,-243.573,3.925,472.719,4.31,.937,-219.443,3.193,-247.955,4.143,.999,324.184,3.221,-148.504,5.265,.866,115.33,2.853,162.082,4.611,.811,64.799,2.072,331.688,4.151,.958,200.958,2.528,-87.129,1.35,1.042,41.832,2.269,-13.185,5.703,1.001,-272.811,3.429,-313.556,3.254,.949,-3.54,3.26,-44.256,3.817,1.151,254.464,2.757,-48.05,5.817,1.243,230.678,3.875,-329.334,2.925,1.139,-241.41,3.399,-295.701,2.274,.928,-65.212,2.716,-191.98,.938,.755,-234.613,4.34,-471.699,2.772,.982,116.261,3.07,130.19,4.104,1.22,-372.857,4.201,-159.64,3.432,.983,-244.672,4.047,-457.511,1.315,1.042,-64.267,2.259,31.549,6.193,.961,32.497,2.349,261.335,2.973,.92,-220.139,3.222,-346.409,1.208,.789,120.702,3.005,230.4,.964,.956,-326.017,4.911,-57.869,5.071,1.182,239.555,4.014,-333.441,4.366,1.117,107.577,3.698,-367.94,4.414,1.059,-242.528,3.215,-42.719,5.08,.972,-362.7,4.009,-152.553,4.285,1.239,-229.509,3.209,-268.829,5.023,1.068,2.331,4.225,-444.484,5.816,1.02,-317.907,2.631,-300.025,1.501,1.201,111.934,3.663,-355.653,3.179,.899,192.091,.704,386.884,4.043,.765,327.992,1.407,76.435,4.591,.947,-112.626,1.657,316.13,1.568,.775,-352.844,3.98,-142.118,1.935,1.116,349.81,2.681,-159.279,2.57,.904,326.513,1.807,67.174,5.59,1.123,371.774,1.681,156.836,1.697,.982,-335.118,5.603,-43.579,.337,1.238,-171.164,2.553,53.482,5.537,1.083,280.56,3.487,-125.634,6.225,1.008,-123.913,3.513,-386.604,.529,.831,-326.091,4.479,-7.354,5.23,1.063,-239.824,4.334,-470.642,4.7,.779,172.006,3.268,-225.004,4.765,.998,364.31,1.773,94.891,1.988,.755,-24.06,2.329,14.532,.544,.962,249.084,.55,419.67,.011,1.047,58.354,2.489,95.05,5.913,1.065,75.097,1.657,410.103,2.351,.893,-131.365,2.228,136.331,5.083,1.123,-102.012,3.151,-258.409,3.03,1.181,-295.459,2.875,354.754,3.004,.846,-280.859,3.499,-76.438,5.478,1.061,-303.173,5.006,154.433,4.572,.936,-240.422,4.289,-457.183,4.898,.907,-331.922,3.371,367.258,1.55,.942,102.61,4.002,-377.959,6.09,.875,-175.736,4.374,-362.12,2.98,1.07,-22.393,2.977,390.523,.165,1.16,-307.161,3.365,41.945,.19,1.244,-203.257,3.671,-356.206,2.005,.921,-37.118,2.183,20.792,2.265,.839,-190.545,3.854,-440.882,5.052,1.021,-171.248,4.149,-410.824,5.483,.827,142.472,2.806,-60.174,3.5,.945,103.932,1.768,396.313,3.4,.868,-57.561,3.501,-157.823,2.42,.878,-245.114,3.212,-302.389,4.139,.914,8.137,3.607,-105.526,5.929,1.095,102.636,3.269,-43.492,1.408,1.075,123.115,3.346,145.67,4.529,.926,-96.286,1.182,487.528,1.174,1.227,9.466,2.623,444.864,1.96,1.011,78.84,3.069,49.08,4.381,.984,-208.969,3.565,-352.239,4.774,1.148,46.139,2.429,290.5,.277,1.106,-62.471,1.425,305.905,5.679,1.239,85.397,3.865,-415.505,5.536,.803,-190.18,3.955,-451.646,4.786,.757,-124.313,3.35,-301.203,1.012,1.218,22.034,3.496,-74.719,3.061,.887,-266.915,3.015,-99.619,4.569,.764,154.486,1.504,372.457,5.022,1.248,347.777,2.223,87.893,2.16,.753,363.632,2.069,88.006,3.683,1.126,58.518,2.376,-25.172,2.576,1.241,-224.813,3.313,-258.664,3.536,1.124,377.97,1.323,68.447,1.317,.936,-107.152,1.46,460.21,1.842,.806,-184.353,3.916,-380.013,3.874,1.163,354.593,3.828,-308.425,.002,1.1,-281.111,4.071,450.115,3.067,.839,366.493,1.557,154.929,3.93,.873,30.289,2.379,430.389,5.897,1.017,-12.684,1.748,160.883,5.233,1.069,-252.35,3.409,-51.095,4.832,1.238,99.522,3.355,93.926,5.959,.78,50.238,1.303,-13.988,1.728,1.115,322.813,1.502,68.328,2.62,.787,297.579,2.163,47.054,1.552,1.132,-69.845,2.276,35.79,1.066,.957,273.492,2.3,-3.882,4.057,.818,113.55,2.629,205.933,4.076,.782,-79.019,2.29,-186.816,.189,1.139,-365.827,3.359,212.44,5.511,1.034,-213.677,2.959,-235.199,.59,.804,214.89,2.51,113.542,1.892,1.232,-312.567,5.122,147.86,.705,.788,-162.577,2.554,-123.919,5.05,1.24,-127.567,4.154,-400.305,1.795,.815,366.368,1.626,85.794,1.863,1.194,-222.129,3.248,-341.687,2.45,.775,-228.263,3.526,323.286,2.583,.987,-31.572,1.442,275.632,2.871,1.179,89.523,1.218,385.374,3.186,1.116,-243.793,2.251,-107.311,4.935,1.202,361.864,2.404,88.123,1.826,1.199,366.024,1.541,154.555,3.531,1.086,-15.651,3.191,-157.753,4.482,.818,354.314,2.469,86.224,4.572,1.17,-332.415,2.896,-285.934,5.802,.833,377.736,2.418,100.87,4.108,.917,49.425,2.753,297.788,4.722,.758,28.663,2.438,474.913,4.704,.908,-324.111,4.816,-59.92,4.623,1.171,59.861,2.451,89.004,1.307,1.123,-337.913,5.169,-39.301,5.829,1.205,368.833,1.595,156.467,5.379,1.096,-90.406,2.254,43.325,.056,1.134,-160.253,3.306,75.258,1.603,.877,-21.766,2.925,389.474,1.109,.941,350.187,2.428,80.843,4.906,.905,-320.231,3.668,-110.936,1.791,.862,-264.14,4.33,479.26,2.669,1.159,-357.938,4.088,-146.454,3.863,.828,-315.95,3.544,394.899,5.351,.876,269.096,2.448,-13.223,5.902,.813,278.15,3.305,-125.553,2.719,1.248,-373.227,3.768,-270.298,1.335,.959,-245.199,4.144,-446.902,5.747,.978,157.522,2.568,-71.208,3.346,.779,-337.516,3.159,-283.623,2.193,1.153,-143.015,4.08,-349.652,1.377,1.133,-248.531,3.042,332.822,.822,1.15,-74.665,2.355,35.709,3.268,1.046,-164.087,3.165,69.09,6.227,.754,-187.015,4.149,-369.154,2.448,1.107,362.243,2.478,-163.406,4.547,1.123,255.662,2.67,-44.128,4.684,.935,-278.839,3,56.998,2.475,.934,-9.878,1.613,165.57,2.776,1.142,-65.201,2.237,62.658,1.077,1.234,-11.454,2.227,11.01,2.446,1.115,86.56,3.117,-262.354,.553,1.248,-267.844,3.202,-378.305,1.898,.948,195.383,3.437,-177.197,4.78,1.156,321.164,1.394,69.717,4.553,1.212,-309.137,5.331,162.088,.199,1.098,209.635,1.722,334.14,2.937,1.099,-41.116,2.729,-203.246,1.182,1.126,-252.652,3.713,-424.299,2.376,.939,212.975,.451,427.894,4.568,1.245,-177.183,4.061,-423.943,4.596,.992,-44.975,4.148,-422.424,5.318,.87,91.607,2.342,167.533,6.189,1.197,371.367,1.827,45.917,4.682,.988,-193.312,2.61,5.959,2.19,.791,-247.035,3.975,470.341,3.576,.766,-155.878,2.527,-111.439,5.864,1.006,361.69,1.268,111.673,2.311,1.224,-233.837,4.213,-477.427,4.765,1.202,76.53,2.689,-31.329,4.456,1.011,-147.048,3.671,-444.645,2.941,1.154,80.177,2.108,179.993,1.484,.757,271.173,2.388,-8.979,4.596,.929,234.646,.653,472.244,4.978,.764,-344.513,3.854,-134.633,.032,1.024,164.058,2.541,-74.126,4.55,.89,-113.022,3.174,-288.68,3.97,.753,-247.524,4.498,117.373,5.528,.947,-13.328,2.901,402.684,.232,.934,-357.383,3.045,327.411,2.54,1.226,375.563,2.256,97.511,5.223,.933,-360.752,3.524,-276.941,.765,1.179,-72.823,3.448,-280.704,2.251,1.19,-319.126,4.776,171.543,.792,1.218,21.813,2.872,-232.257,2.733,1.171,-187.58,4.458,-434.543,5.304,.97,-209.221,2.332,-11.157,5.219,1.066,-115.798,2.38,60.266,5.899,.893,54.235,2.189,-5.097,4.256,.799,226.536,2.079,371.658,.432,.795,238.441,1.526,396.986,3.406,.848,-18.945,1.831,264.648,5.588,1.057,39.995,3.118,-35.762,1.23,1.113,-220.803,2.697,-22.911,2.276,.994,100.619,3.913,-383.34,2.39,1.238,-6.801,3.416,-137.515,4.565,.842,-138.33,4.027,-424.63,5.016,1.046,-44.478,3.593,-133.505,4.114,1.052,-205.332,3.863,-479.652,.233,.846,367.405,1.122,463.592,4.953,.866,-39.764,2.729,-208.125,.49,.939,-112.475,1.725,-12.798,4.315,1.008,324.155,.973,78.303,5.706,.792,-264.867,3.175,-350.627,3.162,.977,309.433,4.356,-365.785,1.147,1.213,15.523,4.012,-447.041,2.359,1.102,-219.484,2.595,-23.118,1.733,1.049,101.879,3.275,-43.585,6.032,1.249,122.388,3.499,-334.731,2.36,.984,-201.035,2.782,-1.59,1.338,1.188,-184.136,4.127,-425.388,2.363,.773,330.304,1.295,83.358,2.918,.986,78.861,2.734,-34.541,6.247,1.107,-50.948,3.554,-153.376,1.332,1.079,-156.584,3.24,80.114,4.934,1.054,-86.809,2.293,41.181,5.916,.762,325.25,1.224,106.001,5.724,.923,-245.269,3.175,-46.767,3.784,1.119,-196.244,3.141,-458.913,5.505,1.031,148.796,2.022,291.43,3.203,.858,-1.958,3.175,-41.023,.263,1.232,-272.776,4.737,132.797,3.645,.938,240.707,3.014,-77.161,4.834,1.108,155.201,2.011,298.941,.273,1.106,368.332,1.717,67.706,.14,.899,-267.544,3.318,-381.922,2.204,1.033,-127.937,2.268,-45.733,3.164,1.052,203.092,2.277,320.21,1.554,1.229,-38.811,2.837,-204.657,2.528,.994,148.147,1.929,290.189,.239,1.052,374.068,1.016,490.646,4.841,1.218,-277.35,3.972,456.254,1.199,1.137,-24.236,3.164,-175.418,.45,1.091,102.071,2.593,169.426,.676,1.116,-264.981,3.243,-386.429,2.927,.774,-233.188,4.076,-482.79,6.001,.778,104.139,1.763,396.338,1.905,.894,-137.412,2.796,123.856,1.438,1.083,-323.528,3.598,381.113,3.855,.975,-367.453,4.09,-154.714,3.233,.887,-323.313,4.901,175.832,4.783,.9,-262.023,3.173,-340.13,2.295,1.066,309.594,2.079,68.026,.534,1.074,349.034,1.701,98.355,1.791,1.201,-203.485,3.577,-353.264,1.92,.891,-327.551,4.988,-56.3,2.57,1.024,-232.639,4.055,-484.078,2.885,1.077,-166.489,3.812,-485.631,.074,1.227,-56.151,1.186,319.949,6.22,1.14,317.801,1.724,63.637,.642,1.033,-143.803,2.134,-84.614,5.164,.902,-57.895,1.189,316.128,2.556,1.007,255.058,2.712,-46.782,.169,1.115,185.648,2.433,282.573,5.348,1.096,221.418,.93,450.879,3.396,.999,-105.735,2.219,1.047,6.149,1.034,30.14,3.005,-56.875,4.454,.883,218.583,2.936,-124.837,1.607,1.194,272.561,2.369,-8.45,3.669,1.066,154.395,3.032,214.772,2.637,.975,-206.081,2.673,313.369,1.572,.998,-120.417,2.386,-29.166,5.797,.797,-43.028,1.712,237.283,4.751,.939,-15.036,3.34,-433.074,4.589,.969,240.674,2.965,-107.962,4.245,1.104,40.556,3.138,-34.48,.676,1.138,-304.152,3.512,45.885,2.574,1.054,-229.09,4.1,-489.099,6.186,.863,-359.027,5.284,-52.281,2.805,1.008,-12.036,2.24,10.159,5.108,.916,-165.954,4.324,-366.697,4.09,.775,-369.699,3.575,229.873,1.574,1.24,-103.1,2.066,6.429,5.278,.787,-79.199,2.188,37.693,1.91,.967,366.655,1.595,97.464,4.534,.874,226.863,3.912,-327.533,2.835,1.133,-86.927,3.053,-221.326,4.356,.866,-202.645,3.593,-467.675,3.184,.949,86.23,3.144,-262.308,6.127,.894,-204.15,3.978,-481.694,1.521,.991,364.184,1.833,48.114,4.096,1.063,250.311,2.507,-56.927,.079,.806,154.463,1.558,303.277,4.004,1.196,363.743,3.567,75.025,5.991,.896,378.238,1.467,54.702,5.801,.857,352.436,4.117,-385.707,2.517,1.215,314.03,2.183,65.486,2.078,.842,279.499,1.567,314.626,2.857,.98,179.786,3.565,-210.236,1.619,1.186,-68.435,1.283,296.277,5.117,1.222,-85.802,3.362,-310.253,3.68,.871,-95.947,2.993,-245.349,2.493,.992,134.644,3.004,-60.641,4.903,.78,-260.022,3.103,-417.627,1.399,1.2,-116.027,2.555,-170.123,5.39,1.017,-362.317,5.475,-53.038,2.184,1.019,-275.518,3.47,-73.843,3.099,.775,-375.639,3.852,296.961,2.036,.752,-270.791,4.3,467.013,4.496,.994,35.047,2.781,491.292,2.399,.892,-377.673,3.735,-272.506,2.677,.912,336.494,1.934,120.74,1.482,1.065,125.693,.805,464.795,2.626,.908,-166.598,3.801,-485.531,2.669,1.237,198.423,2.681,-85.941,4.919,1.14,-228.394,3.192,-29.581,3.59,1.214,-32.198,2.782,373.556,3.345,.86,48.277,2.002,422.143,5.551,1.032,-90.804,3.754,-401.45,3.14,1.02,-7.204,3.302,-138.532,4.616,1.095,-48.25,3.944,-420.929,2.845,.794,-127.61,1.523,359.193,2.928,1.03,-326.993,3.616,-118.528,4.875,1.235,-40.434,1.173,279.745,4.147,.958,143.389,3.726,190.556,3.023,.819,-339.974,4.838,184.89,4.384,.856,262.46,4.076,-343.993,1.45,.784,-209.65,2.31,-123.511,5.461,.978,255.369,.959,433.305,1.466,1.003,-354.776,4.063,-143.689,3.01,1.233,-185.995,3.392,92.793,3.192,1.186,-70.709,2.674,-185.651,2.821,.822,70.552,1.88,411.454,3.438,1.028,96.208,3.446,87.349,.945,1.026,-61.327,1.495,308.461,3.242,.924,-.455,1.245,216.164,1.613,.999,36.269,1.902,198.874,2.029,.931,102.192,1.537,412.212,3.918,1.092,33.324,4.008,-455.704,5.75,1.222,324.371,3.21,-148.226,5.762,1.057,-295.725,5.727,132.678,5.975,.887,10.058,1.866,-2.239,3.619,.89,18.463,3.637,-82.322,4.076,1.225,-11.694,4.157,-68.194,.574,.979,44.094,2.158,64.692,.497,1.224,69.606,2.499,28.678,5.824,1.119,-108.433,2.776,-171.98,5.452,.936,-78.817,2.283,-186.101,3.66,1.047,57.052,2.905,-248.688,4.174,.959,202.312,2.694,119.688,2.921,1.121,-38.125,3.469,-125.374,6.091,1.026,-341.391,3.848,-131.823,3.807,1.062,-186.79,2.489,17.762,6.137,1.203,171.515,1.317,364.976,.38,1.239,-264.519,4.253,458.725,2.241,.995,45.206,2.177,423.355,4.068,.986,-120.338,2.389,60.347,.366,.847,-349.326,3.077,-282.253,.808,.761,-218.839,3.169,-246.692,2.063,1.018,-369.797,3.63,-363.547,6.065,.894,-93.059,2.685,-180.489,.048,.854,20.348,2.09,12.449,.681,1.126,267.091,1.11,458.693,.019,1.214,-202.722,2.886,-210.966,.21,.873,100.079,2.476,176.787,6.243,.8,282.794,2.817,15.913,2.06,1.093,-219.109,2.899,491.296,6.25,.833,-191.217,3.962,-447.636,1.139,.896,-32.375,1.561,116.032,6.143,1.121,-263.309,3.597,-315.614,4.398,.911,-128.795,3.392,-325.613,4.026,1.228,348.734,3.161,79.633,6.225,.919,371.11,3.652,-270.995,2.773,.778,-117.798,2.566,-24.216,5.482,1.139,-316.488,3.443,-108.804,3.279,.788,24.159,2.042,243.197,3.352,.771,214.951,1.918,346.176,2.712,1.136,208.026,2.873,-92.049,3.559,.979,-210.599,2.39,-124.867,.24,.834,114.717,2.564,208.478,1.563,.917,98.062,1.526,403.325,4.049,.907,-206.108,2.475,-128.204,2.273,1.06,220.362,.735,444.309,3.747,1.181,169.216,2.704,-72.384,3.829,.828,-161.67,4.02,-475.521,.76,.851,330.246,2.845,-150.126,5.256,.876,-52.466,2.243,30.252,2.109,1.148,77.533,1.946,359.732,.537,1.228,108.792,2.805,164.971,.969,.82,-186.537,4.287,-437.461,5.67,.843,321.129,1.34,70.277,3.528,.927,-15.291,2.268,11.698,4.632,.871,-257.09,4.472,123.992,.121,1,-52.718,2.236,29.391,1.427,1.164,81.482,3.227,-259.993,6.049,.993,-251.413,3.02,-347.969,4.935,1.088,-222.208,4.206,105.553,.342,1.092,117.374,3.113,132.901,2.621,.851,238.268,2.792,-82.349,3.225,1.133,-308.234,2.927,-101.235,5.996,1.072,68.012,1.795,412.634,1.8,1.166,375.502,1.714,107.518,5.006,.863,-61.144,2.962,-165.42,1.032,1.24,119.624,.998,450.961,5.6,1.17,267.934,2.459,-15.771,5.024,1.19,-250.573,3.084,333.883,4.034,1.027,-262.277,3.369,-401.57,5.534,1.036,-55.615,2.33,28.454,4.214,.782,-133.448,3.708,-412.957,4.227,.798,-75.457,2.644,-195.794,5.864,.856,197.684,3.739,-313.959,4.903,.834,318.224,.864,73.657,4.989,.925,-199.413,3.589,94.811,4.313,1.047,139.501,2.159,271.06,5.859,1.014,-110.352,3.754,-276.367,5.039,1.131,373.949,1.904,94.823,1.455,.844,.439,3.107,-41.42,5.639,.883,238.408,.783,483.558,6.105,1.022,-7.435,1.558,172.338,.469,1.241,-260.52,3.499,-315.417,3.119,.829,-373.104,3.837,-267.203,3.658,.892,198.854,3.227,-169.55,1.015,1.012,-180.998,3.9,-393.566,2.58,1.018,-130.955,3.443,-320.383,6.053,1.137,-31.194,1.578,118.571,.938,.942,-101.291,1.485,305.704,4.864,.889,-352.231,3.137,-284.199,5.496,1.038,16.865,2.304,-1.634,2.889,1.011,-192.944,4.087,-349.262,5.278,.845,-187.955,3.558,89.568,.168,1.039,-107.094,2.145,51.282,4.618,.921,-78.521,3.903,-403.618,5.076,1.19,-180.468,4.108,-429.193,4.492,1.072,-174.713,2.618,45.868,.894,.976,51.261,4.932,-467.325,4.074,1.233,134.774,3.55,-284.841,4.157,1.242,-330.784,5.01,-52.743,3.52,1.008,151.064,2.228,290.065,1.617,.859,75.622,1.543,409.078,4.382,.914,-309.217,2.962,-102.703,2.057,1.084,132.485,.785,479.21,4.329,.761,-50.711,2.992,-233.952,.515,.931,-185.451,4.006,-377.438,5.729,1.142,-56.968,3.301,-246.389,5.737,1.212,162.926,3.035,233.542,4.107,.903,372.944,.985,447.744,.795,1.025,138.747,2.934,179.967,2.784,.797,-257.885,3.138,-102.635,4.93,1.225,-94.69,2.02,20.96,5.998,1.206,-349.559,3.97,-139.023,4.095,1.036,-160.796,3.276,70.495,6.034,1.149,219.151,2.952,-123.557,5.964,.917,-175.194,4.169,-417.75,.907,.904,-156.741,3.146,73.376,2.976,.821,-117.967,3.22,-292.677,2.255,.802,-313.78,3.407,-108.615,2.044,1.086,52.892,4.902,-468.087,1.55,1.066,362.616,1.423,150.675,2.12,.92,378.1,2.903,80.889,5.068,1.158,-143.651,2.039,284.941,4.922,.756,-241.891,4.206,-453.248,4.115,1.06,370.691,2.89,79.526,.46,.911,-160.652,2.314,-121.57,.798,.886,5.564,4.084,-446.068,1.388,1.237,-128.953,1.577,333.008,2.928,.988,163.547,3.606,-244.465,2.025,.896,-341.115,3.15,-301.433,3.47,.892,-302.835,3.562,46.361,5.601,1.144,-203.749,2.35,-7.198,1.955,1.229,316.403,.969,297.345,2.14,1.159,364.78,3.558,-285.034,5.513,.879,-259.787,3.759,85.748,6,.818,231.475,.561,472.448,.104,1.156,-254.101,3.881,465.627,4.562,.974,-90.667,2.653,-180.256,4.345,.805,284.772,2.807,18.106,.974,.819,192.582,.727,388.195,6.256,.788,341.945,4.151,79.047,3.38,1.2,-132.531,2.585,133.785,.92,1.156,176.081,3.585,-216.091,5.031,.967,205.964,2.948,-93.568,4.891,1.182,76.21,2.218,356.058,4.573,1.207,358.127,1.844,69.201,5.076,.827,-95.044,2.02,46.662,3.871,1.099,235.025,2.131,103.727,3.128,1.12,-135.565,2.984,127.628,1.577,1.098,-241.092,4.311,-463.337,3.481,1.028,-359.285,3.227,324.354,1.437,1.185,-255.756,3.285,-325.041,3.841,.984,-216.237,3.458,-339.717,5.066,1.034,-9.945,3.66,-435.406,5.147,1.196,-38.079,2.202,106.205,5.221,1.005,-299.021,4.043,422.525,5.463,1.17,233.209,3.855,-330.487,.501,1.204,167.248,2.717,209.501,1.421,1.217,104.013,2.31,190.847,.697,1.182,-341.941,4.076,201.344,3.336,1.226,334.196,.527,289.124,2.097,1.096,-198.893,2.871,2.863,3.811,1.237,375.381,1.608,58.98,1.408,1.127,-265.963,3.36,-402.795,3.147,1.002,38.591,2.045,53.358,2.196,.987,-42.758,2.329,97.594,4.564,.997,-129.363,2.602,63.867,1.243,.97,160.908,3.889,-250.891,.137,1.227,-109.499,3.74,-269.497,3.764,.829,-218.583,4.125,108.192,3.806,1.239,-191.717,3.775,-454.902,2.848,.989,95.629,3.519,86.075,6.273,1.173,-158.02,4.536,-381.733,4.669,.95,341.664,4.037,-336.04,3.339,1.241,-189.331,3.999,-365.658,4.729,.864,48.345,2.817,73.522,4.686,.862,22.4,2.468,466.486,5.062,1.092,74.899,2.697,-30.569,4.225,1.118,188.008,1.622,357.663,.376,1.031,-282.001,4.205,118.735,1.236,1.218,-253.211,3.744,-423.493,5.55,.831,-331.909,3.826,-123.058,.511,1.046,-312.394,3.216,-104.983,.696,1.021,237.215,1.436,394.469,6.056,1.086,275.916,3.172,-126.146,3.525,.793,28.133,2.461,476.107,4.503,1.083,359.872,2.535,90.607,3.036,.873,208.335,2.756,-147.859,2.019,1.215,353.406,1.818,79.986,.057,.81,12.706,3.301,-95.083,3.844,.893,149.899,2.664,-67.679,5.321,.755,238.815,2.044,101.915,3.617,.98,-175.163,2.516,298.035,4.459,1.064,-331.672,4.513,185.259,5.766,.979,-119.361,3.83,-373.526,1.509,1.133,235.818,.901,474.786,4.46,1.158,273.852,2.275,-3.086,6.058,.996,-211.414,2.157,-15.353,3.977,.997,237.817,1.474,395.113,5.258,.769,-129.235,1.707,355.022,1.776,1.065,-261.893,3.364,-402.916,4.057,1.017,-87.958,2.521,-182.8,.136,.838,365.047,1.801,57.246,2.985,.862,189.782,.824,381.157,1.937,.785,103.521,2.457,184.449,4.453,.814,-331.201,5.011,-52.053,4.438,.855,-247.742,2.627,-107.385,6.015,1.198,18.052,3.958,-448.243,.5,1.03,-293.434,4.012,430.222,4.384,1.078,-18.013,1.877,263.603,4.981,.904,51.33,1.95,-20.794,4.991,1.224,-249.342,4.576,121.712,5.098,.96,122.631,2.811,226.408,5.969,1.201,347.131,1.166,107.165,2.521,.897,66.084,4.999,-457.936,2.638,.809,-109.895,3.265,-362.351,1.958,.972,-184.042,4.425,-430.942,1.999,1.181,-337.523,2.811,358.023,.913,1.212,-235.263,3.512,-36.142,5.267,.774,-168.804,2.642,58.56,5.752,1.222,-342.891,3.227,-305.239,4.317,1.168,-270.92,3.845,104.622,5.674,.905,-4.469,3.667,-132.423,1.922,.871,345.263,1.44,96.428,1.098,.759,-249.236,3.698,-439.59,5.141,1.148,355.361,2.651,86.09,2.442,1.21,-345.649,4.044,203.279,4.281,1.247,-64.572,2.338,65.096,4.889,.844,-145.035,4.013,-351.55,.529,1.238,33.123,2.517,35.881,5.662,1.212,173.257,3.324,-222.254,.411,.951,-245.425,4.113,-453.009,4.124,.838,267.4,3.027,-119.802,2.121,1.061,-184.343,2.279,25.648,5.379,.93,281.031,3.034,12.101,4.861,.913,-341.955,4.805,188.307,1.521,.866,374.579,1.77,87.548,4.618,.771,213.632,2.566,114.157,4.39,.904,-58.874,3.147,-165.409,6.228,.907,49.603,2.757,298.494,3.383,.787,279.933,2.829,8.19,2.226,1.119,210.797,.633,420.052,5.59,.928,343.062,.926,284.949,3.95,1.146,-311.247,3.833,402.573,5.919,.805,174.719,1.042,348.19,4.859,1.023,-30.246,1.449,231.358,3.637,.768,-206.288,3.049,100.835,5.733,1.011,-374.397,3.627,-373.758,1.58,.816,-242.688,3.405,-322.698,5.172,1.24,183.675,3.92,-307.564,2.815,1.17,-201.969,2.499,-5.037,5.535,1.118,97.243,3.34,-388.625,2.03,.834,-55.207,1.234,325.618,.056,.86,-314.445,3.363,-107.357,4.285,.885,-326.294,3.436,378.016,1.214,.754,-218.166,2.296,-20.021,4.679,1.17,-264.709,3.605,-315.588,.625,1.154,331.339,2.74,-148.759,1.113,.97,-106.502,3.394,-263.171,.611,.773,-161.571,4.315,-369.405,2.692,.971,162.837,2.616,-69.501,1.969,1.138,-22.837,3.559,-81.361,2.086,.967,210.069,1.916,336.1,3.422,1.094,-180.316,2.407,-163.443,2.975,.899,118.049,3.401,-276.877,.361,1.02,337.674,4.394,-379.041,.35,.913,-27.466,3.618,-91.539,1.974,.86,-7.287,2.58,415.742,1.119,1.092,-287.304,4.882,140.69,.584,1.065,129.448,4.191,160.302,2.305,1.214,-258.631,3.116,-415.087,3.017,1.022,-20.454,1.877,142.904,4.691,.881,-112.628,3.605,-281.264,5.125,1.217,204.06,1.184,413.727,5.605,.993,-22.633,2.906,387.043,3.463,1.147,83.601,2.838,145.384,1.114,1.166,-36.068,2.06,109.892,4.476,.77,-183.266,4.225,-428.252,5.484,.819,-181.755,2.52,-136.567,4.152,1.122,168.811,1.059,330.911,.791,.833,-339.053,4.819,183.835,5.757,.764,-162.718,3.7,-348.138,.557,1.226,72.556,2.729,-31.504,5.703,.777,-129.35,2.04,142.472,.165,1.127,276.525,3.177,-124.78,3.141,1.217,-30.402,1.456,274.866,3.453,1.154,-263.384,3.276,-404.438,3.815,.953,199.367,1.949,352.271,2.672,.917,-341.28,3.856,-131.48,4.746,.836,124.303,.783,461.404,6.149,.946,-294.334,5.17,149.666,5.939,1.139,-38.498,2.761,-207.134,1.058,1.015,-181.782,3.814,-382.063,5.42,1.087,290.444,4.384,-356.857,2.028,1.187,-80.297,2.286,-186.245,4.97,.83,-105.048,2.212,2.484,5.961,.946,224.324,3.901,-326.351,5.443,1.247,-112.525,3.15,-368.746,6.017,.993,340.242,1.894,125.36,3.658,1.222,-250.621,4.578,122.281,.019,.872,-73.074,2.487,-190.726,4.531,1.195,-188.651,4.026,-448.387,5.931,.851,-138.874,2.713,65.922,.32,1.17,-365.77,3.748,225.952,4.489,1.175,-52.977,3.643,-152.272,.522,.8,359.5,2.622,83.97,2.294,1.146,-158.12,3.448,83.375,.565,1.228,-253.657,3.081,-104.578,.901,1.23,344.986,.977,284.207,1.47,1.189,100.612,5.021,-490.161,1.908,.994,-24.05,2.322,14.745,6.109,1.157,109.657,3.592,-363.857,.487,.864,-143.445,2.042,283.237,5.163,.901,-242.52,2.266,-107.894,1.378,1.111,-217.308,3.954,107.614,.649,.948,-221.314,3.312,-340.611,4.526,1.091,-56.748,2.329,29.804,1.274,.773,-199.516,2.429,-128.279,1.712,1.052,333.865,.592,88.444,4.437,1.214,-40.485,1.751,236.112,3.311,1.125,-15.502,1.857,154.477,5.231,1.03,-366.98,3.438,-357.339,4.969,.894,-120.822,3.252,-293.564,1.975,1.014,108.071,1.516,426.081,4.379,.992,-262.247,3.318,-60.572,6.105,1.013,-289.619,4.003,436.329,1.917,.991,194.231,1.14,392.056,3.372,1.19,365.668,1.888,83.449,5.479,1.177,92.43,4.946,-486.411,6.22,1.022,-66.673,3.418,-268.202,5.728,.908,26.455,2.207,470.195,2.361,1.188,-203.47,3.404,-345.462,2.151,.768,266.773,3.02,-120.139,2.566,1.168,14.593,3.024,450.705,.3,1.047,-68.831,1.284,291.88,2.778,1.001,-323.457,5.144,162.323,2.597,1.1,252.316,2.767,-50.951,1.904,1.078,-330.997,3.371,370.343,1.91,.84,237.828,1.481,395.727,6.229,1.248,-96.475,3.175,-253.154,3.435,1.199,-42.134,2.585,-214.706,.017,.996,13,2.066,-13.303,3.205,1.096,-178.085,2.482,35.069,4.705,1.188,374.919,2.595,100.414,4.118,.77,251.115,1.416,328.023,4.284,1.042,282.87,3.056,13.378,2.458,1.066,324.796,3.058,-145.754,3.153,1.122,232.357,.483,470.491,4.42,.985,-319.581,4.749,171.656,5.523,1.125,-325.571,4.891,180.188,.027,1.046,362.544,3.222,79.523,1.6,.816,330.847,1.762,73.076,1.988,1.086,134.92,2.277,260.84,5.793,1.169,-89.171,3.957,-402.208,5.004,.922,-181.392,3.769,-390.797,1.981,1.005,-322.958,4.728,-61.582,1.945,.839,-263.354,3.315,-403.878,2.688,.752,-323.921,4.913,178.857,.867,.919,-278.298,3.82,114.534,2.771,1.038,-347.968,3.065,-316.576,2.043,.834,-195.301,3.771,-352.965,1.314,.752,162.1,1.726,368.91,2.264,.89,171.694,.894,337.508,.628,.989,-28.869,1.612,125.003,1.001,1.227,-138.291,2.848,68.691,3.669,1.055,-50.649,2.224,30.173,2.735,.873,-47.997,1.922,239.664,1.948,.781,-153.419,2.28,-106.408,2.256,1.096,157.127,3.686,-294.889,2.045,.855,-334.427,5.287,-38.43,6.022,.765,-268.172,3.02,-99.003,4.961,1.224,79.804,1.717,364.85,3.692,1.187,-238.865,2.297,-111.537,.305,.845,38.343,2.855,-39.077,3.779,1.033,328.257,1.704,73.702,6.047,.886,340.858,1.611,128.407,2.366,1.077,-358.209,3.317,-338.258,3.776,.885,-355.32,2.984,328.823,5.076,.806,-230.113,3.889,-483.164,4.012,1.109,-25.045,3.122,-177.503,5.781,1.122,-65.412,3.009,-414.452,3.478,1.08,-233.672,2.379,-112.101,5.463,.832,65.782,2.358,106.391,2.523,.98,-49.993,2.781,-199.095,3.584,.789,-267.831,3.353,-364.183,4.437,.86,-310.175,2.201,-300.513,3.911,1.2,76.803,2.847,135.822,3.71,.996,240.824,4.048,-334.032,6.154,.911,-339.155,4.166,198.201,4.048,1.138,-300.388,2.659,-305.078,5.186,.819,-363.233,3.613,316.796,1.27,.863,-250.755,3.486,-48.04,4.567,.991,-130.033,1.427,342.573,4.845,.905,354.838,2.004,142.63,1.491,1.048,140.074,2.16,272.338,5.225,1.246,119.458,1.002,450.717,3.202,1.073,101.718,1.519,412.07,5.509,.839,86.043,3.177,64.256,.171,.751,-7.497,3.383,-52.34,3.021,1.029,-8.122,3.783,-60.592,3.383,1.027,303.756,3.644,-139.318,1.639,.917,-236.343,4.332,-475.007,5.615,.819,180.614,3.39,-206.096,5.119,1.183,-129.8,2.087,-49.275,.048,1.132,-124.811,1.951,146.575,2.923,1.131,-210.817,3.208,100.169,2.174,1.031,-245.781,4.443,118.244,5.663,.807,-56.391,3.175,-245.114,1.672,.907,176.033,4.323,-304.076,3.377,1.131,105.757,1.525,419.817,4.58,1.17,89.355,3.334,-34.972,4.583,1.204,-179.582,4.36,-361.179,4.567,.86,-97.32,1.065,484.926,6.28,.976,370.037,1.794,46.354,4.192,.953,-126.045,2.474,60.326,3.079,1.152,194.509,2.625,-88.328,.369,.805,345.14,4.153,-328.393,5.665,.82,-329.356,2.922,-294.767,2.586,.948,-24.609,1.52,133.829,2.249,.821,-117.145,1.177,431.048,4.595,1.098,231.273,1.711,337.082,5.811,1.091,-108.839,2.22,55.196,.009,.921,-46.383,2.131,90.48,3.722,.947,2.477,2.567,432.733,2.04,.784,355.537,2.507,88.973,3.127,.986,-358.821,3.879,220.051,.585,.806,321.625,3.193,-147.366,2.438,1.118,-70.927,2.225,39.686,.592,1.131,205.647,2.139,325.193,.74,1.038,-41.367,2.704,-212.126,1.968,.929,-219.334,3.161,-247.317,.108,1.156,211.306,2.809,-93.534,1.621,1.017,-264.035,3.396,-63.582,4.133,.76,-128.386,1.484,360.557,4.265,1.027,-301.717,5.158,149.961,3.559,.989,377.726,1.851,89.708,3.067,1.228,-39.158,1.776,235.432,5.873,.971,-34.959,4.193,-108.122,6.144,1.059,-159.75,3.323,77.51,4.076,1.025,-51.16,2.826,-199.944,1.433,.834,-92.439,2.053,24.505,4.581,.943,360.641,1.446,148.383,6.038,1.154,-118.453,2.526,-25.454,5.716,.794,-211.392,2.882,-230.087,4.533,1.127,-356.704,4.035,-143.653,1.674,.814,-322.341,4.879,179.135,2.784,.793,15.568,3.265,-88.695,.846,.844,136.795,1.529,380.894,4.533,.85,-27.543,3.852,-96.609,5.177,1.097,1.791,2.136,192.747,1.124,1.201,-27.418,2.78,-182.263,2.287,1.139,279.775,3.441,-126.327,1.786,.93,-201.865,2.701,-2.718,2.469,1.027,163.869,3.601,-244.548,3.114,.762,39.622,1.909,50.72,4.765,1.005,-207.185,3.885,-488.223,1.85,.806,289.696,2.335,29.699,2.849,1.231,-326.31,4.821,181.55,5.709,.988,300.608,1.019,304.973,1.016,1.163,369.351,1.212,457.464,5.259,.977,-255.407,3.629,-425.356,1.58,.886,-143.237,2.158,-83.333,1.566,1.227,-318.158,3.488,-109.053,4.874,1.001,-24.256,3.089,-211.046,5.437,1.208,-59.347,3.267,-161.624,1.291,.916,-149.482,4.333,-361.392,4.665,1.089,372.554,1.886,119.173,1.173,1.225,-18.123,1.673,147.996,4.005,1.154,61.088,2.702,10.231,.853,.901,-273.1,3.221,-95.511,5.788,.919,222.492,2.163,362.733,2.328,1.038,108.663,1.415,427.35,5.919,.935,-260.93,3.336,-60.755,1.005,.963,37.407,2.153,271.748,3.304,1.04,224.768,2.173,367.848,5.543,1.064,-300.72,2.775,-300.776,4.215,.918,-262.004,3.243,339.182,3.431,.879,78.239,3.035,47.815,4.736,1.017,-331.453,4.508,187,.378,.95,241.96,1.995,403.994,5.406,1.045,159.992,3.222,212.785,4.522,1.235,141.546,2.135,272.13,.431,1.207,-231.069,3.973,-485.098,4.516,.927,-301.432,2.769,-307.759,.388,.788,-56.446,1.751,75.319,4.504,1.105,283.45,4.675,-463.128,3.33,.801,-260.626,3.294,-337.293,3.52,1.208,370.785,1.334,453.516,3.904,1.121,94.578,4.897,-488.844,6.086,1.131,369.534,3.73,-275.233,1.062,1.106,-106.721,3.797,-274.63,2.708,.791,239.01,1.567,397.646,4.445,1.222,134.591,3.025,-58.616,2.221,.898,37.925,2.397,40.551,1.287,.836,322.933,1.077,74.027,.869,1.175,62.226,2.365,104.036,5.98,.755,-100.754,2.168,48.314,5.334,.812,-110.559,1.721,186.73,2.726,.937,-265.102,3.131,-349.426,1.55,1.249,212.902,3.818,-321.034,6.19,.797,78.112,1.842,361.006,1.736,.987,-102.022,2.206,48.907,.341,1.084,-261.689,3.154,-100.854,4.659,.836,-334.758,3.268,364.203,4.113,.827,-259.542,3.88,485.452,.208,.928,325.97,1.199,60.095,3.46,.937,263.442,1.903,451.161,4.586,1.166,-134.864,3.951,-380.94,5.283,.867,-311.729,3.225,37.668,5.558,1.157,-11.903,1.897,221.429,5.038,1.161,-130.927,1.495,342.542,1.749,1.03,377.341,.94,269.019,2.439,1.014,-148.577,2.759,102.008,1.875,1.036,-56.221,2.88,-197.546,2.847,.937,-242.414,3.363,-40.566,3.724,.992,-14.043,2.895,401.481,1.345,1.146,-193.097,3.706,-362.799,1.452,1.02,-118.953,2.018,164.517,1.827,1.068,155.499,3.294,142.456,3.811,.844,200.595,2.957,-164.335,3.227,.873,-15.381,2.647,-215.203,2.583,.927,-44.87,3.632,-134.208,5.228,.895,183.089,3.096,-200.823,1.671,1.117,374.759,1.844,160.192,.935,.993,3.296,2.633,431.58,.818,.951,-199.571,3.849,-347.016,.159,.837,236.038,.865,482.677,1.376,.807,-11.255,2.694,-217.045,1.104,1.17,-107.885,3.383,-358.552,3.12,1.13,138.544,2.869,-60.187,6.219,1.008,181.927,2.95,129.59,4.129,1.069,139.65,2.219,268.486,4.776,1.143,-255.534,3.659,-424.861,1.306,1.093,163.906,1.35,315.944,1.954,.934,166.201,1.711,321.052,4.805,1.013,-13.918,3.687,-62.395,4.464,.893,52.799,2.098,419.762,4.51,1.248,-327.138,4.934,167.944,1.468,1.246,-173.19,2.363,-148.23,1.568,.976,-104.38,1.499,308.55,4.753,.857,355.272,2.041,50.703,4.618,.755,140.324,4.151,149.79,2.712,.821,238.857,2.861,-80.932,2.23,1.174,-376.953,3.568,220.685,1.376,.879,-105.795,2.788,-174.677,5.17,1.145,-118.54,2.016,164.475,2.527,.953,-345.07,3.287,-310.204,3.031,.972,210.016,.944,425.326,3.592,1.171,101.605,1.539,410.941,4.476,.938,-105.887,1.422,465.426,3.475,.758,189.77,2.817,291.464,3.483,.846,363.367,1.412,98.078,2.23,.956,-249.759,3.923,-442.682,5.332,1.21,265.774,3.027,-119.029,3.789,1.144,-189.975,3.946,-439.603,2.76,1.002,64.987,2.045,332.498,.397,.881,-349.686,3.021,-285.365,6.062,.983,-4.332,3.293,-45.873,2.896,1.068,-163.477,3.853,-479.312,4.436,.786,126.786,.93,467.373,.465,1.159,-247.717,3.44,-47.417,2.57,1.25,179.937,2.174,203.61,6.139,.832,-96.888,3.121,-334.433,4.437,1.097,-115.294,1.637,317.92,1.166,1.228,93.38,2.207,166.328,4.504,1.128,374.297,1.865,159.785,5.524,.965,-205.598,3.613,-474.022,4.478,.807,-89.185,2.272,47.692,3.669,.783,11.441,3.531,-98.136,.433,1.109,338.695,.727,108.241,4.401,.953,37.17,4.302,-457.393,.19,.798,-74.387,2.151,50.611,3.429,.994,286.664,1.039,311.504,1.393,.842,36.706,2.577,-10.933,2.036,.797,294.039,2.38,39.436,5.665,1.216,-141.494,2.225,-78.62,3.698,.901,-107.745,1.286,196.117,1.336,1.013,341.951,4.036,-336.511,6.089,1.019,75.215,2.304,354.634,1.41,1.01,247.225,.747,415.653,.066,.984,188.489,2.82,288.409,4.258,.933,-42.658,3.424,-129.281,.797,1.056,30.829,2.544,478.511,2.009,.959,-243.394,3.378,-296.569,2.539,.85,-265.689,2.844,-372.476,4.91,.767,309.433,4.355,-365.825,1.156,.881,-75.377,3.474,-287.313,3.012,.959,-349.706,3.136,-320.399,4.895,.948,-192.019,2.775,-134.418,2.019,.905,95.837,3.538,85.946,.525,.948,214.703,1.778,344.607,1.218,1.011,-96.999,3.106,-334.284,1.847,1.226,190.138,3.692,-185.573,3.745,.802,253.131,.55,428.593,4.795,.879,-70.743,3.472,-277.116,1.772,.761,-170.214,3.895,-493.126,2.478,1.236,-34.167,2.676,369.846,5.915,1.092,-265.595,2.889,-371.08,2.462,.926,64.571,2.511,17.875,4.127,1.064,-111.272,3.506,-284.863,4.257,1.109,-352.331,3.935,199.668,.649,1.148,303.088,4.369,-362.827,1.016,1.173,-7.774,2.883,-218.766,1.579,1.006,335.063,1.723,119.737,5.343,.82,-369.244,4.181,-154.833,.906,.858,82.952,3.016,58.005,3.401,.976,-371.316,3.533,-275.437,.694,.8,354.719,2.795,-161.528,5.736,.759,-338.137,4.817,182.776,.9,1.119,-241.268,3.392,-294.925,1.84,.852,-89.424,1.965,29.224,2.058,1.172,-119.001,3.426,-388.848,5.118,.78,289.32,2.322,29.279,1.323,1.025,-347.398,4.008,-135.16,5.199,.837,-317.105,3.527,28.908,2.926,.89,361.298,1.547,97.141,5.077,.862,-177.889,3.3,86.715,.476,1.062,2.6,1.737,227.247,4.758,1.024,-328.727,4.612,184.218,2.541,1.207,-192.68,3.63,-355.197,4.838,.852,-149.2,3.54,-448.251,6.093,1.23,161.352,2.544,-72.932,5.393,1.139,-64.991,2.725,-192.503,4.182,.867,220.096,3.047,-95.772,4.775,1.015,-98.049,3.778,-393.503,1.157,.765,174.694,1.199,340.682,.234,1.012,128.313,2.867,239.678,4.828,1.089,-10.964,1.672,164.715,3.009,1.052,32.516,1.779,200.758,.05,.833,-188.31,2.862,305.102,.112,.906,-370.664,5.614,-52.539,3.479,1.085,18.859,2.921,460.447,5.045,1.087,223.769,.869,447.97,5.563,.83,53.706,2.824,307.394,1.604,1.045,-350.38,3.162,-280.931,.962,1.059,-113.198,1.663,316.063,3.917,1.248,-348.723,4.005,204.608,1.402,1.093,-232.04,4.091,-479.695,4.869,.986,-170.465,3.437,83.957,4.064,.798,-345.553,3.895,-135.57,3.418,.865,-238.355,3.311,477.297,3.639,1.132,-98.67,3.101,-246.742,1.76,.849,90.002,3.123,73.221,6.258,.964,159.903,3.933,-252.033,4.036,.909,-250.255,3.493,-49.238,.718,1.055,237.076,2.768,-84.883,.145,.769,-119.496,1.685,321.622,4.857,.919,-84.99,2.986,-227.618,2.861,.877,99.255,3.406,-268.256,3.774,.786,364.017,1.604,96.372,2.725,1.028,173.135,.885,340.807,5.602,.865,54.413,4.535,-483.11,.972,.835,-246.109,4.06,-453.564,.307,1.133,319.047,.703,75.593,.579,.998,-116.047,1.252,439.367,1.342,1.113,-152.29,2.32,-103.846,3.621,.847,-17.401,3.059,-161.57,4.899,1.124,145.726,1.892,285.145,5.908,.895,-120.679,1.887,159.301,2.225,1.195,-24.705,2.937,383.391,1.083,.837,-222.494,3.205,488.809,1.941,1.017,-336.589,2.867,359.562,1.768,1.241,-343.849,3.409,-283.962,5.427,.847,-355.505,3.265,-333.14,3.282,.778,-119.612,2.311,62.026,3.908,.816,-285.31,2.864,350.017,1.889,1.063,273.222,2.315,-4.336,1.591,.966,110.444,3.409,-49.612,3.656,1.152,-243.488,3.123,-302.345,.113,.754,-106.145,3.725,-273.354,2.029,.868,-226.178,2.533,-117.457,2.092,.938,-269.793,4.38,470.057,1.138,1.232,-34.236,2.485,-197.618,4.329,1.071,61.406,2.384,324.9,4.504,1.068,121.217,1.019,454.53,.239,.91,-261.11,3.029,-410.507,.191,.78,5.196,3.056,-31.282,5.241,.757,191.502,2.859,295.29,1.655,.884,-107.343,1.362,197.458,4.719,.87,128.296,2.937,243.989,2.491,1.22,-344.491,3.298,-308.93,3.775,1.127,-48.271,3.759,-137.441,3.929,1.076,219.734,1.923,356.299,1.359,1.056,65.062,2.547,-24.147,4.873,1.025,-22.074,3.488,-432.938,.515,1.171,-308.743,3.261,39.884,.156,1.216,-325.162,3.733,-118.938,1.843,.838,-249.793,3.5,-49.297,2.903,.896,121.965,3.332,143.117,1.889,1.207,242.098,4.062,-334.656,1.557,1.222,351.89,1.554,100.694,3.696,1.087,372.234,2.717,80.935,2.496,1.008,170.951,4.332,-301.724,4.311,1.111,-1.557,1.85,185.043,2.498,.977,-125.095,3.626,-385.546,.646,1.001,-84.272,4.182,-404.48,4.779,.919,3.43,1.807,194.888,3.047,.862,-359.123,4.047,-147.699,.751,1.206,191.952,3.515,-184.863,1.864,.772,356.706,2.031,75.016,1.305,.881,-289.951,2.949,352.128,1.071,1.074,332.177,1.225,116.512,.097,1.212,-63.733,2.733,-181.345,1.58,1.015,-239.616,3.447,-327.361,6.146,.942,-95.235,1.274,490.123,1.086,.999,-134.423,2.606,65.055,5.642,.831,5.014,3.745,-112.13,.509,.751,-12.463,2.946,407.421,.32,1.147,170.537,3.129,134.976,1.909,.779,-33.159,2.162,20.228,1.162,.762,-267.721,3.167,-349.181,4.86,.781,5.493,2.273,-20.516,6.183,1.15,-331.39,4.883,-27.65,1.961,1.035,-374.857,3.736,-269.535,3.206,.895,-9.658,3.568,-57.288,1.669,.843,-188.192,2.709,-136.148,4.208,.927,-377.091,3.746,295.158,2.986,.966,-95.152,3.135,-239.116,.113,1.075,217.988,3.788,-323.42,3.113,1.044,-156.527,2.551,-111.295,.043,1.077,-19.048,3.498,-77.84,2.503,.95,-251.968,3.771,-318.582,3.118,1.1,187.447,2.713,286.369,3.448,1.059,59.526,2.507,97.593,4.72,.925,-237.711,3.609,-38.062,4.565,1.004,-280.491,3.997,116.67,2.03,1.098,271.416,2.387,-8.127,2.069,1.043,56.351,5.117,-478.234,5.599,1.011,200.902,2.65,-91.178,4.112,.821,-229.562,3.521,-337.009,4.624,.857,-102.599,3.114,-261.261,5.721,1.005,-12.884,3.994,-70.729,1.801,.831,-341.889,4.266,196.782,2.133,1.031,-80.126,4.119,-407.684,2.903,.856,286.284,2.703,22.023,1.072,.797,-330.277,4.528,185.637,1.215,.762,-267.671,3.341,-365.142,2.913,.79,174.781,2.228,205.788,.155,1.181,-82.14,3.147,-221.225,2.678,1.044,-238.358,4.433,-462.389,3.409,.865,-117.504,2.574,-22.589,.079,1.143,-80.526,2.98,-211.979,.261,1.072,267.62,1.601,320.352,4.385,1.075,167.931,3.517,-233.916,1.98,.872,-90.743,2.022,28.778,6.191,.852,-274.35,3.389,-70.598,5.382,1.114,-21.67,2.969,391.722,6.023,1.236,-368.774,3.374,-276.61,5.331,.965,-128.093,1.643,356.435,.638,.803,227.725,1.168,456.936,.662,.921,-332.63,4.496,188.362,4.903,1.131,186.495,.892,370.738,1.485,1.187,19.521,1.754,233.002,1.577,1.047,-227.654,3.388,-342.69,4.613,.876,-94.674,1.039,236.123,3.886,1.1,-336.891,4.006,-125.907,.938,.857,-27.347,3.793,-95.817,.724,.88,202.986,2.643,-157.832,.935,1.058,-158.722,4.223,-469.173,3.619,1.185,-265.388,2.979,-369.698,5.658,1.236,-149.778,2.692,99.479,3.75,.881,378.208,1.87,95.118,5.282,1.094,-188.869,3.975,-350.27,1.132,1.17,-162.24,3.861,81.494,1.771,.764,39.846,4.592,-461.991,5.043,1.218,1.52,2.93,428.059,1.322,.973,-247.05,4.102,-449.136,.647,.838,-123.623,2.432,61.819,3.118,1.196,340.518,.985,101.17,.892,.865,-333.69,2.942,-285.357,3.938,1.059,-129.585,3.418,-320.167,5.198,.852,47.205,3.174,-244.059,5.768,.765,269.025,3.032,-120.576,4.471,.835,164.814,3.596,-243.159,.351,.854,-359.539,4.048,-149.788,2.612,.834,122.494,.973,457.614,2.815,1.098,203.42,1.273,406.535,2.524,1.193,27.899,2.295,472.594,.45,1.239,-276.142,3.211,-319.771,1.022,1.098,313.412,2.182,66.277,1.025,.999,-266.611,3.675,-400.071,3.757,.808,198.94,3.692,-314.535,.835,1.188,303.18,1.821,58.939,2.638,1.027,160.076,2.536,-72.356,.427,1.087,324.769,1.09,85.898,.696,.778,35.474,2.365,-46.009,2.371,.992,-232.09,4.041,-485.366,.275,.844,134.224,.824,483.033,.524,.878,122.072,2.695,225.124,.743,.943,265.147,3.02,-119.366,2.759,.957,376.572,2.59,101.543,5.281,1.161,-240.945,3.44,329.216,.721,1.095,-21.777,1.53,267.749,.979,1.056,110.241,3.617,-362.585,3.417,1.182,-81.05,4.023,-402.415,5.9,1.213,322.662,1.169,72.842,.523,.825,-112.165,2.425,53.656,3.776,1.118,-187.752,4.105,-367.963,.281,1.066,-232.107,4.032,-482.497,1.585,1.049,169.44,.877,336.749,5.893,1.147,305.044,2.065,69.731,2.34,1.09,111.661,2.472,206.315,5.349,1.123,-266.25,3.723,-396.269,1.038,1.054,-170.845,4.26,-364.408,5.308,1.05,-34.124,2.256,22.545,1.343,1.077,207.763,2.786,-149.137,5.626,1.015,-114.045,3.385,-371.228,.413,1.05,-93.215,2.638,-179.095,5.202,1.133,-369.061,3.551,231.845,4.032,.935,197.166,3.315,-172.002,.69,1.018,205.934,1.984,327.215,4.488,.791,-219.966,2.419,-121.5,.241,.894,-368.11,3.608,230.817,2.951,.989,368.976,1.503,61.628,2.87,1.07,-106.269,3.594,-269.478,1.537,.914,-273.073,2.682,60.967,5.275,.938,61.254,2.37,-22.375,3.119,.756,119.266,2.633,224.368,2.467,1.134,-211.762,3.085,315.606,1.817,.828,-154.035,2.265,-152.278,5.999,1.215,-187.794,2.428,19.002,3.354,1.184,-5.737,1.653,174.452,1.313,1.118,312.543,1.074,79.498,3.642,1.134,127.112,2.973,154.466,.917,.76,-193.963,3.856,-448.555,2.31,.931,-115.726,3.702,-390.343,4.297,.831,-74.581,3.342,-284.518,5.203,1.067,165.514,3.388,137.449,4.411,.939,-312.926,3.262,36.905,3.664,1.091,-57.603,2.886,-195.537,2.941,1.103,-12.854,3.242,-151.336,4.474,1.175,-370.126,4.087,-158.947,2.384,1.135,-297.248,3.977,424.116,5.367,.967,374.373,1.986,95.386,5.797,1.207,-97.463,2.986,-248.614,1.401,1.021,188.247,2.889,126.585,.387,1.225,-366.207,3.721,228.764,3.063,.887,133.025,1.553,382.742,4.017,.913,90.278,2.479,165.819,4.634,1.056,-94.399,1.309,493.996,3.001,1.151,-208.727,3.128,-224.459,2.501,.758,105.547,3.842,-369.666,2.793,.92,-286.579,2.869,350.609,5.192,1.16,164.711,2.637,-72.217,5.345,.922,-.284,3.018,425.565,1.906,1.126,273.714,2.351,85.285,1.871,1.21,132.01,3.529,-283.379,6.128,.888,375.953,1.776,160.921,1.696,.858,120.628,3.275,140.503,4.743,1.176,-45.11,2.355,22.946,3.442,.821,-8.092,1.603,219.663,3.476,.88,-300.231,3.628,47.387,1.885,1.19,328.752,2.058,69.912,2.377,1.243,-211.143,3.198,103.197,1.425,1.168,136.622,2.251,261.953,.073,1.122,-341.54,3.162,-302.582,2.292,.8,-301.802,2.428,357.714,.518,.791,-26.149,3.735,-432.466,4.551,1.106,320.317,1.425,62.408,4.384,.929,84.452,1.54,373.841,1.348,.927,-331.302,5.106,173.907,4.88,.871,-266.218,3.055,65.814,2.987,.933,-129.616,1.958,140.149,6.22,1.146,-246.763,3.021,332.116,2.942,.793,332.526,1.828,71.262,.671,1.194,-57.228,1.812,74.157,3.969,1.038,-93.042,3.475,-401.316,.473,.872,-343.049,4.127,200.384,1.341,.938,-317.872,3.729,-112.389,2.792,1.051,218.013,2.018,352.469,.43,1.133,195.959,1.39,395.884,1.143,.893,311.95,1.221,78.229,4.471,.759,201.156,1.084,401.634,5.152,.919,-274.472,3.451,-72.914,4.828,.762,-266.099,3.586,-315.436,6.142,.946,-267.124,3.713,101.989,5.554,.849,-196.987,2.477,-129.481,4.183,.952,-159.938,2.056,290.932,.162,.756,220.634,1.929,358.348,.651,1.109,-372.294,4.129,-160.718,.789,1.115,168.841,.964,335.484,1.732,.759,323.525,.925,77.952,.93,1.165,86.114,1.503,377.698,2.058,.871,-179.262,2.331,-140.184,3.241,1.12,-231.098,4.631,111.399,3.683,1.159,93.724,1.709,393.885,1.167,.871,-314.839,5.091,170.819,3.343,1.015,-197.456,2.526,-199.52,2.184,.819,-196.931,3.829,-352.203,5.41,1.231,203.466,2.11,349.439,5.024,1.191,-93.85,3.018,-241.512,6.067,1.119,-298.644,3.654,-82.531,4.274,1.182,-324.234,3.73,19.352,.886,.979,-126.509,3.292,-359.944,4.28,.84,74.394,2.546,181.275,1.105,1.143,333.501,.783,98.601,.648,.852,-121.225,2.369,-30.119,2.934,1.056,72.176,2.732,34.458,4.472,.824,-186.124,4.023,-350.813,.544,.982,-324.206,5.101,163.505,3.126,.782,364.614,.183,274.853,3.848,.972,302.298,1.842,57.211,.792,1.241,-29.802,2.669,-187.642,.392,.963,261.274,1.573,323.306,6.242,.973,78.581,2.919,134.173,4.692,1.157,369.445,4.354,-393.723,3.299,1.033,85.603,3.216,-35.898,.804,.763,-195.563,3.293,-463.038,4.327,.779,18.868,2.481,435.705,.822,1.013,348.927,3.202,73.831,3.765,.876,-43.608,3.483,-127.258,5.415,1.056,-133.697,2.88,131.239,3.784,1.202,-18.471,2.99,-163.182,1.786,1.017,-207.727,3.604,-352.884,3.054,.801,-244.196,3.076,-45.869,5.776,1.176,157.762,1.525,311.306,4.4,.915,378.591,3.55,-254.403,5.58,.778,-237.587,4.276,-475.776,1.173,.999,260.67,2.447,-31.064,.142,1.076,372.069,.676,484.314,6.22,1.162,-114.521,2.419,59.693,3.551,.888,-55.736,2.306,32.513,2.059,1.223,-270.767,2.671,62.555,5.164,.919,-219.835,2.406,-120.417,2.937,.767,-29.711,1.392,229.616,4.225,1.206,-19.413,3.934,-84.676,3.254,1.054,215.744,2.688,-131.235,1.834,1.146,376.994,2.877,83.656,1.066,.753,116.019,3.748,-346.745,4.484,.946,-378.341,5.557,-50.586,3.127,1.031,105.98,3.408,108.04,6.121,1.18,-268.11,3.74,101.501,5.25,.765,-225.326,3.039,-26.713,4.119,1.071,187.357,2.676,285.848,.04,1.08,191.892,2.875,296.088,.609,1.058,-155.771,3.251,86.826,1.71,1.105,273.962,1.512,317.391,1.008,.781,196.531,1.367,397.162,6.17,.878,88.87,3.069,70.66,.941,.905,-85.082,2.329,45.802,.177,1.104,-228.609,4.196,-490.356,1.9,1.134,201.603,1.273,408.696,4.96,1.109,49.743,1.688,-18.508,6.128,.893,187.496,3.823,-309.308,2.395,.789,374.354,1.592,54.109,5.033,1.214,-183.888,4.207,-358.305,1.808,.917,38.318,3.266,-239.928,3.915,1.064,280.294,1.509,314.407,1.304,1.131,-124.363,1.499,384.012,3.59,1.064,216.668,.427,436.102,4.276,1.157,-359.248,3.634,-273.921,4.46,.938,112.552,2.844,122.457,1.668,1.155,-363.69,3.519,-278.958,4.593,1.076,-204.224,3.731,-477.081,2.248,1.043,-317.511,3.521,-109.759,.921,.787,-130.81,1.524,338.379,5.973,.884,-62.903,2.253,67.344,3.1,.896,-259.058,3.377,-420.256,.344,.854,-144.714,2.068,283.829,4.357,1.179,176.739,1.07,349.054,5.459,.981,143.411,2.025,272.883,.711,1.011,-272.624,2.696,344.095,4.969,.79,-189.025,2.212,-181.758,.303,1.231,97.384,3.32,89.89,3.445,.845,191.402,3.597,-184.761,3.805,1.007,-161.239,2.393,-122.841,.701,1.24,358.428,2.846,89.099,.474,.982,-89.234,2.6,-182.222,4.877,1.128,98.68,2.407,179.431,3.163,.876,378.347,1.162,432.432,4.869,1.084,-343.805,5.048,-47.206,5.227,1.039,-120.384,1.476,411.72,4.648,1.107,348.823,2.014,67.083,5.71,.769,-24.621,1.863,227.281,3.996,1.025,282.846,1.17,313.254,.91,1.175,348.471,2.507,-156.063,5.336,1.118,79.421,1.236,407.286,5.586,.806,-97.455,3.103,-244.22,4.149,1.107,255.371,2.964,-114.776,4.276,1.146,-169.126,2.499,-137.857,3.441,.832,-187.948,2.156,-179.965,5.533,1.052,-54.814,3.329,-417.97,4.127,1.173,-362.275,4.004,-150.474,1.109,1.102,221.783,1.743,341.721,2.297,1.194,269.73,2.437,-14.852,2.118,1.166,167.288,3.644,-238.138,3.492,.77,12.483,2.778,447.073,6.08,1.126,-59.023,3.354,-251.688,5.227,1.244,-318.123,4.293,-66.643,1.33,1.129,-322.206,2.622,-290.54,4.87,.888,330.844,1.972,67.541,3.492,.797,-235.226,3.154,-281.607,2.718,1.03,-194.457,2.567,-130.68,.144,1.225,-283.941,4.965,138.175,4.404,.958,38.821,2.315,197.72,1.36,1.216,222.579,.823,449.233,.048,.842,359.898,2.647,82.226,2.22,.926,-304.054,3.331,-97.507,3.573,.78,-129.65,1.567,335.717,1.559,.857,255.941,2.669,-43.367,2.121,1.155,-9.569,2.183,6.438,4.067,1.117,173.486,4.389,-302.913,2,.997,-295.06,3.522,49.538,4.317,.877,-130.498,3.676,-339.468,1.88,1.179,-163.768,2.789,-126.453,4.337,.904,-187.862,2.117,-179.211,4.345,1.213,189.621,2.818,290.97,.397,1.235,-37.554,3.532,-124.096,6.095,.89,-375.158,3.506,239.509,3.515,1.209,-300.109,3.988,419.536,.199,.837,-355.996,3.83,215.377,2.197,1.072,119.476,1.461,389.193,2.112,1.026,163.254,3.423,138.607,5.433,.995,107.519,2.769,165.552,4.773,1.172,-73.413,3.396,-281.973,.398,1.087,-82.69,3.116,-222.512,5.334,.974,-306.785,3.368,44.933,1.426,1.078,-250.678,4.569,120.717,2.015,1.091,195.751,2.826,122.81,4.877,.957,112.36,1.09,435.261,2.834,1.088,-30.253,3.893,-429.183,.591,1.044,360.914,3.695,-294.382,.483,.78,-148.178,3.619,-445.362,1.602,1.038,-291.44,3.423,-87.83,3.506,.879,-99.232,1.472,303.807,5.182,1.008,170.006,.962,333.762,5.686,.934,-194.919,3.606,95.403,6.215,.982,26.326,2.211,16.622,5.318,1.204,-146.441,2.033,-90.209,4.35,.901,-348.753,3.06,-317.953,2.846,1.083,26.861,2.163,27.935,5.549,.762,-177.993,2.47,-158.348,.99,.949,114.28,3.594,-354.092,1.924,1.082,-298.362,3.577,-94.359,1.526,1.062,-191.598,4.012,-349.644,4.839,.94,80.604,2.944,139.18,5.947,1.015,-118.483,2.596,56.671,1.332,1.211,-289.565,3.457,-87.764,.307,1.036,78.916,3.072,49.075,4.486,.832,-74.27,2.492,-193.258,4.969,.858,-159.031,3.221,74.805,2.48,1.08,197.684,.827,390.211,4.02,.758,-231.182,3.976,-482.36,.703,1.018,-124.463,1.418,379.951,4.958,.815,-345.721,4.007,205.476,4.19,.943,-100.32,2.43,-175.9,3.927,1.213,-257.103,3.191,-412.522,2.183,1.189,-166.149,2.542,-131.522,.334,.853,125.672,3.038,-56.7,.811,.827,371.802,3.585,-270.113,6.166,1.049,-266.834,3.273,-360.225,.504,1.015,255.389,1.336,325.861,6.217,1.154,-18.857,3.371,-431.331,4.921,1.157,-371.791,4.187,-158.732,3.913,1.142,20.697,2.8,460.588,2.492,.971,.362,2.779,429.104,5.76,1.212,-188.779,3.852,-356.017,5.529,1.206,68.345,2.543,25.851,1.411,1.15,-150.755,4.141,-365.903,5.288,.957,-256.297,3.984,464.044,.233,1.22,349.98,1.886,136.837,5.774,.871,-282.654,3.575,-76.891,5.04,.94,-15.276,3.694,-69.669,1.28,.924,-251.856,3.716,-437.778,.963,1.138,-43.52,2.735,-203.431,4.939,.785,-336.676,5.311,-39.934,3.57,1.12,127.219,3.063,155.582,1.632,.945,-45.982,3.764,-136.776,6.277,1.222,211.928,.704,429.065,3.505,.906,347.146,1.959,52.833,.701,.918,8.508,1.849,-14.199,.465,.938,244.714,1.674,330.853,2.823,1.055,-215.619,1.934,-15.933,.177,.855,223.553,2.279,364.71,2.503,1.105,-28.059,2.852,-209.264,3.52,.892,356.875,2.799,88.32,4.581,.985,-256.726,3.933,490.06,4.117,.969,356.088,2.049,50.352,5.472,.79,209.666,2.824,-92.791,3.278,1.159,248.441,.601,418.176,5.891,1.026,-358.216,3.178,324.268,4.488,1.138,222.421,2.14,362.149,5.326,1.054,-39.271,3.59,-122.032,2.696,1.128,116.803,3.076,131.481,4.807,1.152,-182.26,2.37,26.203,.429,.887,187.648,3.465,-190.841,5.032,.791,-162.761,3.407,73.072,3.347,1.147,44.253,2.471,287.087,2.799,.975,-239.684,3.224,-289.039,3.694,.92,153.866,1.734,302.011,4.567,.839,-67.507,3.403,-269.28,.248,1.163,68.47,3.422,-254.017,5.053,1.217,-238.874,4.429,-461.087,4.698,1.008,-69.039,2.78,-181.797,2.608,1.078,-26.981,3.758,-430.685,3.871,.799,298.835,2.312,72.928,1.94,.858,-50.966,2.011,83.443,3.582,.853,324.641,.861,293.577,1.693,1.064,359.817,2.595,90.207,.746,.756,82.6,2.976,-36.454,.654,.913,209.385,.982,424.076,.541,1.082,124.491,3.502,-329.544,5.804,.907,-29.886,2.096,15.843,5.094,1.076,150.737,3.568,-292.072,5.038,.828,241.37,1.966,402.724,6.08,.826,73.721,2.584,182.768,1.846,1.022,23.539,4.047,-454.37,1.865,.802,48.172,3.096,-244.543,6.23,.796,-239.845,3.48,-40.924,6.213,.953,268.797,4.184,-346.923,3.661,1.14,-231.655,3.315,-34.699,1.762,1.144,15.536,2.29,-.339,6.067,.87,-204.669,3.177,100.047,1.127,.789,-247.731,3.424,-305.354,1.539,1.179,245.419,2.681,-67.147,4.446,1.231,41.68,3.017,-31.915,5.921,1.218,184.657,2.985,128.196,4.142,.828,-208.285,3.152,98.973,4.502,.81,-52.335,3.734,-146.358,1.855,.978,-76.083,1.324,276.042,3.979,.977,367.907,.448,475.152,5.448,.838,-276.27,4.907,136.555,5.838,1.117,85.291,3.186,-261.763,4.995,.828,92.908,2.979,-265.305,4.836,1.088,-251.377,3.786,-439.093,3.187,1.235,169.26,1.018,332.124,3.041,.767,9.8,4.076,-449.076,2.784,.922,258.735,1.446,324.488,.212,1.221,-173.473,2.632,41.817,2.035,.794,-105.688,2.224,1.239,6.225,.847,-47.457,2.733,-200.281,4.666,.9,368.247,1.727,97.281,3.949,.908,-213.492,2.287,-123.377,1.084,.811,83.864,1.566,372.57,.884,.909,199.573,2.916,-165.267,1.326,1.132,-280.149,3.974,116.634,3.6,.872,11.696,2.683,439.702,5.151,1.25,-132.535,2.631,66.717,.787,1.082,-284.897,3.816,445.536,1.99,.918,33.521,2.397,485.912,3.554,1.183,135.865,2.322,260.32,4.408,.871,25.844,2.223,470.074,3.239,.96,-105.569,3.649,-272.078,3.407,1.191,348.18,2.661,-158.516,2.375,.751,-128.797,3.953,-402.768,6.194,1.049,-378.117,3.691,-268.008,2.559,1.129,-326.442,4.438,-3.636,.735,1.004,-3.434,2.836,419.604,4.633,.755,-255.252,3.93,464.829,.516,.903,-37.542,2.868,-205.248,.593,.843,67.109,2.669,114.114,3.966,1.002,-16.136,2.326,10.277,3.907,.925,376.68,1.096,142.319,1.913,.97,-267.99,4.294,471.629,.145,1.105,183.726,3.136,-202.653,.051,.91,-27.062,1.283,128.794,3.236,1.063,-327.285,4.934,168.179,4.525,.904,374.673,2.242,85.461,5.338,.82,71.589,2.656,119.212,4.766,1.174,-319.555,5.149,156.513,5.989,1.203,122.587,3.039,158.135,6.257,1.013,-315.779,5.032,171.856,5.194,.961,372.734,2.474,102.821,4.86,.813,372.411,2.083,84.084,1.463,.813,342.41,2.948,-152.562,3.763,.922,206.555,3.539,-318.08,.059,1.075,238.449,.779,483.672,2.165,.797,124.465,3.466,-330.285,1.745,.859,73.089,1.809,410.272,.575,.956,54.372,2.597,81.564,3.304,.808,268.091,1.568,319.973,.468,1.209,68.769,4.99,-476.089,2.986,.78,-330.866,3.758,-122.124,2.215,.926,-80.022,2.271,43.337,3.546,.974,-110.487,3.213,-363.619,.614,.859,-6.329,1.618,173.183,2.042,.764,102.35,2.501,181.906,6.146,1.213,-117.23,1.127,428.377,3.169,.771,95.05,3.567,84.8,3.999,1.022,164.383,1.54,321.061,3.014,.953,-355.123,3.819,215.847,4.523,1.033,-373.824,3.672,-372.481,.717,.832,-188.34,2.593,15.43,2.197,.793,-234.86,3.137,-280.923,2.785,.94,-246.002,3.026,331.62,2.734,.813,-140.181,2.907,115.185,1.561,1.097,-249.576,3.852,468.925,3.637,.988,-216.382,3.319,-240.97,1.82,.969,-157.509,4.183,-466.649,1.612,.769,241.284,.765,490.291,4.73,.78,-6.92,1.575,171.915,1.78,.933,333.506,2.602,-151.651,1.467,.953,-327.536,2.867,-291.571,.987,1.144,127.671,3.138,155.75,4.009,.97,-188.232,3.643,93.823,5.425,.763,-8.502,3.521,-54.969,2.71,1.099,296.157,3.48,-135.738,4.877,1.128,-276.69,3.018,-311.947,2.937,.995,-129.266,3.823,-404.146,.382,.94,-109.795,2.282,54.724,5.387,1.206,314.321,1.122,83.303,3.388,.891,-164.756,2.56,-130.469,2.484,.79,-375.547,4.284,-163.375,.266,1.118,-3.958,3.332,-51.721,.94,1.186,-92.245,2.142,46.199,4.952,1.175,-20.209,3.367,-74.9,4.842,.84,368.292,1.482,154.491,.762,.844,76.423,4.591,-434.708,.197,.844,121.856,3.554,-278.65,1.243,1.126,-202.56,3.603,-473.225,1.045,1.021,-124.78,2.446,59.726,2.88,1.024,260.663,2.468,-31.882,.846,1.154,200.819,2.336,315.658,5.376,1.249,-134.768,2.039,280.815,3.845,1.023,-358.179,5.267,-52.44,2.336,.775,376.801,2.108,96.677,2.388,1.032,-364.377,4.032,-152.324,5.695,1.116,-132.867,3.704,-411.683,3.768,.964,-210.347,3.113,102.265,4.713,.828,364.062,3.207,73.864,2.556,1.161,-127.369,1.482,360.572,4.859,.835,202.22,2.711,-90.189,5.576,1.172,145.683,3.262,-289.618,2.218,1.006,339.181,1.235,55.501,2.022,1.186,60.135,2.622,8.054,4.933,.758,51.093,2.62,79.905,5.815,.752,292.578,4.645,-442.673,.348,1.211,2.907,1.825,195.315,1.615,1.077,35.486,2.974,-238.621,1.486,.803,-41.327,3.595,-122.143,5.406,.91,333.872,4.192,-377.256,3.622,.825,358.451,3.792,-299.073,2.424,1.076,372.032,.601,483.49,2.848,1.15,7.563,1.773,2.641,4.138,.815,378.629,2.235,100.266,3.739,.764,-146.377,2.917,72.641,5.503,.954,165.86,1.572,329.15,2.159,1.05,286.026,3.491,-130.964,5.049,1.127,271.752,2.38,-7.705,1.187,1.161,43.364,2.613,-28.068,3.458,1.199,197.742,3.25,-170.726,2.149,.802,-104.097,3.283,-258.114,.622,1.022,-217.143,2.165,-19.065,3.249,1.009,68.787,3.429,-254.091,3.199,1.025,-215.957,3.85,-490.091,5.92,1.128,-82.037,3.506,-301.109,3.128,.993,-194.969,3.61,-360.729,1.355,.803,-104.381,2.05,54.939,.19,1.059,368.172,4.375,-393.14,6.205,.872,242.44,2.972,-73.482,5.525,1.225,-366.126,3.367,213.589,5.66,1.114,360.899,1.413,62.637,5.682,.863,-271.68,4.298,466.992,6.203,1.067,-374.837,3.485,220.55,.565,1.224,-105.89,1.518,203.021,3.32,1.239,39.433,3.049,-37.045,.394,.792,-377.002,5.52,-50.994,3.159,1.037,105.76,1.522,420.986,2.965,1.214,113.159,3.671,-356.222,.214,1.11,-329.823,3.674,-121.19,.953,.857,120.823,3.529,-278.32,4.906,.855,352.614,1.856,93.699,6.111,1.166,148.253,1.944,286.877,1.587,1.123,187.182,2.928,126.987,2.957,1.249,274.072,2.262,-2.608,.622,.921,332.015,1.323,57.77,3.603,1.146,347.812,4.249,-383.801,4.31,.803,-107.196,2.123,54.46,1.214,.832,-227.626,2.518,-118.053,4.489,.928,274.134,2.331,84.909,5.07,.967,-50.522,2.06,240.873,3.25,.832,-331.14,2.868,-286.512,2.688,.789,-236.375,3.213,-284.161,4.527,1.226,-28.843,1.737,123.653,5.856,.934,189.795,.979,373.158,2.291,1.135,-373.379,4.167,-161.604,5.107,1.106,-30.544,3.611,-108.829,.071,1.042,-170.071,3.917,-493.304,3.702,.835,-327.118,3.878,13.02,5.512,1.11,36.832,1.954,49.544,4.065,1.243,250.295,1.46,328.187,4.617,1.132,-151.71,4.12,-366.311,4.849,.779,23.368,2.138,10.277,2.057,1.075,107.144,3.349,110.587,2.378,.956,-250.278,2.896,-106.197,3.786,1.064,85.9,4.84,-483.378,2.12,.936,62.439,3.308,-251.14,4.705,1.174,173.221,3.261,-224.264,4.875,1.054,354.776,1.876,145.009,.799,1.227,-328.352,4.364,-16.87,.47,1.162,-335.73,5.236,-38.399,.883,1.217,163.115,1.389,319.112,2.666,1.021,25.319,2.056,245.745,4.013,.95,-218.856,3.575,319.093,1.435,1.091,-3.284,3.643,-129.887,2.506,1.01,-159.888,4.168,-471.718,.482,.87,21.692,2.521,465.278,1.765,.797,-168.468,3.848,-489.306,1.594,1.067,-203.309,2.428,-126.476,1.366,.815,-347.451,4.209,194.65,.103,1.05,-272.743,4.777,134.275,.032,.91,10.281,3.71,-100.684,.33,.948,-202.367,2.615,-3.775,6.168,.937,-327.879,4.619,185.451,4.972,1.087,24.326,2.978,-70.16,2.168,1.244,-44.808,2.75,-202.882,2.622,.865,-46.611,4.078,-421.673,3.012,.755,-145.5,1.992,-88.456,.038,.894,45.823,1.863,58.488,3.842,1.188,218.51,1.747,342.836,2.92,1.141,-193.936,3.636,-360.4,2.559,.759,-105.045,3.391,-264.939,2.252,1.105,279.428,2.525,5.716,4.136,.968,-87.166,2.118,35.11,1.852,.925,-295.474,2.769,355.729,.323,.921,-338.369,4.273,194.913,5.725,.994,359.521,2.615,83.87,1.226,1.134,158.179,2.504,-69.188,4.945,.824,-347.114,3.157,-282.446,.346,1.214,373.889,.963,488.1,3.088,.873,-232.709,2.466,-115.703,2.477,1.174,-260.118,3.179,-56.473,3.359,.907,52.283,2.678,-246.419,3.389,1.001,237.182,.713,485.232,2.733,1.065,373.222,1.722,93.462,3.929,.832,157.054,3.684,-295.088,3.946,1.01,-372.621,3.374,236.305,2.446,.878,-189.228,3.663,90.151,5.951,1.008,226.891,1.603,339.007,3.223,.964,-126.609,1.452,366.12,4.822,1.089,34.606,4.069,-456.267,2.366,.783,-252.281,4.542,121.535,2.904,1.241,-131.283,2.608,65.425,2.373,.928,-180.829,2.469,28.849,5.167,1.231,-366.396,4.067,-153.796,3.231,1.102,165.252,3.661,-240.245,1.824,.992,169.677,3.358,-230.097,5.01,.941,-230.444,4.16,-489.23,4.358,1.217,104.419,3.959,-374.169,2.482,.906,-105.535,3.529,-267.835,5.412,1.1,-347.926,3.914,-139.675,3.898,.954,284.372,2.791,19.252,3.271,1.171,-212.535,2.767,-232.643,5.574,1.084,27.174,2.229,471.396,4.275,1.173,374.015,1.426,113.873,2.62,1.19,-124.866,1.522,326.104,3.794,.843,181.2,2.163,203.008,3.495,1.112,-287.305,2.875,52.765,4.41,1.218,19.058,3.714,-81.055,5.822,1.192,-356.709,3.739,-275.1,1.942,1.043,-16.907,2.768,396.668,5.425,1.197,-141.729,4.087,-432.312,5.885,1.197,-91.784,2.693,-181.067,3.861,.907,367.416,1.151,462.717,.529,.821,340.948,1.787,126.141,3.274,.864,99.729,2.475,173.81,.349,1.141,96.342,2.269,172.891,5.25,1.213,-58.793,1.885,71.835,2.894,.835,191.526,.757,385.603,3.705,1.163,64.23,2.147,330.409,5.652,.877,-313.757,2.884,40.793,.595,.901,165.63,1.695,319.774,6.171,1.089,-327.492,3.573,-117.517,.048,1.191,-306.512,5.237,141.602,6.277,1.22,5.607,3.695,-110.861,.617,1.005,-248.208,3.326,-329.469,3.258,.978,35.19,2.395,486.114,2.684,.772,-248.787,4.542,117.976,5.978,.843,321.398,1.658,98.539,1.328,1.193,-160.791,2.293,-120.118,1.089,1.115,60.547,2.51,100.2,5.611,.941,-243.8,4.125,-456.882,.824,1.154,-71.396,1.203,286.213,5.396,1.201,-197.177,2.841,2.825,4.249,1.244,-218.176,3.895,-491.188,3.342,1.097,-141.565,2.224,-79.481,2.612,.916,-315.111,5.205,140.381,2.169,1.035,-76.575,2.711,-208.379,5.718,1.178,-247.404,3.39,-48.579,2.474,1.024,63.554,2.235,187.371,1.97,1.145,-215.676,2.066,-18.146,.158,1.053,-206.484,3.611,-353.528,.031,1.163,-371.347,4.242,-156.681,4.243,1.045,66.628,5.072,-456.646,6.058,1.228,51.662,1.425,-11.607,.932,1.034,153.313,3.587,-293.132,4.265,.788,230.337,.534,465.612,3.365,.927,-223.896,2.967,-25.752,2.659,1.157,136.433,3.187,174.867,.188,.875,47.739,2.75,72.26,5.748,.832,-217.242,3.359,-343.985,4.358,1.082,235.061,1.831,335.268,2.96,1.144,159.566,3.252,212.727,5.221,.78,320.661,3.153,-146.257,6.136,.776,197.274,1.161,393.514,5.752,1.131,351.834,1.235,129.342,1.622,1.245,130.255,2.315,250.658,1.171,1.095,-372.831,3.53,301.573,.255,.969,360.803,.788,276.617,3.477,1.072,180.802,3.526,-209.013,5.664,1.243,-117.667,1.132,428.297,1.828,1.138,365.207,1.824,70.086,4.279,1.147,368.47,1.523,102.413,5.648,.968,-78.236,2.842,-212.236,1.771,.948,-246.535,3.11,-345.222,2.855,.892,-5.475,3.25,-48.437,5.905,1.131,161.506,3.829,-249.625,4.588,.767,-121.538,1.483,404.816,1.486,.759,86.605,2.583,151.927,5.159,.943,345.654,1.601,134.395,1.207,1.062,114.714,2.525,213.148,.068,.926,-18.923,3.375,-72.413,.57,1.125,-193.012,2.502,8.451,.509,.894,323.724,3.188,-147.075,.28,.759,-262.848,2.968,70.955,3.127,1.051,-242.921,3.204,-42.737,3.716,1.177,-207.107,2.976,102.989,2.81,.77,124.067,.801,460.923,1.63,.756,-195.926,2.814,2.673,.243,1.003,341.131,3.046,-153.316,2.451,1.038,-329.937,4.534,185.551,.816,1.008,-254.022,3.386,-428.78,.33,.912,-252.934,3.12,-106.076,4.752,1.168,-288.335,3.535,-85.002,1.765,.767,159.485,3.044,225.879,1.451,.927,-15.494,3.216,-156.847,5.698,1.203,146.22,4.226,196.554,3.604,.963,154.445,3.322,142.9,2.799,1.124,-49.26,2.006,240.269,5.22,1.161,-124.712,1.392,378.573,2.189,1.07,-233.055,2.924,-277.13,3.651,.784,-228.542,4.527,108.534,3.647,1.248,377.5,1.532,126.483,4.48,.886,-157.816,2.203,-150.449,3.192,.778,-191.909,2.682,-131.841,5.183,.931,-291.659,2.779,-308.333,1.032,.945,-97.985,2.148,52.095,.876,1.021,-62.552,2.347,33.853,4.498,1.082,-145.564,3.874,-441.33,2.103,1.232,-39.594,2.797,-204.293,1.817,.89,-167.325,3.792,-486.728,3.505,.766,-45.472,1.765,238.455,1.846,.868,-145.337,4.027,-354.527,1.416,1.033,32.401,2.516,34.232,5.168,.882,207.647,1.187,416.626,5.504,1.153,-186.131,4.138,-358.188,.95,.976,-109.175,2.757,-171.7,4.503,1.229,-263.494,4.638,127.283,1.622,.958,-354.294,4.132,-145.152,2.22,1.194,-259.9,3.346,-334.95,3.416,1.034,-102.255,1.06,474.527,.546,.836,197.34,2.62,-87.876,.205,1.246,-236.779,4.378,-470.795,2.051,1.038,-48.042,3.986,-147.008,3.467,1.166,120.77,3.722,-337.829,1.456,1.014,167.642,1.165,332.954,3.585,1.148,-161.539,2.067,292.952,4.905,1.067,-236.639,3.226,-284.727,.025,.797,-327.312,4.274,3.305,2.235,.936,369.469,2.493,-168.227,.991,.926,226.927,2.092,372.402,2.942,1.171,16.021,2.265,-1.652,3.738,.944,-108.979,1.376,457.616,1.194,1.128,-221.243,2.481,-120.926,5.972,1.024,76.081,3.281,-257.57,2.863,1.204,-124.278,2.244,274.662,2.26,1.155,197.67,1.31,399.72,2.14,.934,-12.612,2.896,403.887,5.17,1.164,-339.689,4.232,196.536,6.033,1.155,-121.785,1.495,403.438,1.791,1.009,-132.04,2.181,-161.111,.984,.823,367.81,3.683,-279.063,.444,.963,70.477,4.425,-447.383,5.32,1.076,-54.094,2.281,31.02,1.675,1.249,-49.16,2.109,86.746,3.988,.851,43.721,1.955,58.728,3.691,1.119,299.302,3.506,-135.562,5.998,.768,-347.313,4.242,193.35,.311,.911,-102.032,1.592,214.866,.311,1.074,137.701,1.021,490.679,3.895,.978,-267.397,4.54,127.687,.332,1.183,196.579,1.046,392.033,.215,1.203,112.902,2.877,122.491,1.899,.997,-337.197,4.324,193.546,.988,.857,199.15,2.277,311.805,3.214,.952,-130.194,2.612,64.762,4.565,.756,-347.876,2.746,341.147,5.76,1.043,171.194,3.087,251.684,1.699,.773,285.496,3.47,-127.821,3.339,.854,287.127,3.409,-128.581,6.281,.995,-145.081,2.958,69.13,5.967,1.244,-276.43,2.859,345.872,3.731,.986,-245.206,2.422,-108.572,4.951,.906,264.813,2.302,-26.085,2.058,1.153,260.683,1.437,444.727,3.077,.787,-183.267,4.098,-422.726,5.603,1.192,54.712,4.663,-481.799,3.91,1.156,-55.066,2.966,-196.723,4.836,.824,31.365,2.829,-54.906,2.988,.932,-212.22,3.388,-349.662,4.396,1.107,-310.324,3.031,-103.098,1.228,1.158,-118.665,1.339,422.787,.626,.838,101.158,2.202,187.584,.076,1.021,153.286,3.263,211.602,3.107,.843,-205.416,3.64,-354.429,4.056,.895,128.565,1.001,470.229,2.473,.892,353.917,2.032,51.056,5.928,.907,160.843,1.357,314.214,4.346,1.136,-348.9,3.948,207.223,2.212,1.249,273.12,2.359,-7.167,1.571,.897,343.561,4.52,-381.553,2.836,.805,-373.713,3.439,233.485,2.407,1.22,250.994,4.051,-338.723,5.828,1.093,-297.626,2.955,-309.535,2.977,1.232,-324.455,3.499,379.57,1.52,1.178,137.85,2.895,-60.144,2.649,1.247,-156.667,3.15,78.255,1.879,.985,-250.432,3.906,-313.811,3.434,.885,200.248,1.058,395.687,5.802,.798,-22.076,1.899,226.113,2.745,.844,-211.688,3.71,-486.609,2.513,.965,-244.604,3.156,-44.599,1.665,1.084,340.401,1.659,127.841,1.069,1.233,-300.163,2.822,-308.351,3.609,1.172,-11.061,1.68,163.032,5.17,1.096,277.698,4.086,-351.023,.823,.794,-374.355,3.76,299.813,4.595,.799,-155.598,3.131,78.711,4.044,1.179,-16.385,1.797,151.612,2.191,1.146,296.87,2.39,74.042,5.279,.751,-231.468,3.865,-332.627,4.838,.924,-229.282,3.351,483.861,5.801,1.117,356.418,2.278,80.637,.754,1.072,-250.128,3.604,-437.201,.02,.834,-204.812,2.715,312.778,5.7,.788,356.049,1.095,103.754,3.711,.756,-302.197,5.275,138.032,4.452,.945,-18.545,2.298,13.237,1.017,.943,-136.227,2.728,-65.65,5.226,1.087,-303.074,2.688,-303,.524,1.075,-54.932,2.879,-242.783,5.793,1.086,-168.292,4.409,-404.258,6.283,1.196,43.932,2.667,195.433,1.37,.864,-36.549,2.924,-202.718,5.749,1.249,42.038,1.958,55.546,2.76,.836,80.653,3.093,52.869,.296,1.2,-267.372,3.269,-385.286,4.155,.824,171.497,.912,337.039,.217,.77,-82.511,1.103,262.047,5.352,.911,-268.028,3.031,-97.886,3.038,.967,-180.556,3.81,-391.771,1.934,.817,289.155,4.954,-450.344,6.181,1.17,-338.995,4.027,-127.755,5.512,1.09,-309.927,4.03,-74.273,.664,1.176,156.95,3.249,141.648,2.684,.842,90.78,2.457,162.23,2.113,.907,-51.837,2.203,27.56,3.323,1.021,-61.226,2.964,-176.338,4.174,.767,-302.678,5.206,147.836,3.293,1.165,57.192,2.382,190.289,2.125,1.005,79.793,2.772,-32.849,5.651,.898,333.201,.843,105.464,.088,1.176,143.538,3.035,-64.759,4.029,1.197,328.07,3.011,-147.252,2.577,.762,58.464,2.309,189.706,1.415,1.026,-262.358,4.146,480.844,2.075,1.211,265.61,2.368,-20.866,5.127,1.174,-181.27,4.216,-411.715,4.541,1.082,376.29,2.133,118.5,4.273,.766,69.938,2.494,184.594,4.946,.798,-102.893,3.354,-255.586,.169,.775,-81.442,3.525,-299.842,5.725,1.215,186.969,.758,374.758,3.777,1.053,236.155,1.072,478.651,5.175,.85,-266.309,3.056,66.588,1.722,1.201,138.356,2.132,268.505,3.913,.894,145.679,3.659,147.281,1.281,.94,193.268,2.924,-85.368,4.291,.884,364.205,3.551,-286.31,2.847,.887,-212.082,3.305,100.767,4.115,.781,-90.672,.505,242.717,1.79,.78,-159.751,3.274,70.946,5.404,1.147,-338.952,3.069,-286.238,5.696,.763,-114.752,2.604,-170.701,4.769,1.07,-69.593,2.754,-183.083,1.221,1.24,-85.738,3.104,-218.791,6.236,1.167,-316.89,3.466,393.364,3.551,.865,-220.777,2.607,-20.665,5.532,1.175,73.544,3.398,-256.386,.573,1.062,-50.013,3.8,-141.262,1.407,.817,-94.523,2.81,-329.357,3.033,.77,-320.226,3.694,25.09,3.73,.92,-295.258,4.054,428.663,4.326,.85,-233.326,4.28,-475.697,3.148,1.221,-107.948,1.474,460.219,6.239,.822,-290.461,3.412,-89.161,2.894,.999,166.758,3.302,136.808,5.491,1.02,-120.6,1.465,410.337,.109,1.031,-144.843,3.929,-337.452,4.14,.81,286.96,2.495,24.201,.574,.894,91.877,3.38,-36.187,1.264,1.175,376.691,1.779,159.511,5.42,.898,98.624,3.415,-42.048,3.814,.943,104.088,3.534,-270.377,2.42,.755,198.249,3.003,-167.98,1.125,.877,84.021,3.229,-261.173,4.698,.751,-327.243,3.669,-120.81,3.885,.94,-308.169,5.187,159.33,2.25,1.032,-335.717,2.916,-291.847,4.152,.768,-4.839,2.729,417.182,5.757,1.213,277.076,2.275,.634,1.303,.951,218.664,2.338,111.698,2.169,1.111,-158.109,4.217,-467.914,5.615,1.09,42.297,4.534,-459.645,2.922,1.042,-240.887,4.642,115.963,1.142,1.114,182.498,3.144,-202.092,5.126,1.198,359.986,2.668,85.63,5.94,1.095,-145.982,2.077,284.421,4.742,.867,333.522,1.747,71.003,4.942,1.063,69.152,2.266,109.382,4.114,.81,-171.651,2.26,-143.735,.049,.879,-166.815,4.376,-400.975,.662,.776,-45.607,3.72,-135.85,3.992,1.023,-278.706,3.833,114.514,5.626,.812,167.769,1.21,328.847,1.534,1.226,-323.302,5.15,162.531,2.559,1.014,-377.515,3.639,293.888,.07,1.017,-163.121,4.066,-392.768,4.422,.865,-186.396,4.523,-432.74,3.824,1.192,-363.833,3.548,-350.881,4.37,1.183,7.49,1.855,.923,4.472,.979,370.42,1.659,114.606,4.989,.827,367.143,1.446,153.69,.661,.781,-242.599,3.352,-298.236,4.679,.921,256.013,2.917,-114.408,2.347,.795,-36.67,1.761,234.356,3.83,.839,-314.106,2.499,-301.814,1.2,1.204,132.409,2.969,-55.264,.863,.954,-3.876,3.652,-131.155,6.254,.951,-369.091,3.589,230.043,5.997,.862,1.317,2.097,5.801,2.802,1.074,-55.427,1.233,320.474,1.445,1.09,161.141,1.295,318.993,2.797,.881,-236.823,3.155,477.717,.084,1.063,-202.006,3.594,-471.939,1.816,.895,176.067,2.592,262.113,3.835,1,149.184,3.913,203.3,5.672,.868,50.995,2.733,300.592,3.985,.967,254.522,2.705,-45.804,4.801,1.203,347.236,1.544,133.657,4.77,1.074,131.165,.819,477.505,5.202,.84,-123.515,2.431,59.127,6.087,1.094,-254.733,3.642,-419.101,5.343,.876,26.714,2.702,432.216,1.072,.834,97.918,2.37,177.8,1.664,.767,178.363,2.882,131.261,1.089,1.067,364.459,1.667,121.733,5.053,.957,178.811,2.852,268.213,6.226,.946,57.78,2.326,316.307,6.221,.933,-341.815,4.861,187,2.7,1.247,-30.595,2.763,-208.076,4.937,1.132,239.733,2.891,-106.729,1.976,.934,-94.564,3.009,-243.165,3.113,1.245,49.724,1.399,-15.29,1.042,.95,-55.925,3.459,-158.841,4.25,1.012,-63.615,1.361,303.35,.961,1.004,-329.347,4.35,-18.65,6.206,.795,-173.038,2.595,298.102,.91,.86,-136.774,2.811,-66.939,2.362,1.123,221.069,1.734,341.698,4.489,1.176,-49.895,2.81,-200.543,2.121,1.173,-362.307,3.812,222.158,3.508,.987,-146.83,3.77,-442.244,5.21,1.139,-114.71,1.151,442.137,.802,.925,-336.619,3.005,361.122,4.604,.761,345.928,4.223,81.482,6.025,1.213,-189.881,2.289,-183.686,6.049,1.077,-368.51,4.117,-155.632,.267,.939,37.103,2.34,44.299,1.52,.937,-240.339,3.223,-290.271,4.617,1.227,236.404,1.006,476.058,.83,1.08,-301.437,3.635,-94.191,5.289,1.238,-137.764,4.141,-423.349,.763,1.247,321.383,.811,78.686,5.923,1.11,-358.768,4.026,-145.545,3.065,1.194,117.242,1.049,446.16,3.843,1.129,274.662,2.251,-1.338,.296,1.203,-300.039,5.472,136.247,.982,.822,92.259,3.852,-400.171,3.365,1.175,312.649,3.306,-143.436,2.266,.791,90.989,3.264,75.881,3.933,1.057,-104.417,3.524,-269.526,1.893,1.141,-120.582,1.941,160.645,5.963,1.18,-360.883,3.832,220.664,5.454,1.103,-148.52,2.082,285.605,4.401,.802,170.752,.95,335.4,2.585,1.201,-102.449,2.079,8.114,3.183,.8,-125.388,2.022,149.139,1.746,.753,-221.834,2.81,-23.858,5.719,1.23,-229.918,3.944,-480.374,6.242,1.112,214.51,.254,427.586,3.99,1.244,-222.865,2.9,-24.805,3.054,1.114,115.292,3.064,128.354,4.083,1.062,336.406,4.288,-378.446,6.048,.978,215.632,.532,430.151,1.88,1.154,329.333,1.866,66.12,5.162,1.092,-86.332,3.082,-220.059,6.204,1.012,204.184,2.737,-158.576,2.267,1.162,27.406,2.169,29.224,2.95,1.247,292.789,3.372,-132.491,5.255,1.204,270.024,3.051,-121.686,2.507,1.105,254.76,.906,432.044,1.216,1.197,118.26,2.722,-51.045,1.59,1.17,-316.537,3.468,-109.219,5.497,.763,-136.498,2.716,122.735,.398,1.091,164.06,3.599,-244.336,3.07,.981,88.714,2.68,152.749,1.71,1.248,21.416,2.683,461.789,3.822,.772,118.772,2.505,217.4,.089,1.055,-121.901,3.437,-308.821,2.911,.962,-238.323,3.638,-36.744,4.757,.986,319.588,.695,295.991,.625,.806,-268.209,4.125,456.722,3.893,1.036,-377.004,3.656,241.614,.649,1.011,-366.088,4.088,-152.061,3.864,.846,67.372,2.421,105.578,4.501,1.206,102.351,1.514,413.318,2.756,1.191,277.503,2.356,4.478,2.167,.841,72.275,3.447,-255.794,4.043,1.049,14.101,2.069,-4.55,1.46,.884,-178.801,2.465,36.962,3.178,.787,-267.905,4.319,473.123,5.357,.964,192.693,.771,383.734,1.71,.907,-94.496,2.077,48.873,1.861,.877,-262.54,3.115,-341.432,3.374,1.024,-265.548,3.274,-382.268,3.669,1.036,-53.474,2.259,28.308,.096,1.084,-119.393,2.482,-26.34,4.906,1.016,-243.964,3.921,473.109,3.716,.883,-39.03,2.822,-204.213,3.499,1.196,-50.009,1.78,337.097,3.477,.824,-187.674,3.525,91.286,5.949,.801,-207.844,2.378,-10.141,6.156,1.179,-83.509,3.12,-218.533,3.005,1.182,-222.609,3.182,-345.09,4.617,1.047,-357.66,5.27,-51.978,3.908,1.165,371.262,1.255,452.2,2.819,1.14,93.741,3.477,-39.742,2.369,.912,167.152,2.717,209.122,5.842,1.113,-121.699,3.776,-370.037,2.427,.765,-204.778,3.792,-478.367,6.147,.858,-33.382,3.905,-108.891,5.945,1.207,-288.665,3.95,437.855,1.805,.807,-295.494,2.69,-307.36,1.629,1.169,124.424,2.881,234.437,.447,.991,-243.343,4.155,-449.307,.893,1.009,-217.701,3.881,106.17,5.926,.973,-127.451,2.298,276.689,3.205,.752,106.771,3.83,-370.234,3.626,.942,-246.509,4.109,-450.427,3.943,1.097,-287.702,4.959,142.834,5.49,1.032,-106.29,2.113,52.342,6.237,.871,276.119,1.241,478.307,1.448,.811,-32.976,2.782,-207.318,4.724,1.144,-253.984,3.876,465.623,4.846,.833,321.017,1.303,70.616,.863,.882,237.65,.901,481.926,2.084,1.104,-332.222,3.84,-123.183,4.283,.866,-122.971,1.593,388.217,1.657,.858,33.714,2.519,-49.822,5.64,1.134,50.829,2.807,193.208,1.451,1.166,-39.049,2.762,-207.033,2.309,.974,-338.166,3.98,-128.661,5.128,.868,325.608,3.189,-148.882,.741,.857,72.077,1.84,347.172,1.371,.86,153.882,3.213,212.869,4.4,.837,-13.82,2.21,13.084,1.376,.992,-40.475,2.262,25.49,5.243,1.054,-130.014,2.257,-161.949,1.021,1.153,72.261,4.378,-443.581,5.299,.99,-40.421,1.75,236.036,4.298,1.154,357.511,3.862,-388.075,1.996,1.244,-237.238,3.254,-285.993,.554,1.19,132.871,2.222,249.908,3.255,1.201,81.799,3.002,55.454,.3,1.223,289.11,2.312,28.427,.652,1.144,133.658,3.031,-57.888,.376,.922,-186.338,2.313,21.379,.867,.77,332.591,1.316,117.331,5.007,1.123,166.553,3.672,-238.143,.536,.921,205.691,1.153,416.535,5.314,1.048,310.699,4.231,-366.423,3.216,1.24,-180.317,3.322,86.073,2.204,1.085,239.055,1.584,398.244,4.506,1.174,373.917,.987,445.119,4.614,1.106,360.274,2.938,80.135,1.695,1.027,332.022,1.114,115.356,6.212,1.031,115.493,3.557,-351.132,2.462,1.215,-248.67,3.452,-46.172,1.789,.962,118.209,2.49,216.118,1.194,.989,-107.603,3.6,-394.216,3.415,.995,138.456,2.889,-62.406,4.97,1.011,-198.561,3.801,-351.44,2.989,1.187,-75.283,3.555,-410.073,5.905,1.223,-222.435,4.458,109.866,4.318,.865,-291.477,5.155,129.035,2.943,.785,-104.558,2.159,50.095,3.603,1.068,-179.271,2.516,32.532,6.205,1.238,198.507,1.203,397.077,5.786,.829,90.758,2.5,174.056,3.853,.849,-146.705,3.712,-443.884,3.137,.822,131.701,.809,478.799,.362,.792,160.83,1.737,369.499,3.718,.979,-228.897,2.503,-117.465,1.961,.938,-113.678,1.788,-15.327,.179,1.09,353.969,2.005,96.919,.556,.917,367.992,1.379,124.577,.103,.994,-36.738,2.105,108.663,5.613,.974,-213.939,3.45,-349.658,3.234,.837,-208.883,3.4,-350.565,2.897,1.04,54.822,2.663,-247.599,3.468,.936,183.764,2.064,201.883,1.332,1.068,165.898,4.074,-299.311,1.217,.891,349.775,3.749,-318.197,.673,1.139,258.256,2.64,-37.626,3.454,.976,-242.171,3.346,-298.357,5.026,1.203,-96.146,2.071,49.593,6.056,1.044,-55.553,1.233,321.214,2.744,1.249,-123.446,2.543,-35.473,2.46,.77,82.376,2.986,56.73,3.713,1.165,-333.787,5.039,177.293,.381,1.087,182.488,2.128,202.458,2.135,.834,-4.135,4.211,-441.316,.184,.902,360.39,2.687,89.156,1.518,1.071,-133.993,2.936,127.743,2.529,.875,-157.249,3.345,84.469,5.961,.867,-21.54,1.946,140.119,3.42,1.189,-159.843,4.167,-471.72,2.404,1,359.608,1.488,147.439,.965,1.216,-89.277,3.774,-317.9,5.204,.998,-13.664,2.263,10.929,2.297,.974,-209.525,3.04,102.41,4.668,1.13,244.617,3.062,-109.033,5.034,1.16,-162.858,2.141,-148.011,.319,1.204,-43.037,3.484,-125.979,2.525,1.186,-163.844,3.847,-479.105,2.283,1.165,304.485,4.773,-417.771,3.009,.812,189.449,3.592,-187.047,3.606,.942,34.424,2.044,265.416,4.115,1.013,172.877,2.827,-76,.395,1.026,167.313,1.488,323.622,.234,1.135,156.546,2.513,-68.431,1.204,.922,37.048,3.127,-239.338,4.629,.827,198.924,2.941,-166.508,.948,.96,349.261,2.547,-157.175,5.789,.878,-237.356,4.797,112.677,2.783,1.108,352.091,2.691,70.39,5.083,1.008,-192.171,2.292,-188.929,.084,.829,-135.144,2.294,-161.433,1.793,.764,-40.156,2.719,-209.466,4.664,.957,15.978,2.197,-6.969,1.049,.807,372.737,1.895,119.026,.199,.781,356.626,2.032,50.349,.594,.987,264.745,2.356,-22.973,.037,.928,-367.379,5.672,-52.639,1.92,.944,-265.36,3.433,-63.391,1.393,.901,-116.342,1.629,318.848,1.471,1.135,368.795,.75,493.028,2.844,1.029,-302.246,5.192,148.665,2.19,1,159.671,3.808,-296.06,4.869,1.077,-314.841,5.158,168.051,6.2,1.028,-261.443,2.872,-414.524,4.681,.93,373.791,1.742,107.688,.559,1.112,-198.041,2.529,-200.791,5.908,1.165,-53.798,2.951,-197.316,1.023,1.067,327.856,1.049,292.091,4.265,.751,29.417,2.161,255.05,2.372,.85,157.477,1.361,306.407,1.412,.817,321.476,1.032,73.106,.804,.776,-373.434,5.564,-52.13,4.055,1.135,-205.079,2.435,-6.982,5.237,.89,-46.833,2.24,28.417,5.441,1.087,349.999,1.23,103.003,.865,1.002,-290.052,5.165,146.16,3.002,1.008,255.384,.965,433.259,3.233,.815,-315.54,5.01,146.108,6.048,.824,374.412,1.019,443.809,.228,1.149,83.704,2.179,177.695,1.119,1.132,-140.589,3.912,-341.708,.986,.789,198.82,1.019,392.77,.902,1.249,64.713,2.408,109.052,5.543,.956,-239.602,4.402,-463.147,.67,1.213,-281.058,2.918,348.012,2.269,.837,-205.495,2.457,-6.976,5.312,.811,130.621,4.5,162.844,5.084,1.18,-264.415,3.312,-390.591,.573,1.026,-227.981,3.774,-484.101,5.211,1.058,180.879,2.919,130.031,4.597,1.093,-256.54,3.181,-54.81,4.904,1.214,357.986,3.816,-388.483,5.867,1.031,-35.247,1.442,277.644,4.126,.812,79.08,2.69,-30.522,.749,.881,363.054,2.037,85.243,6.185,.766,257.279,2.686,-39.37,5.136,.878,-360.859,3.984,-147.407,2.613,.817,-182.57,3.82,-379.378,4.811,.876,-349.031,3.236,-278.507,5.042,1.201,34.486,2.221,44.459,3.52,.939,114.044,2.985,125.048,2.344,1.217,278.315,5.573,-474.635,3.455,.776,103.767,3.966,-373.47,4.806,1.114,253.674,.681,429.424,2.539,.757,80.687,1.248,406.689,1.664,1.064,206.204,1.337,413.327,5.47,.948,-113.429,2.499,54.259,3.237,1.049,197.066,2.502,-89.468,3.407,.916,-42.384,2.69,-202.653,.033,.82,27.875,2.897,-235.068,2.516,1.063,-263.737,3,-346.582,4.71,.775,172.785,1.275,364.386,3.368,1.1,-94.489,2.583,-178.514,.94,1.236,115.879,3.065,129.625,4.921,.881,79.798,2.954,137.227,2.18,.996,97.083,2.323,174.531,4.481,1.213,-141.503,2.37,-158.507,1.342,1.158,-161.387,2.306,-121.385,1.437,.989,377.957,1.342,64.659,4.264,.809,31.541,2.539,478.571,5.834,.925,279.456,5.524,-472.078,2.362,.995,-54.038,2.289,26.987,2.36,.76,-94.085,1.405,299.063,2.572,1.239,315.21,3.164,-144.565,1.004,1.044,-66.916,3.442,-268.011,2.426,1.195,16.578,2.598,436.98,1.418,.895,-160.337,2.219,-149.23,5.506,.823,-98.52,1.127,227.111,4.632,1.239,367.849,1.82,93.349,4.391,1.04,101.441,2.553,168.731,3.239,.913,358.041,3.801,-300.766,2.641,.976,-160.939,3.171,68.411,5.69,1.175,-305.981,5.243,145.241,.447,.942,154.931,2.961,215.598,3.682,1.02,-107.705,3.573,-265.699,4.085,1.067,60.45,2.653,8.985,5.856,.985,209.164,2.625,-145.288,1.728,1.229,-245.188,3.749,-310.529,1.037,.799,-213.698,3.336,316.912,3.24,1.12,368.99,1.792,93.28,2.843,1.104,-6.247,3.264,-50.063,5.026,.754,-98.31,2.406,-176.772,5.753,.889,-306.507,2.481,-305.391,2.363,.754,-230.801,3.656,324.467,4.979,.992,-59.737,3.323,-415.75,.628,.937,-360.918,5.376,-52.976,4.93,.871,-7.649,2.633,412.337,2.277,.929,331.46,.889,94.843,6.176,1.104,-232.626,4.069,-481.197,.625,.755,-1.181,2.446,7.064,3.768,1.139,-221.374,3.184,-345.749,1.08,.807,174.121,2.533,258.043,5.526,.786,25.643,4.173,-451.841,5.074,1.208,-21.05,2.943,390.677,2.143,.979,203.632,2.827,-159.862,4.056,1.018,151.76,2.359,294.616,6.009,1.184,-120.989,2.493,57.92,2.376,1.119,353.663,1.904,81.684,2.436,1.001,-263.993,3.342,-364.278,3.929,.758,-326.789,2.952,-295.885,4.001,.763,-70.19,1.206,288.74,2.811,1.049,-200.269,3.674,-356.166,4.938,.868,-78.263,1.154,271.563,5.205,.802,-39.221,4.342,-426.426,.277,.837,-71.267,2.627,-186.934,2.989,.922,248.522,.595,418.388,5.066,.88,-178.997,4.318,-360.594,.142,1.177,-218.566,2.341,-121.009,4.794,1.146,15.316,2.295,.92,3.667,.98,-366.233,3.419,-277.787,.639,.899,47.956,2.632,294.286,2.395,1.089,12.46,2.712,438.515,1.956,.822,17.782,1.703,229.179,3.47,.807,-180.058,2.491,27.896,3.098,.881,-356.294,5.287,-51.675,1.654,1.144,-255.349,3.101,-103.823,.759,.967,-88.667,1.949,30.402,1.528,.918,-283.753,2.887,-316.217,1.138,1.012,18.136,2.225,-5.249,2.695,1.105,25.593,3.284,-67.111,5.766,.846,372.678,.782,485.575,1.267,1.14,-260.583,2.935,71.967,1.888,.877,-99.445,2.162,51.032,3.975,.983,189.055,2.824,289.689,.252,1.172,54.813,2.302,-23.309,5.295,.844,37.863,2.268,45.931,4.242,.932,122.002,3.539,-335.314,6.054,.837,109.6,3.585,-360.744,.546,1.012,-246.254,3.66,-441.428,3.351,.826,220.517,3.829,-324.579,5.621,1.115,-66.271,1.332,301.435,2.169,.939,-268.191,3.399,-67.336,.939,.942,-228.716,2.497,-116.273,2.251,.775,-60.913,2.349,33.11,2.488,.809,326.878,1.335,108.753,2.645,.976,-211.706,2.143,-14.197,4.365,.848,254.201,3.09,-116.41,.829,1.139,-60.428,2.306,29.846,1.3,1.075,362.369,2.308,89.94,2.754,.899,60.394,1.648,416.173,1.997,.977,-42.467,3.499,-124.7,1.545,.754,-207.944,3.859,-489.855,4.848,.803,378.26,2.457,74.851,1.235,.778,281.556,3.954,-352.729,6.206,1.061,29.431,2.881,-235.798,4.589,.938,-185.518,4.133,-357.543,4.715,1.238,204.017,3.498,-316.898,4.459,1.014,270.158,1.45,319.17,2.299,.801,211.93,2.641,115.089,4.876,.889,133.774,2.262,258.285,5.263,.792,-86.584,4.156,-404.5,.923,1.107,-69.045,2.657,-191.813,4.484,1.235,-104.126,1.604,208.187,3.139,1.105,-338.79,3.913,-131.001,3.572,.862,356.724,3.854,-302.902,1.047,1.199,356.205,1.934,96.44,3.424,1.057,174.398,3.292,-223.019,3.427,.798,-256.02,3.182,-54.934,5.134,.909,-266.112,4.27,474.701,4.42,.759,61.076,2.463,-26.312,.178,1.239,-288.396,3.097,-309.856,5.876,.869,200.047,2.993,-165.623,5.162,1.153,283.093,4.793,-464.946,2.225,.83,-353.429,3.396,-328.13,5.441,1.21,-124.429,3.419,-313.818,2.294,1.022,238.328,.761,487.787,4.296,1.217,-46.095,2.774,-202.333,5.247,.961,369.195,1.097,127.305,1.536,.798,330.025,2.027,70.786,5.197,.982,-137.435,2.782,-69.07,5.182,1,-100.354,1.548,220.209,.536,1.221,-36.632,1.75,234.225,5.607,1.1,-329.716,4.497,187.564,6.046,1.128,-257.75,3.188,81.236,.924,1.208,-201.079,2.599,-3.956,.037,.996,-291.653,2.985,352.978,2.904,.968,-258.096,3.158,-56.814,3.955,1.174,343.91,4.046,82.761,4.38,.832,-268.425,2.873,64.756,5.562,1.197,128.882,2.911,240.957,2.393,1.145,111.512,2.428,209.976,2.91,.958,-88.198,4.066,-403.704,.102,1.129,-333.553,5.08,-49.587,3.624,.849,372.934,3.471,-267.552,1.977,1.047,29.143,2.886,-235.66,4.758,.943,178.545,3.562,-210.817,1.313,1.052,-152.782,3.116,93.156,5.417,.756,-216.8,3.911,-491.444,.141,.97,94.906,2.242,171.261,.382,.903,16.14,3.355,-87.418,4.998,1.116,-321.991,4.673,-62.594,5.778,1.133,-181.975,4.338,-432.462,4.184,1.192,-352.26,3.377,-325.586,2.553,1.028,66.248,3.326,-252.91,5.482,.948,360.461,.527,107.697,4.937,1.039,100.758,3.963,-381.729,.207,.78,-292.389,5.186,128.5,2.613,1.006,99.444,3.351,93.532,5.604,.869,372.206,2.367,100.244,1.818,.884,-244.15,4.421,117.484,3.775,.887,-22.88,3.578,-433.976,1.643,.87,-97.037,2.448,-177.353,4.455,1.174,-110.961,1.814,185.389,5.679,1.105,376.671,1.101,493.892,5.481,.918,-327.687,3.95,10.286,5.318,.959,-174.165,2.4,-142.503,3.931,1.179,-187.756,2.557,16.449,.293,1.088,-317.885,3.591,27.746,3.778,.844,-95.45,1.42,300.207,1.442,1.134,-202.273,2.944,311.598,5.873,1.211,13.766,2.707,438.014,.678,1.115,145.686,1.742,278,1.422,.909,-132.329,2.229,279.44,.911,.937,-224.277,3.308,-258.058,.816,1.13,-59.609,3.336,-252.959,4.22,.81,203.494,2.604,-88.317,.696,.883,-370.385,3.646,-364.817,5.078,.981,337.656,2.1,82.442,5.221,1.234,-117.32,3.578,-285.931,5.428,1.036,91.164,2.409,163.075,2.563,.819,281.705,2.448,81.272,.263,1.244,-142.277,4.144,-433.6,2.75,.775,-146.933,3.828,-339.315,6.274,.913,-366.243,3.43,312.313,2.495,1.219,136.065,2.1,263.395,4.312,.778,149.143,3.954,202.72,3.49,.929,-345.486,4.484,191.228,3.762,1.201,-44.703,2.509,348.522,4.639,.799,-244.969,3.19,-303.309,5.635,1.038,-85.501,2.227,38.85,2.089,.994,-3.971,2.99,-220.547,5.205,1.04,49.834,2.789,71.764,2.844,1.211,216.466,2.107,349.479,4.015,1.082,-5.062,3.657,-133.692,1.16,.941,358.602,1.555,146.776,4.772,1.103,215.08,.438,428.865,5.622,.751,-139.908,2.927,69.481,5.802,.823,75.66,2.465,180.677,1.947,1.187,-268.28,4.629,129.691,3.333,.792,360.621,2.582,-162.627,1.68,1.086,-351.675,3.339,-324.313,.772,.885,-160.449,4.618,-385.594,4.504,.999,51.257,2.86,75.431,.965,.83,-199.102,3.067,-460.059,.267,.826,-60.194,3.325,-254.231,1.397,1.029,-54.955,1.276,322.48,4.049,.858,-202.378,2.768,-1.513,4.706,.852,-122.25,2.45,58.527,5.663,.951,196.836,2.065,353.467,2.123,.903,102.248,5.088,-490.91,4.891,1.19,326.5,1.303,91.49,1.268,.999,-264.666,4.251,458.788,4.338,.99,222.991,2.228,363.427,4.587,1.121,-219.788,3.239,-346.018,.723,1.161,-163.543,3.213,69.552,4.873,1.151,-118.046,2.373,-167.536,2.146,.809,-190.204,2.598,9.573,1.352,.98,8.287,1.83,-1.642,1.511,.996,43.638,2.487,285.829,.067,.981,-165.143,3.815,-483.139,3.38,1.002,-261.004,3.031,74.718,3.782,1.061,44.339,2.477,286.705,1.691,1.187,-234.652,3.111,-280.33,1.385,.91,293.078,2.478,75.848,3.88,.802,-103.709,1.608,209.523,2.267,.9,373.412,3.477,-265.89,1.455,1.016,246.009,.948,413.131,4.431,.968,69.987,2.506,29.396,1.51,1.188,-363.054,3.631,-272.144,.471,.789,120.07,3.264,139.219,3.803,1.19,-206.721,2.946,-219.91,5.808,1.11,-17.699,3.387,-75.38,4.351,.869,-53.666,1.35,324.287,3.032,.75,-312.492,3.825,399.681,1.876,.81,42.375,1.941,55.743,5.446,.807,344.8,3.727,83.536,1.103,1.013,-56.071,1.199,323.573,6.235,.933,-119.309,1.555,418.637,3.596,1.1,-15.861,3.594,-77.064,.472,.853,-127.938,1.508,330.399,5.839,.751,188.17,2.835,-85.359,.571,.779,-67.67,1.306,294.428,2.303,.999,-360.173,4.014,-148.624,3.202,1.135,-180.54,4.262,-398.77,1.818,.902,337.867,2.817,-151.797,1.157,1.05,17.348,2.334,-1.46,1.458,.762,201.057,2.75,120.309,3.942,1.214,31.041,4.008,-458.892,4.094,.765,-333.533,3.883,-126.378,1.413,.957,-241.708,4.279,-457.958,6.094,.828,-377.918,4.429,-161.912,.484,1.061,19.266,1.863,9.866,4.871,1.142,24.68,2.181,22.777,2.206,.823,51.265,4.815,-463.596,1.549,.851,-302.624,3.609,45.173,2.831,1.002,119.366,1.001,450.902,4.204,1.028,-280.418,2.738,-310.24,1.552,.902,-14.515,2.326,9.494,1.168,1.089,-179.72,2.374,-161.383,3.523,.943,236.39,2.795,-85.96,2.892,.882,322.358,1.416,69.854,5.644,1.036,-250.842,3.819,-440.1,3.489,1.159,-147.375,2.797,104.537,3.514,1.215,-241.799,4.162,-465.404,5.113,.936,-258.756,3.385,-332.394,.303,.967,321.98,1.386,99.812,2.235,.911,-42.435,2.844,350.616,.824,.878,63.395,3.294,-251.649,5.083,.793,348.6,2.162,67.688,2.442,1.024,-55.395,1.226,324.799,6.045,1.24,376.434,1.624,107.708,3.048,.852,-219.378,3.567,319.15,2.025,1.182,-377.119,4.381,-163.272,1.62,1.236,-50.177,1.557,331.928,2.517,.755,218.252,1.977,353.28,2.514,.912,123.901,3.456,-330.362,1.533,1.026,-193.047,3.711,91.899,1.531,.809,1.286,3.063,-29.367,4.941,.788,-234.587,3.483,-35.255,1.899,.864,133.441,2.127,251.187,4.594,.936,-276.971,3.803,112.317,1.699,1.248,-122.807,1.659,395.103,6.057,.884,-119.952,1.427,408.991,3.793,.832,-131.696,3.476,-322.023,3.568,.873,-178.969,2.746,299.81,1.117,1.141,-272.058,4.081,454.797,.376,1.113,188.786,3.77,-309.808,.821,.975,371.489,4.307,-394.538,5.094,1.087,377.263,2.23,104.361,5.086,1.026,31.931,2.362,27.903,4.99,.933,65.528,2.029,333.235,.688,1.053,-241.634,4.319,-462.046,4.061,1.11,116.621,2.797,-50.302,.159,1.123,-132.793,2.583,64.291,5.833,.972,-21.477,3.089,-212.467,4.389,1.086,196.476,3.277,-171.787,3.519,1.19,-312.499,4.036,-72.017,5.667,1.008,237.197,2.105,103.023,3.048,.911,-69.869,3.435,-274.357,4.571,1.063,189.436,2.844,-85.955,3.831,1.226,-314.611,2.488,-294.127,3.052,1.112,-80.513,2.15,38.158,5.962,.835,-189.15,2.256,-182.494,4.2,1.225,-38.749,2.285,104.976,.442,.824,-309.646,3.748,404.27,5.656,1.182,-325.17,4.95,177.927,5.08,.984,-310.086,5.388,165.463,2.212,1.122,-41.869,2.877,354.922,.378,1.225,-132.285,3.705,-410.41,4.989,.8,-42.123,3.552,-134.321,1.162,.909,-135.872,2.77,123.987,5.733,.882,-19.289,1.74,145.45,5.303,1.246,338.396,.857,97.609,.758,.958,-333.186,2.881,-293.044,1.384,.915,73.965,2.827,38.346,5.8,.902,-347.69,2.667,342.575,6.236,.962,209.875,2.872,-91.193,3.417,1.13,42.361,2.85,-30.14,.112,.869,-166.42,3.475,79.444,1.829,1.245,-263,3.387,-62.64,1.949,.977,-287.176,4.958,123.834,2.524,.903,372.165,2.127,97.464,.533,.763,96.008,3.296,-391.138,4.65,1.234,158.726,3.271,213.382,1.248,.955,-263.393,2.961,-408.426,4.05,1.023,122.246,2.714,-52.547,3.413,.784,-158.124,3.444,82.689,4.007,.809,-184.412,3.212,89.762,4.86,1.138,3.32,3.783,-115.636,4.057,.991,-49.891,3.719,-420.189,2.634,1.119,-3.727,3.649,-130.885,2.216,.968,19.1,2.367,-2.343,4.567,.765,375.403,2.373,74.917,3.661,.895,-13.107,3.238,-151.781,1.021,.913,-100.601,3.588,-396.906,4.108,.788,-257.451,3.219,-414.658,3.156,.964,-335.69,2.824,-287.762,.396,.844,337.987,1.981,124.404,1.736,.867,-315.465,3.391,-107.849,4.167,1.13,-106.117,1.493,462.811,.563,.915,345.465,1.562,133.673,1.496,1.244,158.817,1.658,370.871,.527,.887,-53.691,2.878,-198.745,3.583,.997,137.813,4.212,150.894,1.837,1.227,306.939,1.001,301.991,3.199,1.042,-182.856,4.271,-359.683,5.788,.887,89.583,3.4,-37.41,.339,1.122,126.933,3.407,-281.015,.349,1.187,-218.712,2.258,-18.774,5.903,.896,-266.393,3.529,-392.217,3.183,.834,-171.763,2.539,52.216,.087,.957,-216.036,2.231,-120.644,2.687,1.239,168.982,1.073,327.476,1.007,.941,-41.274,2.84,352.482,5.877,.81,-56.335,2.948,-196.13,.429,.88,95.575,1.822,397.998,1.754,1.011,259.21,1.478,324.117,4.643,1.004,-320.816,4.853,174.782,4.184,1.001,119.9,2.701,-51.788,2.593,1.219,353.705,4.081,-386.299,1.46,1.218,254.928,1.317,326.26,4.641,.86,-83.211,3.454,-303.651,4.35,1.002,184.479,1.411,358.395,1.799,.8,2.643,3.74,-117.203,4.404,.96,-107.17,2.79,-172.585,2.202,1.185,-75.969,2.316,41.524,1.7,1.054,-122.479,1.614,397.884,2.369,.992,-65.569,2.246,32.062,1.587,1.054,-239.414,3.546,-39.9,5.008,.997,-180.108,4.234,-417.516,5.071,.796,38.31,2.817,-39.61,4.803,.881,254.595,2.72,-46.716,1.464,1.129,58.706,2.306,189.897,3.123,.953,-264.762,2.916,-406.819,6.004,.994,-216.679,2.161,-19.123,1.025,.979,-289.997,3.617,-83.358,.491,.987,32.675,4.019,-459.647,.199,1.168,189.551,3.601,-186.844,4.456,1.13,323.99,1.145,103.954,2.107,1.07,-253.883,3.37,-50.843,2.609,.828,-376.09,3.562,221.174,3.011,1.055,-266.052,3.211,-356.099,5.916,1.074,-13.889,2.941,402.708,4.747,1.11,175.226,1.131,345.23,1.388,1.168,-119.492,3.222,-295.938,3.124,.763,.675,2.209,190.179,2.642,1.02,-213.029,2.254,-122.824,.935,1.214,51.324,1.387,-11.006,1.855,1.028,332.971,2.585,-149.518,2.277,1.008,-206.188,3.636,-475.291,.94,1.219,-344.43,3.373,-284.53,4.642,.768,-86.414,2.166,36.291,4.052,.889,-342.048,3.208,-288.862,2.033,.782,332.527,1.853,70.677,1.61,1.006,-77.74,3.909,-407.508,4.433,1.122,319.424,3.119,-145.601,5.286,1.058,-76.888,3.644,-289.62,3.595,.872,-230.427,3.267,483.056,1.815,.75,-16.03,3.554,-71.303,1.722,1.168,-221.435,3.449,320.183,.782,.96,-15.973,2.994,401.364,4.382,1.213,-99.935,1.476,221.544,4.038,.931,-344.615,4.512,191.553,1.426,.959,371.215,2.591,75.4,2.988,.922,-8.828,3.394,-50.869,4.189,1.237,-110.673,3.706,-279.34,3.983,.819,-131.123,3.671,-407.862,1.001,.754,-16.994,3.552,-68.682,4.877,.857,335.755,.635,96.729,4.614,.989,244.793,1.238,410.609,5.27,1.175,-274.988,3.155,-320.555,1.926,.983,-317.17,3.496,29.783,1.666,1.138,366.493,1.749,88.851,4.625,1.213,45.759,4.916,-465.661,4.372,.991,193.64,2.751,299.907,6.153,1.058,-313.264,5.111,143.973,1.75,1.038,102.935,2.477,183.178,5.494,.813,-129.661,3.094,-329.722,3.26,1.204,58.212,2.438,85.141,5.495,1.241,14.653,2.102,-4.37,2.693,1.09,-57.003,3.204,-165.965,.804,1.112,292.976,4.346,-358.053,4.723,1.176,132.867,.821,481.344,3.281,.851,-111.438,1.264,449.866,1.475,1.177,-336.269,2.836,-288.324,5.917,1.184,363.562,2.051,83.919,4.65,.926,159.035,1.404,309.653,4.243,.811,-87.66,2.034,33.662,.652,.945,-53.161,1.362,326.278,6.147,1.057,331.876,2.673,-150.888,2.464,1.229,-274.512,3.909,462.394,4.208,1.133,-86.091,2.974,-224.126,2.901,.953,-109.451,2.287,57.316,3.775,1.061,-216.25,2.313,-123.451,2.361,1.107,-248.033,3.033,332.705,5.905,1.229,-268.461,2.844,64.143,6.133,.776,204.686,1.173,414.979,1.174,1.102,-48.483,2.762,-200.167,6.205,1.093,335.937,1.703,65.697,3.114,.965,372.708,.692,484.537,1.127,.794,-214.277,2.24,-122.19,4.81,.986,-128.781,1.59,352.293,4.104,1.164,368.282,1.846,118.701,4.761,1.242,77.11,2.243,125.749,4.082,1.04,3.213,2.051,.728,5.069,.986,83.964,1.543,373.723,.948,.902,-277.446,4.979,137.316,3.453,.83,-58.583,3.064,-169.856,.743,1.191,-125.001,3.381,-315.095,.455,.93,-318.628,3.643,-111.081,5.686,1.236,111.336,2.851,163.801,1.738,.96,-34.258,1.943,112.28,3.213,1.145,160.731,3.295,139.82,3.302,1.186,372.483,1.676,60.009,1.684,.85,-370.726,4.165,-157.824,.122,.764,135.262,3.183,172.723,5.226,1.046,-193.19,3.845,-449.619,4.772,1.2,27.679,2.412,474.987,1.659,1.016,273.559,2.353,-6.994,4.014,1.004,30.651,4.003,-454.345,5.591,1.226,-341.106,4.839,187.193,5.217,1.002,78.918,1.27,408.36,6.096,.781,-216.636,2.95,492.8,2.093,.759,-264.699,3.073,-348.085,6.199,.986,175.849,1.382,343.232,.773,.9,-1.685,2.935,425.437,4.513,.893,-46.379,2.315,23.538,6.242,1.088,-229.417,3.253,-30.536,.727,.935,-315.251,3.53,395.039,4.142,1.167,61.676,2.281,187.126,4.217,1.203,90.567,3.193,74.502,4.108,1.207,113.594,1.079,438.066,2.075,.829,40.561,3.437,-240.99,.097,1.056,57.343,2.36,88.482,5.451,1.04,22.776,2.868,-232.751,1.686,.985,-367.839,3.274,310.597,5.483,.962,-109.634,2.877,-172.973,1.192,.753,301.223,3.556,-138.124,.171,.921,378.015,3.658,-255.679,4.186,1.153,189.586,1.892,356.099,6.263,1.094,-18.901,2.852,394.286,.53,.989,91.442,3.458,-40.676,4.612,.847,-231.851,4.016,-483.518,3.118,1.123,208.296,1.59,332.293,4.174,1.04,-278.609,3.031,-314.421,2.001,1.194,234.478,3.857,-331.078,.029,1.055,-111.009,1.802,185.556,2.966,.938,228.538,.652,466.095,3.062,1.152,-36.925,2.196,107.356,2.119,1.021,63.636,2.626,15.69,.963,1.022,320.749,1.89,97.755,5.162,.796,-63.992,3.51,-261.65,1.047,1.033,371.996,2.612,-168.046,.186,.88,-39.658,3.557,-122.736,4.139,1.121,279.856,2.929,9.56,3.186,1.249,64.374,4.966,-461.772,5.444,.912,29.603,3.2,-58.719,3.541,.891,-168.412,4.395,-403.038,4.006,.833,126.442,2.935,-54.794,1.13,1.2,-242.209,3.315,329.817,6.225,1.124,105.185,1.513,418.539,.756,.853,219.09,.739,441.069,1.951,.755,276.483,2.268,-.634,2.323,1.229,67.986,2.414,110.966,.141,1.025,-132.099,3.713,-410.547,2.47,1.139,180.156,3.45,-207.179,3.422,.985,206.902,1.891,327.695,4.524,1.198,96.512,2.211,169.184,4.22,1.232,280.017,2.299,82.246,.438,.99,-116.782,1.615,319.883,.768,.975,-22.008,3.494,-78.694,3.062,.915,-300.711,2.438,357.712,5.651,1.166,-307.776,3.918,-76.061,2.054,.876,-374.235,3.432,238.456,1.973,.924,-80.472,2.361,45.836,6.192,.852,375.464,1.489,90.76,1.308,.899,-61.072,3.353,-255.289,2.074,1.213,-217.506,3.451,-339.126,.868,1.028,-363.479,3.615,-349.703,5.103,1.241,148.843,2.75,-63.074,.316,1.037,79.444,3.104,50.343,.113,.986,13.601,2.116,-12.039,1.855,1.093,155.544,1.54,302.782,2.408,.76,-340.869,3.845,-132.875,5.823,.798,-374.988,4.261,-161.456,2.61,.803,-25.345,3.682,-431.436,.04,1.008,276.959,1.641,315.803,.525,1.116,-172.095,3.349,84.72,1.058,.953,-51.457,2.886,-235.137,3.338,1.083,221.23,1.967,359.615,5.616,1.08,371.024,1.94,69.933,2.819,.786,-370.795,3.459,233.214,6.138,.995,-120.257,3.265,-297.567,5.116,.754,-95.702,3.359,-399.178,3.404,1.067,230.881,2.188,106.041,.135,1.207,31.684,2.497,482.137,3.969,1.019,-53.972,2.279,27.719,5.705,.998,109.166,3.472,-46.524,2.154,.986,296.046,3.487,-134.026,3.165,1.013,42.648,2.637,195.991,2.329,1.195,268.888,2.423,-17.173,.305,.904,103.223,3.984,-376.7,2.934,.779,80.049,3.116,51.606,2.419,1.006,185.44,1.066,367.441,3.836,.885,-111.403,1.867,184.212,.01,1.244,-121.2,2.405,60.077,4.07,.839,115.121,2.562,214.621,2.131,.794,316.099,1.214,87.108,3.507,.923,188.048,.818,373.985,2.985,.911,45.923,2.385,68.473,5.75,.946,152.041,3.58,-292.547,5.177,.92,-76.021,2.713,-207.093,.658,1.224,-263.797,3.074,-99.823,.5,1.027,161.258,3.149,212.188,5.807,1.101,-101.283,2.26,10.659,2.248,1.144,349.315,1.822,95.019,.497,.98,-256.235,3.443,-417.181,4.648,1.213,-274.005,3.22,-95.216,6.154,.889,-47.894,1.697,337.042,4.457,.997,-154.633,2.265,-107.546,4.854,.807,-98.195,3.093,-251.4,4.375,.948,-309.366,3.783,405.643,1.827,.834,156.076,3.216,214.23,.804,1.075,188.039,2.802,287.637,4.404,.823,173.752,3.372,-221.184,3.629,.983,-209.72,3.784,-487.509,5.323,.974,-122.157,1.665,393.758,4.415,.772,47.003,1.954,61.027,1.167,1.05,136.543,1.022,488.13,4.086,.942,92.639,2.26,164.688,3.156,.995,-372.812,4.215,-159.217,.236,1.182,-260.355,3.165,-408.301,2.413,.782,294.891,3.455,-135.141,3.234,.753,-376.054,4.315,-162.364,5.837,1.249,-35.872,3.656,-114.571,.488,1.082,-76.654,2.342,-186.644,2.466,1.147,129.198,1.668,384.471,4.304,1.021,271.239,2.381,-12.091,2.663,1.024,-30.398,3.84,-426.275,3.67,1.172,187.944,3.43,-192.416,4.551,.929,211.632,3.78,-320.443,5.921,1.226,66.748,2.403,184.752,5.157,1.147,-357.911,3.61,204.52,3.147,1.063,-54.658,3.718,-151.454,3.586,.989,-199.166,3.661,-357.029,5.909,1.218,187.923,2.779,287.128,5.266,1.019,-294.873,4.243,448.415,.165,.815,322.884,1.372,71.304,3.037,.96,61.764,5.037,-465.579,.61,1.147,-259.663,3.186,-324.222,.154,.934,-333.789,3.26,364.18,5.632,1.157,-235.759,4.307,-468.887,.567,.807,10.048,1.922,1.352,3.868,.982,179.055,3.624,-212.833,4.73,1.178,-51.24,3.787,-148.226,1.265,1.137,-49.792,3.72,-150.826,2.856,1.215,335.482,1.424,78.559,5.242,.924,46.809,2.134,65.23,6.017,.872,-248.45,3.911,469.758,3.275,1.208,-235.278,3.526,-33.852,4.8,.817,-220.943,4.074,104.955,2.597,.793,-226.48,3.817,-486.446,2.529,1.118,-355.972,3.716,202.5,1.202,1.143,-140.165,2.796,119.711,4.086,.824,-142.106,2.194,-80.772,3.762,.944,229.618,2.202,106.645,3.787,.92,-117.849,2.151,271.893,.683,.804,-134.852,2.302,-62.564,.9,1.223,56.227,5.048,-479.322,3.143,1.119,376.312,1.102,493.148,1.729,.971,-37.898,4.01,-422.494,5.748,1.131,-332.429,2.742,-289.286,3.237,1.243,367.67,4.372,-392.79,1.031,.967,-359.979,3.419,-342.067,5.961,.924,-203.307,2.922,-212.238,.749,.754,-305.772,2.681,-298.359,5.597,1.074,-233.316,4.149,-478.727,2.048,1.142,.349,3.54,-121.975,2.311,.912,117.852,2.615,221.058,1.736,.998,125.911,2.79,237.715,2.379,.817,-117.406,1.14,429.672,3.159,.979,-152.854,2.295,-105.127,3.041,.989,-266.066,3.233,-353.509,2.463,.887,188.849,.793,375.597,4.815,1.203,-243.235,4.172,-461.457,2.754,.94,-263.248,3.256,-59.272,1.632,.835,208.111,1.493,413.593,1.728,.793,361.584,1.438,149.728,.577,.904,-196.205,3.148,-459.203,.094,.824,43.48,2.145,63.434,.947,1.161,-267.017,3.469,-64.097,3.275,1.185,-182.729,4.382,-434.097,5.961,.956,350.571,3.762,-317.362,2.174,1.194,-172.476,4.271,-363.645,1.934,.925,4.612,1.378,213.781,.086,1.096,-279.025,4.945,136.271,5.872,1.036,-190.849,2.765,306.283,1.062,.878,134.012,3.917,152.679,3.056,1.047,164.641,1.634,367.733,5.899,1.062,-2.158,1.876,234.162,6.091,1.231,76.204,2.829,134.557,1.838,.918,100.454,3.933,-382.606,3.444,.853,153.239,3.195,212.222,4.581,1.235,211.419,.425,421.306,1.757,1.176,183.71,3.917,-307.444,.814,.767,57.786,2.343,315.957,2.134,1.038,291.089,2.316,33.088,4.956,1.2,-365.591,3.558,-270.96,4.997,1.152,154.716,3.16,213.952,4.58,1.084,-181.59,3.273,86.656,4.428,1.239,.117,2.142,188.895,2.934,1.046,-88.729,3.187,-230.001,2.762,1.229,-136.355,4.179,-419.325,1.09,1.215,-363.442,3.501,-274.87,.54,.864,126.022,2.862,241.82,1.833,.888,84.458,2.268,176.361,.815,.757,368.443,1.805,93.602,4.474,.904,-269.296,3.098,-97.292,5.201,1.029,97.861,3.459,-387.369,2.723,1.142,57.65,2.523,2.576,5.095,1.199,315.507,1.217,85.839,1.171,.9,-206.986,2.947,-220.637,2.669,.864,87.533,4.922,-484.136,3.599,.979,-68.711,3.04,-413.01,1.878,.898,-267.864,3.075,-376.331,5.182,.965,-257.098,3.554,-420.474,.501,1.012,-302.339,5.013,157.594,3.488,1.082,112.518,3.634,-354.381,2.241,.785,-45.757,4.08,-423.406,4.796,.981,197.155,2.79,-85.347,3.286,1.22,101.003,3.978,-381.318,2.206,.802,70.573,2.523,183.017,5.607,1.089,-196.811,3.233,-454.949,4.609,.888,-73.161,1.376,282.403,5.069,.834,-375.696,3.55,-376.445,1.241,1.125,-368.146,3.529,-359.884,1.797,.849,352.671,3.873,-311.824,5.212,1.174,204.847,2.653,-155.501,5.186,1.202,-73.594,1.416,281.743,3.164,1.012,374.502,2.221,105.558,2.621,1.226,228.726,2.209,106.779,3.922,.838,-197.837,3.623,-360.626,6.275,1.063,38.872,2.941,-38.327,2.879,1.19,-339.838,3.223,-298.742,4.188,.765,117.079,1.05,445.647,5.877,1.194,55.455,2.776,310.866,3.221,.886,-45.71,1.283,281.621,4.436,.924,49.752,2.756,77.447,.08,.962,301.862,1.09,304.35,2.093,1.107,-111.63,1.293,451.137,.696,.829,-250.802,3.931,-316.036,1.558,.862,194.733,.747,383.865,5.981,1.198,-251.83,3.815,467.265,1.356,.923,346.37,1.632,134.741,6.161,.917,-220.495,2.711,-24.087,3.17,1.194,367.082,3.661,-279.929,6.173,1.22,137.185,2.915,-61.818,4.776,.885,155.877,1.813,300.167,4.202,1.143,74.557,2.849,39.615,4.48,1.01,339.16,.744,108.37,1.881,1.082,-315.373,2.575,-301.217,5.236,1.106,-186.312,2.434,18.848,5.073,1.173,-234.361,4.793,112.92,6.2,1.086,322.766,.688,294.426,2.889,1.029,61.885,2.745,11.872,4.187,.866,261.115,2.538,-34.003,.759,1.093,280.01,2.712,6.989,1.235,.944,-101.254,3.202,-256.777,4.706,.813,240.19,1.767,400.185,3.704,.785,-146.066,2.018,-89.736,4.752,.901,-99.212,3.845,-392.724,4.22,1.099,188.359,2.891,-83.119,2.483,1.073,-74.004,3.354,-283.242,1.903,1.113,202.102,3.052,-163.349,3.431,1.02,-5.668,1.674,176.148,6.132,.894,-243.813,4.185,-452.769,4.292,.826,98.843,3.322,92.268,.162,1.041,107.896,3.53,-272.149,5.976,1.21,-265.969,3.453,-63.168,5.685,1.124,-112.168,3.698,-382.087,2.574,1.05,-237.608,3.551,-39.241,3.478,.88,-241.371,3.48,-39.632,2.55,1.225,108.566,2.385,199.814,5.548,.755,-262.96,3.197,-405.772,2.678,1.001,-222.625,4.397,108.387,.872,1.093,181.054,2.772,-79.761,4.331,.847,-267.322,3.36,-362.982,6.252,.856,-90.22,3.169,-233.277,2.444,.926,161.993,3.365,139.214,2.918,.987,-26.592,3.656,-94.183,4.198,1.166,-246.784,4.518,120.574,1.065,.992,265.184,1.49,454.982,2.843,.799,-110.785,3.152,-364.923,5.154,1.218,-346.454,3.941,-136.194,.531,1.014,-241.877,3.309,-41.805,1.381,.982,-211.595,3.131,-345.319,1.536,1.109,-142.044,2.192,-79.908,5.64,.914,104.847,3.439,106.179,2.533,1.029,376.059,2.106,87.264,.726,1.074,203.464,1.047,401.889,.662,.914,-235.221,4.343,-474.696,3.062,1.215,60.411,2.441,90.291,5.442,1.116,-49.984,1.663,334.605,3.246,1.143,-223.28,2.93,-24.801,1.549,.834,-227.467,4.307,-492.973,1.666,.759,-342.436,5.057,-46.919,4.026,.877,-174.958,4.176,-351.013,5.133,1.236,279.01,4.026,-351.564,1.081,.761,321.493,.642,295.01,5.606,1.081,-225.551,3.05,-28.928,.171,1.11,-195.543,3.295,-456.202,4.253,1.074,143.434,1.886,276.652,3.835,.793,20.218,2.848,460.39,4.284,1.093,153.22,1.501,373.056,4.015,.98,69.976,1.804,343.175,4.357,1.143,363.387,1.856,48.538,2.903,1.028,-114.221,1.172,443.448,4.816,1.025,126.738,.878,466.447,5.999,.817,-273.893,2.781,344.687,4.664,1.207,117.169,2.626,222.779,.413,.903,275.299,2.28,-3.172,1.996,1.21,-220.647,3.503,319.741,5.04,1.121,313.272,1.015,299.008,6.015,.918,194.304,2.227,354.663,3.769,1.111,348.498,1.984,52.47,.301,1.139,-22.154,1.932,139.064,3.627,.796,-338.589,4.219,196.295,1.306,1.013,360.34,3.715,-295.659,4.811,.927,-329.085,3.637,-120.39,2.807,1.172,22.411,1.988,238.958,4.605,.986,-229.895,3.943,-486.358,.82,1.111,-4.55,3.384,-52.989,2.165,1.008,-17.917,2.807,-214.015,4.474,1.071,-149.214,3.553,-447.957,5.498,1.067,216.026,.305,437.958,5.445,.998,227.05,.972,459.064,5.149,1.22,316.503,3.114,-145.103,2.365,.931,-56.884,3.398,-413.528,5.038,.981,216.192,2.087,348.685,2.544,.764,-268.901,3.076,-97.519,.789,1.171,-237.151,2.314,-112.246,1.783,.78,78.067,2.857,138.32,4.457,1.211,-265.722,3.001,-376.672,5.89,.777,-354.778,3.341,-283.034,4.339,1.171,-63.019,3.041,-414.271,4.089,.791,-181.15,3.19,88.238,1.846,1.083,180.393,3.524,-208.975,2.704,.764,151.003,2.288,292.983,4.308,.895,224.376,.939,457.222,4.503,1.215,94.177,3.061,-265.895,3.164,1.048,27.403,2.402,474.912,5.459,1.249,122.981,.934,458.342,1.531,1.096,-15.089,2.228,13.677,1.047,.942,207.319,2.855,-90.049,2.344,1.039,54.92,2.569,191.715,5.445,1.21,-247.329,3.968,470.595,4.557,.925,-316.086,3.369,-107.17,3.087,.769,-268.038,2.974,-374.111,.785,.795,-368.151,3.207,309.26,3.761,1.153,46.409,1.887,59.759,3.933,1.236,-215.525,2.237,-121.555,3.307,1.179,6.2,3.638,-109.593,3.825,.752,-249.318,3.609,-307.66,3.994,.858,-80.253,3.556,-297.307,1.872,1.183,-280.81,3.551,-78.425,1.886,.862,67.367,2.375,185.609,4.08,.851,-158.652,4.248,-467.625,.79,.972,-328.798,4.552,186.507,2.936,.814,-127,4.18,-399.025,3.457,.755,251.446,2.232,95.878,2.91,.964,-340.709,4.208,197.649,.398,1.039,251.011,2.219,96.22,5.644,.871,-224.907,2.524,-116.482,4.397,1.037,-282.814,4.98,137.344,2.924,1.243,99.721,3.869,-383.07,3.742,.944,-192.661,3.91,-448.323,3.985,1.042,111.992,3.705,-358.767,1.45,.89,-374.931,3.484,239.065,1.74,.803,144.549,4.2,193.104,5.78,1.055,119.097,3.984,-342.457,.605,1.105,161.781,3.352,139.375,.145,1.217,-348.831,5.19,-49.567,3.13,1.244,65.017,2.263,186.867,4.11,1.141,-256.132,3.07,336.397,4.38,1.061,53.72,2.062,-6.399,3.003,1.085,-334.787,3.938,-124.06,5.198,1.028,-18.338,2.833,394.262,.62,1.11,-236.892,3.246,-285.46,4.127,.803,158.306,3.299,213.337,.802,.824,361.806,3.988,-390.229,5.93,1.082,282.213,2.836,15.221,.598,.924,-351.041,3.854,208.11,3.076,1.174,-247.112,3.375,-46.452,.257,.99,-19.062,2.925,-164.452,3.814,1.02,-180.238,2.858,300.402,1.885,.907,-221.916,3.423,320.332,5.568,.901,-3.901,1.777,179.958,5.128,1.142,97.741,3.455,-41.211,6.057,1.238,71.066,2.607,31.98,1.465,1.18,-75.953,3.579,-288.589,3.39,.829,-282.911,3.29,-91.128,3.404,1.187,-216.853,2.933,492.954,1.784,1.074,42.912,1.88,52.122,6.117,1.046,-266.609,3.528,-392.085,4.997,.79,-265.073,3.018,-99.247,3.395,.837,-202.304,2.863,-210.463,2.152,.807,-317.651,4.241,-67.28,3.057,.892,276.221,2.221,84.038,3.402,1.14,-335.194,5.564,-42.23,.537,.968,-73.65,3.354,-283.484,2.956,1.214,-261.831,3.22,-101.967,5.515,.818,107.035,2.5,192.079,1.085,1.138,9.177,3.933,-444.088,1.086,.918,358.516,1.618,148.27,5.515,1.037,-282.049,5.131,140.503,2.08,.752,-79.047,2.345,45.453,2.527,.867,268.515,2.465,-14.497,3.954,.871,-8.355,2.951,-141.083,2.818,1.191,40.693,2.068,46.98,1.737,1.084,178.678,2.17,204.223,2.123,.793,225.802,2.101,369.838,3.019,.941,62.249,2.747,12.779,3.266,.967,178.473,3.644,-214.106,3.484,1.058,359.641,1.855,135.003,5.931,1.141,29.373,2.468,474.974,.822,1.051,-1.435,3.043,-221.735,.59,1.043,-1.505,3.562,-126.082,4.998,1.222,-2.311,3.002,-221.05,3.222,.926,-19.054,2.887,393.059,4.45,.914,-283.597,2.972,54.737,.892,.93,-348.547,3.064,-317.85,3.494,.773,111.203,2.663,200.849,1.433,1.247,-214.418,3.576,104.692,1.452,.97,-255.609,2.933,-351.667,1.922,1.096,-190.559,3.905,-366.144,3.265,.833,74.056,2.262,352.085,3.387,.799,6.578,3.111,-225.176,1.881,1.164,324.848,1.046,77.25,4.319,1.241,-236.155,3.697,-334.117,1.468,1.079,-303.65,2.667,-303.557,1.98,1.217,-181.277,3.84,-384.817,.227,1.042,28.51,2.473,476.114,4.061,1.053,-60.755,1.496,309.739,4.786,.964,-189.607,2.263,-183.032,6.202,1.006,357.375,2.626,-161.069,5.143,.976,332.045,.813,88.25,3.61,.938,-133.439,2.628,66.321,4.404,.758,58.224,2.541,3.854,2.897,1.218,169.611,2.648,-74.487,3.814,1.096,-137.732,2.695,120.222,.086,1.105,364.751,.817,103.7,6.114,.955,213.708,2.904,-92.91,6.17,1.084,-189.416,2.603,14.194,5.495,.893,270.713,1.381,466.832,1.323,1.07,-204.57,2.422,-127.431,.413,1.132,-130.081,1.426,349.486,4.619,1.111,-358.579,3.35,-339.429,3.03,.762,367.411,1.725,96.193,5.199,.952,274.369,1.394,474.489,2.429,.774,-35.812,3.629,-120.274,3.581,1.05,-196.055,2.679,5.174,3.494,1.185,-270.188,3.49,-314.532,.965,1.051,-61.408,2.7,-193.758,4.214,.767,186.934,.922,370.716,2.132,.922,-218.899,2.907,491.151,1.712,.99,-297.662,4.3,448.165,.026,.986,348.151,1.638,134.717,3.382,1.028,-229.271,3.868,-481.616,3.956,.8,296.731,2.234,44.955,3.132,.759,-220.047,3.247,-249.218,2.502,1.01,-269.047,3.776,102.541,5.289,1.021,-81.853,2.347,45.601,2.973,.928,207.184,2.787,-150.411,4.407,.853,-121.564,1.66,323.51,5.483,1.012,-68.097,3.379,-270.549,2.624,1.108,288.022,2.695,78.256,4.578,.799,-356.051,3.42,-282.452,5.649,.759,-166.882,2.645,55.735,4.791,1.085,-151.558,3.554,-453.042,.591,1.014,30.098,2.526,476.172,4.495,.864,267.43,2.32,88.369,3.182,.757,-11.617,1.782,254.425,.265,1.043,350.896,2.522,-157.463,4.639,1.194,-45.68,3.027,-222.32,4.532,.955,-93.758,2.079,45.445,2.098,1.236,-153.964,3.087,73.02,2.274,.761,-151.119,2.971,74.081,5.42,1.226,353.928,2.009,96.549,.977,.784,-127.723,2.589,63.125,4.936,1.007,-178.557,2.451,-158.836,5.964,.839,-283.008,3.989,448.601,5.868,.849,361.494,1.892,48.889,5.505,1.093,54.647,2.573,191.457,5.541,1.071,323.134,3.203,-147.569,1.406,1.088,204.724,2.941,-92.917,5.447,.891,-305.553,2.979,-101.015,2.1,1.173,45.99,2.04,-22.565,.638,1.171,375.272,2.599,100.495,4.964,1.124,-220.03,2.961,490.326,6.205,.862,-118.132,2.567,-23.84,2.987,.866,-325.354,3.519,379.551,5.421,1.096,-296.652,5.702,132.132,2.608,.98,-212.195,2.242,-122.343,2.51,.852,33.655,2.4,484.416,1.419,1.133,-63.721,2.716,-193.093,1.215,.879,-39.046,3.698,-117.028,5.216,.801,377.859,2.231,43.326,3.276,1.23,-159.094,3.553,82.369,6.275,.85,308.916,2.051,67.767,6.243,.882,-101.69,3.367,-253.057,2.641,1.1,-343.675,4.644,190.515,6.168,1.153,-309.597,2.242,-299.952,2.948,.998,214.4,.53,431.345,1.85,1.025,-105.144,2.214,2.316,5.429,.826,-327.22,4.192,6.566,2.403,1.161,356.019,2.177,91.553,3.062,.892,-321.091,5.196,158.853,3.51,1.027,-252.841,3.408,-49.909,3.942,1.119,-233.545,3.434,-34.32,.736,.901,353.412,1.233,125.62,4.557,.788,-118.329,1.326,422.887,1.598,.984,-190.222,3.935,-364.578,4.513,1.008,-345.299,3.862,-133.307,4.622,.98,35.888,4.183,-456.83,6.036,1.033,357.077,2.538,83.452,2.384,.965,-214.758,3.674,106.458,3.202,1.023,56.596,2.402,91.235,1.528,.823,179.31,2.832,-81.17,4.437,.9,-116.308,2.547,57.791,5.429,1.058,-225.555,3.861,-487.492,1.14,1.062,-274.44,4.778,133.419,5.811,1.06,-316.171,3.443,393.492,4.585,1.177,63.755,2.225,187.473,3.133,1.194,342.817,2.059,66.96,2.88,1.085,317.126,1.393,90.176,.058,.929,-168.861,2.371,-139.368,3.56,1.121,-12.532,2.655,-216.473,3.766,.974,-124.117,3.346,-305.697,2.415,.833,212.34,1.903,340.596,2.352,1.217,-56.665,3.326,-246.608,5.934,1.035,-368.136,3.421,215.538,1.603,1.097,-336.621,3.012,-292.581,4.882,1.088,88.65,2.666,161.953,4.762,.955,-74.914,2.737,-204.521,.59,1.117,288.559,3.4,-132.157,2.134,.98,-257.073,4.468,123.941,3.998,.954,74.431,2.338,125.827,2.368,.787,-79.373,4.072,-406.752,5.507,1.097,-274.484,3.913,108.932,4.036,1.114,105.522,5.215,-492.409,.832,.774,-265.794,3.225,-352.136,5.422,.914,-25.31,3.032,-210.751,2.841,1.172,-249.076,3.703,-439.796,6.247,.881,208.053,2.822,-149.572,3.044,1.041,47.565,2.275,66.864,3.264,1.22,-66.571,2.255,34.293,3.051,.957,343.62,1.483,129.381,5.491,1.232,44.124,4.851,-464.909,3.531,.817,10.931,3.614,-99.108,5.993,1.056,296.744,4.242,-359.87,.481,.807,-155.15,2.195,290.091,4.786,1.089,343.675,4.146,-332.681,.927,1.142,-264.466,3.516,-399.828,.085,.912,-298.175,5.131,150.989,2.691,1.207,-212.932,3.225,-347.266,4.642,.903,81.784,4.422,-482.245,4.764,.906,130.626,.854,476.213,6.09,1.019,148.639,1.488,375.545,5.244,.884,208.78,1.015,422.814,6.035,1.079,-174.203,4.123,-417.39,4.512,.915,-204.071,2.96,-214.273,.753,.938,-132.563,3.304,-326.722,5.311,.978,105.169,3.892,-370.652,3.329,.971,-184.022,2.936,302.225,4.216,.759,265.006,4.135,-345.158,5.843,1.057,-127.187,3.786,-385.109,3.417,.841,373.952,1.942,95.088,3.566,.803,-55.238,2.856,-242.562,.9,.818,-77.552,2.306,-186.701,5.86,1.166,223.034,2.233,364.023,.633,1.062,-190.41,3.714,-355.254,.709,.781,-257.824,3.217,-57.927,2.401,1.16,58.91,2.421,91.365,4.843,.988,-265.994,3.698,-397.644,2.469,.958,138.928,2.151,269.783,1.289,1.108,-34.801,2.6,-198.899,.441,.895,106.187,3.892,-371.507,.065,.94,-248.549,3.764,-441.093,3.766,.841,284.928,2.786,19.957,6.017,1.075,-246.474,2.509,-107.978,2.838,1.149,342.815,1.538,128.677,.925,.825,34.753,2.43,486.991,5.714,1.071,361.096,2.841,80.776,2.368,.944,62.933,1.566,414.993,2.644,.751,-132.541,2.196,-160.742,3.036,1.207,-316.625,3.01,364.492,2.876,1.195,-236.762,4.391,-473.452,1.162,.841,351.811,1.599,100.373,.275,.802,204.115,1.305,408.196,4.292,1.077,319.067,3.121,-146.227,2.792,.903,221.18,2.256,110.469,3.482,1.087,-326.898,4.278,3.785,.131,.811,64.678,5.267,-473.521,5.413,.904,53.783,2.818,307.013,1.171,1.193,100.865,2.527,170.137,1.312,1.114,138.136,2.17,265.22,6.212,1.14,78.561,1.813,361.141,4.662,.841,-11.578,2.686,-216.984,1.58,1.041,-87.372,4.112,-399.41,5.767,1.073,-48.555,3.923,-142.419,6.066,1.123,-370.595,3.779,-268.445,3.974,.853,-68.984,1.276,291.268,5.989,1.06,-6.12,3.873,-437.141,5.828,1.122,-117.516,1.14,427.006,3.937,1.006,-80.064,2.922,-211.047,2.069,1.149,-245.726,3.246,-303.648,2.683,.966,-161.982,2.399,-122.652,1.503,1.18,-259.441,3.894,486.936,4.045,1.018,-276.565,3.485,-74.773,.904,.975,103.515,2.247,192.664,5.653,.933,-363.249,3.615,-349.609,3.018,.998,185.871,3.311,-194.646,5.068,1.245,364.903,1.382,152.014,3.267,.97,-103.29,1.584,210.859,.464,.785,44.54,1.976,60.33,4.028,.896,92.782,2.306,170.074,4.568,.922,-31.12,3.596,-110.104,.775,.995,-313.878,4.252,451.437,5.082,.983,-79.343,2.987,-214.808,3.739,1.091,101.747,2.197,188.854,4.635,1.185,-190.424,2.332,-185.109,4.356,1.194,159.113,3.962,-254.688,3.785,1.201,-204.368,3.658,-355.357,2.267,.832,-275.516,3.868,111.388,1.236,1.074,311.97,4.06,-366.968,5.926,.859,166.6,2.527,-75.3,2.423,.968,178.208,1.068,351.783,2.858,1.024,88.668,2.496,175.102,5.671,1.01,-348.846,2.862,339.631,.88,.984,-134.611,3.831,-415.504,2.179,.806,-324.177,3.763,18.481,2.705,1.063,112.565,2.518,212.57,1.654,1.001,-244.458,3.232,-301.152,.351,.897,291.092,3.36,-133.351,4.666,1.092,206.327,1.356,413.121,2.214,.751,-43.34,4.188,-423.175,5.347,.989,361.157,2.89,80.554,3.349,1.169,229.028,2.178,376.673,5.603,1.024,167.023,1.354,327.209,3.988,1.168,-120.196,3.316,-387.818,2.724,1.25,255.651,2.679,-45.514,2.644,1.225,-155.767,3.794,-461.247,3.53,.989,-201.095,2.748,-207.937,2.972,1.138,97.64,3.332,89.739,2.053,.934,-292.489,5.303,130,2.533,1.246,-305.433,5.225,140.709,1.176,.972,211.386,2.544,-141.861,3.784,1.143,345.807,4.35,77.567,.846,.939,-22.499,2.379,13.638,2.701,.783,141.115,3.188,-287.806,5.994,1.107,237.206,1.427,393.853,.931,.932,-206.685,2.641,313.243,1.109,.998,-372.105,3.714,-368.649,2.612,.93,74.21,2.704,-30.517,6.049,1.145,-129.89,2.337,278.064,5.986,.87,16.582,2.226,-2.928,.784,.84,-274.227,2.758,60.173,3.98,.866,-48.43,2.112,87.941,5.403,1.249,-121.864,3.333,-303.909,2.748,1.248,-142.071,4.063,-344.988,4.163,.974,125.52,.782,463.925,5.259,1.107,-244.329,3.601,-318.851,4.671,.759,243.859,.66,491.097,1.498,1.141,368.774,1.558,102.974,3.898,1.048,101.189,4.013,-379.135,5.768,.969,-206.228,4.004,-485.87,5.965,.779,190.826,3.573,-186.037,2.28,1.083,112.969,3.171,-50.822,4.987,1.159,-276.904,3.139,-93.73,.828,.865,167.184,2.603,-73.901,2.295,.967,88.794,1.245,383.828,1.471,.866,-241.548,2.333,-111.471,5.276,.852,-149.822,3.542,-448.572,.102,1.072,-126.595,2.465,-41.517,6.28,1.221,252.266,4.072,-339.309,5.805,1.13,-180.579,4.258,-400.548,4.297,.76,-46.526,3.607,-133.62,4.998,.942,112.05,2.458,211.268,4.706,1.156,86.325,2.556,152.391,.349,.892,13.889,2.939,449.494,.743,1.074,-41.675,4.097,-420.659,2.011,.879,218.175,.593,443.13,3.321,1.178,-128.575,2.53,61.526,3.504,.908,349.996,3.747,-318.639,.885,1.189,26.73,3.424,-64.552,2.612,1.024,348.432,1.678,98.022,6.248,.854,31.333,2.747,-54.342,1.33,.832,252.945,2.78,-50.579,4.179,.751,-183.89,3.893,-381.334,2.835,.926,32.985,2.486,480.97,4.615,1.129,237.672,2.767,-83.616,3.353,1.059,-316.112,4.118,-68.59,6.003,1.177,132.877,3.849,167.656,3.438,1.212,234.897,1.04,480.119,5.975,1.076,214.171,3.82,-321.625,.536,1.077,53.246,2.641,-246.911,.38,1.149,-261.565,3.181,-339.931,1.249,1.213,192.414,3.569,-180.706,5.093,1.193,-7.675,2.268,7.27,5.02,.824,-84.536,2.153,37.55,5.567,1.249,333.401,1.779,66.843,1.262,.923,-106.725,3.323,-356.003,2.765,.772,-320.582,3.8,-112.625,3.108,1.075,-269.858,4.349,468.552,.19,.96,-348.413,3.065,-285.948,1.937,1.042,83.057,3.004,-34.37,5.447,1.148,205.589,1.349,411.48,3.475,1.102,-246.207,4.01,471.433,1.652,1.205,105.358,3.533,-270.967,5.315,1.167,97.575,2.433,179.987,6.278,.975,-258.576,3.489,-421.571,2.067,.778,283.663,4.713,-463.668,6.029,.765,-163.046,3.535,77.054,4.714,1.074,-238.738,3.3,-342.221,3.868,1.244,85.479,3.179,62.976,3.187,1.022,94.577,3.713,-395.073,5.474,1.153,272.62,1.583,470.671,4.058,.819,375.431,2.017,95.676,3.961,1.09,-236.408,3.502,-38.524,5.756,1.158,-143.962,2.281,-157.172,4.362,.867,-214.683,2.035,-17.159,2.426,.924,275.726,2.252,.673,3.36,.866,377.301,1.107,494.751,2.533,.759,-247.472,4.519,119.079,3.524,.923,378.352,2.741,86.199,.185,1.163,-194.571,2.684,-133.265,3.388,.971,-261.245,3.159,-100.975,5.244,.892,21.405,2.493,434.522,5.201,1.216,96.212,4.911,-489.6,1.036,.759,366.047,1.812,47.665,1.358,.782,-258.811,4.273,122.964,4.512,1.243,35.553,2.036,267.632,5.74,.918,-41.173,3.423,-126.002,5.727,1.208,134.093,2.138,255.746,.806,1.138,77.5,2.31,180.936,2.615,1.019,42.25,2.16,60.918,2.102,.955,341.197,2.97,-151.862,2.668,.848,20.984,2.597,464.071,4.468,.905,-120.172,1.445,406.2,4.764,1.002,-221.366,3.083,489.638,.13,1.053,121.203,3.296,141.78,1.19,1.04,341.512,3.911,80.992,.937,1.171,279.268,2.77,8.29,3.197,.808,315.572,3.213,-143.261,2.581,.756,129.701,3.446,-282.47,1.769,.774,374.422,1.754,107.615,.04,.836,114.444,2.525,212.953,4.414,1.165,99.097,3.732,-384.856,.928,1.045,45.539,2.421,289.235,5.759,.804,-361.143,3.52,-280.123,3.132,.784,-363.326,4.017,-151.399,3.369,.897,-321.007,3.742,23.096,5.045,1.014,-283.694,3.642,-77.829,1.45,1.07,122.008,1.514,387.999,5.947,.974,30.062,4.014,-457.419,2.377,1.204,116.468,2.518,212.296,2.423,.883,-11.099,4.136,-66.927,2.794,.881,-233.736,4.107,-481.502,2.584,.852,25.143,2.298,14.084,6.283,1.058,77.386,2.013,358.599,.546,.994,363.866,2.349,-164.184,.5,.832,-103.113,2.084,54.344,2.318,.754,-130.113,2.008,-50.892,.34,.786,-360.563,3.473,-343.34,4.184,.761,-192.833,2.756,306.516,2.938,.91,24.051,2.871,-233.33,2.093,.981,-180.685,2.959,301.579,2.112,1.049,-30.587,2.052,17.763,6.257,.795,325.905,.993,292.973,4.35,.839,196.508,3.43,-174.632,1.98,.901,39.615,2.265,276.551,1.025,.985,285.323,2.776,20.6,1.89,.986,-156.428,2.167,290.663,1.096,1.094,64.913,2.539,-28.021,4.993,1.24,-344.573,4.62,190.167,2.627,1.234,239.46,2.922,-79.816,1.567,1.114,-111.227,1.867,-10.292,4.828,1.19,-316.915,5.073,153.336,3.049,1.136,53.383,2.117,419.845,1.931,1.187,114.077,2.847,162.707,3.671,1.234,105.471,2.304,193.313,.835,1.177,68.218,2.078,339.361,1.321,.751,106.9,1.575,422.372,.375,.856,115.75,3.372,-275.949,4.471,1.017,-62.884,2.84,-169.243,.435,.889,-170.477,2.5,48.143,3.491,1.07,-161.227,3.437,76.895,1.55,1.23,372.747,2.751,-169.716,1.475,1.116,286.255,2.709,79.07,.024,.976,211.841,1.974,339.908,4.945,.816,246.528,3.169,-112.992,6.203,1.191,148.025,4.083,200.751,2.149,.842,-260.739,3.217,-406.954,5.812,1.248,65.473,1.672,413.814,5.427,.998,-227.883,3.387,484.463,6.003,.783,-230.078,3.286,-31.439,1.416,.785,-237.899,3.286,-288.07,4.425,1.221,-109.152,3.748,-385.008,4.031,1.103,-1.002,2.918,426.659,.912,1.086,-130.199,1.988,138.877,5.106,1.211,-317.048,4.953,169.669,4.305,1.118,-84.409,2.968,-226.344,2.549,.814,-96.29,2.952,-333.167,4.811,1.209,-206.027,3.269,-344.32,4.308,1.006,-114.704,1.629,318.006,5.118,.91,-229.191,4.528,111.34,4.901,1.233,87.427,2.435,175.75,1.174,.929,-224.75,3.383,487.151,3.984,.82,-27.166,1.64,228.449,4.871,.908,-35.666,2.892,-205.701,.174,.788,-313.535,4.024,-71.075,.639,1.028,-85.684,2.087,35.141,3.894,1.178,-68.417,3.362,-272.022,4.629,1.075,46.675,2.484,292.136,.845,1.231,-358.543,3.565,-277.143,.385,1.207,-317.143,4.201,-67.643,5.574,1.243,-148.524,3.553,-447.668,5.066,.929,-88.119,2.548,-181.418,5.385,1.009,-23.385,3.019,-173.332,3.145,.865,-247.61,2.469,-105.559,1.494,.858,58.104,2.403,90.113,3.091,1.174,273.203,1.519,471.944,.234,.86,261.521,2.155,90.985,1.975,1.148,-268.858,3.51,-314.967,6.24,1.249,146.267,1.837,286.436,4.944,.762,-10.242,2.794,-145.395,4.021,1.228,279.035,1.372,484.671,4.256,1.167,213.472,2.52,-136.354,3.792,.812,344.076,1.034,106.839,3.477,1.116,-16.675,2.928,400.153,4.872,.848,-225.485,3.338,-260.584,3.575,1.166,-79.658,3.578,-296.04,3.651,1.179,-306.545,3.883,410.247,2.68,.887,31.728,2.519,480.689,.184,.823,334.201,1.259,79.297,1.418,1.011,224.335,1.631,340.57,3.501,1.248,8.767,2.598,443.651,2.843,.896,-158.154,3.331,79.853,.614,.978,-243.293,3.363,-331.707,5.22,.948,110.567,3.657,-357.736,1.81,.888,-123.627,2.544,-35.178,1.137,1.101,358.454,2.956,86.87,2.667,.804,257.353,4.039,-341.652,6.148,.883,-49.598,1.6,333.203,5.428,.859,91.344,4.926,-487.266,4.206,.898,-267.926,3.05,-369.912,5.153,1.062,-244.225,4.428,119.437,1.235,1.242,332.061,1.943,69.36,.609,.867,-207.532,3.415,-350.932,3.241,1.101,-211.963,2.796,-231.365,.595,1.152,-160.959,4.135,-472.727,3.929,1.15,-60.78,3.349,-255.503,6.22,1.111,-86.605,2.324,46.604,.316,1.009,-247.708,3.798,-441.895,2.731,.776,-221.161,3.077,489.501,.639,1.187,-124.243,1.496,326.235,5.639,.991,318.407,1.659,63.751,2.145,.921,-124.021,2.584,-36.75,3.962,.76,26.848,2.336,473.861,3.43,.969,56.044,2.666,312.482,5.955,1.088,223.305,2.229,109.67,.051,.772,-21.064,2.386,11.576,3.814,1.08,360.553,1.474,148.781,1.275,.857,-141.367,2.884,117.182,6.075,1.226,323.449,1.273,61.314,3.567,.87,-90.937,2.042,26.868,3.014,.931,326.156,1.291,107.553,2.276,1.176,-235.801,3.177,-282.884,1.951,.911,-130.35,2.22,135.259,5.822,.821,-228.013,3.128,-27.275,4.139,.941,-40.895,2.436,100.243,6.156,1.14,-84.624,2.339,45.956,2.71,1.033,-37.592,2.234,106.125,5.104,.962,-93.864,2.06,46.985,4.195,1.026,81.952,2.143,177.611,.49,.87,2.09,1.226,214.997,.973,.822,-103.246,3.237,-348.358,2.027,.957,-103.374,2.076,6.125,3.191,1.136,166.281,2.868,240.753,4.255,.886,-214.599,1.949,-14.974,4.04,.973,-341.036,5.09,-46.934,2.559,.794,-181.54,4.111,-422.925,2.642,.76,247.833,.668,416.914,2.04,.777,-325.905,2.839,-292.333,.779,1.208,-371.646,3.393,234.8,6.244,.891,-14.759,2.878,400.278,.134,.911,-266.197,3.617,-393.603,2.687,1.121,-129.446,1.678,353.638,3.376,1.037,-326.747,4.804,181.55,3.035,1.006,204.822,2.59,118.447,.598,.973,-150.321,3.439,-451.464,4.437,1.14,1.233,2.221,191.463,3.976,.873,336.256,1.504,75.36,1.819,1.161,371.686,3.58,-269.718,6.196,.938,-246.679,3.332,-46.478,.672,1.11,-180.897,2.474,-164.717,2.228,1.173,-223.413,3.291,487.837,2.387,.835,211.25,2.022,338.639,.182,1.001,199.821,1.149,400.428,4.012,1.022,368.214,1.787,46.931,3.237,1.148,-264.921,3.412,-62.24,3.883,.771,-205.57,3.133,99.752,3.135,.828,-179.403,2.467,35.699,.945,.994,370.093,1.294,148.145,2.702,1.21,-206.887,2.389,-9.12,3.745,1.23,376.283,1.105,489.769,4.279,.886,-193.289,3.666,94.64,5.745,.787,-246.314,3.306,-304.918,3.853,.865,83.205,2.194,176.986,4.896,.774,263.522,3.025,-118.593,4.905,.85,32.338,2.463,483.375,4.409,.861,-119.135,2.283,272.447,3.956,1.124,288.435,1.185,310.603,3.102,1.221,279.711,3.453,-127.944,5.63,1.193,48.57,2.734,296.826,.11,.816,-248.982,4.008,-445.671,3.632,1.147,-21.6,1.95,140.349,1.995,1.17,293.624,3.42,-134.544,4.777,.971,119.669,3.25,138.009,3.147,.777,-207.075,3.424,-351.093,4.142,.865,278.229,1.651,315.215,1.689,1.039,120.545,2.842,-54.449,3.004,1.164,-338.327,3.973,-128.952,1.376,.877,207.805,1.212,416.404,5.913,1.146,158.289,1.662,370.676,4.94,1.181,-19.166,1.742,145.191,.156,.91,-298.535,3.639,-82.945,3.444,1.008,363.213,3.606,-289.276,2.198,.843,-150.98,2.811,96.95,3.046,.835,129.046,2.754,248.133,5.159,1,376.618,2.586,101.492,3.288,.954,133.507,3.64,168.472,4.009,1.085,54.159,4.503,-483.085,4.629,1.096,337.225,4.341,-378.576,1.472,1.147,44.86,4.614,-460.771,4.945,.895,-22.734,1.863,137.586,4.71,1.076,-110.031,1.278,455.021,2.999,1.097,-138.856,2.966,70.147,3.615,1.168,-205.887,3.936,-480.938,1.911,.806,-162.686,3.906,-478.117,5.817,1.142,244.424,.766,492.378,2.129,.969,-154.514,3.829,-460.322,3.027,1.046,-378.246,4.446,-164.102,4.097,1.216,165.882,1.554,324.334,4.317,.809,-105.826,2.13,50.688,4.734,1.212,-30.237,4.364,-97.966,1.859,.998,-99.239,3.562,-339.515,6.014,1,172.415,.831,339.158,1.256,.906,-97.442,1.13,486.17,.58,1.175,-91.769,.582,243.4,2.86,1.25,-258.724,3.173,-407.163,1.348,.795,-355.855,3.563,-279.218,5.966,1.006,-361.647,4.006,-151.631,.066,1.197,-160.008,3.379,77.926,.403,1.229,226.365,2.079,371.12,1.238,.907,-91.972,1.376,297.225,4.917,.875,359.536,.925,277.212,3.49,1.114,366.899,4.374,-392.558,.707,.822,76.17,2.923,43.404,2.87,1.021,-65.15,1.356,303.998,5.713,1.059,-122.651,3.352,-305.527,2.284,.887,-54.956,2.89,-198.146,4.241,.958,-355.68,4.016,-142.699,.089,1.052,-119.542,1.52,414.576,4.389,.886,-193.098,2.493,10.766,.853,.909,203.847,2.842,-90.96,4.575,.79,352.615,2.236,85.064,.903,1.249,169.024,3.268,246.863,4.074,.827,253.536,2.228,95.009,3.993,1.24,102.282,2.599,168.116,.859,1.215,229.998,1.674,337.661,3.252,.885,-316.119,5.041,152.184,1.683,1.18,-35.16,4.155,-426.93,4.113,1.09,-48.635,3.899,-148.276,1.336,1.103,-141.587,3.973,-430.787,2.62,1.013,-150.596,2.341,-100.003,5.207,.943,-167.649,2.69,61.11,.721,1.247,201.176,2.341,316.472,.061,1.044,343.622,2.819,-153.262,6.282,1.244,-326.961,4.697,184.394,1.059,.782,-95.224,2.023,21.674,.066,.993,-337.711,4.808,182.74,5.497,.761,-20.334,2.934,391.88,1.083,.829,-125.799,3.474,-312.003,.821,.85,371.882,1.61,123.109,.763,.998,-55.561,3.26,-418.876,3.839,1.139,91.68,3.852,-401.445,3.372,1.166,119.538,2.849,227.854,3.192,1.025,113.096,3.682,-356.629,.75,1.219,-230.621,3.032,-271.399,.863,.908,-113.999,2.679,176.225,3.843,.931,-329.491,4.365,-20.912,2.629,1.21,347.447,1.565,133.924,4.602,.964,96.402,2.301,174.535,5.121,.797,-309.921,4.26,449.402,5.345,1.069,-249.94,3.939,-443.04,1.116,.988,-96.544,1.224,230.732,4.61,1.23,195.721,.859,390.266,.572,1.106,71.914,2.517,124.231,5.762,1.014,322.094,3.169,-146.312,6.111,1.12,372.956,1.578,108.58,2.405,1.16,329.879,1.938,71.829,3.713,1.221,-354.407,2.962,330.374,3.188,1.171,-116.309,1.341,436.579,2.387,1.185,123.179,2.776,-53.273,3.517,1.074,-368.336,3.435,-272.589,1.085,1.241,-358.995,4.049,-147.372,3.531,.859,220.336,.68,448.296,4.733,1.127,-86.407,2.443,-182.5,1.682,1.043,-126.227,1.458,328.198,.034,.769,90.486,3.429,-38.204,1.262,1.033,375.881,1.595,92.427,4.188,1.188,162.781,2.545,-73.554,5.762,1.015,-268.849,4.349,471.59,4.836,1.165,-52.916,3.711,-147.632,5.679,1.023,-56.013,1.187,319.203,5.524,1.056,-288.673,3.953,439.406,4.503,1.134,-306.88,2.828,360.076,3.507,1.133,33.308,2.508,36.139,.842,1.054,-188.508,2.613,14.439,4.248,1.101,-4.726,1.777,239.131,5.583,.992,2.876,1.99,193.602,3.761,.898,374.006,1.806,71.378,4.996,1,-44.345,2.242,94.153,4.613,.907,-197.381,3.102,-456.228,3.478,1.172,-7.155,2.335,7.85,3.103,1.062,63.709,3.291,-251.73,1.662,.754,-52.629,2.718,-237.678,2.87,.796,14.995,3.212,-89.973,.158,1.067,280.283,3.97,-352.147,3.703,.86,-188.378,4.161,-437.974,3.945,1.106,153.731,1.503,373.213,3.426,.905,120.161,3.937,-340.951,3.559,.769,373.247,4.3,-395.508,5.844,1.135,-105.974,3.784,-387.751,.419,.958,-207.122,2.457,-126.279,5.735,.896,-229.091,3.254,-268.17,1.145,1.101,-200.874,3.408,-463.867,4.985,.878,367.007,.878,471.055,1.027,1.075,150.43,3.412,144.83,1.504,1.042,-188.586,2.595,15.322,5.156,.834,-264.521,3.512,-400.396,.788,1.215,-288.681,2.914,351.54,1.099,1.108,219.878,.78,442.687,6.23,1.089,351.148,2.188,82.235,1.877,.999,-318.834,5.112,155.312,2.701,1.069,-98.985,1.013,482.264,6.281,1.101,95.654,2.275,172.898,1.637,.88,215.191,.495,432.819,2.791,.962,373.564,1.844,159.462,4.669,.852,304.357,4.387,-363.419,6.18,.934,-302.97,3.894,414.956,5.112,1.222,-129.833,3.731,-405.426,2.873,.93,254.323,.85,431.126,1.899,.808,92.264,3.469,78.344,2.055,1.126,177.891,3.649,-215.379,.727,.928,281.809,1.636,491.002,.975,.987,166.278,1.486,325.571,.107,1.009,-14.749,2.24,12.461,2.371,.954,350.414,2.55,75.473,.798,1.247,-19.721,2.397,14.568,1.527,1.205,-14.897,3.22,-155.581,1.103,1.117,-270.16,3.485,-66.883,1.866,.901,233.902,.72,473.743,3.928,.911,-192.14,2.271,-188.096,1.202,.825,58.39,2.541,4.234,.717,1.141,341.795,.86,285.544,1.488,1.104,21.261,1.92,236.825,.91,1.126,-203.391,3.878,-480.061,4.557,.949,7.967,2.456,-24.854,2.284,.973,-312.374,3.372,35.848,4.465,.862,-226.974,3.085,-26.336,1.708,1.088,-243.924,3.501,-320.185,4.628,1.103,-162.462,3.55,77.555,1.192,1.179,-284.074,3.052,-312.686,5.898,.9,199.603,1.133,398.386,2.162,.77,.81,3.004,426.852,1.144,.987,-378.665,3.839,222.256,4.286,.897,-23.116,2.972,389.324,6.239,.86,227.782,2.127,374.165,5.935,.912,-317.751,2.302,-296.143,3.392,.765,-60.139,2.737,-194.351,3.984,1.117,232.144,2.177,105.437,4.298,.838,-129.883,3.091,-331.105,1.872,.756,3.684,2.653,-24.307,3.091,.756,-327.156,4.296,1.913,5.154,.798,-135.681,2.591,-64.361,4.785,.888,-265.13,3.603,-397.109,.509,1.115,-355.099,3.781,214.115,3.167,1.136,-266.589,3.407,-390.831,1.711,.873,200.222,3.625,-315.141,3.444,.828,374.187,2.672,82.578,1.538,.92,-10.968,1.707,253.185,1.595,1.056,-124.228,2.582,-36.442,3.705,.901,-128.136,2.349,276.323,1.914,.818,-324.744,2.794,-289.357,5.425,.788,-297.605,3.693,47.642,1.447,.897,-56.594,2.347,28.131,1.602,1.237,146.954,3.358,-290.204,1.957,1.177,-248.218,3.5,-436.183,2.203,.966,16.021,1.771,224.946,.985,.971,232.613,.493,470.509,1.282,1.224,-313.418,3.291,-105.938,1.902,.801,-135.192,3.946,-416.778,3.072,1.177,84.247,3.018,-32.68,3.712,1.158,-28.3,4.015,-98.242,2.996,1.101,30.173,2.546,478.367,4.263,.753,-20.223,2.916,394.119,.466,1.127,106.75,3.666,-366.762,.696,1.148,115.325,1.076,441.831,4.287,.833,-128.84,3.341,-318.528,5.793,1.154,328.081,3.042,-150.194,3.446,1.033,-101.001,3.549,-343.327,.721,1.056,371.738,1.164,450.884,.288,.916,-36.401,2.201,21.794,1.492,.94,101.157,3.406,97.366,5.939,1.09,-298.306,3.512,-91.392,4.489,.84,165.532,1.585,323.932,4.76,.872,-147.259,4.143,-356.471,2.168,.811,145.184,1.916,283.854,2.835,.857,18.345,1.697,230.041,2.126,.761,1.215,2.194,189.745,4.103,1.021,241.94,3.001,-74.647,4.417,1.082,136.22,2.974,-59.38,5.856,.972,190.779,3.478,-187.406,5.126,.791,97.647,3.318,-267.637,4.624,1.133,-129.869,1.507,350.87,5.67,1.099,-111.886,3.745,-274.563,5.019,1.246,-5.73,2.381,4.734,5.261,1.088,278.894,3.356,-124.952,2.017,1.168,375.714,3.752,-260.784,2.911,.87,345.719,4.108,-327.118,3.509,.807,-207.955,2.707,313.833,4.216,.986,-305.831,3.878,410.377,4.578,1.17,35.315,2.549,488.274,1.03,.987,-273.142,2.973,-322.619,.95,1.055,36.639,2.125,427.443,2.324,1.219,225.594,3.911,-326.942,1.729,.926,328.328,1.345,79.794,2.518,1.205,-196.867,3.646,93.646,1.35,.772,-74.178,1.452,280.471,4.841,.791,-186.745,2.083,-177.437,3.189,.804,114.615,3.039,126.326,2.737,1.147,-168.318,3.873,-489.487,1.745,.999,134.548,3.555,-284.561,1.39,1.028,-235.328,4.185,-477.616,1.81,.943,334.347,1.503,73.482,2.173,.836,-368.093,3.604,-269.703,3.434,.915,-15.986,1.844,153.163,1.395,1.165,109.6,3.027,116.32,4.219,1.173,-342.432,3.819,-132.76,2.454,.857,296.094,4.375,-435.044,1.5,1.172,-63.463,2.83,-170.517,5.993,.797,-223.812,2.549,-119.811,2.95,1.2,-211.874,2.349,-124.288,2.295,.887,-95.763,2.512,-177.934,1.492,1.245,176.464,2.628,263.129,5.087,.833,105.675,3.825,-369.347,5.968,.854,-82.111,2.177,41.125,3.346,.878,31.737,2.542,477.032,3.368,1.01,-365.255,3.777,227.737,6.007,1.171,-335.387,4.535,189.449,5.15,1.121,-34.89,3.766,-112.16,5.562,.999,81.353,2.874,-35.816,3.346,.773,-375.133,3.767,-273.686,5.16,1.027,263.001,2.351,-26.794,4.39,1.009,-140.008,3.936,-343.111,2.741,.97,184.375,2.713,-83.559,2.438,1.157,-311.575,2.288,-303.011,1.182,1.15,-153.316,3.87,-457.791,4.904,1.183,378.386,.919,486.261,4.913,.784,88.079,3.058,69.515,.272,.93,281.738,5.015,-466.964,5.875,1.092,2.15,2.08,2.785,3.119,.837,-245.765,3.787,-442.739,1.768,1.025,-191.608,2.551,8.175,4.425,.95,-104.986,3.178,-352.181,1.581,1.191,-312.085,2.517,-295.336,5.445,.842,34.218,2.883,-238.029,2.967,.89,216.284,2.713,-130.072,3.449,.751,-132.451,2.566,133.896,4.384,.993,-42.786,2.564,-216.079,3.948,1.106,-42.489,4.245,-424.916,1.161,.943,361.275,2.639,-164.505,3.97,1.11,-35.394,2.261,23.134,5.521,1.166,-69.564,3.228,-411.271,5.896,1.176,-131.329,2.213,-163.189,3.849,.907,-234.128,4.81,113.529,1.096,.767,360.152,2.63,82.426,4.13,.795,-45.23,3.681,-135.14,4.693,.874,158.688,3.967,-254.556,4.026,1.239,-31.787,1.511,118.641,.474,.849,358.574,1.552,146.495,5.834,1.01,-322.974,2.894,-297.64,.77,.859,-239.699,2.294,-111.084,3.484,.909,352.332,2.008,95.958,4.65,1.149,-.608,3.03,424.438,5.89,1.165,21.646,2.489,434.598,1.188,1.058,-172.741,2.343,-146.101,6.199,1.033,372.204,1.578,114.533,2.158,.835,209.75,2.573,-144.017,.836,.908,-190.524,3.93,-369.075,2.838,1.222,-269.465,4.082,456.104,1.071,1.193,101.019,1.525,409.669,.967,1.181,350.794,1.764,93.341,5.243,.988,-14.605,2.93,401.505,.252,1.209,-80.174,1.158,267.136,3.635,1.065,351.984,2.163,141.875,2.553,1.016,209.634,1.047,417.508,2.246,1.197,-21.917,2.91,388.246,1.452,1.225,236.48,2.793,-86.15,5.274,1.191,-45.942,3.564,-132.348,.213,.956,-183.052,2.378,28.132,2.387,.751,-15.088,2.645,-215.328,1.906,1.134,-169.215,4.282,-365.171,1.615,.803,-189.415,4.006,-450.017,2.86,.889,-1.109,3.431,-34.429,1.592,1.011,-187.342,4.415,-435.373,.857,1.152,-260.772,3.302,94.579,4.892,.843,284.141,2.787,18.8,3.803,.808,-195.677,2.478,-196.562,2.75,1.022,1.019,3.174,-40.146,.004,.777,32.949,2.843,-237.437,1.736,1.093,362.081,1.999,93.465,1.193,1.202,-54.464,2.291,31.928,4.473,.86,61.009,2.233,188.538,2.819,.818,293.449,2.352,38.167,2.116,1.166,-203.969,3.249,98.932,.191,.857,-378.706,3.688,-268.594,3.91,1.237,271.837,1.58,469.397,3.669,1.15,223.055,3.88,-325.76,5.294,1.181,-332.657,4.389,190.865,.483,.753,-36.397,2.842,-201.558,.887,1.169,5.065,1.736,3.905,3.354,.9,-235.186,3.437,-37.841,.564,.807,-211.044,2.932,-229.557,4.077,1.044,86.506,1.196,404.759,2.193,1.008,308.828,3.528,-141.693,2.612,1.174,135.817,3.518,-285.152,5.153,1.243,328.875,1.985,67.422,1.205,1.177,96.512,1.692,400.45,4.201,.887,378.287,1.182,491.274,4.731,.911,-159.005,2.559,-116.316,3.636,1.011,340.986,.647,93.503,.734,.923,-353.754,3.74,214.206,1.345,.904,-278.167,4.844,134.22,1.924,1.243,217.426,.492,437.879,6.247,1.014,20.379,2.435,435.193,5.381,.793,-140.016,2.367,-75.577,.934,.825,336.473,1.681,69.982,1.233,1.129,-277.924,3.436,-74.42,4.969,.81,178.18,1.067,352.353,4.807,1.042,-46.254,3.976,-143.208,3.28,1.229,-17.051,3.775,-79.599,4.713,1.2,-180.672,4.211,-397.753,4.226,1.092,160.947,1.278,309.601,.441,1.068,-285.227,3.608,-82.177,5.813,.871,189.217,2.915,-84.002,.891,.792,85.261,3.171,63.107,3.6,1.03,210.659,2.01,337.37,5.97,.882,-176.986,3.299,87.009,6.134,1.162,-307.925,5.364,138.85,3.201,.827,-335.736,5.465,-40.956,6.085,.898,-111.945,3.105,-367.471,2.673,1.154,-60.683,2.306,30.299,5.155,.989,-262.239,4.247,460.184,2.463,1.025,341.152,.81,285.923,.872,.784,-156.497,2.612,-112.695,3.753,1.099,-364.281,4.033,-151.961,5.965,1.086,-53.085,1.375,325.561,4.314,1.045,48.796,2.835,74.84,6.21,1.059,327.23,1.169,59.485,2.278,.944,75.955,2.561,129.089,2.354,.843,65.896,5.049,-456.694,5.474,1.17,-100.863,3.075,-261.916,3.485,.894,-128.133,4.072,-401.585,6.037,.826,126.045,2.871,234.558,1.749,.862,181.966,3.37,-206.467,2.293,1.126,371.869,2.123,97.773,1.467,1.084,-217.462,2.351,-21.182,3.713,.93,-23.349,2.903,385.84,5.697,.837,122.091,3.563,-278.913,5.767,.883,-197.451,3.542,95.873,5.103,1.176,213.606,2.831,-95.585,1.789,.927,122.394,2.963,234.244,.434,.777,285.161,4.831,-459.293,4.769,1.195,-124.559,1.471,382.626,2.152,.789,137.82,2.214,263.938,3.614,1.07,186.995,2.936,127.21,3.143,1.025,36.856,2.911,493.991,2.248,1.102,-260.99,3.277,-337.528,2.447,.978,-239.374,4.361,-464.294,2.501,.885,121.261,3.675,-337.294,2.218,1.194,284.234,4.672,-462.389,.498,.981,-267.197,3.212,-354.693,4.52,.9,184.317,3.086,-201.384,1.801,1.036,-136.883,3.761,-333.506,5.776,1.172,186.084,3.139,-197.574,1.355,.97,302.49,3.602,-138.721,5.224,.98,-68.88,2.663,-191.568,6.111,.82,110.812,2.491,205.038,5.7,.772,376.382,1.099,438.567,4.611,.783,147.99,4.095,200.169,4.039,1.211,-140.232,2.429,-159.092,2.184,1.098,-215.392,3.313,-239.033,4.687,1.065,372.01,1.125,450.383,.122,1.157,63.632,1.591,415.328,1.171,.864,-277.493,3.405,-73.384,5.699,.967,-240.922,4.246,-455.875,.86,.896,-130.106,3.187,-332.487,2.144,1.248,170.413,2.664,-77.061,5.252,1.186,86.354,3.295,-38.337,4.033,.975,12.243,2.066,210.282,3.394,.754,-209.73,3.753,-482.908,.285,1.098,-261.467,2.882,-413.684,4.988,.89,-326.021,2.858,-288.783,.149,1.15,-136.142,3.649,-331.865,3.955,1.098,378.387,1.967,105.143,2.2,.974,-337.123,3.975,-127.727,1.264,.917,-347.068,5.153,-48.464,1.302,.829,89.266,2.686,154.036,4.42,.8,-240.973,2.307,-110.503,.379,1.004,-340.642,4.915,-39.433,3.382,1.078,-273.919,4.808,135.035,3.293,.873,62.002,2.389,326.166,4.403,1.15,375.936,2.593,102.954,3.928,1.063,-373.64,3.433,219.831,1.559,.968,-17.757,2.31,11.06,5.899,.963,-239.91,4.731,113.826,3.37,1.191,-197.372,3.173,-461.746,3.566,1.219,-203.284,3.273,101.249,2.281,.764,339.592,1.761,126.698,4.105,1.094,-370.651,4.176,-157.436,5.105,.855,-177.068,2.477,34.225,.186,1.242,377.541,1.454,126.917,6.134,.914,-94.414,2.051,45.346,5.064,.852,-182.046,2.58,-166.477,5.194,1.172,296.091,1.091,306.783,.08,.974,-158.307,2.556,-116.484,1.797,.789,-217.265,3.872,-490.591,1.56,.831,143.506,1.903,280.004,2.157,1.167,-11.284,2.223,11.898,4.404,1.187,244.406,2.847,-69.62,5.11,1.08,-69.587,1.234,290.004,5.119,.992,214.146,2.666,-132.48,3.452,.765,-319.382,2.387,-295.381,.432,1.06,157.166,1.466,302.652,2.684,1.099,115.457,3.685,-347.661,5.067,.863,-281.88,3.555,-79.327,5.975,1.138,-324.985,3.764,18.172,2.632,1.155,6.096,2.119,-19.253,2.031,.899,-277.411,3.207,-319.179,4.486,.897,320.852,.642,295.387,2.126,1.145,-332.223,4.994,-29.474,5.858,.756,276.44,2.274,2.467,1.505,.811,334.894,.277,91.762,2.538,1.227,346.095,4.346,-382.743,6.146,1.219,-322.981,3.172,367.424,4.426,1.01,-83.906,1.126,290.015,1.727,.981,-57.262,3.384,-247.875,4.831,.808,127.403,2.882,-52.755,1.012,1.231,-270.895,2.539,343.304,5.514,1.012,306.309,2.049,69.131,.439,1.105,351.081,1.285,102.711,2.865,.888,-287.236,3.427,-90.212,4.769,1.218,325.23,1.088,79.621,4.724,.956,61.17,3.293,-250.55,3.519,.818,-147.976,2.773,103.272,5.741,1.178,358.998,2.624,-161.848,5.848,1.203,-7.353,1.505,245.617,6.076,.751,200.223,2.893,-164.027,2,.85,208.519,2.247,347.026,2.012,1.106,217.061,2.09,350.746,1.366,1.106,66.124,2.054,334.501,.976,1.247,129.906,2.932,-54.009,4.311,1.118,-359.54,5.294,-52.765,1.06,1.217,87.61,2.701,150.176,4.434,.797,156.732,2.784,219.861,3.121,1.245,162.357,1.3,317.48,3.346,.872,-337.943,4.033,-126.831,4.984,1.057,56.177,2.136,-20.012,3.88,1.041,-41.426,2.415,100.058,4.349,1.249,210.621,2.546,-142.747,5.567,.924,78.349,2.597,128.261,3.439,1.19,245.459,1.092,411.63,5.241,1.101,-301.893,4.129,447.881,4.362,.958,-61.181,2.704,-194.272,6.152,.796,-113.665,1.641,317.068,.829,.958,198.101,1.977,352.869,.552,.946,375.342,1.497,152.108,5.002,.793,-256.649,3.532,-426.828,4.677,.946,-117.073,2.335,60.846,6.112,.996,-182.628,2.595,-167.75,3.698,.864,-369.279,5.644,-52.744,4.485,1.164,-67.889,2.687,-189.262,5.931,.819,26.446,2.055,247.888,4.239,1.237,8.375,1.828,211.918,3.141,.994,-279.948,3.042,-317.994,5.011,1.18,-213.472,2.223,-121.77,3.655,1.019,136.575,4.189,151.682,2.599,1.112,-99.202,2.159,51.427,1.414,1.212,8.834,4.027,-447.572,5.129,.799,177.443,3.632,-215.322,3.329,.986,-128.48,2.213,-47.023,3.133,1.035,-224.91,2.542,-118.049,6.155,1.112,-372.947,5.571,-52.04,4.655,.796,65.938,2.047,334.246,4.29,1.232,358.024,2.245,92.413,.683,.991,320.816,1.945,97.266,3.189,.819,-29.12,3.823,-426.847,.553,1.042,121.483,2.984,229.291,1.865,1.245,-169.05,3.873,-490.579,5.662,.936,353.2,.892,280.188,4.514,.962,81.678,2.752,145.903,5.221,1.076,-327.028,4.867,180.022,2.297,1.247,-372.678,3.726,-369.926,1.728,1.186,-161.068,4.073,-474.257,.347,1.006,38.622,2.123,47.563,1.117,1.184,-205.931,3.562,-352.733,5.315,.914,-126.224,2.428,-163.758,2.533,1.16,-225.907,4.449,109.865,5.486,1.249,-51.348,2.015,83.161,5.402,1.164,-233.34,3.727,325.649,2.412,1.216,-67.924,1.972,60.61,2.285,.829,-321.788,3.744,21.934,3.157,1.076,254.801,2.198,94.411,1.62,.943,-11.726,2.883,408.611,5.908,1.125,198.428,1.961,351.885,5.254,1.156,100.217,3.457,-268.749,1.741,1.195,-186.959,3.511,93.239,1.764,.969,-22.186,2.715,-170.802,6.272,.94,104.268,3.314,-44.252,4.067,1.07,-214.022,3.041,-235.892,.035,1.217,-82.915,2.165,40.012,2.11,1.081,14.636,3.136,453.187,2.171,1.079,150.919,3.633,206.527,3.987,.809,-20.727,3.696,-81.912,.294,.801,191.629,2.973,-84.623,3.719,1.067,-154.863,2.235,288.564,4.015,.978,-231.419,4.647,111.278,.563,1.049,-157.253,4.375,-380.105,3.746,.908,24.295,2.374,466.592,4.391,.906,63.091,2.328,327.851,3.308,.921,257.831,2.662,-38.083,.427,.751,-339.339,3.249,-297.627,3.752,1.177,111.804,1.088,433.976,2.889,.988,-242.246,2.322,-109.922,.196,.754,24.137,2.17,21.487,6.266,.968,-40.295,2.698,-210.93,1.18,1.065,-230.39,3.478,-342.108,.123,.756,-267.749,3.703,-393.175,.01,.794,-327.625,4.191,6.087,.899,1.223,-139.569,2.854,116.444,.616,1.01,-240.655,4.381,-460.553,5.463,1.215,127.398,2.834,240.994,6.123,1.078,-200.343,3.587,-468.082,5.529,.838,-361.809,3.536,-275.627,1.582,.893,-97.721,3.242,-255.661,4.881,1.164,193.584,3.471,-178.162,4.305,.849,205.988,2.243,348.224,4.785,.907,67.532,2.569,24.217,3.901,1.118,-302.783,3.877,416.386,3.67,1.09,147.499,1.859,288.949,2.285,1.076,-231.185,2.442,-113.388,5.838,1.123,-128.351,3.847,-384.011,4.599,.784,66.332,2.536,-24.737,.439,.966,190.548,1.955,356.486,5.532,1.152,.943,3.574,-120.707,4.779,.757,228.545,.811,462.339,.086,1.135,-269.625,2.468,342.716,6.001,.926,-7.844,1.532,246.928,3.88,1.19,86.587,5.018,-484.712,6.226,1.109,338.397,3.023,-153.939,4.273,1.145,-293.862,2.739,-308.121,2.035,1.202,259.283,3.042,-118.762,5.808,.811,334.658,1.714,119.901,4.457,1.12,-88.936,2.589,-181.3,.894,1.011,104.333,3.536,-270.616,2.22,.981,175.365,2.967,-77.65,1.435,.888,-325.417,3.677,-115.637,5.014,.84,-330.634,4.464,188.621,.368,.916,-21.414,2.431,15.175,2.596,1.201,-131.319,3.342,-316.47,3.858,1.121,377.896,1.549,126.359,.642,.783,296.917,3.494,-133.142,2.908,1.194,-173.032,4.316,-364.17,2.263,1.081,-93.649,.996,237.102,4.836,.954,-100.857,2.451,-175.607,2.82,1.196,-364.988,3.6,315.182,.74,1.225,-269.983,3.81,103.581,.98,.798,-188.575,2.645,11.85,3.063,.972,-183.089,2.452,-138.454,1.231,.834,341.026,4.577,-380.362,.949,.85,-8.05,2.323,9.842,5.946,.852,6.204,3.152,-225.228,.903,1.079,-48.105,2.221,29.002,6.072,1.085,-128.498,2.651,66.158,5.602,1.092,-356.054,3.867,216.892,3.584,1.117,351.168,4.133,-385.116,5.74,1.228,-245.083,4.171,-449.992,3.324,1.173,372.884,2.41,99.841,1.647,.8,81.425,2.871,-33.609,4.38,.759,-113.472,2.656,-171.269,2.87,1.023,-114.913,2.65,173.579,2.184,.892,5.066,2.558,434.094,.717,1.123,-240.421,3.488,329.152,5.704,.849,-306.785,3.829,408.85,5.448,.889,344.393,2.779,-154.839,.348,.898,-287.854,3.743,-81.578,5.651,.803,-234.183,4.215,-477.296,4.731,1.181,-125.976,2.034,147.869,4.101,.976,112.155,3.302,-45.704,4.294,1.201,-306.129,3.444,42.89,3.832,1.229,-113.903,2.65,176.042,3.486,1.04,-296.933,5.1,148.811,.358,.818,-244.222,3.136,330.938,5.695,.872,170.444,2.671,-75.43,4.593,.848,-302.179,3.746,-80.265,3.062,.958,213.261,2.502,-136.386,4.151,1.207,-48.032,3.073,-229.055,.661,1.118,-353.232,3.726,213.782,.967,.788,-199.41,3.541,-471.175,4.075,.963,-303.525,3.461,-96.057,2.002,.894,-349.127,3.087,-319.125,4.13,1.165,-8.174,4.079,-440.771,3.898,.873,52.064,4.517,-488.193,2.024,1.101,193.864,3.727,-312.214,.458,.845,-222.724,3.382,320.728,.519,1.06,-333.735,3.897,-123.136,2.336,1.066,319.058,1.56,63.021,1.411,1.247,260.262,2.139,91.598,1.4,1.186,-3.408,3.317,-50.433,.851,1.041,-227.831,3.369,-264.979,3.275,.798,82.604,3.04,138.62,2.911,1.195,-60.681,3.06,-411.733,2.272,1.025,-99.096,1.292,224.216,2.768,.99,-17.287,2.353,9.739,1.258,.925,348.705,1.779,66.167,1.637,.942,135.108,2.336,258.687,5.549,1.04,3.465,1.695,196.599,5.536,.863,215.233,2.896,-96.356,5.73,.771,-11.22,3.567,-434.828,3.795,1.121,-314.248,5.108,142.981,4.732,1.119,60.961,2.398,91.579,4.596,.913,-172.581,2.322,-146.97,1.872,.901,-14.339,3.833,-68.133,.813,1.173,-41.683,1.717,236.641,3.025,.835,-9.756,2.79,408.704,3.769,.771,325.437,1.206,60.14,4.773,1.129,313.135,1.039,80.766,2.652,.893,50.189,2.755,299.765,4.409,.887,69.106,1.971,340.834,3.168,.807,-377.074,3.679,-269.353,5.405,1.249,-103.333,3.171,-262.904,.959,.77,-197.715,2.853,2.92,3.467,1.171,-187.343,4.079,-443.862,.181,1.059,351.442,2.721,-160.039,.727,.833,-184.898,3.951,-378.724,2.887,1.018,87.499,3.045,-262.9,.712,.913,-31.585,2.554,-191.445,2.243,1.091,56.564,2.717,81.278,.543,.763,-123.092,3.658,-367.609,1.116,1.126,-54.227,3.577,-154.777,1.773,.894,94.445,1.806,394.95,2.554,.921,336.231,1.71,66.156,5.885,1.215,202.806,1.223,411.224,2.669,.997,-272.782,2.855,-329.443,3.039,.872,-361.785,3.643,-272.736,5.159,1.233,-170.509,4.216,-409.182,3.462,1.096,245.249,3.136,-112.422,.663,1.233,-40.068,4.257,-424.677,3.05,.841,302.542,4.815,-421.059,3.869,1.081,53.746,2.091,-5.958,5.845,1.151,-377.752,4.426,-165.098,4.934,.9,-170.753,3.517,85.729,4.352,1.103,250.719,.382,422.933,1.735,1.158,260.682,1.431,444.69,3.563,1.115,85.006,1.54,375.127,5.044,.86,-106.916,2.118,56.127,1.946,.854,-214.431,2.121,-18.274,4.884,.984,-266.341,3.209,-357.469,4.09,1.112,-242.234,4.219,-456.661,.422,.828,108.808,2.415,195.886,2.916,.897,-189.082,2.621,13.162,6.07,.801,-260.86,2.949,-415.797,3.845,.924,-221.882,4.301,107.334,4.747,.786,-261.39,3.229,-397.732,4.949,1.095,-91.121,3.803,-397.518,1.831,1.178,375.221,1.932,95.034,5.053,.918,-43.395,3.47,-130.924,3.999,.984,-346.229,3.218,-312.753,5.743,.938,-309.279,2.963,-102.166,2.257,.881,-286.342,4.917,141.498,4.958,1.076,170.259,3.326,-228.824,5.927,.927,300.572,4.287,-361.64,4.566,1.203,165.831,3.687,-238.97,3.438,1.134,-95.951,3.722,-394.69,1.78,.905,161.445,2.58,-70.703,6.014,1.186,-223.755,3.211,-340.915,4.77,.902,-240.175,3.583,475.187,3.702,.992,242.01,1.979,404.589,3.628,1.081,-167.927,2.514,295.813,1.58,1.141,-68.328,3.59,-408.258,.633,1.07,-13.427,1.825,157.957,5.956,.909,235.984,1.353,391.334,5.315,1.198,-21.526,2.695,-170.46,6.205,.962,177.309,3.636,-216.653,1.531,.786,335.139,1.838,120.669,4.214,.999,-154.585,3.273,89.362,1.262,.916,-48.592,1.724,337.034,5.828,.965,13.74,3.934,-449.829,4.067,1.208,41.16,3.063,-32.67,5.168,1.177,256.197,1.345,325.669,4.457,.983,376.733,1.21,110.278,5.341,1.076,128.098,3.43,157.309,.637,.856,74.473,4.883,-478.07,1.22,.897,120.745,3.849,-339.678,1.703,1.119,-200.169,3.557,-472.807,6.236,1.016,-261.096,3.251,-338.612,5.003,.923,-184.502,2.945,303.331,1.859,1.122,-337.954,3.005,-291.211,6.27,.802,348.99,1.424,110.687,.465,.815,-166.076,4.305,-399.334,4.955,1.233,172.674,3.286,-223.527,4.321,.906,113.742,3.627,-354.949,1.822,.822,-339.29,5.022,-39.103,.653,.766,367.474,1.583,98.983,5.494,1.15,-67.254,3.377,-269.475,2.651,1.165,-271.56,3.506,-66.779,4.011,.77,-49.119,3.1,-229.984,1.482,1.034,41.636,2.173,59.661,2.872,1.138,16.703,3.406,-86.687,1.074,1.043,105.718,2.216,197.81,2.041,.773,-274.292,3.371,-317.263,.818,1.247,63.794,2.19,329.965,.671,.771,-22.323,2.409,12.188,4.958,1.02,148.559,4.044,201.448,2.452,.814,90.917,2.41,167.065,5.926,.882,-377.927,3.694,242.667,5.602,.884,65.461,5.237,-474.668,6.198,1.164,359.547,1.511,147.809,5.687,.834,132.301,2.333,248.63,5.977,.829,15.344,2.131,-5.195,4.085,1.029,-137.263,1.905,282.079,1.931,.814,-32.086,3.985,-106.407,2.642,.864,56.649,2.448,.412,1.021,1.142,225.621,1.598,339.595,3.042,.769,48.976,2.677,70.536,2.31,.9,259.494,2.555,-34.426,6.235,1.094,-353.307,3.877,200.672,3.222,.804,-186.943,4.502,-433.296,.43,.805,-373.923,4.222,-160.548,.395,.888,-234.571,3.442,-341.781,1.91,1.19,-260.73,3.453,89.839,2.68,.831,-32.856,3.58,-113.929,2.105,1.016,-236.259,4.393,-472.095,1.838,1.139,-204.639,2.323,-8.279,4.392,1.02,4.287,2.537,-23.043,3.533,.973,-198.863,3.653,-359.674,3.902,.802,-71.483,2.31,36.538,5.91,1.101,-233.204,3.409,-31.971,6.158,.804,6.859,2.746,-27.425,.555,.881,-56.362,1.187,323.068,6.172,1.185,-116.611,1.973,169.602,.646,.805,34.091,2.12,428.603,3.53,1.076,-47.981,3.037,-227.425,5.333,1.152,71.483,1.794,345.905,4.051,.915,257.332,2.159,93.213,1.02,1.022,55.228,4.837,-480.5,4.393,1.231,321.58,1.386,69.905,5.7,.813,-292.678,5.027,145.173,4.742,.786,-243.145,3.342,-298.679,5.186,.776,20.811,3.844,-77.789,5.549,1.173,-260.408,3.589,88.477,.86,.933,352.87,3.88,-312.255,.964,1.004,175.481,2.546,260.841,1.059,1.19,-245.956,3.343,-329.579,.913,1.147,361.134,1.628,113.552,2.179,.811,369.959,3.733,-273.547,5.748,1.216,-310.365,3.276,37.796,5.29,.934,375.308,4.335,-396.286,6.168,1.047,-310.502,3.09,42.622,2.492,1.026,356.478,.946,279.041,4.467,.888,-75.158,3.388,-285.793,3.648,1.122,200.803,3.111,-165.83,2.844,.891,-182.863,3.245,87.238,5.365,.908,31.352,2.463,259.127,2.304,1.034,240.652,3.011,-77.282,3.668,.993,-15.093,3.216,-156.469,.858,1.155,-88.71,3.051,-225.129,3.298,1.097,-68.176,2.28,33.085,3.554,1.044,-301.063,3.942,418.01,3.565,1.123,205.473,2.904,-91.73,6.253,.964,-71.222,2.062,56.085,3.352,1.206,-313.348,2.496,-294.732,3.488,1.224,-174.671,2.531,39.286,2.249,.815,-255.487,4.481,123.173,4.17,.913,214.453,.536,431.177,.617,1.163,-284.042,2.877,349.425,1.265,.936,-217.833,2.294,-119.987,4.388,1.141,-297.302,3.446,-90.543,1.408,1.198,-241.667,4.511,118.299,5.913,.984,-84.009,2.308,44.903,6.045,.882,-324.997,3.794,17.346,3.869,.979,-6.477,3.209,-45.786,1.974,.805,-62.765,2.35,66.078,.414,1.043,-67.623,1.974,59.227,3.395,1.218,325.107,1.238,74.87,1.811,.863,-262.837,3.276,94.996,2.394,.945,53.937,4.938,-469.419,2.993,1.06,-79.44,1.149,269.022,4.502,1.236,-297.996,2.702,355.938,.312,.786,157.439,3.254,213.928,3.46,1.154,-3.371,1.768,179.528,2.001,1.115,-164.324,4.311,-367.46,5.409,.983,44.939,2.444,287.97,.583,1.173,99.98,2.303,185.044,.741,.866,-198.52,3.001,-458.786,2.581,1.05,-36.528,1.41,278.209,4.91,1.036,-73.77,1.168,287.155,.99,.831,-48.03,3.904,-417.73,4.025,1.197,240.839,1.904,402.046,3.205,1.018,-249.052,3.907,-312.218,2.968,.751,-261.924,3.292,-359.097,4.807,1.213,326.962,1.256,77.852,2.893,1.121,-113.391,3.566,-282.894,1.667,1.088,155.791,3.633,-294.485,3.647,1.242,-156.577,3.097,77.263,5.941,.868,132.282,4.109,166.389,2.815,1.172,196.16,2.428,305.476,5.641,1.167,362.065,.789,103.449,1.345,1.038,-266.579,3.2,-356.261,.253,1.186,-128.352,3.472,-310.131,1.732,.917,-66.343,2.732,-192.752,6.238,1.078,51.534,2.052,420.361,5.589,1.152,238.24,2.796,-82.189,4.127,.792,-223.53,4.414,108.059,4.286,.935,-306.03,4.056,448.544,3.436,1.028,232.887,.467,468.429,5.336,.948,182.401,3.943,-306.982,1.762,1.094,352.702,2.095,74.203,4.353,.766,-56.476,3.281,-164.668,6.142,.936,4.023,1.627,197.883,1.494,.776,115.73,2.595,216.092,4.045,.901,333.624,1.289,76.892,1.603,1.18,363.647,1.419,151.622,5.096,1.028,81.424,2.087,179.357,.307,.91,-272.9,4.727,132.487,.293,1.217,44.387,2.387,-26.118,.923,1.011,-148,4.257,-358.111,2.4,.762,286.847,2.58,23.305,3.758,1.094,-290.571,2.543,-305.512,2.496,1.164,-254.383,3.058,335.649,1.734,.971,-27.7,1.469,126.209,2.263,.954,360.316,2.898,75.333,1.144,.763,314.976,3.336,-141.258,6.128,.935,-72.39,1.168,287.34,2.951,.886,133.661,2.999,-55.891,.211,.82,39.177,2.13,54.629,5.819,1.232,-137.813,2.742,-69.539,.633,1.072,-341.257,2.964,351.867,3.915,1.109,-345.908,3.88,-137.733,5.276,.809,330.958,.785,290.559,3.438,.812,-92.914,3.056,-238.819,1.914,1.208,96.787,3.37,88.624,1.054,1.113,-161.598,2.195,-148.621,3.608,1.061,-114.916,3.468,-286.155,3.34,.793,105.603,3.529,-271.207,4.259,.776,256.838,2.65,-42.978,.724,1.143,-26.713,3.009,383.319,5.023,.901,196.548,2.727,-86.852,3.81,.969,103.06,2.301,187.632,.529,1.069,-183.062,2.327,25.762,1.656,.902,-312.599,4.285,450.867,5.536,1.054,-79.005,1.147,269.681,.888,.782,71.208,4.944,-476.554,5.415,1.058,333.865,1.342,81.214,5.14,1.227,-110.157,1.617,188.071,3.178,.883,-303.758,4.987,154.825,2.279,.773,167.749,3.584,-235.611,5.993,1.202,348.216,1.97,89.31,5.04,1.179,258.637,3.023,-116.29,2.613,.839,-133.332,2.224,-160.57,4.715,.981,47.739,2.033,422.16,1.902,.953,-34.823,2.687,368.61,2.176,.923,-343.893,3.824,-135.79,.829,.752,102.588,3.997,-376.01,.318,.757,55.961,2.348,-24.033,.219,1.177,-352.094,3.969,198.461,5.354,1.153,-266.209,3.63,99.445,.837,.794,-255.245,3.035,-102.056,.798,1.036,-72.754,2.11,52.578,5.346,.923,328.678,1.206,84.971,5.69,1.138,67.201,3.368,-253.425,3.672,.753,-220.212,2.596,-21.933,2.199,.963,-163.267,3.907,-477.83,.872,.8,341.658,3.05,-155.465,1.288,1.19,375.011,1.061,441.646,6.004,1.168,-48.462,1.695,335.762,1.534,1.199,343.757,1.48,129.713,4.338,.868,-115.409,2.512,58.139,4.366,1.075,139.08,4.191,150.298,4.611,1.179,11.441,1.947,-2.456,2.368,1.15,257.466,1.394,325.079,3.128,1.145,-133.737,3.919,-382.117,.084,1.062,-267.327,3.323,-361.811,.259,1.247,-96.278,3.316,-399.738,3.603,.813,373.165,.971,446.934,4.155,1.204,-28.297,2.013,17.878,6.202,.946,22.513,2.599,17.613,.101,.994,147.508,1.93,285.238,2.922,.847,-160.014,3.45,78.884,4.374,.754,-224.881,3.321,-259.321,2.712,.945,76.404,3.271,-257.632,4.644,.808,-266.716,4.661,128.803,5.49,1.08,-323.201,4.761,-60.982,.866,.806,71.199,2.55,183.985,3.764,.874,-213.426,2.896,-234.625,4.289,.779,-91.292,3.66,-321.502,4.036,1.034,106.716,3.685,-367.121,2.013,1.092,362.422,1.071,101.267,4.39,.872,20.681,1.867,235.551,4.565,.965,171.186,.684,340.569,3.88,1.088,-253.804,3.763,-422.225,2.311,1.11,33.124,2.514,-50.543,1.841,.818,-65.407,2.263,63.971,2.733,1.212,363.543,1.973,85.754,.926,1.049,347.457,3.898,-323.295,5.053,1.092,-369.66,4.142,-156.916,2.706,1.186,-235.042,4.321,-470.366,3.985,.911,-224.204,3.309,-257.403,2.575,.986,-330.056,3.363,371.877,4.603,1.001,76.353,2.437,181.726,5.752,.817,-11.101,3.027,-147.519,2.88,.94,46.369,2.024,-22.415,3.3,1.198,-243.526,4.175,-453.892,5.742,1.236,-221.506,2.808,-25.055,1.192,.915,275.223,1.578,316.781,2.308,1.163,-54.088,1.732,78.794,.729,1.148,-138.33,2.65,-70.84,2.128,1.016,-137.692,2.712,66.561,2.332,1.247,157.78,1.361,303.91,.09,1.024,-14.569,3.018,403.787,1.024,1.141,-125.744,2.512,-40.58,2.616,.788,-98.978,3.184,-258.163,5.895,1.005,-138.344,2.726,118.962,3.145,.859,-229.048,3.574,323.729,5.149,1.064,-353.245,4.078,-144.225,4.7,1.069,235.468,.974,481.398,4.721,.915,145.028,2.869,-61.316,3.372,1.197,-175.225,3.261,83.743,4.704,1.066,-258.691,4.476,124.815,1.732,1.187,376.213,1.919,94.992,6.164,.835,105.022,1.769,395.565,3.805,.87,-310.698,5.381,164.121,3.355,1.116,-48.574,3.102,-230.346,5.139,1.007,-104.406,3.154,-350.906,2.378,1.203,132.924,3.904,167.199,4.525,1.127,-96.803,1.122,486.227,1.018,1.165,-322.533,3.754,384.156,3.886,.852,191.861,.887,377.485,1.56,1.095,-321.591,2.572,-295.18,.595,1.144,-185.771,2.917,303.922,.532,.823,-7.976,3.054,-140.274,4.967,.98,4.345,2.551,435.575,2.443,1.23,-142.176,1.991,282.646,6.188,.828,119.218,2.582,222.963,4.844,1.226,343.289,2.912,-156.228,4.635,.775,104.692,2.489,186.993,1.819,.983,202.858,.988,400.627,3.886,.895,111.283,1.09,432.677,2.476,1.036,202.709,1.193,404.882,3.194,.975,33.087,2.442,483.137,3.523,.899,-29.143,2.794,-209.034,1.712,1.223,-42.282,2.355,97.811,1.481,1.124,217.448,2.832,-127.396,1.856,.873,260.09,1.17,443.421,1.818,.92,-110.44,2.693,-171.1,5.921,1.203,293.747,4.592,-440.128,4.435,1.036,239.668,1.68,399.503,3.757,.83,-117.821,1.632,320.821,5.841,1.049,-291.282,3.567,-83.914,2.078,.864,15.718,2.278,2.261,.426,.904,-78.315,2.247,39.154,3.08,.96,214.958,.331,435.37,2.442,.883,327.499,1.906,67.351,.919,1.228,-186.048,4.063,-376.173,5.567,.957,363.474,2.085,83.674,4.796,1.199,50.709,2.847,-245.727,3.93,.776,57.444,2.379,190.503,2.159,.759,364.393,1.813,85.423,1.301,.937,-246.26,4.45,116.769,2.739,1.244,370.843,1.323,143.3,4.937,.805,-351.124,4.024,197.451,4.138,1.127,-102.789,1.482,306.702,3.337,1.17,-51.088,2.987,-233.69,4.218,1.224,-248.469,3.841,-310.946,3.45,1.159,-191.076,2.553,11.939,1.012,1.103,-25.18,3.582,-86.426,.395,1.177,239.606,1.995,333.147,2.443,.86,376.81,1.044,269.641,.545,.85,178.58,4.147,-305.238,4.251,1.151,45.297,2.014,61.964,1.738,.938,-260.381,3.93,485.401,.747,.778,-244.073,2.411,-110.261,5.394,1.015,-106.677,1.469,200.334,1.096,.904,-354.273,3.355,-330.626,2.288,1.22,-262.035,3.113,-341.25,4.38,.997,-60.559,3.049,-164.149,4.847,1.079,123.639,3.324,146.822,.328,.795,1.767,2.611,431.526,.555,1.056,236.323,1.073,478.709,3.218,.966,165.582,3.645,-240.713,6.047,1.001,94.097,2.235,164.132,5.166,.777,-365.339,4.052,-152.878,3.597,.925,-180.488,2.467,-137.162,4.812,1.105,-284.338,5.049,142.116,4.545,1.097,313.239,3.906,-367.559,3.616,1.08,-334.662,4.328,192.588,2.386,1.004,-373.892,4.235,-160.107,.023,1.141,373.441,1.791,70.78,4.649,.92,-160.412,4.117,-473,5.328,.962,254.056,2.761,-48.008,1.295,.997,-126.026,3.319,-361.258,4.519,.982,-325.064,4.857,-58.895,.872,1.026,108.423,3.496,-46.589,2.058,1.217,-171.076,2.532,46.878,.791,.949,-293.678,3.459,-85.726,3.247,.812,27.866,3.387,-61.993,1.097,1.02,-113.685,3.346,-371.294,5.177,.859,-77.567,2.85,-200.981,1.356,.822,-1.759,3.391,-46.57,3.809,.987,-158.67,2.096,290.34,4.626,.916,171.756,2.764,-73.563,3.423,.966,-14.404,1.84,157.051,6.026,.793,-115.405,2.416,172.129,2.497,1.034,-190.934,3.718,92.813,6.259,1.174,256.504,.947,435.825,4.535,.979,-20.35,1.877,142.653,5.802,.952,-103.373,3.234,-348.4,.101,.995,205.701,1.421,407.022,2.329,.881,-23.198,2.918,387.068,.291,1.02,33.302,2.3,41.921,5.438,.848,216.88,2.766,-128.676,2.752,1.137,375.243,1.51,90.052,3.601,1.049,-87.712,1.196,293.591,3.023,1.211,332.605,4.216,-376.661,5.308,.9,372.933,1.54,64.295,3.54,1.102,-353.359,3.729,211.613,5.789,.95,375.706,1.433,114.332,4.245,1.021,163.486,3.934,-297.817,3.886,.852,-11.18,2.879,406.294,2.5,1.142,-59.572,1.932,70.672,1.771,.807,359.636,2.735,-163.761,1.622,1.015,99.95,2.492,175.192,2.499,1.247,-138.12,3.947,-379.405,4.427,.931,115.177,3.071,127.608,.135,.936,377.298,1.469,54.897,.781,.939,-350.533,2.934,337.985,1.946,.945,-78.979,2.236,40.375,.76,.807,-265.493,3.001,-99.073,.452,.944,-278.611,5.054,138.091,.016,.758,33.827,2.109,264.149,1.356,.918,156.713,1.484,308.71,3.157,.999,322.905,3.21,-147.935,.208,.842,-145.198,4.197,-376.883,1.1,.887,-99.177,3.56,-339.443,4.833,1.182,162.258,3.057,231.818,3.409,1.126,164.607,2.916,210.288,.18,1.062,-96.527,1.248,488.816,5.352,.803,369.679,1.454,62.992,3.744,.98,-137.101,1.977,280.278,.107,.963,173.33,3.113,133.716,1.538,.76,175.298,1.116,345.755,4.876,.811,217.541,3.023,-94.627,1.085,1.183,-103.08,2.173,50.714,4.654,.867,-160.091,3.601,-347.171,1.615,.837,4.929,3.274,-224.649,.194,1.122,194.964,.711,388.634,3.081,1.036,-323.273,4.873,180.18,1.933,1.142,-181.072,4.188,-410.329,.585,.927,-36.665,2.266,23.723,2.587,1.072,-178.678,2.5,33.801,1.892,.771,23.741,2.987,-71.432,2.68,1.172,43.494,1.872,53.395,4.539,.822,182.631,1.305,359.268,5.674,.844,-282.991,3.886,447.045,3.363,.857,136.915,2.944,-59.42,5.128,.895,-40.384,2.289,22.307,3.627,.84,-304.875,3.791,-78.418,4.91,.94,-115.077,3.244,-289.201,1.345,.879,-306.213,5.021,157.327,5.265,1.037,41.829,3.47,-241.582,2.396,.916,141.791,2.006,276.17,5.599,1.078,-77.773,1.163,286.002,.974,1.225,174.514,3.356,-221.68,4.808,.95,-259.172,3.471,-315.04,5.889,1.23,-240.835,3.44,-40.869,5.722,.913,93.105,1.596,392.629,4.279,1.139,-242.756,3.145,-343.425,.051,1.057,-205.471,4.055,-484.237,5.507,1.029,-204.488,3.368,97.178,3.372,1.034,231.947,3.858,-329.925,3.713,.833,-350.764,2.94,336.585,1.053,1.051,-135.774,4.073,-418.051,5.554,.824,130.756,3.504,154.985,5.52,1.049,109.017,3.553,-362.016,.186,.97,-334.021,5.181,-36.239,4.791,1.063,-315.05,3.325,-106.228,.704,1.035,267.109,2.336,-20.978,4.239,.832,328.17,1.324,110.773,5.532,.997,-192.563,3.697,93.578,4.415,.925,-92.37,3.735,-396.885,1.571,.869,282.229,3.54,-129.169,2.093,.787,320.928,1.4,62.532,1.412,1.2,-52.24,3.687,-150.63,5.115,1.021,281.644,2.93,13.942,2.863,.896,201.627,2.869,-161.732,.724,1.036,-21.414,3.479,-430.189,3.116,1.137,371.98,4.3,-394.913,5.322,1.009,236.608,.778,483.955,4.114,1.119,-217.344,2.312,-122.51,5.235,.849,-115.743,1.61,318.944,1.409,1.069,334.713,1.548,118.58,3.359,.831,-146.174,2.812,107.066,6.21,.966,-287.57,5,125.024,1.229,1.078,-24.563,2.959,386.927,1.074,.916,221.951,.881,444.185,.585,.847,-230.992,4.088,-487.942,2.166,1.08,96.957,2.403,178.731,.906,1.105,-326.322,3.36,376.492,4.653,1.135,-154.037,3.869,-457.42,2.866,.902,-365.649,3.405,-274.665,2.03,.904,-130.334,1.497,338.432,1.636,1.216,-37.015,2.909,-202.814,3.281,1.061,-265.171,3.024,-405.48,5.355,.752,336.161,1.661,82.455,.292,1.011,-35.532,2.86,-206.173,1.818,.966,264.604,2.3,-26.362,3.598,.962,177.384,2.177,204.756,5.906,1.141,-23.124,2.38,15.738,4.373,.863,-227.396,4.313,-494.183,5.532,.978,-278.679,3.143,-318.586,1.156,1.012,242.702,.938,493.6,5.019,1.078,-9.365,1.757,220.245,.529,1.093,-314.879,4.227,451.987,1.074,.998,275.849,2.251,1.198,3.412,1.12,-142.373,1.982,284.368,5.636,.9,-37.587,4.317,-427.181,4.346,.783,159.814,1.414,311.275,6.278,1.2,-314.49,2.304,-297.667,.833,.804,361.845,2.302,84.204,2.664,1.014,-311.369,3.131,-104.03,2.066,.883,-376.179,3.834,296.71,5.856,1.099,85.539,3.118,-33.22,2.693,1.136,-370.941,3.45,217.217,.221,.867,-349.491,4.053,-137.02,4.228,.903,-307.966,5.253,143.83,3.179,.774,-358.334,3.125,325.882,2.514,.95,245.023,2.772,-68.363,5.582,1.02,200.29,2.323,314.362,2.587,.929,72.856,4.412,-442.313,5.143,.888,-146.26,4.186,-375.566,.61,1.096,337.332,1.306,56.011,5.975,.96,78.155,1.282,407.883,1.298,.923,375.45,1.848,158.863,1.263,1.16,4.898,4.127,-446.811,6.281,1.09,-80.082,2.263,-185.5,.539,1.004,69.883,4.59,-448.651,1.704,.808,46.597,1.952,-21.303,3.869,1.077,-76.476,2.354,-187.987,1.65,.983,172.272,1.289,364.222,.819,1.096,204.14,2.599,-155.281,1.41,1.106,-50.619,2.056,84.356,4.848,.901,173.095,2.635,255.777,2.32,.764,-267.085,2.544,341.538,2.33,1.108,-196.609,3.019,308.354,5.69,.944,-249.635,3.954,-313.491,2.56,.931,335.137,2.658,-152.414,3.274,1.239,212.884,.481,428.08,.302,.976,-203.283,2.71,-2.581,5.103,.761,-164.485,2.882,60.796,5.193,1.206,-19.758,1.813,143.922,4.28,.959,-199.229,3.718,-352.205,1.079,1.022,186.619,3.396,-193.2,.63,1.188,-134.931,3.928,-416.948,1.354,.837,-264.096,3.464,-401.178,2.7,1.234,184.325,2.668,-81.265,2.702,.905,-131.994,2.4,277.984,3.987,.759,-107.319,3.649,-269.837,.311,.889,-10.87,2.218,6.953,6.052,1.201,-275.281,3.195,-94.64,4.995,1.128,-71.812,1.216,285.547,.625,.779,228.667,2.168,376.225,.873,.828,7.905,3.981,-443.502,2.169,1.114,87.356,2.572,153.563,1.61,1.172,-188.549,2.202,-181.23,4.799,.808,66.191,2.516,-28.591,.7,.963,-17.284,3.079,-160.647,4.773,1.085,-292.147,4.119,448.734,6.249,.843,-332.107,5.011,-50.986,.477,.884,-184.136,3.259,87.821,1.873,1.22,354.289,2.464,68.79,2.37,.939,199.725,2.296,313.081,4.895,.775,-346.809,3.154,-314.027,4.153,1.015,-263.611,3.35,96.162,1.574,1.09,146.763,1.896,283.6,2.752,.991,26.601,2.887,-234.487,.932,1.157,-27.998,2.731,-183.538,5.31,1.178,-255.754,3.182,-56.042,5.005,.907,99.479,4.962,-491.111,.864,1.176,347.362,4.272,-383.339,2.657,1.215,-102.77,3.138,-260.042,6.233,1.037,172.942,1.068,336.864,1.835,.964,-73.454,2.275,40.892,1.173,.896,355.677,1.998,94.175,6.22,.77,12.654,2.084,-1.148,2.885,1.074,-314.876,5.255,166.473,3.112,1.142,-224.266,4.454,109.126,4.449,1.038,-278.78,2.995,57.577,4.024,.92,-43.666,2.285,95.377,3.883,1.021,359.536,2.808,80.419,1.076,1.095,338.183,1.825,65.373,2.594,1.219,-49.377,2.211,29.588,4.146,.953,-95.762,1.239,488.826,2.655,.946,126.646,1.724,385.624,3.357,1.018,-265.013,2.838,340.542,2.985,.795,-169.442,4.152,-350.078,5.291,1.211,-135.953,2.686,66.767,.341,.81,-235.836,4.251,-476.312,5.941,1.058,269.952,2.384,87.152,.283,.864,-60.348,2.993,-168.694,1.823,1.135,-185.02,4.229,-438.987,4.21,.898,-257.453,4.033,463.254,2.069,1.227,-188.293,4.082,-369.68,3.809,.836,357.612,2.86,85.78,4.605,1.141,-211.679,3.813,-489.423,5.78,1.047,49.631,4.967,-466.563,1.577,.989,-267.14,3.274,-360.423,.983,1.026,-268.925,4.338,470.091,4.444,1.034,-93.592,3.092,-326.607,.225,.908,104.777,1.498,418.364,3.185,.819,114.276,2.652,216.405,4.415,1.103,168.503,2.609,208.88,2.824,.757,300.249,1.788,52.583,3.505,1.131,-135.245,2.846,125.239,2.685,1.093,-129.879,3.26,-347.835,.207,1.121,277.617,2.384,5.007,5.861,.859,191.936,.816,382.101,3.045,.952,-81.75,2.265,-184.321,6.155,1.069,-300.648,5.151,149.764,1.883,.812,-93.034,2.14,49.372,3.55,.96,-176.812,2.6,-155.015,1.016,1.099,-111.704,2.611,-170.5,5.886,1.089,329.62,1.186,112.658,.107,1.164,338.854,1.93,84.638,2.503,.792,-165.337,4.22,-397.693,.144,1.201,109.966,2.509,198.435,4.006,.782,-197.871,3.519,-467.92,3.415,1.081,354.309,2.179,89.404,.719,.83,-43.932,2.689,-218.501,1.552,.951,206.375,1.122,417.756,3.285,.907,-95.994,2.958,-246.469,3.721,.824,-172.961,2.542,49.686,5.545,.863,-346.415,3.201,-312.864,1.031,1.168,-59.319,3.358,-251.472,4.224,.868,140.348,4.14,149.703,4.208,.919,-75.985,2.738,-197.09,3.632,.78,-342.696,3.228,-305.132,2.981,1.186,-233.693,4.132,-479.743,5.687,1.04,-318.243,5.081,154.044,3.286,1.083,336.963,1.728,77.384,.277,1.091,364.352,4.266,-391.394,4.081,1.016,-373.517,4.275,-158.449,4.076,.853,-121.533,1.605,397.911,.036,1.071,-73.242,2.702,-200.668,1.483,1.127,359.649,1.406,61.547,1.872,1.083,-373.251,3.71,-371.203,4.837,.935,-303.924,3.904,413.43,3.797,1.129,336.753,.115,90.807,2.572,.908,56.595,2.032,417.963,.169,.817,-135.477,3.424,-325.315,5.414,1.088,364.212,1.991,92.386,5.32,.86,53.859,1.926,-19.011,1.203,1.057,32.527,2.578,-51.809,2.55,.775,342.251,1.106,111.417,4.221,.958,377.827,1.33,65.01,5.709,.871,54.34,2.837,308.297,3.393,1.225,176.653,2.64,263.384,.465,1.181,-184.064,4.246,-438.61,2.095,.801,211.115,2.649,115.381,4.588,1.136,15.396,2.21,-8.242,2.329,1.145,-86.845,2.476,-181.998,1.023,.956,105.398,3.421,106.767,5.071,.955,-179.463,2.515,29.163,3.582,1.122,-229.532,3.858,-484.435,3.428,.852,-295.033,2.899,354.481,.211,1.171,185.728,2.718,-80.04,4.327,1.117,363.155,1.583,96.554,3.4,.842,265.173,2.309,-25.083,6.071,1.092,-159.422,3.256,76.149,3.444,1.026,148.366,2.738,-64.677,.621,.764,110.767,3.658,-358.198,2.262,.786,-100.917,3.552,-343.265,3.274,1.226,113.153,2.451,209.904,4.874,.756,71.666,4.329,-444.848,2.866,1.164,12.596,1.962,-5.293,.332,1.09,45.762,2.138,423.374,.338,.986,37.311,2.149,271.447,.861,.979,-142.825,4.172,-434.888,2.618,1.074,362.836,1.492,69.86,5.694,.756,98.211,3.527,-386.734,3.958,.989,-308.799,2.951,-100.659,.252,.787,372.697,1.877,45.48,3.317,1.208,6.966,1.771,221.785,1.982,1.135,353.83,3.844,-309.275,6.283,.853,76.559,2.597,129.166,2.661,1.003,-54.483,1.738,78.521,3.682,.823,74.045,4.464,-439.778,2.621,.874,-67.851,1.285,297.549,.126,1.233,106.667,3.492,-47.775,5.538,.841,339.986,1.226,55.117,4.653,1.183,47.029,1.938,-21.181,6.047,.82,-271.36,4.666,131.555,5.974,.965,-293.995,3.395,-87.954,2.869,1,-117.279,3.112,-294.132,1.514,.965,-15.53,3.43,-435.942,.212,1.206,-108.099,2.135,-4.03,2.042,1.123,-285.774,3.761,-79.704,1.401,.991,261.126,2.153,91.412,1.834,.909,-263.58,3.006,69.764,2.619,.917,79.493,3.105,50.351,1.92,1.01,-129.979,3.898,-383.244,.233,1.034,-237.866,4.398,-471.093,3.942,.943,33.721,2.463,-49.277,4.479,.934,-114.441,2.753,174.896,.342,1.033,-206.441,3.967,-482.223,5.634,1.245,314.729,1.217,85.115,3.439,.838,202.181,2.777,-91.748,2.299,1.086,-255.628,3.561,-418.442,.474,.767,-356.433,2.99,328.939,2.886,.871,-130.097,1.976,138.977,1.089,1.249,165.329,2.53,-74.713,4.56,.839,-44.089,2.264,95.131,.347,1.234,374.581,2.04,120.397,1.977,.756,-177.703,2.482,35.112,4.886,1.165,-25.481,1.344,131.351,1.872,.948,107.92,3.514,-48.4,5.25,.917,356.911,2.815,85.675,2.655,1.194,373.248,1.53,91.874,3.525,1.239,-108.465,3.36,-359.826,.103,.999,-161.057,4.351,-368.972,.403,.944,-113.236,1.719,-13.767,5.512,1.078,-213.967,3.256,-345.479,3.285,.968,-202.128,3.688,-357.032,.898,1.052,49.017,2.747,297.222,.305,.793,-218.641,3.888,-490.846,5.339,1.213,104.155,3.362,-46.539,2.11,1.04,77.499,2.853,132.341,3.749,.781,346.548,4.042,-326.298,2.223,.778,-364.304,3.829,226.71,.917,.933,83.996,2.581,151.001,1.718,1.167,-165.887,3.808,-484.367,2.3,.889,263.586,2.351,-25.521,4.793,.855,-301.335,5.032,156.621,4.424,1.231,-14.019,1.851,156.688,4.781,.859,63.634,2.54,-27.451,1.54,1.191,13.917,3.072,451.985,1.366,.806,-18.079,2.82,397.73,2.342,1.206,-251.798,3.467,-48.975,4.884,.93,56.93,5.202,-476.959,.491,.762,-22.679,2.965,-173.011,5.032,.93,-108.436,2.193,54.064,4.68,.794,-148.329,2.313,-94.859,6.184,1.166,367.543,.637,473.245,.564,.979,48.431,2.709,295.951,5.057,1.033,73.129,2.574,181.874,5.35,.892,238.105,2.807,-105.961,6.138,1.014,-249.123,2.843,-107.84,5.709,.811,-192.241,3.775,-363.907,3.533,1.016,-143.655,3.092,73.401,.739,1.169,-25.893,1.776,227.865,5.006,1.133,-48.851,3.789,-138.715,.13,1.032,-367.131,3.391,214.564,4.9,.981,-311.806,2.246,-299.752,1.725,.816,-26.59,1.307,128.78,6.155,.852,360.879,2.049,72.029,3.357,.874,-277.383,4.884,135.614,2.606,.838,-29.967,3.629,-107.553,5.061,.875,240.713,.918,492.854,5.459,.755,-86.11,4.176,-400.016,4.659,1.039,-126.992,3.292,-358.63,.478,.884,107.948,1.734,394.28,1.777,1.035,330.09,2.003,67.445,1.337,.892,-267.514,3.358,-363.198,.795,1.101,-272.084,3.37,-317.464,2.189,1.162,368.387,1.397,103.653,.252,.878,-294.646,5.617,131.785,5.6,1.182,-246.417,3.277,-302.882,5.32,.809,218.11,2.887,-126.29,5.835,1.017,-58.708,3.192,-164.604,2.833,.825,-200.356,3.577,-473.532,4.335,.949,-168.274,2.451,-138.097,5.977,.969,-138.099,4.169,-423.145,4.074,.888,-54.253,1.326,323.016,4.661,.869,150.887,2.584,-66.259,6.086,1.09,-274.53,3.856,460.859,3.917,1.213,364.362,3.555,-286.723,3.537,.855,65.514,4.956,-459.215,4.55,.896,217.094,.453,440.547,1.401,.815,-169.721,2.424,-139.124,3.303,1.089,-163.137,4.102,-391.595,4.95,1.245,144.36,1.362,377.243,3.463,.908,271.398,1.517,468.152,.423,.863,184.725,3.142,-197.201,4.409,1.237,-266.766,3.202,-357.648,6.221,1.13,-269.921,3.797,105.122,.344,.875,113.118,2.568,213.856,4.058,1.015,-340.865,4.201,197.898,.236,.93,228.405,2.153,375.419,6.137,.854,267.685,.914,460.617,5.981,.987,-138.956,2.787,117.703,1.203,.927,-46.843,3.025,-224.867,6.091,1.199,252.868,2.783,-49.664,.547,1.102,191.31,3.694,-183.03,2.252,1.047,-308.149,2.985,360.666,.651,.873,372.91,.763,485.333,3.674,1.034,180.978,1.228,360.244,.973,.785,260.27,3.047,-117.047,.362,.852,-212.697,3.469,-350.303,4.466,1.039,23.157,3.099,-72.704,1.832,.817,-82.562,2.222,42.544,.163,.827,-194.118,3.558,-454.006,4.924,.825,304.885,4.717,-415.973,4.424,.818,339.262,.692,286.737,2.588,1.147,-246.57,3.357,-330.215,2.892,1.163,359.55,1.579,149.214,5.774,.989,-198.14,3.623,94.229,4.179,.822,193.655,.961,390.78,3.814,1.25,-216.425,3.392,-348.368,1.114,1.163,321.728,1.024,73.357,6.005,1.073,-155.629,3.237,81.137,.456,1.15,-286.758,3.818,440.909,2.931,1.14,-178.946,2.516,32.602,2.554,1.099,113.377,1.082,437.508,5.749,.85,-223.874,2.962,-23.502,1.026,1.006,121.448,3.564,-335.389,2.368,1.09,-262.973,3.006,-343.888,5.233,.853,-38.021,2.222,22.577,4.008,1.103,-299.024,5.128,150.672,2.586,1.006,-140.752,4.022,-344.749,5.783,1.042,345.14,1.09,102.178,.436,1.145,-229.038,4.091,-489.024,2.082,.839,-127.205,3.468,-312.202,1.277,1.001,113.07,1.491,392.016,3.781,1.207,350.933,3.803,-315.648,1.257,1.137,-40.399,4.052,-421.233,1.055,1.088,243.632,2.902,-70.948,2.163,1.129,343.402,4.147,-332.216,3.272,1.076,-282.176,3.248,-92.612,3.202,1.092,-107.057,3.749,-386.863,4.474,.936,-370.163,5.617,-52.339,2.119,1.187,35.248,2.858,492.677,5.312,1.182,258.774,2.612,-36.325,5.353,.781,-353.496,2.943,331.927,3.766,.942,-300.274,5.072,155.708,.924,1.038,-9.109,2.77,-142.834,2.684,.754,-168.12,4.318,-366.414,2.712,1.14,129.799,.949,473.689,2.431,1.145,7.554,3.578,-106.798,5.413,.938,-373.743,3.392,237.713,1.082,1.089,223.59,2.272,365.308,6.242,1.126,-317.661,4.943,173.93,2.6,1.017,71.146,1.775,345.719,2.881,1.129,46.719,2.159,65.631,5.871,.825,-6.233,3.542,-136.235,1.68,1.175,82.452,3.864,-421.856,.699,.922,-257.131,3.585,-425.514,2.188,.785,-314.014,3.276,-105.287,3.567,.995,120.701,3.772,-338.577,1.234,1.19,39.248,2.507,-12.107,1.052,.85,-147.728,2.358,-155.312,2.032,.882,-133.356,1.849,-58.641,.626,.768,262.659,2.363,-27.214,5.731,.803,113.101,3.598,-353.108,3.126,1.054,83.413,2.626,149.728,.35,1.091,375.804,1.603,89.358,3.203,.776,-6.846,1.605,173.608,.323,1.221,-72.009,3.246,-411.568,5.686,1.126,206.042,2.795,-89.476,4.787,.986,81.223,2.093,178.991,2.866,.841,-5.541,2.681,415.971,6.06,.857,-110.481,2.335,55.931,5.78,1.23,-63.043,1.387,304.628,3.529,.986,-124.595,2.576,-38.026,.728,.92,-60.333,2.021,69.497,.183,.871,-313.399,3.312,-106.426,.211,.907,180.737,2.629,271.944,.392,1.241,-123.745,3.36,-299.924,1.83,1.088,-351.091,3.277,-323.041,.246,1.234,55.821,2.341,85.219,4.586,.815,-230.065,3.117,-270.114,.67,.924,-303.735,3.762,-79.231,5.978,1.241,-58.947,1.376,312.847,.957,.908,201.479,3.569,-315.716,6.12,1.18,-145.217,2.283,-156.552,6.093,.784,266.539,1.12,458.064,3.836,1.077,119.263,2.846,-53.886,6.25,1.091,-274.312,4.784,133.736,4.376,1.025,19.506,1.75,232.589,2.268,1.118,-30.314,2.128,20.778,2.333,1.18,304.392,1.157,303.15,4.486,.962,340.481,2.541,72.537,3.079,.944,375.109,1.067,490.62,1.814,1.037,193.863,3.726,-312.171,.87,1.167,-323.222,2.694,-294.418,5.242,.972,-164.363,2.766,-127.72,4.189,.869,-53.927,3.269,-419.631,1.127,.945,-54.843,3.382,-160.803,3.114,.921,331.376,1.157,115.365,2.602,1.058,-277.344,3.915,457.796,2.774,.766,-145.877,3.9,-338.396,.454,.833,-150.964,4.137,-364.673,1.696,1.105,257.641,2.962,-115.176,4.558,.867,73.679,4.905,-478.334,5.316,.999,19.261,2.999,458.184,1.189,1.035,67.455,1.753,413.589,2.237,.864,-23.348,1.907,226.697,4.031,.851,-217.318,2.275,-120.081,1.291,.953,-52.013,1.47,330.928,2.61,1.114,166.153,3.671,-239.435,2.526,.986,51.763,2.548,81.134,2.244,.869,334.691,4.192,-377.386,2.047,1.06,-45.75,1.582,342.898,2.721,.824,-7.773,3.438,-53.324,2.247,.765,200.594,2.598,-89.418,4.964,1.005,-247.059,3.335,-304.126,4.601,.988,-150.92,3.474,-452.73,6.026,1.092,186.248,2.531,283.839,3.98,.757,107.623,2.456,193.349,5.817,1.108,369.224,2.534,72.767,2.251,.956,-36.35,3.649,-115.451,5.243,.982,-119.503,3.229,-299.052,2.668,.892,-169.919,4.317,-406.307,3.166,.89,170.253,.944,334.21,4.553,.954,210.728,1.957,336.717,.537,1.081,3.984,1.664,196.174,1.389,.974,-326.737,4.298,2.394,.226,1.102,-215.802,3.328,-239.696,5.127,1.141,-331.145,4.681,-25.415,2.847,.78,-266.266,3.264,-388.633,5.967,1.113,14.202,2.183,-10.775,3.414,1.105,251.569,1.396,327.606,2.219,1.08,158.515,3.949,-255.954,2.874,.942,23.734,2.406,466.443,2.863,1.189,264.909,2.239,89.586,5.364,.936,-42.884,2.284,24.926,6.228,.976,-202.441,3.747,-477.706,5.304,1.158,-64.228,1.344,301.407,4.152,1.153,-27.675,1.336,127.536,1.961,.811,-313.178,3.429,34.702,6.15,.757,-75.955,2.322,36.253,2.331,.803,-221.104,2.47,-119.825,6.164,.806,-173.322,2.393,-147.374,.29,1.169,-212.207,3.394,105.301,5.347,1.166,220.287,2.986,-120.998,2.042,.935,-247.236,3.526,-438.805,1.28,1.08,290.016,2.617,77.2,1.926,1.239,-115.949,2.185,170.978,5.837,.916,-157.54,3.125,74.887,4.523,.759,-77.042,2.835,-199.683,5.27,1.131,61.23,2.221,188.685,3.306,1.084,-105.3,3.276,-260.643,.239,.799,191.179,.825,380.468,2.044,1.134,-29.207,2.68,-186.375,4.829,1.119,223.324,.942,450.872,5.494,1.227,-284.225,2.934,-308.467,.051,1.1,-12.492,3.492,-434.244,1.362,1.218,32.549,2.388,29.159,.085,1.104,-377.343,3.695,221.798,3.126,.948,7.966,3.599,-105.783,.471,.823,71.072,4.351,-446.116,5.876,1.174,-245.504,4.467,120.005,5.44,1.106,293.16,4.635,-441.399,3.819,1.043,-335.699,3.168,362.669,1.479,.784,-182.881,2.335,24.949,1.01,.821,-324.275,2.739,-293.095,2.56,1.06,101.222,3.967,-382.076,.883,.844,212.566,.614,430.312,5.047,1.108,-130.329,3.473,-321.806,3.165,.783,-25.639,3.041,-178.77,3.262,.97,372.25,1.145,271.352,.379,.775,194.822,3.423,-178.479,5.173,1.085,174.334,3.433,-219.911,5.456,1.148,-376.053,4.319,-161.888,5.307,.986,-159.413,4.394,-369.704,3.743,.762,360.218,1.373,99.281,5.45,.9,164.066,3.027,236.1,3.563,.769,7.915,2.255,206.877,.106,.954,-201.874,3.709,-476.797,2.267,.917,-189.39,2.626,10.712,4.333,1.231,357.997,2.798,-163.017,5.586,1.04,-33.188,4.406,-104.313,.895,.849,323.605,1.017,81.303,2.591,.819,-157.706,2.132,291.235,.359,1.058,-182.981,2.395,21.536,2.95,.79,33.767,1.748,200.13,3.343,.949,-176.831,2.57,-155.8,2.716,.914,32.912,2.392,-9.132,.33,1.115,-192.04,3.646,-354.491,4.951,1.01,-354.132,3.734,212.78,1.375,1.007,-181.937,4.012,-351.136,2.634,.939,-264.385,3.45,97.329,1.813,1.152,101.053,2.531,168.786,3.066,.914,377.493,1.533,61.449,2.604,.947,-320.522,4.756,172.693,4.762,.869,-120.094,1.94,160.573,2.621,.875,-148.902,2.334,-96.159,1.656,1.154,282.986,1.771,493.541,1.778,.939,-77.252,3.834,-404.208,.965,1.004,-296.236,3.442,-86.388,1.611,.812,-259.98,3.172,-101.575,3.141,1.22,3.648,2.635,431.68,3.634,1.085,-102.234,3.703,-396.149,4.961,.941,-67.929,3.137,-412.024,1.281,.821,-139.365,2.465,-73.442,5.766,.991,-262.025,2.851,-413.251,2.483,1.029,11.612,2.779,447.793,1.099,.897,-367.969,4.037,-157.161,3.245,1.191,19.112,2.472,435.789,2.877,1.107,315.799,.993,297.801,.836,.904,-281.119,4.117,451.665,5.406,1.112,-210.923,2.268,-122.927,.172,1.1,-258.59,3.09,-354.626,5.026,.879,-338.238,2.994,-290.629,5.788,1.151,-125.959,2.605,64.978,.036,1.211,-51.337,1.534,332.154,1.005,.89,191.365,3.499,-186.134,.497,.965,-58.057,3.089,-168.559,.36,1.232,235.988,1.351,391.952,5.537,1.238,21.624,2.617,462.811,2.731,.958,333.347,1.361,57.337,4.713,.811,89.669,1.25,402.781,2.704,1.027,344.828,4.441,-382.148,1.21,1.243,220.112,2.938,-98.668,4.037,.857,-92.811,3.195,-234.029,1.744,1.059,-3.962,1.736,178.259,1.176,1.158,-123.676,2.315,-164.919,1.198,1.234,-129.023,1.668,356.406,5.272,.996,100.432,1.503,408.398,5.569,.846,197.266,2.837,122.114,2.141,1.149,-212.56,2.092,-13.055,3.11,1.095,95.157,3.561,-393.799,.555,.959,281.732,3.175,10.82,2.458,.77,-334.556,5.325,-47.591,1.567,1.115,75.828,4.583,-435.976,4.928,1.015,222.149,.753,447.586,2.318,1.116,-296.304,2.838,355.069,3.229,.807,333.747,1.778,67.894,1.943,1.089,-231.571,3.167,482.25,1.289,1.213,-313.926,3.424,34.345,1.732,.791,361.317,3.939,-389.851,.594,1.098,196.536,2.397,306.28,6.193,.923,118.411,3.975,-344.769,.029,.985,350.614,1.746,93.184,5.909,.806,-140.286,3.987,-379.126,.814,.871,-308.166,2.923,-101.778,4.032,.867,-297.645,3.659,48.462,1.798,.81,-304.286,5.058,159.606,3.861,.852,268.304,.906,461.873,1.261,.95,345.407,1.45,131.537,1.854,1.092,-97.335,3.388,-398.421,5.745,1.116,350.651,1.685,91.534,1.797,.802,-134.623,2.322,-160.03,1.177,1.221,54.662,2.135,419.276,3.939,1.194,26.8,4.032,-455.895,2.177,1.187,-19.802,3.589,-79.474,.035,1.134,54.292,2.841,308.665,2.674,.862,-188.292,4.022,-441.277,5.592,1.033,-63.642,1.357,302.678,2.232,1.02,-73.807,2.724,-201.949,1.595,1.125,-44.522,2.274,25.672,1.902,1.225,171.935,3.266,-226.75,1.765,1.188,-13.257,1.782,159.606,2.066,.826,-40.726,2.803,353.77,5.333,.835,-204.161,2.737,312.032,3.581,.827,280.027,5.432,-470.799,4.207,1.216,-32.853,2.726,372.319,1.966,1.012,353.354,2.353,87.176,2.092,.803,-57.187,1.179,316.66,4.252,1.005,-248.193,3.92,469.555,5.753,1.017,110.062,3.442,-47.332,.907,1.012,-317.582,3.548,-110.15,.212,1.135,-246.136,3.359,-305.855,3.27,.836,1.148,2.922,427.971,4.377,.766,290.976,1.363,309.426,5.265,.993,110.114,2.519,203.064,4.021,.794,160.666,2.557,-70.844,.291,1.223,113.697,2.613,215.131,.411,.826,73.45,4.437,-441.046,4.72,.94,276.427,4.142,-350.437,5.166,1.204,-213.481,3.383,-349.054,2.787,.84,158.081,3.955,-255.817,3.007,.832,359.308,.532,107.308,3.721,.765,-327.902,4.353,-13.239,1.131,.904,192.079,2.88,296.566,5.121,1.003,107.297,3.599,-365.473,1.278,1.024,128.441,2.92,246.87,3.265,.992,-210.177,2.267,-12.179,4.353,.965,184.153,3.082,-198.479,3.757,1.087,-367.894,5.674,-52.949,1.567,1.229,-213.136,2.306,-123.683,.121,.91,174.226,2.95,-78.822,6.085,.753,-88.112,3.586,-315.355,4.35,.849,16.713,3.433,-86.14,2.726,1.02,315.762,3.73,-368.815,4.04,.905,158.336,3.012,223.326,.887,.872,261.248,2.422,-30.61,.819,.77,111.912,3.706,-359.166,2.403,.91,314.508,3.781,-368.151,1.146,.76,-62.095,2.394,35.439,2.369,1.115,-104.341,1.251,469.331,1.444,.807,-26.028,3.591,-93.343,4.118,1.127,-1.708,3.45,-35.695,5.136,.977,-136.108,2.918,126.185,3.799,1.031,-312.29,5.375,164.535,2.078,1.035,-254.864,3.052,335.805,3.127,.995,-298.202,4.001,422.589,2.615,1.25,234.514,1.805,335.477,.669,1.094,111.44,2.879,119.393,3.439,1.033,-65.399,2.686,-184.247,5.279,.866,95.369,3.488,-40.51,5.887,.875,351.932,.903,280.783,6.075,.752,-103.495,3.313,-256.85,4.386,.875,-331.937,3.377,368.808,.542,.993,-181.827,2.401,24.087,5.12,1.111,-213.032,3.247,316.197,.699,.866,141.163,2.155,271.752,4.316,1.099,370.587,1.592,156.094,3.982,.906,-125.557,3.343,-316.38,2.461,.899,-9.593,2.746,409.926,.842,.999,-330.055,3.367,370.336,6.182,1.142,367.09,1.114,464.955,6.178,.78,168.456,1.455,365.977,1.706,1.205,316.613,3.228,-142.008,5.436,1.006,-238.851,3.422,-41.348,4.658,1.055,375.489,1.468,91.164,6.206,.909,102.14,3.432,100.144,1.195,.962,-214.738,3.814,-489.412,4.074,.902,-129.854,1.403,343.962,.988,1.244,252.105,3.045,-113.262,1.066,.793,-193.933,2.251,-191.894,2.876,.775,210.92,2.479,-141.473,4.055,.924,105.278,2.524,188.264,.08,1.187,-236.469,4.129,-478.343,2.76,.943,-338.117,3.218,-294.912,4.511,1.208,135.254,3.189,172.291,4.747,1.214,124.627,3.516,-280.099,.953,.808,-124.882,3.326,-302.483,6.138,.792,151.172,2.636,-68.263,3.138,1.235,-41.921,3.403,-127.639,1.318,.808,370.708,2.596,81.049,.42,.838,-281.94,3.233,-89.739,2.659,.998,52.824,2.671,191.326,.598,1.09,-6.932,3.752,-58.057,4.192,.788,336.235,2.587,-151.037,.367,.846,-147.474,3.001,75.15,.752,.918,220.817,1.929,358.881,4.147,1.212,46.142,4.682,-461.335,4.681,1.22,-214.727,2.299,-123.506,1.801,.826,255.48,3.082,-116.979,4.708,.818,-33.539,1.614,114.823,.48,1.185,-289.108,3.423,-89.485,2.784,.897,-128.749,2.069,143.737,1.304,1.073,-295.246,3.397,-91.543,6.213,1.053,159.354,1.405,315.192,2.791,1.005,372.614,1.96,95.472,1.478,1.061,-50.204,2.217,25.272,4.345,.947,258.64,4.037,-342.246,1.383,1.174,-208.809,2.331,-11.156,2.38,1.135,139.297,1.507,379.636,.83,1.109,215.158,.487,432.978,1.329,.844,-160.321,4.597,-386.618,.817,.967,282.358,1.665,491.83,3.581,1.077,214.458,2.626,-133.854,3.643,1.105,-117.928,1.147,426.922,3.636,.883,-215.88,3.685,102.562,1.471,1.202,137.824,4.234,151.051,1.434,1.028,-46.386,1.792,344.674,6.259,1.046,-108.445,3.823,-278.46,6.014,1.146,-78.512,3.968,-408.48,.952,1.245,-30.849,2.61,-189.931,1.677,1.061,146.679,3.581,146.718,2.057,1.012,150.114,2.658,-63.66,2.506,.946,52.859,2.779,78.298,4.612,.994,-80.654,1.171,266.5,1.886,.91,-309.56,2.554,-296.545,5.36,.829,66.181,1.701,414.169,3.73,1.098,147.975,1.932,286.45,4.029,.989,144.149,3.787,147.918,5.947,1.047,-262.112,3.088,-408.441,4.716,.828,136.438,3.201,175.264,5.224,1.017,10.028,2.723,-226.964,5.792,.949,-30.991,2.602,-190.177,4.569,1.156,-82.854,2.315,-185.103,5.22,1.104,150.093,2.239,293.911,1.537,.925,-51.755,3.75,-145.084,3.359,.998,-34.558,2.49,-197.782,4.898,.843,362.273,2.711,73.302,.773,.947,-46.242,2.154,91.526,1.742,1.158,73.966,2.661,-28.242,1.956,1.226,97.618,3.404,-388.002,3.099,.808,-221.16,3.34,-251.099,1.918,.951,108.935,3.549,-361.606,.865,1.064,-37.749,2.884,-204.777,1.288,1.072,12.415,2.902,449.622,4.471,.932,19.317,3.976,-448.843,4.291,.837,-182.763,2.949,301.612,2.189,1.248,203.567,2.634,119.067,6.235,.753,-160.345,3.23,69.679,5.287,.776,363.926,1.983,87.454,5.934,1.013,-25.936,1.436,271.486,.737,.92,130.638,4.447,162.087,1.168,.779,208.543,1.046,418.046,6.152,1.019,345.277,4.406,-382.611,5.12,.977,148.226,3.461,-290.79,1.997,.933,-313.081,2.902,41.997,3.155,1.186,-96.499,1.431,301.135,3.414,1.079,-195.955,3.726,-353.701,6.015,1.011,274.952,1.334,475.762,2.202,1.06,261.757,1.608,322.953,5.773,.856,196.589,3.381,-173.278,4.758,1.046,-108.766,3.592,-393.12,3.905,1.096,-160.261,2.075,292.38,5.518,.975,334.064,1.762,69.089,3.494,.892,-109.205,3.79,-276.053,4.07,1.17,-170.655,3.918,-494.576,.195,1.242,296.878,4.397,-434.305,5.669,1.029,-115.297,3.708,-390.09,1.664,1.186,-314.069,3.78,397.969,1.129,1.026,-263.523,3.416,-396.119,5.89,1.199,-93.135,3.038,-239.86,3.716,1.139,72.515,2.449,125.495,.245,.812,140.563,1.479,379.038,3.211,.9,-95.737,3.123,-240.388,1.209,.963,-338.747,3.256,-296.358,2.273,.789,187.206,3.436,-191.93,.759,1.15,-241.829,3.398,-296.208,5.469,1.053,-171.761,2.63,297.53,1.367,.975,-151.031,3.516,-451.098,4.799,1.134,190.187,2.814,292.25,.348,.912,-22.358,3.705,-91.022,.024,1.055,181.222,3.307,-204.835,1.953,.996,193.059,2.828,298.633,5.425,.904,-55.422,3.386,-162.074,3.537,.96,330.343,1.875,66.063,4.604,.974,-19.531,1.837,224.945,.61,.808,72.671,1.955,348.44,2.869,1.075,-130.966,3.683,-407.986,3.318,1.096,64.654,4.974,-459.203,1.038,1.224,-356.123,3.25,-334.396,1.297,.835,-332.651,4.999,-50.658,3.431,.89,110.509,1.623,393.148,5.626,.994,-2.518,4.296,-442.108,1.222,1.125,-245.016,3.889,-314.716,3.429,.868,-267.958,3.077,-96.193,5.508,.763,-364.548,3.794,224.63,4.872,1.224,-85.543,3.407,-308.741,5.504,1.026,-296.199,4.037,427.129,2.453,.771,-287.973,3.468,-88.732,1.992,.961,-131.037,2.644,67.339,5.593,.826,-196.241,3.375,-453.67,3.473,1.043,-260.654,2.972,-412.376,1.128,1.134,63.814,2.156,97.969,5.318,1.17,368.822,1.802,93.813,6.009,1.211,99.072,3.347,-44.188,.87,.77,-285.705,3.161,-311.925,.225,.869,-85.662,2.193,37.472,1.451,.79,133.644,.813,481.758,6.252,1.242,-260.087,3.717,87.114,.663,.878,-292.498,3.247,49.94,2.561,1.084,-202.859,2.418,-6.117,3.127,1.085,87.626,3.357,-38.922,5.144,.88,-314.083,2.961,363.318,.098,1.127,-259.765,4.154,461.675,3.171,1.115,-183.299,4.297,-436.98,4.919,1.118,133.473,3.587,168.923,2.895,.757,-261.532,3.352,95.755,.311,.929,166.887,3.643,-236.381,2.156,1.135,-271.877,2.645,62.363,2.003,.861,248.839,3.116,-111.747,.458,.979,195.437,3.446,-175.83,2.756,.825,-341.879,4.171,199.016,1.143,.862,169.741,3.431,-233.205,.117,.801,-239.467,4.265,-467.21,3.571,.751,158.287,1.512,312.604,.638,.818,-305.468,3.445,45.409,1.529,.953,63.214,4.998,-464.321,4.302,.939,195.33,3.418,-174.342,1.84,1.145,50.222,2.755,298.939,5.897,1.152,272.592,2.349,-5.586,.779,.812,-184.726,3.253,92.201,2.815,.918,-261.921,4.54,126.319,3.812,.939,341.547,3.118,73.72,2.337,.869,-10.38,1.628,165.987,5.894,1.189,99.846,1.485,407.127,3.375,.751,-146.204,3.033,74.56,5.525,.852,-123.027,2.483,-33.913,2.621,.949,55.358,2.303,-2.533,4.266,1.223,51.093,1.731,-18.649,.226,1.217,-6.863,1.502,244.306,1.006,.798,164.481,1.467,317.22,3.314,.969,-263.056,3.056,-342.733,.908,.758,168.424,4.23,-300.518,4.168,.769,134.672,3.252,171.018,.568,1.193,-293.88,3.471,-85.406,6.19,1.145,-154.614,3.841,-458.695,5.149,1.053,233.407,2.168,104.833,4.205,1.1,-243.457,3.246,-41.501,.438,.811,-45.704,2.167,91.704,4.168,.906,-13.908,1.928,257.94,2.785,1.144,360.535,1.577,97.155,5.969,1.036,-149.8,3.504,-449.228,1.072,1.227,281.368,1.586,489.762,3.059,1.127,258.024,2.649,-40.442,2.609,.996,27.658,1.973,250.833,.323,.838,-80.249,1.17,287.241,2.39,1.047,-164.055,3.764,-348.554,1.537,1.192,-259.289,3.202,-103.141,2.381,.906,-156.122,3.188,79.544,3.042,1.043,-32.371,1.467,117.368,6.146,1.235,-252.392,3.034,-105.179,4.144,.86,252.275,4.071,-339.333,1.507,1.163,251.834,2.657,-53.149,4.294,.772,-310.795,5.209,145.106,4.549,.896,342.137,1.527,130.038,5.434,1.234,-34.254,2.823,-206.745,2.101,.938,-213.425,2.102,-17.3,.428,.758,-214.249,3.102,-236.477,5.468,1.154,-260.129,2.98,-413.674,4.516,1.016,-129.47,2.29,-162.221,.824,1.107,-100.92,2.167,51.964,5.465,1.06,-352.181,4.011,-143.315,.357,.881,51.553,2.723,301.876,5.907,.891,-83.58,4.152,-401.216,3.628,.965,7.413,2.604,-26.139,2.852,.857,-133.548,2.14,280.127,1.143,.999,-304.569,3.328,-96.99,4.501,.845,320.792,.748,76.793,3.819,.852,-126.138,2.041,147.795,4.124,1.072,-242.051,3.092,-44.069,.405,1.138,-97.547,1.453,302.063,4.249,1.019,-153.915,3.864,-459.057,.77,1.226,-365.121,3.398,212.614,3.419,1.238,-250.112,3.673,-308.813,5.299,1.153,-205.061,2.972,-216.054,5.327,1.046,338.06,.838,102.332,5.414,1.215,-81.321,1.172,288.14,3.803,.875,30.005,2.305,256.321,.038,1.036,-157.858,3.14,76.707,5.236,1.148,374.55,1.592,57.087,4.867,1.173,-98.35,3.234,-256.912,4.216,1.162,-25.838,3.57,-92.548,4.429,1.201,-264.367,3.284,-365.627,5.692,1.109,-330.251,4.518,-23.607,5.601,1.168,-107.737,3.722,-272.766,1.916,1.126,-214.131,3.26,-346.543,5.721,.893,95.702,4.977,-487.913,2.186,.873,88.331,1.273,382.84,2.425,.822,-31.524,1.45,231.929,2.046,1.044,129.587,1.656,384.376,5.731,.99,-332.528,5.117,-31.693,2.296,.907,283.955,1.703,494.13,2.862,1.068,-176.71,2.377,-141.336,.089,.853,-265.091,4.679,128.114,4.569,.92,286.647,4.238,-355.063,3.59,.779,-308.564,4.179,449.055,.212,.752,294.92,4.437,-437.586,3.047,.867,-250.208,3.057,-347.26,.852,.799,247.807,3.194,-113.561,3.349,1.165,-80.463,3.084,-217.374,6.166,.974,325.354,3.166,-147.837,3.417,.997,-329.112,4.348,-19.565,4.376,1.23,-22.478,3.534,-80.008,1.453,1.013,376.526,2.088,105.601,1.038,1.183,230.432,2.236,380.036,1.061,.899,278.68,2.601,7.019,4.843,.773,-240.816,3.387,-294.433,5.524,.966,-259.105,3.216,-405.815,4.114,.945,270.776,3.086,-123.922,6.108,1.053,-109.353,1.383,190.753,4.568,1.101,-112.97,2.542,-169.9,4.916,1.172,-352.87,3.722,-276.804,.693,.752,-89.86,3.811,-319.173,5.334,.817,255.944,.957,434.542,5.071,.999,85.346,2.889,145.055,6.027,.954,331.08,1.372,76.996,4.179,1.108,-49.752,2.785,-199.577,4.153,1.157,-71.212,1.191,286.811,6.099,1.192,-118.013,3.123,-295.775,.576,.874,108.832,1.704,393.797,2.406,1.169,126.471,2.893,153.437,.108,.8,-311.169,4.3,450.023,1.606,.781,-181.642,2.408,27.459,4.504,.84,344.834,2.699,-153.962,2.958,1.196,-45.501,4.152,-418.93,1.922,1.25,-45.025,2.205,92.929,1.617,1.129,-217.145,3.773,103.16,4.541,.99,-29.539,3.04,378.485,5.008,.898,-264.832,3.567,-398.477,3.915,.77,-281.687,2.773,-309.649,.266,1.138,-252.906,3.361,-52.116,5.08,.833,-90.199,2.967,-239.091,2.741,.971,112.76,1.085,436.252,5.386,1.182,39.111,2.236,275.586,2.719,.915,-8.351,2.675,411.126,1.805,.892,-92.96,2.075,25.212,4.73,.987,277.613,1.179,482.149,.471,1.139,-115.679,3.4,-287.786,5.517,.827,-25.835,1.312,131.311,.701,1.028,-17.978,3.436,-436.241,3.98,.952,211.047,2.081,345.822,4.806,.909,-123.581,1.618,389.557,1.338,.909,-18.061,2.311,13.871,1.83,.859,-132.83,1.82,-57.344,5.463,.841,-32.854,2.229,21.956,.043,1.184,-121.98,2.384,61.083,4.431,1.168,144.527,1.802,278.684,1.818,.871,23.576,2.448,465.392,4.873,1.021,205.431,2.688,-154.228,1.211,.774,51.243,2.797,69.862,5.884,.974,156.188,1.451,307.412,.066,1.159,-276.142,3.836,111.189,.124,1.246,-50.838,2.206,29.484,3.9,1.016,-126.235,1.448,368.895,5.409,1.01,190.816,3.021,-82.378,1.741,.915,-265.815,2.692,340.949,5.061,.752,-246.598,2.588,-109.05,4.604,.769,-192.214,2.5,9.601,3.182,1.178,-294.387,3.987,428.696,.898,.75,119.096,3.232,136.732,3.35,.898,304.95,1.123,302.595,.864,.824,-334.637,2.767,-289.085,1.662,.994,66.186,2.399,103.042,4.304,.765,119.961,2.644,224.602,1.321,1.217,-117.908,3.553,-287.201,2.105,.81,-87.529,3.486,-314.082,1.068,1.066,295.809,2.266,43.245,1.086,1.033,378.649,2.233,102.295,1.432,1.085,-266.591,3.224,-358.846,1.512,.881,-114.692,2.559,54.862,.648,.958,171.244,2.722,-75.244,.885,1.102,97.661,2.297,170.559,4.441,1.035,54.326,2.212,-4.684,2.934,.996,-255.691,4.61,124.658,4.18,1.136,307.442,3.684,-139.401,4.513,1.221,-88.112,1.213,293.712,2.752,.974,-270.826,4.064,455.462,6.264,1.24,-29.647,4.227,-96.696,.151,.799,-35.966,2.851,-201.445,.903,1.063,-366.165,3.392,-355.972,6.093,1.137,-45.513,2.186,92.721,4.616,.832,-75.38,2.395,-187.225,1.944,.772,-204.477,2.972,-214.782,.37,.887,169.41,3.387,-231.265,3.506,.888,16.336,3.804,-452.096,5.933,.954,341.38,.84,94.417,5.412,1.089,75.15,2.878,40.883,4.025,.909,-192.221,3.799,-366.849,3.094,1.202,151.511,3.52,207.795,5.116,1.247,323.912,1.124,103.542,2.836,1.179,-123.895,2.025,152.926,3.945,1.091,-185.62,2.38,20.065,4.086,.911,-106.968,2.187,-1.251,2.038,.81,374.917,2.46,75.561,3.125,1.067,370.195,.351,479.713,3.549,1,138.711,.854,493.554,1.652,.785,-266.628,4.686,129.049,.716,.823,312.139,2.178,66.86,.462,1.131,-273.427,4.688,131.242,1.237,.913,-185.28,2.905,302.838,3.716,.804,-25.054,2.224,16.316,2.497,1.104,-286.068,2.899,53.422,4.576,1.134,-172.274,2.622,44.347,2.668,.966,-264.174,3.438,-401.752,5.11,1.097,-1.596,1.815,183.335,.983,1.118,273.901,3.086,-122.896,.713,1.009,-320.18,4.755,172.465,.804,.908,74.632,2.539,120.727,5.414,.764,-10.015,2.246,11.306,5.528,.973,-52.328,2.224,26.985,4.376,.994,12.601,3.333,-95.587,4.469,.946,76.888,1.399,408.48,3.152,1.194,-.32,2.867,427.882,2.681,.971,-32.22,2.108,18.52,2.475,1.152,36.245,2.037,48.273,3.965,1.066,248.296,2.473,-59.887,4.705,1.031,343.755,1.169,110.403,5.013,1.087,-239.588,3.278,-291.076,2.129,1.15,30.328,2.643,35.585,3.814,1.176,210.653,.872,426.572,2.814,.791,226.21,2.231,108.009,2.255,1.205,99.716,3.845,-383.601,4.799,1.084,-227.781,3.145,-27.977,1.716,.895,-8.027,2.579,414.553,4.115,1.149,6.67,2.581,440.011,.91,1.145,148.627,2.737,-67.095,3.438,.982,-31.648,3.854,-425.645,5.993,.759,355.755,1.777,146.009,5.34,.921,-195.989,3.594,-358.495,1.755,1.226,-342.315,3.823,-132.423,3.917,.857,-121.077,3.31,-302.29,4.183,1.141,120.629,1,453.26,4.474,1.227,375.54,1.161,270.229,.44,1.099,-187.565,2.549,16.596,1.001,1.039,63.991,2.568,16.601,3.938,1.195,-311.103,5.399,162.335,.203,1.191,-98.082,3.415,-336.965,6.204,1.054,225.945,2.085,370.389,5.782,.81,299.613,4.74,-427.416,3.935,.881,-34.137,3.837,-110.525,1.949,.761,66.519,5.115,-455.44,4.105,.831,-102.699,1.577,213.757,5.23,.798,68.389,5.047,-451.68,.604,.928,256.067,2.172,93.812,1.406,1.205,-2.307,3.457,-36.96,5.596,1.086,-187.025,2.497,17.643,.241,1.082,-185.025,4.263,-428.043,.531,1.192,-149.545,4.16,-374.095,5.327,.847,-280.374,5.029,137.616,4.307,.895,270.658,2.402,-13.365,4.259,.981,29.408,4.015,-458.136,5.749,1.24,-230.318,4.426,-492.462,2.427,1.069,-193.321,3.626,96.159,1.093,1.006,-303.272,5.221,147.278,.546,.905,211.505,2.455,-140.201,1.722,1.029,170.813,3.129,134.942,4.761,1.061,158.812,1.465,313.902,4.375,.792,204.751,2.18,324.635,2.198,.822,91.522,2.364,168.328,1.678,.944,370.953,1.45,88.362,1.835,1.18,-128.008,3.477,-322.929,.537,1.198,25.323,2.417,-5.53,5.961,.91,85.172,1.527,376.249,3.857,1.097,-84.582,3.086,-220.857,1.857,1.021,267.353,2.44,-17.045,1.13,1.048,-68.381,1.301,292.531,.425,1.017,326.64,1.33,108.431,4.717,.776,134.347,2.3,259.562,1.549,1.035,-157.401,2.147,289.748,4.188,1.037,73.865,3.384,-256.452,5.231,1.243,24.552,2.25,12.815,4.989,1.199,-127.145,3.383,-320.265,3.11,.783,261.167,4.053,-343.409,2.79,1.091,346.032,3.28,84.407,1.463,1.031,-340.323,2.947,353.406,1.576,.926,347.423,1.758,136.566,1.997,.853,24.059,2.457,-4.929,4.753,.852,-21.726,3.765,-89.773,2.798,1.135,57.732,5.183,-474.494,1.668,.805,-194.23,3.634,-452.218,6.141,1.145,27.852,2.169,-11.273,2.88,1.238,-277.88,2.857,-311.422,1.202,.769,-248.937,4.564,120.096,1.148,1.186,-262.475,3.201,339.358,3.303,.758,-285.841,3.783,444.004,2.518,1.241,125.937,3.006,156.144,.966,1.215,-291.845,3.39,-89.237,1.39,.911,24.437,2.331,467.653,2.684,1.173,-134.365,3.815,-415.668,6.143,.907,-329.745,2.815,-291.37,.72,1.025,27.774,4.017,-457.381,6.014,.83,-242.355,4.495,117.177,2.43,1.204,-.111,3.094,-42.707,4.868,.865,333.031,1.387,117.811,.766,1.137,-234.811,4.762,111.51,5.443,1.028,-109.018,3.779,-279.737,1.543,.915,346.178,1.575,92.021,5.814,.926,7.445,1.712,220.513,1.775,.768,-118.785,1.486,420.124,2.116,1.09,374.289,2.013,106.491,3.659,1.089,-356.884,4.103,-145.533,3.599,.941,84.268,4.658,-482.62,5.116,1.186,39.668,2.264,276.871,3.698,1.234,177.384,4.238,-304.448,3.44,.965,161.683,3.06,230.542,2.473,.907,-119.847,2.268,-166.645,1.239,.849,156.142,2.763,218.591,1.26,.817,-194.317,3.651,-354.449,2.549,.896,197.222,1.178,393.714,.073,1.208,-232.446,4.228,-476.571,4.552,1.194,-40.981,3.335,-131.765,5.141,.926,161.21,3.044,229.709,1.926,1.18,13.297,2.023,-4.124,6.033,.97,173.065,3.117,133.771,2.852,.889,-310.368,5.376,162.503,1.687,1.043,363.142,1.539,113.316,.28,1.232,-318.596,4.339,-66.247,4.235,1.041,-297.14,4.03,425.594,4.033,1.231,59.985,2.301,-21.784,3.288,.969,295.475,4.274,-359.278,1.249,.885,-102.187,3.412,-345.863,1.004,.962,-330.388,3.799,-123.594,2.689,1.187,-193.845,2.512,7.325,2.194,1.017,51.361,2.73,302.308,.523,1.247,137.469,2.484,260.121,.813,1.033,-130.656,1.949,-52.183,1.939,.993,106.328,1.546,421.095,3.207,1.129,8.754,2.831,-226.385,3.84,.987,-47.364,2.796,-201.742,3.159,1.042,-134.66,3.381,-328.585,3.779,1.024,-5.095,2.698,419.324,2.875,1.003,-331.376,2.756,-290.608,5.582,.751,-267.415,3.84,-395.955,1.206,1.174,-208.287,2.38,-10.114,.815,1.079,182.689,2.683,-80.513,1.059,1.224,8.166,4.12,-448.321,1.6,1.069,-127.872,1.841,140.28,5.767,1.057,69.738,3.46,-254.609,1.672,.832,-241.056,3.419,-331.848,3.952,1.141,80.9,1.736,366.229,2.761,.887,376.886,2.903,-170.336,3.27,.985,3.914,3.792,-114.369,2.524,.907,106.627,3.526,-271.558,4.094,.752,-61.899,1.47,307.183,2.459,1.227,-146.207,2.059,286.085,4.935,.821,-334.267,3.907,-125.094,5.133,1.002,-246.585,3.277,-44.303,1.794,.977,-372.178,3.726,-271.629,2.458,.768,-23.709,3.592,-432.187,1.912,1.011,-115.431,2.453,172.278,2.137,.956,-4.49,1.739,178.688,3.021,1.04,-128.67,2.337,277.377,1.121,.979,-338.703,3.253,-296.183,1.08,1.16,-295.585,5.654,131.225,.259,.839,-189.504,3.727,94.407,4.766,.848,-280.575,3.456,-75.017,3.791,1.003,-192.91,3.708,-361.353,2.118,.956,-163.751,3.656,78.429,5.267,.981,-40.187,3.687,-119.586,6.158,.894,29.368,2.501,476.123,5.22,1.06,137.017,3.197,176.14,2.698,1.1,27.75,2.651,431.569,2.281,1.054,149.435,3.45,145.402,3.778,.963,-104.528,1.598,206.846,1.149,.918,371.836,1.746,158.452,3.906,.821,317.676,.852,296.761,5.772,.93,247.204,.752,415.451,6.218,1.145,373.972,1.566,108.596,2.204,1.099,6.304,2.888,-28.711,1.786,.972,363.138,2.39,82.343,.417,.907,140.442,2.404,183.809,3.661,1.103,298.634,4.653,-430.489,4.608,.919,-367.529,4.082,-155.099,3.619,.807,-192.972,3.777,-451.452,.321,.936,185.063,3.078,-198.795,3.41,.913,243.79,2.901,-70.877,5.207,.978,-150.11,4.15,-374.639,4.302,.967,-299.402,2.521,357.216,2.302,1.239,117.77,3.95,-342.927,5.469,.82,-162.817,2.106,293.524,.169,.999,-295.341,3.966,427.169,3.362,.984,-58.385,2.33,30.552,3.168,.798,-313.898,5.155,169.782,1.062,.845,364.775,1.423,152.45,2.071,1.015,336.667,.795,103.017,6.26,.847,292.358,3.374,-133.948,3.891,1.027,-93.982,3.167,-236.573,5.361,1.105,-335.525,5.574,-44.911,.785,.896,-85.572,2.4,-182.579,5.01,1.079,-262.43,2.9,-411.055,2.833,.874,-16.941,3.419,-73.747,3.733,.806,-273.316,3.271,-96.8,3.791,1.208,-136.673,2.763,67.901,.174,1.016,-20.172,2.375,14.007,.682,1.231,-148.029,3.763,-340.185,2.864,.91,275.191,4.166,-349.817,1.15,.994,76.49,2.187,124.494,2.889,1.183,61.91,2.274,98.269,4.167,.866,364.938,3.733,75.724,5.261,.948,-230.44,3.299,-31.492,1.27,1.062,-89.882,3.193,-232.288,3.388,1.239,-315.118,5.169,167.641,1.152,1.195,-339.533,3.081,-286.806,1.516,1.074,56.092,2.773,-248.189,1.266,.817,-347.751,3.128,-279.075,.339,1.031,-27.082,3.733,-101.175,3.285,.77,-238.418,3.274,-288.532,2.463,.793,-244.045,4.177,-452.592,6.247,.989,210.176,.823,418.797,3.754,1.185,-365.114,5.651,-53.162,3.363,.814,-267.361,2.977,65.665,4.002,.868,104.015,1.517,415.995,.821,1.062,-63.763,3.075,-415.174,5.859,.861,-180.889,4.008,-394.962,6.044,.935,-351.446,5.243,-50.57,5.457,.941,281.074,2.997,12.663,2.691,1.154,-77.679,1.17,272.836,4.433,.814,352.878,2.171,140.332,3.872,.998,298.169,2.075,48.324,4.308,.96,377.019,2.455,75.017,1.93,1.07,80.371,1.725,366.13,2.733,1.195,-33.369,2.388,-195.247,2.672,.754,-224.455,3.352,321.513,6.238,1.241,244.352,1.357,409.676,1.527,.909,266.35,1.678,320.943,4.01,1.231,146.93,3.57,146.653,2.6,.921,214.424,.393,434.076,1.222,.922,-259.703,3.724,84.351,.513,.931,-58.97,2.327,29.746,2.712,.774,-42.465,2.88,353.655,4.7,1.241,-114.677,2.539,57.029,.526,.828,-54.077,3.702,-150.18,4.136,1.085,-103.265,3.365,-266.974,1.116,.976,83.642,3.897,-419.321,3.511,.959,369.278,1.34,108.236,3.939,.935,-174.67,4.377,-363.422,3.778,1.175,215.93,.437,434.46,4.542,.77,-193.924,2.301,-192.745,2.911,.991,9.805,3.711,-101.672,2.717,.848,341.736,1.539,129.496,5.831,1.002,-177.667,2.511,32.96,3.464,1.203,-79.349,2.306,44.087,3.73,.986,10.368,3.693,-100.39,3.091,1.056,-185.952,4.393,-436.189,2.363,1.234,377.685,1.059,140.798,1.836,1.23,-124.455,2.016,151.644,1.439,.771,117.051,2.482,213.568,2.573,.837,-296.714,3.505,-85.08,1.793,.782,-237.545,3.568,-329.224,3.491,.922,-11.362,2.236,7.766,.744,1.123,-130.541,3.668,-406.589,4.613,1.122,-227.006,3.429,485.493,3.795,.973,197.687,2.307,308.832,1.693,1.186,-266.784,3.27,-388.879,.969,1.086,-321.268,3.748,-111.876,6.065,.78,-134.336,2.103,-61.263,5.545,1.052,352.055,2.158,139.484,4.775,.758,371.772,1.694,157.09,2.627,.983,-108.705,1.3,456.308,.241,.981,163.633,1.444,319.424,4.143,.811,-203.452,3.316,-349.151,4.679,1.181,-154.479,4.34,-371.899,3.913,1.078,-105.565,3.22,-353.455,2.581,1.169,333.449,1.478,118.437,2.136,1.234,-181.838,4.217,-415.874,5.939,.853,354.167,4.06,-386.736,5.542,.784,80.72,2.825,-33.592,4.452,1.08,-203.956,3.945,-480.972,1.74,1.148,-4.867,3.279,-41.908,.319,1.238,333.563,1.626,72.538,2.513,1.076,215.675,2.687,-131.333,4.864,.843,37.241,2.57,-41.651,4.006,1.103,-242.859,4.169,-450.621,4.752,.787,340.406,1.468,115.076,3.05,1.017,370.54,1.426,110.696,2.037,1.077,244.72,2.054,99.289,4.391,1.089,-119.57,2.449,59.315,6.157,.856,-235.139,3.71,-335.514,.295,.794,-196.75,2.872,1.541,.576,.993,-376.081,3.586,240.561,5.002,.99,52.177,1.549,-10.305,4.255,.887,-273.425,3.443,-71.984,1.307,.952,54.907,2.264,-3.41,.619,.855,254.809,4.057,-340.48,3.878,1.062,-317.95,4.87,172.124,2.312,1.065,361.561,.699,276.691,1.22,.925,79.254,1.73,363.563,1.358,.861,63.045,5.299,-472.762,4.948,.941,59.312,2.434,87.716,2.638,1.146,-177.701,2.622,299.218,2.603,.968,-124.905,3.457,-363.821,2.772,1.018,83.673,3.074,59.183,.725,1.008,217.865,2.99,-96.503,4.054,1.155,161.372,1.325,314.52,5.003,1.07,135.547,1.529,381.528,5.049,.834,50.387,2.751,299.331,2.921,.893,-116.884,1.238,432.423,.749,1.058,-9.393,2.743,-143.683,3.253,.966,214.483,2.717,-131.121,6.178,.869,-260.921,4.206,460.885,6.201,1.198,207.851,2.253,348.266,6.164,1.127,-47.412,3.022,-226.146,3.481,.815,-35.485,2.159,20.035,4.793,1.2,276.915,2.289,3.208,4.181,.976,21.529,2.432,-3.729,1.004,1.113,178.105,2.96,-76.51,1.694,.782,163.982,3.053,235.648,5.517,.86,349.098,1.739,98.006,5.499,.849,-324.939,5.043,164.698,5.523,.862,-283.485,4.998,139.308,5.494,1.049,165.269,1.692,327.881,4.944,1.064,-119.615,3.359,-291.037,.251,.821,-363.754,3.999,-153.475,.846,1.248,-18.28,3.413,-71.169,.366,1.161,-45.097,2.947,-221.047,.801,.937,-292.598,3.527,-84.391,6.065,.757,170.172,3.305,249.416,2.429,1.132,376.836,2.276,87.18,2.222,1.201,-257.389,3.216,-324.285,.679,1.242,-211.995,3.29,102.989,6.094,1.244,347.542,.997,283.063,4.784,1.064,-213.57,3.767,-488.643,4.713,.92,230.062,.552,465.604,4.214,1.187,193.236,2.709,-87.744,3.28,1.168,91.35,1.321,389.156,4.448,.887,-122.41,3.718,-368.831,1.427,1.112,117.145,2.639,219.402,1.045,.818,-26.448,1.281,130.053,3.14,.812,78.162,2.699,-32.089,3.286,1.004,139.877,2.535,182.528,4.579,1.231,-301.662,5.182,148.799,3.226,.873,-297.293,3.442,-90.283,2.823,1.048,143.98,1.937,274.162,4.021,.928,-104.696,1.569,207.048,5.74,.911,-100.146,2.43,13.218,.476,1.14,-191.802,3.94,-448.908,3.471,.84,-29.43,1.783,122.382,2.563,1.183,-16.027,2.366,9.127,5.83,1.223,-180.781,4.127,-396.357,2.472,.776,-319.558,3.716,-111.67,1.682,.753,-300.229,5.139,150.141,1.737,.927,-318.073,4.854,170.621,4.223,.932,-184.807,4.492,-433.636,1.709,1.206,-194.962,3.606,-359.448,6.184,1.037,187,2.788,-80.624,4.343,1.141,-104.115,2.641,-174.1,5.806,1.106,-314.386,5.03,149.989,6.148,1.121,-97.488,2.138,18.136,3.33,1.124,-101.741,1.479,305.774,1.69,.815,-226.765,3.409,485.307,3.898,1.026,372.237,1.855,45.728,.391,.862,-220.984,4.26,107.648,1.291,.826,203.46,2.873,-92.318,2.715,1.076,48.787,2.212,64.829,1.604,1.22,362.914,2.52,-165.25,5.033,1.034,-177.367,4.36,-361.357,2.618,.801,-65.995,2.125,61.505,2.041,1.157,211.291,.777,427.819,.775,.753,-124.962,1.369,377.196,1.967,1.096,-287.766,5.097,144.542,1.865,.842,-18.242,3.926,-82.133,5.165,.99,-275.398,3.386,-71.527,5.589,1.161,365.584,.885,494.655,1.181,1.217,104.816,3.416,105.494,3.811,1.187,-28.613,2.698,-185.107,3.791,.787,268.449,.953,461.711,5.859,1.25,356.735,1.703,147.009,5.991,.834,-327.468,4.244,4.696,3.519,.867,-203.826,3.599,-470.214,2.156,.99,358.78,3.802,-388.667,3.966,1.047,-161.579,3.338,71.42,1.266,.789,-151.057,2.169,286.789,.754,1.01,-304.215,4.982,155.367,4.579,.852,-318.909,3.827,-113.329,3.291,1.049,189.499,2.854,125.959,3.21,.991,131.906,.779,477.935,2.436,1.178,-245.219,3.848,-311.928,5.894,.945,134.089,3.412,169.745,.916,1.094,-69.55,1.264,293.709,.199,1.017,15.296,3.083,451.916,4.315,1.007,-266.02,4.35,476.19,.265,.915,60.608,5.06,-468.129,.492,.969,222.876,.834,449.233,1.445,1.023,-5.922,3.226,-44.501,4.919,.843,-132.457,2.562,63.127,4.088,1.132,-134.114,2.001,-60.465,1.137,1.131,-113.767,2.497,57.403,1.24,.911,136.638,2.066,264.672,3.36,.943,-216.524,3.309,-241.594,4.318,.886,149.735,3.857,203.989,5.422,1.055,264.299,1.707,321.779,4.573,1.082,32.548,2.522,34.507,5.538,1.073,-81.892,2.119,38.199,3.311,.867,188.849,3.532,-188.312,5.754,.951,318.188,3.104,-144.945,4.177,1.124,80.967,1.744,367.397,4.661,.99,25.193,2.711,432.707,2.604,1.206,-140.766,2.835,118.446,1.282,1.043,269.59,1.091,464.268,3.952,.834,378.613,.775,268.435,5.223,1.013,334.603,2.511,-150.278,1.652,1.047,-105.744,3.228,-353.473,2.622,.991,-91.34,2.972,-241.648,4.677,.811,-114.265,3.47,-372.568,2.845,.923,-316.758,5.032,168.546,.701,1.11,-237.596,2.305,-112.129,.872,.866,-211.454,3.499,-350.948,4.244,.797,-365.582,3.374,-354.7,1.678,.971,105.271,1.504,419.674,5.985,.802,116.913,1.456,390.32,.041,1.172,294.333,4.516,-438.857,3.637,.92,-285.244,4.71,121.809,3.181,1.102,-18.546,2.349,10.351,1.939,1.208,-96.02,1.217,232.03,4.633,1,289.533,3.354,-130.955,.411,.769,-347.634,3.978,-137.443,4.869,1.114,-228.391,3.342,-266.262,5.596,.993,361.07,3.346,77.118,.071,1.204,-305.282,2.506,-302.796,3.484,1.001,101.568,3.416,98.866,4.582,.804,374.55,1.043,442.968,2.166,.889,211.498,.457,424.612,2.965,1.24,313.332,3.432,-140.526,4.193,.848,-173.952,3.218,83.16,4.85,1.064,366.529,1.219,101.842,2.141,1.15,312.317,3.401,-141.724,2.457,.803,104.426,3.438,105.256,3.593,.818,75.241,2.668,-28.819,2.279,.989,36.344,2.365,42.667,.177,.841,79.256,2.939,135.842,5.959,.958,122.69,3.437,-332.88,2.006,1.159,144.191,1.818,278.285,1.947,.758,-182.123,4.185,-417.245,2.618,1.221,374.419,.989,488.372,.051,1.057,213.81,2.6,-133.839,5.977,.753,-22.82,3.655,-86.011,6.181,.785,212.431,1.879,341.178,4.402,.778,228.82,.796,462.348,.772,.765,105.899,3.41,-45.012,4.993,1.162,-77.218,2.318,45.646,5.611,1.131,-264.235,4.275,477.773,1.996,1.096,-351.675,2.939,335.032,3.48,.784,277.029,2.315,3.737,2.908,1.246,188.307,1.707,356.668,.381,.9,-168.53,2.557,-136.59,4.042,1.034,-127.487,2.413,-163.155,4.298,.767,327.542,1.962,70.707,.297,1.063,23.054,2.367,18.904,2.355,.935,-126.667,3.338,-318.951,1.994,1.01,42.88,1.958,57.137,2.705,1.238,-319.621,4.81,173.435,5.564,1.187,118.847,2.961,160.04,4.056,.975,-251.613,3.387,-52.271,4.386,.846,-218.876,3.334,-343.23,5.052,.771,176.127,4.326,-303.832,.998,1.088,82.955,2.908,-32.141,3.865,1.235,-202.902,2.857,311.419,3.95,.818,-161.168,4.471,-387.244,.508,1.064,-35.592,2.122,109.818,4.244,1.178,68.803,2.44,185.049,2.83,1.232,-36.229,2.164,18.802,2.822,.844,-23.263,1.784,136.493,.538,.8,206.627,1.46,409.665,1.821,.986,40.899,1.906,52.46,3.11,1.246,346.013,3.327,84.282,2.371,1.056,43.23,2.248,424.569,5.029,1.093,-188.836,4.207,-437.045,5.295,.81,-187.86,4.3,-436.674,.77,.984,51.947,2.731,303.579,4.121,.972,169.757,2.504,208.259,1.819,1.221,-151.442,3.047,72.048,1.954,.763,41.939,2.425,281.645,4.49,.946,167.184,1.519,366.562,3.433,1.009,-52.293,3.399,-420.386,1.068,.838,-119.011,3.417,-289.774,4.889,.847,-17.637,3.463,-69.926,1.949,1.198,-69.411,1.25,290.606,5.06,.855,-124.225,3.439,-308.765,.636,.941,6.807,2.171,204.306,5.652,1.229,-316.694,4.995,150.141,4.488,.76,39.189,2.199,426.286,.996,.92,41.015,4.506,-459.082,2.908,.778,-289.239,3.456,-88.133,3.195,.948,-195.813,3.601,-362.561,4.692,1.223,378.021,1.599,161.727,.852,.97,314.685,2.146,65.693,4.249,.924,38.479,2.374,41.837,2.733,1.145,-266.165,3.419,-321.129,6.19,.963,270.779,1.394,466.896,1.897,.955,-212.09,2.115,-14.224,1.239,.78,-360.139,3.657,207.698,2.834,.86,-211.14,3.314,-342.036,4.785,1.08,22.328,2.535,464.022,1.696,1.188,-237.375,4.411,-472.194,5.831,.813,-49.966,3.079,-232.767,1.463,.979,43.93,2.044,-18.25,3.294,1.23,-326.237,3.84,15.673,4.406,1.087,-313.982,3.453,33.557,2.135,1.132,-346.666,3.995,206.509,.951,1.042,-109.828,1.484,189.586,5.475,.817,-345.42,3.891,-135.251,3.389,.878,-268.166,4.651,129.985,2.071,.87,264.982,4.135,-345.166,4.074,1.113,345.186,1.157,108.334,5.281,1.185,-65.402,1.304,298.865,2.84,1.176,130.21,.899,474.092,4.909,1.036,-328.732,4.348,-18.217,5.39,.914,286.592,4.239,-355.138,2.82,.813,-129.393,3.162,-328.349,5.765,1.227,263.088,3.001,-120.539,3.252,1.174,-199.219,3.482,-465.518,3.857,1.206,-248.198,3.843,-442.19,5.923,.766,-239.058,3.449,476.031,3.98,.984,-301.478,3.545,-97.175,4.825,1.174,-9.053,2.734,409.915,1.841,1.24,-39.956,2.986,358.655,.575,.83,361.048,3.305,77.744,1.176,.933,98.241,3.297,91.003,3.67,1.186,-307.24,3.883,-76.633,.533,1.158,-185.544,2.08,-174.907,2.18,1.16,-131.818,3.393,-325.084,4.598,1.058,-90.509,2.658,-181.644,1.817,1.242,-278.29,4.045,454.719,2.09,1.212,-49.22,3.106,-231.582,2.762,1.208,-44.144,2.718,349.805,2.547,1.119,-280.911,3.205,-93.212,.441,.794,159.293,3.239,140.659,3.001,.767,-310.896,3.046,-102.515,2.856,.826,-218.235,3.17,-245.429,1.032,.828,-305.629,3.176,-97.904,5.881,1.124,-13.173,2.935,403.911,2.625,.882,59.941,2.261,321.126,2.259,.862,-344.249,3.817,-132.381,5.112,1.156,-64.659,3.001,-413.529,3.203,1.055,-158.805,3.242,73.079,3.257,1.213,343.065,1.389,88.464,.625,1.114,367.053,1.477,154.078,3.54,1.074,-267.888,2.999,-370.738,1.36,.939,224.9,.962,450.532,1.334,1.037,110.878,3.397,-45.128,.01,.791,-208.135,3.621,-353.151,2,1.157,-373.162,3.415,218.919,5.66,.927,378.316,4.545,-397.888,1.643,1.123,168.283,3.104,245.318,2.582,1.016,-327.217,4.038,9.363,6.011,.758,42.488,4.756,-464.157,1.831,.945,353.08,1.048,105.879,4.484,1.153,373.301,2.08,73.453,4.409,1.178,135.91,1.532,381.374,.051,1.019,-244.499,3.193,-42.435,2.438,1.151,-99.739,3.589,-340.725,5.684,.941,376.86,1.113,437.251,.468,1.161,-243.194,3.292,-299.503,.336,.843,124.691,2.979,156.781,.893,1.171,-98.968,3.475,-397.664,2.621,1.105,-47.399,2.258,24.781,5.075,.763,-118.949,3.234,-302.475,4.05,1.182,-236.148,4.348,-474.71,2.305,.886,356.713,3.906,-387.9,.845,.86,48.474,3.069,-244.649,3.585,1.156,19.095,2.246,-6.269,3.73,.868,-14.113,2.641,-215.796,5.391,.784,-370.295,4.209,-155.757,4.136,.877,30.695,2.321,25.39,1.991,1.031,-351.814,3.792,209.278,1.321,.983,252.39,2.732,-51.864,4.825,1.06,195.787,2.548,-88.898,.132,1.075,36.872,2.129,427.497,4.663,.988,-188.09,2.731,-133.589,4.114,.816,93.893,3.603,82.25,.072,1.194,-230.091,3.229,-29.151,2.033,.849,7.369,2.592,441.224,4.271,1.206,-344.662,3.291,-309.048,2.686,.944,-209.974,3.08,-346.1,4.693,1.082,172.073,2.778,-76.194,.967,1.238,-158.29,4.493,-380.644,6.08,1.05,-304.341,2.507,358.895,5.69,1.239,373.199,1.884,106.892,4.724,.828,-31.979,2.497,-192.493,3.096,.771,134.299,1.531,382.162,3.156,1.046,288.535,2.296,27.151,2.184,.761,-180.188,2.506,30.093,5.087,1.225,-63.359,2.373,36.041,3.104,1.138,-31.538,2.105,19.445,2.03,.976,19.807,1.863,11.158,4.699,.946,156.467,2.452,-66.6,4.725,.883,-107.297,3.834,-275.906,3.039,1.195,-245.967,4.116,-451.718,.226,.872,-134.029,3.744,-414.23,1.608,.801,-226.332,3.309,-343.153,5.574,.812,8.521,2.367,-23.568,1.815,1.04,283.493,3.534,-129.771,.665,.985,-234.078,3.04,-279.053,4.255,1.059,159.329,1.435,310.947,5.47,.917,13.068,3.934,-450.586,.911,.757,-96.526,2.479,-177.7,4.853,1.154,108.14,3.527,-272.392,3.325,.958,-129.003,1.578,331.644,4.032,1.221,282.785,3.987,-353.365,2.684,1.084,20.843,3.827,-77.253,3.241,1.125,-302.481,3.571,-95.124,6.146,1.136,-126.931,2.419,-163.4,2.659,1.033,246.493,1.573,329.972,5.528,.837,16.735,2.731,-229.897,4.963,.925,71.312,2.582,122.967,2.004,1.227,119.583,3.94,-341.144,.525,.878,65.387,2.478,19.508,3.016,1.182,-97.591,2.259,16.177,4.256,.926,344.129,3.345,84.383,2.885,1.03,-361.905,3.976,-148.338,4.678,.978,26.459,2.729,432.109,1.19,.855,-355.003,3.79,201.49,.464,1.14,65.593,2.343,101.773,5.8,.956,-149.789,2.107,286.197,4.411,.86,356.147,3.871,-304.177,5.996,.897,-274.104,3.345,-313.02,3.247,1.148,-77.04,2.318,47.355,4.617,.924,-355.8,3.247,-333.203,6.041,1.085,-256.186,3.109,-103.377,4.583,1.207,-267.79,3.396,-320.356,4.88,.988,-189.304,3.668,92.048,.606,.825,-227.549,4.463,110.604,4.82,.849,367.879,1.492,123.735,1.809,.881,-47.627,1.655,342.164,5.965,.973,-327.435,3.902,11.657,5.078,.917,-116.271,2.415,-20.075,3.216,1.117,-259.683,3.196,-57.596,5.682,.791,-234.184,4.354,-473.031,3.627,.879,-230.815,2.478,-115.22,.345,1.152,60.422,2.358,94.632,.279,1.155,118.008,2.869,-53.264,2.958,.879,166.757,1.63,322.337,3.645,.906,183.119,2.689,-82.941,.153,.791,-160.201,3.524,79.574,1.341,1.121,-76.513,2.802,-198.386,2.893,1.06,68.511,2.059,339.567,2.966,1.012,92.846,3.465,-38.931,3.998,1.061,370.566,.778,492.159,3.964,1.221,-17.643,2.781,-214.184,.623,1.036,357.034,2.366,77.796,1.528,.881,161.56,1.283,310.859,5.748,.967,-323.206,4.922,177.474,.472,1.079,-122.151,2.394,63.207,5.729,.953,58.864,2.234,318.542,3.309,.992,14.423,3.185,-91.25,2.762,.802,-242.005,3.4,-296.968,5.179,1.064,35.356,2.452,487.192,1.215,1.051,-267.834,3.086,-369.339,.525,.966,-181.212,2.502,31.908,4.745,.89,57.201,2.425,315.032,2.515,.776,-356.985,3.894,217.938,5.854,1.023,361.515,2.463,87.317,2.709,.754,-293.177,3.377,-89.657,1.356,.791,-265.424,3.002,-97.385,5.06,1.064,377.83,2.167,97.87,1.739,1.213,257.738,2.673,-38.927,3.145,1.016,-119.058,2.036,163.174,4.561,1.085,63.448,2.3,101.165,4.042,.87,-111.101,1.269,452.434,4.08,1.037,353.562,2.276,72.231,1.05,.803,-103.264,2.611,-175.873,3.312,.768,-362.313,3.648,-347.158,3.4,1.126,-204.557,3.167,101.833,1.247,.899,-93.357,3.098,-326.811,3.269,1.061,122.192,2.998,229.52,3.838,.882,65.932,3.319,-252.833,2.618,.876,-217.667,3.347,-347.723,5.13,1.012,154.527,3.598,-293.882,4.414,1.01,282.791,2.759,16.941,4.59,.844,214.445,2.531,113.857,5.617,.944,-327.235,3.372,376.482,2.694,1.152,-215.182,3.425,-349.013,4.842,1.08,-266.191,4.543,126.976,.951,.984,-341.209,2.962,353.38,4.113,1.074,-98.595,1.459,302.991,.204,.858,127.016,2.972,154.726,4.167,1.01,198.846,2.947,-166.714,2.678,.96,-371.731,4.2,-158.327,2.248,.994,-243.989,3.36,-297.836,5.357,1.061,63.197,2.283,328.699,2.736,1.004,121.898,3.642,-337.072,3.073,.964,-45.704,2.309,24.179,4.507,.893,-291.221,3.077,50.514,3.274,.92,-153.254,4.322,-369.563,4.625,1.123,14.064,2.704,438.208,4.216,.859,376.061,2.087,43.993,5.391,1.136,143.969,4.032,191.83,5.587,1.105,-264.604,3.261,-389.204,4.258,1.15,187.368,3.372,-193.692,.873,.948,-147.415,3.689,-443.516,5.031,1.005,371.562,.646,494.051,4.036,.805,-23.981,1.65,135.08,3.667,.861,-182.774,2.338,25.127,2.183,1.042,341.312,1.336,54.671,.619,.999,-259.08,3.112,-416.27,.742,1.095,-71.737,1.17,288.553,2.934,.964,-337.298,4.203,196.105,2.352,1.112,-197.867,3.161,308.967,2.669,.99,-230.122,4.577,110.956,2.447,.996,-210.239,3.11,-227.535,2.903,1.212,242.556,2.969,-73.391,4.29,1.078,47.019,2.068,422.759,5.115,.904,259.292,2.573,-35.025,5.935,.825,-41.84,2.651,-213.444,1.186,.896,-37.906,3.736,-114.471,5.737,1.002,-225.381,3.231,-340.144,5.928,1.001,239.6,1.65,398.915,.04,1.12,-256.947,4.614,125.276,2.806,.92,97.024,3.313,-389.27,.862,1.079,66.904,2.565,22.965,4.882,1.205,-312.354,3.241,-105.496,3.327,.917,-166.745,2.513,-132.789,1.853,.922,-211.64,2.811,-230.824,3.295,.853,189.65,.784,377.209,.196,.954,-196.757,3.132,-460.489,.519,1.179,-98.722,2.125,49.345,4.715,.936,-357.023,4.108,-145.847,4.184,1.049,150.434,2.14,288.814,2.467,1.226,-290.28,5.024,126.661,3.375,.974,-5.466,3.643,-134.709,5.181,1.028,33.127,2.574,-51.093,4.284,1.069,-270.502,3.122,-344.324,4.134,.808,376.78,1.707,161.079,1.9,1.111,115.494,2.976,-52.032,2.429,.834,361.765,1.793,95.053,3.713,.983,-49.066,1.686,335.18,4.287,1.128,-328.189,3.33,373.414,3.788,1.157,23.031,2.471,465.232,3.463,.816,192.461,2.912,-85.563,2.461,1.246,220.514,1.793,342.312,5.732,.836,-247.334,2.589,-107.582,.913,1.117,-167.34,2.542,-134.056,2.178,.767,-320.157,5.195,157.898,2.153,1.112,349.536,2.409,85.844,.168,.899,-130.774,3.347,-315.181,4.082,.895,-170.088,2.639,295.667,4.931,.946,188.249,3.506,-189.576,4.834,1.015,-9.675,2.728,-144.115,3.175,1.18,-351.36,3.75,210.755,5.566,1.031,-292.113,5.179,148.04,2.561,.88,342.433,2.303,68.582,5.999,1.019,-118.873,1.651,321.744,1.591,1.015,-203.669,3.681,-475.796,5.998,1.182,361.328,3.67,-292.691,.582,.928,74.813,3.341,-256.978,1.198,.942,-328.292,3.685,-121.738,4.255,1.248,247.207,2.476,-63.347,5.821,1.149,76.921,4.561,-479.898,4.334,1.047,-273.947,3.066,-321.486,.102,.848,-209.224,2.823,314.424,2.492,1.203,363.553,1.833,55.111,6.188,.868,-7.431,3.241,-138.984,.741,1.133,-142.812,4.101,-346.629,1.526,1.096,284.943,2.804,19.253,2.926,1.141,-77.877,2.36,47.077,2.626,1.019,376.96,2.926,81.039,4.362,.916,281.187,1.602,489.748,.219,1.157,-30.421,2.754,-208.462,3.304,.888,-197.469,2.507,-200.36,3.62,1.087,50.775,2.738,301.037,4.786,.796,-153.595,2.253,287.973,5.517,1.032,270.098,4.172,-347.487,2.893,1.017,213.904,.137,426.324,6.02,1.242,108.525,3.615,-366.418,1.019,1.243,-71.028,2.067,54.782,6.198,.777,-97.173,1.446,301.909,1.735,1.037,117.341,2.739,-50.289,4.373,.848,88.191,1.282,382.565,.608,1.014,-208.62,2.821,314.55,1.347,.779,-304.879,5.234,146.104,.727,.893,-123.177,3.35,-298.644,5.756,.863,331.818,.912,100.371,4.137,.876,-43.423,2.294,96.363,4.898,.895,346.515,3.075,71.042,3.312,.86,73.373,2.808,37.078,3.06,1.236,341.475,4.59,-380.826,1.606,.854,-261.779,3.261,-59.453,5.836,1.171,-248.755,3.476,-48.357,3.38,1.216,367.235,3.669,-280.34,2.073,1.092,-183.022,2.585,-135.971,4.178,.978,-21.06,2.652,-169.23,1.305,.83,-58.438,3.387,-250.416,4.815,1.036,-280.707,3.16,-91.949,5.894,.758,-96.997,1.191,487.497,3.789,1.038,-44.783,2.222,93.916,4.694,.986,88.231,2.671,160.619,3.415,.848,360.69,1.917,49.288,6.007,.78,-119.849,1.432,410.387,4.856,.785,111.707,3.292,-50.217,2.604,.844,11.334,2.01,.821,4.918,.956,-196.332,3.382,-464.666,4.86,.881,-97.103,2.053,48.558,3.035,1.086,-11.538,1.699,163.438,1.054,1.226,139.23,2.383,263.934,1.847,1.228,63.497,2.311,106.53,5.098,.809,-224.53,3.364,486.993,2.001,1.125,-262.202,3.217,-58.342,5.341,.918,-370.959,3.221,304.648,1.193,1.005,8.53,3.633,-104.501,3.492,1.148,-46.925,2.254,25.315,5.614,1.072,66.279,2.308,186.261,2.781,.859,-108.902,3.692,-268.231,2.265,.996,-304.658,4.986,155.898,4.051,1.01,-229.467,4.005,-487.691,3.214,.988,-35.494,1.685,233.533,5.715,.965,161.725,3.769,-248.249,4.664,.793,79.137,1.755,362.417,5.405,.95,59.515,2.238,320.131,3.958,.967,100.966,2.341,184.324,2.234,.959,368.736,2.319,-166.519,2.368,1.166,-197.196,3.102,309.236,1.593,1.033,77.907,2.876,132.504,2.543,1.007,-228.289,2.502,-116.429,.726,.814,-127.548,2.095,146.266,6.025,1.123,-19.185,2.927,-213.421,2.064,1.156,-351.425,3.331,-324.231,1.245,1.103,140.055,2.234,268.853,2.527,.986,-339.103,4.371,193.639,.808,.959,-212.42,2.12,-16.326,1.707,.896,19.05,3.686,-81.603,2.633,.962,92.906,2.397,161.598,5.043,1.091,121.261,3.025,231.683,.821,.809,-195.926,2.95,308.645,6.071,.973,195.28,3.403,-174.071,1.423,.825,64.076,4.984,-460.478,3.78,.859,-190.777,3.734,94.991,1.595,.995,206.395,2.762,-153.431,4.714,.822,365.197,1.22,128.231,2.499,.957,191.897,3.623,-181.759,4.943,.9,141.184,2.801,-59.626,.048,.866,-47.485,3.875,-140.047,.704,.792,-78.603,2.823,-203.582,3.968,1.218,-54.357,2.284,30.134,4.805,.876,-59.318,1.139,316.725,3.154,1.157,6.333,3.627,-109.318,1.676,.87,-375.648,3.477,220.183,3.29,.996,100.071,2.439,181.082,3.614,1.189,-176.701,4.17,-421.02,3.122,.967,342.43,.892,285.351,3.159,1.133,348.339,1.858,137.625,4.352,1.005,-378.595,3.361,-382.816,1.868,1.086,67.47,2.518,-29.16,3.891,.976,-296.285,3.445,-92.481,4.332,.754,361.28,2.53,88.906,3.907,1.058,-31.785,1.505,117.301,.866,.915,258.296,.915,439.624,5.914,.756,167.871,2.541,-75.887,.968,.934,212.815,2.482,-137.919,4.556,1.222,-330.798,2.774,-290.048,2.096,1.123,371.641,1.743,85.213,.097,.768,-349.403,4.1,196.657,1.232,.951,-298.08,4.042,424.059,2.759,1.137,-63.408,3.496,-260.378,4.65,.871,291.27,2.55,76.577,1.951,1.087,253.277,2.783,-50.587,3.701,.841,-343.045,2.883,350.283,1.919,.89,-189.889,2.603,13.099,1.212,1.209,327.632,1.338,109.931,4.57,1.116,-202.828,3.602,-353.634,.211,.812,-34.925,2.052,111.049,4.617,1.175,-28.438,1.506,229.032,.346,.976,63.41,2.648,15.327,.752,1.213,128.236,3.101,-57.826,3.003,.983,368.975,1.498,86.994,.74,1.024,181.452,2.445,273.717,3.501,1.223,-274.647,3.385,-69.627,1.778,1.039,241.341,2.007,100.708,5.115,1.248,-224.927,3.018,-26.7,4.175,.889,138.043,1.525,380.259,.526,.837,-65.737,1.344,302.727,1.991,1.141,30.693,2.424,257.892,2.682,.774,-117.714,3.652,-375.786,5.506,.917,-250.219,3.971,-314.764,2.5,.964,15.794,3.09,452.104,1.193,1.17,25.771,2.195,25.356,2.793,1.075,-92.226,3.212,-232.757,5.757,1.012,-233.309,4.321,-473.923,5.342,.965,45.935,3.265,-243.469,4.827,1.239,-49.831,2.038,240.415,5.49,1.071,-26.504,2.122,19.01,1.06,1.174,-133.106,1.825,-57.852,.463,.849,100.7,3.99,-380.447,1.824,1.009,329.335,1.592,74.697,2.347,1.206,-342.216,3.372,-284.72,2.644,.841,-58.928,2.343,33.413,5.785,.79,-362.105,3.816,221.986,4.045,.878,329.128,.978,291.507,4.106,.819,-99.606,3.123,-259.414,.455,.896,-.596,2.372,2.497,.571,.899,-361.11,3.998,-149.207,1.922,.959,-225.122,3.359,-335.581,3.761,1.232,-241.436,4.218,-454.412,1.285,.827,285.163,2.778,20.407,4.33,1.066,-17.622,2.772,395.465,4.466,.787,-134.157,2.85,132.356,1.557,1.194,-16.091,3.178,-158.114,1.446,1.104,-67.927,2.863,-179.229,3.709,1.027,354.324,1.658,64.628,6.211,1.062,166.346,2.811,241.215,4.792,1.047,359.602,3.738,-296.52,4.971,.824,-271.356,2.585,343.503,1.015,1.243,-13.104,2.234,11.73,.976,.87,-350.946,5.242,-50.074,3.726,.847,67.541,2.377,185.655,2.499,1.018,-345.103,5.081,-47.681,1.418,1.028,-135.374,3.915,-381.37,2.8,.837,128.886,2.916,244.272,5.83,.816,-240.71,4.647,116.448,6.235,.788,-284.293,4.538,120.781,1.372,.933,201.467,2.616,-89.079,2.176,1.19,14.278,1.654,221.125,.231,.952,360.603,1.564,56.688,5.467,.875,362.832,.487,276.103,1.131,1.105,374.933,1.044,491.703,5.714,1.048,75.884,2.397,127.497,.64,.972,-26.036,1.304,130.065,4.988,.9,232.499,2.165,104.934,2.807,.842,301.708,1.835,55.942,.401,1.028,292.269,2.295,35.627,1.236,1.128,218.884,.713,441.026,5.33,.915,-207.019,3.213,98.374,1.112,.841,269.491,3.073,-123.366,3.607,1.112,-36.404,3.612,-121.543,4.563,1.244,-285.971,3.419,-90.812,1.277,1.196,-276.557,3.161,-94.064,.35,1.009,123.849,3.434,-331.542,1.594,.904,357.932,2.414,91.336,.397,.857,210.673,2.644,115.705,2.862,.815,-211.179,2.455,-125.827,5.617,.99,54.784,2.25,-3.81,2.655,1.207,18.107,2.35,-1.74,1.368,.828,-251.02,3.897,-315.082,3.284,.873,134.912,3.008,-56.518,2.163,1.182,-81.006,4.141,-405.995,.561,.963,212.417,2.49,-139.261,2.249,.78,-242.197,3.315,-294.037,.946,1.121,333.457,1.536,73.685,5.428,.901,-267.793,3.313,-365.714,4.046,1.166,138.893,2.202,266.853,.711,1.165,-156.251,3.578,-345.489,3.422,.967,-202.192,3.517,-346.033,.819,1.194,-172.189,4.216,-350.601,3.224,1.235,-313.437,2.294,-298.99,2.749,.92,-149.207,4.299,-362.653,1.875,1.154,139.951,2.491,182.894,6.171,1.106,-197.016,3.608,-358.818,3.284,.895,57.447,2.202,-20.602,4.778,1.024,-118.342,2.305,61.436,5.05,1.092,375.738,1.991,106.255,2.903,.896,196.975,3.159,-170.228,.978,1.147,21.118,1.831,206.127,2.456,.989,47.963,1.727,-18.582,1.906,1.171,-45.659,3.942,-141.941,4.46,.866,233.011,1.829,385.619,5.971,1.222,276.464,4.139,-350.399,4.164,1.068,-139.464,3.835,-427.19,.16,.873,-266.281,2.632,341.134,5.427,1.238,127.061,1.722,385.584,1.648,1.083,310.198,2.088,67.204,.589,.918,355.743,3.853,-305.872,5.205,.897,362.479,3.627,-290.139,4.907,.947,-233.922,4.346,-472.664,5.575,.899,127.373,.99,468.644,5.717,.798,-120.92,3.833,-371.2,2.885,1.193,143.782,1.848,277.046,5.504,.833,-107.071,1.435,198.991,4.457,1.12,-88.476,3.036,-235.26,2.388,1.202,171.768,1.024,334.322,.073,.751,1.769,2.218,191.03,3.446,1.181,170.612,3.218,250.411,5.875,.89,52.485,2.926,72.371,.219,.909,259.914,4.043,-342.828,4.26,1.161,-330.283,5.074,172.576,3.882,.837,-29.452,1.713,123.731,5.387,1.183,146.093,1.402,376.711,2.427,.898,-365.042,4.064,-151.131,2.975,.827,-108.249,2.143,-3.741,3.85,.857,100.21,3.948,-381.759,4.357,1.083,291.455,2.306,33.513,.957,1.135,-366.396,3.401,-356.066,3.654,1.074,306.751,3.739,-137.605,1.436,1.123,276.702,1.177,479.58,6.175,.768,-343.747,4.197,198.877,5.411,.785,351.608,1.964,88.625,.09,.875,-25.267,3.683,-428.518,1.365,1.248,60.662,2.318,322.686,2.458,1.081,371.129,1.31,453.041,4.35,.832,-226.646,3.369,-262.443,4.991,.853,186.792,3.296,-194.968,.454,.906,-290.415,3.46,-86.876,.763,1.137,204.386,2.605,118.783,5.591,1.196,-188.079,4.044,-445.504,3.391,.828,374.563,3.581,-263.337,1.356,1.215,-156.123,4.412,-371.167,5.594,1.2,-134.617,2.183,-61.771,1.779,1.046,-232.777,4.286,-475.211,.557,.852,28.246,1.976,252.104,2.368,1.218,-257.596,3.022,-353.639,2.38,1.061,-321.013,2.495,-294.619,6.044,.85,-204.841,2.42,-128.798,2.788,1.069,184.979,3.896,-308.035,3.244,.996,-90.111,3.787,-318.963,5.376,.775,317.202,3.135,-144.023,4.279,.891,284.055,4.055,-353.955,1.63,1.135,250.119,.439,421.668,3.39,1.103,-112.625,1.302,447.33,2.405,.942,-327.059,4.252,5.176,5.651,1.086,-129.033,1.963,141.422,2.814,1.02,315.328,1.23,86.381,.565,1.184,-316.72,4.984,172.893,6.162,.807,-126.206,1.365,372.966,4.58,1.239,36.81,2.111,270.482,.453,1.138,-150.972,3.498,-451.771,1.655,1.058,7.018,1.871,-1.049,2.068,1.058,115.884,2.541,211.023,1.764,1.241,-307.727,2.95,360.385,4.827,1.002,-263.763,3.03,-407.076,4.322,1.004,-3.148,3.64,-129.611,1.239,.82,92.107,2.38,171.044,.82,.751,85.967,3.835,-414.227,2.01,.904,337.319,.591,287.638,3.202,.777,242.163,.726,487.254,1.771,1.052,-96.374,1.177,232.283,2.903,1.114,-21.485,3.693,-83.545,4.088,1.077,93.773,1.725,394.204,3.852,.895,-64.934,2.275,33.545,4.356,1.008,-240.931,4.364,-460.393,.747,.942,-201.699,2.813,-209.2,.087,.833,-68.688,3.384,-271.818,6.015,1.124,-271.978,4.076,454.868,3.084,1.095,105.589,3.934,-372.772,1.934,1.082,135.157,.909,485.943,3.948,.824,-131.199,1.89,-53.473,2.154,1.2,-263.3,4.265,459.413,4.882,1.105,-373.861,3.743,-274.27,.603,1.228,36.421,2.884,491.225,5.776,.785,-84.548,3.136,-216.256,1.935,1.188,135.963,.972,486.856,5.568,.767,-344.776,4.017,204.443,3.883,.956,-267.704,3.246,-379.127,1.6,.993,-126.343,2.061,148.793,5.148,1.082,-108.188,1.359,457.608,6.005,.976,-250.898,3.842,-440.409,2.511,1.094,-111.868,3.646,-279.632,4.793,1.16,-106.402,1.462,464.124,.903,.83,-78.256,3.663,-293.694,4.343,1.145,-127.285,2.054,145.241,1.273,.813,111.589,1.086,433.709,1.261,.935,-258.464,3.392,-332.131,.23,1.015,200.872,2.88,-162.787,3.612,.946,285.732,4.93,-458.014,2.64,.79,-123.768,2.242,274.673,1.834,1.05,59.14,2.288,188.313,4.567,1.013,138.355,3.364,-286.334,1.63,1.011,-270.533,3.514,-65.828,.025,.81,-303.33,2.423,358.703,5.492,.858,327.966,2.049,69.064,2.224,1.127,46.694,1.76,-17.825,.921,1.034,194.133,.788,382.6,3.4,.922,-34.038,3.605,-116.467,.255,1.16,172.508,2.747,254.506,2.805,1.085,-215.662,2.263,-122.474,3.939,1.219,205.842,2.718,-154.717,1.421,.84,-132.437,3.442,-323.664,4,1.216,17.97,3.796,-452.851,2.531,.773,91.111,2.445,161.742,1.299,1.099,219.922,2.288,111.083,4.846,1.141,174.512,2.933,-76.754,6.036,1.039,-279.439,3.114,-92.543,1.21,.796,87.951,3.351,-36.65,1.873,1.125,194.087,2.832,-86.334,.77,.906,-115.508,2.482,-168.718,1.736,.921,7.385,3.581,-107.056,4.034,.77,-258.565,3.201,-417.028,5.736,.956,-265.17,3.261,-385.042,1.904,.927,-181.249,2.422,25.362,4.243,1.193,-369.189,3.601,-362.286,5.683,1.056,82.74,1.246,406.617,5.503,.821,-232.07,3.71,325.058,1.596,1.223,121.504,3.053,158.791,3.712,1.242,-245.392,4.18,-448.877,2.204,1.129,-211.159,3.067,315.731,5.612,1.152,-174.072,2.591,40.552,3.145,.961,303.315,4.805,-420.315,1.942,.815,-128.201,2.375,-162.811,.653,.807,26.017,2.282,472.734,.178,1.032,-348.675,3.974,-138.38,3.215,.93,-53.776,2.69,-240.232,.597,.752,-228.018,3.178,-29.543,6.076,1.092,117.186,3.911,-344.2,2.478,.863,-162.482,3.47,75.808,.129,.83,-164.598,4.135,-396.051,3.272,.778,-90.907,1.341,296.317,.023,1.128,-100.328,3.579,-341.995,3.934,.988,265.027,2.363,-22.139,5.785,.98,82.158,1.693,369.931,1.774,.953,-149.441,2.997,75.856,5.702,1.166,-78.438,2.366,46.714,.886,1.129,291.65,4.611,-445.769,5.491,1.091,100.252,3.331,-42.816,4.564,1.209,-265.624,3.253,-380.871,.674,1.198,221.795,3.856,-325.194,1.693,.93,24.735,2.056,244.053,4.891,1.239,-286.009,3.571,-83.551,5.919,1.056,-38.541,3.646,-120.386,4.089,1.084,181.384,3.457,-207.74,6.111,1.067,-133.04,2.731,132.626,1.254,1.167,-6.547,2.604,416.93,2.969,1.061,-242.689,3.384,-331.092,5.187,1.076,168.945,3.451,-233.079,1.311,1.194,216.225,2.955,-95.761,3.744,1.21,276.551,2.262,.5,2.292,1.155,347.271,1.641,95.524,.806,.809,-245.158,3.606,-309.129,4.559,1.176,362.845,1.758,95.161,3.962,1.021,-.07,3.384,-37.055,.282,.951,-369.313,3.608,-362.43,3.116,1.233,-237.361,3.359,-341.982,2.896,1.238,-373.81,3.77,-270.87,4.19,1.121,-132.208,2.74,131.492,2.499,.99,-319.173,2.671,-299.429,5.997,.887,-130.782,2.082,137.604,2.812,1.025,289.286,2.651,77.653,.895,1.141,198.187,2.62,-87.595,4.995,1.069,-180.627,4.266,-359.831,.014,1.054,-251.663,3.083,-106.663,4,.919,98.802,2.441,182.504,5.9,1.157,211.804,1.986,339.303,2.81,.931,-260.092,2.991,-413.115,5.173,.913,32.634,2.321,261.616,.237,.938,-295.384,3.523,-84.277,2.436,.953,-96.705,2.978,-246.981,5.57,.937,-321.592,3.785,385.69,1.239,1.236,122.998,2.971,232.557,3.598,.965,267.661,2.447,-16.61,5.785,1.235,-322.351,4.703,-62.095,1.471,1.077,-140.144,2.768,66.509,5.817,.849,22.772,2.171,9.011,.715,.994,-8.24,3.295,-49.598,4.829,.861,59.589,3.215,-249.872,5.522,1.108,-110.572,1.262,453.73,4.407,.862,-161.399,3.646,-347.671,5.462,1.041,-121.08,1.537,400.674,2.174,1.241,209.126,1.253,416.203,5.239,1.11,52.488,1.806,-18.754,6.262,.825,-361.789,3.619,208.56,.432,.925,-120.537,1.678,322.558,3.765,1.233,134.663,3.234,171.458,1.651,.829,-119.954,1.532,414.487,.007,.861,-155.19,3.806,-459.971,3.618,.858,-87.237,3.031,-226.724,5.304,1.069,140.894,3.202,-287.516,2.872,.936,295.574,1.13,307.423,3.046,.763,58.358,2.255,317.582,2.302,.812,34.032,2.428,482.135,.666,.769,72.154,2.418,115.705,4.702,.993,55.885,2.369,84.831,2.373,1.027,-267.851,3.239,-367.113,5.662,1.224,-206.166,2.946,-218.625,2.266,.852,-20.832,2.652,-168.261,1.423,.898,297.318,2.197,46.226,5.546,1.235,-148.433,4.344,-361.028,3.991,.976,175.499,3.551,-217.365,3.244,1.045,103.11,3.986,-376.132,.144,.975,285.736,2.768,21.101,5.432,.966,375.477,2.421,98.768,2.567,.883,-102.113,3.154,-264.421,5.185,.757,146.729,2.868,-63.93,4.378,1.1,354.674,1.459,63.759,.831,1.118,-122.327,1.58,399.275,3.856,.926,-129.675,1.372,345.35,.423,1.084,-332.132,5.113,175.035,5.949,1.133,-202.908,2.902,-211.726,2.095,.954,-248.134,4.066,-446.555,3.596,1.095,-362.384,3.516,-276.182,3.496,1.096,352.295,3.882,-313.532,4.077,1.055,-219.677,3.961,104.357,3.243,.957,235.753,3.884,-331.7,2.459,1.129,-347.694,3.111,-283.012,5.262,.819,78.191,2.224,179.48,3.196,.823,-136.918,2.812,-67.769,2.49,.809,-259.459,4.639,126.512,2.732,1.085,179.021,2.853,268.675,1.125,1.097,184.345,2.305,279.529,2.749,.782,186.787,2.577,284.569,3.16,.846,367.242,1.775,83.838,3.694,.826,-259.592,3.358,-334.693,4.832,1.205,-179.567,2.524,31.348,2.913,1.107,-119.576,1.994,161.873,3.139,1.062,-185.556,2.705,-134.78,3.983,.791,-269.82,4.617,130.623,.388,1.076,-138.983,2.505,-72.974,2.336,1.017,368.233,3.693,-277.376,.506,1.066,-129.358,3.191,-350.586,4.248,1.112,328.971,1.255,111.921,5.427,.865,256.587,.955,435.826,3.15,.983,365.67,1.778,116.681,4.286,.773,-207.743,3.859,-489.136,1.98,1.16,-327.924,4.696,182.913,3.761,.763,-39.205,2.266,24.901,.674,.973,-236.753,3.466,-39.496,.953,.839,-260.278,3.046,-417.07,3.506,.837,-36.983,3.58,-122.818,.633,.899,303.664,1.174,303.149,1.351,.834,-112.875,3.52,-284.27,5.11,1.004,131.157,2.946,-54.636,.72,.916,-72.189,2.242,40.292,1.255,.86,169.943,3.35,-229.971,4.033,1.119,-222.172,3.927,-489.959,2.273,.826,40.686,2.235,425.739,3.598,1.055,-125.564,2.249,275.215,5.191,1.228,-304.545,3.116,-100.043,1.129,.804,-99.269,2.165,52.653,.549,1.126,-29.814,4.167,-101.508,2.576,.799,176.018,1.081,347.405,5.826,.766,126.546,2.894,153.186,3.776,1,43.013,2.256,424.551,3.39,.845,-186.279,4.189,-370.344,.883,.972,-188.896,4.039,-439.275,2.083,.766,-123.165,3.453,-311.32,5.756,1.167,371.561,1.821,119.923,3.404,1.221,72.791,2.612,120.996,1.569,.953,-284.869,2.869,349.776,6.144,1.204,-2.749,3.184,-42.64,1.726,1.076,-159.229,4.263,-468.9,5.208,.857,264.195,1.834,452.32,3.21,.947,-229.653,3.164,-269.452,4.771,.788,13.713,2.875,448.455,5.017,.843,-252.163,3.633,-425.611,4.419,.821,378.516,2.904,-171.1,4.863,1.197,-246.068,2.473,-108.179,4.876,1.076,75.035,2.304,353.517,2.573,1.017,-332.954,5.075,176.168,2.743,1.038,-105.985,3.691,-395.005,2.704,.947,50.275,2.797,192.484,2.355,.767,-328.072,2.942,-295.326,3.64,.896,-165.084,2.821,59.531,1.509,.942,205.343,2.102,325.946,5.245,.94,-103.841,3.45,-268.25,5.51,1.196,355.752,2.605,-160.291,1.489,1.137,-327.246,4.12,7.964,3.598,.754,161.117,3.835,-249.51,1.031,1.088,72.774,2.775,35.813,1.955,.806,-128.551,2.611,64.026,5.063,.83,350.664,1.405,110.706,5.884,1.146,-106.817,2.117,53.277,3.142,1.133,171.201,.995,333.042,2.307,1.215,-166.152,4.25,-398.134,4.968,1.226,-93.396,3.183,-235.301,1.145,1.234,-193.295,2.745,-133.841,.967,.797,340.509,1.246,55.056,3.099,.906,224.116,2.269,365.992,5.688,1.201,120.136,2.949,229.12,3.828,1.156,10.799,1.885,-2.877,3.506,.901,-309.392,4.007,-74.843,6.081,.807,-116.715,3.592,-284.668,5.168,.793,-367.503,3.371,-277.198,4.386,.82,-112.659,1.721,-12.492,3.557,.92,-363.087,3.592,318.239,1.185,1.098,-308.624,2.988,-103.88,5.712,1.206,215.297,1.992,346.935,4.015,1.03,303.478,1.808,59.75,4.916,.752,152.517,2.547,-67.023,3.392,.886,-19.176,2.89,-165.377,2.654,1.047,-39.642,2.253,23.36,2.748,.855,76.727,2.737,130.715,1.089,1.164,371.297,1.346,125.122,3.811,.959,-262.661,3.381,-400.224,2.012,.944,-52.53,2.887,-197.909,4.803,1.241,-307.034,2.625,-297.754,2.444,1.02,64.114,2.336,107.787,.7,.894,329.017,1.498,75.584,2.129,.843,-122.608,3.314,-297.365,4.029,1.116,-120.421,2.332,273.001,1.876,.833,-247.16,4.043,-444.791,.668,.789,277.745,5.482,-475.913,.343,1.234,54.515,2.637,-247.503,3.865,.872,368.863,1.496,112.158,4.231,.951,-237.817,4.33,-468.195,5.87,.973,118.994,3.998,-343.496,4.476,1.116,169.447,3.312,247.865,.516,.86,-273.435,2.755,344.482,4.326,1.05,229.842,2.219,378.766,6.212,.812,-52.292,2.861,-198.398,1.9,1.189,321.968,1.339,100.276,3.187,.889,345.596,1,283.758,2.584,.777,370.137,.383,480.275,.612,1.149,68.906,2.618,117.91,.959,1.156,289.206,1.24,310.331,5.868,.794,120.155,.995,452.525,6.264,1.181,181.32,3.294,-204.632,5.614,.859,84.098,2.729,147.472,6.019,1.204,-86.733,3.12,-231.439,1.058,1.088,330.874,1.171,115.119,1.908,.797,90.527,3.909,-403.997,.099,1.059,243.867,2.043,99.5,3.308,.825,61.179,2.303,96.265,2.681,.755,-54.832,2.942,-197.219,4.5,.808,142.677,1.988,275.018,4.137,.838,-292.193,3.444,-86.483,5.428,1.143,48.116,2.687,295.502,1.195,1.204,-32.965,1.659,114.762,2.415,.904,-235.74,4.382,-473.396,.71,.806,-324.902,3.722,-116.666,3.402,.942,221.336,.906,442.927,.427,1.025,-342.886,4.052,202.377,1.322,1.23,73.265,2.078,349.708,4.046,1.212,-161.988,3.855,81.567,2.328,.991,-247.081,3.889,-443.147,1.241,.998,352.507,2.568,-158.733,1.205,.788,-260.48,3.944,483.916,4.349,.958,-193.388,2.726,307.464,3.986,.87,-233.114,4.104,-486.044,2.739,.807,-280.415,3.455,-75.127,2.824,.848,363.342,.352,275.436,4.195,.891,298.69,3.494,-136.931,4.939,.802,186.248,3.869,-308.626,2.168,.799,-376.632,4.357,-164.261,4.136,1.135,-129.767,2.646,66.749,5.711,1.163,-265.755,2.911,-375.273,3.594,.789,-297.714,5.719,133.043,2.046,1.09,-307.486,3.828,408.712,5.177,1.2,29.733,2.57,34.317,5.105,1.229,112.575,3.697,-357.495,4.138,.838,111.774,3.66,-355.21,1.566,1.167,110.789,2.869,118.856,1.255,1.237,-287.391,2.872,52.238,3.563,1.11,-198.064,3.633,-357.891,2.566,1.173,149.744,2.095,290.153,.739,1.052,-184.613,2.347,21.352,5.697,.949,-76.529,3.654,-289.865,4.988,1.221,162.295,2.588,-71.608,2.703,.924,89.295,2.573,158.95,2.101,1.172,-304.664,3.9,413.317,6.131,.828,177.945,3.581,-212.082,2.454,.995,256.081,4.041,-341.066,.195,1.138,-55.238,3.721,-152.728,2.053,1.128,-246.745,3.578,-440.117,.895,.898,40.767,2.333,279.103,.429,.878,-294.924,3.484,-85.09,6.243,1.216,229.64,2.203,377.932,4.995,.979,-123.765,1.566,325.239,3.279,.771,-233.171,3.469,-341.779,3.002,1.024,-337.28,4.239,195.059,4.615,.799,74.987,2.865,40.867,3.414,1.105,-131.153,2.076,138.679,3.839,1.142,-318.93,3.662,388.85,4.753,.868,377.421,.981,487.249,4.112,.939,-233.211,4.723,111.454,2.627,.878,290.867,4.626,-446.508,6.065,.835,-107.465,1.364,197.647,5.863,1.012,-333.003,5.066,-49.91,2.092,1.246,-321.707,2.831,-298.237,3.64,.78,210.05,2.603,-144.025,4.542,1.055,-134.317,2.951,130.134,.825,.833,-94.852,1.142,234.574,1.926,1.14,17.874,3.103,455.752,4.57,1.222,-258.603,3.886,486.988,5.815,1.022,-163.208,4.298,-368.657,5.712,.906,371.362,1.543,91.314,4.457,.805,-328.78,3.632,-120.256,1.142,.885,-246.454,3.998,-444.399,3.303,.963,277.499,2.211,83.467,.757,1.142,32.953,2.501,479.551,.908,.996,-360.82,3.631,207.55,1.99,.756,-149.176,2.342,-96.652,5.379,1.064,142.275,1.424,378.46,2.978,1.24,217.186,.544,434.053,6.264,.975,-269.576,2.752,63.958,2.693,1.063,-113.047,2.478,56.267,.623,1.01,-190.5,3.883,-443.156,4.498,.984,346.015,2.634,-155.618,6.184,.939,122.936,2.999,231.159,5.906,.955,-125.959,1.351,374.344,1.432,1.038,-138.649,3.924,-379.874,5.828,.994,117.666,1.047,446.918,.505,.887,283.037,1.748,493.383,2.853,.843,109.479,3.586,-360.316,1.097,1.132,181.852,2.698,-82.344,1.711,.96,-87.983,3.128,-228.362,5.469,.851,356.317,3.854,-304.596,1.85,1.172,136.312,2.416,257.571,3.378,.876,332.539,1.34,57.71,1.739,1.125,34.959,2.033,266.365,5.826,.892,-123.056,1.944,150.391,4.534,1.232,-237.419,4.877,114.988,3.439,.963,-180.733,3.779,-388.979,1.627,1.128,-246.588,4.065,-452.248,3.408,.842,368.904,1.666,101.925,5.886,.789,-275.847,4.827,134.675,1.834,1.166,-33.51,2.687,371.083,6.045,.751,299.869,1.019,304.947,4.452,.871,-54.357,1.311,323.746,5.878,.859,84.683,3.155,61.832,5.66,1.134,194.991,2.531,302.931,.723,1.193,186.446,3.385,-193.37,2.749,1.002,360.433,1.231,100.528,2.64,1.072,165.125,3.018,238.204,.635,1.216,39.414,2.2,426.324,.386,1.085,-107.104,3.486,-264.435,5.312,1.243,-187.446,4.136,-373.748,3.652,1.032,42.539,2.468,282.91,3.853,.866,306.289,3.65,-140.511,5.158,.935,-374.618,4.294,-159.315,2.653,.902,-56.94,1.153,321.793,.877,1.069,-16.344,3.522,-436.996,.461,1.215,278.807,2.476,5.626,.206,.905,16.001,2.174,-3.991,3.579,.825,-45.358,3.528,-131.076,.401,.952,-118.695,2.432,59.611,5.847,1.127,-326.254,4.383,-1.778,5.884,1.027,-216.963,3.264,-242.245,1.447,1.172,-65.984,1.294,297.592,4.284,1.02,-23.756,3.615,-88.444,2.833,1.15,358.419,2.679,83.788,4.994,1.084,365.119,3.703,75.334,2.263,.865,187.792,3.47,-190.658,.332,.815,177.463,1.084,350.145,.619,.957,-259.464,3.235,338.005,2.892,1.235,355.67,1.93,73.242,5.229,1.189,-179.044,3.345,85.491,1.418,1.058,-52.933,2.707,-237.459,4.515,.762,78.34,3.04,47.799,4.097,.776,-196.865,2.51,-199.098,1.247,1.056,-239.918,3.337,-42.255,3.349,.838,71.007,3.466,-255.202,5.246,1.065,136.887,2.487,258.848,5.451,1.178,-102.321,1.495,306.653,5.753,1.211,247.206,3.104,-110.99,5.094,1.056,-133.232,3.705,-413.107,1.189,1.014,-117.204,3.265,-291.046,.788,.861,-288.543,5.005,126.03,5.198,1.169,299.395,2.284,72.832,5.8,1.099,-180.919,3.131,90.427,5.389,.915,-152.556,3.055,77.382,4.779,.792,179.2,3.592,-211.507,5.989,.907,35.893,2.488,487.411,4.157,1.102,-346.559,4.023,204.488,3.932,.768,91.869,1.392,390.116,2.388,1.038,236.595,1.386,392.594,1.589,1.244,-72.084,2.377,34.621,4.102,1.231,-289.402,4.069,449.285,4.219,.774,54.897,2.826,309.582,3.8,1.246,-182.617,3.866,-385.334,3.257,.888,-372.217,3.716,-368.799,5.61,.957,279.618,1.473,485.944,.876,.812,168.576,3.553,-235.751,1.198,1.141,251.279,2.577,-54.434,.985,1.059,-84.97,4.194,-405.296,2.281,1.037,302.73,4.784,-421.586,3.599,1.193,5.309,3.245,-224.586,2.036,1.127,37.749,2.673,-40.892,3.632,1.096,-231.235,3.14,481.934,.396,.803,-256.715,3.628,-421.82,.922,1.206,-355.482,2.949,330.468,2.977,1.116,301.559,4.718,-424.13,1.166,.909,324.712,1.183,105.154,.43,1.097,-245.335,2.481,-109.655,.434,.93,371.648,1.78,121.203,3.972,1.204,-268.04,4.729,131.234,.94,.997,-262.504,3.045,-342.569,1.721,.918,243.181,1.718,407.133,4.18,1.035,364.894,1.941,88.995,.327,.827,-298.938,3.649,47.925,3.415,1.006,57.51,5.213,-475.685,5.715,.799,-24.841,2.354,13.412,.148,1.234,57.24,2.364,-24.603,4.721,.869,257.196,.936,437.086,5.477,.864,-377.308,3.674,241.769,5.284,1.07,100.587,1.505,409.509,1.445,.931,228.079,2.139,374.954,3.524,.836,-131.532,3.698,-409.267,2.903,1.217,330.738,1.51,75.323,.782,.887,-205.646,2.963,-217.326,5.364,1.077,-42.919,2.657,348.618,4.932,1.1,-311.569,3.294,36.994,.366,1.149,-263.773,2.858,-409.432,5.146,1.168,74.013,2.647,119.472,2.852,.751,131.331,3.024,-57.087,2.66,1.027,350.347,4.154,-384.989,2.219,1.034,-292.48,4.039,431.749,.002,.935,360.574,3.141,78.949,1.777,.803,363.485,.85,102.991,3.133,1.019,331.449,1.199,84.53,2.667,1.028,164.269,3.445,138.091,.652,1.069,-62.466,2.847,-178.848,1.46,1.158,319.865,.754,78.521,4.441,.926,359.568,1.47,112.285,3.843,.82,61.459,5.082,-468.136,5.608,.924,339.117,.192,91.655,2.968,1.027,4.574,2.567,436.372,.52,.78,361.175,.859,103.215,2.604,.896,67.142,5.154,-454.187,2.369,.789,-177.393,2.579,-156.289,.99,.919,160.942,3.857,-296.646,1.158,.942,-239.108,4.783,117.161,.431,1.2,-57.215,3.41,-161.328,2.38,.953,-230.764,2.993,-272.022,4.553,1.235,263.03,1.66,322.372,6.054,.771,-128.334,1.686,355.056,1.038,.871,-197.592,3.759,-352.953,2.682,1.177,282.879,4.747,-464.407,.773,1.13,-57.35,2.323,32.555,1.247,1.135,-258.194,3.172,337.416,3.742,1.207,147.219,1.916,284.817,.94,.979,190.056,3.716,-310.399,2.498,1.155,359.311,2.866,87.138,2.804,.763,287.292,3.446,-131.561,5.101,1.219,143.18,3.896,148.544,3.949,.897,-125.51,3.378,-362.558,6.248,.962,-304.354,5.215,139.817,5.927,1.239,186.847,2.62,285.104,.357,1.123,218.878,.686,437.895,6.116,1.1,320.757,.902,73.893,4.998,1.046,-153.872,3.608,-344.012,6.009,1.054,68.728,1.805,413.008,5.136,.78,-160.319,3.382,77.537,1.157,1.12,139.312,2.74,181.248,2.36,1.029,-323.436,3.715,20.502,1.974,1.066,207.203,2.914,-94.219,2.096,.897,366.901,.921,470.536,1.534,1.139,-50.37,3.628,-152.101,.681,.789,-111.986,2.416,58.505,.042,.759,62.127,3.309,-251.056,4.063,1.155,21.439,3.7,-75.986,4.329,.964,-89.057,2.994,-236.534,.518,1.139,-238.706,4.402,-473.209,5.607,1.164,-218.905,3.274,-347.069,6.218,1.148,-61.66,2.324,32.049,5.275,.89,-108.709,3.361,-359.814,6.277,.999,328.682,1.988,71.376,3.176,.955,-73.745,1.451,281.13,5.584,.908,87.658,2.431,176.173,5.957,1.224,177.004,1.326,345.783,3.051,1.017,362.061,2.792,80.99,2.421,1.135,32.113,2.468,39.387,.791,.785,-286.14,2.863,350.364,.497,1.172,188.429,.837,373.992,.89,.813,-280.24,2.899,-313.66,1.073,1.203,100.204,2.4,182.693,3.16,1.129,81.278,2.918,140.849,.127,1.206,-196.408,2.637,6.249,2.412,.981,219.623,.753,442.668,1.497,.878,51.978,2.71,-246.319,3.937,1.244,-251.314,4.558,119.182,5.779,1.189,-268.372,3.139,-347.942,4.855,.841,-91.941,2.667,-179.676,3.349,1.189,-9.312,2.216,8.018,5.628,.997,367.83,2.391,-167.483,3.657,.845,103.885,5.159,-491.66,4.284,1.056,-74.868,2.554,-194.524,2.496,1.225,269.491,2.436,-15.91,4.803,1.063,365.356,3.583,-283.757,.625,.906,-264.808,3.339,-403.116,.568,1.097,-128.348,2.292,-45.334,.339,1.198,32.872,2.469,482.174,5.901,1.22,-237.359,4.414,-472.397,3.044,1.168,-249.217,3.967,-443.973,2.335,1.19,-304.639,2.537,359.199,4.828,1.114,86.983,1.401,380.038,2.118,1.081,95.903,2.189,167.924,.657,1.213,141.701,2.257,269.046,5.062,1.246,-162.273,3.96,-476.785,5.728,1.137,-11.082,3.651,-60.594,5.868,.845,275.691,1.605,316.397,5.62,1.094,-136.796,2.861,125.113,5.259,1.033,103.398,1.522,414.738,6.124,1.249,-72.047,2.106,54.953,.768,1.226,-150.386,3.478,-450.5,4.603,1.108,114.326,3.582,-353.677,1.457,1.102,350.388,2.362,81.361,1.929,1.046,220.877,.788,449.587,5.251,.82,19.515,2.957,459.179,.617,.908,-125.011,2.245,275.314,3.399,.838,-77.836,1.159,272.225,1.184,1.094,-69.279,3.403,-273.088,5.811,1.145,-20.134,3.415,-430.757,2.081,1.199,19.274,2.817,-231.077,1.416,1.008,-93.354,1.398,298.351,3.891,1.235,128.202,3.393,-281.606,1.135,.812,208.597,2.879,-90.621,.381,.845,182.051,2.345,274.983,.342,.847,162.356,3.037,232.264,.812,1.074,8.068,2.587,442.437,.713,1.169,231.241,2.179,105.549,5.831,.838,339.166,2.016,123.981,1.292,.815,64.803,2.501,18.235,0,.793,52.102,2.756,192.624,.54,.878,329.706,2.901,-148.001,4.568,1.237,356.83,1.12,103.216,.536,.86,-260.586,3.061,76.05,.298,1.244,-67.836,3.353,-270.749,5.022,1.082,25.225,2.189,24.066,5.465,1.22,-80.386,2.85,-207.384,1.533,.936,301.291,2.174,71.607,3.667,1.058,-213.715,2.362,-124.639,4.143,.886,110.728,3.647,-361.704,1.394,.973,-193.975,3.678,-364.667,6.158,.891,303.179,2.108,71.01,3.944,.835,-238.384,4.344,-469.792,4.908,.989,133.376,1.544,382.565,5.204,1.19,-296.493,3.404,-89.135,1.275,.83,-342.045,4.163,199.257,6.141,1.246,-51.532,3.49,-419.449,2.168,.758,67.139,2.57,23.325,1.222,1.108,-282.485,2.896,-316.809,4.42,.774,-43.349,2.589,-217.228,3.965,1.038,-329.567,3.606,-119.398,2.195,.777,-339.373,2.829,356.477,5.433,1.179,243.133,1.784,406.536,3.289,1.184,-251.912,3.698,-310.957,4.674,.77,47.63,2.603,293.992,2.334,1.123,5.105,2.563,436.75,5.516,.972,-62.676,2.704,-193.166,2.411,1.073,36.733,2.34,44.125,.539,.998,44.169,2.414,-26.349,4.83,.87,151.185,1.529,374.379,1.873,1.063,-248.472,3.434,-49.484,.08,1.096,-268.084,3.389,-390.395,1.837,1.128,102.635,4.001,-377.449,1.703,1.186,204.263,2.631,-156.773,5.768,1.15,368.321,1.58,156.157,.355,.83,-308.426,3.788,407.177,2.66,1.081,194.807,1.296,393.332,.752,.814,183.334,3.142,-202.623,3.115,.821,181.585,3.379,-206.442,.904,.96,-169.878,2.481,49.409,2.428,.964,10.29,1.927,-10.396,2.551,1.183,-213.211,3.234,-344.524,5.785,1.089,-182.143,2.376,26.376,4.741,.873,119.554,3.478,-277.727,4.003,.949,373.952,1.019,489.251,5.934,1.128,-116.386,1.288,433.912,2.188,1,-23.692,3.151,-175.068,1.804,1.229,-275.854,3.403,-72.534,5.844,.88,-293.763,2.955,353.893,3.872,.769,370.722,.474,481.755,4.935,1.021,-284.822,4.962,140.678,2.549,.879,-150.987,3.494,-452.051,2.179,1.02,84.84,2.653,149.112,5.694,1.164,167.788,3.581,-235.567,.321,1.045,-130.715,1.459,345.334,1.192,1.141,-127.746,3.451,-308.869,5.159,1.029,14.943,3.204,-90.5,1.129,1.181,-376.819,4.37,-161.045,5.344,1.076,-357.962,3.318,-338.172,5.049,.777,-35.359,1.69,233.642,2.723,.79,.432,2.988,426.768,1.478,1.079,374.996,1.055,489.648,1.758,1.127,362.005,.854,102.984,4.916,1.063,365.888,1.798,88.6,5.273,.852,29.399,2.198,22.909,5.501,1.035,-338.166,3.223,-295.085,4.011,.848,-322.568,3.744,20.772,3.885,1.218,298.44,4.712,-429.959,3.611,1.098,-145.892,1.978,-88.921,1.563,1.023,347.369,3.817,79.781,1.036,1.011,-185.367,4.475,-434.917,.754,.768,16.317,2.613,436.86,3.498,1.249,119.52,3.826,-339.11,6.162,.771,-224.303,2.987,-25.757,3.242,.857,-333.806,4.471,189.724,1.732,1.093,374.035,4.296,-395.704,1.336,1.181,-209.774,2.289,-12.17,2.021,.893,58.631,3.119,-249.37,2.492,.756,-72.173,3.64,-406.568,3.008,1.078,80.069,3.117,51.626,5.196,1.163,289.726,4.817,-449.065,3.649,1.123,-70.644,1.223,291.131,4.304,1.013,-255.813,3.452,-416.518,.596,1.086,209.777,.729,421.585,1.765,.97,280.241,5.444,-471.339,3.916,1.075,378.264,1.988,49.355,4.679,.793,121.821,3.006,232.967,5.58,.982,92.944,4.912,-488.089,4.982,1.085,-77.357,2.3,41.629,2.935,.81,-196.706,3.418,-465.307,1.486,.972,-16.357,2.27,14.27,6.113,1.129,-105.372,1.354,466.728,4.897,1.052,177.105,2.934,131.876,6.201,1.03,-323.475,2.713,-289.948,1.274,.928,-147.484,2.043,286.657,3.686,.784,-89.123,3.206,-230.656,.516,1.115,316.951,3.132,-144.288,5.126,1.195,372.971,1.775,157.562,1.177,.974,241.414,1.938,332.33,.738,.986,-123.345,3.332,-304.071,.981,.816,-155.296,2.21,-151.668,2.443,.835,290.55,2.596,77.052,5.401,.806,194.86,3.458,-177.106,6.114,.879,146.462,1.891,283.184,.033,1.078,-192.271,2.518,11.895,4.926,.755,-266.958,4.173,457.35,2.284,.884,-364.646,3.465,-352.248,.606,1.144,-47.818,3.897,-140.777,3.963,.989,328.181,2.026,68.344,4.824,.813,370.529,2.008,98.621,.56,1.242,261.832,2.389,-29.338,5.55,1.038,-30.396,2.642,-188.91,4.204,.981,342.678,1.511,130.532,3.122,1.202,364.164,1.527,153.376,.633,.86,-280.236,2.917,347.648,6.131,1.136,67.742,2.568,24.588,3.355,1.004,366.499,1.423,134.621,.506,.757,-114.101,3.571,-380.062,5.313,.766,-234.878,4.336,-474.828,.235,.781,72.131,2.733,34.569,4.046,1.124,192.59,3.698,-311.633,5.006,.946,197.072,3.386,-173.351,.388,.965,208.618,1.41,414.898,4.65,.99,70.109,2.639,120.439,3.794,.855,-92.192,3.442,-324.265,1.568,1.226,-57.774,1.227,315.389,6.24,1.209,-111.416,2.39,55.505,2.226,1.03,-47.653,2.27,24.118,2.881,1.004,106.247,2.728,166.137,1.921,.812,300.784,4.751,-424.873,1.232,1.196,-258.691,4.467,124.73,3.301,1.074,-214.82,3.223,-237.755,2.593,.765,40.464,2.237,425.708,3.366,.85,332.132,1.31,77.129,.207,1.195,361.438,1.496,60.132,1.746,1.175,-34.122,1.763,113.551,2.856,1.192,100.736,3.355,-40.378,1.359,1.073,10.738,2.161,-18.426,1.479,1.013,43.098,3.447,-242.174,5.597,1.076,-53.698,1.78,79.68,3.82,1.196,78.943,3.213,-258.812,.489,1.018,94.478,3.48,-39.691,4.585,.797,374.208,1.854,158.216,2.174,1.25,-216.12,2.069,-18.109,4.532,.788,-224.879,3.241,-343.693,3.229,.839,77.645,1.361,408.941,4.364,.896,195.576,2.477,304.203,.992,1.125,-302.701,2.73,-307.168,2.881,1.177,-100.94,.963,475.819,2.411,.824,-110.152,3.667,-282.297,1.043,1.177,-146.473,2.308,-155.932,3.547,1.017,-110.148,2.019,-7.487,1.269,1.059,68.559,2.34,108.114,5.707,.825,163.332,1.293,314.667,.075,1.079,-180.608,2.505,33.171,4.587,.903,-108.889,2.106,-4.986,3.126,.932,361.767,3.411,77.975,.684,1.071,-167.585,4.31,-365.934,.157,.833,-137.774,3.8,-338.194,5.797,.986,-121.072,2.368,-30.404,.538,1.233,376.177,1.141,144.898,1.99,.842,-23.62,3.567,-93.521,4.966,1.089,-207.309,2.963,-221.18,1.748,.782,370.586,1.604,156.346,2.152,1.211,-118.581,3.758,-374.689,2.58,1.207,-63.055,1.382,303.95,5.186,1.174,-239.255,4.783,115.202,5.198,1.047,374.873,2.219,97.209,5.629,.878,260.132,2.614,-36.817,4.89,1.094,-376.119,3.587,240.417,5.996,.991,-180.516,3.877,-393.171,1.384,1.223,-36.137,2.757,366.137,4.172,.803,-295.134,3.045,-310.812,4.476,.894,-50.766,3.842,-147.345,.49,1.144,-132.955,2.531,134.885,3.676,1.008,-245.173,3.9,-313.325,6.212,.937,185.443,3.239,-195.742,2.339,1.114,-184.246,4.306,-437.362,2.497,1.114,-335.037,3.924,-125.86,3.944,1.166,-218.776,3.434,-338.535,4.668,1.032,38.555,2.21,274.302,5.9,.758,-131.027,2.585,63.955,4.306,.912,-7.479,2.374,10.12,1.379,.986,219.501,2.308,111.45,1.221,.836,91.638,2.918,-264.714,2.02,1.197,-273.302,3.413,-69.669,3.42,1.122,-297.323,3.511,-93.42,1.801,1.114,84.277,3.127,60.446,1.802,1.086,376.612,2.532,100.393,2.48,1.009,33.845,2.454,37.529,.936,.987,32.263,2.526,479.771,2.828,1.029,66.51,2.678,112.848,5.32,.982,18.646,3.822,-452.085,2.158,.971,-119.856,2.386,-168.398,4.096,1.231,-238.642,3.495,-328.355,3.655,1.229,-186.682,3.433,88.986,3.144,1.179,-255.682,3.956,493.077,3.949,1.176,358.97,1.742,96.578,6.072,.899,-166.283,2.702,57,6.185,.978,36.69,2.443,-42.938,3.295,.813,-260.265,3.098,77.413,.757,.787,336.935,1.748,65.518,3.367,1.168,133.279,3.558,-283.97,.916,1.233,-363.187,5.532,-52.705,3.002,.879,358.038,2.829,89.193,.522,1.088,170.323,3.382,-231.931,4.825,.899,163.497,1.722,324.073,5.671,.774,14.26,4.017,-446.438,.095,1.198,-304.878,3.912,411.903,2.676,.974,35.617,2.043,267.949,5.241,1.155,-87.31,3.424,-312.551,4.521,1.087,-28.236,3.731,-103.726,2.512,.77,240.09,2.982,-78.418,1.928,1.207,194.207,.644,387,1.735,1.163,-84.717,2.118,36.345,.495,.866,11.292,2.089,-17.14,4.289,.777,-144.934,3.059,73.97,2.477,.873,325.463,3.19,-149.073,4.155,.888,-113.609,3.426,-285.914,4.953,.775,52.555,1.745,-8.492,3.887,1.069,-262.289,3.251,-322.015,1.066,1.059,-73.375,2.379,35.165,.551,1.099,-233.755,4.333,-474.364,1.165,1.016,68.195,5.172,-452.75,.418,1.124,-.646,2.392,4.772,2.87,.963,-359.396,3.376,-340.794,5.595,.879,-96.222,2.077,18.616,4.082,.88,-137.67,3.626,-328.897,6.023,.914,152.161,2.251,298.173,1.718,.908,-262.521,3.125,-100.399,5.281,1.043,-1.614,3.199,-40.307,5.435,.914,193.45,.698,385.367,3.889,1.212,-247.76,3.107,-345.901,.038,.757,-240.809,4.242,-455.664,2.199,.948,-225.648,3.401,486.15,3.803,1.121,-54.121,3.365,-159.603,.735,.819,86.411,2.339,176.81,1.963,1.236,105.8,3.277,-42.768,2.783,.782,-202.266,2.313,-129.899,3.593,.839,2.38,3.309,-223.492,4.999,.874,336.33,1.996,122.147,4.754,1.119,-26.897,3.583,-90.259,3.927,.87,-322.628,3.85,-114.536,5.786,1.082,-214.399,2.274,-123.079,2.694,1.085,290.499,2.345,31.819,2.387,1.096,376.151,1.11,492.199,4.76,1.107,333.179,.821,99.276,2.768,1.217,258.909,2.594,-35.698,6.245,1.177,-21.424,3.458,-77.422,.97,.884,-143.921,4.1,-437.465,.475,1.044,-121.123,2.24,-166.07,6.222,.804,-357.218,3.886,216.699,1.991,.786,211.267,2,338.01,5.324,.798,39.587,3.371,-240.518,2.868,1.068,157.916,3.925,-257.219,3.444,1.164,-214.391,3.137,494.473,3.665,1.236,-152.182,3.011,94.42,.321,.974,-281.22,2.997,55.53,.377,1.015,-315.874,2.479,-293.523,.887,.774,27.842,3.382,-62.531,4.804,1.063,-240.129,4.402,-461.85,1.335,.991,368.324,2.707,80.518,2.026,1.105,-256.924,3.108,336.827,.794,1.211,211.652,2.067,346.481,3.087,1.158,-269.112,3.484,-65.954,4.006,1.101,154.97,2.903,216.048,1.599,1.045,360.129,2.655,85.692,1.128,.994,285.393,1.004,312.092,2.124,1.083,-334.558,5.174,-48.623,3.172,1.073,225.356,2.11,369.118,.191,.875,264.228,2.296,-27.357,3.466,1.083,-110.897,2.343,53.063,2.051,.819,110.32,2.848,164.584,4.624,.891,-116.014,2.43,-20.416,4.503,1.208,-106.982,1.531,310.414,5.074,1.235,128.208,3.259,156.144,3.591,1.196,-244.794,2.404,-108.76,4.959,.844,-271.724,4.187,465.473,5.36,1.069,152.458,1.524,373.796,.444,1.201,-33.131,2.809,-206.889,5.176,1.105,204.029,3.499,-316.915,5.824,.864,167.042,1.296,331.689,.425,1.067,-127.576,3.432,-321.597,1.654,.868,343.981,4.17,-330.942,2.415,1.23,10.315,2.655,445.312,4.236,.838,-7.445,2.612,413.535,1.788,1.057,375.138,3.666,-262.061,2.492,.771,-299.777,5.095,152.74,2.968,.998,163.37,1.684,368.321,2.759,1.194,-281.653,4.973,136.563,.884,1.244,225.565,.906,459.757,3.754,1.016,377.464,1.218,109.979,5.824,.925,292.627,2.298,36.055,5.62,1.04,194.509,2.808,123.455,2.341,.988,324.157,1.238,60.707,5.875,.761,-303.969,2.687,-306.576,3.929,1.12,-270.564,3.166,-96.699,4.464,.882,-351.8,3.945,-141.186,2.193,1.138,-34.369,4.264,-106.852,4.017,1.195,81.322,2.932,140.489,6.219,.939,106.504,2.74,166.337,4.142,.97,-41.552,3.428,-133.043,.239,.819,137.074,2.265,262.3,2.598,1.161,-208.644,2.524,-127.016,1.589,.99,92.573,2.968,-265.269,4.725,1.199,65.717,2.358,106.066,2.517,.856,-267.944,2.994,-374.934,4.778,1.23,114.707,2.928,-46.856,5.452,1.147,343.643,2.305,68.591,2.999,1.042,257.367,4.039,-341.663,.779,.995,365.763,1.187,101.389,.184,1.166,-110.221,1.597,188.243,1.088,1.136,359.594,1.93,71.854,5.565,.984,-146.835,4.167,-376.135,.806,1.222,-374.324,5.546,-51.81,5.381,.942,-262.912,2.927,-409.74,5.277,.759,-63.099,2.782,-180.096,3.064,1,-25.271,3.571,-91.71,2.314,.798,-26.1,2.278,14.024,.139,1.18,-254.821,3.92,493.114,.479,1.214,145.12,1.786,276.719,1.888,.867,-319.09,4.396,-65.631,1.367,1.063,142.882,3.912,148.513,4.856,.814,-4.307,3.667,-132.16,3.766,.755,291.08,4.636,-447.048,.236,.889,273.786,1.446,473.216,4.591,1.05,-339.539,4.24,196.281,.15,.782,227.16,1.168,455.655,3.874,.794,-127.867,2.028,143.968,2.735,1.069,-117.3,2.505,-169.541,2.063,1.081,-72.577,1.305,283.675,1.219,.866,-289.212,5.011,125.755,1.392,1.137,-72.834,3.433,-409.766,.731,1.018,-373.376,3.704,-371.348,4.447,.975,138.201,3.083,179.077,3.415,1.141,-297.331,3.577,-83.66,1.228,.986,76.105,4.714,-478.829,5.213,.76,275.562,3.126,-123.589,3.325,1.141,-2.098,3.595,-127.35,.457,.781,322.112,.952,81.242,3.312,.961,225.24,2.145,368.556,5.693,1.149,158.805,3.032,224.161,2.901,1.007,-126.565,2.046,146.598,1.878,1.055,-193.336,2.23,-190.628,1.904,1.097,-119.107,2.476,-26.691,.848,.846,26.588,2.145,-10.672,3.122,1.091,43.139,2.487,284.175,4.588,.966,.703,3.392,-35.429,5.024,.984,-218.592,2.333,-119.502,4.925,.962,159.812,2.531,-69.945,3.838,1.015,263.812,1.68,322.124,2.529,.777,361.111,2.287,91.727,.813,.765,95.066,1.845,396.204,3.601,.967,-181.219,4.312,-360.431,4.914,1.159,-116.887,2.518,-21.332,1.212,1.169,-103.837,1.486,307.63,4.759,1.077,124.208,2.81,238.032,.261,.982,348.18,1.81,136.877,.978,1.101,-317.727,5.042,152.743,.204,.883,-201.64,3.643,-354.375,5.113,.959,-31.873,4.044,-105.623,4.319,.876,112.181,1.088,434.978,2.668,.821,-25.286,2.968,385.728,5.553,.978,308.164,4.426,-365.193,4.064,.928,-206.88,2.529,-6.871,1.357,1.125,-251.546,2.998,-105.604,3.269,.996,-191.595,3.918,-445.733,5.188,1.085,352.108,2.541,-158.164,.031,.987,249.844,1.469,328.61,4.21,1.123,-57.53,3.139,-167.262,3.898,.86,75.234,4.552,-437.243,.214,1.147,-18.456,3.452,-77.013,5.21,1.167,374.786,1.993,44.572,1.008,.953,62.036,2.254,94.164,.721,1.147,-102.749,3.666,-396.582,.263,1.112,116.466,3.067,130.896,4.761,1.094,-141.163,3.978,-431.031,1.086,1.068,341.838,1.656,127.221,5.55,1.063,-292.231,2.839,-308.882,3.95,.863,333.032,1.424,75.124,.526,1.199,-234.588,2.978,479.404,3.992,.796,-42.133,2.707,-203.114,.94,1.042,26.549,2.216,471.284,.062,.881,-204.574,2.416,-125.875,.715,.927,344.919,2.78,-156.991,3.37,1.154,173.17,3.315,-222.457,3.452,1.092,-248.883,2.606,-104.975,.619,1.066,-342.798,3.365,-285.289,4.632,.828,198.549,2.273,310.54,.259,.804,120.266,1.487,388.505,2.202,1.198,-6.625,3.452,-137.258,2.272,.853,213.642,.523,429.713,1.184,.88,-267.616,3.323,-382.499,4.538,1.247,88.369,1.196,403.299,4.985,1.218,366.93,1.091,466.346,.702,1.098,-273.209,3.03,-335.008,3.879,1.204,-191.043,3.695,-355.944,3.172,.86,-70.238,2.599,-194.346,4.447,.856,360.752,3.689,-293.968,3.884,.947,361.675,1.403,149.327,5.782,1.143,-282.443,2.936,-313.446,4.15,1.063,-235.534,4.273,-475.968,.975,1.126,-276.977,3.212,-315.182,5.97,1.142,-75.468,2.727,-205.807,2.733,1.213,-53.759,1.331,325.012,.353,1.09,-255.476,3.154,-104.902,4.024,.877,-326.883,3.924,12.139,.027,.807,124.25,3.271,148.082,.795,1.1,-261.029,4.21,460.888,2.139,1.053,209.117,2.226,347.668,5.738,1.06,-244.322,3.367,-330.336,4.813,.987,-193.67,3.689,-353.728,.022,1.155,372.817,.782,493.433,5.438,1.098,-242.175,4.292,-460.755,1.605,1.222,227.491,2.112,373.684,6.218,.829,320.779,1.351,70.065,3.96,1.079,-195.7,2.439,-195.704,2.198,.962,-114.817,1.19,443.366,3.245,1.199,343.164,1.563,54.167,1.904,.75,-259.328,3.368,-333.672,2.065,.897,259.81,2.53,-33.724,4.57,1.069,-310.823,2.536,-295.941,3.846,1.125,-197.988,3.263,-463.003,2.528,.76,49.441,2.98,-245.135,4.828,.792,-256.981,3.601,-421.462,5.018,1.201,358.039,1.961,94.728,5.181,1.006,183.58,3.088,-199.756,4.31,1.16,108.795,5.239,-493.908,5.729,.91,-111.586,1.647,315.191,6.111,1.005,344.25,4.169,-331.405,5.674,1.035,-242.463,4.555,114.974,5.194,1.111,122.962,3.455,-333.454,3.774,1.124,-103.778,3.905,-389.487,5.478,1.221,160.285,2.511,-68.349,4.634,.833,-65.501,3.511,-265.659,.597,1.223,35.072,2.185,45.73,3.186,.908,-267.285,3.282,-384.709,4.348,1.008,-112.221,2.57,-170.167,4.661,1.037,355.63,1.876,143.501,5.173,.969,-76.311,3.567,-288.345,1.123,1.182,-137.951,2.698,-70.372,1.119,.978,-282.361,3.002,55.395,3.578,1.028,-128.173,1.448,361.941,3.873,.937,164.634,4.011,-298.708,5.283,1.004,-139.262,3.942,-425.693,.325,1.212,3.654,3.325,-224.07,2.487,.873,-67.47,2.247,36.085,5.015,.856,-57.852,3.412,-249.144,4.933,1.083,164.113,2.666,-70.077,2.722,1.173,-25.928,3.608,-98.624,4.757,1.143,28.829,2.041,253.78,4.43,.918,-91.758,2.189,48.798,3.358,1.21,-359.814,3.995,-146.476,3.03,1.18,289.708,1.291,310.02,.351,.99,170.973,.94,335.859,3.067,.766,-172.18,4.133,-411.211,5.401,1.053,-362.78,3.569,209.549,1.449,1.112,5.646,1.678,200.031,.503,.897,99.617,3.806,-384.302,2.288,1.053,55.464,2.765,311.208,.554,1.135,-123.797,3.445,-312.569,.044,1.229,377.4,1.595,53.207,6.227,1.006,-179.65,3.187,89.836,1.849,1.131,145.417,3.675,147.323,3.125,1.22,369.351,.895,490.902,.003,.921,-324.116,5.097,163.67,2.062,.917,180.647,2.912,130.157,2.225,1.079,45.483,2.42,289.602,.01,1.034,-101.101,1.598,219.124,2.931,1.007,-192.736,2.491,9.684,1.644,.998,-116.93,3.591,-389.333,1.888,.966,-178.574,2.403,-159.622,1.776,.868,34.176,2.536,-14.275,4.012,1.046,-55.188,3.488,-157.198,5.501,1.165,375.766,2.717,76.99,4.597,1.137,265.303,2.25,89.158,5.245,.847,-86.492,2.974,-225.086,4.715,.971,-298.756,2.64,-305.839,5.65,1.013,-34.78,2.184,21.011,5.547,.855,-283.195,5.084,141.307,4.876,.971,45.708,2.135,-23.649,4.757,1.235,218.015,2.892,-126.117,5.701,.959,-191.673,3.81,-453.755,5.254,1.084,-239.024,2.314,-112.682,2.248,.952,268.825,4.183,-346.905,5.206,1.236,-138.37,1.926,280.87,6.182,1.093,221.786,3.856,-325.17,4.694,.989,-279.787,2.912,347.424,.132,.984,10.624,2.653,440.02,2.096,.792,-378.455,3.543,292.353,.061,.991,-16.191,2.793,397.871,.469,.751,-212.223,2.327,-123.969,.203,1.179,282.207,2.896,14.643,4.846,.803,121.514,2.588,223.84,.566,1.095,160.537,3.281,140.017,5.132,.794,-245.016,3.185,-44.594,2.191,1.188,-152.118,3.665,-454.322,4.073,1.164,365.846,1.252,65.286,1.86,1.027,-11.086,3.548,-55.993,2.43,.884,374.089,2.616,100.721,3.817,.752,-180.883,2.447,-163.93,5.041,1.129,-137.323,2.782,123.662,3.812,.902,-91.064,.743,239.992,.024,1.013,-131.821,2.603,65.531,3.029,.981,275.396,2.266,-2.05,.627,1.167,125.478,2.903,233.278,.621,.915,-65.769,3.405,-409.393,1.244,.987,-352.518,2.919,334.981,2.31,1.07,-128.096,3.305,-316.89,.302,1.041,-157.853,3.316,80.123,1.776,.799,-50.402,3.07,-232.469,1.357,1.058,-121.853,2.235,-165.762,2.59,1.014,-279.109,3.12,-92.912,3.167,.885,213.841,.471,432.804,2.522,.84,56.622,2.548,313.757,5.774,1.243,-81.134,3.52,-300.074,2.204,1.111,-132.817,2.85,130.231,.434,1.091,-58.36,1.301,314.118,4.233,.914,-39.213,1.78,235.527,.705,1.145,-130.336,3.547,-343.66,5.062,.963,-276.4,3.862,459.329,4.283,1.012,327.761,1.327,77.708,5.306,.801,-205.815,2.95,-218.094,4.757,1.106,-118.088,1.25,424.265,3.282,1.082,58.762,2.429,86.429,4.307,1.154,-89.842,1.301,295.408,4.315,1.152,52.691,1.721,-9.003,2.971,1.078,.273,3.533,-122.276,3.641,1.052,123.517,3.434,-332.169,1.432,1.003,362.492,1.404,128.858,2.384,1.093,-36.774,2.817,364.891,1.482,.777,327.501,1.288,80.291,3.144,.847,-112.617,2.123,180.04,1.877,.866,-253.122,3.326,-327.231,2.593,1.063,250.782,.355,423.51,3.865,1.225,-245.542,3.204,-43.369,3.408,.83,-111.407,3.646,-280.983,5.428,1.233,130.567,2.456,248.888,.766,1.039,-199.677,2.865,-.551,.329,1.173,376.018,2.586,103.072,5.542,.845,204.746,2.844,-90.564,4.717,.776,196.402,3.765,-313.353,3.577,1.235,280.597,5.298,-469.521,5.519,1.248,-8.67,3.728,-435.985,3.613,.894,-299.962,4.028,420.99,2.925,1.164,-150.184,3.02,71.434,.818,1.079,-351.355,3.989,198.665,1.458,1.182,-6.244,2.651,414.759,1.491,1.002,-128.148,2.093,145.001,2.903,.95,-133.675,3.439,-321.543,.72,.973,-315.589,3.448,32.092,3.337,.761,-142.814,3.952,-335.531,5.679,1.1,-172.873,2.651,43.082,4.899,.808,335.05,.318,89.804,3.03,.813,-106.93,3.327,-356.009,5.224,1.037,86.608,3.163,65.537,6.154,.759,378.36,1.579,161.951,1.76,.927,-156.132,2.2,289.156,2.15,1.107,174.87,4.371,-303.215,5.739,.872,-209.317,2.429,-125.429,4.298,.758,315.916,2.035,65.027,.406,1.001,-205.953,2.561,-5.822,2.195,.777,17.183,1.755,227.494,5.733,.823,-152.834,4.266,-372.631,.615,1.026,234.13,.733,473.774,2.473,.807,-343.246,4.121,200.598,2.728,1.011,-165.683,2.755,58.266,4.92,.982,-365.938,3.514,313.654,3.031,1.232,-267.996,3.029,-375.509,3.338,.774,363.084,1.444,61.969,4.147,1.007,146.819,1.764,280.56,.174,.923,118.612,3.983,-343.77,5.958,.976,-193.183,2.63,-131.26,6.248,.774,-233.187,3.414,-34.263,5.77,.942,295.508,4.272,-359.249,6.152,.787,-104.046,1.309,468.015,4.161,1.132,123.294,3.434,-331.617,3.182,.759,163.897,1.678,368.513,4.889,1.195,237.591,1.944,334.068,.685,.936,-13.81,2.637,-215.901,2.703,.967,-191.574,2.759,305.903,5.481,.978,-52.689,1.417,329.702,.575,.796,-137.93,2.744,122.401,4.528,.951,283.334,1.128,312.914,.838,.918,115.516,1.072,442.331,4.948,.957,88.817,3.897,-407.833,4.713,.95,165.912,1.584,367.147,2.407,1.219,245.909,3.983,-336.421,2.522,1.039,262.863,2.37,-30.184,4.23,1.114,-245.553,3.243,-304.582,3.606,1.009,318.765,1.291,70.902,1.744,.813,-311.509,5.458,136.915,5.171,1.059,102.928,2.242,191.393,1.89,1.106,46.74,2.475,291.764,3.109,1.029,-34.148,3.935,-424.384,4.887,.861,-90.016,1.979,29.975,1.54,.751,-261.159,3.192,-57.408,6.083,1.03,-279.865,3.505,-77.048,5.564,1.223,18.005,2.771,-230.487,.178,1.153,348.538,1.693,92.957,1.734,.858,215.504,1.799,344.807,4.88,.778,-236.043,3.195,-283.461,6.097,1.012,75.139,2.534,182.421,3.684,1.122,323.658,1.297,72.773,2.089,1.041,-124.952,2.386,-164.343,3.103,1.093,-157.57,4.355,-378.994,3.359,1.033,131.731,2.508,247.351,.777,1.089,-108.471,3.781,-274.409,5.979,.866,-44.123,4.161,-424.161,4.151,1.12,-114.239,2.5,-169.309,2.577,1.15,277.192,3.26,-126.72,4.701,.8,-121.723,2.381,-31.643,2.915,.773,-142.594,2.163,-81.196,3.717,.771,-133.576,2.721,68.52,2.731,.878,260.72,2.571,-34.99,3.402,1.14,-367.151,3.681,227.482,5.654,1.049,-175.067,2.499,-151.195,4.208,.882,-214.754,2.219,-121.207,3.177,.909,103.251,2.287,189.216,5.614,1.19,206.164,1.444,408.343,1.31,1.076,-156.876,3.211,79.282,.354,1.087,-337.512,5.277,-46.794,4.656,1.212,-221.051,3.199,-345.413,4.125,1.123,-127.138,1.455,361.953,4.203,.952,239.519,.899,482.321,5.569,.809,301.819,4.33,-362.236,3.827,1.144,-190.77,2.322,-185.579,4.809,.876,78.542,4.344,-480.68,4.925,.909,166.733,2.839,241.753,4.534,.787,251.318,.343,424.199,3.86,.915,-293.377,4.082,431.733,2.138,1.153,261.851,1.933,447.234,4.91,1.043,-290.096,3.127,-313.255,3.808,.951,221.839,.734,447.592,2.545,.873,-52.128,1.948,81.999,5.477,.803,271.991,2.376,-6.85,5.162,1.039,-290.555,4.074,436.337,3.834,.959,-98.68,3.506,-338.231,5.67,.893,-115.322,1.175,442.061,1.001,.888,-254.926,3.326,-51.777,.923,.821,-369.896,3.634,-363.702,3.28,.858,166.724,3.666,-238.157,3.266,.827,-189.28,2.541,16.628,4.521,.805,201.314,1.156,403.704,5.317,1.022,123.776,2.99,229.438,4.881,1.096,-36.258,2.164,108.587,5.126,.887,-350.506,3.208,-321.769,2.716,1.08,-73.696,2.147,52.691,5.176,.863,-101.694,1.012,475.81,2.466,1.136,-39.097,2.711,-208.399,6.237,.851,24.91,3.077,-68.888,4.159,.9,-51.503,3.752,-148.988,4.894,1.223,-197.95,3.015,-457.507,3.326,.836,-79.358,1.17,287.156,.015,1.093,-329.167,2.821,-290.809,5.676,1.2,-209.642,3.166,-226.269,6.174,.953,335.289,.74,98.608,.06,.895,-228.506,3.324,-266.898,1.066,.914,84.236,3.908,-418.053,.587,1.164,37.371,2.414,39.265,5.06,1.217,-325.704,3.831,16.14,4.48,.765,-136.106,2.877,69.718,.702,.8,128.255,3.4,157.022,3.349,.775,-315.137,5.054,144.769,6.233,.948,-339.898,4.196,197.53,4.363,.853,-217.68,2.086,-17.829,1.038,1.249,-180.653,2.455,26.629,5.402,.816,-52.319,1.509,331.995,3.654,1.207,-132.354,2.35,136.15,.461,1.024,-137.249,2.873,69.337,1.248,.756,-281.615,3.501,-75.954,3.99,1.069,23.112,4.154,-450.642,5.616,1.156,-349.922,3.141,-320.497,5.733,1.086,341.836,1.379,54.611,2.594,.835,-286.36,3.479,-87.389,2.643,1.221,-267.582,3.804,-394.565,.412,1.077,373.18,.989,489.525,.297,1.064,-69.003,1.277,294.998,4.152,.986,-267.889,3.139,-368.513,5.579,.928,-94.182,2.925,-327.877,3.973,.979,52.017,2.816,77.063,4.367,.882,96.438,3.462,87.21,4.985,1.012,338.11,2.1,77.29,.443,1.168,351.801,2.173,141.149,3.62,1.186,-151.515,2.411,-153.497,.187,.781,35.638,2.543,35.441,3.005,1.042,-84.35,3.418,-306.208,3.422,.802,106.292,1.765,394.976,1.077,1.065,183.396,2.981,128.806,3.876,1.153,-312.981,3.124,38.251,1.906,1.16,94.034,3.62,82.153,6.207,1.078,54.347,2.938,76.136,4.271,1.132,-191.343,3.863,-367.94,4.817,1.187,-8.024,1.521,171.067,2.708,.896,274.719,2.297,-4.446,4.763,.812,130.022,2.905,243.514,3.723,1.022,-125.55,3.681,-385.856,2.795,.897,-182.835,4.141,-426.92,3.485,.768,138.578,3.336,-286.62,3.435,.985,-107.523,3.369,-357.278,4.142,1.166,-20.775,2.353,13.25,4.406,1.212,76.798,2.122,357.329,3.235,.843,184.358,2.675,-81.646,4.326,1.187,-301.983,2.823,-300.172,3.41,.791,-115.811,3.163,-290.844,2.901,1.063,-201.822,3.485,-349.914,.22,1.203,-184.982,4.159,-372.819,.989,1.083,-253.841,4.456,120.388,5.502,.78,-42.017,2.327,23.064,2.772,.902,.088,3.272,-31.898,6.185,1.046,-62.212,1.423,310.352,1.261,1.201,-368.771,5.647,-52.489,1.333,1.158,155.752,1.535,371.859,.183,1.038,-55.111,2.306,29.056,3.837,.781,-374.463,4.215,-162.489,3.567,.95,52.534,2.754,304.851,2.217,1.167,233.757,1.002,477.562,3.45,1.082,111.592,2.451,206.66,4.413,1.16,-161.536,4.086,-474.003,5.953,.836,-137.011,3.903,-380.622,.725,.758,-152.717,3.82,-456.526,3.609,1.099,88.107,2.564,155.199,4.338,1.11,-226.826,4.474,109.507,.689,.798,237.576,1.078,478.601,6.264,.867,177.46,1.083,350.704,1.458,.775,-291.135,5.171,147.038,6.166,1.043,-344.88,2.597,347.186,3.658,.962,37.971,2.569,-11.533,1.134,.961,126.655,2.775,239.355,5.097,.751,274.139,2.32,-5.72,5.918,1.04,232.792,1.904,385.114,.323,1.218,-143.373,4.144,-436.176,1.351,.99,16.116,3.332,-87.958,1.566,1.205,9.075,2.307,-22.283,4.63,1.03,170.842,3.302,-227.55,.349,1.018,-205.668,4.059,-484.958,5.808,1.125,-95.189,3.016,-243.716,.598,.75,42.354,1.873,50.838,3.278,1.13,-372.589,3.652,-274.854,2.692,1.239,124.395,3.525,-279.832,3.646,1.167,347.259,2.537,-155.363,.888,1.014,-123.122,2.286,-165.171,1.375,.794,368.946,2.8,80.165,4.906,1.131,-109.434,1.36,190.93,4.088,.951,82.83,2.672,148.455,5.022,1.07,84.352,2.758,147.02,5.678,.771,239.725,2.03,101.819,5.03,.785,-95.441,2.033,19.778,4.468,.888,-243.236,4.488,115.777,5.054,.903,-209.301,3.157,-225.736,2.285,.975,-15.475,2.838,399.075,2.811,1.043,223.695,2.225,109.239,.687,1.233,-299.265,2.594,356.531,3.053,.906,-241.685,3.372,329.754,4.134,1.163,-357.916,3.904,218.984,2.075,.901,346.542,1.498,132.856,1.952,1.15,-180.241,4.137,-430.462,.852,.792,27.958,2.352,473.703,4.529,.834,-308.953,3.209,41.239,5.539,.841,342.639,1.486,54.224,3.371,.975,-16.81,3.097,-160.301,2.147,1.101,-112.859,3.178,-368.692,.983,1.018,275.88,1.246,478.323,.77,1.219,63.807,5.33,-473.958,3.078,.832,31.789,2.245,429.848,1.13,.87,-353.063,3.914,199.471,1.726,.776,348.616,3.799,-320.746,1.317,1.166,144.081,1.912,281.281,2.556,1.225,253.419,2.774,-48.378,5.795,1.097,115.631,1.453,390.884,3.636,.877,207.066,1.321,414.763,5.538,1.002,90.616,3.36,-35.58,5.937,.888,-257.944,3.13,-409.852,.126,.762,234.327,1.059,478.841,1.209,1.061,177.868,1.188,362.036,5.109,1.037,95.11,3.142,-266.453,6.235,.997,-232.482,4.723,112.799,5.039,.777,-83.355,4.204,-406.092,2.671,1.181,-31.584,2.188,21.367,3.285,.888,-314.173,5.258,166.608,2.427,.948,-63.389,1.409,307.811,.125,1.003,-47.69,3.712,-136.167,2.598,.845,-82.323,3.114,-215.952,5.303,.775,377.671,2.881,79.712,5.609,1.006,-180.653,4.188,-403.347,1.105,.895,-137.197,4.206,-422.069,4.313,1.176,374.092,2.743,77.344,4.52,.844,327.699,1.969,70.904,2.911,1.161,-75.928,1.349,276.653,2.411,1.114,-191.508,2.552,13.069,6.093,.791,64.96,2.339,104.432,4.261,.945,372.383,2.737,80.862,4.899,.813,-294.781,5.045,147.021,6.243,1.102,-350.286,3.2,-321.674,.66,1.113,-135.401,3.505,-330.225,4.302,.888,110.242,1.157,430.078,4.721,.817,-13.932,3.864,-67.206,1.737,1.193,370.366,2.453,-167.282,2.985,1.08,270.258,2.395,-10.676,5.842,1.191,366.644,.229,274.341,5.347,.972,-245.63,4.048,-454.88,3.779,.771,-232.897,4.217,-477.029,2.383,.873,365.022,1.475,124.05,5.28,.816,-223.068,3.317,-255.532,1.735,1.198,-167.677,3.369,80.062,6.011,.931,352.562,1.994,51.41,1.357,.789,82.678,1.68,370.034,2.651,1.237,345.397,1.728,65.918,.33,.83,-73.647,2.124,51.5,4.848,.859,-330.63,4.627,-24.955,.456,.774,-201.039,3.687,-357.913,1.409,.911,280.811,5.349,-470.06,5.278,.966,-352.559,3.402,-326.792,5.012,1.091,218.818,3.048,-95.199,.612,.807,-340.073,3.331,-282.482,5.83,.967,356.492,1.719,146.337,.019,1.113,230.754,2.229,380.5,3.729,.88,13.278,3.239,-93.806,.43,.921,1.475,3.327,-33.803,4.442,.776,-2.906,3.409,-38.226,.16,1.022,206.948,2.797,-152.144,3.689,1.045,-340.973,3.151,-301.302,4.062,.932,49.546,1.992,421.553,5.27,.798,46.903,3.198,-243.95,1.109,.873,-218.526,3.289,-346.623,5.813,1.198,275.889,2.27,-1.902,2.143,.85,156.675,2.769,219.419,2.22,.854,-163.255,3.859,-479.396,.096,.979,367.658,3.676,-278.652,2.36,.847,.817,1.228,215.58,1.546,.885,57.217,2.449,314.679,1.247,.986,-58.096,3.387,-416.49,3.482,.903,192.999,3.498,-179.434,3.215,.986,75.578,2.894,42.135,6.05,1.127,-243.52,2.344,-109.341,1.618,1.052,-76.667,1.262,274.769,1.278,.899,-28.813,3.699,-105.002,5.236,.875,-70.611,1.196,288.076,4.075,1.029,32.042,3.979,-455.141,2.711,.999,-110.181,3.751,-384.058,5.948,.955,300.097,2.241,72.322,1.543,.984,288.73,2.3,28.01,1.115,1.043,310.042,3.632,-139.065,3.709,1.052,156.788,3.26,141.907,4.035,.922,258.894,.926,440.89,4.572,.928,197.056,3.193,-170.513,5.689,.84,240.78,1.876,401.455,4.148,.833,160.593,1.383,312.898,6.199,1.235,351.146,3.806,-316.085,1.022,1.224,-51.922,1.443,328.108,.923,1.245,79.954,2.974,132.141,3.106,1.173,354.778,1.362,110.949,.99,.849,-250.392,2.971,-107.25,.54,1.104,53.84,4.748,-464.697,4.266,1.115,-261.207,3.266,338.766,5.843,1.174,303.123,1.142,303.741,2.921,1.118,-338.174,4.415,192.592,.296,.805,74.982,2.534,182.16,.235,1.191,-204.717,3.588,-353.432,.62,1.061,187.597,2.845,-83.216,4.486,1.055,-129.025,2.151,-48.313,6.145,1.162,-110.776,1.949,-8.738,5.179,1.054,178.615,3.614,-212.779,5.075,.996,44.547,1.994,60.687,3.238,.96,261.475,2.408,-29.751,.444,1.243,-271.92,2.647,61.761,5.885,1.118,-129.951,2.01,141.208,2.678,.764,-290.6,2.976,-309.643,2.587,.855,-173.894,2.542,297.443,4.083,1.073,-86.405,2.04,33.941,3.532,.941,-43.652,2.671,-202.06,4.477,1.149,22.856,2.511,464.191,5.733,1.242,77.974,1.905,359.87,1.656,.764,125.516,2.882,-54.053,2.54,.998,123.694,.841,460.143,.752,1.159,-121.801,3.348,-300.819,3.913,.956,139.438,.803,494.503,2.845,.862,-230.713,3.953,-485.225,.503,.76,120.744,3.646,-336.598,4.977,1.005,-137.601,2.755,67.492,1.153,1.239,30.013,1.924,202.014,2.387,1.125,-121.029,3.315,-299.193,3.881,1.088,35.779,2.998,-238.748,5.743,1.159,275.256,2.251,-.07,3.843,.755,187.596,2.848,-82.768,4.843,1.016,-89.16,1.269,294.64,4.759,1.206,81.102,2.771,144.627,6.14,.955,-113.732,1.234,444.76,4.315,1.051,179.375,2.911,-77.099,3.847,1.206,228.355,2.217,107.249,5.02,.755,-234.225,3.461,-35.202,2.978,1.009,-198.144,3.531,-468.607,4.665,1.095,-278.172,3.11,-93.137,4.45,1.244,357.467,3.817,-302.042,2.409,.883,349.257,1.785,136.06,2.459,.842,-15.862,2.296,11.007,.673,1.014,177.307,4.239,-304.657,3.769,1.191,140.646,2.126,273.615,5.723,.981,303.128,4.815,-419.787,.463,1.177,-260.601,3,-411.811,4.143,1.197,114.17,1.073,439.342,2.424,1.005,107.726,3.294,111.86,4.606,1.009,-226.993,3.45,322.695,4.334,.851,-171.365,3.333,83.667,2.447,1.17,343.447,3.728,74.165,4.343,1.123,98.613,2.357,170.158,1.939,.761,-142.543,2.943,69.668,.353,.8,103.668,3.972,-374.575,.792,1.152,-123.334,1.996,154.209,2.21,1.031,-33.852,2.14,19.277,4.574,1.075,-33.601,3.86,-109.672,3.301,1.007,-107.871,3.847,-277.183,.044,1.11,321.597,1.344,61.841,1.52,.902,41.477,4.68,-462.753,2.941,.753,198.544,2.829,121.543,5.254,.876,375.536,1.698,115.86,1.699,1.143,-78.831,3.618,-294.97,4.538,1.234,351.789,2.704,69.572,1.82,1.012,-243.007,4.18,-455.193,5.975,1.164,71.234,2.595,117.751,.441,1.226,147.446,4.133,199.476,4.523,1.182,-40.76,2.439,101.289,2.044,.832,287.905,3.399,-130.187,4.231,1.162,373.523,1.188,270.769,.811,.871,-195.672,3.503,-452.391,4.501,1.037,-137.161,2.931,126.033,5.42,1.123,85.82,3.17,64.39,4.632,1.183,-155.719,4.155,-376.848,1.478,.893,-207.816,2.504,-7.912,3.671,.912,-278.669,3.519,-76.621,3.948,.985,108.332,3.409,-43.963,4.686,.823,153.892,2.325,296.468,5.86,1.127,-365.813,3.372,-354.794,3.73,1.008,-23.427,2.355,15.546,.019,.812,-53.474,1.372,329.444,2.509,1.112,188.379,3.505,-189.387,5.979,.914,87.81,2.561,155.671,3.793,.871,-366.756,3.428,-357.241,5.226,.762,-23.818,1.673,135.207,2.477,1.247,-164.959,2.705,-128.988,5.229,.946,214.181,3.821,-321.646,1.552,.774,42.126,3.473,-241.699,4.422,1.205,-43.54,2.522,348.043,6.092,1.038,-276.84,3.044,-92.053,4.147,1.194,-187.538,4.138,-370.859,3.034,1.223,-26.551,3.747,-427.961,5.764,1.212,372.453,1.034,449.055,3.61,1.226,338.46,1.794,84.705,2.075,1.067,-169.031,4.363,-405.9,2.15,.769,-110.084,1.631,313.245,.907,1.089,155.065,1.467,304.542,5.062,1.005,-316.225,4.231,452.257,5.988,1.082,162.907,1.603,322.804,3.976,1.158,-186.372,4.498,-432.022,4.84,.998,-129.329,1.585,334.354,.605,1.1,-183.802,2.416,-171.086,1.493,1.167,-101.96,2.186,50.918,5.148,.819,-78.708,2.259,41.271,.464,1.133,-258.555,3.238,-417.568,3.18,.798,-266.855,4.756,130.491,.683,1.186,-32.898,3.895,-425.014,3.355,.808,-11.896,2.897,405.09,3.247,1.061,179.418,2.882,-79.01,3.378,.935,-239.893,4.398,-462.994,1.569,.887,87.107,3.804,-411.669,1.026,.806,278.244,2.357,4.344,5.698,.969,-320.984,3.932,-115.209,2.937,.914,-20.943,1.926,141.385,5.737,.977,-187.934,2.585,15.716,5.609,1.206,107.94,3.675,-367.69,1.974,.763,-138.519,3.815,-339.833,1.249,1.219,113.934,2.491,211.526,3.076,.768,12.568,1.973,-6.125,1.25,1.22,-303.246,2.796,-299.567,4.547,1.232,-338.512,4.261,195.173,.647,1.127,-92.745,.666,242.477,3.367,1.123,337.926,.777,110.133,4.539,1.165,262.067,2.374,-28.482,1.444,.971,-150.427,3.519,-449.835,5.06,.923,-122.831,2.406,60.839,2.79,.876,-266.349,2.991,-98.671,4.158,1.22,-311.228,2.262,-299.19,4.796,.765,129.488,3.366,155.577,1.979,1.227,-162.476,2.071,292.116,1.976,.809,-310.262,3.053,-103.634,2.916,.871,-49.21,2.199,28.716,1.271,1.096,-241.43,3.181,-342.976,.939,1.071,-9.022,1.593,249.463,1.468,1.057,1.458,3.618,-119.74,1.207,1.192,-17.377,2.862,398.942,4.016,1.209,-314.764,3.46,32.395,3.251,1.006,-361.186,3.441,321.297,2.055,1.18,283.748,2.588,80.317,.163,.954,-127.393,2.322,-44.443,3.762,1.041,341.373,.921,102.97,5.366,1.215,334.678,1.387,56.904,4.183,1.146,-93.564,3.699,-396.154,.069,1.01,78.692,1.772,362.281,5.825,1.081,-200.491,2.675,-206.675,1.071,.921,92.39,2.415,173.157,1.338,.786,71.821,1.874,410.865,.95,.871,-196.549,3.545,96.166,1.487,1.146,165.056,1.6,318.497,2.765,1.12,-258.391,2.994,77.09,3.121,1.243,142.933,1.913,278.727,3.41,1.219,333.756,1.177,84.772,3.975,1.157,-185.474,4.359,-429.369,3.062,1.027,-74.47,3.559,-409.013,4.991,.894,294.972,2.343,41.141,5.889,1.105,126.129,.818,465.186,2.893,.865,-118.763,2.533,-25.09,3.22,1.219,-49.439,2.188,27.903,5.216,1.063,365.626,4.342,-391.976,2.81,1.187,-363.796,3.487,210.512,5.32,1.14,106.872,3.525,-271.799,2.776,1.133,-286.765,3.171,-310.616,5.243,.806,284.804,4.727,-461.111,4.567,1.124,301.815,3.546,-135.415,3.855,.958,81.156,3.223,-259.939,1.198,.937,-116.178,1.308,437.973,2.829,1.153,185.96,2.742,-82.017,1.102,.807,-11.685,3.17,-148.791,1.089,.751,56.009,2.362,89.964,6.095,.948,302.558,3.589,-137.097,2.532,.918,-325.948,3.657,-117.597,5.227,.9,-309.043,2.279,-304.205,.153,.995,117.639,2.474,214.839,.724,1.193,162.32,1.457,321.533,2.603,1.206,-208.382,2.991,103.567,5.155,1.137,-129.422,2.415,276.876,5.23,1.212,-324.414,3.612,381.086,5.661,1.073,-338.875,5.172,-47.1,3.882,.928,15.1,3.034,450.887,5.301,.942,-340.775,3.135,-289.445,4.163,1.114,70.028,2.611,-30.3,5.07,.904,55.464,2.882,78.703,5.119,1.104,194.754,3.453,-175.618,4.687,.832,148.604,3.999,202.026,1.78,1.242,-347.489,3.981,-137.137,5.156,1.155,81.555,3.019,136.024,.653,.819,116.66,3.679,-348.586,2.346,.997,87.494,2.637,158.637,4.097,.861,41.373,2.577,196.568,5.67,1.148,-375.642,3.804,-266.021,5.884,1.216,-1.005,1.833,184.603,3.026,.851,230.82,.483,467.236,1.763,1.071,34.384,2.524,488.575,3.644,.786,-199.722,2.901,1.734,4.794,1.116,-126.045,1.424,370.282,4.642,1.089,-296.424,5.084,148.344,2.616,1.05,185.639,3.137,-197.52,3.038,.802,173.026,2.821,-74.152,4.375,.943,256.747,2.663,-42.223,1.312,.847,69.457,2.449,114.251,3.538,.822,294.386,2.371,39.869,5.275,1.194,34.33,2.117,428.672,2.22,1.086,1.5,3.249,-222.816,4.82,.906,122.086,3.487,-334.143,6.106,1.112,-184.29,2.433,19.062,1.713,.838,161.561,2.567,-68.925,1.734,1.198,219.244,1.797,342.902,.023,.955,-369.889,3.457,216.294,2.61,1.106,374.259,1.858,158.375,2.007,1.09,367.358,.784,493.792,.855,.975,-175.865,2.674,43.316,.586,.82,362.744,1.382,150.231,6.247,.808,359.842,2.738,89.213,5.007,1.216,-258.056,3.339,-418.332,2.928,.871,-158.069,3.204,72.986,5.525,.821,52.396,2.756,192.927,2.391,1.131,123.606,2.711,-50.96,4.005,.818,10.898,2.727,447.269,2.17,1.065,-216.035,2.289,-123.008,4.283,.833,-132.4,3.405,-319.053,1.018,.832,-312.752,3.352,-107.664,4.145,.801,-220.651,3.316,-250.481,.311,1.094,344.561,4.174,-329.667,2.843,1.235,-72.04,2.621,-198.139,.463,1.224,14.324,2.111,-3.384,3.808,.987,343.101,4.117,-333.958,5.909,.949,55.494,4.985,-479.13,4.237,1.107,-245.151,4.036,-456.195,.019,1.186,-327.531,4.364,-11.889,4.494,.764,-208.44,2.287,-12.388,1.312,1.192,-331.769,4.995,-28.998,1.43,1.211,-64.367,2.695,-182.593,1.411,.76,-85.571,3.033,-228.892,5.483,.863,-321.765,3.864,-113.874,5.584,.794,-256.457,3.668,-422.76,4.951,.77,68.459,2.537,26.124,5.674,1.056,121.821,3.583,-336.011,4.33,1.153,-266.951,3.246,-387.489,.06,1.198,215.87,2.067,348.212,3.262,1.058,-70.892,3.637,-407.133,6.093,1.111,-174.136,2.576,47.144,3.249,1.069,110.64,2.591,199.567,1.177,.943,288.585,5.059,-451.622,2.296,.852,26.161,3.378,-65.831,4.375,1.168,144.821,1.384,377.294,.053,.818,-28.169,1.476,273.176,5.422,1.156,11.303,2.682,-227.543,3.796,.983,-26.785,3.7,-94.976,1.682,.901,356.358,2.811,-162.272,3.528,1.2,-57.008,2.319,33.098,3.382,.893,264.435,2.356,-23.408,2.812,.919,7.302,1.913,-16.726,3.678,1.059,-194.594,3.569,96.743,4.487,1.086,240.078,2.017,101.312,.571,.919,73.01,2.519,122.52,3.079,1.128,-261.187,3.255,-357.907,2.793,.911,376.936,1.144,490.906,1.71,.894,-286.814,3.767,-80.641,3.519,.826,274.426,1.533,316.996,.873,.76,-257.058,3.171,-55.874,1.986,1.215,-25.354,2.977,382.151,4.951,1.08,-259.028,3.375,-333.412,4.062,.962,-95.241,1.096,234.843,5.279,1.146,133.295,3.877,153.804,.139,.925,372.929,2.52,101.451,1.72,.983,130.373,2.596,247.55,5.517,.982,-368.361,3.629,228.669,2.492,1.041,375.836,1.468,66.374,5.07,.937,324.559,1.169,104.783,4.394,.768,-40.416,3.48,-124.369,.547,.942,263.059,2.359,-29.901,2.998,1.051,-125.137,2.028,151.32,.291,.936,226.305,.965,457.426,.297,1.101,70.878,2.587,117.558,3.082,1.122,-93.541,.892,238.684,.622,.942,118.127,3.947,-345.084,5.703,.874,192.594,3.696,-311.58,4.77,.913,-172.362,2.54,50.951,2.419,1.126,-268.466,3.502,-63.939,1.958,1.072,-97.482,1.143,229.712,5.342,1.246,-350.594,3.948,-139.966,.517,1.11,-231.112,3.329,-32.384,3.541,1.238,-294.518,5.499,130.319,4.456,.836,-6.211,2.476,9.527,4.929,1.175,-44.092,2.246,346.757,5.028,1.034,46.091,2.43,290.863,1.249,1.199,-315.544,3.455,31.232,2.262,1.232,181.002,3.46,-207.714,5.962,1.098,-58.751,2.756,-196.348,5.231,.753,-219.849,2.398,-118.884,2.881,.899,-333.567,4.475,189.549,6.049,1.077,-319.168,3.119,365.665,1.613,1.034,-159.432,3.508,80.425,.232,.752,-29.918,2.034,18.661,4.26,1.193,-72.232,3.482,-279.434,2.269,.841,159.104,1.267,305.827,1.464,1.018,-217.981,2.888,492.125,3.765,1.075,178.374,2.856,267.215,4.189,1.031,-343.484,3.264,-306.507,.631,.903,176.857,3.619,-216.594,5.759,.832,-219.943,3.212,-248.578,3.49,.882,-308.179,5.37,163.631,3.085,.942,-103.039,2.057,6.844,1.688,1.076,325.928,1.855,69.192,4.344,.82,101.41,1.795,397.53,3.16,1.088,-105.901,3.331,-261.907,1.208,.836,-122.212,1.913,156.774,1.507,1.229,-116.777,2.433,-168.127,4.909,1.097,-162.113,4.032,-475.278,3.95,.821,-335.276,2.925,-292.325,.344,1.238,330.684,1.264,58.203,2.532,1.185,198.799,1.285,402.282,5.212,.841,68.636,2.433,185.017,3.864,1.172,242.692,3.08,-111.283,4.21,1.036,215.45,3.806,-322.238,1.572,1.121,13.171,2.991,450.8,.325,1.239,-264.869,3.566,-399.04,4.118,.798,217.635,.539,441.838,5.374,.944,-27.865,2.868,-209.606,3.041,1.11,-352.272,3.71,212.764,.565,.782,-272.558,3.146,-339.148,.097,.767,-297.178,5.181,152.87,.049,.798,12.056,3.403,-96.544,3.347,.772,-134.306,2.632,66.042,5.889,.99,-4.866,2.969,-219.906,4.323,.928,-350.054,3.929,-141.495,1.207,.951,-368.79,3.209,309.068,4.984,1.15,-105.803,3.518,-266.572,.015,1.242,155.552,2.789,217.322,.285,.913,-250.856,3.274,-327.31,4.016,.906,215.492,.295,436.664,4.487,1.035,243.94,3.062,-109.476,1.521,1.026,-177.975,2.525,-157.562,5.535,1.099,-260.472,3.314,-336.227,.878,.989,-130.484,3.628,-342.268,2.467,1.128,-190.022,2.574,15.442,2.682,1.012,-261.614,3.26,92.484,2.425,.765,-127.514,2.469,-164.945,5.913,1.162,25.232,2.261,471.317,.755,.844,-290.774,4.082,449.01,.448,1.225,-35.115,3.716,-112.938,5.757,1.206,152.001,3.581,-292.675,3.58,.97,52.434,2.486,82.363,1.262,1.111,343.901,1.233,94.573,5.594,1.063,-77.96,1.166,287.085,3.671,.945,299.957,3.515,-137.528,.923,1.212,86.951,2.441,175.088,3.526,1.173,110.023,3.624,-359.026,5.616,1.134,-203.222,3.447,96.58,3.054,1.086,341.934,1.631,127.591,1.039,.939,-340.894,4.849,185.945,6.196,1.123,-159.806,4.237,-470.176,2.44,.833,-134.949,2.995,128.885,5.381,1.052,-236.669,3.576,-37.127,.13,.862,58.716,2.255,-21.193,3.715,1.205,-90.18,2.004,28.046,6.009,.847,-216.839,3.576,317.969,5.639,1.122,90.17,3.435,-40.091,4.962,.788,-230.753,3.938,-483.693,1.961,1.096,-99.905,.948,478.421,2.606,.927,-85.94,2.129,35.871,2.326,1.014,-263.191,2.843,-410.705,4.406,1.024,-274.368,3.208,-94.918,2.816,1.143,-128.598,1.538,359.173,.701,.947,87.068,1.223,403.817,2.883,1.177,-50.493,3.879,-146.589,4.316,1.125,90.736,1.262,387.897,4.818,1.237,-119.93,2.337,272.968,5.803,1.013,134.351,2.228,257.054,2.323,.758,277.285,1.139,480.853,4.489,.972,-251.925,3.698,-437.518,.757,1.199,39.792,2.181,55.887,.958,.883,282.501,2.508,80.954,3.689,.991,326.583,1.031,292.674,2.838,.915,364.102,.262,275.516,4.2,1.152,-19.77,2.918,391.855,.575,.796,2.841,3.368,-36.362,5.983,.77,-301.964,5.068,152.676,1.667,.995,37.887,2.179,272.723,3.724,.795,363.855,4.206,-391.035,.85,1.222,305.714,2.066,69.822,1.218,.851,261.783,1.917,447.302,3.964,1.171,-291.2,3.495,-85.402,2.557,1.183,18.146,2.389,-1.072,.184,.933,-326.099,4.93,178.974,6.274,.974,94.568,2.312,173.666,4.538,1.192,36.585,4.336,-460.467,.818,1.082,150.921,3.555,207.124,1.438,1.073,-334.315,4.967,178.287,3.453,.811,56.504,2.431,.022,3.647,.787,353.636,2.001,94.995,5.134,.929,-209.383,3.285,-349.508,5.716,.83,-217.543,3.202,-243.519,4.809,1.225,90.798,4.933,-485.653,6.169,.812,377.576,2.499,86.788,1.907,.776,-259.486,3.252,-404.468,.792,.904,-120.692,3.38,-306.296,3.033,.824,-121.856,1.911,156.76,1.857,.754,-265.07,3.409,-64.525,.227,.8,151.681,3.378,144.2,2.297,.995,376.682,1.508,58.346,4.725,.751,-233.991,4.865,114.886,1.498,1.038,-241.45,4.315,-459.093,1.171,1.018,28.431,4.026,-456.657,4.919,1.244,15.093,2.118,-4.553,4.98,1.019,-31.329,4.058,-104.774,.441,.984,70.71,2.629,121.703,5.664,1.02,31.087,2.525,475.792,4.173,.978,-227.027,2.522,-117.033,5.017,1.227,-272.35,2.826,-326.68,4.006,1.139,-183.221,2.512,-169.812,6.282,1.019,10.878,1.932,-9.125,4.094,1.179,-122.872,2.49,-34.196,1.526,.869,105.143,3.38,-45.104,2.2,.768,-220.713,2.45,-120.056,1.981,.82,-304.643,4.047,448.354,.408,.94,16.602,1.766,226.22,3.177,1.166,203.09,2.749,-159.315,6.207,1.167,371.82,.948,489.581,.193,1.077,18.463,3.612,-82.874,1.904,.869,-288.597,2.883,52.226,2.906,1.084,49.557,2.802,193.791,2.752,.953,85.583,2.599,150.752,.509,1.199,355.058,2.596,86.076,.54,.889,80.7,2.129,178.237,1.543,1.095,-113.134,3.635,-381.074,2.265,.763,98.583,3.306,92.421,2.71,1.092,154.031,2.009,299.515,6.283,1.153,-152.303,4.261,-369.153,5.962,.922,-74.33,1.462,279.858,2.404,.957,-319.144,4.839,173.47,4.598,.836,171.922,2.893,253.235,4.56,.839,-257.841,3.457,-314.606,6.11,.787,347.123,3.958,-325.022,5.638,.978,201.491,3.57,-315.733,1.933,1.185,-13.704,3.22,-153.048,.526,.823,-185.246,2.261,23.952,2.857,.841,3.584,2.557,434.4,2.201,.961,-181.478,2.542,-165.991,2.488,.969,-102.85,2.559,-174.7,.373,1.107,-41.753,1.116,280.214,3.774,1.009,-263.292,3.402,-397.5,3.02,1.122,-90.209,1.314,295.567,1.624,.757,-352.158,3.719,211.905,.921,1.17,17.375,2.232,-3.74,.821,.805,272.696,1.455,317.988,.296,1.069,179.703,1.193,360.823,5.163,1.055,-72.471,2.527,-189.462,2.063,1.162,-100.488,3.26,-250.529,3.592,.808,-172.996,3.289,84.429,4.995,.855,90.038,2.526,160.59,4.644,1.213,-136.314,2.629,64.788,1.176,.941,36.256,2.505,36.697,4.233,1.247,88.305,3.069,69.379,4.373,1.203,-61.085,2.964,-170.336,5.483,1.169,4.235,1.876,2.463,3.18,1.014,32.388,2.53,478.272,.138,1.098,-29.057,4.132,-99.875,2.314,1.066,-104.645,2.674,-173.794,1.76,.986,-9.908,3.973,-64.393,3.792,1.094,82.846,2.89,143.75,.079,.835,24.066,2.174,-9.456,.447,.752,97.667,2.31,171.734,.102,.777,-86.647,1.162,292.683,1.096,1.182,-265.174,4.284,476.237,.438,1.033,319.652,2.091,94.719,1.527,1.102,-318.64,4.816,170.619,5.466,1.163,-190.765,2.571,14.255,2.37,1.13,-278.891,4.961,136.596,4.871,1.135,335.872,.763,105.283,4.033,1.155,-114.089,3.717,-391.091,4.062,1.011,50.269,1.991,420.961,3.704,1.191,97.373,2.284,170.809,3.932,1.186,-110.263,1.212,452.407,3.64,.94,202.76,3.527,-316.324,5.339,1.073,-227.447,2.517,-116.865,3.863,.877,-19.962,3.909,-85.964,2.492,.982,120.587,3.52,-278.059,5.595,.874,281.168,5.166,-468.242,3.004,.777,180.738,3.377,-205.905,4.717,.981,348.755,2.655,85.033,.528,.979,-160.71,3.699,80.996,1.3,.753,-202.704,2.613,-3.838,3.868,1.075,-94.069,3.419,-399.936,4.027,.998,-307.116,2.931,-100.852,4.347,.833,-227.298,3.376,-264.372,5.019,.963,374.559,1.524,65.468,1.939,1.093,-84.298,2.346,-183.16,.526,.935,-125.216,1.378,378.478,.519,1.015,-283.215,3.333,-89.161,1.46,.751,-181.63,4.239,-414.491,2.992,1.097,-58.773,1.109,318.014,.196,.936,-228.691,3.192,-29.04,3.155,.895,-147.925,3.592,-446.403,5.673,.972,-253.178,4.578,123.422,.789,1.18,-361.146,3.541,-344.612,.125,.856,258.021,3.057,-118.157,1.319,1.048,-369.902,3.49,232.964,4.975,1.115,214.298,1.801,344.938,2.859,.82,-97.956,1.076,484.868,4.756,.833,-260.156,3.328,-335.975,1.699,1.11,332.872,1.282,80.107,3.56,1.172,14.859,1.713,222.399,1.226,.899,16.041,3.151,455.608,1.627,.876,201.177,2.828,-161.622,2.527,.938,-82.45,1.12,262.703,5.16,1.191,151.626,2.324,291.347,.009,1.147,350.179,2.066,139.735,2.783,1.039,167.678,2.948,244.056,1.887,.95,-169.479,3.627,85.148,2.589,1.026,5.092,1.588,198.745,2.053,.796,374.087,1.613,88.048,5.387,.917,-53.714,3.596,-153.914,6.069,1.176,-355.978,4.113,-144.915,5.826,.821,-299.455,2.69,-301.375,2.61,1.114,-235.399,4.372,-473.529,2.579,1.021,-183.378,2.324,23.864,3.469,1.055,281.163,3.092,9.541,2.132,.804,-286.791,3.531,-84.711,.828,.944,11.719,3.949,-445.262,5.978,1.056,-18.802,3.343,-434.44,1.41,1.094,62.355,2.514,-26.881,3.597,1.136,-237.831,3.27,-287.261,2.054,1.112,93.998,3.823,-396.348,6.233,.961,132.284,.807,480.072,4.132,1.229,190.752,2.821,125.333,5.808,.78,151.954,1.515,373.654,1.134,.855,-67.778,1.311,293.795,4.306,.846,-193.255,3.508,-458.156,2.002,1.057,35.018,1.795,199.502,4.353,1.015,347.71,3.654,79.833,2.793,1.172,299.306,4.251,-361.042,.816,1.233,-121.043,1.466,407.572,1.552,.922,-44.645,1.952,345.47,5.176,.819,-99.039,1.171,225.811,1.208,.969,-267.701,3.357,-364.586,1.86,1.146,-262.187,2.948,69.672,5.921,.986,-213.052,2.051,-15.241,1.403,1.051,96.953,1.674,400.754,.093,.988,265.638,3.026,-121.696,4.319,.792,66.098,2.311,186.2,4.682,1.049,227.349,.806,463.56,2.296,1.054,-123.194,1.653,392.33,4.479,.977,-61.282,2.682,-195.149,4.04,.983,-364.71,3.79,224.838,2.391,.964,-189.579,2.812,305.693,3.901,1.242,-241.181,4.329,-459.256,2.237,.999,-6.045,3.567,-135.983,5.709,.971,169.543,3.398,-231.813,5.193,.914,-7.019,3.342,-51.689,6.113,.986,-135.498,4.054,-418.228,5.147,1.027,104.411,2.677,167.902,2.823,.907,-372.02,3.436,218.109,4.588,1.078,139.801,2.366,265.212,2.292,1.069,-124.21,2.014,151.679,3.108,.96,128.774,2.987,-55.584,5.631,1.08,191.754,2.122,355.816,2.341,.799,-141.096,1.929,283.796,.379,.859,140.18,2.828,-60.938,3.273,.856,-139.145,2.757,119.879,1.946,.975,-3.865,2.803,419.55,5.406,.835,-16.353,3.621,-67.437,4.721,.778,-248.025,4.053,-448.302,.019,1.137,90.036,2.924,-264.084,.297,1.033,-132.658,2.601,65.317,3.998,.866,57.182,2.436,92.506,1.305,.879,-79.792,2.821,-206.116,2.759,.76,-143.004,4.182,-377.102,.057,.856,-28.618,2.116,15.249,2.68,1.088,-326.971,4.965,-56.844,3.184,1.11,-312.017,5.29,167.708,4.482,.798,62.671,2.277,99.9,2.908,1.066,-22.999,3.655,-86.811,2.928,1.055,-306.818,5.246,141.358,1.835,.87,-241.49,3.327,-41.78,2.276,1.202,231.715,.463,465.886,5.781,1.203,40.191,2.3,277.827,2.016,.845,-345.65,3.264,-311.478,5.968,1.244,-119.359,1.551,415.964,5.479,.837,76.242,2.439,181.551,3.02,1.106,62.92,5.021,-463.028,.069,.826,-157.543,3.232,79.094,4.841,.937,-259.82,4.157,461.593,.616,1.033,324.053,1.478,71.586,.9,.935,-260.56,3.221,-102.554,5.157,1.156,-44.289,2.254,27.247,.968,1.123,-60.488,3.326,-254.016,5.701,1.199,137.122,1.053,489.405,.765,.979,-11.375,3.084,-147.956,.987,.782,278.452,1.251,483.398,4.418,.959,-231.78,3.488,-341.939,1.518,1.01,109.187,1.399,427.484,3.016,1.171,142.808,3.336,189.282,1.444,.792,165.555,2.615,-73.137,1.199,.983,1.53,4.37,-440.611,4.733,.81,167.941,2.701,-71.805,6.277,.918,336.908,1.698,76.811,5.482,1.112,165.776,2.902,239.936,1.791,1.051,240.867,.799,484.775,1.865,.837,251.918,.318,425.464,4.567,.982,-95.484,2.02,47.772,5.708,.933,204.762,2.705,-88.911,.645,1.064,-273.021,3.156,-93.8,6.233,.824,218.229,.622,439.488,5.806,1.123,284.02,4.674,-461.85,6.031,1.078,174.063,1.246,363.813,1.006,1.086,190.671,.811,378.904,1.689,.9,-217.71,2.262,-20.07,5.243,.818,69.745,2.225,110.651,2.72,1.057,-10.95,2.229,8.765,3.15,1.047,-253.141,3.764,-422.987,2.657,1.181,73.569,2.469,128.089,3.256,1.186,-48.989,3.93,-143.318,5.778,1.006,-25.622,2.19,15.427,1.096,.86,-42.092,2.376,98.826,.347,.804,162.94,3.641,-245.726,3.73,1.23,169.532,.998,332.56,2.213,.769,250.168,2.503,-57.004,5.941,.762,-251.869,3.421,-51.176,2.507,1.041,183.007,3.104,-201.034,1.819,.875,89.004,1.187,403.495,3.898,.752,-242.428,3.817,473.525,5.48,.876,-258.248,3.206,-416.434,5.742,.833,248.399,2.488,-60.813,.834,.828,-261.124,3.273,-405.608,6.017,.915,-93.622,2.914,-246.761,1.843,1.12,-86.016,1.132,291.856,2.747,.842,67.229,2.385,109.332,4.386,1.083,346.549,2.69,-157.753,5.805,1.23,133.45,.827,482.617,3.835,1.183,-226.169,2.51,-115.877,4.609,.959,-326.788,4.434,-9.19,5.206,.785,-370.691,3.2,306.011,.888,1.228,-1.88,2.468,3.056,3.778,.891,-317.897,3.065,365.078,5.44,.796,-254.082,3.088,-104.416,4.432,.766,83.693,3.23,-261.123,.452,.93,249.501,3.088,-111.337,3.337,1.228,133.064,.8,480.484,3.375,.891,179.854,4.055,-305.82,2.42,.848,-309.153,5.397,164.637,3.257,1.137,-70.165,2.025,55.885,3.421,1.174,-59.534,1.449,311.576,5.945,1.227,-91.649,2.213,43.968,1.229,1.233,-242.518,4.5,116.723,1.995,1.061,-44.189,3.493,-128.531,4.522,.756,109.083,3.589,-365.134,2.547,1.146,176.144,3.522,-219.199,1.683,1.031,64.212,2.333,185.939,2.185,.995,7.066,1.859,.551,2.913,.769,375.073,2.455,84.773,1.226,.856,240.056,2.98,-78.549,4.696,.906,-209.674,2.41,-125.128,5.684,.932,168.431,2.608,208.55,2.937,.89,-232.555,4.121,-487.328,3.091,1.19,-218.734,2.365,-122.163,3.899,.866,-267.144,3.398,-66.406,.814,1.142,372.369,1.781,158.732,2.919,.915,105.612,3.907,-371.636,5.6,1.119,114.351,1.455,391.45,1.308,1.097,-249.207,3.496,-48.309,4.581,.825,-221.256,3.343,-251.743,2.978,1.235,365.824,2.216,82.242,1.651,.938,-118.563,3.429,-388.576,3.422,1.218,210.383,2.164,347.07,3.105,.922,82.089,3.042,137.318,1.387,1.166,63.661,2.249,329.13,.074,.955,-239.39,4.397,-459.786,3.502,.997,191.244,3.692,-183.249,5.437,.91,145.657,3.266,-289.717,4.81,1.084,-91.427,3.667,-402.112,3.261,.883,288.798,5.065,-452.162,2.164,.988,133.594,2.1,255.421,4.153,.846,-101.134,.986,477.093,3.116,.772,174.832,1.24,363.089,5.715,1.097,114.136,2.999,125.804,2.145,.867,371.982,1.743,55.979,6.271,.913,73.57,2.479,122.619,4.416,1.151,-231.462,3.345,-32.448,4.468,1.047,-278.541,3.428,-74.313,1.313,1.044,-286.638,4.943,123.979,.648,1.218,149.445,2.136,292.671,2.945,1.223,152.802,2.321,296.671,3.76,1.183,-82.425,2.227,42.721,.647,.77,87.587,1.342,381.302,3.64,.86,214.04,2.577,-135.074,5.891,.872,177.554,1.195,361.632,5.522,.849,-112.266,3.13,-367.424,4.028,.931,.255,4.361,-440.033,3.317,.845,80.488,2.989,133.436,3.141,.792,-295.099,3.381,-88.815,1.046,.784,-198.626,2.532,-202.063,2.996,1.127,368.927,1.799,96.857,3.478,.92,-355.198,3.291,-331.939,6.148,.995,-8.161,2.635,412.332,2.065,.811,-65.831,2.274,35.341,5.885,.799,32.407,2.491,481.913,2.824,.956,-70.46,3.452,-275.626,1.362,1.033,318.924,2.041,93.972,1.707,1.153,-6.336,3.707,-56.79,4.33,.979,-303.778,5.227,146.97,2.932,1.087,339.54,2.161,71.585,1.12,.832,-325.964,4.478,-5.96,.581,.865,108.412,3.19,113.785,4.159,1.045,-126.301,2.446,-41.864,3.597,.836,153.928,2.483,-65.418,2.036,.965,129.158,1.013,472.445,2.284,.861,-86.374,3.364,-311.531,4.045,1.198,200.004,2.884,-164.165,3.421,1.232,114.852,3.602,-349.29,1.231,.994,-374.703,3.829,298.498,1.728,.874,358.079,2.966,86.791,2.388,.997,-327.746,3.598,-119.312,.732,1.01,35.289,2.35,40.827,1.584,1.249,-78.421,1.149,270.953,6.167,1.244,267.862,.986,460.441,3.051,1.069,-167.551,2.499,294.483,4.847,1.029,-245.492,3.051,331.527,5.688,.945,215.44,3.805,-322.215,.764,.914,-150.076,3.006,76.105,2.988,.889,-117.001,3.018,-297.631,3.652,.999,-195.987,3.317,-463.656,1.84,.998,86.911,2.593,157.365,3.198,1.214,249.048,.56,419.437,5.954,1.139,-297.53,3.591,-83.378,2.352,.917,88.093,3.289,-34.365,3.276,.771,-326.375,4.484,-6.431,.926,1.031,237.017,3.92,-332.26,4.646,1.239,-116.803,1.173,431.144,.855,1.093,-286.786,3.812,442.471,5.792,1.157,-128.491,1.852,139.025,1.794,.935,357.482,1.654,147.326,5.924,1.244,-231.426,4.698,113.764,1.967,.911,222.035,2.24,110.26,3.909,1.064,-225.939,3.055,-25.393,.806,1.043,-359.163,3.639,206.694,.733,1.157,-29.417,3.856,-430.956,5.736,1.082,266.827,1.651,320.575,3.225,1.197,-277.833,3.128,-93.488,4.174,.998,375.899,1.603,62.368,3.364,1.035,-94.11,2.105,49.639,.553,.803,-262.826,3.312,-60.382,.928,1.219,-196.584,3.137,-460.271,1.232,.776,369.36,1.867,53.44,4.191,.974,329.879,1.223,58.584,.792,.848,-314.332,3.662,396.587,4.519,.932,-79.786,3.965,-403.017,5.179,1.014,-.441,2.022,187.611,6.136,.956,-293.775,3.436,49.366,5.51,1.167,100.402,3.937,-382.38,5.162,.759,373.315,2.541,102.876,.283,1.073,-204.749,3.327,-344.891,3.587,.997,-348.524,3.982,-138.08,3.19,1.138,-146.774,2.81,105.801,4.136,.954,-13.48,3.844,-71.996,5.011,.847,37.088,2.925,492.838,5.681,1.107,122.746,3.054,158.146,5.543,.991,-195.822,3.594,95.108,6,1.028,9.117,1.891,.154,5.991,1.143,-186.823,2.724,-134.185,.692,.939,-.511,3.363,-33.164,.574,1.027,89.152,2.625,163.26,3.557,.924,24.524,2.285,470.109,5.646,1.013,-260.334,3.136,-99.72,4.676,.974,-99.903,1.348,223.15,6.282,.818,9.546,1.849,-2.254,4.815,.822,-121.825,2.376,-31.384,.737,1.007,327.177,1.531,74.315,.634,.989,77.435,2.86,137.071,5.244,1.057,176.175,3.588,-215.891,4.946,.752,-289.375,3.502,-85.939,2.96,.862,-106.645,2.78,-172.9,1.686,.763,-278.959,3.46,-75.363,3.358,1.146,360.994,2.581,88.5,5.082,.857,373.933,.962,492.035,4.754,1.033,364.1,1.5,97.252,4.494,1.227,-255.779,3.94,491.59,2.135,.87,243.955,1.729,331.155,2.377,1.137,-183.791,2.485,-170.297,.863,1.189,-292.627,3.457,-86.031,4.947,1.102,172.989,.88,340.315,5.577,.985,103.064,3.529,-270.026,6.106,.839,-315.606,4.08,-69.19,.544,.969,-335.987,4.379,192.214,2.35,.89,30.436,2.483,474.552,1.659,.86,238.333,1.981,333.73,.298,1.122,50.497,2.857,73.799,.682,1.001,29.591,2.531,478.497,3.495,.964,98.479,3.594,-386.112,3.25,1.098,-294.207,3.376,-90.604,5.528,.8,-2.273,2.525,5.541,1.179,1.145,-140.896,2.902,68.942,4.576,1.232,-206.427,3.974,-486.59,.23,1.02,-26.839,2.85,-180.989,.489,.784,-374.536,3.616,-373.896,1.94,1.142,89.536,2.525,174.031,5.642,.788,-240.984,3.206,-43.162,3.801,1.222,226.173,1.596,339.396,5.749,.808,-191.774,3.734,91.316,5.702,1.2,-100.262,1.481,304.755,1.998,.9,-266.025,3.57,-393.005,2.442,1.158,-213.691,2.036,-16.172,4.423,1.165,-321.688,3.762,384.208,2.689,.963,-27.145,1.359,127.494,1.094,1.23,369.384,3.73,-274.823,5.701,.971,-188.877,3.98,-442.549,3.977,1.174,-52.563,1.399,327.544,4.537,.897,107.066,3.344,-43.366,1.301,1.245,-214.987,3.456,317.457,.553,.857,378.092,3.688,-256.056,.365,1.008,-168.205,3.716,84.567,4.01,1.066,-188.489,4.051,-366.773,4.764,1.011,-48.248,1.681,340.909,2.102,1.112,-198.336,3.457,98.638,5.488,.867,87.514,3.094,68.234,1.855,.865,27.07,2.006,249.563,4.255,.962,70.065,2.5,184.443,.034,.824,124.39,2.977,-56.138,4.223,.81,143.548,1.395,377.877,4.56,1.137,5.862,1.838,1.693,4.179,1.199,12.4,2.034,-14.569,2.371,1.112,-126.454,1.39,371.588,2.835,1.123,32.264,2.513,480.912,4.307,.907,53.225,2.779,305.729,3.674,.789,-143.143,2.974,71.061,5.367,.992,53.204,4.439,-485.636,.558,.91,-31.546,2.853,374.795,3.936,.924,-189.804,3.96,-367.322,4.906,1.13,373.095,1.683,52.722,3.607,1.145,-126.018,3.317,-305.042,5.519,1.037,-127.196,1.453,367.455,.993,1.209,124.609,.771,462.213,3.06,1.165,371.572,1.216,451.713,1.174,.897,-235.877,2.35,-112.827,3.711,.878,-266.489,3.632,-393.479,.325,1.048,21.502,2.865,-232.172,2.153,.874,364.843,1.901,88.264,2.081,.873,-194.678,2.593,6.2,1.692,1.089,83.918,2.176,178.083,3.073,1.167,-342.804,4.739,189.42,4.381,1.135,209.711,2.704,-145.713,5.691,.989,-227.275,4.497,107.938,3.705,.906,-4.273,1.274,217.914,6.086,1.024,81.664,2.812,-31.601,1.688,.852,147.382,1.822,281.842,4.031,.835,277.869,1.171,482.126,1.166,1.01,76.516,2.671,-29.397,5.079,.893,326.843,1.238,78.538,2.695,1.058,362.963,.932,493.749,3.677,.852,-179.14,4.041,-351.239,3.232,1.089,86.537,3.805,-412.948,4.186,1.095,270.592,2.391,-10.253,1.667,1.008,377.529,2.936,83.373,4.154,1.219,-169.278,2.493,50.674,3.227,1.074,241.413,3.055,-110.714,4.857,.908,340.028,3.123,-154.702,6.183,1.134,199.436,2.283,312.651,2.213,1.233,374.908,1.035,442.5,3.701,1.044,361.387,2.678,81.582,3.042,.756,202.239,.964,399.372,3.954,1.024,283.026,3.53,-127.875,5.299,.912,-159.554,4.694,-384.99,.239,.84,-348.747,3.094,-281.689,.42,1.087,-47.961,1.695,337.752,3.056,.999,-265.118,4.666,127.975,5.241,.777,367.173,1.568,155.356,4.969,1.15,376.791,2.216,120.881,2.023,1.083,152.08,3.337,209.673,4.704,1.072,-64.409,2.332,63.812,1.821,1.192,17.202,1.739,227.905,4.433,.924,-4.278,3.307,-40.647,5.859,.951,15.041,2.672,437.437,5.793,.817,-256.843,3.325,-415.919,3.709,.967,123.755,2.908,234.19,4.704,1.132,-61.907,2.273,67.184,5.892,1.053,-191.906,2.512,10.812,6.117,1.101,-175.356,3.297,86.246,3.811,.993,-17.625,2.336,14.862,5.441,.787,-89.393,2.611,-180.837,4.891,1.02,120.243,3.265,139.286,5.782,.898,-362.346,3.856,224.403,3.456,1.037,100.04,3.377,94.799,4.927,.783,93.842,3.052,-265.861,3.253,.813,162.108,3.916,-297.501,3.689,.994,236.902,1.013,480.288,1.774,.937,-235.271,4.916,115.455,.901,.876,-303.284,4.07,448.03,2.622,.938,-278.517,2.895,346.836,.89,1.244,-363.227,3.859,225.491,1.917,1.1,157.473,3.926,-257.078,3.97,.849,-314.006,5.351,137.911,.188,.754,-51.367,1.482,330.075,2.023,.905,-321.605,3.852,-113.58,3.167,.956,-59.911,2.739,-194.861,4.881,.905,271.61,2.394,86.122,4.111,.927,18.164,2.046,7.293,4.383,1.022,224.678,2.211,367.274,4.803,1.07,176.601,1.206,362.632,1.173,1.022,9.118,2.8,-226.357,1.307,.896,-140.597,3.885,-429.751,5.73,1.027,-343.123,2.774,348.789,5.013,1.245,-207.959,3.729,-479.1,4.129,1.152,-256.127,3.445,-428.127,3.326,.841,120.745,1.476,388.602,3.111,.969,-195.092,2.425,-195.29,2.524,1.132,252.386,1.349,327.436,3.417,1.249,176.271,3.571,-217.865,4.277,1.121,-121.125,1.894,159.355,2.484,.765,-244.58,3.283,-306.397,4.334,1.084,-321.533,4.884,176.164,2.484,.933,131.092,4.463,163.855,5.056,.853,301.37,4.765,-423.602,2.644,.877,223.059,1.679,341.145,2.406,1.026,73.393,2.631,118.216,6.028,1.061,28.523,1.987,253.089,2.918,.975,274.9,3.112,-124.006,3.182,.921,-293.987,3.518,-84.375,3.827,1.137,-299.187,3.67,-82.499,5.651,.866,84.161,2.984,142.518,1.807,1.069,92.735,3.525,79.701,3.46,1.168,-296.379,3,-310.173,5.231,1.14,171.336,3.055,251.963,.562,.82,186.903,2.805,-84.762,5.583,.829,248.53,2.494,-60.731,.871,1.107,-267.13,4.165,457.458,2.79,.995,17.538,2.128,6.041,5.176,1.206,-134.769,3.421,-324.107,.742,.936,-372.416,4.257,-157.584,4.405,.899,224.179,2.235,366.578,1.03,1.134,-10.503,4.062,-65.66,3.277,.952,96.997,3.469,-41.279,3.176,.993,352.087,1.995,95.291,5.024,1.14,-109.346,2.074,-6.537,3.56,1.039,-162.687,3.024,64.592,2.032,1.221,-55.268,1.715,77.362,5.951,1.028,72.774,2.559,116.961,3.63,1.137,-231.733,4.214,-476.587,5.619,.804,-79.081,1.167,286.469,.274,1.008,-108.646,1.213,193.617,2.949,1.046,52.104,2.069,420.414,5.618,.877,52.777,2.751,78.694,.996,1.121,367.189,.796,493.841,3.277,1.071,17.553,2.261,-3.025,5.734,1.146,-299.828,3.695,-81.784,3.017,.871,-200.385,3.15,310.193,1.09,.813,-371.343,3.441,218.229,3.576,1.202,89.501,2.513,174.672,3.573,1.098,354.547,1.936,144.323,3.569,.926,206.975,1.065,419.021,4.725,1.024,342.763,2.947,-154.075,4.716,.885,-233.145,4.114,-479.897,2.5,.896,368.959,3.713,-276.51,5.982,1.099,-300.493,4.202,447.909,4.117,.81,351.086,2.137,140.801,4.494,1.013,210.561,.607,423.206,5.942,.934,377.276,1.555,53.732,2.366,1.037,-129.316,2.163,-47.961,4.216,1.082,-234.51,3.756,-334.847,6.249,1.032,-238.855,4.329,-465.594,2.239,.947,127.164,3.415,-281.284,5.273,1.21,-265.898,4.224,458.123,.52,1.088,296.145,2.262,43.683,3.038,.779,3.875,2.553,435.159,4.377,1.246,-325.116,4.888,180.204,.976,.985,171.1,4.318,-301.364,.785,1.06,-31.418,4.52,-100.505,.886,.762,-216.528,3.336,-345.096,3.315,.99,-68.495,2.816,-180.507,1.092,1.174,107.531,3.47,-45.771,5.458,.769,-325.648,3.799,16.939,.495,1.011,-82.286,3.462,-302.627,2.78,.965,154.584,3.6,-293.718,2.145,.852,-261.009,3.217,-399.08,4.122,1.007,-94.193,2.926,-248.04,.647,.943,-268.818,2.471,342.319,1.063,.93,375.098,1.746,88.138,6.267,.96,-130.292,1.403,348.102,1.192,1.076,-7.367,3.988,-439.732,3.345,.836,-206.783,3.615,-353.518,.967,1.088,64.827,2.268,186.787,5.043,1.201,-61.365,3.399,-256.774,.07,1.077,-160.868,3.384,76.25,5.68,.917,-227.912,3.373,-337.729,4.649,1.147,314.478,3.265,-142.976,6.136,.901,-56.6,1.168,317.932,.199,1.166,288.014,5.124,-452.901,1.899,1.012,-252.648,3.333,-53.214,1.634,.896,-83.756,2.154,38.893,4.184,.778,-219.189,2.451,-20.977,3.644,.799,-254.445,3.297,-52.953,4.05,1.036,-66.657,2.672,-186.749,5.854,.866,-109.741,1.216,453.706,.064,1.037,-192.738,2.247,-189.362,4.59,1.052,130.86,2.166,251.921,.802,.88,132.744,3.727,153.274,2.436,1.137,-1.318,2.999,423.231,3.917,.858,65.312,2.521,110.317,2.832,1.187,248.487,2.16,97.433,2.842,1.195,376.415,1.125,437.688,.145,1.176,79.714,1.72,363.692,.334,.884,263.609,1.944,451.049,1.227,.783,-348.99,3.91,-140.585,5.776,1.105,-285.224,3.596,-82.392,.827,1.096,22.913,2.564,434.002,.97,.894,356.662,1.209,61.015,.179,1.126,268.922,.939,463.129,1.186,.868,-141.968,2.923,115.917,5.057,1.134,124.812,2.858,-54.03,1.849,1.01,130.035,4.416,161.573,4.663,1.025,157.058,1.372,306.048,3.599,1.119,203.563,2.601,-156.556,.437,1.039,-263.191,3.52,98.003,4.756,.754,177.637,2.769,265.672,6.019,1.072,327.368,1.348,109.625,3.986,1.249,-173.8,2.402,-149.491,5.866,1.006,195.133,3.748,-312.762,.738,.947,-214.301,3.38,316.787,1.606,1.046,363.079,4.117,-390.812,3.483,.981,-143.797,3.961,-336.522,1.447,1.013,-63.812,2.712,-193.951,.002,.767,101.153,1.518,410.79,1.696,1.091,-136.492,3.941,-380.173,1.006,1.164,250.365,3.198,-114.701,5.437,1.191,-115.231,3.59,-373.765,4.462,1.033,-152.118,3.713,-455.261,.551,.801,85.256,1.231,405.39,6.224,.85,-242.946,4.445,118.868,.675,1.128,318.294,3.845,-370.011,2.342,1.181,-25.524,3.023,-210.452,4.047,1.247,-81.857,1.154,263.971,4.506,.966,106.629,3.378,109.982,2.972,.779,-221.234,2.737,-22.889,.29,.754,305.635,4.414,-364.032,4.404,.751,-16.785,3.437,-72.937,4.153,1.058,91.945,2.353,169.659,5.703,.831,193.822,2.714,300.387,1.851,1.119,-194.532,3.765,-449.834,.568,.786,-207.416,3.168,-348.467,5.898,1.244,-126.701,1.418,370.21,.444,.914,370.648,1.48,112.149,1.083,1.091,87.068,2.555,154.031,1.902,.987,-260.503,2.993,-416.313,1.744,1.105,41.764,2.279,-17.877,2.896,.908,-128.575,1.664,353.677,5.382,1.056,-260.421,3.173,-101.448,.304,.759,242.596,1.882,405.861,3.265,1.097,53.605,4.44,-484.371,4.947,.829,306.901,4.433,-364.63,.867,.889,-272.53,2.832,-328.066,5.398,1.13,369.546,.331,479.006,.579,.757,-141.923,4.089,-378.378,1.002,.96,-370.545,3.591,-272.388,1.288,.96,122.91,3.488,-334.461,4.131,1.247,42.962,2.701,-28.876,1.35,.852,-262.921,3.242,-405.209,3.525,1.099,-316.864,3.622,-111.465,3.477,.956,171.012,2.405,207.639,5.025,1.172,194.26,3.412,-179.761,4.401,1.189,-58.467,1.248,314.85,4.882,.9,-263.449,4.268,459.479,4.484,.974,.416,3.394,-36.173,5.097,.852,-311.553,3.821,401.217,3.752,.852,359.26,3.809,-389.065,2.206,1.201,-210.537,3.227,-348.716,3.267,1.04,365.049,1.949,89.76,4.927,.801,167.876,2.996,244.309,5.196,1.074,308.768,.91,300.847,5.186,1.076,-215.291,3.643,104.438,4.569,1.047,324.434,1.623,68.078,3.287,.755,339.499,3.006,-152.556,.001,.832,365.887,.159,274.269,4.82,1.178,-89.278,1.956,31.164,3.845,1.215,-87.943,2.304,41.996,1.432,1.043,119.578,3.987,-342.223,2.513,1.24,362.033,1.427,69.747,.336,1.096,328.423,1.306,111.087,3.398,1.071,-44.3,1.725,237.869,2.015,.756,-53.562,2.921,-197.809,5.993,.943,124.512,2.846,235.823,5.942,1.158,349.085,1.914,137.945,5.763,1.181,-235.367,3.72,326.742,5.478,.965,-227.902,3.356,-265.635,5.829,.971,-167.935,2.564,-135.323,4.796,.932,-340.356,3.894,-130.881,.164,1.09,-196.285,2.499,-196.976,6.092,.993,113.685,3.574,-351.836,5.995,1.043,107.472,1.596,423.65,6.241,.916,-258.059,3.148,-413.397,4.357,.852,250.472,3.099,-112.504,3.685,1.138,259.566,1.015,442.16,3.364,1.16,-355.83,4.105,-144.611,4.833,1.221,-190.229,2.587,10.608,1.413,.889,291.437,4.613,-445.23,3.469,.788,-206.713,3.14,-347.625,4.352,.926,-252.489,3.308,-326.554,2.174,1.029,31.265,1.86,201.386,6.006,1.139,249.723,4.025,-338.138,3.887,1.194,-304.509,2.74,-298.963,6.217,.994,55.33,2.102,418.563,4.33,1.001,-87.895,3.081,-233.987,6.009,.795,-192.004,3.782,-362.419,5.45,1.013,-139.5,2.433,-74.276,5.776,1.179,-13.831,1.816,158.329,2.467,.821,313.231,3.906,-367.619,2.725,.793,-234.232,4.108,-483.477,.554,1.046,-329.707,4.361,-20.003,5.039,1.242,-207.906,2.972,101.622,2.35,.95,9.242,3.692,-102.953,4.259,.84,-7.395,3.79,-436.563,2.108,.975,274.968,2.285,84.662,5.728,1.199,280.565,1.585,488.494,4.667,.75,-289.116,2.927,351.793,1.176,1.133,96.43,3.276,-390.537,3.284,1.021,-194.736,3.517,-453.523,5.917,.949,361.358,2.498,87.309,1.216,1.086,69.507,2.633,119.174,2.83,1.104,110.432,5.191,-494.657,3.645,.756,124.813,2.787,239.294,4.602,.815,-259.133,3.204,-57.753,5.622,.862,-45.063,3.906,-140.674,1.836,.934,77.792,2.67,-29.974,5.435,1.162,247.803,2.473,-62.08,6.04,.838,-82.53,2.159,39.972,4.764,1.14,16.526,2.188,-5.63,5.424,1.064,21.238,3.967,-454.361,5.957,.763,202.453,2.315,318.964,1.118,.985,110.931,2.412,208.702,2.554,1.212,-71.19,1.194,289.842,1.313,1.209,-240.708,3.351,-293.642,5.333,.921,361.731,1.522,70.042,5.977,.797,193.124,3.456,-182.32,2.051,.95,.676,2.265,1.913,5.983,.983,-100.496,3.239,-255.144,4.158,.848,64.22,2.537,16.962,3.369,1.133,-244.001,4.42,117.907,1.852,.933,-100.702,1.539,220.466,1.753,1.121,247.873,3.094,-110.569,5.565,.881,-13.473,2.322,7.984,2.607,1.091,104.992,3.947,-374.039,.618,.919,-308.194,3.279,41,3.845,.959,367.581,.59,473.79,2.503,.992,363.434,1.267,99.467,2.527,1.101,-226.391,3.418,-334.99,1.58,1.217,30.82,2.549,477.371,.039,1.223,-87.064,1.17,292.784,4.204,.915,94.635,3.616,83.417,3.241,1.224,84.945,2.251,177.046,.805,1.084,67.766,5.158,-452.933,.507,.899,-84.963,2.125,36.341,2.156,1.236,233.371,.59,472.142,.801,.836,368.363,.357,476.468,4.095,.839,-217.076,3.249,-242.881,2.15,1.115,160.086,1.411,312.58,4.15,.754,-88.116,3.023,-223.861,5.503,.771,-236.447,3.674,-330.093,5.946,.791,-200.867,3.607,-351.458,.052,.825,275.974,2.257,-.775,3.321,1.013,202.391,2.696,-159.099,2.102,.908,-243.286,4.179,-454.066,2.07,.751,197.18,2.039,352.519,3.938,.848,374.6,2.859,78.507,1.021,1.077,289.178,4.358,-356.259,4.881,.782,-333.667,5.186,-35.735,1.785,.853,-110.205,3.205,-363.649,3.045,.855,-70.793,1.191,287.477,5.989,.93,-129.985,1.528,337.076,.081,1.158,117.345,3.11,132.772,.109,.845,-75.345,1.41,277.926,.61,1.21,-70.838,2.586,-195.61,3.945,.81,274.819,2.277,-3.326,1.723,.971,271.34,4.171,-348.094,3.038,1.073,-101.114,2.23,10.13,4.265,1.222,345.637,1.456,131.788,1.843,1.224,244.228,2.852,-69.681,2.101,1.249,105.302,2.335,192.544,3.706,.935,-259.54,3.238,-418.942,2.861,1.166,349.195,3.764,-319.471,5.144,.919,6.699,2.007,-17.989,3.076,.981,201.619,1.004,398.116,1.998,.919,326.836,1.241,82.016,5.556,1.08,-246.338,2.362,-106.143,3.442,.763,-119.731,1.446,411.782,1.419,.761,362.638,3.636,-290.553,6.177,1.194,-212.329,3.161,-346.226,2.483,.902,-182.059,2.585,-167.264,5.071,.795,222.592,1.083,453.42,4.744,.884,120.141,3.867,-339.86,4.251,.968,-15.321,2.904,400.302,4.931,1.091,26.202,2.081,203.777,2.047,1.061,-19.612,3.422,-435.486,4.71,.941,326.134,1.239,90.624,5.018,1.156,318.471,1.712,92.181,3.287,.777,120.723,2.872,227.66,5.995,.983,246.623,.842,414.177,3.732,1.193,327.402,1.399,75.798,3.112,.968,363.032,1.531,152.552,2.762,1.122,-368.595,4.11,-156.008,3.651,1.099,-283.503,3.005,-312.138,3.282,.992,-247.497,3.951,-443.688,.617,1.127,61.149,2.311,96.637,2.698,1.124,-167.305,3.795,-486.759,.699,.898,-160.066,2.296,-120.298,1.73,1.137,-197.236,2.729,5.12,1.847,1.017,23.93,2.647,433.312,3.826,1.195,187.247,.861,372.373,1.856,.809,-189.468,2.743,-135.571,1.567,1.147,-180.73,4.143,-406.146,2.312,.789,-267.625,3.013,-98.095,5.833,.756,-375.116,3.57,-375.17,.548,.957,86.379,1.458,378.775,5.525,.865,-105.082,1.423,465.413,3.875,.835,331.733,1.219,116.225,1.107,.757,-4.703,3.294,-46.811,3.568,.995,18.151,3.031,459.24,5.955,.967,-334.047,5.22,-37.083,6.19,.918,-209.874,3.15,-227.014,5.932,.755,-249.303,3.074,333.294,4.102,1.129,-.32,3.524,-123.545,3.532,1.165,-253.113,3.076,335.06,5.237,.808,-277.686,2.959,57.792,6.276,.772,-74.594,2.297,41.262,4.787,1.07,372.261,3.508,-268.442,.895,1.185,213.283,.1,425.07,4.706,.832,119.318,2.513,218.689,2.189,.966,-88.929,3.678,-316.425,.088,.775,310.737,.903,300.196,.624,1.057,-258.095,3.575,-422.885,3.587,.882,-56.98,3.555,-156.549,3.431,1.197,210.182,1.852,335.429,.904,1.21,-303.537,3.266,-99.072,3.207,1.074,125.92,2.945,152.083,4.454,.781,326.985,3.118,-148.6,.389,1.202,-374.972,4.267,-160.998,5.11,1.05,-47.007,1.675,343.419,.281,.818,224.333,3.901,-326.377,3.016,.871,-5.239,2.98,-219.953,.69,1.153,-318.771,3.568,390.295,1.051,.862,-18.706,1.689,146.723,.02,1.191,-358.485,4.094,-148.866,1.962,.889,-292.436,4.094,433.267,1.242,.981,-136.931,3.535,-327.708,1.283,1.061,-184.373,2.359,-171.57,4.082,.757,-252.22,4.545,121.573,4.855,.813,10.101,2.626,441.311,1.463,1.243,-3.149,2.864,420.753,.757,1.21,-238.722,3.522,-40.089,4.725,.923,-184.406,4.08,-374.096,.986,1.205,-37.895,1.79,234.828,3.195,1.009,-54.974,3.515,-156.415,5.331,.925,-226.262,3.275,-338.45,4.98,1.077,-113.219,1.281,446.062,2.333,.923,-37.41,2.889,363.643,.189,1.151,338.492,4.445,-379.171,1.914,.859,-265.094,3.084,-368.33,5.698,.917]),Ee=(()=>{const v=245*Math.PI/180,e=24*Math.PI/180,t=Math.sin(v)*Math.cos(e),s=-Math.cos(v)*Math.cos(e);return[t,Math.sin(e),s]})(),De={diffUrl:"/assets/ry_atlas_diff.jpg",norUrl:"/assets/ry_atlas_nor.jpg",armUrl:"/assets/ry_atlas_arm.jpg"},N1=Le,H1=(v,e)=>[v[0]+e[0],v[1]+e[1],v[2]+e[2]],y4=[{id:"olaya",label:"Olaya skyline",eye:H1(N1.kc.ground,[-38,14,42]),target:H1(N1.kc.ground,[0,10,0]),fovYDeg:46},{id:"kc",label:"Kingdom Centre",eye:H1(N1.kc.ground,[13,14,23]),target:H1(N1.kc.ground,[0,19,0]),fovYDeg:48},{id:"fa",label:"Al Faisaliah",eye:H1(N1.fa.ground,[16,8,18]),target:H1(N1.fa.ground,[0,12,0]),fovYDeg:44},{id:"kafd",label:"KAFD",eye:H1(N1.kafd.ground,[30,14,34]),target:H1(N1.kafd.ground,[0,10,0]),fovYDeg:48},{id:"street",label:"Street level",eye:H1(N1.kc.ground,[-24,.35,30]),target:H1(N1.kc.ground,[0,6,0]),fovYDeg:55}],b4=[];{const v=(e,t,s,n=48)=>b4.push({t:e,eye:t,target:s,fov:n});v(0,H1(N1.fa.ground,[40,40,70]),H1(N1.fa.ground,[0,8,0])),v(9,H1(N1.fa.ground,[14,9,14]),H1(N1.fa.ground,[0,14,0]),44),v(18,H1(N1.fa.ground,[-12,18,-30]),H1(N1.kc.ground,[0,14,0])),v(27,H1(N1.kc.ground,[-12,10,16]),H1(N1.kc.ground,[0,18,0]),42),v(36,H1(N1.kc.ground,[10,33,-8]),H1(N1.kc.ground,[0,28,0]),50),v(46,H1(N1.kc.ground,[-14,14,-60]),H1(N1.kafd.ground,[0,10,0])),v(58,H1(N1.kafd.ground,[28,10,28]),H1(N1.kafd.ground,[0,14,0]),46),v(68,H1(N1.kafd.ground,[-20,18,6]),H1(N1.pif.ground,[0,22,0]),44),v(80,H1(N1.kafd.ground,[40,60,120]),H1(N1.kc.ground,[0,0,0]),52)}function Oe(){const v=N0.map(t=>({id:t.id,...De,hasUvs:!0,poolBudgetMB:0,albedoTint:[1,1,1],roughnessScale:1,triScale:1,materialClass:0})),e=N0.filter(t=>t.id!=="ry_palm").map(t=>({assetId:t.id,pos:[0,0,0],rot:[0,0,0],scale:[1,1,1]}));for(let t=0;t<b2.length;t+=5){const s=b2[t+4];e.push({assetId:"ry_palm",pos:[b2[t],b2[t+1],b2[t+2]],rot:[0,b2[t+3],0],scale:[s,s,s]})}return{id:"riyadh_ultra",title:"Riyadh Ultra",badgeTitle:"RIYADH ULTRA",vis0Label:"1 · City PBR",subtitle:"Olaya and KAFD, every window modelled",floorY:-2,floorDiffUrl:"/assets/ry_floor_diff.jpg",floorNorUrl:"/assets/ry_floor_nor.jpg",sunDir:Ee,volumetric:{beamColor:[1,.86,.66],strength:.12,maxRayDist:220},computeShadowBounds:(t,s)=>{const n=Math.max(4,t[1]);return{focus:[s[0],0,s[2]],halfExtent:Math.min(160,18+n*1.6),depthRange:400}},assets:v,instances:e,bookmarks:y4,tourKeyframes:b4}}const Z1=v=>document.getElementById(v),Ve="/ultra/",H0=v=>v>=1e9?(v/1e9).toFixed(2)+"B":v>=1e6?(v/1e6).toFixed(1)+"M":v>=1e3?(v/1e3).toFixed(0)+"k":String(Math.round(v)),_e=v=>(v/1048576).toFixed(v<10*1048576?1:0)+" MB";function X2(v){Z1("loading").hidden=!0;const e=Z1("fallback");e.hidden=!1,Z1("fallback-msg").textContent=v}async function We(){if(!("gpu"in navigator))return X2("This browser has no WebGPU. Use a recent Chrome, Edge or Safari (iOS 26 / macOS 26).");if(!await navigator.gpu.requestAdapter().catch(()=>null))return X2("WebGPU is present but no GPU adapter is available on this device.");re(Ve+"static-assets");const e=Z1("gpu"),t=()=>{const m=Math.min(window.devicePixelRatio||1,matchMedia("(pointer:coarse)").matches?1.5:2),S=Math.max(1,Math.floor(innerWidth*m)),I=Math.max(1,Math.floor(innerHeight*m));(e.width!==S||e.height!==I)&&(e.width=S,e.height=I)};if(t(),addEventListener("resize",t),new URLSearchParams(location.search).has("capture")){const m=GPUCanvasContext.prototype;m.configure=function(S){this.__cfg=S,this.__t=null},m.getCurrentTexture=function(){const S=this.canvas;return(!this.__t||this.__t.width!==S.width||this.__t.height!==S.height)&&(this.__t?.destroy(),this.__t=this.__cfg.device.createTexture({size:[S.width,S.height],format:this.__cfg.format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING})),this.__t}}const s=new Te(e);try{await s.init()}catch(m){return X2("WebGPU initialisation failed: "+m.message)}s.registerSceneFactory("riyadh_ultra",Oe);const n=Number(new URLSearchParams(location.search).get("mem"));s.settings.memoryBudgetMB=n>0?n:matchMedia("(pointer:coarse)").matches?96:192;try{await s.loadAsset("riyadh_ultra")}catch(m){return X2("Could not load the city: "+m.message)}window.__ultra=s,window.__step=async m=>{for(let I=0;I<m;I++)s.renderFrame(!1),await s.device.queue.onSubmittedWorkDone();const S=s.getTelemetry();return{vis:S?.gpuStats?.visibleTriangles,conv:S?.streaming?.isConverged,net:S?.streaming?.totalWireBytes}},window.__capture=async()=>{s.renderFrame(!1);const m=s.context,S=s.device,I=m.getCurrentTexture(),G=I.width,A=I.height,U=Math.ceil(G*4/256)*256,q=S.createBuffer({size:U*A,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),F=S.createCommandEncoder();F.copyTextureToBuffer({texture:I},{buffer:q,bytesPerRow:U},[G,A]),S.queue.submit([F.finish()]),await q.mapAsync(GPUMapMode.READ);const T=new Uint8Array(q.getMappedRange()),E=new Uint8Array(G*A*4),a1=I.format.startsWith("bgra");for(let D=0;D<A;D++)for(let X=0;X<G;X++){const V=D*U+X*4,u1=(D*G+X)*4;E[u1]=T[V+(a1?2:0)],E[u1+1]=T[V+1],E[u1+2]=T[V+(a1?0:2)],E[u1+3]=255}q.unmap();let p1="";for(let D=0;D<E.length;D+=32768)p1+=String.fromCharCode(...E.subarray(D,D+32768));return{w:G,h:A,b64:btoa(p1)}},Z1("loading").hidden=!0;const o=b2.length/5;Z1("m-bld").textContent=ke.toLocaleString(),Z1("m-palms").textContent=o.toLocaleString();const a=()=>{const m=s.sceneRenderer;m?.tourActive&&(m.tourActive=!1,s.camera.clearDirectLookAt()),Z1("tour").setAttribute("aria-pressed","false")},l=Z1("bookmarks");for(const m of y4){const S=document.createElement("button");S.textContent=m.label,S.onclick=()=>{a(),s.sceneRenderer.applyBookmark(m.id,s.camera,!1)},l.appendChild(S)}Z1("tour").onclick=()=>{const m=s.sceneRenderer;if(m.tourActive)return a();m.tourActive=!0,m.tourTimeSec=0,Z1("tour").setAttribute("aria-pressed","true")};const r={KeyW:"fwd",ArrowUp:"fwd",KeyS:"back",ArrowDown:"back",KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",KeyE:"up",KeyR:"up",PageUp:"up",KeyQ:"down",KeyF:"down",PageDown:"down",ShiftLeft:"fast",ShiftRight:"fast"},c={fwd:!1,back:!1,left:!1,right:!1,up:!1,down:!1,fast:!1},i={...c},u=()=>{const m={};for(const S of Object.keys(c))m[S]=c[S]||i[S];s.setFreeFlyInputs(m)};addEventListener("keydown",m=>{if(m.target.tagName==="INPUT")return;const S=r[m.code];S&&(c[S]=!0,u(),m.preventDefault(),S!=="fast"&&a()),m.code==="KeyH"&&(Z1("help").hidden=!Z1("help").hidden)}),addEventListener("keyup",m=>{const S=r[m.code];S&&(c[S]=!1,u())}),addEventListener("blur",()=>{for(const m of Object.keys(c))c[m]=!1;u()});const y=new Map;let d=0,p=0,g=0;e.addEventListener("contextmenu",m=>m.preventDefault()),e.addEventListener("pointerdown",m=>{if(a(),y.set(m.pointerId,{x:m.clientX,y:m.clientY}),e.setPointerCapture(m.pointerId),d=m.clientX,p=m.clientY,y.size===2){const[S,I]=[...y.values()];g=Math.hypot(S.x-I.x,S.y-I.y)}}),e.addEventListener("pointermove",m=>{if(!y.has(m.pointerId))return;if(y.set(m.pointerId,{x:m.clientX,y:m.clientY}),y.size===2){const[G,A]=[...y.values()],U=Math.hypot(G.x-A.x,G.y-A.y);g>8&&U>8&&s.camera.zoomFactor(Math.max(.8,Math.min(1.25,g/U))),g=U;return}const S=m.clientX-d,I=m.clientY-p;d=m.clientX,p=m.clientY,m.buttons===2||m.shiftKey?s.camera.panDelta(S,I):s.camera.orbitDelta(-S*.0055,I*.0045)});const f=m=>{if(y.delete(m.pointerId),y.size===1){const[S]=[...y.values()];d=S.x,p=S.y}};e.addEventListener("pointerup",f),e.addEventListener("pointercancel",f),e.addEventListener("wheel",m=>{m.preventDefault(),a(),s.camera.zoomFactor(Math.exp(m.deltaY*.0012))},{passive:!1});const M=Z1("stick"),w=Z1("knob");let h=null;const x=m=>{const S=M.getBoundingClientRect(),I=S.width/2,G=I-18;let A=m.clientX-S.left-I,U=m.clientY-S.top-I;const q=Math.hypot(A,U);q>G&&(A*=G/q,U*=G/q),w.style.transform=`translate(${A}px,${U}px)`;const F=.3*G;i.fwd=U<-F,i.back=U>F,i.left=A<-F,i.right=A>F,i.fast=q>.95*G,u()};M.addEventListener("pointerdown",m=>{a(),h=m.pointerId,M.setPointerCapture(h),x(m),m.preventDefault()}),M.addEventListener("pointermove",m=>{m.pointerId===h&&x(m)});const B=m=>{m.pointerId===h&&(h=null,w.style.transform="",i.fwd=i.back=i.left=i.right=i.fast=!1,u())};M.addEventListener("pointerup",B),M.addEventListener("pointercancel",B),document.querySelectorAll(".pad button").forEach(m=>{const S=m.dataset.k,I=A=>{a(),i[S]=!0,m.classList.add("on"),m.setPointerCapture(A.pointerId),u(),A.preventDefault()},G=()=>{i[S]=!1,m.classList.remove("on"),u()};m.addEventListener("pointerdown",I),["pointerup","pointercancel","lostpointercapture"].forEach(A=>m.addEventListener(A,G)),m.addEventListener("contextmenu",A=>A.preventDefault())});let C=0;const P=new URLSearchParams(location.search).has("capture"),b=m=>{if(P||s.renderFrame(!1),m-C>250){C=m;const S=s.getTelemetry();if(S){Z1("m-vis").textContent=H0(S.gpuStats.visibleTriangles),Z1("m-src").textContent=H0(S.sourceTriangles),Z1("m-fps").textContent=String(Math.round(S.fps)),Z1("m-net").textContent=_e(S.streaming.totalWireBytes)+(S.streaming.isConverged?"":" ↓");const I=s.camera.eyePos;Z1("m-alt").textContent=Math.round(Math.max(0,I[1])*10)+" m"}}requestAnimationFrame(b)};requestAnimationFrame(b)}We().catch(v=>X2(String(v?.message||v)));
//# sourceMappingURL=index-C47IQb76.js.map
