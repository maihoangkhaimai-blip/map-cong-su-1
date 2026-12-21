import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPlaceStreetLamp,
  computeTurnSignalFromYawDelta,
  dampAngle,
  EMERGENCY_SAMPLE_NUMBERS,
  isOnMap2RoadOrCrosswalk,
  MAP2_LAMP_MIN_SPACING,
  parseSlashCommand,
  resolveVehicleHeadway,
  shouldTriggerBoyPhoCrash,
  validateEmergencyDial,
} from './cityTrafficHelpers';
import { MAP2_EW_ROAD, MAP2_NS_ROAD, MAP2_SOUTH_STUB } from './types';

test('streetlamp validator rejects roads, crosswalks, building footprints, and duplicates', () => {
  const existing = [{ x: -20, z: MAP2_EW_ROAD.z2 + 2.2 }];
  const buildings = [{ x1: 7.0, x2: 25.0, z1: 15.8, z2: 23.5 }];

  // Inside EW road asphalt -> rejected
  assert.equal(isOnMap2RoadOrCrosswalk(0, 1.0), true);
  assert.equal(canPlaceStreetLamp(0, 1.0, existing, buildings), false);

  // Right in the South Stub + Nhánh Nam Dân Cư branch intersection (z = 59.2) -> rejected
  assert.equal(isOnMap2RoadOrCrosswalk(MAP2_SOUTH_STUB.x1 - 1.4, 59.2), true);
  assert.equal(canPlaceStreetLamp(MAP2_SOUTH_STUB.x1 - 1.4, 59.2, existing, buildings), false);

  // Inside building wall / yard footprint -> rejected
  assert.equal(canPlaceStreetLamp(12.0, 16.3, existing, buildings), false);

  // Duplicate right next to an existing lamp (< MAP2_LAMP_MIN_SPACING) -> rejected
  assert.equal(canPlaceStreetLamp(-20 + 4.0, MAP2_EW_ROAD.z2 + 2.2, existing, buildings), false);

  // Clean sidewalk spot well away from existing lamps and buildings -> accepted
  assert.equal(
    canPlaceStreetLamp(-20 + MAP2_LAMP_MIN_SPACING + 2, MAP2_EW_ROAD.z2 + 2.2, existing, buildings),
    true,
  );
  // Check NS road curb clear spot away from intersections
  assert.equal(canPlaceStreetLamp(MAP2_NS_ROAD.x1 - 1.6, -28.0, existing, buildings), true);
});

test('parseSlashCommand parses /fly variants and rejects unknown commands cleanly', () => {
  const flyToggle = parseSlashCommand('/fly');
  assert.equal(flyToggle.ok, true);
  if (flyToggle.ok && flyToggle.command === 'fly') {
    assert.equal(flyToggle.action, 'toggle');
  }

  const flyOn = parseSlashCommand('  /FLY on ');
  assert.equal(flyOn.ok, true);
  if (flyOn.ok && flyOn.command === 'fly') {
    assert.equal(flyOn.action, 'on');
  }

  const flyOff = parseSlashCommand('/fly off');
  assert.equal(flyOff.ok, true);
  if (flyOff.ok && flyOff.command === 'fly') {
    assert.equal(flyOff.action, 'off');
  }

  const doubleSlashFly = parseSlashCommand('//fly');
  assert.equal(doubleSlashFly.ok, true);
  if (doubleSlashFly.ok && doubleSlashFly.command === 'fly') {
    assert.equal(doubleSlashFly.action, 'toggle');
  }

  const unknown = parseSlashCommand('/teleport_invalid');
  assert.equal(unknown.ok, false);
});

test('validateEmergencyDial provides sample numbers and validates 115, 113, 114', () => {
  assert.ok(EMERGENCY_SAMPLE_NUMBERS.some((s) => s.code === '115'));
  assert.ok(EMERGENCY_SAMPLE_NUMBERS.some((s) => s.code === '113'));
  assert.ok(EMERGENCY_SAMPLE_NUMBERS.some((s) => s.code === '114'));

  assert.equal(validateEmergencyDial('115').ok, true);
  assert.equal(validateEmergencyDial(' 1-1-3 ').ok, true);
  assert.equal(validateEmergencyDial('114').ok, true);
  assert.equal(validateEmergencyDial('999').ok, false);
  assert.equal(validateEmergencyDial('').ok, false);
});

test('resolveVehicleHeadway brakes and prevents overlapping same-lane vehicles', () => {
  // Vehicle 0 driving east (+X, yaw = PI/2), Vehicle 1 right ahead at +2.6m
  const fleet = [
    { x: 0, z: 10, yaw: Math.PI / 2, r: 1.5 },
    { x: 2.6, z: 10, yaw: Math.PI / 2, r: 1.5 },
    { x: 18, z: 10, yaw: Math.PI / 2, r: 1.5 },
  ];
  const resBehind = resolveVehicleHeadway(0, fleet);
  assert.equal(resBehind.speedScale, 0);
  assert.equal(resBehind.braking, true);
  assert.ok(resBehind.pushOutDist > 0);

  const resFront = resolveVehicleHeadway(2, fleet);
  assert.equal(resFront.speedScale, 1);
  assert.equal(resFront.braking, false);
});

test('dampAngle & turn blinker helpers handle wraparound cleanly', () => {
  const next = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.05);
  assert.ok(next > Math.PI - 0.2);
  assert.equal(computeTurnSignalFromYawDelta(0.25), 'left');
  assert.equal(computeTurnSignalFromYawDelta(-0.25), 'right');
  assert.equal(computeTurnSignalFromYawDelta(0.01), 'none');
});

test('shouldTriggerBoyPhoCrash respects exact 5% threshold', () => {
  assert.equal(shouldTriggerBoyPhoCrash(0.0), true);
  assert.equal(shouldTriggerBoyPhoCrash(0.0499), true);
  assert.equal(shouldTriggerBoyPhoCrash(0.05), false);
  assert.equal(shouldTriggerBoyPhoCrash(0.5), false);
});
