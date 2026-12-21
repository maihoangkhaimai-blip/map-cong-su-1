import * as THREE from 'three';
import { TrafficLightPhase } from './trafficSignal';

export type TrafficSignShape =
  | 'octagon'
  | 'circle'
  | 'square'
  | 'triangle_up'
  | 'triangle_down';

export interface TrafficSignPostOptions {
  signId: string;
  label: string;
  bg: string;
  shape: TrafficSignShape;
  maxAniso: number;
  poleHeight?: number;
  signRadius?: number;
  squareWidth?: number;
  squareHeight?: number;
  rotY?: number;
}

export interface TrafficLightAssembly {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

/**
 * Generates planar [0..1, 0..1] UVs over a ShapeGeometry's XY bounding box
 * so a 512x512 CanvasTexture maps identically onto any silhouette without distortion.
 */
function applyNormalizedPlanarUVs(geo: THREE.BufferGeometry): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return;
  const w = Math.max(0.0001, bb.max.x - bb.min.x);
  const h = Math.max(0.0001, bb.max.y - bb.min.y);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x - bb.min.x) / w;
    uvs[i * 2 + 1] = (y - bb.min.y) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw * 0.4, hh * 0.4);
  const s = new THREE.Shape();
  s.moveTo(-hw + rr, -hh);
  s.lineTo(hw - rr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  s.lineTo(hw, hh - rr);
  s.quadraticCurveTo(hw, hh, hw - rr, hh);
  s.lineTo(-hw + rr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  s.lineTo(-hw, -hh + rr);
  s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  return s;
}

function makeOctagonShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    // Rotate by pi/8 in XY plane so top & bottom edges are strictly horizontal (0 deg tilt)
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  s.closePath();
  return s;
}

function makeCircleShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
}

function makeRoundedTriangleShape(radius: number, pointDown: boolean): THREE.Shape {
  // Equilateral triangle centered cleanly at (0, 0) in visual bounding terms
  const dir = pointDown ? -1 : 1;
  const halfBase = radius * 0.96;
  const h = radius * 1.66;
  const yTip = dir * (h * 0.56);
  const yBase = -dir * (h * 0.44);

  const pts = pointDown
    ? [
        new THREE.Vector2(-halfBase, yBase),
        new THREE.Vector2(halfBase, yBase),
        new THREE.Vector2(0, yTip),
      ]
    : [
        new THREE.Vector2(0, yTip),
        new THREE.Vector2(halfBase, yBase),
        new THREE.Vector2(-halfBase, yBase),
      ];

  const s = new THREE.Shape();
  const cornerBlend = 0.12;
  for (let i = 0; i < 3; i++) {
    const prev = pts[(i + 2) % 3];
    const curr = pts[i];
    const next = pts[(i + 1) % 3];
    const enter = new THREE.Vector2().lerpVectors(curr, prev, cornerBlend);
    const leave = new THREE.Vector2().lerpVectors(curr, next, cornerBlend);
    if (i === 0) s.moveTo(enter.x, enter.y);
    else s.lineTo(enter.x, enter.y);
    s.quadraticCurveTo(curr.x, curr.y, leave.x, leave.y);
  }
  s.closePath();
  return s;
}

