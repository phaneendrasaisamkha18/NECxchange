/**
 * @file Unified frontend service facade bridging REST API mode with transparent offline localStorage fallback.
 * @description Exports every `{ ok, data, error }` domain call and online/offline listener registration.
 * @module @necxchange/frontend/services
 */

import * as advisorLocal from './local/advisorLocal';
import * as authLocal from './local/authLocal';
import * as historyLocal from './local/historyLocal';
import * as listingLocal from './local/listingLocal';
import * as queueLocal from './local/queueLocal';
import * as reportLocal from './local/reportLocal';
import { apiRequest, getServiceStatus, subscribeServiceStatus, withBackendOrFallback } from './api/httpClient';
import * as apiMods from './api/apiClientModules';
import { resetDbToSeed } from './storage';

export { getServiceStatus, subscribeServiceStatus };

function makeAuthFacade() {
  return {
    signUp: (payload) => withBackendOrFallback(() => apiMods.signUpApi(payload), () => authLocal.signUp(payload)),
    login: (creds) => withBackendOrFallback(() => apiMods.loginApi(creds), () => authLocal.login(creds)),
    logout: () => withBackendOrFallback(() => apiMods.logoutApi(), () => authLocal.logout()),
    getSessionUser: () => withBackendOrFallback(() => apiRequest('/auth/me'), () => authLocal.getSessionUser()),
    requestOtpForReset: (params) => withBackendOrFallback(() => apiRequest('/auth/reset/request', { method: 'POST', body: params }), () => authLocal.requestOtpForReset(params)),
    verifyResetOtp: (params) => withBackendOrFallback(() => apiRequest('/auth/reset/verify', { method: 'POST', body: params }), () => authLocal.verifyResetOtp(params)),
    resetPasskey: (params) => withBackendOrFallback(() => apiRequest('/auth/reset/complete', { method: 'POST', body: params }), () => authLocal.resetPasskey(params)),
    getDemoUsers: () => withBackendOrFallback(() => apiRequest('/auth/demo-users'), () => authLocal.getDemoUsers()),
    quickSwitchUser: (userId) => withBackendOrFallback(() => apiMods.quickSwitchApi(userId), () => authLocal.quickSwitchUser(userId)),
    verifyAdminPin: (params) => withBackendOrFallback(() => apiMods.verifyAdminPinApi(params), () => authLocal.verifyAdminPin(params)),
    getAdminSession: () => withBackendOrFallback(() => apiMods.getAdminSessionApi(), () => authLocal.getAdminSession()),
    lockAdminSession: () => withBackendOrFallback(() => apiMods.lockAdminSessionApi(), () => authLocal.lockAdminSession()),
    lookupRosterByRegId: (regId) => withBackendOrFallback(() => apiRequest(`/auth/roster/${encodeURIComponent(regId)}`), () => authLocal.lookupRosterByRegId(regId)),
    getRoster: (opts) => withBackendOrFallback(() => apiRequest('/auth/roster'), () => authLocal.getRoster(opts)),
    uploadRosterCsv: (params) => withBackendOrFallback(() => apiMods.uploadRosterApi(params), () => authLocal.uploadRosterCsv(params)),
  };
}

function makeMarketFacade() {
  return {
    createListing: (actorId, payload) => withBackendOrFallback(() => apiMods.createListingApi(payload), () => listingLocal.createListing(actorId, payload)),
    getListings: (actorId, filters, opts = {}) => withBackendOrFallback(() => apiMods.getListingsApi(filters, opts.signal), () => listingLocal.getListings(actorId, filters)),
    getListingById: (actorId, listingId) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(listingId)}`), () => listingLocal.getListingById(actorId, listingId)),
    getMyHistory: (actorId) => withBackendOrFallback(() => apiRequest('/history'), () => historyLocal.getMyHistory(actorId)),
    getNotifications: (actorId) => withBackendOrFallback(() => apiRequest('/notifications'), () => historyLocal.getNotifications(actorId)),
    markNotificationRead: (actorId, notifId) => withBackendOrFallback(() => apiRequest(`/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST', body: {} }), () => historyLocal.markNotificationRead(actorId, notifId)),
    requestItem: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/request`, { method: 'POST', body: { verificationId: params.verificationId } }), () => queueLocal.requestItem(actorId, params)),
    cancelRequest: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/cancel`, { method: 'POST', body: {} }), () => queueLocal.cancelRequest(actorId, params)),
    acceptRequest: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/accept`, { method: 'POST', body: {} }), () => queueLocal.acceptRequest(actorId, params)),
    rejectNoShow: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/requests/${encodeURIComponent(params.requestId)}/reject-noshow`, { method: 'POST', body: {} }), () => queueLocal.rejectNoShow(actorId, params)),
    submitInspection: (actorId, params) => {
      const checks = params.checks || params;
      return withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/inspection`, { method: 'POST', body: { matchesPhoto: checks.matchesPhoto, working: checks.working, noDamage: checks.noDamage } }), () => queueLocal.submitInspection(actorId, params));
    },
    sendOtp: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/otp/send`, { method: 'POST', body: {} }), () => queueLocal.sendOtp(actorId, params)),
    verifyOtp: (actorId, params) => withBackendOrFallback(() => apiRequest(`/listings/${encodeURIComponent(params.listingId)}/otp/verify`, { method: 'POST', body: { otp: params.otp } }), () => queueLocal.verifyOtp(actorId, params)),
    runLockTimeoutSweep: (params = {}) => withBackendOrFallback(() => apiRequest('/admin/sweep-locks', { method: 'POST', body: params }), () => queueLocal.runLockTimeoutSweep(params)),
  };
}

