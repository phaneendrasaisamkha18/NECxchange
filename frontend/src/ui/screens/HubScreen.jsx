import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  PlusCircle,
  Gift,
  History,
  BookOpenCheck,
  ArrowRight,
  AlertTriangle,
  BadgeCheck,
} from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { formatCurrency, formatDate } from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { OtpBanner } from '../components/OtpBanner';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';

export function HubScreen() {
  const { user, unreadNotificationsCount } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [counts, setCounts] = useState({ buy: 0, donate: 0 });
  const [lockedBuyerListings, setLockedBuyerListings] = useState([]);
  const [activeQueuesCount, setActiveQueuesCount] = useState(0);
  const [myListingsCount, setMyListingsCount] = useState(0);
  const [renderNow] = useState(() => Date.now());

  const applyHubPayload = useCallback((statsRes, historyRes, listingsRes) => {
    if (!statsRes.ok || !historyRes.ok || !listingsRes.ok) {
      setError(statsRes.error || historyRes.error || listingsRes.error || 'Failed to load hub.');
      setLoading(false);
      return;
    }

    const activeItems = listingsRes.data.listings;
    setCounts({
      buy: activeItems.filter((l) => l.mode === 'Sell').length,
      donate: activeItems.filter((l) => l.mode === 'Donate').length,
    });
    setStats(statsRes.data.stats);
    setLockedBuyerListings(
      historyRes.data.lockedMeetups.map((item) => item.listing).filter((l) => l.otpCode)
    );
    setActiveQueuesCount(
      historyRes.data.activeQueues.length + historyRes.data.lockedMeetups.length
    );
    setMyListingsCount(historyRes.data.myActiveListings.length);
    setLoading(false);
  }, []);

  const loadHub = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const [statsRes, historyRes, listingsRes] = await Promise.all([
      services.getStats(),
      services.getMyHistory(user.id),
      services.getListings(user.id, { status: 'active' }),
    ]);
    applyHubPayload(statsRes, historyRes, listingsRes);
  }, [user, applyHubPayload]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    Promise.all([
      services.getStats(),
      services.getMyHistory(user.id),
      services.getListings(user.id, { status: 'active' }),
    ]).then(([statsRes, historyRes, listingsRes]) => {
      if (active) applyHubPayload(statsRes, historyRes, listingsRes);
    });
    return () => {
      active = false;
    };
  }, [user, applyHubPayload]);

  const requestBlocked =
    user?.requestBlockedUntil && new Date(user.requestBlockedUntil).getTime() > renderNow;

  const actionRows = [
    {
      to: '/browse',
      title: 'Buy Campus Gear',
      description: 'Drafters, calculators, lab aprons, and books across all 7 NEC branches.',
      meta: `${counts.buy} ACTIVE`,
      icon: ShoppingBag,
      tone: 'text-navy',
    },
    {
      to: '/sell',
      title: 'Sell or Donate Gear',
      description:
        user?.year === '1st'
          ? 'Open to 2nd, 3rd, and 4th year seniors passing down academic gear.'
          : 'Post used gear for sale or donate free to the campus Donation Box.',
      meta: user?.year === '1st' ? '2ND–4TH YR ONLY' : 'LIST ITEM',
      icon: PlusCircle,
      tone: 'text-navy',
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: 'Zero-rupee academic essentials donated by seniors for student welfare.',
      meta: `${counts.donate} FREE`,
      icon: Gift,
      tone: 'text-emerald',
    },
  ];

  return (
    <AppShell backdropVariant="hub">
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHub} />
      ) : (
        <div className="space-y-10">
          <section className="flex flex-col justify-between gap-6 border-b border-rule-strong pb-6 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-[0.08em] text-navy">
                <span>{user?.gender} Portal</span>
                <span aria-hidden="true">·</span>
                <span>
                  {user?.regId} · {user?.year} Year, {user?.branch}
                </span>
              </div>
              <div>
                <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  Welcome, {user?.fullName || 'Student'}
                </h1>
                <div className="mt-2 h-[2px] w-14 bg-brass" aria-hidden="true" />
              </div>
              <p className="text-sm text-slate">
                {user?.block} · Class {user?.classNo} · Section {user?.section}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div className="space-y-0.5">
                <div className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                  Queue Slots
                </div>
                <div className="font-mono text-base font-medium text-ink">
                  {activeQueuesCount} / 2 USED
                </div>
              </div>

              {user?.hallTicketNo && (
                <div className="space-y-0.5 border-l border-hairline pl-6">
                  <div className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.08em] text-emerald">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Hall Ticket Verified</span>
                  </div>
                  <div className="font-mono text-base font-medium text-ink">
                    {user.hallTicketNo}
                  </div>
                </div>
              )}
            </div>
          </section>

          {requestBlocked && (
            <div className="flex items-start gap-3 border-l-2 border-crimson bg-crimson-tint p-4 text-sm text-crimson">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">Requesting Temporarily Blocked</p>
                <p>
                  Due to 3 wrong OTP handover attempts, new item requests are blocked until{' '}
                  <strong className="font-mono">{formatDate(user.requestBlockedUntil)}</strong>.
                </p>
              </div>
            </div>
          )}

          {lockedBuyerListings.map((listing) => (
            <OtpBanner
              key={listing.id}
              listing={listing}
              onOpenItem={() => navigate(`/item/${listing.id}`)}
            />
          ))}

          <section aria-label="Marketplace Actions" className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold text-ink">
                Marketplace Actions · {user?.gender} Portal
              </h2>
              <span className="text-sm text-slate-muted">All 7 NEC branches</span>
            </div>

            <div className="divide-y divide-hairline border-y border-hairline">
              {actionRows.map((row) => {
                const Icon = row.icon;
                return (
                  <Link
                    key={row.to}
                    to={row.to}
                    className="group flex flex-wrap items-center justify-between gap-4 px-2 py-4 transition-colors duration-150 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <Icon
                        className={`mt-1 h-5 w-5 shrink-0 ${row.tone}`}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-serif text-lg font-semibold text-ink group-hover:text-teal">
                          {row.title}
                        </div>
                        <p className="text-sm text-slate">{row.description}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <span className={`font-mono text-xs font-medium uppercase ${row.tone}`}>
                        {row.meta}
                      </span>
                      <ArrowRight
                        className="h-4 w-4 text-teal transition-transform duration-150 group-hover:translate-x-0.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label="Activity and Advisor Shortcuts" className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-ink">Queues &amp; Advisor</h2>
            <div className="divide-y divide-hairline border-y border-hairline">
              <Link
                to="/history"
                className="group flex flex-wrap items-center justify-between gap-4 px-2 py-4 transition-colors duration-150 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <History
                    className="mt-1 h-5 w-5 shrink-0 text-navy"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-lg font-semibold text-ink group-hover:text-teal">
                        History &amp; Queues
                      </span>
                      {unreadNotificationsCount > 0 && (
                        <span className="rounded border border-amber bg-amber-tint px-2 py-0.5 font-mono text-xs font-medium text-amber">
                          {unreadNotificationsCount} NEW
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate">
                      Track FIFO request ranks, Seller Lock status, and 4-digit OTP handover codes.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <span className="font-mono text-xs font-medium text-navy">
                    {activeQueuesCount} ACTIVE · {myListingsCount} LISTINGS
                  </span>
                  <ArrowRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                </div>
              </Link>

              <Link
                to="/assistant"
                className="group flex flex-wrap items-center justify-between gap-4 px-2 py-4 transition-colors duration-150 hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <BookOpenCheck
                    className="mt-1 h-5 w-5 shrink-0 text-navy"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-serif text-lg font-semibold text-ink group-hover:text-teal">
                      Campus Gear Advisor
                    </div>
                    <p className="text-sm text-slate">
                      Select branch and year to review required bundle checklists against live
                      portal stock.
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <span className="font-mono text-xs font-medium text-slate">7-BRANCH MATCH</span>
                  <ArrowRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                </div>
              </Link>
            </div>
          </section>

          {stats ? (
            <section aria-label="Campus reuse and student welfare impact" className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Campus Reuse &amp; Student Welfare Impact
                </h2>
                <span className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-emerald">
                  LIVE CAMPUS METRICS
                </span>
              </div>

              <div className="grid grid-cols-1 divide-y divide-hairline border-y border-rule-strong sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="space-y-1 py-4 sm:pr-6">
                  <div className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                    Items Reused
                  </div>
                  <div className="font-mono text-3xl font-medium text-ink">{stats.totalReused}</div>
                  <div className="text-sm text-slate-muted">
                    {stats.itemsSold} sold · {stats.itemsDonated} donated
                  </div>
                </div>

                <div className="space-y-1 py-4 sm:px-6">
                  <div className="font-mono text-xs uppercase tracking-[0.08em] text-emerald">
                    Free Donations
                  </div>
                  <div className="font-mono text-3xl font-medium text-ink">
                    {stats.itemsDonated}
                  </div>
                  <div className="text-sm text-slate-muted">Via ₹0 Donation Box</div>
                </div>

                <div className="space-y-1 py-4 sm:pl-6">
                  <div className="font-mono text-xs uppercase tracking-[0.08em] text-slate">
                    Student Money Saved
                  </div>
                  <div className="font-mono text-3xl font-medium text-ink">
                    {formatCurrency(stats.moneySaved)}
                  </div>
                  <div className="text-sm text-slate-muted">Across NEC Nellore</div>
                </div>
              </div>
            </section>
          ) : (
            <EmptyState title="No campus stats yet" />
          )}
        </div>
      )}
    </AppShell>
  );
}
