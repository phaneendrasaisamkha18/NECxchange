/**
 * @file Centralized backend protocol constants, byte ceilings, HTTP statuses, and magic-byte signatures.
 * @description Keeps all backend configuration constants inside `config/` with zero magic literals elsewhere.
 * @module @necxchange/backend/config/constants
 */

export const HTTP_OK = 200;
export const HTTP_CREATED = 201;
export const HTTP_BAD_REQUEST = 400;
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_FORBIDDEN = 403;
export const HTTP_NOT_FOUND = 404;
export const HTTP_CONFLICT = 409;
export const HTTP_TOO_MANY_REQUESTS = 429;
export const HTTP_INTERNAL = 500;

export const REQUEST_ID_MAX_LEN = 64;
export const LOG_MAX_BYTES = 5 * 1024 * 1024;
export const LOG_ROTATION_COUNT = 3;

export const LOG_LEVEL_WEIGHTS = new Map([
  ['debug', 10],
  ['info', 20],
  ['warn', 30],
  ['error', 40],
]);

export const PNG_MAGIC_BYTES = Object.freeze([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const JPEG_MAGIC_BYTES = Object.freeze([0xff, 0xd8, 0xff]);

export const CACHE_LISTINGS_TTL_MS = 30000;
export const CACHE_STATS_TTL_MS = 15000;
export const SWEEP_INTERVAL_MS = 15000;
export const PROD_BCRYPT_ROUNDS = 10;
export const TEST_BCRYPT_ROUNDS = 4;
export const OTP_STRIKE_COUNT = 3;
export const LISTING_PRICE_DEFAULT = 0;
export const ZERO_OFFSET = 0;

export const RENAME_MAX_RETRIES = 3;
export const RENAME_RETRY_DELAY_MS = 15;
export const JSON_INDENT_SPACES = 2;
