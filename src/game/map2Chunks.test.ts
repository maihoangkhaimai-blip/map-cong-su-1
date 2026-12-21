import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkKey,
  chunkRoadBands,
  chunkWorldRect,
  classifyMap2ChunkBiome,
  computeDesiredChunkWindow,
  computeMap2MinimapViewport,
  hashChunkSeed,
  isChunkInWorldBounds,
  MAP2_CHUNK_RENDER_RADIUS,
  MAP2_CHUNK_SIZE,
  MAP2_CHUNK_UNLOAD_RADIUS,
  MAP2_CORE_RECT,
  parseChunkKey,
  rectOverlaps,
  selectLruEvictions,
  stepChunkStreamWindow,
  subtractRect,
  worldToChunkCoord,
} from './map2Chunks';
import { MAP2_WORLD_HALF_D, MAP2_WORLD_HALF_W } from './types';

test('worldToChunkCoord and chunkWorldRect roundtrip cleanly on boundaries', () => {
  assert.deepEqual(worldToChunkCoord(0, 0), { cx: 0, cz: 0 });
  assert.deepEqual(worldToChunkCoord(-0.1, -0.1), { cx: -1, cz: -1 });
  assert.deepEqual(worldToChunkCoord(16, 31.9), { cx: 1, cz: 1 });
  assert.deepEqual(chunkWorldRect(-1, 2), { x1: -16, x2: 0, z1: 32, z2: 48 });

  const key = chunkKey(-4, 5);
  assert.equal(key, '-4,5');
  assert.deepEqual(parseChunkKey(key), { cx: -4, cz: 5 });
});

test('world bounds allow exact 20x20 grid of 16m chunks across 320m x 320m', () => {
  assert.equal(MAP2_CHUNK_SIZE, 16);
  assert.equal(MAP2_WORLD_HALF_W, 160);
  assert.equal(MAP2_WORLD_HALF_D, 160);
  assert.equal(isChunkInWorldBounds(-10, -10), true);
  assert.equal(isChunkInWorldBounds(9, 9), true);
  assert.equal(isChunkInWorldBounds(-11, 0), false);
  assert.equal(isChunkInWorldBounds(10, 0), false);
  assert.equal(isChunkInWorldBounds(0, 10), false);
});

test('subtractRect splits perimeter chunks cleanly without overlapping core rectangle', () => {
  // Border chunk (-3, -1): x=[-48,-32], z=[-16,0] overlaps MAP2_CORE_RECT x1=-38.4
  const borderChunk = chunkWorldRect(-3, -1);
  const strips = subtractRect(borderChunk, MAP2_CORE_RECT);
  assert.ok(strips.length >= 1);
  for (const s of strips) {
    assert.equal(rectOverlaps(s, MAP2_CORE_RECT), false);
  }
  const outerArea = strips.reduce((acc, r) => acc + (r.x2 - r.x1) * (r.z2 - r.z1), 0);
  // (-38.4 - (-48)) * 16 = 9.6 * 16 = 153.6
  assert.ok(Math.abs(outerArea - 9.6 * 16) < 1e-4);
});

test('chunkRoadBands cleanly extends EW Boulevard, NS Avenue and South Stub outside core', () => {
  const eastRoadChunk = chunkWorldRect(4, 0); // x=[64,80], z=[0,16]
  const bands = chunkRoadBands(eastRoadChunk);
  assert.equal(bands.ewAsphalt.length, 1);
  assert.equal(bands.ewMedian.length, 1);
  assert.equal(bands.nsAsphalt.length, 0);

  const northRoadChunk = chunkWorldRect(-1, -4); // x=[-16,0], z=[-64,-48]
  const northBands = chunkRoadBands(northRoadChunk);
  assert.equal(northBands.nsAsphalt.length, 1);

  const southStubChunk = chunkWorldRect(0, 4); // x=[0,16], z=[64,80]
  const southBands = chunkRoadBands(southStubChunk);
  assert.equal(southBands.southAsphalt.length, 1);
});

