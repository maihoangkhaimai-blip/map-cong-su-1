import * as THREE from 'three';
import { ObstacleBox, SharedSceneHelpers } from './sceneTypes';
import { DayId, NpcId } from './storyTypes';
import { MAP2_SCALE } from './types';
import { createStopPaddlePlate, createTrafficSignPost3D, TrafficSignShape } from './trafficSignAndLight3D';

const S = MAP2_SCALE;

export const STORY_LOCATIONS = {
  homeDoor: { x: -19.8 * S, z: -12.6 * S },
  schoolGateFront: { x: 8.8 * S, z: -7.2 * S },
  coLan: { x: -9.2 * S, z: -3.4 * S },
  beBin: { x: -9.8 * S, z: -5.2 * S },
  lostHelmet: { x: -17.2 * S, z: -3.5 * S },
  thanTocDay1: { x: -8.6 * S, z: -2.9 * S },
  bakeryPark: { x: -16.0 * S, z: 15.6 * S },
  coBa: { x: -14.8 * S, z: 15.2 * S },
  marketStall: { x: -13.8 * S, z: -11.4 * S },
  diSau: { x: -13.8 * S, z: -11.4 * S + 1.55 },
  marketPark: { x: -10.8 * S, z: -9.8 * S },
  thanTocDay2: { x: -10.0 * S, z: -3.4 * S },
  // Day 3
  bacTu: { x: -10.8 * S, z: 15.6 * S },
  bacTuShop: { x: -10.8 * S, z: 17.3 * S },
  bookstoreFront: { x: -4.2 * S, z: 15.4 * S },
  thanTocDay3: { x: -7.4 * S, z: 15.2 * S },
  // Day 4
  maiCourt: { x: 12.2 * S, z: -11.6 * S },
  ballCourt: { x: 14.0 * S, z: -11.2 * S },
  ballEdge: { x: 15.4 * S, z: -5.2 * S },
  thanTocDay4: { x: 14.6 * S, z: -5.6 * S },
  // Day 5
  busStopPad: { x: -16.2 * S, z: 10.8 * S },
  schoolBusCenter: { x: -15.5 * S, z: 1.15 * S },
  thanTocDay5: { x: -12.2 * S, z: 10.4 * S },
  baNgoaiHouse: { x: 21.4 * S, z: 16.8 * S },
  baNgoai: { x: 19.6 * S, z: 16.8 * S },
  // Day 6
  binSchoolGate: { x: 10.8 * S, z: -7.2 * S },
  thanTocDay6: { x: 2.0 * S, z: -7.0 * S },
  // Day 7
  festivalCenter: { x: 8.8 * S, z: -12.0 * S },
  thanTocDay7: { x: 8.8 * S, z: -10.6 * S },
} as const;

export const BUS_BLIND_SPOTS: Array<{ id: 'front' | 'side' | 'rear'; label: string; x: number; z: number }> = [
  { id: 'front', label: 'Đầu xe buýt', x: -11.9 * S, z: 1.15 * S },
  { id: 'side', label: 'Hông phải xe buýt', x: -15.5 * S, z: -1.1 * S },
  { id: 'rear', label: 'Đuôi xe buýt', x: -19.1 * S, z: 1.15 * S },
];

export interface MarketCart {
  g: THREE.Group;
  axis: 'x' | 'z';
  x: number;
  z: number;
  min: number;
  max: number;
  dir: 1 | -1;
  speed: number;
}

export interface StoryNpcVisual {
  id: NpcId;
  g: THREE.Group;
  marker: THREE.Mesh;
  x: number;
  z: number;
  rig?: {
    bodyGroup: THREE.Group;
    legLPivot: THREE.Group;
    legRPivot: THREE.Group;
    armLPivot: THREE.Group;
    armRPivot: THREE.Group;
  };
}

export interface StorySignVisual {
  signId: string;
  label: string;
  g: THREE.Group;
  x: number;
  z: number;
}

export interface StoryWorldLayer {
  storyGroup: THREE.Group;
  npcs: Record<NpcId, StoryNpcVisual>;
  lostHelmetMesh: THREE.Group;
  parkedBikeBakery: THREE.Group;
  parkedBikeMarket: THREE.Group;
  signPosts: StorySignVisual[];
  marketStallGroup: THREE.Group;
  marketCarts: MarketCart[];
  playerBikeGroup: THREE.Group;
  playerHelmetMesh: THREE.Mesh;
  playerRaincoatMesh: THREE.Group;
  setMode: (active: boolean, day: DayId) => void;
  setBikeMounted: (mounted: boolean, parkedAt: 'none' | 'bakery' | 'market') => void;
  setBikeCosmetics: (helmetHex: string, bikeHex: string) => void;
  setBasketItems: (bread: boolean, meat: boolean, packed: boolean) => void;
  setHeadlightOn: (on: boolean) => void;
  setLostHelmetVisible: (visible: boolean) => void;
  setBeBinPosition: (x: number, z: number) => void;
  setRaincoatVisible: (visible: boolean) => void;
  setDay4BallState: (x: number, z: number, visible: boolean) => void;
  setDay4SeatedPose: (maiSeated: boolean, instant?: boolean) => void;
  setBusBlindZoneVisible: (visible: boolean, inspectedIds: Set<string>) => void;
  getStoryObstacles: (active: boolean, day: DayId) => ObstacleBox[];
  update: (
    dt: number,
    now: number,
    playerMoving: boolean,
    bikeMounted: boolean,
    bikeSpeed: number,
    isDusk: boolean,
    day: DayId,
  ) => void;
}

