/**
 * @file Modular navigation cards, activity links, and verified category savings widgets for HubScreen.
 * @description Surfaces Estimated Money Saved and Reused by Category cleanly with <=50 lines per function.
 * @module @necxchange/frontend/ui/screens/hub/HubActionsAndImpact
 */

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  ChevronRight,
  Gift,
  HeartHandshake,
  History as HistoryIcon,
  Leaf,
  PlusCircle,
  Recycle,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../../lib/format.js';

/**
 * Builds the 3 quick-action entry cards metadata cleanly.
 * @param {object} safeUser - Signed-in student record (default empty).
 * @param {object} counts - Total open items and free donation items counts.
 * @returns {Array<object>} Card configuration array.
 */
function buildQuickActionCards(safeUser, counts) {
  const isFirstYear = safeUser.year === '1st';
  return [
    {
      to: '/browse',
      title: 'Browse Campus Gear',
      description: `Open listings isolated inside the ${safeUser.gender || ''} portal across all 7 NEC branches.`,
      meta: `${counts.total} OPEN`,
      cta: 'Explore Listings',
      metaStyle: 'bg-paper text-navy border-hairline',
      Icon: ShoppingBag,
      ctaColor: 'text-teal',
    },
    {
      to: '/sell',
      title: 'Sell or Donate Gear',
      description: isFirstYear
        ? 'Open to 2nd, 3rd, and 4th year seniors passing down academic gear.'
        : 'Post used gear for sale or donate free to the campus Donation Box.',
      meta: isFirstYear ? '2ND–4TH YR ONLY' : 'LIST ITEM',
      cta: isFirstYear ? 'View Policy' : 'Create Listing',
      metaStyle: 'bg-paper text-navy border-hairline',
      Icon: PlusCircle,
      ctaColor: 'text-teal',
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: 'Zero-rupee academic essentials donated by seniors for student welfare.',
      meta: `${counts.donate} FREE`,
      cta: 'Explore Free Gear',
      metaStyle: 'bg-emerald-tint text-emerald border-emerald',
      Icon: Gift,
      ctaColor: 'text-emerald',
    },
  ];
}

/**
 * Renders the 3 primary marketplace entry cards (Browse, Sell/Donate, Rs. 0 Donation Box).
 * @param {object} props - Signed-in student record and portal open item counts.
 * @returns {JSX.Element} Responsive 3-column actions grid.
 */
export function HubQuickActionsGrid(props) {
  const cards = buildQuickActionCards(props.user || {}, props.counts);

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Primary actions">
      {cards.map((card) => {
        const Icon = card.Icon;
        return (
          <Link
            key={card.to}
            to={card.to}
            className="card-interactive flex min-h-[140px] flex-col justify-between gap-4 border-t-[3px] border-t-navy p-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-paper text-navy">
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-xs font-medium ${card.metaStyle}`}
                >
                  {card.meta}
                </span>
              </div>
              <h2 className="font-serif text-lg font-semibold text-ink">{card.title}</h2>
              <p className="text-sm leading-relaxed text-slate">{card.description}</p>
            </div>
            <div
              className={`inline-flex items-center gap-1 text-sm font-semibold ${card.ctaColor}`}
            >
              <span>{card.cta}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
          </Link>
        );
      })}
    </section>
  );
}

function HistoryShortcutLink({ activeQueuesCount, myListingsCount, unreadCount }) {
  return (
    <Link
      to="/history"
      className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-navy p-4 sm:p-5"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-navy">
          <HistoryIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-lg font-semibold text-ink">History &amp; Queues</span>
            {unreadCount > 0 && (
              <span className="rounded border border-amber bg-amber-tint px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-amber">
                {unreadCount} NEW
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate">
            Track FIFO ranks, Seller Locks &amp; 4-digit OTP codes.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
        <span className="rounded border border-rule-strong bg-paper px-2.5 py-1 font-medium text-navy">
          {activeQueuesCount} ACTIVE
        </span>
        <span className="rounded border border-hairline bg-paper px-2.5 py-1 text-slate">
          {myListingsCount} LISTINGS
        </span>
        <ChevronRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
      </div>
    </Link>
  );
}

/**
 * Renders History & Advisor secondary utility banner links cleanly.
 * @param {object} props - Queue slot count, user listing count, and unread alert count.
 * @returns {JSX.Element} Two-card utility link row.
 */
export function HubActivityLinks(props) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Workspace shortcuts">
      <HistoryShortcutLink {...props} />
      <Link
        to="/assistant"
        className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-teal p-4 sm:p-5"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
            <BookOpenCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-serif text-lg font-semibold text-ink">Campus Gear Advisor</div>
            <p className="mt-0.5 text-sm text-slate">
              Compare branch bundle needs &amp; ₹0 stock live.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium text-navy">
            7-BRANCH MATCH
          </span>
          <ChevronRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
        </div>
      </Link>
    </section>
  );
}

/**
 * Renders top-level KPI row for Items Reused, Free Donations, and Estimated Money Saved.
 * @param {object} props - Aggregated stats object and computed rupee savings.
 * @returns {JSX.Element} 3-column metrics grid.
 */
function HubKpiTiles(props) {
  const { stats, savedTotal } = props;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="card-stone p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-navy">Items Reused</span>
          <Recycle className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
          {stats.totalReused}
        </div>
        <div className="mt-0.5 font-mono text-xs tabular-nums text-slate">
          {stats.itemsSold} sold · {stats.itemsDonated} donated
        </div>
      </div>

      <div className="card-stone p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-emerald">Free Donations</span>
          <HeartHandshake className="h-4 w-4 text-emerald" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
          {stats.itemsDonated}
        </div>
        <div className="mt-0.5 text-sm text-slate-muted">Via ₹0 Donation Box</div>
      </div>

      <div className="card-stone p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-navy">Estimated Money Saved</span>
          <Wallet className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
          {formatCurrency(savedTotal)}
        </div>
        <div className="mt-0.5 text-sm text-slate-muted">Across NEC Nellore</div>
      </div>
    </div>
  );
}

/**
 * Renders live campus sustainability KPIs including Estimated Money Saved and Reused by Category.
 * @param {object} props - Aggregated stats object from `getStats()`.
 * @returns {JSX.Element} Impact and category reuse panel.
 */
export function HubImpactSection(props) {
  const { stats } = props;
  const savedTotal = stats.estimatedMoneySaved ?? stats.moneySaved ?? 0;
  const byCategory = stats.reusedByCategory || [];

  return (
    <section
      className="card-surface space-y-4 p-5"
      aria-label="Campus reuse and student welfare impact"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Leaf className="h-4 w-4 text-emerald" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold text-ink">
            Campus Reuse &amp; Student Welfare Impact
          </h2>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded border border-emerald bg-emerald-tint px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-emerald">
          LIVE CAMPUS METRICS
        </span>
      </div>

      <HubKpiTiles stats={stats} savedTotal={savedTotal} />

      {byCategory.length > 0 && (
        <div className="space-y-2 border-t border-hairline pt-3">
          <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
            Reused by Category
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {byCategory.map((bucket) => (
              <div key={bucket.category} className="card-stone p-2.5 text-xs">
                <div className="truncate font-semibold text-ink">{bucket.label}</div>
                <div className="mt-1 font-mono tabular-nums text-navy">
                  {bucket.count} reused ({bucket.donatedCount} free)
                </div>
                <div className="font-mono tabular-nums text-emerald">
                  Saved {formatCurrency(bucket.savedAmount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
