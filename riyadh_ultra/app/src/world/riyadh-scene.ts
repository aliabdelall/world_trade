import type {
  SceneCameraBookmark,
  SceneTourKeyframe,
  Vec3,
  VirtualMeshAssetSpec,
  VirtualMeshInstanceSpec,
  VirtualMeshSceneDefinition,
} from '../engine/index.ts';
import { RIYADH_ASSETS, RIYADH_LANDMARKS, RIYADH_PALMS } from './riyadh-data.ts';

// Late-afternoon sun from the south-west (azimuth 245 deg, elevation 24 deg). Engine axes: X east, Y up, Z south.
export const RIYADH_SUN_DIR: Vec3 = (() => {
  const az = (245 * Math.PI) / 180;
  const el = (24 * Math.PI) / 180;
  const x = Math.sin(az) * Math.cos(el);
  const z = -Math.cos(az) * Math.cos(el);
  return [x, Math.sin(el), z] as Vec3;
})();

const ATLAS = {
  diffUrl: '/assets/ry_atlas_diff.jpg',
  norUrl: '/assets/ry_atlas_nor.jpg',
  armUrl: '/assets/ry_atlas_arm.jpg',
};

const L = RIYADH_LANDMARKS;
const add = (a: readonly number[], b: readonly number[]): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** camera bookmarks, in engine units (1 = 10 m) */
export const RIYADH_BOOKMARKS: SceneCameraBookmark[] = [
  { id: 'olaya', label: 'Olaya skyline', eye: add(L.kc.ground, [-38, 14, 42]), target: add(L.kc.ground, [0, 10, 0]), fovYDeg: 46 },
  { id: 'kc', label: 'Kingdom Centre', eye: add(L.kc.ground, [13, 14, 23]), target: add(L.kc.ground, [0, 19, 0]), fovYDeg: 48 },
  { id: 'fa', label: 'Al Faisaliah', eye: add(L.fa.ground, [16, 8, 18]), target: add(L.fa.ground, [0, 12, 0]), fovYDeg: 44 },
  { id: 'kafd', label: 'KAFD', eye: add(L.kafd.ground, [30, 14, 34]), target: add(L.kafd.ground, [0, 10, 0]), fovYDeg: 48 },
  { id: 'street', label: 'Street level', eye: add(L.kc.ground, [-24, 0.35, 30]), target: add(L.kc.ground, [0, 6, 0]), fovYDeg: 55 },
];

const tour: SceneTourKeyframe[] = [];
{
  // high approach over Olaya -> Faisaliah -> Kingdom Centre -> north along King Fahd Rd -> KAFD -> pull back
  const k = (t: number, eye: Vec3, target: Vec3, fov = 48) => tour.push({ t, eye, target, fov });
  k(0, add(L.fa.ground, [40, 40, 70]), add(L.fa.ground, [0, 8, 0]));
  k(9, add(L.fa.ground, [14, 9, 14]), add(L.fa.ground, [0, 14, 0]), 44);
  k(18, add(L.fa.ground, [-12, 18, -30]), add(L.kc.ground, [0, 14, 0]));
  k(27, add(L.kc.ground, [-12, 10, 16]), add(L.kc.ground, [0, 18, 0]), 42);
  k(36, add(L.kc.ground, [10, 33, -8]), add(L.kc.ground, [0, 28, 0]), 50);
  k(46, add(L.kc.ground, [-14, 14, -60]), add(L.kafd.ground, [0, 10, 0]));
  k(58, add(L.kafd.ground, [28, 10, 28]), add(L.kafd.ground, [0, 14, 0]), 46);
  k(68, add(L.kafd.ground, [-20, 18, 6]), add(L.pif.ground, [0, 22, 0]), 44);
  k(80, add(L.kafd.ground, [40, 60, 120]), add(L.kc.ground, [0, 0, 0]), 52);
}

export function buildRiyadhScene(): VirtualMeshSceneDefinition {
  const assets: VirtualMeshAssetSpec[] = RIYADH_ASSETS.map((a) => ({
    id: a.id,
    ...ATLAS,
    hasUvs: true,
    poolBudgetMB: 0,   // unused by the engine; the shared pool is settings.memoryBudgetMB (set in main.ts)
    albedoTint: [1.0, 1.0, 1.0],
    roughnessScale: 1.0,
    triScale: 1.0,
    materialClass: 0,
  }));
  const instances: VirtualMeshInstanceSpec[] = RIYADH_ASSETS.filter((a) => a.id !== 'ry_palm').map((a) => ({
    assetId: a.id,
    pos: [0, 0, 0],
    rot: [0, 0, 0],
    scale: [1, 1, 1],
  }));
  for (let i = 0; i < RIYADH_PALMS.length; i += 5) {
    const s = RIYADH_PALMS[i + 4];
    instances.push({
      assetId: 'ry_palm',
      pos: [RIYADH_PALMS[i], RIYADH_PALMS[i + 1], RIYADH_PALMS[i + 2]],
      rot: [0, RIYADH_PALMS[i + 3], 0],
      scale: [s, s, s],
    });
  }
  return {
    id: 'riyadh_ultra',
    title: 'Riyadh Ultra',
    badgeTitle: 'RIYADH ULTRA',
    vis0Label: '1 · City PBR',
    subtitle: 'Olaya and KAFD, every window modelled',
    floorY: -2.0,
    floorDiffUrl: '/assets/ry_floor_diff.jpg',
    floorNorUrl: '/assets/ry_floor_nor.jpg',
    sunDir: RIYADH_SUN_DIR,
    volumetric: { beamColor: [1.0, 0.86, 0.66], strength: 0.12, maxRayDist: 220 },
    computeShadowBounds: (eye: Vec3, target: Vec3) => {
      const h = Math.max(4, eye[1]);
      return { focus: [target[0], 0, target[2]], halfExtent: Math.min(160, 18 + h * 1.6), depthRange: 400 };
    },
    assets,
    instances,
    bookmarks: RIYADH_BOOKMARKS,
    tourKeyframes: tour,
  };
}
