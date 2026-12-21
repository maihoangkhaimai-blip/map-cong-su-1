import * as THREE from 'three';
import { clamp, damp } from './movement-controller';

export interface FpsHandsUpdateParams {
  dt: number;
  aspect: number;
  walkPhase: number;
  moveBlend: number;
  sprintBlend: number;
  idleTime: number;
  lookingPose: boolean;
  waitingPose: boolean;
  cyclingPose?: boolean;
  brakingPose?: boolean;
  steerInput?: number;
  headLookYawOffset?: number;
  reducedMotion: boolean;
}

export interface FpsBikeVisualState {
  bikeColorHex?: string;
  hasBread?: boolean;
  hasMeat?: boolean;
  basketPacked?: boolean;
  headlightOn?: boolean;
}

interface ArmRigRefs {
  pivot: THREE.Group;
  armBody: THREE.Group;
  fingersPivot: THREE.Group;
  fingerTips: THREE.Mesh[];
  thumbPivot: THREE.Group;
}

// Pre-allocated math scratchpads (zero per-frame GC inside update)
const _vGrip = new THREE.Vector3();
const _vPalmOffset = new THREE.Vector3();
const _vWalkPos = new THREE.Vector3();
const _vBikePos = new THREE.Vector3();
const _qSteer = new THREE.Quaternion();
const _eSteer = new THREE.Euler(0, 0, 0, 'YXZ');

export class FpsHandsRig {
  public readonly root: THREE.Group;
  public readonly inspectSlot: THREE.Group;

  private readonly leftArm: ArmRigRefs;
  private readonly rightArm: ArmRigRefs;

  // First-person bicycle cockpit (visible when cyclingPose is active)
  private readonly bikeCockpitPivot: THREE.Group;
  private readonly bikeSteerPivot: THREE.Group;
  private readonly leftBrakePivot: THREE.Group;
  private readonly rightBrakePivot: THREE.Group;
  private readonly bellDomePivot: THREE.Group;
  private readonly bikeFrameMat: THREE.MeshStandardMaterial;
  private readonly headlightLensMat: THREE.MeshStandardMaterial;
  private readonly basketBreadMesh: THREE.Group;
  private readonly basketMeatMesh: THREE.Group;
  private readonly basketPackedStrap: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private equipProgress = 0;
  private lookDeltaYaw = 0;
  private lookDeltaPitch = 0;
  private yawLag = 0;
  private pitchLag = 0;
  private waitBlend = 0;
  private lookBlend = 0;
  private bikeBlend = 0;
  private brakeBlend = 0;
  private steerAngle = 0;
  private bellRingT = 0;
  private snapBikeBlendOnShow = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'fpsHandsRig';
    this.root.visible = false;

    this.inspectSlot = new THREE.Group();
    this.inspectSlot.position.set(0, -0.05, -0.27);
    this.root.add(this.inspectSlot);

