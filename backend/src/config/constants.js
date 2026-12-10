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
export const HTTP_CONTENT_TOO_LARGE = 413;
export const HTTP_UNPROCESSABLE = 422;
export const HTTP_TOO_MANY_REQUESTS = 429;
export const HTTP_INTERNAL = 500;
export const HTTP_SERVICE_UNAVAILABLE = 503;

export const JWT_ISSUER = 'necxchange-api';
export const JWT_AUDIENCE = 'necxchange-portal';
export const JWT_STUDENT_TTL = '2h';
export const JWT_ADMIN_TTL = '30m';

export const LOCKOUT_THRESHOLD = 3;
export const OTP_LOCKOUT_THRESHOLD = 5;
export const LOCKOUT_BASE_COOLDOWN_MS = 15000;
export const LOCKOUT_MAX_COOLDOWN_MS = 900000;
export const LOCKOUT_RECORD_TTL_MS = 1800000;
export const HEALTH_PING_CACHE_MS = 5000;
export const HEALTH_RATE_LIMIT_MAX = 60;

export const JSON_BODY_LIMIT = '450kb';
export const LIST_IMAGE_PAGE_CAP_BYTES = 100 * 1024;
export const COMPRESSION_THRESHOLD_BYTES = 1024;
export const KEEP_ALIVE_TIMEOUT_MS = 65000;
export const HEADERS_TIMEOUT_MS = 66000;
export const REQUEST_TIMEOUT_MS = 30000;
export const SHUTDOWN_FORCE_MS = 10000;
export const SWEEP_JITTER_MAX_MS = 3000;
export const RETRY_AFTER_INFLIGHT_SEC = '2';

export const MONGO_MAX_POOL_SIZE = 10;
export const MONGO_SERVER_TIMEOUT_MS = 5000;
export const MONGO_SOCKET_TIMEOUT_MS = 30000;

export const WEAK_ADMIN_PINS = new Set(['2026', '0000', '1111', '1234', '123456', 'admin']);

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

export const RENAME_MAX_RETRIES = 3;
export const RENAME_RETRY_DELAY_MS = 15;
export const JSON_INDENT_SPACES = 2;
