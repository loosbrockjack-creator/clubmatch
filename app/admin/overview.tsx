"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Check } from "lucide-react";
import type { AdminOverview, AdminRevenue } from "@/lib/admin-types";
import { DataTable, Legend, LineChart, TableToggle, type Series } from "./charts";
import { useAdminData } from "./data";
import { ago, dayLabel, int, money, pct, plural } from "./format";
import { StudentList } from "./students";
import { Bars, Card, CardHead, Dropdown, Empty, KpiStrip, LoadError, Loading, PageHead } from "./ui";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last year" },
] as const;
type Range = (typeof RANGES)[number]["value"];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const running = (values: number[]) => {
  let total = 0;
  return values.map((value) => (total += value));
};

export function OverviewPage() {
  const { data, error, reload } = useAdminData("overview");
  const revenue = useAdminData("revenue");
  const [range, setRange] = useState<Range>("30");
  if (!data) return error ? <LoadError message={error} onRetry={reload} /> : <Loading />;
  const span = Number(range);

  return (
    <>
      <PageHead
        title="Overview"
        sub="Who's signing up, which clubs are running, and what's coming in."
        tools={
          <Dropdown label="Date range" value={range} options={[...RANGES]} onChange={setRange} icon={<Calendar size={15} className="text-ink-muted" aria-hidden />} />
        }
      />
      <div className="grid gap-4 @5xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 content-start gap-4">
          <Numbers data={data} revenue={revenue.data} span={span} />
          <Growth data={data} span={span} />
          <Card i={2} label="Newest students">
            <CardHead title="Newest students" tools={<Link href="/admin?tab=students" className="adm-pill">See all</Link>} />
            {data.newest.length === 0 ? (
              <Empty title="No signups yet">Students show up here the first time they sign in.</Empty>
            ) : (
              <StudentList students={data.newest} />
            )}
          </Card>
        </div>
        <aside aria-label="At a glance" className="grid min-w-0 content-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-1">
          <NeedsYou data={data} />
          <Card i={2} label="Signup steps">
            <CardHead title="Signup steps" sub="How far students get, all time" />
            <Bars
              max={data.students.total}
              rows={[
                ["Signed up", data.students.total],
                ["Made a profile", data.students.onboarded],
                ["Took the quiz", data.students.tookQuiz],
                ["Interested in a club", data.students.interested],
              ].map(([label, value], i) => ({
                label: label as string,
                value: value as number,
                note: i === 0 ? undefined : pct(value as number, data.students.total),
              }))}
            />
          </Card>
          <Card i={3} label="Top majors" className="@2xl:col-span-2 @5xl:col-span-1">
            <CardHead title="Top majors" />
            {data.majors.length === 0 ? (
              <p className="text-[14px] text-ink-muted">No majors entered yet.</p>
            ) : (
              <Bars max={data.majors[0].count} rows={data.majors.map((row) => ({ label: row.label, value: row.count }))} />
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}

function Numbers({ data, revenue, span }: { data: AdminOverview; revenue: AdminRevenue | null; span: number }) {
  const signups = sum(data.daily.signups.slice(-span));
  // Only compare when the period before this one is fully in view and not empty.
  const before = data.days.length >= span * 2 ? sum(data.daily.signups.slice(-span * 2, -span)) : 0;
  const change = before > 0 ? Math.round(((signups - before) / before) * 100) : null;
  const newClubs = sum(data.daily.clubs.slice(-span));
  const collected =
    revenue?.state === "ready" ? sum(data.days.slice(-span).map((day) => revenue.days[day] ?? 0)) : null;

  return (
    <KpiStrip
      items={[
        { label: "Students", value: data.students.total },
        {
          label: data.lastSeenTracked ? "Active, last 30 days" : "Signed in, last 30 days",
          value: data.students.active30d,
          note: `${pct(data.students.active30d, data.students.total)} of students`,
        },
        {
          label: "New signups",
          value: signups,
          delta: change === null || change === 0 ? null : { text: `${int(Math.abs(change))}%`, up: change > 0 },
        },
        {
          label: "Claimed clubs",
          value: data.clubs.claimed,
          delta: newClubs > 0 ? { text: `${int(newClubs)} new`, up: true } : null,
        },
        { label: "Paying clubs", value: data.clubs.paying, note: `of ${int(data.clubs.claimed)}` },
        {
          label: "Collected",
          value: collected,
          format: money,
          note: revenue?.state === "ready" && revenue.test ? "test payments" : undefined,
        },
      ]}
    />
  );
}

function Growth({ data, span }: { data: AdminOverview; span: number }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [table, setTable] = useState(false);
  const days = useMemo(() => data.days.slice(-span), [data.days, span]);
  const series = useMemo<Series[]>(
    () => [
      { key: "signups", name: "Signups", color: "var(--color-cardinal)", values: running(data.daily.signups.slice(-span)) },
      { key: "interests", name: "Interest in clubs", color: "var(--adm-s2)", values: running(data.daily.interests.slice(-span)) },
      { key: "saves", name: "Clubs saved", color: "var(--adm-s3)", values: running(data.daily.saves.slice(-span)) },
    ],
    [data.daily, span],
  );

  // The last line showing can't be turned off.
  const toggle = (key: string) =>
    setHidden((now) =>
      now.includes(key) ? now.filter((k) => k !== key) : now.length === series.length - 1 ? now : [...now, key],
    );
  const step = span > 100 ? 30 : span > 30 ? 7 : 1;
  const rows = days
    .map((day, i) => [dayLabel(day), ...series.map((s) => int(s.values[i]))])
    .filter((_, i) => (days.length - 1 - i) % step === 0)
    .reverse();

  return (
    <Card i={1} label="Growth">
      <CardHead
        title="Growth"
        sub={`Added since ${dayLabel(days[0])}${span > 300 ? `, ${days[0].slice(0, 4)}` : ""}, running total`}
        tools={<TableToggle on={table} onChange={() => setTable((v) => !v)} />}
      />
      {table ? (
        <DataTable head={["Through", ...series.map((s) => s.name)]} rows={rows} />
      ) : (
        <>
          <Legend series={series} hidden={hidden} onToggle={toggle} />
          <LineChart days={days} series={series} hidden={hidden} label="Signups, interest in clubs, and clubs saved" />
        </>
      )}
    </Card>
  );
}

function NeedsYou({ data }: { data: AdminOverview }) {
  const { waiting, clubs } = data;
  const items = [
    waiting.claims > 0 && {
      href: "/inbox",
      text: `${plural(waiting.claims, "club claim")} to review`,
      sub: waiting.oldestClaimAt ? `Oldest sent ${ago(waiting.oldestClaimAt).toLowerCase()}` : "",
    },
    waiting.reports > 0 && { href: "/inbox", text: plural(waiting.reports, "reported profile"), sub: "In your inbox" },
    clubs.past_due > 0 && { href: "/admin?tab=clubs", text: `${plural(clubs.past_due, "club")} past due`, sub: "Their last payment failed" },
    clubs.canceling > 0 && { href: "/admin?tab=clubs", text: `${plural(clubs.canceling, "club")} canceling`, sub: "Ends with the paid period" },
    clubs.quiet > 0 && {
      href: "/admin?tab=clubs",
      text: `${plural(clubs.quiet, "club")} gone quiet`,
      sub: "No event or profile edit in 30 days",
    },
  ].filter((item) => item !== false);

  return (
    <Card i={1} label="Needs you">
      <CardHead title="Needs you" />
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-[14px] text-ink-soft">
          <Check size={16} strokeWidth={2} style={{ color: "var(--adm-good)" }} aria-hidden />
          Nothing waiting on you.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.text}>
              <Link href={item.href} className="group flex items-center gap-3 rounded-[12px] bg-muted px-4 py-3 transition-colors hover:bg-muted-deep">
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold">{item.text}</span>
                  {item.sub && <span className="block text-[13px] text-ink-muted">{item.sub}</span>}
                </span>
                <ArrowRight size={16} className="flex-none text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
