/**
 * @file Faculty & Anti-Ragging Portal orchestrating Overview, Reports, Case Files, Flags, and Roster.
 * @description Clean light-header workspace with Lock Console button and zero sample hints in production.
 * @module @necxchange/frontend/ui/screens/AdminPortalScreen
 */

import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AdminShell } from '../components/AdminShell.jsx';
import { Button } from '../components/Button.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { PageHeader } from '../components/PageHeader.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { AdminPinGate, FacultyActionModal } from './admin/AdminAuthAndModal.jsx';
import { CaseFilePanel } from './admin/AdminCaseFilePanel.jsx';
import { AdminDashboardTabs } from './admin/AdminDashboardTabs.jsx';
import {
  useAdminActions,
  useAdminDataState,
  useAdminHandlers,
} from './admin/useAdminController.js';

const TAB_TITLE_MAP = new Map([
  ['overview', 'Governance Overview & Audit Log'],
  ['reports', 'Anti-Ragging & Conduct Reports'],
  ['roster', 'NEC Nellore Anti-Ragging & Student Roster'],
  ['flags', 'Wrong-OTP Handover Flags'],
]);

function AdminHeaderBanner(props) {
  const heading = props.reportId
    ? 'Faculty Case File'
    : TAB_TITLE_MAP.get(props.effectiveTab) || 'Governance Overview & Audit Log';
  return (
    <PageHeader
      title={heading}
      subtitle="Narayana Engineering College (NEC), Nellore · Faculty & Anti-Ragging Portal"
      actions={
        <Button variant="secondary" size="sm" onClick={props.onLockConsole}>
          <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Lock Console</span>
        </Button>
      }
    />
  );
}

function AdminPreTabGuard(props) {
  const { reportId, data, actions, onResolve, onSuspend, navigate } = props;
  if (reportId) {
    return (
      <CaseFilePanel
        caseLoading={data.caseState.loading}
        caseError={data.caseState.error}
        caseData={data.caseState.data}
        caseNote={actions.caseNote}
        caseNoteError={actions.caseNoteError}
        actionBusy={actions.actionBusy}
        onNoteChange={(val) => {
          actions.setCaseNote(val);
          actions.setCaseNoteError('');
        }}
        onResolve={onResolve}
        onSuspend={onSuspend}
        onRetry={() => data.loadCaseFile(reportId)}
        onBack={() => navigate('/admin?tab=reports')}
      />
    );
  }
  if (data.loading) {
    return <LoadingState message="Loading governance metrics and reports..." />;
  }
  if (data.error) {
    return <ErrorState message={data.error} onRetry={data.loadDashboard} />;
  }
  return null;
}

function AdminModalSection(props) {
  const { actions, onConfirmModal } = props;
  return (
    <FacultyActionModal
      dialog={actions.actionDialog}
      note={actions.modalNote}
      noteError={actions.modalNoteError}
      busy={actions.actionBusy}
      onNoteChange={(val) => {
        actions.setModalNote(val);
        actions.setModalNoteError('');
      }}
      onCancel={() => {
        actions.setActionDialog(null);
        actions.setModalNote('');
        actions.setModalNoteError('');
      }}
      onConfirm={onConfirmModal}
    />
  );
}

function buildDemoResetHandler(publicConfig, actions) {
  if (!publicConfig?.demoData) {
    return undefined;
  }
  return async () => {
    await actions.resetDemoData();
    actions.setFeedback({ type: 'success', message: 'Sample campus dataset restored.' });
    await actions.syncAfterAction();
  };
}

function handleCsvUpload(setRosterCsv) {
  return async (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setRosterCsv(await file.text());
    }
  };
}

function UnlockedAdminWorkspace(props) {
  const { reportId, data, actions, handlers, effectiveTab, handleSelectTab, navigate } = props;
  const { publicConfig } = useApp();
  const openCount = data.reports.filter((rep) => rep.status === 'Open').length;
  const guardNode = AdminPreTabGuard({
    reportId,
    data,
    actions,
    onResolve: handlers.onCaseResolve,
    onSuspend: handlers.onCaseSuspend,
    navigate,
  });

  const handleLockConsole = async () => {
    await services.lockAdminSession();
    data.setUnlocked(false);
  };

  return (
    <AdminShell
      activeTab={effectiveTab}
      onSelectTab={handleSelectTab}
      openReportCount={openCount}
      flagCount={data.flags.length}
      rosterCount={data.roster.length}
      onResetDemo={buildDemoResetHandler(publicConfig, actions)}
      onLockAdmin={handleLockConsole}
    >
      <AdminHeaderBanner
        reportId={reportId}
        effectiveTab={effectiveTab}
        onLockConsole={handleLockConsole}
      />
      <ToastBanner
        type={actions.feedback.type}
        message={actions.feedback.message}
        onDismiss={() => actions.setFeedback({ type: '', message: '' })}
      />
      {guardNode || (
        <AdminDashboardTabs
          effectiveTab={effectiveTab}
          data={data}
          actions={actions}
          reportFilter={props.reportFilter}
          setReportFilter={props.setReportFilter}
          rosterCsv={props.rosterCsv}
          setRosterCsv={props.setRosterCsv}
          rosterSearch={props.rosterSearch}
          setRosterSearch={props.setRosterSearch}
          navigate={navigate}
          onSelectTab={handleSelectTab}
          onUploadFile={handleCsvUpload(props.setRosterCsv)}
          onSubmitRosterCsv={handlers.onSubmitRosterCsv}
        />
      )}
      <AdminModalSection actions={actions} onConfirmModal={handlers.onConfirmModal} />
    </AdminShell>
  );
}

function useAdminScreenUiState(searchParams) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'overview');
  const [reportFilter, setReportFilter] = useState('all');
  const [rosterCsv, setRosterCsv] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  return {
    pinInput,
    setPinInput,
    pinError,
    setPinError,
    activeTab,
    setActiveTab,
    reportFilter,
    setReportFilter,
    rosterCsv,
    setRosterCsv,
    rosterSearch,
    setRosterSearch,
  };
}

/**
 * Faculty / Anti-Ragging Administration Portal Screen.
 *
 * @returns {JSX.Element} Pin-gated or unlocked Faculty Governance Dashboard wrapped in AdminShell.
 */
export function AdminPortalScreen() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const data = useAdminDataState(reportId);
  const actions = useAdminActions(data, reportId);
  const ui = useAdminScreenUiState(searchParams);
  const handlers = useAdminHandlers({
    data,
    actions,
    reportId,
    pinInput: ui.pinInput,
    setPinInput: ui.setPinInput,
    setPinError: ui.setPinError,
    rosterCsv: ui.rosterCsv,
  });
  if (data.checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <LoadingState message="Verifying faculty portal access..." />
      </div>
    );
  }
  if (!data.unlocked) {
    return (
      <AdminPinGate
        pinInput={ui.pinInput}
        pinError={ui.pinError}
        onPinChange={(val) => {
          ui.setPinInput(val);
          ui.setPinError('');
        }}
        onUnlock={handlers.onUnlock}
      />
    );
  }
  const effectiveTab = searchParams.get('tab') || ui.activeTab;
  return (
    <UnlockedAdminWorkspace
      reportId={reportId}
      data={data}
      actions={actions}
      handlers={handlers}
      effectiveTab={effectiveTab}
      handleSelectTab={(tabId) => {
        ui.setActiveTab(tabId);
        if (reportId) {
          navigate(`/admin?tab=${tabId}`);
        }
      }}
      navigate={navigate}
      {...ui}
    />
  );
}
