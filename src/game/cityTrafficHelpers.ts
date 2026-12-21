import {
  MAP2_BRANCH_ROADS,
  MAP2_CROSS1,
  MAP2_CROSS2,
  MAP2_CROSS_CENTER,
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

export interface LampPoint {
  x: number;
  z: number;
}

export const MAP2_LAMP_MIN_SPACING = 11.5;

export function pointInRectPadded(x: number, z: number, r: RectBounds, pad = 0): boolean {
  return x >= r.x1 - pad && x <= r.x2 + pad && z >= r.z1 - pad && z <= r.z2 + pad;
}

export function isOnMap2RoadOrCrosswalk(x: number, z: number, pad = 0.65): boolean {
  // East-West Boulevard
  if (x >= -MAP2_WORLD_HALF_W && x <= MAP2_WORLD_HALF_W && z >= MAP2_EW_ROAD.z1 - pad && z <= MAP2_EW_ROAD.z2 + pad) {
    // Exclude median center only if well inside median soil; wait — lamps shouldn't stand on asphalt lanes
    if (z >= MAP2_MEDIAN.z1 + pad && z <= MAP2_MEDIAN.z2 - pad) {
      return false;
    }
    return true;
  }
  // North-South Avenue (north of EW road)
  if (z <= MAP2_EW_ROAD.z1 + pad && x >= MAP2_NS_ROAD.x1 - pad && x <= MAP2_NS_ROAD.x2 + pad) {
    return true;
  }
  // South Stub road (south of EW road)
  if (z >= MAP2_EW_ROAD.z2 - pad && x >= MAP2_SOUTH_STUB.x1 - pad && x <= MAP2_SOUTH_STUB.x2 + pad) {
    return true;
  }
  // Secondary branch roads
  for (let i = 0; i < MAP2_BRANCH_ROADS.length; i++) {
    if (pointInRectPadded(x, z, MAP2_BRANCH_ROADS[i], pad)) {
      return true;
    }
  }
  // Crosswalks
  if (
    pointInRectPadded(x, z, MAP2_CROSS1, pad) ||
    pointInRectPadded(x, z, MAP2_CROSS2, pad) ||
    pointInRectPadded(x, z, MAP2_CROSS_CENTER, pad)
  ) {
    return true;
  }
  for (let i = 0; i < MAP2_OUTER_CROSSWALKS.length; i++) {
    if (pointInRectPadded(x, z, MAP2_OUTER_CROSSWALKS[i], pad)) {
      return true;
    }
  }
  return false;
}

export function canPlaceStreetLamp(
  x: number,
  z: number,
  existing: ReadonlyArray<LampPoint>,
  blockedRects: ReadonlyArray<RectBounds>,
  minSpacing = MAP2_LAMP_MIN_SPACING,
  options?: { roadPad?: number; obstaclePad?: number; checkWorldEdge?: number },
): boolean {
  const edgeMargin = options?.checkWorldEdge ?? 2.2;
  if (
    x < -MAP2_WORLD_HALF_W + edgeMargin ||
    x > MAP2_WORLD_HALF_W - edgeMargin ||
    z < -MAP2_WORLD_HALF_D + edgeMargin ||
    z > MAP2_WORLD_HALF_D - edgeMargin
  ) {
    return false;
  }

  const roadPad = options?.roadPad ?? 0.65;
  if (isOnMap2RoadOrCrosswalk(x, z, roadPad)) {
    return false;
  }

  if (pointInRectPadded(x, z, MAP2_LANDMARK81_PLAZA, 0.5)) {
    return false;
  }

  const obsPad = options?.obstaclePad ?? 0.55;
  for (let i = 0; i < blockedRects.length; i++) {
    if (pointInRectPadded(x, z, blockedRects[i], obsPad)) {
      return false;
    }
  }

  const minSq = minSpacing * minSpacing;
  for (let i = 0; i < existing.length; i++) {
    const dx = existing[i].x - x;
    const dz = existing[i].z - z;
    if (dx * dx + dz * dz < minSq) {
      return false;
    }
  }

  return true;
}

export type SlashCommandResult =
  | { ok: true; command: 'fly'; action: 'toggle' | 'on' | 'off'; message: string }
  | { ok: true; command: 'help'; message: string }
  | { ok: false; command: string; message: string };

export function parseSlashCommand(rawInput: string): SlashCommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/')) {
    return {
      ok: false,
      command: '',
      message: 'Lệnh phải bắt đầu bằng dấu "/" (ví dụ: /fly).',
    };
  }
  const normalized = trimmed.replace(/^\/+/, '/');
  const parts = normalized.slice(1).trim().toLowerCase().split(/\s+/);
  const cmd = parts[0] || '';
  const arg = parts[1] || '';

  if (cmd === 'fly' || cmd === 'bay') {
    if (arg === 'on' || arg === 'bat') {
      return {
        ok: true,
        command: 'fly',
        action: 'on',
        message: '🕊️ Đã BẬT chế độ bay (/fly) — Space bay lên, Shift hạ xuống!',
      };
    }
    if (arg === 'off' || arg === 'tat') {
      return {
        ok: true,
        command: 'fly',
        action: 'off',
        message: '🚶 Đã TẮT chế độ bay — trở lại đi bộ mặt đất.',
      };
    }
    return {
      ok: true,
      command: 'fly',
      action: 'toggle',
      message: '🕊️ Đã chuyển đổi chế độ bay (/fly)!',
    };
  }

  if (cmd === 'help' || cmd === '?') {
    return {
      ok: true,
      command: 'help',
      message: 'Lệnh hỗ trợ: /fly (bật/tắt bay · Space lên, Shift xuống), /help.',
    };
  }

  return {
    ok: false,
    command: cmd,
    message: `Không nhận ra lệnh "/${cmd}". Hãy thử /fly hoặc /help.`,
  };
}

