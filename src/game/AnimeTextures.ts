import * as THREE from 'three';
import { FighterDef3D, Form3D } from './Roster3D';

function hexCss(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function darkenHex(n: number, factor = 0.72): string {
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r},${g},${b})`;
}

// Shared sculpted anime hair blade geometry (curved, flat-sided sharp spike like FighterZ!)
let sharedBladeGeo: THREE.BufferGeometry | null = null;
export function getAnimeHairBladeGeo(): THREE.BufferGeometry {
  if (sharedBladeGeo) return sharedBladeGeo;
  // Create a 4-sided diamond-profile tapered blade with a subtle anime curve
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.11, 0.32, 0.015, 1.0);
  shape.lineTo(-0.015, 1.0);
  shape.quadraticCurveTo(-0.11, 0.32, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 4
  });
  geo.translate(0, 0, -0.045);

  // Add subtle backward curve along Y so hair spikes swoop naturally
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    pos.setZ(i, z - y * y * 0.16);
  }
  geo.computeVertexNormals();
  sharedBladeGeo = geo;
  return geo;
}

/**
 * Generates a crisp Dragon Ball FighterZ anime face texture (256x256)
 * mapped onto a SphereGeometry facing +Z (UV u=0.5 is front center!).
 */
export function createAnimeFaceTexture(
  skinHex: number,
  eyeHex: number,
  browHex: number,
  opts: { shout?: boolean; damaged?: boolean; ssj3?: boolean; alien?: 'frieza' | 'piccolo' | 'jiren' }
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const skin = hexCss(skinHex);
  const skinShadow = darkenHex(skinHex, 0.8);
  const eyeCol = hexCss(eyeHex);
  const browCol = hexCss(browHex);

  // Base skin fill
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 256, 256);

  // Cel-shaded side cheek shadow
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(82, 0);
  ctx.quadraticCurveTo(96, 130, 88, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Front face center on Three.js SphereGeometry is u = 0.75 (or 0.25 depending on rotation);
  // We rotate the head sphere by -Math.PI/2 on Y so u = 0.5 (x = 128) is dead center front (+Z)!
  const cx = 128;
  const eyeY = 126;

  // Draw sharp Toriyama / FighterZ slanted eyes
  const drawEye = (side: -1 | 1) => {
    const ex = cx + side * 22;
    ctx.save();
    ctx.translate(ex, eyeY);
    ctx.scale(side, 1);

    // White sclera (sharp trapezoid)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(13, -7);
    ctx.lineTo(14, 6);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();

    // Colored anime iris + pupil + bright highlight
    ctx.fillStyle = eyeCol;
    ctx.beginPath();
    ctx.ellipse(-1, 1, 5.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090b12';
    ctx.beginPath();
    ctx.ellipse(-1, 1, 2.3, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.5, -1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Bold black upper & lower eyeliner
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-15, 2);
    ctx.lineTo(14, -8);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(13, 6);
    ctx.stroke();

    // Fierce FighterZ eyebrow (or heavy SSJ3 brow ridge!)
    if (opts.ssj3) {
      ctx.fillStyle = skinShadow;
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.lineTo(16, -14);
      ctx.lineTo(16, -7);
      ctx.lineTo(-15, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090b12';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else {
      ctx.fillStyle = browCol;
      ctx.beginPath();
      ctx.moveTo(-15, -3);
      ctx.lineTo(16, -15);
      ctx.lineTo(15, -9);
      ctx.lineTo(-14, 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090b12';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  };

  drawEye(-1);
  drawEye(1);

  // Sharp anime nose shadow
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.moveTo(cx, 134);
  ctx.lineTo(cx - 5, 149);
  ctx.lineTo(cx + 3, 149);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx, 134);
  ctx.lineTo(cx - 4, 149);
  ctx.lineTo(cx + 3, 149);
  ctx.stroke();

  // Frieza purple cheek lines
  if (opts.alien === 'frieza') {
    ctx.strokeStyle = '#7b2cbf';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 28, 138);
    ctx.lineTo(cx - 20, 162);
    ctx.moveTo(cx + 28, 138);
    ctx.lineTo(cx + 20, 162);
    ctx.stroke();
  }

  // Mouth: Fierce Grin / Determined vs Shouting Battle Cry!
  if (opts.shout) {
    ctx.fillStyle = '#5a0e1a';
    ctx.beginPath();
    ctx.moveTo(cx - 14, 159);
    ctx.quadraticCurveTo(cx, 155, cx + 14, 159);
    ctx.lineTo(cx + 11, 174);
    ctx.quadraticCurveTo(cx, 178, cx - 11, 174);
    ctx.closePath();
    ctx.fill();
    // Upper teeth
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 11, 159, 22, 4.5);
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 11, 164);
    ctx.quadraticCurveTo(cx, 161, cx + 12, 163);
    ctx.stroke();
    // Chin shadow line
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 5, 172);
    ctx.lineTo(cx + 5, 172);
    ctx.stroke();
  }

  // Battle Damage scratches & scuffs on cheeks/forehead when HP < 50%!
  if (opts.damaged) {
    ctx.strokeStyle = '#2b1818';
    ctx.lineWidth = 2;
    const scratches: [number, number, number, number][] = [
      [cx - 34, 142, cx - 22, 148],
      [cx - 32, 147, cx - 24, 151],
      [cx + 24, 138, cx + 36, 144],
      [cx + 26, 144, cx + 34, 147],
      [cx - 14, 104, cx - 6, 112]
    ];
    for (const [x1, y1, x2, y2] of scratches) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(130, 22, 32, 0.35)';
    ctx.beginPath();
    ctx.arc(cx + 28, 143, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates FighterZ anime torso texture (Gi folds + Kanji, Saiyan Armor plates + cracks, or Shirtless muscles + scuffs!)
 */
export function createAnimeTorsoTexture(
  def: FighterDef3D,
  form: Form3D,
  damaged: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const isShirtless = Boolean(form.shirtless) || Boolean(form.ssj4Fur);
  const baseHex = form.ssj4Fur
    ? form.ssj4Fur
    : form.shirtless
      ? def.skin
      : def.armor
        ? def.giSecondary
        : def.giPrimary;

  ctx.fillStyle = hexCss(baseHex);
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cel-shaded side shadow
  ctx.fillStyle = darkenHex(baseHex, 0.78);
  ctx.fillRect(0, 0, 56, 256);
  ctx.fillRect(200, 0, 56, 256);

  const cx = 128;

  if (isShirtless) {
    // Muscular anime pecs & abs lines!
    ctx.strokeStyle = '#0d1018';
    ctx.lineWidth = 3.2;
    // Pecs
    ctx.beginPath();
    ctx.moveTo(cx - 42, 62);
    ctx.quadraticCurveTo(cx - 22, 108, cx - 3, 98);
    ctx.moveTo(cx + 42, 62);
    ctx.quadraticCurveTo(cx + 22, 108, cx + 3, 98);
    ctx.stroke();
    // Center sternum & abs
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, 88);
    ctx.lineTo(cx, 224);
    for (let y = 132; y <= 200; y += 34) {
      ctx.moveTo(cx - 26, y);
      ctx.lineTo(cx + 26, y);
    }
    ctx.stroke();
  } else if (def.armor) {
    // Iconic Saiyan Battle Armor ribbed chest plates!
    ctx.fillStyle = '#f0b83a';
    ctx.fillRect(cx - 42, 54, 84, 58);
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 42, 54, 84, 58);
    // Horizontal armor ribs
    for (let y = 128; y <= 212; y += 22) {
      ctx.beginPath();
      ctx.moveTo(cx - 46, y);
      ctx.lineTo(cx + 46, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 54);
    ctx.lineTo(cx, 224);
    ctx.stroke();
  } else {
    // Martial Arts Gi V-neck folds + iconic Turtle/Go Kanji badge!
    ctx.fillStyle = hexCss(def.giSecondary);
    ctx.beginPath();
    ctx.moveTo(cx - 28, 0);
    ctx.lineTo(cx, 78);
    ctx.lineTo(cx + 28, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 28, 0);
    ctx.lineTo(cx, 78);
    ctx.lineTo(cx + 28, 0);
    ctx.stroke();

    // Dynamic anime cloth fold lines
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 118);
    ctx.lineTo(cx - 10, 152);
    ctx.moveTo(cx + 36, 122);
    ctx.lineTo(cx + 12, 166);
    ctx.moveTo(cx - 24, 188);
    ctx.lineTo(cx + 18, 214);
    ctx.stroke();

    // White circle Kanji emblem on chest for Goku
    if (def.id === 'goku' || def.id === 'goku_daima') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 24, 92, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090b12';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#090b12';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('悟', cx + 24, 93);
    }
  }

  // Battle Damage: Cracked armor / torn gi exposing skin + dark anime scuff marks!
  if (damaged) {
    if (!isShirtless) {
      // Torn fabric / cracked armor patch showing skin underneath
      ctx.fillStyle = hexCss(def.skin);
      ctx.beginPath();
      ctx.moveTo(cx - 32, 92);
      ctx.lineTo(cx - 8, 86);
      ctx.lineTo(cx + 4, 116);
      ctx.lineTo(cx - 24, 126);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#090b12';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Jagged anime battle cracks & scuff lines
    ctx.strokeStyle = '#181214';
    ctx.lineWidth = 2.6;
    const marks: [number, number, number, number][] = [
      [cx + 12, 68, cx + 38, 96],
      [cx + 18, 72, cx + 32, 88],
      [cx - 36, 154, cx - 10, 178],
      [cx + 8, 166, cx + 34, 184],
      [cx - 12, 132, cx + 14, 146]
    ];
    for (const [x1, y1, x2, y2] of marks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
