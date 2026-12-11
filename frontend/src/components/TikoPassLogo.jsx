export default function TikoPassLogo() {
  return (
    <span className="inline-flex items-center gap-3 select-none">
      <svg
        width="34"
        height="34"
        viewBox="0 0 34 34"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="tikopassBadgeGrad" x1="2" y1="2" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e11d48" />
            <stop offset="55%" stopColor="#be123c" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>

        {/* Sharp architectural frame */}
        <polygon
          points="5,3 29,3 31,5 31,29 29,31 5,31 3,29 3,5"
          fill="url(#tikopassBadgeGrad)"
          stroke="#fecdd3"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />

        {/* Angled pass silhouette */}
        <path
          d="M9.5 11.5L22.5 8.5L25.5 21.5L12.5 24.5L9.5 11.5Z"
          stroke="#ffffff"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />

        {/* Perforation / ledger divider line */}
        <line
          x1="15.2"
          y1="10.2"
          x2="18.2"
          y2="23.2"
          stroke="#fef3c7"
          strokeWidth="1.4"
          strokeDasharray="2 2"
        />

        {/* Inner diamond check/node */}
        <polygon
          points="20.5,14.2 22.8,16.5 20.5,18.8 18.2,16.5"
          fill="#fbbf24"
        />
      </svg>

      <span className="flex flex-col leading-none">
        <span className="text-xl font-extrabold tracking-tight text-slate-950">
          Tiko<span className="text-rose-700">Pass</span>
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-slate-500">
          Events made easy
        </span>
      </span>
    </span>
  );
}
