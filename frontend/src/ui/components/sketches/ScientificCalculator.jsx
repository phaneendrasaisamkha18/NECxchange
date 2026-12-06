import React from 'react';

/**
 * Technical drafting line art of an Engineering Scientific Calculator.
 */
export function ScientificCalculator({ className = '' }) {
  return (
    <svg
      viewBox="0 0 280 340"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Construction axis lines */}
      <line
        x1="140"
        y1="14"
        x2="140"
        y2="326"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="36"
        y1="96"
        x2="244"
        y2="96"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />

      {/* Outer casing (double pencil outline) */}
      <rect
        x="62"
        y="34"
        width="156"
        height="268"
        rx="10"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="62.5"
        y="34.5"
        width="156"
        height="268"
        rx="10"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* LCD viewport */}
      <rect
        x="78"
        y="52"
        width="124"
        height="48"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="78.5"
        y="52.5"
        width="124"
        height="48"
        rx="3"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* D-pad replay ring */}
      <circle
        cx="140"
        cy="128"
        r="14"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="140.5"
        cy="128.5"
        r="14"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Keypad drafting grid */}
      {[160, 188, 216, 244, 272].map((y) => (
        <g key={y}>
          {[80, 112, 144, 176].map((x) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="24"
              height="18"
              rx="2"
              stroke="currentColor"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      ))}

      {/* Vertical dimension line along right margin */}
      <line
        x1="238"
        y1="34"
        x2="238"
        y2="302"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="234,41 238,34 242,41"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="234,295 238,302 242,295"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="226"
        y1="34"
        x2="246"
        y2="34"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="226"
        y1="302"
        x2="246"
        y2="302"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
