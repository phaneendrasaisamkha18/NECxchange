/**
 * @file Request correlation ID and structured HTTP access logger middleware.
 * @description Attaches `x-request-id` and emits redacted JSON access logs on response completion.
 * @module @necxchange/backend/middleware/requestId
 */

import crypto from 'node:crypto';
import { REQUEST_ID_MAX_LEN } from '../config/constants.js';

/**
 * Create Express middleware assigning a correlation ID and logging latency on finish.
 *
 * @param {object} logger - Structured JSON logger instance.
 * @returns {Function} Express middleware function.
 */
export function createRequestLoggerMiddleware(logger) {
  return function requestContextMiddleware(req, res, next) {
    const incomingId = req.headers['x-request-id'];
    const requestId =
      typeof incomingId === 'string' && incomingId.trim().length > 0
        ? incomingId.trim().slice(0, REQUEST_ID_MAX_LEN)
        : crypto.randomUUID();
    const startMs = Date.now();

    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    res.on('finish', () => {
      logger.info('http_request', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - startMs,
      });
    });

    next();
  };
}
