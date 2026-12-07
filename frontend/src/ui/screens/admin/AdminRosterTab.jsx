/**
 * @file NEC Student Roster CSV upload panel and filterable roster table tab.
 * @description Separated from AdminReportsTab so each tab module remains compact and focused.
 * @module @necxchange/frontend/ui/screens/admin/AdminRosterTab
 */

import { Upload } from 'lucide-react';
import { REPORT_TEXTAREA_ROWS } from '../../../lib/constants.js';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { TextAreaInput } from '../../components/FormField.jsx';

const SAMPLE_ROSTER_CSV = [
  "Reg'd ID,Gender,Year,Branch",
  '24NEC0000801,Male,1st,CSE',
  '24NEC0000802,Female,1st,AI',
  '23NEC0000803,Male,2nd,Mechanical',
].join('\n');

function RosterRowsBody({ filteredRoster }) {
  return (
    <tbody className="divide-y divide-hairline">
      {filteredRoster.map((entry) => (
        <tr key={entry.regId} className="hover:bg-vellum">
          <td className="px-4 py-2.5 font-mono font-medium tabular-nums text-ink">{entry.regId}</td>
          <td className="px-4 py-2.5 text-slate">{entry.gender}</td>
          <td className="px-4 py-2.5 text-slate">{entry.year} Year</td>
          <td className="px-4 py-2.5 font-mono font-medium text-navy">{entry.branch}</td>
          <td className="px-4 py-2.5">
            <span
              className={`inline-flex rounded border px-2 py-0.5 font-mono text-xs font-medium ${entry.registered ? 'border-emerald bg-emerald-tint text-emerald' : 'border-hairline bg-paper text-slate'}`}
            >
              {entry.registered ? `REGISTERED (${entry.studentName})` : 'PENDING SIGN-UP'}
            </span>
          </td>
        </tr>
      ))}
    </tbody>
  );
}

/**
 * Renders the searchable table of active NEC student roster rows.
 * @param {object} props - Total roster count, filtered rows list, search query, search change handler.
 * @returns {JSX.Element} Roster table card.
 */
function RosterTableSection(props) {
  const { totalCount, filteredRoster, rosterSearch, onSearchChange } = props;
  return (
    <section className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
        <h3 className="font-serif text-lg font-semibold text-ink">
          Active NEC Roster ({filteredRoster.length} / {totalCount})
        </h3>
        <input
          type="search"
          aria-label="Filter roster"
          placeholder="Filter by Reg'd ID, branch, year..."
          value={rosterSearch}
          onChange={(event) => onSearchChange(event.target.value)}
          className="min-h-[44px] rounded-lg border border-slate-muted bg-white px-3 py-1.5 text-sm text-ink placeholder:text-slate-muted focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        />
      </div>
      {filteredRoster.length === 0 ? (
        <EmptyState
          title="No roster entries matched"
          description="Upload a CSV above or clear your search filter."
        />
      ) : (
        <div
          className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          tabIndex={0}
          role="region"
          aria-label="Scrollable student roster table"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-rule-strong bg-paper font-mono text-xs uppercase tracking-wider text-ink-2">
                <th className="px-4 py-2.5 font-medium">Reg&apos;d ID</th>
                <th className="px-4 py-2.5 font-medium">Gender Portal</th>
                <th className="px-4 py-2.5 font-medium">Academic Year</th>
                <th className="px-4 py-2.5 font-medium">Branch</th>
                <th className="px-4 py-2.5 font-medium">Account Status</th>
              </tr>
            </thead>
            <RosterRowsBody filteredRoster={filteredRoster} />
          </table>
        </div>
      )}
    </section>
  );
}

function RosterCsvUploadForm({ rosterCsv, actionBusy, onCsvChange, onFileUpload, onSubmitCsv }) {
  return (
    <form
      onSubmit={onSubmitCsv}
      className="card-surface space-y-4 border-t-[3px] border-t-navy p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">
            Upload Verified Student Roster CSV
          </h2>
          <p className="mt-0.5 text-sm text-slate">
            Columns: <code className="font-mono">Reg&apos;d ID,Gender,Year,Branch</code>. Sign-up
            locks gender, academic year, and branch to this roster.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onCsvChange(SAMPLE_ROSTER_CSV)}>
            Load Sample CSV
          </Button>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-rule-strong bg-paper px-3 py-1.5 text-xs font-semibold text-ink focus-within:ring-2 focus-within:ring-teal hover:border-navy hover:bg-vellum sm:min-h-[38px]">
            <Upload className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
            <span>Choose CSV File</span>
            <input type="file" accept=".csv,text/csv" onChange={onFileUpload} className="sr-only" />
          </label>
        </div>
      </div>
      <TextAreaInput
        id="admin-roster-csv"
        label="Roster CSV Content"
        rows={REPORT_TEXTAREA_ROWS}
        className="font-mono text-xs"
        placeholder={SAMPLE_ROSTER_CSV}
        value={rosterCsv}
        onChange={(event) => onCsvChange(event.target.value)}
      />
      <div className="flex items-center justify-end">
        <Button type="submit" variant="primary" size="sm" loading={actionBusy}>
          Upload &amp; Sync Roster CSV
        </Button>
      </div>
    </form>
  );
}

/**
 * Renders NEC Student Roster CSV upload panel and filterable student roster table.
 * @param {object} props - Roster array, CSV text, search string, busy flag, upload & search handlers.
 * @returns {JSX.Element} Roster management tab body.
 */
export function AdminRosterTab(props) {
  const {
    roster,
    rosterCsv,
    rosterSearch,
    actionBusy,
    onCsvChange,
    onSearchChange,
    onFileUpload,
    onSubmitCsv,
  } = props;
  const qLower = rosterSearch.trim().toLowerCase();
  const filteredRoster = qLower
    ? roster.filter((row) =>
        `${row.regId} ${row.gender} ${row.year} ${row.branch} ${row.studentName || ''}`
          .toLowerCase()
          .includes(qLower)
      )
    : roster;
  return (
    <div className="space-y-5">
      <RosterCsvUploadForm
        rosterCsv={rosterCsv}
        actionBusy={actionBusy}
        onCsvChange={onCsvChange}
        onFileUpload={onFileUpload}
        onSubmitCsv={onSubmitCsv}
      />
      <RosterTableSection
        totalCount={roster.length}
        filteredRoster={filteredRoster}
        rosterSearch={rosterSearch}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
