/**
 * @file Typed application error hierarchy for uniform Express JSON responses.
 * @description Maps domain failures to strict HTTP status codes without leaking internal stack traces.
 * @module @necxchange/backend/utils/errors
 */

import {
  HTTP_BAD_REQUEST,
  HTTP_CONFLICT,
  HTTP_FORBIDDEN,
  HTTP_INTERNAL,
  HTTP_NOT_FOUND,
  HTTP_TOO_MANY_REQUESTS,
  HTTP_UNAUTHORIZED,
} from '../config/constants.js';

/** Base operational error with HTTP status and machine error code. */
export class AppError extends Error {
  /**
   * Construct an operational application error.
   *
   * @param {string} message - Safe user-facing error message.
   * @param {number} [status=HTTP_INTERNAL] - HTTP status code.
   * @param {string} [code='ERR_INTERNAL'] - Stable error code.
   * @param {unknown} [details=null] - Optional non-sensitive structured field details.
   */
  constructor(message, status = HTTP_INTERNAL, code = 'ERR_INTERNAL', details = null) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

/** Input validation or schema failure (400). */
export class ValidationError extends AppError {
  /**
   * Construct validation error.
   *
   * @param {string} message - Validation message.
   * @param {unknown} [details=null] - Optional issue list.
   */
  constructor(message, details = null) {
    super(message, HTTP_BAD_REQUEST, 'ERR_VALIDATION', details);
  }
}

/** Authentication failure (401). */
export class AuthError extends AppError {
  /**
   * Construct auth error.
   *
   * @param {string} message - Authentication error message.
   */
  constructor(message) {
    super(message, HTTP_UNAUTHORIZED, 'ERR_UNAUTHORIZED');
  }
}

/** Authorization or campus portal restriction failure (403). */
export class ForbiddenError extends AppError {
  /**
   * Construct forbidden error.
   *
   * @param {string} message - Access denial reason.
   */
  constructor(message) {
    super(message, HTTP_FORBIDDEN, 'ERR_FORBIDDEN');
  }
}

/** Missing entity failure (404). */
export class NotFoundError extends AppError {
  /**
   * Construct not-found error.
   *
   * @param {string} message - Missing resource description.
   */
  constructor(message) {
    super(message, HTTP_NOT_FOUND, 'ERR_NOT_FOUND');
  }
}

/** State conflict such as duplicate ID or locked queue item (409). */
export class ConflictError extends AppError {
  /**
   * Construct conflict error.
   *
   * @param {string} message - Conflict description.
   * @param {string} [code='ERR_CONFLICT'] - Optional machine-readable error code.
   */
  constructor(message, code = 'ERR_CONFLICT') {
    super(message, HTTP_CONFLICT, code);
  }
}

/** Progressive brute-force cooldown or rate limit error (429). */
export class RateLimitError extends AppError {
  /**
   * Construct rate-limit error carrying Retry-After seconds.
   *
   * @param {string} message - Cooldown error message.
   * @param {number} retryAfterSeconds - Delay seconds for Retry-After header.
   */
  constructor(message, retryAfterSeconds) {
    super(message, HTTP_TOO_MANY_REQUESTS, 'ERR_LOCKED_OUT', { retryAfterSeconds });
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}
