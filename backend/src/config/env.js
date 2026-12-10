/**
 * @file Environment variable loader and fail-fast Zod validator for production secrets and DB config.
 * @description Validates ports, CORS origins, JWT secret strength, non-default FACULTY_PIN/ADMIN_PIN, and Mongo driver settings.
 * @module @necxchange/backend/config/env
 */

import path from 'node:path';
import { MAX_CACHE_BYTES } from '@necxchange/shared';
import { z } from 'zod';
import { WEAK_ADMIN_PINS } from './constants.js';

const DEFAULT_PORT = 4000;
const MIN_JWT_SECRET_LEN = 32;
const DEFAULT_RATE_WINDOW_MS = 900000;
const DEFAULT_RATE_MAX = 300;
const DEFAULT_SEED_PIN = '2026';
const DEFAULT_DEV_ORIGIN = 'http://localhost:5173';
const DEFAULT_PROD_ORIGINS =
  'https://necxchange.vercel.app,https://ne-cxchange-frontend.vercel.app';
const PLACEHOLDER_SECRET_REGEX = /replace-with|changeme|dev-secret/i;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  CORS_ORIGIN: z.string().trim().min(1).default(`${DEFAULT_PROD_ORIGINS},${DEFAULT_DEV_ORIGIN}`),
  ALLOWED_ORIGINS: z.string().trim().optional(),
  DB_DRIVER: z.enum(['file', 'mongo']).optional(),
  MONGODB_URI: z.string().trim().optional(),
  MONGODB_DB_NAME: z.string().trim().optional(),
  SEED_DEMO_DATA: z.enum(['true', 'false']).optional(),
  DEMO_MODE: z.enum(['true', 'false']).optional(),
  ADMIN_PIN: z.string().trim().min(4).default(DEFAULT_SEED_PIN),
  JWT_SECRET: z.string().trim().min(16).default('local-dev-only-jwt-secret-key-min-32-chars!!'),
  DATA_DIR: z.string().trim().min(1).default('./data'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LOG_DIR: z.string().trim().min(1).default('./logs'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(DEFAULT_RATE_WINDOW_MS),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(DEFAULT_RATE_MAX),
  CACHE_MAX_BYTES: z.coerce.number().int().positive().default(MAX_CACHE_BYTES),
});

function mergePinAlias(rawEnv) {
  const source = { ...rawEnv };
  if (!source.ADMIN_PIN && source.FACULTY_PIN) {
    source.ADMIN_PIN = source.FACULTY_PIN;
  }
  return source;
}

function resolveRawOrigins(cfg) {
  return String(cfg.ALLOWED_ORIGINS || cfg.CORS_ORIGIN || '').trim();
}

function validateMongoUri(rawUri) {
  const clean = String(rawUri || '').trim();
  if (!clean) {
    return '';
  }
  if (!/^mongodb(?:\+srv)?:\/\//i.test(clean)) {
    throw new Error('FATAL: MONGODB_URI must begin with mongodb:// or mongodb+srv://.');
  }
  return clean;
}

function resolveDbDriver(cfg, mongoUri) {
  if (cfg.DATA_DIR === ':memory:') {
    return 'file';
  }
  if (cfg.DB_DRIVER) {
    return cfg.DB_DRIVER;
  }
  return mongoUri ? 'mongo' : 'file';
}

function assertProductionSecrets(cfg, dbDriver, mongoUri) {
  if (cfg.JWT_SECRET.length < MIN_JWT_SECRET_LEN || PLACEHOLDER_SECRET_REGEX.test(cfg.JWT_SECRET)) {
    throw new Error('FATAL: Production JWT_SECRET must be >= 32 characters and non-placeholder.');
  }
  if (resolveRawOrigins(cfg) === '*') {
    throw new Error('FATAL: Production CORS_ORIGIN cannot be wildcard (*).');
  }
  if (WEAK_ADMIN_PINS.has(cfg.ADMIN_PIN)) {
    throw new Error('FATAL: Production ADMIN_PIN must override weak or default demo values.');
  }
  if (dbDriver === 'mongo' && !mongoUri) {
    throw new Error('FATAL: Production MONGODB_URI is required when DB_DRIVER=mongo.');
  }
}

function buildAllowedOrigins(rawOriginString, nodeEnv) {
  const configured = rawOriginString
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (configured.includes('*')) {
    return ['*'];
  }
  if (nodeEnv === 'production') {
    return Array.from(new Set(configured));
  }
  return Array.from(new Set([...configured, DEFAULT_DEV_ORIGIN]));
}

function resolveSeedDemoFlag(cfg) {
  if (cfg.SEED_DEMO_DATA !== undefined) {
    return cfg.SEED_DEMO_DATA === 'true';
  }
  return cfg.NODE_ENV !== 'production';
}

function resolveDemoModeFlag(cfg) {
  if (cfg.DEMO_MODE !== undefined) {
    return cfg.DEMO_MODE === 'true';
  }
  return cfg.NODE_ENV !== 'production';
}

function buildResolvedEnv(cfg, dbDriver, mongoUri) {
  const seedDemoData = resolveSeedDemoFlag(cfg);
  const demoMode = resolveDemoModeFlag(cfg);
  const isMemoryStore = cfg.DATA_DIR === ':memory:';
  return {
    ...cfg,
    DB_DRIVER: dbDriver,
    MONGODB_URI: mongoUri,
    MONGODB_DB_NAME: cfg.MONGODB_DB_NAME ? cfg.MONGODB_DB_NAME.trim() : undefined,
    SEED_DEMO_DATA: seedDemoData,
    DEMO_MODE: demoMode,
    DEMO_ENDPOINTS_ENABLED: Boolean(seedDemoData && demoMode),
    IS_MEMORY: isMemoryStore,
    RESOLVED_DATA_DIR: isMemoryStore ? ':memory:' : path.resolve(cfg.DATA_DIR),
    RESOLVED_LOG_DIR: path.resolve(cfg.LOG_DIR),
    ALLOWED_ORIGINS: buildAllowedOrigins(resolveRawOrigins(cfg), cfg.NODE_ENV),
  };
}

/**
 * Parse and validate backend environment configuration, resolving paths, driver mode, and production safety checks.
 *
 * @param {Record<string, string|undefined>} [rawEnv=process.env] - Source environment map.
 * @returns {object} Validated configuration object.
 * @throws {Error} When required variables fail Zod validation or production safety checks.
 */
export function loadEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(mergePinAlias(rawEnv));
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  const cfg = parsed.data;
  const mongoUri = validateMongoUri(cfg.MONGODB_URI);
  const dbDriver = resolveDbDriver(cfg, mongoUri);
  if (cfg.NODE_ENV === 'production') {
    assertProductionSecrets(cfg, dbDriver, mongoUri);
  }
  return buildResolvedEnv(cfg, dbDriver, mongoUri);
}
