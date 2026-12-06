import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck,
  Send,
  ArrowRight,
  FileText,
  Compass,
  Shirt,
  Calculator,
  BookOpen,
  CheckSquare,
} from 'lucide-react';
import { ACADEMIC_YEARS, BRANCHES } from '../../lib/constants';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { formatCurrency, getCategoryLabel } from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ErrorState, LoadingState } from '../components/EmptyState';

const BUNDLE_CHECKLIST = [
  {
    category: 'drafter',
    title: 'Mini Drafter & Drawing Kit',
    spec: 'Precision parallel bar + clips for Engineering Drawing',
    priority: '1st–2nd Year',
    icon: Compass,
  },
  {
    category: 'lab apron',
    title: 'Lab Apron / Workshop Coat',
    spec: 'Full-sleeve cotton lab coat for Chemistry, Physics & Workshop',
    priority: 'All Years',
    icon: Shirt,
  },
  {
    category: 'scientific calculator',
    title: 'Scientific Calculator',
    spec: 'Casio fx-991EX / fx-991MS approved for NEC exams',
    priority: 'All 7 Branches',
    icon: Calculator,
  },
  {
    category: 'books',
    title: 'Branch Reference Textbooks',
    spec: 'Core semester manuals, Maths & programming references',
    priority: 'Semester Match',
    icon: BookOpen,
  },
];

