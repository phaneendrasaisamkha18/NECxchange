import React from 'react';
import { Recycle } from 'lucide-react';

/**
 * Line-art handshake emblem replacing the 'x' between NEC and change,
 * matching the clean #2B5353 deep slate-teal handshake wordmark.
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
      className="shrink-0 inline-block overflow-visible"
    >
      {/* Left wrist flowing out from C into lower-right palm & curled fingers */}
      <path
        d="M1.5 9.5H6.5L13 15.5"
        stroke="#2B5353"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 14.5L7.5 18.5C8.4 19.2 9.7 19.1 10.4 18.2C11.1 17.3 10.9 16 10 15.3L8.8 14.4"
        stroke="#2B5353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.2 18.3L12.1 19.8C13 20.5 14.2 20.4 14.9 19.5C15.6 18.6 15.4 17.4 14.5 16.7L12.6 15.2"
        stroke="#2B5353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.7 16.8L16.5 18.2C17.3 18.9 18.5 18.7 19.2 17.9C19.8 17.1 19.7 15.9 18.9 15.2L15.1 11.8"
        stroke="#2B5353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right hand clasping from upper-right with interlocking thumb & fingers */}
      <path
        d="M26 8.2L22 8.2C20.9 8.2 20 8.5 19.1 9.1L15.4 11.4C14.3 12.1 12.9 11.8 12.2 10.7C11.5 9.7 11.8 8.3 12.9 7.6L16.4 5.4C18.3 4.2 20.7 4.2 22.6 5.2L26 6.8"
        stroke="#2B5353"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Interlocking finger lines along the clasp */}
      <path
        d="M18.8 15.2L21.1 16.8C21.9 17.4 23.1 17.2 23.7 16.4C24.3 15.6 24.1 14.4 23.3 13.8L19.2 10.8"
        stroke="#2B5353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 13.8L26 12.5"
        stroke="#2B5353"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BrandEmblem({ size = 36 }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-lg bg-white border border-[#D7E1EC] flex items-center justify-center shrink-0 p-0.5"
      aria-hidden="true"
    >
      <ExchangeXMark height={Math.max(20, size - 8)} />
    </div>
  );
}

export function BrandLogo({ variant = 'nav', slogan, subtitle }) {
  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-center text-center select-none">
        <div className="inline-flex items-center justify-center leading-none">
          <span className="text-4xl sm:text-6xl font-bold tracking-tight text-[#2B5353]">
            NEC
          </span>
          <span className="-mx-0.5 inline-flex items-center translate-y-[5px]">
            <ExchangeXMark height={50} />
          </span>
          <span className="text-4xl sm:text-6xl font-bold tracking-tight text-[#2B5353]">
            change
          </span>
        </div>
        {slogan && (
          <p className="mt-1.5 text-sm sm:text-base font-medium text-[#1E293B] tracking-normal">
            {slogan}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className="w-8 h-8 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <Recycle className="w-4 h-4" strokeWidth={2.2} />
      </div>
      <div className="min-w-0">
        <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#0F172A] truncate">
          NECxchange
        </div>
        {subtitle && <div className="text-[11px] text-[#64748B] truncate mt-0.5">{subtitle}</div>}
      </div>
    </div>
  );
}
