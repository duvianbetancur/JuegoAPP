import { FighterDef3D, Form3D } from './Roster3D';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

const rawImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const processedCache = new Map<string, ProcessedSprite>();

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
 * Flood-fills background pixels starting from all 4 image edges so white/gray backgrounds
 * become cleanly transparent WITHOUT erasing white eyes, white Saiyan armor, or Frieza's white body!
 */
function removeBgAndTint(
  img: HTMLImageElement,
  def: FighterDef3D,
  form: Form3D,
  isExactFormArt: boolean
): ProcessedSprite {
  const maxDim = 420;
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

  // Sample corner color as background reference
  const bgR = d[0];
  const bgG = d[1];
  const bgB = d[2];

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const isBgLike = (idx: number): boolean => {
    const p = idx * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    const brightWhite = r > 224 && g > 224 && b > 224;
    return diff < 62 || brightWhite;
  };

  const push = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (!isBgLike(idx)) return;
    visited[idx] = 1;
    queue[qTail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    d[idx * 4 + 3] = 0; // Transparent!
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Soft feather 1px fringe pixels adjacent to transparent background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      if (d[p] > 210 && d[p + 1] > 210 && d[p + 2] > 210) {
        if (
          d[(idx - 1) * 4 + 3] === 0 ||
          d[(idx + 1) * 4 + 3] === 0 ||
          d[(idx - w) * 4 + 3] === 0 ||
          d[(idx + w) * 4 + 3] === 0
        ) {
          d[p + 3] = 0;
        }
      }
    }
  }

  // Find tight bounding box of non-transparent sprite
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

  // Smart anime hair/body palette tint when reusing a base sprite for a transformation!
  const hr = (form.hairColor >> 16) & 255;
  const hg = (form.hairColor >> 8) & 255;
  const hb = form.hairColor & 255;
  const hairCutoffY = minY + (maxY - minY) * 0.36;

  if (!isExactFormArt) {
    const isGoldenFrieza = def.id === 'frieza' && form.id === 'golden';
    const isBlackFrieza = def.id === 'frieza' && form.id === 'black';
    const isOrangePiccolo = def.id === 'piccolo' && form.id === 'orange';
    const isTransformed = form.id !== 'base' && form.id !== 'final' && form.id !== 'perfect';

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const p = (y * w + x) * 4;
        if (d[p + 3] < 40) continue;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

        // Preserve crisp black ink outlines!
        if (lum < 0.08) continue;

        if (isGoldenFrieza && lum > 0.55) {
          d[p] = Math.min(255, Math.round(lum * 255));
          d[p + 1] = Math.min(255, Math.round(lum * 212));
          d[p + 2] = Math.round(lum * 42);
        } else if (isBlackFrieza && lum > 0.52) {
          d[p] = Math.round(lum * 56);
          d[p + 1] = Math.round(lum * 60);
          d[p + 2] = Math.round(lum * 84);
        } else if (isOrangePiccolo && g > r * 1.1) {
          d[p] = Math.min(255, Math.round(lum * 255));
          d[p + 1] = Math.round(lum * 140);
          d[p + 2] = Math.round(lum * 28);
        } else if (isTransformed && y < hairCutoffY) {
          // Recolor hair region (dark hair OR golden SSJ hair -> target transformation color!)
          const isDarkHair = lum >= 0.08 && lum < 0.44 && Math.abs(r - g) < 28 && Math.abs(g - b) < 35;
          const isGoldHair = r > 170 && g > 135 && b < 110;
          const isSilverHair = lum > 0.72 && Math.abs(r - g) < 22 && Math.abs(g - b) < 26;
          if (isDarkHair || isGoldHair || isSilverHair) {
            const boost = isDarkHair ? 0.55 + lum * 1.15 : 0.45 + lum * 0.72;
            d[p] = Math.min(255, Math.round(hr * boost));
            d[p + 1] = Math.min(255, Math.round(hg * boost));
            d[p + 2] = Math.min(255, Math.round(hb * boost));
          }
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  trimmed.getContext('2d')!.drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch);

  return { canvas: trimmed, w: cw, h: ch };
}

function getCandidateUrls(def: FighterDef3D, form: Form3D): { url: string; exact: boolean }[] {
  const list: { url: string; exact: boolean }[] = [
    { url: `/sprites/${def.id}_${form.id}.png`, exact: true },
    { url: `/sprites/${def.id}_${form.id}.jpg`, exact: true }
  ];

  // Smart anime sprite matching by character/form archetype
  if (def.id === 'goku' || def.id === 'goku_daima' || def.id === 'goku_black' || def.id === 'bardock') {
    if (form.id === 'mui') list.push({ url: '/sprites/goku_mui.jpg', exact: true });
    if (form.hairMode === 'spiky' || form.hairMode === 'ssj2' || form.hairMode === 'ssj3') {
      list.push({ url: '/sprites/goku_ssj.jpg', exact: def.id === 'goku' && form.id === 'ssj' });
    }
    list.push({ url: '/sprites/goku_base.jpg', exact: def.id === 'goku' && form.id === 'base' });
    list.push({ url: '/sprites/goku_mui.jpg', exact: false });
  } else if (def.id === 'vegeta' || def.id === 'vegito' || def.id === 'gogeta_blue' || def.id === 'gogeta_ssj4') {
    list.push({ url: '/sprites/vegeta_base.jpg', exact: def.id === 'vegeta' && form.id === 'base' });
  } else if (def.id === 'gohan' || def.id === 'trunks' || def.id === 'broly' || def.id === 'kefla' || def.id === 'android17') {
    list.push({ url: '/sprites/gohan_beast.jpg', exact: def.id === 'gohan' && form.id === 'beast' });
    list.push({ url: '/sprites/goku_ssj.jpg', exact: false });
    list.push({ url: '/sprites/vegeta_base.jpg', exact: false });
  } else {
    // Frieza, Piccolo, Cell, Kid Buu, Beerus, Hit, Jiren
    list.push({ url: '/sprites/frieza_final.jpg', exact: def.id === 'frieza' && form.id === 'final' });
    list.push({ url: '/sprites/vegeta_base.jpg', exact: false });
  }

  return list;
}

export class SpriteEngine2D {
  private pending = new Set<string>();

  public getSprite(def: FighterDef3D, form: Form3D): ProcessedSprite | null {
    const key = `${def.id}_${form.id}`;
    const hit = processedCache.get(key);
    if (hit) return hit;

    if (!this.pending.has(key)) {
      this.pending.add(key);
      void this.loadFor(def, form, key);
    }
    return null;
  }

  private async loadFor(def: FighterDef3D, form: Form3D, key: string): Promise<void> {
    const candidates = getCandidateUrls(def, form);
    for (const c of candidates) {
      const img = await loadRawImage(c.url);
      if (img) {
        const processed = removeBgAndTint(img, def, form, c.exact);
        processedCache.set(key, processed);
        this.pending.delete(key);
        return;
      }
    }
    this.pending.delete(key);
  }
}
