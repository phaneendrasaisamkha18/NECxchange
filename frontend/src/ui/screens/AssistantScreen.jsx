import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ArrowRight, Sparkles } from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';
import { formatCurrency, getCategoryLabel } from '../../lib/format';
import { AppShell } from '../components/AppShell';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ErrorState, LoadingState } from '../components/EmptyState';

export function AssistantScreen() {
  const { user } = useApp();
  const [messages, setMessages] = useState([]);
  const [chips, setChips] = useState([]);
  const [input, setInput] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const initAssistant = async () => {
    if (!user) return;
    setLoadingInit(true);
    setError('');
    const res = await services.askAssistant(user.id, { query: '' });
    setLoadingInit(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setChips(res.data.suggestedChips || []);
    setMessages([
      {
        id: 'msg_welcome',
        role: 'assistant',
        text: res.data.reply,
        listings: res.data.matchedListings || [],
      },
    ]);
  };

  useEffect(() => {
    initAssistant();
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

  return (
    <AppShell
      title="AI Campus Assistant"
      subtitle={`Checks 1st-year academic gear against live ${user?.gender} portal listings across all 7 branches.`}
      actions={
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FEF3C7] border border-[#FCD34D] text-xs font-bold text-[#92400E]">
          <Sparkles className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
          Prototype Rule-Based AI
        </span>
      }
    >
      {loadingInit ? (
        <LoadingState message="Starting AI Campus Assistant..." />
      ) : error && messages.length === 0 ? (
        <ErrorState message={error} onRetry={initAssistant} />
      ) : (
        <div className="space-y-4">
          <div className="card-surface border-t-4 border-t-[#D97706] p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              Quick Prompts for 1st-Year Gear
            </div>
            <div className="flex flex-wrap gap-2">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuery(chip)}
                  className="px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F0FDFA] hover:border-[#0F766E] disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="card-surface overflow-hidden">
            <div className="px-4 py-3 bg-[#0D4A52] text-white flex items-center justify-between text-xs">
              <span className="font-semibold">
                Live Inventory Scope: {user?.gender} Portal · All 7 Branches
              </span>
              <span className="text-[#99D5DC]">API-Ready Service Stub</span>
            </div>

            <div className="p-4 space-y-4 max-h-[460px] overflow-y-auto bg-[#F8FAFC]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-lg px-4 py-3 text-sm whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-[#DCE4EE] text-[#0F172A] shadow-card'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide opacity-80 mb-1">
                      <MessageSquare className="w-3 h-3" aria-hidden="true" />
                      <span>{msg.role === 'user' ? 'You' : 'NEC Campus Assistant'}</span>
                    </div>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>

                  {msg.listings && msg.listings.length > 0 && (
                    <div className="mt-2.5 w-full sm:max-w-[85%] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {msg.listings.map((item) => (
                        <Link
                          key={item.id}
                          to={`/item/${item.id}`}
                          className="card-interactive border-l-4 border-l-[#0F766E] p-3 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[#0F766E] uppercase">
                              {getCategoryLabel(item.category)}
                            </div>
                            <div className="text-xs font-bold text-[#0F172A] truncate mt-0.5">
                              {item.itemName}
                            </div>
                            <div className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                              {item.mode === 'Donate'
                                ? 'Free (Donation)'
                                : formatCurrency(item.price)}{' '}
                              · {item.sellerYear} Yr {item.sellerBranch}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge status={item.status} />
                            <ArrowRight className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {sending && (
                <div className="text-xs font-medium text-[#0F766E]">
                  Checking live campus listings...
                </div>
              )}
            </div>

            {error && <p className="px-4 pb-2 text-xs text-[#DC2626]">{error}</p>}

            <form
              onSubmit={handleSubmit}
              className="p-3.5 bg-white border-t border-[#DCE4EE] flex gap-2"
            >
              <input
                type="text"
                aria-label="Ask AI Campus Assistant"
                placeholder="Ask about drafters, lab aprons under Rs. 200, or Donation Box..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              />
              <Button type="submit" variant="primary" disabled={sending || !input.trim()}>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Ask</span>
              </Button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
