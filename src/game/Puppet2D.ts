import { FighterDef3D, Form3D } from './Roster3D';
import { ArticulatedSpriteRig } from './SpriteEngine2D';

export type PuppetAnimState =
  | 'idle'
  | 'walk'
  | 'crouch'
  | 'jump'
  | 'superdash'
  | 'charge'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'light4'
  | 'heavy'
  | 'kiblast'
  | 'beamCharge'
  | 'beamFire'
  | 'rush'
  | 'ultimate'
  | 'transform'
  | 'guard'
  | 'hit'
  | 'knockdown';

export interface PoseParams {
  hipX: number;
  hipY: number;
  torsoRot: number;
  headRot: number;
  bShRot: number;
  bElRot: number;
  fShRot: number;
  fElRot: number;
  bThRot: number;
  bKnRot: number;
  fThRot: number;
  fKnRot: number;
  fArmScaleX: number;
  bArmOffX: number;
  fArmOffX: number;
  shout: boolean;
  openHand: boolean;
  time: number;
}

function hex(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function shadeHex(n: number, factor: number): string {
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function computePose(
  state: PuppetAnimState,
  stateTimer: number,
  actionDur: number,
  time: number,
  def?: FighterDef3D
): PoseParams {
  const p = actionDur > 0 ? Math.sin(Math.min(1, stateTimer / actionDur) * Math.PI) : 0;
  const rawP = actionDur > 0 ? Math.min(1, stateTimer / actionDur) : 0;

  // Personality-driven FighterZ / Hyper DBZ Idle Stances!
  const isFriezaHover = def?.id === 'frieza';
  const isVegetaProud = def?.id === 'vegeta' || def?.id === 'vegito' || def?.id === 'jiren';
  const isPiccoloStoic = def?.id === 'piccolo' || def?.id === 'cell';

  const breath = Math.sin(time * (isFriezaHover ? 3.2 : 5.0));
  const pose: PoseParams = {
    hipX: 0,
    hipY: isFriezaHover ? -14 + breath * 5 : breath * 2.8,
    torsoRot: isVegetaProud ? -0.04 : isPiccoloStoic ? 0.02 : 0.1,
    headRot: isVegetaProud ? 0.03 : -0.07,
    bShRot: isFriezaHover ? 0.25 : isVegetaProud ? -0.45 : -0.68 + breath * 0.04,
    bElRot: isFriezaHover ? -0.4 : -1.22,
    fShRot: isFriezaHover ? -0.25 : isVegetaProud ? 0.32 : 0.42 - breath * 0.04,
    fElRot: isFriezaHover ? -0.8 : -1.35,
    bThRot: isFriezaHover ? 0.18 : 0.3,
    bKnRot: isFriezaHover ? 0.28 : 0.22,
    fThRot: isFriezaHover ? -0.22 : -0.42,
    fKnRot: isFriezaHover ? 0.42 : 0.54,
    fArmScaleX: 1,
    bArmOffX: 0,
    fArmOffX: 0,
    shout: false,
    openHand: isFriezaHover,
    time
  };

  switch (state) {
    case 'walk': {
      const w = Math.sin(time * 16);
      pose.hipY = -Math.abs(w) * 7;
      pose.torsoRot = 0.26;
      pose.headRot = -0.2;
      pose.bThRot = w * 0.68;
      pose.bKnRot = Math.max(0.12, -w * 0.72);
      pose.fThRot = -w * 0.68;
      pose.fKnRot = Math.max(0.12, w * 0.72);
      pose.bShRot = -w * 0.45 - 0.38;
      pose.fShRot = w * 0.45 + 0.38;
      pose.openHand = false;
      break;
    }
    case 'crouch': {
      pose.hipY = 34;
      pose.torsoRot = 0.3;
      pose.headRot = -0.24;
      pose.bThRot = 0.58;
      pose.bKnRot = 0.94;
      pose.fThRot = -0.78;
      pose.fKnRot = 1.18;
      pose.openHand = false;
      break;
    }
    case 'jump': {
      pose.hipY = -12;
      pose.torsoRot = 0.18;
      pose.fThRot = -0.88;
      pose.fKnRot = 1.18;
      pose.bThRot = 0.36;
      pose.bKnRot = 0.68;
      pose.bShRot = -0.85;
      pose.fShRot = 0.78;
      break;
    }
    case 'superdash': {
      pose.hipY = -14;
      pose.torsoRot = 1.12;
      pose.headRot = -0.9;
      pose.bShRot = 0.58;
      pose.bElRot = -0.18;
      pose.fShRot = -1.68;
      pose.fElRot = -0.08;
      pose.fArmOffX = 18;
      pose.bThRot = 0.36;
      pose.bKnRot = 0.12;
      pose.fThRot = -0.15;
      pose.fKnRot = 0.78;
      pose.shout = true;
      pose.openHand = false;
      break;
    }
    case 'charge': {
      pose.hipX = (Math.random() - 0.5) * 5;
      pose.hipY = 22 + (Math.random() - 0.5) * 3;
      pose.torsoRot = -0.18;
      pose.headRot = -0.12;
      pose.bShRot = 0.66 + Math.sin(time * 48) * 0.06;
      pose.bElRot = -1.24;
      pose.bArmOffX = -10;
      pose.fShRot = -0.62 - Math.sin(time * 48) * 0.06;
      pose.fElRot = -1.24;
      pose.fArmOffX = 8;
      pose.bThRot = 0.48;
      pose.bKnRot = 0.64;
      pose.fThRot = -0.56;
      pose.fKnRot = 0.78;
      pose.shout = true;
      pose.openHand = false;
      break;
    }
    case 'light1': {
      pose.torsoRot = 0.26 * p;
      pose.headRot = -0.18 * p;
      pose.fShRot = -1.52 * p + 0.42 * (1 - p);
      pose.fElRot = -0.06 * p - 1.3 * (1 - p);
      pose.fArmScaleX = 1 + 0.3 * p;
      pose.fArmOffX = 26 * p;
      pose.bShRot = 0.38 * p;
      pose.openHand = false;
      break;
    }
    case 'light2': {
      pose.torsoRot = 0.34 * p;
      pose.headRot = -0.24 * p;
      pose.bShRot = -1.56 * p - 0.45 * (1 - p);
      pose.bElRot = -0.05 * p - 1.15 * (1 - p);
      pose.bArmOffX = 36 * p;
      pose.fShRot = 0.56 * p;
      pose.shout = true;
      pose.openHand = false;
      break;
    }
    case 'light3':
    case 'light4': {
      // Iconic FighterZ Flying Side-Kick (Vegeta example silhouette!)
      pose.hipY = -20 * p;
      pose.torsoRot = -0.36 * p;
      pose.headRot = 0.24 * p;
      pose.fThRot = -1.62 * p - 0.3 * (1 - p);
      pose.fKnRot = 0.06;
      pose.bThRot = 0.46 * p + 0.25 * (1 - p);
      pose.bKnRot = 1.28 * p + 0.2 * (1 - p);
      pose.bShRot = -2.35 * p - 0.5 * (1 - p);
      pose.bElRot = -1.35;
      pose.fShRot = 0.44 * p + 0.3 * (1 - p);
      pose.fElRot = -1.1;
      pose.shout = true;
      break;
    }
    case 'heavy': {
      pose.hipY = -24 * p;
      pose.torsoRot = -0.26 * p;
      pose.headRot = 0.1 * p;
      pose.fShRot = -2.42 * p;
      pose.fElRot = -0.18;
      pose.fArmOffX = 18 * p;
      pose.bShRot = 0.46;
      pose.fThRot = -0.58 * p;
      pose.fKnRot = 0.88 * p;
      pose.shout = true;
      pose.openHand = false;
      break;
    }
    case 'kiblast': {
      pose.torsoRot = 0.14;
      pose.fShRot = -1.48;
      pose.fElRot = -0.04;
      pose.fArmOffX = 20;
      pose.openHand = true;
      break;
    }
    case 'beamCharge': {
      pose.hipY = 18;
      pose.torsoRot = -0.2;
      pose.headRot = 0.16;
      pose.bShRot = 0.56;
      pose.bElRot = -0.96;
      pose.bArmOffX = -16;
      pose.fShRot = 0.74;
      pose.fElRot = -1.12;
      pose.fArmOffX = -28;
      pose.bThRot = 0.44;
      pose.bKnRot = 0.48;
      pose.fThRot = -0.5;
      pose.fKnRot = 0.68;
      pose.shout = true;
      pose.openHand = true;
      break;
    }
    case 'beamFire': {
      pose.hipY = 12;
      pose.torsoRot = 0.26;
      pose.headRot = -0.2;
      pose.bShRot = -1.54;
      pose.bElRot = -0.04;
      pose.bArmOffX = 24;
      pose.fShRot = -1.48;
      pose.fElRot = -0.06;
      pose.fArmOffX = 22;
      pose.shout = true;
      pose.openHand = true;
      break;
    }
    case 'rush': {
      const fl = Math.sin(time * 42);
      pose.torsoRot = 0.3;
      pose.headRot = -0.22;
      pose.fShRot = fl > 0 ? -1.56 : 0.2;
      pose.fElRot = fl > 0 ? -0.08 : -1.2;
      pose.fArmOffX = fl > 0 ? 26 : 0;
      pose.bShRot = fl < 0 ? -1.56 : 0.2;
      pose.bElRot = fl < 0 ? -0.08 : -1.2;
      pose.bArmOffX = fl < 0 ? 28 : 0;
      pose.shout = true;
      pose.openHand = false;
      break;
    }
    case 'ultimate': {
      pose.shout = true;
      pose.openHand = true;
      if (rawP < 0.5) {
        pose.torsoRot = -0.2;
        pose.bShRot = -2.68;
        pose.bElRot = -0.14;
        pose.fShRot = -2.58;
        pose.fElRot = -0.14;
      } else {
        pose.torsoRot = 0.24;
        pose.bShRot = -1.52;
        pose.bElRot = -0.05;
        pose.fShRot = -1.5;
        pose.fElRot = -0.05;
      }
      break;
    }
    case 'transform': {
      pose.shout = true;
      pose.openHand = false;
      pose.hipX = (Math.random() - 0.5) * 6;
      if (rawP < 0.48) {
        pose.hipY = 26;
        pose.torsoRot = 0.26;
        pose.bShRot = 0.35;
        pose.fShRot = -0.35;
        pose.bThRot = 0.52;
        pose.bKnRot = 0.82;
        pose.fThRot = -0.56;
        pose.fKnRot = 0.86;
      } else {
        pose.hipY = -6;
        pose.torsoRot = -0.26;
        pose.headRot = -0.24;
        pose.bShRot = 0.8;
        pose.bElRot = -0.95;
        pose.bArmOffX = -14;
        pose.fShRot = -0.8;
        pose.fElRot = -0.95;
        pose.fArmOffX = 14;
      }
      break;
    }
    case 'guard': {
      pose.hipY = 14;
      pose.torsoRot = 0.08;
      pose.bShRot = -1.08;
      pose.bElRot = -1.48;
      pose.fShRot = -0.96;
      pose.fElRot = -1.5;
      pose.openHand = false;
      break;
    }
    case 'hit':
    case 'knockdown': {
      if (state === 'knockdown') {
        pose.hipY = -12;
        pose.torsoRot = -1.12;
        pose.headRot = -0.22;
        pose.bShRot = 0.62;
        pose.bElRot = -0.4;
        pose.fShRot = 0.72;
        pose.fElRot = -0.4;
        pose.fThRot = -0.45;
        pose.fKnRot = 0.72;
        pose.bThRot = 0.22;
        pose.bKnRot = 0.45;
      } else {
        // FighterZ Crunch Hit Recoil (knees tucked, hunched chest, arms flying back)
        pose.hipY = -8;
        pose.torsoRot = 0.42;
        pose.headRot = -0.26;
        pose.bShRot = 0.78;
        pose.bElRot = -0.65;
        pose.fShRot = -0.62;
        pose.fElRot = -0.85;
        pose.fThRot = -0.78;
        pose.fKnRot = 1.32;
        pose.bThRot = -0.32;
        pose.bKnRot = 1.05;
      }
      pose.shout = true;
      pose.openHand = true;
      break;
    }
  }
  return pose;
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number, sy0: number, sx1: number, sy1: number, sx2: number, sy2: number,
  dx0: number, dy0: number, dx1: number, dy1: number, dx2: number, dy2: number
): void {
  const du1 = sx1 - sx0;
  const dv1 = sy1 - sy0;
  const du2 = sx2 - sx0;
  const dv2 = sy2 - sy0;
  const det = du1 * dv2 - du2 * dv1;
  if (Math.abs(det) < 1e-5) return;

  const x1 = dx1 - dx0;
  const y1 = dy1 - dy0;
  const x2 = dx2 - dx0;
  const y2 = dy2 - dy0;

  const a = (x1 * dv2 - x2 * dv1) / det;
  const b = (y1 * dv2 - y2 * dv1) / det;
  const c = (x2 * du1 - x1 * du2) / det;
  const d = (y2 * du1 - y1 * du2) / det;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  // Inflate clip triangle ~0.85px outward to eliminate sub-pixel anti-aliasing seams
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const pad = (px: number, py: number): [number, number] => {
    const vx = px - cx;
    const vy = py - cy;
    const len = Math.hypot(vx, vy) || 1;
    const k = (len + 0.85) / len;
    return [cx + vx * k, cy + vy * k];
  };
  const [c0x, c0y] = pad(dx0, dy0);
  const [c1x, c1y] = pad(dx1, dy1);
  const [c2x, c2y] = pad(dx2, dy2);

  const minU = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)) - 2);
  const minV = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)) - 2);
  const maxU = Math.min(img.width, Math.ceil(Math.max(sx0, sx1, sx2)) + 2);
  const maxV = Math.min(img.height, Math.ceil(Math.max(sy0, sy1, sy2)) + 2);
  const sw = maxU - minU;
  const sh = maxV - minV;
  if (sw <= 0 || sh <= 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c0x, c0y);
  ctx.lineTo(c1x, c1y);
  ctx.lineTo(c2x, c2y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, minU, minV, sw, sh, minU, minV, sw, sh);
  ctx.restore();
}

