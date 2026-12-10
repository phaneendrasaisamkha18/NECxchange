/**
 * @file Modular navigation cards and concise impact summary bar for HubScreen.
 * @description Implements the 2-card Row 1, 3-card Row 2, and slim 1-bar live campus impact footer.
 * @module @necxchange/frontend/ui/screens/hub/HubActionsAndImpact
 */

import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Gift,
  History as HistoryIcon,
  PlusCircle,
  ShoppingBag,
} from 'lucide-react';
import { formatCurrency } from '../../../lib/format.js';

function buildPrimaryCards(safeUser, counts) {
  const isFirstYear = safeUser.year === '1st';
  return [
    {
      to: '/browse',
      title: 'Browse Campus Gear',
      description: `Available and locked listings inside the ${safeUser.gender || ''} portal across all 7 NEC branches.`,
      meta: `${counts.total} Open`,
      cta: 'Explore Listings',
      Icon: ShoppingBag,
    },
    {
      to: '/sell',
      title: 'Sell or Donate Gear',
      description: isFirstYear
        ? 'Listing gear is restricted to 2nd–4th year seniors passing academic tools forward.'
        : 'Post unused gear for fair student resale or ₹0 campus donation.',
      meta: isFirstYear ? 'Seniors Only' : 'Create Listing',
      cta: isFirstYear ? 'View Senior Rule' : 'Post Gear',
      Icon: PlusCircle,
    },
  ];
}

function buildSecondaryCards(counts, summary, unreadCount) {
  return [
    {
      to: '/history',
      title: 'History & Queues',
      description: `${summary.queues} active queue · ${summary.listings} my listings${unreadCount ? ` · ${unreadCount} new alerts` : ''}`,
      Icon: HistoryIcon,
    },
    {
      to: '/donation-box',
      title: 'Donation Box (₹0)',
      description: `${counts.donate} free academic essentials currently offered by seniors`,
      Icon: Gift,
    },
    {
      to: '/advisor',
      title: 'Campus Gear Advisor',
      description: 'Compare branch needs, shortlist ₹0 picks, and view campus shortages',
      Icon: BookOpenCheck,
    },
  ];
}

/**
 * Renders Row 1: primary 2-column Browse & Sell/Donate action cards.
 *
 * @param {object} props - Signed-in user object and open listing counts.
 * @returns {JSX.Element} 2-column primary grid.
 */
export function HubQuickActionsGrid(props) {
  const cards = buildPrimaryCards(props.user || {}, props.counts);

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Primary actions">
      {cards.map((card) => {
        const Icon = card.Icon;
        return (
          <Link
            key={card.to}
            to={card.to}
            className="flex min-h-[136px] flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 shadow-card transition-colors duration-150 hover:border-accent-text hover:shadow-card-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-canvas text-ink">
                  <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="rounded border border-border bg-canvas px-2.5 py-0.5 text-xs font-medium tabular-nums text-ink-soft">
                  {card.meta}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold text-ink">{card.title}</h2>
              <p className="text-sm leading-relaxed text-ink-soft">{card.description}</p>
            </div>
            <div className="inline-flex items-center gap-1 text-sm font-semibold text-accent-text">
              <span>{card.cta}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
          </Link>
        );
      })}
    </section>
  );
}

/**
 * Renders Row 2: 3 compact secondary link cards for History, Donation Box, and Advisor.
 *
 * @param {object} props - Counts, summary queues/listings, and unread notification count.
 * @returns {JSX.Element} 3-column compact links grid.
 */
export function HubActivityLinks(props) {
  const { counts, activeQueuesCount, myListingsCount, unreadCount } = props;
  const items = buildSecondaryCards(
    counts || { donate: 0 },
    { queues: activeQueuesCount, listings: myListingsCount },
    unreadCount
  );

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Workspace shortcuts">
      {items.map((item) => {
        const Icon = item.Icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className="flex min-h-[88px] flex-col justify-between gap-2 rounded-lg border border-border bg-card p-4 shadow-card transition-colors duration-150 hover:border-accent-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-ink">{item.title}</h3>
              </div>
              <ArrowRight
                className="h-3.5 w-3.5 text-ink-soft"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
            <p className="text-sm tabular-nums text-ink-soft">{item.description}</p>
          </Link>
        );
      })}
    </section>
  );
}

/**
 * Renders one slim live impact summary bar and inline category chips without card bloat.
 *
 * @param {object} props - Aggregated stats object from `getStats()`.
 * @returns {JSX.Element} Single-bar campus impact summary.
 */
export function HubImpactSection(props) {
  const stats = props.stats || {};
  const totalReused = Number(stats.totalReused || 0);
  const itemsDonated = Number(stats.itemsDonated || 0);
  const savedTotal = Number(stats.estimatedMoneySaved ?? stats.moneySaved ?? 0);
  const byCategory = stats.reusedByCategory || [];

  return (
    <section
      aria-label="Campus reuse and student welfare impact"
      className="space-y-3 rounded-lg border border-border bg-card px-5 py-4 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm tabular-nums">
        <div className="font-medium text-ink">
          <span className="font-semibold">{totalReused}</span> Items Reused ·{' '}
          <span className="font-semibold text-accent-text">{itemsDonated}</span> Free Donations ·{' '}
          <span className="font-semibold">{formatCurrency(savedTotal)}</span> Estimated Saved across
          NEC Nellore
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {byCategory.map((bucket) => (
            <span
              key={bucket.category}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 text-xs tabular-nums text-ink-soft"
            >
              <span className="font-medium text-ink">{bucket.label}</span>
              <span>{bucket.count} reused</span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
