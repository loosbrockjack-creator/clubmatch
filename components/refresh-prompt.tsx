"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { newTermSince, termAt } from "@/lib/academic-calendar";
import { useStoredPreferences } from "@/lib/preferences";

/**
 * A small card, bottom corner, for students who answered the quiz in an earlier
 * semester. It shows once per Iowa State term (dismissing or following the link
 * both count) and never on pages where it would get in the way. It does not
 * cover the page or take focus.
 */

const SEEN_KEY = "clubmatch:refresh-seen:v1";

/** Pages that are the quiz itself, or tools that aren't for students. */
const QUIET_PREFIXES = ["/match", "/login", "/admin", "/manage"];

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readSeen(): string {
  try {
    return window.localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function markSeen(termId: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, termId);
  } catch {
    // Private browsing: it just comes back next visit, which is harmless.
  }
  for (const listener of listeners) listener();
}

export function RefreshPrompt() {
  const stored = useStoredPreferences();
  const pathname = usePathname();
  // "never" on the server, so nothing renders until the browser has checked.
  const seen = useSyncExternalStore(subscribe, readSeen, () => "never");

  if (!stored || !stored.completedAt || QUIET_PREFIXES.some((p) => pathname.startsWith(p))) return null;
  const now = new Date();
  const term = termAt(now);
  if (seen === term.id || !newTermSince(stored.completedAt, now)) return null;

  return (
    <aside
      aria-label="New semester"
      className="refresh-prompt fixed inset-x-3 bottom-3 z-40 overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_8px_28px_rgba(26,26,26,0.12)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[340px]"
    >
      <div className="relative h-[72px] w-full">
        <Image
          src="/artwork/prompts/new-semester-redbud.jpg"
          alt=""
          fill
          sizes="340px"
          className="object-cover"
        />
        <button
          type="button"
          onClick={() => markSeen(term.id)}
          aria-label="Dismiss"
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-ink-soft transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cardinal"
        >
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      </div>
      <div className="px-5 pb-5 pt-4">
        <p className="display text-[19px] leading-snug text-ink">It&apos;s a new semester.</p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">
          Your matches may have changed. It takes about a minute.
        </p>
        <Link
          href="/match"
          onClick={() => markSeen(term.id)}
          className="link-isu mt-3 inline-flex min-h-10 items-center text-[14px] font-semibold"
        >
          Update selections
        </Link>
      </div>
    </aside>
  );
}
