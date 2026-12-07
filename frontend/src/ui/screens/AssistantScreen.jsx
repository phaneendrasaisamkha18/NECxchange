/**
 * @file Campus Gear Advisor screen ranking Rs. 0 donations first, showing shortages and Pass-it-on CTA.
 * @description Uses clean useEffect fetch without synchronous state mutations and modular sub-views.
 * @module @necxchange/frontend/ui/screens/AssistantScreen
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ADVISOR_CARD_LIMIT } from '../../lib/constants.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { PortalTrustStrip } from '../components/PortalTrustStrip.jsx';
import { AdvisorChatPanel } from './assistant/AdvisorChatPanel.jsx';
import { AdvisorRecommendationGrid } from './assistant/AdvisorRecommendationGrid.jsx';
import {
  AdvisorChecklistGrid,
  AdvisorFilterSelectors,
  AdvisorShortageBanner,
} from './assistant/AdvisorShortageAndChecklist.jsx';

/**
 * Sorts open listings with Rs. 0 donations first, then lowest price ascending.
 * @param {Array<object>} listings - Portal open listings.
 * @returns {Array<object>} Ranked array for display.
 */
function sortDonationsFirst(listings) {
  return [...listings].sort((first, second) => {
    const firstPrice = first.mode === 'Donate' ? 0 : Number(first.price || 0);
    const secondPrice = second.mode === 'Donate' ? 0 : Number(second.price || 0);
    return firstPrice - secondPrice;
  });
}

/**
 * Resolves ranked listings prioritizing Advisor API reasons and falling back to branch filter.
 * @param {object} data - Hook state containing raw listings and advisor ranked matches.
 * @param {string} selectedBranch - Active branch selector filter.
 * @returns {Array<object>} Top slice of ranked listings.
 */
function selectRecommendedListings(data, selectedBranch) {
  if (selectedBranch === 'all' && data.rankedMatches.length > 0) {
    return data.rankedMatches.slice(0, ADVISOR_CARD_LIMIT);
  }
  const available = data.listings.filter((row) => row.status === 'Available');
  const branchRows =
    selectedBranch === 'all'
      ? available
      : available.filter((row) => row.sellerBranch === selectedBranch);
  const chosen = branchRows.length > 0 ? branchRows : available;
  return sortDonationsFirst(chosen).slice(0, ADVISOR_CARD_LIMIT);
}

/**
 * Applies fetched advisor and listing payloads onto component state setters.
 * @param {object} advRes - Advisor API response.
 * @param {object} listRes - Portal listings API response.
 * @param {object} setters - State setter callbacks.
 * @returns {void} Updates advisor and listings state.
 */
function applyAdvisorPayloads(advRes, listRes, setters) {
  if (!advRes.ok || !listRes.ok) {
    return setters.setError(advRes.error || listRes.error);
  }
  const payload = advRes.data;
  const matches = payload.matchedListings || [];
  setters.setError('');
  setters.setListings(listRes.data.listings);
  setters.setChips(payload.suggestedChips || []);
  setters.setShortages(payload.shortages || []);
  setters.setPassItOnPrompt(payload.passItOnPrompt || '');
  setters.setRankedMatches(matches);
  return setters.setMessages([
    { id: 'welcome_msg', role: 'assistant', text: payload.reply, listings: matches },
  ]);
}

function useAdvisorInitialLoad(user, setters) {
  const { setLoading } = setters;
  const fetchBoth = useCallback(() => {
    if (!user) {
      return undefined;
    }
    let cancelled = false;
    Promise.all([
      services.askAssistant(user.id, { query: '' }),
      services.getListings(user.id, { mode: 'all', branch: 'all', category: 'all' }),
    ]).then(([advRes, listRes]) => {
      if (!cancelled) {
        setLoading(false);
        applyAdvisorPayloads(advRes, listRes, setters);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, setters, setLoading]);

  useEffect(() => fetchBoth(), [fetchBoth]);
  return fetchBoth;
}

function useAdvisorSendQuery({ user, sending, setMessages, setSending, setError }) {
  return async (queryText) => {
    const clean = queryText.trim();
    if (!clean || sending || !user) {
      return undefined;
    }
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean }]);
    setSending(true);
    const res = await services.askAssistant(user.id, { query: clean });
    setSending(false);
    if (!res.ok) {
      return setError(res.error);
    }
    return setMessages((prev) => [
      ...prev,
      {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.data.reply,
        listings: res.data.matchedListings,
      },
    ]);
  };
}

