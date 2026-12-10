/**
 * @file Deterministic SVG gear placeholders and client-side JPEG/WebP thumbnail compressor.
 * @description Avoids hardcoded raw hexes outside tailwind tokens and bounds uploaded photos under 300 KB.
 * @module @necxchange/frontend/lib/image
 */

import { NEC_COLOR_TOKENS } from '../../tailwind.config.js';
import {
  IMAGE_COMPRESSION_ATTEMPTS,
  IMAGE_COMPRESSION_MAX_DIM,
  IMAGE_INIT_QUALITY,
  IMAGE_MIN_QUALITY,
  IMAGE_QUALITY_STEP,
  IMAGE_SCALE_STEP,
  IMAGE_THUMBNAIL_DIM,
  MAX_IMAGE_BYTES,
} from './constants';

const BASE64_MARKER = 'base64,';
const BASE64_NUM = 3;
const BASE64_DEN = 4;

const CATEGORY_PALETTES = new Map([
  [
    'drafter',
    { stroke: NEC_COLOR_TOKENS.navy.DEFAULT, detail: NEC_COLOR_TOKENS.teal, label: 'MINI DRAFTER' },
  ],
  [
    'lab apron',
    { stroke: NEC_COLOR_TOKENS.teal, detail: NEC_COLOR_TOKENS.navy.DEFAULT, label: 'LAB APRON' },
  ],
  [
    'scientific calculator',
    {
      stroke: NEC_COLOR_TOKENS.ink,
      detail: NEC_COLOR_TOKENS.brass,
      label: 'SCIENTIFIC CALCULATOR',
    },
  ],
  [
    'books',
    {
      stroke: NEC_COLOR_TOKENS.navy.DEFAULT,
      detail: NEC_COLOR_TOKENS.brass,
      label: 'ENGINEERING BOOKS',
    },
  ],
  [
    'other',
    { stroke: NEC_COLOR_TOKENS.navy.DEFAULT, detail: NEC_COLOR_TOKENS.slate, label: 'CAMPUS GEAR' },
  ],
]);

function drawDrafterSvg(cfg, tokens) {
  return `
    <rect x="64" y="34" width="192" height="114" rx="6" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
    <rect x="74" y="44" width="172" height="94" rx="4" fill="${tokens.paper}" stroke="${tokens.hairline}" stroke-width="1"/>
    <line x1="92" y1="54" x2="212" y2="128" stroke="${cfg.stroke}" stroke-width="3" stroke-linecap="round"/>
    <line x1="154" y1="62" x2="154" y2="124" stroke="${cfg.detail}" stroke-width="2.5" stroke-linecap="round"/>
    <line x1="122" y1="93" x2="188" y2="93" stroke="${cfg.detail}" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="154" cy="93" r="10" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2.5"/>
    <circle cx="154" cy="93" r="3.5" fill="${tokens.brass}"/>
  `;
}

function drawApronSvg(cfg, tokens) {
  return `
    <path d="M114 34 L136 34 L144 54 L176 54 L184 34 L206 34 L224 74 L212 154 L108 154 L96 74 Z" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2" stroke-linejoin="round"/>
    <line x1="160" y1="54" x2="160" y2="154" stroke="${cfg.stroke}" stroke-width="1.75"/>
    <rect x="122" y="98" width="24" height="28" rx="3" fill="${tokens.paper}" stroke="${cfg.stroke}" stroke-width="1.75"/>
    <rect x="174" y="98" width="24" height="28" rx="3" fill="${tokens.paper}" stroke="${cfg.stroke}" stroke-width="1.75"/>
  `;
}

function drawCalculatorSvg(cfg, tokens) {
  return `
    <rect x="112" y="24" width="96" height="136" rx="8" fill="${tokens.ink}" stroke="${cfg.stroke}" stroke-width="2"/>
    <rect x="124" y="36" width="72" height="28" rx="4" fill="${tokens.emerald.tint}" stroke="${tokens.emerald.DEFAULT}" stroke-width="1.5"/>
    <text x="188" y="55" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="500" fill="${tokens.emerald.DEFAULT}">sin(45)</text>
    <rect x="126" y="76" width="42" height="12" rx="2" fill="${tokens.white}"/>
    <rect x="178" y="76" width="16" height="12" rx="2" fill="${tokens.brass}"/>
    <rect x="126" y="96" width="42" height="12" rx="2" fill="${tokens.white}"/>
    <rect x="178" y="96" width="16" height="44" rx="2" fill="${tokens.teal}"/>
    <rect x="126" y="116" width="42" height="24" rx="2" fill="${tokens.slate}"/>
  `;
}

function drawBooksOrOtherSvg(category, cfg, tokens) {
  if (category === 'books') {
    return `
      <rect x="86" y="42" width="148" height="30" rx="4" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="94" y="42" width="14" height="30" fill="${tokens.navy.DEFAULT}"/>
      <rect x="96" y="76" width="132" height="30" rx="4" fill="${tokens.white}" stroke="${tokens.teal}" stroke-width="2"/>
      <rect x="104" y="76" width="14" height="30" fill="${tokens.teal}"/>
      <rect x="82" y="110" width="156" height="34" rx="4" fill="${tokens.white}" stroke="${tokens.brass}" stroke-width="2"/>
      <rect x="92" y="110" width="14" height="34" fill="${tokens.brass}"/>
    `;
  }
  return `
    <rect x="90" y="48" width="140" height="98" rx="8" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
    <path d="M132 48 L132 34 L188 34 L188 48" fill="none" stroke="${cfg.stroke}" stroke-width="2"/>
    <line x1="90" y1="88" x2="230" y2="88" stroke="${cfg.stroke}" stroke-width="2"/>
    <rect x="148" y="80" width="24" height="16" rx="3" fill="${tokens.brass}"/>
  `;
}

