export function LabMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="CiberLab Vital"
    >
      <defs>
        <linearGradient id="labmark-stroke" x1="14" y1="12" x2="52" y2="52">
          <stop stopColor="#67E8F9" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#071019" stroke="#164E63" />
      <path
        d="M17 23h10l5 10 5-21 5 31 3-20h4"
        stroke="url(#labmark-stroke)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="23" r="2.6" fill="#67E8F9" />
      <circle cx="49" cy="23" r="2.6" fill="#67E8F9" />
    </svg>
  );
}
