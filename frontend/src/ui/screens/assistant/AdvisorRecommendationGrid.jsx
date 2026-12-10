/**
 * @file Ranked live listing recommendation cards for Campus Gear Advisor.
 * @description Renders Rs. 0 donations first and sorted resale picks with advisor reasons.
 * @module @necxchange/frontend/ui/screens/assistant/AdvisorRecommendationGrid
 */

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { formatCurrency, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';

/**
 * Renders ranked recommendation cards (Rs. 0 first then lowest resale) with one-line reasons.
 *
 * @param {object} props - Section title and matched listing array.
 * @returns {JSX.Element} Grid of compact recommendation links.
 */
export function AdvisorRecommendationGrid(props) {
  const { gender, listings } = props;

  return (
    <section aria-label="Matched Portal Listings" className="space-y-3">
      <h2 className="font-display text-base font-semibold text-ink">
        Recommended Live Listings ({gender} Portal · ₹0 Donations First)
      </h2>

      {listings.length === 0 ? (
        <div className="card-stone p-4 text-sm text-ink-soft">
          No open listings currently available in the {gender} portal.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <Link
              key={item.id}
              to={`/item/${item.id}`}
              className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-ink p-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-semibold text-accent-text">
                  {getCategoryLabel(item.category)} · {item.sellerBranch}
                </div>
                <div className="truncate font-display text-base font-semibold text-ink">
                  {item.itemName}
                </div>
                <div className="text-xs tabular-nums text-ink-soft">
                  {item.mode === 'Donate' ? '₹0 Free' : formatCurrency(item.price)} ·{' '}
                  {item.sellerYear} Yr Senior
                </div>
                {item.advisorReason && (
                  <p className="truncate text-xs font-medium text-accent-text">
                    {item.advisorReason}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Badge status={item.status} />
                <ArrowRight
                  className="h-3.5 w-3.5 text-accent-text"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