test('computeDesiredChunkWindow sorts nearest chunks first and stays within world bounds', () => {
  const win = computeDesiredChunkWindow(0, 0, MAP2_CHUNK_RENDER_RADIUS);
  assert.equal(win.length, 49); // 7x7 full interior window
  assert.deepEqual(win[0], { cx: 0, cz: 0 });

  const cornerWin = computeDesiredChunkWindow(-156, -156, MAP2_CHUNK_RENDER_RADIUS);
  assert.equal(cornerWin.length, 16); // clamped to top-left 4x4 corner
  assert.equal(cornerWin.every((c) => isChunkInWorldBounds(c.cx, c.cz)), true);
});

test('stepChunkStreamWindow enforces load budget, hysteresis unload, and streams dynamically on travel', () => {
  const attached = new Set<string>();
  const spawnDiff = stepChunkStreamWindow({
    playerX: -30.7,
    playerZ: 26.8,
    attachedKeys: attached,
    maxLoadPerStep: Infinity,
  });
  assert.ok(spawnDiff.toLoad.length >= 25);
  spawnDiff.toLoad.forEach((c) => attached.add(chunkKey(c.cx, c.cz)));

  // Step slightly within same/adjacent chunk: hysteresis prevents premature unloading
  const smallMoveDiff = stepChunkStreamWindow({
    playerX: -33,
    playerZ: 26.8,
    attachedKeys: attached,
  });
  assert.equal(smallMoveDiff.toUnload.length, 0);

  // Move far East (+80, 0): old West chunks unload and new East chunks queue up within budget
  const farEastStep1 = stepChunkStreamWindow({
    playerX: 80,
    playerZ: 0,
    attachedKeys: attached,
    maxLoadPerStep: 3,
  });
  assert.equal(farEastStep1.toLoad.length, 3);
  assert.ok(farEastStep1.toUnload.length > 0);
  // Nearest chunk (5,0) must load first
  assert.deepEqual(farEastStep1.toLoad[0], { cx: 5, cz: 0 });
  // Verify unloaded keys truly exceeded unload radius
  const eastCenter = worldToChunkCoord(80, 0);
  for (const k of farEastStep1.toUnload) {
    const { cx, cz } = parseChunkKey(k);
    assert.ok(Math.max(Math.abs(cx - eastCenter.cx), Math.abs(cz - eastCenter.cz)) > MAP2_CHUNK_UNLOAD_RADIUS);
  }
});

test('selectLruEvictions only evicts unattached oldest chunks down to capacity', () => {
  const lru = ['0,0', '-5,-5', '-4,-4', '1,0', '5,5'];
  const attached = new Set(['0,0', '5,5']);
  const evict = selectLruEvictions(lru, attached, 3);
  assert.deepEqual(evict, ['-5,-5', '-4,-4']);
});

test('hashChunkSeed & classifyMap2ChunkBiome are deterministic', () => {
  assert.equal(hashChunkSeed(3, -4), hashChunkSeed(3, -4));
  assert.notEqual(hashChunkSeed(3, -4), hashChunkSeed(-4, 3));
  assert.equal(classifyMap2ChunkBiome(0, 0), 'core');
  assert.equal(classifyMap2ChunkBiome(4, 0), 'avenue_ew');
  assert.equal(classifyMap2ChunkBiome(-1, -5), 'avenue_ns');
  assert.equal(classifyMap2ChunkBiome(9, 9), 'scenic_edge');
});

test('computeMap2MinimapViewport follows player and clamps smoothly at map boundary', () => {
  const center = computeMap2MinimapViewport(0, 0);
  assert.equal(center.centerX, 0);
  assert.equal(center.centerZ, 0);

  const far = computeMap2MinimapViewport(156, -156, 42, 30);
  assert.equal(far.centerX, MAP2_WORLD_HALF_W - 42);
  assert.equal(far.centerZ, -(MAP2_WORLD_HALF_D - 30));
});
