import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "cobalt";
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = "neutral",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-14 text-center",
        tone === "cobalt"
          ? "border-[#BFDBFE] bg-[#EFF6FF]/40"
          : "border-[#E2E8F0] bg-white",
        className
      )}
    >
      {icon && (
        <div
          className={cn(
            "mb-3 flex h-11 w-11 items-center justify-center rounded-lg border",
            tone === "cobalt"
              ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]"
          )}
        >
          {icon}
        </div>
      )}
      <h3 className="text-sm font-bold text-[#0F172A]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#64748B]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
