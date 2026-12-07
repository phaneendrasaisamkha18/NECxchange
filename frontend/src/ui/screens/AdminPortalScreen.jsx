/**
 * @file Faculty & Anti-Ragging Governance Console coordinating Overview, Reports, Case Files, Flags, and Roster.
 * @description Clean orchestrator delegating state and action hooks to useAdminController.
 * @module @necxchange/frontend/ui/screens/AdminPortalScreen
 */

import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as services from '../../services';
import { AdminShell } from '../components/AdminShell.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { ToastBanner } from '../components/ToastBanner.jsx';
import { AdminPinGate, FacultyActionModal } from './admin/AdminAuthAndModal.jsx';
import { CaseFilePanel } from './admin/AdminCaseFilePanel.jsx';
import { AdminFlagsTab, AdminOverviewTab } from './admin/AdminOverviewAndFlagsTabs.jsx';
import { AdminReportsTab } from './admin/AdminReportsTab.jsx';
import { AdminRosterTab } from './admin/AdminRosterTab.jsx';
import { useAdminActions, useAdminDataState, useAdminHandlers } from './admin/useAdminController.js';

const TAB_TITLE_MAP = new Map([
  ['overview', 'Governance Overview & Audit Log'],
  ['reports', 'Anti-Ragging & Conduct Reports'],
  ['roster', 'NEC Student Roster Management'],
  ['flags', 'Wrong-OTP Handover Flags'],
]);

/**
 * Renders top navy Admin Console banner with dynamic page heading.
 * @param {object} props - Optional reportId and active tab id.
 * @returns {JSX.Element} Navy governance header banner.
 */
function AdminHeaderBanner(props) {
  const heading = props.reportId
    ? 'Faculty Case File'
    : TAB_TITLE_MAP.get(props.effectiveTab) || 'Governance Console';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-navy-hover bg-navy p-5 text-white">
      <div className="space-y-1">
        <div className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-vellum">
          NARAYANA ENGINEERING COLLEGE (NEC), NELLORE · ANTI-RAGGING &amp; DISCIPLINARY CONSOLE
        </div>
        <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">{heading}</h1>
      </div>
      <span className="rounded border border-white/25 bg-navy-hover px-2.5 py-1 font-mono text-xs font-medium uppercase tracking-wider text-vellum">
        FACULTY ADMIN · PROTOTYPE
      </span>
    </div>
  );
}

/**
 * Renders active Case File panel or loading/error guard before dashboard tabs.
 * @param {object} props - Router params, data state, actions state, and navigation callbacks.
 * @returns {JSX.Element | null} Guard view or null when ready to display dashboard tabs.
 */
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

/**
 * Renders one of the 4 dashboard tabs (overview, reports, flags, roster).
 * @param {object} props - Dashboard data, filters, roster props, and action callbacks.
 * @returns {JSX.Element | null} Active admin dashboard tab component.
 */
function AdminDashboardTabs(props) {
  const { effectiveTab, data, actions, reportFilter, setReportFilter, rosterCsv, setRosterCsv, rosterSearch, setRosterSearch, navigate } =
    props;
  if (effectiveTab === 'reports') {
    return (
      <AdminReportsTab
        reports={data.reports}
        reportFilter={reportFilter}
        onFilterChange={setReportFilter}
        actionBusy={actions.actionBusy}
        onOpenCase={(repId) => navigate(`/admin/cases/${repId}`)}
        onOpenResolve={(repId) => {
          actions.setModalNote('');
          actions.setModalNoteError('');
          actions.setActionDialog({ type: 'resolve', reportId: repId });
        }}
        onOpenSuspend={(target) => {
          actions.setModalNote('');
          actions.setModalNoteError('');
          actions.setActionDialog({ type: 'suspend', ...target });
        }}
      />
    );
  }
  if (effectiveTab === 'flags') {
    return <AdminFlagsTab flags={data.flags} />;
  }
  if (effectiveTab === 'roster') {
    return (
      <AdminRosterTab
        roster={data.roster}
        rosterCsv={rosterCsv}
        rosterSearch={rosterSearch}
        actionBusy={actions.actionBusy}
        onCsvChange={setRosterCsv}
        onSearchChange={setRosterSearch}
        onFileUpload={props.onUploadFile}
        onSubmitCsv={props.onSubmitRosterCsv}
      />
    );
  }
  if (!data.stats) {
    return null;
  }
  const openReports = data.reports.filter((rep) => rep.status === 'Open');
  const activeSuspensions = new Set(
    data.reports.filter((rep) => Boolean(rep.reportedUserSuspendedUntil)).map((rep) => rep.reportedUserId)
  ).size;
  return (
    <AdminOverviewTab
      stats={data.stats}
      reportsTotal={data.reports.length}
      openReports={openReports}
      activeSuspensionsCount={activeSuspensions}
      auditEvents={data.auditEvents}
      onViewAllReports={() => props.onSelectTab('reports')}
      onOpenCase={(repId) => navigate(`/admin/cases/${repId}`)}
    />
  );
}

