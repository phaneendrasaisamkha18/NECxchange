import React from 'react';
import { EngineeringCompass } from './EngineeringCompass';
import { LabApron } from './LabApron';
import { MiniDrafter } from './MiniDrafter';
import { ScientificCalculator } from './ScientificCalculator';

/** Single constant opacity for drafting background motifs (never exceeds 0.055). */
export const SKETCH_OPACITY = 0.05;
export const SKETCH_OPACITY_ADMIN = 0.03;

/**
 * Places unobtrusive pencil-sketch technical drafting motifs in page margins/corners.
 * Always below content (z-0), non-interactive, aria-hidden, and hidden in print/high-contrast.
 */
export function DraftingBackdrop({ variant = 'default' }) {
  return (
    <div
      aria-hidden="true"
      className="drafting-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden text-slate"
    >
      {variant === 'welcome' && (
        <>
          <div
            style={{ opacity: SKETCH_OPACITY }}
            className="hidden md:absolute md:-left-8 md:top-20 md:block md:w-64"
          >
            <EngineeringCompass className="h-auto w-full" />
          </div>
          <div
            style={{ opacity: SKETCH_OPACITY }}
            className="absolute -bottom-6 -right-8 w-56 sm:w-80 lg:w-[420px]"
          >
            <MiniDrafter className="h-auto w-full" />
          </div>
        </>
      )}

      {variant === 'login' && (
        <div
          style={{ opacity: SKETCH_OPACITY }}
          className="absolute right-0 top-24 w-48 sm:right-4 sm:w-64 lg:w-80"
        >
          <LabApron className="h-auto w-full" />
        </div>
      )}

      {variant === 'hub' && (
        <div
          style={{ opacity: SKETCH_OPACITY }}
          className="absolute -bottom-6 -right-4 w-48 sm:right-2 sm:w-64 lg:w-72"
        >
          <ScientificCalculator className="h-auto w-full" />
        </div>
      )}

      {variant === 'admin' && (
        <div
          style={{ opacity: SKETCH_OPACITY_ADMIN }}
          className="lg:w-68 absolute bottom-4 right-4 w-44 sm:w-60"
        >
          <EngineeringCompass className="h-auto w-full" />
        </div>
      )}

      {variant === 'default' && (
        <div
          style={{ opacity: SKETCH_OPACITY_ADMIN }}
          className="hidden md:absolute md:bottom-4 md:right-4 md:block md:w-60"
        >
          <EngineeringCompass className="h-auto w-full" />
        </div>
      )}
    </div>
  );
}
