"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { CLUB_STANDINGS, type AdminClub, type AdminDemand, type ClubStanding } from "@/lib/admin-types";
import { useAdminData } from "./data";
import { ago, date, int, plural } from "./format";
import { Badge, Card, Details, Empty, ExpandRow, ExportButton, Filters, KpiStrip, LoadError, Loading, PageHead, STANDING } from "./ui";

type View = "claimed" | "unclaimed";

export function ClubsPage() {
  const [view, setView] = useState<View>("claimed");
  return (
    <>
      <PageHead
        title="Clubs"
        sub={
          view === "claimed"
            ? "Clubs with an approved officer, and how each one is doing."
            : "Clubs students are looking at that no officer has claimed yet, strongest first."
        }
        tools={<ExportButton key={view} table={view === "claimed" ? "clubs" : "demand"} />}
      />
      <div className="mb-3">
        <Filters
          label="Which clubs"
          value={view}
          onChange={setView}
          options={[
            { value: "claimed", label: "Claimed" },
            { value: "unclaimed", label: "Unclaimed" },
          ]}
        />
      </div>
      {view === "claimed" ? <Claimed /> : <Unclaimed />}
    </>
  );
}

const CLAIMED_GRID = "grid-cols-[minmax(0,1fr)_auto_16px] @3xl:grid-cols-[minmax(0,1fr)_110px_60px_70px_80px_120px_16px]";

const newest = (...times: (string | null)[]) =>
  times.filter((at): at is string => at !== null).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;

