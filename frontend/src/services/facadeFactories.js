/**
 * @file Compact bridge factories linking HTTP REST API calls with localStorage offline fallbacks.
 * @description Keeps `services/index.js` modular and concise under function and file line limits.
 * @module @necxchange/frontend/services/facadeFactories
 */

import * as advisorLocal from './local/advisorLocal';
import * as authLocal from './local/authLocal';
import * as historyLocal from './local/historyLocal';
import * as listingLocal from './local/listingLocal';
import * as queueLocal from './local/queueLocal';
import * as reportLocal from './local/reportLocal';
import * as apiMods from './api/apiClientModules';
import { apiRequest, withBackendOrFallback } from './api/httpClient';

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
        `/listings/${encodeURIComponent(params.listingId)}/inspection`,
        { matchesPhoto: checks.matchesPhoto, working: checks.working, noDamage: checks.noDamage },
        () => queueLocal.submitInspection(actorId, params)
      );
    },
    sendOtp: (actorId, params) =>
      callApi(`/listings/${encodeURIComponent(params.listingId)}/otp/send`, {}, () =>
        queueLocal.sendOtp(actorId, params)
      ),
    verifyOtp: (actorId, params) =>
      callApi(
        `/listings/${encodeURIComponent(params.listingId)}/otp/verify`,
        { otp: params.otp },
        () => queueLocal.verifyOtp(actorId, params)
      ),
    runLockTimeoutSweep: (params = {}) =>
      callApi('/admin/sweep-locks', params, () => queueLocal.runLockTimeoutSweep(params)),
  };
}

function buildQueueBridgeMethods() {
  return {
    requestItem: (actorId, params) =>
      callApi(
        `/listings/${encodeURIComponent(params.listingId)}/request`,
        { verificationId: params.verificationId },
        () => queueLocal.requestItem(actorId, params)
      ),
    cancelRequest: (actorId, params) =>
      callApi(
        `/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/cancel`,
        {},
        () => queueLocal.cancelRequest(actorId, params)
      ),
    acceptRequest: (actorId, params) =>
      callApi(
        `/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/accept`,
        {},
        () => queueLocal.acceptRequest(actorId, params)
      ),
    rejectNoShow: (actorId, params) =>
      callApi(
        `/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/reject-noshow`,
        {},
        () => queueLocal.rejectNoShow(actorId, params)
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
        () => listingLocal.createListing(actorId, payload)
      ),
    getListings: (actorId, filters, opts = {}) =>
      withBackendOrFallback(
        () => apiMods.getListingsApi(filters, opts.signal),
        () => listingLocal.getListings(actorId, filters)
      ),
    getListingById: (actorId, listingId) =>
      callApi(`/listings/${encodeURIComponent(listingId)}`, undefined, () =>
        listingLocal.getListingById(actorId, listingId)
      ),
    getMyHistory: (actorId) =>
      callApi('/history', undefined, () => historyLocal.getMyHistory(actorId)),
    getNotifications: (actorId) =>
      callApi('/notifications', undefined, () => historyLocal.getNotifications(actorId)),
    markNotificationRead: (actorId, notifId) =>
      callApi(`/notifications/${encodeURIComponent(notifId)}/read`, {}, () =>
        historyLocal.markNotificationRead(actorId, notifId)
      ),
    ...buildQueueBridgeMethods(),
    ...buildInspectionAndOtpMethods(),
  };
}

function buildAdminReportFacadeMethods() {
  return {
    getReports: (opts) => callApi('/admin/reports', undefined, () => reportLocal.getReports(opts)),
    getReportCaseFile: (opts) =>
      callApi(`/admin/cases/${encodeURIComponent(opts.reportId)}`, undefined, () =>
        reportLocal.getReportCaseFile(opts)
      ),
    getWrongOtpFlags: (opts) =>
      callApi('/admin/flags', undefined, () => reportLocal.getWrongOtpFlags(opts)),
    getAuditEvents: (opts) =>
      callApi('/admin/audit', undefined, () => reportLocal.getAuditEvents(opts)),
    getStats: () => callApi('/stats', undefined, () => reportLocal.getStats()),
    askAssistant: (actorId, params) =>
      withBackendOrFallback(
        () => apiMods.askAssistantApi(params),
        () => advisorLocal.askAssistant(actorId, params)
      ),
    classifyReportUrgency: (params) => advisorLocal.classifyReportUrgency(params),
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
      callApi('/reports', params, () => reportLocal.submitReport(actorId, params)),
    requestHelpOnLockedMeetup: (actorId, params) =>
      callApi('/reports/need-help', params, () =>
        reportLocal.requestHelpOnLockedMeetup(actorId, params)
      ),
    suspendUser: (params) =>
      callApi(
        `/admin/users/${encodeURIComponent(params.userId)}/suspend`,
        { reportId: params.reportId, note: params.note },
        () => reportLocal.suspendUser(params)
      ),
    resolveReport: (params) =>
      callApi(
        `/admin/cases/${encodeURIComponent(params.reportId)}/resolve`,
        { note: params.note },
        () => reportLocal.resolveReport(params)
      ),
    ...buildAdminReportFacadeMethods(),
  };
}
