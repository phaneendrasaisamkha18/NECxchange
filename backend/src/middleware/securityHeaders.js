/**
 * @file HTTP API security headers and strict no-store cache controls for sensitive endpoints.
 * @description Enforces CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and no-store policies.
 * @module @necxchange/backend/middleware/securityHeaders
 */

const API_CSP = "default-src 'none'; frame-ancestors 'none'";
const HSTS_HEADER = 'max-age=63072000; includeSubDomains';
const PERMISSIONS_HEADER =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()';
const NO_STORE_PREFIXES = [
  '/api/auth',
  '/api/admin',
  '/api/reports',
  '/api/history',
  '/api/notifications',
];

function shouldApplyNoStore(req) {
  const path = String(req.path || '');
  if (NO_STORE_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return true;
  }
  return path.startsWith('/api/listings/') && path !== '/api/listings';
}

/**
 * Apply hardened HTTP security headers across all backend responses.
 *
 * @param {import('express').Request} req - Incoming HTTP request.
 * @param {import('express').Response} res - Outgoing HTTP response.
 * @param {import('express').NextFunction} next - Express continuation.
 * @returns {void}
 */
export function apiSecurityHeaders(req, res, next) {
  res.setHeader('Content-Security-Policy', API_CSP);
  res.setHeader('Strict-Transport-Security', HSTS_HEADER);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', PERMISSIONS_HEADER);
  if (shouldApplyNoStore(req)) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
}
