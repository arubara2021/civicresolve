import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="civic-section-label mb-2 flex items-center gap-2">
            <span className="h-px w-4 bg-[#1D4ED8]" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475569]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  hint,
  icon,
  className,
}: {
  title: string;
  hint?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3", className)}>
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">{title}</h2>
      </div>
      {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: "neutral" | "cobalt" | "emerald" | "amber" | "crimson";
  className?: string;
}) {
  const tones = {
    neutral: "text-[#0F172A]",
    cobalt: "text-[#1D4ED8]",
    emerald: "text-[#059669]",
    amber: "text-[#B45309]",
    crimson: "text-[#DC2626]",
  } as const;

  return (
    <div
      className={cn(
        "rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs",
        className
      )}
    >
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-[#94A3B8]">{icon}</span>}
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
          {label}
        </p>
      </div>
      <p className={cn("mt-1 font-mono text-2xl font-bold tabular-nums", tones[tone])}>
        {value}
      </p>
    </div>
  );
}
