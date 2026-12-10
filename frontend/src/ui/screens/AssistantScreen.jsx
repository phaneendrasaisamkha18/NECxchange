/**
 * @file Campus Gear Advisor screen ranking Rs. 0 donations first, showing shortages and Pass-it-on CTA.
 * @description Uses clean Outfit/DM Sans typography, omits empty params, and handles zero-listing portals smoothly.
 * @module @necxchange/frontend/ui/screens/AssistantScreen
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ADVISOR_CARD_LIMIT } from '../../lib/constants.js';
import { useAutoRetryOnOnline } from '../../lib/useAutoRetryOnOnline.js';
import * as services from '../../services';
import { useApp } from '../../state/AppContext.jsx';
import { AppShell } from '../components/AppShell.jsx';
import { ErrorState, LoadingState } from '../components/EmptyState.jsx';
import { PortalContextLine } from '../components/PortalContextLine.jsx';
import { AdvisorChatPanel } from './assistant/AdvisorChatPanel.jsx';
import { AdvisorRecommendationGrid } from './assistant/AdvisorRecommendationGrid.jsx';
import {
  AdvisorChecklistGrid,
  AdvisorFilterSelectors,
  AdvisorShortageBanner,
} from './assistant/AdvisorShortageAndChecklist.jsx';

function sortDonationsFirst(listings) {
  return [...listings].sort((first, second) => {
    const firstPrice = first.mode === 'Donate' ? 0 : Number(first.price || 0);
    const secondPrice = second.mode === 'Donate' ? 0 : Number(second.price || 0);
    return firstPrice - secondPrice;
  });
}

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

function applyAdvisorLists(payload, listData, setters) {
  setters.setListings(Array.isArray(listData?.listings) ? listData.listings : []);
  setters.setChips(Array.isArray(payload.suggestedChips) ? payload.suggestedChips : []);
  setters.setShortages(Array.isArray(payload.shortages) ? payload.shortages : []);
  setters.setPassItOnPrompt(payload.passItOnPrompt || '');
}

function applyAdvisorPayloads(advRes, listRes, setters) {
  if (!advRes.ok || !listRes.ok) {
    return setters.setError(advRes.error || listRes.error);
  }
  const payload = advRes.data || {};
  const matches = Array.isArray(payload.matchedListings) ? payload.matchedListings : [];
  setters.setError('');
  applyAdvisorLists(payload, listRes.data, setters);
  setters.setRankedMatches(matches);
  return setters.setMessages([
    { id: 'welcome_msg', role: 'assistant', text: payload.reply || '', listings: matches },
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
      services.askAssistant(user.id, {}),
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
 *
 * @returns {JSX.Element} Full advisor page wrapped in AppShell.
 */
export function AssistantScreen() {
  const { user, serviceStatus } = useApp();
  const data = useAdvisorData(user);
  useAutoRetryOnOnline({
    error: data.error,
    connectionState: serviceStatus?.connectionState,
    onRetry: data.retry,
  });
  const [selectedYear, setSelectedYear] = useState(() => user?.year || '1st');
  const [selectedBranch, setSelectedBranch] = useState(() => user?.branch || 'all');
  const [input, setInput] = useState('');

  const recommended = useMemo(
    () => selectRecommendedListings(data, selectedBranch),
    [data, selectedBranch]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const clean = input.trim();
    if (!clean) {
      return;
    }
    setInput('');
    data.sendQuery(clean);
  };

  return (
    <AppShell
      title="Campus Gear Advisor"
      subtitle={`₹0-first matcher and supply shortages in ${user?.gender || ''} Portal`}
    >
      <PortalContextLine
        portal={user?.gender}
        extra="Prioritizes ₹0 donations first, lowest resale next"
      />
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