function renderCategoryShape(category, cfg, tokens) {
  if (category === 'drafter') {
    return drawDrafterSvg(cfg, tokens);
  }
  if (category === 'lab apron') {
    return drawApronSvg(cfg, tokens);
  }
  if (category === 'scientific calculator') {
    return drawCalculatorSvg(cfg, tokens);
  }
  return drawBooksOrOtherSvg(category, cfg, tokens);
}

/**
 * Render an inline SVG data-URL illustration matched to an inferred campus gear category.
 *
 * @param {string} category - Canonical category identifier.
 * @returns {string} Encoded `data:image/svg+xml` URI.
 */
export function getSampleGearPhoto(category) {
  const tokens = NEC_COLOR_TOKENS;
  const cfg = CATEGORY_PALETTES.get(category) || CATEGORY_PALETTES.get('other');
  const ruleColor = tokens.ruleStrong || tokens.hairline;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
      <rect width="320" height="200" fill="${tokens.vellum}"/>
      <line x1="18" y1="18" x2="302" y2="18" stroke="${tokens.hairline}" stroke-width="1" stroke-dasharray="4 4"/>
      <line x1="18" y1="182" x2="302" y2="182" stroke="${tokens.hairline}" stroke-width="1" stroke-dasharray="4 4"/>
      ${renderCategoryShape(category, cfg, tokens)}
      <rect x="86" y="168" width="148" height="22" rx="4" fill="${tokens.white}" stroke="${ruleColor}" stroke-width="1"/>
      <text x="160" y="183" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="500" fill="${cfg.stroke}">${cfg.label}</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Estimate decoded byte length of a base64 data URL.
 *
 * @param {string} dataUrl - Base64 or plain data URL.
 * @returns {number} Approximate byte size.
 */
export function estimateDataUrlBytes(dataUrl) {
  if (!dataUrl) {
    return 0;
  }
  const idx = dataUrl.indexOf(BASE64_MARKER);
  if (idx === -1) {
    return dataUrl.length;
  }
  const body = dataUrl.slice(idx + BASE64_MARKER.length);
  return Math.floor((body.length * BASE64_NUM) / BASE64_DEN);
}

function decodeImageBitmap(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function renderScaledFrame(canvas, ctx, imageBitmap, targetMaxDim) {
  const scale = Math.min(1, targetMaxDim.dim / Math.max(imageBitmap.width, imageBitmap.height));
  Object.assign(canvas, {
    width: Math.max(1, Math.round(imageBitmap.width * scale)),
    height: Math.max(1, Math.round(imageBitmap.height * scale)),
  });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', targetMaxDim.quality);
}

function compressIteratively(canvas, ctx, bitmap, initialMaxDim) {
  let dim = initialMaxDim;
  let quality = IMAGE_INIT_QUALITY;
  let dataUrl = '';

  for (let i = 0; i < IMAGE_COMPRESSION_ATTEMPTS; i += 1) {
    dataUrl = renderScaledFrame(canvas, ctx, bitmap, { dim, quality });
    if (estimateDataUrlBytes(dataUrl) <= MAX_IMAGE_BYTES) {
      return dataUrl;
    }
    quality = Math.max(IMAGE_MIN_QUALITY, quality - IMAGE_QUALITY_STEP);
    dim = Math.round(dim * IMAGE_SCALE_STEP);
  }
  return dataUrl;
}

const BYTES_PER_KB = 1024;

function compressBitmapToSize(canvas, ctx, bitmap, initialMaxDim) {
  const dataUrl = compressIteratively(canvas, ctx, bitmap, initialMaxDim);
  const finalBytes = estimateDataUrlBytes(dataUrl);
  if (finalBytes > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Image exceeds 300 KB even after compression. Choose a smaller photo.',
    };
  }
  const thumbnailDataUrl = renderScaledFrame(canvas, ctx, bitmap, {
    dim: IMAGE_THUMBNAIL_DIM,
    quality: IMAGE_INIT_QUALITY,
  });
  const sizeKb = Math.max(1, Math.round(finalBytes / BYTES_PER_KB));
  return { ok: true, dataUrl, thumbnailDataUrl, bytes: finalBytes, sizeKb };
}

async function processDecodedImage(file, initialMaxDim) {
  const bitmap = await decodeImageBitmap(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { ok: false, error: 'Canvas compression unavailable.' };
  }
  return compressBitmapToSize(canvas, ctx, bitmap, initialMaxDim);
}

/**
 * Compress and canvas re-encode an uploaded image (stripping EXIF & GPS metadata) under 300 KB.
 *
 * @param {File} file - Selected browser image File object.
 * @param {number} [initialMaxDim=IMAGE_COMPRESSION_MAX_DIM] - Target maximum pixel dimension.
 * @returns {Promise<{ ok: boolean, dataUrl?: string, thumbnailDataUrl?: string, bytes?: number, sizeKb?: number, error?: string }>} Compressed payload or failure message.
 */
export async function compressImageFile(file, initialMaxDim = IMAGE_COMPRESSION_MAX_DIM) {
  const mimeType = file && file.type ? String(file.type) : '';
  if (!mimeType.startsWith('image/')) {
    return { ok: false, error: 'Please upload a valid image file (JPG, PNG, or WebP).' };
  }
  try {
    return await processDecodedImage(file, initialMaxDim);
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'Unable to process uploaded image.' };
  }
}