export interface EmergencySampleNumber {
  code: string;
  label: string;
  role: string;
}

export const EMERGENCY_SAMPLE_NUMBERS: ReadonlyArray<EmergencySampleNumber> = [
  { code: '115', label: '115 · Cấp cứu Y tế', role: 'Xe cứu thương & sơ cứu tai nạn' },
  { code: '113', label: '113 · Công an / CSGT', role: 'Báo tai nạn & điều phối hiện trường' },
  { code: '114', label: '114 · Cứu hộ / PCCC', role: 'Cứu nạn khẩn cấp & xử lý sự cố' },
];

export interface EmergencyDialValidation {
  ok: boolean;
  normalized: string;
  serviceName?: string;
  message: string;
}

export function validateEmergencyDial(rawInput: string): EmergencyDialValidation {
  const normalized = rawInput.replace(/[^\d]/g, '');
  if (!normalized) {
    return {
      ok: false,
      normalized: '',
      message: 'Vui lòng nhập số khẩn cấp (mẫu: 115, 113 hoặc 114).',
    };
  }
  const match = EMERGENCY_SAMPLE_NUMBERS.find((s) => s.code === normalized);
  if (match) {
    return {
      ok: true,
      normalized,
      serviceName: match.label,
      message: `🚑 Đang kết nối ${match.label} — xe cứu hộ đang tới hiện trường!`,
    };
  }
  return {
    ok: false,
    normalized,
    message: `Số "${normalized}" không phải tổng đài khẩn cấp. Hãy nhập 115 (Cấp cứu), 113 (Công an) hoặc 114 (Cứu hộ).`,
  };
}

export function wrapAngleDiff(diff: number): number {
  let d = diff;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = wrapAngleDiff(target - current);
  const k = 1 - Math.exp(-lambda * Math.max(0, dt));
  return current + diff * k;
}

export function computeTurnSignalFromYawDelta(
  yawDelta: number,
  threshold = 0.06,
): 'left' | 'right' | 'none' {
  if (yawDelta > threshold) return 'left';
  if (yawDelta < -threshold) return 'right';
  return 'none';
}

export interface SpatialVehicleEntry {
  x: number;
  z: number;
  yaw: number;
  r: number;
  crashed?: boolean;
}

export interface HeadwayResolution {
  speedScale: number;
  braking: boolean;
  pushOutDist: number;
}

/**
 * Prevents vehicles on the same lane/direction from colliding, overlapping, or sticking together.
 * Uses directional projection along forward vector `(sin(yaw), cos(yaw))`.
 */
export function resolveVehicleHeadway(
  selfIdx: number,
  vehicles: ReadonlyArray<SpatialVehicleEntry>,
  baseSafetyGap = 3.2,
): HeadwayResolution {
  const self = vehicles[selfIdx];
  if (!self || self.crashed) {
    return { speedScale: 0, braking: false, pushOutDist: 0 };
  }
  const fx = Math.sin(self.yaw);
  const fz = Math.cos(self.yaw);

  let minSpeedScale = 1;
  let braking = false;
  let pushOutDist = 0;

  for (let i = 0; i < vehicles.length; i++) {
    if (i === selfIdx) continue;
    const other = vehicles[i];
    const dx = other.x - self.x;
    const dz = other.z - self.z;

    // Longitudinal distance along self forward vector, lateral offset perpendicular to travel
    const along = dx * fx + dz * fz;
    const lateral = Math.abs(-dx * fz + dz * fx);

    const latThreshold = self.r + other.r + 0.25;
    if (lateral > latThreshold) continue;

    // Ignore oncoming opposite-lane traffic unless practically touching head-on
    const ofx = Math.sin(other.yaw);
    const ofz = Math.cos(other.yaw);
    const headingDot = fx * ofx + fz * ofz;
    if (headingDot < -0.4 && lateral > self.r * 0.8) continue;

    const minClearDist = self.r + other.r + baseSafetyGap;
    const hardStopDist = self.r + other.r + 1.05;

    if (along > -0.35 && along < minClearDist) {
      if (along < hardStopDist) {
        minSpeedScale = 0;
        braking = true;
        if (along < hardStopDist - 0.15) {
          pushOutDist = Math.max(pushOutDist, Math.min(0.45, hardStopDist - along));
        }
      } else {
        const t = (along - hardStopDist) / Math.max(0.1, minClearDist - hardStopDist);
        const scale = Math.max(0, Math.min(1, t));
        if (scale < minSpeedScale) {
          minSpeedScale = scale;
          braking = scale < 0.72;
        }
      }
    }
  }

  return { speedScale: minSpeedScale, braking, pushOutDist };
}

export function shouldTriggerBoyPhoCrash(roll: number, chance = 0.05): boolean {
  return roll >= 0 && roll < chance;
}
