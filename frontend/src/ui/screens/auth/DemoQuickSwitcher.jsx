/**
 * @file Prototype demo account quick-switch panel with gender portal filter tabs.
 * @description Uses Map lookups for demo role hints and renders >=44px quick-switch user cards.
 * @module @necxchange/frontend/ui/screens/auth/DemoQuickSwitcher
 */

import { RotateCcw, UserCheck } from 'lucide-react';
import { formatDate } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';

const TWO_CHAR_LIMIT = 2;

const DEMO_ROLE_HINT_MAP = new Map([
  ['usr_m_seller', 'Seller · Active OTP Handover'],
  ['usr_m_buyer1', '1st Yr · Locked #1 (Has OTP)'],
  ['usr_m_buyer2', '2nd Yr · Seller & Queue #2'],
  ['usr_m_junior2', '1st Yr · History & Reports'],
  ['usr_m_senior2', '3rd Yr · Flagged in Report'],
  ['usr_f_seller', '4th Yr · Active OTP Handover'],
  ['usr_f_buyer1', '1st Yr · Locked #1 (Has OTP)'],
  ['usr_f_buyer2', '2nd Yr · Seller & Queue #2'],
]);

/**
 * Extracts uppercase 2-letter avatar initials and suspension status cleanly.
 * @param {object} userObj - Demo user profile.
 * @param {number} renderNow - Epoch millis snapshot.
 * @returns {object} Initials, suspension flag, and descriptive role hint.
 */
function buildUserCardMeta(userObj, renderNow) {
  const isSuspended =
    Boolean(userObj.suspendedUntil) && new Date(userObj.suspendedUntil).getTime() > renderNow;
  const initials = userObj.fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, TWO_CHAR_LIMIT)
    .toUpperCase();
  const fallback = userObj.year === '1st' ? 'Buyer-only (1st Year)' : 'Seller & Buyer';
  const roleHint = DEMO_ROLE_HINT_MAP.get(userObj.id) || fallback;
  return { isSuspended, initials, roleHint };
}

/**
 * Renders one clickable demo student switcher card.
 * @param {object} props - User profile, timestamp snapshot, and switch handler.
 * @returns {JSX.Element} Accessible demo account button.
 */
function DemoUserButton(props) {
  const { demoUser, renderNow, onQuickSwitch } = props;
  const meta = buildUserCardMeta(demoUser, renderNow);

  return (
    <button
      type="button"
      onClick={() => onQuickSwitch(demoUser.id)}
      className="flex h-full min-h-[44px] flex-col justify-between rounded-lg border border-hairline bg-white p-3.5 text-left transition-colors duration-150 hover:border-teal hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-paper font-mono text-xs font-medium text-navy">
            {meta.initials}
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink">{demoUser.fullName}</div>
            <div className="truncate font-mono text-xs font-medium tabular-nums text-slate">
              {demoUser.regId} · {demoUser.year} Yr {demoUser.branch}
            </div>
          </div>
        </div>

        {meta.isSuspended ? (
          <Badge status="Suspended" />
        ) : (
          <span className="shrink-0 rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium uppercase text-slate">
            {demoUser.gender}
          </span>
        )}
      </div>

      <div className="mt-2 w-full truncate pl-10 text-sm text-slate-muted">
        {meta.isSuspended ? `Blocked until ${formatDate(demoUser.suspendedUntil)}` : meta.roleHint}
      </div>
    </button>
  );
}

/**
 * Renders the multi-account demo quick-switcher section with portal filter tabs.
 * @param {object} props - Demo users list, active tab, callbacks, and epoch snapshot.
 * @returns {JSX.Element} Prototype quick-switch card panel.
 */
export function DemoQuickSwitcher(props) {
  const { demoUsers, genderTab, renderNow, onTabChange, onQuickSwitch, onResetDemo } = props;
  const filtered = demoUsers.filter((item) =>
    genderTab === 'All' ? true : item.gender === genderTab
  );

  return (
    <section className="card-surface space-y-4 border-t-[3px] border-t-navy p-6 lg:col-span-7">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <UserCheck
              className="h-4 w-4 shrink-0 text-teal"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="font-serif text-xl font-semibold text-ink">
              Prototype Demo Quick-Switch
            </h2>
          </div>
          <p className="text-sm text-slate">
            One-tap sign in across Seller, Buyers #1 &amp; #2, and both gender portals (passkey:{' '}
            <code className="rounded border border-hairline bg-paper px-1.5 py-0.5 font-mono text-xs text-ink">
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

      <div className="flex items-center gap-1.5 border-b border-hairline pb-3">
        {['All', 'Male', 'Female'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onTabChange(tab)}
            className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
              genderTab === tab ? 'bg-navy text-white' : 'bg-paper text-slate hover:text-ink'
            }`}
          >
            {tab === 'All' ? `All (${demoUsers.length})` : `${tab} Portal`}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filtered.map((item) => (
          <DemoUserButton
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