function drawSignIconAndLabel(
  ctx: CanvasRenderingContext2D,
  signId: string,
  label: string,
  bg: string,
  shape: TrafficSignShape,
): void {
  const S = 512;
  ctx.clearRect(0, 0, S, S);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (shape === 'octagon') {
    // Classic STOP octagon with crisp white outer margin and bold lettering
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, S, S);
    const drawOct = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const x = S / 2 + Math.cos(a) * r;
        const y = S / 2 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    drawOct(274);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    drawOct(248);
    ctx.fillStyle = '#dc2626';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 132px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText('STOP', S / 2, S / 2 + 4);
    return;
  }

  if (shape === 'triangle_up' || shape === 'triangle_down') {
    const down = shape === 'triangle_down';
    ctx.fillStyle = bg || '#fde047';
    ctx.fillRect(0, 0, S, S);

    const triPath = (pad: number) => {
      const topY = down ? S - pad : pad + 18;
      const baseY = down ? pad + 18 : S - pad;
      const leftX = pad;
      const rightX = S - pad;
      ctx.beginPath();
      ctx.moveTo(S / 2, topY);
      ctx.lineTo(rightX, baseY);
      ctx.lineTo(leftX, baseY);
      ctx.closePath();
    };

    triPath(22);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 42;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();

    const cy = down ? 185 : 292;
    ctx.fillStyle = '#14324a';
    ctx.strokeStyle = '#14324a';

    if (signId === 'sign_intersection') {
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(S / 2, cy - 68);
      ctx.lineTo(S / 2, cy + 68);
      ctx.moveTo(S / 2 - 68, cy);
      ctx.lineTo(S / 2 + 68, cy);
      ctx.stroke();
    } else if (signId === 'sign_school_zone') {
      // Two stylized children walking/running figures
      ctx.beginPath();
      ctx.arc(S / 2 - 34, cy - 52, 20, 0, Math.PI * 2);
      ctx.arc(S / 2 + 34, cy - 40, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(S / 2 - 34, cy - 26);
      ctx.lineTo(S / 2 - 30, cy + 28);
      ctx.lineTo(S / 2 - 58, cy + 66);
      ctx.moveTo(S / 2 - 30, cy + 28);
      ctx.lineTo(S / 2 - 6, cy + 66);
      ctx.moveTo(S / 2 + 34, cy - 18);
      ctx.lineTo(S / 2 + 32, cy + 28);
      ctx.lineTo(S / 2 + 8, cy + 64);
      ctx.moveTo(S / 2 + 32, cy + 28);
      ctx.lineTo(S / 2 + 58, cy + 64);
      ctx.stroke();
    } else if (signId === 'sign_slippery') {
      // Car with S-shaped skid marks
      ctx.fillRect(S / 2 - 54, cy - 48, 108, 42);
      ctx.fillRect(S / 2 - 34, cy - 72, 68, 28);
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      [-28, 28].forEach((ox) => {
        ctx.beginPath();
        ctx.moveTo(S / 2 + ox, cy + 4);
        ctx.bezierCurveTo(S / 2 + ox - 28, cy + 26, S / 2 + ox + 28, cy + 44, S / 2 + ox - 8, cy + 68);
        ctx.stroke();
      });
    } else if (signId === 'sign_yield') {
      ctx.font = '900 44px Fredoka, Nunito, system-ui, sans-serif';
      ctx.fillText('NHƯỜNG', S / 2, cy - 16);
      ctx.fillText('ĐƯỜNG', S / 2, cy + 32);
      return;
    }

    ctx.fillStyle = '#14324a';
    ctx.font = '900 42px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText(label, S / 2, down ? 112 : 410, 320);
    return;
  }

  if (shape === 'circle') {
    const isBlue = bg === '#0284c7' || bg === '#1463a8' || signId === 'sign_roundabout';
    if (isBlue) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, S, S);
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 238, 0, Math.PI * 2);
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      if (signId === 'sign_roundabout') {
        ctx.strokeStyle = '#ffffff';
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 24;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const a0 = (k * Math.PI * 2) / 3 - 0.5;
          const a1 = a0 + 1.45;
          ctx.beginPath();
          ctx.arc(S / 2, S / 2 - 22, 92, a0, a1);
          ctx.stroke();
          const tipX = S / 2 + Math.cos(a1) * 92;
          const tipY = S / 2 - 22 + Math.sin(a1) * 92;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Keep-right / directional arrow sign
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 34;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(S / 2 - 76, S / 2 - 76);
        ctx.lineTo(S / 2 + 76, S / 2 + 76);
        ctx.lineTo(S / 2 + 76, S / 2 + 12);
        ctx.moveTo(S / 2 + 76, S / 2 + 76);
        ctx.lineTo(S / 2 + 12, S / 2 + 76);
        ctx.stroke();
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 46px Fredoka, Nunito, system-ui, sans-serif';
      ctx.fillText(label, S / 2, 412, 330);
      return;
    }

    if (signId === 'sign_no_entry') {
      // Red disc with crisp white horizontal bar
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, S, S);
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, 236, 0, Math.PI * 2);
      ctx.lineWidth = 20;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(104, S / 2 - 58, 304, 68);
      ctx.font = '900 46px Fredoka, Nunito, system-ui, sans-serif';
      ctx.fillText(label, S / 2, 382, 340);
      return;
    }

    // White face, thick red ring + red slash (prohibition sign)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, S, S);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 224, 0, Math.PI * 2);
    ctx.lineWidth = 48;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();

    // Symbol in center
    ctx.strokeStyle = '#14324a';
    ctx.fillStyle = '#14324a';
    if (signId === 'sign_no_bike') {
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(182, 272, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(330, 272, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(182, 272);
      ctx.lineTo(246, 206);
      ctx.lineTo(306, 206);
      ctx.lineTo(330, 272);
      ctx.moveTo(246, 206);
      ctx.lineTo(256, 272);
      ctx.lineTo(182, 272);
      ctx.stroke();
    } else if (signId === 'sign_no_pedestrian') {
      ctx.beginPath();
      ctx.arc(S / 2, 162, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(S / 2, 194);
      ctx.lineTo(S / 2, 268);
      ctx.lineTo(S / 2 - 42, 336);
      ctx.moveTo(S / 2, 268);
      ctx.lineTo(S / 2 + 44, 336);
      ctx.moveTo(S / 2 - 44, 232);
      ctx.lineTo(S / 2 + 42, 214);
      ctx.stroke();
    }

    // Diagonal prohibition slash
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(106, 106);
    ctx.lineTo(406, 406);
    ctx.stroke();

    // Label pill at bottom inside circle for unmistakable legibility
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(108, 366, 296, 56);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 40px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText(label, S / 2, 395, 286);
    return;
  }

  // Square / Rounded-rect informative blue road signs
  ctx.fillStyle = bg || '#1463a8';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 24;
  ctx.strokeRect(24, 24, S - 48, S - 48);

  if (signId === 'sign_crosswalk') {
    // White triangle emblem with pedestrian crossing
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(S / 2, 68);
    ctx.lineTo(418, 354);
    ctx.lineTo(94, 354);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#14324a';
    ctx.beginPath();
    ctx.arc(S / 2, 162, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14324a';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(S / 2, 186);
    ctx.lineTo(S / 2, 250);
    ctx.lineTo(S / 2 - 34, 304);
    ctx.moveTo(S / 2, 250);
    ctx.lineTo(S / 2 + 34, 304);
    ctx.moveTo(S / 2 - 34, 214);
    ctx.lineTo(S / 2 + 34, 206);
    ctx.stroke();

    for (let sx = 148; sx <= 344; sx += 44) {
      ctx.fillRect(sx, 318, 26, 18);
    }
  } else if (signId === 'sign_bike_park') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 220px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText('P', S / 2, 215);
  } else if (signId === 'sign_bus_stop') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(140, 108, 232, 178);
    ctx.fillStyle = bg || '#1463a8';
    ctx.fillRect(166, 134, 180, 74);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(188, 294, 24, 0, Math.PI * 2);
    ctx.arc(324, 294, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(label, S / 2, 418, 410);
}

/**
 * Builds a clean, balanced, flush-mounted 3D traffic signpost where the sign plate
 * is properly proportioned to its stepped base + metallic pole and never tilts or clips the pole.
 */
export function createTrafficSignPost3D(opts: TrafficSignPostOptions): THREE.Group {
  const g = new THREE.Group();
  if (opts.rotY !== undefined) g.rotation.y = opts.rotY;

  const poleH = opts.poleHeight ?? 1.92;
  const signR = opts.signRadius ?? 0.58;
  const sqW = opts.squareWidth ?? 1.12;
  const sqH = opts.squareHeight ?? 1.02;

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.4 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.15 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.65 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.35, metalness: 0.7 });
  const clampMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });

  // Stepped concrete/steel footing (keeps the base detail the user liked)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.14, 10), baseMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.085, 0.08, 10), collarMat);
  collar.position.y = 0.18;
  collar.castShadow = true;
  g.add(collar);

  // Main pole ending cleanly behind sign center (never sticks out above or through the sign face)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, poleH, 12), poleMat);
  pole.position.y = poleH / 2 + 0.12;
  pole.castShadow = true;
  pole.receiveShadow = true;
  g.add(pole);

  const poleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 12), clampMat);
  poleCap.position.y = poleH + 0.13;
  g.add(poleCap);

  // Sign mounting height sits cleanly near top of pole (y = poleH + 0.06)
  const signCenterY = poleH + 0.06;

  // Twin rear mounting rails + wrap-around clamp bracket at z = +0.035..+0.065 (front of pole)
  const railZ = 0.055;
  const isTriangle = opts.shape === 'triangle_up' || opts.shape === 'triangle_down';
  const railWidth = isTriangle ? 0.34 : 0.48;
  [-0.18, 0.18].forEach((dy) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railWidth, 0.055, 0.04), clampMat);
    rail.position.set(0, signCenterY + dy, railZ);
    rail.castShadow = true;
    g.add(rail);

    const clampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.065, 12), clampMat);
    clampRing.position.set(0, signCenterY + dy, 0);
    g.add(clampRing);
  });

  // Build exact 2D silhouette shape in XY plane
  let shape2d: THREE.Shape;
  if (opts.shape === 'octagon') {
    shape2d = makeOctagonShape(signR);
  } else if (opts.shape === 'circle') {
    shape2d = makeCircleShape(signR);
  } else if (opts.shape === 'triangle_up') {
    shape2d = makeRoundedTriangleShape(signR * 1.12, false);
  } else if (opts.shape === 'triangle_down') {
    shape2d = makeRoundedTriangleShape(signR * 1.12, true);
  } else {
    shape2d = makeRoundedRectShape(sqW, sqH, 0.08);
  }

  // Extruded aluminum sign plate sitting cleanly in front of the mounting rail
  const plateGeo = new THREE.ExtrudeGeometry(shape2d, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 24,
  });
  const plateMesh = new THREE.Mesh(plateGeo, aluminumMat);
  plateMesh.position.set(0, signCenterY, 0.072);
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  g.add(plateMesh);

  // High-DPI reflective graphic face mounted flush on front of the extruded plate
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  drawSignIconAndLabel(ctx, opts.signId, opts.label, opts.bg, opts.shape);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.maxAniso;

  const faceGeo = new THREE.ShapeGeometry(shape2d, 24);
  applyNormalizedPlanarUVs(faceGeo);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.06,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0, signCenterY, 0.121);
  g.add(faceMesh);

  return g;
}