export function AssistantScreen() {
  const { user } = useApp();
  const [selectedBranch, setSelectedBranch] = useState(user?.branch || 'all');
  const [selectedYear, setSelectedYear] = useState(user?.year || '1st');
  const [portalListings, setPortalListings] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chips, setChips] = useState([]);
  const [input, setInput] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const msgSeqRef = useRef(0);

  const applyAdvisorInit = useCallback((advisorRes, listingsRes) => {
    setLoadingInit(false);
    if (!advisorRes.ok) {
      setError(advisorRes.error);
      return;
    }
    setError('');
    setChips(advisorRes.data.suggestedChips || []);
    setPortalListings(listingsRes.ok ? listingsRes.data.listings : []);
    setMessages([
      {
        id: 'msg_welcome',
        role: 'assistant',
        text: advisorRes.data.reply,
        listings: advisorRes.data.matchedListings || [],
      },
    ]);
  }, []);

  const initAdvisor = useCallback(async () => {
    if (!user) return;
    setLoadingInit(true);
    setError('');
    const [advisorRes, listingsRes] = await Promise.all([
      services.askAssistant(user.id, { query: '' }),
      services.getListings(user.id, { status: 'active' }),
    ]);
    applyAdvisorInit(advisorRes, listingsRes);
  }, [user, applyAdvisorInit]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    Promise.all([
      services.askAssistant(user.id, { query: '' }),
      services.getListings(user.id, { status: 'active' }),
    ]).then(([advisorRes, listingsRes]) => {
      if (active) applyAdvisorInit(advisorRes, listingsRes);
    });
    return () => {
      active = false;
    };
  }, [user, applyAdvisorInit]);

  const sendQuery = async (queryText) => {
    const clean = String(queryText || '').trim();
    if (!clean || !user) return;

    msgSeqRef.current += 1;
    const uId = `u_${msgSeqRef.current}`;
    const aId = `a_${msgSeqRef.current}`;

    const userMsg = {
      id: uId,
      role: 'user',
      text: clean,
      listings: [],
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);
    setError('');

    const res = await services.askAssistant(user.id, { query: clean });
    setSending(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: aId,
        role: 'assistant',
        text: res.data.reply,
        listings: res.data.matchedListings || [],
      },
    ]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  const availablePortalListings = portalListings.filter((l) => l.status === 'Available');
  const branchFilteredListings =
    selectedBranch === 'all'
      ? availablePortalListings
      : availablePortalListings.filter((l) => l.sellerBranch === selectedBranch);

  const displayedMatchedListings =
    branchFilteredListings.length > 0
      ? branchFilteredListings.slice(0, 6)
      : availablePortalListings.slice(0, 6);

  return (
    <AppShell
      title="Campus Gear Advisor"
      subtitle={`Structured branch & year bundle checklist matched against live ${user?.gender} portal listings.`}
      actions={
        <span className="inline-flex items-center gap-1.5 rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#163052]">
          <BookOpenCheck
            className="h-3.5 w-3.5 text-[#163052]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          7-BRANCH ACADEMIC MATCH
        </span>
      }
    >
      {loadingInit ? (
        <LoadingState message="Loading Campus Gear Advisor..." />
      ) : error && messages.length === 0 ? (
        <ErrorState message={error} onRetry={initAdvisor} />
      ) : (
        <div className="space-y-5">
          <section className="card-surface space-y-4 border-t-[3px] border-t-[#163052] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                  Branch &amp; Academic Year Selector
                </h2>
                <p className="text-xs text-[#475569]">
                  Select your target year and NEC branch to inspect required bundles and portal
                  inventory.
                </p>
              </div>
              <span className="rounded border border-[#C7D3E3] bg-[#EDF2F7] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#163052]">
                {selectedYear} YEAR · {selectedBranch === 'all' ? 'ALL 7 BRANCHES' : selectedBranch}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-1.5 md:col-span-5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Academic Year
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {ACADEMIC_YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors duration-150 ${
                        selectedYear === yr
                          ? 'border-[#163052] bg-[#163052] text-white'
                          : 'border-[#E4E1D8] bg-[#F2F0EA] text-[#475569] hover:border-[#163052] hover:text-[#18181B]'
                      }`}
                    >
                      {yr} Yr
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-7">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  NEC Engineering Branch (All 7)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['all', ...BRANCHES].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSelectedBranch(b)}
                      className={`rounded-lg border px-3 py-2 font-mono text-xs font-semibold transition-colors duration-150 ${
                        selectedBranch === b
                          ? 'border-[#163052] bg-[#163052] text-white'
                          : 'border-[#E4E1D8] bg-[#F2F0EA] text-[#475569] hover:border-[#163052] hover:text-[#18181B]'
                      }`}
                    >
                      {b === 'all' ? 'All 7' : b}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Bundle Checklist" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckSquare
                  className="h-4 w-4 text-[#163052]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  Structured Academic Bundle Checklist ({selectedYear} Year)
                </h2>
              </div>
              <Link to="/browse" className="text-xs font-semibold text-[#163052] hover:underline">
                Open Full Marketplace
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {BUNDLE_CHECKLIST.map((item) => {
                const Icon = item.icon;
                const matchingAll = availablePortalListings.filter(
                  (l) => l.category === item.category
                );
                const matchingBranch =
                  selectedBranch === 'all'
                    ? matchingAll
                    : matchingAll.filter((l) => l.sellerBranch === selectedBranch);
                const freeCount = matchingAll.filter((l) => l.mode === 'Donate').length;

                return (
                  <div
                    key={item.category}
                    className="card-surface flex flex-col justify-between gap-3 border-t-[3px] border-t-[#163052] p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C7D3E3] bg-[#EDF2F7] text-[#163052]">
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span className="rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#475569]">
                          {item.priority}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-serif text-base font-semibold text-[#18181B]">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">{item.spec}</p>
                      </div>
                    </div>

                    <div className="card-stone flex items-center justify-between gap-2 p-2.5 font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-[#18181B]">
                        {selectedBranch === 'all'
                          ? `${matchingAll.length} AVAILABLE`
                          : `${matchingBranch.length} IN ${selectedBranch} (${matchingAll.length} TOTAL)`}
                      </span>
                      {freeCount > 0 && (
                        <span className="font-bold text-[#15803D]">{freeCount} FREE</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Matched Portal Listings" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                Matched Live Listings ({user?.gender} Portal ·{' '}
                {branchFilteredListings.length > 0
                  ? `${branchFilteredListings.length} in ${selectedBranch === 'all' ? 'All Branches' : selectedBranch}`
                  : `Showing ${displayedMatchedListings.length} portal-wide matches`}
                )
              </h2>
            </div>

            {displayedMatchedListings.length === 0 ? (
              <div className="card-stone p-4 text-xs text-[#475569]">
                No open listings currently available in the {user?.gender} portal.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {displayedMatchedListings.map((item) => (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-[#163052] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-semibold uppercase text-[#163052]">
                        {getCategoryLabel(item.category)} · {item.sellerBranch}
                      </div>
                      <div className="mt-0.5 truncate font-serif text-sm font-semibold text-[#18181B]">
                        {item.itemName}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#475569]">
                        {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                        {item.sellerYear} Yr Senior
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge status={item.status} />
                      <ArrowRight
                        className="h-3.5 w-3.5 text-[#163052]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card-surface overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#163052] px-4 py-3 text-xs text-white">
              <span className="font-semibold">
                Academic Rules &amp; Gear Lookup ({user?.gender} Portal · All 7 Branches)
              </span>
              <span className="font-mono text-[11px] text-[#CBD5E1]">RULE-BASED ADVISOR</span>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-[#E4E1D8] bg-[#F2F0EA] px-4 py-3">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuery(chip)}
                  className="rounded-lg border border-[#DCD9D0] bg-white px-3 py-1 text-xs font-semibold text-[#18181B] hover:border-[#163052] hover:text-[#163052] disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="max-h-[380px] space-y-4 overflow-y-auto bg-[#F7F6F2] p-4">
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`whitespace-pre-line rounded-lg px-4 py-3 text-sm ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-[#163052] text-white'
                        : 'border border-[#DCD9D0] bg-white text-[#18181B] shadow-card'
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      <FileText className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>{msg.role === 'user' ? 'Student Query' : 'Campus Gear Advisor'}</span>
                    </div>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>

                  {msg.listings && msg.listings.length > 0 && msg.role === 'assistant' && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {msg.listings.map((item) => (
                        <Link
                          key={item.id}
                          to={`/item/${item.id}`}
                          className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-[#163052] p-3"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] font-semibold uppercase text-[#163052]">
                              {getCategoryLabel(item.category)}
                            </div>
                            <div className="mt-0.5 truncate font-serif text-sm font-semibold text-[#18181B]">
                              {item.itemName}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#475569]">
                              {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                              {item.sellerYear} Yr {item.sellerBranch}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge status={item.status} />
                            <ArrowRight
                              className="h-3.5 w-3.5 text-[#163052]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="font-mono text-xs font-medium text-[#163052]">
                  Matching campus listings...
                </div>
              )}
            </div>

            {error && <p className="px-4 pb-2 text-xs text-[#B91C1C]">{error}</p>}

            <form
              onSubmit={handleSubmit}
              className="flex gap-2 border-t border-[#DCD9D0] bg-white p-3.5"
            >
              <input
                type="text"
                aria-label="Ask Campus Gear Advisor"
                placeholder="Ask about drafters, lab aprons under Rs. 200, or Donation Box..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 rounded-lg border border-[#DCD9D0] bg-white px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052]"
              />
              <Button type="submit" variant="primary" disabled={sending || !input.trim()}>
                <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Lookup</span>
              </Button>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
