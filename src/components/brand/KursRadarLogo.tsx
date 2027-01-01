export function KursRadarLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Фірмовий знак радара: чіткий у світлій і темній темах, плавний оберт стрілки при наведенні */}
      <rect
        x="0.5"
        y="0.5"
        width="39"
        height="39"
        rx="11"
        fill="#0F172A"
        stroke="#22C55E"
        strokeOpacity="0.35"
        strokeWidth="1"
      />
      <circle
        cx="20"
        cy="20"
        r="12.5"
        stroke="#22C55E"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <circle
        cx="20"
        cy="20"
        r="7.5"
        stroke="#22C55E"
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />
      <path
        d="M20 7.5V12.5M20 27.5V32.5M7.5 20H12.5M27.5 20H32.5"
        stroke="#22C55E"
        strokeOpacity="0.5"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <g className="kr-radar-needle">
        <path
          d="M20 20L28.5 11.5"
          stroke="#22C55E"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <circle cx="28.5" cy="11.5" r="2.2" fill="#FFFFFF" />
      </g>
      <circle cx="20" cy="20" r="2.8" fill="#22C55E" className="kr-radar-dot" />
    </svg>
  );
}

/**
 * Мінімалістичний радарний приціл-мітка — фірмовий акцент КурсРадар.
 */
export function RadarCrosshair({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
      <path
        d="M8 1V4M8 12V15M1 8H4M12 8H15"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="1.9" fill="currentColor" />
    </svg>
  );
}
