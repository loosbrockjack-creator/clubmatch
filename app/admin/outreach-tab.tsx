"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Mail, Search, Send } from "lucide-react";
import { apiFetch } from "@/lib/club-client";
import { EmptyState, PanelError, PanelSkeleton, SectionTitle, usePanelData } from "@/app/manage/[slug]/shared";
import {
  DEFAULT_TEMPLATE,
  fillTemplate,
  mailtoLink,
  OUTREACH_STATUSES,
  outlookLink,
  STATUS_LABEL,
  withOptOut,
  type OutlookFlavor,
  type OutreachContact,
  type OutreachStatus,
  type Template,
} from "@/lib/outreach";

const CLUBS_PER_PAGE = 20;
const MAX_SEND = 25;
const TEMPLATE_KEY = "clubmatch:outreach-template";
const FLAVOR_KEY = "clubmatch:outreach-outlook";

const TONE: Record<OutreachStatus, string> = {
  new: "border-line bg-muted text-ink-soft",
  contacted: "border-gold-deep/40 bg-gold-tint text-[#7a5a10]",
  replied: "border-[#cfe6d6] bg-[#f1f8f3] text-[#1f6b3a]",
  joined: "border-[#cfe6d6] bg-[#f1f8f3] text-[#1f6b3a]",
  not_interested: "border-line bg-muted text-ink-muted",
  opted_out: "border-cardinal/25 bg-cardinal-tint text-cardinal-dark",
};

const fullName = (c: OutreachContact) => [c.firstName, c.lastName].filter(Boolean).join(" ") || "No name";
const GROUP = { firstName: "", role: "officer" } as const;

