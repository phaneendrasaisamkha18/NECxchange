/**
 * @file Minimal margin drafting watermarks with strictly <= 0.055 ink opacity.
 * @description Renders clean geometric ruler ticks hidden automatically under high contrast and print.
 * @module @necxchange/frontend/ui/components/DraftingBackdrop
 */

import React from 'react';

const OPACITY_LEVEL = 0.045;

/**
 * Subtle non-interactive background architectural drafting accent anchored in page margins.
 *
 * @returns {import('react').ReactElement} Non-interactive backdrop layer.
 */
export function DraftingBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="drafting-backdrop pointer-events-none fixed inset-0 z-0 select-none overflow-hidden"
      style={{ opacity: OPACITY_LEVEL }}
    >
      <svg
        className="h-full w-full text-navy"
        viewBox="0 0 1200 800"
        fill="none"
        preserveAspectRatio="none"
      >
        <circle
          cx="80"
          cy="110"
          r="64"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line x1="16" y1="110" x2="144" y2="110" stroke="currentColor" strokeWidth="0.75" />
        <line x1="80" y1="46" x2="80" y2="174" stroke="currentColor" strokeWidth="0.75" />
        <path
          d="M1070 620 L1160 620 L1160 710 Z"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
      </svg>
    </div>
  );
}
