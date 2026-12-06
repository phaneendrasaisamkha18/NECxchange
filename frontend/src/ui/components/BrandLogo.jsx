import React from 'react';
import { Recycle } from 'lucide-react';

/**
 * Line-art handshake emblem replacing the 'x' between NEC and change.
 */
export function ExchangeXMark({ height = 46 }) {
  const width = Math.round(height * 1.18);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 28 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="inline-block shrink-0 overflow-visible text-navy"
    >
      <path
        d="M1.5 9.5H6.5L13 15.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 14.5L7.5 18.5C8.4 19.2 9.7 19.1 10.4 18.2C11.1 17.3 10.9 16 10 15.3L8.8 14.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 18.3L12.1 19.8C13 20.5 14.2 20.4 14.9 19.5C15.6 18.6 15.4 17.4 14.5 16.7L12.6 15.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.7 16.8L16.5 18.2C17.3 18.9 18.5 18.7 19.2 17.9C19.8 17.1 19.7 15.9 18.9 15.2L15.1 11.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 8.2L22 8.2C20.9 8.2 20 8.5 19.1 9.1L15.4 11.4C14.3 12.1 12.9 11.8 12.2 10.7C11.5 9.7 11.8 8.3 12.9 7.6L16.4 5.4C18.3 4.2 20.7 4.2 22.6 5.2L26 6.8"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.8 15.2L21.1 16.8C21.9 17.4 23.1 17.2 23.7 16.4C24.3 15.6 24.1 14.4 23.3 13.8L19.2 10.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M23.5 13.8L26 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function BrandEmblem({ size = 36 }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-lg bg-navy text-white"
      aria-hidden="true"
    >
      <Recycle className="h-4 w-4" strokeWidth={1.75} />
    </div>
  );
}

export function BrandLogo({ variant = 'nav', slogan, subtitle }) {
  if (variant === 'hero') {
    return (
      <div className="flex select-none flex-col items-center text-center">
        <div className="inline-flex items-center justify-center leading-none">
          <span className="font-serif text-4xl font-bold tracking-tight text-navy sm:text-5xl">
            NEC
          </span>
          <span className="-mx-0.5 inline-flex translate-y-[4px] items-center">
            <ExchangeXMark height={50} />
          </span>
          <span className="font-serif text-4xl font-bold tracking-tight text-navy sm:text-5xl">
            change
          </span>
        </div>
        {slogan && (
          <p className="mt-1.5 font-serif text-base font-medium italic text-teal sm:text-lg">
            {slogan}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandEmblem size={34} />
      <div className="min-w-0">
        <div className="truncate font-serif text-base font-bold tracking-tight text-ink sm:text-lg">
          NECxchange
        </div>
        {subtitle && <div className="truncate text-xs text-slate">{subtitle}</div>}
      </div>
    </div>
  );
}
