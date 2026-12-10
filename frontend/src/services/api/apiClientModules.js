/**
 * @file HTTP REST endpoint adapters paired cleanly with Express backend routes.
 * @description Translates UI service signatures to REST paths and persists returned auth/admin JWTs.
 * @module @necxchange/frontend/services/api/apiClientModules
 */

import { generateUuid } from '../../lib/clock';
import { readAdminToken, writeAdminToken, writeApiToken, writeSessionUserId } from '../storage';
import { apiRequest } from './httpClient';

async function postWithSessionSync(path, body) {
  const res = await apiRequest(path, { method: 'POST', body });
  if (res.ok && res.data?.token) {
    writeApiToken(res.data.token);
    writeSessionUserId(res.data.user?.id || null);
  }
  return res;
}

/**
 * Register a new student over HTTP and persist JWT bearer token.
 *
 * @param {object} payload - Sign-up fields.
 * @returns {Promise<object>} Signup response envelope.
 */
export function signUpApi(payload) {
  return postWithSessionSync('/auth/signup', payload);
}

/**
 * Log in student over HTTP and persist returned JWT token.
 *
 * @param {{ regId: string, passkey: string }} creds - Login credentials.
 * @returns {Promise<object>} Auth response envelope.
 */
export function loginApi(creds) {
  return postWithSessionSync('/auth/login', creds);
}

/**
 * Clear JWT bearer token and close server session.
 *
 * @returns {Promise<object>} Logout confirmation envelope.
 */
export async function logoutApi() {
  writeApiToken(null);
  writeSessionUserId(null);
  return apiRequest('/auth/logout', { method: 'POST', body: {} });
}

/**
 * Switch active demo user over HTTP and store resulting JWT.
 *
 * @param {string} userId - Demo account ID.
 * @returns {Promise<object>} Session switch envelope.
 */
export function quickSwitchApi(userId) {
  return postWithSessionSync('/auth/demo-switch', { userId });
}

/**
 * Unlock Faculty Governance panel using PIN and persist signed admin token.
 *
 * @param {{ pin: string }} params - PIN credential object.
 * @returns {Promise<object>} Admin unlock envelope.
 */
export async function verifyAdminPinApi(params) {
  const res = await apiRequest('/admin/unlock', { method: 'POST', body: { pin: params.pin } });
  if (res.ok && res.data?.adminToken) {
    writeAdminToken(res.data.adminToken);
    return { ok: true, data: { unlocked: true }, error: null };
  }
  return res;
}

/**
 * Check whether an admin token is currently cached in storage.
 *
 * @returns {Promise<object>} Admin session status envelope.
 */
export async function getAdminSessionApi() {
  return { ok: true, data: { unlocked: Boolean(readAdminToken()) }, error: null };
}

/**
 * Lock Faculty Governance access by revoking server admin session token cleanly.
 *
 * @returns {Promise<object>} Lock acknowledgement envelope.
 */
export async function lockAdminSessionApi() {
  await apiRequest('/admin/lock', { method: 'POST', body: {} }).catch(() => undefined);
  writeAdminToken(null);
  return { ok: true, data: { unlocked: false }, error: null };
}

/**
 * Upload faculty CSV roster over HTTP using verified faculty admin token.
 *
 * @param {{ csvText: string }} params - CSV payload object.
 * @returns {Promise<object>} Roster import summary envelope.
 */
export function uploadRosterApi(params) {
  return apiRequest('/auth/roster', {
    method: 'POST',
    body: { csvText: params.csvText },
  });
}

function buildCreateListingBody(payload) {
  const photo = String(payload.photoDataUrl || '');
  return {
    itemName: payload.itemName,
    description: payload.description || '',
    mode: payload.mode,
    price: Number(payload.price || 0),
    originalPrice: Number(payload.originalPrice || 0),
    usage: payload.usage,
    meetUpSpot: payload.meetUpSpot,
    meetUpTime: payload.meetUpTime,
    photoDataUrl: photo.startsWith('data:image/svg') ? '' : photo,
    hallTicketNo: payload.hallTicketNo || '',
  };
}

/**
 * Create a new unrestricted campus listing via strict backend POST `/api/listings` with Idempotency-Key.
 *
 * @param {object} payload - Controlled Sell/Donate form state.
 * @returns {Promise<object>} Created listing envelope.
 */
export function createListingApi(payload) {
  return apiRequest('/listings', {
    method: 'POST',
    headers: { 'Idempotency-Key': payload.idempotencyKey || generateUuid() },
    body: buildCreateListingBody(payload),
  });
}

/**
 * Query filtered portal listings from `/api/listings` with optional cancellation signal.
 *
 * @param {object} [filters={}] - Branch, category, mode, and search filter keys.
 * @param {AbortSignal} [signal] - Optional request cancellation signal.
 * @returns {Promise<object>} Filtered listings envelope.
 */
export function getListingsApi(filters = {}, signal = undefined) {
  const params = new URLSearchParams();
  for (const key of ['branch', 'category', 'mode', 'search']) {
    const val = Reflect.get(filters, key);
    if (val) {
      params.set(key, val);
    }
  }
  const qs = params.toString();
  return apiRequest(`/listings${qs ? `?${qs}` : ''}`, { signal });
}

/**
 * Query unauthenticated public deployment flags (`/api/config/public`).
 *
 * @returns {Promise<object>} Public configuration flags envelope (`demoData`, `apiVersion`).
 */
export function getPublicConfigApi() {
  return apiRequest('/config/public');
}

/**
 * Query Campus Gear & Shortage Advisor endpoint and project response compatibly.
 *
 * @param {{ query?: string }} [params={}] - Student query parameters.
 * @returns {Promise<object>} Advisor reply, shortages, Pass-it-on prompt, and matches.
 */
export async function askAssistantApi(params = {}) {
  const res = await apiRequest('/advisor/query', {
    method: 'POST',
    body: { query: params.query || '' },
  });
  if (!res.ok) {
    return res;
  }
  return {
    ok: true,
    data: {
      reply: res.data.summary,
      matchedListings: (res.data.recommendations || []).map((rec) => ({
        ...rec.listing,
        advisorReason: rec.reason,
      })),
      shortages: res.data.shortages || [],
      passItOnPrompt: res.data.passItOnPrompt || '',
      suggestedChips: [
        'Free items in Donation Box',
        '1st year checklist',
        'Drafter under 300',
        'Scientific calculator',
      ],
    },
    error: null,
  };
}