function makeGovernanceFacade() {
  return {
    submitReport: (actorId, params) => withBackendOrFallback(() => apiRequest('/reports', { method: 'POST', body: params }), () => reportLocal.submitReport(actorId, params)),
    requestHelpOnLockedMeetup: (actorId, params) => withBackendOrFallback(() => apiRequest('/reports/need-help', { method: 'POST', body: params }), () => reportLocal.requestHelpOnLockedMeetup(actorId, params)),
    suspendUser: (params) => withBackendOrFallback(() => apiRequest(`/admin/users/${encodeURIComponent(params.userId)}/suspend`, { method: 'POST', body: { reportId: params.reportId, note: params.note } }), () => reportLocal.suspendUser(params)),
    resolveReport: (params) => withBackendOrFallback(() => apiRequest(`/admin/cases/${encodeURIComponent(params.reportId)}/resolve`, { method: 'POST', body: { note: params.note } }), () => reportLocal.resolveReport(params)),
    getReports: (opts) => withBackendOrFallback(() => apiRequest('/admin/reports'), () => reportLocal.getReports(opts)),
    getReportCaseFile: (opts) => withBackendOrFallback(() => apiRequest(`/admin/cases/${encodeURIComponent(opts.reportId)}`), () => reportLocal.getReportCaseFile(opts)),
    getWrongOtpFlags: (opts) => withBackendOrFallback(() => apiRequest('/admin/flags'), () => reportLocal.getWrongOtpFlags(opts)),
    getAuditEvents: (opts) => withBackendOrFallback(() => apiRequest('/admin/audit'), () => reportLocal.getAuditEvents(opts)),
    getStats: () => withBackendOrFallback(() => apiRequest('/stats'), () => reportLocal.getStats()),
    askAssistant: (actorId, params) => withBackendOrFallback(() => apiMods.askAssistantApi(params), () => advisorLocal.askAssistant(actorId, params)),
    classifyReportUrgency: (params) => advisorLocal.classifyReportUrgency(params),
  };
}

const facade = { ...makeAuthFacade(), ...makeMarketFacade(), ...makeGovernanceFacade() };
export const signUp = facade.signUp;
export const login = facade.login;
export const logout = facade.logout;
export const getSessionUser = facade.getSessionUser;
export const requestOtpForReset = facade.requestOtpForReset;
export const verifyResetOtp = facade.verifyResetOtp;
export const resetPasskey = facade.resetPasskey;
export const getDemoUsers = facade.getDemoUsers;
export const quickSwitchUser = facade.quickSwitchUser;
export const verifyAdminPin = facade.verifyAdminPin;
export const getAdminSession = facade.getAdminSession;
export const lockAdminSession = facade.lockAdminSession;
export const lookupRosterByRegId = facade.lookupRosterByRegId;
export const getRoster = facade.getRoster;
export const uploadRosterCsv = facade.uploadRosterCsv;
export const createListing = facade.createListing;
export const getListings = facade.getListings;
export const getListingById = facade.getListingById;
export const getMyHistory = facade.getMyHistory;
export const getNotifications = facade.getNotifications;
export const markNotificationRead = facade.markNotificationRead;
export const requestItem = facade.requestItem;
export const cancelRequest = facade.cancelRequest;
export const acceptRequest = facade.acceptRequest;
export const rejectNoShow = facade.rejectNoShow;
export const submitInspection = facade.submitInspection;
export const sendOtp = facade.sendOtp;
export const verifyOtp = facade.verifyOtp;
export const runLockTimeoutSweep = facade.runLockTimeoutSweep;
export const submitReport = facade.submitReport;
export const requestHelpOnLockedMeetup = facade.requestHelpOnLockedMeetup;
export const suspendUser = facade.suspendUser;
export const resolveReport = facade.resolveReport;
export const getReports = facade.getReports;
export const getReportCaseFile = facade.getReportCaseFile;
export const getWrongOtpFlags = facade.getWrongOtpFlags;
export const getAuditEvents = facade.getAuditEvents;
export const getStats = facade.getStats;
export const askAssistant = facade.askAssistant;

/**
 * Reset demo data cleanly in local fallback storage (and backend API when active).
 *
 * @param {object} [opts={}] - Session reset flags (`clearSessions`).
 * @returns {Promise<{ ok: true, data: { seeded: boolean }, error: null }>} Seed completion ack.
 */
export async function resetDemoData(opts = {}) {
  resetDbToSeed(Boolean(opts.clearSessions));
  return withBackendOrFallback(() => apiRequest('/demo/reset', { method: 'POST', body: {} }), async () => ({ ok: true, data: { seeded: true }, error: null }));
}
