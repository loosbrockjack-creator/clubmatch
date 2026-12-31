"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { STUDENT_STATUSES, type AdminStudent, type StudentStatus } from "@/lib/admin-types";
import { useAdminData } from "./data";
import { ago, date, int } from "./format";
import { Badge, Card, Details, Dropdown, Empty, ExpandRow, ExportButton, Filters, LoadError, Loading, PageHead, SearchField, STATUS } from "./ui";

const PAGE = 50;
const SORTS = [
  { value: "joined", label: "Newest first" },
  { value: "seen", label: "Last seen" },
] as const;

const GRID = "grid-cols-[minmax(0,1fr)_auto_16px] @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_110px_96px_96px_16px]";

export function StudentsPage() {
  const { data, error, reload } = useAdminData("students");
  const overview = useAdminData("overview");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StudentStatus | "all">("all");
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>("joined");
  const [limit, setLimit] = useState(PAGE);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = (data ?? []).filter(
      (s) =>
        (status === "all" || s.status === status) &&
        (!q || [s.name, s.email, s.major, ...s.officerOf].some((v) => v?.toLowerCase().includes(q))),
    );
    const seen = (s: AdminStudent) => (s.lastSeen ? Date.parse(s.lastSeen) : 0);
    // The server already sends newest first.
    return sort === "seen" ? found.sort((a, b) => seen(b) - seen(a)) : found;
  }, [data, query, status, sort]);

  return (
    <>
      <PageHead title="Students" sub="Everyone who signed up with an @iastate.edu email." tools={<ExportButton table="students" />} />
      {!data ? (
        error ? <LoadError message={error} onRetry={reload} /> : <Loading />
      ) : (
        <Card label="Students">
          <div className="mb-3 flex flex-col gap-3 @3xl:flex-row @3xl:items-center">
            <div className="min-w-0 flex-1">
              <Filters
                label="Status"
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setLimit(PAGE);
                }}
                options={[
                  { value: "all" as const, label: "All", count: data.length },
                  ...(["new", "active", "quiet", "unfinished"] satisfies (typeof STUDENT_STATUSES)[number][]).map((value) => ({
                    value,
                    label: STATUS[value].label,
                    title: STATUS[value].means,
                    count: data.filter((s) => s.status === value).length,
                  })),
                ]}
              />
            </div>
            <div className="flex gap-2">
              <SearchField
                label="Search students"
                placeholder="Name, email, major, club"
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  setLimit(PAGE);
                }}
              />
              <Dropdown label="Sort" value={sort} options={[...SORTS]} onChange={setSort} />
            </div>
          </div>
          {status !== "all" && <p className="mb-4 px-2 text-[13.5px] text-ink-muted">{STATUS[status].means}.</p>}
          {rows.length === 0 ? (
            <Empty title={data.length === 0 ? "No signups yet" : "No students match"}>
              {data.length === 0 ? "Students show up here the first time they sign in." : "Try a different search or status."}
            </Empty>
          ) : (
            <StudentList students={rows.slice(0, limit)} />
          )}
          {rows.length > limit && (
            <div className="mt-4 flex items-center justify-center gap-3 border-t border-line pt-4 text-[13.5px] text-ink-muted">
              Showing {int(limit)} of {int(rows.length)}
              <button type="button" className="adm-btn" onClick={() => setLimit(limit + PAGE)}>
                Show more
              </button>
            </div>
          )}
          {overview.data && !overview.data.lastSeenTracked && (
            <p className="mt-4 border-t border-line px-2 pt-4 text-[13px] text-ink-muted">
              Last seen is showing the last sign-in code, not the last visit. Run migration 0017 in Supabase to fix that.
            </p>
          )}
        </Card>
      )}
    </>
  );
}

/** Also used by the overview for the newest signups. */
export function StudentList({ students }: { students: AdminStudent[] }) {
  return (
    <div className="@container">
      <div aria-hidden className={`hidden gap-x-3 border-b border-line-strong px-2 pb-2.5 text-[13px] font-semibold text-ink-muted @3xl:grid ${GRID}`}>
        <span>Student</span>
        <span>Major</span>
        <span>Status</span>
        <span>Joined</span>
        <span>Last seen</span>
        <span />
      </div>
      <ul>
        {students.map((s) => (
          <ExpandRow
            key={s.id}
            grid={GRID}
            summary={
              <>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{s.name || "No name yet"}</span>
                  <span className="block truncate text-[13px] text-ink-muted">{s.email ?? "No email"}</span>
                  <span className="block truncate text-[13px] text-ink-muted @3xl:hidden">
                    Joined {ago(s.createdAt).toLowerCase()}, seen {ago(s.lastSeen).toLowerCase()}
                  </span>
                </span>
                <span className="hidden min-w-0 truncate text-ink-soft @3xl:block">{s.major || "Not set"}</span>
                <span>
                  <Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge>
                </span>
                <span className="adm-num hidden text-ink-soft @3xl:block">
                  <span className="sr-only">Joined </span>
                  {ago(s.createdAt)}
                </span>
                <span className="adm-num hidden text-ink-soft @3xl:block">
                  <span className="sr-only">Last seen </span>
                  {ago(s.lastSeen)}
                </span>
              </>
            }
          >
            <Details
              rows={[
                ["Major", s.major || "Not set"],
                ["Class year", s.classYear || "Not set"],
                ["Took the quiz", s.tookQuiz ? "Yes" : "No"],
                ["Profile", !s.onboarded ? "Not made" : s.visible ? "Public" : "Hidden"],
                ["Interested in", `${int(s.interests)} ${s.interests === 1 ? "club" : "clubs"}`],
                ["Saved", `${int(s.saves)} ${s.saves === 1 ? "club" : "clubs"}`],
                ["Joined", date(s.createdAt)],
                ["Last seen", s.lastSeen ? date(s.lastSeen) : "Never"],
                ...(s.officerOf.length > 0 ? ([["Officer of", s.officerOf.join(", ")]] as [string, string][]) : []),
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {s.onboarded && s.visible && (
                <Link href={`/students/${s.id}`} className="adm-pill">
                  View profile
                </Link>
              )}
              {s.email && (
                <a href={`mailto:${s.email}`} className="adm-pill">
                  Email
                </a>
              )}
            </div>
          </ExpandRow>
        ))}
      </ul>
    </div>
  );
}
