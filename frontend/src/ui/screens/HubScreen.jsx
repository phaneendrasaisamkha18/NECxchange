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
      metaStyle: 'bg-[#F2F0EA] text-[#163052] border-[#E4E1D8]',
      icon: ShoppingBag,
      ctaColor: 'text-[#163052]',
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
      metaStyle: 'bg-[#F2F0EA] text-[#163052] border-[#E4E1D8]',
      icon: PlusCircle,
      ctaColor: 'text-[#163052]',
      muted: user?.year === '1st',
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: 'Zero-rupee academic essentials donated by seniors for student welfare.',
      meta: `${counts.donate} FREE`,
      cta: 'Explore Free Gear',
      metaStyle: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
      icon: Gift,
      ctaColor: 'text-[#15803D]',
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
          <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#0F223A] bg-[#163052] p-5 text-white shadow-card sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[#2D4F7A] bg-[#0F223A] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#E2E8F0]">
                  {user?.gender} Portal
                </span>
                <span className="font-mono text-xs tabular-nums text-[#CBD5E1]">
                  {user?.regId} · {user?.year} Year, {user?.branch}
                </span>
              </div>
              <h1 className="font-serif text-2xl font-semibold text-white sm:text-3xl">
                Welcome, {user?.fullName || 'Student'}
              </h1>
              <p className="text-xs tabular-nums text-[#E2E8F0]">
                {user?.block} · Class {user?.classNo} · Section {user?.section}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-lg border border-[#233B5B] bg-[#0F223A] px-3.5 py-2 text-xs tabular-nums">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#B6C7DC]">
                  Queue Slots
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                  {activeQueuesCount} / 2 USED
                </div>
              </div>

              {user?.hallTicketNo && (
                <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs tabular-nums text-[#15803D]">
                  <div className="flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Hall Ticket Verified</span>
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-semibold">{user.hallTicketNo}</div>
                </div>
              )}
            </div>
          </section>

          {requestBlocked && (
            <div className="flex items-start gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5 text-xs text-[#7F1D1D]">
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
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                Marketplace Actions · {user?.gender} Portal
              </h2>
              <span className="text-xs font-medium text-[#475569]">All 7 NEC branches</span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {actionCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className={`card-interactive flex flex-col justify-between gap-4 border-t-[3px] border-t-[#163052] p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] ${
                      card.muted ? 'opacity-85' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${card.metaStyle}`}
                        >
                          {card.meta}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-serif text-lg font-semibold text-[#18181B]">
                          {card.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#475569]">{card.description}</p>
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between border-t border-[#DCD9D0] pt-3 text-xs font-semibold ${card.ctaColor}`}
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
              className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-[#163052] p-4 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
                  <History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-base font-semibold text-[#18181B]">
                      History &amp; Queues
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="rounded border border-[#FDE68A] bg-[#FEFCE8] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#92400E]">
                        {unreadNotificationsCount} NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Track FIFO request ranks, Seller Lock status, and 4-digit OTP handover codes.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded border border-[#CBD5E1] bg-[#EFF3F8] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#163052]">
                  {activeQueuesCount} ACTIVE
                </span>
                <span className="rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#475569]">
                  {myListingsCount} LISTINGS
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#475569]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
            </Link>

            <Link
              to="/assistant"
              className="card-interactive flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-[#163052] p-4 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] text-[#163052]">
                  <BookOpenCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="font-serif text-base font-semibold text-[#18181B]">
                    Campus Gear Advisor
                  </div>
                  <p className="mt-0.5 text-xs text-[#475569]">
                    Select branch and year to review required bundle checklists against live portal
                    stock.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#163052]">
                  7-BRANCH MATCH
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#475569]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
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
                  <Leaf className="h-4 w-4 text-[#15803D]" strokeWidth={1.75} aria-hidden="true" />
                  <h2 className="font-serif text-base font-semibold text-[#18181B]">
                    Campus Reuse &amp; Student Welfare Impact
                  </h2>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#15803D]">
                  LIVE CAMPUS METRICS
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="card-stone p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#163052]">Items Reused</span>
                    <Recycle
                      className="h-3.5 w-3.5 text-[#163052]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#18181B]">
                    {stats.totalReused}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#475569]">
                    {stats.itemsSold} sold · {stats.itemsDonated} donated
                  </div>
                </div>
                <div className="card-stone p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#15803D]">Free Donations</span>
                    <HeartHandshake
                      className="h-3.5 w-3.5 text-[#15803D]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#18181B]">
                    {stats.itemsDonated}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#475569]">Via ₹0 Donation Box</div>
                </div>
                <div className="card-stone p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#163052]">
                      Student Money Saved
                    </span>
                    <Wallet
                      className="h-3.5 w-3.5 text-[#163052]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#18181B]">
                    {formatCurrency(stats.moneySaved)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#475569]">Across NEC Nellore</div>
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
