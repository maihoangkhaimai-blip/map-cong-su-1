import {
  MAP2_BRANCH_ROADS,
  MAP2_EW_ROAD,
  MAP2_HALF_D,
  MAP2_HALF_W,
  MAP2_MEDIAN,
  MAP2_NS_ROAD,
  MAP2_SOUTH_STUB,
  MAP2_WORLD_HALF_D,
  MAP2_WORLD_HALF_W,
  RectBounds,
} from './types';

export const MAP2_CHUNK_SIZE = 16;
export const MAP2_CHUNK_RENDER_RADIUS = 3; // 7x7 active chunks (112m x 112m window)
export const MAP2_CHUNK_UNLOAD_RADIUS = 4; // hysteresis buffer to avoid boundary thrashing
export const MAP2_CHUNK_MAX_BUILD_PER_FRAME = 3;
export const MAP2_CHUNK_LRU_MAX = 128;

export const MAP2_CORE_RECT: RectBounds = {
  x1: -MAP2_HALF_W,
  x2: MAP2_HALF_W,
  z1: -MAP2_HALF_D,
  z2: MAP2_HALF_D,
};

export interface ChunkCoord {
  cx: number;
  cz: number;
}

export type Map2ChunkBiome =
  | 'core'
  | 'avenue_ew'
  | 'avenue_ns'
  | 'south_stub'
  | 'town_blocks'
  | 'park_lake'
  | 'orchard_grove'
  | 'scenic_edge';

