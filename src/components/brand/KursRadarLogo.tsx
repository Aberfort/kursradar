export function KursRadarLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#0E1A16" />
      <circle
        cx="20"
        cy="20"
        r="12.5"
        stroke="#C8F169"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <circle
        cx="20"
        cy="20"
        r="7.5"
        stroke="#C8F169"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <path
        d="M20 7.5V12.5M20 27.5V32.5M7.5 20H12.5M27.5 20H32.5"
        stroke="#C8F169"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M20 20L28.5 11.5"
        stroke="#C8F169"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="20" r="3" fill="#C8F169" />
      <circle cx="28.5" cy="11.5" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}
