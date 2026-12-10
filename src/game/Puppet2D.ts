import { FighterDef3D, Form3D } from './Roster3D';
import { ArticulatedSpriteRig, RigPart } from './SpriteEngine2D';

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

interface PoseParams {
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
  // Extra offsets for sliced HD image rig
  fArmScaleX: number;
  bArmOffX: number;
  fArmOffX: number;
  shout: boolean;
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
  time: number
): PoseParams {
  const p = actionDur > 0 ? Math.sin(Math.min(1, stateTimer / actionDur) * Math.PI) : 0;
  const rawP = actionDur > 0 ? Math.min(1, stateTimer / actionDur) : 0;

  const pose: PoseParams = {
    hipX: 0,
    hipY: Math.sin(time * 4.5) * 2.5,
    torsoRot: 0.04,
    headRot: -0.02,
    bShRot: -0.55 + Math.sin(time * 4.5) * 0.04,
    bElRot: -1.15,
    fShRot: 0.45 - Math.sin(time * 4.5) * 0.04,
    fElRot: -1.35,
    bThRot: 0.24,
    bKnRot: 0.2,
    fThRot: -0.34,
    fKnRot: 0.48,
    fArmScaleX: 1,
    bArmOffX: 0,
    fArmOffX: 0,
    shout: false
  };

  switch (state) {
    case 'walk': {
      const w = Math.sin(time * 16);
      pose.hipY = -Math.abs(w) * 7;
      pose.torsoRot = 0.22;
      pose.headRot = -0.18;
      pose.bThRot = w * 0.65;
      pose.bKnRot = Math.max(0.12, -w * 0.7);
      pose.fThRot = -w * 0.65;
      pose.fKnRot = Math.max(0.12, w * 0.7);
      pose.bShRot = -w * 0.45 - 0.35;
      pose.fShRot = w * 0.45 + 0.35;
      break;
    }
    case 'crouch': {
      pose.hipY = 34;
      pose.torsoRot = 0.28;
      pose.headRot = -0.22;
      pose.bThRot = 0.55;
      pose.bKnRot = 0.9;
      pose.fThRot = -0.75;
      pose.fKnRot = 1.15;
      break;
    }
    case 'jump': {
      pose.hipY = -10;
      pose.torsoRot = 0.16;
      pose.fThRot = -0.85;
      pose.fKnRot = 1.15;
      pose.bThRot = 0.35;
      pose.bKnRot = 0.65;
      pose.bShRot = -0.8;
      pose.fShRot = 0.75;
      break;
    }
    case 'superdash': {
      // Iconic Horizontal DBZ Flight Pose!
      pose.hipY = -12;
      pose.torsoRot = 1.08;
      pose.headRot = -0.88;
      pose.bShRot = 0.55;
      pose.bElRot = -0.2;
      pose.fShRot = -1.65;
      pose.fElRot = -0.1;
      pose.fArmOffX = 16;
      pose.bThRot = 0.35;
      pose.bKnRot = 0.12;
      pose.fThRot = -0.15;
      pose.fKnRot = 0.75;
      pose.shout = true;
      break;
    }
    case 'charge': {
      // Dramatic Ki Charging crouch + arms pulled back + vibrating aura!
      pose.hipX = (Math.random() - 0.5) * 5;
      pose.hipY = 22 + (Math.random() - 0.5) * 3;
      pose.torsoRot = -0.16;
      pose.headRot = -0.12;
      pose.bShRot = 0.62 + Math.sin(time * 48) * 0.06;
      pose.bElRot = -1.2;
      pose.bArmOffX = -10;
      pose.fShRot = -0.58 - Math.sin(time * 48) * 0.06;
      pose.fElRot = -1.2;
      pose.fArmOffX = 8;
      pose.bThRot = 0.45;
      pose.bKnRot = 0.62;
      pose.fThRot = -0.52;
      pose.fKnRot = 0.75;
      pose.shout = true;
      break;
    }
    case 'light1': {
      // Crisp Front Jab!
      pose.torsoRot = 0.24 * p;
      pose.headRot = -0.18 * p;
      pose.fShRot = -1.48 * p + 0.45 * (1 - p);
      pose.fElRot = -0.08 * p - 1.3 * (1 - p);
      pose.fArmScaleX = 1 + 0.28 * p;
      pose.fArmOffX = 24 * p;
      pose.bShRot = 0.35 * p;
      break;
    }
    case 'light2': {
      // Heavy Rear Cross Punch!
      pose.torsoRot = 0.32 * p;
      pose.headRot = -0.22 * p;
      pose.bShRot = -1.55 * p - 0.45 * (1 - p);
      pose.bElRot = -0.06 * p - 1.15 * (1 - p);
      pose.bArmOffX = 36 * p;
      pose.fShRot = 0.55 * p;
      pose.shout = true;
      break;
    }
    case 'light3':
    case 'light4': {
      // High Flying Snap Kick!
      pose.torsoRot = -0.36 * p;
      pose.headRot = 0.26 * p;
      pose.fThRot = -1.62 * p - 0.3 * (1 - p);
      pose.fKnRot = 0.08;
      pose.bThRot = 0.35;
      pose.bKnRot = 0.25;
      pose.bShRot = 0.65 * p;
      pose.fShRot = -0.55 * p;
      pose.shout = true;
      break;
    }
    case 'heavy': {
      // Rising 2H Uppercut Launcher!
      pose.hipY = -22 * p;
      pose.torsoRot = -0.24 * p;
      pose.headRot = 0.1 * p;
      pose.fShRot = -2.35 * p;
      pose.fElRot = -0.2;
      pose.fArmOffX = 18 * p;
      pose.bShRot = 0.45;
      pose.fThRot = -0.55 * p;
      pose.fKnRot = 0.85 * p;
      pose.shout = true;
      break;
    }
    case 'kiblast': {
      pose.torsoRot = 0.12;
      pose.fShRot = -1.45;
      pose.fElRot = -0.05;
      pose.fArmOffX = 20;
      break;
    }
    case 'beamCharge': {
      // Iconic Kamehameha / Galick Gun cupped hands at back hip!
      pose.hipY = 16;
      pose.torsoRot = -0.18;
      pose.headRot = 0.15;
      pose.bShRot = 0.55;
      pose.bElRot = -0.95;
      pose.bArmOffX = -16;
      pose.fShRot = 0.72;
      pose.fElRot = -1.1;
      pose.fArmOffX = -28;
      pose.bThRot = 0.42;
      pose.bKnRot = 0.45;
      pose.fThRot = -0.48;
      pose.fKnRot = 0.65;
      pose.shout = true;
      break;
    }
    case 'beamFire': {
      pose.hipY = 10;
      pose.torsoRot = 0.24;
      pose.headRot = -0.18;
      pose.bShRot = -1.52;
      pose.bElRot = -0.05;
      pose.bArmOffX = 24;
      pose.fShRot = -1.46;
      pose.fElRot = -0.08;
      pose.fArmOffX = 22;
      pose.shout = true;
      break;
    }
    case 'rush': {
      const fl = Math.sin(time * 42);
      pose.torsoRot = 0.28;
      pose.headRot = -0.2;
      pose.fShRot = fl > 0 ? -1.55 : 0.2;
      pose.fElRot = fl > 0 ? -0.08 : -1.2;
      pose.fArmOffX = fl > 0 ? 26 : 0;
      pose.bShRot = fl < 0 ? -1.55 : 0.2;
      pose.bElRot = fl < 0 ? -0.08 : -1.2;
      pose.bArmOffX = fl < 0 ? 28 : 0;
      pose.shout = true;
      break;
    }
    case 'ultimate': {
      pose.shout = true;
      if (rawP < 0.5) {
        pose.torsoRot = -0.18;
        pose.bShRot = -2.65;
        pose.bElRot = -0.15;
        pose.fShRot = -2.55;
        pose.fElRot = -0.15;
      } else {
        pose.torsoRot = 0.22;
        pose.bShRot = -1.5;
        pose.bElRot = -0.06;
        pose.fShRot = -1.48;
        pose.fElRot = -0.06;
      }
      break;
    }
    case 'transform': {
      pose.shout = true;
      pose.hipX = (Math.random() - 0.5) * 6;
      if (rawP < 0.48) {
        pose.hipY = 26;
        pose.torsoRot = 0.24;
        pose.bShRot = 0.35;
        pose.fShRot = -0.35;
        pose.bThRot = 0.5;
        pose.bKnRot = 0.8;
        pose.fThRot = -0.55;
        pose.fKnRot = 0.85;
      } else {
        pose.hipY = -6;
        pose.torsoRot = -0.24;
        pose.headRot = -0.24;
        pose.bShRot = 0.78;
        pose.bElRot = -0.95;
        pose.bArmOffX = -14;
        pose.fShRot = -0.78;
        pose.fElRot = -0.95;
        pose.fArmOffX = 14;
      }
      break;
    }
    case 'guard': {
      pose.hipY = 14;
      pose.torsoRot = 0.08;
      pose.bShRot = -1.05;
      pose.bElRot = -1.45;
      pose.fShRot = -0.95;
      pose.fElRot = -1.48;
      break;
    }
    case 'hit':
    case 'knockdown': {
      pose.torsoRot = state === 'knockdown' ? -0.95 : -0.4;
      pose.headRot = -0.25;
      pose.bShRot = 0.55;
      pose.fShRot = 0.65;
      pose.shout = true;
      break;
    }
  }
  return pose;
}

