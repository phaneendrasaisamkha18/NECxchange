/**
 * @file Compact bridge factories linking HTTP REST API calls with lazy-loaded localStorage offline fallbacks.
 * @description Keeps initial JS bundle lean while preserving identical `{ ok, data, error }` service contracts.
 * @module @necxchange/frontend/services/facadeFactories
 */

import { classifyReportUrgency as sharedClassifyUrgency } from '@necxchange/shared';
import * as apiMods from './api/apiClientModules';
import { apiRequest, withBackendOrFallback } from './api/httpClient';
import * as authLocal from './local/authLocal';

const bridge =
  (apiFn, localFn) =>
  (...args) =>
    withBackendOrFallback(
      () => apiFn(...args),
      () => localFn(...args)
    );

const callApi = (path, body, localFn) =>
  withBackendOrFallback(
    () => apiRequest(path, body === undefined ? undefined : { method: 'POST', body }),
    localFn
  );

const listingSubPath = (listingId, suffix) =>
  `/listings/${encodeURIComponent(listingId)}/${suffix}`;

const reqSubPath = (params, action) =>
  listingSubPath(params.listingId, `requests/${encodeURIComponent(params.requestId)}/${action}`);

/**
 * Create authentication, roster, and passkey recovery service methods.
 *
 * @returns {object} Auth facade operations.
 */
export function buildAuthFacade() {
  return {
    signUp: bridge(apiMods.signUpApi, authLocal.signUp),
    login: bridge(apiMods.loginApi, authLocal.login),
    logout: bridge(apiMods.logoutApi, authLocal.logout),
    getSessionUser: () => callApi('/auth/me', undefined, () => authLocal.getSessionUser()),
    requestOtpForReset: (params) =>
      callApi('/auth/reset/request', params, () => authLocal.requestOtpForReset(params)),
    verifyResetOtp: (params) =>
      callApi('/auth/reset/verify', params, () => authLocal.verifyResetOtp(params)),
    resetPasskey: (params) =>
      callApi('/auth/reset/complete', params, () => authLocal.resetPasskey(params)),
    getDemoUsers: () => callApi('/auth/demo-users', undefined, () => authLocal.getDemoUsers()),
    quickSwitchUser: bridge(apiMods.quickSwitchApi, authLocal.quickSwitchUser),
    verifyAdminPin: bridge(apiMods.verifyAdminPinApi, authLocal.verifyAdminPin),
    getAdminSession: bridge(apiMods.getAdminSessionApi, authLocal.getAdminSession),
    lockAdminSession: bridge(apiMods.lockAdminSessionApi, authLocal.lockAdminSession),
    lookupRosterByRegId: (regId) =>
      callApi(`/auth/roster/${encodeURIComponent(regId)}`, undefined, () =>
        authLocal.lookupRosterByRegId(regId)
      ),
    getRoster: (opts) => callApi('/auth/roster', undefined, () => authLocal.getRoster(opts)),
    uploadRosterCsv: bridge(apiMods.uploadRosterApi, authLocal.uploadRosterCsv),
  };
}

function buildInspectionAndOtpMethods() {
  return {
    submitInspection: (actorId, params) => {
      const checks = params.checks || params;
      return callApi(
        listingSubPath(params.listingId, 'inspection'),
        { matchesPhoto: checks.matchesPhoto, working: checks.working, noDamage: checks.noDamage },
        async () => (await import('./local/queueLocal')).submitInspection(actorId, params)
      );
    },
    sendOtp: (actorId, params) =>
      callApi(listingSubPath(params.listingId, 'otp/send'), {}, async () =>
        (await import('./local/queueLocal')).sendOtp(actorId, params)
      ),
    verifyOtp: (actorId, params) =>
      callApi(listingSubPath(params.listingId, 'otp/verify'), { otp: params.otp }, async () =>
        (await import('./local/queueLocal')).verifyOtp(actorId, params)
      ),
    runLockTimeoutSweep: (params = {}) =>
      callApi('/admin/sweep-locks', params, async () =>
        (await import('./local/queueLocal')).runLockTimeoutSweep(params)
      ),
  };
}

