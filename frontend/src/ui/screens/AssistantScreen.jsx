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
        <span className="inline-flex items-center gap-1.5 rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-xs font-medium text-navy">
          <BookOpenCheck className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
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
          <section className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Branch &amp; Academic Year Selector
                </h2>
                <p className="text-sm text-slate">
                  Select your target year and NEC branch to inspect required bundles and portal
                  inventory.
                </p>
              </div>
              <span className="rounded border border-rule-strong bg-paper px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-navy">
                {selectedYear} YEAR · {selectedBranch === 'all' ? 'ALL 7 BRANCHES' : selectedBranch}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-1.5 md:col-span-5">
                <span className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
                  Academic Year
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {ACADEMIC_YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                        selectedYear === yr
                          ? 'border-navy bg-navy text-white'
                          : 'border-hairline bg-paper text-slate hover:border-teal hover:text-ink'
                      }`}
                    >
                      {yr} Yr
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 md:col-span-7">
                <span className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
                  NEC Engineering Branch (All 7)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['all', ...BRANCHES].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSelectedBranch(b)}
                      className={`rounded-lg border px-3 py-2 font-mono text-xs font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                        selectedBranch === b
                          ? 'border-navy bg-navy text-white'
                          : 'border-hairline bg-paper text-slate hover:border-teal hover:text-ink'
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
                <CheckSquare className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
                  Structured Academic Bundle Checklist ({selectedYear} Year)
                </h2>
              </div>
              <Link
                to="/browse"
                className="text-sm font-semibold text-teal hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
              >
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
                    className="card-surface flex flex-col justify-between gap-3 border-t-[3px] border-t-navy p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-paper text-teal">
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium uppercase text-slate">
                          {item.priority}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-serif text-base font-semibold text-ink">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-sm leading-relaxed text-slate">{item.spec}</p>
                      </div>
                    </div>

                    <div className="card-stone flex items-center justify-between gap-2 p-2.5 font-mono text-xs tabular-nums">
                      <span className="font-medium text-ink">
                        {selectedBranch === 'all'
                          ? `${matchingAll.length} AVAILABLE`
                          : `${matchingBranch.length} IN ${selectedBranch} (${matchingAll.length} TOTAL)`}
                      </span>
                      {freeCount > 0 && (
                        <span className="font-semibold text-emerald">{freeCount} FREE</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Matched Portal Listings" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
                Matched Live Listings ({user?.gender} Portal ·{' '}
                {branchFilteredListings.length > 0
                  ? `${branchFilteredListings.length} in ${selectedBranch === 'all' ? 'All Branches' : selectedBranch}`
                  : `Showing ${displayedMatchedListings.length} portal-wide matches`}
                )
              </h2>
            </div>

            {displayedMatchedListings.length === 0 ? (
              <div className="card-stone p-4 text-sm text-slate">
                No open listings currently available in the {user?.gender} portal.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {displayedMatchedListings.map((item) => (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-navy p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-medium uppercase text-navy">
                        {getCategoryLabel(item.category)} · {item.sellerBranch}
                      </div>
                      <div className="mt-0.5 truncate font-serif text-base font-semibold text-ink">
                        {item.itemName}
                      </div>
                      <div className="mt-0.5 font-mono text-xs tabular-nums text-slate">
                        {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                        {item.sellerYear} Yr Senior
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge status={item.status} />
                      <ArrowRight
                        className="h-3.5 w-3.5 text-teal"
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
            <div className="flex flex-wrap items-center justify-between gap-2 bg-navy px-4 py-3 text-xs text-white">
              <span className="font-semibold">
                Academic Rules &amp; Gear Lookup ({user?.gender} Portal · All 7 Branches)
              </span>
              <span className="font-mono text-xs text-vellum">RULE-BASED ADVISOR</span>
            </div>

            <div className="flex flex-wrap gap-1.5 border-b border-hairline bg-paper px-4 py-3">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuery(chip)}
                  className="rounded-lg border border-rule-strong bg-white px-3 py-1 text-xs font-semibold text-ink hover:border-teal hover:text-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="max-h-[380px] space-y-4 overflow-y-auto bg-vellum p-4">
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`whitespace-pre-line rounded-lg px-4 py-3 text-sm ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-navy text-white'
                        : 'border border-hairline bg-white text-ink shadow-card'
                    }`}
                  >
                    <div
                      className={`mb-1 flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider ${
                        msg.role === 'user' ? 'text-vellum' : 'text-slate'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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
                          className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-navy p-3"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-medium uppercase text-navy">
                              {getCategoryLabel(item.category)}
                            </div>
                            <div className="mt-0.5 truncate font-serif text-base font-semibold text-ink">
                              {item.itemName}
                            </div>
                            <div className="mt-0.5 font-mono text-xs tabular-nums text-slate">
                              {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                              {item.sellerYear} Yr {item.sellerBranch}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge status={item.status} />
                            <ArrowRight
                              className="h-3.5 w-3.5 text-teal"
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
                <div className="font-mono text-xs font-medium text-navy">
                  Matching campus listings...
                </div>
              )}
            </div>

            {error && <p className="px-4 pb-2 text-xs text-crimson">{error}</p>}

            <form
              onSubmit={handleSubmit}
              className="flex gap-2 border-t border-hairline bg-white p-3.5"
            >
              <input
                type="text"
                aria-label="Ask Campus Gear Advisor"
                placeholder="Ask about drafters, lab aprons under Rs. 200, or Donation Box..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 rounded-lg border border-slate-muted bg-white px-3.5 py-2 text-sm text-ink placeholder:text-slate-muted focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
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
