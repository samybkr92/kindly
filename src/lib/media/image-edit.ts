'use client';

/**
 * The photo editor's engine: framing (pan, zoom, rotate, straighten, flip),
 * colour adjustments, and a high-quality render to the final file.
 *
 * Quality rules, because a profile photo is looked at more than anything else
 * in the app:
 *  - Big reductions are done in halving steps with high-quality smoothing, so
 *    fine detail stays clean instead of aliasing into noise.
 *  - A light sharpen restores the crispness any reduction softens.
 *  - Output is never upscaled past the pixels the crop actually has.
 *  - Encoded once, at high quality (WebP 0.92, JPEG where WebP can't be
 *    written), and uploaded as-is — no second lossy pass.
 *
 * Colour adjustments are one affine colour matrix, so the live preview and
 * the saved file are computed by the very same function.
 */

export interface Adjust {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  fade: number; // 0..100
}

export const NO_ADJUST: Adjust = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, fade: 0 };

export const PRESETS: { id: string; name: string; adjust: Adjust }[] = [
  { id: 'original', name: 'Original', adjust: NO_ADJUST },
  { id: 'clean', name: 'Clean', adjust: { brightness: 6, contrast: 10, saturation: 8, warmth: 0, fade: 0 } },
  { id: 'vivid', name: 'Vivid', adjust: { brightness: 4, contrast: 18, saturation: 32, warmth: 4, fade: 0 } },
  { id: 'warm', name: 'Warm', adjust: { brightness: 4, contrast: 6, saturation: 10, warmth: 42, fade: 0 } },
  { id: 'cool', name: 'Cool', adjust: { brightness: 2, contrast: 10, saturation: 0, warmth: -40, fade: 0 } },
  { id: 'film', name: 'Film', adjust: { brightness: 2, contrast: -8, saturation: -18, warmth: 20, fade: 34 } },
  { id: 'mono', name: 'Mono', adjust: { brightness: 2, contrast: 16, saturation: -100, warmth: 0, fade: 0 } },
  { id: 'noir', name: 'Noir', adjust: { brightness: -6, contrast: 38, saturation: -100, warmth: 0, fade: 8 } },
];

export function isNeutral(a: Adjust) {
  return !a.brightness && !a.contrast && !a.saturation && !a.warmth && !a.fade;
}

// A 3x4 affine colour matrix over 0..1 channels: [r g b offset] per row.
type M = number[];

function mul(a: M, b: M): M {
  // a ∘ b: apply b first, then a.
  const out: M = new Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let k = 0; k < 3; k++) v += a[r * 4 + k] * b[k * 4 + c];
      if (c === 3) v += a[r * 4 + 3];
      out[r * 4 + c] = v;
    }
  }
  return out;
}

export function colorMatrix(a: Adjust): M {
  const s = 1 + a.saturation / 100;
  const lr = 0.2126, lg = 0.7152, lb = 0.0722;
  const sat: M = [
    lr + (1 - lr) * s, lg - lg * s, lb - lb * s, 0,
    lr - lr * s, lg + (1 - lg) * s, lb - lb * s, 0,
    lr - lr * s, lg - lg * s, lb + (1 - lb) * s, 0,
  ];
  const c = 1 + (a.contrast / 100) * 0.55;
  const con: M = [c, 0, 0, (1 - c) / 2, 0, c, 0, (1 - c) / 2, 0, 0, c, (1 - c) / 2];
  const b = 1 + (a.brightness / 100) * 0.4;
  const bri: M = [b, 0, 0, 0, 0, b, 0, 0, 0, 0, b, 0];
  const w = a.warmth / 100;
  const warm: M = [1 + 0.06 * w, 0, 0, 0.035 * w, 0, 1 + 0.01 * w, 0, 0.008 * w, 0, 0, 1 - 0.06 * w, -0.035 * w];
  const f = a.fade / 100;
  const fade: M = [1 - 0.2 * f, 0, 0, 0.11 * f, 0, 1 - 0.2 * f, 0, 0.11 * f, 0, 0, 1 - 0.2 * f, 0.11 * f];
  return mul(fade, mul(warm, mul(bri, mul(con, sat))));
}