/**
 * Draws a sliced HD Anime Sprite Rig with real rotating/extending limbs!
 */
export function drawSlicedAnimeRig(
  ctx: CanvasRenderingContext2D,
  rig: ArticulatedSpriteRig,
  def: FighterDef3D,
  pose: PoseParams,
  state: PuppetAnimState
): void {
  const targetH = 238 * def.scale;
  const targetW = targetH * (rig.w / rig.h);
  const ox = -targetW / 2;
  const oy = -targetH;

  const drawPart = (
    part: RigPart,
    rot: number,
    offX = 0,
    offY = 0,
    scaleX = 1,
    scaleY = 1
  ) => {
    const px = ox + part.pivotX * targetW + offX;
    const py = oy + part.pivotY * targetH + offY;
    const dx = (part.offX - part.pivotX) * targetW;
    const dy = (part.offY - part.pivotY) * targetH;
    const dw = part.wNorm * targetW;
    const dh = part.hNorm * targetH;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);
    ctx.drawImage(part.canvas, dx, dy, dw, dh);
    ctx.restore();
  };

  // Whole-body pivot around waist/hips so Super Dash flies horizontally!
  const hipPx = ox + rig.torso.pivotX * targetW;
  const hipPy = oy + rig.torso.pivotY * targetH;

  ctx.save();
  ctx.translate(pose.hipX, pose.hipY);

  // If flying/superdash, tilt whole lower+upper body around hips
  const flyTilt = state === 'superdash' ? 0.85 : 0;
  if (flyTilt !== 0) {
    ctx.translate(hipPx, hipPy);
    ctx.rotate(flyTilt);
    ctx.translate(-hipPx, -hipPy);
  }

  // 1. Back Leg
  drawPart(rig.backLeg, pose.bThRot * 0.85);

  // 2. Front Leg
  drawPart(rig.frontLeg, pose.fThRot * 0.9);

  // 3. Upper Body Group (pivoted at hips for punches, kicks, charging!)
  ctx.save();
  ctx.translate(hipPx, hipPy);
  ctx.rotate(pose.torsoRot - flyTilt * 0.4);
  ctx.translate(-hipPx, -hipPy);

  // Back Arm (pivoted at back shoulder — swings forward for light2 / beamFire, back for charge!)
  const bArmRot =
    state === 'light2' || state === 'beamFire' || state === 'rush'
      ? pose.bShRot * 0.72
      : state === 'charge' || state === 'transform'
        ? -0.35
        : pose.bShRot * 0.35 + 0.2;
  drawPart(rig.backArm, bArmRot, pose.bArmOffX, 0);

  // Torso
  drawPart(rig.torso, 0);

  // Head (counter-rotates so eyes stay locked onto enemy!)
  drawPart(rig.head, pose.headRot);

  // Front Arm (pivoted at front shoulder — swings forward for light1 / superdash, up for 2H, back for charge!)
  const fArmRot =
    state === 'light1'
      ? 0.78
      : state === 'heavy' || state === 'ultimate'
        ? -0.82
        : state === 'charge'
          ? 0.52
          : state === 'beamCharge'
            ? 0.95
            : state === 'beamFire' || state === 'kiblast'
              ? 0.65
              : (pose.fShRot - 0.45) * 0.45;
  drawPart(rig.frontArm, fArmRot, pose.fArmOffX, 0, pose.fArmScaleX, 1);

  ctx.restore();
  ctx.restore();
}

