"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (opts: {
    title: string;
    description?: string;
    variant?: ToastVariant;
  }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => {},
    };
  }
  return ctx;
}

const variantConfig: Record<
  ToastVariant,
  { border: string; bg: string; icon: typeof Info; iconColor: string }
> = {
  success: {
    border: "border-[#A7F3D0]",
    bg: "bg-[#ECFDF5]",
    icon: CheckCircle2,
    iconColor: "text-[#059669]",
  },
  error: {
    border: "border-[#FECACA]",
    bg: "bg-[#FEF2F2]",
    icon: XCircle,
    iconColor: "text-[#DC2626]",
  },
  warning: {
    border: "border-[#FDE68A]",
    bg: "bg-[#FFFBEB]",
    icon: AlertTriangle,
    iconColor: "text-[#B45309]",
  },
  info: {
    border: "border-[#CBD5E1]",
    bg: "bg-white",
    icon: Info,
    iconColor: "text-[#1D4ED8]",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    ({
      title,
      description,
      variant = "info",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {items.map((item) => {
          const cfg = variantConfig[item.variant];
          const Icon = cfg.icon;
          return (
            <div
              key={item.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 p-3.5 rounded-lg border shadow-md civic-fade-in bg-white",
                cfg.border
              )}
            >
              <div className={cn("p-1 rounded-md shrink-0", cfg.bg)}>
                <Icon className={cn("w-4 h-4", cfg.iconColor)} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 leading-tight">
                  {item.title}
                </p>
                {item.description && (
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {item.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismiss(item.id)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
