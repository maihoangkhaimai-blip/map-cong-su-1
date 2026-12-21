import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CircleObstacle, ObstacleBox, SharedSceneHelpers } from './sceneTypes';
import {
  MAP2_BRANCH_ROADS,
  MAP2_EW_ROAD,
  MAP2_LANDMARK81_PLAZA,
  MAP2_MEDIAN,
  MAP2_NS_ROAD,
  MAP2_OUTER_CROSSWALKS,
  MAP2_SOUTH_STUB,
  MAP2_WORLD_HALF_D,
  MAP2_WORLD_HALF_W,
  RectBounds,
} from './types';
import {
  chunkKey,
  chunkRoadBands,
  chunkWorldRect,
  classifyMap2ChunkBiome,
  hashChunkSeed,
  intersectRect,
  MAP2_CHUNK_LRU_MAX,
  MAP2_CHUNK_MAX_BUILD_PER_FRAME,
  MAP2_CORE_RECT,
  Map2ChunkBiome,
  parseChunkKey,
  seededFloat,
  selectLruEvictions,
  stepChunkStreamWindow,
  subtractRect,
  worldToChunkCoord,
} from './map2Chunks';
import { canPlaceStreetLamp, isOnMap2RoadOrCrosswalk, LampPoint, pointInRectPadded } from './cityTrafficHelpers';
import type { LightAnchor } from './environmentFx';

export interface Map2ChunkStats {
  attachedCount: number;
  cachedCount: number;
  playerChunkKey: string;
  attachedKeys: string[];
  lastBuiltCount: number;
  lastUnloadedCount: number;
}

export interface Map2ChunkCoreContext {
  lampPoints: LampPoint[];
  blockedRects: RectBounds[];
}

export interface Map2ChunkManager {
  root: THREE.Group;
  update: (playerX: number, playerZ: number, dt: number) => void;
  preloadAt: (playerX: number, playerZ: number) => void;
  updateWindSway: (timeSec: number, gust: number, dirShift: number) => void;
  setNightMode: (isNight: boolean) => void;
  getAttachedLampAnchors: () => LightAnchor[];
  getNearbyObstacles: (playerX: number, playerZ: number) => ObstacleBox[];
  getNearbyCircles: (playerX: number, playerZ: number) => CircleObstacle[];
  getStats: () => Map2ChunkStats;
  dispose: () => void;
}

interface ChunkTreeSway {
  pivot: THREE.Object3D;
  phase: number;
  amp: number;
}

interface BuiltChunk {
  key: string;
  cx: number;
  cz: number;
  biome: Map2ChunkBiome;
  group: THREE.Group;
  obstacles: ObstacleBox[];
  circles: CircleObstacle[];
  lamps: LightAnchor[];
  swayTrees: ChunkTreeSway[];
  ownedGeos: THREE.BufferGeometry[];
  popT: number;
  attached: boolean;
}

type VnBuildingKind =
  | 'nha_hang'
  | 'nha_nghi'
  | 'nha_tro'
  | 'quan_an'
  | 'tap_hoa'
  | 'nha_dan'
  | 'cho_nam_bo';

const STREAM_RENDER_RADIUS = 4; // 9x9 window (144m horizon) kept silky smooth via per-material geometry merging
const STREAM_UNLOAD_RADIUS = 5;

