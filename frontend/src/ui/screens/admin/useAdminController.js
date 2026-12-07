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
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [flags, setFlags] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [roster, setRoster] = useState([]);
  const [caseState, setCaseState] = useState({ loading: false, error: '', data: null });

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
    applyAdminPayloads(responses, { setError, setStats, setReports, setFlags, setAuditEvents, setRoster });
  }, []);

  const loadCaseFile = useCallback(async (targetId) => {
    if (!targetId) {
      return setCaseState({ loading: false, error: '', data: null });
    }
    setCaseState({ loading: true, error: '', data: null });
    const res = await services.getReportCaseFile({ adminVerified: true, reportId: targetId });
    return res.ok
      ? setCaseState({ loading: false, error: '', data: res.data })
      : setCaseState({ loading: false, error: res.error, data: null });
  }, []);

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
  }, [loadDashboard, loadCaseFile, reportId]);

  return {
    unlocked, setUnlocked, checkingAuth, loading, error, stats,
    reports, flags, auditEvents, roster, caseState, loadDashboard, loadCaseFile,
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
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [caseNote, setCaseNote] = useState('');
  const [caseNoteError, setCaseNoteError] = useState('');
  const [actionDialog, setActionDialog] = useState(null);
  const [modalNote, setModalNote] = useState('');
  const [modalNoteError, setModalNoteError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const syncAfterAction = async () => {
    await dataState.loadDashboard();
    await refreshSession();
    if (reportId) {
      await dataState.loadCaseFile(reportId);
    }
  };

  const executeResolve = async (targetId, noteText) => {
    setActionBusy(true);
    setFeedback({ type: '', message: '' });
    const res = await services.resolveReport({ adminVerified: true, reportId: targetId, note: noteText });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return false;
    }
    setFeedback({ type: 'success', message: 'Report resolved with faculty note.' });
    await syncAfterAction();
    return true;
  };

  const executeSuspend = async (params) => {
    setActionBusy(true);
    const res = await services.suspendUser({
      adminVerified: true,
      userId: params.userId,
      reportId: params.targetReportId,
      note: params.noteText,
    });
    setActionBusy(false);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error });
      return false;
    }
    const restoreDate = formatDate(res.data.suspendedUntil);
    setFeedback({
      type: 'success',
      message: `${params.name} (${params.regId}) suspended for 2 months. Auto-restoration scheduled for ${restoreDate}.`,
    });
    await syncAfterAction();
    return true;
  };

  return {
    feedback, setFeedback, caseNote, setCaseNote, caseNoteError, setCaseNoteError,
    actionDialog, setActionDialog, modalNote, setModalNote, modalNoteError, setModalNoteError,
    actionBusy, setActionBusy, executeResolve, executeSuspend, resetDemoData, syncAfterAction,
  };
}

/**
 * Executes modal Resolve or 2-Month Suspend submission with mandatory faculty note enforcement.
 * @param {object} dataState - Admin data controller.
 * @param {object} actions - Admin UI state controller.
 * @returns {Promise<void>} Resolves once confirmation completes or fails validation.
 */
async function confirmFacultyActionModal(dataState, actions) {
  if (!actions.actionDialog) {
    return;
  }
  const cleanNote = actions.modalNote.trim();
  if (!cleanNote) {
    actions.setModalNoteError('Written faculty note is required.');
    return;
  }
  actions.setModalNoteError('');
  const ok =
    actions.actionDialog.type === 'resolve'
      ? await actions.executeResolve(actions.actionDialog.reportId, cleanNote)
      : await actions.executeSuspend({ ...actions.actionDialog, targetReportId: actions.actionDialog.reportId, noteText: cleanNote });
  if (ok) {
    actions.setActionDialog(null);
    actions.setModalNote('');
    await dataState.loadDashboard();
  }
}

/**
 * Bundles PIN unlock, case-note validation, roster upload, and modal callbacks outside components.
 * @param {object} params - Hooks state, data, actions, and route info.
 * @returns {object} Event handler callbacks for AdminPortalScreen.
 */
export function useAdminHandlers(params) {
  const { data, actions, reportId, setPinError, setPinInput, rosterCsv } = params;

  const onUnlock = async (event) => {
    event.preventDefault();
    setPinError('');
    const res = await services.verifyAdminPin({ pin: params.pinInput });
    if (!res.ok) {
      return setPinError(res.error);
    }
    data.setUnlocked(true);
    setPinInput('');
    await data.loadDashboard();
    return reportId ? data.loadCaseFile(reportId) : undefined;
  };

  const onCaseAction = async (mode, target) => {
    const noteText = actions.caseNote.trim();
    if (!noteText) {
      return actions.setCaseNoteError(
        mode === 'resolve'
          ? 'A written faculty note is required before resolving a report.'
          : 'A written faculty note is required before suspending an account.'
      );
    }
    actions.setCaseNoteError('');
    const ok =
      mode === 'resolve'
        ? await actions.executeResolve(target, noteText)
        : await actions.executeSuspend({ ...target, targetReportId: target.reportId, noteText });
    return ok ? actions.setCaseNote('') : undefined;
  };

  const onSubmitRosterCsv = async (event) => {
    event.preventDefault();
    actions.setActionBusy(true);
    const res = await services.uploadRosterCsv({ adminVerified: true, csvText: rosterCsv });
    actions.setActionBusy(false);
    if (!res.ok) {
      return actions.setFeedback({ type: 'error', message: res.error });
    }
    actions.setFeedback({ type: 'success', message: `Roster updated: ${res.data.addedCount} added, ${res.data.updatedCount} updated.` });
    return data.loadDashboard();
  };

  return {
    onUnlock,
    onCaseResolve: (id) => onCaseAction('resolve', id),
    onCaseSuspend: (target) => onCaseAction('suspend', target),
    onSubmitRosterCsv,
    onConfirmModal: () => confirmFacultyActionModal(data, actions),
  };
}
