/**
 * @file Authenticated campus marketplace browse grid with debounced search and AbortController fetch safety.
 * @description Strictly isolates listings by authenticated student gender portal and renders live queue counts.
 * @module @necxchange/frontend/ui/screens/BrowseScreen
 */

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PlusCircle, ShoppingBag } from 'lucide-react';
import { SEARCH_DEBOUNCE_MS } from '../../lib/constants.js';
import { useAutoRetryOnOnline } from '../../lib/useAutoRetryOnOnline.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { ListingCard } from '../components/ListingCard.jsx';
import { PortalContextLine } from '../components/PortalContextLine.jsx';
import { BrowseFilterBar } from './browse/BrowseFilterBar.jsx';

/**
 * Renders the empty, loading, error, or populated browse grid area cleanly.
 * @param {object} props - Async status, listing results, retry and filter reset callbacks.
 * @returns {JSX.Element} Browse grid view body.
 */
function BrowseResultsGrid(props) {
  const { loading, error, listings, onRetry, onReset } = props;

  if (loading) {
    return <LoadingState message="Loading campus listings..." />;
  }
  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }
  if (listings.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="No matching listings found"
        description="Try clearing the branch, category, or search filters, or open the Campus Gear Advisor."
        actionLabel="Reset Filters"
        onAction={onReset}
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {listings.map((item) => (
        <ListingCard key={item.id} listing={item} queueCount={item.queueCount} />
      ))}
    </div>
  );
}

/**
 * Custom hook managing debounced search and AbortController requests cleanly.
 * @param {string | undefined} userId - Authenticated student id.
 * @param {object} filters - Mode, branch, category, and debounced search filters.
 * @returns {object} Async listings response state and manual reload trigger.
 */
function useBrowseFetch(userId, filters) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reloadNow = useCallback(() => {
    if (!userId) {
      return undefined;
    }
    const controller = new AbortController();
    services.getListings(userId, filters, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted) {
        return;
      }
      setLoading(false);
      if (!res.ok) {
        return setError(res.error);
      }
      setError('');
      return setListings(res.data.listings);
    });
    return () => controller.abort();
  }, [userId, filters]);

  useEffect(() => reloadNow(), [reloadNow]);
  const retryNow = useCallback(() => {
    setLoading(true);
    setError('');
    reloadNow();
  }, [reloadNow]);
  return { listings, loading, setLoading, error, reloadNow, retryNow };
}

/**
 * Custom hook managing filter state changes synced cleanly with route mode.
 * @param {string | undefined} userId - Authenticated student id.
 * @param {string} defaultMode - Initial route mode filter ('all' or 'Donate').
 * @returns {object} Filter values, async listing state, and handlers.
 */
function useBrowseController(userId, defaultMode) {
  const navigate = useNavigate();
  const [prevDefault, setPrevDefault] = useState(defaultMode);
  const [mode, setMode] = useState(defaultMode);
  const [branch, setBranch] = useState('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  if (defaultMode !== prevDefault) {
    setPrevDefault(defaultMode);
    setMode(defaultMode);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = { mode, branch, category, search: debouncedSearch };
  const asyncState = useBrowseFetch(userId, filters);

  const handleModeChange = (nextMode) => {
    asyncState.setLoading(true);
    setMode(nextMode);
    if (defaultMode === 'Donate' && nextMode !== 'Donate') {
      navigate('/browse');
    }
  };

  const handleResetFilters = () => {
    asyncState.setLoading(true);
    setBranch('all');
    setCategory('all');
    setSearch('');
    setDebouncedSearch('');
    if (defaultMode === 'all') {
      setMode('all');
    } else {
      navigate('/browse');
    }
  };

  return {
    mode,
    branch,
    setBranch,
    category,
    setCategory,
    search,
    setSearch,
    listings: asyncState.listings,
    loading: asyncState.loading,
    error: asyncState.error,
    reloadNow: asyncState.reloadNow,
    retryNow: asyncState.retryNow,
    handleModeChange,
    handleResetFilters,
  };
}

/**
 * Renders senior gear posting button when signed-in student is 2nd–4th year.
 * @param {object | null} user - Signed-in student record.
 * @returns {JSX.Element | null} Action link element or null for 1st-year buyers.
 */
function renderPostAction(user) {
  if (!user || user.year === '1st') {
    return null;
  }
  return (
    <Link
      to="/sell"
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ink bg-ink px-4 py-2 text-sm font-semibold text-card hover:bg-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
    >
      <PlusCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      Sell / Donate Gear
    </Link>
  );
}

/**
 * Resolves Browse header title, subtitle, and senior post button cleanly.
 * @param {object | null} user - Authenticated student object.
 * @param {string} defaultMode - Current route mode ('all' or 'Donate').
 * @returns {object} Header configuration props for AppShell.
 */
function buildBrowseShellMeta(user, defaultMode) {
  const safeUser = user || {};
  const gender = safeUser.gender || '';
  const year = safeUser.year || '';
  const branch = safeUser.branch || '';
  const isDonationView = defaultMode === 'Donate';
  return {
    title: isDonationView ? '₹0 Free Donation Box' : 'Campus Marketplace',
    subtitle: isDonationView
      ? `Free gear generously donated inside the ${gender} Portal.`
      : `Strictly isolated to ${gender} Portal · ${year} Year (${branch})`,
    actions: renderPostAction(user),
  };
}

/**
 * Campus Marketplace Browse Screen with 300ms debounced search and AbortController cleanup.
 * @param {object} props - Optional default mode ('all' or 'Donate' for /donations route).
 * @returns {JSX.Element} Rendered browse workspace inside AppShell.
 */
export function BrowseScreen(props) {
  const defaultMode = props.defaultMode || 'all';
  const { user, serviceStatus } = useApp();
  const ctrl = useBrowseController(user?.id, defaultMode);
  const shellMeta = buildBrowseShellMeta(user, defaultMode);
  useAutoRetryOnOnline({
    error: ctrl.error,
    connectionState: serviceStatus?.connectionState,
    onRetry: ctrl.retryNow,
  });

  return (
    <AppShell title={shellMeta.title} subtitle={shellMeta.subtitle} actions={shellMeta.actions}>
      <PortalContextLine
        portal={user?.gender}
        extra={defaultMode === 'Donate' ? '₹0 free donations only' : 'Open & locked listings'}
      />
      <BrowseFilterBar
        mode={ctrl.mode}
        branch={ctrl.branch}
        category={ctrl.category}
        search={ctrl.search}
        count={ctrl.listings.length}
        onModeChange={ctrl.handleModeChange}
        onBranchChange={ctrl.setBranch}
        onCategoryChange={ctrl.setCategory}
        onSearchChange={ctrl.setSearch}
      />
      <BrowseResultsGrid
        loading={ctrl.loading}
        error={ctrl.error}
        listings={ctrl.listings}
        onRetry={ctrl.retryNow}
        onReset={ctrl.handleResetFilters}
      />
    </AppShell>
  );
}