export function createMap2ChunkManager(
  h: SharedSceneHelpers,
  coreContext?: Map2ChunkCoreContext,
): Map2ChunkManager {
  const root = new THREE.Group();
  const { mat, maxAniso } = h;

  // 1. Shared textures & materials (allocated once, zero per-chunk churn)
  const lawnCv = document.createElement('canvas');
  lawnCv.width = 256;
  lawnCv.height = 256;
  const lctx = lawnCv.getContext('2d')!;
  lctx.fillStyle = '#8abf69';
  lctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    lctx.fillStyle = i % 2 === 0 ? 'rgba(92,155,62,0.22)' : 'rgba(175,218,125,0.22)';
    lctx.fillRect(((i * 73) % 240), ((i * 137) % 240), 6 + (i % 10), 6 + ((i * 3) % 10));
  }
  const lawnTex = new THREE.CanvasTexture(lawnCv);
  lawnTex.wrapS = THREE.RepeatWrapping;
  lawnTex.wrapT = THREE.RepeatWrapping;
  lawnTex.repeat.set(2, 2);
  lawnTex.colorSpace = THREE.SRGBColorSpace;
  lawnTex.anisotropy = Math.min(4, maxAniso);

  const paverCv = document.createElement('canvas');
  paverCv.width = 128;
  paverCv.height = 128;
  const pctx = paverCv.getContext('2d')!;
  pctx.fillStyle = '#d5d8de';
  pctx.fillRect(0, 0, 128, 128);
  pctx.strokeStyle = 'rgba(115, 118, 128, 0.45)';
  pctx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 32) {
    pctx.beginPath();
    pctx.moveTo(i, 0);
    pctx.lineTo(i, 128);
    pctx.stroke();
    pctx.beginPath();
    pctx.moveTo(0, i);
    pctx.lineTo(128, i);
    pctx.stroke();
  }
  const paverTex = new THREE.CanvasTexture(paverCv);
  paverTex.wrapS = THREE.RepeatWrapping;
  paverTex.wrapT = THREE.RepeatWrapping;
  paverTex.repeat.set(2, 2);
  paverTex.colorSpace = THREE.SRGBColorSpace;
  paverTex.anisotropy = Math.min(4, maxAniso);

  const makeShopSignMat = (
    title: string,
    sub: string,
    bg: string,
    fg: string,
    border: string,
  ): THREE.MeshStandardMaterial => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 160;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px Nunito, system-ui, sans-serif';
    ctx.fillText(title, 256, sub ? 58 : 82);
    if (sub) {
      ctx.font = '700 26px Nunito, system-ui, sans-serif';
      ctx.fillStyle = border;
      ctx.fillText(sub, 256, 114);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAniso);
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.48,
      roughness: 0.42,
    });
  };

  const signMaterials: Record<VnBuildingKind, THREE.MeshStandardMaterial> = {
    nha_hang: makeShopSignMat('NHÀ HÀNG HƯƠNG QUÊ', 'CƠM NIÊU · HẢI SẢN TƯƠI', '#065f46', '#ffffff', '#fde047'),
    nha_nghi: makeShopSignMat('NHÀ NGHỈ BÌNH MINH', 'PHÒNG LẠNH · PHỤC VỤ 24/7', '#1e3a8a', '#ffffff', '#38bdf8'),
    nha_tro: makeShopSignMat('NHÀ TRỌ BÌNH DÂN', 'PHÒNG SẠCH · GIÁ SINH VIÊN', '#0f766e', '#ffffff', '#fef08a'),
    quan_an: makeShopSignMat('QUÁN ĂN GIA ĐÌNH', 'PHỞ BÒ · CƠM TẤM · BÚN THỊT NƯỚNG', '#b91c1c', '#ffffff', '#fde047'),
    tap_hoa: makeShopSignMat('TẠP HÓA CÔ BA', 'NƯỚC GIẢI KHÁT · BÁNH KẸO', '#ea580c', '#ffffff', '#fef9c3'),
    nha_dan: makeShopSignMat('KHU DÂN CƯ VĂN HÓA', 'AN TOÀN · XANH SẠCH ĐẸP', '#334155', '#f8fafc', '#93c5fd'),
    cho_nam_bo: makeShopSignMat('CHỢ NAM BỘ', 'NÔNG SẢN · TRÁI CÂY MIỀN TÂY', '#991b1b', '#fef08a', '#facc15'),
  };

  const grassMat = new THREE.MeshStandardMaterial({ map: lawnTex, color: 0x6b8f60, roughness: 0.94 });
  const orchardGrassMat = mat(0x3f6642, 0.95);
  const forestFloorMat = mat(0x28472e, 0.96);
  const parkGrassMat = mat(0x4f7d52, 0.92);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: paverTex, color: 0x9aa6b8, roughness: 0.88 });
  const roadAsphaltMat = mat(0x283140, 0.92);
  const branchAsphaltMat = mat(0x313c4d, 0.9);
  const medianSoilMat = mat(0x346b3b, 0.92);
  const curbYellowMat = mat(0xf4b400, 0.65);
  const barricadeRedMat = mat(0xdc2626, 0.6);
  const whitePaintMat = mat(0xe2e8f0, 0.7);
  const trunkMat = mat(0x523721, 0.95);
  const fenceWoodMat = mat(0x7c502a, 0.86);
  const bridgeWoodMat = mat(0x94643a, 0.82);
  const stoneTrimMat = mat(0x9aa6b8, 0.82);
  const darkTrimMat = mat(0x1e293b, 0.75);
  const plasticRedMat = mat(0xe11d48, 0.55);
  const plasticBlueMat = mat(0x2563eb, 0.55);
  const zincRoofMat = mat(0x0284c7, 0.45, 0.45);
  const pondWaterMat = mat(0x1d4ed8, 0.18, 0.45);
  const pondRimMat = mat(0x64748b, 0.86);
  const metalPoleMat = mat(0x334155, 0.42, 0.68);
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffcf70,
    emissiveIntensity: 2.6,
    roughness: 0.22,
  });
  const chunkLampHaloTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const ctx = cv.getContext('2d')!;
    const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255, 236, 175, 0.9)');
    gr.addColorStop(0.4, 'rgba(255, 192, 92, 0.38)');
    gr.addColorStop(1, 'rgba(255, 150, 42, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const chunkLampHaloMat = new THREE.SpriteMaterial({
    map: chunkLampHaloTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chunkLampPoolMat = new THREE.MeshBasicMaterial({
    map: chunkLampHaloTex,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chunkPoolGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.52,
    roughness: 0.28,
    metalness: 0.45,
  });
  const windowCoolMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.55,
  });
  const canopyMats = [
    mat(0x276b3b, 0.9),
    mat(0x358246, 0.9),
    mat(0x469b57, 0.88),
    mat(0x5bb264, 0.88),
  ];
  const forestLeafMats = [
    mat(0x1b4d2a, 0.93),
    mat(0x245e34, 0.92),
    mat(0x2f753e, 0.9),
  ];
  const blossomMats = [mat(0xfbbf24, 0.58), mat(0xf472b6, 0.58), mat(0xfb7185, 0.58)];
  const produceMats = [mat(0x16a34a, 0.7), mat(0xf97316, 0.7), mat(0xeab308, 0.7), mat(0xdc2626, 0.7)];
  const wallMats = [
    mat(0xfef3c7, 0.84),
    mat(0xe0f2fe, 0.84),
    mat(0xfce7f3, 0.84),
    mat(0xe2e8f0, 0.84),
    mat(0xdcfce7, 0.84),
    mat(0xffedd5, 0.84),
  ];
  const roofMats = [
    mat(0xb44a2e, 0.68),
    mat(0x334155, 0.68),
    mat(0x0f766e, 0.68),
    mat(0x1d4ed8, 0.68),
  ];
  const awningMats = [mat(0xe11d48, 0.65), mat(0x1d4ed8, 0.65), mat(0x0f766e, 0.65), mat(0xd97706, 0.65)];

  // 2. Shared organic BufferGeometries
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const signPlateGeo = new THREE.BoxGeometry(1, 1, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.55, 7);
  const branchGeo = new THREE.CylinderGeometry(0.045, 0.08, 0.72, 6);
  const makeOrganicLeafClusterGeo = (rx: number, ry: number, rz: number, seedVal: number): THREE.BufferGeometry => {
    const geo = new THREE.IcosahedronGeometry(0.62, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ripple =
        1 +
        0.22 * Math.sin(vx * 5.3 + vy * 4.1 + seedVal) +
        0.16 * Math.cos(vz * 6.1 - vx * 3.4 + seedVal * 1.7);
      pos.setXYZ(i, vx * rx * ripple, vy * ry * ripple, vz * rz * ripple);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const leafSprayGeoA = makeOrganicLeafClusterGeo(1.05, 0.72, 0.96, 1.1);
  const leafSprayGeoB = makeOrganicLeafClusterGeo(0.86, 0.62, 0.82, 2.7);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8);
  const flowerHeadGeo = new THREE.SphereGeometry(0.16, 6, 5);
  const pondDiskGeo = new THREE.CylinderGeometry(1, 1, 0.06, 18);
  const pondRimGeo = new THREE.RingGeometry(0.96, 1.12, 20);
  const hillGeo = new THREE.DodecahedronGeometry(1, 1);

  const tmpObj = new THREE.Object3D();

  interface StaticBatcher {
    addGeo: (
      baseGeo: THREE.BufferGeometry,
      material: THREE.Material,
      sx: number,
      sy: number,
      sz: number,
      x: number,
      y: number,
      z: number,
      ry?: number,
      rx?: number,
      rz?: number,
    ) => void;
    addBox: (
      w: number,
      ht: number,
      d: number,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
      ry?: number,
    ) => void;
    flushTo: (parent: THREE.Object3D, ownedGeos: THREE.BufferGeometry[]) => void;
  }

  const nonIndexedCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  const normalizedBaseCache: THREE.BufferGeometry[] = [];
  const getNormalizedGeo = (baseGeo: THREE.BufferGeometry): THREE.BufferGeometry => {
    let cached = nonIndexedCache.get(baseGeo);
    if (!cached) {
      cached = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo.clone();
      for (const attrName of Object.keys(cached.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          cached.deleteAttribute(attrName);
        }
      }
      if (!cached.attributes.normal) cached.computeVertexNormals();
      if (!cached.attributes.uv) {
        const count = cached.attributes.position.count;
        cached.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      nonIndexedCache.set(baseGeo, cached);
      normalizedBaseCache.push(cached);
    }
    return cached.clone();
  };

  const createBatcher = (): StaticBatcher => {
    const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const addGeo: StaticBatcher['addGeo'] = (
      baseGeo,
      material,
      sx,
      sy,
      sz,
      x,
      y,
      z,
      ry = 0,
      rx = 0,
      rz = 0,
    ) => {
      const cloned = getNormalizedGeo(baseGeo);
      tmpObj.position.set(x, y, z);
      tmpObj.rotation.set(rx, ry, rz);
      tmpObj.scale.set(sx, sy, sz);
      tmpObj.updateMatrix();
      cloned.applyMatrix4(tmpObj.matrix);
      let list = buckets.get(material);
      if (!list) {
        list = [];
        buckets.set(material, list);
      }
      list.push(cloned);
    };
    return {
      addGeo,
      addBox(w, ht, d, material, x, y, z, ry = 0) {
        addGeo(unitBoxGeo, material, w, ht, d, x, y, z, ry);
      },
      flushTo(parent, ownedGeos) {
        buckets.forEach((geos, material) => {
          if (!geos.length) return;
          const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
          if (merged && merged !== geos[0]) {
            for (let i = 0; i < geos.length; i++) geos[i].dispose();
          }
          if (merged) {
            const mesh = new THREE.Mesh(merged, material);
            mesh.receiveShadow = true;
            mesh.castShadow = false;
            parent.add(mesh);
            ownedGeos.push(merged);
          }
        });
      },
    };
  };

  const addStaticTree = (
    batch: StaticBatcher,
    x: number,
    z: number,
    scale: number,
    variant: number,
    denseForest = false,
  ): void => {
    const mats = denseForest ? forestLeafMats : canopyMats;
    const mi = variant % mats.length;
    batch.addGeo(trunkGeo, trunkMat, scale * 1.05, scale * (denseForest ? 1.35 : 1.0), scale * 1.05, x, 0.78 * scale * (denseForest ? 1.3 : 1.0), z);
    const crownY = denseForest ? 2.15 * scale : 1.68 * scale;
    batch.addGeo(
      leafSprayGeoA,
      mats[mi],
      scale * (denseForest ? 1.38 : 1.15),
      scale * (denseForest ? 1.1 : 0.78),
      scale * (denseForest ? 1.32 : 1.08),
      x,
      crownY,
      z,
      variant * 1.1,
    );
    batch.addGeo(
      leafSprayGeoB,
      mats[(mi + 1) % mats.length],
      scale * 0.92,
      scale * 0.76,
      scale * 0.92,
      x + 0.35 * scale,
      crownY + 0.48 * scale,
      z - 0.25 * scale,
      variant * 1.9,
    );
  };

  const addSwayTree = (
    parent: THREE.Object3D,
    x: number,
    z: number,
    scale: number,
    variant: number,
    circles?: CircleObstacle[],
    swayList?: ChunkTreeSway[],
  ): void => {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(x, 0, z);
    treeGroup.scale.setScalar(scale);
    treeGroup.rotation.y = (variant * 1.73) % (Math.PI * 2);
    parent.add(treeGroup);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(0, 0.76, 0);
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    const crownPivot = new THREE.Group();
    crownPivot.position.set(0, 1.28, 0);
    treeGroup.add(crownPivot);

    const b1 = new THREE.Mesh(branchGeo, trunkMat);
    b1.position.set(0.24, 0.2, 0.08);
    b1.rotation.z = -0.58;
    b1.rotation.x = 0.16;
    crownPivot.add(b1);

    const b2 = new THREE.Mesh(branchGeo, trunkMat);
    b2.position.set(-0.22, 0.18, -0.1);
    b2.rotation.z = 0.56;
    b2.rotation.x = -0.18;
    crownPivot.add(b2);

    const baseMatIdx = variant % canopyMats.length;
    const tiers: Array<[number, number, number, number, number, number]> =
      variant % 3 === 0
        ? [
            [0, 0.34, 0, 1.12, 0.56, 0],
            [0.24, 0.52, 0.18, 0.85, 0.5, 1],
            [-0.22, 0.56, -0.16, 0.82, 0.48, 2],
            [0.06, 0.94, 0.04, 0.76, 0.52, 1],
          ]
        : [
            [0, 0.58, 0, 1.05, 0.78, 0],
            [0.52, 0.44, 0.24, 0.82, 0.66, 1],
            [-0.48, 0.42, -0.22, 0.78, 0.64, 2],
            [0.18, 0.92, -0.18, 0.74, 0.68, 3],
          ];
    tiers.forEach(([lx, ly, lz, sx, sy, miOff], idx) => {
      const tuft = new THREE.Mesh(
        idx % 2 === 0 ? leafSprayGeoA : leafSprayGeoB,
        canopyMats[(baseMatIdx + miOff) % canopyMats.length],
      );
      tuft.position.set(lx, ly, lz);
      tuft.scale.set(sx, sy, sx * 0.92);
      tuft.rotation.set((idx % 2) * 0.16, idx * 1.15, ((idx + 1) % 2) * 0.14);
      tuft.receiveShadow = true;
      crownPivot.add(tuft);
    });

    if (swayList) {
      swayList.push({
        pivot: crownPivot,
        phase: (x * 0.37 + z * 0.53 + variant * 1.1) % (Math.PI * 2),
        amp: 0.048 + (variant % 3) * 0.012,
      });
    }
    if (circles) {
      circles.push({ x, z, r: 0.38 * scale });
    }
  };

  const addStreetLamp = (
    parent: THREE.Object3D,
    batch: StaticBatcher,
    x: number,
    z: number,
    armDirX: number,
    armDirZ: number,
    lamps: LightAnchor[],
    chunkKeyStr: string,
  ): void => {
    batch.addGeo(poleGeo, metalPoleMat, 1, 1, 1, x, 1.92, z);
    batch.addBox(
      Math.abs(armDirX) > 0 ? 0.72 : 0.12,
      0.1,
      Math.abs(armDirZ) > 0 ? 0.72 : 0.12,
      metalPoleMat,
      x + armDirX * 0.3,
      3.68,
      z + armDirZ * 0.3,
    );
    batch.addBox(0.36, 0.12, 0.26, lampGlowMat, x + armDirX * 0.56, 3.58, z + armDirZ * 0.56);

    const halo = new THREE.Sprite(chunkLampHaloMat);
    halo.scale.set(2.1, 2.1, 1);
    halo.position.set(x + armDirX * 0.56, 3.44, z + armDirZ * 0.56);
    parent.add(halo);

    const pool = new THREE.Mesh(chunkPoolGeo, chunkLampPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + armDirX * 1.1, 0.08, z + armDirZ * 1.1);
    pool.renderOrder = 2;
    parent.add(pool);

    lamps.push({
      id: `${chunkKeyStr}_${Math.round(x)}_${Math.round(z)}`,
      x: x + armDirX * 0.65,
      y: 3.55,
      z: z + armDirZ * 0.65,
      color: 0xffd280,
      intensity: 26,
      distance: 21,
    });
  };

  const addFlowerCluster = (batch: StaticBatcher, x: number, z: number, colorIdx: number): void => {
    batch.addBox(0.56, 0.14, 0.56, canopyMats[1], x, 0.08, z);
    const bMat = blossomMats[colorIdx % blossomMats.length];
    const offsets: Array<[number, number, number]> = [
      [-0.14, 0.18, -0.1],
      [0.15, 0.2, 0.08],
      [-0.02, 0.19, 0.15],
    ];
    for (const [ox, oy, oz] of offsets) {
      batch.addGeo(flowerHeadGeo, bMat, 0.55, 0.55, 0.55, x + ox, oy, z + oz);
    }
  };

  const addPlasticStoolSet = (batch: StaticBatcher, tx: number, tz: number): void => {
    // Low Vietnamese sidewalk plastic table + 2 stools
    batch.addBox(0.62, 0.42, 0.48, plasticBlueMat, tx, 0.21, tz);
    batch.addBox(0.28, 0.28, 0.28, plasticRedMat, tx - 0.52, 0.14, tz);
    batch.addBox(0.28, 0.28, 0.28, plasticRedMat, tx + 0.52, 0.14, tz);
  };

  const addVietnameseBuilding = (
    batch: StaticBatcher,
    cx: number,
    cz: number,
    bw: number,
    bd: number,
    kind: VnBuildingKind,
    seed: number,
    facingSign: 1 | -1,
    obstacles: ObstacleBox[],
  ): void => {
    const wallMat = wallMats[seed % wallMats.length];
    const roofMat = roofMats[(seed >> 2) % roofMats.length];
    const awnMat = awningMats[(seed >> 4) % awningMats.length];
    const frontZ = cz + facingSign * (bd / 2);

    if (kind === 'cho_nam_bo') {
      // Grand Southern Vietnamese Covered Market Hall (Chợ Nam Bộ)
      const mh = 3.75;
      batch.addBox(bw + 0.6, 0.2, bd + 0.6, stoneTrimMat, cx, 0.1, cz);
      // Corner & side columns
      for (const sx of [-bw / 2 + 0.25, 0, bw / 2 - 0.25]) {
        batch.addBox(0.32, mh, 0.32, creamWallMatFallback(wallMat), cx + sx, mh / 2 + 0.15, cz - bd / 2 + 0.25);
        batch.addBox(0.32, mh, 0.32, creamWallMatFallback(wallMat), cx + sx, mh / 2 + 0.15, cz + bd / 2 - 0.25);
      }
      // Pitched corrugated market roof + ridge vent
      batch.addBox(bw + 0.9, 0.32, bd + 0.9, roofMats[0], cx, mh + 0.32, cz);
      batch.addBox(bw * 0.72, 0.55, bd * 0.68, roofMats[2], cx, mh + 0.74, cz);
      // Unobstructed festive signboard well above stall awning
      batch.addBox(bw * 0.86, 0.92, 0.08, darkTrimMat, cx, mh - 0.32, frontZ + facingSign * 0.14);
      batch.addGeo(signPlateGeo, signMaterials.cho_nam_bo, bw * 0.82, 0.82, 0.06, cx, mh - 0.32, frontZ + facingSign * 0.21);
      // Market stalls & overflowing produce crates inside & fronting aisle
      for (let si = -1; si <= 1; si += 2) {
        const sx = cx + si * (bw * 0.24);
        batch.addBox(bw * 0.38, 0.72, bd * 0.55, bridgeWoodMat, sx, 0.52, cz);
        batch.addBox(bw * 0.34, 0.26, bd * 0.22, produceMats[(seed + Math.abs(si)) % produceMats.length], sx, 1.0, cz + facingSign * 0.35);
        batch.addBox(bw * 0.34, 0.26, bd * 0.22, produceMats[(seed + Math.abs(si) + 2) % produceMats.length], sx, 1.0, cz - facingSign * 0.35);
      }
      // Lower front colorful stall awning (stays cleanly below signboard)
      batch.addBox(bw * 0.9, 0.12, 0.95, plasticRedMat, cx, 1.98, frontZ + facingSign * 0.48);
      obstacles.push({
        x1: cx - bw / 2 - 0.2,
        x2: cx + bw / 2 + 0.2,
        z1: cz - bd / 2 - 0.2,
        z2: cz + bd / 2 + 0.2,
      });
      return;
    }

    if (kind === 'nha_tro') {
      // Single-story Southern Vietnamese row of rental rooms (Dãy Nhà Trọ) with corrugated blue tin roof
      const bh = 3.1;
      batch.addBox(bw + 0.4, 0.18, bd + 0.4, stoneTrimMat, cx, 0.09, cz);
      batch.addBox(bw, bh, bd, wallMat, cx, bh / 2 + 0.16, cz);
      batch.addBox(bw + 0.55, 0.18, bd + 0.7, zincRoofMat, cx, bh + 0.28, cz + facingSign * 0.16);
      // 3 room doors + small louver windows
      for (let r = -1; r <= 1; r++) {
        const dx = cx + r * (bw * 0.28);
        batch.addBox(0.74, 1.72, 0.08, canopyMats[0], dx, 1.02, frontZ + facingSign * 0.04);
        batch.addBox(0.42, 0.38, 0.08, windowGlassMat, dx + 0.52, 1.48, frontZ + facingSign * 0.04);
      }
      batch.addBox(bw * 0.62, 0.64, 0.08, darkTrimMat, cx, bh - 0.44, frontZ + facingSign * 0.12);
      batch.addGeo(signPlateGeo, signMaterials.nha_tro, bw * 0.58, 0.56, 0.06, cx, bh - 0.44, frontZ + facingSign * 0.18);
      obstacles.push({
        x1: cx - bw / 2 - 0.2,
        x2: cx + bw / 2 + 0.2,
        z1: cz - bd / 2 - 0.2,
        z2: cz + bd / 2 + 0.2,
      });
      return;
    }

    // Multi-story Vietnamese shopfront / house / eatery / hotel / tạp hóa
    const bh = kind === 'nha_nghi' ? 7.2 : kind === 'nha_hang' ? 5.8 : kind === 'nha_dan' ? 5.3 + (seed % 2) * 1.4 : 4.3;
    batch.addBox(bw + 0.26, 0.24, bd + 0.26, stoneTrimMat, cx, 0.12, cz);
    batch.addBox(bw, bh, bd, wallMat, cx, bh / 2 + 0.14, cz);
    // Tiled/stepped Vietnamese pitched roof & water tank on tall homes/hotels
    batch.addBox(bw + 0.46, 0.26, bd + 0.46, roofMat, cx, bh + 0.27, cz);
    batch.addBox(bw * 0.72, 0.42, bd * 0.68, roofMat, cx, bh + 0.58, cz);
    if (kind === 'nha_nghi' || kind === 'nha_dan') {
      batch.addBox(0.75, 0.72, 0.75, stoneTrimMat, cx + bw * 0.2, bh + 0.94, cz - bd * 0.12);
    }

    // Windows & balconies on upper floors (clear above ground signboard at y=2.55)
    const floors = Math.max(1, Math.floor(bh / 2.25));
    for (let f = 0; f < floors; f++) {
      const fy = f === 0 ? 1.15 : 1.25 + f * 2.35;
      batch.addBox(bw + 0.05, 0.58, bd + 0.05, (seed + f) % 3 === 0 ? windowCoolMat : windowGlassMat, cx, fy, cz);
      if (f >= 1) {
        // Balcony slab + dark iron railing facing road (at y >= 3.12 so never hides sign below)
        batch.addBox(bw * 0.84, 0.12, 0.52, stoneTrimMat, cx, fy - 0.48, frontZ + facingSign * 0.24);
        batch.addBox(bw * 0.84, 0.4, 0.06, darkTrimMat, cx, fy - 0.22, frontZ + facingSign * 0.46);
        // AC condenser box on side of upper facade
        batch.addBox(0.46, 0.32, 0.24, stoneTrimMat, cx + bw * 0.34, fy + 0.14, frontZ + facingSign * 0.12);
      }
    }

    // Shopfront signboard cleanly positioned ABOVE lower awning and BELOW 2nd-floor balcony
    const signY = 2.52;
    batch.addBox(bw * 0.88, 0.7, 0.08, darkTrimMat, cx, signY, frontZ + facingSign * 0.10);
    batch.addGeo(signPlateGeo, signMaterials[kind], bw * 0.84, 0.62, 0.06, cx, signY, frontZ + facingSign * 0.17);
    batch.addBox(bw * 0.88, 0.12, 0.76, awnMat, cx, 1.82, frontZ + facingSign * 0.38);

    // Street-level authentic Vietnamese life details
    if (kind === 'quan_an' || kind === 'nha_hang') {
      // Glowing glass food display + sidewalk plastic stools & tables
      batch.addBox(1.15, 0.95, 0.48, windowGlassMat, cx - bw * 0.22, 0.62, frontZ + facingSign * 0.3);
      addPlasticStoolSet(batch, cx + bw * 0.18, frontZ + facingSign * 0.75);
    } else if (kind === 'tap_hoa') {
      // Packed convenience store shelves + soda cooler + colorful goods crates
      batch.addBox(bw * 0.55, 1.25, 0.42, bridgeWoodMat, cx - bw * 0.15, 0.76, frontZ + facingSign * 0.24);
      batch.addBox(bw * 0.5, 0.24, 0.44, produceMats[1], cx - bw * 0.15, 1.02, frontZ + facingSign * 0.28);
      batch.addBox(0.62, 0.85, 0.48, plasticRedMat, cx + bw * 0.25, 0.56, frontZ + facingSign * 0.3);
    } else if (kind === 'nha_nghi') {
      // Vertical neon-accent pillar at side
      batch.addBox(0.24, bh * 0.72, 0.2, windowCoolMat, cx - bw * 0.44, bh * 0.48, frontZ + facingSign * 0.12);
    } else {
      // Front steel gate & porch potted plants
      batch.addBox(1.3, 1.5, 0.08, darkTrimMat, cx, 0.9, frontZ + facingSign * 0.05);
      batch.addBox(0.38, 0.45, 0.38, canopyMats[1], cx - bw * 0.35, 0.38, frontZ + facingSign * 0.34);
    }

    obstacles.push({
      x1: cx - bw / 2 - 0.2,
      x2: cx + bw / 2 + 0.2,
      z1: cz - bd / 2 - 0.2,
      z2: cz + bd / 2 + 0.2,
    });
  };

  function creamWallMatFallback(m: THREE.Material): THREE.Material {
    return m || wallMats[0];
  }

  const addBench = (batch: StaticBatcher, x: number, z: number, rotAlongZ: boolean): void => {
    if (rotAlongZ) {
      batch.addBox(0.54, 0.12, 1.75, bridgeWoodMat, x, 0.52, z);
      batch.addBox(0.12, 0.38, 1.75, bridgeWoodMat, x - 0.2, 0.78, z);
      batch.addBox(0.42, 0.4, 0.14, metalPoleMat, x, 0.26, z - 0.7);
      batch.addBox(0.42, 0.4, 0.14, metalPoleMat, x, 0.26, z + 0.7);
    } else {
      batch.addBox(1.75, 0.12, 0.54, bridgeWoodMat, x, 0.52, z);
      batch.addBox(1.75, 0.38, 0.12, bridgeWoodMat, x, 0.78, z - 0.2);
      batch.addBox(0.14, 0.4, 0.42, metalPoleMat, x - 0.7, 0.26, z);
      batch.addBox(0.14, 0.4, 0.42, metalPoleMat, x + 0.7, 0.26, z);
    }
  };

  const buildChunk = (cx: number, cz: number): BuiltChunk => {
    const key = chunkKey(cx, cz);
    const rect = chunkWorldRect(cx, cz);
    const biome = classifyMap2ChunkBiome(cx, cz);
    const seed = hashChunkSeed(cx, cz);
    const group = new THREE.Group();
    const obstacles: ObstacleBox[] = [];
    const circles: CircleObstacle[] = [];
    const lamps: LightAnchor[] = [];
    const swayTrees: ChunkTreeSway[] = [];
    const ownedGeos: THREE.BufferGeometry[] = [];
    const batch = createBatcher();

    const outerPieces = subtractRect(rect, MAP2_CORE_RECT);
    const isOuterForestRing =
      Math.abs(cx) >= 9 || cx === -10 || cz === -10 || cz === 9;

    const groundMat = isOuterForestRing
      ? forestFloorMat
      : biome === 'park_lake'
        ? parkGrassMat
        : biome === 'orchard_grove' || biome === 'scenic_edge'
          ? orchardGrassMat
          : grassMat;

    for (const p of outerPieces) {
      const w = p.x2 - p.x1;
      const d = p.z2 - p.z1;
      const px = (p.x1 + p.x2) / 2;
      const pz = (p.z1 + p.z2) / 2;
      batch.addBox(w, 0.14, d, groundMat, px, -0.05, pz);
    }

    const roads = chunkRoadBands(rect);

    roads.ewAsphalt.forEach((r) => {
      const w = r.x2 - r.x1;
      const d = r.z2 - r.z1;
      const rx = (r.x1 + r.x2) / 2;
      const rz = (r.z1 + r.z2) / 2;
      batch.addBox(w, 0.15, d, roadAsphaltMat, rx, -0.04, rz);
      for (let lx = Math.ceil(r.x1 / 5) * 5; lx < r.x2 - 1; lx += 5) {
        const segW = Math.min(2.3, r.x2 - lx - 0.3);
        if (segW < 0.8) continue;
        if (r.z1 <= -0.08 && r.z2 >= -0.08) {
          batch.addBox(segW, 0.015, 0.18, whitePaintMat, lx + segW / 2, 0.04, -0.08);
        }
        if (r.z1 <= 11.6 && r.z2 >= 11.6) {
          batch.addBox(segW, 0.015, 0.18, whitePaintMat, lx + segW / 2, 0.04, 11.6);
        }
      }
    });

    roads.ewMedian.forEach((m) => {
      const w = m.x2 - m.x1;
      const d = m.z2 - m.z1;
      const mx = (m.x1 + m.x2) / 2;
      const mz = (m.z1 + m.z2) / 2;
      let blockedByCrosswalk = false;
      for (const cw of MAP2_OUTER_CROSSWALKS) {
        if (cw.z1 === MAP2_EW_ROAD.z1 && cw.x1 < m.x2 && cw.x2 > m.x1) {
          blockedByCrosswalk = true;
          const leftW = cw.x1 - m.x1;
          if (leftW > 0.6) {
            batch.addBox(leftW, 0.24, d, medianSoilMat, m.x1 + leftW / 2, 0.08, mz);
            obstacles.push({ x1: m.x1, x2: cw.x1, z1: m.z1, z2: m.z2 });
          }
          const rightW = m.x2 - cw.x2;
          if (rightW > 0.6) {
            batch.addBox(rightW, 0.24, d, medianSoilMat, cw.x2 + rightW / 2, 0.08, mz);
            obstacles.push({ x1: cw.x2, x2: m.x2, z1: m.z1, z2: m.z2 });
          }
          const padW = Math.min(cw.x2, m.x2) - Math.max(cw.x1, m.x1);
          if (padW > 0.4) {
            batch.addBox(
              padW,
              0.16,
              d,
              sidewalkMat,
              (Math.max(cw.x1, m.x1) + Math.min(cw.x2, m.x2)) / 2,
              0.06,
              mz,
            );
          }
          break;
        }
      }
      if (!blockedByCrosswalk) {
        batch.addBox(w, 0.24, d, medianSoilMat, mx, 0.08, mz);
        obstacles.push({ x1: m.x1, x2: m.x2, z1: m.z1, z2: m.z2 });
        if (w >= 4.5 && !isOuterForestRing) {
          addSwayTree(group, mx, mz, 0.9, seed + 2, undefined, swayTrees);
        }
      }
    });

    roads.nsAsphalt.forEach((r) => {
      const w = r.x2 - r.x1;
      const d = r.z2 - r.z1;
      const rx = (r.x1 + r.x2) / 2;
      const rz = (r.z1 + r.z2) / 2;
      batch.addBox(w, 0.15, d, roadAsphaltMat, rx, -0.04, rz);
      for (let lz = Math.ceil(r.z1 / 4.5) * 4.5; lz < r.z2 - 1; lz += 4.5) {
        const segD = Math.min(2.2, r.z2 - lz - 0.3);
        if (segD < 0.8) continue;
        batch.addBox(0.18, 0.015, segD, curbYellowMat, rx, 0.04, lz + segD / 2);
      }
    });

    roads.southAsphalt.forEach((r) => {
      const w = r.x2 - r.x1;
      const d = r.z2 - r.z1;
      const rx = (r.x1 + r.x2) / 2;
      const rz = (r.z1 + r.z2) / 2;
      batch.addBox(w, 0.15, d, roadAsphaltMat, rx, -0.04, rz);
      for (let lz = Math.ceil(r.z1 / 4.5) * 4.5; lz < r.z2 - 1; lz += 4.5) {
        const segD = Math.min(2.2, r.z2 - lz - 0.3);
        if (segD < 0.8) continue;
        batch.addBox(0.16, 0.015, segD, curbYellowMat, rx, 0.04, lz + segD / 2);
      }
    });

    roads.outerSidewalkStrips.forEach((sw) => {
      const w = sw.x2 - sw.x1;
      const d = sw.z2 - sw.z1;
      const sx = (sw.x1 + sw.x2) / 2;
      const sz = (sw.z1 + sw.z2) / 2;
      batch.addBox(w, 0.28, d, sidewalkMat, sx, 0.02, sz);
    });

    roads.branchSidewalks.forEach((sw) => {
      const w = sw.x2 - sw.x1;
      const d = sw.z2 - sw.z1;
      const sx = (sw.x1 + sw.x2) / 2;
      const sz = (sw.z1 + sw.z2) / 2;
      batch.addBox(w, 0.24, d, sidewalkMat, sx, 0.01, sz);
    });

    roads.branchAsphalt.forEach((br) => {
      const w = br.x2 - br.x1;
      const d = br.z2 - br.z1;
      const bx = (br.x1 + br.x2) / 2;
      const bz = (br.z1 + br.z2) / 2;
      batch.addBox(w, 0.14, d, branchAsphaltMat, bx, -0.042, bz);
      if (br.orient === 'ew') {
        for (let lx = Math.ceil(br.x1 / 5.5) * 5.5; lx < br.x2 - 1; lx += 5.5) {
          const segW = Math.min(2.4, br.x2 - lx - 0.3);
          if (segW < 0.8) continue;
          batch.addBox(segW, 0.015, 0.16, curbYellowMat, lx + segW / 2, 0.036, bz);
        }
      } else {
        for (let lz = Math.ceil(br.z1 / 5.5) * 5.5; lz < br.z2 - 1; lz += 5.5) {
          const segD = Math.min(2.4, br.z2 - lz - 0.3);
          if (segD < 0.8) continue;
          batch.addBox(0.16, 0.015, segD, curbYellowMat, bx, 0.036, lz + segD / 2);
        }
      }
    });

    for (const cw of MAP2_OUTER_CROSSWALKS) {
      const hit = intersectRect(rect, cw);
      if (!hit) continue;
      const isEwWalk = cw.z1 === MAP2_EW_ROAD.z1;
      if (isEwWalk) {
        for (let zz = hit.z1 + 0.6; zz <= hit.z2 - 0.6; zz += 1.25) {
          if (zz > MAP2_MEDIAN.z1 - 0.3 && zz < MAP2_MEDIAN.z2 + 0.3) continue;
          batch.addBox(hit.x2 - hit.x1 - 0.5, 0.02, 0.62, whitePaintMat, (hit.x1 + hit.x2) / 2, 0.042, zz);
        }
      } else {
        for (let xx = hit.x1 + 0.6; xx <= hit.x2 - 0.6; xx += 1.15) {
          batch.addBox(0.56, 0.02, hit.z2 - hit.z1 - 0.4, whitePaintMat, xx, 0.042, (hit.z1 + hit.z2) / 2);
        }
      }
    }

    // Road end warning barricades right at the forest perimeter (±144.2m) instead of old ±111.2m fences
    if (cx === -10 || cx === 9) {
      const stopX = cx === -10 ? -144.2 : 144.2;
      if (rect.z1 < MAP2_EW_ROAD.z2 && rect.z2 > MAP2_EW_ROAD.z1) {
        const midZ = (MAP2_EW_ROAD.z1 + MAP2_EW_ROAD.z2) / 2;
        const barLen = MAP2_EW_ROAD.z2 - MAP2_EW_ROAD.z1;
        batch.addBox(0.7, 0.9, barLen, barricadeRedMat, stopX, 0.45, midZ);
        batch.addBox(0.74, 0.28, barLen - 0.4, curbYellowMat, stopX, 0.66, midZ);
      }
    }
    if (cz === -10 && roads.nsAsphalt.length > 0) {
      const midX = (MAP2_NS_ROAD.x1 + MAP2_NS_ROAD.x2) / 2;
      const barW = MAP2_NS_ROAD.x2 - MAP2_NS_ROAD.x1;
      batch.addBox(barW, 0.9, 0.7, barricadeRedMat, midX, 0.45, -144.2);
      batch.addBox(barW - 0.4, 0.28, 0.74, curbYellowMat, midX, 0.66, -144.2);
    }
    if (cz === 9 && roads.southAsphalt.length > 0) {
      const midX = (MAP2_SOUTH_STUB.x1 + MAP2_SOUTH_STUB.x2) / 2;
      const barW = MAP2_SOUTH_STUB.x2 - MAP2_SOUTH_STUB.x1;
      batch.addBox(barW, 0.9, 0.7, barricadeRedMat, midX, 0.45, 144.2);
      batch.addBox(barW - 0.4, 0.28, 0.74, curbYellowMat, midX, 0.66, 144.2);
    }

    // Vietnamese shop archetypes cycle (deterministic per chunk, with Chợ Nam Bộ landmarks)
    const vnShopPool: VnBuildingKind[] = [
      'quan_an',
      'tap_hoa',
      'nha_hang',
      'nha_nghi',
      'nha_tro',
      'nha_dan',
    ];
    const pickKind = (salt: number, allowMarket = false): VnBuildingKind => {
      if (allowMarket && ((cx === -4 && cz === 2) || (cx === 3 && cz === 3) || (cx === -5 && cz === -3) || seed % 7 === 0)) {
        return 'cho_nam_bo';
      }
      return vnShopPool[(seed + salt) % vnShopPool.length];
    };

    // 1) Build Outer Buildings, Neighborhoods, Markets & Dense Forest Edge BEFORE placing lamps!
    for (const piece of outerPieces) {
      const pw = piece.x2 - piece.x1;
      const pd = piece.z2 - piece.z1;
      if (pw < 6.0 || pd < 6.0) continue;

      const px = (piece.x1 + piece.x2) / 2;
      const pz = (piece.z1 + piece.z2) / 2;

      const hitsLandmarkPlaza = Boolean(intersectRect(piece, MAP2_LANDMARK81_PLAZA));
      const hitsBranchRoad =
        roads.branchAsphalt.length > 0 ||
        MAP2_BRANCH_ROADS.some(
          (br) =>
            intersectRect(piece, {
              x1: br.x1 - 2.6,
              x2: br.x2 + 2.6,
              z1: br.z1 - 2.6,
              z2: br.z2 + 2.6,
            }) !== null,
        );

      // Dense Multi-Layered Forest Perimeter (`mặt rừng` wrapping ±144..160m)
      if (isOuterForestRing) {
        const treeSpots: Array<[number, number, number]> = [
          [-5.4, -5.0, 1.35],
          [0.2, -5.4, 1.5],
          [5.2, -4.6, 1.25],
          [-4.8, 0.4, 1.45],
          [0.8, 0.2, 1.6],
          [5.4, 0.6, 1.3],
          [-5.2, 5.2, 1.3],
          [0.4, 5.0, 1.45],
          [5.0, 5.4, 1.25],
        ];
        treeSpots.forEach(([ox, oz, sc], idx) => {
          const tx = px + ox + (seededFloat(seed, 5 + idx) - 0.5) * 1.4;
          const tz = pz + oz + (seededFloat(seed, 25 + idx) - 0.5) * 1.4;
          if (tx < piece.x1 + 1.0 || tx > piece.x2 - 1.0 || tz < piece.z1 + 1.0 || tz > piece.z2 - 1.0) return;
          // Leave road strip clear up to ±144.2m stop barricade, dense forest beyond ±145.5m
          const inRoadClearance =
            isOnMap2RoadOrCrosswalk(tx, tz, 3.2) && Math.abs(tx) < 145.5 && Math.abs(tz) < 145.5;
          if (inRoadClearance) return;
          addStaticTree(batch, tx, tz, sc, seed + idx, true);
          if (idx % 2 === 0) {
            batch.addBox(1.15, 0.52, 1.15, forestLeafMats[idx % forestLeafMats.length], tx + 0.9, 0.26, tz - 0.8);
          }
          circles.push({ x: tx, z: tz, r: 0.45 * sc });
        });
        if (!roads.ewAsphalt.length && !roads.nsAsphalt.length && !roads.southAsphalt.length) {
          batch.addGeo(hillGeo, forestFloorMat, 4.2, 1.8, 4.0, px, 0.42, pz);
          // Invisible border barrier along the forest face
          obstacles.push({ x1: piece.x1 + 0.5, x2: piece.x2 - 0.5, z1: piece.z1 + 0.5, z2: piece.z2 - 0.5 });
        }
        continue;
      }

      if (hitsLandmarkPlaza) continue;

      if (biome === 'scenic_edge') {
        batch.addGeo(hillGeo, orchardGrassMat, 3.6, 1.6, 3.4, px, 0.42, pz);
        if (!roads.ewAsphalt.length && !roads.nsAsphalt.length && !roads.southAsphalt.length) {
          addStaticTree(batch, px - 4.4, pz - 3.8, 1.2, seed + 1, true);
          addStaticTree(batch, px + 4.2, pz + 3.6, 1.3, seed + 3, true);
          addStaticTree(batch, px + 4.0, pz - 4.0, 1.15, seed + 5, true);
          addStaticTree(batch, px - 4.2, pz + 4.0, 1.1, seed + 7, true);
          addFlowerCluster(batch, px + 1.4, pz - 4.4, seed + 4);
          if (pw >= 12 && pd >= 12 && seed % 2 === 0) {
            addVietnameseBuilding(batch, px, pz + 1.8, 6.4, 4.8, pickKind(6, false), seed + 9, cz < 0 ? 1 : -1, obstacles);
          }
        }
        continue;
      }

      // Avenue strips get authentic Vietnamese streetfront shops on BOTH sides (skipping branch road overlaps)
      if (biome === 'avenue_ew' && !hitsBranchRoad) {
        const northStrip = intersectRect(piece, {
          x1: piece.x1,
          x2: piece.x2,
          z1: piece.z1,
          z2: MAP2_EW_ROAD.z1 - 4.2,
        });
        if (northStrip && northStrip.z2 - northStrip.z1 >= 4.2 && northStrip.x2 - northStrip.x1 >= 8.0) {
          const hx = (northStrip.x1 + northStrip.x2) / 2;
          const hz = (northStrip.z1 + northStrip.z2) / 2;
          const bd = Math.min(5.2, northStrip.z2 - northStrip.z1 - 1.0);
          addVietnameseBuilding(batch, hx - 3.2, hz, 6.0, bd, pickKind(1, false), seed + 1, 1, obstacles);
          addVietnameseBuilding(batch, hx + 3.4, hz, 5.8, bd, pickKind(4, false), seed + 4, 1, obstacles);
          addStaticTree(batch, northStrip.x1 + 1.1, northStrip.z2 - 0.5, 0.85, seed + 2);
        }
        const southStrip = intersectRect(piece, {
          x1: piece.x1,
          x2: piece.x2,
          z1: MAP2_EW_ROAD.z2 + 4.2,
          z2: piece.z2,
        });
        if (southStrip && southStrip.z2 - southStrip.z1 >= 4.2 && southStrip.x2 - southStrip.x1 >= 8.0) {
          const hx = (southStrip.x1 + southStrip.x2) / 2;
          const hz = (southStrip.z1 + southStrip.z2) / 2;
          const bd = Math.min(5.2, southStrip.z2 - southStrip.z1 - 1.0);
          addVietnameseBuilding(batch, hx - 3.2, hz, 6.0, bd, pickKind(3, false), seed + 5, -1, obstacles);
          addVietnameseBuilding(batch, hx + 3.4, hz, 5.8, bd, pickKind(5, false), seed + 7, -1, obstacles);
          addStaticTree(batch, southStrip.x2 - 1.1, southStrip.z1 + 0.5, 0.85, seed + 6);
        }
        continue;
      }

      if ((biome === 'avenue_ns' || biome === 'south_stub') && !hitsBranchRoad) {
        const roadLeft = biome === 'avenue_ns' ? MAP2_NS_ROAD.x1 : MAP2_SOUTH_STUB.x1;
        const roadRight = biome === 'avenue_ns' ? MAP2_NS_ROAD.x2 : MAP2_SOUTH_STUB.x2;
        const roadFacing: 1 | -1 = biome === 'avenue_ns' ? 1 : -1;
        if (piece.x1 < roadLeft - 6.8) {
          const wx = (piece.x1 + (roadLeft - 3.6)) / 2;
          const availW = roadLeft - 3.8 - piece.x1;
          if (availW >= 4.6) {
            addVietnameseBuilding(batch, wx, pz, Math.min(6.4, availW - 0.8), 6.2, pickKind(2), seed + 2, roadFacing, obstacles);
          } else {
            addStaticTree(batch, wx, pz - 3.8, 1.0, seed + 1);
          }
          addBench(batch, roadLeft - 2.3, pz, true);
        }
        if (piece.x2 > roadRight + 6.8) {
          const ex = (roadRight + 3.6 + piece.x2) / 2;
          const availW = piece.x2 - (roadRight + 3.8);
          if (availW >= 4.6) {
            addVietnameseBuilding(batch, ex, pz, Math.min(6.4, availW - 0.8), 6.2, pickKind(4), seed + 4, roadFacing, obstacles);
          } else {
            addStaticTree(batch, ex, pz + 3.8, 1.0, seed + 2);
          }
          addBench(batch, roadRight + 2.3, pz, true);
        }
        continue;
      }

      if (hitsBranchRoad) continue;

      // Off-Road Neighborhood Biomes (now rich & dense even far from center!)
      if (biome === 'town_blocks') {
        const kind = pickKind(0, true);
        if (kind === 'cho_nam_bo') {
          addVietnameseBuilding(batch, px, pz, Math.min(11.6, pw - 2.6), Math.min(8.6, pd - 3.4), 'cho_nam_bo', seed, cz < 0 ? 1 : -1, obstacles);
          addStaticTree(batch, piece.x1 + 1.8, piece.z1 + 1.8, 0.95, seed + 7);
          addFlowerCluster(batch, piece.x2 - 2.0, piece.z2 - 1.8, seed + 9);
        } else {
          // Two neighboring Vietnamese rowhouses/shops per town block so outer neighborhoods feel lively & complete!
          const bw1 = 5.4 + seededFloat(seed, 3) * 1.1;
          const bd1 = 5.4 + seededFloat(seed, 4) * 1.2;
          const facing: 1 | -1 = cz < 0 ? 1 : -1;
          addVietnameseBuilding(batch, px - 3.3, pz, bw1, bd1, kind, seed, facing, obstacles);
          addVietnameseBuilding(batch, px + 3.3, pz, bw1, bd1, pickKind(2, false), seed + 3, facing, obstacles);
          addPlasticStoolSet(batch, px, pz + facing * (bd1 / 2 + 1.1));
          addStaticTree(batch, piece.x1 + 1.6, piece.z2 - 1.6, 0.9, seed + 7);
          addFlowerCluster(batch, piece.x2 - 1.8, piece.z1 + 1.8, seed + 9);
        }
      } else if (biome === 'park_lake') {
        const radius = Math.min(pw, pd) * 0.27;
        const pond = new THREE.Mesh(pondDiskGeo, pondWaterMat);
        pond.scale.set(radius, 1, radius * 0.82);
        pond.position.set(px, 0.03, pz);
        pond.receiveShadow = true;
        group.add(pond);

        const rim = new THREE.Mesh(pondRimGeo, pondRimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.scale.set(radius, radius * 0.82, 1);
        rim.position.set(px, 0.065, pz);
        group.add(rim);

        batch.addBox(radius * 2.15, 0.14, 1.5, bridgeWoodMat, px, 0.14, pz);
        batch.addBox(radius * 2.15, 0.1, 0.1, fenceWoodMat, px, 0.52, pz - 0.72);
        batch.addBox(radius * 2.15, 0.1, 0.1, fenceWoodMat, px, 0.52, pz + 0.72);

        addBench(batch, px - radius - 1.5, pz, true);
        addSwayTree(group, piece.x1 + 2.4, piece.z1 + 2.4, 1.1, seed + 1, circles, swayTrees);
        addSwayTree(group, piece.x2 - 2.4, piece.z2 - 2.4, 1.05, seed + 2, circles, swayTrees);
        addFlowerCluster(batch, piece.x2 - 2.5, piece.z1 + 2.5, seed + 4);
        addFlowerCluster(batch, piece.x1 + 2.6, piece.z2 - 2.4, seed + 7);
      } else if (biome === 'orchard_grove') {
        batch.addBox(pw - 2.2, 0.06, 2.2, sidewalkMat, px, 0.03, pz);
        // Add a Vietnamese house/shop + garden orchard trees so distant orchard neighborhoods look full & natural
        if (pw >= 12 && pd >= 12 && seed % 2 === 0) {
          addVietnameseBuilding(
            batch,
            px - 1.8,
            pz - 3.6,
            6.2,
            4.6,
            pickKind(5, false),
            seed + 11,
            1,
            obstacles,
          );
          addStaticTree(batch, px + 3.6, pz - 3.6, 1.05, seed + 12);
        } else {
          for (let ti = 0; ti < 5; ti++) {
            const tx = piece.x1 + 2.2 + seededFloat(seed, 10 + ti) * (pw - 4.4);
            const tz = piece.z1 + 2.2 + seededFloat(seed, 20 + ti) * (pd - 4.4);
            if (Math.abs(tz - pz) < 2.2) continue;
            addStaticTree(batch, tx, tz, 0.98 + seededFloat(seed, 30 + ti) * 0.35, seed + ti);
          }
        }
        for (let fi = 0; fi < 4; fi++) {
          const fx = piece.x1 + 2.2 + seededFloat(seed, 40 + fi) * (pw - 4.4);
          const fz = piece.z1 + 2.2 + seededFloat(seed, 50 + fi) * (pd - 4.4);
          if (Math.abs(fz - pz) < 1.9) continue;
          addFlowerCluster(batch, fx, fz, seed + fi);
        }
        addBench(batch, px, pz + 1.9, false);
      }
    }

    // 2) Validated Streetlamp Placement (strictly checked against roads, intersections, buildings & existing lamps)
    const lampCandidates: Array<{ x: number; z: number; dx: number; dz: number }> = [];
    if (biome === 'avenue_ew' && Math.abs(cx) % 2 === 1 && !isOuterForestRing) {
      const lx = (rect.x1 + rect.x2) / 2;
      if (rect.z1 <= MAP2_EW_ROAD.z1 - 1.5 && rect.z2 >= MAP2_EW_ROAD.z1 - 2.5) {
        lampCandidates.push({ x: lx, z: MAP2_EW_ROAD.z1 - 1.65, dx: 0, dz: 1 });
      }
      if (rect.z1 <= MAP2_EW_ROAD.z2 + 2.5 && rect.z2 >= MAP2_EW_ROAD.z2 + 1.5) {
        lampCandidates.push({ x: lx, z: MAP2_EW_ROAD.z2 + 1.65, dx: 0, dz: -1 });
      }
    } else if (biome === 'avenue_ns' && Math.abs(cz) % 2 === 1 && !isOuterForestRing) {
      const lz = (rect.z1 + rect.z2) / 2;
      lampCandidates.push({ x: MAP2_NS_ROAD.x1 - 1.55, z: lz, dx: 1, dz: 0 });
      lampCandidates.push({ x: MAP2_NS_ROAD.x2 + 1.55, z: lz, dx: -1, dz: 0 });
    } else if (biome === 'south_stub' && Math.abs(cz) % 2 === 1 && !isOuterForestRing) {
      const lz = (rect.z1 + rect.z2) / 2;
      lampCandidates.push({ x: MAP2_SOUTH_STUB.x1 - 1.45, z: lz, dx: 1, dz: 0 });
      lampCandidates.push({ x: MAP2_SOUTH_STUB.x2 + 1.45, z: lz, dx: -1, dz: 0 });
    }

    roads.branchAsphalt.forEach((br) => {
      if (isOuterForestRing) return;
      const w = br.x2 - br.x1;
      const d = br.z2 - br.z1;
      if (br.orient === 'ew' && Math.abs(cx) % 2 === 0 && w >= 8) {
        lampCandidates.push({ x: (br.x1 + br.x2) / 2, z: br.z1 - 1.1, dx: 0, dz: 1 });
      } else if (br.orient === 'ns' && Math.abs(cz) % 2 === 0 && d >= 8) {
        lampCandidates.push({ x: br.x1 - 1.1, z: (br.z1 + br.z2) / 2, dx: 1, dz: 0 });
      }
    });

    if (lampCandidates.length > 0) {
      const existingCheck: LampPoint[] = [...(coreContext?.lampPoints ?? [])];
      const blockedCheck: RectBounds[] = [
        ...(coreContext?.blockedRects ?? []),
        ...obstacles,
      ];
      for (const lc of lampCandidates) {
        // Must sit strictly outside MAP2_CORE_RECT so core & chunk lamps never overlap at seam
        if (pointInRectPadded(lc.x, lc.z, MAP2_CORE_RECT, 2.0)) continue;
        if (!canPlaceStreetLamp(lc.x, lc.z, existingCheck, blockedCheck, 11.5)) continue;
        existingCheck.push({ x: lc.x, z: lc.z });
        addStreetLamp(group, batch, lc.x, lc.z, lc.dx, lc.dz, lamps, key);
      }
    }

    // Flush batched static meshes into 1 merged mesh per material for lightning-fast rendering
    batch.flushTo(group, ownedGeos);

    return {
      key,
      cx,
      cz,
      biome,
      group,
      obstacles,
      circles,
      lamps,
      swayTrees,
      ownedGeos,
      popT: 0,
      attached: false,
    };
  };

  const cache = new Map<string, BuiltChunk>();
  const lruOrder: string[] = [];
  const attachedKeys = new Set<string>();
  let currentPlayerChunkKey = '0,0';
  let lastBuiltCount = 0;
  let lastUnloadedCount = 0;

  const disposeChunkGeos = (chunk: BuiltChunk): void => {
    for (let i = 0; i < chunk.ownedGeos.length; i++) {
      chunk.ownedGeos[i].dispose();
    }
    chunk.ownedGeos.length = 0;
  };

  const touchLru = (key: string): void => {
    const idx = lruOrder.indexOf(key);
    if (idx >= 0) lruOrder.splice(idx, 1);
    lruOrder.push(key);
  };

  const attachChunk = (chunk: BuiltChunk, instant: boolean): void => {
    if (!chunk.attached) {
      chunk.attached = true;
      chunk.popT = instant ? 1 : 0;
      chunk.group.position.y = instant ? 0 : -0.75;
      root.add(chunk.group);
      attachedKeys.add(chunk.key);
    } else if (instant) {
      chunk.popT = 1;
      chunk.group.position.y = 0;
    }
    touchLru(chunk.key);
  };

  const detachChunk = (chunk: BuiltChunk): void => {
    if (!chunk.attached) return;
    chunk.attached = false;
    root.remove(chunk.group);
    attachedKeys.delete(chunk.key);
  };

  const streamStep = (playerX: number, playerZ: number, dt: number, maxBuild: number, instant: boolean): void => {
    const pCoord = worldToChunkCoord(playerX, playerZ);
    currentPlayerChunkKey = chunkKey(pCoord.cx, pCoord.cz);

    const diff = stepChunkStreamWindow({
      playerX,
      playerZ,
      attachedKeys,
      renderRadius: STREAM_RENDER_RADIUS,
      unloadRadius: STREAM_UNLOAD_RADIUS,
      maxLoadPerStep: maxBuild,
      worldHalfW: MAP2_WORLD_HALF_W,
      worldHalfD: MAP2_WORLD_HALF_D,
    });

    lastUnloadedCount = diff.toUnload.length;
    for (const k of diff.toUnload) {
      const ch = cache.get(k);
      if (ch) detachChunk(ch);
    }

    lastBuiltCount = 0;
    for (const coord of diff.toLoad) {
      const k = chunkKey(coord.cx, coord.cz);
      let ch = cache.get(k);
      if (!ch) {
        ch = buildChunk(coord.cx, coord.cz);
        cache.set(k, ch);
        lastBuiltCount++;
      }
      attachChunk(ch, instant);
    }

    const evictKeys = selectLruEvictions(lruOrder, attachedKeys, MAP2_CHUNK_LRU_MAX);
    if (evictKeys.length > 0) {
      const evictSet = new Set(evictKeys);
      for (const ek of evictKeys) {
        const evicted = cache.get(ek);
        if (evicted) disposeChunkGeos(evicted);
        cache.delete(ek);
      }
      for (let i = lruOrder.length - 1; i >= 0; i--) {
        if (evictSet.has(lruOrder[i])) lruOrder.splice(i, 1);
      }
    }

    if (dt > 0) {
      attachedKeys.forEach((ak) => {
        const ch = cache.get(ak);
        if (!ch || ch.popT >= 1) return;
        ch.popT = Math.min(1, ch.popT + dt * 3.8);
        const ease = 1 - Math.pow(1 - ch.popT, 3);
        ch.group.position.y = -0.75 * (1 - ease);
      });
    }
  };

  return {
    root,
    update(playerX: number, playerZ: number, dt: number): void {
      streamStep(playerX, playerZ, dt, MAP2_CHUNK_MAX_BUILD_PER_FRAME, false);
    },
    preloadAt(playerX: number, playerZ: number): void {
      streamStep(playerX, playerZ, 0, Infinity, true);
    },
    updateWindSway(timeSec: number, gust: number, dirShift: number): void {
      const windAmp = 0.45 + gust * 0.85;
      attachedKeys.forEach((ak) => {
        const ch = cache.get(ak);
        if (!ch || !ch.swayTrees.length) return;
        for (let i = 0; i < ch.swayTrees.length; i++) {
          const st = ch.swayTrees[i];
          const primary = Math.sin(timeSec * 1.45 + st.phase);
          const secondary = Math.cos(timeSec * 2.35 + st.phase * 1.4) * 0.42;
          st.pivot.rotation.z = primary * st.amp * windAmp + dirShift * 0.08;
          st.pivot.rotation.x = secondary * st.amp * windAmp;
        }
      });
    },
    setNightMode(isNight: boolean): void {
      chunkLampPoolMat.opacity = isNight ? 0.2 : 0;
      chunkLampHaloMat.opacity = isNight ? 0.72 : 0;
      lampGlowMat.emissiveIntensity = isNight ? 2.6 : 0.1;
      windowGlassMat.emissiveIntensity = isNight ? 0.52 : 0.04;
      windowCoolMat.emissiveIntensity = isNight ? 0.32 : 0.03;
      (Object.values(signMaterials) as THREE.MeshStandardMaterial[]).forEach((m) => {
        m.emissiveIntensity = isNight ? 0.55 : 0.16;
      });
    },
    getAttachedLampAnchors(): LightAnchor[] {
      const list: LightAnchor[] = [];
      attachedKeys.forEach((ak) => {
        const ch = cache.get(ak);
        if (!ch || !ch.lamps.length) return;
        for (let i = 0; i < ch.lamps.length; i++) {
          list.push(ch.lamps[i]);
        }
      });
      return list;
    },
    getNearbyObstacles(playerX: number, playerZ: number): ObstacleBox[] {
      const center = worldToChunkCoord(playerX, playerZ);
      const list: ObstacleBox[] = [];
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ch = cache.get(chunkKey(center.cx + dx, center.cz + dz));
          if (ch && ch.attached && ch.obstacles.length > 0) {
            for (let i = 0; i < ch.obstacles.length; i++) {
              list.push(ch.obstacles[i]);
            }
          }
        }
      }
      return list;
    },
    getNearbyCircles(playerX: number, playerZ: number): CircleObstacle[] {
      const center = worldToChunkCoord(playerX, playerZ);
      const list: CircleObstacle[] = [];
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ch = cache.get(chunkKey(center.cx + dx, center.cz + dz));
          if (ch && ch.attached && ch.circles.length > 0) {
            for (let i = 0; i < ch.circles.length; i++) {
              list.push(ch.circles[i]);
            }
          }
        }
      }
      return list;
    },
    getStats(): Map2ChunkStats {
      return {
        attachedCount: attachedKeys.size,
        cachedCount: cache.size,
        playerChunkKey: currentPlayerChunkKey,
        attachedKeys: Array.from(attachedKeys),
        lastBuiltCount,
        lastUnloadedCount,
      };
    },
    dispose(): void {
      attachedKeys.clear();
      cache.forEach((ch) => disposeChunkGeos(ch));
      cache.clear();
      lruOrder.length = 0;
      root.clear();
      unitBoxGeo.dispose();
      signPlateGeo.dispose();
      trunkGeo.dispose();
      branchGeo.dispose();
      leafSprayGeoA.dispose();
      leafSprayGeoB.dispose();
      poleGeo.dispose();
      flowerHeadGeo.dispose();
      pondDiskGeo.dispose();
      pondRimGeo.dispose();
      hillGeo.dispose();
      for (let i = 0; i < normalizedBaseCache.length; i++) {
        normalizedBaseCache[i].dispose();
      }
      normalizedBaseCache.length = 0;
      lawnTex.dispose();
      paverTex.dispose();
      (Object.values(signMaterials) as THREE.MeshStandardMaterial[]).forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
      [
        grassMat,
        orchardGrassMat,
        forestFloorMat,
        parkGrassMat,
        sidewalkMat,
        roadAsphaltMat,
        medianSoilMat,
        curbYellowMat,
        barricadeRedMat,
        whitePaintMat,
        trunkMat,
        fenceWoodMat,
        bridgeWoodMat,
        stoneTrimMat,
        darkTrimMat,
        plasticRedMat,
        plasticBlueMat,
        zincRoofMat,
        pondWaterMat,
        pondRimMat,
        metalPoleMat,
        lampGlowMat,
        chunkLampHaloMat,
        chunkLampPoolMat,
        windowGlassMat,
        windowCoolMat,
        branchAsphaltMat,
        ...canopyMats,
        ...forestLeafMats,
        ...blossomMats,
        ...produceMats,
        ...wallMats,
        ...roofMats,
        ...awningMats,
      ].forEach((m) => m.dispose());
      chunkLampHaloTex.dispose();
      chunkPoolGeo.dispose();
    },
  };
}