/**
 * Fallback High-Craft 2D Anime Cel-Shaded Articulated Rig
 * Used for characters without their own external HD sprite file yet (e.g. Goku Base/SSJ, Frieza, Piccolo, Gohan, Broly)
 * Features proper Toriyama anatomy, 2-tone cel shading, curved anime hair per form, and full 12-joint limb animation!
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

  const skin =
    def.id === 'frieza'
      ? form.id === 'golden' ? '#f5c518' : form.id === 'black' ? '#252938' : '#eef1f8'
      : def.id === 'piccolo' && form.id === 'orange'
        ? '#ff8a1f'
        : hex(def.skin);
  const skinDark =
    def.id === 'frieza'
      ? form.id === 'golden' ? '#b8860b' : form.id === 'black' ? '#141722' : '#c5cde0'
      : def.id === 'piccolo' && form.id === 'orange'
        ? '#cc5800'
        : shadeHex(def.skin, 0.76);

  const gi1 = def.id === 'frieza' ? skin : hex(def.giPrimary);
  const gi1Dark = def.id === 'frieza' ? skinDark : shadeHex(def.giPrimary, 0.72);
  const gi2 = hex(def.giSecondary);
  const beltCol = hex(def.belt);
  const bootCol = def.id === 'frieza' ? skin : hex(def.boots);
  const hairCol = hex(form.hairColor);
  const hairDark = shadeHex(form.hairColor, 0.68);
  const eyeCol = hex(form.eyeColor);

  const drawLimb = (
    len: number,
    rTop: number,
    rBot: number,
    fill: string,
    shadow: string
  ) => {
    ctx.beginPath();
    ctx.moveTo(-rTop, 0);
    ctx.quadraticCurveTo(-rTop * 1.12, len * 0.45, -rBot, len);
    ctx.lineTo(rBot, len);
    ctx.quadraticCurveTo(rTop * 1.12, len * 0.45, rTop, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // Cel-shaded back half
    ctx.beginPath();
    ctx.moveTo(-rTop, 0);
    ctx.quadraticCurveTo(-rTop * 1.12, len * 0.45, -rBot, len);
    ctx.lineTo(0, len);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = shadow;
    ctx.fill();

    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-rTop, 0);
    ctx.quadraticCurveTo(-rTop * 1.12, len * 0.45, -rBot, len);
    ctx.lineTo(rBot, len);
    ctx.quadraticCurveTo(rTop * 1.12, len * 0.45, rTop, 0);
    ctx.closePath();
    ctx.stroke();
  };

  const drawArm = (shRot: number, elRot: number, shX: number, shY: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(shRot);
    const armFill = def.armor ? gi1 : skin;
    const armShadow = def.armor ? gi1Dark : skinDark;
    // Shoulder deltoid
    ctx.beginPath();
    ctx.arc(0, 0, 12 * b, 0, Math.PI * 2);
    ctx.fillStyle = isBack ? armShadow : armFill;
    ctx.fill();
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Upper arm
    drawLimb(36 * s, 10.5 * b, 8.5 * b, armFill, armShadow);

    ctx.translate(0, 34 * s);
    ctx.rotate(elRot);
    // Forearm (gloved if Saiyan armor!)
    drawLimb(34 * s, 9.2 * b, 7 * b, def.armor ? '#eef2f8' : armFill, def.armor ? '#c8d0e4' : armShadow);
    // Wristband
    if (!def.armor && def.hairStyle !== 'frieza') {
      ctx.fillStyle = gi2;
      ctx.fillRect(-7.5 * b, 22 * s, 15 * b, 9 * s);
      ctx.strokeRect(-7.5 * b, 22 * s, 15 * b, 9 * s);
    }
    // Fist
    ctx.beginPath();
    ctx.ellipse(0, 37 * s, 8.5 * b, 9.5 * b, 0, 0, Math.PI * 2);
    ctx.fillStyle = def.armor ? '#eef2f8' : armFill;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  const drawLeg = (thRot: number, knRot: number, hipX: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, 0);
    ctx.rotate(thRot);
    drawLimb(48 * s, 15 * b, 11 * b, isBack ? gi1Dark : gi1, gi1Dark);

    ctx.translate(0, 46 * s);
    ctx.rotate(knRot);
    const bootDark = def.id === 'frieza' ? skinDark : shadeHex(def.boots, 0.74);
    drawLimb(45 * s, 11.5 * b, 8.5 * b, bootCol, bootDark);
    // Boot yellow cuff
    ctx.fillStyle = '#f0b83a';
    ctx.fillRect(-10.5 * b, 1 * s, 21 * b, 6 * s);
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10.5 * b, 1 * s, 21 * b, 6 * s);
    // Boot foot
    ctx.beginPath();
    ctx.moveTo(-8 * b, 43 * s);
    ctx.lineTo(18 * b, 43 * s);
    ctx.quadraticCurveTo(22 * b, 51 * s, 16 * b, 52 * s);
    ctx.lineTo(-9 * b, 52 * s);
    ctx.closePath();
    ctx.fillStyle = bootCol;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  ctx.save();
  ctx.translate(pose.hipX, -98 * s + pose.hipY);

  // Tail (Frieza / SSJ4 / Kid Buu)
  if (def.hasTail) {
    ctx.save();
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.bezierCurveTo(-45, 10, -58, -32, -74, -18);
    ctx.stroke();
    ctx.strokeStyle = def.id === 'frieza' ? skin : '#8e2438';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  }

  // 1. Back Leg & Front Leg
  drawLeg(pose.bThRot, pose.bKnRot, -11 * b, true);
  drawLeg(pose.fThRot, pose.fKnRot, 12 * b, false);

  // Pelvis / Belt
  ctx.fillStyle = gi1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21 * b, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 2. Torso + Head + Arms
  ctx.save();
  ctx.rotate(pose.torsoRot);

  // Back Arm
  drawArm(pose.bShRot, pose.bElRot, -16 * b, -52 * s, true);

  // Muscular V-Taper Torso
  const torsoCol = form.ssj4Fur ? hex(form.ssj4Fur) : form.shirtless ? skin : def.armor ? '#eef2f8' : gi1;
  const torsoDark = shadeHex(
    form.ssj4Fur ? form.ssj4Fur : form.shirtless ? def.skin : def.armor ? 0xeef2f8 : def.giPrimary,
    0.76
  );

  ctx.beginPath();
  ctx.moveTo(-16 * b, 0);
  ctx.quadraticCurveTo(-24 * b, -30 * s, -27 * b, -56 * s);
  ctx.lineTo(27 * b, -56 * s);
  ctx.quadraticCurveTo(24 * b, -30 * s, 16 * b, 0);
  ctx.closePath();
  ctx.fillStyle = torsoCol;
  ctx.fill();
  // Cel-shadow left side of torso
  ctx.beginPath();
  ctx.moveTo(-16 * b, 0);
  ctx.quadraticCurveTo(-24 * b, -30 * s, -27 * b, -56 * s);
  ctx.lineTo(0, -56 * s);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = torsoDark;
  ctx.fill();
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-16 * b, 0);
  ctx.quadraticCurveTo(-24 * b, -30 * s, -27 * b, -56 * s);
  ctx.lineTo(27 * b, -56 * s);
  ctx.quadraticCurveTo(24 * b, -30 * s, 16 * b, 0);
  ctx.closePath();
  ctx.stroke();

  // Armor / Gi V-neck / Shirtless abs details
  if (def.armor) {
    ctx.fillStyle = '#f0b83a';
    ctx.fillRect(-14 * b, -56 * s, 10, 18 * s);
    ctx.fillRect(6 * b, -56 * s, 10, 18 * s);
    ctx.fillRect(-13 * b, -34 * s, 26 * b, 24 * s);
    ctx.strokeRect(-13 * b, -34 * s, 26 * b, 24 * s);
  } else if (!form.shirtless && !form.ssj4Fur && def.id !== 'frieza') {
    ctx.fillStyle = gi2;
    ctx.beginPath();
    ctx.moveTo(-12 * b, -56 * s);
    ctx.lineTo(2 * b, -32 * s);
    ctx.lineTo(16 * b, -56 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Battle damage scuff lines on chest when HP < 50%
  if (damaged) {
    ctx.strokeStyle = '#1d1014';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -42 * s); ctx.lineTo(10, -28 * s);
    ctx.moveTo(8, -44 * s); ctx.lineTo(-4, -30 * s);
    ctx.stroke();
  }

  // Belt & Sash
  ctx.fillStyle = beltCol;
  ctx.fillRect(-17 * b, -8, 34 * b, 10);
  ctx.strokeRect(-17 * b, -8, 34 * b, 10);

  // 3. Head + Anime Face + Sculpted DBZ Hair!
  ctx.save();
  ctx.translate(2, -62 * s);
  ctx.rotate(pose.headRot);

  // Neck
  ctx.fillStyle = skinDark;
  ctx.fillRect(-7, -10, 14, 16);
  ctx.strokeRect(-7, -10, 14, 16);

  // Head & Chin contour
  ctx.beginPath();
  ctx.moveTo(-16, -28);
  ctx.quadraticCurveTo(-18, -8, 2, -2);
  ctx.quadraticCurveTo(18, -6, 18, -28);
  ctx.arc(0, -28, 17.5, 0, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = '#090b12';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Sharp FighterZ Eyes (facing right!)
  const drawEye = (ex: number, ey: number, ew: number) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + ew, ey - 3.5);
    ctx.lineTo(ex + ew, ey + 3);
    ctx.lineTo(ex + 1, ey + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.fillRect(ex + ew * 0.45, ey - 2, 3.2, 4.5);
    // Stern brow
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - 1, ey - 1);
    ctx.lineTo(ex + ew + 1, ey - 5);
    ctx.stroke();
  };
  drawEye(-2, -21, 9);
  drawEye(10, -21, 7.5);

  // Mouth (grimace vs battle shout!)
  if (pose.shout) {
    ctx.fillStyle = '#5a0e1a';
    ctx.beginPath();
    ctx.ellipse(9, -10, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(4, -10);
    ctx.lineTo(13, -11);
    ctx.stroke();
  }

  // Sculpted Curved DBZ Hair by Character & Form!
  const spike = (x0: number, y0: number, tipX: number, tipY: number, wBase: number, col = hairCol, sh = hairDark) => {
    ctx.beginPath();
    ctx.moveTo(x0 - wBase * 0.5, y0);
    ctx.quadraticCurveTo((x0 + tipX) * 0.5 - wBase * 0.35, (y0 + tipY) * 0.5, tipX, tipY);
    ctx.quadraticCurveTo((x0 + tipX) * 0.5 + wBase * 0.35, (y0 + tipY) * 0.5, x0 + wBase * 0.5, y0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(x0 - wBase * 0.5, y0);
    ctx.quadraticCurveTo((x0 + tipX) * 0.5 - wBase * 0.35, (y0 + tipY) * 0.5, tipX, tipY);
    ctx.lineTo(x0, y0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0 - wBase * 0.5, y0);
    ctx.quadraticCurveTo((x0 + tipX) * 0.5 - wBase * 0.35, (y0 + tipY) * 0.5, tipX, tipY);
    ctx.quadraticCurveTo((x0 + tipX) * 0.5 + wBase * 0.35, (y0 + tipY) * 0.5, x0 + wBase * 0.5, y0);
    ctx.stroke();
  };

  const hm = form.hairMode;
  if (hm === 'frieza') {
    ctx.fillStyle = hairCol;
    ctx.beginPath();
    ctx.arc(-1, -33, 15.5, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  } else if (hm === 'piccolo') {
    spike(-4, -40, -10, -56, 4, skin, skinDark);
    spike(6, -40, 12, -56, 4, skin, skinDark);
  } else if (hm !== 'bald') {
    if (hm === 'ssj3') {
      // Huge cascading golden SSJ3 mane down the back!
      spike(-12, -32, -48, 28, 24);
      spike(-8, -36, -38, 42, 22);
      spike(-4, -38, -22, 46, 20);
      spike(-2, -40, -18, -76, 18);
      spike(6, -40, 20, -72, 16);
      spike(14, -34, 18, -14, 7);
    } else if (hm === 'beast') {
      spike(-4, -40, -28, -96, 22);
      spike(4, -40, 18, -88, 20);
      spike(-12, -34, -42, -74, 18);
      spike(14, -32, 22, -10, 8);
    } else if (hm === 'ssj4') {
      spike(-10, -30, -34, 6, 20);
      spike(-6, -38, -26, -74, 18);
      spike(4, -40, 18, -72, 16);
      spike(12, -34, 24, -14, 8);
    } else if (def.hairStyle === 'vegeta') {
      const h = hm === 'ssj2' ? 1.2 : 1.0;
      spike(-6, -38, -16, -82 * h, 18);
      spike(2, -39, 4, -86 * h, 17);
      spike(10, -36, 18, -74 * h, 14);
      spike(-14, -32, -28, -58, 14);
    } else {
      // Iconic Goku / Gohan / Trunks flared DBZ spikes!
      const h = hm === 'ssj2' ? 1.24 : hm === 'spiky' ? 1.12 : 1.0;
      spike(-12, -30, -40, -28, 16);
      spike(-12, -36, -36, -56 * h, 17);
      spike(-2, -40, -14, -80 * h, 18);
      spike(8, -38, 22, -72 * h, 16);
      spike(14, -32, 34, -42, 12);
      // Forehead bangs
      spike(14, -32, 19, -16, 6);
      if (hm !== 'ssj2') spike(8, -33, 12, -18, 5.5);
    }
  }

  ctx.restore(); // end head

  // Front Arm
  drawArm(pose.fShRot, pose.fElRot, 16 * b, -52 * s, false);

  ctx.restore(); // end torso
  ctx.restore(); // end hip
}
