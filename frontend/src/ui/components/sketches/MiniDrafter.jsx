import React from 'react';

/**
 * Technical drafting line art of a Mini Drafter (parallelogram arms, protractor head, and orthogonal scales).
 */
export function MiniDrafter({ className = '' }) {
  return (
    <svg
      viewBox="0 0 360 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Construction axis & centerlines */}
      <line
        x1="20"
        y1="145"
        x2="340"
        y2="145"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="185"
        y1="20"
        x2="185"
        y2="265"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="185"
        cy="145"
        r="76"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />

      {/* Clamp bracket top-left */}
      <rect
        x="36"
        y="34"
        width="38"
        height="22"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="36.5"
        y="34.5"
        width="38"
        height="22"
        rx="2"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Twin linkage arms (double-stroke pencil offset) */}
      <g>
        <line
          x1="56"
          y1="56"
          x2="180"
          y2="138"
          stroke="currentColor"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="68"
          y1="48"
          x2="192"
          y2="130"
          stroke="currentColor"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="56.5"
          y1="56.5"
          x2="180.5"
          y2="138.5"
          stroke="currentColor"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="68.5"
          y1="48.5"
          x2="192.5"
          y2="130.5"
          stroke="currentColor"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* Center pivot & protractor dial */}
      <circle
        cx="185"
        cy="145"
        r="24"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="185.5"
        cy="145.5"
        r="24"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="185"
        cy="145"
        r="7"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />

      {/* Horizontal and vertical drafting scales */}
      <rect
        x="185"
        y="139"
        width="148"
        height="12"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="185.5"
        y="139.5"
        width="148"
        height="12"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="179"
        y="145"
        width="12"
        height="108"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="179.5"
        y="145.5"
        width="12"
        height="108"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Scale millimeter tick marks */}
      <path
        d="M208 139v5 M224 139v4 M240 139v6 M256 139v4 M272 139v6 M288 139v4 M304 139v6 M320 139v4"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M179 168h5 M179 184h4 M179 200h6 M179 216h4 M179 232h6"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Dimension callout line with arrowheads */}
      <line
        x1="185"
        y1="266"
        x2="333"
        y2="266"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="192,262 185,266 192,270"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="326,262 333,266 326,270"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
