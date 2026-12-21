import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export interface ChessDuelStage3DProps {
  turn: 'w' | 'b';
  botThinking: boolean;
  moveCount: number;
  inCheck: boolean;
  gameResult: 'playing' | 'checkmate_w' | 'checkmate_b' | 'draw';
  replayKey: number;
}

interface DuelCharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  legLPivot: THREE.Group;
  legRPivot: THREE.Group;
  armLPivot: THREE.Group;
  armRPivot: THREE.Group;
}

function makeChessboardTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4ecd8' : '#2e6f40';
      ctx.fillRect(c * 32, r * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCourtyardFloorTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#e7eef6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

export const ChessDuelStage3D: React.FC<ChessDuelStage3DProps> = ({
  turn,
  botThinking,
  moveCount,
  inCheck,
  gameResult,
  replayKey,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [localReplay, setLocalReplay] = useState(0);

  const liveRef = useRef({
    turn,
    botThinking,
    moveCount,
    inCheck,
    gameResult,
  });
  liveRef.current = { turn, botThinking, moveCount, inCheck, gameResult };

  const sitClockRef = useRef({ elapsed: 0, lastMoveCount: moveCount, whiteReachT: 0, blackReachT: 0 });

  useEffect(() => {
    sitClockRef.current.elapsed = 0;
  }, [replayKey, localReplay]);

  useEffect(() => {
    const prev = sitClockRef.current.lastMoveCount;
    if (moveCount > prev) {
      if (moveCount % 2 === 1) {
        sitClockRef.current.whiteReachT = 0.55;
      } else {
        sitClockRef.current.blackReachT = 0.55;
      }
    }
    sitClockRef.current.lastMoveCount = moveCount;
  }, [moveCount]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const disposables: Array<{ dispose: () => void }> = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposables.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      disposables.push(t);
      return t;
    };

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'block h-full w-full';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);
    scene.fog = new THREE.Fog(0xdbeafe, 8, 18);

    const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 40);
    camera.position.set(0, 2.08, 3.65);
    camera.lookAt(0, 0.72, 0);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.3);
    sun.position.set(2.6, 4.8, 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 14;
    sun.shadow.camera.left = -2.6;
    sun.shadow.camera.right = 2.6;
    sun.shadow.camera.top = 2.6;
    sun.shadow.camera.bottom = -2.6;
    scene.add(sun);

    const mat = (hex: number, rough = 0.65) =>
      trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: rough }));

    // Courtyard paved ground + green grass border
    const floorTex = trackTex(makeCourtyardFloorTexture());
    const floor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(12, 9)),
      trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 })),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grassStrip = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(12, 3.4)),
      mat(0x86efac, 0.9),
    );
    grassStrip.rotation.x = -Math.PI / 2;
    grassStrip.position.set(0, -0.005, -3.4);
    grassStrip.receiveShadow = true;
    scene.add(grassStrip);

    // Subtle trees in background
    [-2.5, 2.4].forEach((tx, idx) => {
      const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 1.3, 8)), mat(0x78350f, 0.85));
      trunk.position.set(tx, 0.65, -2.55 - idx * 0.25);
      trunk.castShadow = true;
      scene.add(trunk);
      const foliage = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.62, 12, 10)), mat(0x22c55e, 0.8));
      foliage.position.set(tx, 1.48, -2.55 - idx * 0.25);
      foliage.castShadow = true;
      scene.add(foliage);
    });

    // Center Wooden Chess Table
    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    const woodMat = mat(0x8b5a2b, 0.65);
    const darkWoodMat = mat(0x5c371c, 0.72);
    const tablePedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.1, 0.62, 12)), darkWoodMat);
    tablePedestal.position.y = 0.31;
    tablePedestal.castShadow = true;
    tableGroup.add(tablePedestal);

    const tableFoot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.06, 0.58)), darkWoodMat);
    tableFoot.position.y = 0.03;
    tableFoot.castShadow = true;
    tableGroup.add(tableFoot);

    const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.06, 1.06)), woodMat);
    tableTop.position.y = 0.65;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tableGroup.add(tableTop);

    const boardTex = trackTex(makeChessboardTexture());
    const boardSurface = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.88, 0.015, 0.88)),
      trackMat(new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.48 })),
    );
    boardSurface.position.y = 0.686;
    boardSurface.receiveShadow = true;
    tableGroup.add(boardSurface);

    // 3D Miniature Chess Pieces on the Board
    const wPieceMat = mat(0xfffdf7, 0.35);
    const bPieceMat = mat(0x1e293b, 0.4);
    const pieceBaseGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.036, 0.095, 10));
    const pieceTopGeo = trackGeo(new THREE.SphereGeometry(0.027, 10, 8));
    const pieceKingCrownGeo = trackGeo(new THREE.ConeGeometry(0.03, 0.06, 8));

    const addMiniPiece = (x: number, z: number, color: 'w' | 'b', isKing = false) => {
      const g = new THREE.Group();
      const pMat = color === 'w' ? wPieceMat : bPieceMat;
      const body = new THREE.Mesh(pieceBaseGeo, pMat);
      body.position.y = 0.048;
      body.castShadow = true;
      g.add(body);
      const top = new THREE.Mesh(isKing ? pieceKingCrownGeo : pieceTopGeo, pMat);
      top.position.y = isKing ? 0.12 : 0.108;
      top.castShadow = true;
      g.add(top);
      g.position.set(x, 0.692, z);
      tableGroup.add(g);
      return g;
    };

    const whiteActivePiece = addMiniPiece(-0.18, 0.06, 'w', false);
    const blackActivePiece = addMiniPiece(0.18, -0.06, 'b', false);
    addMiniPiece(-0.34, -0.14, 'w', true);
    addMiniPiece(-0.32, 0.22, 'w', false);
    addMiniPiece(-0.14, -0.24, 'w', false);
    addMiniPiece(0.34, 0.14, 'b', true);
    addMiniPiece(0.32, -0.22, 'b', false);
    addMiniPiece(0.14, 0.24, 'b', false);

    // Two Wooden Chairs (Left = An facing +X, Right = Mai facing -X)
    const buildChair = (facingSign: 1 | -1): THREE.Group => {
      const cg = new THREE.Group();
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.055, 0.44)), woodMat);
      seat.position.y = 0.35;
      seat.castShadow = true;
      seat.receiveShadow = true;
      cg.add(seat);

      const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.38)), mat(0xfbbf24, 0.72));
      cushion.position.y = 0.388;
      cg.add(cushion);

      const legGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.34, 0.05));
      [-0.16, 0.16].forEach((lx) => {
        [-0.17, 0.17].forEach((lz) => {
          const leg = new THREE.Mesh(legGeo, darkWoodMat);
          leg.position.set(lx, 0.17, lz);
          leg.castShadow = true;
          cg.add(leg);
        });
      });

      const backPostGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.54, 0.05));
      [-0.17, 0.17].forEach((bz) => {
        const post = new THREE.Mesh(backPostGeo, darkWoodMat);
        post.position.set(-facingSign * 0.18, 0.62, bz);
        post.castShadow = true;
        cg.add(post);
      });

      const backRest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.18, 0.4)), woodMat);
      backRest.position.set(-facingSign * 0.18, 0.78, 0);
      backRest.castShadow = true;
      cg.add(backRest);

      return cg;
    };

    const chairAn = buildChair(1);
    chairAn.position.set(-0.96, 0, 0);
    scene.add(chairAn);

    const chairMai = buildChair(-1);
    chairMai.position.set(0.96, 0, 0);
    scene.add(chairMai);

    // Articulated Characters (An & Mai)
    const buildCharacter = (who: 'an' | 'mai'): DuelCharacterRig => {
      const root = new THREE.Group();
      const shirtHex = who === 'an' ? 0x1f8ac0 : 0x8b5cf6;
      const pantsHex = 0x33415c;
      const shoeHex = who === 'an' ? 0xf8fafc : 0x1f2937;
      const skinMat = mat(0xf2c49b, 0.65);
      const shirtMat = mat(shirtHex, 0.7);
      const pantsMat = mat(pantsHex, 0.8);
      const shoeMat = mat(shoeHex, 0.65);

      const legGeo = trackGeo(new THREE.BoxGeometry(0.145, 0.44, 0.16));
      const shoeGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.08, 0.24));

      const legLPivot = new THREE.Group();
      legLPivot.position.set(-0.105, 0.5, 0);
      root.add(legLPivot);
      const legL = new THREE.Mesh(legGeo, pantsMat);
      legL.position.y = -0.21;
      legL.castShadow = true;
      legLPivot.add(legL);
      const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
      shoeL.position.set(0, -0.45, 0.03);
      shoeL.castShadow = true;
      legLPivot.add(shoeL);

      const legRPivot = new THREE.Group();
      legRPivot.position.set(0.105, 0.5, 0);
      root.add(legRPivot);
      const legR = new THREE.Mesh(legGeo, pantsMat);
      legR.position.y = -0.21;
      legR.castShadow = true;
      legRPivot.add(legR);
      const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
      shoeR.position.set(0, -0.45, 0.03);
      shoeR.castShadow = true;
      legRPivot.add(shoeR);

      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.54, 0.23)), shirtMat);
      torso.position.y = 0.78;
      torso.castShadow = true;
      bodyGroup.add(torso);

      const pack = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.14)),
        mat(who === 'an' ? 0xffb703 : 0x7c3aed, 0.68),
      );
      pack.position.set(0, 0.8, -0.17);
      pack.castShadow = true;
      bodyGroup.add(pack);

      const armGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.42, 0.12));
      const handGeo = trackGeo(new THREE.SphereGeometry(0.06, 10, 8));

      const armLPivot = new THREE.Group();
      armLPivot.position.set(-0.275, 1.0, 0);
      bodyGroup.add(armLPivot);
      const armL = new THREE.Mesh(armGeo, shirtMat);
      armL.position.y = -0.2;
      armL.castShadow = true;
      armLPivot.add(armL);
      const handL = new THREE.Mesh(handGeo, skinMat);
      handL.position.y = -0.43;
      armLPivot.add(handL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(0.275, 1.0, 0);
      bodyGroup.add(armRPivot);
      const armR = new THREE.Mesh(armGeo, shirtMat);
      armR.position.y = -0.2;
      armR.castShadow = true;
      armRPivot.add(armR);
      const handR = new THREE.Mesh(handGeo, skinMat);
      handR.position.y = -0.43;
      armRPivot.add(handR);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.24, 0);
      bodyGroup.add(headGroup);

      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.21, 16, 12)), skinMat);
      head.castShadow = true;
      headGroup.add(head);

      const eyeGeo = trackGeo(new THREE.SphereGeometry(0.024, 8, 6));
      const eyeMat = mat(0x111827, 0.35);
      [-0.068, 0.068].forEach((ex) => {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(ex, 0.02, 0.185);
        headGroup.add(eye);
      });
      const smile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.018, 0.02)), mat(0xb45309, 0.6));
      smile.position.set(0, -0.065, 0.19);
      headGroup.add(smile);

      if (who === 'an') {
        // Fitted yellow safety helmet with reflective center stripe
        const helmet = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.23, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
          mat(0xfacc15, 0.42),
        );
        helmet.position.y = 0.02;
        helmet.castShadow = true;
        headGroup.add(helmet);
        const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.38)), mat(0xffffff, 0.35));
        stripe.position.set(0, 0.17, 0);
        headGroup.add(stripe);
      } else {
        const hairMat = mat(0x1f2937, 0.85);
        const hair = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
          hairMat,
        );
        hair.position.y = 0.02;
        hair.castShadow = true;
        headGroup.add(hair);
        const pony = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.26, 10)), hairMat);
        pony.position.set(0, -0.04, -0.21);
        pony.rotation.x = -0.62;
        headGroup.add(pony);
      }

      return { root, bodyGroup, headGroup, legLPivot, legRPivot, armLPivot, armRPivot };
    };

    const anRig = buildCharacter('an');
    const maiRig = buildCharacter('mai');
    scene.add(anRig.root, maiRig.root);

    // Subtle pointer parallax
    let pointerOffsetX = 0;
    let pointerOffsetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerOffsetX = Math.max(-1, Math.min(1, nx)) * 0.35;
      pointerOffsetY = Math.max(-1, Math.min(1, ny)) * 0.12;
    };
    const onPointerLeave = () => {
      pointerOffsetX = 0;
      pointerOffsetY = 0;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const resize = () => {
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(120, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const camTargetPos = new THREE.Vector3(0, 2.08, 3.65);
    const camLookTarget = new THREE.Vector3(0, 0.72, 0);

    let rafId = 0;
    let lastTs = performance.now();
    const smoothstep = (x: number) => {
      const t = Math.max(0, Math.min(1, x));
      return t * t * (3 - 2 * t);
    };

    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const now = ts / 1000;

      const sc = sitClockRef.current;
      sc.elapsed += dt;
      if (sc.whiteReachT > 0) sc.whiteReachT = Math.max(0, sc.whiteReachT - dt);
      if (sc.blackReachT > 0) sc.blackReachT = Math.max(0, sc.blackReachT - dt);

      const e = sc.elapsed;
      const walkP = smoothstep(e / 0.48);
      const sitP = smoothstep((e - 0.48) / 0.56);
      const pullInP = smoothstep((e - 1.04) / 0.38);

      // Chair pull-in (0.96 -> 0.80) once seated
      const chairDist = 0.96 - 0.16 * pullInP;
      chairAn.position.x = -chairDist;
      chairMai.position.x = chairDist;

      // Positions while walking in -> aligning in front of chair -> sitting -> sliding in
      const anWalkX = -1.36 + ( -0.96 + 1.36 ) * walkP;
      const anWalkZ = 0.44 * (1 - walkP);
      const anX = e < 0.48 ? anWalkX : -0.96 + 0.16 * pullInP;
      const anZ = e < 0.48 ? anWalkZ : 0;
      const anYaw = Math.PI * 0.25 + (Math.PI / 2 - Math.PI * 0.25) * walkP;

      const maiWalkX = 1.36 + (0.96 - 1.36) * walkP;
      const maiWalkZ = -0.44 * (1 - walkP);
      const maiX = e < 0.48 ? maiWalkX : 0.96 - 0.16 * pullInP;
      const maiZ = e < 0.48 ? maiWalkZ : 0;
      const maiYaw = -Math.PI * 0.75 + (-Math.PI / 2 + Math.PI * 0.75) * walkP;

      anRig.root.position.set(anX, 0, anZ);
      anRig.root.rotation.y = anYaw;
      maiRig.root.position.set(maiX, 0, maiZ);
      maiRig.root.rotation.y = maiYaw;

      const walkSwing = e < 0.48 ? Math.sin(e * 18) * 0.48 * (1 - sitP) : 0;
      const baseSitBodyY = -0.17 * sitP;
      const baseLegX = -1.42 * sitP;
      const baseArmX = -0.78 * sitP;

      const { botThinking: thinking, inCheck: chk, gameResult: res, turn: curTurn } = liveRef.current;

      // An's pose
      anRig.bodyGroup.position.y = baseSitBodyY;
      anRig.legLPivot.position.y = 0.5 + baseSitBodyY;
      anRig.legRPivot.position.y = 0.5 + baseSitBodyY;
      anRig.legLPivot.rotation.x = baseLegX + walkSwing;
      anRig.legRPivot.rotation.x = baseLegX - walkSwing;

      let anArmL = baseArmX - walkSwing * 0.55;
      let anArmR = baseArmX + walkSwing * 0.55;
      let anHeadX = 0.08 * sitP;
      let anHeadZ = 0;
      let anBodyX = 0.06 * sitP;

      if (e >= 1.42) {
        if (res === 'checkmate_w') {
          const cheer = -2.35 + Math.sin(now * 8.5) * 0.32;
          anArmL = cheer;
          anArmR = cheer;
          anHeadX = -0.1 + Math.sin(now * 5) * 0.06;
        } else if (res === 'checkmate_b') {
          anArmL = -1.1 + Math.sin(now * 9) * 0.14;
          anArmR = -1.1 - Math.sin(now * 9) * 0.14;
          anHeadX = 0.16;
        } else if (sc.whiteReachT > 0) {
          const reach = Math.sin((sc.whiteReachT / 0.55) * Math.PI);
          anArmR = -0.78 - reach * 0.55;
          anBodyX = 0.06 + reach * 0.12;
        } else if (curTurn === 'w') {
          anHeadX = 0.16 + (chk ? 0.08 : 0);
          anBodyX = 0.11;
        }
      }

      anRig.bodyGroup.rotation.x = anBodyX;
      anRig.armLPivot.rotation.x = anArmL;
      anRig.armRPivot.rotation.x = anArmR;
      anRig.headGroup.rotation.x = anHeadX;
      anRig.headGroup.rotation.z = anHeadZ;

      // Mai's pose
      maiRig.bodyGroup.position.y = baseSitBodyY;
      maiRig.legLPivot.position.y = 0.5 + baseSitBodyY;
      maiRig.legRPivot.position.y = 0.5 + baseSitBodyY;
      maiRig.legLPivot.rotation.x = baseLegX - walkSwing;
      maiRig.legRPivot.rotation.x = baseLegX + walkSwing;

      let maiArmL = baseArmX + walkSwing * 0.55;
      let maiArmR = baseArmX - walkSwing * 0.55;
      let maiHeadX = 0.08 * sitP;
      let maiHeadZ = 0;
      let maiBodyX = 0.06 * sitP;

      if (e >= 1.42) {
        if (res === 'checkmate_b') {
          const cheer = -2.35 + Math.sin(now * 8.5) * 0.32;
          maiArmL = cheer;
          maiArmR = cheer;
          maiHeadX = -0.1 + Math.sin(now * 5) * 0.06;
        } else if (res === 'checkmate_w') {
          maiArmL = -1.1 + Math.sin(now * 9) * 0.14;
          maiArmR = -1.1 - Math.sin(now * 9) * 0.14;
          maiHeadX = 0.14;
        } else if (sc.blackReachT > 0) {
          const reach = Math.sin((sc.blackReachT / 0.55) * Math.PI);
          maiArmR = -0.78 - reach * 0.55;
          maiBodyX = 0.06 + reach * 0.12;
        } else if (thinking) {
          maiArmR = -1.72;
          maiHeadX = 0.18;
          maiHeadZ = 0.14 + Math.sin(now * 3.5) * 0.04;
          maiBodyX = 0.1;
        }
      }

      maiRig.bodyGroup.rotation.x = maiBodyX;
      maiRig.armLPivot.rotation.x = maiArmL;
      maiRig.armRPivot.rotation.x = maiArmR;
      maiRig.headGroup.rotation.x = maiHeadX;
      maiRig.headGroup.rotation.z = maiHeadZ;

      // Subtle 3D chess piece slide when moves happen
      const wReach = sc.whiteReachT > 0 ? Math.sin((sc.whiteReachT / 0.55) * Math.PI) : 0;
      const bReach = sc.blackReachT > 0 ? Math.sin((sc.blackReachT / 0.55) * Math.PI) : 0;
      const mc = liveRef.current.moveCount;
      whiteActivePiece.position.x = -0.18 + ((mc % 3) * 0.05) + wReach * 0.04;
      whiteActivePiece.position.y = 0.692 + wReach * 0.07;
      blackActivePiece.position.x = 0.18 - ((mc % 3) * 0.05) - bReach * 0.04;
      blackActivePiece.position.y = 0.692 + bReach * 0.07;

      // Smooth camera framing (slightly wider during walk-in, then settles into duel view)
      const settleZoom = smoothstep(e / 1.2);
      camTargetPos.set(
        pointerOffsetX,
        2.25 - 0.24 * settleZoom + pointerOffsetY,
        4.05 - 0.55 * settleZoom,
      );
      camera.position.lerp(camTargetPos, Math.min(1, dt * 6));
      camera.lookAt(camLookTarget);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative mb-3 h-[150px] w-full overflow-hidden rounded-2xl border-[3px] border-[#14324a] bg-[#dbeafe] shadow-[0_4px_0_rgba(20,50,74,0.2)] sm:h-[172px]">
      <div ref={mountRef} className="h-full w-full" />

      {contextLost && (
        <div className="absolute inset-0 grid place-items-center bg-[#dbeafe] text-xs font-extrabold text-[#14324a]">
          Đang khôi phục sân cờ 3D…
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-2.5 rounded-lg border-2 border-[#14324a] bg-white/95 px-2.5 py-0.5 text-[11px] font-extrabold text-[#14324a]">
        {gameResult === 'checkmate_w'
          ? '🎉 An thắng ván cờ!'
          : gameResult === 'checkmate_b'
            ? '👏 Mai chiếu hết rồi!'
            : botThinking
              ? '🤔 Mai đang suy nghĩ nước đi…'
              : '🪑 An & Mai ngồi vào bàn đấu cờ vua'}
      </div>

      <button
        type="button"
        onClick={() => setLocalReplay((n) => n + 1)}
        className="absolute top-2 right-2 cursor-pointer rounded-xl border-2 border-[#14324a] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#14324a] shadow-[0_2px_0_#14324a] hover:bg-[#fff8d6]"
      >
        🪑 Ngồi lại vào bàn
      </button>
    </div>
  );
};
