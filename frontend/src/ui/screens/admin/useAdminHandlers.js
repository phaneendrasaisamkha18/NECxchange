/**
 * @file Admin dashboard action handlers (PIN unlock, case decisions, CSV upload, modal confirmation).
 * @description Split from `useAdminController.js` cleanly under ESLint file line limits.
 * @module @necxchange/frontend/ui/screens/admin/useAdminHandlers
 */

import * as services from '../../../services';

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
      : await actions.executeSuspend({
          ...actions.actionDialog,
          targetReportId: actions.actionDialog.reportId,
          noteText: cleanNote,
        });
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
    actions.setFeedback({
      type: 'success',
      message: `Roster updated: ${res.data.addedCount} added, ${res.data.updatedCount} updated.`,
    });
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