function makeLampLensTexture(kind: 'red' | 'yellow' | 'green'): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;

  const palette =
    kind === 'red'
      ? { outer: '#991b1b', inner: '#ef4444', icon: '#fee2e2' }
      : kind === 'yellow'
        ? { outer: '#b45309', inner: '#facc15', icon: '#fef9c3' }
        : { outer: '#166534', inner: '#22c55e', icon: '#dcfce7' };

  const grd = ctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  grd.addColorStop(0, palette.inner);
  grd.addColorStop(0.8, palette.outer);
  grd.addColorStop(1, '#111827');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle fresnel concentric grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  [36, 68, 100].forEach((r) => {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.fillStyle = palette.icon;
  ctx.strokeStyle = palette.icon;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'red') {
    // Standing pedestrian silhouette (STOP)
    ctx.beginPath();
    ctx.arc(128, 66, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(128, 88);
    ctx.lineTo(128, 148);
    ctx.moveTo(100, 102);
    ctx.lineTo(100, 144);
    ctx.moveTo(156, 102);
    ctx.lineTo(156, 144);
    ctx.moveTo(114, 152);
    ctx.lineTo(114, 202);
    ctx.moveTo(142, 152);
    ctx.lineTo(142, 202);
    ctx.stroke();
  } else if (kind === 'yellow') {
    // Raised Wait/Caution hand + amber diamond ring
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(128, 48);
    ctx.lineTo(206, 128);
    ctx.lineTo(128, 208);
    ctx.lineTo(50, 128);
    ctx.closePath();
    ctx.stroke();

    ctx.fillRect(112, 92, 32, 66);
    ctx.fillRect(112, 170, 32, 18);
  } else {
    // Walking pedestrian silhouette (GO)
    ctx.beginPath();
    ctx.arc(132, 66, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(128, 88);
    ctx.lineTo(126, 144);
    ctx.lineTo(94, 198);
    ctx.moveTo(126, 144);
    ctx.lineTo(164, 196);
    ctx.moveTo(128, 106);
    ctx.lineTo(94, 134);
    ctx.moveTo(128, 106);
    ctx.lineTo(162, 126);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an iconic, detailed 3-color pedestrian traffic signal assembly
 * (Stepped base + banded pole + yellow safety backplate + 3 hooded lenses + bolted top plaque).
 */
export function createTrafficSignalAssembly3D(opts: {
  maxAniso: number;
  title?: string;
  rotY?: number;
  scale?: number;
  sharedMats?: {
    redMat: THREE.MeshStandardMaterial;
    yellowMat: THREE.MeshStandardMaterial;
    greenMat: THREE.MeshStandardMaterial;
  };
}): TrafficLightAssembly {
  const group = new THREE.Group();
  if (opts.rotY !== undefined) group.rotation.y = opts.rotY;
  if (opts.scale !== undefined) group.scale.setScalar(opts.scale);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.25 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.65 });
  const yellowTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.12 });
  const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });
  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });

  // 1. Stepped Base & Galvanized Pole with safety bands
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.18, 10), concreteMat);
  footing.position.y = 0.09;
  footing.castShadow = true;
  footing.receiveShadow = true;
  group.add(footing);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 10), poleMat);
  flange.position.y = 0.21;
  group.add(flange);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 3.05, 14), poleMat);
  pole.position.y = 1.68;
  pole.castShadow = true;
  pole.receiveShadow = true;
  group.add(pole);

  // Reflective hazard bands on pole
  [0.85, 1.15].forEach((by) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 14), yellowTrimMat);
    band.position.y = by;
    group.add(band);
  });

  // Finial cap at pole top
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), poleMat);
  cap.position.y = 3.22;
  group.add(cap);

  // 2. Twin Steel Mounting Arms connecting pole -> signal cabinet
  [2.16, 2.86].forEach((ay) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.28), poleMat);
    arm.position.set(0, ay, 0.12);
    arm.castShadow = true;
    group.add(arm);
  });

  // 3. Signal Head Cabinet + Yellow High-Visibility Backplate
  const headZ = 0.29;
  const backplateShape = makeRoundedRectShape(0.78, 1.56, 0.07);
  const backplateGeo = new THREE.ExtrudeGeometry(backplateShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  const backplate = new THREE.Mesh(backplateGeo, yellowTrimMat);
  backplate.position.set(0, 2.52, headZ - 0.15);
  backplate.castShadow = true;
  group.add(backplate);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.38, 0.28), darkHousingMat);
  housing.position.set(0, 2.52, headZ);
  housing.castShadow = true;
  group.add(housing);

  // Rear cooling/access ribs so the back looks detailed too
  for (let ry = 2.18; ry <= 2.86; ry += 0.22) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.04), poleMat);
    rib.position.set(0, ry, headZ - 0.16);
    group.add(rib);
  }

  // 4. Three Signal Lamps (Red / Yellow / Green) with bezels & 3D cylindrical sun hoods
  const redMat =
    opts.sharedMats?.redMat ??
    (() => {
      const redTex = makeLampLensTexture('red');
      return new THREE.MeshStandardMaterial({
        color: 0xff4d4f,
        map: redTex,
        emissive: 0xff3b30,
        emissiveMap: redTex,
        emissiveIntensity: 0.1,
        roughness: 0.22,
      });
    })();
  const yellowMat =
    opts.sharedMats?.yellowMat ??
    (() => {
      const yellowTex = makeLampLensTexture('yellow');
      return new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        map: yellowTex,
        emissive: 0xf59e0b,
        emissiveMap: yellowTex,
        emissiveIntensity: 0.1,
        roughness: 0.22,
      });
    })();
  const greenMat =
    opts.sharedMats?.greenMat ??
    (() => {
      const greenTex = makeLampLensTexture('green');
      return new THREE.MeshStandardMaterial({
        color: 0x34d399,
        map: greenTex,
        emissive: 0x22c55e,
        emissiveMap: greenTex,
        emissiveIntensity: 1.75,
        roughness: 0.22,
      });
    })();

  const lampSpecs: Array<{ y: number; mat: THREE.MeshStandardMaterial }> = [
    { y: 2.95, mat: redMat },
    { y: 2.52, mat: yellowMat },
    { y: 2.09, mat: greenMat },
  ];

  const lensZ = headZ + 0.146;
  lampSpecs.forEach(({ y, mat: lensMat }) => {
    // Sleek bezel ring flush against cabinet
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 10, 24), hoodMat);
    bezel.position.set(0, y, lensZ + 0.002);
    group.add(bezel);

    // Emissive circular lens positioned slightly proud so bezels never clip it at grazing angles
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.158, 24), lensMat);
    lens.position.set(0, y, lensZ + 0.014);
    group.add(lens);

    // Sleek 3D cylindrical top sun visor/hood projecting forward (+Z) cleanly over the upper rim of each lens
    // Note: CylinderGeometry rotated by +PI/2 around X puts theta = PI at +Y (top), so [0.6*PI .. 1.4*PI] spans the upper arch.
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182, 0.19, 0.105, 20, 1, true, Math.PI * 0.6, Math.PI * 0.8),
      hoodMat,
    );
    hood.rotation.x = Math.PI / 2;
    hood.position.set(0, y + 0.008, lensZ + 0.052);
    hood.castShadow = true;
    group.add(hood);
  });

  // 5. Bolted Header Sign Plaque attached directly to the top of the backplate (ZERO floating gap)
  const plaqueW = 1.18;
  const plaqueH = 0.44;
  const plaqueY = 3.52;
  [-0.26, 0.26].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.045), poleMat);
    strut.position.set(sx, 3.29, headZ - 0.12);
    group.add(strut);
  });

  const plaquePlate = new THREE.Mesh(new THREE.BoxGeometry(plaqueW, plaqueH, 0.065), darkHousingMat);
  plaquePlate.position.set(0, plaqueY, headZ - 0.1);
  plaquePlate.castShadow = true;
  group.add(plaquePlate);

  const pCv = document.createElement('canvas');
  pCv.width = 512;
  pCv.height = 192;
  const pCtx = pCv.getContext('2d')!;
  pCtx.fillStyle = '#1463a8';
  pCtx.fillRect(0, 0, 512, 192);
  pCtx.strokeStyle = '#facc15';
  pCtx.lineWidth = 14;
  pCtx.strokeRect(10, 10, 492, 172);
  pCtx.fillStyle = '#ffffff';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.font = '900 76px Fredoka, Nunito, system-ui, sans-serif';
  pCtx.fillText(opts.title || 'ĐÈN ĐI BỘ', 256, 98);
  const pTex = new THREE.CanvasTexture(pCv);
  pTex.colorSpace = THREE.SRGBColorSpace;
  pTex.anisotropy = opts.maxAniso;

  const pFaceMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.36 });
  const pFaceFront = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW - 0.02, plaqueH - 0.02), pFaceMat);
  pFaceFront.position.set(0, plaqueY, headZ - 0.065);
  group.add(pFaceFront);

  const pFaceBack = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW - 0.02, plaqueH - 0.02), pFaceMat);
  pFaceBack.rotation.y = Math.PI;
  pFaceBack.position.set(0, plaqueY, headZ - 0.135);
  group.add(pFaceBack);

  return {
    group,
    redMat,
    yellowMat,
    greenMat,
  };
}

