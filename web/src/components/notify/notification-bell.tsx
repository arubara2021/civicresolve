"use client";

import { useState, useEffect } from "react";
import { Bell, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useActor } from "@/app/providers";
import { useNotifications, useMarkRead } from "@/hooks/use-notifications";
import { useSSE } from "@/hooks/use-sse";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { cn, formatRelativeTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function NotificationBell() {
  const { actor } = useActor();
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useNotifications(actor);
  const markRead = useMarkRead();

  useSSE({
    recipientId: actor,
    onEvent: () => {
      setFlash(true);
      setTimeout(() => setFlash(false), 2000);
      qc.invalidateQueries({ queryKey: queryKeys.notifications.list(actor) });
    },
  });

  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];

  const handleMarkAll = async () => {
    if (items.length === 0) return;
    await markRead.mutateAsync({ recipientId: actor });
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "relative rounded-md p-2 transition-colors duration-150",
          "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]",
          flash && "bg-[#EFF6FF] text-[#1D4ED8]"
        )}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-md civic-fade-in">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">Notifications</h3>
                <p className="text-[11px] text-[#64748B]">
                  {unread === 0 ? "All caught up" : `${unread} unread`}
                </p>
              </div>
              {unread > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAll}
                  isLoading={markRead.isPending}
                  icon={<Check className="h-3.5 w-3.5" />}
                >
                  Mark all read
                </Button>
              )}
            </div>

            <div className="civic-scrollbar max-h-96 overflow-y-auto">
              {isLoading ? (
                <div className="p-6 text-center text-xs text-[#64748B]">Loading…</div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center">
                  <Bell className="mx-auto mb-2 h-7 w-7 text-[#CBD5E1]" />
                  <p className="text-xs text-[#64748B]">No notifications yet</p>
                </div>
              ) : (
                <div>
                  {items.map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        "border-b border-[#F1F5F9] px-4 py-3 transition-colors last:border-b-0 hover:bg-[#F8FAFC]",
                        !n.read && "border-l-2 border-l-[#1D4ED8] bg-[#EFF6FF]/40"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h4
                              className={cn(
                                "text-xs leading-snug",
                                n.read
                                  ? "text-[#475569]"
                                  : "font-bold text-[#0F172A]"
                              )}
                            >
                              {n.title}
                            </h4>
                            {!n.read && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#64748B]">
                            {n.body}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <span className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                              {formatRelativeTime(n.created_at)}
                            </span>
                            {n.complaint_id && (
                              <Link
                                href={`/complaint/${n.complaint_id}`}
                                onClick={() => setOpen(false)}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#1D4ED8] hover:underline"
                              >
                                {n.complaint_id}
                                <ExternalLink className="h-2.5 w-2.5" />
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
