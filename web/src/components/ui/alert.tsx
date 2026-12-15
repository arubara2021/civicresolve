import { HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

type Variant = "info" | "success" | "warning" | "error";

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
  title?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
}

const variants = {
  info: {
    container: "bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]",
    icon: <Info className="h-4 w-4 text-[#475569] shrink-0" />,
  },
  success: {
    container: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
    icon: <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0" />,
  },
  warning: {
    container: "bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]",
    icon: <AlertTriangle className="h-4 w-4 text-[#B45309] shrink-0" />,
  },
  error: {
    container: "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]",
    icon: <XCircle className="h-4 w-4 text-[#DC2626] shrink-0" />,
  },
};

export const Alert = forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant = "info", title, children, dismissible, onDismiss, ...props }, ref) => {
    const v = variants[variant];
    return (
      <div
        ref={ref}
        className={cn(
          "relative flex gap-3 p-3.5 border rounded-lg civic-fade-in",
          v.container,
          className
        )}
        role="alert"
        {...props}
      >
        <div className="pt-0.5">{v.icon}</div>
        <div className="flex-1 min-w-0">
          {title && <h4 className="font-semibold text-sm mb-0.5 text-current">{title}</h4>}
          <div className="text-xs leading-relaxed">{children}</div>
        </div>
        {dismissible && (
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 p-1 hover:bg-black/5 rounded transition-colors"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }
);
Alert.displayName = "Alert";
