import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allClubs, getClubSummary } from "./clubs";
import { DEMO_SLUG } from "./demo-clubs-data";
import { authUsers, lastSeenByUser, selectAll } from "./admin-server";
import type {
  AdminClub,
  AdminDemand,
  AdminOverview,
  AdminStudent,
  ClubStanding,
  Count,
  OwnerClaim,
  OwnerReport,
  StudentStatus,
} from "./admin-types";

const DAY = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const clubName = (slug: string) => getClubSummary(slug)?.name ?? slug;

type ProfileRow = {
  id: string;
  display_name: string | null;
  major: string | null;
  class_year: string | null;
  onboarded: boolean;
  visible: boolean;
  created_at: string;
};
type UserClub = { user_id: string; club_slug: string; created_at: string };
type MembershipRow = { user_id: string; club_slug: string; role: string };
type AccountRow = {
  club_slug: string;
  status: "active" | "past_due" | "lapsed";
  claimed_by: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
};
type ClaimRow = {
  id: string;
  club_slug: string;
  email: string;
  role_title: string;
  note: string | null;
  created_at: string;
};
type ReportRow = { id: number; reporter: string; target: string; reason: string; created_at: string };

function tally<T>(rows: T[], key: (row: T) => string | null | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = key(row);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

const top = (counts: Map<string, number>, limit: number): Count[] =>
  [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);

async function claimViews(admin: SupabaseClient, days = 30) {
  const rows = await selectAll<{ club_slug: string; views: number }>(admin, "claim_page_views", "club_slug, views", {
    column: "day",
    iso: isoDay(daysAgo(days)),
  });
  const bySlug = new Map<string, number>();
  for (const row of rows) bySlug.set(row.club_slug, (bySlug.get(row.club_slug) ?? 0) + row.views);
  return bySlug;
}

async function pageViews(admin: SupabaseClient, days = 30) {
  const rows = await selectAll<{ club_slug: string; kind: string }>(admin, "club_activity", "club_slug, kind", {
    column: "day",
    iso: isoDay(daysAgo(days)),
  });
  return tally(
    rows.filter((row) => row.kind === "view"),
    (row) => row.club_slug,
  );
}

/** One standing per club, in the order that matters to the owner. */
function clubStanding(row: AccountRow, quiet: boolean): ClubStanding {
  if (row.status === "lapsed") return "lapsed";
  if (row.status === "past_due") return "past_due";
  if (row.cancel_at_period_end) return "canceling";
  return quiet ? "quiet" : "active";
}

/** One status per student. "Seen" is a visit, not a sign-in (migration 0017). */
function studentStatus(onboarded: boolean, createdAt: string, lastSeen: string | null): StudentStatus {
  if (!onboarded) return "unfinished";
  if (Date.now() - new Date(createdAt).getTime() < 7 * DAY) return "new";
  return seenWithin(lastSeen, 30) ? "active" : "quiet";
}

const seenWithin = (at: string | null, days: number) =>
  at !== null && Date.now() - new Date(at).getTime() < days * DAY;

/* ---------- Students ---------- */

/** Everything the student list and the overview both need, read once. */
async function readStudents(admin: SupabaseClient) {
  const [profiles, privateRows, interests, saves, memberships, users, seen] = await Promise.all([
    selectAll<ProfileRow>(admin, "profiles", "id, display_name, major, class_year, onboarded, visible, created_at"),
    selectAll<{ user_id: string; preferences: unknown }>(admin, "profile_private", "user_id, preferences"),
    selectAll<UserClub>(admin, "club_interests", "user_id, club_slug, created_at"),
    selectAll<UserClub>(admin, "saved_clubs", "user_id, club_slug, created_at"),
    selectAll<MembershipRow>(admin, "memberships", "user_id, club_slug, role"),
    authUsers(admin),
    lastSeenByUser(admin),
  ]);
  const quiz = new Set(privateRows.filter((row) => row.preferences != null).map((row) => row.user_id));
  const interestCount = tally(interests, (row) => row.user_id);
  const saveCount = tally(saves, (row) => row.user_id);
  const officerOf = new Map<string, string[]>();
  for (const row of memberships) {
    if (row.role !== "officer") continue;
    officerOf.set(row.user_id, [...(officerOf.get(row.user_id) ?? []), clubName(row.club_slug)]);
  }
  const students: AdminStudent[] = profiles
    .map((row) => {
      const auth = users.get(row.id);
      const times = [auth?.lastSignIn, seen?.get(row.id)].filter((at): at is string => Boolean(at));
      // Compared as times, not text: the two sources format timestamps differently.
      const lastSeen = times.sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
      return {
        id: row.id,
        name: row.display_name,
        email: auth?.email ?? null,
        major: row.major,
        classYear: row.class_year,
        status: studentStatus(row.onboarded, row.created_at, lastSeen),
        onboarded: row.onboarded,
        tookQuiz: quiz.has(row.id),
        visible: row.visible,
        interests: interestCount.get(row.id) ?? 0,
        saves: saveCount.get(row.id) ?? 0,
        officerOf: officerOf.get(row.id) ?? [],
        createdAt: row.created_at,
        lastSeen,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { students, interests, saves, lastSeenTracked: seen !== null };
}

export async function loadStudents(admin: SupabaseClient): Promise<AdminStudent[]> {
  return (await readStudents(admin)).students;
}

/* ---------- Clubs ---------- */

export async function loadClubs(admin: SupabaseClient): Promise<AdminClub[]> {
  const since = daysAgo(30).toISOString();
  const [accounts, profiles, events, memberships, interests, views] = await Promise.all([
    selectAll<AccountRow>(
      admin,
      "club_accounts",
      "club_slug, status, claimed_by, stripe_subscription_id, current_period_end, cancel_at_period_end, created_at",
    ),
    selectAll<{ club_slug: string; updated_at: string }>(admin, "club_profiles", "club_slug, updated_at"),
    selectAll<{ club_slug: string; created_at: string }>(admin, "club_events", "club_slug, created_at"),
    selectAll<MembershipRow>(admin, "memberships", "user_id, club_slug, role"),
    selectAll<UserClub>(admin, "club_interests", "user_id, club_slug, created_at", { column: "created_at", iso: since }),
    pageViews(admin),
  ]);
  const profileUpdated = new Map(profiles.map((row) => [row.club_slug, row.updated_at]));
  const lastEvent = new Map<string, string>();
  for (const row of events) {
    const prev = lastEvent.get(row.club_slug);
    if (!prev || row.created_at > prev) lastEvent.set(row.club_slug, row.created_at);
  }
  const officers = tally(
    memberships.filter((row) => row.role === "officer"),
    (row) => row.club_slug,
  );
  const members = tally(memberships, (row) => row.club_slug);
  const interestCount = tally(interests, (row) => row.club_slug);

  return accounts
    .map((row) => {
      const lastEventAt = lastEvent.get(row.club_slug) ?? null;
      const profileUpdatedAt = profileUpdated.get(row.club_slug) ?? null;
      const quiet = !seenWithin(lastEventAt, 30) && !seenWithin(profileUpdatedAt, 30);
      return {
        slug: row.club_slug,
        name: clubName(row.club_slug),
        standing: clubStanding(row, quiet),
        paid: Boolean(row.stripe_subscription_id) && row.status !== "lapsed",
        demo: row.club_slug === DEMO_SLUG,
        payerGone: row.claimed_by === null,
        periodEnd: row.current_period_end,
        lastEventAt,
        profileUpdatedAt,
        officers: officers.get(row.club_slug) ?? 0,
        members: members.get(row.club_slug) ?? 0,
        interests30d: interestCount.get(row.club_slug) ?? 0,
        views30d: views.get(row.club_slug) ?? 0,
        createdAt: row.created_at,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------- Demand ---------- */

export async function loadDemand(admin: SupabaseClient): Promise<AdminDemand[]> {
  const since = daysAgo(30).toISOString();
  const [accounts, interests, saves, views, claimViewCounts, pending] = await Promise.all([
    selectAll<{ club_slug: string; status: string }>(admin, "club_accounts", "club_slug, status"),
    selectAll<UserClub>(admin, "club_interests", "user_id, club_slug, created_at"),
    selectAll<UserClub>(admin, "saved_clubs", "user_id, club_slug, created_at"),
    pageViews(admin),
    claimViews(admin),
    selectAll<{ club_slug: string; status: string }>(admin, "club_claims", "club_slug, status"),
  ]);
  const running = new Set(accounts.filter((row) => row.status !== "lapsed").map((row) => row.club_slug));
  const pendingClaims = new Set(pending.filter((row) => row.status === "pending").map((row) => row.club_slug));
  const interestAll = tally(interests, (row) => row.club_slug);
  const interestRecent = tally(
    interests.filter((row) => row.created_at >= since),
    (row) => row.club_slug,
  );
  const saveAll = tally(saves, (row) => row.club_slug);
  const saveRecent = tally(
    saves.filter((row) => row.created_at >= since),
    (row) => row.club_slug,
  );

  return allClubs
    .filter((club) => !running.has(club.slug) && club.slug !== DEMO_SLUG)
    .map((club) => {
      const row = {
        slug: club.slug,
        name: club.name,
        interests: interestAll.get(club.slug) ?? 0,
        interests30d: interestRecent.get(club.slug) ?? 0,
        saves: saveAll.get(club.slug) ?? 0,
        saves30d: saveRecent.get(club.slug) ?? 0,
        views30d: views.get(club.slug) ?? 0,
        claimViews30d: claimViewCounts.get(club.slug) ?? 0,
        pendingClaim: pendingClaims.has(club.slug),
      };
      // Interest is the strongest signal, a claim page visit means an officer is looking.
      const score = row.interests * 5 + row.saves * 3 + row.claimViews30d * 4 + row.views30d;
      return { ...row, score };
    })
    .filter((row) => row.score > 0 || row.pendingClaim)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 100);
}

/* ---------- The owner's inbox: claims and reports ---------- */

export async function loadPendingClaims(admin: SupabaseClient): Promise<OwnerClaim[]> {
  const { data, error } = await admin
    .from("club_claims")
    .select("id, club_slug, email, role_title, note, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`club_claims: ${error.message}`);
  return ((data ?? []) as ClaimRow[]).map((row) => ({
    id: row.id,
    clubSlug: row.club_slug,
    clubName: clubName(row.club_slug),
    email: row.email,
    role: row.role_title,
    note: row.note,
    createdAt: row.created_at,
  }));
}

/** Reports nobody has handled yet, newest first. Until migration 0017 runs, that's all of them. */
async function openReportRows(admin: SupabaseClient): Promise<ReportRow[]> {
  const read = () =>
    admin.from("reports").select("id, reporter, target, reason, created_at").order("created_at", { ascending: false }).limit(200);
  let { data, error } = await read().is("resolved_at", null);
  // 42703: no such column.
  if (error?.code === "42703") ({ data, error } = await read());
  if (error) throw new Error(`reports: ${error.message}`);
  return (data ?? []) as ReportRow[];
}

export async function loadOpenReports(admin: SupabaseClient): Promise<OwnerReport[]> {
  const rows = await openReportRows(admin);
  if (rows.length === 0) return [];
  const ids = [...new Set(rows.flatMap((row) => [row.reporter, row.target]))];
  const [{ data: names }, users] = await Promise.all([
    admin.from("profiles").select("id, display_name").in("id", ids),
    authUsers(admin),
  ]);
  const nameById = new Map((names ?? []).map((row: { id: string; display_name: string | null }) => [row.id, row.display_name]));
  const person = (id: string) => ({ id, name: nameById.get(id) ?? null, email: users.get(id)?.email ?? null });
  return rows.map((row) => ({
    id: row.id,
    reason: row.reason,
    createdAt: row.created_at,
    reporter: person(row.reporter),
    target: person(row.target),
  }));
}

/* ---------- Overview ---------- */

const HISTORY_DAYS = 365;
const chicagoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
/** The Iowa State calendar day a moment falls on, YYYY-MM-DD. */
export const localDay = (at: string | Date) => chicagoDay.format(typeof at === "string" ? new Date(at) : at);

/** The last `count` Iowa State days, oldest first. Steps by calendar day, so clock changes can't skip one. */
function recentDays(count: number): string[] {
  const today = new Date(`${localDay(new Date())}T00:00:00Z`).getTime();
  return Array.from({ length: count }, (_, i) => isoDay(new Date(today - (count - 1 - i) * DAY)));
}

export async function loadOverview(admin: SupabaseClient): Promise<AdminOverview> {
  const [{ students, interests, saves, lastSeenTracked }, allAccounts, claims, reports] = await Promise.all([
    readStudents(admin),
    loadClubs(admin),
    loadPendingClaims(admin),
    openReportRows(admin),
  ]);
  const clubs = allAccounts.filter((club) => !club.demo);

  const days = recentDays(HISTORY_DAYS);
  const perDay = (dates: string[]) => {
    const counts = tally(dates, localDay);
    return days.map((day) => counts.get(day) ?? 0);
  };
  const withStatus = (status: StudentStatus) => students.filter((row) => row.status === status).length;
  const standing = (value: ClubStanding) => clubs.filter((club) => club.standing === value).length;

  return {
    generatedAt: new Date().toISOString(),
    lastSeenTracked,
    students: {
      total: students.length,
      onboarded: students.filter((row) => row.onboarded).length,
      tookQuiz: students.filter((row) => row.tookQuiz).length,
      interested: students.filter((row) => row.interests > 0).length,
      byStatus: {
        unfinished: withStatus("unfinished"),
        new: withStatus("new"),
        active: withStatus("active"),
        quiet: withStatus("quiet"),
      },
      active30d: students.filter((row) => seenWithin(row.lastSeen, 30)).length,
    },
    days,
    daily: {
      signups: perDay(students.map((row) => row.createdAt)),
      interests: perDay(interests.map((row) => row.created_at)),
      saves: perDay(saves.map((row) => row.created_at)),
      clubs: perDay(clubs.filter((club) => club.standing !== "lapsed").map((club) => club.createdAt)),
    },
    majors: top(tally(students, (row) => row.major?.trim()), 6),
    newest: students.slice(0, 6),
    clubs: {
      claimed: clubs.length - standing("lapsed"),
      paying: clubs.filter((club) => club.paid).length,
      active: standing("active"),
      quiet: standing("quiet"),
      canceling: standing("canceling"),
      past_due: standing("past_due"),
      lapsed: standing("lapsed"),
    },
    waiting: {
      claims: claims.length,
      oldestClaimAt: claims.at(-1)?.createdAt ?? null,
      reports: reports.length,
    },
  };
}

/* ---------- CSV ---------- */

function csvCell(value: unknown) {
  const text = value == null ? "" : Array.isArray(value) ? value.join("; ") : String(value);
  // Leading = + - @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: object[]) {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = rows.map((row) => headers.map((h) => csvCell((row as Record<string, unknown>)[h])).join(","));
  return [headers.join(","), ...lines].join("\n");
}
