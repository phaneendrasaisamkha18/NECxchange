/**
 * @file Filter bar controls for the campus marketplace browse grid.
 * @description Uses Map-based icon lookups and >=44px controls for mode, search, branch, and categories.
 * @module @necxchange/frontend/ui/screens/browse/BrowseFilterBar
 */

import {
  BookOpen,
  Calculator,
  Compass,
  LayoutGrid,
  Package,
  Search,
  Shirt,
  SlidersHorizontal,
} from 'lucide-react';
import { BRANCHES, CATEGORIES } from '../../../lib/constants.js';

const MODE_TABS = [
  { id: 'all', label: 'All Items', active: 'bg-ink text-card' },
  { id: 'Donate', label: '₹0 Donations Only', active: 'bg-accent-text text-card' },
  { id: 'Sell', label: 'Resale Items', active: 'bg-ink text-card' },
];

const CATEGORY_ICON_MAP = new Map([
  ['all', LayoutGrid],
  ['drafter', Compass],
  ['lab apron', Shirt],
  ['scientific calculator', Calculator],
  ['books', BookOpen],
  ['other', Package],
]);

function BrowseModeRow(props) {
  const { mode, count, onModeChange } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex rounded-lg border border-border bg-canvas p-1">
        {MODE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onModeChange(tab.id)}
            className={`min-h-[44px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text sm:min-h-[36px] ${
              mode === tab.id ? tab.active : 'text-ink-soft hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="inline-flex items-center gap-1.5 rounded border border-border bg-canvas px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-soft">
        <SlidersHorizontal
          className="h-3.5 w-3.5 text-accent-text"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>{count} Active Listings</span>
      </div>
    </div>
  );
}

function BrowseSearchRow(props) {
  const { search, branch, onSearchChange, onBranchChange } = props;
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
      <div className="relative sm:col-span-7">
        <Search
          className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search gear"
          placeholder="Search drafter, Casio fx-991, lab apron, books..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-muted bg-card py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-muted hover:border-ink focus:border-accent-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
        />
      </div>

      <div className="sm:col-span-5">
        <select
          aria-label="Filter by branch"
          value={branch}
          onChange={(event) => onBranchChange(event.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-muted bg-card px-3.5 py-2 text-sm text-ink hover:border-ink focus:border-accent-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
        >
          <option value="all">All 7 Branches (CSE–Mech)</option>
          {BRANCHES.map((branchName) => (
            <option key={branchName} value={branchName}>
              {branchName}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/**
 * Renders the Browse filter controls bar (mode toggle, listing count, search, branch, categories).
 *
 * @param {object} props - Current filter values, active count, and change callbacks.
 * @returns {JSX.Element} Accessible filter control card.
 */
export function BrowseFilterBar(props) {
  const {
    mode,
    branch,
    category,
    search,
    count,
    onModeChange,
    onBranchChange,
    onCategoryChange,
    onSearchChange,
  } = props;

  return (
    <div className="card-surface space-y-3 p-4">
      <BrowseModeRow mode={mode} count={count} onModeChange={onModeChange} />
      <BrowseSearchRow
        search={search}
        branch={branch}
        onSearchChange={onSearchChange}
        onBranchChange={onBranchChange}
      />

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {[{ id: 'all', label: 'All Categories' }, ...CATEGORIES].map((cat) => {
          const CatIcon = CATEGORY_ICON_MAP.get(cat.id) || Package;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text sm:min-h-[36px] ${
                category === cat.id
                  ? 'border-ink bg-ink text-card'
                  : 'border-border bg-canvas text-ink-soft hover:border-accent-text hover:text-accent-text'
              }`}
            >
              <CatIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
