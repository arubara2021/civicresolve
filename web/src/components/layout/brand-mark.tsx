import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

/** Shield + interlocking chain-link emblem. */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("h-8 w-8", className)}
      fill="none"
    >
      <path
        d="M16 2.4 27 6.3v9.2c0 6.7-4.7 12-11 14.1C9.7 27.5 5 22.2 5 15.5V6.3L16 2.4Z"
        fill="#1D4ED8"
      />
      <path
        d="M16 2.4 27 6.3v9.2c0 6.7-4.7 12-11 14.1C9.7 27.5 5 22.2 5 15.5V6.3L16 2.4Z"
        stroke="#1E3A8A"
        strokeWidth="1"
      />
      <g
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
        opacity="0.95"
      >
        <path d="M12.4 18.8a3.3 3.3 0 0 1 0-4.7l1.5-1.5a3.3 3.3 0 0 1 4.7 4.7l-.7.7" />
        <path d="M19.6 13.2a3.3 3.3 0 0 1 0 4.7l-1.5 1.5a3.3 3.3 0 0 1-4.7-4.7l.7-.7" />
      </g>
    </svg>
  );
}

/** Unobtrusive synthetic-data disclosure chip. */
export function SyntheticPill({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1",
        "text-[10px] font-semibold uppercase tracking-wider text-[#64748B]",
        className
      )}
      title="All wards, assets, officer IDs and photographs in this application are fabricated."
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#94A3B8] opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#64748B]" />
      </span>
      Synthetic Demo Dataset
    </span>
  );
}
