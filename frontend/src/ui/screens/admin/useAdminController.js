/**
 * @file Custom hooks managing Admin session auth, dashboard fetches, case file queries, and actions.
 * @description Keeps AdminPortalScreen lean under strict function-length and complexity rules.
 * @module @necxchange/frontend/ui/screens/admin/useAdminController
 */

import { useCallback, useEffect, useState } from 'react';
import { formatDate } from '../../../lib/format.js';
import * as services from '../../../services';
import { useApp } from '../../../state/AppContext.jsx';

/**
 * Parses parallel Admin API payloads into dashboard state cleanly.
 * @param {Array<object>} responses - 5 resolved Admin API responses.
 * @param {object} setters - Dashboard state setters.
 */
import { useAdminHandlers } from './useAdminHandlers.js';

export { useAdminHandlers };

function applyAdminPayloads(responses, setters) {
  const [statsRes, reportsRes, flagsRes, auditRes, rosterRes] = responses;
  const failed = [statsRes, reportsRes, flagsRes, auditRes, rosterRes].find((item) => !item.ok);
  if (failed) {
    setters.setError(failed.error || 'Failed to load admin data.');
    return;
  }
  setters.setError('');
  setters.setStats(statsRes.data.stats || statsRes.data);
  setters.setReports(reportsRes.data.reports);
  setters.setFlags(flagsRes.data.flags);
  setters.setAuditEvents(auditRes.data.events);
  setters.setRoster(rosterRes.data.roster);
}

function useAdminSessionSync({
  reportId,
  setUnlocked,
  setCheckingAuth,
  loadDashboard,
  loadCaseFile,
}) {
  useEffect(() => {
    let active = true;
    services.getAdminSession().then((res) => {
      if (!active) {
        return;
      }
      const isOpen = Boolean(res.ok && res.data.unlocked);
      setUnlocked(isOpen);
      setCheckingAuth(false);
      if (isOpen) {
        loadDashboard();
        if (reportId) {
          loadCaseFile(reportId);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [loadDashboard, loadCaseFile, reportId, setCheckingAuth, setUnlocked]);
}

function useAdminCollectionsState() {
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [flags, setFlags] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [roster, setRoster] = useState([]);
  return {
    stats,
    setStats,
    reports,
    setReports,
    flags,
    setFlags,
    auditEvents,
    setAuditEvents,
    roster,
    setRoster,
  };
}

/**
 * Fetches dashboard stats, reports, Wrong-OTP flags, audit trail, roster, and active case file.
 * @param {string | undefined} reportId - Optional case file id from route params.
 * @returns {object} Session state, loaded collections, and async loaders.
 */
export function useAdminDataState(reportId) {
  const [unlocked, setUnlocked] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [caseState, setCaseState] = useState({ loading: false, error: '', data: null });
  const cols = useAdminCollectionsState();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const responses = await Promise.all([
      services.getStats(),
      services.getReports({ adminVerified: true }),
      services.getWrongOtpFlags({ adminVerified: true }),
      services.getAuditEvents({ adminVerified: true }),
      services.getRoster({ adminVerified: true }),
    ]);
    setLoading(false);
    applyAdminPayloads(responses, { ...cols, setError });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCaseFile = useCallback(async (targetId) => {
    if (!targetId) {
      return setCaseState({ loading: false, error: '', data: null });
    }
    setCaseState({ loading: true, error: '', data: null });
    const res = await services.getReportCaseFile({ adminVerified: true, reportId: targetId });
    return setCaseState(
      res.ok
        ? { loading: false, error: '', data: res.data }
        : { loading: false, error: res.error, data: null }
    );
  }, []);

  useAdminSessionSync({ reportId, setUnlocked, setCheckingAuth, loadDashboard, loadCaseFile });
  return {
    unlocked,
    setUnlocked,
    checkingAuth,
    loading,
    error,
    ...cols,
    caseState,
    loadDashboard,
    loadCaseFile,
  };
}

function runAdminAction(setActionBusy, setFeedback, fn) {
  return async (...args) => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await fn(...args);
    setActionBusy(false);
    return res;
  };
}

function useAdminActionUiState() {
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [caseNote, setCaseNote] = useState('');
  const [caseNoteError, setCaseNoteError] = useState('');
  const [actionDialog, setActionDialog] = useState(null);
  const [modalNote, setModalNote] = useState('');
  const [modalNoteError, setModalNoteError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  return {
    feedback,
    setFeedback,
    caseNote,
    setCaseNote,
    caseNoteError,
    setCaseNoteError,
    actionDialog,
    setActionDialog,
    modalNote,
    setModalNote,
    modalNoteError,
    setModalNoteError,
    actionBusy,
    setActionBusy,
  };
}

/**
 * Custom hook bundling resolve, 2-month suspend, roster CSV upload, and modal form state cleanly.
 * @param {object} dataState - State and loaders returned by useAdminDataState.
 * @param {string | undefined} reportId - Active case report id if viewing case detail route.
 * @returns {object} Disciplinary handlers, modal state, and UI feedback banners.
 */
export function useAdminActions(dataState, reportId) {
  const { resetDemoData, refreshSession } = useApp();
  const ui = useAdminActionUiState();
  const syncAfterAction = async () => {
    await dataState.loadDashboard();
    await refreshSession();
    if (reportId) {
      await dataState.loadCaseFile(reportId);
    }
  };
  const withBusy = runAdminAction(ui.setActionBusy, ui.setFeedback, async (task) => task());
  const executeResolve = async (targetId, noteText) => {
    const res = await withBusy(() =>
      services.resolveReport({ adminVerified: true, reportId: targetId, note: noteText })
    );
    if (!res.ok) {
      ui.setFeedback({ type: 'error', message: res.error });
      return false;
    }
    ui.setFeedback({ type: 'success', message: 'Report resolved with faculty note.' });
    await syncAfterAction();
    return true;
  };
  const executeSuspend = async (params) => {
    const res = await withBusy(() =>
      services.suspendUser({
        adminVerified: true,
        userId: params.userId,
        reportId: params.targetReportId,
        note: params.noteText,
      })
    );
    if (!res.ok) {
      ui.setFeedback({ type: 'error', message: res.error });
      return false;
    }
    ui.setFeedback({
      type: 'success',
      message: `${params.name} (${params.regId}) suspended for 2 months. Auto-restoration scheduled for ${formatDate(res.data.suspendedUntil)}.`,
    });
    await syncAfterAction();
    return true;
  };
  return { ...ui, resetDemoData, syncAfterAction, executeResolve, executeSuspend };
}
