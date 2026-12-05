import React, { useEffect, useState } from 'react';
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

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  const fetchListings = async () => {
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
  };

  useEffect(() => {
    fetchListings();
  }, [user?.id, mode, branch, category, search]);

  const isDonationView = mode === 'Donate';

  return (
    <AppShell
      title={isDonationView ? 'Donation Box' : 'Browse Campus Gear'}
      subtitle={
        isDonationView
          ? `Free gear donated by ${user?.gender} seniors across all 7 NEC branches.`
          : `Showing ${user?.gender} portal listings across all 7 NEC branches.`
      }
    >
      <div className="card-surface border-t-4 border-t-[#0F766E] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-md border border-[#CBD5E1] bg-[#F1F5F9] p-0.5">
            {[
              { id: 'all', label: 'All Gear', active: 'bg-[#0F766E] text-white' },
              { id: 'Sell', label: 'Buy (Paid)', active: 'bg-[#0284C7] text-white' },
              { id: 'Donate', label: 'Donation Box', active: 'bg-[#059669] text-white' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3.5 py-1.5 rounded text-xs font-semibold transition-colors duration-150 ${
                  mode === tab.id ? tab.active : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F0FDFA] border border-[#99D5DC] text-xs font-semibold text-[#0F766E] tabular-nums">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{listings.length} active item(s)</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-7">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search gear"
              placeholder="Search drafter, Casio fx-991, lab apron, books..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-[#CBD5E1] bg-white pl-10 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] hover:border-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            />
          </div>

          <div className="sm:col-span-5">
            <select
              aria-label="Filter by branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] hover:border-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <option value="all">All 7 Branches</option>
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors duration-150 ${
                  category === cat.id
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#D7E1EC] bg-[#F8FAFC] text-[#475569] hover:border-[#0F766E] hover:text-[#0F766E]'
                }`}
              >
                <CatIcon className="w-3.5 h-3.5" aria-hidden="true" />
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
          description="Try clearing the branch, category, or search filters, or ask the AI Campus Assistant."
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {listings.map((item) => (
            <ListingCard key={item.id} listing={item} queueCount={item.queueCount} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
