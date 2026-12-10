/**
 * @file Express routes for reports, Need help escalation, faculty case files, stats, and reuse advisor.
 * @description Imports only controllers and middleware respecting strict module boundaries.
 * @module @necxchange/backend/routes/reportRoutes
 */

import express from 'express';
import {
  assistantQuerySchema,
  needHelpSchema,
  reportIdParamSchema,
  reportQuerySchema,
  submitReportSchema,
  sweepClockSchema,
  userIdParamSchema,
} from '@necxchange/shared';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';

function mountStudentReportRoutes(router, controller, { authMiddleware, limiters, idempotency }) {
  router.post(
    '/reports',
    authMiddleware.requireAuth,
    limiters.writeLimiter,
    idempotency,
    validateBody(submitReportSchema),
    controller.submitReport
  );
  router.post(
    '/reports/need-help',
    authMiddleware.requireAuth,
    limiters.writeLimiter,
    idempotency,
    validateBody(needHelpSchema),
    controller.needHelp
  );
}

function mountStudentAdvisorRoutes(router, controller, { authMiddleware }) {
  router.get('/stats', controller.getStats);
  router.get(
    '/advisor',
    authMiddleware.requireAuth,
    validateQuery(assistantQuerySchema),
    controller.askAdvisor
  );
  router.post(
    '/advisor/query',
    authMiddleware.requireAuth,
    validateBody(assistantQuerySchema),
    controller.askAdvisor
  );
  router.post('/demo/reset', controller.resetDemo);
}

function mountFacultyCaseRoutes(router, controller, { adminGuard }) {
  router.get(
    '/admin/reports',
    adminGuard.requireAdmin,
    validateQuery(reportQuerySchema),
    controller.listReports
  );
  router.get(
    '/admin/cases/:reportId',
    validateParams(reportIdParamSchema),
    adminGuard.requireAdmin,
    controller.getCaseFile
  );
  router.post(
    '/admin/cases/:reportId/resolve',
    validateParams(reportIdParamSchema),
    adminGuard.requireAdmin,
    controller.resolveCase
  );
}

function mountFacultyEnforcementRoutes(router, controller, { adminGuard }) {
  router.post(
    '/admin/users/:userId/suspend',
    validateParams(userIdParamSchema),
    adminGuard.requireAdmin,
    controller.suspendUser
  );
  router.get('/admin/flags', adminGuard.requireAdmin, controller.listFlags);
  router.get('/admin/audit', adminGuard.requireAdmin, controller.listAudit);
  router.post(
    '/admin/sweep-locks',
    adminGuard.requireAdmin,
    validateBody(sweepClockSchema),
    controller.sweepLocks
  );
}

/**
 * Mount moderation, governance case files, audit logs, KPI stats, lock sweep, and advisor endpoints.
 *
 * @param {{ controller: object, authMiddleware: object, adminGuard: object, limiters: object, idempotency: Function }} deps - Route dependencies.
 * @returns {import('express').Router} Configured router.
 */
export function createReportRouter(deps) {
  const router = express.Router();
  mountStudentReportRoutes(router, deps.controller, deps);
  mountStudentAdvisorRoutes(router, deps.controller, deps);
  mountFacultyCaseRoutes(router, deps.controller, deps);
  mountFacultyEnforcementRoutes(router, deps.controller, deps);
  return router;
}
