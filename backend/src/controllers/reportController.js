/**
 * @file HTTP controllers for safety reports, faculty case files, lock sweeps, stats, and reuse advisor.
 * @description Bridges Express routes cleanly to `reportService`, `advisorService`, and `sweeper`.
 * @module @necxchange/backend/controllers/reportController
 */

import { adminCaseActionSchema, suspendUserSchema } from '@necxchange/shared';
import { HTTP_BAD_REQUEST, HTTP_CREATED, HTTP_OK } from '../config/constants.js';

function okJson(res, data, status = HTTP_OK) {
  res.status(status).json({ ok: true, data, error: null });
}

function badRequest(res, error) {
  res.status(HTTP_BAD_REQUEST).json({ ok: false, data: null, error });
}

function wrapAsync(fn) {
  return function asyncController(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function buildAdminActionHandlers(reportService) {
  return {
    resolveCase: wrapAsync(async (req, res) => {
      const parsed = adminCaseActionSchema.safeParse({
        reportId: req.params.reportId,
        note: req.body?.note,
      });
      if (!parsed.success) {
        badRequest(res, parsed.error.issues[0]?.message || 'A written faculty note is required.');
        return;
      }
      okJson(res, await reportService.resolveReport(parsed.data));
    }),
    suspendUser: wrapAsync(async (req, res) => {
      const parsed = suspendUserSchema.safeParse({
        userId: req.params.userId,
        reportId: req.body?.reportId,
        note: req.body?.note,
      });
      if (!parsed.success) {
        badRequest(res, parsed.error.issues[0]?.message || 'A written faculty note is required.');
        return;
      }
      okJson(res, await reportService.suspendUser(parsed.data));
    }),
  };
}

/**
 * Create moderation, faculty case-file, advisor, and KPI HTTP controllers.
 *
 * @param {{ reportService: object, advisorService: object, sweeper: object, resetSeedFn: () => Promise<object> }} deps - Services and handlers.
 * @returns {object} Controller handler map.
 */
export function createReportController({ reportService, advisorService, sweeper, resetSeedFn }) {
  return {
    submitReport: wrapAsync(async (req, res) =>
      okJson(res, await reportService.submitReport(req.user, req.validatedBody), HTTP_CREATED)
    ),
    needHelp: wrapAsync(async (req, res) =>
      okJson(
        res,
        await reportService.requestHelpOnLockedMeetup(req.user, req.validatedBody),
        HTTP_CREATED
      )
    ),
    listReports: (_req, res) => okJson(res, reportService.getReports()),
    getCaseFile: (req, res) => okJson(res, reportService.getReportCaseFile(req.params.reportId)),
    ...buildAdminActionHandlers(reportService),
    listFlags: (_req, res) => okJson(res, reportService.getWrongOtpFlags()),
    listAudit: (_req, res) => okJson(res, reportService.getAuditEvents()),
    sweepLocks: wrapAsync(async (req, res) =>
      okJson(res, await sweeper.runSweep(req.validatedBody.nowMs))
    ),
    getStats: (_req, res) => okJson(res, reportService.getStats()),
    askAdvisor: (req, res) =>
      okJson(
        res,
        advisorService.askAdvisor(req.user, req.validatedQuery || req.validatedBody || {})
      ),
    resetDemo: wrapAsync(async (req, res) => okJson(res, await resetSeedFn(req))),
  };
}