function buildQueueBridgeMethods() {
  return {
    requestItem: (actorId, params) =>
      callApi(
        listingSubPath(params.listingId, 'request'),
        { verificationId: params.verificationId },
        async () => (await import('./local/queueLocal')).requestItem(actorId, params)
      ),
    cancelRequest: (actorId, params) =>
      callApi(reqSubPath(params, 'cancel'), {}, async () =>
        (await import('./local/queueLocal')).cancelRequest(actorId, params)
      ),
    acceptRequest: (actorId, params) =>
      callApi(reqSubPath(params, 'accept'), {}, async () =>
        (await import('./local/queueLocal')).acceptRequest(actorId, params)
      ),
    rejectNoShow: (actorId, params) =>
      callApi(reqSubPath(params, 'reject-noshow'), {}, async () =>
        (await import('./local/queueLocal')).rejectNoShow(actorId, params)
      ),
  };
}

function buildHistoryFacadeMethods() {
  return {
    getMyHistory: (actorId) =>
      callApi('/history', undefined, async () =>
        (await import('./local/historyLocal')).getMyHistory(actorId)
      ),
    getNotifications: (actorId) =>
      callApi('/notifications', undefined, async () =>
        (await import('./local/historyLocal')).getNotifications(actorId)
      ),
    markNotificationRead: (actorId, notifId) =>
      callApi(`/notifications/${encodeURIComponent(notifId)}/read`, {}, async () =>
        (await import('./local/historyLocal')).markNotificationRead(actorId, notifId)
      ),
  };
}

/**
 * Create catalog, queue, inspection, and OTP handover service methods.
 *
 * @returns {object} Marketplace facade operations.
 */
export function buildMarketFacade() {
  return {
    createListing: (actorId, payload) =>
      withBackendOrFallback(
        () => apiMods.createListingApi(payload),
        async () => (await import('./local/listingLocal')).createListing(actorId, payload)
      ),
    getListings: (actorId, filters, opts = {}) =>
      withBackendOrFallback(
        () => apiMods.getListingsApi(filters, opts.signal),
        async () => (await import('./local/listingLocal')).getListings(actorId, filters)
      ),
    getListingById: (actorId, listingId) =>
      callApi(`/listings/${encodeURIComponent(listingId)}`, undefined, async () =>
        (await import('./local/listingLocal')).getListingById(actorId, listingId)
      ),
    ...buildHistoryFacadeMethods(),
    ...buildQueueBridgeMethods(),
    ...buildInspectionAndOtpMethods(),
  };
}

function buildAdminReportFacadeMethods() {
  return {
    getReports: (opts) =>
      callApi('/admin/reports', undefined, async () =>
        (await import('./local/reportLocal')).getReports(opts)
      ),
    getReportCaseFile: (opts) =>
      callApi(`/admin/cases/${encodeURIComponent(opts.reportId)}`, undefined, async () =>
        (await import('./local/reportLocal')).getReportCaseFile(opts)
      ),
    getWrongOtpFlags: (opts) =>
      callApi('/admin/flags', undefined, async () =>
        (await import('./local/reportLocal')).getWrongOtpFlags(opts)
      ),
    getAuditEvents: (opts) =>
      callApi('/admin/audit', undefined, async () =>
        (await import('./local/reportLocal')).getAuditEvents(opts)
      ),
    getStats: () =>
      callApi('/stats', undefined, async () => (await import('./local/reportLocal')).getStats()),
    askAssistant: (actorId, params) =>
      withBackendOrFallback(
        () => apiMods.askAssistantApi(params),
        async () => (await import('./local/advisorLocal')).askAssistant(actorId, params)
      ),
  };
}

/**
 * Create moderation, admin governance, statistics, and Campus Advisor service methods.
 *
 * @returns {object} Governance and advisor facade operations.
 */
export function buildGovernanceFacade() {
  return {
    submitReport: (actorId, params) =>
      callApi('/reports', params, async () =>
        (await import('./local/reportLocal')).submitReport(actorId, params)
      ),
    requestHelpOnLockedMeetup: (actorId, params) =>
      callApi('/reports/need-help', params, async () =>
        (await import('./local/reportLocal')).requestHelpOnLockedMeetup(actorId, params)
      ),
    suspendUser: (params) =>
      callApi(
        `/admin/users/${encodeURIComponent(params.userId)}/suspend`,
        { reportId: params.reportId, note: params.note },
        async () => (await import('./local/reportLocal')).suspendUser(params)
      ),
    resolveReport: (params) =>
      callApi(
        `/admin/cases/${encodeURIComponent(params.reportId)}/resolve`,
        { note: params.note },
        async () => (await import('./local/reportLocal')).resolveReport(params)
      ),
    classifyReportUrgency: async (params = {}) => ({
      ok: true,
      data: sharedClassifyUrgency(params),
      error: null,
    }),
    ...buildAdminReportFacadeMethods(),
  };
}
