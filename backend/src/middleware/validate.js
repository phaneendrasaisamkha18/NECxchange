/**
 * @file Zod request body and query validation middleware factory.
 * @description Rejects invalid types, overlong inputs, and unexpected keys with uniform 400 errors.
 * @module @necxchange/backend/middleware/validate
 */

import { ValidationError } from '../utils/errors.js';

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
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      const firstMsg = issues[0]?.message || 'Invalid request payload.';
      next(new ValidationError(firstMsg, issues));
      return;
    }
    req.validatedBody = parsed.data;
    next();
  };
}

/**
 * Validate `req.query` against a strict Zod schema and attach cleaned data to `req.validatedQuery`.
 *
 * @param {import('zod').ZodTypeAny} schema - Strict Zod query validator.
 * @returns {Function} Express middleware.
 */
export function validateQuery(schema) {
  return function queryValidator(req, _res, next) {
    const parsed = schema.safeParse(req.query ?? {});
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new ValidationError(issues[0]?.message || 'Invalid query parameters.', issues));
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}