/**
 * Draws a continuous, seam-free 2D FighterZ deformable triangle mesh over the HD Anime sprite.
 * Eliminates floating/severed body chunks while keeping fluid breathing, leans, crouches, kicks & recoils!
 */
export function drawSlicedAnimeRig(
  ctx: CanvasRenderingContext2D,
  rig: ArticulatedSpriteRig,
  def: FighterDef3D,
  pose: PoseParams,
  state: PuppetAnimState,
  stateTimer = 0,
  actionDur = 0
): void {
  const targetH = 242 * def.scale;
  const targetW = targetH * (rig.w / rig.h);
  const t = pose.time;
  const p = actionDur > 0 ? Math.sin(Math.min(1, stateTimer / actionDur) * Math.PI) : 0.75;
  const rawP = actionDur > 0 ? Math.min(1, stateTimer / actionDur) : 0.5;
  const breath = Math.sin(t * 5.0);

  let wholeRot = 0;
  let wholeOffX = 0;
  let wholeOffY = 0;
  let wholeScaleX = 1;
  let wholeScaleY = 1;
  let pivotY = -targetH * 0.45;
  let punchPush = 0;
  let kickPush = 0;
  let hairWhip = 1;

  const isHover = def.id === 'frieza' || def.id === 'beerus';

  switch (state) {
    case 'idle':
      wholeOffY = isHover ? -12 + Math.sin(t * 3.2) * 5 : 0;
      pivotY = 0;
      break;
    case 'walk':
      wholeRot = 0.14 + Math.sin(t * 16) * 0.03;
      wholeOffY = -Math.abs(Math.sin(t * 16)) * 6;
      wholeScaleX = 1.03;
      wholeScaleY = 0.98;
      pivotY = 0;
      hairWhip = 1.8;
      break;
    case 'crouch':
      wholeScaleY = 0.82;
      wholeScaleX = 1.09;
      wholeRot = 0.07;
      pivotY = 0;
      break;
    case 'guard':
      wholeScaleY = 0.90;
      wholeScaleX = 1.05;
      wholeRot = 0.05;
      pivotY = 0;
      break;
    case 'jump':
      wholeOffY = -10;
      wholeRot = -0.07;
      wholeScaleX = 1.03;
      wholeScaleY = 0.94;
      break;
    case 'superdash':
      wholeOffY = -14;
      wholeRot = 0.72;
      wholeScaleX = 1.13;
      wholeScaleY = 0.92;
      hairWhip = 3.2;
      break;
    case 'charge':
      wholeOffX = (Math.random() - 0.5) * 4;
      wholeScaleY = 0.91 + Math.sin(t * 36) * 0.015;
      wholeScaleX = 1.07;
      wholeRot = -0.07;
      pivotY = 0;
      hairWhip = 2.8;
      break;
    case 'transform':
      wholeOffX = (Math.random() - 0.5) * 5;
      pivotY = 0;
      hairWhip = 3.4;
      if (rawP < 0.48) {
        wholeScaleY = 0.86;
        wholeScaleX = 1.10;
        wholeRot = 0.10;
      } else {
        wholeScaleY = 1.08;
        wholeScaleX = 1.04;
        wholeRot = -0.15;
      }
      break;
    case 'light1':
    case 'light2':
      wholeOffX = (state === 'light1' ? 18 : 26) * p;
      wholeRot = (state === 'light1' ? 0.15 : 0.21) * p;
      wholeScaleX = 1 + 0.09 * p;
      wholeScaleY = 1 - 0.04 * p;
      punchPush = p;
      pivotY = 0;
      hairWhip = 2.2;
      break;
    case 'light3':
    case 'light4':
      wholeOffX = 20 * p;
      wholeOffY = -20 * p;
      wholeRot = -0.22 * p;
      wholeScaleX = 1 + 0.06 * p;
      wholeScaleY = 1 - 0.03 * p;
      kickPush = p;
      hairWhip = 2.5;
      break;
    case 'heavy':
      wholeOffY = -30 * p;
      wholeRot = -0.20 * p;
      wholeScaleY = 1 + 0.10 * p;
      wholeScaleX = 1 - 0.04 * p;
      punchPush = p * 0.7;
      hairWhip = 2.6;
      break;
    case 'kiblast':
      wholeOffX = 12;
      wholeRot = 0.10;
      wholeScaleX = 1.05;
      punchPush = 0.7;
      pivotY = 0;
      break;
    case 'beamCharge':
      wholeOffX = -10;
      wholeRot = -0.15;
      wholeScaleY = 0.89;
      wholeScaleX = 1.07;
      pivotY = 0;
      hairWhip = 2.4;
      break;
    case 'beamFire':
      wholeOffX = 16;
      wholeRot = 0.19;
      wholeScaleX = 1.10;
      wholeScaleY = 0.95;
      punchPush = 0.85;
      pivotY = 0;
      hairWhip = 3.0;
      break;
    case 'rush': {
      const fl = Math.sin(t * 42);
      wholeOffX = 16 + fl * 7;
      wholeRot = 0.20 + fl * 0.04;
      wholeScaleX = 1.08;
      wholeScaleY = 0.95;
      punchPush = 0.85 + Math.abs(fl) * 0.25;
      pivotY = 0;
      hairWhip = 2.8;
      break;
    }
    case 'ultimate':
      hairWhip = 3.2;
      if (rawP < 0.5) {
        wholeRot = -0.16;
        wholeScaleY = 0.94;
        wholeScaleX = 1.05;
      } else {
        wholeRot = 0.22;
        wholeScaleX = 1.11;
        wholeScaleY = 0.95;
        punchPush = 0.9;
      }
      break;
    case 'hit':
      wholeOffX = -10;
      wholeRot = -0.26;
      wholeScaleX = 0.94;
      wholeScaleY = 1.05;
      break;
    case 'knockdown':
      wholeRot = -1.32;
      wholeScaleX = 0.96;
      wholeScaleY = 1.02;
      break;
  }

  ctx.save();
  ctx.translate(wholeOffX, wholeOffY + pivotY);
  ctx.rotate(wholeRot);
  ctx.scale(wholeScaleX, wholeScaleY);
  ctx.translate(0, -pivotY);

  // Continuous 4x6 Grid Lattice (zero severed seams, pure organic FighterZ flexibility!)
  const cols = 4;
  const rows = 6;
  const ptsX: number[][] = [];
  const ptsY: number[][] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const footAnchor = 1 - Math.pow(v, 3);
    const chestMask = Math.exp(-Math.pow((v - 0.43) / 0.16, 2));
    const hairMask = Math.max(0, 1 - v / 0.24);
    const rowX: number[] = [];
    const rowY: number[] = [];

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      let dx = (u - 0.5) * targetW;
      let dy = (v - 1) * targetH;

      // Subtle living breath
      dy += breath * 2.4 * footAnchor;
      dx += (u - 0.5) * breath * 4.0 * chestMask;

      // Dynamic hair/clothing breeze
      dx -= Math.sin(t * 8.5 + v * 4.5 + u * 1.5) * 1.8 * hairWhip * hairMask;

      // Forward combat surge along chest/limb leading edge (never tears!)
      if (punchPush > 0) {
        dx += 11 * punchPush * chestMask * Math.max(0, u - 0.25);
      }
      if (kickPush > 0) {
        const lowerFront = Math.max(0, v - 0.52) * Math.max(0, u - 0.35);
        dx += 14 * kickPush * lowerFront;
        dy -= 10 * kickPush * lowerFront;
      }

      rowX.push(dx);
      rowY.push(dy);
    }
    ptsX.push(rowX);
    ptsY.push(rowY);
  }

  const sw = rig.full.width;
  const sh = rig.full.height;
  for (let r = 0; r < rows; r++) {
    const sv0 = (r / rows) * sh;
    const sv1 = ((r + 1) / rows) * sh;
    for (let c = 0; c < cols; c++) {
      const su0 = (c / cols) * sw;
      const su1 = ((c + 1) / cols) * sw;

      const x00 = ptsX[r][c],     y00 = ptsY[r][c];
      const x10 = ptsX[r][c + 1], y10 = ptsY[r][c + 1];
      const x01 = ptsX[r + 1][c], y01 = ptsY[r + 1][c];
      const x11 = ptsX[r + 1][c + 1], y11 = ptsY[r + 1][c + 1];

      drawTexturedTriangle(ctx, rig.full, su0, sv0, su1, sv0, su0, sv1, x00, y00, x10, y10, x01, y01);
      drawTexturedTriangle(ctx, rig.full, su1, sv0, su1, sv1, su0, sv1, x10, y10, x11, y11, x01, y01);
    }
  }

  ctx.restore();
}