/**
 * Fetches initial portal listings, shortages, and welcome advisor response on mount.
 * @param {object | null} user - Signed-in user record.
 * @returns {object} Loaded listings, shortages, passItOnPrompt, messages, and chat send function.
 */
function useAdvisorData(user) {
  const [listings, setListings] = useState([]);
  const [chips, setChips] = useState([]);
  const [shortages, setShortages] = useState([]);
  const [passItOnPrompt, setPassItOnPrompt] = useState('');
  const [rankedMatches, setRankedMatches] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const setters = useMemo(
    () => ({
      setError,
      setListings,
      setChips,
      setShortages,
      setPassItOnPrompt,
      setRankedMatches,
      setMessages,
      setLoading,
    }),
    []
  );
  const fetchBoth = useAdvisorInitialLoad(user, setters);
  const sendQuery = useAdvisorSendQuery({ user, sending, setMessages, setSending, setError });
  return {
    listings,
    chips,
    shortages,
    passItOnPrompt,
    rankedMatches,
    messages,
    loading,
    setLoading,
    sending,
    error,
    retry: () => {
      setLoading(true);
      fetchBoth();
    },
    sendQuery,
  };
}

/**
 * Renders Advisor workspace body cleanly using early guards without nested ternaries.
 * @param {object} props - Loaded advisor data, filter state, handlers, and user metadata.
 * @returns {JSX.Element} Loading, error, or interactive advisor body.
 */
function AssistantBodyView(props) {
  const {
    data,
    user,
    selectedYear,
    setSelectedYear,
    selectedBranch,
    setSelectedBranch,
    recommended,
    input,
    setInput,
    onSubmit,
  } = props;
  if (data.loading) {
    return <LoadingState message="Loading Campus Gear Advisor..." />;
  }
  if (data.error && data.messages.length === 0) {
    return <ErrorState message={data.error} onRetry={data.retry} />;
  }
  const availableListings = data.listings.filter((row) => row.status === 'Available');
  const gender = user?.gender || '';
  return (
    <div className="space-y-6">
      <AdvisorShortageBanner
        shortages={data.shortages}
        passItOnPrompt={data.passItOnPrompt}
        canSell={Boolean(user && user.year !== '1st')}
      />
      <AdvisorFilterSelectors
        selectedYear={selectedYear}
        selectedBranch={selectedBranch}
        onSelectYear={setSelectedYear}
        onSelectBranch={setSelectedBranch}
      />
      <AdvisorChecklistGrid
        selectedYear={selectedYear}
        selectedBranch={selectedBranch}
        availableListings={availableListings}
      />
      <AdvisorRecommendationGrid gender={gender} listings={recommended} />
      <AdvisorChatPanel
        gender={gender}
        chips={data.chips}
        messages={data.messages}
        input={input}
        sending={data.sending}
        error={data.error}
        onInputChange={setInput}
        onSendChip={(chip) => data.sendQuery(chip)}
        onSubmit={onSubmit}
      />
    </div>
  );
}

/**
 * Campus Gear Advisor screen connecting shortage telemetry, Rs. 0-first matches, and interactive chat.
 * @returns {JSX.Element} Full advisor page wrapped in AppShell.
 */
export function AssistantScreen() {
  const { user } = useApp();
  const data = useAdvisorData(user);
  const [selectedYear, setSelectedYear] = useState(() => user?.year || '1st');
  const [selectedBranch, setSelectedBranch] = useState(() => user?.branch || 'all');
  const [input, setInput] = useState('');

  const recommended = useMemo(
    () => selectRecommendedListings(data, selectedBranch),
    [data, selectedBranch]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!input.trim()) {
      return;
    }
    const text = input;
    setInput('');
    data.sendQuery(text);
  };

  return (
    <AppShell
      title="Campus Gear Advisor"
      subtitle={`Rs. 0-first matcher & supply shortages in ${user?.gender || ''} Portal`}
    >
      <PortalTrustStrip user={user} />
      <AssistantBodyView
        data={data}
        user={user}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        selectedBranch={selectedBranch}
        setSelectedBranch={setSelectedBranch}
        recommended={recommended}
        input={input}
        setInput={setInput}
        onSubmit={handleSubmit}
      />
    </AppShell>
  );
}
