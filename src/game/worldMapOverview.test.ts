import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectWorldOverviewMarkers,
  computeOverviewBounds,
  distanceMeters,
  OVERVIEW_STORY_COORDS,
  worldToMapPoint,
} from './worldMapOverview';

test('computeOverviewBounds spans 200m x 200m (100m radius) centered on player', () => {
  const b = computeOverviewBounds(12, -18, 100);
  assert.equal(b.minX, -88);
  assert.equal(b.maxX, 112);
  assert.equal(b.minZ, -118);
  assert.equal(b.maxZ, 82);

  const centerPt = worldToMapPoint(12, -18, b, 500, 500);
  assert.equal(centerPt.px, 250);
  assert.equal(centerPt.py, 250);
  assert.equal(distanceMeters(0, 0, 60, 80), 100);
});

test('collectWorldOverviewMarkers provides NPC, mission, and landmark markers for Map 1 classic', () => {
  const markers = collectWorldOverviewMarkers({
    mapId: 1,
    level: 2,
    freeRoam: false,
    storyActive: false,
    storyDay: 1,
    helmetFound: false,
    busBlindInspectedCount: 0,
    pedPhase: 'green',
    playerX: 12,
    playerZ: 11,
    targetX: -5.5,
    targetZ: 8.6,
    targetLabel: 'Vạch qua đường',
    walkers: [{ x: -3, z: 9 }],
    truckPos: { x: 5, z: -1.9, visible: true },
  });

  const ids = new Set(markers.map((m) => m.id));
  assert.ok(ids.has('active_mission'));
  assert.ok(ids.has('m1_teacher'));
  assert.ok(ids.has('m1_worker'));
  assert.ok(ids.has('m1_gate'));
  assert.ok(ids.has('walker_0'));
  assert.ok(ids.has('dump_truck'));
});

test('collectWorldOverviewMarkers filters Story Mode NPCs and side quests accurately per day', () => {
  const day2Markers = collectWorldOverviewMarkers({
    mapId: 2,
    level: 4,
    freeRoam: false,
    storyActive: true,
    storyDay: 2,
    helmetFound: true,
    busBlindInspectedCount: 0,
    pedPhase: 'yellow',
    playerX: 0,
    playerZ: 0,
    targetX: OVERVIEW_STORY_COORDS.bakeryPark.x,
    targetZ: OVERVIEW_STORY_COORDS.bakeryPark.z,
    targetLabel: 'Mua bánh mì Cô Ba',
    walkers: [],
    truckPos: { x: 22.4, z: 19.5, visible: false },
    storyNpcPositions: {
      co_ba: { ...OVERVIEW_STORY_COORDS.coBa, visible: true },
      di_sau: { ...OVERVIEW_STORY_COORDS.diSau, visible: true },
      mai: { ...OVERVIEW_STORY_COORDS.maiCourt, visible: false },
    },
  });

  const ids = new Set(day2Markers.map((m) => m.id));
  assert.ok(ids.has('active_mission'));
  assert.ok(ids.has('story_npc_co_ba'));
  assert.ok(ids.has('story_npc_di_sau'));
  assert.ok(!ids.has('story_npc_mai'));
  assert.ok(ids.has('story_d2_bakery'));
  assert.ok(ids.has('story_d2_market'));
  assert.ok(ids.has('m2_landmark81'));
});
