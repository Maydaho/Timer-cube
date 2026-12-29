import { useId } from 'react';

interface OctaTimerLogoProps {
  className?: string;
  size?: number;
}

/**
 * Bespoke OctaTimer emblem:
 * An isometric Face-Turning Octahedron apex encircled by a split precision
 * chronometer arc and glowing inner core spark. Adapts live to theme CSS variables.
 */
export function OctaTimerLogo({ className = '', size = 28 }: OctaTimerLogoProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const gradMain = `ot-logo-main-${uid}`;
  const gradLight = `ot-logo-light-${uid}`;
  const gradShade = `ot-logo-shade-${uid}`;
  const gradCore = `ot-logo-core-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradMain} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--ot-accent, #e0a96d)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--ot-text, #f8efe8)', stopOpacity: 0.72 }} />
        </linearGradient>
        <linearGradient id={gradLight} x1="8" y1="8" x2="24" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--ot-text, #f8efe8)', stopOpacity: 0.96 }} />
          <stop offset="100%" style={{ stopColor: 'var(--ot-accent, #e0a96d)', stopOpacity: 0.92 }} />
        </linearGradient>
        <linearGradient id={gradShade} x1="24" y1="22" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--ot-accent, #e0a96d)', stopOpacity: 0.42 }} />
          <stop offset="100%" style={{ stopColor: 'var(--ot-bg, #16090e)', stopOpacity: 0.9 }} />
        </linearGradient>
        <radialGradient id={gradCore} cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: 'var(--ot-text, #f8efe8)', stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: 'var(--ot-accent, #e0a96d)', stopOpacity: 0 }} />
        </radialGradient>
      </defs>

      {/* Split precision chronometer orbit arc */}
      <path
        d="M11.6 10.2 A19.5 19.5 0 1 0 38.2 10.8"
        stroke={`url(#${gradMain})`}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
      {/* Top-apex chronometer tick (12 o'clock marker) */}
      <path
        d="M24 2.4 V5.6"
        stroke="var(--ot-accent, #e0a96d)"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Primary Octahedron diamond silhouette */}
      {/* Upper-left illuminated facet (receives PS5 corner light) */}
      <polygon
        points="24,8.2 10.6,23.2 24,20.2"
        fill={`url(#${gradLight})`}
      />
      {/* Upper-right angled facet */}
      <polygon
        points="24,8.2 37.4,23.2 24,20.2"
        fill="var(--ot-accent, #e0a96d)"
        fillOpacity="0.72"
      />
      {/* Lower-left mid-shadow facet */}
      <polygon
        points="10.6,23.2 24,39.8 24,20.2"
        fill="var(--ot-accent, #e0a96d)"
        fillOpacity="0.28"
      />
      {/* Lower-right deep shadow facet */}
      <polygon
        points="37.4,23.2 24,39.8 24,20.2"
        fill={`url(#${gradShade})`}
      />

      {/* FTO corner-cut inner triangle lines */}
      <path
        d="M17.3 15.7 L30.7 15.7 L24 29.8 Z"
        stroke="var(--ot-bg, #16090e)"
        strokeWidth="1.35"
        strokeLinejoin="round"
        fill="none"
        strokeOpacity="0.8"
      />
      <path
        d="M24 8.2 L24 39.8 M10.6 23.2 L37.4 23.2"
        stroke="var(--ot-bg, #16090e)"
        strokeWidth="0.95"
        strokeOpacity="0.55"
      />

      {/* Razor-sharp outer beveled edge highlight */}
      <polygon
        points="24,8.2 37.4,23.2 24,39.8 10.6,23.2"
        stroke={`url(#${gradMain})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Luminous center diamond apex spark */}
      <circle cx="24" cy="20.2" r="4.2" fill={`url(#${gradCore})`} opacity="0.55" />
      <polygon
        points="24,17.4 26.4,20.2 24,23 21.6,20.2"
        fill="var(--ot-text, #f8efe8)"
      />
    </svg>
  );
}
