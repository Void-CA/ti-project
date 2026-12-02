import { useId } from 'react';

export function LabMark({
  className = 'h-9 w-9',
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const fillId = `labmark-fill-${uid}`;

  const baseTop = inverted ? '#FFFEEA' : '#3D97BC';
  const baseBottom = inverted ? '#FFFBD5' : '#2C7B9D';
  const stroke = inverted ? '#2C7B9D' : '#FFFBD5';
  const highlight = inverted ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.45)';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      role="img"
      aria-label="CiberLab Vital"
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={baseTop} />
          <stop offset="100%" stopColor={baseBottom} />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="6" fill={`url(#${fillId})`} />
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="5"
        stroke={highlight}
        strokeWidth="1"
        fill="none"
      />
      <path
        d="M9 14h6l3 6 3-12 3 18 2-12h5"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