/**
 * Renders the modal confirmation dialog connected to Admin actions.
 * @param {object} props - Actions controller and confirm handler.
 * @returns {JSX.Element | null} Action modal element or null.
 */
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

/**
 * Renders the unlocked Admin Governance workspace chrome, tabs, and modal.
 * @param {object} props - Active state, navigation helpers, data/actions, and handlers.
 * @returns {JSX.Element} Full unlocked governance view inside AdminShell.
 */
function UnlockedAdminWorkspace(props) {
  const { reportId, data, actions, handlers, effectiveTab, handleSelectTab, navigate } = props;
  const openCount = data.reports.filter((rep) => rep.status === 'Open').length;
  const guardNode = AdminPreTabGuard({
    reportId, data, actions, onResolve: handlers.onCaseResolve, onSuspend: handlers.onCaseSuspend, navigate,
  });

  return (
    <AdminShell
      activeTab={effectiveTab}
      onSelectTab={handleSelectTab}
      openReportCount={openCount}
      flagCount={data.flags.length}
      rosterCount={data.roster.length}
      onResetDemo={async () => {
        await actions.resetDemoData();
        actions.setFeedback({ type: 'success', message: 'Sample campus dataset restored.' });
        await actions.syncAfterAction();
      }}
      onLockAdmin={async () => {
        await services.lockAdminSession();
        data.setUnlocked(false);
      }}
    >
      <AdminHeaderBanner reportId={reportId} effectiveTab={effectiveTab} />
      <ToastBanner type={actions.feedback.type} message={actions.feedback.message} onDismiss={() => actions.setFeedback({ type: '', message: '' })} />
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
          onUploadFile={async (event) => {
            const file = event.target.files?.[0];
            if (file) {
              props.setRosterCsv(await file.text());
            }
          }}
          onSubmitRosterCsv={handlers.onSubmitRosterCsv}
        />
      )}
      <AdminModalSection actions={actions} onConfirmModal={handlers.onConfirmModal} />
    </AdminShell>
  );
}

/**
 * Faculty / Anti-Ragging Administration Console Screen.
 * @returns {JSX.Element} Pin-gated or unlocked Governance Dashboard wrapped in AdminShell.
 */
export function AdminPortalScreen() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const data = useAdminDataState(reportId);
  const actions = useAdminActions(data, reportId);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'overview');
  const [reportFilter, setReportFilter] = useState('all');
  const [rosterCsv, setRosterCsv] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');

  const handlers = useAdminHandlers({ data, actions, reportId, pinInput, setPinError, setPinInput, rosterCsv });
  if (data.checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <LoadingState message="Checking Admin session..." />
      </div>
    );
  }
  if (!data.unlocked) {
    return <AdminPinGate pinInput={pinInput} pinError={pinError} onPinChange={setPinInput} onUnlock={handlers.onUnlock} />;
  }

  const effectiveTab = reportId ? 'reports' : searchParams.get('tab') || activeTab;
  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    if (reportId || searchParams.get('tab')) {
      navigate(`/admin?tab=${tabId}`);
    }
  };

  return (
    <UnlockedAdminWorkspace
      reportId={reportId}
      data={data}
      actions={actions}
      handlers={handlers}
      effectiveTab={effectiveTab}
      handleSelectTab={handleSelectTab}
      reportFilter={reportFilter}
      setReportFilter={setReportFilter}
      rosterCsv={rosterCsv}
      setRosterCsv={setRosterCsv}
      rosterSearch={rosterSearch}
      setRosterSearch={setRosterSearch}
      navigate={navigate}
    />
  );
}
