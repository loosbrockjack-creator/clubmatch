import { loadOpenReports, loadPendingClaims } from "@/lib/admin-data";
import { isAdminRequest, json, requireAdmin } from "@/lib/admin-server";
import type { OwnerInbox } from "@/lib/admin-types";
import { readJson } from "@/lib/club-server";

const NOTHING: OwnerInbox = { owner: false, claims: [], reports: [] };

/**
 * What's waiting on the owner, shown at the top of /inbox. Everyone else gets an
 * empty list instead of an error, because every student's inbox asks once.
 * Claims are decided through POST /api/admin/claims.
 */
export async function GET(request: Request) {
  const ctx = await isAdminRequest(request);
  if (!ctx) return json(NOTHING);
  try {
    const [claims, reports] = await Promise.all([loadPendingClaims(ctx.admin), loadOpenReports(ctx.admin)]);
    return json({ owner: true, claims, reports } satisfies OwnerInbox);
  } catch (err) {
    console.error("Owner inbox failed:", err instanceof Error ? err.message : "unknown");
    return json({ error: "Couldn't load what's waiting on you. Try again." }, 500);
  }
}

/** Marks a report handled. */
export async function POST(request: Request) {
  const ctx = await requireAdmin(request);
  if (ctx instanceof Response) return ctx;
  const body = await readJson<{ reportId: unknown }>(request);
  const id = body?.reportId;
  if (typeof id !== "number" || !Number.isSafeInteger(id)) return json({ error: "Pick a report." }, 400);

  const { error } = await ctx.admin
    .from("reports")
    .update({ resolved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    console.error("Couldn't resolve a report:", error.message);
    // PGRST204: the column isn't there yet.
    const setup = error.code === "PGRST204" || error.code === "42703";
    return json({ error: setup ? "Run migration 0017 in Supabase first." : "Couldn't save that. Try again." }, 500);
  }
  return json({ id });
}
