/**
 * @file Sticky live preview aside showing listing appearance, auto-tagged category, and seller lock status.
 * @description Kept concise under 60 lines per component with zero duplicated calculation logic.
 * @module @necxchange/frontend/ui/screens/sell/SellPreviewAside
 */

import { BadgeCheck, Lock, MapPin } from 'lucide-react';
import { formatCurrency, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';

/**
 * Renders the price and savings summary line inside the preview card.
 * @param {object} props - Listing mode, formatted prices, and savings delta.
 * @returns {JSX.Element} Price row element.
 */
function PreviewPriceRow(props) {
  const { isDonate, numericPrice, numericOriginal, hasPrice, previewSavings } = props;
  return (
    <div className="flex items-center justify-between gap-2 tabular-nums">
      {isDonate ? (
        <span className="rounded border border-emerald bg-emerald-tint px-2 py-0.5 font-mono text-xs font-medium text-emerald">
          ₹0 FREE
        </span>
      ) : (
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-lg font-medium text-ink">
            {hasPrice ? formatCurrency(numericPrice) : 'Rs. --'}
          </span>
          {numericOriginal > 0 && (
            <span className="font-mono text-sm text-slate-muted line-through">
              {formatCurrency(numericOriginal)}
            </span>
          )}
        </div>
      )}
      {previewSavings > 0 && (
        <span className="rounded border border-emerald bg-emerald-tint px-1.5 py-0.5 font-mono text-xs font-medium text-emerald">
          SAVE {formatCurrency(previewSavings)}
        </span>
      )}
    </div>
  );
}

/**
 * Renders Senior Verification Summary rows for Hall Ticket and Portal Isolation.
 * @param {object} props - Form state, user identity, and lock status.
 * @returns {JSX.Element} Verification status summary card.
 */
function SeniorVerificationCard(props) {
  const { form, user, isHallTicketLocked } = props;
  return (
    <div className="card-surface space-y-3 border-t-[3px] border-t-navy p-4">
      <div className="flex items-center gap-2 text-sm font-bold text-ink">
        <BadgeCheck className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <span>Senior Verification Summary</span>
      </div>

      <div className="card-stone space-y-2 p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate">Portal Scope</span>
          <span className="font-mono font-medium text-ink">{user?.gender} Portal Only</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate">Reg&apos;d ID</span>
          <span className="font-mono font-medium tabular-nums text-ink">
            {form.sellerRegId || user?.regId}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate">Hall Ticket No.</span>
          <span className="font-mono font-medium tabular-nums text-emerald">
            {form.hallTicketNo || 'Required below'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate">Time Window</span>
          <span className="font-mono text-xs font-medium text-ink">
            {form.meetUpTime || 'TBD'}
          </span>
        </div>
      </div>

      {isHallTicketLocked ? (
        <div className="inline-flex w-full items-center gap-1.5 rounded border border-emerald bg-emerald-tint px-2.5 py-1.5 font-mono text-xs font-medium text-emerald">
          <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>HALL TICKET VERIFIED &amp; LOCKED</span>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-slate-muted">
          Your Hall Ticket locks permanently to your account after your first listing.
        </p>
      )}
    </div>
  );
}

/**
 * Renders sticky live card preview alongside Senior Verification checklist on SellScreen.
 * @param {object} props - Form state, inferred category tag, user profile, and Hall Ticket lock flag.
 * @returns {JSX.Element} Aside column container.
 */
export function SellPreviewAside(props) {
  const { form, inferredCategory, user, isHallTicketLocked } = props;
  const isDonate = form.mode === 'Donate';
  const numericPrice = Number(form.price || 0);
  const numericOriginal = Number(form.originalPrice || 0);
  const previewSavings = isDonate ? 0 : Math.max(0, numericOriginal - numericPrice);

  return (
    <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
      <div className="card-surface overflow-hidden border-t-[3px] border-t-navy">
        <div className="relative aspect-[16/10] border-b border-hairline bg-paper">
          <img
            src={form.photoDataUrl}
            alt={form.itemName.trim() || 'Preview gear'}
            className="h-full w-full object-cover"
          />
          <div className="absolute left-3 top-3">
            <Badge status={form.mode} />
          </div>
        </div>

        <div className="space-y-3 p-4">
          <div className="space-y-1">
            <div className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
              {getCategoryLabel(inferredCategory)} · {user?.year} YR SENIOR
            </div>
            <h3 className="font-serif text-lg font-semibold leading-snug text-ink">
              {form.itemName.trim() || 'Untitled Academic Gear'}
            </h3>
          </div>

          <div className="card-stone grid grid-cols-2 gap-2 p-2.5 text-sm">
            <div>
              <div className="font-mono text-xs uppercase text-slate">Branch &amp; Usage</div>
              <div className="mt-0.5 font-semibold text-ink">
                {user?.branch} · {form.usage}
              </div>
            </div>
            <div>
              <div className="font-mono text-xs uppercase text-slate">Meet-up Spot</div>
              <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-ink">
                <MapPin className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
                <span>{form.meetUpSpot}</span>
              </div>
            </div>
          </div>

          <PreviewPriceRow
            isDonate={isDonate}
            hasPrice={Boolean(form.price)}
            numericPrice={numericPrice}
            numericOriginal={numericOriginal}
            previewSavings={previewSavings}
          />
        </div>
      </div>

      <SeniorVerificationCard form={form} user={user} isHallTicketLocked={isHallTicketLocked} />
    </aside>
  );
}
