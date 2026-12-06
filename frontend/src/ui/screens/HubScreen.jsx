import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  PlusCircle,
  Gift,
  History,
  BookOpenCheck,
  ArrowRight,
  ChevronRight,
  AlertTriangle,
  Leaf,
  BadgeCheck,
  Recycle,
  HeartHandshake,
  Wallet,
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

  const actionCards = [
    {
      to: '/browse',
      title: 'Buy Campus Gear',
      description: 'Drafters, calculators, lab aprons, and books across all 7 NEC branches.',
      meta: `${counts.buy} ACTIVE`,
      cta: 'Browse Marketplace',
      metaStyle: 'bg-paper text-navy border-hairline',
      icon: ShoppingBag,
      ctaColor: 'text-teal',
    },
    {
      to: '/sell',
      title: 'Sell or Donate Gear',
      description:
        user?.year === '1st'
          ? 'Open to 2nd, 3rd, and 4th year seniors passing down academic gear.'
          : 'Post used gear for sale or donate free to the campus Donation Box.',
      meta: user?.year === '1st' ? '2ND–4TH YR ONLY' : 'LIST ITEM',
      cta: user?.year === '1st' ? 'View Policy' : 'Create Listing',
      metaStyle: 'bg-paper text-navy border-hairline',
      icon: PlusCircle,
      ctaColor: 'text-teal',
      muted: user?.year === '1st',
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: 'Zero-rupee academic essentials donated by seniors for student welfare.',
      meta: `${counts.donate} FREE`,
      cta: 'Explore Free Gear',
      metaStyle: 'bg-emerald-tint text-emerald border-emerald',
      icon: Gift,
      ctaColor: 'text-emerald',
    },
  ];

  return (
    <AppShell>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHub} />
      ) : (
        <div className="space-y-6">
          <section className="flex flex-col justify-between gap-4 rounded-lg border border-navy-hover bg-navy p-5 text-white shadow-card sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-white/25 bg-navy-hover px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-vellum">
                  {user?.gender} Portal
                </span>
                <span className="font-mono text-xs tabular-nums text-vellum">
                  {user?.regId} · {user?.year} Year, {user?.branch}
                </span>
              </div>
              <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
                Welcome, {user?.fullName || 'Student'}
              </h1>
              <p className="text-sm tabular-nums text-vellum">
                {user?.block} · Class {user?.classNo} · Section {user?.section}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-lg border border-white/25 bg-navy-hover px-3.5 py-2 text-xs tabular-nums">
                <div className="font-mono text-xs uppercase tracking-wider text-vellum">
                  Queue Slots
                </div>
                <div className="mt-0.5 font-mono text-sm font-medium text-white">
                  {activeQueuesCount} / 2 USED
                </div>
              </div>

              {user?.hallTicketNo && (
                <div className="rounded-lg border border-emerald bg-emerald-tint px-3.5 py-2 text-xs tabular-nums text-emerald">
                  <div className="flex items-center gap-1 font-mono text-xs font-medium uppercase tracking-wider">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Hall Ticket Verified</span>
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-medium">{user.hallTicketNo}</div>
                </div>
              )}
            </div>
          </section>

          {requestBlocked && (
            <div className="flex items-start gap-3 rounded-lg border border-crimson bg-crimson-tint p-4">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-crimson"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5 text-sm text-crimson">
                <p className="font-bold">Requesting Temporarily Blocked</p>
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
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
                Marketplace Actions · {user?.gender} Portal
              </h2>
              <span className="text-sm font-medium text-slate">All 7 NEC branches</span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {actionCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className={`card-interactive flex flex-col justify-between gap-4 border-t-[3px] border-t-navy p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                      card.muted ? 'opacity-85' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-navy">
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${card.metaStyle}`}
                        >
                          {card.meta}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-serif text-lg font-semibold text-ink">{card.title}</h3>
                        <p className="text-sm leading-relaxed text-slate">{card.description}</p>
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between border-t border-hairline pt-3 text-sm font-semibold ${card.ctaColor}`}
                    >
                      <span>{card.cta}</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-label="Activity and Advisor Shortcuts" className="space-y-3">
            <Link
              to="/history"
              className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-navy p-4 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-navy">
                  <History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-semibold text-ink">
                      History &amp; Queues
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="rounded border border-amber bg-amber-tint px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-amber">
                        {unreadNotificationsCount} NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate">
                    Track FIFO request ranks, Seller Lock status, and 4-digit OTP handover codes.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded border border-rule-strong bg-paper px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-navy">
                  {activeQueuesCount} ACTIVE
                </span>
                <span className="rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-slate">
                  {myListingsCount} LISTINGS
                </span>
                <ChevronRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
              </div>
            </Link>

            <Link
              to="/assistant"
              className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-teal p-4 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
                  <BookOpenCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="font-serif text-lg font-semibold text-ink">
                    Campus Gear Advisor
                  </div>
                  <p className="mt-0.5 text-sm text-slate">
                    Select branch and year to review required bundle checklists against live portal
                    stock.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-navy">
                  7-BRANCH MATCH
                </span>
                <ChevronRight className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
              </div>
            </Link>
          </section>

          {stats ? (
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
                    <HeartHandshake
                      className="h-4 w-4 text-emerald"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
                    {stats.itemsDonated}
                  </div>
                  <div className="mt-0.5 text-sm text-slate-muted">Via ₹0 Donation Box</div>
                </div>
                <div className="card-stone p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-navy">Student Money Saved</span>
                    <Wallet className="h-4 w-4 text-teal" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
                    {formatCurrency(stats.moneySaved)}
                  </div>
                  <div className="mt-0.5 text-sm text-slate-muted">Across NEC Nellore</div>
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
