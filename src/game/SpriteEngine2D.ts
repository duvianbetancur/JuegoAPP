import { FighterDef3D, Form3D } from './Roster3D';

export interface RigPart {
  canvas: HTMLCanvasElement;
  pivotX: number;
  pivotY: number;
  offX: number;
  offY: number;
  wNorm: number;
  hNorm: number;
}

export interface ArticulatedSpriteRig {
  w: number;
  h: number;
  full: HTMLCanvasElement;
  head: RigPart;
  torso: RigPart;
  backArm: RigPart;
  frontArm: RigPart;
  backLeg: RigPart;
  frontLeg: RigPart;
}

const rawImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const rigCache = new Map<string, ArticulatedSpriteRig>();

function loadRawImage(url: string): Promise<HTMLImageElement | null> {
  if (rawImageCache.has(url)) return rawImageCache.get(url)!;
  const p = new Promise<HTMLImageElement | null>(resolve => {
    const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> }).__EMBEDDED_SPRITES__;
    const src = embedded?.[url] || url;
    const img = new Image();
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  rawImageCache.set(url, p);
  return p;
}

/**
 * Cleanly removes green-screen (#00FF00) or solid white background, suppresses green edge halos,
 * applies transformation hair/body palette swap when sharing a base/form sprite,
 * and slices the sprite into 6 articulated puppet parts for smooth 2D limb animation.
 */
