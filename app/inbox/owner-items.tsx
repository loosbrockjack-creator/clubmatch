"use client";

import { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Check, Flag, X } from "lucide-react";
import type { OwnerClaim, OwnerReport } from "@/lib/admin-types";
import { apiFetch, refreshOwnerInbox, useOwnerInbox } from "@/lib/club-client";

/** Only the owner sees this: claims to decide and reported profiles, above their messages. */
export function OwnerItems({ userId }: { userId: string }) {
  const inbox = useOwnerInbox();
  if (!inbox) return null;
  const count = inbox.claims.length + inbox.reports.length;
  if (count === 0) return null;
  const done = () => void refreshOwnerInbox(userId);

  return (
    <section aria-labelledby="needs-you" className="shell max-w-3xl pt-10">
      <h2 id="needs-you" className="mb-4 text-[14px] font-semibold text-ink">
        Needs you ({count})
      </h2>
      <ul className="space-y-3">
        {inbox.claims.map((claim) => (
          <ClaimItem key={claim.id} claim={claim} onDone={done} />
        ))}
        {inbox.reports.map((report) => (
          <ReportItem key={report.id} report={report} onDone={done} />
        ))}
      </ul>
    </section>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const small = "btn h-11 gap-1.5 px-4 text-[14px] sm:h-10";

function ClaimItem({ claim, onDone }: { claim: OwnerClaim; onDone: () => void }) {
  const [confirm, setConfirm] = useState<"approved" | "rejected" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/admin/claims", {
      method: "POST",
      body: JSON.stringify({ id: claim.id, decision }),
    });
    setBusy(false);
    setConfirm(null);
    if (res.error) setError(res.error);
    // Decided somewhere else, like the email link: reload so it drops off the list.
    if (res.data || res.status === 409) onDone();
  }

  return (
    <li className="card px-5 py-5" data-owner-claim={claim.id}>
      <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        <BadgeCheck size={14} strokeWidth={1.75} aria-hidden />
        Club claim · {day(claim.createdAt)}
      </p>
      <p className="mt-1 text-[15.5px] font-bold leading-snug text-ink">
        <Link href={`/clubs/${claim.clubSlug}`} className="hover:text-cardinal">
          {claim.clubName}
        </Link>
      </p>
      <p className="mt-1 break-words text-[14.5px] text-ink-soft">
        {claim.role}, {claim.email}
      </p>
      {claim.note && <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">&ldquo;{claim.note}&rdquo;</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {confirm ? (
          <>
            <button type="button" disabled={busy} onClick={() => void decide(confirm)} className={`${small} btn-primary`}>
              {busy ? "Saving" : confirm === "approved" ? "Yes, approve and email them" : "Yes, reject and email them"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirm(null)} className={`${small} btn-secondary`}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setConfirm("approved")} className={`${small} btn-primary`}>
              <Check size={15} strokeWidth={2.25} aria-hidden />
              Approve
            </button>
            <button type="button" onClick={() => setConfirm("rejected")} className={`${small} btn-secondary`}>
              <X size={15} strokeWidth={2.25} aria-hidden />
              Reject
            </button>
          </>
        )}
      </div>
      <ItemError message={error} />
    </li>
  );
}

function ReportItem({ report, onDone }: { report: OwnerReport; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resolve() {
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/owner-inbox", { method: "POST", body: JSON.stringify({ reportId: report.id }) });
    setBusy(false);
    if (res.data) onDone();
    else setError(res.error);
  }

  return (
    <li className="card px-5 py-5" data-owner-report={report.id}>
      <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
        <Flag size={14} strokeWidth={1.75} aria-hidden />
        Reported profile · {day(report.createdAt)}
      </p>
      <p className="mt-1 text-[15.5px] font-bold leading-snug text-ink">{report.target.name || "No name"}</p>
      <p className="mt-1 break-words text-[14.5px] leading-relaxed text-ink-soft">&ldquo;{report.reason}&rdquo;</p>
      <p className="mt-2 break-words text-[13px] text-ink-muted">
        {report.target.email ?? "No email"}. Reported by {report.reporter.name || "someone with no name"} (
        {report.reporter.email ?? "no email"}).
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/students/${report.target.id}`} className={`${small} btn-secondary`}>
          View profile
        </Link>
        <button type="button" disabled={busy} onClick={() => void resolve()} className={`${small} btn-secondary`}>
          <Check size={15} strokeWidth={2.25} aria-hidden />
          {busy ? "Saving" : "Mark handled"}
        </button>
      </div>
      <ItemError message={error} />
    </li>
  );
}

function ItemError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 text-[14px] font-medium text-cardinal">
      {message}
    </p>
  );
}
