import { DayId, NpcId } from './storyTypes';
import {
  CROSS,
  GATE_ZONE,
  LevelId,
  MAP2_CROSS1,
  MAP2_CROSS2,
  MAP2_CROSS_CENTER,
  MAP2_DRIVE,
  MAP2_GATE_ZONE,
  MAP2_LANDMARK81_POS,
  MAP2_SCALE,
  MAP2_WAIT_ZONE,
  MapId,
  WAIT_ZONE,
} from './types';

export type OverviewMarkerKind =
  | 'mission'
  | 'side_quest'
  | 'npc'
  | 'landmark'
  | 'signal'
  | 'hazard';

export interface OverviewMarker {
  id: string;
  kind: OverviewMarkerKind;
  label: string;
  sublabel?: string;
  x: number;
  z: number;
  color: string;
  icon: string;
  priority: number;
}

export interface OverviewBounds {
  centerX: number;
  centerZ: number;
  radiusMeters: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CollectOverviewMarkersInput {
  mapId: MapId;
  level: LevelId;
  freeRoam: boolean;
  storyActive: boolean;
  storyDay: DayId;
  helmetFound: boolean;
  busBlindInspectedCount: number;
  pedPhase: 'green' | 'yellow' | 'red';
  playerX: number;
  playerZ: number;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  walkers: ReadonlyArray<{ x: number; z: number }>;
  truckPos: { x: number; z: number; visible: boolean };
  storyNpcPositions?: Partial<Record<NpcId, { x: number; z: number; visible: boolean }>>;
}

const S = MAP2_SCALE;

export const OVERVIEW_STORY_COORDS = {
  homeDoor: { x: -19.8 * S, z: -12.6 * S },
  schoolGate: { x: 8.8 * S, z: -8.8 * S },
  coLanDay1: { x: -9.2 * S, z: -3.4 * S },
  beBinDay1: { x: -9.8 * S, z: -5.2 * S },
  lostHelmet: { x: -17.2 * S, z: -3.5 * S },
  bakeryPark: { x: -16.0 * S, z: 15.6 * S },
  coBa: { x: -14.8 * S, z: 15.2 * S },
  diSau: { x: -13.8 * S, z: -11.4 * S + 1.55 },
  marketPark: { x: -10.8 * S, z: -9.8 * S },
  bacTu: { x: -10.8 * S, z: 15.6 * S },
  bookstoreFront: { x: -4.2 * S, z: 15.4 * S },
  maiCourt: { x: 12.2 * S, z: -11.6 * S },
  ballCourt: { x: 14.0 * S, z: -11.2 * S },
  busStopPad: { x: -16.2 * S, z: 10.8 * S },
  schoolBusCenter: { x: -15.5 * S, z: 1.15 * S },
  baNgoai: { x: 19.6 * S, z: 16.8 * S },
  festivalCenter: { x: 8.8 * S, z: -12.0 * S },
} as const;

export function computeOverviewBounds(
  centerX: number,
  centerZ: number,
  radiusMeters = 100,
): OverviewBounds {
  return {
    centerX,
    centerZ,
    radiusMeters,
    minX: centerX - radiusMeters,
    maxX: centerX + radiusMeters,
    minZ: centerZ - radiusMeters,
    maxZ: centerZ + radiusMeters,
  };
}

export function distanceMeters(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

export function worldToMapPoint(
  x: number,
  z: number,
  bounds: OverviewBounds,
  width: number,
  height: number,
): { px: number; py: number } {
  const spanX = Math.max(1e-5, bounds.maxX - bounds.minX);
  const spanZ = Math.max(1e-5, bounds.maxZ - bounds.minZ);
  return {
    px: ((x - bounds.minX) / spanX) * width,
    py: ((z - bounds.minZ) / spanZ) * height,
  };
}

const NPC_META: Record<NpcId, { name: string; role: string; color: string; icon: string }> = {
  me: { name: 'Mẹ của An', role: 'Điểm xuất phát · Nhà An', color: '#f59e0b', icon: '👩' },
  co_lan: { name: 'Cô Lan CSGT', role: 'Cảnh sát giao thông', color: '#0284c7', icon: '👮' },
  be_bin: { name: 'Bé Bin', role: 'Em nhỏ cần dắt qua đường', color: '#16a34a', icon: '🧒' },
  co_ba: { name: 'Cô Ba', role: 'Tiệm Bánh mì', color: '#f43f5e', icon: '🥖' },
  di_sau: { name: 'Dì Sáu', role: 'Chợ Dì Sáu', color: '#ea580c', icon: '🥩' },
  bac_tu: { name: 'Bác Tư', role: 'Tiệm sửa xe đạp', color: '#0ea5e9', icon: '🔧' },
  mai: { name: 'Bạn Mai', role: 'Sân trường · An toàn mũ bảo hiểm', color: '#8b5cf6', icon: '👧' },
  ba_ngoai: { name: 'Bà ngoại', role: 'Nhà Bà ngoại (Đông Nam)', color: '#c084fc', icon: '👵' },
  than_toc: { name: 'Thần Tốc', role: 'Nhân vật thử thách', color: '#dc2626', icon: '⚡' },
};

export function collectWorldOverviewMarkers(
  input: CollectOverviewMarkersInput,
): OverviewMarker[] {
  const markers: OverviewMarker[] = [];

  // 1. Active main mission / objective marker (always included across the whole game)
  if (!input.freeRoam || input.storyActive) {
    markers.push({
      id: 'active_mission',
      kind: 'mission',
      label: input.targetLabel || 'Nhiệm vụ hiện tại',
      sublabel: input.storyActive ? `Ngày ${input.storyDay} · Mục tiêu chính` : 'Mục tiêu đang làm',
      x: input.targetX,
      z: input.targetZ,
      color: '#ffb703',
      icon: '⭐',
      priority: 100,
    });
  }

  if (input.mapId === 1) {
    markers.push(
      {
        id: 'm1_crosswalk',
        kind: 'side_quest',
        label: 'Vạch qua đường',
        sublabel: 'Quan sát Trái–Phải–Trái trước khi qua',
        x: CROSS.cx,
        z: 8.6,
        color: '#38bdf8',
        icon: '🦓',
        priority: 65,
      },
      {
        id: 'm1_waitzone',
        kind: 'side_quest',
        label: 'Ô chờ vàng',
        sublabel: 'Chờ xe tải công trình ra cổng',
        x: (WAIT_ZONE.x1 + WAIT_ZONE.x2) / 2,
        z: (WAIT_ZONE.z1 + WAIT_ZONE.z2) / 2,
        color: '#facc15',
        icon: '🟨',
        priority: 62,
      },
      {
        id: 'm1_gate',
        kind: 'landmark',
        label: 'Cổng trường học',
        sublabel: 'Điểm đích an toàn',
        x: (GATE_ZONE.x1 + GATE_ZONE.x2) / 2,
        z: (GATE_ZONE.z1 + GATE_ZONE.z2) / 2,
        color: '#10b981',
        icon: '🏫',
        priority: 75,
      },
      {
        id: 'm1_teacher',
        kind: 'npc',
        label: 'Cô giáo cầm biển STOP',
        sublabel: 'Hướng dẫn qua đường an toàn',
        x: -7.7,
        z: 8.75,
        color: '#f43f5e',
        icon: '👩‍🏫',
        priority: 80,
      },
      {
        id: 'm1_worker',
        kind: 'npc',
        label: 'Công nhân công trình',
        sublabel: 'Cảnh báo xe tải ra vào cổng',
        x: 7.4,
        z: -0.7,
        color: '#f97316',
        icon: '👷',
        priority: 72,
      },
      {
        id: 'm1_signal',
        kind: 'signal',
        label: 'Đèn tín hiệu đi bộ',
        sublabel:
          input.pedPhase === 'green'
            ? 'Đang XANH'
            : input.pedPhase === 'yellow'
              ? 'Đang VÀNG'
              : 'Đang ĐỎ',
        x: CROSS.x2 + 0.75,
        z: 8.35,
        color:
          input.pedPhase === 'green'
            ? '#22c55e'
            : input.pedPhase === 'yellow'
              ? '#facc15'
              : '#ef4444',
        icon: '🚦',
        priority: 68,
      },
      {
        id: 'm1_busstop',
        kind: 'landmark',
        label: 'Trạm xe buýt',
        sublabel: 'Vỉa hè phía Nam',
        x: -11.8,
        z: 12.1,
        color: '#2563eb',
        icon: '🚌',
        priority: 40,
      },
    );
  } else {
    // Map 2 landmarks & traffic features
    markers.push(
      {
        id: 'm2_gate',
        kind: 'landmark',
        label: 'Cổng trường học',
        sublabel: 'Khu Đông Bắc',
        x: (MAP2_GATE_ZONE.x1 + MAP2_GATE_ZONE.x2) / 2,
        z: (MAP2_GATE_ZONE.z1 + MAP2_GATE_ZONE.z2) / 2,
        color: '#10b981',
        icon: '🏫',
        priority: 74,
      },
      {
        id: 'm2_landmark81',
        kind: 'landmark',
        label: 'Landmark 81',
        sublabel: 'Quảng trường phía Bắc',
        x: MAP2_LANDMARK81_POS.x,
        z: MAP2_LANDMARK81_POS.z,
        color: '#ec4899',
        icon: '🏙️',
        priority: 58,
      },
      {
        id: 'm2_bus_stop',
        kind: 'landmark',
        label: 'Trạm xe buýt thông minh',
        sublabel: 'Góc Tây Nam',
        x: -19.2 * S,
        z: 10.6 * S,
        color: '#2563eb',
        icon: '🚌',
        priority: 45,
      },
      {
        id: 'm2_signal_1',
        kind: 'signal',
        label: 'Đèn tín hiệu ngã ba Nam',
        sublabel:
          input.pedPhase === 'green'
            ? 'Đang XANH'
            : input.pedPhase === 'yellow'
              ? 'Đang VÀNG'
              : 'Đang ĐỎ',
        x: -0.85 * S,
        z: 14.2 * S,
        color:
          input.pedPhase === 'green'
            ? '#22c55e'
            : input.pedPhase === 'yellow'
              ? '#facc15'
              : '#ef4444',
        icon: '🚦',
        priority: 64,
      },
      {
        id: 'm2_signal_2',
        kind: 'signal',
        label: 'Đèn tín hiệu đại lộ Đông',
        sublabel:
          input.pedPhase === 'green'
            ? 'Đang XANH'
            : input.pedPhase === 'yellow'
              ? 'Đang VÀNG'
              : 'Đang ĐỎ',
        x: 20.3 * S,
        z: 10.0 * S,
        color:
          input.pedPhase === 'green'
            ? '#22c55e'
            : input.pedPhase === 'yellow'
              ? '#facc15'
              : '#ef4444',
        icon: '🚦',
        priority: 63,
      },
      {
        id: 'm2_teacher',
        kind: 'npc',
        label: 'Cô giáo cầm biển STOP',
        sublabel: 'Hướng dẫn sang đường',
        x: -1.3 * S,
        z: 14.9 * S,
        color: '#f43f5e',
        icon: '👩‍🏫',
        priority: 76,
      },
      {
        id: 'm2_worker',
        kind: 'npc',
        label: 'Công nhân công trình',
        sublabel: 'Cảnh báo xe tải ra vào',
        x: 16.5 * S,
        z: 15.2 * S,
        color: '#f97316',
        icon: '👷',
        priority: 70,
      },
    );

    if (!input.storyActive) {
      markers.push(
        {
          id: 'm2_cross1',
          kind: 'side_quest',
          label: 'Vạch qua đường 1',
          sublabel: 'Nhánh Nam',
          x: (MAP2_CROSS1.x1 + MAP2_CROSS1.x2) / 2,
          z: (MAP2_CROSS1.z1 + MAP2_CROSS1.z2) / 2,
          color: '#38bdf8',
          icon: '🦓',
          priority: 52,
        },
        {
          id: 'm2_waitzone',
          kind: 'side_quest',
          label: 'Ô chờ vàng',
          sublabel: 'Chờ xe tải công trình',
          x: (MAP2_WAIT_ZONE.x1 + MAP2_WAIT_ZONE.x2) / 2,
          z: (MAP2_WAIT_ZONE.z1 + MAP2_WAIT_ZONE.z2) / 2,
          color: '#facc15',
          icon: '🟨',
          priority: 55,
        },
        {
          id: 'm2_cross2',
          kind: 'side_quest',
          label: 'Vạch qua đại lộ Đông',
          sublabel: 'Có đảo chờ giữa đường',
          x: (MAP2_CROSS2.x1 + MAP2_CROSS2.x2) / 2,
          z: (MAP2_CROSS2.z1 + MAP2_CROSS2.z2) / 2,
          color: '#38bdf8',
          icon: '🦓',
          priority: 52,
        },
        {
          id: 'm2_cross_center',
          kind: 'side_quest',
          label: 'Vạch qua đại lộ Trung tâm',
          sublabel: 'Nối khu Tây Bắc – Tây Nam',
          x: (MAP2_CROSS_CENTER.x1 + MAP2_CROSS_CENTER.x2) / 2,
          z: (MAP2_CROSS_CENTER.z1 + MAP2_CROSS_CENTER.z2) / 2,
          color: '#38bdf8',
          icon: '🦓',
          priority: 50,
        },
      );
    }

    if (input.storyActive) {
      markers.push({
        id: 'story_home',
        kind: 'landmark',
        label: 'Nhà của An',
        sublabel: 'Điểm xuất phát & về nhà',
        x: OVERVIEW_STORY_COORDS.homeDoor.x,
        z: OVERVIEW_STORY_COORDS.homeDoor.z,
        color: '#0ea5e9',
        icon: '🏠',
        priority: 72,
      });

      // Active Story NPCs for current day
      const npcEntries = Object.entries(input.storyNpcPositions || {}) as Array<
        [NpcId, { x: number; z: number; visible: boolean } | undefined]
      >;
      for (const [npcId, pos] of npcEntries) {
        if (!pos || !pos.visible) continue;
        const meta = NPC_META[npcId];
        markers.push({
          id: `story_npc_${npcId}`,
          kind: 'npc',
          label: meta.name,
          sublabel: meta.role,
          x: pos.x,
          z: pos.z,
          color: meta.color,
          icon: meta.icon,
          priority: 86,
        });
      }

      // Day-specific Story Quest & Interactive Spot markers
      if (input.storyDay === 1 && !input.helmetFound) {
        markers.push({
          id: 'story_d1_helmet',
          kind: 'side_quest',
          label: 'Mũ bảo hiểm rơi',
          sublabel: 'Nhiệm vụ phụ Ngày 1 · Công viên',
          x: OVERVIEW_STORY_COORDS.lostHelmet.x,
          z: OVERVIEW_STORY_COORDS.lostHelmet.z,
          color: '#f59e0b',
          icon: '⛑️',
          priority: 82,
        });
      } else if (input.storyDay === 2) {
        markers.push(
          {
            id: 'story_d2_bakery',
            kind: 'side_quest',
            label: 'Tiệm Bánh mì Cô Ba',
            sublabel: 'Đỗ xe đạp & mua bánh mì',
            x: OVERVIEW_STORY_COORDS.bakeryPark.x,
            z: OVERVIEW_STORY_COORDS.bakeryPark.z,
            color: '#f43f5e',
            icon: '🥖',
            priority: 84,
          },
          {
            id: 'story_d2_market',
            kind: 'side_quest',
            label: 'Chợ Dì Sáu',
            sublabel: 'Đỗ xe đạp & mua thịt tươi',
            x: OVERVIEW_STORY_COORDS.marketPark.x,
            z: OVERVIEW_STORY_COORDS.marketPark.z,
            color: '#ea580c',
            icon: '🛒',
            priority: 84,
          },
        );
      } else if (input.storyDay === 3) {
        markers.push(
          {
            id: 'story_d3_repair',
            kind: 'side_quest',
            label: 'Tiệm sửa xe Bác Tư',
            sublabel: 'Kiểm tra phanh, chuông, lốp',
            x: OVERVIEW_STORY_COORDS.bacTu.x,
            z: OVERVIEW_STORY_COORDS.bacTu.z,
            color: '#0284c7',
            icon: '🔧',
            priority: 84,
          },
          {
            id: 'story_d3_bookstore',
            kind: 'side_quest',
            label: 'Nhà sách · Học biển báo',
            sublabel: 'Nhiệm vụ phụ cùng Cô Lan',
            x: OVERVIEW_STORY_COORDS.bookstoreFront.x,
            z: OVERVIEW_STORY_COORDS.bookstoreFront.z,
            color: '#16a34a',
            icon: '📚',
            priority: 80,
          },
        );
      } else if (input.storyDay === 4) {
        markers.push({
          id: 'story_d4_chess',
          kind: 'side_quest',
          label: 'Bàn cờ / Sân chơi',
          sublabel: 'Kiểm tra tình huống an toàn sân trường',
          x: OVERVIEW_STORY_COORDS.ballCourt.x,
          z: OVERVIEW_STORY_COORDS.ballCourt.z,
          color: '#10b981',
          icon: '♟️',
          priority: 84,
        });
      } else if (input.storyDay === 5) {
        markers.push(
          {
            id: 'story_d5_bus_pad',
            kind: 'side_quest',
            label: 'Bến xếp hàng xe buýt',
            sublabel: 'Đứng sau vạch vàng an toàn',
            x: OVERVIEW_STORY_COORDS.busStopPad.x,
            z: OVERVIEW_STORY_COORDS.busStopPad.z,
            color: '#0284c7',
            icon: '🚌',
            priority: 84,
          },
          {
            id: 'story_d5_blind',
            kind: 'side_quest',
            label: `Điểm mù xe buýt (${input.busBlindInspectedCount}/3)`,
            sublabel: 'Quan sát đầu, hông phải, đuôi xe',
            x: OVERVIEW_STORY_COORDS.schoolBusCenter.x,
            z: OVERVIEW_STORY_COORDS.schoolBusCenter.z,
            color: '#ef4444',
            icon: '⚠️',
            priority: 82,
          },
          {
            id: 'story_d5_grandma',
            kind: 'side_quest',
            label: 'Nhà Bà ngoại',
            sublabel: 'Mang quà sang thăm Bà',
            x: OVERVIEW_STORY_COORDS.baNgoai.x,
            z: OVERVIEW_STORY_COORDS.baNgoai.z,
            color: '#c084fc',
            icon: '🏡',
            priority: 83,
          },
        );
      } else if (input.storyDay === 7) {
        markers.push({
          id: 'story_d7_festival',
          kind: 'side_quest',
          label: 'Sân khấu Ngày hội ATGT',
          sublabel: 'Tổng kết & tranh luận cùng Thần Tốc',
          x: OVERVIEW_STORY_COORDS.festivalCenter.x,
          z: OVERVIEW_STORY_COORDS.festivalCenter.z,
          color: '#eab308',
          icon: '🎪',
          priority: 85,
        });
      }
    }
  }

  // Live pedestrian walkers
  input.walkers.forEach((w, idx) => {
    markers.push({
      id: `walker_${idx}`,
      kind: 'npc',
      label: `Người đi bộ #${idx + 1}`,
      sublabel: 'Đang đi bộ trên vỉa hè',
      x: w.x,
      z: w.z,
      color: '#34d399',
      icon: '🚶',
      priority: 48,
    });
  });

  // Live construction dump truck
  if (input.truckPos.visible) {
    markers.push({
      id: 'dump_truck',
      kind: 'hazard',
      label: 'Xe tải công trình',
      sublabel: 'Chú ý vùng điểm mù màu đỏ',
      x: input.truckPos.x,
      z: input.truckPos.z,
      color: '#f97316',
      icon: '🚛',
      priority: 73,
    });
  } else if (input.mapId === 2) {
    markers.push({
      id: 'truck_yard',
      kind: 'hazard',
      label: 'Công trình xây dựng',
      sublabel: 'Cổng xe tải ra vào',
      x: MAP2_DRIVE.cx,
      z: 12.2 * S,
      color: '#f97316',
      icon: '🚧',
      priority: 42,
    });
  }

  return markers.sort((a, b) => b.priority - a.priority);
}
