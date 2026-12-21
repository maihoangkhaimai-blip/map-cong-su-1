export interface WindSample {
  gust: number; // [0.2, 1.0]
  lift: number; // [-0.35, 0.45]
  directionShift: number; // [-0.35, 0.35] radians-like lateral wind bias
}

export interface LightAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface SelectedLight extends LightAnchor {
  effectiveIntensity: number;
  distSq: number;
}

export function sampleWindGust(timeSec: number): WindSample {
  const slow = 0.5 + 0.5 * Math.sin(timeSec * 0.52 + 0.4);
  const medium = 0.5 + 0.5 * Math.sin(timeSec * 1.28 + Math.cos(timeSec * 0.41) * 1.1);
  const flutter = 0.5 + 0.5 * Math.sin(timeSec * 2.75 + 1.9);
  const gust = Math.max(0.18, Math.min(1.0, 0.22 + slow * 0.46 + medium * 0.22 + flutter * 0.1));

  const lift =
    Math.sin(timeSec * 0.95 + 0.3) * 0.28 +
    Math.sin(timeSec * 2.15 + 1.4) * 0.18 +
    (gust - 0.5) * 0.32;

  const directionShift =
    Math.sin(timeSec * 0.38 + 0.7) * 0.24 +
    Math.sin(timeSec * 1.05 - 0.4) * 0.12;

  return { gust, lift, directionShift };
}

/**
 * Simulates realistic fabric flag motion on a subdivided PlaneGeometry(width, height, wSeg, hSeg)
 * where basePositions holds the rest-pose vertices and hoist edge is at x = -width / 2.
 * Supports:
 * - pinned hoist edge (u = 0)
 * - gravity droop when wind eases & upward lift during gusts (rise & fall)
 * - traveling S-curve cloth ripples across X and Y
 * - approximate length-conserving X foreshortening
 */
export function simulateClothFlagVertices(
  outPos: Float32Array,
  basePos: Float32Array,
  width: number,
  height: number,
  timeSec: number,
  phaseOffset: number,
  wind: WindSample,
): void {
  const invW = width > 1e-5 ? 1 / width : 1;
  const invH = height > 1e-5 ? 1 / height : 1;
  const halfW = width * 0.5;
  // Keep angular frequency strictly constant so d(phase)/dt stays bounded even after hours of uptime.
  // Gust strength modulates amplitude, droop, and a bounded phase shift without multiplying timeSec.
  const t = ((timeSec % 3600) + 3600) % 3600;
  const gustMod = wind.lift * 0.42 + (wind.gust - 0.55) * 0.52;
  const zAmp = height * (0.20 + wind.gust * 0.30);
  const droopAmount = height * 0.44 * (1 - wind.gust * 0.84);

  for (let i = 0; i < basePos.length; i += 3) {
    const x0 = basePos[i];
    const y0 = basePos[i + 1];
    const z0 = basePos[i + 2];

    const u = Math.max(0, Math.min(1, (x0 + halfW) * invW));
    const vNorm = Math.max(-1, Math.min(1, y0 * 2 * invH));

    if (u <= 0.002) {
      outPos[i] = x0;
      outPos[i + 1] = y0;
      outPos[i + 2] = z0;
      continue;
    }

    const uWave = Math.pow(u, 1.12);
    const uDroop = Math.pow(u, 1.32);

    // Primary and secondary traveling cloth waves along Z (steady angular speed)
    const phase1 = t * 5.8 + gustMod - u * 5.6 + vNorm * 0.95 + phaseOffset;
    const phase2 = t * 9.8 + gustMod * 1.4 - u * 9.8 - vNorm * 1.45 + phaseOffset * 1.7;
    const dz =
      (Math.sin(phase1) * 0.74 + Math.sin(phase2) * 0.26) * zAmp * uWave +
      wind.directionShift * width * 0.24 * u;

    // Realistic rising & falling: gravity sag when calm + gust lift + vertical billow ripple
    const vertRipple =
      Math.sin(t * 4.9 + gustMod * 0.8 - u * 4.4 + vNorm * 1.65 + phaseOffset * 0.8) *
      height *
      0.17 *
      (0.35 + wind.gust * 0.72) *
      uWave;
    const edgeCurl =
      Math.cos(t * 3.8 + gustMod * 0.6 - u * 3.3 + phaseOffset) *
      height *
      0.08 *
      (1 - Math.abs(vNorm) * 0.25) *
      u;
    const dy = -droopAmount * uDroop + wind.lift * height * 0.34 * uWave + vertRipple + edgeCurl;

    // Length-preserving horizontal foreshortening so waving cloth tucks toward the pole
    const foreshorten = Math.min(
      width * 0.2,
      ((dz * dz) * 0.42 + (dy * dy) * 0.34) / Math.max(0.22, width),
    );
    const dx = -foreshorten * u;

    outPos[i] = x0 + dx;
    outPos[i + 1] = y0 + dy;
    outPos[i + 2] = z0 + dz;
  }
}

/**
 * Selects up to `maxLights` closest active light anchors around `(refX, refZ)`,
 * fading intensity smoothly near `maxRange` so dynamic pooled lights never pop.
 */
export function selectNearestLightCandidates(
  refX: number,
  refZ: number,
  anchors: ReadonlyArray<LightAnchor>,
  maxLights: number,
  maxRange = 48,
): SelectedLight[] {
  if (maxLights <= 0 || anchors.length === 0) return [];
  const maxDistSq = maxRange * maxRange;
  const fadeStart = maxRange * 0.72;
  const fadeSpan = Math.max(1e-3, maxRange - fadeStart);

  const nearby: SelectedLight[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const dx = a.x - refX;
    const dz = a.z - refZ;
    const distSq = dx * dx + dz * dz;
    if (distSq > maxDistSq) continue;
    const dist = Math.sqrt(distSq);
    const fade = dist <= fadeStart ? 1 : Math.max(0, 1 - (dist - fadeStart) / fadeSpan);
    nearby.push({
      ...a,
      distSq,
      effectiveIntensity: a.intensity * fade,
    });
  }

  nearby.sort((a, b) => a.distSq - b.distSq || a.id.localeCompare(b.id));
  if (nearby.length > maxLights) {
    nearby.length = maxLights;
  }
  return nearby;
}
