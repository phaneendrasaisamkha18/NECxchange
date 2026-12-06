import React from 'react';

/**
 * Technical drafting line art of an Engineering Drafting Compass with sweep arc.
 */
export function EngineeringCompass({ className = '' }) {
  return (
    <svg
      viewBox="0 0 280 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Construction circle & orthogonal crosshairs */}
      <circle
        cx="140"
        cy="176"
        r="78"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="140"
        y1="14"
        x2="140"
        y2="264"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1="28"
        y1="176"
        x2="252"
        y2="176"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="8 3 2 3"
        vectorEffect="non-scaling-stroke"
      />

      {/* Top handle & hinge head (double stroke) */}
      <rect
        x="134"
        y="26"
        width="12"
        height="22"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="140"
        cy="60"
        r="12"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="140.5"
        cy="60.5"
        r="12"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Left needle leg & right lead leg (0.5px pencil repeat) */}
      <polyline
        points="132,70 84,234 78,246"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="132.5,70.5 84.5,234.5 78.5,246.5"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="148,70 196,234 202,246"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="148.5,70.5 196.5,234.5 202.5,246.5"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Crossbar adjustment screw */}
      <line
        x1="98"
        y1="146"
        x2="182"
        y2="146"
        stroke="currentColor"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="133"
        y="141"
        width="14"
        height="10"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />

      {/* Dimension callout ticks */}
      <line
        x1="78"
        y1="258"
        x2="202"
        y2="258"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="85,254 78,258 85,262"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="195,254 202,258 195,262"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
