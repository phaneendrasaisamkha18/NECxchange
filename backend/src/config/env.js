/**
 * @file Environment variable loader and fail-fast Zod validator for production secrets.
 * @description Validates ports, CORS origin, JWT secret strength, and admin PIN at process startup.
 * @module @necxchange/backend/config/env
 */

import path from 'node:path';
import { z } from 'zod';

const DEFAULT_PORT = 4000;
const MIN_JWT_SECRET_LEN = 32;
const DEFAULT_RATE_WINDOW_MS = 900000;
const DEFAULT_RATE_MAX = 300;
const DEFAULT_SEED_PIN = '2026';
const DEFAULT_DEV_ORIGIN = 'http://localhost:5173';
const DEFAULT_PROD_ORIGIN = 'https://necxchange.vercel.app';
const PLACEHOLDER_SECRET_REGEX = /replace-with|changeme|dev-secret/i;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(DEFAULT_PORT),
  CORS_ORIGIN: z.string().trim().min(1).default(`${DEFAULT_PROD_ORIGIN},${DEFAULT_DEV_ORIGIN}`),
  ALLOWED_ORIGINS: z.string().trim().optional(),
  MONGODB_URI: z.string().trim().optional(),
  MONGODB_DB_NAME: z.string().trim().optional(),
  ADMIN_PIN: z.string().trim().min(4).default(DEFAULT_SEED_PIN),
  JWT_SECRET: z.string().trim().min(16).default('local-dev-only-jwt-secret-key-min-32-chars!!'),
  DATA_DIR: z.string().trim().min(1).default('./data'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LOG_DIR: z.string().trim().min(1).default('./logs'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(DEFAULT_RATE_WINDOW_MS),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(DEFAULT_RATE_MAX),
});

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

function assertProductionSafety(cfg) {
  if (cfg.NODE_ENV !== 'production') {
    return;
  }
  if (cfg.JWT_SECRET.length < MIN_JWT_SECRET_LEN || PLACEHOLDER_SECRET_REGEX.test(cfg.JWT_SECRET)) {
    throw new Error('FATAl: Production JWT_SECRET must be >= 32 characters and non-placeholder.');
  }
  if (resolveRawOrigins(cfg) === '*') {
    throw new Error('FATAL: Production CORS_ORIGIN cannot be wildcard (*).');
  }
  if (cfg.ADMIN_PIN === DEFAULT_SEED_PIN) {
    throw new Error('FATAL: Production ADMIN_PIN must override the default demo PIN.');
  }
}

function buildAllowedOrigins(rawOriginString) {
  const configured = rawOriginString
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (configured.includes('*')) {
    return ['*'];
  }
  return Array.from(new Set([...configured, DEFAULT_DEV_ORIGIN]));
}

/**
 * Parse and validate backend environment configuration, resolving relative directories cleanly.
 *
 * @param {Record<string, string|undefined>} [rawEnv=process.env] - Source environment map.
 * @returns {object} Validated configuration object.
 */
export function loadEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  const cfg = parsed.data;
  assertProductionSafety(cfg);

  const isMemoryStore = cfg.DATA_DIR === ':memory:';
  return {
    ...cfg,
    MONGODB_URI: validateMongoUri(cfg.MONGODB_URI),
    MONGODB_DB_NAME: cfg.MONGODB_DB_NAME ? cfg.MONGODB_DB_NAME.trim() : undefined,
    IS_MEMORY: isMemoryStore,
    RESOLVED_DATA_DIR: isMemoryStore ? ':memory:' : path.resolve(cfg.DATA_DIR),
    RESOLVED_LOG_DIR: path.resolve(cfg.LOG_DIR),
    ALLOWED_ORIGINS: buildAllowedOrigins(resolveRawOrigins(cfg)),
  };
}