export function createStopPaddlePlate(maxAniso: number, radius = 0.3): THREE.Group {
  const g = new THREE.Group();
  const shape = makeOctagonShape(radius);
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.35, metalness: 0.6 });
  const plateGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  const plate = new THREE.Mesh(plateGeo, aluminumMat);
  plate.position.z = -0.018;
  plate.castShadow = true;
  g.add(plate);

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  drawSignIconAndLabel(ctx, 'sign_stop', 'STOP', '#dc2626', 'octagon');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;

  const faceGeo = new THREE.ShapeGeometry(shape, 8);
  applyNormalizedPlanarUVs(faceGeo);
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });

  const front = new THREE.Mesh(faceGeo, faceMat);
  front.position.z = 0.025;
  g.add(front);

  const back = new THREE.Mesh(faceGeo, faceMat);
  back.rotation.y = Math.PI;
  back.position.z = -0.025;
  g.add(back);

  return g;
}

export function applyTrafficSignalPhaseVisuals(
  redMat: THREE.MeshStandardMaterial,
  yellowMat: THREE.MeshStandardMaterial,
  greenMat: THREE.MeshStandardMaterial,
  phase: TrafficLightPhase,
  redIntensity: number,
  yellowIntensity: number,
  greenIntensity: number,
): void {
  redMat.emissiveIntensity = redIntensity;
  yellowMat.emissiveIntensity = yellowIntensity;
  greenMat.emissiveIntensity = greenIntensity;
  redMat.color.setHex(phase === 'red' ? 0xff4d4f : 0x5c1a1a);
  yellowMat.color.setHex(phase === 'yellow' ? 0xfacc15 : 0x5c4610);
  greenMat.color.setHex(phase === 'green' ? 0x34d399 : 0x164a32);
}