/** In place, on RGBA pixels. */
export function applyMatrix(px: Uint8ClampedArray, m: M) {
  const o0 = m[3] * 255, o1 = m[7] * 255, o2 = m[11] * 255;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    px[i] = m[0] * r + m[1] * g + m[2] * b + o0;
    px[i + 1] = m[4] * r + m[5] * g + m[6] * b + o1;
    px[i + 2] = m[8] * r + m[9] * g + m[10] * b + o2;
  }
}

/** A gentle sharpen (Laplacian, edges clamped), for after a reduction. */
function sharpen(img: ImageData, amount: number) {
  const { width: w, height: h, data } = img;
  const src = new Uint8ClampedArray(data);
  for (let y = 0; y < h; y++) {
    const up = (y > 0 ? y - 1 : y) * w;
    const dn = (y < h - 1 ? y + 1 : y) * w;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const l = x > 0 ? x - 1 : x;
      const r = x < w - 1 ? x + 1 : x;
      const i = (row + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = src[i + c];
        const ring = src[(up + x) * 4 + c] + src[(dn + x) * 4 + c] + src[(row + l) * 4 + c] + src[(row + r) * 4 + c];
        data[i + c] = v + amount * (4 * v - ring);
      }
    }
  }
}

export function loadImage(src: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = typeof src === 'string' ? src : URL.createObjectURL(src);
    img.decoding = 'async';
    img.onload = () => {
      if (typeof src !== 'string') URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      if (typeof src !== 'string') URL.revokeObjectURL(url);
      reject(new Error('That photo could not be opened.'));
    };
    img.src = url;
  });
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { c, ctx };
}

/**
 * The photo reduced toward `scale` in halving steps, stopping while the
 * remaining reduction is at most 2x (which one high-quality draw does well).
 * Returns the reduced image and the factor it was reduced by.
 */
function stepDown(img: HTMLImageElement, scale: number) {
  let cur: CanvasImageSource = img;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  let f = 1;
  while (f / 2 >= scale && w > 2 && h > 2) {
    const next = makeCanvas(w / 2, h / 2);
    next.ctx.drawImage(cur, 0, 0, next.c.width, next.c.height);
    cur = next.c;
    w = next.c.width;
    h = next.c.height;
    f /= 2;
  }
  return { source: cur, factor: f };
}

/** A clean reduced copy (long edge ≤ maxLong), for previews and thumbnails. */
export function reduced(img: HTMLImageElement, maxLong: number) {
  const W = img.naturalWidth, H = img.naturalHeight;
  const k = Math.min(1, maxLong / Math.max(W, H));
  const { source } = stepDown(img, k);
  const out = makeCanvas(W * k, H * k);
  out.ctx.drawImage(source, 0, 0, out.c.width, out.c.height);
  return out;
}

export interface Aspect {
  label: string;
  /** width / height; null keeps the photo's own shape. */
  value: number | null;
}

/** Where the editor was left, so reopening it picks up there. x/y are frame-relative. */
export interface EditState {
  framing: Framing;
  adjust: Adjust;
  aspect: number | null;
}

export interface EditResult extends EditState {
  file: File;
  /** The photo could not be decoded here and is handed back untouched. */
  raw?: boolean;
}

export const ASPECTS = {
  avatar: [{ label: 'Square', value: 1 }],
  banner: [{ label: 'Cover', value: 5 / 4 }],
  post: [
    { label: 'Original', value: null },
    { label: '1:1', value: 1 },
    { label: '4:5', value: 4 / 5 },
    { label: '16:9', value: 16 / 9 },
  ],
  story: [
    { label: '9:16', value: 9 / 16 },
    { label: 'Original', value: null },
  ],
} satisfies Record<string, Aspect[]>;

/** How the photo sits in the frame, in the frame's own pixels. */
export interface Framing {
  /** Offset of the photo's centre from the frame's centre. */
  x: number;
  y: number;
  /** Multiplier over the smallest scale that still fills the frame (≥ 1). */
  zoom: number;
  /** Quarter turns, 0–3. */
  quarter: number;
  /** Fine rotation in degrees, −45..45. */
  straighten: number;
  flip: boolean;
}

export const CENTERED: Framing = { x: 0, y: 0, zoom: 1, quarter: 0, straighten: 0, flip: false };

