"use client";

import { SelectHTMLAttributes, forwardRef, useId } from "react";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  /** Visually hide the label but keep it for screen readers. */
  srOnlyLabel?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, hint, srOnlyLabel, id, children, ...props }, ref) => {
    const autoId = useId();
    const selectId = id ?? autoId;
    return (
      <div className={cn("space-y-1.5", srOnlyLabel && "sr-only")}>
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-[#334155] uppercase tracking-wider"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              "h-9 w-full appearance-none rounded-md border border-[#CBD5E1] bg-white pl-3 pr-8",
              "text-sm text-[#0F172A] transition-colors duration-150",
              "focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]",
              "hover:border-[#94A3B8] cursor-pointer",
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
        </div>
        {hint && <p className="text-xs text-[#64748B]">{hint}</p>}
      </div>
    );
  }
);

Select.displayName = "Select";
