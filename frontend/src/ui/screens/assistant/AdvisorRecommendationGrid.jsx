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
 * @param {object} props - Section title and matched listing array.
 * @returns {JSX.Element} Grid of compact recommendation links.
 */
export function AdvisorRecommendationGrid(props) {
  const { gender, listings } = props;

  return (
    <section aria-label="Matched Portal Listings" className="space-y-3">
      <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
        Recommended Live Listings ({gender} Portal · ₹0 Donations First, Lowest Price Next)
      </h2>

      {listings.length === 0 ? (
        <div className="card-stone p-4 text-sm text-slate">
          No open listings currently available in the {gender} portal.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <Link
              key={item.id}
              to={`/item/${item.id}`}
              className="card-interactive flex items-center justify-between gap-2.5 border-l-[3px] border-l-navy p-3.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono text-xs font-medium uppercase text-navy">
                  {getCategoryLabel(item.category)} · {item.sellerBranch}
                </div>
                <div className="truncate font-serif text-base font-semibold text-ink">
                  {item.itemName}
                </div>
                <div className="font-mono text-xs tabular-nums text-slate">
                  {item.mode === 'Donate' ? '₹0 FREE' : formatCurrency(item.price)} ·{' '}
                  {item.sellerYear} Yr Senior
                </div>
                {item.advisorReason && (
                  <p className="truncate text-xs font-medium text-teal">{item.advisorReason}</p>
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
    </section>
  );
}
