import * as THREE from 'three';
import { GameAudio } from './audio';
import { FpsHandsRig } from './fps-hands-rig';
import {
  AabbObstacle,
  applyYawPitchToCamera,
  CircleObstacle,
  clamp,
  computeForwardRightXZ,
  createLookGlideState,
  createWalkCameraShakeState,
  damp,
  deriveYawPitchFromDirection,
  feedLookGlide,
  PLAYER_RADIUS_M,
  PLAYER_WALK_EYE_HEIGHT_M,
  pushOutOfObstacles,
  resolveAxisSeparatedMovement,
  stepLookGlide,
  updateWalkHeadBob,
  WALK_PITCH_LIMIT_RAD,
} from './movement-controller';
import {
  sampleWindGust,
  simulateClothFlagVertices,
} from './environmentFx';
import {
  collectWorldOverviewMarkers,
  computeOverviewBounds,
  distanceMeters,
  OverviewBounds,
  OverviewMarker,
  worldToMapPoint,
} from './worldMapOverview';
import { createWorldScene, MovingVehicle, WorldScene } from './sceneBuilder';
import {
  classifyMap2ChunkBiome,
  computeMap2MinimapViewport,
  MAP2_CHUNK_SIZE,
  parseChunkKey,
} from './map2Chunks';
import { applyTrafficSignalPhaseVisuals } from './trafficSignAndLight3D';
import {
  evaluateTrafficLightCrossing,
  getTrafficLampIntensities,
  stepTrafficLightState,
} from './trafficSignal';
import {
  BestScores,
  BOUNDS,
  CROSS,
  DRIVE,
  GATE_ZONE,
  GameRunSummary,
  HudSnapshot,
  LevelId,
  LEVELS,
  loadBestScores,
  loadStoredSound,
  loadStoredVolume,
  MAP2_BOUNDS,
  MAP2_BRANCH_ROADS,
  MAP2_CROSS1,
  MAP2_CROSS2,
  MAP2_CROSS_CENTER,
  MAP2_DRIVE,
  MAP2_EW_ROAD,
  MAP2_GATE_ZONE,
  MAP2_HALF_D,
  MAP2_HALF_W,
  MAP2_LANDMARK81_POS,
  MAP2_MEDIAN,
  MAP2_NS_ROAD,
  MAP2_OUTER_CROSSWALKS,
  MAP2_SCALE,
  MAP2_SOUTH_STUB,
  MAP2_START_POS,
  MAP2_TRUCK_HOME,
  MAP2_WAIT_ZONE,
  MAP2_WORLD_HALF_D,
  MAP2_WORLD_HALF_W,
  MapId,
  RectBounds,
  ROAD,
  saveBestScores,
  saveStoredSound,
  saveStoredVolume,
  START_POS,
  TIPS,
  TRUCK_HOME,
  WAIT_ZONE,
} from './types';
import {
  computeTurnSignalFromYawDelta,
  dampAngle,
  parseSlashCommand,
  resolveVehicleHeadway,
  shouldTriggerBoyPhoCrash,
  SpatialVehicleEntry,
  validateEmergencyDial,
  wrapAngleDiff,
} from './cityTrafficHelpers';
import {
  computeSevenDayEnding,
  COSMETIC_ITEMS,
  STORY_DAYS,
  STORY_DIALOGUES,
  STORY_QUESTS_BY_DAY,
  TRAFFIC_SIGNS,
} from './storyData';
import { BUS_BLIND_SPOTS, STORY_LOCATIONS } from './storyWorldLayer';
import {
  DayId,
  DaySummaryData,
  DialogueChoice,
  MiniGameId,
  NpcId,
  QuestDef,
  QuestStatus,
  StoryHudSnapshot,
  StorySaveData,
} from './storyTypes';

export type ToastKind = '' | 'warn' | 'good';

export interface StoryMiniGameResult {
  passed: boolean;
  score: number;
  safetyDelta: number;
  coins: number;
  summary: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onToast: (msg: string, kind: ToastKind, ms?: number) => void;
  onFloatScore: (text: string) => void;
  onExplain: (text: string, vehicleHit?: boolean) => void;
  onStartQuiz: (level: LevelId) => void;
  onWin: (summary: GameRunSummary) => void;
  onPauseChange: (paused: boolean) => void;
  onBestUpdate: (best: BestScores) => void;
  onContextLost: (lost: boolean) => void;
  onStoryHudUpdate?: (hud: StoryHudSnapshot) => void;
  onStoryDialogue?: (nodeId: string | null) => void;
  onStoryMiniGame?: (gameId: MiniGameId) => void;
  onStoryDaySummary?: (summary: DaySummaryData) => void;
}

export class TrafficGameEngine {
  private world: WorldScene;
  public audio: GameAudio;
  private cb: EngineCallbacks;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private mmCtx: CanvasRenderingContext2D | null = null;
  private mmTimer = 0;
  private vignetteEl: HTMLElement | null = null;

  private clock = new THREE.Clock();
  private rafId = 0;
  private destroyed = false;
  private reducedMotion = false;
  private fenceRafId = 0;

  // Pre-allocated math objects for render loop (zero per-frame allocations)
  private tmpDirV = new THREE.Vector3();
  private camFromPos = new THREE.Vector3();
  private camFromLook = new THREE.Vector3();
  private camFromQuat = new THREE.Quaternion();
  private camTargetQuat = new THREE.Quaternion();
  private camBlendEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private camTarget = new THREE.Vector3(START_POS.x, 0, START_POS.z);
  private desPos = new THREE.Vector3();
  private desLook = new THREE.Vector3();

  // First-person system
  private fpsHands: FpsHandsRig;
  private prevThirdPersonMode = 0;
  private fpsYaw = Math.PI / 2;
  private fpsPitch = -0.05;
  private fpsLookYawOffset = 0;
  private fpsShake = createWalkCameraShakeState();
  private fpsGlide = createLookGlideState(0);
  private fpsLatX = 0;
  private fpsLatZ = 0;
  private fpsMoveBlend = 0;
  private fpsSprintBlend = 0;
  private fpsIdleTime = 0;
  private fpsBikeSteer = 0;
  private activeAabbs: AabbObstacle[] = [];
  private activeCircles: CircleObstacle[] = [{ x: -2.9, z: 8.6, r: 0.38 }];
  private dragLook = {
    pointerId: null as number | null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  };
  private crosshairAim = {
    active: false,
    pointerLocked: false,
    fallbackMode: false,
    lastClientX: null as number | null,
    lastClientY: null as number | null,
    justUnlockedAt: 0,
  };

