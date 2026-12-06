"use client";

export function PaperPlaneDoodle({ className = "w-28 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 80" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 58C35 66 56 42 74 36C90 30 98 52 114 44C128 37 132 24 148 22"
        stroke="#D98B98"
        strokeWidth="2.2"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      <path
        d="M144 20L170 12L155 34L149 25L144 20Z"
        fill="#F8E1E5"
        stroke="#B85466"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M149 25L170 12"
        stroke="#B85466"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function VintageCameraDoodle({ className = "w-14 h-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect
        x="8"
        y="18"
        width="48"
        height="34"
        rx="9"
        fill="#FAF2E8"
        stroke="#7A5B40"
        strokeWidth="2.4"
      />
      <path
        d="M22 18L26 11H38L42 18"
        fill="#F8E1E5"
        stroke="#7A5B40"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="35"
        r="10.5"
        fill="#DCEAF7"
        stroke="#7A5B40"
        strokeWidth="2.4"
      />
      <circle cx="32" cy="35" r="5.5" fill="#FFFFFF" stroke="#5B8DB8" strokeWidth="1.8" />
      <circle cx="47" cy="25" r="2.6" fill="#D97A88" />
    </svg>
  );
}

export function WashiTapeStrip({
  color = "blush",
  className = "",
}: {
  color?: "blush" | "sage" | "lavender" | "sky" | "cream";
  className?: string;
}) {
  const fills: Record<string, string> = {
    blush: "bg-[#F4C7D0]/75",
    sage: "bg-[#C7DEC9]/75",
    lavender: "bg-[#D9CFF0]/75",
    sky: "bg-[#C2DDF2]/75",
    cream: "bg-[#E9D7C0]/80",
  };
  return (
    <div
      aria-hidden="true"
      className={`h-5 w-20 rounded-sm backdrop-blur-[1px] shadow-xs pointer-events-none ${fills[color] || fills.blush} ${className}`}
      style={{
        maskImage:
          "linear-gradient(90deg, transparent 0%, black 6%, black 94%, transparent 100%)",
      }}
    />
  );
}

export function PassportStampBadge({
  text = "FAMILY DIARY",
  subtext = "ORIGINAL QUALITY",
  className = "",
}: {
  text?: string;
  subtext?: string;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-full border-2 border-dashed border-[#C77D8B]/60 px-3.5 py-1.5 text-center rotate-[-4deg] bg-[#FDF2F4]/60 ${className}`}
    >
      <span className="text-[10px] font-bold tracking-[0.18em] text-[#9E4A5A] uppercase">
        {text}
      </span>
      <span className="text-[9px] font-semibold tracking-[0.12em] text-[#8C7B72] uppercase">
        {subtext}
      </span>
    </div>
  );
}

export function EmptyStateIllustration({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-3xl border border-dashed border-[#DFD2C5] bg-[#FAF5EE]/70 px-6 py-14 max-w-xl mx-auto">
      <div className="relative mb-5">
        <svg viewBox="0 0 140 110" fill="none" className="w-36 h-28">
          <ellipse cx="70" cy="96" rx="48" ry="8" fill="#EFE4D4" />
          <rect
            x="32"
            y="34"
            width="76"
            height="54"
            rx="12"
            fill="#F8E1E5"
            stroke="#7A5B40"
            strokeWidth="2.5"
          />
          <path
            d="M54 34V26C54 22.6863 56.6863 20 60 20H80C83.3137 20 86 22.6863 86 26V34"
            stroke="#7A5B40"
            strokeWidth="2.5"
          />
          <rect x="44" y="34" width="8" height="54" fill="#DCEADF" />
          <rect x="88" y="34" width="8" height="54" fill="#DCEADF" />
          <circle cx="70" cy="56" r="10" fill="#FDFBF7" stroke="#7A5B40" strokeWidth="2" />
          <path
            d="M66 56L70 52L74 56L70 60L66 56Z"
            fill="#D97A88"
          />
          <path
            d="M16 24L32 18L24 31L21 26L16 24Z"
            fill="#DCEAF7"
            stroke="#5B8DB8"
            strokeWidth="1.8"
          />
          <path
            d="M110 18L114 24L120 26L114 28L110 34L106 28L100 26L106 24L110 18Z"
            fill="#E7DFF5"
            stroke="#7C6BA6"
            strokeWidth="1.6"
          />
        </svg>
      </div>
      <h3 className="font-display text-2xl font-semibold text-[#2D2420] mb-2">
        {title}
      </h3>
      <p className="text-sm text-[#6E5E55] max-w-md mb-6 leading-relaxed">
        {description}
      </p>
      {action}
    </div>
  );
}