/**
 * DRAGON BALL FIGHTERZ STYLE ARTICULATED ANIME GAME RIG (V2)
 * Authentic 6.5-head heroic Toriyama proportions, seamless bent knee/elbow anatomy,
 * crisp 3-tone hard-edged cel shading + rim lighting, detailed gi folds, and sculpted FighterZ faces/hair!
 */
export function drawAnimeVectorRig(
  ctx: CanvasRenderingContext2D,
  def: FighterDef3D,
  form: Form3D,
  pose: PoseParams,
  damaged: boolean
): void {
  const s = def.scale;
  const b = def.bulk;
  const isFrieza = def.id === 'frieza';
  const isPiccolo = def.id === 'piccolo';
  const isCell = def.id === 'cell';
  const isKidBuu = def.id === 'kid_buu';
  const isBeerus = def.id === 'beerus';
  const isTrunks = def.id === 'trunks';
  const isGogeta = def.id === 'gogeta_blue' || def.id === 'gogeta_ssj4';
  const isBroly = def.id === 'broly';
  const isGokuBlack = def.id === 'goku_black';
  const isJiren = def.id === 'jiren';
  const isBardock = def.id === 'bardock';
  const isVegeta = def.id === 'vegeta';
  const isVegetto = def.id === 'vegito';

  const ink = '#10121c';

  const skinBase =
    isFrieza
      ? form.id === 'golden' ? 0xf5c518 : form.id === 'black' ? 0x262b3b : 0xf0f4fc
      : isPiccolo && form.id === 'orange'
        ? 0xff8a1f
        : def.skin;
  const skin = hex(skinBase);
  const skinDark = shadeHex(skinBase, 0.76);
  const skinDeep = shadeHex(skinBase, 0.58);
  const skinHi = shadeHex(skinBase, 1.12);

  const gi1Base = isFrieza ? skinBase : def.giPrimary;
  const gi1 = hex(gi1Base);
  const gi1Dark = shadeHex(gi1Base, 0.72);
  const gi1Deep = shadeHex(gi1Base, 0.52);
  const gi1Hi = shadeHex(gi1Base, 1.2);

  const gi2 = hex(def.giSecondary);
  const gi2Dark = shadeHex(def.giSecondary, 0.72);
  const beltCol = hex(def.belt);
  const beltDark = shadeHex(def.belt, 0.68);
  const bootBase = isFrieza ? skinBase : def.boots;
  const bootCol = hex(bootBase);
  const bootDark = shadeHex(bootBase, 0.7);
  const bootHi = shadeHex(bootBase, 1.18);

  const hairCol = hex(form.hairColor);
  const hairDark = shadeHex(form.hairColor, 0.62);
  const hairHi = shadeHex(form.hairColor, 1.32);
  const eyeCol = hex(form.eyeColor);
  const isTransformed = form.id !== 'base' && form.id !== 'final' && form.id !== 'perfect';

  // Tapered anime muscle/cloth segment with 3-tone hard cel shading and NO harsh joint cut lines
  const drawLimbSeg = (
    len: number,
    rTop: number,
    rMid: number,
    rBot: number,
    fill: string,
    shadow: string,
    deepShadow: string,
    rimHighlight?: string,
    baggyFolds = false,
    capTop = false,
    capBot = false
  ) => {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(-rTop, 0);
      ctx.bezierCurveTo(-rTop * 1.12, len * 0.24, -rMid * 1.12, len * 0.56, -rBot, len);
      if (capBot) ctx.arc(0, len, rBot, Math.PI, 0, true);
      else ctx.lineTo(rBot, len);
      ctx.bezierCurveTo(rMid * 1.16, len * 0.56, rTop * 1.08, len * 0.24, rTop, 0);
      if (capTop) ctx.arc(0, 0, rTop, 0, Math.PI, true);
      ctx.closePath();
    };

    trace();
    ctx.fillStyle = fill;
    ctx.fill();

    // Back-side angular cel-shadow wedge
    ctx.save();
    trace();
    ctx.clip();
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.moveTo(-rTop * 1.2, -rTop);
    ctx.lineTo(-rTop * 0.05, 0);
    ctx.quadraticCurveTo(-rMid * 0.14, len * 0.54, rBot * 0.08, len + rBot);
    ctx.lineTo(-rTop * 1.3, len + rBot);
    ctx.closePath();
    ctx.fill();

    if (baggyFolds) {
      // FighterZ angular Toriyama pants fold wedges!
      ctx.fillStyle = deepShadow;
      ctx.beginPath();
      ctx.moveTo(-rMid * 0.85, len * 0.28);
      ctx.lineTo(rMid * 0.42, len * 0.44);
      ctx.lineTo(-rMid * 0.65, len * 0.54);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(rMid * 0.72, len * 0.60);
      ctx.lineTo(-rBot * 0.35, len * 0.76);
      ctx.lineTo(rBot * 0.85, len * 0.86);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-rMid * 0.55, len * 0.32); ctx.lineTo(rMid * 0.38, len * 0.44);
      ctx.moveTo(rMid * 0.55, len * 0.62); ctx.lineTo(-rBot * 0.3, len * 0.76);
      ctx.stroke();
    } else if (rimHighlight) {
      ctx.fillStyle = rimHighlight;
      ctx.beginPath();
      ctx.moveTo(rTop * 0.55, len * 0.08);
      ctx.quadraticCurveTo(rMid * 0.92, len * 0.42, rBot * 0.65, len * 0.84);
      ctx.lineTo(rBot * 0.34, len * 0.78);
      ctx.quadraticCurveTo(rMid * 0.62, len * 0.42, rTop * 0.32, len * 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Draw side outline strokes cleanly (leaving open caps at continuous joints!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-rTop, 0);
    ctx.bezierCurveTo(-rTop * 1.12, len * 0.24, -rMid * 1.12, len * 0.56, -rBot, len);
    ctx.moveTo(rTop, 0);
    ctx.bezierCurveTo(rTop * 1.08, len * 0.24, rMid * 1.16, len * 0.56, rBot, len);
    ctx.stroke();
  };

  // Sculpted FighterZ Fist or Splayed Energy Palm
  const drawHand = (y: number, isGloved: boolean, isBack: boolean) => {
    const fCol = isGloved ? '#eef2fa' : skin;
    const fDark = isGloved ? '#b8c3dc' : skinDark;
    ctx.save();
    ctx.translate(0, y);

    if (pose.openHand) {
      ctx.fillStyle = isBack ? fDark : fCol;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(-5.5 * b, -1);
      ctx.lineTo(-8.5 * b, 7.5);
      ctx.lineTo(-4 * b, 12.5);
      ctx.lineTo(0, 9.5);
      ctx.lineTo(4 * b, 13.5);
      ctx.lineTo(8.5 * b, 9.5);
      ctx.lineTo(9.2 * b, 2);
      ctx.lineTo(5.5 * b, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isBack ? fDark : fCol;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6.5 * b, -1.5);
      ctx.lineTo(6.5 * b, -1.5);
      ctx.lineTo(8.5 * b, 4.5);
      ctx.lineTo(6.2 * b, 10.5);
      ctx.lineTo(-4.5 * b, 10.5);
      ctx.lineTo(-7.5 * b, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = fDark;
      ctx.beginPath();
      ctx.moveTo(-7 * b, 4.5);
      ctx.lineTo(7.5 * b, 4.5);
      ctx.lineTo(6.2 * b, 10.5);
      ctx.lineTo(-4.5 * b, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-1.8 * b, 2.5); ctx.lineTo(-1.8 * b, 9.2);
      ctx.moveTo(2.2 * b, 2.5); ctx.lineTo(2.2 * b, 9.2);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Articulated Seamless Muscular Arm
  const drawArm = (shRot: number, elRot: number, shX: number, shY: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(shRot);

    const isGloved = Boolean(def.armor);
    const hasSleeve = isGokuBlack || isTrunks;
    const upCol = hasSleeve ? (isTrunks ? '#2d5ab8' : '#181a24') : isGloved ? gi1 : skin;
    const upDark = hasSleeve ? (isTrunks ? '#1d3c7d' : '#0f1018') : isGloved ? gi1Dark : skinDark;
    const upDeep = hasSleeve ? '#090b12' : isGloved ? gi1Deep : skinDeep;
    const foreCol = isGloved ? '#eef2fa' : hasSleeve && isGokuBlack ? '#181a24' : isTrunks ? '#2d5ab8' : skin;
    const foreDark = isGloved ? '#b8c3dc' : hasSleeve && isGokuBlack ? '#0f1018' : isTrunks ? '#1d3c7d' : skinDark;

    // Deltoid smoothly merged into shoulder socket
    ctx.beginPath();
    ctx.ellipse(0, 2, 11.5 * b, 12.2 * b, 0, 0, Math.PI * 2);
    ctx.fillStyle = isBack ? upDark : upCol;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 2, 11.5 * b, -Math.PI * 0.9, Math.PI * 0.12);
    ctx.stroke();

    if (isGogeta) {
      ctx.fillStyle = def.id === 'gogeta_blue' ? '#ff9100' : '#ffb300';
      ctx.beginPath();
      ctx.arc(0, -1, 13.5 * b, Math.PI * 0.95, -Math.PI * 0.05);
      ctx.fill();
      ctx.stroke();
    }

    drawLimbSeg(36 * s, 10.2 * b, 11.2 * b, 8.2 * b, isBack ? upDark : upCol, upDeep, upDeep, isBack ? undefined : skinHi, hasSleeve, false, true);

    if (isPiccolo) {
      ctx.fillStyle = form.id === 'orange' ? '#ffb74d' : '#f48fb1';
      ctx.beginPath();
      ctx.ellipse(0, 17 * s, 5 * b, 9.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (isCell) {
      ctx.fillStyle = '#181c26';
      ctx.beginPath();
      ctx.arc(-4 * b, 13 * s, 2.8, 0, Math.PI * 2);
      ctx.arc(4 * b, 23 * s, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Seamless bent elbow joint!
    ctx.translate(0, 35 * s);
    ctx.rotate(elRot);
    drawLimbSeg(34 * s, 8.8 * b, 9.8 * b, 6.4 * b, isBack ? foreDark : foreCol, foreDark, upDeep, isBack ? undefined : (isGloved ? '#ffffff' : skinHi), false, true, false);

    if (isFrieza) {
      ctx.fillStyle = form.id === 'black' ? '#4a148c' : '#7b2cbf';
      ctx.fillRect(-5 * b, 8 * s, 10 * b, 16 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      ctx.strokeRect(-5 * b, 8 * s, 10 * b, 16 * s);
    } else if (isGloved) {
      ctx.fillStyle = '#eef2fa';
      ctx.fillRect(-8 * b, 9 * s, 16 * b, 5.5 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(-8 * b, 9 * s, 16 * b, 5.5 * s);
    } else if (isJiren) {
      ctx.fillStyle = '#eef2fa';
      ctx.fillRect(-7.5 * b, 12 * s, 15 * b, 21 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(-7.5 * b, 12 * s, 15 * b, 21 * s);
    } else if (!isCell && !isBeerus && !isTrunks) {
      ctx.fillStyle = isKidBuu ? '#181c26' : isGokuBlack ? '#c62828' : gi2;
      ctx.fillRect(-7.4 * b, 20 * s, 14.8 * b, 10 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(-7.4 * b, 20 * s, 14.8 * b, 10 * s);
    }

    drawHand(33 * s, isGloved || isJiren, isBack);
    ctx.restore();
  };

  // Articulated Seamless Leg & Sculpted FighterZ Boot
  const drawLeg = (thRot: number, knRot: number, hipX: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, 0);
    ctx.rotate(thRot);
    const isBaggy = !def.armor && !isFrieza && !isCell && !isBroly && !isJiren;
    const legCol = isKidBuu ? '#eef2f8' : isBack ? gi1Dark : gi1;
    const legShadow = isKidBuu ? '#c2ccdf' : gi1Dark;
    const legDeep = isKidBuu ? '#9ba7c2' : gi1Deep;

    drawLimbSeg(55 * s, 15.5 * b, 16.5 * b, 10.6 * b, legCol, legShadow, legDeep, isBaggy ? undefined : gi1Hi, isBaggy, false, true);

    if (isCell) {
      ctx.fillStyle = '#181c26';
      ctx.beginPath();
      ctx.arc(-5 * b, 18 * s, 3.2, 0, Math.PI * 2);
      ctx.arc(5 * b, 34 * s, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if ((form.id === 'mui' || damaged) && isBaggy && !isBack) {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-4, 27 * s); ctx.lineTo(8, 25 * s); ctx.lineTo(6, 36 * s); ctx.lineTo(-5, 34 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    }

    ctx.translate(0, 53 * s);
    ctx.rotate(knRot);

    if (isFrieza) {
      drawLimbSeg(50 * s, 10.6 * b, 11.6 * b, 7.2 * b, skin, skinDark, skinDeep, skinHi, false, true, false);
      ctx.fillStyle = form.id === 'black' ? '#4a148c' : '#7b2cbf';
      ctx.fillRect(-4.5 * b, 12 * s, 9 * b, 18 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      ctx.strokeRect(-4.5 * b, 12 * s, 9 * b, 18 * s);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-6.5 * b, 47 * s); ctx.lineTo(17 * b, 50 * s); ctx.lineTo(14 * b, 56 * s); ctx.lineTo(-7.5 * b, 56 * s);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // Baggy trouser bunch overlapping boot cuff!
      if (isBaggy) {
        ctx.fillStyle = isBack ? legShadow : legCol;
        ctx.beginPath();
        ctx.ellipse(0, 2, 12.6 * b, 6.5 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
      }
      drawLimbSeg(49 * s, 11 * b, 12 * b, 8 * b, isBack ? bootDark : bootCol, bootDark, gi1Deep, isBack ? undefined : bootHi, false, !isBaggy, false);

      // Boot cuff trim + center anime stripe
      ctx.fillStyle = def.armor ? '#f0b83a' : isGogeta ? '#00b0ff' : '#d6a428';
      ctx.fillRect(-10.8 * b, 2 * s, 21.6 * b, 5.2 * s);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      ctx.strokeRect(-10.8 * b, 2 * s, 21.6 * b, 5.2 * s);

      ctx.beginPath();
      ctx.moveTo(1.2 * b, 7.2 * s); ctx.lineTo(1.8 * b, 47 * s);
      ctx.stroke();

      // Sculpted anime boot toe with underside sole shadow
      ctx.beginPath();
      ctx.moveTo(-7.8 * b, 46 * s);
      ctx.lineTo(14 * b, 46 * s);
      ctx.lineTo(20.5 * b, 52.5 * s);
      ctx.lineTo(17 * b, 56.5 * s);
      ctx.lineTo(-8.8 * b, 56.5 * s);
      ctx.closePath();
      ctx.fillStyle = isBack ? bootDark : bootCol;
      ctx.fill();
      ctx.stroke();

      if (def.armor || isVegetto || isGokuBlack) {
        ctx.fillStyle = def.armor ? '#f0b83a' : '#d4dce8';
        ctx.beginPath();
        ctx.moveTo(9 * b, 46 * s); ctx.lineTo(20.5 * b, 52.5 * s); ctx.lineTo(17 * b, 56.5 * s); ctx.lineTo(9 * b, 56.5 * s);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  };

  // === ROOT HIP ORIGIN (Taller heroic 6.5-head FighterZ proportions!) ===
  ctx.save();
  ctx.translate(pose.hipX, -112 * s + pose.hipY);

  // Flowing Gi Belt Ribbons
  if (!def.armor && !isFrieza && !isCell && !isBeerus && !isKidBuu && !isJiren) {
    const sway = Math.sin(pose.time * 9) * 8 + (pose.shout ? -14 : 0);
    ctx.fillStyle = beltCol;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(-5, 3);
    ctx.quadraticCurveTo(-18 + sway * 0.6, 22, -22 + sway, 42);
    ctx.lineTo(-12 + sway, 44);
    ctx.quadraticCurveTo(-8 + sway * 0.4, 24, 1, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Tail (Frieza / SSJ4 / Beerus / Cell)
  if (def.hasTail || isCell) {
    const tailSway = Math.sin(pose.time * 4.2) * 14;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.bezierCurveTo(-48, 18 + tailSway * 0.4, -66, -34 + tailSway, -86, -16 - tailSway * 0.5);
    ctx.stroke();
    ctx.strokeStyle = isFrieza ? skin : isBeerus ? '#9b72c4' : isCell ? '#4caf50' : '#8e2438';
    ctx.lineWidth = 5.8;
    ctx.stroke();
    ctx.restore();
  }

  // 1. Back & Front Articulated Legs
  drawLeg(pose.bThRot, pose.bKnRot, -11 * b, true);
  drawLeg(pose.fThRot, pose.fKnRot, 12 * b, false);

  // Waist Pelvis / Broly Ba-Fur Pelt (bridges leg & torso angle smoothly!)
  ctx.save();
  ctx.rotate(pose.torsoRot * 0.45);
  if (isBroly) {
    ctx.fillStyle = '#538c38';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-22 * b, -7);
    ctx.lineTo(22 * b, -7);
    ctx.lineTo(25 * b, 19);
    ctx.lineTo(14 * b, 14);
    ctx.lineTo(5 * b, 22);
    ctx.lineTo(-4 * b, 15);
    ctx.lineTo(-14 * b, 21);
    ctx.lineTo(-24 * b, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = isKidBuu ? '#eef2f8' : gi1;
    ctx.beginPath();
    ctx.moveTo(-15.5 * b, -4);
    ctx.lineTo(15.5 * b, -4);
    ctx.lineTo(16.8 * b, 12);
    ctx.quadraticCurveTo(0, 16, -16.8 * b, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-15.5 * b, -4); ctx.lineTo(-16.8 * b, 12);
    ctx.moveTo(15.5 * b, -4); ctx.lineTo(16.8 * b, 12);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Torso + Back Gear + Arms + Head
  ctx.save();
  ctx.rotate(pose.torsoRot);

  if (isCell) {
    ctx.fillStyle = '#1b1f29';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-14 * b, -52 * s);
    ctx.lineTo(-58 * b, -8 * s);
    ctx.lineTo(-44 * b, 14 * s);
    ctx.lineTo(-10 * b, -22 * s);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (isTrunks) {
    ctx.save();
    ctx.translate(-12 * b, -50 * s);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#b71c1c';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.7;
    ctx.fillRect(-4.5, -24, 9, 76);
    ctx.strokeRect(-4.5, -24, 9, 76);
    ctx.fillStyle = '#ffd600';
    ctx.fillRect(-10, -28, 20, 5.5);
    ctx.strokeRect(-10, -28, 20, 5.5);
    ctx.restore();
  } else if (isBardock) {
    // Red headband tails trailing dynamically
    const tWave = Math.sin(pose.time * 11) * 7;
    ctx.fillStyle = '#c62828';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14 * b, -94 * s);
    ctx.quadraticCurveTo(-36, -86 * s + tWave, -48, -74 * s + tWave);
    ctx.lineTo(-42, -68 * s + tWave);
    ctx.quadraticCurveTo(-30, -80 * s + tWave, -14 * b, -88 * s);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Back Arm
  drawArm(pose.bShRot, pose.bElRot, -19 * b, -57 * s, true);

  // V-Tapered Heroic Toriyama Torso (64px)
  const tBase = form.ssj4Fur ? form.ssj4Fur : form.shirtless ? skinBase : def.armor ? 0xeef2fa : isJiren ? 0xd5002b : gi1Base;
  const torsoCol = hex(tBase);
  const torsoDark = shadeHex(tBase, 0.74);
  const torsoHi = shadeHex(tBase, 1.15);

  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(-15.5 * b, 0);
    ctx.bezierCurveTo(-22 * b, -26 * s, -30 * b, -46 * s, -29 * b, -64 * s);
    ctx.lineTo(29 * b, -64 * s);
    ctx.bezierCurveTo(30 * b, -46 * s, 22 * b, -26 * s, 15.5 * b, 0);
    ctx.closePath();
  };

  traceTorso();
  ctx.fillStyle = torsoCol;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-15.5 * b, 0);
  ctx.bezierCurveTo(-22 * b, -26 * s, -30 * b, -46 * s, -29 * b, -64 * s);
  ctx.lineTo(-2 * b, -64 * s);
  ctx.lineTo(-1 * b, 0);
  ctx.closePath();
  ctx.fillStyle = torsoDark;
  ctx.fill();

  ctx.fillStyle = torsoHi;
  ctx.beginPath();
  ctx.moveTo(6 * b, -57 * s);
  ctx.lineTo(25 * b, -57 * s);
  ctx.lineTo(19 * b, -34 * s);
  ctx.lineTo(6 * b, -38 * s);
  ctx.closePath();
  ctx.fill();

  if (form.shirtless || form.ssj4Fur) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-22 * b, -50 * s); ctx.quadraticCurveTo(-11 * b, -36 * s, -2 * b, -40 * s);
    ctx.moveTo(24 * b, -50 * s); ctx.quadraticCurveTo(13 * b, -36 * s, 2 * b, -40 * s);
    ctx.moveTo(0, -40 * s); ctx.lineTo(0, -6 * s);
    ctx.moveTo(-9 * b, -28 * s); ctx.lineTo(9 * b, -28 * s);
    ctx.moveTo(-8 * b, -18 * s); ctx.lineTo(8 * b, -18 * s);
    ctx.stroke();

    if (isBroly) {
      ctx.strokeStyle = '#a34a4a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-14 * b, -46 * s); ctx.lineTo(12 * b, -24 * s);
      ctx.stroke();
    }
  } else if (def.armor) {
    // Saiyan Battle Armor chest + gold straps + ribbed abs
    ctx.fillStyle = isBardock ? '#2e5c38' : '#1b3d8a';
    ctx.fillRect(-15.5 * b, -12 * s, 31 * b, 12 * s);
    ctx.fillStyle = isBardock ? '#3d7a4a' : '#f0b83a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.7;
    ctx.fillRect(-19 * b, -64 * s, 9.5, 22 * s);
    ctx.strokeRect(-19 * b, -64 * s, 9.5, 22 * s);
    ctx.fillRect(10 * b, -64 * s, 9.5, 22 * s);
    ctx.strokeRect(10 * b, -64 * s, 9.5, 22 * s);

    ctx.fillStyle = isBardock ? '#22262e' : '#f0b83a';
    ctx.fillRect(-14 * b, -36 * s, 28 * b, 24 * s);
    ctx.strokeRect(-14 * b, -36 * s, 28 * b, 24 * s);
    ctx.beginPath();
    ctx.moveTo(-14 * b, -28 * s); ctx.lineTo(14 * b, -28 * s);
    ctx.moveTo(-14 * b, -20 * s); ctx.lineTo(14 * b, -20 * s);
    ctx.moveTo(0, -36 * s); ctx.lineTo(0, -12 * s);
    ctx.stroke();
  } else if (isFrieza) {
    ctx.fillStyle = form.id === 'black' ? '#4a148c' : '#7b2cbf';
    ctx.beginPath();
    ctx.ellipse(2, -43 * s, 13.5 * b, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(6, -47 * s, 4.5 * b, 2.5 * s, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (isCell) {
    // Cell black carapace pec plates + purple core + spots
    ctx.fillStyle = '#181c26';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-26 * b, -60 * s); ctx.lineTo(26 * b, -60 * s);
    ctx.lineTo(16 * b, -35 * s); ctx.lineTo(-16 * b, -35 * s);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7b2cbf';
    ctx.beginPath(); ctx.ellipse(2, -48 * s, 6, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#181c26';
    ctx.beginPath();
    ctx.arc(-8 * b, -22 * s, 2.8, 0, Math.PI * 2);
    ctx.arc(8 * b, -16 * s, 2.5, 0, Math.PI * 2);
    ctx.arc(2 * b, -27 * s, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (isGogeta) {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-9 * b, -64 * s);
    ctx.lineTo(14 * b, -64 * s);
    ctx.lineTo(8 * b, -10 * s);
    ctx.lineTo(-4 * b, -10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.7; ctx.stroke();
  } else if (isTrunks) {
    ctx.fillStyle = '#141720';
    ctx.fillRect(-5, -60 * s, 15, 52 * s);
    ctx.fillStyle = '#d5002b';
    ctx.beginPath();
    ctx.ellipse(2, -60 * s, 15, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
  } else if (isJiren) {
    // Pride Troopers black V-abdomen over crimson chest
    ctx.fillStyle = '#141720';
    ctx.beginPath();
    ctx.moveTo(-18 * b, -32 * s); ctx.lineTo(0, -18 * s); ctx.lineTo(18 * b, -32 * s);
    ctx.lineTo(15.5 * b, 0); ctx.lineTo(-15.5 * b, 0);
    ctx.closePath();
    ctx.fill();
  } else if (isBeerus) {
    // Gold/teal Egyptian God collar
    ctx.fillStyle = '#ffd600';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(2, -58 * s, 18 * b, 9 * s, 0, 0, Math.PI);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#00b0ff';
    ctx.beginPath();
    ctx.ellipse(2, -59 * s, 12 * b, 5.5 * s, 0, 0, Math.PI);
    ctx.fill();
  } else {
    // Classic Martial Arts Gi V-neck + crisp folds
    ctx.fillStyle = isGokuBlack ? '#12141c' : gi2;
    ctx.beginPath();
    ctx.moveTo(-13 * b, -64 * s);
    ctx.lineTo(4 * b, -32 * s);
    ctx.lineTo(18 * b, -64 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.8; ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-17 * b, -62 * s); ctx.lineTo(3 * b, -28 * s);
    ctx.moveTo(21 * b, -62 * s); ctx.lineTo(5 * b, -28 * s);
    ctx.stroke();

    if (def.id === 'goku' || def.id === 'goku_daima') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(14 * b, -44 * s, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }

  traceTorso();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  if (damaged) {
    ctx.strokeStyle = '#201016';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -48 * s); ctx.lineTo(12, -28 * s);
    ctx.moveTo(10, -50 * s); ctx.lineTo(-6, -30 * s);
    ctx.stroke();
  }

  // Belt / Obi
  ctx.fillStyle = beltCol;
  ctx.fillRect(-16.5 * b, -8.5, 33 * b, 10);
  ctx.fillStyle = beltDark;
  ctx.fillRect(-16.5 * b, -8.5, 12 * b, 10);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-16.5 * b, -8.5, 33 * b, 10);

  // 3. SCULPTED FIGHTERZ HEAD + ANIME FACE + UNIFIED SILHOUETTE HAIR!
  ctx.save();
  ctx.translate(2, -67 * s);
  ctx.rotate(pose.headRot);

  // Contoured Neck + Trapezius collarbones
  ctx.fillStyle = skinDark;
  ctx.beginPath();
  ctx.moveTo(-8.5 * b, 5); ctx.lineTo(-7 * b, -12); ctx.lineTo(7 * b, -12); ctx.lineTo(9.5 * b, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(-7 * b, -12); ctx.lineTo(-8.5 * b, 4);
  ctx.moveTo(7 * b, -12); ctx.lineTo(9.5 * b, 4);
  ctx.stroke();

  // Sleek Toriyama 3/4 Face Profile (clean curved jaw, zero boxy forehead rectangle!)
  const faceCol = isCell ? '#eef2f8' : skin;
  const faceDark = isCell ? '#c5cde0' : skinDark;
  const traceFace = () => {
    ctx.beginPath();
    ctx.moveTo(-13.5, -24);
    ctx.quadraticCurveTo(-14, -12, -2, -2.5);
    ctx.quadraticCurveTo(3.5, 0.5, 8.5, -2);
    ctx.quadraticCurveTo(14.5, -6, 15.5, -16);
    ctx.quadraticCurveTo(16.2, -23, 14.5, -28);
    ctx.arc(1, -26, 14.8, 0, Math.PI, true);
    ctx.closePath();
  };
  traceFace();
  ctx.fillStyle = faceCol;
  ctx.fill();

  ctx.save();
  traceFace();
  ctx.clip();
  // Clean curved cel shadow along back cheek & chin
  ctx.fillStyle = faceDark;
  ctx.beginPath();
  ctx.moveTo(-16, -28);
  ctx.lineTo(-16, 2);
  ctx.lineTo(4, 2);
  ctx.quadraticCurveTo(-3, -11, -3.5, -29);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  traceFace();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.75;
  ctx.stroke();

  // Ear
  ctx.fillStyle = isCell ? '#4caf50' : skin;
  ctx.beginPath();
  if (isPiccolo) {
    ctx.moveTo(-11, -18); ctx.lineTo(-23, -28); ctx.lineTo(-12, -11);
  } else {
    ctx.ellipse(-10.5, -17.5, 3.6, 5.8, -0.15, 0, Math.PI * 2);
  }
  ctx.fill(); ctx.stroke();

  if (isVegetto || isGokuBlack) {
    ctx.fillStyle = isGokuBlack ? '#76ff03' : '#ffd600';
    ctx.beginPath(); ctx.arc(-10.5, -10, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Cell's iconic purple cheek lines + green face mask trim!
  if (isCell) {
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.moveTo(-13.5, -25); ctx.lineTo(15, -25); ctx.lineTo(14.5, -31); ctx.lineTo(-12, -31);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7b2cbf';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(-3, -7);
    ctx.moveTo(11, -16); ctx.lineTo(12, -8);
    ctx.stroke();
  }

  // Fierce FighterZ Almond Eyes
  const drawFighterZEye = (ex: number, ey: number, ew: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + ew, ey - 3.0);
    ctx.lineTo(ex + ew * 0.96, ey + 2.6);
    ctx.lineTo(ex + 1.2, ey + 3.0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = eyeCol;
    ctx.fillRect(ex + ew * 0.42, ey - 1.8, 2.9, 4.1);
    ctx.fillStyle = ink;
    ctx.fillRect(ex + ew * 0.52, ey - 0.7, 1.4, 1.8);

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(ex - 0.8, ey - 0.2);
    ctx.lineTo(ex + ew + 1.1, ey - 3.9);
    ctx.stroke();
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(ex + 1, ey + 3.0); ctx.lineTo(ex + ew * 0.96, ey + 2.6);
    ctx.stroke();
  };

  drawFighterZEye(-0.5, -18.8, 8.0);
  drawFighterZEye(9.4, -18.8, 6.4);

  if (form.hairMode === 'ssj3') {
    ctx.fillStyle = skinDark;
    ctx.beginPath();
    ctx.moveTo(-2, -23.5); ctx.lineTo(15.5, -24.5); ctx.lineTo(15, -21); ctx.lineTo(-1.5, -20.5);
    ctx.closePath(); ctx.fill();
  } else if (isBardock) {
    ctx.fillStyle = '#c62828';
    ctx.fillRect(-13.5, -28, 29, 5);
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    ctx.strokeRect(-13.5, -28, 29, 5);
    ctx.strokeStyle = '#8b2635';
    ctx.beginPath(); ctx.moveTo(-1.5, -15.5); ctx.lineTo(3, -9.5); ctx.stroke();
  }

  // Sharp Anime Nose
  ctx.fillStyle = faceDark;
  ctx.beginPath(); ctx.moveTo(8.2, -15.2); ctx.lineTo(12.2, -11); ctx.lineTo(7.8, -11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.moveTo(8.2, -15.2); ctx.lineTo(12.0, -11); ctx.lineTo(8.2, -11); ctx.stroke();

  if (isFrieza) {
    ctx.strokeStyle = form.id === 'black' ? '#4a148c' : '#7b2cbf';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-1.5, -13.5); ctx.lineTo(1, -5.5); ctx.stroke();
  }

  // Mouth (Battle Cry vs Smirk)
  if (pose.shout) {
    ctx.fillStyle = '#5a0e1a';
    ctx.beginPath();
    ctx.moveTo(3.5, -7.8); ctx.lineTo(12.2, -9.0); ctx.lineTo(10.8, -3.2); ctx.lineTo(4.4, -3.6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(4.6, -8.2, 6.8, 1.8);
    ctx.strokeStyle = ink; ctx.lineWidth = 1.35; ctx.stroke();
  } else {
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(4.2, -6.6); ctx.quadraticCurveTo(8.2, -7.0, 12.0, -8.2); ctx.stroke();
  }

  // UNIFIED CONTINUOUS ANIME HAIR SILHOUETTE (Zero floating paper triangles!)
  const drawUnifiedHair = (
    crownPts: [number, number][],
    bangs: [number, number, number, number, number][],
    col = hairCol,
    sh = hairDark,
    hi = hairHi
  ) => {
    const traceCrown = () => {
      ctx.beginPath();
      crownPts.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    };

    traceCrown();
    ctx.fillStyle = col;
    ctx.fill();

    // Inner cel shadow & glossy anime highlight inside unified silhouette
    ctx.save();
    traceCrown();
    ctx.clip();
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(-80, -120);
    ctx.lineTo(-2, -120);
    ctx.quadraticCurveTo(-8, -42, 4, 40);
    ctx.lineTo(-80, 40);
    ctx.closePath();
    ctx.fill();

    if (isTransformed) {
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.moveTo(-4, -52);
      ctx.quadraticCurveTo(8, -68, 28, -50);
      ctx.quadraticCurveTo(10, -56, -4, -44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Single crisp outer anime ink contour
    traceCrown();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle interior hair lock strokes (no closed boxes!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.15;
    for (let i = 2; i < crownPts.length - 3; i += 2) {
      const [vx, vy] = crownPts[i];
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx * 0.45, vy * 0.45 - 12);
      ctx.stroke();
    }

    // Tapered front bangs overlapping forehead smoothly
    for (const [bx, by, tx, ty, w] of bangs) {
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, by);
      ctx.quadraticCurveTo((bx + tx) * 0.5 - w * 0.18, (by + ty) * 0.5, tx, ty);
      ctx.quadraticCurveTo((bx + tx) * 0.5 + w * 0.22, (by + ty) * 0.5, bx + w * 0.5, by);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.45;
      ctx.stroke();
    }
  };

  const hm = form.hairMode;
  if (hm === 'frieza') {
    ctx.fillStyle = form.id === 'black' ? '#252938' : '#7b2cbf';
    ctx.beginPath(); ctx.arc(1, -27, 13.8, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.65; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath(); ctx.ellipse(4, -34, 4.5, 1.8, 0.3, 0, Math.PI * 2); ctx.fill();
  } else if (isCell) {
    drawUnifiedHair(
      [[-13, -24], [-18, -46], [-21, -67], [-7, -44], [1, -43], [16, -65], [17, -42], [14, -24], [6, -28], [-4, -28]],
      [],
      '#1b1f29', '#0c0e14', '#3d455c'
    );
    ctx.fillStyle = '#4caf50';
    ctx.beginPath(); ctx.arc(0, -32, 7.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (isKidBuu) {
    ctx.strokeStyle = ink; ctx.lineWidth = 9.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -35); ctx.bezierCurveTo(-15, -60, -32, -52, -36, -30); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.8; ctx.stroke();
  } else if (isBeerus) {
    drawUnifiedHair(
      [[-12, -26], [-18, -74], [-4, -40], [5, -40], [17, -72], [13, -26]],
      [],
      '#9b72c4', '#724e99', '#bfa0df'
    );
  } else if (hm === 'piccolo') {
    drawUnifiedHair(
      [[-5, -35], [-10, -51], [-1, -35]],
      [[6, -35, 12, -51, 3.2]],
      skin, skinDark, skinHi
    );
  } else if (hm !== 'bald') {
    if (hm === 'ssj3') {
      drawUnifiedHair(
        [
          [-12, -16], [-34, 24], [-42, 42], [-25, 42], [-18, 52], [-10, 32],
          [-24, -42], [-26, -74], [-7, -48], [6, -76], [13, -46], [26, -58], [14, -24], [5, -24]
        ],
        [[13, -26, 17, -11, 6.8], [6, -26, 11, -13, 5.5]]
      );
    } else if (hm === 'beast') {
      drawUnifiedHair(
        [
          [-13, -18], [-32, -28], [-19, -36], [-38, -62], [-14, -48], [-22, -92],
          [0, -52], [10, -84], [12, -46], [26, -64], [14, -24], [4, -25]
        ],
        [[12, -26, 17, -8, 8.0]]
      );
    } else if (hm === 'ssj4') {
      drawUnifiedHair(
        [
          [-13, -16], [-30, 8], [-18, -14], [-32, -42], [-15, -38], [-22, -70],
          [-2, -46], [14, -68], [13, -42], [24, -36], [14, -24], [4, -24]
        ],
        [[12, -26, 18, -11, 7.0], [5, -26, 9, -13, 5.5]]
      );
    } else if (isVegeta || isVegetto) {
      // FighterZ Vegeta M-Widow Peak Flame Crown (exact silhouette from user's reference!)
      const h = hm === 'ssj2' ? 1.15 : 1.0;
      drawUnifiedHair(
        [
          [-13, -18], [-23, -38], [-14, -42], [-22, -62 * h], [-8, -50], [-8, -82 * h],
          [2, -52], [11, -78 * h], [12, -48], [21, -58 * h], [14.5, -24], [8, -28], [2, -21], [-5, -27]
        ],
        isVegetto ? [[12, -25, 17, -11, 6.2], [5, -25, 10, -13, 5.5]] : []
      );
    } else if (isTrunks) {
      // Trunks Layered Center-Parted Crown + Sweeping Forehead Locks!
      drawUnifiedHair(
        [
          [-13, -18], [-25, -26], [-18, -40], [-26, -50], [-10, -44], [-10, -64],
          [1, -46], [13, -62], [14, -42], [24, -38], [14, -24], [4, -25]
        ],
        [[11, -26, 17, -10, 7.5], [3, -26, -1, -11, 7.0]]
      );
    } else {
      // Goku / Gohan / Broly / Goku Black Multi-Lock Swept FighterZ Crown!
      const h = hm === 'ssj2' ? 1.15 : hm === 'spiky' ? 1.08 : 1.0;
      drawUnifiedHair(
        [
          [-13, -11], [-33, -19], [-20, -31], [-34, -48 * h], [-15, -42], [-15, -72 * h],
          [-1, -47], [11, -70 * h], [12, -44], [27, -46 * h], [16, -32], [25, -26], [14, -23], [4, -25]
        ],
        hm === 'ssj2'
          ? [[12, -26, 17, -11, 6.5]]
          : [[12, -26, 17, -11, 6.2], [5, -26, 10, -13, 5.6]]
      );
    }
  }

  ctx.restore(); // end head

  // Front Arm
  drawArm(pose.fShRot, pose.fElRot, 18 * b, -57 * s, false);

  ctx.restore(); // end torso
  ctx.restore(); // end hip
}
