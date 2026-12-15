"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { getAttemptPhotoPreviews } from "@/lib/evidence-cache";
import { api } from "@/lib/api";
import { Columns2, SplitSquareHorizontal, ImageOff, ExternalLink } from "lucide-react";

interface BeforeAfterViewerProps {
  attemptId?: string;
  complaintId?: string;
  /** Direct URLs, when the caller already resolved them. */
  beforeUrl?: string | null;
  afterUrl?: string | null;
  className?: string;
}

type Mode = "split" | "wipe";

/**
 * Evidence photographs are not persisted by the API, so previews are resolved
 * from the session-scoped evidence cache. When a frame is unavailable the panel
 * says so plainly rather than inventing a placeholder image.
 */
export function BeforeAfterViewer({
  attemptId,
  complaintId,
  beforeUrl,
  afterUrl,
  className,
}: BeforeAfterViewerProps) {
  const cached = useMemo(
    () => getAttemptPhotoPreviews(attemptId, complaintId),
    [attemptId, complaintId]
  );

  const before = beforeUrl ?? cached.beforeUrl ?? null;
  const after = afterUrl ?? cached.afterUrl ?? null;
  const [mode, setMode] = useState<Mode>("split");
  const [wipe, setWipe] = useState(50);
  const [showDemo, setShowDemo] = useState(false);

  const demoBefore = showDemo ? api.getDemoEvidenceUrl("before") : null;
  const demoAfter = showDemo ? api.getDemoEvidenceUrl("honest_after") : null;

  const srcBefore = before ?? demoBefore;
  const srcAfter = after ?? demoAfter;

  if (!srcBefore && !srcAfter) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-8 text-center",
          className
        )}
      >
        <ImageOff className="mb-2 h-6 w-6 text-[#CBD5E1]" />
        <p className="text-xs font-semibold text-[#475569]">No photographic frames cached</p>
        <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#94A3B8]">
          Evidence uploads are audited server-side. Browser-side frames only exist for
          photographs attached during this session.
        </p>
        <button
          type="button"
          onClick={() => setShowDemo(true)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8] transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF]"
        >
          <ExternalLink className="h-3 w-3" />
          Load synthetic demo pair
        </button>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-lg border border-[#E2E8F0] bg-white", className)}>
      <div className="flex items-center justify-between border-b border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Before / After frames
          </p>
          <p className="text-[11px] text-[#94A3B8]">
            {srcBefore && srcAfter
              ? "Both frames available"
              : srcAfter
                ? "After frame only (intake frame not cached in this session)"
                : "Intake frame only (closure frame not cached in this session)"}
          </p>
        </div>
        <div
          className="flex items-center rounded-md border border-[#E2E8F0] bg-white p-0.5"
          role="group"
          aria-label="Comparison mode"
        >
          <button
            type="button"
            onClick={() => setMode("split")}
            aria-pressed={mode === "split"}
            className={cn(
              "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors",
              mode === "split"
                ? "bg-[#0F172A] text-white"
                : "text-[#64748B] hover:text-[#0F172A]"
            )}
          >
            <Columns2 className="h-3 w-3" />
            Split
          </button>
          <button
            type="button"
            onClick={() => setMode("wipe")}
            aria-pressed={mode === "wipe"}
            className={cn(
              "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors",
              mode === "wipe"
                ? "bg-[#0F172A] text-white"
                : "text-[#64748B] hover:text-[#0F172A]"
            )}
          >
            <SplitSquareHorizontal className="h-3 w-3" />
            Wipe
          </button>
        </div>
      </div>

      {mode === "split" ? (
        <div className="grid grid-cols-2 gap-px bg-[#E2E8F0]">
          <Frame label="Before · intake" src={srcBefore} tone="amber" />
          <Frame label="After · closure" src={srcAfter} tone="emerald" />
        </div>
      ) : (
        <div className="p-3.5">
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F1F5F9]">
            {srcBefore && (
              <img src={srcBefore} alt="Before" className="absolute inset-0 h-full w-full object-cover" />
            )}
            {srcAfter && (
              <img
                src={srcAfter}
                alt="After"
                className="absolute inset-0 h-full w-full object-cover"
                style={{ clipPath: `inset(0 0 0 ${wipe}%)` }}
              />
            )}
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.35)]"
              style={{ left: `${wipe}%` }}
            />
            <span className="absolute left-2 top-2 rounded border border-[#FDE68A] bg-[#FFFBEB]/95 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
              Before
            </span>
            <span className="absolute right-2 top-2 rounded border border-[#A7F3D0] bg-[#ECFDF5]/95 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#047857]">
              After
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={wipe}
            onChange={(e) => setWipe(Number(e.target.value))}
            aria-label="Comparison wipe position"
            className="mt-3 w-full accent-[#1D4ED8]"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-[#94A3B8]">
            <span>0%</span>
            <span className="font-bold text-[#0F172A]">{wipe}%</span>
            <span>100%</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Frame({
  label,
  src,
  tone,
}: {
  label: string;
  src: string | null;
  tone: "amber" | "emerald";
}) {
  return (
    <div className="relative aspect-[3/2] bg-[#F1F5F9]">
      {src ? (
        <img src={src} alt={label} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3 text-center">
          <ImageOff className="h-5 w-5 text-[#CBD5E1]" />
          <p className="text-[11px] text-[#94A3B8]">frame unavailable</p>
        </div>
      )}
      <span
        className={cn(
          "absolute left-2 top-2 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
          tone === "amber"
            ? "border-[#FDE68A] bg-[#FFFBEB]/95 text-[#B45309]"
            : "border-[#A7F3D0] bg-[#ECFDF5]/95 text-[#047857]"
        )}
      >
        {label}
      </span>
    </div>
  );
}