function Claimed() {
  const { data, error, reload } = useAdminData("clubs");
  const [standing, setStanding] = useState<ClubStanding | "all">("all");
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />;

  const real = data.filter((club) => !club.demo);
  const running = real.filter((club) => club.standing !== "lapsed");
  const count = (value: ClubStanding) => real.filter((club) => club.standing === value).length;
  const rows = standing === "all" ? data : data.filter((club) => club.standing === standing);

  return (
    <div className="grid gap-4">
      <KpiStrip
        items={[
          { label: "Claimed", value: running.length },
          { label: "Paying", value: real.filter((club) => club.paid).length, note: `of ${int(running.length)}` },
          { label: "Gone quiet", value: count("quiet") },
          { label: "Views, 30 days", value: real.reduce((sum, club) => sum + club.views30d, 0) },
        ]}
      />
      <Card i={1} label="Claimed clubs">
        {data.length === 0 ? (
          <Empty title="No clubs yet">Clubs show up here once you approve an officer&apos;s claim in your inbox.</Empty>
        ) : (
          <>
            <div className="mb-3">
              <Filters
                label="Standing"
                value={standing}
                onChange={setStanding}
                options={[
                  { value: "all" as const, label: "All", count: real.length },
                  ...CLUB_STANDINGS.filter((value) => count(value) > 0).map((value) => ({
                    value,
                    label: STANDING[value].label,
                    title: STANDING[value].means,
                    count: count(value),
                  })),
                ]}
              />
            </div>
            {standing !== "all" && <p className="mb-4 px-2 text-[13.5px] text-ink-muted">{STANDING[standing].means}.</p>}
            <div className="@container">
              <div aria-hidden className={`hidden gap-x-3 border-b border-line-strong px-2 pb-2.5 text-[13px] font-semibold text-ink-muted @3xl:grid ${CLAIMED_GRID}`}>
                <span>Club</span>
                <span>Standing</span>
                <span>Plan</span>
                <span className="text-right">Members</span>
                <span className="text-right">Views, 30d</span>
                <span className="pl-5">Last update</span>
                <span />
              </div>
              {rows.length === 0 ? (
                <Empty title="No clubs with that standing" />
              ) : (
                <ul>
                  {rows.map((club) => (
                    <ClaimedRow key={club.slug} club={club} />
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function ClaimedRow({ club }: { club: AdminClub }) {
  const { label, tone } = STANDING[club.standing];
  const plan = club.paid ? "Paid" : "Free";
  return (
    <ExpandRow
      grid={CLAIMED_GRID}
      summary={
        <>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{club.name}</span>
            {club.demo && <span className="block text-[13px] text-ink-muted">Demo club, not counted</span>}
            <span className="block truncate text-[13px] text-ink-muted @3xl:hidden">
              {plan}, {plural(club.members, "member")}, {plural(club.views30d, "view")}
            </span>
          </span>
          <span>
            <Badge tone={tone}>{label}</Badge>
          </span>
          <span className="hidden text-ink-soft @3xl:block">{plan}</span>
          <span className="adm-num hidden text-right text-ink-soft @3xl:block">{int(club.members)}</span>
          <span className="adm-num hidden text-right text-ink-soft @3xl:block">{int(club.views30d)}</span>
          <span className="adm-num hidden pl-5 text-ink-soft @3xl:block">{ago(newest(club.lastEventAt, club.profileUpdatedAt))}</span>
        </>
      }
    >
      <Details
        rows={[
          ["Officers", int(club.officers)],
          ["Newly interested, 30 days", int(club.interests30d)],
          ["Last event added", ago(club.lastEventAt)],
          ["Profile edited", ago(club.profileUpdatedAt)],
          ["Claimed", date(club.createdAt)],
          ...(club.paid
            ? ([
                [club.standing === "canceling" ? "Ends" : "Renews", club.periodEnd ? date(club.periodEnd) : "Not set"],
                ...(club.payerGone ? [["Paying officer", "Deleted their account"]] : []),
              ] as [string, string][])
            : []),
        ]}
      />
      <div className="mt-4">
        <Link href={`/clubs/${club.slug}`} className="adm-pill">
          View club page
        </Link>
      </div>
    </ExpandRow>
  );
}

/* ---------- Unclaimed ---------- */

function pitchLine(row: AdminDemand) {
  const parts = [];
  if (row.interests > 0) parts.push(`${row.interests} ${row.interests === 1 ? "student has" : "students have"} said they're interested`);
  if (row.saves > 0) parts.push(`${row.saves} saved it`);
  if (row.views30d > 0) parts.push(`the page was opened ${plural(row.views30d, "time")} in the last 30 days`);
  return parts.length
    ? `On ClubMatch, ${row.name} is getting attention: ${parts.join(", ")}. Claim the page to see who and reach them.`
    : `${row.name} is listed on ClubMatch. Claim the page to see who's finding you.`;
}

const UNCLAIMED_GRID = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 @3xl:grid-cols-[minmax(0,1fr)_90px_70px_90px_124px_104px]";

function Unclaimed() {
  const { data, error, reload } = useAdminData("demand");
  const [copied, setCopied] = useState<string | null>(null);
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />;

  async function copy(row: AdminDemand) {
    try {
      await navigator.clipboard.writeText(pitchLine(row));
      setCopied(row.slug);
      window.setTimeout(() => setCopied((now) => (now === row.slug ? null : now)), 1800);
    } catch {
      setCopied(null);
    }
  }

  return (
    <Card label="Unclaimed clubs">
      {data.length === 0 ? (
        <Empty title="Nothing to go on yet">Clubs show up here once students view, save, or mark interest in them.</Empty>
      ) : (
        <div className="@container">
          <div aria-hidden className={`hidden! border-b border-line-strong px-2 pb-2.5 text-[13px] font-semibold text-ink-muted @3xl:grid! ${UNCLAIMED_GRID}`}>
            <span>Club</span>
            <span className="text-right">Interested</span>
            <span className="text-right">Saved</span>
            <span className="text-right">Views, 30d</span>
            <span className="text-right">Claim page, 30d</span>
            <span />
          </div>
          <ul>
            {data.map((row) => (
              <li key={row.slug} className={`border-t border-line px-2 py-3 text-[14px] first:border-t-0 ${UNCLAIMED_GRID}`}>
                <span className="min-w-0">
                  <Link href={`/clubs/${row.slug}`} className="block truncate font-semibold hover:text-cardinal">
                    {row.name}
                  </Link>
                  <span className="adm-num block truncate text-[13px] text-ink-muted @3xl:hidden">
                    {int(row.interests)} interested, {int(row.saves)} saved, {plural(row.views30d, "view")}
                  </span>
                  {(row.pendingClaim || row.claimViews30d > 0) && (
                    <span className="mt-1 block">
                      {row.pendingClaim ? <Badge tone="good">Claim in your inbox</Badge> : <Badge tone="warn">Someone opened the claim page</Badge>}
                    </span>
                  )}
                </span>
                <span className="adm-num hidden text-right @3xl:block">{int(row.interests)}</span>
                <span className="adm-num hidden text-right text-ink-soft @3xl:block">{int(row.saves)}</span>
                <span className="adm-num hidden text-right text-ink-soft @3xl:block">{int(row.views30d)}</span>
                <span className="adm-num hidden text-right text-ink-soft @3xl:block">{int(row.claimViews30d)}</span>
                <button type="button" className="adm-pill justify-self-end" onClick={() => void copy(row)} aria-label={`Copy a pitch for ${row.name}`}>
                  {copied === row.slug ? <Check size={14} strokeWidth={2.2} aria-hidden /> : <Copy size={14} aria-hidden />}
                  {copied === row.slug ? "Copied" : "Pitch"}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-line px-2 pt-4 text-[13px] text-ink-muted">
            Views include signed-out visitors, so treat them as a rough signal. Interested and saved are real students.
          </p>
        </div>
      )}
    </Card>
  );
}
