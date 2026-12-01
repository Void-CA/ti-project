export function LabMark({
  className = 'h-9 w-9',
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  const background = inverted ? '#ffffff' : '#1f4e79';
  const stroke = inverted ? '#1f4e79' : '#ffffff';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      role="img"
      aria-label="CiberLab Vital"
    >
      <rect width="40" height="40" rx="6" fill={background} />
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