    const sleeveMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1f8ac0,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    const cuffMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.65,
        metalness: 0.02,
      }),
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf2c49b,
        roughness: 0.62,
        metalness: 0.02,
      }),
    );
    const bandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffb703,
        roughness: 0.35,
        metalness: 0.15,
      }),
    );

    this.leftArm = this.buildArm(-1, sleeveMat, cuffMat, skinMat, bandMat);
    this.rightArm = this.buildArm(1, sleeveMat, cuffMat, skinMat, bandMat);
    this.root.add(this.leftArm.pivot);
    this.root.add(this.rightArm.pivot);

    // Build first-person bicycle handlebar & front basket cockpit
    this.bikeFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.42,
        metalness: 0.25,
      }),
    );
    this.headlightLensMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      }),
    );

    this.bikeCockpitPivot = new THREE.Group();
    this.bikeCockpitPivot.visible = false;
    this.root.add(this.bikeCockpitPivot);

    this.bikeSteerPivot = new THREE.Group();
    this.bikeSteerPivot.position.set(0, 0, -0.02);
    this.bikeCockpitPivot.add(this.bikeSteerPivot);

    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbe4ee,
        roughness: 0.22,
        metalness: 0.85,
      }),
    );
    const darkAlloyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.55,
      }),
    );
    const gripRubberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.9,
        metalness: 0.04,
      }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.24,
        metalness: 0.82,
      }),
    );
    const wickerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x92400e,
        roughness: 0.84,
        metalness: 0.02,
      }),
    );
    const wickerRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );

    // Steering headtube & quill stem
    const headTube = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.13, 12)),
      this.bikeFrameMat,
    );
    headTube.position.set(0, -0.075, 0.012);
    headTube.rotation.x = 0.24;
    this.bikeSteerPivot.add(headTube);

    const stemPost = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.015, 0.075, 10)),
      chromeMat,
    );
    stemPost.position.set(0, -0.008, 0.004);
    stemPost.rotation.x = 0.18;
    this.bikeSteerPivot.add(stemPost);

    const stemNeck = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.046, 10)),
      chromeMat,
    );
    stemNeck.rotation.x = Math.PI / 2;
    stemNeck.position.set(0, 0.022, -0.012);
    this.bikeSteerPivot.add(stemNeck);

    const stemClamp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.038, 0.026, 0.032)),
      darkAlloyMat,
    );
    stemClamp.position.set(0, 0.024, -0.028);
    this.bikeSteerPivot.add(stemClamp);

    // Swept chrome handlebar tube
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.228, 0.022, 0.068),
      new THREE.Vector3(-0.145, 0.025, 0.018),
      new THREE.Vector3(-0.072, 0.026, -0.024),
      new THREE.Vector3(0, 0.025, -0.028),
      new THREE.Vector3(0.072, 0.026, -0.024),
      new THREE.Vector3(0.145, 0.025, 0.018),
      new THREE.Vector3(0.228, 0.022, 0.068),
    ]);
    const barMesh = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(barCurve, 28, 0.0115, 10, false)),
      chromeMat,
    );
    this.bikeSteerPivot.add(barMesh);

    // Ergonomic rubber handgrips + chrome lock rings + brake levers
    const buildGripSide = (side: -1 | 1): THREE.Group => {
      const gx = side * 0.182;
      const gy = 0.024;
      const gz = 0.041;
      const gripYaw = side * -0.52;

      const gripHolder = new THREE.Group();
      gripHolder.position.set(gx, gy, gz);
      gripHolder.rotation.y = gripYaw;
      this.bikeSteerPivot.add(gripHolder);

      const rubberGrip = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0165, 0.0175, 0.105, 14)),
        gripRubberMat,
      );
      rubberGrip.rotation.z = Math.PI / 2;
      gripHolder.add(rubberGrip);

      const innerRing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0185, 0.0185, 0.012, 12)),
        chromeMat,
      );
      innerRing.rotation.z = Math.PI / 2;
      innerRing.position.set(-side * 0.052, 0, 0);
      gripHolder.add(innerRing);

      const outerCap = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0185, 0.015, 0.012, 12)),
        darkAlloyMat,
      );
      outerCap.rotation.z = Math.PI / 2;
      outerCap.position.set(side * 0.054, 0, 0);
      gripHolder.add(outerCap);

      // Brake bracket + pivoting lever
      const bracket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.028)),
        darkAlloyMat,
      );
      bracket.position.set(-side * 0.064, -0.003, -0.014);
      gripHolder.add(bracket);

      const brakePivot = new THREE.Group();
      brakePivot.position.set(-side * 0.058, -0.008, -0.024);
      gripHolder.add(brakePivot);

      const leverArm = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.072, 0.008, 0.012)),
        chromeMat,
      );
      leverArm.position.set(side * 0.036, 0, -0.014);
      leverArm.rotation.y = side * 0.14;
      brakePivot.add(leverArm);

      return brakePivot;
    };

    this.leftBrakePivot = buildGripSide(-1);
    this.rightBrakePivot = buildGripSide(1);

    // Brass bicycle bell mounted on the right handlebar near the stem
    const bellBase = new THREE.Group();
    bellBase.position.set(0.088, 0.036, -0.018);
    this.bikeSteerPivot.add(bellBase);

    const bellMount = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.013, 0.014, 0.012, 12)),
      darkAlloyMat,
    );
    bellBase.add(bellMount);

    this.bellDomePivot = new THREE.Group();
    this.bellDomePivot.position.set(0, 0.008, 0);
    bellBase.add(this.bellDomePivot);

    const bellDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.019, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      brassMat,
    );
    this.bellDomePivot.add(bellDome);

    const bellTrigger = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.006, 0.012)),
      darkAlloyMat,
    );
    bellTrigger.position.set(-0.018, 0.002, 0.01);
    this.bellDomePivot.add(bellTrigger);

    // Front wicker basket + grocery cargo (matches Day 2 bread & meat state!)
    const basketGroup = new THREE.Group();
    basketGroup.position.set(0, -0.032, -0.145);
    this.bikeSteerPivot.add(basketGroup);

    const basketStrut = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.022, 0.012, 0.11)),
      darkAlloyMat,
    );
    basketStrut.position.set(0, -0.035, 0.068);
    basketGroup.add(basketStrut);

    const basketBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.215, 0.115, 0.15)),
      wickerMat,
    );
    basketGroup.add(basketBody);

    const basketRim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.232, 0.02, 0.168)),
      wickerRimMat,
    );
    basketRim.position.set(0, 0.06, 0);
    basketGroup.add(basketRim);

    // Day 2 items inside front basket
    this.basketBreadMesh = new THREE.Group();
    this.basketBreadMesh.position.set(-0.048, 0.072, 0.005);
    this.basketBreadMesh.visible = false;
    basketGroup.add(this.basketBreadMesh);
    const baguette = new THREE.Mesh(
      this.trackGeo(new THREE.CapsuleGeometry(0.024, 0.078, 6, 10)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })),
    );
    baguette.rotation.z = 0.28;
    baguette.rotation.x = 0.25;
    this.basketBreadMesh.add(baguette);

    this.basketMeatMesh = new THREE.Group();
    this.basketMeatMesh.position.set(0.048, 0.068, 0.005);
    this.basketMeatMesh.visible = false;
    basketGroup.add(this.basketMeatMesh);
    const meatTray = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.088, 0.032, 0.076)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })),
    );
    this.basketMeatMesh.add(meatTray);
    const meatCut = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.074, 0.026, 0.062)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 })),
    );
    meatCut.position.y = 0.012;
    this.basketMeatMesh.add(meatCut);

    this.basketPackedStrap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.228, 0.016, 0.028)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 })),
    );
    this.basketPackedStrap.position.set(0, 0.082, 0.005);
    this.basketPackedStrap.visible = false;
    basketGroup.add(this.basketPackedStrap);

    // Front headlight housing on basket front
    const lampHousing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.04, 12)),
      chromeMat,
    );
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, -0.005, -0.085);
    basketGroup.add(lampHousing);

    const lampLens = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.021, 10, 8)),
      this.headlightLensMat,
    );
    lampLens.position.set(0, -0.005, -0.102);
    basketGroup.add(lampLens);

    // Enforce anti-occlusion, anti-cull, and renderOrder rules on every mesh
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.raycast = () => {};
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = 20;
      }
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private buildArm(
    side: -1 | 1,
    sleeveMat: THREE.Material,
    cuffMat: THREE.Material,
    skinMat: THREE.Material,
    bandMat: THREE.Material,
  ): ArmRigRefs {
    const pivot = new THREE.Group();
    const armBody = new THREE.Group();
    armBody.rotation.set(0.32, side * -0.18, side * 0.14);
    pivot.add(armBody);

    // Forearm sleeve
    const sleeveGeo = this.trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.26, 12));
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, 0.1);
    armBody.add(sleeve);

    // Shirt cuff
    const cuffGeo = this.trackGeo(new THREE.CylinderGeometry(0.037, 0.038, 0.022, 12));
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.028);
    armBody.add(cuff);

    // Wrist
    const wristGeo = this.trackGeo(new THREE.CylinderGeometry(0.026, 0.03, 0.045, 10));
    const wrist = new THREE.Mesh(wristGeo, skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, 0, -0.056);
    armBody.add(wrist);

    // Student yellow safety wristband on left arm
    if (side === -1) {
      const bandGeo = this.trackGeo(new THREE.CylinderGeometry(0.031, 0.031, 0.018, 12));
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.001, -0.048);
      armBody.add(band);
    }

    // Palm
    const palmGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.022, 0.064));
    const palm = new THREE.Mesh(palmGeo, skinMat);
    palm.position.set(0, -0.003, -0.102);
    armBody.add(palm);

    // Articulated knuckle pivot so 4 fingers can extend (walk) or curl around handlebar grips (bike)
    const fingersPivot = new THREE.Group();
    fingersPivot.position.set(0, -0.004, -0.13);
    armBody.add(fingersPivot);

    const fingerProxGeo = this.trackGeo(new THREE.CylinderGeometry(0.0058, 0.007, 0.026, 8));
    const fingerDistGeo = this.trackGeo(new THREE.CylinderGeometry(0.0048, 0.0058, 0.021, 8));
    const fingerScales = [0.96, 1.06, 0.96, 0.78];
    const fingerTips: THREE.Mesh[] = [];

    fingerScales.forEach((lenScale, idx) => {
      const fx = -side * (0.0195 - idx * 0.013);
      const prox = new THREE.Mesh(fingerProxGeo, skinMat);
      prox.rotation.x = -Math.PI / 2 - 0.14;
      prox.scale.set(1, lenScale, 1);
      prox.position.set(fx, -0.001, -0.012 * lenScale);
      fingersPivot.add(prox);

      const tip = new THREE.Mesh(fingerDistGeo, skinMat);
      tip.rotation.x = -Math.PI / 2 - 0.25;
      tip.scale.set(1, lenScale, 1);
      tip.position.set(fx, -0.004, -0.032 * lenScale);
      fingersPivot.add(tip);
      fingerTips.push(tip);
    });

    // Thumb anchored at inner palm edge (-side)
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.027, -0.005, -0.092);
    thumbPivot.rotation.set(-0.14, side * 0.52, 0);
    armBody.add(thumbPivot);

    const thumbGeo = this.trackGeo(new THREE.CylinderGeometry(0.0068, 0.0085, 0.04, 8));
    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.rotation.x = -Math.PI / 2;
    thumb.position.set(0, 0, -0.02);
    thumbPivot.add(thumb);

    return { pivot, armBody, fingersPivot, fingerTips, thumbPivot };
  }

  public syncBikeVisuals(state: FpsBikeVisualState): void {
    if (state.bikeColorHex) {
      this.bikeFrameMat.color.set(state.bikeColorHex);
    }
    if (typeof state.hasBread === 'boolean') {
      this.basketBreadMesh.visible = state.hasBread;
    }
    if (typeof state.hasMeat === 'boolean') {
      this.basketMeatMesh.visible = state.hasMeat;
    }
    if (typeof state.basketPacked === 'boolean') {
      this.basketPackedStrap.visible = state.basketPacked;
    }
    if (typeof state.headlightOn === 'boolean') {
      this.headlightLensMat.emissiveIntensity = state.headlightOn ? 1.85 : 0.25;
    }
  }

  public ringBell(): void {
    this.bellRingT = 0.45;
  }

  public setVisible(visible: boolean): void {
    const wasVisible = this.root.visible;
    this.root.visible = visible;
    if (visible && !wasVisible) {
      this.equipProgress = 0;
      this.yawLag = 0;
      this.pitchLag = 0;
      this.lookDeltaYaw = 0;
      this.lookDeltaPitch = 0;
      this.snapBikeBlendOnShow = true;
    }
  }

  public addLookSway(dYaw: number, dPitch: number): void {
    this.lookDeltaYaw = clamp(this.lookDeltaYaw + dYaw, -0.24, 0.24);
    this.lookDeltaPitch = clamp(this.lookDeltaPitch + dPitch, -0.24, 0.24);
  }

  public update(params: FpsHandsUpdateParams): void {
    if (!this.root.visible) return;
    const safeDt = Math.min(Math.max(params.dt, 0.0001), 0.05);

    this.equipProgress = Math.min(1, this.equipProgress + safeDt * 4.5);
    const equipEase = 1 - Math.pow(1 - this.equipProgress, 3);

    const cycling = Boolean(params.cyclingPose);
    if (this.snapBikeBlendOnShow) {
      this.bikeBlend = cycling ? 1 : 0;
      this.snapBikeBlendOnShow = false;
    } else {
      this.bikeBlend = damp(this.bikeBlend, cycling ? 1 : 0, 12, safeDt);
    }
    this.brakeBlend = damp(this.brakeBlend, cycling && params.brakingPose ? 1 : 0, 14, safeDt);
    this.steerAngle = damp(
      this.steerAngle,
      cycling ? clamp(params.steerInput ?? 0, -0.34, 0.34) : 0,
      10,
      safeDt,
    );

    if (this.bellRingT > 0) {
      this.bellRingT = Math.max(0, this.bellRingT - safeDt);
      this.bellDomePivot.rotation.y = Math.sin(this.bellRingT * 42) * 0.22;
      this.bellDomePivot.position.y = 0.008 + Math.abs(Math.sin(this.bellRingT * 30)) * 0.0025;
    } else {
      this.bellDomePivot.rotation.y = 0;
      this.bellDomePivot.position.y = 0.008;
    }

    // Responsive horizontal spread and Z depth for desktop vs portrait mobile
    const isNarrow = params.aspect < 0.75;
    const spreadX = isNarrow ? clamp(0.132 * Math.max(params.aspect, 0.48), 0.08, 0.14) : 0.168;
    const baseZ = isNarrow ? -0.37 : -0.31;
    const baseY = -0.145 - (1 - equipEase) * 0.16;

    // Look sway (hand/cockpit lag)
    this.yawLag = damp(this.yawLag, this.lookDeltaYaw * 0.32, 12, safeDt);
    this.pitchLag = damp(this.pitchLag, this.lookDeltaPitch * 0.28, 12, safeDt);
    this.lookDeltaYaw = 0;
    this.lookDeltaPitch = 0;

    // Idle breathing (walking only — bicycle cockpit rests firmly on road with zero breathing bob)
    const walkOnlyFactor = 1 - this.bikeBlend;
    const idleAmp = params.reducedMotion ? 0 : 0.0065 * (1 - params.moveBlend * 0.6) * walkOnlyFactor;
    const breathY = Math.sin(params.idleTime * 2.1) * idleAmp;
    const breathZ = Math.cos(params.idleTime * 2.1) * idleAmp * 0.5;

    const swingScale = params.reducedMotion ? 0 : params.moveBlend * (1 + params.sprintBlend * 0.55);
    const swingL = Math.sin(params.walkPhase) * 0.042 * swingScale;
    const swingR = Math.sin(params.walkPhase + Math.PI) * 0.042 * swingScale;

    this.waitBlend = damp(this.waitBlend, cycling ? 0 : params.waitingPose ? 1 : 0, 8, safeDt);
    this.lookBlend = damp(this.lookBlend, params.lookingPose ? 1 : 0, 8, safeDt);

    // Subtle cockpit counter-rotation during Look L-R-L so handlebars stay facing the road
    const headYawCounter = -(params.headLookYawOffset ?? 0) * 0.55 * this.bikeBlend;
    const pedalLeanZ =
      cycling && !params.reducedMotion && params.moveBlend > 0.08
        ? Math.sin(params.walkPhase * 0.55) * 0.011 * params.moveBlend
        : 0;

    // Root sway
    this.root.position.set(
      this.yawLag * 0.08,
      breathY - this.pitchLag * 0.08,
      breathZ,
    );
    this.root.rotation.set(
      this.pitchLag * (0.4 - 0.22 * this.bikeBlend),
      -this.yawLag * (0.5 - 0.2 * this.bikeBlend) + headYawCounter,
      pedalLeanZ,
    );

    // === Bicycle Handlebar Cockpit Transform ===
    const cockpitScale = isNarrow ? clamp(params.aspect * 1.08, 0.54, 0.9) : 1.0;
    const bikeZ = isNarrow ? -0.54 : -0.44;
    const bikeY = -0.155 - (1 - equipEase) * 0.16 - (1 - this.bikeBlend) * 0.14;
    const brakeDiveX = -this.brakeBlend * 0.045;
    const steerRollZ = this.steerAngle * 0.16;

    this.bikeCockpitPivot.visible = this.bikeBlend > 0.02;
    this.bikeCockpitPivot.position.set(0, bikeY, bikeZ);
    this.bikeCockpitPivot.scale.setScalar(cockpitScale);

    this.bikeSteerPivot.rotation.order = 'YXZ';
    this.bikeSteerPivot.rotation.set(brakeDiveX, this.steerAngle, steerRollZ);

    // Squeeze both brake levers inward when braking (Space / PHANH)
    this.leftBrakePivot.rotation.y = -this.brakeBlend * 0.24;
    this.rightBrakePivot.rotation.y = this.brakeBlend * 0.24;

    // Precompute steer rotation quaternion for locking both palms onto the grips
    _eSteer.set(brakeDiveX, this.steerAngle, steerRollZ, 'YXZ');
    _qSteer.setFromEuler(_eSteer);

    const updateArmSide = (
      side: -1 | 1,
      arm: ArmRigRefs,
      walkPosX: number,
      walkPosY: number,
      walkPosZ: number,
      walkRotX: number,
      walkRotY: number,
      walkRotZ: number,
    ) => {
      // 1. Arm body rotation blends between walking swing and handlebar-gripping angle
      const bikeBodyRotX = 0.26 - this.brakeBlend * 0.04;
      const bikeBodyRotY = side * 0.28 + this.steerAngle * 0.32;
      const bikeBodyRotZ = side * 0.14;

      arm.armBody.rotation.set(
        THREE.MathUtils.lerp(0.32, bikeBodyRotX, this.bikeBlend),
        THREE.MathUtils.lerp(side * -0.18, bikeBodyRotY, this.bikeBlend),
        THREE.MathUtils.lerp(side * 0.14, bikeBodyRotZ, this.bikeBlend),
      );

      // 2. Finger knuckle curl & distal phalanx wrap around handlebar grip
      const squeezeExtra = this.brakeBlend * 0.22;
      arm.fingersPivot.rotation.x = this.bikeBlend * (-1.18 - squeezeExtra);
      for (let i = 0; i < arm.fingerTips.length; i++) {
        arm.fingerTips[i].rotation.x = THREE.MathUtils.lerp(
          -Math.PI / 2 - 0.22,
          -Math.PI / 2 - 0.92 - squeezeExtra * 0.7,
          this.bikeBlend,
        );
      }

      // 3. Thumb wraps around inner/upper edge of the grip
      arm.thumbPivot.rotation.set(
        THREE.MathUtils.lerp(-0.14, -0.76 - squeezeExtra * 0.3, this.bikeBlend),
        THREE.MathUtils.lerp(side * 0.52, side * 0.2, this.bikeBlend),
        THREE.MathUtils.lerp(0, -side * 0.36, this.bikeBlend),
      );

      // 4. Compute exact handlebar grip position in `root` space so palms stay locked on grips
      _vGrip
        .set(side * 0.182, 0.025, 0.041)
        .multiplyScalar(cockpitScale)
        .applyQuaternion(_qSteer);
      _vGrip.x += 0;
      _vGrip.y += bikeY;
      _vGrip.z += bikeZ - 0.02 * cockpitScale;

      // Palm grip pocket in `armBody` local space -> rotate by `armBody.quaternion`
      _vPalmOffset.set(0, -0.017, -0.11).applyQuaternion(arm.armBody.quaternion);
      _vBikePos.copy(_vGrip).sub(_vPalmOffset);

      _vWalkPos.set(walkPosX, walkPosY, walkPosZ);
      arm.pivot.position.lerpVectors(_vWalkPos, _vBikePos, this.bikeBlend);

      arm.pivot.rotation.set(
        THREE.MathUtils.lerp(walkRotX, 0, this.bikeBlend),
        THREE.MathUtils.lerp(walkRotY, 0, this.bikeBlend),
        THREE.MathUtils.lerp(walkRotZ, 0, this.bikeBlend),
      );
    };

    // Left arm (normal walk/idle + attentive raise during Look L-R-L, OR gripping left handlebar)
    updateArmSide(
      -1,
      this.leftArm,
      -spreadX,
      baseY + Math.abs(swingL) * 0.45 + this.lookBlend * 0.02,
      baseZ + swingL * 1.15 - this.lookBlend * 0.025,
      swingL * 2.1 + this.lookBlend * 0.15,
      this.lookBlend * 0.1,
      0,
    );

    // Right arm (normal walk/idle + "Dừng chờ" raised hand in WAIT_ZONE, OR gripping right handlebar)
    updateArmSide(
      1,
      this.rightArm,
      spreadX - this.waitBlend * 0.045,
      baseY + Math.abs(swingR) * 0.45 + this.waitBlend * 0.065 + this.lookBlend * 0.02,
      baseZ + swingR * 1.15 - this.waitBlend * 0.045 - this.lookBlend * 0.025,
      swingR * 2.1 + this.waitBlend * 0.65 + this.lookBlend * 0.15,
      -this.waitBlend * 0.18 - this.lookBlend * 0.1,
      -this.waitBlend * 0.25,
    );
  }

  public dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
