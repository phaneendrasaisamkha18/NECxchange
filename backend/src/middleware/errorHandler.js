/**
 * @file Centralized JSON error handler and 404 fallback middleware.
 * @description Guarantees `{ ok: false, data: null, error, code }` contract and hides stack traces in production.
 * @module @necxchange/backend/middleware/errorHandler
 */

import { HTTP_INTERNAL, HTTP_NOT_FOUND } from '../config/constants.js';
import { AppError } from '../utils/errors.js';

/**
 * 404 route-not-found handler matching the canonical `{ ok, data, error }` contract.
 *
 * @param {object} req - Express request.
 * @param {object} res - Express response.
 */
export function notFoundHandler(req, res) {
  res.status(HTTP_NOT_FOUND).json({
    ok: false,
    data: null,
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`,
    code: 'ERR_NOT_FOUND',
    requestId: req.requestId || null,
  });
}

function resolveClientMessage(err, isOperational, isProduction) {
  const rawMessage = err && err.message ? err.message : 'Unexpected error.';
  return isOperational || !isProduction ? rawMessage : 'An unexpected server error occurred.';
}

function buildErrorResponsePayload(err, req, isProduction) {
  const isOperational = err instanceof AppError || Boolean(err && err.isOperational);
  const status = isOperational ? err.status : HTTP_INTERNAL;
  const code = isOperational ? err.code : 'ERR_INTERNAL';

  return {
    status,
    code,
    isOperational,
    body: {
      ok: false,
      data: null,
      error: resolveClientMessage(err, isOperational, isProduction),
      code,
      details: err && err.details ? err.details : null,
      requestId: req.requestId || null,
    },
  };
}

/**
 * Create the terminal Express error-handling middleware.
 *
 * @param {{ env: object, logger: object }} deps - Environment and structured logger.
 * @returns {Function} 4-argument Express error middleware.
 */
export function createErrorHandler({ env, logger }) {
  const isProduction = env.NODE_ENV === 'production';

  return function errorHandler(err, req, res, _next) {
    const resolved = buildErrorResponsePayload(err, req, isProduction);
    if (!resolved.isOperational || resolved.status >= HTTP_INTERNAL) {
      logger.error('unhandled_api_error', {
        requestId: req.requestId,
        code: resolved.code,
        message: err?.message,
        stack: isProduction ? undefined : err?.stack,
      });
    }
    res.status(resolved.status).json(resolved.body);
  };
}
