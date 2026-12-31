"use client";

/** Dashboard building blocks, adapted from Kestrel by Code and Chill (MIT). See admin.css. */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Download, Search } from "lucide-react";
import type { ClubStanding, Exportable, StudentStatus } from "@/lib/admin-types";
import { getSupabase } from "@/lib/supabase";
import { int } from "./format";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Cards settle in reading order when a page opens. */
export function Card({ i = 0, className = "", label, children }: { i?: number; className?: string; label: string; children: ReactNode }) {
  return (
    <motion.section
      aria-label={label}
      className={`adm-card ${className}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: i * 0.04, ease: EASE }}
    >
      {children}
    </motion.section>
  );
}

export function CardHead({ title, sub, tools }: { title: string; sub?: string; tools?: ReactNode }) {
  return (
    <div className="mb-4 flex min-h-8 items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="display text-[20px] leading-7">{title}</h2>
        {sub && <p className="mt-0.5 text-[13.5px] text-ink-muted">{sub}</p>}
      </div>
      {tools && <div className="flex flex-none items-center gap-1.5">{tools}</div>}
    </div>
  );
}

export function PageHead({ title, sub, tools }: { title: string; sub?: ReactNode; tools?: ReactNode }) {
  // With no line under it, the title shares its row with the tools even on a phone.
  const layout = sub ? "flex-col gap-4 sm:flex-row sm:items-end" : "items-center gap-3";
  return (
    <div className={`flex justify-between px-1 pb-5 pt-2 ${layout}`}>
      <div className="min-w-0">
        <h1 className="display text-[30px] leading-tight sm:text-[36px]">{title}</h1>
        {sub && <p className="mt-1 max-w-[62ch] text-ink-soft">{sub}</p>}
      </div>
      {tools && <div className="flex flex-none items-center gap-2">{tools}</div>}
    </div>
  );
}

function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const controls = animate(shown.current, value, {
      duration: reduce ? 0 : 0.7,
      ease: EASE,
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = format(v);
      },
    });
    return () => controls.stop();
  }, [value, format, reduce]);
  return <span ref={ref}>{format(0)}</span>;
}

export type Kpi = {
  label: string;
  /** Null while it loads or when it can't be known. */
  value: number | null;
  format?: (value: number) => string;
  /** Only for a change that history can prove. */
  delta?: { text: string; up: boolean } | null;
  note?: string;
};

export function KpiStrip({ items, i = 0 }: { items: Kpi[]; i?: number }) {
  const cols = items.length > 4 ? "grid-cols-2 @2xl:grid-cols-3" : "grid-cols-2 @2xl:grid-cols-4";
  return (
    <Card i={i} label="Key numbers" className="p-2.5!">
      <div className="@container">
        <dl className={`grid gap-px overflow-hidden rounded-[10px] bg-line ${cols}`}>
          {items.map((item) => (
            <div key={item.label} className="flex min-w-0 flex-col gap-1 bg-surface px-4 py-3">
              <dt className="truncate text-[14px] font-medium text-ink-soft">{item.label}</dt>
              <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <strong className="adm-num display text-[27px] leading-tight">
                  {item.value === null ? (
                    <span aria-label="Not available">&ndash;</span>
                  ) : (
                    <CountUp value={item.value} format={item.format ?? int} />
                  )}
                </strong>
                {item.delta && (
                  <span
                    className="adm-num inline-flex items-center gap-px text-[13px] font-semibold"
                    style={{ color: item.delta.up ? "var(--adm-good)" : "var(--adm-bad)" }}
                  >
                    {item.delta.up ? <ArrowUp size={12} strokeWidth={2.4} aria-hidden /> : <ArrowDown size={12} strokeWidth={2.4} aria-hidden />}
                    {item.delta.text}
                  </span>
                )}
                {item.note && <span className="text-[13px] text-ink-muted">{item.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

export function Badge({ tone, children }: { tone?: "good" | "warn" | "bad" | "plain"; children: ReactNode }) {
  return (
    <span className="adm-badge" data-tone={tone}>
      {children}
    </span>
  );
}

type Tone = "good" | "warn" | "bad" | undefined;

export const STATUS: Record<StudentStatus, { label: string; tone: Tone; means: string }> = {
  new: { label: "New", tone: "good", means: "Joined in the last 7 days" },
  active: { label: "Active", tone: "good", means: "Seen in the last 30 days" },
  quiet: { label: "Quiet", tone: "warn", means: "Not seen in 30 days" },
  unfinished: { label: "Unfinished", tone: undefined, means: "Signed up but never made a profile" },
};

export const STANDING: Record<ClubStanding, { label: string; tone: Tone; means: string }> = {
  active: { label: "Active", tone: "good", means: "New event or profile edit in the last 30 days" },
  quiet: { label: "Quiet", tone: "warn", means: "No event or profile edit in 30 days" },
  past_due: { label: "Past due", tone: "bad", means: "Their last payment failed" },
  canceling: { label: "Canceling", tone: "warn", means: "Ends when the paid period does" },
  lapsed: { label: "Lapsed", tone: undefined, means: "No longer running their page" },
};

export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  icon?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      setOpen(false);
      wrap.current?.querySelector("button")?.focus();
    }
    if (event.key === "Tab") setOpen(false);
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  }

  return (
    <div ref={wrap} className="relative inline-flex" onKeyDown={onKeyDown}>
      <button
        type="button"
        className="adm-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {icon}
        <span className="sr-only">{label}: </span>
        {options.find((option) => option.value === value)?.label}
        <ChevronDown size={14} className="adm-chev text-ink-muted" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label={label}
            className="adm-menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.18, ease: EASE }}
          >
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={option.value === value}
                className="adm-item"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                  wrap.current?.querySelector("button")?.focus();
                }}
              >
                {option.label}
                {option.value === value && <Check size={15} strokeWidth={2.4} className="text-cardinal" aria-hidden />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Filters<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number; title?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="adm-noscroll -mx-1 flex gap-1.5 overflow-x-auto p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="adm-pill"
          aria-pressed={option.value === value}
          title={option.title}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span className="adm-num opacity-75">{int(option.count)}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="relative block w-full md:w-72">
      <span className="sr-only">{label}</span>
      <Search size={15} strokeWidth={2} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="adm-field" />
    </label>
  );
}

export function ExportButton({ table }: { table: Exportable }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  async function download() {
    setState("busy");
    try {
      const session = (await getSupabase()?.auth.getSession())?.data.session;
      const res = await fetch(`/api/admin/${table}?format=csv`, {
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `clubmatch-${table}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setState("idle");
    } catch {
      setState("failed");
    }
  }
  return (
    <button type="button" className="adm-btn" disabled={state === "busy"} onClick={() => void download()}>
      <Download size={15} aria-hidden />
      {state === "busy" ? "Exporting" : state === "failed" ? "Retry CSV" : "Export CSV"}
    </button>
  );
}