export function createStoryWorldLayer(
  h: SharedSceneHelpers,
  map2Root: THREE.Group,
  player: THREE.Group,
  playerHead: THREE.Group,
): StoryWorldLayer {
  const { mat } = h;
  const storyGroup = new THREE.Group();
  storyGroup.visible = false;
  map2Root.add(storyGroup);

  const box = (
    w: number,
    ht: number,
    d: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    parent: THREE.Object3D = storyGroup,
    castShadow = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), material);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const cyl = (
    rt: number,
    rb: number,
    ht: number,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    parent: THREE.Object3D = storyGroup,
    seg = 14,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ht, seg), material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const signTex = (
    lines: Array<{ text: string; size?: number }>,
    opts: { bg?: string; fg?: string; border?: string; w?: number; h?: number } = {},
  ): THREE.CanvasTexture => {
    const cw = opts.w ?? 512;
    const ch = opts.h ?? 256;
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = opts.bg || '#1463a8';
    ctx.fillRect(0, 0, cw, ch);
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = Math.max(10, Math.round(Math.min(cw, ch) * 0.06));
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, cw - ctx.lineWidth, ch - ctx.lineWidth);
    }
    ctx.fillStyle = opts.fg || '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = ch / (lines.length + 1);
    lines.forEach((l, i) => {
      ctx.font = `900 ${l.size || 64}px "Nunito", "Segoe UI", sans-serif`;
      ctx.fillText(l.text, cw / 2, step * (i + 1), cw * 0.88);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = h.maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  /* ----- 1. Nhà của An welcome mat, flower pots & signboard (NW Apartment front) ----- */
  const homeGroup = new THREE.Group();
  storyGroup.add(homeGroup);
  {
    const hx = STORY_LOCATIONS.homeDoor.x;
    const hz = STORY_LOCATIONS.homeDoor.z;
    box(2.42, 0.03, 1.56, mat(0x92400e, 0.85), hx, 0.175, hz, homeGroup, false);
    const matPad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.38),
      new THREE.MeshStandardMaterial({
        map: signTex([{ text: 'NHÀ CỦA AN', size: 78 }], {
          bg: '#fff3bf',
          fg: '#14324a',
          border: '#ffb703',
          w: 512,
          h: 256,
        }),
        roughness: 0.72,
      }),
    );
    matPad.rotation.x = -Math.PI / 2;
    matPad.position.set(hx, 0.195, hz);
    homeGroup.add(matPad);

    [-1.45 * S, 1.45 * S].forEach((dx, pi) => {
      const px = hx + dx;
      const pz = -13.28 * S;
      cyl(0.22, 0.16, 0.36, mat(0xb45309, 0.82), px, 0.34, pz, homeGroup, 10);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 7), mat(0x2e7d43, 0.9));
      bush.position.set(px, 0.62, pz);
      homeGroup.add(bush);
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 5),
        mat(pi === 0 ? 0xfbbf24 : 0xf43f5e, 0.55),
      );
      fl.position.set(px + 0.08, 0.78, pz + 0.08);
      homeGroup.add(fl);
    });

    const signY = 2.55 * 1.25 - 0.04;
    const wallZ = -13.95 * S;
    box(2.58, 0.8, 0.08, mat(0x134e4a, 0.6), hx, signY, wallZ, homeGroup, false);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(2.44, 0.68),
      new THREE.MeshStandardMaterial({
        map: signTex([{ text: '🏠 NHÀ CỦA AN', size: 74 }], {
          bg: '#0f766e',
          fg: '#ffffff',
          border: '#fef08a',
          w: 640,
          h: 192,
        }),
        roughness: 0.5,
      }),
    );
    board.position.set(hx, signY, wallZ + 0.05);
    homeGroup.add(board);
    const porchLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9, roughness: 0.3 }),
    );
    porchLamp.position.set(hx + 1.48, signY - 0.12, wallZ + 0.12);
    homeGroup.add(porchLamp);
  }

  /* ----- 2. Chợ Quầy Thịt Dì Sáu (NW Open Plaza) ----- */
  const marketStallGroup = new THREE.Group();
  storyGroup.add(marketStallGroup);
  {
    const { x, z } = STORY_LOCATIONS.marketStall;
    const g = new THREE.Group();
    g.position.set(x, 0.16, z);
    marketStallGroup.add(g);

    box(2.86, 0.9, 1.32, mat(0xc2813f, 0.8), 0, 0.45, 0, g);
    [-1.0, -0.5, 0, 0.5, 1.0].forEach((sx) => {
      box(0.08, 0.78, 0.04, mat(0x92400e, 0.85), sx, 0.44, 0.67, g, false);
    });
    box(2.98, 0.12, 1.44, mat(0xf1f5f9, 0.4, 0.15), 0, 0.94, 0, g);
    box(0.92, 0.08, 0.7, mat(0xe2e8f0, 0.3, 0.6), -0.78, 1.03, 0.12, g);
    box(0.56, 0.1, 0.42, mat(0xe11d48, 0.5), -0.82, 1.1, 0.12, g);
    box(0.24, 0.08, 0.24, mat(0xfca5a5, 0.55), -0.46, 1.09, 0.22, g);
    cyl(0.22, 0.22, 0.1, mat(0xd4a373, 0.78), -0.1, 1.04, 0.18, g, 12);
    box(0.16, 0.02, 0.08, mat(0xcbd5e1, 0.25, 0.8), -0.1, 1.1, 0.18, g, false);
    box(0.95, 0.12, 0.7, mat(0x16a34a, 0.65), 0.7, 1.04, 0.1, g);
    [
      [0.48, 1.16, 0.16, 0x22c55e, 0.14],
      [0.72, 1.17, 0.08, 0x84cc16, 0.13],
      [0.95, 1.16, 0.16, 0xef4444, 0.11],
      [0.62, 1.15, -0.1, 0xf97316, 0.12],
      [0.88, 1.15, -0.08, 0xfacc15, 0.11],
    ].forEach(([vx, vy, vz, vc, vr]) => {
      const veg = new THREE.Mesh(new THREE.SphereGeometry(vr, 9, 7), mat(vc, 0.65));
      veg.position.set(vx, vy, vz);
      g.add(veg);
    });
    cyl(0.015, 0.015, 0.42, mat(0x475569, 0.5, 0.6), -0.15, 2.02, 0.45, g, 6);
    const scaleDial = cyl(0.14, 0.14, 0.05, mat(0xf8fafc, 0.4), -0.15, 1.76, 0.45, g, 12);
    scaleDial.rotation.x = Math.PI / 2;
    cyl(0.22, 0.16, 0.05, mat(0x94a3b8, 0.35, 0.65), -0.15, 1.46, 0.45, g, 12);
    [-1.32, 1.32].forEach((px) => {
      [-0.58, 0.58].forEach((pz) => {
        cyl(0.045, 0.045, 2.38, mat(0x475569, 0.45, 0.55), px, 1.19, pz, g, 8);
      });
    });
    for (let si = 0; si < 6; si++) {
      const stripe = box(
        0.56,
        0.13,
        1.98,
        mat(si % 2 === 0 ? 0xea580c : 0xfef3c7, 0.65),
        -1.4 + si * 0.56,
        2.4,
        0.06,
        g,
      );
      stripe.rotation.x = 0.12;
    }
    box(3.36, 0.16, 0.24, mat(0xfef3c7, 0.6), 0, 2.28, 0.98, g);
    [-1.1, -0.36, 0.36, 1.1].forEach((bx) => {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.2, roughness: 0.2 }),
      );
      bulb.position.set(bx, 2.18, 0.92);
      g.add(bulb);
    });
    box(0.52, 0.34, 0.46, mat(0xb45309, 0.85), -1.78, 0.17, -0.1, g);
    box(0.42, 0.16, 0.36, mat(0x65a30d, 0.75), -1.78, 0.4, -0.1, g, false);
    const chalk = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.52),
      new THREE.MeshStandardMaterial({
        map: signTex(
          [
            { text: 'BẢNG GIÁ', size: 64 },
            { text: 'THỊT SẠCH · RAU TƯƠI', size: 42 },
          ],
          { bg: '#1e293b', fg: '#fde68a', border: '#92400e', w: 512, h: 384 },
        ),
        roughness: 0.65,
      }),
    );
    chalk.position.set(1.62, 1.38, 0.55);
    chalk.rotation.y = -0.25;
    g.add(chalk);

    const signM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.72, 0.64),
      new THREE.MeshStandardMaterial({
        map: signTex([{ text: 'CHỢ DÌ SÁU · THỊT TƯƠI', size: 58 }], {
          bg: '#be123c',
          fg: '#ffffff',
          border: '#fde68a',
          w: 768,
          h: 192,
        }),
        roughness: 0.5,
      }),
    );
    signM.position.set(0, 1.96, 0.88);
    g.add(signM);
  }

  /* ----- 3. Moving Market Carts (Day 2 hazard inside NW Market Plaza) ----- */
  const marketCarts: MarketCart[] = [];
  const buildMarketCart = (
    axis: 'x' | 'z',
    x: number,
    z: number,
    min: number,
    max: number,
    dir: 1 | -1,
    speed: number,
    cargoColor: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0.16, z);
    marketStallGroup.add(g);
    box(1.02, 0.1, 0.7, mat(0x334155, 0.45, 0.55), 0, 0.24, 0, g);
    box(0.96, 0.44, 0.66, mat(0xb45309, 0.78), 0, 0.48, 0, g);
    box(0.4, 0.3, 0.54, mat(cargoColor, 0.7), 0.2, 0.76, 0, g);
    box(0.36, 0.24, 0.48, mat(0xfde68a, 0.75), -0.22, 0.73, 0, g);
    box(0.06, 0.06, 0.66, mat(0x94a3b8, 0.35, 0.65), -0.54, 0.88, 0, g, false);
    [-0.36, 0.36].forEach((wx) => {
      [-0.3, 0.3].forEach((wz) => {
        const w = cyl(0.14, 0.14, 0.08, mat(0x1f2937, 0.85), wx, 0.14, wz, g, 10);
        w.rotation.x = Math.PI / 2;
        const hub = cyl(0.06, 0.06, 0.09, mat(0xd1d5db, 0.3, 0.65), wx, 0.14, wz, g, 8);
        hub.rotation.x = Math.PI / 2;
      });
    });
    box(0.12, 0.36, 0.14, mat(0x1e293b, 0.8), -0.74, 0.22, -0.1, g, false);
    box(0.12, 0.36, 0.14, mat(0x1e293b, 0.8), -0.74, 0.22, 0.1, g, false);
    box(0.28, 0.52, 0.36, mat(0x0284c7, 0.7), -0.74, 0.68, 0, g);
    const armL = box(0.34, 0.09, 0.09, mat(0x0284c7, 0.7), -0.58, 0.86, -0.18, g, false);
    armL.rotation.z = -0.12;
    const armR = box(0.34, 0.09, 0.09, mat(0x0284c7, 0.7), -0.58, 0.86, 0.18, g, false);
    armR.rotation.z = -0.12;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(0xf2c49b, 0.65));
    hd.position.set(-0.74, 1.12, 0);
    g.add(hd);
    const nonLa = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 16), mat(0xeab308, 0.78));
    nonLa.position.set(-0.74, 1.29, 0);
    g.add(nonLa);
    if (axis === 'z') g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    else g.rotation.y = dir > 0 ? 0 : Math.PI;
    marketCarts.push({ g, axis, x, z, min, max, dir, speed });
  };
  buildMarketCart('x', -15.6 * S, -9.0 * S, -16.8 * S, -11.6 * S, 1, 1.85, 0xf59e0b);
  buildMarketCart('z', -16.5 * S, -11.8 * S, -13.0 * S, -9.2 * S, 1, 1.6, 0x10b981);

  /* ----- 4. Bike Parking Zones + Detailed Bicycles ----- */
  const buildBikeZone = (x: number, z: number, label: string) => {
    const zg = new THREE.Group();
    zg.position.set(x, 0.19, z);
    storyGroup.add(zg);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.8),
      new THREE.MeshStandardMaterial({
        map: signTex(
          [
            { text: '🅿️ ĐỖ XE ĐẠP', size: 64 },
            { text: label, size: 48 },
          ],
          { bg: '#0284c7', fg: '#ffffff', border: '#ffffff', w: 512, h: 384 },
        ),
        roughness: 0.6,
      }),
    );
    pad.rotation.x = -Math.PI / 2;
    zg.add(pad);
    box(1.7, 0.08, 0.14, mat(0xe2e8f0, 0.8), 0, 0.04, -0.74, zg, false);
    box(1.5, 0.06, 0.06, mat(0x334155, 0.35, 0.65), 0, 0.4, -0.62, zg);
    [-0.68, 0, 0.68].forEach((rx) => {
      cyl(0.035, 0.035, 0.42, mat(0x334155, 0.35, 0.65), rx, 0.21, -0.62, zg, 8);
    });
    return zg;
  };
  const bakeryParkZone = buildBikeZone(STORY_LOCATIONS.bakeryPark.x, STORY_LOCATIONS.bakeryPark.z, 'BÁNH MÌ CÔ BA');
  const marketParkZone = buildBikeZone(STORY_LOCATIONS.marketPark.x, STORY_LOCATIONS.marketPark.z, 'CHỢ DÌ SÁU');

  const makeStaticBicycle = (frameColor: number) => {
    const bg = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const tireMat = mat(0x18181b, 0.88);
    const rimMat = mat(0xd1d5db, 0.3, 0.72);
    const frameMat = mat(frameColor, 0.42, 0.32);
    const metalMat = mat(0x334155, 0.4, 0.6);

    [-0.44, 0.44].forEach((wz) => {
      const wg = new THREE.Group();
      wg.position.set(0, 0.32, wz);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 9, 20), tireMat);
      tire.rotation.y = Math.PI / 2;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 6, 18), rimMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      const hub = cyl(0.055, 0.055, 0.08, rimMat, 0, 0, 0, wg, 8);
      hub.rotation.z = Math.PI / 2;
      [0, Math.PI / 3, (2 * Math.PI) / 3].forEach((ang) => {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.52, 0.012), rimMat);
        spoke.rotation.x = ang;
        wg.add(spoke);
      });
      bg.add(wg);
      wheels.push(wg);
    });

    const topBar = cyl(0.028, 0.028, 0.62, frameMat, 0, 0.62, 0.06, bg, 8);
    topBar.rotation.x = Math.PI / 2 - 0.14;
    const downTube = cyl(0.028, 0.028, 0.58, frameMat, 0, 0.46, 0.12, bg, 8);
    downTube.rotation.x = 0.76;
    const seatPost = cyl(0.028, 0.028, 0.54, frameMat, 0, 0.58, -0.18, bg, 8);
    seatPost.rotation.x = -0.22;
    const stay = cyl(0.022, 0.022, 0.44, frameMat, 0, 0.34, -0.24, bg, 8);
    stay.rotation.x = Math.PI / 2 + 0.08;
    const fork = cyl(0.028, 0.026, 0.56, frameMat, 0, 0.62, 0.36, bg, 8);
    fork.rotation.x = 0.22;
    const rearFender = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.032, 6, 12, Math.PI * 0.85),
      frameMat,
    );
    rearFender.rotation.y = Math.PI / 2;
    rearFender.rotation.z = 0.2;
    rearFender.position.set(0, 0.33, -0.44);
    bg.add(rearFender);
    const frontFender = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.032, 6, 12, Math.PI * 0.8),
      frameMat,
    );
    frontFender.rotation.y = Math.PI / 2;
    frontFender.rotation.z = 0.1;
    frontFender.position.set(0, 0.33, 0.44);
    bg.add(frontFender);

    const crank = cyl(0.09, 0.09, 0.04, rimMat, 0.04, 0.32, -0.05, bg, 12);
    crank.rotation.z = Math.PI / 2;
    box(0.04, 0.08, 0.36, metalMat, 0.04, 0.32, -0.24, bg);
    box(0.42, 0.045, 0.055, metalMat, 0, 0.9, 0.38, bg);
    box(0.09, 0.055, 0.065, mat(0x1f2937, 0.85), -0.2, 0.9, 0.38, bg);
    box(0.09, 0.055, 0.065, mat(0x1f2937, 0.85), 0.2, 0.9, 0.38, bg);
    cyl(0.03, 0.03, 0.03, mat(0xfbbf24, 0.3, 0.7), 0.13, 0.94, 0.38, bg, 8);
    box(0.21, 0.065, 0.25, mat(0x1f2937, 0.65), 0, 0.85, -0.26, bg);
    box(0.2, 0.035, 0.36, metalMat, 0, 0.69, -0.44, bg);
    box(0.06, 0.05, 0.03, mat(0xef4444, 0.35), 0, 0.68, -0.63, bg);

    const basket = box(0.32, 0.23, 0.24, mat(0x92400e, 0.78), 0, 0.74, 0.56, bg);
    box(0.35, 0.035, 0.27, mat(0x78350f, 0.75), 0, 0.86, 0.56, bg);

    cyl(0.08, 0.065, 0.08, rimMat, 0, 0.84, 0.58, bg, 10).rotation.x = Math.PI / 2;
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.2,
      roughness: 0.25,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), lampMat);
    lamp.position.set(0, 0.84, 0.63);
    bg.add(lamp);

    return { bg, wheels, frameMat, basket, lampMat };
  };

  const parkedBikeBakery = makeStaticBicycle(0x0ea5e9).bg;
  parkedBikeBakery.position.set(STORY_LOCATIONS.bakeryPark.x, 0.16, STORY_LOCATIONS.bakeryPark.z);
  parkedBikeBakery.rotation.y = Math.PI * 0.25;
  parkedBikeBakery.visible = false;
  storyGroup.add(parkedBikeBakery);

  const parkedBikeMarket = makeStaticBicycle(0x0ea5e9).bg;
  parkedBikeMarket.position.set(STORY_LOCATIONS.marketPark.x, 0.16, STORY_LOCATIONS.marketPark.z);
  parkedBikeMarket.rotation.y = -Math.PI * 0.3;
  parkedBikeMarket.visible = false;
  storyGroup.add(parkedBikeMarket);

  /* ----- 5. Player Active Bicycle, Helmet & Day 6 Raincoat Mesh ----- */
  const activeBikeRig = makeStaticBicycle(0x0ea5e9);
  const playerBikeGroup = activeBikeRig.bg;
  playerBikeGroup.position.set(0, -0.14, 0.08);
  playerBikeGroup.visible = false;
  player.add(playerBikeGroup);

  const breadMesh = box(0.18, 0.12, 0.14, mat(0xf59e0b, 0.75), -0.06, 0.88, 0.55, playerBikeGroup, false);
  breadMesh.visible = false;
  const meatMesh = box(0.18, 0.12, 0.14, mat(0xe11d48, 0.6), 0.06, 0.88, 0.55, playerBikeGroup, false);
  meatMesh.visible = false;
  const packedBadge = box(0.24, 0.06, 0.18, mat(0x10b981, 0.5), 0, 0.94, 0.55, playerBikeGroup, false);
  packedBadge.visible = false;

  const headlightCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 3.4, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  headlightCone.rotation.x = -Math.PI / 2;
  headlightCone.position.set(0, 0.72, 2.35);
  headlightCone.visible = false;
  playerBikeGroup.add(headlightCone);

  const helmetMat = mat(0xffb703, 0.45, 0.1);
  const playerHelmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.305, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat,
  );
  playerHelmetMesh.position.set(0, 0.04, 0);
  playerHelmetMesh.visible = false;
  playerHead.add(playerHelmetMesh);

  const playerRaincoatMesh = new THREE.Group();
  playerRaincoatMesh.visible = false;
  player.add(playerRaincoatMesh);
  {
    const coatMat = mat(0xfacc15, 0.45, 0.15);
    const reflMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    box(0.56, 0.64, 0.34, coatMat, 0, 0.78, 0, playerRaincoatMesh, false);
    box(0.58, 0.06, 0.36, reflMat, 0, 0.72, 0, playerRaincoatMesh, false);
    box(0.58, 0.06, 0.36, reflMat, 0, 0.92, 0, playerRaincoatMesh, false);
  }

  /* ----- 6. Day 3 Repair Shop, Day 4 Ball, Day 5 Bus & Grandma House, Day 7 Festival ----- */
  const repairShopGroup = new THREE.Group();
  storyGroup.add(repairShopGroup);
  {
    const { x, z } = STORY_LOCATIONS.bacTuShop;
    const g = new THREE.Group();
    g.position.set(x, 0.16, z);
    repairShopGroup.add(g);

    // Striped workshop awning + workbench + spare wheel + floor pump + toolbox
    box(2.3, 0.85, 0.95, mat(0x334155, 0.6, 0.3), 0, 0.425, 0, g);
    box(2.42, 0.1, 1.05, mat(0xe2e8f0, 0.4, 0.4), 0, 0.88, 0, g);
    box(0.5, 0.25, 0.34, mat(0xdc2626, 0.45, 0.3), -0.65, 1.05, 0, g);
    cyl(0.08, 0.1, 0.55, mat(0xf97316, 0.5), 0.72, 0.28, 0.58, g, 10);
    box(0.28, 0.05, 0.08, mat(0x1f2937, 0.7), 0.72, 0.62, 0.58, g, false);
    const spareTire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 18), mat(0x18181b, 0.85));
    spareTire.position.set(1.25, 0.38, 0);
    g.add(spareTire);

    [-1.08, 1.08].forEach((px) => {
      [-0.42, 0.42].forEach((pz) => {
        cyl(0.04, 0.04, 2.25, mat(0x475569, 0.4, 0.6), px, 1.12, pz, g, 8);
      });
    });
    for (let i = 0; i < 4; i++) {
      box(
        0.66,
        0.1,
        1.42,
        mat(i % 2 === 0 ? 0x0284c7 : 0xf8fafc, 0.55),
        -0.98 + i * 0.66,
        2.26,
        -0.05,
        g,
      );
    }
    const shopSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.54),
      new THREE.MeshStandardMaterial({
        map: signTex([{ text: '🔧 SỬA XE BÁC TƯ', size: 64 }], {
          bg: '#0f172a',
          fg: '#facc15',
          border: '#38bdf8',
          w: 640,
          h: 160,
        }),
        roughness: 0.45,
      }),
    );
    shopSign.position.set(0, 1.92, -0.78);
    shopSign.rotation.y = Math.PI;
    g.add(shopSign);
  }

  // Day 4 3D Chess Table + 2 Facing Wooden Chairs
  const ballPropGroup = new THREE.Group();
  let chessWarnRing: THREE.Mesh | null = null;
  storyGroup.add(ballPropGroup);
  {
    const tableLeg = cyl(0.06, 0.08, 0.6, mat(0x5c371c, 0.72), 0, 0.3, 0, ballPropGroup, 10);
    tableLeg.castShadow = true;
    const tableFoot = cyl(0.24, 0.28, 0.06, mat(0x4a2c18, 0.75), 0, 0.03, 0, ballPropGroup, 12);
    tableFoot.castShadow = true;
    const tableBoard = box(0.94, 0.06, 0.94, mat(0x7c4a24, 0.65), 0, 0.62, 0, ballPropGroup);
    tableBoard.castShadow = true;

    const boardCv = document.createElement('canvas');
    boardCv.width = 256;
    boardCv.height = 256;
    const bCtx = boardCv.getContext('2d')!;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        bCtx.fillStyle = (r + c) % 2 === 0 ? '#f4ecd8' : '#2e6f40';
        bCtx.fillRect(c * 32, r * 32, 32, 32);
      }
    }
    const boardTex = new THREE.CanvasTexture(boardCv);
    boardTex.colorSpace = THREE.SRGBColorSpace;
    const gridPlane = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.014, 0.8),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.55 }),
    );
    gridPlane.position.set(0, 0.655, 0);
    gridPlane.receiveShadow = true;
    ballPropGroup.add(gridPlane);

    const wPieceMat = mat(0xfffdf7, 0.35);
    const bPieceMat = mat(0x1e293b, 0.4);
    [
      { x: -0.22, z: 0.24, mat: wPieceMat, h: 0.14 },
      { x: -0.05, z: 0.16, mat: wPieceMat, h: 0.18 },
      { x: 0.18, z: 0.24, mat: wPieceMat, h: 0.13 },
      { x: -0.18, z: -0.24, mat: bPieceMat, h: 0.14 },
      { x: 0.06, z: -0.15, mat: bPieceMat, h: 0.18 },
      { x: 0.22, z: -0.24, mat: bPieceMat, h: 0.13 },
    ].forEach((p) => {
      cyl(0.032, 0.048, p.h, p.mat, p.x, 0.66 + p.h / 2, p.z, ballPropGroup, 8);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), p.mat);
      top.position.set(p.x, 0.66 + p.h + 0.025, p.z);
      ballPropGroup.add(top);
    });

    // Two facing wooden chairs (North for Mai at z = -0.74, South for An at z = +0.74)
    const buildChair = (cz: number, backDir: -1 | 1) => {
      const chair = new THREE.Group();
      chair.position.set(0, 0, cz);
      const wood = mat(0x8d5524, 0.68);
      const cushion = mat(0xf59e0b, 0.72);
      box(0.46, 0.06, 0.44, wood, 0, 0.33, 0, chair);
      box(0.4, 0.03, 0.38, cushion, 0, 0.37, 0, chair, false);
      [-0.18, 0.18].forEach((lx) => {
        [-0.17, 0.17].forEach((lz) => {
          box(0.055, 0.32, 0.055, wood, lx, 0.16, lz, chair);
        });
        box(0.055, 0.52, 0.055, wood, lx, 0.6, backDir * 0.19, chair);
      });
      box(0.44, 0.18, 0.055, wood, 0, 0.75, backDir * 0.19, chair);
      ballPropGroup.add(chair);
    };
    buildChair(-0.74, -1);
    buildChair(0.74, 1);

    chessWarnRing = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.2, 28),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }),
    );
    chessWarnRing.rotation.x = -Math.PI / 2;
    chessWarnRing.position.y = 0.035;
    ballPropGroup.add(chessWarnRing);
    ballPropGroup.position.set(STORY_LOCATIONS.ballCourt.x, 0.16, STORY_LOCATIONS.ballCourt.z);
  }

  // Day 5 Bus Stop Pad + Blind Spot Zones around Parked School Bus + Bà Ngoại Cottage
  const busDayGroup = new THREE.Group();
  storyGroup.add(busDayGroup);
  {
    const busPad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.7),
      new THREE.MeshStandardMaterial({
        map: signTex(
          [
            { text: '🚌 TRẠM XE BUÝT', size: 60 },
            { text: 'XẾP HÀNG SAU VẠCH VÀNG', size: 36 },
          ],
          { bg: '#0369a1', fg: '#ffffff', border: '#fde047', w: 512, h: 320 },
        ),
        roughness: 0.6,
      }),
    );
    busPad.rotation.x = -Math.PI / 2;
    busPad.position.set(STORY_LOCATIONS.busStopPad.x, 0.19, STORY_LOCATIONS.busStopPad.z);
    busDayGroup.add(busPad);

    // Bà Ngoại House (SE Corner)
    const { x: gx, z: gz } = STORY_LOCATIONS.baNgoaiHouse;
    const hg = new THREE.Group();
    hg.position.set(gx, 0.16, gz);
    busDayGroup.add(hg);
    box(3.4, 2.35, 3.0, mat(0xfef3c7, 0.8), 0, 1.18, 0, hg);
    // Warm terracotta hipped roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.35, 4), mat(0xc2410c, 0.72));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.02;
    roof.castShadow = true;
    hg.add(roof);
    // Front door & cozy windows facing west
    box(0.08, 1.45, 0.85, mat(0x78350f, 0.75), -1.71, 0.75, 0, hg);
    box(0.08, 0.65, 0.65, mat(0x93c5fd, 0.35, 0.2), -1.71, 1.35, -0.95, hg, false);
    box(0.08, 0.65, 0.65, mat(0x93c5fd, 0.35, 0.2), -1.71, 1.35, 0.95, hg, false);
    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.56),
      new THREE.MeshStandardMaterial({
        map: signTex([{ text: '🏡 NHÀ BÀ NGOẠI', size: 64 }], {
          bg: '#92400e',
          fg: '#fef3c7',
          border: '#fbbf24',
          w: 640,
          h: 160,
        }),
        roughness: 0.48,
      }),
    );
    gSign.rotation.y = -Math.PI / 2;
    gSign.position.set(-1.75, 2.02, 0);
    hg.add(gSign);
  }

  // 3D Blind Spot Zones + FPS Inspection Pedestals around the Parked School Bus
  const busBlindGroup = new THREE.Group();
  storyGroup.add(busBlindGroup);
  const blindBeaconRings: Record<string, THREE.MeshBasicMaterial> = {};
  {
    const bx = STORY_LOCATIONS.schoolBusCenter.x;
    const bz = STORY_LOCATIONS.schoolBusCenter.z;
    const blindDangerMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const addBlindRect = (w: number, d: number, px: number, pz: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blindDangerMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(px, 0.21, pz);
      busBlindGroup.add(m);
    };
    addBlindRect(2.6 * S, 2.1 * S, bx + 4.0 * S, bz); // Front nose
    addBlindRect(6.2 * S, 1.8 * S, bx, bz - 1.9 * S); // Accessible flank
    addBlindRect(2.6 * S, 2.1 * S, bx - 4.0 * S, bz); // Rear

    BUS_BLIND_SPOTS.forEach((spot) => {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
      });
      blindBeaconRings[spot.id] = ringMat;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 22), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spot.x, 0.23, spot.z);
      busBlindGroup.add(ring);

      const post = cyl(0.06, 0.08, 1.15, mat(0x1e293b, 0.5), spot.x, 0.74, spot.z, busBlindGroup, 10);
      post.castShadow = false;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), ringMat);
      orb.position.set(spot.x, 1.52, spot.z);
      busBlindGroup.add(orb);
    });
  }

  // Day 7 School Festival Arch & Podium
  const festivalGroup = new THREE.Group();
  storyGroup.add(festivalGroup);
  {
    const { x, z } = STORY_LOCATIONS.festivalCenter;
    const fg = new THREE.Group();
    fg.position.set(x, 0.16, z);
    festivalGroup.add(fg);

    box(4.6, 0.28, 2.2, mat(0x1e3a8a, 0.55), 0, 0.14, 0, fg);
    box(4.4, 0.08, 2.0, mat(0xfef08a, 0.5), 0, 0.3, 0, fg, false);
    [-2.4, 2.4].forEach((px) => {
      cyl(0.12, 0.14, 3.2, mat(0xdc2626, 0.45), px, 1.6, 0.9, fg, 12);
    });
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 0.95),
      new THREE.MeshStandardMaterial({
        map: signTex(
          [
            { text: '🎪 NGÀY HỘI AN TOÀN GIAO THÔNG', size: 54 },
            { text: 'VỀ NHÀ AN TOÀN MỖI NGÀY', size: 42 },
          ],
          { bg: '#1463a8', fg: '#ffffff', border: '#ffb703', w: 960, h: 200 },
        ),
        roughness: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    banner.position.set(0, 3.05, 0.9);
    fg.add(banner);
  }

  /* ----- 7. Detailed Story NPCs (All 9 characters) ----- */
  const buildNpc = (
    id: NpcId,
    x: number,
    z: number,
    shirtColor: number,
    hatColor: number | null,
    markerColor: number,
    scale = 1,
    rotY = 0,
  ): StoryNpcVisual => {
    const g = new THREE.Group();
    g.position.set(x, 0.16, z);
    g.scale.setScalar(scale);
    g.rotation.y = rotY;
    storyGroup.add(g);

    const pantsColor = id === 'co_lan' ? 0x1e3a8a : id === 'than_toc' ? 0x18181b : 0x33415c;
    const shoeColor = id === 'than_toc' ? 0xf8fafc : 0x1f2937;

    const legLPivot = new THREE.Group();
    legLPivot.position.set(-0.11, 0.52, 0);
    g.add(legLPivot);
    box(0.16, 0.46, 0.18, mat(pantsColor, 0.8), 0, -0.22, 0, legLPivot);
    box(0.17, 0.08, 0.22, mat(shoeColor, 0.75), 0, -0.48, 0.02, legLPivot);

    const legRPivot = new THREE.Group();
    legRPivot.position.set(0.11, 0.52, 0);
    g.add(legRPivot);
    box(0.16, 0.46, 0.18, mat(pantsColor, 0.8), 0, -0.22, 0, legRPivot);
    box(0.17, 0.08, 0.22, mat(shoeColor, 0.75), 0, -0.48, 0.02, legRPivot);

    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);

    box(0.44, 0.56, 0.24, mat(shirtColor, 0.7), 0, 0.8, 0, bodyGroup);

    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.29, 1.02, 0);
    bodyGroup.add(armLPivot);
    box(0.11, 0.45, 0.12, mat(shirtColor, 0.7), 0, -0.21, 0, armLPivot);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xf2c49b, 0.65));
    handL.position.set(0, -0.45, 0);
    armLPivot.add(handL);

    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.29, 1.02, 0);
    bodyGroup.add(armRPivot);
    box(0.11, 0.45, 0.12, mat(shirtColor, 0.7), 0, -0.21, 0, armRPivot);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xf2c49b, 0.65));
    handR.position.set(0, -0.45, 0);
    armRPivot.add(handR);

    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), mat(0xf2c49b, 0.65));
    hd.position.y = 1.28;
    hd.castShadow = true;
    bodyGroup.add(hd);
    [-0.07, 0.07].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), mat(0x111827, 0.4));
      eye.position.set(ex, 1.3, 0.185);
      bodyGroup.add(eye);
    });
    box(0.09, 0.02, 0.02, mat(0xb45309, 0.6), 0, 1.21, 0.195, bodyGroup);

    if (id === 'co_lan') {
      box(0.46, 0.4, 0.26, mat(0xfacc15, 0.5), 0, 0.83, 0, bodyGroup);
      box(0.47, 0.06, 0.27, mat(0xe2e8f0, 0.25, 0.7), 0, 0.74, 0, bodyGroup);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.14, 14), mat(0x0369a1, 0.5));
      cap.position.y = 1.46;
      bodyGroup.add(cap);
      box(0.28, 0.03, 0.18, mat(0x0f172a, 0.6), 0, 1.4, 0.14, bodyGroup);
      armRPivot.rotation.z = 2.15;
      armRPivot.rotation.x = -0.25;
      cyl(0.02, 0.02, 0.42, mat(0x64748b, 0.5), 0.5, 1.22, 0.08, bodyGroup, 8);
      const stopDisc = createStopPaddlePlate(h.maxAniso, 0.24);
      stopDisc.position.set(0.5, 1.48, 0.08);
      bodyGroup.add(stopDisc);
    } else if (id === 'be_bin') {
      box(0.24, 0.14, 0.26, mat(0xef4444, 0.7), 0, 1.03, 0.02, bodyGroup);
      box(0.3, 0.36, 0.16, mat(0xfacc15, 0.65), 0, 0.82, -0.18, bodyGroup);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0xfacc15, 0.55),
      );
      cap.position.y = 1.32;
      bodyGroup.add(cap);
      box(0.24, 0.03, 0.15, mat(0xef4444, 0.6), 0, 1.33, 0.15, bodyGroup);
    } else if (id === 'than_toc') {
      box(0.32, 0.09, 0.26, mat(0xfacc15, 0.45), 0, 0.85, 0, bodyGroup);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0xfacc15, 0.45),
      );
      cap.position.y = 1.32;
      bodyGroup.add(cap);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), mat(0x9a3412, 0.8));
      spike.position.set(0, 1.48, 0.16);
      spike.rotation.x = 0.4;
      bodyGroup.add(spike);
    } else if (id === 'co_ba') {
      box(0.38, 0.48, 0.04, mat(0xfefce8, 0.75), 0, 0.72, 0.13, bodyGroup);
      cyl(0.2, 0.2, 0.18, mat(0xfefce8, 0.7), 0, 1.48, 0, bodyGroup, 12);
      const toqueTop = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), mat(0xfefce8, 0.7));
      toqueTop.position.y = 1.62;
      bodyGroup.add(toqueTop);
      armLPivot.rotation.x = -0.65;
      armRPivot.rotation.x = -0.65;
      box(0.48, 0.04, 0.28, mat(0xb45309, 0.7), 0, 0.74, 0.34, bodyGroup);
      [-0.1, 0.1].forEach((bx) => {
        const loaf = cyl(0.055, 0.055, 0.22, mat(0xd97706, 0.75), bx, 0.79, 0.34, bodyGroup, 8);
        loaf.rotation.x = Math.PI / 2;
      });
    } else if (id === 'di_sau') {
      box(0.4, 0.48, 0.04, mat(0x9f1239, 0.75), 0, 0.72, 0.13, bodyGroup);
      box(0.18, 0.12, 0.1, mat(0x1f2937, 0.7), 0.15, 0.64, 0.15, bodyGroup);
      const nonLa = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.26, 18), mat(0xf59e0b, 0.75));
      nonLa.position.y = 1.5;
      bodyGroup.add(nonLa);
    } else if (id === 'me') {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0x451a03, 0.85),
      );
      hair.position.y = 1.32;
      bodyGroup.add(hair);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0x451a03, 0.85));
      bun.position.set(0, 1.34, -0.2);
      bodyGroup.add(bun);
      box(0.38, 0.42, 0.04, mat(0xfef3c7, 0.75), 0, 0.74, 0.13, bodyGroup);
      box(0.14, 0.28, 0.22, mat(0x10b981, 0.65), -0.34, 0.56, 0.05, bodyGroup);
    } else if (id === 'bac_tu') {
      // Mechanic overalls + wrench + cap
      box(0.46, 0.42, 0.26, mat(0x1e40af, 0.75), 0, 0.72, 0, bodyGroup);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0x334155, 0.55),
      );
      cap.position.y = 1.32;
      bodyGroup.add(cap);
      box(0.24, 0.03, 0.15, mat(0x334155, 0.6), 0, 1.33, 0.15, bodyGroup);
      box(0.06, 0.34, 0.05, mat(0xcbd5e1, 0.3, 0.8), 0.33, 0.68, 0.12, bodyGroup);
    } else if (id === 'mai') {
      // Sporty violet jersey + ponytail + purple backpack
      box(0.3, 0.38, 0.16, mat(0x7c3aed, 0.65), 0, 0.82, -0.18, bodyGroup);
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0x1f2937, 0.85),
      );
      hair.position.y = 1.32;
      bodyGroup.add(hair);
      const pony = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), mat(0x1f2937, 0.85));
      pony.position.set(0, 1.24, -0.22);
      pony.rotation.x = -0.6;
      bodyGroup.add(pony);
    } else if (id === 'ba_ngoai') {
      // White hair bun + warm lavender cardigan + traditional headband
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0xe2e8f0, 0.75),
      );
      hair.position.y = 1.32;
      bodyGroup.add(hair);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0xe2e8f0, 0.75));
      bun.position.set(0, 1.34, -0.21);
      bodyGroup.add(bun);
      box(0.42, 0.44, 0.25, mat(0xa855f7, 0.75), 0, 0.76, 0, bodyGroup);
    } else if (hatColor !== null) {
      const hat = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(hatColor, 0.55),
      );
      hat.position.y = 1.32;
      bodyGroup.add(hat);
    }

    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: markerColor,
        emissive: markerColor,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    marker.position.y = 1.98;
    bodyGroup.add(marker);

    return {
      id,
      g,
      marker,
      x,
      z,
      rig: { bodyGroup, legLPivot, legRPivot, armLPivot, armRPivot },
    };
  };

  const npcs: Record<NpcId, StoryNpcVisual> = {
    me: buildNpc('me', STORY_LOCATIONS.homeDoor.x, STORY_LOCATIONS.homeDoor.z, 0xfbbf24, 0x78350f, 0xf59e0b, 1.0, 0),
    co_lan: buildNpc('co_lan', STORY_LOCATIONS.coLan.x, STORY_LOCATIONS.coLan.z, 0x0284c7, 0x0369a1, 0x38bdf8, 1.0, Math.PI * 0.4),
    be_bin: buildNpc('be_bin', STORY_LOCATIONS.beBin.x, STORY_LOCATIONS.beBin.z, 0x22c55e, 0xfacc15, 0x4ade80, 0.78, Math.PI * 0.35),
    co_ba: buildNpc('co_ba', STORY_LOCATIONS.coBa.x, STORY_LOCATIONS.coBa.z, 0xf43f5e, 0xfef3c7, 0xfb7185, 1.0, 0),
    di_sau: buildNpc('di_sau', STORY_LOCATIONS.diSau.x, STORY_LOCATIONS.diSau.z, 0xea580c, 0xfff7ed, 0xfb923c, 1.0, 0),
    than_toc: buildNpc('than_toc', STORY_LOCATIONS.thanTocDay1.x, STORY_LOCATIONS.thanTocDay1.z, 0xdc2626, 0xfacc15, 0xef4444, 1.02, Math.PI),
    bac_tu: buildNpc('bac_tu', STORY_LOCATIONS.bacTu.x, STORY_LOCATIONS.bacTu.z, 0x38bdf8, 0x334155, 0x0284c7, 1.0, Math.PI),
    mai: buildNpc('mai', STORY_LOCATIONS.maiCourt.x, STORY_LOCATIONS.maiCourt.z, 0x8b5cf6, null, 0xa855f7, 0.94, 0),
    ba_ngoai: buildNpc('ba_ngoai', STORY_LOCATIONS.baNgoai.x, STORY_LOCATIONS.baNgoai.z, 0xc084fc, null, 0xfbbf24, 0.96, -Math.PI / 2),
  };

  let maiSitTarget = false;
  let maiSitProgress = 0;
  const applyMaiSitPose = (sit: number) => {
    const rig = npcs.mai.rig;
    if (!rig) return;
    rig.bodyGroup.position.y = -0.19 * sit;
    rig.legLPivot.position.y = 0.52 - 0.19 * sit;
    rig.legRPivot.position.y = 0.52 - 0.19 * sit;
    rig.legLPivot.rotation.x = -1.36 * sit;
    rig.legRPivot.rotation.x = -1.36 * sit;
    rig.armLPivot.rotation.x = -0.78 * sit;
    rig.armRPivot.rotation.x = -0.78 * sit;
  };

  /* ----- 8. Lost Helmet Collectible (Day 1 Side Quest) ----- */
  const lostHelmetMesh = new THREE.Group();
  lostHelmetMesh.position.set(STORY_LOCATIONS.lostHelmet.x, 0.18, STORY_LOCATIONS.lostHelmet.z);
  storyGroup.add(lostHelmetMesh);
  {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mat(0xffb703, 0.4),
    );
    dome.position.y = 0.28;
    lostHelmetMesh.add(dome);
    box(0.24, 0.04, 0.14, mat(0x1f2937, 0.6), 0, 0.28, 0.24, lostHelmetMesh);
    box(0.08, 0.24, 0.42, mat(0xffffff, 0.4), 0, 0.43, 0, lostHelmetMesh);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.6, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    lostHelmetMesh.add(ring);
  }

  /* ----- 9. Collectible 3D Traffic Signposts (12 distinct signposts across Map 2) ----- */
  const signPosts: StorySignVisual[] = [];
  const addSignPost = (
    signId: string,
    label: string,
    bg: string,
    shape: TrafficSignShape,
    x: number,
    z: number,
    rotY = 0,
  ) => {
    const g = createTrafficSignPost3D({
      signId,
      label,
      bg,
      shape,
      maxAniso: h.maxAniso,
      poleHeight: 1.86,
      signRadius: 0.64,
      squareWidth: 1.24,
      squareHeight: 1.12,
      rotY,
    });
    g.position.set(x, 0.16, z);
    storyGroup.add(g);
    signPosts.push({ signId, label, g, x, z });
  };

  addSignPost('sign_stop', 'STOP', '#dc2626', 'octagon', -0.7 * S, -4.6 * S, -0.25);
  addSignPost('sign_crosswalk', 'VẠCH ĐI BỘ', '#1463a8', 'square', -9.6 * S, -4.8 * S, 0.25);
  addSignPost('sign_bike_park', 'P · ĐỖ XE', '#0284c7', 'square', -16.8 * S, 15.6 * S, 0);
  addSignPost('sign_no_entry', 'CẤM NGƯỢC', '#b91c1c', 'circle', -8.6 * S, -2.8 * S, 0.35);
  addSignPost('sign_no_bike', 'CẤM XE ĐẠP', '#dc2626', 'circle', -12.4 * S, 15.4 * S, 0);
  addSignPost('sign_no_pedestrian', 'CẤM ĐI BỘ', '#dc2626', 'circle', 4.6 * S, 14.9 * S, -0.25);
  addSignPost('sign_intersection', 'GIAO NHAU', '#fde047', 'triangle_up', -2.0 * S, 11.6 * S, -0.35);
  addSignPost('sign_school_zone', 'TRƯỜNG HỌC', '#fde047', 'triangle_up', 6.2 * S, -7.8 * S, 0);
  addSignPost('sign_yield', 'NHƯỜNG ĐƯỜNG', '#fde047', 'triangle_down', 16.2 * S, -7.2 * S, 0.18);
  addSignPost('sign_bus_stop', 'XE BUÝT', '#1463a8', 'square', -17.4 * S, 10.6 * S, 0.2);
  addSignPost('sign_roundabout', 'VÒNG XUYẾN', '#0284c7', 'circle', -0.5 * S, -3.2 * S, -0.35);
  addSignPost('sign_slippery', 'ĐƯỜNG TRƠN', '#fde047', 'triangle_up', 20.2 * S, -5.2 * S, -0.22);

  return {
    storyGroup,
    npcs,
    lostHelmetMesh,
    parkedBikeBakery,
    parkedBikeMarket,
    signPosts,
    marketStallGroup,
    marketCarts,
    playerBikeGroup,
    playerHelmetMesh,
    playerRaincoatMesh,
    setMode(active: boolean, day: DayId) {
      storyGroup.visible = active;
      if (!active) {
        playerBikeGroup.visible = false;
        playerHelmetMesh.visible = false;
        playerRaincoatMesh.visible = false;
        return;
      }

      bakeryParkZone.visible = day === 2;
      marketParkZone.visible = day === 2;
      marketStallGroup.visible = day === 2;
      lostHelmetMesh.visible = day === 1;
      repairShopGroup.visible = day === 3;
      ballPropGroup.visible = day === 4;
      busDayGroup.visible = day === 5;
      busBlindGroup.visible = day === 5;
      festivalGroup.visible = day === 7;

      // Reset visibility per day
      npcs.me.g.visible = day === 1 || day === 2 || day === 6;
      npcs.co_lan.g.visible = day === 1 || day === 3 || day === 5 || day === 7;
      npcs.be_bin.g.visible = day === 1 || day === 6 || day === 7;
      npcs.co_ba.g.visible = day === 2;
      npcs.di_sau.g.visible = day === 2;
      npcs.bac_tu.g.visible = day === 3 || day === 7;
      npcs.mai.g.visible = day === 4 || day === 7;
      npcs.ba_ngoai.g.visible = day === 5 || day === 7;
      npcs.than_toc.g.visible = true;

      const setPos = (npc: StoryNpcVisual, pos: { x: number; z: number }, rot = 0) => {
        npc.g.position.set(pos.x, 0.16, pos.z);
        npc.x = pos.x;
        npc.z = pos.z;
        npc.g.rotation.y = rot;
      };

      if (day === 1) {
        setPos(npcs.co_lan, STORY_LOCATIONS.coLan, Math.PI * 0.4);
        setPos(npcs.be_bin, STORY_LOCATIONS.beBin, Math.PI * 0.35);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay1, Math.PI);
      } else if (day === 2) {
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay2, Math.PI);
      } else if (day === 3) {
        setPos(npcs.bac_tu, STORY_LOCATIONS.bacTu, Math.PI);
        setPos(npcs.co_lan, STORY_LOCATIONS.bookstoreFront, Math.PI * 0.15);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay3, -Math.PI / 2);
      } else if (day === 4) {
        setPos(npcs.mai, STORY_LOCATIONS.maiCourt, 0);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay4, Math.PI);
        ballPropGroup.position.set(STORY_LOCATIONS.ballCourt.x, 0.16, STORY_LOCATIONS.ballCourt.z);
        ballPropGroup.rotation.y = 0;
        applyMaiSitPose(0);
      } else if (day === 5) {
        setPos(npcs.co_lan, { x: STORY_LOCATIONS.busStopPad.x - 1.2, z: STORY_LOCATIONS.busStopPad.z + 0.3 }, 0.3);
        setPos(npcs.ba_ngoai, STORY_LOCATIONS.baNgoai, -Math.PI / 2);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay5, -Math.PI * 0.5);
      } else if (day === 6) {
        setPos(npcs.be_bin, STORY_LOCATIONS.binSchoolGate, 0);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay6, 0);
      } else if (day === 7) {
        setPos(npcs.co_lan, { x: 7.4 * S, z: -12.0 * S }, 0);
        setPos(npcs.mai, { x: 6.4 * S, z: -11.4 * S }, 0.3);
        setPos(npcs.bac_tu, { x: 10.4 * S, z: -11.4 * S }, -0.3);
        setPos(npcs.ba_ngoai, { x: 11.4 * S, z: -12.0 * S }, -0.4);
        setPos(npcs.be_bin, { x: 5.4 * S, z: -11.8 * S }, 0.4);
        setPos(npcs.than_toc, STORY_LOCATIONS.thanTocDay7, Math.PI);
      }
      if (day !== 4) {
        maiSitTarget = false;
        maiSitProgress = 0;
        applyMaiSitPose(0);
      }
    },
    setBikeMounted(mounted: boolean, parkedAt: 'none' | 'bakery' | 'market') {
      playerBikeGroup.visible = mounted;
      parkedBikeBakery.visible = !mounted && parkedAt === 'bakery';
      parkedBikeMarket.visible = !mounted && parkedAt === 'market';
    },
    setBikeCosmetics(helmetHex: string, bikeHex: string) {
      helmetMat.color.set(helmetHex);
      activeBikeRig.frameMat.color.set(bikeHex);
    },
    setBasketItems(bread: boolean, meat: boolean, packed: boolean) {
      breadMesh.visible = bread;
      meatMesh.visible = meat;
      packedBadge.visible = packed;
    },
    setHeadlightOn(on: boolean) {
      activeBikeRig.lampMat.emissiveIntensity = on ? 2.4 : 0.25;
      headlightCone.visible = on;
    },
    setLostHelmetVisible(visible: boolean) {
      lostHelmetMesh.visible = visible;
    },
    setBeBinPosition(x: number, z: number) {
      npcs.be_bin.g.position.set(x, 0.16, z);
      npcs.be_bin.x = x;
      npcs.be_bin.z = z;
    },
    setRaincoatVisible(visible: boolean) {
      playerRaincoatMesh.visible = visible;
    },
    setDay4BallState(x: number, z: number, visible: boolean) {
      ballPropGroup.visible = visible;
      ballPropGroup.position.set(x, 0.16, z);
      ballPropGroup.rotation.y = 0;
    },
    setDay4SeatedPose(maiSeated: boolean, instant = false) {
      maiSitTarget = maiSeated;
      if (instant) {
        if (maiSeated) {
          const seatX = STORY_LOCATIONS.ballCourt.x;
          const seatZ = STORY_LOCATIONS.ballCourt.z - 0.72;
          npcs.mai.x = seatX;
          npcs.mai.z = seatZ;
          npcs.mai.g.position.set(seatX, 0.16, seatZ);
          npcs.mai.g.rotation.y = 0;
          maiSitProgress = 1;
          applyMaiSitPose(1);
        } else {
          npcs.mai.x = STORY_LOCATIONS.maiCourt.x;
          npcs.mai.z = STORY_LOCATIONS.maiCourt.z;
          npcs.mai.g.position.set(STORY_LOCATIONS.maiCourt.x, 0.16, STORY_LOCATIONS.maiCourt.z);
          npcs.mai.g.rotation.y = 0;
          maiSitProgress = 0;
          applyMaiSitPose(0);
        }
      }
    },
    setBusBlindZoneVisible(visible: boolean, inspectedIds: Set<string>) {
      busBlindGroup.visible = visible;
      BUS_BLIND_SPOTS.forEach((spot) => {
        const m = blindBeaconRings[spot.id];
        if (m) {
          m.color.setHex(inspectedIds.has(spot.id) ? 0x22c55e : 0xfacc15);
        }
      });
    },
    getStoryObstacles(active: boolean, day: DayId): ObstacleBox[] {
      if (!active) return [];
      if (day === 2) {
        const { x, z } = STORY_LOCATIONS.marketStall;
        return [{ x1: x - 1.95, x2: x + 1.65, z1: z - 0.78, z2: z + 0.75 }];
      }
      if (day === 3) {
        const { x, z } = STORY_LOCATIONS.bacTuShop;
        return [{ x1: x - 1.35, x2: x + 1.45, z1: z - 0.65, z2: z + 0.65 }];
      }
      if (day === 4) {
        const { x, z } = STORY_LOCATIONS.ballCourt;
        return [{ x1: x - 0.46, x2: x + 0.46, z1: z - 0.46, z2: z + 0.46 }];
      }
      if (day === 5) {
        const { x, z } = STORY_LOCATIONS.baNgoaiHouse;
        return [{ x1: x - 1.8, x2: x + 1.8, z1: z - 1.6, z2: z + 1.6 }];
      }
      return [];
    },
    update(dt, now, _playerMoving, bikeMounted, bikeSpeed, isDusk, day) {
      if (!storyGroup.visible) return;

      Object.values(npcs).forEach((n, idx) => {
        if (!n.g.visible) return;
        n.marker.rotation.y += dt * 1.8;
        n.marker.position.y = 1.95 + Math.sin(now * 2.6 + idx) * 0.1;
      });

      if (lostHelmetMesh.visible) {
        lostHelmetMesh.rotation.y += dt * 1.4;
      }

      if (chessWarnRing && ballPropGroup.visible && day === 4) {
        const pulse = 1 + Math.sin(now * 2.6) * 0.04;
        chessWarnRing.scale.set(pulse, pulse, 1);
      }

      if (day === 4 && npcs.mai.g.visible && maiSitTarget) {
        const targetX = STORY_LOCATIONS.ballCourt.x;
        const targetZ = STORY_LOCATIONS.ballCourt.z - 0.72;
        const dx = targetX - npcs.mai.x;
        const dz = targetZ - npcs.mai.z;
        const distToSeat = Math.hypot(dx, dz);
        if (distToSeat > 0.05) {
          const step = Math.min(distToSeat, dt * 2.4);
          npcs.mai.x += (dx / distToSeat) * step;
          npcs.mai.z += (dz / distToSeat) * step;
          npcs.mai.g.position.set(npcs.mai.x, 0.16, npcs.mai.z);
          const walkYaw = Math.atan2(dx, dz);
          let diff = walkYaw - npcs.mai.g.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npcs.mai.g.rotation.y += diff * Math.min(1, dt * 10);
          if (npcs.mai.rig) {
            const swing = Math.sin(now * 10) * 0.45;
            npcs.mai.rig.legLPivot.rotation.x = swing;
            npcs.mai.rig.legRPivot.rotation.x = -swing;
            npcs.mai.rig.armLPivot.rotation.x = -swing * 0.6;
            npcs.mai.rig.armRPivot.rotation.x = swing * 0.6;
          }
        } else {
          npcs.mai.x = targetX;
          npcs.mai.z = targetZ;
          npcs.mai.g.position.set(targetX, 0.16, targetZ);
          let diff = 0 - npcs.mai.g.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npcs.mai.g.rotation.y += diff * Math.min(1, dt * 10);
          if (maiSitProgress < 1) {
            maiSitProgress = Math.min(1, maiSitProgress + dt * 1.45);
          }
          const eased = maiSitProgress * maiSitProgress * (3 - 2 * maiSitProgress);
          applyMaiSitPose(eased);
        }
      }

      if (bikeMounted) {
        activeBikeRig.wheels.forEach((w) => {
          w.rotation.x += (bikeSpeed / 0.32) * dt;
        });
      }
      activeBikeRig.lampMat.emissiveIntensity = (isDusk || day === 6) && bikeMounted ? 2.6 : 0.25;
      headlightCone.visible = (isDusk || day === 6) && bikeMounted;

      if (day === 2) {
        marketCarts.forEach((cart) => {
          if (cart.axis === 'x') {
            cart.x += cart.dir * cart.speed * dt;
            if (cart.x >= cart.max) {
              cart.x = cart.max;
              cart.dir = -1;
              cart.g.rotation.y = Math.PI;
            } else if (cart.x <= cart.min) {
              cart.x = cart.min;
              cart.dir = 1;
              cart.g.rotation.y = 0;
            }
          } else {
            cart.z += cart.dir * cart.speed * dt;
            if (cart.z >= cart.max) {
              cart.z = cart.max;
              cart.dir = -1;
              cart.g.rotation.y = Math.PI / 2;
            } else if (cart.z <= cart.min) {
              cart.z = cart.min;
              cart.dir = 1;
              cart.g.rotation.y = -Math.PI / 2;
            }
          }
          cart.g.position.set(cart.x, 0.16, cart.z);
        });
      }
    },
  };
}
