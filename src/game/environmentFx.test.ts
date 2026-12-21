import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sampleWindGust,
  selectNearestLightCandidates,
  simulateClothFlagVertices,
} from './environmentFx';

test('sampleWindGust stays within realistic bounded ranges over time', () => {
  for (let t = 0; t <= 30; t += 0.35) {
    const w = sampleWindGust(t);
    assert.ok(w.gust >= 0.18 && w.gust <= 1.0);
    assert.ok(w.lift >= -0.6 && w.lift <= 0.6);
    assert.ok(w.directionShift >= -0.4 && w.directionShift <= 0.4);
  }
});

test('simulateClothFlagVertices pins hoist edge and exhibits realistic droop, lift, and Z wave', () => {
  // Build simple 5x3 grid for width=1.25, height=0.8 (x in [-0.625, 0.625], y in [-0.4, 0.4])
  const baseList: number[] = [];
  for (let iy = 0; iy < 3; iy++) {
    const y = -0.4 + iy * 0.4;
    for (let ix = 0; ix < 5; ix++) {
      const x = -0.625 + ix * (1.25 / 4);
      baseList.push(x, y, 0);
    }
  }
  const base = new Float32Array(baseList);
  const calmOut = new Float32Array(base.length);
  const gustOut = new Float32Array(base.length);

  simulateClothFlagVertices(calmOut, base, 1.25, 0.8, 1.2, 0, {
    gust: 0.22,
    lift: -0.2,
    directionShift: 0.05,
  });
  simulateClothFlagVertices(gustOut, base, 1.25, 0.8, 2.4, 0, {
    gust: 0.96,
    lift: 0.35,
    directionShift: -0.1,
  });

  // Hoist vertices (ix === 0, indices 0, 5, 10) must stay firmly attached to pole
  for (const idx of [0, 5, 10]) {
    const o = idx * 3;
    assert.equal(calmOut[o], base[o]);
    assert.equal(calmOut[o + 1], base[o + 1]);
    assert.equal(calmOut[o + 2], base[o + 2]);
    assert.equal(gustOut[o], base[o]);
    assert.equal(gustOut[o + 1], base[o + 1]);
    assert.equal(gustOut[o + 2], base[o + 2]);
  }

  // Fly tip (ix === 4, middle row idx = 9) droops lower in calm wind than in strong uplifting gust
  const tipO = 9 * 3;
  assert.ok(calmOut[tipO + 1] < base[tipO + 1] - 0.12);
  assert.ok(gustOut[tipO + 1] > calmOut[tipO + 1]);
  // Length conservation pulls fly tip slightly inward when cloth waves
  assert.ok(gustOut[tipO] <= base[tipO]);
  // Non-trivial lateral Z deformation
  assert.ok(Math.abs(gustOut[tipO + 2]) > 0.01);
});

test('selectNearestLightCandidates returns nearest lights within budget and fades smoothly near range edge', () => {
  const anchors = [
    { id: 'far', x: 45, y: 3.6, z: 0, color: 0xffd28a, intensity: 10, distance: 20 },
    { id: 'near', x: 5, y: 3.6, z: 0, color: 0xffd28a, intensity: 10, distance: 20 },
    { id: 'mid', x: 18, y: 3.6, z: 0, color: 0xffd28a, intensity: 10, distance: 20 },
    { id: 'oob', x: 90, y: 3.6, z: 0, color: 0xffd28a, intensity: 10, distance: 20 },
  ];

  const picked = selectNearestLightCandidates(0, 0, anchors, 3, 50);
  assert.deepEqual(
    picked.map((p) => p.id),
    ['near', 'mid', 'far'],
  );
  assert.equal(picked[0].effectiveIntensity, 10);
  assert.ok(picked[2].effectiveIntensity < 10 && picked[2].effectiveIntensity > 0);
});

test('simulateClothFlagVertices keeps frame-to-frame wave speed bounded after long idle runtime', () => {
  const baseList: number[] = [];
  for (let iy = 0; iy < 3; iy++) {
    const y = -0.4 + iy * 0.4;
    for (let ix = 0; ix < 5; ix++) {
      const x = -0.625 + ix * (1.25 / 4);
      baseList.push(x, y, 0);
    }
  }
  const base = new Float32Array(baseList);
  const a = new Float32Array(base.length);
  const b = new Float32Array(base.length);

  const measureMaxStep = (startT: number): number => {
    let worst = 0;
    for (let k = 0; k < 20; k++) {
      const t0 = startT + k * 0.17;
      const t1 = t0 + 0.016;
      simulateClothFlagVertices(a, base, 1.25, 0.8, t0, 0, sampleWindGust(t0));
      simulateClothFlagVertices(b, base, 1.25, 0.8, t1, 0, sampleWindGust(t1));
      for (let i = 0; i < base.length; i += 3) {
        const d = Math.hypot(b[i] - a[i], b[i + 1] - a[i + 1], b[i + 2] - a[i + 2]);
        if (d > worst) worst = d;
      }
    }
    return worst;
  };

  const earlyStep = measureMaxStep(10);
  const lateStep = measureMaxStep(100000);
  // Before fix, lateStep exploded to > 0.5 per 16ms frame; must remain gentle (~< 0.08)
  assert.ok(lateStep < 0.08, `Expected bounded flag delta after long idle, got ${lateStep}`);
  assert.ok(lateStep < earlyStep * 1.4, `Late step ${lateStep} diverged from early step ${earlyStep}`);
});
