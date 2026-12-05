import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  PlusCircle,
  Gift,
  History,
  Sparkles,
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

  const loadHub = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const [statsRes, historyRes, listingsRes] = await Promise.all([
      services.getStats(),
      services.getMyHistory(user.id),
      services.getListings(user.id, { status: 'active' }),
    ]);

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
  };

  useEffect(() => {
    loadHub();
  }, [user?.id]);

  const requestBlocked =
    user?.requestBlockedUntil && new Date(user.requestBlockedUntil).getTime() > Date.now();

  const actionCards = [
    {
      to: '/browse',
      title: 'Buy Campus Gear',
      description: 'Drafters, calculators, lab aprons, and books across all 7 NEC branches.',
      meta: `${counts.buy} Paid Active`,
      cta: 'Browse Marketplace',
      metaStyle: 'bg-[#F0FDFA] text-[#0F766E] border-[#99D5DC]',
      icon: ShoppingBag,
      iconStyle: 'bg-[#0F766E] text-white',
      topAccent: 'border-t-4 border-t-[#0F766E]',
      ctaColor: 'text-[#0F766E]',
    },
    {
      to: '/sell',
      title: 'Sell or Donate Gear',
      description:
        user?.year === '1st'
          ? 'Open to 2nd, 3rd, and 4th year seniors passing down academic gear.'
          : 'Post used gear for sale or donate free to the campus Donation Box.',
      meta: user?.year === '1st' ? '2nd–4th Yr Only' : 'Create Listing',
      cta: user?.year === '1st' ? 'View Policy' : 'List an Item',
      metaStyle: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]',
      icon: PlusCircle,
      iconStyle: 'bg-[#0284C7] text-white',
      topAccent: 'border-t-4 border-t-[#0284C7]',
      ctaColor: 'text-[#0369A1]',
      muted: user?.year === '1st',
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: 'Zero-rupee academic essentials donated by seniors under UN SDG 12.',
      meta: `${counts.donate} Free Active`,
      cta: 'Explore Free Gear',
      metaStyle: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      icon: Gift,
      iconStyle: 'bg-[#059669] text-white',
      topAccent: 'border-t-4 border-t-[#059669]',
      ctaColor: 'text-[#047857]',
    },
  ];

  return (
    <AppShell>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHub} />
      ) : (
        <div className="space-y-5">
          <section className="rounded-xl bg-[#0B434B] border border-[#083238] shadow-card p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                  {user?.gender} Portal
                </span>
                <span className="text-xs text-[#99D5DC] font-medium tabular-nums">
                  {user?.regId} · {user?.year} Year, {user?.branch}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">
                Welcome, {user?.fullName || 'Student'}
              </h1>
              <p className="text-xs text-[#D9EEF0] tabular-nums">
                {user?.block} · Class {user?.classNo} · Section {user?.section}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-lg bg-[#145861] border border-[#237580] px-3.5 py-2 text-xs tabular-nums">
                <div className="text-[10px] uppercase tracking-wider text-[#99D5DC]">
                  Active Queue Slots
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {activeQueuesCount} / 2 Used
                </div>
              </div>

              {user?.hallTicketNo && (
                <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2 text-xs text-[#047857] tabular-nums">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
                    <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hall Ticket Verified</span>
                  </div>
                  <div className="text-sm font-bold mt-0.5">{user.hallTicketNo}</div>
                </div>
              )}
            </div>
          </section>

          {requestBlocked && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-[#7F1D1D] space-y-0.5">
                <p className="font-bold">Requesting Temporarily Blocked</p>
                <p>
                  Due to 3 wrong OTP handover attempts, new item requests are blocked until{' '}
                  <strong>{formatDate(user.requestBlockedUntil)}</strong>.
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
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Marketplace Actions ({user?.gender} Portal)
              </h2>
              <span className="text-xs font-medium text-[#64748B]">All 7 branches included</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {actionCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className={`card-interactive ${card.topAccent} p-5 flex flex-col justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                      card.muted ? 'opacity-85' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${card.iconStyle}`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border tabular-nums ${card.metaStyle}`}
                        >
                          {card.meta}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-[#0F172A]">{card.title}</h3>
                        <p className="text-xs text-[#475569] leading-relaxed">{card.description}</p>
                      </div>
                    </div>

                    <div
                      className={`pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-bold ${card.ctaColor}`}
                    >
                      <span>{card.cta}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-5 flex flex-col gap-3" aria-label="Shortcuts">
              <Link
                to="/history"
                className="card-interactive border-l-4 border-l-[#0284C7] p-4 flex-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] flex items-center justify-center shrink-0">
                    <History className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">History &amp; Queues</span>
                      {unreadNotificationsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#D97706] text-white text-[10px] font-bold tabular-nums">
                          {unreadNotificationsCount} new
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#475569] mt-0.5 tabular-nums">
                      {activeQueuesCount} active request(s) · {myListingsCount} active listing(s)
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              </Link>

              <Link
                to="/assistant"
                className="card-interactive border-l-4 border-l-[#D97706] p-4 flex-1 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">AI Campus Assistant</div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      Match 1st-year essentials against live listings
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              </Link>
            </div>

            <div className="lg:col-span-7">
              {stats ? (
                <section
                  className="card-surface p-5 h-full flex flex-col justify-between space-y-4"
                  aria-label="Campus reuse impact"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Leaf className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        NEC Sustainability Impact (UN SDG 12)
                      </h2>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] whitespace-nowrap shrink-0">
                      Live Metrics
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-lg bg-[#E6F7F5] border border-[#99D5DC] border-t-4 border-t-[#0F766E] p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#0F766E]">Items Reused</span>
                        <Recycle className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      </div>
                      <div className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                        {stats.totalReused}
                      </div>
                      <div className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                        {stats.itemsSold} sold · {stats.itemsDonated} donated
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] border-t-4 border-t-[#059669] p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#047857]">Free Donations</span>
                        <HeartHandshake className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                      </div>
                      <div className="text-2xl font-bold text-[#047857] mt-1 tabular-nums">
                        {stats.itemsDonated}
                      </div>
                      <div className="text-[11px] text-[#475569] mt-0.5">Via Donation Box</div>
                    </div>
                    <div className="rounded-lg bg-[#FEF3C7]/70 border border-[#FCD34D] border-t-4 border-t-[#D97706] p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#B45309]">Money Saved</span>
                        <Wallet className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                      </div>
                      <div className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
                        {formatCurrency(stats.moneySaved)}
                      </div>
                      <div className="text-[11px] text-[#475569] mt-0.5">Across NEC Nellore</div>
                    </div>
                  </div>
                </section>
              ) : (
                <EmptyState title="No campus stats yet" />
              )}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
