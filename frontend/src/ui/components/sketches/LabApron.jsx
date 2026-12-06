import React from 'react';

/**
 * Technical drafting line art of a Laboratory Apron / Workshop Coat.
 */
export function LabApron({ className = '' }) {
  const coatOutline =
    'M98 38 L128 38 L142 66 L178 66 L192 38 L222 38 L254 96 L236 254 L84 254 L66 96 Z';

  return (
    <svg
      viewBox="0 0 320 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Symmetry center line & construction lines */}
      <line
        x1="160"
        y1="18"
        x2="160"
        y2="282"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="44"
        y1="96"
        x2="276"
        y2="96"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="44"
        y1="158"
        x2="276"
        y2="158"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />

      {/* Coat silhouette (double pencil stroke) */}
      <path
        d={coatOutline}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={coatOutline}
        transform="translate(0.5 0.5)"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />

      {/* Lapel fold lines */}
      <polyline
        points="128,38 160,96 192,38"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="160"
        y1="96"
        x2="160"
        y2="254"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Patch pockets with 0.5px pencil repeat */}
      <rect
        x="104"
        y="168"
        width="38"
        height="46"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="104.5"
        y="168.5"
        width="38"
        height="46"
        rx="2"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="178"
        y="168"
        width="38"
        height="46"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="178.5"
        y="168.5"
        width="38"
        height="46"
        rx="2"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Button alignment ticks */}
      <circle
        cx="160"
        cy="118"
        r="3.5"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="160"
        cy="146"
        r="3.5"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="160"
        cy="174"
        r="3.5"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Dimension width line */}
      <line
        x1="84"
        y1="274"
        x2="236"
        y2="274"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="91,270 84,274 91,278"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="229,270 236,274 229,278"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="84"
        y1="260"
        x2="84"
        y2="280"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="236"
        y1="260"
        x2="236"
        y2="280"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