/** A row that opens to show more. `summary` is laid out by the caller's grid. */
export function ExpandRow({ summary, grid, children }: { summary: ReactNode; grid: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`adm-row grid w-full items-center gap-x-3 gap-y-1 rounded-[10px] px-2 py-3 text-left text-[14px] ${grid}`}
      >
        {summary}
        <ChevronDown size={16} className="adm-chev justify-self-end text-ink-muted" aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            <div className="mx-2 mb-3 mt-1 rounded-[12px] bg-muted px-4 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] @2xl:grid-cols-4">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] text-ink-muted">{label}</dt>
          <dd className="adm-num mt-0.5 break-words font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Label, share bar, and value. One color: the bar's length already says how much. */
export function Bars({ rows, max }: { rows: { label: string; value: number; note?: string }[]; max: number }) {
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className="truncate text-ink-soft">{row.label}</span>
            <span className="adm-num flex-none font-semibold">
              {int(row.value)}
              {row.note && <span className="ml-1.5 font-normal text-ink-muted">{row.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted-deep" aria-hidden>
            <motion.div
              className="h-full origin-left rounded-full bg-cardinal"
              style={{ width: `${max === 0 ? 0 : (row.value / max) * 100}%` }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="display text-[20px]">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-ink-soft">{children}</div>}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="adm-card py-12! text-center">
      <p className="text-ink-soft">{message}</p>
      <button type="button" onClick={onRetry} className="adm-btn mt-5">
        Try again
      </button>
    </div>
  );
}

export function Loading() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading">
      <div className="adm-bone h-24" />
      <div className="adm-bone h-80" />
    </div>
  );
}
