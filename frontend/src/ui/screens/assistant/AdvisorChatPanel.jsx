/**
 * @file Interactive rule-based Campus Advisor Q&A conversation panel.
 * @description Renders quick suggestion chips, chat transcripts, one-line listing matches, and input bar.
 * @module @necxchange/frontend/ui/screens/assistant/AdvisorChatPanel
 */

import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Send } from 'lucide-react';
import { formatCurrency, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';

/**
 * Renders one assistant message bubble and optional matched gear cards inside chat history.
 * @param {object} props - Single chat message record.
 * @returns {JSX.Element} Message item block.
 */
function ChatMessageEntry(props) {
  const { msg } = props;
  const isUser = msg.role === 'user';

  return (
    <div className="space-y-2">
      <div
        className={`whitespace-pre-line rounded-lg px-4 py-3 text-sm ${
          isUser
            ? 'ml-auto max-w-[85%] bg-navy text-white'
            : 'border border-hairline bg-white text-ink shadow-card'
        }`}
      >
        <div
          className={`mb-1 flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider ${
            isUser ? 'text-vellum' : 'text-slate'
          }`}
        >
          <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isUser ? 'Student Query' : 'Campus Gear Advisor'}</span>
        </div>
        <p className="leading-relaxed">{msg.text}</p>
      </div>

      {msg.listings && msg.listings.length > 0 && !isUser && (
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
                {item.advisorReason && (
                  <p className="mt-0.5 truncate text-xs text-teal">{item.advisorReason}</p>
                )}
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
  );
}

/**
 * Renders interactive Campus Gear Advisor Q&A panel with quick prompt chips.
 * @param {object} props - Gender string, chips, chat history, input state, loading/error, callbacks.
 * @returns {JSX.Element} Interactive chat panel section.
 */
export function AdvisorChatPanel(props) {
  const { gender, chips, messages, input, sending, error, onInputChange, onSendChip, onSubmit } =
    props;

  return (
    <section className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-navy px-4 py-3 text-xs text-white">
        <span className="font-semibold">
          Academic Rules &amp; Gear Lookup ({gender} Portal · All 7 Branches)
        </span>
        <span className="font-mono text-xs text-vellum">RULE-BASED ADVISOR</span>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-hairline bg-paper px-4 py-3">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={sending}
            onClick={() => onSendChip(chip)}
            className="min-h-[44px] rounded-lg border border-rule-strong bg-white px-3 py-1 text-xs font-semibold text-ink hover:border-teal hover:text-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-50 sm:min-h-[34px]"
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="max-h-[380px] space-y-4 overflow-y-auto bg-vellum p-4">
        {messages.map((msg) => (
          <ChatMessageEntry key={msg.id} msg={msg} />
        ))}
        {sending && (
          <div className="font-mono text-xs font-medium text-navy">Matching campus listings...</div>
        )}
      </div>

      {error && <p className="px-4 pb-2 text-xs text-crimson">{error}</p>}

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-hairline bg-white p-3.5">
        <input
          type="text"
          aria-label="Ask Campus Gear Advisor"
          placeholder="Ask about drafters, lab aprons under Rs. 200, or Donation Box..."
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          className="min-h-[44px] flex-1 rounded-lg border border-slate-muted bg-white px-3.5 py-2 text-sm text-ink placeholder:text-slate-muted focus:border-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
        />
        <Button type="submit" variant="primary" disabled={sending || !input.trim()}>
          <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Lookup</span>
        </Button>
      </form>
    </section>
  );
}
