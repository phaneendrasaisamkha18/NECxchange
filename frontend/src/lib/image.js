import { NEC_COLOR_TOKENS } from '../../tailwind.config.js';
import { MAX_IMAGE_BYTES } from './constants';

function encodeSvgDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getSampleGearPhoto(category) {
  const tokens = NEC_COLOR_TOKENS;
  const palette = {
    drafter: {
      bg: tokens.vellum,
      accent: tokens.hairline,
      stroke: tokens.navy.DEFAULT,
      detail: tokens.teal,
      label: 'MINI DRAFTER',
    },
    'lab apron': {
      bg: tokens.vellum,
      accent: tokens.hairline,
      stroke: tokens.teal,
      detail: tokens.navy.DEFAULT,
      label: 'LAB APRON',
    },
    'scientific calculator': {
      bg: tokens.vellum,
      accent: tokens.hairline,
      stroke: tokens.ink,
      detail: tokens.brass,
      label: 'SCIENTIFIC CALCULATOR',
    },
    books: {
      bg: tokens.vellum,
      accent: tokens.hairline,
      stroke: tokens.navy.DEFAULT,
      detail: tokens.brass,
      label: 'ENGINEERING BOOKS',
    },
    other: {
      bg: tokens.vellum,
      accent: tokens.hairline,
      stroke: tokens.navy.DEFAULT,
      detail: tokens.slate,
      label: 'CAMPUS GEAR',
    },
  };
  const cfg = palette[category] || palette.other;

  let illustration = '';
  if (category === 'drafter') {
    illustration = `
      <rect x="64" y="34" width="192" height="114" rx="6" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="74" y="44" width="172" height="94" rx="4" fill="${tokens.paper}" stroke="${tokens.hairline}" stroke-width="1"/>
      <line x1="92" y1="54" x2="212" y2="128" stroke="${cfg.stroke}" stroke-width="3" stroke-linecap="round"/>
      <line x1="154" y1="62" x2="154" y2="124" stroke="${cfg.detail}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="122" y1="93" x2="188" y2="93" stroke="${cfg.detail}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="154" cy="93" r="10" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2.5"/>
      <circle cx="154" cy="93" r="3.5" fill="${tokens.brass}"/>
    `;
  } else if (category === 'lab apron') {
    illustration = `
      <path d="M114 34 L136 34 L144 54 L176 54 L184 34 L206 34 L224 74 L212 154 L108 154 L96 74 Z" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2" stroke-linejoin="round"/>
      <line x1="160" y1="54" x2="160" y2="154" stroke="${cfg.stroke}" stroke-width="1.75"/>
      <rect x="122" y="98" width="24" height="28" rx="3" fill="${tokens.paper}" stroke="${cfg.stroke}" stroke-width="1.75"/>
      <rect x="174" y="98" width="24" height="28" rx="3" fill="${tokens.paper}" stroke="${cfg.stroke}" stroke-width="1.75"/>
      <circle cx="160" cy="76" r="3" fill="${cfg.detail}"/>
      <circle cx="160" cy="96" r="3" fill="${cfg.detail}"/>
      <circle cx="160" cy="116" r="3" fill="${cfg.detail}"/>
    `;
  } else if (category === 'scientific calculator') {
    illustration = `
      <rect x="112" y="24" width="96" height="136" rx="8" fill="${tokens.ink}" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="124" y="36" width="72" height="28" rx="4" fill="${tokens.emerald.tint}" stroke="${tokens.emerald.DEFAULT}" stroke-width="1.5"/>
      <text x="188" y="55" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="500" fill="${tokens.emerald.DEFAULT}">sin(45)</text>
      <rect x="126" y="76" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="152" y="76" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="178" y="76" width="16" height="12" rx="2" fill="${tokens.brass}"/>
      <rect x="126" y="96" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="152" y="96" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="178" y="96" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="126" y="116" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="152" y="116" width="16" height="12" rx="2" fill="${tokens.white}"/>
      <rect x="178" y="116" width="16" height="28" rx="2" fill="${tokens.teal}"/>
      <rect x="126" y="134" width="42" height="10" rx="2" fill="${tokens.slate}"/>
    `;
  } else if (category === 'books') {
    illustration = `
      <rect x="86" y="42" width="148" height="30" rx="4" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="94" y="42" width="14" height="30" fill="${tokens.navy.DEFAULT}"/>
      <rect x="96" y="76" width="132" height="30" rx="4" fill="${tokens.white}" stroke="${tokens.teal}" stroke-width="2"/>
      <rect x="104" y="76" width="14" height="30" fill="${tokens.teal}"/>
      <rect x="82" y="110" width="156" height="34" rx="4" fill="${tokens.white}" stroke="${tokens.brass}" stroke-width="2"/>
      <rect x="92" y="110" width="14" height="34" fill="${tokens.brass}"/>
      <line x1="120" y1="57" x2="212" y2="57" stroke="${cfg.stroke}" stroke-width="2" stroke-linecap="round"/>
      <line x1="128" y1="91" x2="206" y2="91" stroke="${tokens.teal}" stroke-width="2" stroke-linecap="round"/>
      <line x1="118" y1="127" x2="218" y2="127" stroke="${tokens.brass}" stroke-width="2" stroke-linecap="round"/>
    `;
  } else {
    illustration = `
      <rect x="90" y="48" width="140" height="98" rx="8" fill="${tokens.white}" stroke="${cfg.stroke}" stroke-width="2"/>
      <path d="M132 48 L132 34 L188 34 L188 48" fill="none" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="90" y="48" width="140" height="40" rx="6" fill="${tokens.paper}" stroke="${tokens.hairline}" stroke-width="1"/>
      <line x1="90" y1="88" x2="230" y2="88" stroke="${cfg.stroke}" stroke-width="2"/>
      <rect x="148" y="80" width="24" height="16" rx="3" fill="${tokens.brass}"/>
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
      <rect width="320" height="200" fill="${cfg.bg}"/>
      <line x1="18" y1="18" x2="302" y2="18" stroke="${cfg.accent}" stroke-width="1" stroke-dasharray="4 4"/>
      <line x1="18" y1="182" x2="302" y2="182" stroke="${cfg.accent}" stroke-width="1" stroke-dasharray="4 4"/>
      ${illustration}
      <rect x="86" y="168" width="148" height="22" rx="4" fill="${tokens.white}" stroke="${tokens.ruleStrong || tokens['rule-strong']}" stroke-width="1"/>
      <text x="160" y="183" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="500" letter-spacing="0.8" fill="${cfg.stroke}">${cfg.label}</text>
    </svg>
  `.trim();

  return encodeSvgDataUrl(svg);
}

export const SAMPLE_PHOTO_OPTIONS = [
  { id: 'drafter', label: 'Drafter Kit' },
  { id: 'lab apron', label: 'Lab Apron' },
  { id: 'scientific calculator', label: 'Scientific Calculator' },
  { id: 'books', label: 'Engineering Books' },
  { id: 'other', label: 'General Gear' },
];

export function estimateDataUrlBytes(dataUrl) {
  if (!dataUrl) return 0;
  const base64Index = dataUrl.indexOf('base64,');
  if (base64Index === -1) return dataUrl.length;
  const base64 = dataUrl.slice(base64Index + 7);
  return Math.floor((base64.length * 3) / 4);
}

export async function compressImageFile(file) {
  if (!file) {
    throw new Error('No image file selected.');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (JPG, PNG, or WebP).');
  }

  const imageBitmap = await new Promise((resolve, reject) => {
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

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas compression unavailable.');

  let maxDim = 900;
  let quality = 0.82;
  let dataUrl = '';

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, maxDim / Math.max(imageBitmap.width, imageBitmap.height));
    canvas.width = Math.max(1, Math.round(imageBitmap.width * scale));
    canvas.height = Math.max(1, Math.round(imageBitmap.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);

    dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (estimateDataUrlBytes(dataUrl) <= MAX_IMAGE_BYTES) {
      return {
        dataUrl,
        bytes: estimateDataUrlBytes(dataUrl),
      };
    }
    quality = Math.max(0.4, quality - 0.12);
    maxDim = Math.round(maxDim * 0.82);
  }

  if (estimateDataUrlBytes(dataUrl) > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds 300 KB even after compression. Choose a smaller photo.');
  }

  return {
    dataUrl,
    bytes: estimateDataUrlBytes(dataUrl),
  };
}