  // Control state
  public keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    shift: false,
    space: false,
    turnLeft: false,
    turnRight: false,
  };
  public joyVec = { x: 0, z: 0, active: false };
  public flyMode = false;
  private flyY = 0;
  public accidentState: {
    active: boolean;
    title: string;
    bikeIdx: number;
    x: number;
    z: number;
    resolved: boolean;
    clearTimer: number;
  } = {
    active: false,
    title: '',
    bikeIdx: -1,
    x: 0,
    z: 0,
    resolved: false,
    clearTimer: 0,
  };
  private spatialVehiclesPool: SpatialVehicleEntry[] = [];

  // Gameplay state
  public bestScores: BestScores = loadBestScores();
  public state = {
    playing: false,
    paused: false,
    level: 1 as LevelId,
    stage: 0,
    mistakes: 0,
    looked: false,
    waited: false,
    roadFault: false,
    time: 0,
    invuln: 0,
    lookAnim: 0,
    camMode: 0,
    points: 0,
    shake: 0,
    warnGrace: 0,
    truckTriggered: false,
    truckCycleDone: false,
    lookPending: false,
    lookFromSouth: true,
    gateViewT: 0,
    quizDone: false,
    quizScore: 0,
    passedSite: false,
    lookPoints: 0,
    crossPoints: 0,
    waitPoints: 0,
    introT: 0,
    jamHornT: 6,
    waitDwell: 0,
    idleT: 0,
    offRoadFault: false,
    blindFault: false,
    camBlend: 0,
    thunderTO: 0,
    finished: false,
    lookStepLabel: 'Trái–Phải–Trái',
    lookPromptActive: false,
    objectiveStep: 1,
    objectiveText: 'Đi tới vạch qua đường',
    blockHint: '',
    freeRoam: false,
  };

  private _graceToasted = false;
  private _waitLeaveWarned = false;
  private _wasInWait = false;
  private _reWaitToasted = false;
  private _lookHintAt = 0;
  private _redHintAt = 0;
  private _yellowClearHintAt = 0;
  private _storyEnteredCrossOnGreen = false;
  private _gateBlockAt = 0;
  private _whooshAt = 0;
  private _afterResetToast: string | null = null;
  private _hornDone = false;
  private _lastHudSec = -1;
  private _lastHudHash = '';
  private _lastStoryHash = '';
  private _storyGateToastAt = 0;
  private braking = false;
  private skyTexDusk: THREE.CanvasTexture | null = null;
  private envTimeSec = 0;

  public story = {
    active: false,
    day: 1 as DayId,
    daySafetyPoints: 0,
    dayCoinsEarned: 0,
    totalSafetyPoints: 0,
    totalCoins: 0,
    mistakes: 0,
    mainQuest: null as (QuestDef & { status: QuestStatus }) | null,
    sideQuests: [] as Array<QuestDef & { status: QuestStatus }>,
    phase: 'start' as string,
    transportMode: 'walk' as 'walk' | 'bike',
    parkedAt: 'none' as 'none' | 'bakery' | 'market',
    helmetFound: false,
    binHelped: false,
    crosswalkGameDone: false,
    lightGameDone: false,
    hasBread: false,
    phoneCallActive: false,
    phoneCallDone: false,
    phoneRingCooldown: 0,
    hasMeat: false,
    basketPacked: false,
    wrongWayTested: false,
    eveningRideDone: false,
    isDusk: false,
    isRaining: false,
    rainGearEquipped: false,
    bikeChecked: false,
    turnSignaled: false,
    bookstoreDone: false,
    helmetFitted: false,
    ballSafetyDone: false,
    day4SeatCutscene: {
      active: false,
      t: 0,
      startX: 0,
      startZ: 0,
      startAngle: 0,
    },
    busBoarded: false,
    busBlindSpotsSeen: new Set<string>(),
    busBlindSpotDone: false,
    baNgoaiVisited: false,
    rainPrepDone: false,
    rainEscortDone: false,
    binPickedUpDay6: false,
    maiGreeted: false,
    festivalDebateDone: false,
    wetBrakeHintAt: 0,
    safeChoicesCount: 0,
    thanTocChoicesCount: 0,
    cartHitCooldown: 0,
    wrongWayWarnAt: 0,
    wrongWayDur: 0,
    sidewalkWarnAt: 0,
    sidewalkBikeDur: 0,
    redLightWarnAt: 0,
    unlockedSigns: new Set<string>(),
    unlockedBadges: new Set<string>(),
    newBadges: [] as string[],
    newSigns: [] as string[],
    equippedHelmet: 'helmet_yellow',
    equippedBikeColor: 'bike_teal',
  };

  private playerPos: { x: number; z: number } = { x: START_POS.x, z: START_POS.z };
  private playerAngle = -Math.PI / 2;
  private velX = 0;
  private velZ = 0;
  private walkPhase = 0;
  private stepSndPhase = 0;
  private dustIdx = 0;

  private truckState: {
    mode: 'wait' | 'warn' | 'exit' | 'turn' | 'away' | 'gone';
    t: number;
    x: number;
    z: number;
    angle: number;
    hornT: number;
    turnDur: number;
    turnR: number;
    turnCX: number;
    turnCZ: number;
    turnA0: number;
  } = {
    mode: 'wait',
    t: 3.5,
    x: TRUCK_HOME.x,
    z: TRUCK_HOME.z,
    angle: 0,
    hornT: 0,
    turnDur: 2.3,
    turnR: 1.8,
    turnCX: 0,
    turnCZ: 0,
    turnA0: Math.PI,
  };

  private container: HTMLElement;
  private tipTimeoutId = 0;
  private quizTimeoutId = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.cb = callbacks;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    this.audio = new GameAudio();
    this.audio.volume = loadStoredVolume();
    this.audio.soundOn = loadStoredSound();
    this.audio.bindStateChecks(
      () => this.state.paused,
      () => this.isRainingNow(),
    );

    this.world = createWorldScene(container);
    this.fpsHands = new FpsHandsRig();
    this.world.scene.add(this.world.camera);
    this.world.camera.add(this.fpsHands.root);
    this.fpsHands.setVisible(false);

    this.setupWebGLContextHandlers();
    this.setupFpsPointerHandlers();
    this.resize();
    this.world.spawnCars(LEVELS[1].carCount, LEVELS[1].jam);
    this.world.spawnBikes(LEVELS[1].bikeCount, LEVELS[1].jam, 1);

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__TRAFFIC_DEBUG__ = {
        getState: () => ({
          x: this.playerPos.x,
          z: this.playerPos.z,
          y: this.flyY,
          angle: this.playerAngle,
          fpsYaw: this.fpsYaw,
          fpsPitch: this.fpsPitch,
          camMode: this.state.camMode,
          mapId: this.mapId,
          level: this.state.level,
          storyActive: this.story.active,
          storyDay: this.story.day,
          freeRoam: this.state.freeRoam,
          flyMode: this.flyMode,
          flyY: this.flyY,
          accidentActive: this.accidentState.active,
          accidentResolved: this.accidentState.resolved,
          pedLightPhase: this.world.pedLight.phase,
          pedLightT: this.world.pedLight.t,
          blockHint: this.state.blockHint,
          looked: this.state.looked,
          chunkStats: this.mapId === 2 ? this.world.chunkManager?.getStats() ?? null : null,
          renderInfo: {
            calls: this.world.renderer.info.render.calls,
            triangles: this.world.renderer.info.render.triangles,
          },
        }),
        warpTo: (x: number, z: number, fpsYaw?: number, fpsPitch?: number, y = 0) => {
          this.playerPos.x = x;
          this.playerPos.z = z;
          this.flyY = clamp(y, 0, 48);
          this.velX = 0;
          this.velZ = 0;
          this.state.introT = 0;
          this.state.camBlend = 0;
          if (typeof fpsYaw === 'number') this.fpsYaw = fpsYaw;
          if (typeof fpsPitch === 'number') this.fpsPitch = fpsPitch;
          if (this.mapId === 2) {
            this.world.chunkManager?.preloadAt(x, z);
          }
          this.snapCamera();
        },
        setPedLightPhase: (phase: 'green' | 'yellow' | 'red') => {
          this.world.pedLight.phase = phase;
          this.world.pedLight.t = 0;
        },
        executeCommand: (cmd: string) => this.executeSlashCommand(cmd),
        triggerBoyPhoCrash: () => this.triggerBoyPhoCrashNow(),
        resolveEmergencyCall: (num: string) => this.resolveEmergencyCall(num),
        getVehicleSummary: () => ({
          cars: this.world.cars.map((c) => ({
            x: Number(c.x.toFixed(2)),
            z: Number(c.z.toFixed(2)),
            yaw: Number((c.yaw ?? c.g.rotation.y).toFixed(2)),
            hasHeadlight: Boolean(c.headlightMat && c.nightBeamGroup),
            headlightEmissive: c.headlightMat?.emissiveIntensity ?? 0,
            beamVisible: Boolean(c.nightBeamGroup?.visible),
            hasTurnLights: Boolean(c.turnLMat && c.turnRMat),
          })),
          bikes: this.world.bikes.map((b) => ({
            x: Number(b.x.toFixed(2)),
            z: Number(b.z.toFixed(2)),
            variant: b.variant ?? 'standard_bike',
            crashed: Boolean(b.crashed),
            wheelieAngle: Number((b.wheelieAngle ?? 0).toFixed(2)),
          })),
        }),
        getAttachedLampPositions: () => {
          const out: Array<{ x: number; z: number; source: string }> = [];
          const chunkLamps = this.world.chunkManager?.getAttachedLampAnchors() ?? [];
          for (let i = 0; i < chunkLamps.length; i++) {
            out.push({ x: chunkLamps[i].x, z: chunkLamps[i].z, source: 'chunk' });
          }
          return out;
        },
      };
    }

    window.addEventListener('resize', this.resize);
    window.addEventListener('blur', this.releaseAllControls);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.emitHud(true);
    this.scheduleNextFrame();
  }

  public attachMinimap(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.mmCtx = canvas ? canvas.getContext('2d') : null;
  }

  public attachVignette(el: HTMLElement | null): void {
    this.vignetteEl = el;
  }

  private setupWebGLContextHandlers(): void {
    const dom = this.world.renderer.domElement;
    dom.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.cb.onContextLost(true);
    });
    dom.addEventListener('webglcontextrestored', () => {
      this.cb.onContextLost(false);
    });
  }

  private setupFpsPointerHandlers(): void {
    const dom = this.world.renderer.domElement;
    dom.addEventListener('pointerdown', this.onCanvasPointerDown);
    dom.addEventListener('contextmenu', this.onCanvasContextMenu);
    window.addEventListener('pointermove', this.onWindowPointerMove);
    window.addEventListener('pointerup', this.onWindowPointerUp);
    window.addEventListener('pointercancel', this.onWindowPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
  }

  private onCanvasContextMenu = (e: MouseEvent): void => {
    if (this.state.playing && !this.state.paused) {
      e.preventDefault();
    }
  };

  private applyLookDelta(dYaw: number, dPitch: number): void {
    this.fpsYaw += dYaw;
    this.fpsPitch = clamp(this.fpsPitch + dPitch, -WALK_PITCH_LIMIT_RAD, WALK_PITCH_LIMIT_RAD);
    this.fpsHands.addLookSway(dYaw, dPitch);
    if (this.story.active && this.story.transportMode === 'bike') {
      this.fpsBikeSteer = clamp(this.fpsBikeSteer + dYaw * 1.4, -0.34, 0.34);
    }
    if (this.state.camMode === 3) {
      this.playerAngle = this.fpsYaw + Math.PI;
    }
  }

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (!this.state.playing || this.state.paused) return;

    // Right-click locks standard crosshair aim (enters FPS if needed)
    if (e.button === 2) {
      e.preventDefault();
      this.audio.unlock();
      this.lockCrosshairAim();
      return;
    }

    if (this.state.camMode !== 3) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.audio.unlock();
    this.dragLook.pointerId = e.pointerId;
    this.dragLook.startX = e.clientX;
    this.dragLook.startY = e.clientY;
    this.dragLook.lastX = e.clientX;
    this.dragLook.lastY = e.clientY;
    this.dragLook.moved = false;
    this.fpsGlide = createLookGlideState(performance.now());
  };

  private onWindowPointerMove = (e: PointerEvent): void => {
    if (this.state.camMode !== 3 || !this.state.playing || this.state.paused) return;

    if (this.crosshairAim.pointerLocked) {
      const rawDx = e.movementX || 0;
      const rawDy = e.movementY || 0;
      if (rawDx !== 0 || rawDy !== 0) {
        this.applyLookDelta(-rawDx * 0.0022, -rawDy * 0.002);
      }
      return;
    }

    if (this.crosshairAim.fallbackMode && this.crosshairAim.active) {
      if (this.crosshairAim.lastClientX !== null && this.crosshairAim.lastClientY !== null) {
        const dx = e.clientX - this.crosshairAim.lastClientX;
        const dy = e.clientY - this.crosshairAim.lastClientY;
        if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
          this.applyLookDelta(-dx * 0.0032, -dy * 0.0028);
        }
      }
      this.crosshairAim.lastClientX = e.clientX;
      this.crosshairAim.lastClientY = e.clientY;
      return;
    }

    if (this.dragLook.pointerId === e.pointerId) {
      const totalDist = Math.hypot(e.clientX - this.dragLook.startX, e.clientY - this.dragLook.startY);
      if (!this.dragLook.moved && totalDist < 4) return;
      this.dragLook.moved = true;
      const dx = e.clientX - this.dragLook.lastX;
      const dy = e.clientY - this.dragLook.lastY;
      this.dragLook.lastX = e.clientX;
      this.dragLook.lastY = e.clientY;
      this.applyLookDelta(-dx * 0.0036, -dy * 0.0032);
      feedLookGlide(this.fpsGlide, dx, dy, performance.now());
    }
  };

  private onWindowPointerUp = (e: PointerEvent): void => {
    if (this.dragLook.pointerId === e.pointerId) {
      this.dragLook.pointerId = null;
    }
  };

  private onPointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.world.renderer.domElement;
    const wasLocked = this.crosshairAim.pointerLocked;
    this.crosshairAim.pointerLocked = locked;
    if (!locked && !this.crosshairAim.fallbackMode) {
      if (wasLocked || this.crosshairAim.active) {
        this.crosshairAim.justUnlockedAt = performance.now();
        this.cb.onToast('Đã thoát tâm chuẩn & trả chuột 🖱️', '', 1800);
      }
      this.crosshairAim.active = false;
      this.emitHud(true);
    } else if (locked) {
      this.crosshairAim.active = true;
      this.crosshairAim.fallbackMode = false;
      this.emitHud(true);
      this.cb.onToast('🎯 Đã khóa tâm chuẩn — nhấn ESC để thoát & trả chuột', '', 2200);
    }
  };

  private onPointerLockError = (): void => {
    if (this.state.camMode === 3 && !this.crosshairAim.fallbackMode) {
      this.crosshairAim.pointerLocked = false;
      this.crosshairAim.fallbackMode = true;
      this.crosshairAim.active = true;
      this.crosshairAim.lastClientX = null;
      this.crosshairAim.lastClientY = null;
      this.emitHud(true);
      this.cb.onToast('🎯 Đã khóa tâm chuẩn — nhấn ESC để thoát & trả chuột', '', 2400);
    }
  };

  public lockCrosshairAim(): void {
    if (this.state.camMode !== 3) {
      this.setCameraMode(3);
    }
    if (this.crosshairAim.active) return;

    const dom = this.world.renderer.domElement;
    if (typeof dom.requestPointerLock === 'function') {
      try {
        const res = dom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => this.onPointerLockError());
        }
        this.crosshairAim.active = true;
        this.emitHud(true);
        return;
      } catch {
        this.onPointerLockError();
        return;
      }
    }
    this.onPointerLockError();
  }

  public toggleCrosshairAim(): boolean {
    if (this.crosshairAim.active) {
      this.releaseCrosshairAim(true);
      return false;
    }
    this.lockCrosshairAim();
    return true;
  }

  public handleEscapeKey(): boolean {
    if (this.crosshairAim.active) {
      this.releaseCrosshairAim(true);
      return true;
    }
    if (performance.now() - this.crosshairAim.justUnlockedAt < 260) {
      return true;
    }
    return false;
  }

  public releaseCrosshairAim(notify = false): void {
    const wasActive = this.crosshairAim.active;
    this.crosshairAim.active = false;
    this.crosshairAim.fallbackMode = false;
    this.crosshairAim.lastClientX = null;
    this.crosshairAim.lastClientY = null;
    if (document.pointerLockElement === this.world.renderer.domElement) {
      this.crosshairAim.justUnlockedAt = performance.now();
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    this.crosshairAim.pointerLocked = false;
    if (wasActive && notify) {
      this.crosshairAim.justUnlockedAt = performance.now();
      this.cb.onToast('Đã thoát tâm chuẩn & trả chuột 🖱️', '', 1800);
    }
    this.emitHud(true);
  }

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.releaseAllControls();
      this.releaseCrosshairAim();
    }
  };

  public releaseAllControls = (): void => {
    this.keys.up = false;
    this.keys.down = false;
    this.keys.left = false;
    this.keys.right = false;
    this.keys.shift = false;
    this.keys.space = false;
    this.keys.turnLeft = false;
    this.keys.turnRight = false;
    this.joyVec.x = 0;
    this.joyVec.z = 0;
    this.joyVec.active = false;
    this.dragLook.pointerId = null;
  };

  public resize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.world.renderer.setSize(w, h);
    this.world.camera.aspect = w / h;
    this.world.camera.updateProjectionMatrix();
  };

  private snapCamera(): void {
    this.camTarget.x = this.playerPos.x;
    this.camTarget.z = this.playerPos.z;
    this.fpsShake = createWalkCameraShakeState();
    this.fpsLatX = 0;
    this.fpsLatZ = 0;
  }

  private get mapId(): MapId {
    return this.story.active ? 2 : LEVELS[this.state.level].mapId;
  }

  private activeBounds(): RectBounds {
    return this.mapId === 2 ? MAP2_BOUNDS : BOUNDS;
  }

  private activeWaitZone(): RectBounds {
    return this.mapId === 2 ? MAP2_WAIT_ZONE : WAIT_ZONE;
  }

  private activeGateZone(): RectBounds {
    return this.mapId === 2 ? MAP2_GATE_ZONE : GATE_ZONE;
  }

  private activeTruckHome(): { x: number; z: number } {
    return this.mapId === 2 ? MAP2_TRUCK_HOME : TRUCK_HOME;
  }

  private activeDrive(): { x1: number; x2: number; cx: number } {
    return this.mapId === 2 ? MAP2_DRIVE : DRIVE;
  }

  public startLevel(level: LevelId): void {
    const L = LEVELS[level];
    window.clearTimeout(this.tipTimeoutId);
    window.clearTimeout(this.quizTimeoutId);
    if (this.state.thunderTO) {
      window.clearTimeout(this.state.thunderTO);
      this.state.thunderTO = 0;
    }

    this.story.active = false;
    this.story.phoneCallActive = false;
    this.story.isDusk = false;
    this.story.transportMode = 'walk';
    this.world.storyLayer.setMode(false, 1);

    this.state.level = level;
    this.state.freeRoam = false;
    this.flyMode = false;
    this.flyY = 0;
    this.clearAccidentState();
    this.world.setActiveMap(L.mapId);
    if (L.mapId === 2) {
      this.world.setMap2VisualMode(false);
      this.world.setMap2NightMode(true, true);
    }
    this.state.playing = true;
    this.state.paused = false;
    this.state.stage = 0;
    this.state.mistakes = 0;
    this.state.looked = false;
    this.state.waited = false;
    this.state.roadFault = false;
    this.state.time = 0;
    this.state.invuln = 0;
    this.state.lookAnim = 0;
    this.state.points = 0;
    this.state.shake = 0;
    this.state.quizDone = false;
    this.state.quizScore = 0;
    this.state.passedSite = false;
    this.state.lookPoints = 0;
    this.state.crossPoints = 0;
    this.state.waitPoints = 0;
    this.state.warnGrace = 0;
    this.state.truckTriggered = false;
    this.state.truckCycleDone = false;
    this.state.lookPending = false;
    this.state.gateViewT = 0;
    this.state.waitDwell = 0;
    this.state.idleT = 0;
    this.state.offRoadFault = false;
    this.state.blindFault = false;
    this.state.finished = false;
    this.state.lookStepLabel = 'Trái–Phải–Trái';
    this.state.lookPromptActive = false;
    this.state.objectiveStep = 1;
    this.state.objectiveText = 'Đi tới vạch qua đường';
    this.state.blockHint = '';
    this.story.day4SeatCutscene.active = false;
    this.story.day4SeatCutscene.t = 0;

    this._reWaitToasted = false;
    this._afterResetToast = null;
    this._graceToasted = false;
    this._waitLeaveWarned = false;
    this._wasInWait = false;
    this._yellowClearHintAt = 0;
    this._storyEnteredCrossOnGreen = false;

    this.world.pedLight.phase = 'green';
    this.world.pedLight.t = 0;

    this.world.guideDots.forEach((d) => {
      d.userData.collected = false;
      d.visible = true;
    });

    const startPos = L.mapId === 2 ? MAP2_START_POS : START_POS;
    this.playerPos.x = startPos.x;
    this.playerPos.z = startPos.z;
    this.playerAngle = L.mapId === 2 ? Math.PI / 2 : -Math.PI / 2;
    this.fpsYaw = this.playerAngle + Math.PI;
    this.fpsPitch = -0.05;
    this.fpsLookYawOffset = 0;
    this.velX = 0;
    this.velZ = 0;
    this.state.introT = this.state.camMode === 3 ? 1.3 : 2.4;
    if (L.mapId === 2) {
      this.world.chunkManager?.preloadAt(this.playerPos.x, this.playerPos.z);
    }
    this.snapCamera();
    if (this.state.camMode === 3) {
      this.world.player.visible = this.state.introT > 0;
      this.fpsHands.setVisible(this.state.introT <= 0);
    } else {
      this.world.player.visible = true;
      this.fpsHands.setVisible(false);
    }

    const th = this.activeTruckHome();
    this.truckState.mode = 'wait';
    this.truckState.t = level === 1 ? 6 : 3.5;
    this.truckState.x = th.x;
    this.truckState.z = th.z;
    this.truckState.angle = 0;
    this.world.truck.visible = true;

    this.world.spawnCars(L.carCount, L.jam);
    this.world.spawnBikes(L.bikeCount, L.jam, level);

    this.world.camera.fov = L.mapId === 2 ? 54 : 50;
    this.world.camera.updateProjectionMatrix();
    this.world.scene.background =
      L.mapId === 2 ? this.world.skyTexMap2 : L.rain ? this.world.skyTexRain : this.world.skyTexDay;
    this.world.scene.fog =
      L.mapId === 2 ? new THREE.Fog(0x050a18, 58, 156) : new THREE.Fog(L.fog, 34, 85);
    this.world.hemi.intensity = L.mapId === 2 ? 0.14 : L.rain ? 0.44 : 0.85;
    this.world.hemi.color.setHex(L.mapId === 2 ? 0x3b5998 : L.rain ? 0xa8c6e8 : 0xd6ecff);
    this.world.sun.intensity = L.mapId === 2 ? 0.14 : L.rain ? 0.52 : 1.35;
    this.world.sun.color.setHex(L.mapId === 2 ? 0x7ba4eb : 0xffe0ae);
    this.world.fill.intensity = L.mapId === 2 ? 0.04 : L.rain ? 0.2 : 0.3;
    this.world.scene.environmentIntensity = L.mapId === 2 ? 0.09 : L.rain ? 0.32 : 0.55;
    this.world.setVehicleNightLights(L.mapId === 2 || L.rain);
    (this.world.sunGlow.material as THREE.SpriteMaterial).opacity =
      L.mapId === 2 ? 0 : L.rain ? 0.15 : 0.85;
    (this.world.motes.material as THREE.PointsMaterial).opacity =
      L.mapId === 2 ? 0.2 : L.rain ? 0.12 : 0.5;
    this.world.rain.visible = L.rain;
    this.world.ripples.forEach((r) => (r.visible = L.rain));
    this.world.puddles.forEach((p) => (p.visible = L.rain));
    this.world.puddleRings.forEach((p) => (p.visible = L.rain));

    this.audio.unlock();
    this.audio.setRainNoise(L.rain);
    this.cb.onPauseChange(false);
    this.emitHud(true);

    this.cb.onToast(
      `${L.stageTitle}: ${L.name} — Đi nào! Theo đường chấm vàng tới vạch qua đường 🚶`,
      'good',
      3600,
    );
    const tipForLevel = TIPS[(level - 1) % TIPS.length];
    this.tipTimeoutId = window.setTimeout(() => {
      if (this.state.playing && !this.state.paused) {
        this.cb.onToast(tipForLevel, '', 3200);
      }
    }, 4000);
  }

  public startFreeRoamMap2(): void {
    window.clearTimeout(this.tipTimeoutId);
    window.clearTimeout(this.quizTimeoutId);
    if (this.state.thunderTO) {
      window.clearTimeout(this.state.thunderTO);
      this.state.thunderTO = 0;
    }

    this.story.active = false;
    this.story.phoneCallActive = false;
    this.story.isDusk = false;
    this.story.isRaining = false;
    this.story.transportMode = 'walk';
    this.world.storyLayer.setMode(false, 1);

    this.state.level = 4;
    this.state.freeRoam = true;
    this.flyMode = false;
    this.flyY = 0;
    this.clearAccidentState();
    this.world.setActiveMap(2);
    this.world.setMap2VisualMode(false);
    this.state.playing = true;
    this.state.paused = false;
    this.state.stage = 0;
    this.state.mistakes = 0;
    this.state.looked = false;
    this.state.waited = false;
    this.state.roadFault = false;
    this.state.time = 0;
    this.state.invuln = 0;
    this.state.lookAnim = 0;
    this.state.points = 0;
    this.state.shake = 0;
    this.state.quizDone = false;
    this.state.quizScore = 0;
    this.state.passedSite = false;
    this.state.warnGrace = 0;
    this.state.truckTriggered = false;
    this.state.truckCycleDone = false;
    this.state.lookPending = false;
    this.state.gateViewT = 0;
    this.state.waitDwell = 0;
    this.state.idleT = 0;
    this.state.offRoadFault = false;
    this.state.blindFault = false;
    this.state.finished = false;
    this.state.lookPromptActive = false;
    this.state.objectiveStep = 1;
    this.state.objectiveText = 'Đi dạo & khám phá phố rộng 320×320m';
    this.state.blockHint = '';
    this.story.day4SeatCutscene.active = false;
    this.story.day4SeatCutscene.t = 0;

    this.world.pedLight.phase = 'green';
    this.world.pedLight.t = 0;
    this.world.guideDots.forEach((d) => {
      d.visible = false;
    });

    this.world.truck.visible = false;
    this.truckState.mode = 'wait';
    this.truckState.t = 9999;

    this.world.spawnCars(6, false);
    this.world.spawnBikes(4, false, 4);
    this.applyMap2NightAtmosphere();

    this.resetFreeRoamCenter();
    this.audio.unlock();
    this.audio.setRainNoise(false);
    this.cb.onPauseChange(false);
    this.emitHud(true);
    this.emitStoryHud(true);
    this.cb.onToast(
      '🌙 Tự do khám phá Map 2 về đêm (320×320m)! Ngắm Landmark 81 đủ màu, đèn đường & các nhánh phố mới.',
      'good',
      3800,
    );
  }

  public resetFreeRoamCenter(): void {
    this.playerPos.x = 8.8 * MAP2_SCALE;
    this.playerPos.z = -4.5 * MAP2_SCALE;
    this.playerAngle = 0;
    this.fpsYaw = Math.PI;
    this.fpsPitch = -0.05;
    this.fpsLookYawOffset = 0;
    this.velX = 0;
    this.velZ = 0;
    this.state.introT = 0;
    this.state.camBlend = 0;
    this.world.chunkManager?.preloadAt(this.playerPos.x, this.playerPos.z);
    this.snapCamera();
    if (this.state.camMode === 3) {
      this.world.player.visible = false;
      this.fpsHands.setVisible(true);
    } else {
      this.world.player.visible = true;
      this.fpsHands.setVisible(false);
    }
  }

  public stopToMenu(): void {
    this.state.playing = false;
    this.state.paused = false;
    this.state.freeRoam = false;
    this.flyMode = false;
    this.flyY = 0;
    this.clearAccidentState();
    this.story.active = false;
    this.story.phoneCallActive = false;
    this.world.storyLayer.setMode(false, 1);
    this.releaseCrosshairAim();
    this.audio.stopVehicleHitSfx();
    this.audio.setRainNoise(false);
    if (this.state.thunderTO) {
      window.clearTimeout(this.state.thunderTO);
      this.state.thunderTO = 0;
    }
    this.cb.onPauseChange(false);
    this.emitHud(true);
    this.emitStoryHud(true);
  }

  public executeSlashCommand(rawInput: string): { ok: boolean; message: string } {
    const parsed = parseSlashCommand(rawInput);
    if (!parsed.ok) {
      this.cb.onToast(parsed.message, 'warn', 2800);
      return { ok: false, message: parsed.message };
    }
    if (parsed.command === 'fly') {
      if (parsed.action === 'on') this.flyMode = true;
      else if (parsed.action === 'off') this.flyMode = false;
      else this.flyMode = !this.flyMode;

      const msg = this.flyMode
        ? '🕊️ Đã BẬT chế độ bay (/fly) — Space bay lên, Shift hạ xuống!'
        : '🚶 Đã TẮT chế độ bay — trở lại đi bộ mặt đất.';
      this.cb.onToast(msg, 'good', 3200);
      this.audio.sndGood();
      this.emitHud(true);
      return { ok: true, message: msg };
    }
    this.cb.onToast(parsed.message, '', 3600);
    return { ok: true, message: parsed.message };
  }

  private clearAccidentState(): void {
    if (this.accidentState.bikeIdx >= 0 && this.world.bikes[this.accidentState.bikeIdx]) {
      const b = this.world.bikes[this.accidentState.bikeIdx];
      b.crashed = false;
      b.crashTimer = 0;
      b.g.rotation.z = 0;
      if (b.hazardsGroup) b.hazardsGroup.visible = false;
    }
    this.accidentState = {
      active: false,
      title: '',
      bikeIdx: -1,
      x: 0,
      z: 0,
      resolved: false,
      clearTimer: 0,
    };
  }

  private triggerCrashOnBike(bikeIdx: number): boolean {
    const b = this.world.bikes[bikeIdx];
    if (!b || this.accidentState.active) return false;
    b.crashed = true;
    b.crashTimer = 0;
    b.wheelieAngle = 0;
    if (b.wheelieGroup) b.wheelieGroup.rotation.x = 0;
    b.g.rotation.z = 1.24;
    if (b.hazardsGroup) b.hazardsGroup.visible = true;
    this.accidentState = {
      active: true,
      title: 'Boy phố bốc đầu gặp tai nạn trên phố!',
      bikeIdx,
      x: b.x,
      z: b.z,
      resolved: false,
      clearTimer: 0,
    };
    this.audio.sndDanger();
    this.cb.onToast(
      '🚨 Boy phố vừa ngã xe! Nhấn phím P hoặc nút 📱 Gọi cấp cứu (115 / 113 / 114) ngay!',
      'warn',
      5400,
    );
    this.emitHud(true);
    return true;
  }

  public triggerBoyPhoCrashNow(): boolean {
    if (this.world.bikes.length === 0) return false;
    let bestIdx = this.world.bikes.findIndex((b) => b.variant === 'boy_pho' && !b.crashed);
    if (bestIdx < 0) bestIdx = 0;
    return this.triggerCrashOnBike(bestIdx);
  }

  public resolveEmergencyCall(rawNumber: string): { ok: boolean; message: string } {
    const res = validateEmergencyDial(rawNumber);
    if (!res.ok) {
      this.audio.sndQuizWrong();
      return { ok: false, message: res.message };
    }
    this.audio.sndEmergencyDispatched();
    if (this.accidentState.active) {
      this.accidentState.resolved = true;
      this.accidentState.clearTimer = 4.2;
    }
    if (this.story.active) {
      this.adjustStoryPoints(30, 5, '+30 Điểm An Toàn 📱');
    } else {
      this.addPoints(50, 'điểm cấp cứu 🚑');
    }
    this.cb.onToast(res.message, 'good', 4000);
    this.emitHud(true);
    return { ok: true, message: res.message };
  }

  public syncStoryCosmetics(save: StorySaveData): void {
    this.story.totalSafetyPoints = save.safetyPoints;
    this.story.totalCoins = save.coins;
    this.story.equippedHelmet = save.equippedHelmet;
    this.story.equippedBikeColor = save.equippedBikeColor;
    const hItem = COSMETIC_ITEMS.find((c) => c.id === save.equippedHelmet);
    const bItem = COSMETIC_ITEMS.find((c) => c.id === save.equippedBikeColor);
    const bikeColorHex = bItem?.colorHex ?? '#0ea5e9';
    this.world.storyLayer.setBikeCosmetics(hItem?.colorHex ?? '#ffb703', bikeColorHex);
    this.fpsHands.syncBikeVisuals({ bikeColorHex });
    this.emitStoryHud(true);
  }

  public setBraking(down: boolean): void {
    this.braking = down;
  }

  private isRainingNow(): boolean {
    return this.story.active ? this.story.isRaining : LEVELS[this.state.level].rain;
  }

  public startStoryDay(day: DayId, save: StorySaveData): void {
    window.clearTimeout(this.tipTimeoutId);
    window.clearTimeout(this.quizTimeoutId);
    if (this.state.thunderTO) {
      window.clearTimeout(this.state.thunderTO);
      this.state.thunderTO = 0;
    }

    this.flyMode = false;
    this.flyY = 0;
    this.clearAccidentState();
    this.world.setActiveMap(2);
    this.world.setMap2VisualMode(false);
    this.world.storyLayer.setMode(true, day);
    this.world.camera.fov = 54;
    this.world.camera.updateProjectionMatrix();

    this.state.freeRoam = false;
    this.story.active = true;
    this.story.day = day;
    this.story.daySafetyPoints = 0;
    this.story.dayCoinsEarned = 0;
    this.story.totalSafetyPoints = save.safetyPoints;
    this.story.totalCoins = save.coins;
    this.story.mistakes = 0;
    this.story.unlockedSigns = new Set(save.unlockedSigns);
    this.story.unlockedBadges = new Set(save.unlockedBadges);
    this.story.newBadges = [];
    this.story.newSigns = [];
    this.story.equippedHelmet = save.equippedHelmet;
    this.story.equippedBikeColor = save.equippedBikeColor;
    this.story.safeChoicesCount = save.safeChoicesCount ?? 0;
    this.story.thanTocChoicesCount = save.thanTocChoicesCount ?? 0;
    this.syncStoryCosmetics(save);

    const questTemplate = STORY_QUESTS_BY_DAY[day];
    this.story.mainQuest = { ...questTemplate[0], status: 'active' };
    this.story.sideQuests = questTemplate.slice(1).map((q) => ({ ...q, status: 'active' }));

    this.story.helmetFound = false;
    this.story.binHelped = false;
    this.story.crosswalkGameDone = false;
    this.story.lightGameDone = false;
    this.story.hasBread = false;
    this.story.phoneCallActive = false;
    this.story.phoneCallDone = false;
    this.story.phoneRingCooldown = 0;
    this.story.hasMeat = false;
    this.story.basketPacked = false;
    this.story.wrongWayTested = false;
    this.story.eveningRideDone = false;
    this.story.isDusk = false;
    this.story.isRaining = day === 6;
    this.story.rainGearEquipped = false;
    this.story.bikeChecked = false;
    this.story.turnSignaled = false;
    this.story.bookstoreDone = false;
    this.story.helmetFitted = false;
    this.story.ballSafetyDone = false;
    this.story.day4SeatCutscene.active = false;
    this.story.day4SeatCutscene.t = 0;
    this.story.busBoarded = false;
    this.story.busBlindSpotsSeen = new Set<string>();
    this.story.busBlindSpotDone = false;
    this.story.baNgoaiVisited = false;
    this.story.rainPrepDone = false;
    this.story.rainEscortDone = false;
    this.story.binPickedUpDay6 = false;
    this.story.maiGreeted = false;
    this.story.festivalDebateDone = false;
    this.story.wetBrakeHintAt = 0;
    this.story.cartHitCooldown = 0;
    this.story.wrongWayWarnAt = 0;
    this.story.wrongWayDur = 0;
    this.story.sidewalkWarnAt = 0;
    this.story.sidewalkBikeDur = 0;
    this.story.redLightWarnAt = 0;

    this.world.storyLayer.setLostHelmetVisible(day === 1);
    this.world.storyLayer.setBasketItems(false, false, false);
    this.world.storyLayer.setHeadlightOn(day === 6);
    this.world.storyLayer.setRaincoatVisible(false);
    this.world.storyLayer.setBusBlindZoneVisible(false, this.story.busBlindSpotsSeen);
    this.fpsHands.syncBikeVisuals({
      hasBread: false,
      hasMeat: false,
      basketPacked: false,
      headlightOn: day === 6,
    });
    this.fpsBikeSteer = 0;

    if (day === 1) {
      this.story.phase = 'meet_lan';
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(false, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = false;
      this.playerPos.x = STORY_LOCATIONS.homeDoor.x;
      this.playerPos.z = STORY_LOCATIONS.homeDoor.z + 0.9;
      this.playerAngle = 0;
    } else if (day === 2) {
      this.story.phase = 'ride_to_bakery';
      this.story.transportMode = 'bike';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(true, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = true;
      this.playerPos.x = STORY_LOCATIONS.schoolGateFront.x;
      this.playerPos.z = STORY_LOCATIONS.schoolGateFront.z;
      this.playerAngle = 0;
    } else if (day === 3) {
      this.story.phase = 'visit_bac_tu';
      this.story.transportMode = 'bike';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(true, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = true;
      this.playerPos.x = STORY_LOCATIONS.homeDoor.x;
      this.playerPos.z = STORY_LOCATIONS.homeDoor.z + 1.2;
      this.playerAngle = 0;
    } else if (day === 4) {
      this.story.phase = 'meet_mai';
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(false, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = false;
      this.playerPos.x = STORY_LOCATIONS.schoolGateFront.x;
      this.playerPos.z = STORY_LOCATIONS.schoolGateFront.z - 0.6;
      this.playerAngle = Math.PI;
    } else if (day === 5) {
      this.story.phase = 'go_to_bus_stop';
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(false, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = false;
      this.playerPos.x = STORY_LOCATIONS.homeDoor.x;
      this.playerPos.z = STORY_LOCATIONS.homeDoor.z + 1.1;
      this.playerAngle = 0;
    } else if (day === 6) {
      this.story.phase = 'rain_prep';
      this.story.transportMode = 'bike';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(true, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = true;
      this.playerPos.x = STORY_LOCATIONS.homeDoor.x;
      this.playerPos.z = STORY_LOCATIONS.homeDoor.z + 1.1;
      this.playerAngle = 0;
    } else {
      this.story.phase = 'festival';
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(false, 'none');
      this.world.storyLayer.playerHelmetMesh.visible = false;
      this.playerPos.x = STORY_LOCATIONS.schoolGateFront.x;
      this.playerPos.z = STORY_LOCATIONS.schoolGateFront.z;
      this.playerAngle = Math.PI;
    }

    this.fpsYaw = this.playerAngle + Math.PI;
    this.fpsPitch = -0.05;
    this.fpsLookYawOffset = 0;
    this.velX = 0;
    this.velZ = 0;

    // Reset classic state containers cleanly so rendering / lights / minimap stay clean
    this.state.level = 4;
    this.state.playing = true;
    this.state.paused = false;
    this.state.stage = 0;
    this.state.mistakes = 0;
    this.state.looked = false;
    this.state.waited = false;
    this.state.roadFault = false;
    this.state.time = 0;
    this.state.invuln = 1.5;
    this.state.lookAnim = 0;
    this.state.shake = 0;
    this.state.introT = 0;
    this.state.finished = false;
    this.state.lookPromptActive = false;
    this.state.blockHint = '';
    this._yellowClearHintAt = 0;
    this._storyEnteredCrossOnGreen = false;
    this.world.pedLight.phase = 'green';
    this.world.pedLight.t = 0;

    this.world.guideDots.forEach((d) => {
      d.visible = false;
    });

    this.world.chunkManager?.preloadAt(this.playerPos.x, this.playerPos.z);
    this.snapCamera();
    if (this.state.camMode === 3) {
      this.world.player.visible = false;
      this.fpsHands.setVisible(true);
    } else {
      this.world.player.visible = true;
      this.fpsHands.setVisible(false);
    }

    this.world.truck.visible = false;
    this.truckState.mode = 'wait';
    this.truckState.t = 9999;

    this.world.spawnCars(day === 1 ? 4 : day === 6 ? 6 : 5, false);
    this.world.spawnBikes(day === 1 ? 3 : 4, false, 4);

    this.applyStoryAtmosphere(false, day === 6);
    this.audio.unlock();
    this.audio.setRainNoise(day === 6 && this.audio.soundOn);
    this.cb.onPauseChange(false);
    this.emitHud(true);
    this.emitStoryHud(true);

    const introDialogue: Record<DayId, string> = {
      1: 'd1_mom_intro',
      2: 'd2_intro',
      3: 'd3_intro',
      4: 'd4_intro',
      5: 'd5_intro',
      6: 'd6_intro',
      7: 'd7_intro',
    };
    window.setTimeout(() => {
      if (!this.destroyed && this.story.active && this.state.playing) {
        this.openDialogueNode(introDialogue[day]);
      }
    }, 250);
  }

  private applyMap2NightAtmosphere(): void {
    this.world.setMap2NightMode(true, true);
    this.world.scene.background = this.world.skyTexMap2;
    this.world.scene.fog = new THREE.Fog(0x050a18, 58, 156);
    this.world.hemi.intensity = 0.14;
    this.world.hemi.color.setHex(0x3b5998);
    this.world.sun.intensity = 0.14;
    this.world.sun.color.setHex(0x7ba4eb);
    this.world.fill.intensity = 0.04;
    this.world.scene.environmentIntensity = 0.09;
    this.world.rain.visible = false;
    this.world.setVehicleNightLights(true);
    (this.world.sunGlow.material as THREE.SpriteMaterial).opacity = 0;
    (this.world.motes.material as THREE.PointsMaterial).opacity = 0.2;
    this.world.storyLayer.setHeadlightOn(false);
    this.fpsHands.syncBikeVisuals({ headlightOn: false });
  }

  private applyStoryAtmosphere(dusk: boolean, rain = false): void {
    this.story.isDusk = dusk;
    this.story.isRaining = rain;
    // Only Map 2 (Classic L4-5 & Free Roam Map 2) is night; Story Mode runs in daylight with school gate open
    this.world.setMap2NightMode(false, false);
    if (rain) {
      this.world.scene.background = this.world.skyTexRain;
      this.world.scene.fog = new THREE.Fog(0x7d99b5, 42, 118);
      this.world.hemi.intensity = 0.48;
      this.world.hemi.color.setHex(0xa8c6e8);
      this.world.sun.intensity = 0.55;
      this.world.sun.color.setHex(0xffe0ae);
      this.world.fill.intensity = 0.2;
      this.world.scene.environmentIntensity = 0.34;
      this.world.rain.visible = true;
      this.world.setVehicleNightLights(true);
      (this.world.sunGlow.material as THREE.SpriteMaterial).opacity = 0.15;
      (this.world.motes.material as THREE.PointsMaterial).opacity = 0.12;
      const lampOn = this.story.transportMode === 'bike';
      this.world.storyLayer.setHeadlightOn(lampOn);
      this.fpsHands.syncBikeVisuals({ headlightOn: lampOn });
    } else if (dusk) {
      if (!this.skyTexDusk) {
        const c = document.createElement('canvas');
        c.width = 2;
        c.height = 256;
        const g2 = c.getContext('2d')!;
        const gr = g2.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#312e81');
        gr.addColorStop(0.55, '#c2410c');
        gr.addColorStop(1, '#fde68a');
        g2.fillStyle = gr;
        g2.fillRect(0, 0, 2, 256);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        this.skyTexDusk = t;
      }
      this.world.scene.background = this.skyTexDusk;
      this.world.scene.fog = new THREE.Fog(0x8e6058, 46, 126);
      this.world.hemi.intensity = 0.52;
      this.world.hemi.color.setHex(0xd8ccf8);
      this.world.sun.intensity = 0.72;
      this.world.sun.color.setHex(0xffb57a);
      this.world.fill.intensity = 0.16;
      this.world.scene.environmentIntensity = 0.32;
      this.world.rain.visible = false;
      this.world.setVehicleNightLights(true);
      (this.world.sunGlow.material as THREE.SpriteMaterial).opacity = 0.35;
      (this.world.motes.material as THREE.PointsMaterial).opacity = 0.28;
      const lampOn = this.story.transportMode === 'bike';
      this.world.storyLayer.setHeadlightOn(lampOn);
      this.fpsHands.syncBikeVisuals({ headlightOn: lampOn });
    } else {
      this.world.scene.background = this.world.skyTexDay;
      this.world.scene.fog = new THREE.Fog(0xb8dcf5, 44, 128);
      this.world.hemi.intensity = 0.85;
      this.world.hemi.color.setHex(0xd6ecff);
      this.world.sun.intensity = 1.35;
      this.world.sun.color.setHex(0xffe0ae);
      this.world.fill.intensity = 0.3;
      this.world.scene.environmentIntensity = 0.55;
      this.world.rain.visible = false;
      this.world.setVehicleNightLights(false);
      (this.world.sunGlow.material as THREE.SpriteMaterial).opacity = 0.85;
      (this.world.motes.material as THREE.PointsMaterial).opacity = 0.45;
      this.world.storyLayer.setHeadlightOn(false);
      this.fpsHands.syncBikeVisuals({ headlightOn: false });
    }
  }

  private openDialogueNode(nodeId: string): void {
    if (!STORY_DIALOGUES[nodeId]) return;
    this.releaseAllControls();
    this.releaseCrosshairAim();
    this.setPaused(true);
    this.cb.onStoryDialogue?.(nodeId);
  }

  private openMiniGame(gameId: MiniGameId): void {
    this.releaseAllControls();
    this.releaseCrosshairAim();
    this.setPaused(true);
    this.cb.onStoryMiniGame?.(gameId);
  }

  private adjustStoryPoints(safetyDelta: number, coinsDelta = 0, floatLabel?: string): void {
    this.story.daySafetyPoints = Math.max(0, this.story.daySafetyPoints + safetyDelta);
    this.story.totalSafetyPoints = Math.max(0, this.story.totalSafetyPoints + safetyDelta);
    if (coinsDelta > 0) {
      this.story.dayCoinsEarned += coinsDelta;
      this.story.totalCoins += coinsDelta;
      this.audio.sndCoin();
    }
    if (safetyDelta < 0) {
      this.story.mistakes++;
    }
    if (floatLabel) {
      this.cb.onFloatScore(floatLabel);
    } else if (safetyDelta !== 0) {
      this.cb.onFloatScore(`${safetyDelta >= 0 ? '+' : ''}${safetyDelta} Điểm An Toàn`);
    }
    this.emitStoryHud(true);
  }

  private unlockStoryBadge(badgeId: string): void {
    if (!this.story.unlockedBadges.has(badgeId)) {
      this.story.unlockedBadges.add(badgeId);
      this.story.newBadges.push(badgeId);
    }
  }

  private unlockStorySign(signId: string): void {
    if (!this.story.unlockedSigns.has(signId)) {
      this.story.unlockedSigns.add(signId);
      this.story.newSigns.push(signId);
    }
  }

  private updateMainQuestObjective(text: string, target?: { x: number; z: number }): void {
    if (!this.story.mainQuest) return;
    this.story.mainQuest = {
      ...this.story.mainQuest,
      objectiveText: text,
      targetPos: target,
    };
    this.emitStoryHud(true);
  }

  public getNearestInteractPrompt(): { id: string; label: string; sublabel?: string } | null {
    if (!this.story.active || !this.state.playing || this.state.paused) return null;
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    const dist = (tx: number, tz: number) => Math.hypot(x - tx, z - tz);

    if (this.story.day === 2) {
      const atBakeryZone = dist(STORY_LOCATIONS.bakeryPark.x, STORY_LOCATIONS.bakeryPark.z) <= 1.85;
      const atMarketZone = dist(STORY_LOCATIONS.marketPark.x, STORY_LOCATIONS.marketPark.z) <= 1.85;
      if (atBakeryZone) {
        if (this.story.transportMode === 'bike') {
          return { id: 'park_bakery', label: 'Dựng xe vào bãi (E)', sublabel: 'Tiệm bánh mì cô Ba' };
        }
        if (this.story.parkedAt === 'bakery' && this.story.hasBread) {
          return { id: 'mount_bakery', label: 'Lấy xe đạp tiếp tục (E)', sublabel: 'Đi chợ Dì Sáu' };
        }
      }
      if (atMarketZone) {
        if (this.story.transportMode === 'bike' && this.story.hasBread) {
          return { id: 'park_market', label: 'Dựng xe vào bãi (E)', sublabel: 'Chợ Dì Sáu' };
        }
        if (this.story.parkedAt === 'market' && this.story.basketPacked) {
          return { id: 'mount_market', label: 'Lấy xe đạp về nhà (E)', sublabel: 'Bật đèn chập tối' };
        }
      }
      if (
        this.story.transportMode === 'walk' &&
        !this.story.hasBread &&
        dist(STORY_LOCATIONS.coBa.x, STORY_LOCATIONS.coBa.z) <= 2.3
      ) {
        return { id: 'talk_co_ba', label: 'Mua bánh mì cùng Cô Ba (E)' };
      }
      if (
        this.story.transportMode === 'walk' &&
        this.story.hasBread &&
        !this.story.hasMeat &&
        dist(STORY_LOCATIONS.diSau.x, STORY_LOCATIONS.diSau.z) <= 2.4
      ) {
        return { id: 'talk_di_sau', label: 'Chọn thịt tươi cùng Dì Sáu (E)' };
      }
      if (
        this.story.transportMode === 'bike' &&
        this.story.basketPacked &&
        !this.story.wrongWayTested &&
        dist(STORY_LOCATIONS.thanTocDay2.x, STORY_LOCATIONS.thanTocDay2.z) <= 2.6
      ) {
        return { id: 'talk_than_toc_d2', label: 'Nói chuyện với Thần Tốc (E)' };
      }
      if (this.story.phoneCallActive) {
        const safeStopped = !this.onRoad(x, z) && Math.hypot(this.velX, this.velZ) < 0.3;
        return {
          id: 'answer_phone',
          label: safeStopped ? '📞 Nghe điện thoại của Mẹ (E)' : '📞 Tấp lề & dừng hẳn rồi bấm E',
        };
      }
    }

    if (this.story.day === 1) {
      if (!this.story.helmetFound && dist(STORY_LOCATIONS.lostHelmet.x, STORY_LOCATIONS.lostHelmet.z) <= 2.0) {
        return { id: 'pickup_helmet', label: 'Nhặt mũ bảo hiểm thất lạc (E)' };
      }
      if (!this.story.binHelped && dist(STORY_LOCATIONS.beBin.x, STORY_LOCATIONS.beBin.z) <= 2.2) {
        return { id: 'talk_be_bin', label: 'Giúp Bé Bin qua đường (E)' };
      }
      if (dist(STORY_LOCATIONS.coLan.x, STORY_LOCATIONS.coLan.z) <= 2.3) {
        return { id: 'talk_co_lan', label: 'Gặp Cô Lan CSGT (E)' };
      }
      if (
        !this.story.lightGameDone &&
        dist(STORY_LOCATIONS.thanTocDay1.x, STORY_LOCATIONS.thanTocDay1.z) <= 2.3
      ) {
        return { id: 'talk_than_toc_d1', label: 'Gặp Thần Tốc ở vạch đèn (E)' };
      }
    }

    if (this.story.day === 3) {
      if (!this.story.bikeChecked && dist(STORY_LOCATIONS.bacTu.x, STORY_LOCATIONS.bacTu.z) <= 2.6) {
        return { id: 'talk_bac_tu', label: 'Kiểm tra xe cùng Bác Tư (E)' };
      }
      if (this.story.bikeChecked && !this.story.turnSignaled && dist(STORY_LOCATIONS.thanTocDay3.x, STORY_LOCATIONS.thanTocDay3.z) <= 2.6) {
        return { id: 'talk_than_toc_d3', label: 'Nói chuyện với Thần Tốc (E)' };
      }
      if (this.story.bikeChecked && !this.story.bookstoreDone && dist(STORY_LOCATIONS.bookstoreFront.x, STORY_LOCATIONS.bookstoreFront.z) <= 2.6) {
        return { id: 'talk_bookstore', label: 'Vào Nhà Sách ghép biển báo (E)' };
      }
    }

    if (this.story.day === 4) {
      if (!this.story.helmetFitted && dist(STORY_LOCATIONS.maiCourt.x, STORY_LOCATIONS.maiCourt.z) <= 2.6) {
        return { id: 'talk_mai_d4', label: 'Gặp bạn Mai chỉnh mũ bảo hiểm (E)' };
      }
      if (
        this.story.helmetFitted &&
        !this.story.ballSafetyDone &&
        (dist(STORY_LOCATIONS.ballCourt.x, STORY_LOCATIONS.ballCourt.z) <= 3.0 ||
          dist(STORY_LOCATIONS.maiCourt.x, STORY_LOCATIONS.maiCourt.z) <= 3.0 ||
          dist(STORY_LOCATIONS.ballEdge.x, STORY_LOCATIONS.ballEdge.z) <= 2.7)
      ) {
        return { id: 'talk_ball_d4', label: 'Đấu ván cờ vua cùng Mai (E)' };
      }
    }

    if (this.story.day === 5) {
      if (!this.story.busBoarded && dist(STORY_LOCATIONS.busStopPad.x, STORY_LOCATIONS.busStopPad.z) <= 2.6) {
        return { id: 'talk_bus_stop', label: 'Xếp hàng tại Trạm xe buýt (E)' };
      }
      if (this.story.busBoarded && !this.story.busBlindSpotDone) {
        for (const spot of BUS_BLIND_SPOTS) {
          if (!this.story.busBlindSpotsSeen.has(spot.id) && dist(spot.x, spot.z) <= 2.7) {
            if (this.state.camMode !== 3) {
              return {
                id: `fps_required:${spot.id}`,
                label: `Bấm phím V vào FPS để soi ${spot.label}`,
                sublabel: 'Hoặc bấm E để chuyển nhanh sang Góc nhìn thứ nhất (FPS)',
              };
            }
            return {
              id: `blind_spot:${spot.id}`,
              label: `Kiểm tra điểm mù: ${spot.label} (E)`,
              sublabel: `Đã soi ${this.story.busBlindSpotsSeen.size}/3 vị trí quanh xe buýt`,
            };
          }
        }
      }
      if (this.story.busBlindSpotDone && !this.story.baNgoaiVisited && dist(STORY_LOCATIONS.baNgoai.x, STORY_LOCATIONS.baNgoai.z) <= 2.8) {
        return { id: 'talk_ba_ngoai', label: 'Thăm Bà ngoại (E)' };
      }
    }

    if (this.story.day === 6) {
      if (this.story.rainPrepDone && !this.story.binPickedUpDay6 && dist(STORY_LOCATIONS.binSchoolGate.x, STORY_LOCATIONS.binSchoolGate.z) <= 2.8) {
        return { id: 'pickup_bin_d6', label: 'Đón Bé Bin ở cổng trường (E)' };
      }
      if (this.story.binPickedUpDay6 && !this.story.rainEscortDone && dist(STORY_LOCATIONS.thanTocDay6.x, STORY_LOCATIONS.thanTocDay6.z) <= 2.8) {
        return { id: 'talk_than_toc_d6', label: 'Gặp Thần Tốc giữa trời mưa (E)' };
      }
    }

    if (this.story.day === 7) {
      if (!this.story.maiGreeted && dist(6.4 * MAP2_SCALE, -11.4 * MAP2_SCALE) <= 2.4) {
        return { id: 'talk_mai_d7', label: 'Nói chuyện với Mai trước giờ thi (E)' };
      }
      if (!this.story.festivalDebateDone && dist(STORY_LOCATIONS.thanTocDay7.x, STORY_LOCATIONS.thanTocDay7.z) <= 2.9) {
        return { id: 'talk_debate_d7', label: 'Tranh luận cuối cùng với Thần Tốc (E)' };
      }
    }

    // Check nearby traffic signposts
    for (const sp of this.world.storyLayer.signPosts) {
      if (!this.story.unlockedSigns.has(sp.signId) && dist(sp.x, sp.z) <= 2.1) {
        return { id: `sign:${sp.signId}`, label: `Đọc biển báo ${sp.label} (E)` };
      }
    }
    return null;
  }

  public storyInteract(): boolean {
    if (!this.story.active || !this.state.playing || this.state.paused) return false;
    this.audio.unlock();
    const prompt = this.getNearestInteractPrompt();

    if (this.story.day === 2 && this.story.phoneCallActive && (!prompt || prompt.id === 'answer_phone')) {
      this.answerPhoneCall();
      return true;
    }

    if (!prompt) {
      if (this.story.day === 2 && this.story.transportMode === 'bike') {
        this.adjustStoryPoints(-10, 0, '-10 điểm');
        this.cb.onToast('Hãy chạy vào ô ĐỖ XE ĐẠP xanh dương trước tiệm bánh hoặc chợ rồi mới xuống xe nhé!', 'warn', 3200);
      }
      return false;
    }

    if (prompt.id === 'pickup_helmet') {
      this.story.helmetFound = true;
      this.world.storyLayer.setLostHelmetVisible(false);
      const q = this.story.sideQuests.find((sq) => sq.id === 'd1_side_helmet');
      if (q && q.status !== 'completed') {
        q.status = 'completed';
        this.adjustStoryPoints(q.rewardSafetyPoints, q.rewardCoins, `+${q.rewardSafetyPoints} Điểm An Toàn 🪖`);
      }
      if (this.story.binHelped) this.unlockStoryBadge('badge_kind_friend');
      this.openDialogueNode('d1_helmet_found');
      return true;
    }
    if (prompt.id === 'talk_be_bin') {
      this.openDialogueNode('d1_be_bin');
      return true;
    }
    if (prompt.id === 'talk_co_lan') {
      this.openDialogueNode('d1_co_lan_crosswalk');
      return true;
    }
    if (prompt.id === 'talk_than_toc_d1') {
      this.openDialogueNode('d1_than_toc_tempt');
      return true;
    }
    if (prompt.id === 'park_bakery') {
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'bakery';
      this.velX = 0;
      this.velZ = 0;
      this.world.storyLayer.setBikeMounted(false, 'bakery');
      this.unlockStorySign('sign_bike_park');
      this.audio.sndGood();
      this.cb.onToast('Đã dựng xe gọn vào bãi đỗ! Vào nói chuyện với Cô Ba (E) nhé 🥖', 'good', 2800);
      this.updateMainQuestObjective('Nói chuyện với Cô Ba trước tiệm bánh mì', STORY_LOCATIONS.coBa);
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'mount_bakery') {
      this.story.transportMode = 'bike';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(true, 'none');
      this.audio.sndBikeBell();
      this.fpsHands.ringBell();
      this.fpsHands.syncBikeVisuals({ headlightOn: this.story.isDusk || this.story.isRaining });
      this.cb.onToast('Lên xe đạp thôi! Hướng về Chợ Dì Sáu ở khu Tây Bắc 🚲', 'good', 2800);
      this.updateMainQuestObjective('Đạp xe tới bãi đỗ Chợ Dì Sáu', STORY_LOCATIONS.marketPark);
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'talk_co_ba') {
      this.openDialogueNode('d2_co_ba');
      return true;
    }
    if (prompt.id === 'park_market') {
      this.story.transportMode = 'walk';
      this.story.parkedAt = 'market';
      this.velX = 0;
      this.velZ = 0;
      this.world.storyLayer.setBikeMounted(false, 'market');
      this.audio.sndGood();
      this.cb.onToast('Đã gửi xe gọn gàng! Đi bộ tránh xe đẩy hàng tới quầy Dì Sáu (E) nhé 🥩', 'good', 3000);
      this.updateMainQuestObjective('Tránh xe đẩy & gặp Dì Sáu tại quầy thịt', STORY_LOCATIONS.diSau);
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'talk_di_sau') {
      this.openDialogueNode('d2_di_sau');
      return true;
    }
    if (prompt.id === 'mount_market') {
      this.story.transportMode = 'bike';
      this.story.parkedAt = 'none';
      this.world.storyLayer.setBikeMounted(true, 'none');
      const lampOn = this.story.isDusk || this.story.isRaining;
      this.world.storyLayer.setHeadlightOn(lampOn);
      this.fpsHands.syncBikeVisuals({ headlightOn: lampOn });
      this.audio.sndBikeBell();
      this.fpsHands.ringBell();
      this.cb.onToast('Đèn xe đã bật! Cẩn thận đường chập tối về Nhà của An 🚲', 'good', 3000);
      this.updateMainQuestObjective('Chú ý Thần Tốc & chạy về Nhà của An', STORY_LOCATIONS.homeDoor);
      if (!this.story.wrongWayTested) {
        window.setTimeout(() => {
          if (!this.destroyed && this.story.active && this.story.day === 2 && !this.story.wrongWayTested) {
            this.openDialogueNode('d2_than_toc_wrongway');
          }
        }, 750);
      }
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'talk_than_toc_d2') {
      this.openDialogueNode('d2_than_toc_wrongway');
      return true;
    }
    if (prompt.id === 'talk_bac_tu') {
      this.openDialogueNode('d3_bac_tu');
      return true;
    }
    if (prompt.id === 'talk_than_toc_d3') {
      this.openDialogueNode('d3_than_toc_turn');
      return true;
    }
    if (prompt.id === 'talk_bookstore') {
      this.openDialogueNode('d3_bookstore');
      return true;
    }
    if (prompt.id === 'talk_mai_d4') {
      this.openDialogueNode('d4_mai_helmet');
      return true;
    }
    if (prompt.id === 'talk_ball_d4') {
      this.openDialogueNode('d4_than_toc_ball');
      return true;
    }
    if (prompt.id === 'talk_bus_stop') {
      this.openDialogueNode('d5_bus_stop');
      return true;
    }
    if (prompt.id.startsWith('fps_required:')) {
      this.setCameraMode(3);
      this.cb.onToast('👁️ Đã bật Góc nhìn thứ nhất (FPS)! Bấm E để soi điểm mù xe buýt!', 'good', 3000);
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id.startsWith('blind_spot:')) {
      const spotId = prompt.id.replace('blind_spot:', '');
      this.story.busBlindSpotsSeen.add(spotId);
      this.world.storyLayer.setBusBlindZoneVisible(true, this.story.busBlindSpotsSeen);
      this.audio.sndGood();
      this.adjustStoryPoints(15, 5, '+15 Điểm An Toàn 👁️');
      if (this.story.busBlindSpotsSeen.size >= BUS_BLIND_SPOTS.length) {
        this.cb.onToast('Đã soi đủ 3 điểm mù quanh xe buýt! Hãy xác nhận vùng nguy hiểm!', 'good', 2800);
        this.openMiniGame('day5_bus_blind_spot');
      } else {
        const nextSpot = BUS_BLIND_SPOTS.find((s) => !this.story.busBlindSpotsSeen.has(s.id));
        if (nextSpot) {
          this.updateMainQuestObjective(
            `Tiếp tục giữ FPS (V) soi điểm mù còn lại (${this.story.busBlindSpotsSeen.size}/3)`,
            { x: nextSpot.x, z: nextSpot.z },
          );
        }
        this.cb.onToast(
          `Đã quan sát góc khuất (${this.story.busBlindSpotsSeen.size}/3)! Di chuyển quanh xe buýt soi tiếp nhé!`,
          'good',
          2600,
        );
      }
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'talk_ba_ngoai') {
      this.openDialogueNode('d5_ba_ngoai');
      return true;
    }
    if (prompt.id === 'pickup_bin_d6') {
      this.story.binPickedUpDay6 = true;
      this.world.storyLayer.setBeBinPosition(-19.0 * MAP2_SCALE, -12.6 * MAP2_SCALE);
      this.audio.sndGood();
      this.adjustStoryPoints(25, 10, '+25 Điểm An Toàn 🌧️');
      this.updateMainQuestObjective('Đạp xe cẩn thận & phanh sớm qua đường trơn về Nhà của An', STORY_LOCATIONS.thanTocDay6);
      this.cb.onToast('Đã đón Bé Bin! Đường mưa trơn phanh trượt xa hơn — hãy đi chậm về nhà nhé!', 'good', 3400);
      this.emitStoryHud(true);
      return true;
    }
    if (prompt.id === 'talk_than_toc_d6') {
      this.openDialogueNode('d6_than_toc_rain');
      return true;
    }
    if (prompt.id === 'talk_mai_d7') {
      this.story.maiGreeted = true;
      const sq = this.story.sideQuests.find((q) => q.id === 'd7_side_greet_neighbors');
      if (sq && sq.status !== 'completed') {
        sq.status = 'completed';
        this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins, `+${sq.rewardSafetyPoints} Điểm An Toàn 🎒`);
      }
      this.openDialogueNode('d7_mai_cheer');
      return true;
    }
    if (prompt.id === 'talk_debate_d7') {
      this.openDialogueNode('d7_festival_showdown');
      return true;
    }
    if (prompt.id.startsWith('sign:')) {
      const signId = prompt.id.replace('sign:', '');
      this.unlockStorySign(signId);
      this.adjustStoryPoints(20, 5, '+20 Điểm An Toàn 📖');
      if (this.story.day === 3) {
        const sq = this.story.sideQuests.find((q) => q.id === 'd3_side_signs');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
      } else if (this.story.day === 4) {
        const sq = this.story.sideQuests.find((q) => q.id === 'd4_side_school_signs');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
      } else if (this.story.day === 5) {
        const sq = this.story.sideQuests.find((q) => q.id === 'd5_side_bus_sign');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
      } else if (this.story.day === 6) {
        const sq = this.story.sideQuests.find((q) => q.id === 'd6_side_slippery_sign');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
      } else if (this.story.day === 7) {
        const sq = this.story.sideQuests.find((q) => q.id === 'd7_side_all_signs');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
      }
      this.audio.sndGood();
      this.cb.onToast('Đã lưu biển báo mới vào Sổ tay biển báo! 📖', 'good', 2600);
      this.emitStoryHud(true);
      return true;
    }
    return false;
  }

  public answerPhoneCall(): void {
    if (!this.story.active || !this.story.phoneCallActive) return;
    const speed = Math.hypot(this.velX, this.velZ);
    const onRoadNow = this.onRoad(this.playerPos.x, this.playerPos.z);
    if (onRoadNow || speed >= 0.3) {
      this.adjustStoryPoints(-15, 0, '-15 Điểm An Toàn ⚠️');
      this.audio.sndDanger();
      this.openDialogueNode('d2_phone_tempt');
      return;
    }

    this.story.phoneCallActive = false;
    this.story.phoneCallDone = true;
    const sq = this.story.sideQuests.find((q) => q.id === 'd2_side_safe_phone');
    if (sq && sq.status !== 'completed') {
      sq.status = 'completed';
      this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins, `+${sq.rewardSafetyPoints} Điểm An Toàn 📵`);
    } else {
      this.adjustStoryPoints(40, 15);
    }
    this.unlockStoryBadge('badge_safe_caller');
    this.audio.sndGood();
    this.cb.onToast('Mẹ dặn: "Ghép thêm thịt ở chợ Dì Sáu rồi về nhé con!" — Rất ngoan khi dừng xe mới nghe máy 💛', 'good', 3800);
    this.emitStoryHud(true);
  }

  public applyDialogueChoice(choice: DialogueChoice): void {
    if (choice.isSafe) this.story.safeChoicesCount++;
    else this.story.thanTocChoicesCount++;

    this.adjustStoryPoints(choice.safetyDelta, choice.coinsDelta ?? 0);
    if (choice.action === 'help_bin_cross') {
      this.story.binHelped = true;
      const q = this.story.sideQuests.find((sq) => sq.id === 'd1_side_bin');
      if (q && q.status !== 'completed') {
        q.status = 'completed';
        this.adjustStoryPoints(q.rewardSafetyPoints, q.rewardCoins, `+${q.rewardSafetyPoints} Điểm An Toàn 💛`);
      }
      this.world.storyLayer.setBeBinPosition(7.0 * MAP2_SCALE, -7.8 * MAP2_SCALE);
      if (this.story.helmetFound) this.unlockStoryBadge('badge_kind_friend');
    } else if (choice.action === 'start_minigame_crosswalk') {
      this.openMiniGame('day1_crosswalk');
      return;
    } else if (choice.action === 'start_minigame_light') {
      this.openMiniGame('day1_traffic_light');
      return;
    } else if (choice.action === 'start_minigame_bakery') {
      this.openMiniGame('day2_bakery');
      return;
    } else if (choice.action === 'start_minigame_meat') {
      this.openMiniGame('day2_meat_market');
      return;
    } else if (choice.action === 'start_minigame_evening') {
      this.story.wrongWayTested = true;
      this.unlockStorySign('sign_no_entry');
      this.openMiniGame('day2_evening_ride');
      return;
    } else if (choice.action === 'than_toc_tempt_day2_wrongway') {
      this.story.wrongWayTested = true;
      this.unlockStorySign('sign_no_entry');
    } else if (choice.action === 'start_minigame_bike_check') {
      this.openMiniGame('day3_bike_check');
      return;
    } else if (choice.action === 'start_minigame_turn_signal') {
      this.openMiniGame('day3_turn_signal');
      return;
    } else if (choice.action === 'than_toc_tempt_day3_bike') {
      this.story.turnSignaled = true;
      this.updateMainQuestObjective('Tới Nhà Sách phía Tây Nam & ghép biển báo (E)', STORY_LOCATIONS.bookstoreFront);
    } else if (choice.action === 'start_minigame_bookstore') {
      this.openMiniGame('day3_bookstore_match');
      return;
    } else if (choice.action === 'start_minigame_helmet_fit') {
      this.openMiniGame('day4_helmet_fit');
      return;
    } else if (choice.action === 'start_minigame_ball_safety' || choice.action === 'than_toc_tempt_day4_ball') {
      this.startDay4SeatCutscene();
      return;
    } else if (choice.action === 'start_minigame_bus_boarding') {
      this.openMiniGame('day5_bus_boarding');
      return;
    } else if (choice.action === 'start_minigame_bus_blind_spot') {
      this.openMiniGame('day5_bus_blind_spot');
      return;
    } else if (choice.action === 'than_toc_tempt_day5_bus') {
      this.openMiniGame('day5_bus_blind_spot');
      return;
    } else if (choice.action === 'visit_ba_ngoai') {
      this.story.baNgoaiVisited = true;
      this.completeStoryDay(5);
      return;
    } else if (choice.action === 'start_minigame_rain_prep') {
      this.openMiniGame('day6_rain_prep');
      return;
    } else if (choice.action === 'start_minigame_rain_escort') {
      this.openMiniGame('day6_rain_escort');
      return;
    } else if (choice.action === 'than_toc_tempt_day6_rain') {
      this.openMiniGame('day6_rain_escort');
      return;
    } else if (choice.action === 'start_minigame_debate') {
      this.openMiniGame('day7_than_toc_debate');
      return;
    }
    this.emitStoryHud(true);
  }

  private startDay4SeatCutscene(): void {
    this.releaseAllControls();
    this.releaseCrosshairAim();
    this.cb.onStoryDialogue?.(null);
    this.world.storyLayer.setDay4BallState(STORY_LOCATIONS.ballCourt.x, STORY_LOCATIONS.ballCourt.z, true);
    this.world.storyLayer.setDay4SeatedPose(true, true);
    this.story.day4SeatCutscene = {
      active: true,
      t: 0,
      startX: this.playerPos.x,
      startZ: this.playerPos.z,
      startAngle: this.playerAngle,
    };
    this.velX = 0;
    this.velZ = 0;
    this.world.player.visible = true;
    this.fpsHands.setVisible(false);
    this.setPaused(false);
    this.emitStoryHud(true);
  }

  public finishMiniGameEarly(gameId: MiniGameId): void {
    this.setPaused(false);
    if (gameId === 'day4_ball_safety') {
      this.story.day4SeatCutscene.active = false;
      this.world.playerLimbs.legL.rotation.x = 0;
      this.world.playerLimbs.legR.rotation.x = 0;
      this.world.playerLimbs.armL.rotation.x = 0;
      this.world.playerLimbs.armR.rotation.x = 0;
      this.playerPos.x = STORY_LOCATIONS.ballCourt.x;
      this.playerPos.z = STORY_LOCATIONS.ballCourt.z + 1.28;
      this.playerAngle = Math.PI;
      this.world.player.position.set(this.playerPos.x, 0.16, this.playerPos.z);
      this.world.player.rotation.y = this.playerAngle;
      if (this.state.camMode === 3) {
        this.world.player.visible = false;
        this.fpsHands.setVisible(true);
      } else {
        this.world.player.visible = true;
        this.fpsHands.setVisible(false);
      }
      this.snapCamera();
    }
    this.emitStoryHud(true);
  }

  public finishDialogueOverlay(): void {
    if (this.story.day4SeatCutscene.active) return;
    this.setPaused(false);
    this.emitStoryHud(true);
  }

  public completeStoryMiniGame(gameId: MiniGameId, res: StoryMiniGameResult): void {
    this.setPaused(false);
    this.adjustStoryPoints(res.safetyDelta, res.coins);

    if (gameId === 'day1_crosswalk') {
      if (res.passed) {
        this.story.crosswalkGameDone = true;
        this.unlockStorySign('sign_crosswalk');
        this.unlockStoryBadge('badge_first_cross');
        this.story.phase = 'traffic_light_challenge';
        this.updateMainQuestObjective('Gặp Thần Tốc / Vượt thử thách Đèn tín hiệu', STORY_LOCATIONS.thanTocDay1);
        window.setTimeout(() => {
          if (!this.destroyed && this.story.active && this.story.day === 1 && !this.story.lightGameDone) {
            this.openDialogueNode('d1_than_toc_tempt');
          }
        }, 450);
      }
    } else if (gameId === 'day1_traffic_light') {
      if (res.passed) {
        this.story.lightGameDone = true;
        this.unlockStorySign('sign_ped_light');
        this.unlockStorySign('sign_stop');
        this.unlockStorySign('sign_blind_spot');
        this.story.phase = 'go_to_school_gate';
        this.updateMainQuestObjective('Qua vạch kẻ trắng & tới Cổng trường', { x: 8.8 * MAP2_SCALE, z: -9.0 * MAP2_SCALE });
        this.cb.onToast('Tuyệt vời! Giờ hãy đi bộ qua vạch kẻ trắng tới Cổng Trường nhé 🏫', 'good', 3400);
      }
    } else if (gameId === 'day2_bakery') {
      if (res.passed) {
        this.story.hasBread = true;
        this.world.storyLayer.setBasketItems(true, this.story.hasMeat, this.story.basketPacked);
        this.fpsHands.syncBikeVisuals({
          hasBread: true,
          hasMeat: this.story.hasMeat,
          basketPacked: this.story.basketPacked,
        });
        const sq = this.story.sideQuests.find((q) => q.id === 'd2_side_bread_etiquette');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
        this.updateMainQuestObjective('Quay ra bãi đỗ lấy xe đạp (E) & đi Chợ Dì Sáu', STORY_LOCATIONS.bakeryPark);
        this.cb.onToast('Mua bánh mì xong rồi! Ra bãi lấy xe đạp (E) để tới Chợ Dì Sáu 🥖', 'good', 3200);
      }
    } else if (gameId === 'day2_meat_market') {
      if (res.passed) {
        this.story.hasMeat = true;
        this.world.storyLayer.setBasketItems(this.story.hasBread, true, false);
        this.fpsHands.syncBikeVisuals({
          hasBread: this.story.hasBread,
          hasMeat: true,
          basketPacked: false,
        });
        this.openMiniGame('day2_basket_pack');
        return;
      }
    } else if (gameId === 'day2_basket_pack') {
      if (res.passed) {
        this.story.basketPacked = true;
        this.world.storyLayer.setBasketItems(this.story.hasBread, this.story.hasMeat, true);
        this.fpsHands.syncBikeVisuals({
          hasBread: this.story.hasBread,
          hasMeat: this.story.hasMeat,
          basketPacked: true,
        });
        this.unlockStoryBadge('badge_smart_shopper');
        this.applyStoryAtmosphere(true);
        this.updateMainQuestObjective('Quay lại bãi đỗ lấy xe đạp (E) — Trời sắp tối!', STORY_LOCATIONS.marketPark);
        this.cb.onToast('Giỏ xe cân bằng & không che đèn! Lấy xe ở bãi đỗ để về Nhà của An 🌆', 'good', 3600);
      }
    } else if (gameId === 'day2_evening_ride') {
      if (res.passed) {
        this.story.eveningRideDone = true;
        this.unlockStoryBadge('badge_night_rider');
        this.playerPos.x = -19.2 * MAP2_SCALE;
        this.playerPos.z = -11.2 * MAP2_SCALE;
        this.snapCamera();
        this.completeStoryDay(2);
        return;
      }
    } else if (gameId === 'day3_bike_check') {
      if (res.passed) {
        this.story.bikeChecked = true;
        const sq = this.story.sideQuests.find((q) => q.id === 'd3_side_bike_check');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
        this.unlockStorySign('sign_intersection');
        this.updateMainQuestObjective('Gặp Thần Tốc & luyện Ra hiệu tay trước khi tới Nhà Sách', STORY_LOCATIONS.thanTocDay3);
        this.cb.onToast('Xe đạp đã kiểm tra an toàn! Giờ đạp tới gặp Thần Tốc trước Nhà Sách nhé 🔧', 'good', 3200);
      }
    } else if (gameId === 'day3_turn_signal') {
      if (res.passed) {
        this.story.turnSignaled = true;
        this.unlockStoryBadge('badge_bike_inspector');
        this.unlockStorySign('sign_no_bike');
        this.updateMainQuestObjective('Gặp Cô Lan trước Nhà Sách ghép đôi biển báo (E)', STORY_LOCATIONS.bookstoreFront);
        this.cb.onToast('Ra hiệu tay rất rõ ràng! Giờ ghé Nhà Sách ở ngay phía trước nhé 📖', 'good', 3200);
      }
    } else if (gameId === 'day3_bookstore_match') {
      if (res.passed) {
        this.story.bookstoreDone = true;
        this.unlockStorySign('sign_no_pedestrian');
        this.unlockStoryBadge('badge_sign_collector');
        this.completeStoryDay(3);
        return;
      }
    } else if (gameId === 'day4_helmet_fit') {
      if (res.passed) {
        this.story.helmetFitted = true;
        this.world.storyLayer.playerHelmetMesh.visible = true;
        this.world.storyLayer.setDay4BallState(STORY_LOCATIONS.ballCourt.x, STORY_LOCATIONS.ballCourt.z, true);
        this.world.storyLayer.setDay4SeatedPose(true, false);
        const sq = this.story.sideQuests.find((q) => q.id === 'd4_side_helmet_fit');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
        this.unlockStoryBadge('badge_helmet_pro');
        this.unlockStorySign('sign_school_zone');
        this.updateMainQuestObjective('Bàn cờ đã sẵn sàng! Bấm E ngồi vào bàn đấu cờ vua với Mai', STORY_LOCATIONS.ballCourt);
        this.cb.onToast('Đội mũ chuẩn 2 ngón tay rồi! Mai đã ngồi vào bàn cờ chờ bạn (bấm E) ♟️', 'good', 3400);
      }
    } else if (gameId === 'day4_ball_safety') {
      this.story.day4SeatCutscene.active = false;
      this.world.playerLimbs.legL.rotation.x = 0;
      this.world.playerLimbs.legR.rotation.x = 0;
      this.world.playerLimbs.armL.rotation.x = 0;
      this.world.playerLimbs.armR.rotation.x = 0;
      this.world.player.position.y = 0.16;
      if (this.state.camMode === 3) {
        this.world.player.visible = false;
        this.fpsHands.setVisible(true);
      }
      if (res.passed) {
        this.story.ballSafetyDone = true;
        this.unlockStorySign('sign_yield');
        this.unlockStoryBadge('badge_no_chase_ball');
        this.completeStoryDay(4);
        return;
      }
    } else if (gameId === 'day5_bus_boarding') {
      if (res.passed) {
        this.story.busBoarded = true;
        this.unlockStorySign('sign_bus_stop');
        this.unlockStoryBadge('badge_bus_etiquette');
        this.world.storyLayer.setBusBlindZoneVisible(true, this.story.busBlindSpotsSeen);
        this.updateMainQuestObjective(
          'Bấm phím V vào Góc nhìn 1 (FPS) & soi 3 vùng điểm mù quanh xe buýt!',
          { x: BUS_BLIND_SPOTS[0].x, z: BUS_BLIND_SPOTS[0].z },
        );
        this.cb.onToast('Lên xuống xe buýt văn minh! Giờ hãy bấm V bật FPS và soi 3 điểm mù quanh xe buýt 🚌', 'good', 4000);
      }
    } else if (gameId === 'day5_bus_blind_spot') {
      if (res.passed) {
        this.story.busBlindSpotDone = true;
        this.world.storyLayer.setBusBlindZoneVisible(false, this.story.busBlindSpotsSeen);
        const sq = this.story.sideQuests.find((q) => q.id === 'd5_side_blind_spot_fps');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
        this.unlockStoryBadge('badge_blind_spot_eye');
        this.unlockStorySign('sign_roundabout');
        this.updateMainQuestObjective('Đi đúng vạch qua đường sang Nhà Bà ngoại (Đông Nam)', STORY_LOCATIONS.baNgoai);
        this.cb.onToast('Tuyệt vời! Giờ đi qua đường an toàn tới Nhà Bà ngoại ở góc Đông Nam nhé 🏡', 'good', 3600);
      }
    } else if (gameId === 'day6_rain_prep') {
      if (res.passed) {
        this.story.rainPrepDone = true;
        this.story.rainGearEquipped = true;
        this.world.storyLayer.setRaincoatVisible(true);
        const sq = this.story.sideQuests.find((q) => q.id === 'd6_side_rain_prep');
        if (sq && sq.status !== 'completed') {
          sq.status = 'completed';
          this.adjustStoryPoints(sq.rewardSafetyPoints, sq.rewardCoins);
        }
        this.unlockStoryBadge('badge_rain_ready');
        this.unlockStorySign('sign_slippery');
        this.updateMainQuestObjective('Đạp xe cẩn thận (phanh sớm!) tới Cổng trường đón Bé Bin', STORY_LOCATIONS.binSchoolGate);
        this.cb.onToast('Đã mặc áo mưa gọn sáng màu! Lưu ý: đường ướt phanh trượt xa hơn nhé 🌧️', 'good', 3800);
      }
    } else if (gameId === 'day6_rain_escort') {
      if (res.passed) {
        this.story.rainEscortDone = true;
        this.unlockStoryBadge('badge_rain_guardian');
        this.playerPos.x = STORY_LOCATIONS.homeDoor.x;
        this.playerPos.z = STORY_LOCATIONS.homeDoor.z + 1.1;
        this.snapCamera();
        this.completeStoryDay(6);
        return;
      }
    } else if (gameId === 'day7_than_toc_debate') {
      if (res.passed) {
        this.story.festivalDebateDone = true;
        this.unlockStoryBadge('badge_safety_ambassador');
        this.completeStoryDay(7);
        return;
      }
    }
    this.emitStoryHud(true);
  }

  private completeStoryDay(day: DayId): void {
    if (!this.story.active || this.state.finished) return;
    this.state.finished = true;
    this.state.playing = false;
    this.setPaused(true);

    if (this.story.mainQuest && this.story.mainQuest.status !== 'completed') {
      this.story.mainQuest.status = 'completed';
      this.adjustStoryPoints(this.story.mainQuest.rewardSafetyPoints, this.story.mainQuest.rewardCoins);
    }

    const doneSide = this.story.sideQuests.filter((q) => q.status === 'completed').length;
    const totalSide = this.story.sideQuests.length;
    let stars = 3;
    if (this.story.mistakes >= 2) stars--;
    if (this.story.mistakes >= 4 || doneSide === 0) stars--;
    stars = Math.max(1, Math.min(3, stars));

    const momMessages: Record<DayId, string> = {
      1: 'Mẹ tự hào về An lắm! Ngày đầu tiên con đã biết nhìn Trái–Phải–Trái, chờ đèn xanh và giúp đỡ bé Bin.',
      2: 'Bánh mì còn nóng và thịt tươi ngon quá! Tuyệt vời nhất là con biết tấp lề dừng hẳn mới nghe điện thoại của mẹ và bật đèn lúc chập tối.',
      3: 'Xe đạp được kiểm tra kỹ càng và con còn nhớ bao nhiêu biển báo giao thông mới từ Nhà Sách nữa — giỏi quá!',
      4: 'Con biết chỉnh mũ chuẩn 2 ngón tay và giữ bình tĩnh quan sát kỹ qua ván cờ vua cùng Mai — mẹ yên tâm lắm!',
      5: 'Bà ngoại khen An đi xe buýt rất văn minh, lại biết bật góc nhìn thứ nhất tìm điểm mù để tránh xa mũi và hông xe to!',
      6: 'Ngoài trời mưa to đường trơn thế mà hai anh em vẫn mặc áo mưa gọn sáng màu, phanh sớm về nhà an toàn. Tuyệt vời!',
      7: 'Bảy ngày vừa qua con đã trưởng thành thật nhiều! Về nhà an toàn mỗi ngày chính là phần thưởng lớn nhất của cả gia đình mình!',
    };

    const ending =
      day === 7
        ? computeSevenDayEnding({
            safeChoicesCount: this.story.safeChoicesCount,
            thanTocChoicesCount: this.story.thanTocChoicesCount,
            totalSafetyPoints: this.story.totalSafetyPoints,
            unlockedBadgesCount: this.story.unlockedBadges.size,
            unlockedSignsCount: this.story.unlockedSigns.size,
            mistakesToday: this.story.mistakes,
          })
        : undefined;

    this.audio.sndFanfare();
    const meta = STORY_DAYS.find((d) => d.day === day);
    const summary: DaySummaryData = {
      day,
      dayTitle: meta?.title ?? `Ngày ${day}`,
      stars,
      safetyPointsEarned: this.story.daySafetyPoints,
      totalSafetyPoints: this.story.totalSafetyPoints,
      coinsEarned: this.story.dayCoinsEarned,
      mistakes: this.story.mistakes,
      completedSideQuests: doneSide,
      totalSideQuests: totalSide,
      newBadges: [...this.story.newBadges],
      newSigns: [...this.story.newSigns],
      momMessage: momMessages[day],
      ending,
    };
    this.emitStoryHud(true);
    this.cb.onStoryDaySummary?.(summary);
  }

  private emitStoryHud(force = false): void {
    if (!this.cb.onStoryHudUpdate) return;
    const prompt = this.getNearestInteractPrompt();
    const speedMps = Math.hypot(this.velX, this.velZ);
    const bikeSpeedKmh = this.story.transportMode === 'bike' ? Math.round(speedMps * 3.6) : 0;
    const safeStopped = !this.onRoad(this.playerPos.x, this.playerPos.z) && speedMps < 0.3;
    const stars = Math.max(1, Math.min(3, 3 - Math.floor(this.story.mistakes / 2)));
    const meta = STORY_DAYS.find((d) => d.day === this.story.day);
    const snap: StoryHudSnapshot = {
      active: this.story.active,
      day: this.story.day,
      dayTitle: meta?.title ?? `Ngày ${this.story.day}`,
      phaseLabel: this.story.phase,
      safetyPoints: this.story.totalSafetyPoints,
      daySafetyPoints: this.story.daySafetyPoints,
      coins: this.story.totalCoins,
      stars,
      mistakes: this.story.mistakes,
      mainQuest: this.story.mainQuest
        ? {
            id: this.story.mainQuest.id,
            title: this.story.mainQuest.title,
            objectiveText: this.story.mainQuest.objectiveText,
            status: this.story.mainQuest.status,
          }
        : null,
      sideQuests: this.story.sideQuests.map((q) => ({
        id: q.id,
        title: q.title,
        objectiveText: q.objectiveText,
        status: q.status,
      })),
      interactPrompt: prompt,
      transportMode: this.story.transportMode,
      canToggleBike: Boolean(prompt && (prompt.id.startsWith('park_') || prompt.id.startsWith('mount_'))),
      bikeSpeedKmh,
      nearBikeZoneLabel: prompt?.id.includes('bakery')
        ? 'Bãi xe Bánh mì cô Ba'
        : prompt?.id.includes('market')
          ? 'Bãi xe Chợ Dì Sáu'
          : '',
      phoneCallActive: this.story.phoneCallActive,
      phoneCallStoppedSafe: safeStopped,
      hasBread: this.story.hasBread,
      hasMeat: this.story.hasMeat,
      basketPacked: this.story.basketPacked,
      isDusk: this.story.isDusk,
      isRaining: this.story.isRaining,
      rainGearEquipped: this.story.rainGearEquipped,
      blindSpotCheckedCount: this.story.busBlindSpotsSeen.size,
      dayTimeSec: Math.floor(this.state.time),
      unlockedSignsCount: this.story.unlockedSigns.size,
      totalSignsCount: TRAFFIC_SIGNS.length,
      unlockedBadgesCount: this.story.unlockedBadges.size,
    };
    const hash = JSON.stringify(snap);
    if (!force && hash === this._lastStoryHash) return;
    this._lastStoryHash = hash;
    this.cb.onStoryHudUpdate(snap);
  }

  public setPaused(paused: boolean): void {
    if (!this.state.playing) return;
    this.state.paused = paused;
    if (paused) {
      this.audio.setRainNoise(false);
      if (this.state.thunderTO) {
        window.clearTimeout(this.state.thunderTO);
        this.state.thunderTO = 0;
      }
      this.releaseAllControls();
      this.releaseCrosshairAim();
    }
    this.cb.onPauseChange(paused);
  }

  public resumeFromExplain(): void {
    this.audio.stopVehicleHitSfx();
    this.audio.unlock();
    this.state.paused = false;
    this.state.invuln = 2;
    this.snapCamera();
    if (this._afterResetToast) {
      this.cb.onToast(this._afterResetToast, '', 2500);
      this._afterResetToast = null;
    }
    this.emitHud(true);
  }

  public setCameraMode(mode: number): number {
    const nextMode = ((mode % 4) + 4) % 4;
    if (nextMode === this.state.camMode) return nextMode;

    this.camFromPos.copy(this.world.camera.position);
    this.camFromQuat.copy(this.world.camera.quaternion);
    this.world.camera.getWorldDirection(this.tmpDirV);
    this.camFromLook.copy(this.world.camera.position).addScaledVector(this.tmpDirV, 10);

    const enteringFps = nextMode === 3;
    if (enteringFps) {
      this.prevThirdPersonMode = this.state.camMode;
      this.rebuildActiveColliders();
      const pushed = pushOutOfObstacles(
        this.playerPos.x,
        this.playerPos.z,
        PLAYER_RADIUS_M,
        this.activeAabbs,
        this.activeCircles,
        this.activeBounds(),
        3,
      );
      this.playerPos.x = pushed.x;
      this.playerPos.z = pushed.z;
      this.fpsShake = createWalkCameraShakeState();
      this.fpsLatX = 0;
      this.fpsLatZ = 0;

      // Derive direction from player facing (or current view if close) so FPS opens looking down the path
      const derived = deriveYawPitchFromDirection(this.tmpDirV);
      this.fpsYaw = this.state.playing ? this.playerAngle + Math.PI : derived.yaw;
      this.fpsPitch = -0.05;
      this.fpsLookYawOffset = 0;

      this.world.camera.rotation.order = 'YXZ';
      this.world.player.visible = false;
      this.fpsHands.setVisible(true);
      this.state.camBlend = 0.35;
    } else {
      this.releaseCrosshairAim();
      this.world.camera.rotation.order = 'XYZ';
      this.fpsHands.setVisible(false);
      this.world.player.visible = true;
      this.fpsShake = createWalkCameraShakeState();
      this.fpsLatX = 0;
      this.fpsLatZ = 0;
      this.state.camBlend = 0.4;
    }

    this.state.camMode = nextMode;
    this.emitHud(true);
    if (this.story.active) this.emitStoryHud(true);
    return this.state.camMode;
  }

  public toggleFirstPerson(): number {
    if (this.state.camMode === 3) {
      return this.setCameraMode(this.prevThirdPersonMode || 0);
    }
    return this.setCameraMode(3);
  }

  public cycleCamera(): number {
    return this.setCameraMode((this.state.camMode + 1) % 4);
  }

  public previewGate(): void {
    this.audio.unlock();
    this.state.gateViewT = 2;
  }

  public toggleSound(): boolean {
    this.audio.soundOn = !this.audio.soundOn;
    saveStoredSound(this.audio.soundOn);
    if (!this.audio.soundOn) {
      this.audio.stopVehicleHitSfx();
      this.audio.setRainNoise(false);
      if (this.audio.musicOn) this.audio.setMusic(false);
    } else {
      if (this.isRainingNow() && this.state.playing && !this.state.paused) {
        this.audio.setRainNoise(true);
      }
      this.audio.unlock();
    }
    return this.audio.soundOn;
  }

  public setVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, v));
    this.audio.syncVolume(clamped);
    saveStoredVolume(clamped);
  }

  public async loadMap2Glb(file: File): Promise<void> {
    await this.world.loadMap2Glb(file);
    if (this.state.playing && this.state.level === 5) {
      this.world.setMap2VisualMode(false);
    }
  }

  public async loadMap2GlbBuffer(buffer: ArrayBuffer): Promise<void> {
    await this.world.loadMap2GlbBuffer(buffer);
    if (this.state.playing && this.state.level === 5) {
      this.world.setMap2VisualMode(false);
    }
  }

  public setMap2VisualMode(useCustomGlb: boolean): void {
    this.world.setMap2VisualMode(useCustomGlb);
  }

  public clearMap2Glb(): void {
    this.world.clearMap2Glb();
  }

  public hasCustomMap2Glb(): boolean {
    return this.world.hasCustomMap2Glb();
  }

  public doLook(): void {
    if (!this.state.playing || this.state.paused || this.state.lookAnim > 0) return;
    this.audio.unlock();
    if (this.mapId === 2) {
      const S = MAP2_SCALE;
      const atCross1 =
        this.playerPos.x >= MAP2_SOUTH_STUB.x1 - 2.4 * S &&
        this.playerPos.x <= MAP2_SOUTH_STUB.x2 + 0.4 &&
        this.playerPos.z >= MAP2_CROSS1.z1 - 0.4 &&
        this.playerPos.z <= MAP2_CROSS1.z2 + 0.5;
      const atCross2 =
        (this.playerPos.x >= MAP2_CROSS2.x1 - 0.5 &&
          this.playerPos.x <= MAP2_CROSS2.x2 + 0.5 &&
          this.playerPos.z >= MAP2_EW_ROAD.z1 - 1.6 &&
          this.playerPos.z <= MAP2_EW_ROAD.z2 + 1.6) ||
        (this.playerPos.x >= MAP2_CROSS_CENTER.x1 - 0.45 &&
          this.playerPos.x <= MAP2_CROSS_CENTER.x2 + 0.45 &&
          this.playerPos.z >= MAP2_EW_ROAD.z1 - 1.6 &&
          this.playerPos.z <= MAP2_EW_ROAD.z2 + 1.6);
      const atNorthCross =
        this.story.active &&
        this.playerPos.x >= MAP2_NS_ROAD.x1 - 2.2 &&
        this.playerPos.x <= MAP2_NS_ROAD.x2 + 2.2 &&
        this.playerPos.z >= -5.4 * S &&
        this.playerPos.z <= MAP2_EW_ROAD.z1 + 1.4;
      if (atCross1 || atCross2 || atNorthCross) {
        this.state.lookAnim = 1.6;
        this.velX = 0;
        this.velZ = 0;
        this.state.lookFromSouth = atCross2;
        this.state.lookPending =
          (atCross1 && !this.story.active && this.state.stage <= 1 && !this.state.looked) ||
          (this.story.active && !this.state.looked);
        this.state.lookStepLabel = '👈 TRÁI…';
        if (!this.state.lookPending) this.cb.onToast('Em đang quan sát hai bên 👀', 'good', 2400);
        this.emitHud(true);
      } else {
        this.cb.onToast('Hãy đến gần vạch qua đường rồi bấm NHÌN (L) nhé!', '', 2400);
      }
      return;
    }

    const inZoneX = this.playerPos.x >= CROSS.x1 - 0.15 && this.playerPos.x <= CROSS.x2 + 0.15;
    const nearZoneX = this.playerPos.x > CROSS.x1 - 1.6 && this.playerPos.x < CROSS.x2 + 1.6;
    const southZ = this.playerPos.z > 7.4 && this.playerPos.z < 10.6;
    const northZ = this.playerPos.z < 2.6 && this.playerPos.z > 0;
    if ((southZ || northZ) && inZoneX) {
      this.state.lookAnim = 1.6;
      this.velX = 0;
      this.velZ = 0;
      this.state.lookFromSouth = southZ;
      this.state.lookPending = southZ && this.state.stage <= 1 && !this.state.looked;
      this.state.lookStepLabel = '👈 TRÁI…';
      if (!this.state.lookPending) this.cb.onToast('Em đang quan sát hai bên 👀', 'good', 2400);
      this.emitHud(true);
    } else if ((southZ || northZ) && nearZoneX) {
      this.cb.onToast('Đứng đúng vào giữa vạch kẻ trắng rồi bấm NHÌN nhé!', '', 2400);
    } else {
      this.cb.onToast('Hãy đến gần vạch qua đường (vòng tròn xanh) rồi bấm NHÌN nhé!', '', 2400);
    }
  }

  public finishQuiz(quizScore: number): void {
    this.state.quizScore = quizScore;
    this.state.quizDone = true;
    this.state.paused = false;
    this.showWin();
  }

  public addQuizPoint(): void {
    this.addPoints(50, 'điểm 🎓', 'quiz');
  }

  public starCount(): number {
    let s = 3;
    if (this.state.mistakes >= 1) s--;
    if (this.state.mistakes >= 3) s--;
    if (!this.state.looked) s--;
    if (this.state.truckTriggered && !this.state.waited) s--;
    return Math.max(1, Math.min(3, s));
  }

  private addPoints(n: number, label: string | null, kind?: string): void {
    this.state.points = Math.max(0, this.state.points + n);
    if (label) {
      this.cb.onFloatScore(`${n >= 0 ? '+' : ''}${n} ${label}`);
    }
    if (n > 0 && kind === 'quiz') this.audio.sndCoin();
    this.emitHud(true);
  }

  private showWin(): void {
    this.state.playing = false;
    this.state.finished = true;
    this.audio.setRainNoise(false);
    this.state.points += 300;
    const timeBonus = Math.max(0, 60 - Math.floor(this.state.time)) * 2;
    if (timeBonus > 0) this.state.points += timeBonus;

    const stars = this.starCount();
    const prevBest = this.bestScores[this.state.level] || 0;
    if (this.state.points > prevBest) {
      this.bestScores = { ...this.bestScores, [this.state.level]: this.state.points };
      saveBestScores(this.bestScores);
      this.cb.onBestUpdate(this.bestScores);
    }

    this.emitHud(true);
    this.audio.sndFanfare();
    this.cb.onWin({
      level: this.state.level,
      time: this.state.time,
      mistakes: this.state.mistakes,
      quizScore: this.state.quizScore,
      points: this.state.points,
      prevBest,
      stars,
      lookPoints: this.state.lookPoints,
      crossPoints: this.state.crossPoints,
      waitPoints: this.state.waitPoints,
      timeBonus,
      looked: this.state.looked,
      waited: this.state.waited,
      offRoadFault: this.state.offRoadFault,
      blindFault: this.state.blindFault,
    });
  }

  private inRect(x: number, z: number, r: RectBounds): boolean {
    return x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;
  }

  private onRoad(x: number, z: number): boolean {
    if (this.mapId === 2) {
      const onNorthBranch = x > MAP2_NS_ROAD.x1 && x < MAP2_NS_ROAD.x2 && z <= MAP2_EW_ROAD.z1;
      const onSouthStub = x > MAP2_SOUTH_STUB.x1 && x < MAP2_SOUTH_STUB.x2 && z >= MAP2_EW_ROAD.z2;
      const onBoulevard = z > MAP2_EW_ROAD.z1 && z < MAP2_EW_ROAD.z2;
      return onNorthBranch || onSouthStub || onBoulevard;
    }
    return z > ROAD.z1 && z < ROAD.z2;
  }

  private inCross(x: number, z = this.playerPos.z): boolean {
    if (this.mapId === 2) {
      const c1 =
        x >= MAP2_CROSS1.x1 - 0.25 &&
        x <= MAP2_CROSS1.x2 + 0.25 &&
        z >= MAP2_CROSS1.z1 - 0.25 &&
        z <= MAP2_CROSS1.z2 + 0.25;
      const c2 =
        x >= MAP2_CROSS2.x1 - 0.25 &&
        x <= MAP2_CROSS2.x2 + 0.25 &&
        z >= MAP2_CROSS2.z1 - 0.25 &&
        z <= MAP2_CROSS2.z2 + 0.25;
      const cCenter =
        x >= MAP2_CROSS_CENTER.x1 - 0.25 &&
        x <= MAP2_CROSS_CENTER.x2 + 0.25 &&
        z >= MAP2_CROSS_CENTER.z1 - 0.25 &&
        z <= MAP2_CROSS_CENTER.z2 + 0.25;
      const cNorth =
        x >= MAP2_NS_ROAD.x1 - 0.25 &&
        x <= MAP2_NS_ROAD.x2 + 0.25 &&
        z >= -4.5 * MAP2_SCALE &&
        z <= MAP2_EW_ROAD.z1;
      const cOuter = MAP2_OUTER_CROSSWALKS.some(
        (cw) => x >= cw.x1 - 0.25 && x <= cw.x2 + 0.25 && z >= cw.z1 - 0.25 && z <= cw.z2 + 0.25,
      );
      return c1 || c2 || cCenter || cNorth || cOuter;
    }
    return x >= CROSS.x1 - 0.15 && x <= CROSS.x2 + 0.15;
  }

  private pedIsGreen(): boolean {
    return this.world.pedLight.phase === 'green';
  }

  private truckDanger(): boolean {
    return (
      this.truckState.mode === 'warn' ||
      this.truckState.mode === 'exit' ||
      this.truckState.mode === 'turn'
    );
  }

  private inLookZone(): boolean {
    if (this.mapId === 2) {
      const S = MAP2_SCALE;
      const atCross1 =
        this.playerPos.x >= MAP2_SOUTH_STUB.x1 - 2.4 * S &&
        this.playerPos.x <= MAP2_SOUTH_STUB.x2 + 0.4 &&
        this.playerPos.z >= MAP2_CROSS1.z1 - 0.4 &&
        this.playerPos.z <= MAP2_CROSS1.z2 + 0.5;
      const atCross2 =
        (this.playerPos.x >= MAP2_CROSS2.x1 - 0.5 &&
          this.playerPos.x <= MAP2_CROSS2.x2 + 0.5 &&
          this.playerPos.z >= MAP2_EW_ROAD.z1 - 1.6 &&
          this.playerPos.z <= MAP2_EW_ROAD.z2 + 1.6) ||
        (this.playerPos.x >= MAP2_CROSS_CENTER.x1 - 0.45 &&
          this.playerPos.x <= MAP2_CROSS_CENTER.x2 + 0.45 &&
          this.playerPos.z >= MAP2_EW_ROAD.z1 - 1.6 &&
          this.playerPos.z <= MAP2_EW_ROAD.z2 + 1.6);
      const atNorthCross =
        this.story.active &&
        this.playerPos.x >= MAP2_NS_ROAD.x1 - 2.2 &&
        this.playerPos.x <= MAP2_NS_ROAD.x2 + 2.2 &&
        this.playerPos.z >= -5.4 * S &&
        this.playerPos.z <= MAP2_EW_ROAD.z1 + 1.4;
      return atCross1 || atCross2 || atNorthCross;
    }
    const zok = this.state.lookFromSouth
      ? this.playerPos.z > 7.4 && this.playerPos.z < 10.6
      : this.playerPos.z < 2.6 && this.playerPos.z > 0;
    return zok && this.playerPos.x >= CROSS.x1 - 0.15 && this.playerPos.x <= CROSS.x2 + 0.15;
  }

  private inBlindSpot(x: number, z: number): boolean {
    const dx = x - this.truckState.x;
    const dz = z - this.truckState.z;
    const c = Math.cos(this.truckState.angle);
    const s = Math.sin(this.truckState.angle);
    // R_y(-θ) matching visual blind-spot meshes
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (lz > 2.6 && lz < 6.0 && Math.abs(lx) < 1.15) return true;
    if (lx > 0.95 && lx < 3.6 && lz > -2.2 && lz < 2.4) return true;
    if (lx < -0.85 && lx > -2.6 && lz > -2.2 && lz < 2.4) return true;
    return false;
  }

  private nearPuddle(): boolean {
    for (let i = 0; i < this.world.puddles.length; i++) {
      const p = this.world.puddles[i];
      if (!p.visible) continue;
      const pdx = this.playerPos.x - p.position.x;
      const pdz = this.playerPos.z - p.position.z;
      if (pdx * pdx + pdz * pdz < 0.81) return true;
    }
    return false;
  }

  private guideTarget(): { x: number; z: number } {
    if (this.story.active) {
      return this.story.mainQuest?.targetPos ?? STORY_LOCATIONS.homeDoor;
    }
    if (this.mapId === 2) {
      const S = MAP2_SCALE;
      if (this.state.stage === 0) return { x: -0.9 * S, z: 16.8 * S };
      if (this.state.stage === 1)
        return this.state.looked ? { x: 4.9 * S, z: 16.8 * S } : { x: -0.9 * S, z: 16.8 * S };
      if (this.truckDanger() && this.playerPos.x < MAP2_DRIVE.x1) {
        return {
          x: (MAP2_WAIT_ZONE.x1 + MAP2_WAIT_ZONE.x2) / 2,
          z: (MAP2_WAIT_ZONE.z1 + MAP2_WAIT_ZONE.z2) / 2,
        };
      }
      if (!this.state.passedSite) {
        if (this.playerPos.x < 16.6 * S) return { x: 18.2 * S, z: 16.8 * S };
        return { x: 18.2 * S, z: 10.4 * S };
      }
      if (this.playerPos.z > MAP2_EW_ROAD.z1 - 0.1) return { x: 18.2 * S, z: -3.2 * S };
      return {
        x: (MAP2_GATE_ZONE.x1 + MAP2_GATE_ZONE.x2) / 2,
        z: (MAP2_GATE_ZONE.z1 + MAP2_GATE_ZONE.z2) / 2,
      };
    }

    if (this.state.stage === 0) return { x: CROSS.cx, z: 8.9 };
    if (this.state.stage === 1) return this.state.looked ? { x: CROSS.cx, z: 0.9 } : { x: CROSS.cx, z: 8.9 };
    if (this.truckDanger() && this.playerPos.x < DRIVE.x1) {
      return {
        x: (WAIT_ZONE.x1 + WAIT_ZONE.x2) / 2,
        z: (WAIT_ZONE.z1 + WAIT_ZONE.z2) / 2,
      };
    }
    return { x: 10.1, z: -2.2 };
  }

  private rebuildActiveColliders(): void {
    const truckParkActive =
      !this.story.active && (this.truckState.mode === 'wait' || this.truckState.mode === 'warn');
    const raw = this.world.obstacles;
    this.activeAabbs.length = 0;
    for (let i = 0; i < raw.length; i++) {
      const o = raw[i];
      if (o.truckPark && !truckParkActive) continue;
      if (o.gateClosed && !this.world.isSchoolGateClosed) continue;
      this.activeAabbs.push(o);
    }
    if (this.story.active) {
      const extra = this.world.storyLayer.getStoryObstacles(true, this.story.day);
      for (let i = 0; i < extra.length; i++) {
        this.activeAabbs.push(extra[i]);
      }
    }

    if (this.mapId === 2 && this.world.chunkManager) {
      const chunkObs = this.world.chunkManager.getNearbyObstacles(this.playerPos.x, this.playerPos.z);
      for (let i = 0; i < chunkObs.length; i++) {
        this.activeAabbs.push(chunkObs[i]);
      }
    }

    // Teacher + props + active moving truck as circular obstacles
    this.activeCircles.length = 0;
    for (let i = 0; i < this.world.staticCircles.length; i++) {
      this.activeCircles.push(this.world.staticCircles[i]);
    }
    if (this.mapId === 2 && this.world.chunkManager) {
      const chunkCirc = this.world.chunkManager.getNearbyCircles(this.playerPos.x, this.playerPos.z);
      for (let i = 0; i < chunkCirc.length; i++) {
        this.activeCircles.push(chunkCirc[i]);
      }
    }
    if (
      !this.story.active &&
      (this.truckState.mode === 'exit' ||
        this.truckState.mode === 'turn' ||
        this.truckState.mode === 'away')
    ) {
      this.activeCircles.push({ x: this.truckState.x, z: this.truckState.z, r: 1.6 });
    }
  }

  private moveWithAxisCollision(
    curX: number,
    curZ: number,
    dx: number,
    dz: number,
  ): { x: number; z: number } {
    this.rebuildActiveColliders();
    return resolveAxisSeparatedMovement(
      curX,
      curZ,
      dx,
      dz,
      PLAYER_RADIUS_M,
      this.activeAabbs,
      this.activeCircles,
      this.activeBounds(),
    );
  }

  private resetToSouthSidewalk(): void {
    if (this.mapId === 2) {
      this.playerPos.x = -0.9 * MAP2_SCALE;
      this.playerPos.z = 16.8 * MAP2_SCALE;
      this.state.waitDwell = 0;
      this.snapCamera();
      this._afterResetToast = 'Em đã về vạch qua đường ngã ba 🦓 Nhìn quanh rồi đi tiếp nhé!';
      return;
    }
    this.playerPos.x = CROSS.cx;
    this.playerPos.z = 8.9;
    this.state.waitDwell = 0;
    this.snapCamera();
    this._afterResetToast = 'Em đã về vạch qua đường phía Nam 🦓 Nhìn quanh rồi đi tiếp nhé!';
  }

  private resetToWaitZone(): void {
    const wz = this.activeWaitZone();
    this.playerPos.x = (wz.x1 + wz.x2) / 2;
    this.playerPos.z = (wz.z1 + wz.z2) / 2;
    this.state.waitDwell = 0;
    this.snapCamera();
    this._afterResetToast = 'Em đã về ô vàng chờ xe ✋ Đứng yên ở đây là an toàn!';
  }

  private resetToNorthSidewalk(): void {
    if (this.mapId === 2) {
      if (this.state.passedSite || this.playerPos.z <= MAP2_EW_ROAD.z2 + 0.5) {
        this.playerPos.x = 18.2 * MAP2_SCALE;
        this.playerPos.z = 10.3 * MAP2_SCALE;
        this.state.waitDwell = 0;
        this.snapCamera();
        this._afterResetToast = 'Em đã về mép vạch qua đường đại lộ 🦓 Chờ đèn xanh rồi qua nhé!';
      } else {
        this.playerPos.x = 4.9 * MAP2_SCALE;
        this.playerPos.z = 16.8 * MAP2_SCALE;
        this.state.waitDwell = 0;
        this.snapCamera();
        this._afterResetToast = 'Em đã về vỉa hè phía Đông Nam 🦓 Đi tiếp vòng qua công trình nhé!';
      }
      return;
    }
    this.playerPos.x = CROSS.cx;
    this.playerPos.z = 0.9;
    this.state.waitDwell = 0;
    this.snapCamera();
    this._afterResetToast = 'Em đã về vỉa hè phía Bắc 🦓 Đi dọc lối xanh dương tới cổng trường nhé!';
  }

  private addMistake(text: string, resetFn?: () => void, vehicleHit = false): void {
    this.state.mistakes++;
    this.addPoints(-50, 'điểm 😢');
    if (resetFn) resetFn();
    this.state.paused = true;
    this.state.shake = this.reducedMotion ? 0 : 0.55;
    if (!vehicleHit && this.vignetteEl) {
      this.vignetteEl.style.opacity = '1';
      window.setTimeout(() => {
        if (this.vignetteEl) this.vignetteEl.style.opacity = '0';
      }, 450);
    }
    if (vehicleHit) {
      this.audio.playVehicleHitSfx();
    } else {
      this.audio.sndDanger();
    }
    this.releaseAllControls();
    this.releaseCrosshairAim();
    this.emitHud(true);
    this.cb.onExplain(text, vehicleHit);
  }

  private nudgeToNearestMap2Sidewalk(x: number, z: number): void {
    const midSouth = (MAP2_SOUTH_STUB.x1 + MAP2_SOUTH_STUB.x2) / 2;
    const midNorth = (MAP2_NS_ROAD.x1 + MAP2_NS_ROAD.x2) / 2;
    const midEw = (MAP2_EW_ROAD.z1 + MAP2_EW_ROAD.z2) / 2;
    if (z >= MAP2_EW_ROAD.z2 - 0.1 && x > MAP2_SOUTH_STUB.x1 && x < MAP2_SOUTH_STUB.x2) {
      this.playerPos.x = x < midSouth ? MAP2_SOUTH_STUB.x1 - 0.65 : MAP2_SOUTH_STUB.x2 + 0.65;
    } else if (z <= MAP2_EW_ROAD.z1 + 0.1 && x > MAP2_NS_ROAD.x1 && x < MAP2_NS_ROAD.x2) {
      this.playerPos.x = x < midNorth ? MAP2_NS_ROAD.x1 - 0.65 : MAP2_NS_ROAD.x2 + 0.65;
    } else {
      this.playerPos.z = z > midEw ? MAP2_EW_ROAD.z2 + 0.65 : MAP2_EW_ROAD.z1 - 0.65;
      if (this.playerPos.z > MAP2_EW_ROAD.z2 && this.playerPos.x > MAP2_SOUTH_STUB.x1 && this.playerPos.x < MAP2_SOUTH_STUB.x2) {
        this.playerPos.x = this.playerPos.x < midSouth ? MAP2_SOUTH_STUB.x1 - 0.65 : MAP2_SOUTH_STUB.x2 + 0.65;
      }
      if (this.playerPos.z < MAP2_EW_ROAD.z1 && this.playerPos.x > MAP2_NS_ROAD.x1 && this.playerPos.x < MAP2_NS_ROAD.x2) {
        this.playerPos.x = this.playerPos.x < midNorth ? MAP2_NS_ROAD.x1 - 0.65 : MAP2_NS_ROAD.x2 + 0.65;
      }
    }
    this.velX = 0;
    this.velZ = 0;
  }

  private checkStage(): void {
    if (this.state.freeRoam) return;
    if (this.story.active) {
      if (this.story.day === 1) {
        if (this.inRect(this.playerPos.x, this.playerPos.z, MAP2_GATE_ZONE)) {
          this.completeStoryDay(1);
        }
      } else if (this.story.day === 2) {
        if (
          this.story.hasBread &&
          !this.story.phoneCallDone &&
          !this.story.phoneCallActive &&
          this.story.transportMode === 'bike' &&
          (this.playerPos.x > -10.5 * MAP2_SCALE || this.playerPos.z < 11.2 * MAP2_SCALE)
        ) {
          this.story.phoneCallActive = true;
          this.story.phoneRingCooldown = 3.2;
          this.audio.sndPhoneRing();
          this.cb.onToast('📞 Mẹ đang gọi! Tấp vào lề & dừng hẳn xe rồi bấm Nghe máy (E)!', 'warn', 4200);
          this.emitStoryHud(true);
        }
        const distHome = Math.hypot(
          this.playerPos.x - STORY_LOCATIONS.homeDoor.x,
          this.playerPos.z - STORY_LOCATIONS.homeDoor.z,
        );
        if (distHome < 2.6) {
          if (this.story.basketPacked && !this.story.eveningRideDone) {
            this.openMiniGame('day2_evening_ride');
          } else if (this.story.basketPacked && this.story.eveningRideDone) {
            this.completeStoryDay(2);
          }
        }
      } else if (this.story.day === 6 && this.story.binPickedUpDay6 && !this.story.rainEscortDone) {
        const distHome = Math.hypot(
          this.playerPos.x - STORY_LOCATIONS.homeDoor.x,
          this.playerPos.z - STORY_LOCATIONS.homeDoor.z,
        );
        if (distHome < 3.0) {
          this.openMiniGame('day6_rain_escort');
        }
      }
      return;
    }

    if (this.mapId === 2) {
      if (this.state.stage === 0) {
        if (
          this.playerPos.x >= MAP2_SOUTH_STUB.x1 - 2.4 * MAP2_SCALE &&
          this.playerPos.x <= MAP2_SOUTH_STUB.x1 + 0.2 &&
          this.playerPos.z >= MAP2_CROSS1.z1 - 0.35 &&
          this.playerPos.z <= MAP2_CROSS1.z2 + 0.45
        ) {
          this.state.stage = 1;
          this.state.objectiveStep = 2;
          this.state.objectiveText = 'Bấm NHÌN, chờ đèn xanh';
          this.state.lookPromptActive = true;
          this.cb.onToast(
            'Đã đến vạch qua đường ngã ba! Cô giáo đang trực ở đây. Hãy NHÌN trái – phải – trái trước khi qua 👀',
            '',
            4200,
          );
          this.emitHud(true);
        }
      } else if (this.state.stage === 1) {
        if (
          this.playerPos.x > MAP2_SOUTH_STUB.x2 + 0.15 &&
          this.playerPos.z >= MAP2_CROSS1.z1 - 0.35 &&
          this.playerPos.z <= MAP2_CROSS1.z2 + 0.45
        ) {
          this.state.stage = 2;
          if (!this.state.truckTriggered) {
            this.state.truckTriggered = true;
            this.state.truckCycleDone = false;
            this.truckState.x = MAP2_TRUCK_HOME.x;
            this.truckState.z = MAP2_TRUCK_HOME.z;
            this.truckState.angle = 0;
            this.world.truck.visible = true;
            this.truckState.mode = 'wait';
            this.truckState.t = 2.0;
          }
          this.state.crossPoints = 150;
          this.addPoints(150, 'điểm 🦓', 'cross');
          this.state.objectiveStep = 3;
          this.state.objectiveText = 'Đi tới cổng trường';
          this.state.lookPromptActive = false;
          this.cb.onToast(
            'Qua nhánh đường thành công! 🎉 Đi ngang qua công trình, chú ý ô vàng chờ xe tải nhé',
            'good',
            4000,
          );
          this.audio.sndGood();
          this.emitHud(true);
        }
      }

      if (
        this.state.stage === 2 &&
        !this.state.passedSite &&
        this.playerPos.x > 16.4 * MAP2_SCALE &&
        this.playerPos.z < 13.8 * MAP2_SCALE
      ) {
        if (!this.state.truckTriggered) {
          this.state.truckTriggered = true;
          this.state.truckCycleDone = false;
          this.truckState.x = MAP2_TRUCK_HOME.x;
          this.truckState.z = MAP2_TRUCK_HOME.z;
          this.truckState.angle = 0;
          this.world.truck.visible = true;
          this.truckState.mode = 'wait';
          this.truckState.t = 0.8;
        }
        this.state.passedSite = true;
        this.cb.onToast(
          'Đã vòng qua khu công trình an toàn! Giờ qua vạch trắng đại lộ tới Cổng trường 🏫',
          'good',
          3400,
        );
        this.emitHud(true);
      }
      return;
    }

    if (this.state.stage === 0) {
      if (this.playerPos.z > 7.6 && this.playerPos.z < 10.8 && this.inCross(this.playerPos.x)) {
        this.state.stage = 1;
        this.state.objectiveStep = 2;
        this.state.objectiveText = 'Bấm NHÌN, chờ đèn xanh';
        this.state.lookPromptActive = true;
        this.cb.onToast(
          'Đã đến vạch qua đường! Cô giáo đang trực ở đây. Hãy NHÌN trái – phải – trái trước khi qua 👀',
          '',
          4200,
        );
        this.emitHud(true);
      }
    } else if (this.state.stage === 1) {
      if (this.playerPos.z < ROAD.z1 - 0.15 && this.inCross(this.playerPos.x)) {
        this.state.stage = 2;
        if (!this.state.truckTriggered) {
          this.state.truckTriggered = true;
          this.state.truckCycleDone = false;
          this.truckState.x = TRUCK_HOME.x;
          this.truckState.z = TRUCK_HOME.z;
          this.truckState.angle = 0;
          this.world.truck.visible = true;
          this.truckState.mode = 'wait';
          this.truckState.t = 2;
        }
        this.state.crossPoints = 150;
        this.addPoints(150, 'điểm 🦓', 'cross');
        this.state.objectiveStep = 3;
        this.state.objectiveText = 'Đi tới cổng trường';
        this.state.lookPromptActive = false;
        this.cb.onToast(
          'Qua đường thành công! 🎉 Giờ đi dọc lối xanh dương tới cổng trường',
          'good',
          3800,
        );
        this.audio.sndGood();
        this.emitHud(true);
      }
    }

    if (this.state.stage === 2 && !this.state.passedSite && this.playerPos.x > 7.2 && this.playerPos.z < ROAD.z1) {
      if (!this.state.truckTriggered) {
        this.state.truckTriggered = true;
        this.state.truckCycleDone = false;
        this.truckState.x = TRUCK_HOME.x;
        this.truckState.z = TRUCK_HOME.z;
        this.truckState.angle = 0;
        this.world.truck.visible = true;
        this.truckState.mode = 'wait';
        this.truckState.t = 0.6;
      }
      this.state.passedSite = true;
      this.cb.onToast('Đã qua khu công trình an toàn! Sắp tới cổng trường rồi 🏫', 'good', 3200);
      this.emitHud(true);
    }
  }

  private isHittingMovingTruck(x: number, z: number): boolean {
    const m = this.truckState.mode;
    if (m !== 'exit' && m !== 'turn' && m !== 'away') return false;
    const dx = x - this.truckState.x;
    const dz = z - this.truckState.z;
    const c = Math.cos(this.truckState.angle);
    const s = Math.sin(this.truckState.angle);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < 1.35 && Math.abs(lz) < 2.6;
  }

  private isCyclingWrongWay(x: number, z: number, vx: number, vz: number): boolean {
    if (this.mapId !== 2 || !this.onRoad(x, z) || this.inCross(x, z)) return false;
    const spd = Math.hypot(vx, vz);
    if (spd < 1.25) return false;
    const S = MAP2_SCALE;

    // Exempt T-junction overlaps where turns naturally cross lanes
    const inNorthJunction =
      x >= MAP2_NS_ROAD.x1 && x <= MAP2_NS_ROAD.x2 && z >= MAP2_EW_ROAD.z1 && z <= MAP2_MEDIAN.z1;
    const inSouthJunction =
      x >= MAP2_SOUTH_STUB.x1 && x <= MAP2_SOUTH_STUB.x2 && z >= MAP2_MEDIAN.z2 && z <= MAP2_EW_ROAD.z2;
    if (inNorthJunction || inSouthJunction) return false;

    // E-W Boulevard North carriageway -> Westbound (vx < 0)
    if (z > MAP2_EW_ROAD.z1 && z < MAP2_MEDIAN.z1) {
      return vx > 1.2 && Math.abs(vx) > Math.abs(vz) * 1.15;
    }
    // E-W Boulevard South carriageway -> Eastbound (vx > 0)
    if (z > MAP2_MEDIAN.z2 && z < MAP2_EW_ROAD.z2) {
      return vx < -1.2 && Math.abs(vx) > Math.abs(vz) * 1.15;
    }
    // North Branch -> West half Southbound (vz > 0), East half Northbound (vz < 0)
    if (x > MAP2_NS_ROAD.x1 && x < MAP2_NS_ROAD.x2 && z < MAP2_EW_ROAD.z1 - 0.5) {
      const nsMid = -4.7 * S;
      if (x < nsMid - 0.45) return vz < -1.2 && Math.abs(vz) > Math.abs(vx) * 1.15;
      if (x > nsMid + 0.45) return vz > 1.2 && Math.abs(vz) > Math.abs(vx) * 1.15;
      return false;
    }
    // South Stub -> West half Southbound (vz > 0), East half Northbound (vz < 0)
    if (x > MAP2_SOUTH_STUB.x1 && x < MAP2_SOUTH_STUB.x2 && z > MAP2_EW_ROAD.z2 + 0.5) {
      const ssMid = 1.9 * S;
      if (x < ssMid - 0.4) return vz < -1.2 && Math.abs(vz) > Math.abs(vx) * 1.15;
      if (x > ssMid + 0.4) return vz > 1.2 && Math.abs(vz) > Math.abs(vx) * 1.15;
    }
    return false;
  }

  private isCyclingOnForbiddenSidewalk(x: number, z: number, vx: number, vz: number): boolean {
    if (this.mapId !== 2 || this.onRoad(x, z)) return false;
    if (Math.hypot(vx, vz) < 1.35) return false;
    const S = MAP2_SCALE;

    // Allow designated parking bays, home courtyard & gate approach
    const nearPad = (px: number, pz: number, rad = 3.2) => Math.hypot(x - px, z - pz) <= rad;
    if (
      nearPad(STORY_LOCATIONS.schoolGateFront.x, STORY_LOCATIONS.schoolGateFront.z, 3.6) ||
      nearPad(STORY_LOCATIONS.bakeryPark.x, STORY_LOCATIONS.bakeryPark.z, 3.4) ||
      nearPad(STORY_LOCATIONS.marketPark.x, STORY_LOCATIONS.marketPark.z, 3.4) ||
      nearPad(STORY_LOCATIONS.homeDoor.x, STORY_LOCATIONS.homeDoor.z, 4.0) ||
      nearPad(STORY_LOCATIONS.bacTu.x, STORY_LOCATIONS.bacTu.z, 3.4) ||
      nearPad(STORY_LOCATIONS.bookstoreFront.x, STORY_LOCATIONS.bookstoreFront.z, 3.4)
    ) {
      return false;
    }

    // 1. SE Construction & Depot sidewalk (except Day 5 Grandma visit area)
    if (x > MAP2_SOUTH_STUB.x2 + 0.6 && z > MAP2_EW_ROAD.z2 + 0.6) {
      if (this.story.day === 5 && nearPad(STORY_LOCATIONS.baNgoaiHouse.x, STORY_LOCATIONS.baNgoaiHouse.z, 6.0)) {
        return false;
      }
      return true;
    }
    // 2. NW Park grass & fountain walkways (between Park south edge and Market entrance)
    if (x < MAP2_NS_ROAD.x1 - 0.6 && z > -8.2 * S && z < MAP2_EW_ROAD.z1 - 0.5) {
      return true;
    }
    // 3. NE School perimeter sidewalk away from the gate driveway (except Day 4 sports court)
    if (x > MAP2_NS_ROAD.x2 + 0.6 && z < MAP2_EW_ROAD.z1 - 0.6) {
      if (x < 6.4 * S || x > 11.4 * S) {
        if (this.story.day === 4 && x > 11.4 * S) return false;
        return true;
      }
    }
    // 4. SW roadside sidewalk cruising parallel to E-W Boulevard instead of using road lanes
    if (
      x < MAP2_SOUTH_STUB.x1 - 0.6 &&
      z > MAP2_EW_ROAD.z2 + 0.55 &&
      z < 11.8 * S &&
      Math.abs(vx) > 1.7 &&
      Math.abs(vx) > Math.abs(vz) * 1.45
    ) {
      return true;
    }
    return false;
  }

  private checkInteractions(): void {
    if (this.state.freeRoam || this.state.invuln > 0 || this.flyY > 1.8) return;
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    const nowS = performance.now() / 1000;

    if (this.story.active) {
      if (this.onRoad(x, z)) {
        const vehicles = [...this.world.cars, ...this.world.bikes];
        for (let i = 0; i < vehicles.length; i++) {
          const c = vehicles[i];
          if (c.crashed) continue;
          const hitX = c.axis === 'z' ? (c.bike ? 1.0 : 1.25) : c.bike ? 1.15 : 1.55;
          const hitZ = c.axis === 'z' ? (c.bike ? 1.25 : 1.75) : c.bike ? 1.25 : 1.65;
          if (Math.abs(c.g.position.x - x) < hitX && Math.abs(c.g.position.z - z) < hitZ) {
            this.state.invuln = 2.2;
            this.audio.sndDanger();
            this.adjustStoryPoints(-20, 0, '-20 Điểm An Toàn ⚠️');
            this.nudgeToNearestMap2Sidewalk(x, z);
            this.snapCamera();
            this.cb.onToast(
              'Suýt va chạm xe trên đường! An đã lùi về lề an toàn (-20 Điểm An Toàn)',
              'warn',
              3200,
            );
            return;
          }
        }
      }

      // Jaywalking check on foot for ALL Story Days (must cross on white zebra crosswalks)
      if (this.story.transportMode === 'walk' && this.onRoad(x, z) && !this.inCross(x, z)) {
        this.state.invuln = 1.6;
        this.audio.sndDanger();
        this.adjustStoryPoints(-15, 0, '-15 Điểm An Toàn ⚠️');
        this.nudgeToNearestMap2Sidewalk(x, z);
        this.cb.onToast('Chỉ qua đường ở VẠCH KẺ TRẮNG nhé! (-15 Điểm An Toàn)', 'warn', 2800);
        return;
      }

      // Signalized crosswalk enforcement (Crosswalk 1 & Crosswalk 2) with green -> yellow -> red rules
      const inCross1 = this.inRect(x, z, MAP2_CROSS1);
      const inCross2 = this.inRect(x, z, MAP2_CROSS2);
      const inSignalCross = inCross1 || inCross2;
      if (!inSignalCross) {
        this._storyEnteredCrossOnGreen = false;
      } else if (this.pedIsGreen()) {
        this._storyEnteredCrossOnGreen = true;
      }

      if (!this.pedIsGreen() && inSignalCross) {
        const phase = this.world.pedLight.phase;
        const crossingRule = evaluateTrafficLightCrossing(
          phase,
          this.story.transportMode === 'walk' && this._storyEnteredCrossOnGreen,
        );
        if (crossingRule.canContinueInCrosswalk && crossingRule.urgentClearance) {
          if (nowS - this._yellowClearHintAt > 3.5) {
            this._yellowClearHintAt = nowS;
            this.cb.onToast('🟡 Đèn vừa chuyển VÀNG — nhanh chân qua hết vạch trắng nhé!', 'warn', 2600);
          }
        } else if (nowS - this.story.redLightWarnAt > 3.5) {
          if (this.story.transportMode === 'walk') {
            this.story.redLightWarnAt = nowS;
            this.state.invuln = 1.5;
            this.audio.sndDanger();
            const isYellow = phase === 'yellow';
            const penalty = isYellow ? -10 : -15;
            this.adjustStoryPoints(penalty, 0, `${penalty} Điểm An Toàn ${isYellow ? '🟡' : '🚦'}`);
            this.nudgeToNearestMap2Sidewalk(x, z);
            this.cb.onToast(
              isYellow
                ? '🟡 Đèn VÀNG sắp chuyển đỏ! Hãy dừng chờ trên vỉa hè (-10 Điểm An Toàn)'
                : '🚦 Đèn đi bộ đang ĐỎ! Hãy chờ đèn XANH trên vỉa hè (-15 Điểm An Toàn)',
              'warn',
              3000,
            );
            return;
          }
          if (
            this.story.transportMode === 'bike' &&
            ((inCross1 && Math.abs(this.velX) > 1.2 && Math.abs(this.velX) > Math.abs(this.velZ)) ||
              (inCross2 && Math.abs(this.velZ) > 1.2 && Math.abs(this.velZ) > Math.abs(this.velX)))
          ) {
            this.story.redLightWarnAt = nowS;
            this.audio.sndDanger();
            const isYellow = phase === 'yellow';
            const penalty = isYellow ? -10 : -15;
            this.adjustStoryPoints(penalty, 0, `${penalty} Điểm An Toàn ${isYellow ? '🟡' : '🚦'}`);
            this.cb.onToast(
              isYellow
                ? '🟡 Vượt đèn vàng qua vạch sang đường! Hãy phanh dừng trước vạch (-10 Điểm An Toàn)'
                : '🚦 Vượt đèn đỏ qua vạch sang đường! Hãy dừng chờ đèn XANH (-15 Điểm An Toàn)',
              'warn',
              3000,
            );
            return;
          }
        }
      }

      // Cycling traffic-rule penalties (wrong-way lane riding & riding on forbidden sidewalks/park)
      if (this.story.transportMode === 'bike') {
        if (this.story.wrongWayDur >= 0.45 && nowS - this.story.wrongWayWarnAt > 3.8) {
          this.story.wrongWayWarnAt = nowS;
          this.story.wrongWayDur = 0;
          this.audio.sndDanger();
          this.adjustStoryPoints(-15, 0, '-15 Điểm An Toàn ⛔');
          this.cb.onToast(
            '⛔ Bạn đang ĐI NGƯỢC CHIỀU! Hãy đi làn bên phải theo mũi tên trắng (-15 Điểm An Toàn)',
            'warn',
            3200,
          );
          return;
        }
        if (this.story.sidewalkBikeDur >= 0.55 && nowS - this.story.sidewalkWarnAt > 3.8) {
          this.story.sidewalkWarnAt = nowS;
          this.story.sidewalkBikeDur = 0;
          this.audio.sndDanger();
          this.adjustStoryPoints(-10, 0, '-10 Điểm An Toàn ⚠️');
          this.cb.onToast(
            '🚲 Không đi xe đạp trên vỉa hè hay công viên! Hãy xuống lòng đường đi đúng làn (-10 Điểm An Toàn)',
            'warn',
            3000,
          );
          return;
        }
      }

      if (this.story.day === 2 && this.story.transportMode === 'walk' && this.story.cartHitCooldown <= 0) {
        for (const cart of this.world.storyLayer.marketCarts) {
          if (Math.hypot(x - cart.x, z - cart.z) < 0.95) {
            this.story.cartHitCooldown = 1.8;
            this.audio.sndDanger();
            this.adjustStoryPoints(-10, 0, '-10 điểm');
            this.cb.onToast('Chú ý tránh xe đẩy hàng trong chợ Dì Sáu nhé!', 'warn', 2600);
            return;
          }
        }
      }
      return;
    }

    const drv = this.activeDrive();
    const inGrace =
      this.state.warnGrace > 0 &&
      (this.truckState.mode === 'warn' || this.truckState.mode === 'exit');

    const inDriveway =
      this.mapId === 2
        ? x > drv.x1 - 0.25 && x < drv.x2 + 0.25 && z > 12.2 * MAP2_SCALE && z < 18.6 * MAP2_SCALE
        : x > drv.x1 - 0.25 && x < drv.x2 + 0.25 && z > -0.6 && z < ROAD.z2;

    if (inGrace && (this.inBlindSpot(x, z) || inDriveway)) {
      if (!this._graceToasted) {
        this._graceToasted = true;
        this.cb.onToast('Nhanh chân ra khỏi lối xe tải!', 'warn', 1800);
      }
    }

    // Check actual vehicle impacts FIRST so getting hit always triggers the crash screen + audio
    if (this.isHittingMovingTruck(x, z)) {
      this.addMistake(
        'Nguy hiểm! Em đã va chạm với xe tải đang chạy. Hãy luôn giữ khoảng cách xa với xe to và chờ xe đi qua hẳn.',
        () => {
          if (this.state.stage >= 2) this.resetToWaitZone();
          else this.resetToSouthSidewalk();
        },
        true,
      );
      return;
    }

    if (this.onRoad(x, z)) {
      const vehicles = [...this.world.cars, ...this.world.bikes];
      for (let i = 0; i < vehicles.length; i++) {
        const c = vehicles[i];
        if (c.crashed) continue;
        const hitX = c.axis === 'z' ? (c.bike ? 1.0 : 1.25) : c.bike ? 1.15 : 1.55;
        const hitZ = c.axis === 'z' ? (c.bike ? 1.25 : 1.75) : c.bike ? 1.25 : 1.65;
        if (Math.abs(c.g.position.x - x) < hitX && Math.abs(c.g.position.z - z) < hitZ) {
          this.addMistake(
            'Có xe đang chạy tới! Khi qua đường, em phải nhìn hai bên và chỉ qua khi đường THẬT VẮNG, không có xe nào đang đến gần.',
            () => {
              if (this.mapId === 2) {
                if (this.state.stage < 2) this.resetToSouthSidewalk();
                else this.resetToNorthSidewalk();
              } else {
                if (z > 4.8) this.resetToSouthSidewalk();
                else this.resetToNorthSidewalk();
              }
              if (this.state.lookPoints > 0) {
                this.addPoints(-this.state.lookPoints, 'điểm 👀');
              }
              this.state.looked = false;
              this.state.lookPoints = 0;
            },
            true,
          );
          return;
        }
      }
    }

    if (
      !inGrace &&
      (this.truckState.mode === 'exit' ||
        this.truckState.mode === 'turn' ||
        this.truckState.mode === 'away' ||
        this.truckState.mode === 'warn') &&
      this.inBlindSpot(x, z)
    ) {
      this.state.blindFault = true;
      this.addMistake(
        'Đó là ĐIỂM MÙ xe tải — tài xế không thấy em. Đứng xa xe tải nhé!',
        () => {
          if (this.state.stage >= 2) this.resetToWaitZone();
          else this.resetToSouthSidewalk();
        },
      );
      return;
    }

    if (!inGrace && this.truckDanger() && inDriveway) {
      this.addMistake(
        'Còi đã kêu và đèn đã chớp nghĩa là xe tải SẮP RA! Em phải dừng lại ở ô chờ màu vàng, đợi xe đi qua hẳn rồi mới đi tiếp.',
        () => this.resetToWaitZone(),
      );
      if (this.state.stage < 2) {
        this.state.stage = 2;
        this.state.objectiveStep = 3;
        this.state.objectiveText = 'Đi tới cổng trường';
      }
      return;
    }

    if (this.onRoad(x, z) && !this.inCross(x, z)) {
      if (!this.state.roadFault) {
        this.state.roadFault = true;
        this.state.offRoadFault = true;
        this.addMistake(
          'Em đang đi xuống LÒNG ĐƯỜNG ở nơi không có vạch qua đường — xe cộ rất nguy hiểm! Chỉ qua đường ở VẠCH KẺ TRẮNG và nhớ nhìn trái – phải – trái.',
          () => {
            if (this.mapId === 2) {
              this.nudgeToNearestMap2Sidewalk(x, z);
            } else {
              const fromSouth = z > 4.8;
              this.playerPos.z = fromSouth ? ROAD.z2 + 0.45 : ROAD.z1 - 0.45;
            }
          },
        );
      }
      return;
    }
    if (!this.onRoad(x, z)) this.state.roadFault = false;
  }

  private winGame(): void {
    if (!this.state.playing) return;
    if (this.state.truckTriggered && !this.state.waited && !this.state.truckCycleDone) {
      const nowS = performance.now() / 1000;
      if (!this._gateBlockAt || nowS - this._gateBlockAt > 3.5) {
        this._gateBlockAt = nowS;
        this.cb.onToast('Xe tải đang ra — chờ xe đi qua hẳn đã! 🚚', 'warn', 3000);
      }
      return;
    }
    this.state.playing = false;
    if (this.state.quizDone) {
      this.showWin();
      return;
    }
    this.audio.sndGood();
    window.setTimeout(() => this.audio.sndGood(), 300);
    this.cb.onToast(
      'Em đã tới cổng trường! Trả lời 3 câu đố vui để nhận thêm điểm nhé 🎓',
      'good',
      2600,
    );
    this.quizTimeoutId = window.setTimeout(() => {
      if (!this.destroyed) {
        this.state.paused = true;
        this.cb.onStartQuiz(this.state.level);
      }
    }, 700);
  }

  private updateTruck(dt: number): void {
    const L = LEVELS[this.state.level];
    const th = this.activeTruckHome();
    const isMap2 = this.mapId === 2;
    const exitTargetZ = isMap2 ? 16.4 * MAP2_SCALE : 4.5;
    const awayTargetZ = isMap2 ? 16.8 * MAP2_SCALE : 6.3;
    const baseExitSpeed = this.state.level === 3 ? 2.3 : this.state.level >= 2 ? 1.85 : 1.55;
    const exitSpeed = isMap2 ? baseExitSpeed * 1.25 : baseExitSpeed;

    this.truckState.t -= dt;
    let lampOn = false;

    if (this.truckState.mode === 'wait') {
      if (this.truckState.t <= 0) {
        this.truckState.mode = 'warn';
        this.truckState.t = L.truckWarn;
        this._hornDone = false;
        this.state.warnGrace = L.truckWarn + 0.15 + 1.0;
        this._graceToasted = false;
        this._waitLeaveWarned = false;
        this.truckState.hornT = 0;
      }
    } else if (this.truckState.mode === 'warn') {
      lampOn = true;
      if (!this._hornDone) {
        this._hornDone = true;
        this.cb.onToast(
          '🚨 ĐÈN CHỚP CẢNH BÁO: Xe tải sắp ra khỏi công trình! Hãy dừng ở ô vàng ✋',
          'warn',
          3600,
        );
      }
      if (this.truckState.t <= 0) {
        this.truckState.mode = 'exit';
      }
    } else if (this.truckState.mode === 'exit') {
      lampOn = true;
      this.truckState.z += dt * exitSpeed;
      if (this.truckState.z >= exitTargetZ) {
        this.state.truckCycleDone = true;
        this.truckState.mode = 'turn';
        this.truckState.t = 2.0;
        this.truckState.turnDur = 2.0;
        this.truckState.turnR = isMap2 ? 1.4 * MAP2_SCALE : 1.8;
        this.truckState.turnCX = this.truckState.x + this.truckState.turnR;
        this.truckState.turnCZ = this.truckState.z;
        this.truckState.turnA0 = Math.PI;
      }
    } else if (this.truckState.mode === 'turn') {
      lampOn = true;
      const tp = 1 - Math.max(0, this.truckState.t) / (this.truckState.turnDur || 2.0);
      const ta = (this.truckState.turnA0 || Math.PI) - tp * (Math.PI / 2);
      this.truckState.x = this.truckState.turnCX + this.truckState.turnR * Math.cos(ta);
      this.truckState.z = this.truckState.turnCZ + this.truckState.turnR * Math.sin(ta);
      this.truckState.angle = tp * (Math.PI / 2);
      if (this.truckState.t <= 0) {
        this.truckState.mode = 'away';
        this.truckState.angle = Math.PI / 2;
        this.truckState.z = awayTargetZ;
      }
    } else if (this.truckState.mode === 'away') {
      this.truckState.x += dt * (this.state.level === 3 ? 8 : 6.5);
      this.truckState.z = awayTargetZ - (awayTargetZ - this.truckState.z) * Math.max(0, 1 - dt * 2);
      if (this.truckState.x > (isMap2 ? 23.8 * MAP2_SCALE : 30)) {
        this.truckState.mode = 'gone';
        this.truckState.t = 1.2;
        this.world.truck.visible = false;
      }
    } else if (this.truckState.mode === 'gone') {
      if (this.truckState.t <= 0) {
        this.truckState.x = th.x;
        this.truckState.z = th.z;
        this.truckState.angle = 0;
        this.world.truck.visible = true;
        this.truckState.mode = 'wait';
        this.truckState.t = L.truckWait + Math.random() * 2.5;
        if (
          this.state.playing &&
          this.state.truckCycleDone &&
          !this.state.waited &&
          this.state.stage === 2 &&
          !this._reWaitToasted
        ) {
          this._reWaitToasted = true;
          this.cb.onToast(
            'Xe tải sẽ ra lại — đứng chờ ở ô vàng để được +200 điểm nhé!',
            '',
            4200,
          );
        }
      }
    }

    this.world.truck.position.x = this.truckState.x;
    this.world.truck.position.z = this.truckState.z;
    this.world.truck.rotation.y = this.truckState.angle;

    const spin =
      this.truckState.mode === 'exit'
        ? exitSpeed
        : this.truckState.mode === 'turn'
          ? 1.2
          : this.truckState.mode === 'away'
            ? 6.5
            : 0;
    this.world.truckData.wheels.forEach((w) => {
      w.rotation.x += (spin / 0.36) * dt;
    });

    const flash =
      lampOn && (this.reducedMotion ? true : Math.floor(performance.now() / 280) % 2 === 0);
    this.world.beaconMat.emissiveIntensity = flash ? 2.6 : 0.12;
    this.world.beaconLight.intensity = flash ? 1.6 : 0;
    this.world.truckData.lampMat.emissiveIntensity = lampOn ? (flash ? 2.2 : 0.3) : 0.35;
    this.world.warnSign.material =
      lampOn && !flash ? this.world.warnSignAltMat : this.world.warnSignMainMat;

    this.world.truckData.blindEdge.material.opacity = !lampOn
      ? 0.35
      : this.reducedMotion
        ? 0.7
        : 0.45 + Math.abs(Math.sin(performance.now() / 300)) * 0.5;

    const bOp =
      this.truckState.mode === 'warn'
        ? [0.34, 0.26]
        : this.truckState.mode === 'exit' ||
            this.truckState.mode === 'turn' ||
            this.truckState.mode === 'away'
          ? [0.45, 0.35]
          : [0.15, 0.12];
    this.world.truckData.blindMat.opacity = bOp[0];
    this.world.truckData.blindMat2.opacity = bOp[1];
  }

  private getOverviewMarkers(): OverviewMarker[] {
    const tgt = this.guideTarget();
    const storyNpcPositions: Partial<Record<NpcId, { x: number; z: number; visible: boolean }>> = {};
    if (this.story.active) {
      const npcs = this.world.storyLayer.npcs;
      (Object.keys(npcs) as NpcId[]).forEach((id) => {
        const npc = npcs[id];
        if (!npc) return;
        storyNpcPositions[id] = {
          x: npc.g.position.x,
          z: npc.g.position.z,
          visible: npc.g.visible,
        };
      });
    }

    return collectWorldOverviewMarkers({
      mapId: this.mapId,
      level: this.state.level,
      freeRoam: this.state.freeRoam,
      storyActive: this.story.active,
      storyDay: this.story.day,
      helmetFound: this.story.helmetFound,
      busBlindInspectedCount: this.story.busBlindSpotsSeen.size,
      pedPhase: this.world.pedLight.phase,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      targetX: tgt.x,
      targetZ: tgt.z,
      targetLabel: this.story.active
        ? this.story.mainQuest?.title || this.story.mainQuest?.objectiveText || 'Mục tiêu chính'
        : this.state.objectiveText,
      walkers: this.world.walkers.map((w) => ({ x: w.g.position.x, z: w.g.position.z })),
      truckPos: {
        x: this.truckState.x,
        z: this.truckState.z,
        visible: this.world.truck.visible,
      },
      storyNpcPositions,
    });
  }

  public getOverviewSnapshot(radiusMeters = 100): {
    mapId: MapId;
    modeTitle: string;
    playerX: number;
    playerZ: number;
    playerAngle: number;
    radiusMeters: number;
    bounds: OverviewBounds;
    markers: Array<OverviewMarker & { distMeters: number; inRange: boolean }>;
  } {
    const bounds = computeOverviewBounds(this.playerPos.x, this.playerPos.z, radiusMeters);
    const markers = this.getOverviewMarkers().map((m) => {
      const d = distanceMeters(this.playerPos.x, this.playerPos.z, m.x, m.z);
      return {
        ...m,
        distMeters: Math.round(d),
        inRange: d <= radiusMeters,
      };
    });
    const modeTitle = this.story.active
      ? `Cốt truyện · Ngày ${this.story.day}`
      : this.state.freeRoam
        ? 'Map 2 · Khám phá tự do'
        : `${LEVELS[this.state.level].stageTitle} · ${LEVELS[this.state.level].name}`;
    return {
      mapId: this.mapId,
      modeTitle,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerAngle: this.playerAngle,
      radiusMeters,
      bounds,
      markers,
    };
  }

  private drawMapBaseWorld(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    mx: (x: number) => number,
    mz: (z: number) => number,
    detailed: boolean,
  ): void {
    const isMap2 = this.mapId === 2;
    const isNightMap = !this.story.active && isMap2;
    ctx.fillStyle = isNightMap ? '#0e1726' : '#a8d89a';
    ctx.fillRect(0, 0, W, H);

    if (isMap2) {
      const S = MAP2_SCALE;
      const stats = this.world.chunkManager?.getStats();
      if (stats) {
        stats.attachedKeys.forEach((k) => {
          const { cx, cz } = parseChunkKey(k);
          const biome = classifyMap2ChunkBiome(cx, cz);
          if (biome === 'core') return;
          ctx.fillStyle = isNightMap
            ? biome === 'park_lake'
              ? 'rgba(30, 82, 70, 0.62)'
              : biome === 'orchard_grove'
                ? 'rgba(34, 70, 48, 0.56)'
                : biome === 'town_blocks'
                  ? 'rgba(42, 54, 76, 0.72)'
                  : 'rgba(26, 42, 62, 0.48)'
            : biome === 'park_lake'
              ? 'rgba(74, 165, 118, 0.55)'
              : biome === 'orchard_grove'
                ? 'rgba(110, 178, 92, 0.55)'
                : biome === 'town_blocks'
                  ? 'rgba(186, 198, 214, 0.72)'
                  : 'rgba(138, 196, 118, 0.5)';
          const rx0 = mx(cx * MAP2_CHUNK_SIZE);
          const rz0 = mz(cz * MAP2_CHUNK_SIZE);
          const rw = mx((cx + 1) * MAP2_CHUNK_SIZE) - rx0;
          const rh = mz((cz + 1) * MAP2_CHUNK_SIZE) - rz0;
          ctx.fillRect(rx0, rz0, rw, rh);
          ctx.strokeStyle = isNightMap ? 'rgba(148, 163, 184, 0.14)' : 'rgba(71, 85, 105, 0.14)';
          ctx.lineWidth = detailed ? 1 : 0.7;
          ctx.strokeRect(rx0, rz0, rw, rh);
        });
      }

      // 4 khu vỉa hè trung tâm
      ctx.fillStyle = isNightMap ? '#243142' : '#cbd5e1';
      ctx.fillRect(mx(-24 * S), mz(9.6 * S), mx(-0.2 * S) - mx(-24 * S), mz(21 * S) - mz(9.6 * S));
      ctx.fillRect(mx(4.0 * S), mz(9.6 * S), mx(24 * S) - mx(4.0 * S), mz(21 * S) - mz(9.6 * S));
      ctx.fillRect(mx(-24 * S), mz(-21 * S), mx(-8.2 * S) - mx(-24 * S), mz(-2.4 * S) - mz(-21 * S));
      ctx.fillRect(mx(-1.2 * S), mz(-21 * S), mx(24 * S) - mx(-1.2 * S), mz(-2.4 * S) - mz(-21 * S));

      // Đại lộ Đông-Tây, nhánh Bắc, nhánh Nam
      ctx.fillStyle = isNightMap ? '#334155' : '#475569';
      ctx.fillRect(
        mx(-MAP2_WORLD_HALF_W),
        mz(MAP2_EW_ROAD.z1),
        mx(MAP2_WORLD_HALF_W) - mx(-MAP2_WORLD_HALF_W),
        mz(MAP2_EW_ROAD.z2) - mz(MAP2_EW_ROAD.z1),
      );
      ctx.fillRect(
        mx(MAP2_NS_ROAD.x1),
        mz(-MAP2_WORLD_HALF_D),
        mx(MAP2_NS_ROAD.x2) - mx(MAP2_NS_ROAD.x1),
        mz(MAP2_EW_ROAD.z1) - mz(-MAP2_WORLD_HALF_D),
      );
      ctx.fillRect(
        mx(MAP2_SOUTH_STUB.x1),
        mz(MAP2_EW_ROAD.z2),
        mx(MAP2_SOUTH_STUB.x2) - mx(MAP2_SOUTH_STUB.x1),
        mz(MAP2_WORLD_HALF_D) - mz(MAP2_EW_ROAD.z2),
      );

      // Các đường nhánh phụ
      MAP2_BRANCH_ROADS.forEach((br) => {
        const bx = mx(br.x1);
        const bz = mz(br.z1);
        const bw = mx(br.x2) - bx;
        const bh = mz(br.z2) - bz;
        ctx.fillStyle = '#2d3b4e';
        ctx.fillRect(bx, bz, bw, bh);
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = detailed ? 1.1 : 0.85;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        if (br.orient === 'ew') {
          ctx.moveTo(bx, bz + bh / 2);
          ctx.lineTo(bx + bw, bz + bh / 2);
        } else {
          ctx.moveTo(bx + bw / 2, bz);
          ctx.lineTo(bx + bw / 2, bz + bh);
        }
        ctx.stroke();
        ctx.restore();
      });

      // Dải phân cách & đảo chờ
      ctx.fillStyle = '#265c42';
      [
        [-MAP2_WORLD_HALF_W, -4.7 * S],
        [-0.1 * S, 16.4 * S],
        [20.0 * S, MAP2_WORLD_HALF_W],
      ].forEach(([x1, x2]) => {
        ctx.fillRect(mx(x1), mz(MAP2_MEDIAN.z1), mx(x2) - mx(x1), mz(MAP2_MEDIAN.z2) - mz(MAP2_MEDIAN.z1));
      });
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(mx(-4.3 * S), mz(MAP2_MEDIAN.z1), mx(-0.5 * S) - mx(-4.3 * S), mz(MAP2_MEDIAN.z2) - mz(MAP2_MEDIAN.z1));

      // Vạch qua đường
      ctx.fillStyle = '#f8fafc';
      for (let cz = MAP2_CROSS1.z1 + 0.3 * S; cz <= MAP2_CROSS1.z2 - 0.3 * S; cz += 1.0 * S) {
        ctx.fillRect(mx(MAP2_SOUTH_STUB.x1 + 0.25 * S), mz(cz), mx(MAP2_SOUTH_STUB.x2 - 0.25 * S) - mx(MAP2_SOUTH_STUB.x1 + 0.25 * S), detailed ? 2.2 : 1.8);
      }
      for (let cz = MAP2_EW_ROAD.z1 + 0.5 * S; cz < MAP2_EW_ROAD.z2; cz += 1.05 * S) {
        if (cz > MAP2_MEDIAN.z1 - 0.2 * S && cz < MAP2_MEDIAN.z2 + 0.2 * S) continue;
        ctx.fillRect(mx(MAP2_CROSS2.x1), mz(cz), mx(MAP2_CROSS2.x2) - mx(MAP2_CROSS2.x1), detailed ? 2.2 : 1.8);
      }
      MAP2_OUTER_CROSSWALKS.forEach((cw) => {
        ctx.fillRect(mx(cw.x1), mz(cw.z1), Math.max(2, mx(cw.x2) - mx(cw.x1)), Math.max(2, mz(cw.z2) - mz(cw.z1)));
      });

      // Ô chờ vàng & Vùng điểm mù đỏ
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(mx(MAP2_WAIT_ZONE.x1), mz(MAP2_WAIT_ZONE.z1), mx(MAP2_WAIT_ZONE.x2) - mx(MAP2_WAIT_ZONE.x1), mz(MAP2_WAIT_ZONE.z2) - mz(MAP2_WAIT_ZONE.z1));
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(mx(MAP2_DRIVE.x1), mz(14.8 * S), mx(MAP2_DRIVE.x2) - mx(MAP2_DRIVE.x1), mz(18.4 * S) - mz(14.8 * S));

      // Công trình chính
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(mx(-21.2 * S), mz(11.7 * S), mx(-17.2 * S) - mx(-21.2 * S), mz(14.4 * S) - mz(11.7 * S));
      ctx.fillStyle = '#be123c';
      ctx.fillRect(mx(-16.6 * S), mz(11.7 * S), mx(-13.0 * S) - mx(-16.6 * S), mz(14.4 * S) - mz(11.7 * S));
      ctx.fillStyle = '#e63946';
      ctx.fillRect(mx(-12.3 * S), mz(12.1 * S), mx(-9.7 * S) - mx(-12.3 * S), mz(14.3 * S) - mz(12.1 * S));
      ctx.fillStyle = '#198754';
      ctx.fillRect(mx(-6.6 * S), mz(11.3 * S), mx(-1.8 * S) - mx(-6.6 * S), mz(14.2 * S) - mz(11.3 * S));

      ctx.fillStyle = '#2e6f40';
      ctx.fillRect(mx(-16.8 * S), mz(-8.5 * S), mx(-9.2 * S) - mx(-16.8 * S), mz(-3.3 * S) - mz(-8.5 * S));
      ctx.fillStyle = '#d97706';
      ctx.fillRect(mx(-22.7 * S), mz(-8.6 * S), mx(-17.7 * S) - mx(-22.7 * S), mz(-5.0 * S) - mz(-8.6 * S));
      ctx.fillStyle = '#64748b';
      ctx.fillRect(mx(-22.7 * S), mz(-18.3 * S), mx(-16.9 * S) - mx(-22.7 * S), mz(-13.7 * S) - mz(-18.3 * S));
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(mx(-14.9 * S), mz(-17.0 * S), mx(-9.9 * S) - mx(-14.9 * S), mz(-13.4 * S) - mz(-17.0 * S));

      ctx.fillStyle = '#5c4f38';
      ctx.fillRect(mx(4.5 * S), mz(10.0 * S), mx(16.0 * S) - mx(4.5 * S), mz(14.6 * S) - mz(10.0 * S));
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(mx(4.5 * S), mz(10.0 * S), mx(16.0 * S) - mx(4.5 * S), mz(14.6 * S) - mz(10.0 * S));
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(mx(20.0 * S), mz(10.2 * S), mx(23.4 * S) - mx(20.0 * S), mz(14.2 * S) - mz(10.2 * S));

      ctx.fillStyle = '#8b7b63';
      ctx.fillRect(mx(1.4 * S), mz(-19.0 * S), mx(18.0 * S) - mx(1.4 * S), mz(-14.8 * S) - mz(-19.0 * S));
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(mx(0.2 * S), mz(-14.4 * S), mx(3.5 * S) - mx(0.2 * S), mz(-10.8 * S) - mz(-14.4 * S));
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(mx(12.2 * S), mz(-13.7 * S), mx(15.8 * S) - mx(12.2 * S), mz(-11.1 * S) - mz(-13.7 * S));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(mx(6.6 * S), mz(-9.3 * S), mx(11.0 * S) - mx(6.6 * S), detailed ? 6 : 4.5);

      if (detailed) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TRƯỜNG HỌC', mx(9.7 * S), mz(-16.9 * S));
        ctx.fillText('CÔNG VIÊN', mx(-13.0 * S), mz(-5.8 * S));
        ctx.fillText('CÔNG TRÌNH', mx(10.2 * S), mz(12.6 * S));
        ctx.fillText('ĐẠI LỘ ĐÔNG – TÂY', mx(0), mz(4.8 * S));
      } else {
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 8px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CỔNG', mx(8.8 * S), mz(-9.3 * S) - 2);
      }

      const lx = mx(MAP2_LANDMARK81_POS.x);
      const lz = mz(MAP2_LANDMARK81_POS.z);
      if (lx >= -24 && lx <= W + 24 && lz >= -24 && lz <= H + 24) {
        const cxL = detailed ? lx : Math.max(10, Math.min(W - 10, lx));
        const czL = detailed ? lz : Math.max(12, Math.min(H - 10, lz));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.arc(cxL, czL, detailed ? 11 : 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(cxL - 4, czL - 4, 8, 8);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(cxL - 4, czL - 4, 8, 8);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = detailed ? 'bold 10px Nunito, sans-serif' : 'bold 7.5px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('L81', cxL, czL - 7);
      }
    } else {
      // Map 1: vỉa hè Bắc, lòng đường, vỉa hè Nam, sân trường, công trình, nhà dân
      ctx.fillStyle = '#89c27b';
      ctx.fillRect(mx(-40), mz(-40), mx(40) - mx(-40), mz(40) - mz(-40));
      ctx.fillStyle = '#b9c0c7';
      ctx.fillRect(mx(-25), mz(-3.8), mx(25) - mx(-25), mz(1.8) - mz(-3.8));
      ctx.fillStyle = '#3d4450';
      ctx.fillRect(mx(-40), mz(1.8), mx(40) - mx(-40), mz(7.8) - mz(1.8));
      ctx.fillStyle = '#b9c0c7';
      ctx.fillRect(mx(-25), mz(7.8), mx(25) - mx(-25), mz(15.5) - mz(7.8));

      // Đường kẻ tim vàng & vạch qua đường
      ctx.fillStyle = '#facc15';
      ctx.fillRect(mx(-38), mz(4.7), mx(38) - mx(-38), Math.max(1.5, mz(4.9) - mz(4.7)));
      ctx.fillStyle = '#ffffff';
      for (let cz2 = 2.3; cz2 < 7.5; cz2 += 0.9) {
        ctx.fillRect(mx(CROSS.x1), mz(cz2), mx(CROSS.x2) - mx(CROSS.x1), detailed ? 3 : 2.5);
      }

      // Ô chờ vàng & Công trình
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(mx(WAIT_ZONE.x1), mz(WAIT_ZONE.z1), mx(WAIT_ZONE.x2) - mx(WAIT_ZONE.x1), mz(WAIT_ZONE.z2) - mz(WAIT_ZONE.z1));
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(mx(1.6), mz(-3.5), mx(9) - mx(1.6), mz(-0.65) - mz(-3.5));
      ctx.strokeStyle = '#e76f51';
      ctx.lineWidth = 2;
      ctx.strokeRect(mx(1.6), mz(-3.5), mx(9) - mx(1.6), mz(-0.65) - mz(-3.5));

      // Trường học & dãy nhà phố
      ctx.fillStyle = '#ffe5b4';
      ctx.fillRect(mx(7.4), mz(-11.2), mx(15.4) - mx(7.4), mz(-4.2) - mz(-11.2));
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx(7.4), mz(-11.2), mx(15.4) - mx(7.4), mz(-4.2) - mz(-11.2));
      ctx.fillStyle = '#1463a8';
      ctx.fillRect(mx(9), mz(-3.7), mx(11.2) - mx(9), detailed ? 6 : 4.5);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(mx(-15.5), mz(-9.8), mx(-0.2) - mx(-15.5), mz(-4.2) - mz(-9.8));
      ctx.fillRect(mx(-15.5), mz(11.2), mx(14.5) - mx(-15.5), mz(15.2) - mz(11.2));

      if (detailed) {
        ctx.fillStyle = '#14324a';
        ctx.font = 'bold 11px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TRƯỜNG HỌC', mx(11.4), mz(-7.4));
        ctx.fillText('CÔNG TRÌNH', mx(5.3), mz(-1.8));
        ctx.fillText('KHU NHÀ PHỐ', mx(-7.5), mz(-6.8));
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 8px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CỔNG', mx(10.1), mz(-3.7) + 8);
      }
    }

    // Dải hạt dẫn đường & xe cộ
    ctx.fillStyle = 'rgba(255,180,0,.85)';
    this.world.guideDots.forEach((d, i) => {
      if (i % 2 || !d.visible) return;
      ctx.beginPath();
      ctx.arc(mx(d.position.x), mz(d.position.z), detailed ? 2 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    });

    this.world.cars.forEach((c) => {
      ctx.fillStyle = '#ef476f';
      ctx.fillRect(mx(c.g.position.x) - (detailed ? 4 : 2.8), mz(c.g.position.z) - (detailed ? 3 : 2), detailed ? 8 : 5.6, detailed ? 6 : 4);
    });
    this.world.bikes.forEach((b) => {
      ctx.fillStyle = '#9b5de5';
      ctx.beginPath();
      ctx.arc(mx(b.g.position.x), mz(b.g.position.z), detailed ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    });

    if (this.world.truck.visible) {
      ctx.fillStyle = '#f4a259';
      ctx.fillRect(mx(this.truckState.x) - (detailed ? 5 : 3.5), mz(this.truckState.z) - (detailed ? 5.5 : 4), detailed ? 10 : 7, detailed ? 11 : 8);
      if (this.inBlindSpot(this.playerPos.x, this.playerPos.z)) {
        ctx.fillStyle = 'rgba(255,0,0,.4)';
        ctx.fillRect(mx(this.truckState.x) - 10, mz(this.truckState.z) - 10, 20, 20);
      }
    }
  }

  private drawPlayerIndicator(
    ctx: CanvasRenderingContext2D,
    px: number,
    pz: number,
    headingAngle: number,
    radius: number,
  ): void {
    // Soft FOV cone showing facing direction
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-headingAngle + Math.PI / 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius * 3.8, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#1463a8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, pz, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(px + Math.sin(headingAngle) * (radius + 3.5), pz + Math.cos(headingAngle) * (radius + 3.5));
    ctx.lineTo(px + Math.sin(headingAngle + 2.3) * (radius * 0.85), pz + Math.cos(headingAngle + 2.3) * (radius * 0.85));
    ctx.lineTo(px + Math.sin(headingAngle - 2.3) * (radius * 0.85), pz + Math.cos(headingAngle - 2.3) * (radius * 0.85));
    ctx.closePath();
    ctx.fill();
  }

  private drawMinimap(nowMs: number): void {
    if (!this.mmCtx || !this.minimapCanvas) return;
    if (nowMs - this.mmTimer < 90) return;
    this.mmTimer = nowMs;
    const ctx = this.mmCtx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const isMap2 = this.mapId === 2;
    const vp = isMap2
      ? computeMap2MinimapViewport(this.playerPos.x, this.playerPos.z, 36, 25)
      : {
          centerX: clamp(this.playerPos.x, -12, 12),
          centerZ: clamp(this.playerPos.z, -2, 9),
          halfW: 11.5,
          halfD: 8.1,
        };
    const mx = (x: number) => ((x - (vp.centerX - vp.halfW)) / (vp.halfW * 2)) * W;
    const mz = (z: number) => ((z - (vp.centerZ - vp.halfD)) / (vp.halfD * 2)) * H;

    this.drawMapBaseWorld(ctx, W, H, mx, mz, false);

    // Subtle concentric distance ring around player on corner minimap
    const px = mx(this.playerPos.x);
    const pz = mz(this.playerPos.z);
    const meterPx = W / (vp.halfW * 2);
    ctx.strokeStyle = isMap2 ? 'rgba(186, 230, 253, 0.2)' : 'rgba(20, 50, 74, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, pz, 12 * meterPx, 0, Math.PI * 2);
    ctx.stroke();

    // Render live NPCs, traffic lights & mission pins dynamically on corner minimap
    const markers = this.getOverviewMarkers();
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      if (m.kind === 'hazard') continue;
      const rx = mx(m.x);
      const rz = mz(m.z);
      if (rx < -10 || rx > W + 10 || rz < -10 || rz > H + 10) continue;

      if (m.kind === 'mission') {
        ctx.fillStyle = '#ffb703';
        ctx.strokeStyle = '#14324a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, rz, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (m.kind === 'signal') {
        ctx.fillStyle = '#14324a';
        ctx.beginPath();
        ctx.arc(rx, rz, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(rx, rz, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (m.kind === 'npc' || m.kind === 'side_quest') {
        ctx.fillStyle = m.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rx, rz, m.kind === 'npc' ? 3.2 : 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    this.drawPlayerIndicator(ctx, px, pz, this.playerAngle, 4.1);

    // Directional beacon arrow on minimap edge when active mission lies outside viewport
    if (!this.state.freeRoam) {
      const tgt = this.guideTarget();
      const tx = mx(tgt.x);
      const tz = mz(tgt.z);
      if (tx < 6 || tx > W - 6 || tz < 6 || tz > H - 6) {
        const ang = Math.atan2(tz - pz, tx - px);
        const ax = Math.max(9, Math.min(W - 9, tx));
        const az = Math.max(9, Math.min(H - 9, tz));
        ctx.save();
        ctx.translate(ax, az);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffb703';
        ctx.strokeStyle = '#14324a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  public renderOverviewMap(
    canvas: HTMLCanvasElement,
    radiusMeters = 100,
    selectedMarkerId: string | null = null,
  ): Array<OverviewMarker & { px: number; py: number; distMeters: number; inRange: boolean }> {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const bounds = computeOverviewBounds(this.playerPos.x, this.playerPos.z, radiusMeters);
    const markers = this.getOverviewMarkers();
    if (!ctx) return [];

    const mx = (x: number) => worldToMapPoint(x, this.playerPos.z, bounds, W, H).px;
    const mz = (z: number) => worldToMapPoint(this.playerPos.x, z, bounds, W, H).py;

    this.drawMapBaseWorld(ctx, W, H, mx, mz, true);

    // Subtle coordinate grid (25m spacing) + concentric 25m / 50m / 100m distance rings centered on player
    const px = W * 0.5;
    const pz = H * 0.5;
    const pxPerMeter = W / (radiusMeters * 2);

    ctx.save();
    ctx.strokeStyle = this.mapId === 2 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(20, 50, 74, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const ringSteps = radiusMeters >= 100 ? [25, 50, 100] : [20, 40, radiusMeters];
    ringSteps.forEach((rM) => {
      const rPx = rM * pxPerMeter;
      ctx.beginPath();
      ctx.arc(px, pz, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = this.mapId === 2 ? 'rgba(226, 232, 240, 0.72)' : 'rgba(20, 50, 74, 0.75)';
      ctx.font = 'bold 11px Nunito, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${rM}m`, px + 4, pz - rPx + 13);
    });
    ctx.restore();

    // Marker pins (low -> high priority so mission & NPC markers sit cleanly on top)
    const renderedMarkers: Array<
      OverviewMarker & { px: number; py: number; distMeters: number; inRange: boolean }
    > = [];
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      const pt = worldToMapPoint(m.x, m.z, bounds, W, H);
      const dist = distanceMeters(this.playerPos.x, this.playerPos.z, m.x, m.z);
      const inRange = dist <= radiusMeters * 1.38;
      const isSelected = selectedMarkerId === m.id;
      const pinX = Math.max(16, Math.min(W - 16, pt.px));
      const pinY = Math.max(16, Math.min(H - 16, pt.py));
      const clipped = pt.px < 10 || pt.px > W - 10 || pt.py < 10 || pt.py > H - 10;

      const r = m.kind === 'mission' ? 12 : m.kind === 'npc' || m.kind === 'side_quest' ? 10 : 8.5;
      ctx.save();
      ctx.globalAlpha = clipped ? 0.78 : 1;
      if (isSelected || m.kind === 'mission') {
        ctx.fillStyle = isSelected ? 'rgba(255, 183, 3, 0.34)' : 'rgba(255, 183, 3, 0.22)';
        ctx.beginPath();
        ctx.arc(pinX, pinY, r + 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = m.color;
      ctx.strokeStyle = isSelected ? '#ffffff' : '#14324a';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.arc(pinX, pinY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${m.kind === 'mission' ? 13 : 11}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.icon, pinX, pinY + 0.5);

      if (m.kind === 'mission' || isSelected) {
        const tag = `${m.label} (${Math.round(dist)}m)`;
        ctx.font = 'bold 10.5px Nunito, sans-serif';
        const tw = ctx.measureText(tag).width;
        const lx = Math.max(tw / 2 + 8, Math.min(W - tw / 2 - 8, pinX));
        const ly = pinY - r - 10 < 16 ? pinY + r + 11 : pinY - r - 11;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(lx - tw / 2 - 5, ly - 8, tw + 10, 16);
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(lx - tw / 2 - 5, ly - 8, tw + 10, 16);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(tag, lx, ly + 0.5);
      }
      ctx.restore();

      renderedMarkers.push({
        ...m,
        px: pinX,
        py: pinY,
        distMeters: Math.round(dist),
        inRange,
      });
    }

    // Player centered marker + FOV
    this.drawPlayerIndicator(ctx, px, pz, this.playerAngle, 6.2);

    // Compass rose & scale indicator in corners
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(W - 46, 10, 36, 36);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(W - 46, 10, 36, 36);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 13px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', W - 28, 22);
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 9px Nunito, sans-serif';
    ctx.fillText('↑', W - 28, 35);

    const barM = radiusMeters >= 100 ? 50 : 25;
    const barW = barM * pxPerMeter;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(10, H - 30, barW + 20, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(18, H - 17, barW, 3);
    ctx.font = 'bold 10.5px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${barM} m`, 18, H - 19);

    return renderedMarkers.reverse();
  }

  private emitHud(force = false): void {
    const timeSec = Math.floor(this.state.time);
    const stars = this.starCount();
    const isFps = this.state.camMode === 3;
    const accHash = this.accidentState.active
      ? `1:${this.accidentState.resolved ? 1 : 0}`
      : '0';
    const hash = `${this.state.level}|${this.state.freeRoam}|${this.state.objectiveStep}|${this.state.objectiveText}|${this.state.points}|${this.state.mistakes}|${stars}|${this.state.looked}|${this.state.stage}|${this.state.passedSite}|${this.state.finished}|${this.state.blockHint}|${this.state.lookPromptActive}|${this.state.lookStepLabel}|${this.state.camMode}|${this.crosshairAim.active}|${this.flyMode}|${accHash}`;
    if (!force && timeSec === this._lastHudSec && hash === this._lastHudHash) return;
    this._lastHudSec = timeSec;
    this._lastHudHash = hash;
    this.cb.onHudUpdate({
      level: this.state.level,
      levelName: this.state.freeRoam ? 'Khám phá tự do' : LEVELS[this.state.level].name,
      step: this.state.objectiveStep,
      objectiveText: this.state.objectiveText,
      points: this.state.points,
      timeSec,
      mistakes: this.state.mistakes,
      stars,
      looked: this.state.looked,
      stage: this.state.stage,
      passedSite: this.state.passedSite,
      finished: this.state.finished,
      blockHint: this.state.blockHint,
      lookPromptActive: this.state.lookPromptActive,
      lookStepLabel: this.state.lookStepLabel,
      camMode: this.state.camMode,
      isFirstPerson: isFps,
      crosshairAimActive: this.crosshairAim.active,
      freeRoam: this.state.freeRoam,
      flyMode: this.flyMode,
      accidentPrompt: this.accidentState.active
        ? {
            active: true,
            title: this.accidentState.title,
            resolved: this.accidentState.resolved,
          }
        : null,
    });
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.world.isSoftwareGl) {
      const gl = this.world.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          const poll = () => {
            if (this.destroyed) return;
            const res = gl.clientWaitSync(sync, 0, 0);
            if (res === gl.ALREADY_SIGNALED || res === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              this.fenceRafId = window.requestAnimationFrame(this.frame);
            } else if (res === gl.WAIT_FAILED) {
              gl.deleteSync(sync);
              this.fenceRafId = window.requestAnimationFrame(this.frame);
            } else {
              window.setTimeout(poll, 4);
            }
          };
          window.setTimeout(poll, 0);
          return;
        }
      }
    }
    this.rafId = window.requestAnimationFrame(this.frame);
  }

  private frame = (): void => {
    if (this.destroyed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const now = performance.now() / 1000;
    this.envTimeSec = (this.envTimeSec + dt) % 3600;
    const animT = this.envTimeSec;

    // Traffic light 3-phase cycle (green -> yellow -> red -> green)
    const isHardSignalLevel = this.state.level === 3 || this.state.level === 5;
    if (this.state.playing && !this.state.paused) {
      const prevPhase = this.world.pedLight.phase;
      const nextSignal = stepTrafficLightState(
        { phase: this.world.pedLight.phase, t: this.world.pedLight.t },
        dt,
        isHardSignalLevel,
      );
      this.world.pedLight.phase = nextSignal.phase;
      this.world.pedLight.t = nextSignal.t;

      if (
        prevPhase === 'green' &&
        nextSignal.phase === 'yellow' &&
        !this.story.active &&
        this.onRoad(this.playerPos.x, this.playerPos.z) &&
        this.inCross(this.playerPos.x, this.playerPos.z) &&
        now - this._yellowClearHintAt > 3
      ) {
        this._yellowClearHintAt = now;
        this.cb.onToast('🟡 Đèn chuyển VÀNG — nhanh chân bước hết qua đường nhé!', 'warn', 2600);
      }
    }

    const lampIntensity = getTrafficLampIntensities(
      this.world.pedLight.phase,
      this.world.pedLight.t,
      now,
      isHardSignalLevel,
    );
    applyTrafficSignalPhaseVisuals(
      this.world.pedLight.redMat,
      this.world.pedLight.yellowMat,
      this.world.pedLight.greenMat,
      this.world.pedLight.phase,
      lampIntensity.red,
      lampIntensity.yellow,
      lampIntensity.green,
    );

    if (this.state.playing && !this.state.paused) {
      this.state.time += dt;
      if (this.state.invuln > 0) this.state.invuln -= dt;
      if (this.state.warnGrace > 0) this.state.warnGrace -= dt;
      if (this.state.shake > 0) this.state.shake = Math.max(0, this.state.shake - dt);

      const nowMs = performance.now();
      const isFps = this.state.camMode === 3;
      const isCycling = this.story.active && this.story.transportMode === 'bike';

      // Apply swipe glide inertia in FPS using unified performance.now() clock
      if (isFps && this.dragLook.pointerId === null && (this.fpsGlide.vx !== 0 || this.fpsGlide.vy !== 0)) {
        const gStep = stepLookGlide(this.fpsGlide, nowMs);
        if (gStep.dx !== 0 || gStep.dy !== 0) {
          this.applyLookDelta(-gStep.dx * 0.0032, -gStep.dy * 0.0028);
        }
      }

      // Keyboard Q/E camera yaw turn in FPS mode
      if (isFps && this.state.introT <= 0) {
        const yawTurn = (this.keys.turnLeft ? 1 : 0) - (this.keys.turnRight ? 1 : 0);
        if (yawTurn !== 0) {
          this.applyLookDelta(yawTurn * dt * 2.05, 0);
        }
      }

      let mx = 0;
      let mz = 0;
      let keySteerTarget = 0;
      if (isFps) {
        const inFwd =
          (this.keys.up ? 1 : 0) -
          (this.keys.down ? 1 : 0) -
          (this.joyVec.active ? this.joyVec.z : 0);
        const inRight =
          (this.keys.right ? 1 : 0) -
          (this.keys.left ? 1 : 0) +
          (this.joyVec.active ? this.joyVec.x : 0);

        if (isCycling && this.state.introT <= 0) {
          // On a bicycle in FPS, Left/Right steers the handlebars & yaw instead of sideways strafing
          if (Math.abs(inRight) > 0.05) {
            this.applyLookDelta(-inRight * dt * 1.75, 0);
            keySteerTarget = clamp(-inRight * 0.28, -0.34, 0.34);
          }
          if (Math.abs(inFwd) > 0.05) {
            const basis = computeForwardRightXZ(this.fpsYaw);
            mx = basis.fwdX * inFwd;
            mz = basis.fwdZ * inFwd;
          }
        } else if (Math.abs(inFwd) > 0.05 || Math.abs(inRight) > 0.05) {
          const basis = computeForwardRightXZ(this.fpsYaw);
          mx = basis.fwdX * inFwd + basis.rightX * inRight;
          mz = basis.fwdZ * inFwd + basis.rightZ * inRight;
        }
      } else {
        mx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        mz = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
        if (this.joyVec.active) {
          mx += this.joyVec.x;
          mz += this.joyVec.z;
        }
      }

      this.fpsBikeSteer = damp(this.fpsBikeSteer, isCycling ? keySteerTarget : 0, 7.5, dt);

      let inputMoving = Math.abs(mx) > 0.05 || Math.abs(mz) > 0.05;
      if (this.state.introT > 0 || this.story.day4SeatCutscene.active) {
        mx = 0;
        mz = 0;
        inputMoving = false;
      }

      if (this.story.active) {
        if (this.story.cartHitCooldown > 0) this.story.cartHitCooldown = Math.max(0, this.story.cartHitCooldown - dt);
        if (isCycling) {
          if (this.isCyclingWrongWay(this.playerPos.x, this.playerPos.z, this.velX, this.velZ)) {
            this.story.wrongWayDur += dt;
          } else {
            this.story.wrongWayDur = 0;
          }
          if (this.isCyclingOnForbiddenSidewalk(this.playerPos.x, this.playerPos.z, this.velX, this.velZ)) {
            this.story.sidewalkBikeDur += dt;
          } else {
            this.story.sidewalkBikeDur = 0;
          }
        } else {
          this.story.wrongWayDur = 0;
          this.story.sidewalkBikeDur = 0;
        }
        if (this.story.phoneCallActive) {
          this.story.phoneRingCooldown -= dt;
          if (this.story.phoneRingCooldown <= 0) {
            this.story.phoneRingCooldown = 3.6;
            if (this.audio.soundOn) this.audio.sndPhoneRing();
          }
        }
      }

      if (this.flyMode && this.state.introT <= 0 && !this.story.day4SeatCutscene.active) {
        const flyUp = (this.keys.space ? 1 : 0) - (this.keys.shift ? 1 : 0);
        this.flyY = clamp(this.flyY + flyUp * 11.5 * dt, 0, 48);
      } else if (!this.flyMode && this.flyY > 0.001) {
        this.flyY = damp(this.flyY, 0, 8, dt);
        if (this.flyY < 0.02) this.flyY = 0;
      }

      const isRain = this.isRainingNow();
      const running = this.keys.shift && !this.flyMode;
      const isMap2 = this.mapId === 2;
      const speed = this.flyMode
        ? 14.0
        : isCycling
          ? this.braking
            ? 0
            : running
              ? isMap2
                ? isRain
                  ? 7.2
                  : 8.4
                : 6.8
              : isMap2
                ? isRain
                  ? 5.6
                  : 6.6
                : 5.5
          : running
            ? isMap2
              ? 5.4
              : 4.4
            : isRain
              ? isMap2
                ? 2.6
                : 2.0
              : isMap2
                ? 3.2
                : 2.5;
      let tvx = 0;
      let tvz = 0;
      if (inputMoving && !(isCycling && this.braking)) {
        const len = Math.hypot(mx, mz);
        if (len > 1) {
          mx /= len;
          mz /= len;
        }
        tvx = mx * speed;
        tvz = mz * speed;
      }

      if (isCycling && isRain && this.braking && Math.hypot(this.velX, this.velZ) > 1.4 && now - this.story.wetBrakeHintAt > 6) {
        this.story.wetBrakeHintAt = now;
        this.cb.onToast('🌧️ Đường mưa trơn — xe trượt xa hơn ngày nắng, nhớ phanh sớm từ xa!', 'warn', 2600);
      }

      const vk = isCycling
        ? isRain
          ? Math.min(1, dt * (this.braking ? 3.8 : inputMoving ? 4.4 : 1.4))
          : Math.min(1, dt * (this.braking ? 12 : inputMoving ? 5.2 : 2.3))
        : Math.min(1, dt * (isRain && !inputMoving ? 6.5 : 10));
      this.velX += (tvx - this.velX) * vk;
      this.velZ += (tvz - this.velZ) * vk;
      const spd = Math.hypot(this.velX, this.velZ);
      const moving = spd > 0.25;
      const ox = this.playerPos.x;
      const oz = this.playerPos.z;

      if (spd > 0.05) {
        let dx = this.velX * dt;
        let dz = this.velZ * dt;

        if (!this.story.active && this.mapId === 2) {
          // Curb protection at Crosswalk 1 (crossing East across South stub)
          if (
            this.state.stage === 1 &&
            this.playerPos.x <= MAP2_SOUTH_STUB.x1 - 0.08 &&
            this.playerPos.x + dx > MAP2_SOUTH_STUB.x1 - 0.08 &&
            this.playerPos.z >= MAP2_CROSS1.z1 - 0.25 &&
            this.playerPos.z <= MAP2_CROSS1.z2 + 0.35
          ) {
            if (!this.state.looked) {
              dx = MAP2_SOUTH_STUB.x1 - 0.08 - this.playerPos.x;
              if (!this._lookHintAt || now - this._lookHintAt > 3) {
                this._lookHintAt = now;
                this.cb.onToast(
                  'Khoan đã! Hãy bấm nút NHÌN Trái – Phải – Trái trước khi qua đường 👀',
                  'warn',
                  2800,
                );
              }
            } else if (!this.pedIsGreen()) {
              dx = MAP2_SOUTH_STUB.x1 - 0.08 - this.playerPos.x;
              if (!this._redHintAt || now - this._redHintAt > 3) {
                this._redHintAt = now;
                this.cb.onToast(
                  this.world.pedLight.phase === 'yellow'
                    ? '🟡 Đèn VÀNG sắp chuyển đỏ — dừng chờ trên vỉa hè, không cố vượt!'
                    : '🚦 Đèn đang ĐỎ — chờ đèn XANH rồi hãy qua!',
                  'warn',
                  2800,
                );
              }
            }
          }

          // Yellow/Red-light curb protection at Crosswalk 2 (or central refuge crosswalk across E-W boulevard)
          if (
            this.state.stage === 2 &&
            !this.pedIsGreen() &&
            this.playerPos.z >= MAP2_EW_ROAD.z2 + 0.08 &&
            this.playerPos.z + dz < MAP2_EW_ROAD.z2 + 0.08 &&
            ((this.playerPos.x >= MAP2_CROSS2.x1 - 0.25 && this.playerPos.x <= MAP2_CROSS2.x2 + 0.25) ||
              (this.playerPos.x >= MAP2_CROSS_CENTER.x1 - 0.25 &&
                this.playerPos.x <= MAP2_CROSS_CENTER.x2 + 0.25))
          ) {
            dz = MAP2_EW_ROAD.z2 + 0.08 - this.playerPos.z;
            if (!this._redHintAt || now - this._redHintAt > 3) {
              this._redHintAt = now;
              this.cb.onToast(
                this.world.pedLight.phase === 'yellow'
                  ? '🟡 Đèn đi bộ đang VÀNG — dừng chờ trên vỉa hè, không cố vượt đại lộ!'
                  : '🚦 Đèn đi bộ đang ĐỎ — chờ đèn XANH rồi qua đại lộ nhé!',
                'warn',
                2800,
              );
            }
          }
        } else if (!this.story.active) {
          if (
            this.state.stage === 1 &&
            !this.state.looked &&
            this.playerPos.z + dz < ROAD.z2 + 0.1 &&
            this.playerPos.z >= ROAD.z2 + 0.1 &&
            this.inCross(this.playerPos.x)
          ) {
            dz = ROAD.z2 + 0.1 - this.playerPos.z;
            if (!this._lookHintAt || now - this._lookHintAt > 3) {
              this._lookHintAt = now;
              this.cb.onToast(
                'Khoan đã! Hãy bấm nút NHÌN Trái – Phải – Trái trước khi qua đường 👀',
                'warn',
                2800,
              );
            }
          }

          if (
            this.state.stage === 1 &&
            this.state.looked &&
            !this.pedIsGreen() &&
            this.playerPos.z + dz < ROAD.z2 + 0.1 &&
            this.playerPos.z >= ROAD.z2 + 0.1 &&
            this.inCross(this.playerPos.x)
          ) {
            dz = ROAD.z2 + 0.1 - this.playerPos.z;
            if (!this._redHintAt || now - this._redHintAt > 3) {
              this._redHintAt = now;
              this.cb.onToast(
                this.world.pedLight.phase === 'yellow'
                  ? '🟡 Đèn VÀNG sắp chuyển đỏ — dừng chờ trên vỉa hè, không cố vượt!'
                  : '🚦 Đèn đang ĐỎ — chờ đèn XANH rồi hãy qua!',
                'warn',
                2800,
              );
            }
          }
        }

        if (this.flyMode && this.flyY > 2.6) {
          const bnds = this.activeBounds();
          this.playerPos.x = clamp(this.playerPos.x + dx, bnds.x1 + 0.5, bnds.x2 - 0.5);
          this.playerPos.z = clamp(this.playerPos.z + dz, bnds.z1 + 0.5, bnds.z2 - 0.5);
        } else {
          const solved = this.moveWithAxisCollision(this.playerPos.x, this.playerPos.z, dx, dz);
          if (Math.abs(solved.x - (this.playerPos.x + dx)) > 0.001) this.velX = 0;
          if (Math.abs(solved.z - (this.playerPos.z + dz)) > 0.001) this.velZ = 0;
          this.playerPos.x = solved.x;
          this.playerPos.z = solved.z;
        }

        if (!isFps && spd > 0.3) {
          const targetAngle = Math.atan2(this.velX, this.velZ);
          let diff = targetAngle - this.playerAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerAngle += diff * Math.min(1, dt * 12);
        }
      }

      if (isFps) {
        this.playerAngle = this.fpsYaw + Math.PI;
      }

      const movedDist = Math.hypot(this.playerPos.x - ox, this.playerPos.z - oz);
      if (isFps) {
        if (isCycling) {
          // Smooth bicycle ride feel (no vertical breathing/footstep bounce)
          this.fpsLatX = 0;
          this.fpsLatZ = 0;
          this.fpsShake.stepped = false;
          this.fpsShake.bobY = damp(this.fpsShake.bobY, 0, 12, dt);
          this.fpsShake.shakeRoll = damp(
            this.fpsShake.shakeRoll,
            this.reducedMotion ? 0 : -this.fpsBikeSteer * 0.14,
            9,
            dt,
          );
          this.fpsShake.shakePitch = damp(
            this.fpsShake.shakePitch,
            this.braking && moving && !this.reducedMotion ? -0.016 : 0,
            11,
            dt,
          );
        } else {
          const proposedLat = updateWalkHeadBob(
            this.fpsShake,
            movedDist,
            moving,
            running,
            this.fpsYaw,
            dt,
            this.reducedMotion,
          );
          const safeLat = pushOutOfObstacles(
            this.playerPos.x + proposedLat.latX,
            this.playerPos.z + proposedLat.latZ,
            PLAYER_RADIUS_M,
            this.activeAabbs,
            this.activeCircles,
            this.activeBounds(),
            1,
          );
          this.fpsLatX = safeLat.x - this.playerPos.x;
          this.fpsLatZ = safeLat.z - this.playerPos.z;
          this.fpsShake.lastLateralX = this.fpsLatX;
          this.fpsShake.lastLateralZ = this.fpsLatZ;

          if (this.fpsShake.stepped) {
            if (this.isRainingNow() && this.nearPuddle()) this.audio.sndSplash();
            else this.audio.sndStep();
          }
        }
      }

      if (movedDist > 0.001) {
        this.walkPhase += movedDist / 0.29;
        if (isCycling) {
          this.stepSndPhase += movedDist / 0.65;
          if (this.stepSndPhase > Math.PI) {
            this.stepSndPhase = 0;
            if (this.isRainingNow() && this.nearPuddle()) this.audio.sndSplash();
          }
        } else if (!isFps) {
          this.stepSndPhase += movedDist / 0.29;
          if (this.stepSndPhase > Math.PI) {
            this.stepSndPhase = 0;
            if (this.isRainingNow() && this.nearPuddle()) this.audio.sndSplash();
            else this.audio.sndStep();
          }
        }
        this.dustIdx = (this.dustIdx + 1) % 36;
        this.world.dustPos[this.dustIdx * 3] = this.playerPos.x + (Math.random() - 0.5) * 0.3;
        this.world.dustPos[this.dustIdx * 3 + 1] = 0.12;
        this.world.dustPos[this.dustIdx * 3 + 2] = this.playerPos.z + (Math.random() - 0.5) * 0.3;
        this.world.dustGeo.attributes.position.needsUpdate = true;
      }

      if (this.story.day4SeatCutscene.active) {
        const cs = this.story.day4SeatCutscene;
        cs.t += dt;
        const p = clamp(cs.t / 1.15, 0, 1);
        const moveRaw = clamp(p / 0.48, 0, 1);
        const moveEase = moveRaw * moveRaw * (3 - 2 * moveRaw);
        const seatX = STORY_LOCATIONS.ballCourt.x;
        const seatZ = STORY_LOCATIONS.ballCourt.z + 0.72;
        this.playerPos.x = cs.startX + (seatX - cs.startX) * moveEase;
        this.playerPos.z = cs.startZ + (seatZ - cs.startZ) * moveEase;

        let angDiff = Math.PI - cs.startAngle;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        this.playerAngle = cs.startAngle + angDiff * moveEase;

        const sitRaw = clamp((p - 0.42) / 0.68, 0, 1);
        const sitEase = sitRaw * sitRaw * (3 - 2 * sitRaw);
        const walkFade = (1 - sitEase) * Math.sin(p * Math.PI * 4) * 0.42;

        this.world.player.visible = true;
        this.fpsHands.setVisible(false);
        this.world.player.position.set(this.playerPos.x, 0.16 - 0.14 * sitEase, this.playerPos.z);
        this.world.player.rotation.y = this.playerAngle;
        this.world.playerLimbs.legL.rotation.x = -1.35 * sitEase + walkFade;
        this.world.playerLimbs.legR.rotation.x = -1.35 * sitEase - walkFade;
        this.world.playerLimbs.armL.rotation.x = -0.82 * sitEase - walkFade * 0.6;
        this.world.playerLimbs.armR.rotation.x = -0.82 * sitEase + walkFade * 0.6;

        if (cs.t >= 1.15) {
          cs.active = false;
          this.openMiniGame('day4_ball_safety');
        }
      } else {
        const basePlayerY = isCycling
          ? 0.34
          : 0.16 + (this.flyY <= 0.05 && moving ? Math.abs(Math.sin(this.walkPhase)) * 0.045 : 0);
        this.world.player.position.set(this.playerPos.x, basePlayerY + this.flyY, this.playerPos.z);
        this.world.player.rotation.y = this.playerAngle;
        if (this.flyY > 0.3) {
          this.world.playerLimbs.legL.rotation.x = 0.18;
          this.world.playerLimbs.legR.rotation.x = -0.18;
          this.world.playerLimbs.armL.rotation.x = -0.45;
          this.world.playerLimbs.armR.rotation.x = -0.45;
        } else if (isCycling) {
          const pedal = moving ? Math.sin(this.walkPhase * 1.4) * 0.32 : 0;
          this.world.playerLimbs.legL.rotation.x = -0.35 + pedal;
          this.world.playerLimbs.legR.rotation.x = -0.35 - pedal;
          this.world.playerLimbs.armL.rotation.x = -0.75;
          this.world.playerLimbs.armR.rotation.x = -0.75;
        } else {
          const swing = moving ? Math.sin(this.walkPhase) * (spd > 3.4 ? 0.66 : 0.55) : 0;
          this.world.playerLimbs.legL.rotation.x = swing;
          this.world.playerLimbs.legR.rotation.x = -swing;
          this.world.playerLimbs.armL.rotation.x = -swing * 0.7;
          this.world.playerLimbs.armR.rotation.x = swing * 0.7;
        }
      }

      // Look animation (1.6s stationary inside crosswalk — rotates head in 3P & smoothly pans camera in FPS)
      if (this.state.lookAnim > 0) {
        if (moving || !this.inLookZone()) {
          this.state.lookAnim = 0;
          this.world.playerLimbs.headG.rotation.y = 0;
          this.fpsLookYawOffset = 0;
          this.state.lookStepLabel = 'Trái–Phải–Trái';
          if (this.state.lookPending) {
            this.state.lookPending = false;
            this.cb.onToast('Nhìn chưa xong — đứng yên ở vạch, nhìn lại nào!', 'warn', 2600);
          }
        } else {
          this.state.lookAnim -= dt;
          const p = 1.6 - this.state.lookAnim;
          let headYaw = 0;
          let fpsPanTarget = 0;
          let stepText = '';
          if (p < 0.5) {
            headYaw = -0.85;
            fpsPanTarget = 0.82;
            stepText = '👈 TRÁI…';
          } else if (p < 1.05) {
            headYaw = 0.85;
            fpsPanTarget = -0.82;
            stepText = '👉 PHẢI…';
          } else {
            headYaw = -0.85;
            fpsPanTarget = 0.82;
            stepText = '👈 TRÁI lần nữa…';
          }
          this.world.playerLimbs.headG.rotation.y = headYaw;
          this.fpsLookYawOffset = damp(this.fpsLookYawOffset, fpsPanTarget, 10, dt);
          this.state.lookStepLabel = stepText;
          if (this.state.lookAnim <= 0) {
            this.world.playerLimbs.headG.rotation.y = 0;
            this.fpsLookYawOffset = 0;
            this.state.lookStepLabel = 'Trái–Phải–Trái';
            if (this.state.lookPending) {
              this.state.lookPending = false;
              this.state.looked = true;
              if (this.story.active) {
                this.adjustStoryPoints(20, 0, '+20 Điểm An Toàn 👀');
                this.cb.onToast('Tuyệt vời! Nhìn Trái – Phải – Trái chuẩn rồi 👀 (+20 Điểm An Toàn)', 'good', 3200);
              } else {
                this.state.lookPoints = 100;
                this.addPoints(100, 'điểm 👀', 'look');
                this.cb.onToast('Giỏi lắm! Nhìn Trái – Phải – Trái rồi mới qua đường nhé 👀', 'good', 3400);
              }
              this.audio.sndGood();
            }
          }
        }
      } else if (this.fpsLookYawOffset !== 0) {
        this.fpsLookYawOffset = damp(this.fpsLookYawOffset, 0, 12, dt);
        if (Math.abs(this.fpsLookYawOffset) < 0.002) this.fpsLookYawOffset = 0;
      }

      const waitZoneNow = this.activeWaitZone();
      if (isFps) {
        this.fpsIdleTime += dt;
        this.fpsMoveBlend = damp(this.fpsMoveBlend, moving ? 1 : 0, 10, dt);
        this.fpsSprintBlend = damp(this.fpsSprintBlend, moving && running ? 1 : 0, 10, dt);
        this.fpsHands.update({
          dt,
          aspect: this.world.camera.aspect,
          walkPhase: isCycling ? this.walkPhase : this.fpsShake.walkPhase,
          moveBlend: this.fpsMoveBlend,
          sprintBlend: this.fpsSprintBlend,
          idleTime: this.fpsIdleTime,
          lookingPose: this.state.lookAnim > 0,
          waitingPose:
            (this.truckState.mode === 'warn' || this.truckState.mode === 'exit') &&
            this.inRect(this.playerPos.x, this.playerPos.z, waitZoneNow),
          cyclingPose: isCycling,
          brakingPose: this.braking,
          steerInput: this.fpsBikeSteer,
          headLookYawOffset: this.fpsLookYawOffset,
          reducedMotion: this.reducedMotion,
        });
      }

      this.checkStage();
      this.checkInteractions();

      // Yellow waiting zone dwell (1.5s stationary during warn/exit)
      if (!this.story.active && !this.state.freeRoam && (this.truckState.mode === 'warn' || this.truckState.mode === 'exit') && !this.state.waited) {
        if (this.inRect(this.playerPos.x, this.playerPos.z, waitZoneNow) && spd < 0.25) {
          this.state.waitDwell += dt;
          if (this.state.waitDwell >= 1.5) {
            this.state.waited = true;
            this.state.waitPoints = 200;
            this.addPoints(200, 'điểm ✋', 'wait');
            this.audio.sndGood();
            this.cb.onToast('Rất ngoan! Em đã đứng chờ đúng ở ô vàng ✋ +200 điểm', 'good', 2600);
          }
        } else {
          this.state.waitDwell = 0;
        }
      } else if (this.truckState.mode !== 'warn' && this.truckState.mode !== 'exit') {
        this.state.waitDwell = 0;
      }

      const inWaitNow = this.inRect(this.playerPos.x, this.playerPos.z, waitZoneNow);
      if (
        !this.story.active &&
        this.truckState.mode === 'exit' &&
        this._wasInWait &&
        !inWaitNow &&
        this.playerPos.x > waitZoneNow.x2 &&
        !this._waitLeaveWarned
      ) {
        this._waitLeaveWarned = true;
        this.cb.onToast('Xe tải vẫn đang ra — ở lại ô vàng đã! 🚚', 'warn', 2600);
      }
      this._wasInWait = inWaitNow;

      if (moving || inputMoving) this.state.idleT = 0;
      else this.state.idleT += dt;
      if (this.state.idleT >= 8) {
        this.state.idleT = -7;
        const idleHint = this.story.active
          ? this.story.mainQuest?.objectiveText || 'Đi theo mũi tên vàng hoặc nhấn E để tương tác nhé!'
          : this.state.stage === 0
            ? 'Đi theo đường chấm vàng tới vạch qua đường nhé! 🚶'
            : this.state.stage === 1 && !this.state.looked
              ? 'Bấm nút NHÌN màu vàng to ở góc phải nhé! 👀'
              : this.state.stage === 1
                ? 'Chờ đèn đi bộ XANH rồi qua đường ở vạch trắng nhé! 🚦'
                : this.truckDanger()
                  ? 'Đứng chờ ở ô vàng khi còi kêu nhé! ✋'
                  : 'Đi dọc lối xanh dương tới cổng trường nhé! 🏫';
        this.cb.onToast(idleHint, '', 3600);
      }

      this.state.blockHint = this.story.active
        ? ''
        : this.state.stage === 1 && !this.state.looked
          ? '👀 Bấm NHÌN trước khi qua đường'
          : (this.state.stage === 1 && this.state.looked && !this.pedIsGreen()) ||
              (this.mapId === 2 && this.state.stage === 2 && !this.pedIsGreen() && this.playerPos.z > MAP2_EW_ROAD.z2)
            ? this.world.pedLight.phase === 'yellow'
              ? '🟡 Đèn vàng — dừng lại chờ'
              : '🚦 Đèn đỏ — chờ đèn xanh'
            : '';

      // Danger red vignette
      let dangerNear = false;
      if (this.onRoad(this.playerPos.x, this.playerPos.z)) {
        const allV = [...this.world.cars, ...this.world.bikes];
        for (let vi = 0; vi < allV.length; vi++) {
          const v = allV[vi];
          const nearX = v.axis === 'z' ? 1.8 : 4.2;
          const nearZ = v.axis === 'z' ? 4.2 : 1.8;
          if (
            Math.abs(v.g.position.x - this.playerPos.x) < nearX &&
            Math.abs(v.g.position.z - this.playerPos.z) < nearZ
          ) {
            dangerNear = true;
          }
        }
        if (this.inBlindSpot(this.playerPos.x, this.playerPos.z)) dangerNear = true;
      }
      if (this.vignetteEl) {
        this.vignetteEl.style.opacity = dangerNear
          ? String(this.reducedMotion ? 0.55 : 0.45 + Math.sin(now * 10) * 0.3)
          : String(this.state.shake > 0 ? this.state.shake : 0);
      }

      // Emergency crash cleanup countdown
      if (this.accidentState.active && this.accidentState.resolved && this.accidentState.clearTimer > 0) {
        this.accidentState.clearTimer -= dt;
        if (this.accidentState.clearTimer <= 0) {
          this.clearAccidentState();
          this.emitHud(true);
        }
      }

      // Build reusable spatial vehicle list (zero per-frame allocations)
      const carCount = this.world.cars.length;
      const bikeCount = this.world.bikes.length;
      const totalVeh = carCount + bikeCount;
      while (this.spatialVehiclesPool.length < totalVeh) {
        this.spatialVehiclesPool.push({ x: 0, z: 0, yaw: 0, r: 1, crashed: false });
      }
      this.spatialVehiclesPool.length = totalVeh;
      for (let i = 0; i < carCount; i++) {
        const c = this.world.cars[i];
        const slot = this.spatialVehiclesPool[i];
        slot.x = c.x;
        slot.z = c.z;
        slot.yaw = c.yaw ?? c.g.rotation.y;
        slot.r = c.r;
        slot.crashed = false;
      }
      for (let i = 0; i < bikeCount; i++) {
        const b = this.world.bikes[i];
        const slot = this.spatialVehiclesPool[carCount + i];
        slot.x = b.x;
        slot.z = b.z;
        slot.yaw = b.yaw ?? b.g.rotation.y;
        slot.r = b.r;
        slot.crashed = Boolean(b.crashed);
      }

      const blinkOn = Math.floor(now * 3.6) % 2 === 0;
      const setBlinkers = (v: MovingVehicle, side: 'left' | 'right' | 'none') => {
        if (v.turnLMat) v.turnLMat.emissiveIntensity = side === 'left' && blinkOn ? 3.4 : 0.08;
        if (v.turnRMat) v.turnRMat.emissiveIntensity = side === 'right' && blinkOn ? 3.4 : 0.08;
      };

      const isJam = LEVELS[this.state.level].jam;
      const xLim = this.mapId === 2 ? 92 : 32;
      const zLim = this.mapId === 2 ? 82 : 24;

      const updateVehicleEntity = (
        v: MovingVehicle,
        poolIdx: number,
        bikeIdx: number,
        wheelRadius: number,
      ) => {
        if (v.crashed) {
          v.crashTimer = (v.crashTimer ?? 0) + dt;
          v.g.position.set(v.x, 0.24, v.z);
          v.g.rotation.z = 1.24;
          if (v.hazardsGroup) {
            v.hazardsGroup.visible = true;
            const pulseS = 0.92 + Math.abs(Math.sin(now * 6)) * 0.24;
            v.hazardsGroup.scale.set(pulseS, 1, pulseS);
          }
          if (v.turnLMat) v.turnLMat.emissiveIntensity = blinkOn ? 3.4 : 0.1;
          if (v.turnRMat) v.turnRMat.emissiveIntensity = blinkOn ? 3.4 : 0.1;
          return;
        }

        const headway = resolveVehicleHeadway(poolIdx, this.spatialVehiclesPool, v.bike ? 2.5 : 3.8);
        const curYaw = v.yaw ?? v.g.rotation.y;
        if (headway.pushOutDist > 0) {
          v.x -= Math.sin(curYaw) * headway.pushOutDist * 0.4;
          v.z -= Math.cos(curYaw) * headway.pushOutDist * 0.4;
        }

        let effectiveSpeed = 0;
        let turnSide: 'left' | 'right' | 'none' = 'none';

        if (v.waypoints && v.waypoints.length >= 2) {
          const idx = v.wpIdx ?? 1;
          const tgt = v.waypoints[idx];
          const dx = tgt.x - v.x;
          const dz = tgt.z - v.z;
          const dist = Math.hypot(dx, dz);
          effectiveSpeed = Math.abs(v.speed) * headway.speedScale;
          const step = effectiveSpeed * dt;

          let targetYaw = curYaw;
          if (dist > 0.001) {
            targetYaw = Math.atan2(dx, dz);
          }

          // Anticipate upcoming corner turn signal before reaching waypoint
          if (dist < 10.5 && idx + 1 < v.waypoints.length) {
            const nxt = v.waypoints[idx + 1];
            const nextYaw = Math.atan2(nxt.x - tgt.x, nxt.z - tgt.z);
            const upcomingDiff = wrapAngleDiff(nextYaw - targetYaw);
            turnSide = computeTurnSignalFromYawDelta(upcomingDiff, 0.18);
          }

          if (dist <= step + 0.05) {
            v.x = tgt.x;
            v.z = tgt.z;
            if (idx + 1 < v.waypoints.length) {
              v.wpIdx = idx + 1;
            } else {
              v.x = v.waypoints[0].x;
              v.z = v.waypoints[0].z;
              v.wpIdx = 1;
              v.accidentRolled = false;
              const startYaw = Math.atan2(v.waypoints[1].x - v.x, v.waypoints[1].z - v.z);
              v.yaw = startYaw;
              v.g.rotation.y = startYaw;
            }
          } else if (dist > 0.001) {
            v.x += (dx / dist) * step;
            v.z += (dz / dist) * step;
            const prevYaw = v.yaw ?? targetYaw;
            const nextYaw = dampAngle(prevYaw, targetYaw, 6.2, dt);
            const yawDiff = wrapAngleDiff(targetYaw - prevYaw);
            v.yaw = nextYaw;
            v.g.rotation.y = nextYaw;
            v.roll = damp(v.roll ?? 0, clamp(-yawDiff * 0.42, -0.15, 0.15), 8, dt);
            v.g.rotation.z = v.roll;
            if (Math.abs(yawDiff) > 0.08) {
              turnSide = computeTurnSignalFromYawDelta(yawDiff, 0.08);
            }
            v.axis = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z';
          }
          v.g.position.set(
            v.x,
            v.bike ? 0.12 + (effectiveSpeed > 0.2 ? Math.abs(Math.sin(now * 14 + v.x + v.z)) * 0.012 : 0) : 0.12,
            v.z,
          );
          v.wheels.forEach((w) => {
            w.rotation.x += (effectiveSpeed / wheelRadius) * dt;
          });
          if (v.brakeMat) v.brakeMat.emissiveIntensity = headway.braking ? 2.4 : 0.25;
          setBlinkers(v, turnSide);
        } else {
          const baseYaw = v.axis === 'z' ? (v.speed >= 0 ? 0 : Math.PI) : v.east ? Math.PI / 2 : -Math.PI / 2;
          v.yaw = baseYaw;
          v.g.rotation.y = baseYaw;
          v.roll = damp(v.roll ?? 0, 0, 8, dt);
          v.g.rotation.z = v.roll;
          setBlinkers(v, 'none');

          if (!isJam || (v.bike && v.weave)) {
            effectiveSpeed = v.speed * headway.speedScale;
            if (v.axis === 'z') {
              v.z += effectiveSpeed * dt;
              if (v.speed > 0 && v.z > zLim) {
                v.z = -zLim;
                v.accidentRolled = false;
              }
              if (v.speed < 0 && v.z < -zLim) {
                v.z = zLim;
                v.accidentRolled = false;
              }
              v.g.position.z = v.z;
            } else {
              v.x += effectiveSpeed * dt;
              if (v.speed > 0 && v.x > xLim) {
                v.x = -xLim;
                v.accidentRolled = false;
              }
              if (v.speed < 0 && v.x < -xLim) {
                v.x = xLim;
                v.accidentRolled = false;
              }
              v.g.position.x = v.x;
            }
            v.g.position.y = v.bike
              ? 0.12 + (Math.abs(effectiveSpeed) > 0.2 ? Math.abs(Math.sin(now * 14 + v.x + v.z)) * 0.012 : 0)
              : 0.12;
            v.wheels.forEach((w) => {
              w.rotation.x += (Math.abs(effectiveSpeed) / wheelRadius) * dt * (v.bike ? 1 : Math.sign(v.speed || 1));
            });
            if (v.brakeMat) v.brakeMat.emissiveIntensity = headway.braking ? 2.4 : 0.25;
          } else {
            if (v.creep > 0) {
              v.creep -= dt;
              const creepSp = (v.bike ? 0.8 : 1.5) * headway.speedScale;
              v.x += (v.east ? creepSp : -creepSp) * dt;
              if (v.east && v.x > xLim) {
                v.x = -xLim;
                v.accidentRolled = false;
              }
              if (!v.east && v.x < -xLim) {
                v.x = xLim;
                v.accidentRolled = false;
              }
              v.g.position.x = v.x;
              v.wheels.forEach((w) => {
                w.rotation.x += (v.bike ? 3 : 5) * headway.speedScale * dt * (v.east ? 1 : -1);
              });
              if (v.brakeMat) v.brakeMat.emissiveIntensity = headway.braking ? 2.4 : 0.2;
              effectiveSpeed = creepSp;
            } else {
              v.creepT -= dt;
              if (v.creepT <= 0) {
                v.creep = (v.bike ? 0.7 : 1.2) + Math.random() * (v.bike ? 0.5 : 0.8);
                v.creepT = (v.bike ? 5 : 2) + Math.random() * (v.bike ? 6 : 2);
              }
              if (v.brakeMat) v.brakeMat.emissiveIntensity = 2.4;
            }
            v.g.position.y = 0.12 + Math.sin(now * 9 + v.x) * 0.006;
          }
        }

        // Boy phố wheelies, exhaust revving ("nẹt bô"), & 5% crash probability
        if (v.bike && v.variant === 'boy_pho') {
          const cycle = (now + bikeIdx * 2.1) % 6.2;
          const wantWheelie = Math.abs(effectiveSpeed) > 3.6 && cycle < 2.1;
          const targetWheelie = wantWheelie ? 0.38 : 0;
          v.wheelieAngle = damp(v.wheelieAngle ?? 0, targetWheelie, 7.5, dt);
          if (v.wheelieGroup) {
            v.wheelieGroup.rotation.x = -v.wheelieAngle;
          }

          v.revCooldown = (v.revCooldown ?? 4.0) - dt;
          if (v.revCooldown <= 0) {
            v.revCooldown = 4.2 + Math.random() * 4.2;
            const distToPlayer = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
            if (distToPlayer < 34 && this.state.playing && !this.state.paused && !this.story.active) {
              this.audio.sndExhaustRev();
            }
          }

          if (!v.accidentRolled && !this.accidentState.active && !this.story.active) {
            const distToPlayer = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
            if (distToPlayer < 22) {
              v.accidentRolled = true;
              if (shouldTriggerBoyPhoCrash(Math.random(), 0.05)) {
                this.triggerCrashOnBike(bikeIdx);
              }
            }
          }
        }
      };

      for (let i = 0; i < carCount; i++) {
        updateVehicleEntity(this.world.cars[i], i, -1, 0.3);
      }
      for (let i = 0; i < bikeCount; i++) {
        updateVehicleEntity(this.world.bikes[i], carCount + i, i, 0.27);
      }

      if (!this._whooshAt || now - this._whooshAt > 1.5) {
        const allW = [...this.world.cars, ...this.world.bikes];
        for (let wi = 0; wi < allW.length; wi++) {
          const wv = allW[wi];
          const wx = wv.axis === 'z' ? 2.6 : 6;
          const wz = wv.axis === 'z' ? 6 : 2.6;
          if (
            Math.abs(wv.g.position.x - this.playerPos.x) < wx &&
            Math.abs(wv.g.position.z - this.playerPos.z) < wz
          ) {
            this.audio.sndWhoosh();
            this._whooshAt = now;
            break;
          }
        }
      }

      if (!this.story.active && this.state.stage === 2 && this.inRect(this.playerPos.x, this.playerPos.z, this.activeGateZone())) {
        this.winGame();
      }

      this.world.storyLayer.update(
        dt,
        now,
        moving,
        this.story.transportMode === 'bike',
        spd,
        this.story.isDusk,
        this.story.day,
      );
    }

    if (!this.state.paused && !this.story.active && !this.state.freeRoam) this.updateTruck(dt);

    // Environment animations
    this.world.clouds.forEach((cl) => {
      cl.g.position.x += cl.speed * dt;
      if (cl.g.position.x > 34) cl.g.position.x = -34;
    });

    const mPos = this.world.moteGeo.attributes.position.array as Float32Array;
    for (let mi2 = 0; mi2 < this.world.moteCount; mi2++) {
      mPos[mi2 * 3] =
        this.world.moteBase[mi2 * 3] +
        Math.sin(animT * 0.24 + mi2 * 1.7) * 0.9 +
        ((animT * 0.35 + mi2 * 0.61) % 6);
      if (mPos[mi2 * 3] > 22) mPos[mi2 * 3] -= 44;
      mPos[mi2 * 3 + 1] = this.world.moteBase[mi2 * 3 + 1] + Math.sin(animT * 0.5 + mi2 * 2.3) * 0.35;
      mPos[mi2 * 3 + 2] = this.world.moteBase[mi2 * 3 + 2] + Math.cos(animT * 0.19 + mi2) * 0.7;
    }
    this.world.moteGeo.attributes.position.needsUpdate = true;

    this.world.birds.forEach((b) => {
      b.g.position.x += dt * 2.2;
      b.g.position.y += Math.sin(animT * 2 + b.ph) * dt * 0.4;
      if (b.g.position.x > 30) b.g.position.x = -30;
      const flap = Math.sin(animT * 9 + b.ph) * 0.55;
      b.w1.rotation.z = flap;
      b.w2.rotation.z = -flap;
    });

    const wind = sampleWindGust(animT);
    for (let ti = 0; ti < this.world.treeSways.length; ti++) {
      const tr = this.world.treeSways[ti];
      const sw = Math.sin(animT * 1.45 + tr.phase) * 0.55 + Math.sin(animT * 2.7 + tr.phase * 1.9) * 0.25;
      const lean = (0.35 + sw * 0.65) * wind.gust * tr.amp;
      tr.obj.rotation.z = -(lean + wind.directionShift * tr.amp * 0.28);
      tr.obj.rotation.x = Math.cos(animT * 1.18 + tr.phase * 1.3) * 0.45 * wind.gust * tr.amp;
    }

    for (let fi = 0; fi < this.world.flags.length; fi++) {
      const fl = this.world.flags[fi];
      const fp = fl.mesh.geometry.attributes.position.array as Float32Array;
      simulateClothFlagVertices(fp, fl.base, fl.width, fl.height, animT, fl.phase, wind);
      fl.mesh.geometry.attributes.position.needsUpdate = true;
      fl.mesh.geometry.computeVertexNormals();
    }

    if (this.world.excavator.cab && this.world.excavator.arm1 && this.world.excavator.arm2) {
      this.world.excavator.cab.rotation.y = Math.sin(animT * 0.45) * 0.5;
      this.world.excavator.arm1.rotation.z = Math.sin(animT * 0.9) * 0.16;
      this.world.excavator.arm2.rotation.z = Math.sin(animT * 0.9 + 1.2) * 0.22;
    }

    this.world.workers.forEach((w, wi) => {
      if (w.wave) w.arm.rotation.z = -2.2 + Math.sin(animT * 5) * 0.45;
      else w.arm.rotation.z = Math.sin(animT * 1.5 + wi) * 0.08;
    });

    this.world.teacher.paddle.rotation.z = Math.sin(animT * 2.2) * 0.14;
    const teacherBaseYaw = this.mapId === 2 ? Math.PI * 0.2 : 0.5;
    this.world.teacher.g.rotation.y = teacherBaseYaw + Math.sin(animT * 0.8) * 0.15;

    this.world.walkers.forEach((w) => {
      const wdx = w.dir * w.speed * dt;
      w.x += wdx;
      if (w.x > w.maxX) {
        w.x = w.maxX;
        w.dir = -1;
      }
      if (w.x < w.minX) {
        w.x = w.minX;
        w.dir = 1;
      }
      w.g.position.x = w.x;
      w.g.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      w.phase += Math.abs(wdx) / 0.55;
      const ws = Math.sin(w.phase) * 0.4;
      w.l1.rotation.x = ws;
      w.l2.rotation.x = -ws;
    });

    this.world.cyclists.forEach((cyc) => {
      cyc.x += cyc.dir * cyc.speed * dt;
      if (cyc.x > cyc.maxX) {
        cyc.x = cyc.maxX;
        cyc.dir = -1;
        cyc.g.rotation.y = -Math.PI / 2;
      }
      if (cyc.x < cyc.minX) {
        cyc.x = cyc.minX;
        cyc.dir = 1;
        cyc.g.rotation.y = Math.PI / 2;
      }
      cyc.g.position.x = cyc.x;
      cyc.g.position.y = 0.1 + Math.abs(Math.sin(animT * 6 + cyc.z)) * 0.015;
      cyc.wheels.forEach((w) => {
        w.rotation.x += cyc.dir * cyc.speed * dt * 3;
      });
    });

    (this.world.sparks.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(animT * 4) * 0.35;
    this.world.sparks.rotation.y += dt * 0.4;
    this.world.sparks.visible = !this.story.active;

    const pulse = 1 + Math.sin(animT * 3.2) * 0.07;
    this.world.goalRing.scale.set(pulse, pulse, 1);
    this.world.crossRing.scale.set(pulse, pulse, 1);
    this.world.crossRing.visible = !this.story.active && this.state.stage < 2;
    this.world.waitMat.opacity = 0.65 + Math.sin(animT * 3.2) * 0.25;

    const tgt2 = this.guideTarget();
    this.world.goalRing.visible = !this.story.active;
    this.world.guideArrow.position.x +=
      (tgt2.x - this.world.guideArrow.position.x) * Math.min(1, dt * 4);
    this.world.guideArrow.position.z +=
      (tgt2.z - this.world.guideArrow.position.z) * Math.min(1, dt * 4);
    this.world.guideArrow.position.y = 2.6 + Math.sin(animT * 3) * 0.28;
    this.world.guideArrow.rotation.y += dt * 1.2;
    const distToTarget = Math.hypot(this.playerPos.x - tgt2.x, this.playerPos.z - tgt2.z);
    this.world.guideArrow.visible = this.state.playing && distToTarget >= 1.45;
    this.world.guideGroup.visible = this.state.playing;

    this.world.guideDots.forEach((d) => {
      if (this.state.playing && !this.state.paused && !d.userData.collected) {
        const ddx = this.playerPos.x - d.position.x;
        const ddz = this.playerPos.z - d.position.z;
        if (ddx * ddx + ddz * ddz < 1.1 * 1.1) {
          d.userData.collected = true;
          d.visible = false;
        }
      }
      if (!d.visible) return;
      const ph = (animT * 2.2 - (d.userData.i as number) * 0.35) % 6.28;
      const s = 0.75 + Math.max(0, Math.sin(ph)) * 0.55;
      d.scale.set(s, s, 1);
      const dm = d.material as THREE.MeshBasicMaterial;
      const onDrive =
        this.mapId === 2
          ? d.position.x > MAP2_DRIVE.x1 - 0.2 && d.position.x < MAP2_DRIVE.x2 + 0.2 && d.position.z > 14.5 * MAP2_SCALE
          : d.position.x > 3.65 && d.position.x < 6.35;
      if (this.truckDanger() && onDrive) dm.opacity = 0.15;
      else dm.opacity = 0.55 + Math.max(0, Math.sin(ph)) * 0.45;
    });

    const wantRain =
      this.isRainingNow() &&
      this.state.playing &&
      !this.state.paused &&
      this.audio.soundOn;
    if (wantRain && !this.audio.isRainActive()) this.audio.setRainNoise(true);
    else if (!wantRain && this.audio.isRainActive()) this.audio.setRainNoise(false);

    if (this.world.rain.visible) {
      const pos = this.world.rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < this.world.rainCount; i++) {
        pos[i * 3 + 1] -= dt * 14;
        pos[i * 3] -= dt * 1.5;
        pos[i * 3 + 2] += dt * 0.7;
        if (pos[i * 3 + 1] < 0) {
          pos[i * 3 + 1] = 15;
          pos[i * 3] = this.playerPos.x - 28 + Math.random() * 56;
          pos[i * 3 + 2] = -8 + Math.random() * 26;
        }
      }
      this.world.rainGeo.attributes.position.needsUpdate = true;

      this.world.ripples.forEach((rp, rpi) => {
        const rs = 0.6 + ((animT * 0.9 + rpi * 0.37) % 1) * 1.6;
        rp.scale.set(rs, rs, 1);
        (rp.material as THREE.MeshBasicMaterial).opacity =
          0.6 * (1 - ((animT * 0.9 + rpi * 0.37) % 1));
      });

      if (!this.state.paused && Math.random() < dt * 0.06) {
        const restoreHemi = !this.story.active && this.mapId === 2 ? 0.28 : 0.48;
        this.world.hemi.intensity = 1.65;
        window.setTimeout(() => (this.world.hemi.intensity = restoreHemi), 90);
        window.setTimeout(() => (this.world.hemi.intensity = 1.05), 160);
        window.setTimeout(() => (this.world.hemi.intensity = restoreHemi), 240);
        if (this.state.thunderTO) window.clearTimeout(this.state.thunderTO);
        this.state.thunderTO = window.setTimeout(() => this.audio.sndThunder(), 500);
      }
    }

    if (this.mapId === 2) {
      this.world.chunkManager?.update(this.playerPos.x, this.playerPos.z, dt);
      this.world.chunkManager?.updateWindSway(animT, wind.gust, wind.directionShift);
      this.world.updateNightEffects(animT);
      if (this.world.sun.castShadow) {
        this.world.sun.position.set(this.playerPos.x + 20, 32, this.playerPos.z + 20);
        this.world.sun.target.position.set(this.playerPos.x, 0, this.playerPos.z);
        this.world.sun.target.updateMatrixWorld();
      }
    }

    const streetLightsActive = !this.story.active && this.mapId === 2;
    const bikeHeadlightOn =
      this.story.active &&
      this.story.transportMode === 'bike' &&
      (this.story.isDusk || this.story.isRaining);
    this.world.updateDynamicLights(
      this.camTarget.x,
      this.camTarget.z,
      this.playerPos.x,
      this.playerPos.z,
      this.playerAngle,
      bikeHeadlightOn,
      streetLightsActive,
    );

    this.drawMinimap(performance.now());

    // Camera choreography (pre-allocated vectors)
    this.camTarget.x += (this.playerPos.x - this.camTarget.x) * Math.min(1, dt * 3.5);
    this.camTarget.z += (this.playerPos.z - this.camTarget.z) * Math.min(1, dt * 3.5);
    const maxCamX = this.mapId === 2 ? MAP2_WORLD_HALF_W - 6 : 14;
    const camX = Math.max(
      -maxCamX,
      Math.min(maxCamX, this.mapId === 2 ? this.camTarget.x : this.camTarget.x * 0.82),
    );
    const minCamZ = this.mapId === 2 ? -(MAP2_WORLD_HALF_D - 6) : 3.5;
    const maxCamZ = this.mapId === 2 ? MAP2_WORLD_HALF_D - 6 : 12;
    const camZ = Math.max(minCamZ, Math.min(maxCamZ, this.camTarget.z));

    let shX = 0;
    let shY = 0;
    if (this.state.shake > 0 && !this.reducedMotion) {
      const shT = 0.55 - this.state.shake;
      const shEnv = 0.25 * Math.exp(-6 * shT);
      shX = shEnv * Math.sin(40 * shT);
      shY = shEnv * Math.cos(40 * shT) * 0.7;
    }

    const dangerCam = this.truckDanger() || this.truckState.mode === 'away';
    const dzMul = dangerCam ? 1.2 : 1;
    const dLift = dangerCam ? 3 : 0;
    const lookEast = dangerCam ? 3.5 : 0;

    if (this.state.introT > 0 && this.state.playing) {
      const prevIntro = this.state.introT;
      this.state.introT = Math.max(0, this.state.introT - dt);
      const dur = this.state.camMode === 3 ? 1.3 : 2.4;
      const ip = 1 - this.state.introT / dur;
      const ie = 1 - Math.pow(1 - ip, 3);
      if (this.state.camMode === 3) {
        const startPosX = camX + 4;
        const startPosY = 10;
        const startPosZ = camZ + 8;
        this.desPos.set(
          startPosX + (this.playerPos.x - startPosX) * ie + shX,
          startPosY + (PLAYER_WALK_EYE_HEIGHT_M - startPosY) * ie + shY,
          startPosZ + (this.playerPos.z - startPosZ) * ie,
        );
        const basis = computeForwardRightXZ(this.fpsYaw);
        this.desLook.set(
          this.playerPos.x + basis.fwdX * 6,
          PLAYER_WALK_EYE_HEIGHT_M - 0.3,
          this.playerPos.z + basis.fwdZ * 6,
        );
        this.world.camera.rotation.order = 'XYZ';
        this.world.camera.position.copy(this.desPos);
        this.world.camera.lookAt(this.desLook);
        if (prevIntro > 0 && this.state.introT <= 0) {
          this.world.player.visible = false;
          this.fpsHands.setVisible(true);
          this.world.camera.rotation.order = 'YXZ';
        }
      } else {
        const startIX = this.mapId === 2 ? 0.0 : 10.1;
        const startIY = this.mapId === 2 ? 38 : 26;
        const startIZ = this.mapId === 2 ? 46 : camZ + 20;
        const endIY = this.mapId === 2 ? 6.8 : 12;
        const endIZ = this.mapId === 2 ? camZ + 8.6 : camZ + 10;
        const endLookY = this.mapId === 2 ? 1.3 : 0;
        const endLookZ = this.mapId === 2 ? this.camTarget.z - 3.6 : this.camTarget.z - 2.5;
        const ix = startIX + (camX - startIX) * ie;
        const iy = startIY + (endIY - startIY) * ie;
        const iz = startIZ + (endIZ - startIZ) * ie;
        this.desPos.set(ix + shX, iy + shY, iz);
        const lookStartX = this.mapId === 2 ? 0 : this.camTarget.x * 0.95;
        const lookStartZ = this.mapId === 2 ? -2 : this.camTarget.z - 2.5;
        this.desLook.set(
          lookStartX + (this.camTarget.x * 0.95 - lookStartX) * ie,
          endLookY * ie,
          lookStartZ + (endLookZ - lookStartZ) * ie,
        );
        this.world.camera.rotation.order = 'XYZ';
        this.world.camera.position.copy(this.desPos);
        this.world.camera.lookAt(this.desLook);
      }
    } else if (this.state.gateViewT > 0) {
      this.state.gateViewT = Math.max(0, this.state.gateViewT - dt);
      this.fpsHands.setVisible(false);
      this.world.player.visible = true;
      if (this.mapId === 2) {
        this.desPos.set(6.4 * MAP2_SCALE + shX, 5.8 + shY, 0.5 * MAP2_SCALE);
        this.desLook.set(8.8 * MAP2_SCALE, 3.0, -9.0 * MAP2_SCALE);
      } else {
        this.desPos.set(3.2 + shX, 4.2 + shY, 5.2);
        this.desLook.set(10.1, 2.4, -3.4);
      }
      this.world.camera.rotation.order = 'XYZ';
      this.world.camera.position.copy(this.desPos);
      this.world.camera.lookAt(this.desLook);
      if (this.state.gateViewT <= 0 && this.state.camMode === 3) {
        this.world.player.visible = false;
        this.fpsHands.setVisible(true);
        this.world.camera.rotation.order = 'YXZ';
      }
    } else if (this.story.day4SeatCutscene.active) {
      const seatP = clamp(this.story.day4SeatCutscene.t / 1.15, 0, 1);
      const seatEase = seatP * seatP * (3 - 2 * seatP);
      const bx = STORY_LOCATIONS.ballCourt.x;
      const bz = STORY_LOCATIONS.ballCourt.z;
      this.desPos.set(
        bx + 3.4 - 0.65 * seatEase + shX,
        2.95 - 0.5 * seatEase + shY,
        bz + 2.35 - 0.45 * seatEase,
      );
      this.desLook.set(bx, 0.92, bz);
      this.world.camera.rotation.order = 'XYZ';
      this.world.camera.position.lerp(this.desPos, Math.min(1, dt * 8));
      this.world.camera.lookAt(this.desLook);
    } else if (this.state.camMode === 3) {
      // First-Person View (YXZ orientation + head-bob without coordinate drift)
      const bikeEyeBoost = this.story.active && this.story.transportMode === 'bike' ? 0.08 : 0;
      this.desPos.set(
        this.playerPos.x + this.fpsLatX + shX,
        PLAYER_WALK_EYE_HEIGHT_M + bikeEyeBoost + this.fpsShake.bobY + this.flyY + shY,
        this.playerPos.z + this.fpsLatZ,
      );
      const effectiveYaw = this.fpsYaw + this.fpsLookYawOffset;
      const clampedPitch = clamp(this.fpsPitch, -WALK_PITCH_LIMIT_RAD, WALK_PITCH_LIMIT_RAD);

      if (this.state.camBlend > 0) {
        this.state.camBlend = Math.max(0, this.state.camBlend - dt);
        let bk = 1 - this.state.camBlend / 0.35;
        bk = bk * bk * (3 - 2 * bk);
        this.world.camera.position.lerpVectors(this.camFromPos, this.desPos, bk);
        this.camBlendEuler.set(
          clampedPitch + this.fpsShake.shakePitch,
          effectiveYaw,
          this.fpsShake.shakeRoll,
        );
        this.camTargetQuat.setFromEuler(this.camBlendEuler);
        this.world.camera.quaternion.slerpQuaternions(this.camFromQuat, this.camTargetQuat, bk);
      } else {
        this.world.camera.position.copy(this.desPos);
        applyYawPitchToCamera(
          this.world.camera,
          effectiveYaw,
          clampedPitch,
          this.fpsShake.shakePitch,
          this.fpsShake.shakeRoll,
        );
      }
    } else {
      if (this.mapId === 2) {
        if (this.state.camMode === 1) {
          this.desPos.set(camX + shX, 4.0 + dLift + this.flyY + shY, camZ + 5.6 * dzMul);
          this.desLook.set(this.camTarget.x * 0.98 + lookEast, 1.35 + this.flyY, this.camTarget.z - 4.2);
        } else if (this.state.camMode === 2) {
          this.desPos.set(this.camTarget.x + shX, 42 + dLift + this.flyY, this.camTarget.z + 4.0);
          this.desLook.set(this.camTarget.x + lookEast * 0.5, this.flyY, this.camTarget.z - 0.5);
        } else {
          this.desPos.set(camX + shX, 6.8 + dLift + this.flyY + shY, camZ + 8.6 * dzMul);
          this.desLook.set(this.camTarget.x * 0.96 + lookEast, 1.3 + this.flyY, this.camTarget.z - 3.6);
        }
      } else if (this.state.camMode === 1) {
        this.desPos.set(camX + shX, 9.5 + dLift + this.flyY + shY, camZ + 8.5 * dzMul);
        this.desLook.set(this.camTarget.x * 0.97 + lookEast, this.flyY, this.camTarget.z - 0.8);
      } else if (this.state.camMode === 2) {
        this.desPos.set(this.camTarget.x + shX, 25 + dLift + this.flyY, this.camTarget.z + 2.5);
        this.desLook.set(this.camTarget.x + lookEast * 0.5, this.flyY, this.camTarget.z - 0.5);
      } else {
        this.desPos.set(camX + shX, 12 + dLift + this.flyY + shY, camZ + 10 * dzMul);
        this.desLook.set(this.camTarget.x * 0.95 + lookEast, this.flyY, this.camTarget.z - 2.5);
      }

      if (this.state.camBlend > 0) {
        this.state.camBlend = Math.max(0, this.state.camBlend - dt);
        let bk = 1 - this.state.camBlend / 0.4;
        bk = bk * bk * (3 - 2 * bk);
        this.desPos.lerpVectors(this.camFromPos, this.desPos, bk);
        this.desLook.lerpVectors(this.camFromLook, this.desLook, bk);
      }

      this.world.camera.rotation.order = 'XYZ';
      this.world.camera.position.copy(this.desPos);
      this.world.camera.lookAt(this.desLook);
    }

    this.world.renderer.render(this.world.scene, this.world.camera);
    this.emitHud();
    if (this.story.active) this.emitStoryHud();
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.destroyed = true;
    this.releaseCrosshairAim();
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    if (this.fenceRafId) window.cancelAnimationFrame(this.fenceRafId);
    window.clearTimeout(this.tipTimeoutId);
    window.clearTimeout(this.quizTimeoutId);
    if (this.state.thunderTO) window.clearTimeout(this.state.thunderTO);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('blur', this.releaseAllControls);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.world.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onCanvasPointerDown);
    dom.removeEventListener('contextmenu', this.onCanvasContextMenu);
    window.removeEventListener('pointermove', this.onWindowPointerMove);
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    window.removeEventListener('pointercancel', this.onWindowPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.skyTexDusk?.dispose();
    this.fpsHands.dispose();
    this.audio.dispose();
    this.world.dispose();
    if (typeof window !== 'undefined') {
      delete (window as unknown as Record<string, unknown>).__TRAFFIC_DEBUG__;
    }
  }
}
