/**
 * @file Frontend campus domain constants bridged cleanly from `@necxchange/shared` plus UI/crypto constants.
 * @description Ensures single source of truth with zero duplicated business rules across workspaces.
 * @module @necxchange/frontend/lib/constants
 */

import {
  ACADEMIC_YEARS,
  ADMIN_DEMO_PIN,
  BLOCKS,
  BRANCHES,
  CATEGORIES,
  GENDERS,
  INSPECTION_CHECKS,
  LOCK_TIMEOUT_MS,
  MAX_IMAGE_BYTES,
  MAX_OTP_ATTEMPTS,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  PHONE_LENGTH,
  REPORT_REASONS,
  USAGE_OPTIONS,
} from '@necxchange/shared';

export {
  ACADEMIC_YEARS,
  ADMIN_DEMO_PIN,
  BLOCKS,
  BRANCHES,
  CATEGORIES,
  GENDERS,
  INSPECTION_CHECKS,
  LOCK_TIMEOUT_MS,
  MAX_IMAGE_BYTES,
  MAX_OTP_ATTEMPTS,
  MEETUP_SPOTS,
  MEETUP_TIMES,
  PHONE_LENGTH,
  REPORT_REASONS,
  USAGE_OPTIONS,
};

export const REG_ID_REQUIRED_LENGTH = 12;
export const PASSKEY_MIN_LENGTH = 6;
export const HALL_TICKET_MIN_LENGTH = 5;
export const IMAGE_COMPRESSION_MAX_DIM = 900;
export const IMAGE_THUMBNAIL_DIM = 320;
export const IMAGE_INIT_QUALITY = 0.82;
export const IMAGE_MIN_QUALITY = 0.4;
export const IMAGE_QUALITY_STEP = 0.12;
export const IMAGE_SCALE_STEP = 0.82;
export const IMAGE_COMPRESSION_ATTEMPTS = 6;
export const SEARCH_DEBOUNCE_MS = 300;
export const API_TIMEOUT_MS = 4500;
export const HEALTH_RETRY_BASE_MS = 5000;
export const HEALTH_RETRY_MAX_MS = 30000;

export const SHA256_SHIFTS = Object.freeze({
  SIGMA0_A: 2, SIGMA0_B: 13, SIGMA0_C: 22,
  SIGMA1_A: 6, SIGMA1_B: 11, SIGMA1_C: 25,
  LOWER0_A: 7, LOWER0_B: 18, LOWER0_C: 3,
  LOWER1_A: 17, LOWER1_B: 19, LOWER1_C: 10,
  LOOKBACK_15: 15, LOOKBACK_7: 7, LOOKBACK_2: 2,
  IDX_D: 3, IDX_E: 4, IDX_F: 5, IDX_G: 6, IDX_H: 7,
});

export const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export const SHA256_INIT = Object.freeze([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

export const SAMPLE_PHOTO_OPTIONS = Object.freeze([
  { id: 'drafter', label: 'Drafter Kit' },
  { id: 'lab apron', label: 'Lab Apron' },
  { id: 'scientific calculator', label: 'Scientific Calculator' },
  { id: 'books', label: 'Engineering Books' },
  { id: 'other', label: 'General Gear' },
]);

export const LOGO_HEIGHT_HERO = 50;
export const LOGO_HEIGHT_DEFAULT = 46;
export const LOGO_WIDTH_RATIO = 1.18;
export const BRAND_EMBLEM_NAV_SIZE = 34;
export const BRAND_EMBLEM_DEFAULT_SIZE = 36;
export const CARD_IMG_WIDTH = 320;
export const CARD_IMG_HEIGHT = 200;
export const TEXTAREA_DEFAULT_ROWS = 3;
export const REPORT_TEXTAREA_ROWS = 4;
export const REPORT_DETAILS_MIN_LEN = 10;
export const OTP_TICK_INTERVAL_MS = 1000;
export const SECONDS_PER_MINUTE = 60;
export const ADVISOR_CARD_LIMIT = 6;
export const QUEUE_SLOTS = Object.freeze([1, 2, 3]);
export const OTP_DIGIT_COUNT = 4;
export const RESET_REDIRECT_DELAY_MS = 1200;
export const RESET_STEP_VERIFY = 2;
export const RESET_STEP_PASSWORD = 3;
export const BYTES_PER_KB = 1024;
export const FIRST_YR_MAX_ACTIVE = 2;
export const ADMIN_RECENT_REPORT_LIMIT = 3;

export const SEED_ROSTER_ROWS = Object.freeze([
  { regId: '22NEC0000501', gender: 'Male', year: '3rd', branch: 'CSE' },
  { regId: '24NEC0004201', gender: 'Male', year: '1st', branch: 'AIML' },
  { regId: '23NEC0000412', gender: 'Male', year: '2nd', branch: 'ECE' },
  { regId: '24NEC0000518', gender: 'Male', year: '1st', branch: 'CSE' },
  { regId: '22NEC0000314', gender: 'Male', year: '3rd', branch: 'Mechanical' },
  { regId: '21NEC0000405', gender: 'Female', year: '4th', branch: 'ECE' },
  { regId: '24NEC0004302', gender: 'Female', year: '1st', branch: 'AI' },
  { regId: '23NEC0000210', gender: 'Female', year: '2nd', branch: 'EEE' },
  { regId: '24NEC0000591', gender: 'Male', year: '1st', branch: 'CSE' },
  { regId: '24NEC0000592', gender: 'Female', year: '1st', branch: 'ECE' },
  { regId: '23NEC0000601', gender: 'Male', year: '2nd', branch: 'Civil' },
  { regId: '22NEC0000705', gender: 'Female', year: '3rd', branch: 'AIML' },
]);

export const SEED_OFFSETS = Object.freeze({
  H1: 1, H3: 3, H4: 4, H5: 5, H9: 9, H10: 10, H11: 11, H12: 12, H14: 14, H15: 15, H16: 16, H18: 18,
  H20: 20, H26: 26, H28: 28, H36: 36, H48: 48, H50: 50, H60: 60, H62: 62, H70: 70, H72: 72, H75: 75,
  H80: 80, H90: 90, H96: 96, H110: 110, H120: 120, H150: 150, H160: 160, H170: 170, H180: 180,
  H190: 190, H200: 200, H220: 220, H240: 240,
  M8: 8, M9: 9, D5: 5,
  P150: 150, P220: 220, P250: 250, P300: 300, P380: 380, P400: 400, P450: 450, P550: 550,
  P650: 650, P680: 680, P700: 700, P820: 820, P950: 950, P1250: 1250,
});

