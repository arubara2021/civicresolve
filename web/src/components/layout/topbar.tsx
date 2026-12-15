"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/notify/notification-bell";
import { BrandMark, SyntheticPill } from "./brand-mark";
import { cn } from "@/lib/utils";
import { useState } from "react";
import {
  Megaphone,
  LayoutDashboard,
  Inbox,
  Gavel,
  ScrollText,
  Menu,
  X,
} from "lucide-react";

const NAV = [
  {
    href: "/report",
    label: "Report Issue",
    icon: Megaphone,
    match: (p: string) => p.startsWith("/report"),
  },
  {
    href: "/dashboard",
    label: "Citizen Dashboard",
    icon: LayoutDashboard,
    match: (p: string) => p.startsWith("/dashboard") || p.startsWith("/complaint"),
  },
  {
    href: "/admin",
    label: "Admin Triage",
    icon: Inbox,
    match: (p: string) => p.startsWith("/admin"),
  },
  {
    href: "/escalations",
    label: "Escalations",
    icon: Gavel,
    match: (p: string) => p.startsWith("/escalations"),
  },
  {
    href: "/passport",
    label: "Asset Passports",
    icon: ScrollText,
    match: (p: string) => p.startsWith("/passport") || p.startsWith("/assets"),
  },
];

export function Topbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-4 px-4 sm:px-6">
        {/* Wordmark */}
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <BrandMark className="h-8 w-8 transition-transform duration-150 group-hover:-translate-y-px" />
          <span className="hidden flex-col leading-none sm:flex">
            <span className="font-display text-[15px] font-bold tracking-tight text-[#0F172A]">
              CivicResolve
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
              Evidence Chain Protocol
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden flex-1 items-center gap-0.5 xl:flex">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-md px-3 py-2 text-[13px] font-medium transition-colors duration-150",
                  active
                    ? "text-[#1D4ED8]"
                    : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-[#1D4ED8]" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <SyntheticPill className="hidden lg:inline-flex" />

          <NotificationBell />

          <button
            className="rounded-md p-2 text-[#475569] transition-colors hover:bg-[#F1F5F9] xl:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / tablet nav */}
      {mobileOpen && (
        <div className="border-t border-[#F1F5F9] bg-white px-4 pb-4 pt-3 sm:px-6 xl:hidden">
          <nav className="grid gap-1">
            {NAV.map((item) => {
              const active = item.match(pathname);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "text-[#334155] hover:bg-[#F8FAFC]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex justify-center">
            <SyntheticPill />
          </div>
        </div>
      )}
    </header>
  );
}