export interface MinimapViewport {
  centerX: number;
  centerZ: number;
  halfW: number;
  halfD: number;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function parseChunkKey(key: string): ChunkCoord {
  const comma = key.indexOf(',');
  if (comma < 0) return { cx: 0, cz: 0 };
  return {
    cx: Number(key.slice(0, comma)),
    cz: Number(key.slice(comma + 1)),
  };
}

export function worldToChunkCoord(
  x: number,
  z: number,
  chunkSize = MAP2_CHUNK_SIZE,
): ChunkCoord {
  return {
    cx: Math.floor(x / chunkSize),
    cz: Math.floor(z / chunkSize),
  };
}

export function chunkWorldRect(
  cx: number,
  cz: number,
  chunkSize = MAP2_CHUNK_SIZE,
): RectBounds {
  return {
    x1: cx * chunkSize,
    x2: (cx + 1) * chunkSize,
    z1: cz * chunkSize,
    z2: (cz + 1) * chunkSize,
  };
}

export function isChunkInWorldBounds(
  cx: number,
  cz: number,
  worldHalfW = MAP2_WORLD_HALF_W,
  worldHalfD = MAP2_WORLD_HALF_D,
  chunkSize = MAP2_CHUNK_SIZE,
): boolean {
  const r = chunkWorldRect(cx, cz, chunkSize);
  return (
    r.x1 >= -worldHalfW &&
    r.x2 <= worldHalfW &&
    r.z1 >= -worldHalfD &&
    r.z2 <= worldHalfD
  );
}

export function rectOverlaps(a: RectBounds, b: RectBounds): boolean {
  return a.x1 < b.x2 - 1e-6 && a.x2 > b.x1 + 1e-6 && a.z1 < b.z2 - 1e-6 && a.z2 > b.z1 + 1e-6;
}

export function intersectRect(a: RectBounds, b: RectBounds): RectBounds | null {
  const x1 = Math.max(a.x1, b.x1);
  const x2 = Math.min(a.x2, b.x2);
  const z1 = Math.max(a.z1, b.z1);
  const z2 = Math.min(a.z2, b.z2);
  if (x2 - x1 <= 1e-5 || z2 - z1 <= 1e-5) return null;
  return { x1, x2, z1, z2 };
}

/**
 * Splits `outer` into non-overlapping rectangular strips outside `hole`
 * (top, bottom, left, right strips) so perimeter chunks align flush against
 * the core town without overlapping or z-fighting.
 */
export function subtractRect(outer: RectBounds, hole: RectBounds): RectBounds[] {
  const overlap = intersectRect(outer, hole);
  if (!overlap) return [outer];

  const pieces: RectBounds[] = [];
  // North strip (above hole)
  if (outer.z1 < overlap.z1 - 1e-5) {
    pieces.push({ x1: outer.x1, x2: outer.x2, z1: outer.z1, z2: overlap.z1 });
  }
  // South strip (below hole)
  if (outer.z2 > overlap.z2 + 1e-5) {
    pieces.push({ x1: outer.x1, x2: outer.x2, z1: overlap.z2, z2: outer.z2 });
  }
  // West strip (left of hole, clamped vertically to overlap.z1..overlap.z2)
  if (outer.x1 < overlap.x1 - 1e-5) {
    pieces.push({ x1: outer.x1, x2: overlap.x1, z1: overlap.z1, z2: overlap.z2 });
  }
  // East strip (right of hole, clamped vertically to overlap.z1..overlap.z2)
  if (outer.x2 > overlap.x2 + 1e-5) {
    pieces.push({ x1: overlap.x2, x2: outer.x2, z1: overlap.z1, z2: overlap.z2 });
  }
  return pieces;
}

export function hashChunkSeed(cx: number, cz: number): number {
  let h = Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function seededFloat(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 0x45d9f3b)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}

export function classifyMap2ChunkBiome(cx: number, cz: number): Map2ChunkBiome {
  const rect = chunkWorldRect(cx, cz);
  const fullyInsideCore =
    rect.x1 >= MAP2_CORE_RECT.x1 - 1e-5 &&
    rect.x2 <= MAP2_CORE_RECT.x2 + 1e-5 &&
    rect.z1 >= MAP2_CORE_RECT.z1 - 1e-5 &&
    rect.z2 <= MAP2_CORE_RECT.z2 + 1e-5;
  if (fullyInsideCore) return 'core';

  const isWorldBorder =
    rect.x1 <= -MAP2_WORLD_HALF_W + 1e-5 ||
    rect.x2 >= MAP2_WORLD_HALF_W - 1e-5 ||
    rect.z1 <= -MAP2_WORLD_HALF_D + 1e-5 ||
    rect.z2 >= MAP2_WORLD_HALF_D - 1e-5;

  const hitsEwBand = rect.z1 < MAP2_EW_ROAD.z2 && rect.z2 > MAP2_EW_ROAD.z1;
  if (hitsEwBand && (rect.x2 <= MAP2_CORE_RECT.x1 + 1e-5 || rect.x1 >= MAP2_CORE_RECT.x2 - 1e-5 || rect.x1 < MAP2_CORE_RECT.x1 || rect.x2 > MAP2_CORE_RECT.x2)) {
    return 'avenue_ew';
  }
  const hitsNsBand =
    rect.x1 < MAP2_NS_ROAD.x2 &&
    rect.x2 > MAP2_NS_ROAD.x1 &&
    rect.z1 < MAP2_EW_ROAD.z1;
  if (hitsNsBand && rect.z1 < MAP2_CORE_RECT.z1) {
    return 'avenue_ns';
  }
  const hitsSouthBand =
    rect.x1 < MAP2_SOUTH_STUB.x2 &&
    rect.x2 > MAP2_SOUTH_STUB.x1 &&
    rect.z2 > MAP2_EW_ROAD.z2;
  if (hitsSouthBand && rect.z2 > MAP2_CORE_RECT.z2) {
    return 'south_stub';
  }

  if (isWorldBorder) return 'scenic_edge';

  const seed = hashChunkSeed(cx, cz);
  const roll = seed % 10;
  if (roll <= 3) return 'town_blocks';
  if (roll <= 6) return 'park_lake';
  return 'orchard_grove';
}

export function chunkRoadBands(chunkRect: RectBounds): {
  ewAsphalt: RectBounds[];
  ewMedian: RectBounds[];
  nsAsphalt: RectBounds[];
  southAsphalt: RectBounds[];
  outerSidewalkStrips: RectBounds[];
  branchAsphalt: Array<RectBounds & { orient: 'ew' | 'ns' }>;
  branchSidewalks: RectBounds[];
} {
  const outerPieces = subtractRect(chunkRect, MAP2_CORE_RECT);
  const ewAsphalt: RectBounds[] = [];
  const ewMedian: RectBounds[] = [];
  const nsAsphalt: RectBounds[] = [];
  const southAsphalt: RectBounds[] = [];
  const outerSidewalkStrips: RectBounds[] = [];
  const branchAsphalt: Array<RectBounds & { orient: 'ew' | 'ns' }> = [];
  const branchSidewalks: RectBounds[] = [];

  const ewRoadBand: RectBounds = {
    x1: -MAP2_WORLD_HALF_W,
    x2: MAP2_WORLD_HALF_W,
    z1: MAP2_EW_ROAD.z1,
    z2: MAP2_EW_ROAD.z2,
  };
  const medianBand: RectBounds = {
    x1: -MAP2_WORLD_HALF_W,
    x2: MAP2_WORLD_HALF_W,
    z1: MAP2_MEDIAN.z1,
    z2: MAP2_MEDIAN.z2,
  };
  const nsBand: RectBounds = {
    x1: MAP2_NS_ROAD.x1,
    x2: MAP2_NS_ROAD.x2,
    z1: -MAP2_WORLD_HALF_D,
    z2: MAP2_EW_ROAD.z1,
  };
  const ssBand: RectBounds = {
    x1: MAP2_SOUTH_STUB.x1,
    x2: MAP2_SOUTH_STUB.x2,
    z1: MAP2_EW_ROAD.z2,
    z2: MAP2_WORLD_HALF_D,
  };

  const ewSidewalkNorth: RectBounds = {
    x1: -MAP2_WORLD_HALF_W,
    x2: MAP2_WORLD_HALF_W,
    z1: MAP2_EW_ROAD.z1 - 3.5,
    z2: MAP2_EW_ROAD.z1,
  };
  const ewSidewalkSouth: RectBounds = {
    x1: -MAP2_WORLD_HALF_W,
    x2: MAP2_WORLD_HALF_W,
    z1: MAP2_EW_ROAD.z2,
    z2: MAP2_EW_ROAD.z2 + 3.5,
  };
  const nsSidewalkW: RectBounds = {
    x1: MAP2_NS_ROAD.x1 - 3.2,
    x2: MAP2_NS_ROAD.x1,
    z1: -MAP2_WORLD_HALF_D,
    z2: MAP2_EW_ROAD.z1,
  };
  const nsSidewalkE: RectBounds = {
    x1: MAP2_NS_ROAD.x2,
    x2: MAP2_NS_ROAD.x2 + 3.2,
    z1: -MAP2_WORLD_HALF_D,
    z2: MAP2_EW_ROAD.z1,
  };
  const ssSidewalkW: RectBounds = {
    x1: MAP2_SOUTH_STUB.x1 - 3.0,
    x2: MAP2_SOUTH_STUB.x1,
    z1: MAP2_EW_ROAD.z2,
    z2: MAP2_WORLD_HALF_D,
  };
  const ssSidewalkE: RectBounds = {
    x1: MAP2_SOUTH_STUB.x2,
    x2: MAP2_SOUTH_STUB.x2 + 3.0,
    z1: MAP2_EW_ROAD.z2,
    z2: MAP2_WORLD_HALF_D,
  };

  for (const piece of outerPieces) {
    const ew = intersectRect(piece, ewRoadBand);
    if (ew) ewAsphalt.push(ew);
    const md = intersectRect(piece, medianBand);
    if (md) ewMedian.push(md);
    const ns = intersectRect(piece, nsBand);
    if (ns) nsAsphalt.push(ns);
    const ss = intersectRect(piece, ssBand);
    if (ss) southAsphalt.push(ss);

    [ewSidewalkNorth, ewSidewalkSouth, nsSidewalkW, nsSidewalkE, ssSidewalkW, ssSidewalkE].forEach((sw) => {
      const hit = intersectRect(piece, sw);
      if (hit) outerSidewalkStrips.push(hit);
    });

    for (const br of MAP2_BRANCH_ROADS) {
      const hit = intersectRect(piece, br);
      if (hit) {
        branchAsphalt.push({ ...hit, orient: br.orient });
      }
      if (br.orient === 'ew') {
        const swN = intersectRect(piece, { x1: br.x1, x2: br.x2, z1: br.z1 - 2.0, z2: br.z1 });
        const swS = intersectRect(piece, { x1: br.x1, x2: br.x2, z1: br.z2, z2: br.z2 + 2.0 });
        if (swN) branchSidewalks.push(swN);
        if (swS) branchSidewalks.push(swS);
      } else {
        const swW = intersectRect(piece, { x1: br.x1 - 2.0, x2: br.x1, z1: br.z1, z2: br.z2 });
        const swE = intersectRect(piece, { x1: br.x2, x2: br.x2 + 2.0, z1: br.z1, z2: br.z2 });
        if (swW) branchSidewalks.push(swW);
        if (swE) branchSidewalks.push(swE);
      }
    }
  }

  return {
    ewAsphalt,
    ewMedian,
    nsAsphalt,
    southAsphalt,
    outerSidewalkStrips,
    branchAsphalt,
    branchSidewalks,
  };
}

export function computeDesiredChunkWindow(
  playerX: number,
  playerZ: number,
  renderRadius = MAP2_CHUNK_RENDER_RADIUS,
  worldHalfW = MAP2_WORLD_HALF_W,
  worldHalfD = MAP2_WORLD_HALF_D,
  chunkSize = MAP2_CHUNK_SIZE,
): ChunkCoord[] {
  const center = worldToChunkCoord(playerX, playerZ, chunkSize);
  const candidates: Array<{ coord: ChunkCoord; distSq: number }> = [];

  for (let dz = -renderRadius; dz <= renderRadius; dz++) {
    for (let dx = -renderRadius; dx <= renderRadius; dx++) {
      const cx = center.cx + dx;
      const cz = center.cz + dz;
      if (!isChunkInWorldBounds(cx, cz, worldHalfW, worldHalfD, chunkSize)) continue;
      candidates.push({
        coord: { cx, cz },
        distSq: dx * dx + dz * dz,
      });
    }
  }

  candidates.sort((a, b) => a.distSq - b.distSq || a.coord.cx - b.coord.cx || a.coord.cz - b.coord.cz);
  return candidates.map((c) => c.coord);
}

export interface ChunkStreamDiff {
  toLoad: ChunkCoord[];
  toUnload: string[];
  desiredKeys: string[];
}

export function stepChunkStreamWindow(params: {
  playerX: number;
  playerZ: number;
  attachedKeys: ReadonlySet<string>;
  renderRadius?: number;
  unloadRadius?: number;
  maxLoadPerStep?: number;
  worldHalfW?: number;
  worldHalfD?: number;
  chunkSize?: number;
}): ChunkStreamDiff {
  const renderRadius = params.renderRadius ?? MAP2_CHUNK_RENDER_RADIUS;
  const unloadRadius = Math.max(renderRadius, params.unloadRadius ?? MAP2_CHUNK_UNLOAD_RADIUS);
  const maxLoadPerStep = params.maxLoadPerStep ?? MAP2_CHUNK_MAX_BUILD_PER_FRAME;
  const worldHalfW = params.worldHalfW ?? MAP2_WORLD_HALF_W;
  const worldHalfD = params.worldHalfD ?? MAP2_WORLD_HALF_D;
  const chunkSize = params.chunkSize ?? MAP2_CHUNK_SIZE;

  const center = worldToChunkCoord(params.playerX, params.playerZ, chunkSize);
  const desired = computeDesiredChunkWindow(
    params.playerX,
    params.playerZ,
    renderRadius,
    worldHalfW,
    worldHalfD,
    chunkSize,
  );
  const desiredKeys = desired.map((c) => chunkKey(c.cx, c.cz));

  const toLoad: ChunkCoord[] = [];
  for (const coord of desired) {
    const key = chunkKey(coord.cx, coord.cz);
    if (!params.attachedKeys.has(key)) {
      toLoad.push(coord);
      if (toLoad.length >= maxLoadPerStep) break;
    }
  }

  const toUnload: string[] = [];
  params.attachedKeys.forEach((key) => {
    const { cx, cz } = parseChunkKey(key);
    const chebyshev = Math.max(Math.abs(cx - center.cx), Math.abs(cz - center.cz));
    if (chebyshev > unloadRadius) {
      toUnload.push(key);
    }
  });

  return { toLoad, toUnload, desiredKeys };
}

export function selectLruEvictions(
  lruOrder: ReadonlyArray<string>,
  attachedKeys: ReadonlySet<string>,
  maxCached = MAP2_CHUNK_LRU_MAX,
): string[] {
  if (lruOrder.length <= maxCached) return [];
  const evict: string[] = [];
  let remaining = lruOrder.length;
  for (const key of lruOrder) {
    if (remaining <= maxCached) break;
    if (attachedKeys.has(key)) continue;
    evict.push(key);
    remaining--;
  }
  return evict;
}

export function computeMap2MinimapViewport(
  playerX: number,
  playerZ: number,
  viewHalfW = 42,
  viewHalfD = 30,
  worldHalfW = MAP2_WORLD_HALF_W,
  worldHalfD = MAP2_WORLD_HALF_D,
): MinimapViewport {
  const maxCx = Math.max(0, worldHalfW - viewHalfW);
  const maxCz = Math.max(0, worldHalfD - viewHalfD);
  return {
    centerX: Math.max(-maxCx, Math.min(maxCx, playerX)),
    centerZ: Math.max(-maxCz, Math.min(maxCz, playerZ)),
    halfW: viewHalfW,
    halfD: viewHalfD,
  };
}
