/**
 * @file Admin dashboard active tab switcher (Overview, Reports, Flags, Roster).
 * @description Extracted from `AdminPortalScreen` so every UI screen stays concise under ESLint limits.
 * @module @necxchange/frontend/ui/screens/admin/AdminDashboardTabs
 */

import { AdminFlagsTab } from './AdminFlagsTab.jsx';
import { AdminOverviewTab } from './AdminOverviewAndFlagsTabs.jsx';
import { AdminReportsTab } from './AdminReportsTab.jsx';
import { AdminRosterTab } from './AdminRosterTab.jsx';

function renderOverviewTab({ data, navigate, onSelectTab }) {
  if (!data.stats) {
    return null;
  }
  const openReports = data.reports.filter((rep) => rep.status === 'Open');
  const activeSuspensions = new Set(
    data.reports
      .filter((rep) => Boolean(rep.reportedUserSuspendedUntil))
      .map((rep) => rep.reportedUserId)
  ).size;
  return (
    <AdminOverviewTab
      stats={data.stats}
      reportsTotal={data.reports.length}
      openReports={openReports}
      activeSuspensionsCount={activeSuspensions}
      auditEvents={data.auditEvents}
      onViewAllReports={() => onSelectTab('reports')}
      onOpenCase={(repId) => navigate(`/admin/cases/${repId}`)}
    />
  );
}

/**
 * Renders one of the 4 dashboard tabs (overview, reports, flags, roster).
 * @param {object} props - Dashboard data, filters, roster props, and action callbacks.
 * @returns {JSX.Element | null} Active admin dashboard tab component.
 */
export function AdminDashboardTabs(props) {
  const {
    effectiveTab,
    data,
    actions,
    reportFilter,
    setReportFilter,
    rosterCsv,
    setRosterCsv,
    rosterSearch,
    setRosterSearch,
    navigate,
  } = props;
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
  return renderOverviewTab({ data, navigate, onSelectTab: props.onSelectTab });
}
