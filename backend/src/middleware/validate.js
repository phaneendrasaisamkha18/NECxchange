/**
 * @file Strict Zod request body, query, params, and NoSQL-operator key guard middlewares.
 * @description Rejects invalid shapes, `$` operators, dot keys, and prototype-pollution keys with HTTP 400.
 * @module @necxchange/backend/middleware/validate
 */

import { ValidationError } from '../utils/errors.js';
import { hasUnsafeObjectKeys } from '../utils/sanitize.js';

function firstValidationError(parsed, fallbackMsg) {
  const issues = parsed.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
  return new ValidationError(issues[0]?.message || fallbackMsg, issues);
}

/**
 * Reject requests containing `$...`, `.`, `__proto__`, `constructor`, or `prototype` keys anywhere in body, query, or params.
 *
 * @param {import('express').Request} req - Incoming request.
 * @param {import('express').Response} _res - Unused response.
 * @param {import('express').NextFunction} next - Express continuation.
 * @returns {void}
 */
export function rejectUnsafePayloadMiddleware(req, _res, next) {
  const queryCopy = req.query ? { ...req.query } : {};
  const paramsCopy = req.params ? { ...req.params } : {};
  if (
    hasUnsafeObjectKeys(req.body) ||
    hasUnsafeObjectKeys(queryCopy) ||
    hasUnsafeObjectKeys(paramsCopy)
  ) {
    next(new ValidationError('Unsafe or malformed payload keys rejected.'));
    return;
  }
  next();
}

/**
 * Validate `req.body` against a strict Zod schema and attach cleaned data to `req.validatedBody`.
 *
 * @param {import('zod').ZodTypeAny} schema - Strict Zod validator.
 * @returns {Function} Express middleware.
 */
export function validateBody(schema) {
  return function bodyValidator(req, _res, next) {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      next(firstValidationError(parsed, 'Invalid request payload.'));
      return;
    }
    req.validatedBody = parsed.data;
    next();
  };
}

/**
 * Validate a shallow copy of `req.query` against a strict Zod schema and attach cleaned data to `req.validatedQuery`.
 *
 * @param {import('zod').ZodTypeAny} schema - Strict Zod query validator.
 * @returns {Function} Express middleware.
 */
export function validateQuery(schema) {
  return function queryValidator(req, _res, next) {
    const queryCopy = req.query ? { ...req.query } : {};
    const parsed = schema.safeParse(queryCopy);
    if (!parsed.success) {
      next(firstValidationError(parsed, 'Invalid query parameters.'));
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}

/**
 * Validate route parameters (`:id`, `:reqId`, etc.) against strict allow-list patterns before DB access.
 *
 * @param {import('zod').ZodTypeAny} schema - Strict Zod params schema.
 * @returns {Function} Express middleware.
 */
export function validateParams(schema) {
  return function paramsValidator(req, _res, next) {
    const paramsCopy = req.params ? { ...req.params } : {};
    const parsed = schema.safeParse(paramsCopy);
    if (!parsed.success) {
      next(firstValidationError(parsed, 'Invalid identifier parameter.'));
      return;
    }
    req.validatedParams = parsed.data;
    next();
  };
}
