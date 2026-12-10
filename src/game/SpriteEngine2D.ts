import { FighterDef3D, Form3D } from './Roster3D';

export interface RigPart {
  canvas: HTMLCanvasElement;
  /** Pivot point in normalized sprite coordinates (0..1 of full trimmed sprite) */
  pivotX: number;
  pivotY: number;
  /** Top-left offset of this part relative to full trimmed sprite (normalized 0..1) */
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
 * applies transformation hair/body palette tint if needed, and slices the sprite into 6 articulated
 * body parts (head, torso, backArm, frontArm, backLeg, frontLeg) for real 2D limb animation!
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
  const isGreenScreen = bgG > 170 && bgG > bgR + 60 && bgG > bgB + 60;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const isBgPixel = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    if (isGreenScreen) {
      return g > 110 && g > Math.max(r, b) * 1.25;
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

  // Green-spill removal on anti-aliased edges
  if (isGreenScreen) {
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const maxRB = Math.max(r, b);
      if (g > maxRB + 18) {
        d[p + 1] = maxRB + 8;
        if (g > 150 && maxRB < 95) d[p + 3] = 0;
      }
    }
  }

  // Bounding box of opaque sprite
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

  // Hair / Body Palette Swap for transformed forms sharing a base sprite
  if (!isExactFormArt) {
    const hr = (form.hairColor >> 16) & 255;
    const hg = (form.hairColor >> 8) & 255;
    const hb = form.hairColor & 255;
    const er = (form.eyeColor >> 16) & 255;
    const eg = (form.eyeColor >> 8) & 255;
    const eb = form.eyeColor & 255;
    const hairCutoffY = minY + (maxY - minY) * 0.34;
    const eyeMinY = minY + (maxY - minY) * 0.2;
    const eyeMaxY = minY + (maxY - minY) * 0.34;
    const isTransformed = form.id !== 'base' && form.id !== 'final' && form.id !== 'perfect';

    const isGoldenFrieza = def.id === 'frieza' && form.id === 'golden';
    const isBlackFrieza = def.id === 'frieza' && form.id === 'black';

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = (y * w + x) * 4;
        if (d[p + 3] < 40) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (lum < 0.08) continue;

        if (isGoldenFrieza && lum > 0.55) {
          d[p] = Math.min(255, Math.round(lum * 255));
          d[p + 1] = Math.min(255, Math.round(lum * 212));
          d[p + 2] = Math.round(lum * 42);
        } else if (isBlackFrieza && lum > 0.52) {
          d[p] = Math.round(lum * 54);
          d[p + 1] = Math.round(lum * 58);
          d[p + 2] = Math.round(lum * 82);
        } else if (isTransformed && y < hairCutoffY) {
          const isDarkHair = lum >= 0.08 && lum < 0.44 && Math.abs(r - g) < 28 && Math.abs(g - b) < 35;
          const isGoldHair = r > 170 && g > 135 && b < 110;
          const isSilverHair = lum > 0.72 && Math.abs(r - g) < 22 && Math.abs(g - b) < 26 && y < eyeMinY;
          if (isDarkHair || isGoldHair || isSilverHair) {
            const boost = isDarkHair ? 0.58 + lum * 1.18 : 0.48 + lum * 0.72;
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

  ctx.putImageData(imgData, 0, 0);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const full = document.createElement('canvas');
  full.width = cw;
  full.height = ch;
  full.getContext('2d')!.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);

  // Slice into 6 articulated puppet parts (with clean anatomical pivots & overlap margins)
  const slice = (
    x0: number, y0: number, x1: number, y1: number,
    px: number, py: number,
    extraFilter?: (sx: number, sy: number) => boolean
  ): RigPart => {
    const sx = Math.max(0, Math.floor(x0 * cw));
    const sy = Math.max(0, Math.floor(y0 * ch));
    const sw = Math.max(1, Math.min(cw - sx, Math.ceil((x1 - x0) * cw)));
    const sh = Math.max(1, Math.min(ch - sy, Math.ceil((y1 - y0) * ch)));
    const partC = document.createElement('canvas');
    partC.width = sw;
    partC.height = sh;
    const pctx = partC.getContext('2d')!;
    pctx.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);

    if (extraFilter) {
      const pd = pctx.getImageData(0, 0, sw, sh);
      const arr = pd.data;
      for (let pyi = 0; pyi < sh; pyi++) {
        for (let pxi = 0; pxi < sw; pxi++) {
          if (!extraFilter((sx + pxi) / cw, (sy + pyi) / ch)) {
            arr[(pyi * sw + pxi) * 4 + 3] = 0;
          }
        }
      }
      pctx.putImageData(pd, 0, 0);
    }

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

  // Normalized anatomical cut regions calibrated to 3/4 DBZ fighting stance sprites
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

  if (def.id === 'vegeta') {
    list.push({ url: '/sprites/vegeta_base.jpg', exact: form.id === 'base' });
  } else if (def.id === 'goku' && (form.id === 'mui' || form.id === 'ui_sign')) {
    list.push({ url: '/sprites/goku_mui.jpg', exact: form.id === 'mui' });
  } else if (def.id === 'goku') {
    list.push({ url: `/sprites/goku_${form.id}.jpg`, exact: true });
    list.push({ url: '/sprites/goku_base.jpg', exact: form.id === 'base' });
  } else {
    list.push({ url: `/sprites/${def.id}_base.jpg`, exact: true });
    list.push({ url: `/sprites/${def.id}_final.jpg`, exact: true });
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
