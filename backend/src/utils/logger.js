/**
 * @file Structured JSON logger with automatic field redaction and 5 MB x3 log file rotation.
 * @description Prevents PII/credential leaks (passkey, OTP, JWT, PIN) across console and log files.
 * @module @necxchange/backend/utils/logger
 */

import fs from 'node:fs';
import path from 'node:path';
import { LOG_LEVEL_WEIGHTS, LOG_MAX_BYTES, LOG_ROTATION_COUNT } from '../config/constants.js';

const REDACTED_MASK = '[REDACTED]';
const SENSITIVE_KEYS = new Set([
  'passkey',
  'passkeyHash',
  'newPasskey',
  'otp',
  'otpCode',
  'token',
  'authorization',
  'pin',
  'jwtSecret',
]);

/**
 * Deeply clone an object while masking sensitive keys (`passkey`, `otp`, `token`, `pin`, etc.).
 *
 * @param {unknown} payload - Log metadata value.
 * @returns {unknown} Redacted copy safe for stdout or disk logs.
 */
export function redactLogFields(payload) {
  if (!payload || typeof payload !== 'object') {
    return payload;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => redactLogFields(item));
  }
  const cleanEntries = Object.entries(payload).map(([key, val]) => [
    key,
    SENSITIVE_KEYS.has(key) ? REDACTED_MASK : redactLogFields(val),
  ]);
  return Object.fromEntries(cleanEntries);
}

function rotateLogFilesIfNeeded(logFilePath) {
  if (!fs.existsSync(logFilePath) || fs.statSync(logFilePath).size < LOG_MAX_BYTES) {
    return;
  }
  for (let idx = LOG_ROTATION_COUNT - 1; idx >= 1; idx -= 1) {
    const src = `${logFilePath}.${idx}`;
    const dst = `${logFilePath}.${idx + 1}`;
    if (fs.existsSync(src)) {
      fs.renameSync(src, dst);
    }
  }
  fs.renameSync(logFilePath, `${logFilePath}.1`);
}

function appendLogLine(logFilePath, line) {
  try {
    fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
    rotateLogFilesIfNeeded(logFilePath);
    fs.appendFileSync(logFilePath, `${line}\n`, 'utf8');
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
    message,
    ...redactLogFields(meta || {}),
  });
  if (!config.silent) {
    const stream = msgLevel === 'error' ? console.error : console.log;
    stream(line);
  }
  if (config.logFilePath) {
    appendLogLine(config.logFilePath, line);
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
    logFilePath:
      options.enableFile && options.logDir ? path.join(options.logDir, 'necxchange.log') : null,
    silent: Boolean(options.silent),
  };

  return {
    debug: (msg, meta) => emitStructuredLog(config, 'debug', msg, meta),
    info: (msg, meta) => emitStructuredLog(config, 'info', msg, meta),
    warn: (msg, meta) => emitStructuredLog(config, 'warn', msg, meta),
    error: (msg, meta) => emitStructuredLog(config, 'error', msg, meta),
  };
}