function buildArticulatedRig(
  img: HTMLImageElement,
  def: FighterDef3D,
  form: Form3D,
  isExactFormArt: boolean
): ArticulatedSpriteRig {
  const maxDim = 440;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const bgR = d[0];
  const bgG = d[1];
  const bgB = d[2];
  const isGreenScreen = bgG > 165 && bgG > bgR + 55 && bgG > bgB + 55;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const isBgPixel = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    if (isGreenScreen) {
      return g > 175 && (g - Math.max(r, b)) > 92;
    }
    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    return diff < 64 || (r > 228 && g > 228 && b > 228);
  };

  const push = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx] || !isBgPixel(idx)) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Also clear trapped enclosed #00FF00 green pockets (e.g. under Cell's wing or Trunks's sword hilt) without touching Piccolo's olive skin
  if (isGreenScreen) {
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (g > 202 && r < 95 && b < 95 && (g - Math.max(r, b)) > 120) {
        d[p + 3] = 0;
      }
    }
  }

  // Green-spill suppression ONLY on 1px border pixels touching transparent background (preserves Piccolo/Cell/Broly green skin!)
  if (isGreenScreen) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (d[p + 3] === 0) continue;
        const touchesBg =
          d[(idx - 1) * 4 + 3] === 0 ||
          d[(idx + 1) * 4 + 3] === 0 ||
          d[(idx - w) * 4 + 3] === 0 ||
          d[(idx + w) * 4 + 3] === 0;
        if (!touchesBg) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const maxRB = Math.max(r, b);
        if (g > maxRB + 18) {
          d[p + 1] = maxRB + 6;
          if (g > 190 && maxRB < 65) d[p + 3] = 0;
        }
      }
    }
  }

  // Tight bounding box of sprite
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX >= maxX || minY >= maxY) {
    minX = 0; minY = 0; maxX = w - 1; maxY = h - 1;
  }

  // Hair / Skin Palette Swap for non-exact transformations
  if (!isExactFormArt) {
    const hr = (form.hairColor >> 16) & 255;
    const hg = (form.hairColor >> 8) & 255;
    const hb = form.hairColor & 255;
    const er = (form.eyeColor >> 16) & 255;
    const eg = (form.eyeColor >> 8) & 255;
    const eb = form.eyeColor & 255;

    const hairCutoffY = minY + (maxY - minY) * 0.27;
    const eyeMinY = minY + (maxY - minY) * 0.17;
    const eyeMaxY = minY + (maxY - minY) * 0.27;

    const isGoldenFrieza = def.id === 'frieza' && form.id === 'golden';
    const isBlackFrieza = def.id === 'frieza' && form.id === 'black';
    const isOrangePiccolo = def.id === 'piccolo' && form.id === 'orange';
    const isKaioken = def.id === 'goku' && form.id === 'kaioken';

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = (y * w + x) * 4;
        if (d[p + 3] < 40) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (lum < 0.08) continue;

        if (isGoldenFrieza && lum > 0.52) {
          d[p] = Math.min(255, Math.round(lum * 255));
          d[p + 1] = Math.min(255, Math.round(lum * 212));
          d[p + 2] = Math.round(lum * 42);
        } else if (isBlackFrieza && lum > 0.5) {
          d[p] = Math.round(lum * 54);
          d[p + 1] = Math.round(lum * 58);
          d[p + 2] = Math.round(lum * 82);
        } else if (isOrangePiccolo && g > r * 1.12 && g > b * 1.15) {
          d[p] = Math.min(255, Math.round(lum * 255));
          d[p + 1] = Math.round(lum * 145);
          d[p + 2] = Math.round(lum * 28);
        } else if (isKaioken) {
          // Subtle crimson Kaioken lighting tint on skin & hair
          d[p] = Math.min(255, Math.round(r * 1.15 + 18));
          d[p + 1] = Math.round(g * 0.85);
          d[p + 2] = Math.round(b * 0.85);
        } else if (y < hairCutoffY) {
          // Never recolor warm peach skin tones or faces!
          const isSkin = r > g + 14 && g >= b + 6 && r > 128;
          if (!isSkin) {
            const isDarkHair = lum >= 0.08 && lum < 0.38 && Math.abs(r - g) < 22 && (b - r) < 22 && y < eyeMaxY;
            const isCyanHair = b > r + 35 && g > r + 15;
            const isPinkHair = r > g + 35 && r > 140;
            const isSilverHair = lum > 0.65 && Math.abs(r - g) < 24 && Math.abs(g - b) < 26 && y < eyeMinY;
            const isLavenderHair = def.id === 'trunks' && b > g + 12 && r > g + 6 && Math.abs(b - r) < 48 && y < hairCutoffY;
            const isGoldHair = r > 190 && g > 155 && b < 95 && (r - b) > 105 && (g - b) > 65;

            if (isDarkHair || isCyanHair || isPinkHair || isSilverHair || isLavenderHair || isGoldHair) {
              const boost = isDarkHair ? 0.58 + lum * 1.18 : 0.45 + lum * 0.72;
              d[p] = Math.min(255, Math.round(hr * boost));
              d[p + 1] = Math.min(255, Math.round(hg * boost));
              d[p + 2] = Math.min(255, Math.round(hb * boost));
            } else if (y >= eyeMinY && y <= eyeMaxY && r < 90 && g < 90 && b < 90 && lum > 0.12) {
              d[p] = er; d[p + 1] = eg; d[p + 2] = eb;
            }
          }
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const full = document.createElement('canvas');
  full.width = cw;
  full.height = ch;
  full.getContext('2d')!.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);

  const slice = (
    x0: number, y0: number, x1: number, y1: number,
    px: number, py: number
  ): RigPart => {
    const sx = Math.max(0, Math.floor(x0 * cw));
    const sy = Math.max(0, Math.floor(y0 * ch));
    const sw = Math.max(1, Math.min(cw - sx, Math.ceil((x1 - x0) * cw)));
    const sh = Math.max(1, Math.min(ch - sy, Math.ceil((y1 - y0) * ch)));
    const partC = document.createElement('canvas');
    partC.width = sw;
    partC.height = sh;
    partC.getContext('2d')!.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);

    return {
      canvas: partC,
      pivotX: px,
      pivotY: py,
      offX: x0,
      offY: y0,
      wNorm: sw / cw,
      hNorm: sh / ch
    };
  };

  const head = slice(0.24, 0.0, 0.78, 0.39, 0.52, 0.36);
  const torso = slice(0.26, 0.31, 0.70, 0.68, 0.49, 0.62);
  const backArm = slice(0.0, 0.30, 0.41, 0.58, 0.33, 0.38);
  const frontArm = slice(0.58, 0.28, 1.0, 0.57, 0.63, 0.39);
  const backLeg = slice(0.0, 0.56, 0.50, 1.0, 0.41, 0.61);
  const frontLeg = slice(0.49, 0.56, 1.0, 1.0, 0.58, 0.61);

  return { w: cw, h: ch, full, head, torso, backArm, frontArm, backLeg, frontLeg };
}

