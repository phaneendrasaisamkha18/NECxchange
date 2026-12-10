/**
 * @file Structured JSON logger with recursive segment/pattern redaction and 5 MB x3 log rotation.
 * @description Redacts credentials, tokens, OTPs, PINs, URIs, Error objects, and circular references safely.
 * @module @necxchange/backend/utils/logger
 */

import { LOG_LEVEL_WEIGHTS, LOG_MAX_BYTES, LOG_ROTATION_COUNT } from '../config/constants.js';
import { appendRotatingLogInside } from '../db/fileStore.js';

const LOG_FILE_NAME = 'necxchange.log';
const MAX_REDACT_DEPTH = 8;
const REDACTED_MASK = '[REDACTED]';
const REDACTED_JWT = '[REDACTED_JWT]';

const SENSITIVE_SEGMENTS = new Set([
  'pin',
  'otp',
  'passkey',
  'password',
  'token',
  'secret',
  'authorization',
  'cookie',
  'uri',
  'apikey',
  'hash',
]);

function splitKeySegments(rawKey) {
  return String(rawKey || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function isSensitiveKeyName(rawKey) {
  const segments = splitKeySegments(rawKey);
  if (segments.some((seg) => SENSITIVE_SEGMENTS.has(seg))) {
    return true;
  }
  return segments.some((seg, idx) => seg === 'api' && segments.at(idx + 1) === 'key');
}

function redactStringPatterns(text) {
  return String(text)
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, 'mongodb://[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g, REDACTED_JWT);
}

function redactErrorObject(err, depth, seen) {
  return redactObject(
    {
      name: err.name || 'Error',
      message: redactStringPatterns(err.message || ''),
      code: err.code || undefined,
    },
    depth + 1,
    seen
  );
}

function redactObject(obj, depth, seen) {
  if (seen.has(obj)) {
    return '[Circular]';
  }
  seen.add(obj);
  const cleanEntries = Object.entries(obj).map(([key, val]) => [
    key,
    isSensitiveKeyName(key) ? REDACTED_MASK : redactRecursive(val, depth + 1, seen),
  ]);
  return Object.fromEntries(cleanEntries);
}

function redactRecursive(value, depth, seen) {
  if (typeof value === 'string') {
    return redactStringPatterns(value);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  if (depth > MAX_REDACT_DEPTH) {
    return '[MaxDepth]';
  }
  if (value instanceof Error) {
    return redactErrorObject(value, depth, seen);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactRecursive(item, depth + 1, seen));
  }
  return redactObject(value, depth, seen);
}

/**
 * Deeply clone any log payload while redacting sensitive key segments and credential strings.
 *
 * @param {unknown} payload - Log metadata value or Error instance.
 * @returns {unknown} Redacted copy safe for stdout or disk logs.
 */
export function redactLogFields(payload) {
  return redactRecursive(payload, 0, new WeakSet());
}

function appendLogLine(logDir, line) {
  try {
    appendRotatingLogInside(logDir, LOG_FILE_NAME, {
      line,
      maxBytes: LOG_MAX_BYTES,
      maxBackups: LOG_ROTATION_COUNT,
    });
  } catch {
    // Non-fatal file logging fallback
  }
}

function emitStructuredLog(config, msgLevel, message, meta) {
  const defaultWeight = LOG_LEVEL_WEIGHTS.get('info');
  const weight = LOG_LEVEL_WEIGHTS.get(msgLevel) || defaultWeight;
  if (weight < config.minWeight) {
    return;
  }
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level: msgLevel,
    message: redactStringPatterns(message),
    ...redactLogFields(meta || {}),
  });
  if (!config.silent) {
    const stream = msgLevel === 'error' ? console.error : console.log;
    stream(line);
  }
  if (config.logDir) {
    appendLogLine(config.logDir, line);
  }
}

/**
 * Create a structured JSON logger with level filtering and optional rotating file output.
 *
 * @param {{ level?: string, logDir?: string|null, enableFile?: boolean, silent?: boolean }} [options] - Logger configuration.
 * @returns {{ debug: Function, info: Function, warn: Function, error: Function }} Structured logger instance.
 */
export function createLogger(options = {}) {
  const level = options.level || 'info';
  const infoWeight = LOG_LEVEL_WEIGHTS.get('info');
  const config = {
    minWeight: LOG_LEVEL_WEIGHTS.get(level) || infoWeight,
    logDir: options.enableFile && options.logDir ? options.logDir : null,
    silent: Boolean(options.silent),
  };

  return {
    debug: (msg, meta) => emitStructuredLog(config, 'debug', msg, meta),
    info: (msg, meta) => emitStructuredLog(config, 'info', msg, meta),
    warn: (msg, meta) => emitStructuredLog(config, 'warn', msg, meta),
    error: (msg, meta) => emitStructuredLog(config, 'error', msg, meta),
  };
}
