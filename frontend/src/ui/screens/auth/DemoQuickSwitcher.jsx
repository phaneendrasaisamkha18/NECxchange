/**
 * @file Local sample account quick-switch panel with gender portal filter tabs.
 * @description Rendered only when public config reports demoData enabled and sample accounts are available.
 * @module @necxchange/frontend/ui/screens/auth/DemoQuickSwitcher
 */

import { RotateCcw, UserCheck } from 'lucide-react';
import { formatDate, formatPersonName } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { IdText } from '../../components/IdText.jsx';

const TWO_CHAR_LIMIT = 2;

const SAMPLE_ROLE_HINT_MAP = new Map([
  ['usr_m_seller', 'Seller · Active OTP Handover'],
  ['usr_m_buyer1', '1st Yr · Locked #1'],
  ['usr_m_buyer2', '2nd Yr · Seller & Queue #2'],
  ['usr_m_junior2', '1st Yr · History & Reports'],
  ['usr_m_senior2', '3rd Yr · Reported in Sample'],
  ['usr_f_seller', '4th Yr · Active OTP Handover'],
  ['usr_f_buyer1', '1st Yr · Locked #1'],
  ['usr_f_buyer2', '2nd Yr · Seller & Queue #2'],
]);

function buildUserCardMeta(userObj, renderNow) {
  const isSuspended =
    Boolean(userObj.suspendedUntil) && new Date(userObj.suspendedUntil).getTime() > renderNow;
  const displayName = formatPersonName(userObj.fullName);
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, TWO_CHAR_LIMIT)
    .toUpperCase();
  const fallback = userObj.year === '1st' ? 'Buyer-only (1st Year)' : 'Seller & Buyer';
  const roleHint = SAMPLE_ROLE_HINT_MAP.get(userObj.id) || fallback;
  return { isSuspended, initials, roleHint, displayName };
}

function SampleUserButton(props) {
  const { demoUser, renderNow, onQuickSwitch } = props;
  const meta = buildUserCardMeta(demoUser, renderNow);

  return (
    <button
      type="button"
      onClick={() => onQuickSwitch(demoUser.id)}
      className="flex h-full min-h-[44px] flex-col justify-between rounded-lg border border-border bg-card p-3.5 text-left transition-colors duration-150 hover:border-accent-text hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-canvas text-xs font-semibold text-ink">
            {meta.initials}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink">{meta.displayName}</div>
            <div className="truncate text-xs tabular-nums text-ink-soft">
              <IdText>{demoUser.regId}</IdText> · {demoUser.year} Yr {demoUser.branch}
            </div>
          </div>
        </div>

        {meta.isSuspended ? (
          <Badge status="Suspended" />
        ) : (
          <Badge tone="neutral">{demoUser.gender}</Badge>
        )}
      </div>

      <div className="mt-2 w-full truncate pl-10 text-sm text-muted">
        {meta.isSuspended ? `Blocked until ${formatDate(demoUser.suspendedUntil)}` : meta.roleHint}
      </div>
    </button>
  );
}

/**
 * Renders the multi-account sample quick-switcher section with portal filter tabs.
 *
 * @param {object} props - Sample users list, active tab, callbacks, and epoch snapshot.
 * @returns {JSX.Element} Quick-switch account panel.
 */
export function DemoQuickSwitcher(props) {
  const { demoUsers, genderTab, renderNow, onTabChange, onQuickSwitch, onResetDemo } = props;
  const filtered = demoUsers.filter((item) =>
    genderTab === 'All' ? true : item.gender === genderTab
  );

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-6 shadow-card lg:col-span-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <UserCheck
              className="h-4 w-4 shrink-0 text-accent-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="font-display text-lg font-semibold text-ink">
              Sample Account Quick-Switch
            </h2>
          </div>
          <p className="text-sm text-ink-soft">
            One-tap sign in across local sample accounts on this device (passkey:{' '}
            <code className="rounded border border-border bg-canvas px-1.5 py-0.5 text-xs text-ink">
              nec123
            </code>
            ).
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onResetDemo} className="shrink-0">
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Reset Sample Data
        </Button>
      </div>

      <div className="flex items-center gap-1.5 border-b border-border pb-3">
        {['All', 'Male', 'Female'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onTabChange(tab)}
            className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text ${
              genderTab === tab ? 'bg-ink text-card' : 'bg-canvas text-ink-soft hover:text-ink'
            }`}
          >
            {tab === 'All' ? `All (${demoUsers.length})` : `${tab} Portal`}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filtered.map((item) => (
          <SampleUserButton
            key={item.id}
            demoUser={item}
            renderNow={renderNow}
            onQuickSwitch={onQuickSwitch}
          />
        ))}
      </div>
    </section>
  );
}
