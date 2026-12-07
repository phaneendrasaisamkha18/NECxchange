/**
 * @file HTTP REST endpoint adapters paired cleanly with Express backend routes.
 * @description Translates UI service signatures to REST paths and persists returned auth/admin JWTs.
 * @module @necxchange/frontend/services/api/apiClientModules
 */

import { ADMIN_DEMO_PIN } from '../../lib/constants';
import { readAdminToken, writeAdminToken, writeApiToken, writeSessionUserId } from '../storage';
import { apiRequest } from './httpClient';

/**
 * Register a new student over HTTP and persist JWT bearer token.
 *
 * @param {object} payload - Sign-up fields.
 * @returns {Promise<object>} Signup response envelope.
 */
export async function signUpApi(payload) {
  const res = await apiRequest('/auth/signup', { method: 'POST', body: payload });
  if (res.ok && res.data?.token) {
    writeApiToken(res.data.token);
    writeSessionUserId(res.data.user?.id || null);
  }
  return res;
}

/**
 * Log in student over HTTP and persist returned JWT token.
 *
 * @param {{ regId: string, passkey: string }} creds - Login credentials.
 * @returns {Promise<object>} Auth response envelope.
 */
export async function loginApi(creds) {
  const res = await apiRequest('/auth/login', { method: 'POST', body: creds });
  if (res.ok && res.data?.token) {
    writeApiToken(res.data.token);
    writeSessionUserId(res.data.user?.id || null);
  }
  return res;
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
export async function quickSwitchApi(userId) {
  const res = await apiRequest('/auth/demo-switch', { method: 'POST', body: { userId } });
  if (res.ok && res.data?.token) {
    writeApiToken(res.data.token);
    writeSessionUserId(res.data.user?.id || null);
  }
  return res;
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
 * Lock Faculty Governance access by removing cached admin token.
 *
 * @returns {Promise<object>} Lock acknowledgement envelope.
 */
export async function lockAdminSessionApi() {
  writeAdminToken(null);
  return { ok: true, data: { unlocked: false }, error: null };
}

/**
 * Upload faculty CSV roster over HTTP.
 *
 * @param {{ csvText: string }} params - CSV payload object.
 * @returns {Promise<object>} Roster import summary envelope.
 */
export function uploadRosterApi(params) {
  return apiRequest('/auth/roster', {
    method: 'POST',
    body: { csvText: params.csvText },
    headers: { 'x-admin-pin': ADMIN_DEMO_PIN },
  });
}

/**
 * Create a new unrestricted campus listing via strict backend POST `/api/listings`.
 *
 * @param {object} payload - Controlled Sell/Donate form state.
 * @returns {Promise<object>} Created listing envelope.
 */
export function createListingApi(payload) {
  return apiRequest('/listings', {
    method: 'POST',
    body: {
      itemName: payload.itemName,
      description: payload.description || '',
      mode: payload.mode,
      price: Number(payload.price || 0),
      originalPrice: Number(payload.originalPrice || 0),
      usage: payload.usage,
      meetUpSpot: payload.meetUpSpot,
      meetUpTime: payload.meetUpTime,
      photoDataUrl: String(payload.photoDataUrl || '').startsWith('data:image/svg')
        ? ''
        : payload.photoDataUrl || '',
      hallTicketNo: payload.hallTicketNo || '',
    },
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
  if (filters.branch) {
    params.set('branch', filters.branch);
  }
  if (filters.category) {
    params.set('category', filters.category);
  }
  if (filters.mode) {
    params.set('mode', filters.mode);
  }
  if (filters.search) {
    params.set('search', filters.search);
  }
  const qs = params.toString();
  return apiRequest(`/listings${qs ? `?${qs}` : ''}`, { signal });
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
