import { HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant =
  | "default"
  | "cobalt"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "outline";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
  size?: "sm" | "md";
  dot?: boolean;
}

const variants: Record<Variant, string> = {
  default: "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]",
  cobalt: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
  success: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
  warning: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  danger: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
  info: "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]",
  outline: "bg-white text-[#475569] border-[#E2E8F0]",
};

const sizes = {
  sm: "text-[11px] px-2 py-0.5",
  md: "text-xs px-2.5 py-1",
};

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", size = "sm", dot, children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center gap-1.5 font-medium rounded-md border tracking-wide",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {dot && (
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full shrink-0",
              variant === "success" && "bg-[#059669]",
              variant === "warning" && "bg-[#D97706]",
              variant === "danger" && "bg-[#DC2626]",
              variant === "cobalt" && "bg-[#1D4ED8]",
              (variant === "default" || variant === "info" || variant === "outline") &&
                "bg-[#64748B]"
            )}
          />
        )}
        {children}
      </span>
    );
  }
);

Badge.displayName = "Badge";
