/**
 * @file Supply shortages, pass-it-on prompt, and branch/year bundle checklist sections for Campus Advisor.
 * @description Uses clean Inter and Plus Jakarta Sans typography with tabular numerals.
 * @module @necxchange/frontend/ui/screens/assistant/AdvisorShortageAndChecklist
 */

import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calculator,
  CheckSquare,
  Compass,
  Package,
  PlusCircle,
  Shirt,
  TrendingUp,
} from 'lucide-react';
import { ACADEMIC_YEARS, BRANCHES } from '../../../lib/constants.js';

const BUNDLE_ITEMS = [
  {
    category: 'drafter',
    title: 'Mini Drafter',
    spec: 'Engineering Drawing lab essential',
    priority: 'Required',
  },
  {
    category: 'lab apron',
    title: 'Cotton Lab Apron',
    spec: 'Chemistry & Workshop labs',
    priority: 'Required',
  },
  {
    category: 'scientific calculator',
    title: 'Casio fx-991 ES/EX',
    spec: 'Non-programmable exam approved',
    priority: 'Required',
  },
  {
    category: 'books',
    title: 'Branch Reference Set',
    spec: 'Core textbooks & lab manuals',
    priority: 'Recommended',
  },
];

function CategoryBadgeIcon({ category }) {
  switch (category) {
    case 'drafter':
      return <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />;
    case 'lab apron':
      return <Shirt className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />;
    case 'scientific calculator':
      return <Calculator className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />;
    case 'books':
      return <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Package className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />;
  }
}

/**
 * Renders top shortage alerts and clear "Pass it on" prompt with link to list unused gear.
 *
 * @param {object} props - Shortages array, passItOnPrompt string, and sell permission flag.
 * @returns {JSX.Element} Shortage & Pass-it-on panel.
 */
export function AdvisorShortageBanner(props) {
  const { shortages, passItOnPrompt, canSell } = props;

  return (
    <section
      aria-label="Campus Supply Shortages and Pass It On Prompt"
      className="card-surface space-y-4 border-t-[3px] border-t-ink p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-accent-text" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-ink">
            Active Campus Supply Shortages
          </h2>
        </div>
        <span className="text-xs font-medium text-ink-soft">Demand vs open supply</span>
      </div>

      {shortages.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {shortages.map((row) => (
            <div key={row.category} className="card-stone space-y-1 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{row.label}</span>
                <span className="text-xs font-semibold tabular-nums text-accent-text">
                  {row.openSupply} Open
                </span>
              </div>
              <div className="text-xs tabular-nums text-ink-soft">
                {row.queuedDemand} waiting request(s) · {row.branchDemand} in your branch
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-soft">No open campus shortage alerts right now.</p>
      )}

      {passItOnPrompt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald bg-emerald-tint p-3.5 text-sm">
          <p className="font-medium text-accent-text">{passItOnPrompt}</p>
          <Link
            to={canSell ? '/sell' : '/donation-box'}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ink bg-ink px-3.5 py-2 text-xs font-semibold text-card hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
          >
            <PlusCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{canSell ? 'Pass It On (/sell)' : 'Browse ₹0 Donation Box'}</span>
          </Link>
        </div>
      )}
    </section>
  );
}

/**
 * Renders branch and academic year selector filters cleanly.
 *
 * @param {object} props - Selected year, selected branch, and setter handlers.
 * @returns {JSX.Element} Selector bar card.
 */
export function AdvisorFilterSelectors(props) {
  const { selectedYear, selectedBranch, onSelectYear, onSelectBranch } = props;

  return (
    <section className="card-surface space-y-4 border-t-[3px] border-t-ink p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="space-y-1.5 md:col-span-5">
          <span className="text-xs font-semibold text-ink-soft">Student Academic Year</span>
          <div className="flex flex-wrap gap-1.5">
            {ACADEMIC_YEARS.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onSelectYear(yr)}
                className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text sm:min-h-[36px] ${
                  selectedYear === yr
                    ? 'border-ink bg-ink text-card'
                    : 'border-border bg-canvas text-ink-soft hover:border-accent-text hover:text-ink'
                }`}
              >
                {yr} Year
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 md:col-span-7">
          <span className="text-xs font-semibold text-ink-soft">NEC Engineering Branch</span>
          <div className="flex flex-wrap gap-1.5">
            {['all', ...BRANCHES].map((branchName) => (
              <button
                key={branchName}
                type="button"
                onClick={() => onSelectBranch(branchName)}
                className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text sm:min-h-[36px] ${
                  selectedBranch === branchName
                    ? 'border-ink bg-ink text-card'
                    : 'border-border bg-canvas text-ink-soft hover:border-accent-text hover:text-ink'
                }`}
              >
                {branchName === 'all' ? 'All 7' : branchName}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function BundleItemCard({ item, selectedBranch, availableListings }) {
  const allCat = availableListings.filter((row) => row.category === item.category);
  const branchCat =
    selectedBranch === 'all' ? allCat : allCat.filter((row) => row.sellerBranch === selectedBranch);
  const freeCount = allCat.filter((row) => row.mode === 'Donate').length;

  return (
    <div className="card-surface flex flex-col justify-between gap-3 border-t-[3px] border-t-ink p-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas text-accent-text">
            <CategoryBadgeIcon category={item.category} />
          </div>
          <span className="rounded border border-border bg-canvas px-2 py-0.5 text-xs font-medium text-ink-soft">
            {item.priority}
          </span>
        </div>
        <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>
        <p className="text-sm text-ink-soft">{item.spec}</p>
      </div>
      <div className="card-stone flex items-center justify-between gap-2 p-2.5 text-xs tabular-nums">
        <span className="font-semibold text-ink">
          {selectedBranch === 'all'
            ? `${allCat.length} Available`
            : `${branchCat.length} in ${selectedBranch} (${allCat.length} Total)`}
        </span>
        {freeCount > 0 && <span className="font-semibold text-accent-text">{freeCount} Free</span>}
      </div>
    </div>
  );
}

/**
 * Renders the 4-item structured academic bundle cards showing open & Rs. 0 counts.
 *
 * @param {object} props - Year, branch, and live portal listings array.
 * @returns {JSX.Element} Bundle checklist section.
 */
export function AdvisorChecklistGrid(props) {
  const { selectedYear, selectedBranch, availableListings } = props;
  return (
    <section aria-label="Bundle Checklist" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">
            Structured Academic Bundle Checklist ({selectedYear} Year)
          </h2>
        </div>
        <Link
          to="/browse"
          className="min-h-[44px] py-2 text-sm font-semibold text-accent-text hover:underline"
        >
          Open Full Marketplace
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {BUNDLE_ITEMS.map((item) => (
          <BundleItemCard
            key={item.category}
            item={item}
            selectedBranch={selectedBranch}
            availableListings={availableListings}
          />
        ))}
      </div>
    </section>
  );
}