function getExactCandidateUrls(def: FighterDef3D, form: Form3D): { url: string; exact: boolean }[] {
  const list: { url: string; exact: boolean }[] = [
    { url: `/sprites/${def.id}_${form.id}.png`, exact: true },
    { url: `/sprites/${def.id}_${form.id}.jpg`, exact: true }
  ];

  switch (def.id) {
    case 'goku':
      if (form.id === 'mui' || form.id === 'ui_sign') {
        list.push({ url: '/sprites/goku_mui.jpg', exact: form.id === 'mui' });
      } else if (form.id === 'ssj3') {
        list.push({ url: '/sprites/goku_ssj3.jpg', exact: true });
      } else {
        list.push({ url: '/sprites/goku_base.jpg', exact: form.id === 'base' });
      }
      break;
    case 'goku_daima':
      list.push({ url: form.id === 'ssj3' ? '/sprites/goku_ssj3.jpg' : '/sprites/goku_base.jpg', exact: false });
      break;
    case 'vegeta':
      list.push({ url: '/sprites/vegeta_base.jpg', exact: form.id === 'base' });
      break;
    case 'gohan':
      list.push({ url: '/sprites/gohan_beast.jpg', exact: form.id === 'beast' });
      break;
    case 'broly':
      list.push({ url: '/sprites/broly_base.jpg', exact: form.id === 'base' });
      break;
    case 'frieza':
      list.push({ url: '/sprites/frieza_final.jpg', exact: form.id === 'final' });
      break;
    case 'piccolo':
      list.push({ url: '/sprites/piccolo_base.jpg', exact: form.id === 'base' });
      break;
    case 'cell':
      list.push({ url: '/sprites/cell_perfect.jpg', exact: true });
      break;
    case 'jiren':
      list.push({ url: '/sprites/jiren_base.jpg', exact: form.id === 'base' });
      break;
    case 'beerus':
      list.push({ url: '/sprites/beerus_base.jpg', exact: true });
      break;
    case 'goku_black':
      list.push({ url: '/sprites/goku_black_rose.jpg', exact: form.id === 'rose' });
      break;
    case 'gogeta_blue':
    case 'gogeta_ssj4':
      list.push({ url: '/sprites/gogeta_blue_ssb.jpg', exact: def.id === 'gogeta_blue' && form.id === 'ssb' });
      break;
    case 'vegito':
      list.push({ url: '/sprites/vegito_ssb.jpg', exact: form.id === 'ssb' });
      break;
    case 'trunks':
      list.push({ url: '/sprites/trunks_base.jpg', exact: form.id === 'base' });
      break;
    case 'bardock':
      list.push({ url: '/sprites/goku_base.jpg', exact: false });
      break;
    default:
      list.push({ url: '/sprites/goku_base.jpg', exact: false });
      break;
  }

  return list;
}

export class SpriteEngine2D {
  private pending = new Set<string>();
  private missing = new Set<string>();

  public getRig(def: FighterDef3D, form: Form3D): ArticulatedSpriteRig | null {
    const key = `${def.id}_${form.id}`;
    const hit = rigCache.get(key);
    if (hit) return hit;

    if (!this.pending.has(key) && !this.missing.has(key)) {
      this.pending.add(key);
      void this.loadFor(def, form, key);
    }
    return null;
  }

  private async loadFor(def: FighterDef3D, form: Form3D, key: string): Promise<void> {
    const candidates = getExactCandidateUrls(def, form);
    for (const c of candidates) {
      const img = await loadRawImage(c.url);
      if (img) {
        const rig = buildArticulatedRig(img, def, form, c.exact);
        rigCache.set(key, rig);
        this.pending.delete(key);
        return;
      }
    }
    this.missing.add(key);
    this.pending.delete(key);
  }
}
