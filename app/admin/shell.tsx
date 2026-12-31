"use client";

/** The dashboard frame, adapted from Kestrel by Code and Chill (MIT). See admin.css. */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { ArrowLeft, Building2, DollarSign, Inbox, LayoutDashboard, Moon, PanelLeft, RefreshCw, Sun, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { useAccount } from "@/lib/account";
import { useUnreadCount } from "@/lib/club-client";
import { refreshAdminData, useAdminData } from "./data";
import { ago } from "./format";
import { EASE } from "./ui";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: Users },
  { id: "clubs", label: "Clubs", icon: Building2 },
  { id: "revenue", label: "Revenue", icon: DollarSign },
] as const;
export type PageId = (typeof NAV)[number]["id"];

const PILL = { type: "spring", bounce: 0, duration: 0.3 } as const;

/** Remembered on this device. Only used after sign-in, so there's no server render to disagree with. */
function useStored(key: string, on: string) {
  const [value, setValue] = useState(() => {
    try {
      return window.localStorage.getItem(key) === on;
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setValue(!value);
    try {
      if (value) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, on);
    } catch {
      // Storage blocked: it lasts until the page closes.
    }
  };
  return [value, toggle] as const;
}

export function Shell({ page, children }: { page: PageId; children: ReactNode }) {
  const account = useAccount();
  const unread = useUnreadCount();
  const [dark, toggleDark] = useStored("clubmatch:admin-theme", "dark");
  const [rail, toggleRail] = useStored("clubmatch:admin-rail", "1");
  const scroller = useRef<HTMLDivElement>(null);
  const current = NAV.find((item) => item.id === page) ?? NAV[0];

  // Hides the site header and footer around the dashboard. See admin.css.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-admin-shell", true);
    return () => root.removeAttribute("data-admin-shell");
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [page]);

  const themeLabel = dark ? "Switch to light" : "Switch to dark";
  const inboxLabel = unread > 0 ? `Inbox, ${unread} waiting` : "Inbox";

  return (
    <MotionConfig reducedMotion="user">
      <div className="adm-root flex h-dvh w-full overflow-hidden" data-theme={dark ? "dark" : "light"}>
        <motion.aside
          aria-label="Sidebar"
          className="hidden h-full flex-none flex-col overflow-hidden border-r border-line px-3 pb-4 pt-[18px] lg:flex"
          style={{ background: "var(--adm-panel)" }}
          initial={false}
          animate={{ width: rail ? 72 : 236 }}
          transition={{ duration: 0.25, ease: EASE }}
        >
          <Link href="/admin" className={`mb-5 flex h-10 items-center ${rail ? "justify-center" : "px-3"}`} aria-label="ClubMatch admin">
            <span className="wordmark whitespace-nowrap text-[21px] leading-none text-cardinal">{rail ? "C" : "ClubMatch"}</span>
          </Link>
          <nav aria-label="Dashboard" className="flex-1">
            <ul className="space-y-1">
              {NAV.map(({ id, label, icon: Icon }) => {
                const on = id === page;
                return (
                  <li key={id}>
                    <Link
                      href={`/admin?tab=${id}`}
                      aria-current={on ? "page" : undefined}
                      aria-label={rail ? label : undefined}
                      title={rail ? label : undefined}
                      className={`relative flex h-10 items-center gap-3 rounded-[12px] transition-colors ${rail ? "justify-center" : "px-3"} ${
                        on ? "font-semibold text-cardinal-dark" : "font-medium text-ink-soft hover:bg-muted-deep hover:text-ink"
                      }`}
                    >
                      {on && <motion.span layoutId="adm-side" className="absolute inset-0 rounded-[12px] bg-cardinal-tint" transition={PILL} />}
                      <Icon size={18} strokeWidth={1.75} className="relative flex-none" aria-hidden />
                      {!rail && <span className="relative">{label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <Link
            href="/"
            aria-label={rail ? "Back to the site" : undefined}
            title={rail ? "Back to the site" : undefined}
            className={`flex h-10 items-center gap-3 whitespace-nowrap rounded-[12px] text-[14px] font-medium text-ink-muted transition-colors hover:bg-muted-deep hover:text-ink ${rail ? "justify-center" : "px-3"}`}
          >
            <ArrowLeft size={17} strokeWidth={1.75} className="flex-none" aria-hidden />
            {!rail && "Back to the site"}
          </Link>
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 flex-none items-center gap-2 px-4 sm:px-5 lg:px-6">
            <Link href="/" className="wordmark mr-1 text-[20px] leading-none text-cardinal lg:hidden" aria-label="Back to ClubMatch">
              ClubMatch
            </Link>
            <button
              type="button"
              className="adm-icon -ml-2 max-lg:hidden!"
              aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={rail}
              onClick={toggleRail}
            >
              <PanelLeft size={18} aria-hidden />
            </button>
            <p className="hidden min-w-0 items-center gap-2 text-[14px] sm:flex">
              <span className="text-ink-muted">Admin</span>
              <span className="text-ink-muted" aria-hidden>
                /
              </span>
              <span className="truncate font-semibold">{current.label}</span>
            </p>
            <div className="ml-auto flex items-center gap-1">
              <Refresh page={page} />
              <button type="button" className="adm-icon" aria-label={themeLabel} title={themeLabel} onClick={toggleDark}>
                {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
              </button>
              <Link href="/inbox" className="adm-icon" aria-label={inboxLabel} title={inboxLabel}>
                <Inbox size={18} aria-hidden />
                {unread > 0 && (
                  <span className="adm-num absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#c8102e] px-1 text-[10.5px] font-bold text-white" aria-hidden>
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
              <Link href="/account" className="ml-1.5 rounded-full" aria-label="My account">
                <Avatar
                  name={account.profile?.display_name || account.email}
                  url={account.profile?.avatar_url}
                  preset={account.profile?.avatar_preset}
                  size={34}
                />
              </Link>
            </div>
          </header>

          <div ref={scroller} className="adm-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <div key={page} className="@container mx-auto w-full max-w-[1480px] px-4 pb-10 sm:px-5 lg:px-6">
              {children}
            </div>
          </div>

          <nav
            aria-label="Dashboard"
            className="flex-none border-t border-line px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 lg:hidden"
            style={{ background: "var(--adm-panel)" }}
          >
            <ul className="mx-auto grid max-w-md grid-cols-4 gap-1">
              {NAV.map(({ id, label, icon: Icon }) => {
                const on = id === page;
                return (
                  <li key={id}>
                    <Link
                      href={`/admin?tab=${id}`}
                      aria-current={on ? "page" : undefined}
                      className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[12px] text-[11.5px] font-semibold ${on ? "text-cardinal-dark" : "text-ink-soft"}`}
                    >
                      {on && <motion.span layoutId="adm-tab" className="absolute inset-0 rounded-[12px] bg-cardinal-tint" transition={PILL} />}
                      <Icon size={18} strokeWidth={1.75} className="relative" aria-hidden />
                      <span className="relative">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </div>
    </MotionConfig>
  );
}

/** When these numbers were read, and a way to read them again. */
function Refresh({ page }: { page: PageId }) {
  const { at, loading } = useAdminData(page);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <>
      {at > 0 && <span className="mr-1 hidden text-[13px] text-ink-muted md:inline">Updated {ago(at).toLowerCase()}</span>}
      <button type="button" className="adm-icon" aria-label="Refresh" title="Refresh" disabled={loading} onClick={refreshAdminData}>
        <RefreshCw size={17} className={loading ? "adm-spin" : ""} aria-hidden />
      </button>
    </>
  );
}
