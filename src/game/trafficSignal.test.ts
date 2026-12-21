import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateTrafficLightCrossing,
  getTrafficLampIntensities,
  getTrafficSignalDurations,
  stepTrafficLightState,
  TrafficSignalState,
} from './trafficSignal';

test('stepTrafficLightState transitions green -> yellow -> red -> green cleanly', () => {
  const durs = getTrafficSignalDurations(false);
  let state: TrafficSignalState = { phase: 'green', t: 0 };

  state = stepTrafficLightState(state, durs.green - 0.1, false);
  assert.equal(state.phase, 'green');

  state = stepTrafficLightState(state, 0.2, false);
  assert.equal(state.phase, 'yellow');
  assert.ok(Math.abs(state.t - 0.1) < 1e-6);

  state = stepTrafficLightState(state, durs.yellow, false);
  assert.equal(state.phase, 'red');
  assert.ok(Math.abs(state.t - 0.1) < 1e-6);

  state = stepTrafficLightState(state, durs.red, false);
  assert.equal(state.phase, 'green');
  assert.ok(Math.abs(state.t - 0.1) < 1e-6);
});

test('stepTrafficLightState respects hard-level durations', () => {
  const hard = getTrafficSignalDurations(true);
  assert.equal(hard.green, 5.0);
  assert.equal(hard.yellow, 2.5);
  assert.equal(hard.red, 6.0);

  const afterGreen = stepTrafficLightState({ phase: 'green', t: 4.9 }, 0.2, true);
  assert.equal(afterGreen.phase, 'yellow');
});

test('evaluateTrafficLightCrossing blocks curb entry on yellow and red, but allows finishing if already on crosswalk during yellow', () => {
  const greenCurb = evaluateTrafficLightCrossing('green', false);
  assert.equal(greenCurb.canEnterFromCurb, true);
  assert.equal(greenCurb.mustStopAtCurb, false);

  const yellowCurb = evaluateTrafficLightCrossing('yellow', false);
  assert.equal(yellowCurb.canEnterFromCurb, false);
  assert.equal(yellowCurb.canContinueInCrosswalk, false);
  assert.equal(yellowCurb.mustStopAtCurb, true);
  assert.equal(yellowCurb.urgentClearance, false);

  const yellowMidRoad = evaluateTrafficLightCrossing('yellow', true);
  assert.equal(yellowMidRoad.canEnterFromCurb, false);
  assert.equal(yellowMidRoad.canContinueInCrosswalk, true);
  assert.equal(yellowMidRoad.urgentClearance, true);

  const redCurb = evaluateTrafficLightCrossing('red', false);
  assert.equal(redCurb.canEnterFromCurb, false);
  assert.equal(redCurb.canContinueInCrosswalk, false);
  assert.equal(redCurb.mustStopAtCurb, true);
});

test('getTrafficLampIntensities illuminates only the active phase lamp', () => {
  const y = getTrafficLampIntensities('yellow', 1.0, 10, false);
  assert.ok(y.yellow > 1.5);
  assert.ok(y.red < 0.2);
  assert.ok(y.green < 0.2);

  const r = getTrafficLampIntensities('red', 1.0, 10, false);
  assert.ok(r.red > 1.5);
  assert.ok(r.yellow < 0.2);
  assert.ok(r.green < 0.2);
});
