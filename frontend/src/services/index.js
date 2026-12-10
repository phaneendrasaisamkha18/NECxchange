/**
 * @file Unified frontend service facade bridging REST API mode with transparent offline localStorage fallback.
 * @description Exports every `{ ok, data, error }` domain call and online/offline listener registration.
 * @module @necxchange/frontend/services
 */

import {
  apiRequest,
  getServiceStatus,
  probeApiHealthNow,
  subscribeServiceStatus,
  triggerSilentBackendWakeup,
  withBackendOrFallback,
} from './api/httpClient';
import { buildAuthFacade, buildGovernanceFacade, buildMarketFacade } from './facadeFactories';
import { resetDbToSeed } from './storage';

export { getServiceStatus, probeApiHealthNow, subscribeServiceStatus, triggerSilentBackendWakeup };

const facade = { ...buildAuthFacade(), ...buildMarketFacade(), ...buildGovernanceFacade() };

export const signUp = facade.signUp;
export const login = facade.login;
export const logout = facade.logout;
export const getSessionUser = facade.getSessionUser;
export const requestOtpForReset = facade.requestOtpForReset;
export const verifyResetOtp = facade.verifyResetOtp;
export const resetPasskey = facade.resetPasskey;
export const getDemoUsers = facade.getDemoUsers;
export const getPublicConfig = facade.getPublicConfig;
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
export const fetchListingBlobUrl = facade.fetchListingBlobUrl;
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
  return withBackendOrFallback(
    () => apiRequest('/demo/reset', { method: 'POST', body: {} }),
    async () => ({ ok: true, data: { seeded: true }, error: null })
  );
}