export function OutreachTab() {
  const { data, setData, error, reload } = usePanelData<OutreachContact[]>("/api/admin/outreach");
  const [template, setTemplate] = useState<Template>(DEFAULT_TEMPLATE);
  const [flavor, setFlavor] = useState<OutlookFlavor>("work");
  const [query, setQuery] = useState("");
  const [college, setCollege] = useState("");
  const [status, setStatus] = useState<"all" | OutreachStatus>("all");
  const [keyOnly, setKeyOnly] = useState(true);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TEMPLATE_KEY);
      if (saved) setTemplate({ ...DEFAULT_TEMPLATE, ...(JSON.parse(saved) as Partial<Template>) });
      if (localStorage.getItem(FLAVOR_KEY) === "personal") setFlavor("personal");
    } catch {
      /* private mode: keep defaults */
    }
  }, []);

  function editTemplate(next: Template) {
    setTemplate(next);
    try {
      localStorage.setItem(TEMPLATE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  function pickFlavor(next: OutlookFlavor) {
    setFlavor(next);
    try {
      localStorage.setItem(FLAVOR_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const colleges = useMemo(() => [...new Set((data ?? []).map((c) => c.college).filter((v): v is string => !!v))].sort(), [data]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byClub = new Map<string, OutreachContact[]>();
    for (const c of data ?? []) {
      if (keyOnly && !c.keyOfficer) continue;
      if (college && c.college !== college) continue;
      if (status !== "all" && c.status !== status) continue;
      if (q && ![c.club, c.firstName, c.lastName, c.email, c.role].some((v) => v?.toLowerCase().includes(q))) continue;
      byClub.set(c.club, [...(byClub.get(c.club) ?? []), c]);
    }
    return [...byClub.entries()];
  }, [data, query, college, status, keyOnly]);

  if (error) return <PanelError message={error} onRetry={() => void reload()} />;
  if (!data) return <PanelSkeleton />;

  const pages = Math.max(1, Math.ceil(groups.length / CLUBS_PER_PAGE));
  const shown = groups.slice(page * CLUBS_PER_PAGE, (page + 1) * CLUBS_PER_PAGE);
  const counts = OUTREACH_STATUSES.map((s) => [s, data.filter((c) => c.status === s).length] as const);

  function patch(ids: string[], next: Partial<OutreachContact>) {
    const set = new Set(ids);
    setData((rows) => (rows ?? []).map((c) => (set.has(c.id) ? { ...c, ...next } : c)));
  }

  function markContacted(ids: string[]) {
    const now = new Date().toISOString();
    const set = new Set(ids);
    setData((rows) =>
      (rows ?? []).map((c) =>
        set.has(c.id) ? { ...c, lastContactedAt: now, status: c.status === "new" ? "contacted" : c.status } : c,
      ),
    );
  }

  /** Open a compose window with the addresses and message already filled in. */
  function compose(via: "outlook" | "mailto", people: OutreachContact[]) {
    const first = people[0];
    const who = people.length === 1 ? first : { ...GROUP, club: first.club, college: first.college };
    const subject = fillTemplate(template.subject, who);
    const body = withOptOut(fillTemplate(template.body, who));
    const to = people.map((c) => c.email);
    if (via === "outlook") window.open(outlookLink(to, subject, body, flavor), "_blank", "noopener");
    else window.location.href = mailtoLink(to, subject, body);
    for (const person of people) void apiFetch("/api/admin/outreach", { method: "POST", body: JSON.stringify({ action: "log", id: person.id, channel: via, subject }) });
    markContacted(people.map((c) => c.id));
  }

  async function sendFromApp(people: OutreachContact[]) {
    const ok = window.confirm(
      `Send ${people.length} ${people.length === 1 ? "email" : "separate emails"} from ClubMatch now? Replies go to your inbox.`,
    );
    if (!ok) return;
    setSending(true);
    setNote(null);
    const res = await apiFetch<{ results: { id: string; ok: boolean; reason?: string }[] }>("/api/admin/outreach", {
      method: "POST",
      body: JSON.stringify({ action: "send", ids: people.map((c) => c.id), subject: template.subject, body: template.body }),
    });
    setSending(false);
    if (!res.data) {
      setNote({ tone: "bad", text: res.error ?? "Couldn't send." });
      return;
    }
    const sent = res.data.results.filter((r) => r.ok).map((r) => r.id);
    const failed = res.data.results.filter((r) => !r.ok);
    markContacted(sent);
    setPicked(new Set());
    setNote(
      failed.length === 0
        ? { tone: "ok", text: `Sent ${sent.length}.` }
        : { tone: "bad", text: `Sent ${sent.length}, ${failed.length} failed: ${failed[0].reason}` },
    );
  }

  async function setStatusOf(c: OutreachContact, next: OutreachStatus) {
    patch([c.id], { status: next });
    const res = await apiFetch("/api/admin/outreach", { method: "POST", body: JSON.stringify({ action: "update", id: c.id, status: next }) });
    if (res.error) {
      patch([c.id], { status: c.status });
      setNote({ tone: "bad", text: res.error });
    }
  }

  async function copy(email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(email);
      setTimeout(() => setCopied((v) => (v === email ? null : v)), 1500);
    } catch {
      setNote({ tone: "bad", text: "Couldn't copy. Select the address instead." });
    }
  }

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const pickedPeople = data.filter((c) => picked.has(c.id));

  if (data.length === 0) {
    return (
      <div>
        <SectionTitle title="Outreach" intro="Iowa State club exec contacts, with one click to email them." />
        <EmptyState title="No contacts loaded yet">
          Run migration 0016, then <code>node active/execution/scripts/load-outreach-contacts.mjs --production</code>.
        </EmptyState>
      </div>
    );
  }

  return (
    <div>
      <SectionTitle
        title="Outreach"
        intro="Iowa State club exec contacts. Open Outlook with their address, your subject and your message already filled in, or send straight from ClubMatch. Opening Outlook marks them as contacted."
      />

      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Pipeline">
        {counts.map(([s, n]) => (
          <span key={s} className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[12.5px] font-semibold ${TONE[s]}`}>
            {STATUS_LABEL[s]} <span className="tabular-nums">{n.toLocaleString()}</span>
          </span>
        ))}
      </div>

      <details className="card mb-5" open>
        <summary className="cursor-pointer px-5 py-3.5 text-[14.5px] font-semibold text-ink">Your message</summary>
        <div className="space-y-3 border-t border-line px-5 py-4">
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-ink-muted">Subject</span>
            <input value={template.subject} onChange={(e) => editTemplate({ ...template, subject: e.target.value })} className="field h-10 w-full" maxLength={300} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[13px] font-medium text-ink-muted">Message</span>
            <textarea value={template.body} onChange={(e) => editTemplate({ ...template, body: e.target.value })} rows={9} maxLength={5000} className="field w-full py-2.5 leading-relaxed" />
          </label>
          <div className="flex flex-col gap-2 text-[13px] text-ink-muted sm:flex-row sm:items-center sm:justify-between">
            <p>
              Fills in <code>{"{first_name}"}</code> <code>{"{club}"}</code> <code>{"{role}"}</code> <code>{"{college}"}</code>. An opt out line is added to every email.
            </p>
            <div role="group" aria-label="Which Outlook" className="flex shrink-0 gap-1.5">
              {([["work", "Outlook (work or school)"], ["personal", "Outlook.com"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={flavor === value} onClick={() => pickFlavor(value)} className={`chip transition-colors ${flavor === value ? "border-cardinal bg-cardinal-tint text-cardinal" : "hover:border-line-strong hover:bg-muted-deep"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </details>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-72">
          <span className="sr-only">Search clubs and people</span>
          <Search size={15} strokeWidth={2} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder="Club, name, email" className="field h-10 w-full pl-9" />
        </label>
        <select aria-label="College" value={college} onChange={(e) => { setCollege(e.target.value); setPage(0); }} className="field h-10 lg:w-64">
          <option value="">All colleges</option>
          {colleges.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value as "all" | OutreachStatus); setPage(0); }} className="field h-10 lg:w-44">
          <option value="all">Any status</option>
          {OUTREACH_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <label className="flex items-center gap-2 text-[14px] text-ink-soft">
          <input type="checkbox" checked={keyOnly} onChange={(e) => { setKeyOnly(e.target.checked); setPage(0); }} className="h-4 w-4 accent-cardinal" />
          Key officers only
        </label>
      </div>

      {note && (
        <p role="status" className={`mb-4 text-[14px] font-medium ${note.tone === "ok" ? "text-[#1f6b3a]" : "text-cardinal-dark"}`}>{note.text}</p>
      )}

      {picked.size > 0 && (
        <div className="sticky top-[124px] z-20 mb-4 flex flex-wrap items-center gap-2 rounded-[12px] border border-line-strong bg-white px-4 py-3 shadow-sm">
          <span className="text-[14px] font-semibold text-ink">{picked.size} selected</span>
          <button type="button" className="btn btn-secondary h-9 gap-1.5 px-3 text-[13.5px]" onClick={() => compose("outlook", pickedPeople)}>
            <ExternalLink size={14} aria-hidden /> One Outlook email to all
          </button>
          <button type="button" disabled={sending || picked.size > MAX_SEND} className="btn btn-primary h-9 gap-1.5 px-3 text-[13.5px]" onClick={() => void sendFromApp(pickedPeople)}>
            <Send size={14} aria-hidden /> {sending ? "Sending" : "Send each from ClubMatch"}
          </button>
          {picked.size > MAX_SEND && <span className="text-[13px] text-cardinal-dark">Max {MAX_SEND} at a time.</span>}
          <button type="button" className="ml-auto text-[13.5px] font-semibold text-ink-muted hover:text-ink" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState title="No contacts match">Try a different search or filter.</EmptyState>
      ) : (
        <div className="space-y-4">
          {shown.map(([club, people]) => {
            const reachable = people.filter((c) => c.status !== "opted_out" && c.status !== "not_interested");
            return (
              <section key={club} className="card overflow-hidden">
                <header className="flex flex-col gap-2 border-b border-line bg-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <h3 className="truncate text-[15.5px] font-semibold text-ink">{club}</h3>
                    <p className="truncate text-[12.5px] text-ink-muted">{people[0].college ?? "No college listed"} · {people.length} {people.length === 1 ? "person" : "people"}</p>
                  </div>
                  {reachable.length > 1 && (
                    <button type="button" className="btn btn-secondary h-8 shrink-0 gap-1.5 px-2.5 text-[13px]" onClick={() => compose("outlook", reachable)}>
                      <Mail size={13} aria-hidden /> Email all {reachable.length} in Outlook
                    </button>
                  )}
                </header>
                <ul className="divide-y divide-line">
                  {people.map((c) => (
                    <li key={c.id} className="flex flex-col gap-2 px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-4">
                      <label className="flex min-w-0 flex-1 items-start gap-3">
                        <input type="checkbox" checked={picked.has(c.id)} onChange={() => toggle(c.id)} className="mt-1 h-4 w-4 shrink-0 accent-cardinal" aria-label={`Select ${fullName(c)}`} />
                        <span className="min-w-0">
                          <span className="block truncate text-[14.5px] font-semibold text-ink">{fullName(c)} <span className="font-normal text-ink-muted">{c.role ? `· ${c.role}` : ""}</span></span>
                          <span className="block truncate text-[13px] text-ink-muted">{c.email}</span>
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5 pl-7 lg:pl-0">
                        <select aria-label={`Status for ${fullName(c)}`} value={c.status} onChange={(e) => void setStatusOf(c, e.target.value as OutreachStatus)} className={`h-8 rounded-[6px] border px-1.5 text-[12.5px] font-semibold ${TONE[c.status]}`}>
                          {OUTREACH_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </select>
                        <button type="button" disabled={c.status === "opted_out"} className="btn btn-secondary h-8 gap-1.5 px-2.5 text-[13px]" onClick={() => compose("outlook", [c])}>
                          <ExternalLink size={13} aria-hidden /> Outlook
                        </button>
                        <button type="button" disabled={sending || c.status === "opted_out"} className="btn btn-secondary h-8 gap-1.5 px-2.5 text-[13px]" onClick={() => void sendFromApp([c])}>
                          <Send size={13} aria-hidden /> Send
                        </button>
                        <button type="button" className="btn btn-secondary h-8 w-8 px-0" onClick={() => void copy(c.email)} aria-label={`Copy ${c.email}`}>
                          {copied === c.email ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-between text-[14px] text-ink-soft">
          <span>{groups.length} clubs · page {page + 1} of {pages}</span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary h-9 px-3" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button type="button" className="btn btn-secondary h-9 px-3" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
