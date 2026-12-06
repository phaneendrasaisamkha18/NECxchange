import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  ShoppingBag,
  Compass,
  Shirt,
  Calculator,
  BookOpen,
  Package,
  LayoutGrid,
} from 'lucide-react';
import { BRANCHES, CATEGORIES } from '../../lib/constants';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { AppShell } from '../components/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState';
import { ListingCard } from '../components/ListingCard';

export function BrowseScreen({ defaultMode = 'all' }) {
  const { user } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState(defaultMode);
  const [branch, setBranch] = useState('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchListings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    const res = await services.getListings(user.id, {
      mode,
      branch,
      category,
      status: 'active',
      search,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setListings(res.data.listings);
  }, [user, mode, branch, category, search]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    services
      .getListings(user.id, {
        mode,
        branch,
        category,
        status: 'active',
        search,
      })
      .then((res) => {
        if (!active) return;
        setLoading(false);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setError('');
        setListings(res.data.listings);
      });
    return () => {
      active = false;
    };
  }, [user, mode, branch, category, search]);

  const isDonationView = mode === 'Donate';

  return (
    <AppShell
      title={isDonationView ? 'Donation Box' : 'Browse Campus Gear'}
      subtitle={
        isDonationView
          ? `Free ₹0 gear donated by ${user?.gender} seniors across all 7 NEC branches.`
          : `Showing ${user?.gender} portal listings across all 7 NEC branches.`
      }
    >
      <div className="card-surface space-y-3.5 border-t-[3px] border-t-navy p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-hairline bg-paper p-0.5">
            {[
              { id: 'all', label: 'All Gear', active: 'bg-navy text-white' },
              { id: 'Sell', label: 'Buy (Paid)', active: 'bg-navy text-white' },
              { id: 'Donate', label: 'Donation Box', active: 'bg-emerald text-white' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                  mode === tab.id ? tab.active : 'text-slate hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-slate">
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-teal"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{listings.length} ACTIVE LISTINGS</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search
              className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search gear"
              placeholder="Search drafter, Casio fx-991, lab apron, books..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-muted bg-white py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-slate-muted hover:border-navy focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            />
          </div>

          <div className="sm:col-span-5">
            <select
              aria-label="Filter by branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-lg border border-slate-muted bg-white px-3.5 py-2 text-sm text-ink hover:border-navy focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <option value="all">All 7 Branches (CSE–Mech)</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {[{ id: 'all', label: 'All Categories' }, ...CATEGORIES].map((cat) => {
            const iconMap = {
              all: LayoutGrid,
              drafter: Compass,
              'lab apron': Shirt,
              'scientific calculator': Calculator,
              books: BookOpen,
              other: Package,
            };
            const CatIcon = iconMap[cat.id] || Package;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                  category === cat.id
                    ? 'border-navy bg-navy text-white'
                    : 'border-hairline bg-paper text-slate hover:border-teal hover:text-teal'
                }`}
              >
                <CatIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading campus listings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchListings} />
      ) : listings.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No matching listings found"
          description="Try clearing the branch, category, or search filters, or open the Campus Gear Advisor."
          actionLabel="Reset Filters"
          onAction={() => {
            setBranch('all');
            setCategory('all');
            setSearch('');
            if (defaultMode === 'all') setMode('all');
            else navigate('/browse');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <ListingCard key={item.id} listing={item} queueCount={item.queueCount} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
