import React, { useEffect, useState } from 'react';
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

  const initAdvisor = async () => {
    if (!user) return;
    setLoadingInit(true);
    setError('');
    const [advisorRes, listingsRes] = await Promise.all([
      services.askAssistant(user.id, { query: '' }),
      services.getListings(user.id, { status: 'active' }),
    ]);
    setLoadingInit(false);
    if (!advisorRes.ok) {
      setError(advisorRes.error);
      return;
    }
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
  };

  useEffect(() => {
    initAdvisor();
  }, [user?.id]);

  const sendQuery = async (queryText) => {
    const clean = String(queryText || '').trim();
    if (!clean || !user) return;

    const userMsg = {
      id: `u_${Date.now()}`,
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
        id: `a_${Date.now()}`,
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
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#F2F0EA] border border-[#E4E1D8] font-mono text-[11px] font-semibold text-[#163052]">
          <BookOpenCheck className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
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
          <section className="card-surface border-t-[3px] border-t-[#163052] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#18181B]">
                  Branch &amp; Academic Year Selector
                </h2>
                <p className="text-xs text-[#475569]">
                  Select your target year and NEC branch to inspect required bundles and portal inventory.
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded bg-[#EDF2F7] border border-[#C7D3E3] text-[#163052] tabular-nums">
                {selectedYear} YEAR · {selectedBranch === 'all' ? 'ALL 7 BRANCHES' : selectedBranch}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Academic Year
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {ACADEMIC_YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors duration-150 ${
                        selectedYear === yr
                          ? 'bg-[#163052] border-[#163052] text-white'
                          : 'bg-[#F2F0EA] border-[#E4E1D8] text-[#475569] hover:border-[#163052] hover:text-[#18181B]'
                      }`}
                    >
                      {yr} Yr
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-7 space-y-1.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  NEC Engineering Branch (All 7)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['all', ...BRANCHES].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSelectedBranch(b)}
                      className={`px-3 py-2 rounded-lg font-mono text-xs font-semibold border transition-colors duration-150 ${
                        selectedBranch === b
                          ? 'bg-[#163052] border-[#163052] text-white'
                          : 'bg-[#F2F0EA] border-[#E4E1D8] text-[#475569] hover:border-[#163052] hover:text-[#18181B]'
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
                <CheckSquare className="w-4 h-4 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  Structured Academic Bundle Checklist ({selectedYear} Year)
                </h2>
              </div>
              <Link to="/browse" className="text-xs font-semibold text-[#163052] hover:underline">
                Open Full Marketplace
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                    className="card-surface border-t-[3px] border-t-[#163052] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#EDF2F7] border border-[#C7D3E3] text-[#163052] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <span className="font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#F2F0EA] border border-[#E4E1D8] text-[#475569]">
                          {item.priority}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-serif text-base font-semibold text-[#18181B]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">{item.spec}</p>
                      </div>
                    </div>

                    <div className="card-stone p-2.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-[#18181B]">
                        {selectedBranch === 'all'
                          ? `${matchingAll.length} AVAILABLE`
                          : `${matchingBranch.length} IN ${selectedBranch} (${matchingAll.length} TOTAL)`}
                      </span>
                      {freeCount > 0 && (
                        <span className="text-[#15803D] font-bold">{freeCount} FREE</span>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {displayedMatchedListings.map((item) => (
                  <Link
                    key={item.id}
                    to={`/item/${item.id}`}
                    className="card-interactive border-l-[3px] border-l-[#163052] p-3.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-semibold text-[#163052] uppercase">
                        {getCategoryLabel(item.category)} · {item.sellerBranch}
                      </div>
                      <div className="font-serif text-sm font-semibold text-[#18181B] truncate mt-0.5">
                        {item.itemName}
                      </div>
                      <div className="font-mono text-[11px] text-[#475569] mt-0.5 tabular-nums">
                        {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                        {item.sellerYear} Yr Senior
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge status={item.status} />
                      <ArrowRight className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card-surface overflow-hidden">
            <div className="px-4 py-3 bg-[#163052] text-white flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold">
                Academic Rules &amp; Gear Lookup ({user?.gender} Portal · All 7 Branches)
              </span>
              <span className="font-mono text-[11px] text-[#CBD5E1]">RULE-BASED ADVISOR</span>
            </div>

            <div className="px-4 py-3 bg-[#F2F0EA] border-b border-[#E4E1D8] flex flex-wrap gap-1.5">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuery(chip)}
                  className="px-3 py-1 rounded-lg border border-[#DCD9D0] bg-white text-xs font-semibold text-[#18181B] hover:border-[#163052] hover:text-[#163052] disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="p-4 space-y-4 max-h-[380px] overflow-y-auto bg-[#F7F6F2]">
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`rounded-lg px-4 py-3 text-sm whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#163052] text-white ml-auto max-w-[85%]'
                        : 'bg-white border border-[#DCD9D0] text-[#18181B] shadow-card'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider opacity-75 mb-1">
                      <FileText className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {msg.role === 'user' ? 'Student Query' : 'Campus Gear Advisor'}
                      </span>
                    </div>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>

                  {msg.listings && msg.listings.length > 0 && msg.role === 'assistant' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {msg.listings.map((item) => (
                        <Link
                          key={item.id}
                          to={`/item/${item.id}`}
                          className="card-interactive border-l-[3px] border-l-[#163052] p-3 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] font-semibold text-[#163052] uppercase">
                              {getCategoryLabel(item.category)}
                            </div>
                            <div className="font-serif text-sm font-semibold text-[#18181B] truncate mt-0.5">
                              {item.itemName}
                            </div>
                            <div className="font-mono text-[11px] text-[#475569] mt-0.5 tabular-nums">
                              {item.mode === 'Donate'
                                ? '₹0 FREE'
                                : formatCurrency(item.price)}{' '}
                              · {item.sellerYear} Yr {item.sellerBranch}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge status={item.status} />
                            <ArrowRight className="w-3.5 h-3.5 text-[#163052]" strokeWidth={1.75} aria-hidden="true" />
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
              className="p-3.5 bg-white border-t border-[#DCD9D0] flex gap-2"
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
                <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Lookup</span>
              </Button>
            </form>
          </section>
        </div>
      )}
    </AppShell>
  );
}
