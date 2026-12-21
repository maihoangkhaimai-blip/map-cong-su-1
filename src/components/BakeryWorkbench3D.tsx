import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export type BakeryStep = 'memorize' | 'build' | 'pay' | 'done';

export interface BakeryWorkbench3DProps {
  step: BakeryStep;
  loafNum: number;
  selected: string[];
  mistakes: number;
  onToggleTopping: (name: string) => void;
}

const TRAY_META: Array<{ id: string; label: string; hint: string }> = [
  { id: 'Pate', label: 'Pate gan', hint: 'Phết pate béo ngậy vào ruột bánh' },
  { id: 'Chả lụa', label: 'Chả lụa', hint: 'Xếp những lát chả lụa thơm mềm' },
  { id: 'Dưa leo', label: 'Dưa leo', hint: 'Thêm dưa leo xanh giòn mát' },
  { id: 'Trứng ốp', label: 'Trứng ốp', hint: 'Kẹp trứng ốp la vàng ươm' },
  { id: 'Ớt cay', label: 'Ớt cay', hint: 'Rắc thêm lát ớt đỏ cay nồng' },
];

function makeWoodTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#a46b3e';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    const y = (i / 64) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 62, 26, 0.16)' : 'rgba(218, 165, 108, 0.12)';
    ctx.fillRect(0, y, 512, 5 + (i % 3) * 2);
  }
  for (let p = 0; p < 180; p++) {
    ctx.fillStyle = p % 2 === 0 ? 'rgba(92, 50, 20, 0.18)' : 'rgba(235, 190, 140, 0.14)';
    ctx.fillRect((p * 73) % 512, (p * 37) % 512, 42 + (p % 60), 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  return tex;
}

function makeGinghamTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#fff9f5';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  ctx.fillStyle = 'rgba(225, 58, 72, 0.34)';
  for (let x = 0; x < 256; x += step * 2) {
    ctx.fillRect(x, 0, step, 256);
  }
  for (let y = 0; y < 256; y += step * 2) {
    ctx.fillRect(0, y, 256, step);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function makeCrustTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#dc8c37');
  grad.addColorStop(0.5, '#c87225');
  grad.addColorStop(1, '#a95817');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle baked crust texture & flour dusting
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 236, 198, 0.16)' : 'rgba(128, 60, 12, 0.14)';
    ctx.beginPath();
    ctx.arc((i * 53) % 512, (i * 29) % 256, 1.5 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Characteristic crispy diagonal banh mi score slashes
  ctx.strokeStyle = '#f6d28b';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  for (let sx = 95; sx <= 415; sx += 105) {
    ctx.beginPath();
    ctx.moveTo(sx - 28, 52);
    ctx.quadraticCurveTo(sx, 118, sx + 30, 198);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 62, 16, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 24, 58);
    ctx.quadraticCurveTo(sx + 4, 122, sx + 33, 198);
    ctx.stroke();

    ctx.strokeStyle = '#f6d28b';
    ctx.lineWidth = 14;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBanknoteTexture(label: string, bg: string, border: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.arc(118, 128, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 316, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBakerySignTexture(line1: string, line2: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#fff8eb';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.fillStyle = '#be123c';
  ctx.font = '800 44px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 256, 102);
  ctx.fillStyle = '#14324a';
  ctx.font = '900 56px Nunito, sans-serif';
  ctx.fillText(line2, 256, 182);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const BakeryWorkbench3D: React.FC<BakeryWorkbench3DProps> = ({
  step,
  loafNum,
  selected,
  mistakes,
  onToggleTopping,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredTrayId, setHoveredTrayId] = useState<string | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const stepRef = useRef(step);
  stepRef.current = step;
  const loafNumRef = useRef(loafNum);
  loafNumRef.current = loafNum;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const onToggleRef = useRef(onToggleTopping);
  onToggleRef.current = onToggleTopping;

  const sceneRefs = useRef<{
    triggerLoafSwap?: () => void;
    triggerErrorShake?: () => void;
  }>({});

  const prevLoafRef = useRef(loafNum);
  const prevStepRef = useRef(step);
  const prevMistakesRef = useRef(mistakes);

  useEffect(() => {
    if (
      (loafNum > prevLoafRef.current || (prevStepRef.current === 'build' && step === 'pay')) &&
      sceneRefs.current.triggerLoafSwap
    ) {
      sceneRefs.current.triggerLoafSwap();
    }
    prevLoafRef.current = loafNum;
    prevStepRef.current = step;
  }, [loafNum, step]);

  useEffect(() => {
    if (mistakes > prevMistakesRef.current && sceneRefs.current.triggerErrorShake) {
      sceneRefs.current.triggerErrorShake();
    }
    prevMistakesRef.current = mistakes;
  }, [mistakes]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      texs.push(t);
      return t;
    };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfef3e2);
    scene.fog = new THREE.Fog(0xfef3e2, 4.6, 10.5);

    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 20);
    const orbitTarget = new THREE.Vector3(0, 0.12, 0.04);

    // Three-point bakery studio lighting
    const hemi = new THREE.HemisphereLight(0xfffcf2, 0x9a5b25, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff3d6, 1.55);
    keyLight.position.set(2.2, 4.0, 2.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 1.6;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xffcb6b, 2.1, 8);
    rimLight.position.set(-1.9, 1.8, -1.5);
    scene.add(rimLight);

    // === 1. Bakery Countertop & Backdrop ===
    const woodTex = trackTex(makeWoodTexture());
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.68, metalness: 0.05 }));
    const darkWalnutMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c371c, roughness: 0.72 }));

    const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.12, 1.95)), woodMat);
    tableTop.position.set(0, -0.06, 0.02);
    tableTop.receiveShadow = true;
    scene.add(tableTop);

    const tableTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.46, 0.08, 2.0)), darkWalnutMat);
    tableTrim.position.set(0, -0.14, 0.02);
    scene.add(tableTrim);

    // Cozy tiled backsplash behind the counter
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfde8cc, roughness: 0.9 }));
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 1.8, 0.08)), wallMat);
    wall.position.set(0, 0.75, -0.96);
    wall.receiveShadow = true;
    scene.add(wall);

    // Gingham bakery cloth under finished loaves on left
    const ginghamTex = trackTex(makeGinghamTexture());
    const clothMat = trackMat(new THREE.MeshStandardMaterial({ map: ginghamTex, roughness: 0.88 }));
    const cloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.008, 0.72)), clothMat);
    cloth.position.set(-1.02, 0.005, 0.2);
    cloth.receiveShadow = true;
    scene.add(cloth);

    // Center Bamboo Cutting Board
    const boardMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.58 }));
    const boardGrooveMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc49558, roughness: 0.7 }));
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.032, 0.58)), boardMat);
    board.position.set(0, 0.016, 0.24);
    board.receiveShadow = true;
    board.castShadow = true;
    scene.add(board);

    const groove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.004, 0.48)), boardGrooveMat);
    groove.position.set(0, 0.033, 0.24);
    groove.receiveShadow = true;
    scene.add(groove);

    // === 2. Wicker Basket & Finished Loaves (left side) ===
    const basketGroup = new THREE.Group();
    basketGroup.position.set(-1.02, 0.01, 0.2);
    scene.add(basketGroup);

    const wickerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb97a3d, roughness: 0.85 }));
    const basketBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.23, 0.08, 18)), wickerMat);
    basketBase.scale.set(1.0, 1, 1.25);
    basketBase.position.y = 0.04;
    basketBase.castShadow = true;
    basketBase.receiveShadow = true;
    basketGroup.add(basketBase);

    const basketRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.27, 0.022, 8, 22)), darkWalnutMat);
    basketRim.rotation.x = Math.PI / 2;
    basketRim.scale.set(1.0, 1.25, 1);
    basketRim.position.y = 0.082;
    basketGroup.add(basketRim);

    const paperMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf3dec0, roughness: 0.88 }));
    const ribbonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 }));
    const crustTex = trackTex(makeCrustTexture());
    const crustMat = trackMat(new THREE.MeshStandardMaterial({ map: crustTex, roughness: 0.62 }));
    const crumbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfdf0d1, roughness: 0.92 }));

    const buildWrappedLoaf = (): THREE.Group => {
      const wg = new THREE.Group();
      const loafGeo = trackGeo(new THREE.CapsuleGeometry(0.088, 0.34, 8, 16));
      const loaf = new THREE.Mesh(loafGeo, crustMat);
      loaf.rotation.z = Math.PI / 2;
      loaf.scale.set(0.84, 1, 1.06);
      loaf.castShadow = true;
      wg.add(loaf);

      const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.21, 16)), paperMat);
      sleeve.rotation.z = Math.PI / 2;
      sleeve.scale.set(0.86, 1, 1.08);
      wg.add(sleeve);

      const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.036, 16)), ribbonMat);
      band.rotation.z = Math.PI / 2;
      band.scale.set(0.86, 1, 1.08);
      wg.add(band);
      return wg;
    };

    const packedLoaf1 = buildWrappedLoaf();
    packedLoaf1.position.set(-0.04, 0.11, -0.05);
    packedLoaf1.rotation.set(0.08, 1.38, 0.05);
    packedLoaf1.scale.setScalar(0.82);
    packedLoaf1.visible = false;
    basketGroup.add(packedLoaf1);

    const packedLoaf2 = buildWrappedLoaf();
    packedLoaf2.position.set(0.06, 0.14, 0.05);
    packedLoaf2.rotation.set(-0.08, 1.56, -0.06);
    packedLoaf2.scale.setScalar(0.82);
    packedLoaf2.visible = false;
    basketGroup.add(packedLoaf2);

    // === 3. Active 3D Bánh Mì Loaf on the Cutting Board ===
    const activeLoafRoot = new THREE.Group();
    activeLoafRoot.position.set(0, 0.035, 0.24);
    scene.add(activeLoafRoot);

    // Sculpted split Vietnamese baguette using crisp hemisphere shells so top & bottom halves align cleanly
    const halfShellGeo = trackGeo(new THREE.SphereGeometry(0.118, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2));

    // Bottom baguette shell (flat cut plane at y = 0.092, bottom crust rests at y = 0 on board)
    const bottomHalfGroup = new THREE.Group();
    activeLoafRoot.add(bottomHalfGroup);

    const bottomShell = new THREE.Mesh(halfShellGeo, crustMat);
    bottomShell.rotation.x = Math.PI;
    bottomShell.scale.set(2.42, 0.78, 1.0);
    bottomShell.position.y = 0.092;
    bottomShell.castShadow = true;
    bottomShell.receiveShadow = true;
    bottomHalfGroup.add(bottomShell);

    const bottomCrumbGeo = trackGeo(new THREE.CircleGeometry(0.116, 24));
    const bottomCrumb = new THREE.Mesh(bottomCrumbGeo, crumbMat);
    bottomCrumb.rotation.x = -Math.PI / 2;
    bottomCrumb.scale.set(2.4, 0.98, 1);
    bottomCrumb.position.y = 0.0925;
    bottomCrumb.receiveShadow = true;
    bottomHalfGroup.add(bottomCrumb);

    // Top baguette shell (hinged along back rim z = -0.112 so lifting -X tilts top bun open toward viewer)
    const topHalfPivot = new THREE.Group();
    topHalfPivot.position.set(0, 0.093, -0.112);
    activeLoafRoot.add(topHalfPivot);

    const topShell = new THREE.Mesh(halfShellGeo, crustMat);
    topShell.scale.set(2.42, 0.82, 1.0);
    topShell.position.set(0, 0, 0.112);
    topShell.castShadow = true;
    topHalfPivot.add(topShell);

    const topCrumb = new THREE.Mesh(bottomCrumbGeo, crumbMat);
    topCrumb.rotation.x = Math.PI / 2;
    topCrumb.scale.set(2.4, 0.98, 1);
    topCrumb.position.set(0, 0.0005, 0.112);
    topHalfPivot.add(topCrumb);

    // Paper wrapper around active loaf (fades/scales in during packing transition)
    const activeWrap = new THREE.Group();
    const activeWrapMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.27, 18)), paperMat);
    activeWrapMesh.rotation.z = Math.PI / 2;
    activeWrapMesh.scale.set(0.84, 1, 1.1);
    activeWrapMesh.position.y = 0.096;
    activeWrap.add(activeWrapMesh);
    const activeRibbonMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.121, 0.121, 0.042, 18)), ribbonMat);
    activeRibbonMesh.rotation.z = Math.PI / 2;
    activeRibbonMesh.scale.set(0.84, 1, 1.1);
    activeRibbonMesh.position.y = 0.096;
    activeWrap.add(activeRibbonMesh);
    activeWrap.visible = false;
    activeLoafRoot.add(activeWrap);

    // === 4. Ingredient Layers Inside the Open Bánh Mì ===
    const fillingsRoot = new THREE.Group();
    fillingsRoot.position.y = 0.096;
    bottomHalfGroup.add(fillingsRoot);

    const pateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa65242, roughness: 0.42 }));
    const chaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4c2be, roughness: 0.58 }));
    const chaEdgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6a19c, roughness: 0.65 }));
    const cukeSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f8530, roughness: 0.45 }));
    const cukeFleshMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbff08e, roughness: 0.38 }));
    const eggWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    const eggYolkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 }));
    const chiliRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }));
    const chiliGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }));

    const toppingGroups: Record<string, THREE.Group> = {};
    const toppingAnim: Record<string, number> = {
      Pate: 0,
      'Chả lụa': 0,
      'Dưa leo': 0,
      'Trứng ốp': 0,
      'Ớt cay': 0,
    };

    // Pate layer inside bread
    {
      const g = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const dab = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 12, 8)), pateMat);
        dab.scale.set(1.45, 0.22, 1.18);
        dab.position.set(i * 0.072, 0.008, (i % 2) * 0.008);
        dab.castShadow = true;
        g.add(dab);
      }
      g.visible = false;
      fillingsRoot.add(g);
      toppingGroups['Pate'] = g;
    }

    // Chả lụa slices inside bread
    {
      const g = new THREE.Group();
      [-0.12, 0, 0.12].forEach((cx, idx) => {
        const slice = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.015, 16)), chaMat);
        slice.scale.set(1.0, 1, 0.92);
        slice.position.set(cx, 0.022 + idx * 0.003, idx === 1 ? 0.018 : 0.008);
        slice.rotation.set(0.18, idx * 0.25, (idx - 1) * 0.14);
        slice.castShadow = true;
        g.add(slice);
      });
      g.visible = false;
      fillingsRoot.add(g);
      toppingGroups['Chả lụa'] = g;
    }

    // Dưa leo strips inside bread
    {
      const g = new THREE.Group();
      [-0.11, 0, 0.11].forEach((dx, idx) => {
        const strip = new THREE.Group();
        const outer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.011, 0.105)), cukeSkinMat);
        const inner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.064, 0.013, 0.095)), cukeFleshMat);
        outer.castShadow = true;
        strip.add(outer, inner);
        strip.position.set(dx, 0.036, 0.032 + (idx % 2) * 0.01);
        strip.rotation.set(0.24, (idx - 1) * 0.22, (idx - 1) * 0.08);
        g.add(strip);
      });
      g.visible = false;
      fillingsRoot.add(g);
      toppingGroups['Dưa leo'] = g;
    }

    // Trứng ốp inside bread
    {
      const g = new THREE.Group();
      const white = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.086, 0.012, 16)), eggWhiteMat);
      white.scale.set(1.55, 1, 0.92);
      white.position.set(0, 0.028, 0.016);
      white.castShadow = true;
      const yolk = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 14, 10)), eggYolkMat);
      yolk.scale.set(1, 0.55, 1);
      yolk.position.set(0.02, 0.036, 0.02);
      yolk.castShadow = true;
      g.add(white, yolk);
      g.visible = false;
      fillingsRoot.add(g);
      toppingGroups['Trứng ốp'] = g;
    }

    // Ớt cay rings inside bread
    {
      const g = new THREE.Group();
      [-0.13, -0.04, 0.05, 0.14].forEach((ox, idx) => {
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.016, 0.0055, 8, 12)), chiliRedMat);
        ring.rotation.x = Math.PI / 2 + 0.18;
        ring.position.set(ox, 0.046, 0.028 + ((idx % 2) - 0.5) * 0.026);
        ring.castShadow = true;
        g.add(ring);
      });
      g.visible = false;
      fillingsRoot.add(g);
      toppingGroups['Ớt cay'] = g;
    }

    // === 5. Five Interactive 3D Ingredient Trays on the Counter ===
    const trayGroups: Array<{
      id: string;
      group: THREE.Group;
      hitMeshes: THREE.Object3D[];
      baseY: number;
      hoverLerp: number;
    }> = [];

    const dishMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
    const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.72 }));
    const terracottaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc26d48, roughness: 0.65 }));
    const skilletMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 }));
    const trayHighlightMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.0, side: THREE.DoubleSide }),
    );

    const registerTray = (id: string, px: number, pz: number, buildContent: (g: THREE.Group) => void) => {
      const g = new THREE.Group();
      g.position.set(px, 0, pz);
      g.userData.trayId = id;

      const glowRing = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(0.2, 0.24, 24)),
        trayHighlightMat.clone(),
      );
      mats.push(glowRing.material as THREE.Material);
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.006;
      glowRing.userData.isRing = true;
      g.add(glowRing);

      buildContent(g);

      const hitMeshes: THREE.Object3D[] = [];
      g.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && !obj.userData.isRing) {
          obj.userData.trayId = id;
          hitMeshes.push(obj);
        }
      });

      scene.add(g);
      trayGroups.push({ id, group: g, hitMeshes, baseY: 0, hoverLerp: 0 });
    };

    // Tray 1: Pate
    registerTray('Pate', -0.82, -0.36, (g) => {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.14, 0.11, 20)), terracottaMat);
      pot.position.y = 0.055;
      pot.castShadow = true;
      pot.receiveShadow = true;
      const pateFill = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.14, 0.095, 18)), pateMat);
      pateFill.position.y = 0.062;
      const knifeBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.008, 0.028)), metalMat);
      knifeBlade.position.set(0.06, 0.118, 0.04);
      knifeBlade.rotation.y = 0.55;
      const knifeHandle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.016, 0.024)), darkWalnutMat);
      knifeHandle.position.set(0.17, 0.118, -0.025);
      knifeHandle.rotation.y = 0.55;
      g.add(pot, pateFill, knifeBlade, knifeHandle);
    });

    // Tray 2: Chả lụa
    registerTray('Chả lụa', -0.28, -0.44, (g) => {
      const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.15, 0.032, 22)), dishMat);
      plate.position.y = 0.016;
      plate.castShadow = true;
      plate.receiveShadow = true;
      const leaf = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.006, 16)), chiliGreenMat);
      leaf.position.y = 0.034;
      g.add(plate, leaf);
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.018, 16)), i % 2 === 0 ? chaMat : chaEdgeMat);
        s.position.set((i - 1.5) * 0.028, 0.048 + i * 0.014, (i % 2 === 0 ? -1 : 1) * 0.018);
        s.rotation.z = (i - 1.5) * 0.08;
        s.castShadow = true;
        g.add(s);
      }
    });

    // Tray 3: Dưa leo
    registerTray('Dưa leo', 0.28, -0.44, (g) => {
      const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.15, 0.032, 22)), dishMat);
      plate.position.y = 0.016;
      plate.castShadow = true;
      plate.receiveShadow = true;
      g.add(plate);
      for (let i = 0; i < 5; i++) {
        const rind = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.014, 0.15)), cukeSkinMat);
        const flesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.016, 0.14)), cukeFleshMat);
        const holder = new THREE.Group();
        holder.add(rind, flesh);
        holder.position.set((i - 2) * 0.035, 0.044 + (i % 2) * 0.015, ((i % 3) - 1) * 0.015);
        holder.rotation.set(0.14 * ((i % 2) - 0.5), (i - 2) * 0.22, (i - 2) * 0.08);
        rind.castShadow = true;
        g.add(holder);
      }
    });

    // Tray 4: Trứng ốp
    registerTray('Trứng ốp', 0.82, -0.36, (g) => {
      const pan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.145, 0.045, 22)), skilletMat);
      pan.position.y = 0.022;
      pan.castShadow = true;
      pan.receiveShadow = true;
      const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.022, 0.032)), darkWalnutMat);
      handle.position.set(0.21, 0.042, 0.06);
      handle.rotation.y = -0.35;
      const white = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.12, 0.012, 18)), eggWhiteMat);
      white.scale.set(1.12, 1, 0.9);
      white.position.y = 0.046;
      const yolk = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 16, 12)), eggYolkMat);
      yolk.scale.set(1, 0.58, 1);
      yolk.position.set(0.015, 0.056, 0);
      g.add(pan, handle, white, yolk);
    });

    // Tray 5: Ớt cay
    registerTray('Ớt cay', 0.94, 0.18, (g) => {
      const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.115, 0.032, 20)), dishMat);
      saucer.position.y = 0.016;
      saucer.castShadow = true;
      saucer.receiveShadow = true;
      g.add(saucer);
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.02, 0.007, 8, 12)), chiliRedMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set((i - 1.5) * 0.036, 0.038, (i % 2 === 0 ? -1 : 1) * 0.025);
        g.add(ring);
      }
      const wholeChili = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.11, 10)), chiliRedMat);
      wholeChili.rotation.z = Math.PI / 2 + 0.15;
      wholeChili.position.set(-0.01, 0.048, -0.02);
      g.add(wholeChili);
    });

    // === 6. Payment Scene Props (50.000đ bill & Price Stand for step === 'pay' | 'done') ===
    const payGroup = new THREE.Group();
    payGroup.visible = false;
    scene.add(payGroup);

    const billTex = trackTex(makeBanknoteTexture('50.000đ', '#be185d', '#fbcfe8'));
    const billMat = trackMat(new THREE.MeshStandardMaterial({ map: billTex, roughness: 0.45 }));
    const billMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.006, 0.22)), billMat);
    billMesh.position.set(0.06, 0.042, 0.26);
    billMesh.rotation.y = -0.18;
    billMesh.castShadow = true;
    payGroup.add(billMesh);

    const priceTex = trackTex(makeBakerySignTexture('2 Ổ BÁNH MÌ', '36.000đ'));
    const priceStandMat = trackMat(new THREE.MeshStandardMaterial({ map: priceTex, roughness: 0.5 }));
    const standBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.03, 0.14)), darkWalnutMat);
    standBase.position.set(-0.18, 0.048, 0.08);
    const standCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.015)), priceStandMat);
    standCard.position.set(-0.18, 0.14, 0.08);
    standCard.rotation.x = -0.2;
    standCard.rotation.y = 0.24;
    standCard.castShadow = true;
    payGroup.add(standBase, standCard);

    // === 7. Animation & Interaction State ===
    let orbitYaw = 0;
    let orbitPitch = 0.62;
    let targetYaw = 0;
    let targetPitch = 0.62;

    let dragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointerPos = { x: 0, y: 0 };
    let totalDragDist = 0;

    let swapAnimT = 0; // > 0 when animating loaf wrap & new loaf drop
    let shakeAnimT = 0;
    let currentHovered: string | null = null;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hits: THREE.Intersection[] = [];
    const allHitTargets: THREE.Object3D[] = [];
    trayGroups.forEach((t) => allHitTargets.push(...t.hitMeshes));

    sceneRefs.current.triggerLoafSwap = () => {
      swapAnimT = 1.0;
    };
    sceneRefs.current.triggerErrorShake = () => {
      shakeAnimT = 0.45;
    };

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastTrays = (): string | null => {
      if (stepRef.current !== 'build') return null;
      raycaster.setFromCamera(pointerNdc, camera);
      hits.length = 0;
      raycaster.intersectObjects(allHitTargets, false, hits);
      if (hits.length > 0) {
        return (hits[0].object.userData.trayId as string) || null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      totalDragDist = 0;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointerPos = { x: e.clientX, y: e.clientY };
      updateNdc(e.clientX, e.clientY);
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      if (dragging) {
        const dx = e.clientX - prevPointerPos.x;
        const dy = e.clientY - prevPointerPos.y;
        totalDragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        prevPointerPos = { x: e.clientX, y: e.clientY };
        targetYaw = THREE.MathUtils.clamp(targetYaw - dx * 0.0065, -0.62, 0.62);
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0045, 0.38, 0.92);
      }
      const hov = raycastTrays();
      if (hov !== currentHovered) {
        currentHovered = hov;
        setHoveredTrayId(hov);
        renderer.domElement.style.cursor = hov ? 'pointer' : dragging ? 'grabbing' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      if (totalDragDist < 8) {
        updateNdc(e.clientX, e.clientY);
        const clickedTray = raycastTrays();
        if (clickedTray && stepRef.current === 'build') {
          onToggleRef.current(clickedTray);
        }
      }
      renderer.domElement.style.cursor = currentHovered ? 'pointer' : 'grab';
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    // ResizeObserver for crisp responsive viewport
    const syncSize = () => {
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(180, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    let lastNow = performance.now();

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastNow) / 1000));
      lastNow = nowMs;
      const t = nowMs * 0.001;

      const curStep = stepRef.current;
      const curLoaf = loafNumRef.current;
      const curSelected = selectedRef.current;

      // Gentle auto-glide during memorize/pay/done
      if (!dragging && (curStep === 'memorize' || curStep === 'done')) {
        targetYaw = Math.sin(t * 0.55) * 0.22;
      }

      const dampK = 1 - Math.exp(-9 * dt);
      orbitYaw += (targetYaw - orbitYaw) * dampK;
      orbitPitch += (targetPitch - orbitPitch) * dampK;

      const dist = curStep === 'build' ? 1.72 : 1.84;
      const camY = orbitTarget.y + Math.sin(orbitPitch) * dist;
      const camHoriz = Math.cos(orbitPitch) * dist;
      camera.position.set(
        orbitTarget.x + Math.sin(orbitYaw) * camHoriz,
        camY,
        orbitTarget.z + Math.cos(orbitYaw) * camHoriz,
      );
      camera.lookAt(orbitTarget);

      // Update basket loaves & payment state visibility
      packedLoaf1.visible = curStep === 'pay' || curStep === 'done' || (curStep === 'build' && curLoaf >= 2);
      packedLoaf2.visible = curStep === 'pay' || curStep === 'done';
      payGroup.visible = curStep === 'pay' || curStep === 'done';
      activeLoafRoot.visible = curStep === 'memorize' || curStep === 'build';

      // Hinged baguette top half: open in build, gently breathing in memorize
      if (swapAnimT > 0) {
        swapAnimT = Math.max(0, swapAnimT - dt * 1.9);
        const phase = 1 - swapAnimT; // 0 -> 1
        if (phase < 0.45) {
          const p = phase / 0.45;
          topHalfPivot.rotation.x = THREE.MathUtils.lerp(-0.82, 0, p);
          activeWrap.visible = p > 0.45;
          activeLoafRoot.position.set(
            THREE.MathUtils.lerp(0, -0.88, Math.max(0, p - 0.3) / 0.7),
            0.035 + Math.sin(p * Math.PI) * 0.22,
            0.24,
          );
        } else {
          const p = (phase - 0.45) / 0.55;
          activeWrap.visible = false;
          topHalfPivot.rotation.x = THREE.MathUtils.lerp(0, -0.82, p);
          activeLoafRoot.position.set(0, 0.035 + (1 - p) * 0.28, 0.24);
        }
      } else {
        activeWrap.visible = false;
        const targetOpen = curStep === 'build' ? -0.82 : curStep === 'memorize' ? -0.35 : 0;
        topHalfPivot.rotation.x += (targetOpen - topHalfPivot.rotation.x) * (1 - Math.exp(-10 * dt));

        let shakeX = 0;
        if (shakeAnimT > 0) {
          shakeAnimT = Math.max(0, shakeAnimT - dt);
          shakeX = Math.sin(shakeAnimT * 42) * 0.035 * (shakeAnimT / 0.45);
        }
        activeLoafRoot.position.set(shakeX, 0.035, 0.24);
      }

      // Animate placed 3D fillings inside the open loaf
      for (const name of Object.keys(toppingGroups)) {
        const g = toppingGroups[name];
        const active = curStep === 'build' && curSelected.includes(name);
        const targetVal = active ? 1 : 0;
        toppingAnim[name] += (targetVal - toppingAnim[name]) * (1 - Math.exp(-14 * dt));
        const prog = toppingAnim[name];
        g.visible = prog > 0.03;
        if (g.visible) {
          const popScale = 0.35 + 0.65 * prog;
          g.scale.setScalar(popScale);
          g.position.y = (1 - prog) * 0.14;
        }
      }

      // Animate tray hover & active glow
      for (let i = 0; i < trayGroups.length; i++) {
        const tr = trayGroups[i];
        const isHover = curStep === 'build' && currentHovered === tr.id;
        const isPicked = curStep === 'build' && curSelected.includes(tr.id);
        const targetHov = isHover ? 1 : 0;
        tr.hoverLerp += (targetHov - tr.hoverLerp) * (1 - Math.exp(-14 * dt));
        tr.group.position.y = tr.baseY + tr.hoverLerp * 0.025 + (isPicked ? 0.01 : 0);
        const s = 1 + tr.hoverLerp * 0.08 + (isPicked ? 0.03 : 0);
        tr.group.scale.setScalar(s);
        const ring = tr.group.children[0] as THREE.Mesh;
        const rMat = ring.material as THREE.MeshBasicMaterial;
        rMat.opacity = isPicked ? 0.65 : isHover ? 0.45 : 0;
        rMat.color.setHex(isPicked ? 0x10b981 : 0xf59e0b);
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((tx) => tx.dispose());
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  const hoveredMeta = hoveredTrayId ? TRAY_META.find((t) => t.id === hoveredTrayId) : null;

  return (
    <div className="relative h-[265px] w-full overflow-hidden rounded-2xl border-[3px] border-[#14324a] bg-[#fef3e2] shadow-inner sm:h-[310px]">
      {webglUnavailable ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-[#14324a]">
          <span className="text-4xl">🥖</span>
          <p className="font-display text-base font-bold">Bàn làm bánh mì Cô Ba</p>
          <p className="text-xs font-semibold text-[#64748b]">
            Hãy chọn nguyên liệu bằng các nút bên dưới để hoàn thành ổ bánh mì!
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}

      {/* Subtle corner controls hint */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-lg bg-[#14324a]/75 px-2.5 py-1 text-[11px] font-bold text-white">
        {step === 'build'
          ? '🖱️ Chạm khay đồ ăn trên bàn 3D hoặc kéo xoay góc nhìn'
          : step === 'pay' || step === 'done'
            ? '🧺 Đã gói 2 ổ bánh mì · Giá 36.000đ'
            : '🥖 Quầy bánh mì 3D của Cô Ba'}
      </div>

      {/* Live 3D Tray Hover Tooltip */}
      {step === 'build' && hoveredMeta && (
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-xl border-2 border-[#14324a] bg-[#fff8d6] px-3 py-1.5 text-xs font-extrabold text-[#14324a] shadow-sm">
          {selected.includes(hoveredMeta.id) ? '✓ Bỏ ' : '+ Thêm '}
          {hoveredMeta.label} · {hoveredMeta.hint}
        </div>
      )}
    </div>
  );
};
