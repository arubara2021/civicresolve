"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { truncateHash } from "@/lib/utils";
import { Copy, Check, ChevronDown } from "lucide-react";

interface HashChainNodeProps {
  prevHash: string | null;
  eventHash: string;
  className?: string;
}

/** Truncated `prev_hash → event_hash` badges with click-to-copy full digests. */
export function HashChainNode({ prevHash, eventHash, className }: HashChainNodeProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  const renderHash = (value: string | null, key: string, fallback: string) => {
    if (!value) {
      return (
        <span className="font-mono text-[10px] text-[#94A3B8] italic">{fallback}</span>
      );
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          copy(value, key);
        }}
        title={value}
        className="group/h inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-white"
      >
        <span className="tabular-nums">{truncateHash(value, 10)}</span>
        {copied === key ? (
          <Check className="h-2.5 w-2.5 text-[#059669]" />
        ) : (
          <Copy className="h-2.5 w-2.5 text-[#94A3B8] opacity-0 transition-opacity group-hover/h:opacity-100" />
        )}
      </button>
    );
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5 font-mono", className)}>
      {renderHash(prevHash, "prev", "genesis")}
      <span className="text-[10px] text-[#94A3B8]">→</span>
      {renderHash(eventHash, "event", "hash unavailable")}
      {copied && (
        <span className="text-[10px] font-semibold text-[#059669]">copied</span>
      )}
    </div>
  );
}

/** Expandable raw payload disclosure for a passport event. */
export function PayloadDisclosure({
  payload,
  className,
}: {
  payload: Record<string, unknown>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(payload ?? {});
  if (entries.length === 0) return null;

  return (
    <div className={cn("border-t border-[#F1F5F9] pt-2", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] transition-colors hover:text-[#1D4ED8]"
      >
        <ChevronDown
          className={cn("h-3 w-3 transition-transform duration-150", open && "rotate-180")}
        />
        Payload · {entries.length} field{entries.length !== 1 ? "s" : ""}
      </button>
      {open && (
        <dl className="mt-2 space-y-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          {entries.map(([k, v]) => (
            <div key={k} className="flex items-start gap-2 text-[11px]">
              <dt className="w-32 shrink-0 font-semibold uppercase tracking-wide text-[#64748B]">
                {k.replace(/_/g, " ")}
              </dt>
              <dd className="min-w-0 flex-1 break-all font-mono text-[#0F172A]">
                {typeof v === "object" ? JSON.stringify(v) : String(v)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