export function angle(f: Framing) {
  return ((f.quarter * 90 + f.straighten) * Math.PI) / 180;
}

/** Scale (frame px per photo px) at which the rotated photo just covers the frame. */
export function coverScale(W: number, H: number, fw: number, fh: number, theta: number) {
  const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  return Math.max((fw * c + fh * s) / W, (fw * s + fh * c) / H);
}

/**
 * Keeps the photo covering the frame — no empty corners, whatever the pan,
 * zoom or rotation. Works in the photo's own (rotated) axes, where the
 * allowed offsets form a simple box.
 */
export function clampFraming(f: Framing, W: number, H: number, fw: number, fh: number): Framing {
  const theta = angle(f);
  const zoom = Math.min(8, Math.max(1, f.zoom));
  const scale = coverScale(W, H, fw, fh, theta) * zoom;
  const cos = Math.cos(-theta), sin = Math.sin(-theta);
  const rot = (x: number, y: number) => [x * cos - y * sin, x * sin + y * cos];
  const corners = [
    [-fw / 2, -fh / 2], [fw / 2, -fh / 2], [fw / 2, fh / 2], [-fw / 2, fh / 2],
  ].map(([x, y]) => rot(x, y));
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const [ux, uy] = rot(f.x, f.y);
  const halfW = (scale * W) / 2, halfH = (scale * H) / 2;
  const cx = Math.min(Math.min(...xs) + halfW, Math.max(Math.max(...xs) - halfW, ux));
  const cy = Math.min(Math.min(...ys) + halfH, Math.max(Math.max(...ys) - halfH, uy));
  const c2 = Math.cos(theta), s2 = Math.sin(theta);
  return { ...f, zoom, x: cx * c2 - cy * s2, y: cx * s2 + cy * c2 };
}

/**
 * Renders the framed, adjusted photo at full quality. `frame` is the frame's
 * on-screen size (the units `framing` is in); `maxLong` caps the long edge.
 */
export async function renderPhoto(
  img: HTMLImageElement,
  framing: Framing,
  adjust: Adjust,
  frame: { w: number; h: number },
  maxLong: number
): Promise<File> {
  const W = img.naturalWidth, H = img.naturalHeight;
  const theta = angle(framing);
  const scale = coverScale(W, H, frame.w, frame.h, theta) * framing.zoom;

  // The frame at the photo's own resolution, capped — never invented pixels
  // beyond what the crop holds.
  const nativeLong = Math.max(frame.w, frame.h) / scale;
  const long = Math.max(320, Math.min(maxLong, Math.round(nativeLong)));
  const k = long / Math.max(frame.w, frame.h);
  const outW = Math.round(frame.w * k), outH = Math.round(frame.h * k);

  const effective = scale * k; // output px per photo px
  const { source, factor } = stepDown(img, effective);
  const out = makeCanvas(outW, outH);
  const ctx = out.ctx;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.scale(k, k);
  ctx.translate(framing.x, framing.y);
  ctx.rotate(theta);
  const s = scale / factor;
  ctx.scale(framing.flip ? -s : s, s);
  const sw = W * factor, sh = H * factor;
  ctx.drawImage(source, -sw / 2, -sh / 2, sw, sh);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const needsSharpen = effective < 0.85;
  if (!isNeutral(adjust) || needsSharpen) {
    const data = ctx.getImageData(0, 0, outW, outH);
    if (needsSharpen) sharpen(data, effective < 0.5 ? 0.12 : 0.07);
    if (!isNeutral(adjust)) applyMatrix(data.data, colorMatrix(adjust));
    ctx.putImageData(data, 0, 0);
  }

  const blob = await encode(out.c);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  return new File([blob], `photo.${ext}`, { type: blob.type });
}

async function encode(c: HTMLCanvasElement): Promise<Blob> {
  const as = (type: string, q: number) => new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, q));
  const webp = await as('image/webp', 0.92);
  if (webp && webp.type === 'image/webp') return webp;
  // Safari can't write WebP (it hands back PNG); JPEG keeps the size sane.
  const jpeg = await as('image/jpeg', 0.93);
  if (jpeg) return jpeg;
  throw new Error('That photo could not be saved.');
}
