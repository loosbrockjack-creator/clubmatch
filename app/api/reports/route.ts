import { after } from "next/server";
import { sendReportAlert } from "@/lib/club-alerts";
import { fail, readJson, requireUser } from "@/lib/club-server";
import { cleanText } from "@/lib/club-validate";

/** How many of one student's reports email the owner in an hour. All of them still reach the inbox. */
const EMAILS_PER_HOUR = 3;

/** A signed-in student reports a profile. Saved first, then the owner is emailed. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (auth instanceof Response) return auth;
  const { admin, user } = auth;

  const body = await readJson<{ target: unknown; reason: unknown }>(request);
  const target = typeof body?.target === "string" ? body.target : "";
  const reason = cleanText(body?.reason, 500);
  if (!/^[0-9a-f-]{36}$/i.test(target) || target === user.id) return fail(400, "Pick a profile to report.");
  if (!reason) return fail(400, "Tell us what's wrong, in 500 characters or fewer.");

  const { error } = await admin.from("reports").insert({ reporter: user.id, target, reason });
  // 23503: that profile no longer exists.
  if (error) return error.code === "23503" ? fail(404, "That profile is gone.") : fail(500, "Couldn't send the report.");

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || request.headers.get("origin") || new URL(request.url).origin;
  // After the response, so a slow or failing email can't touch the report.
  after(async () => {
    const [{ count }, { data: profile }] = await Promise.all([
      admin
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("reporter", user.id)
        .gte("created_at", new Date(Date.now() - 3_600_000).toISOString()),
      admin.from("profiles").select("display_name").eq("id", target).maybeSingle(),
    ]);
    if ((count ?? 0) > EMAILS_PER_HOUR) return;
    await sendReportAlert({
      target: (profile?.display_name as string | null) || "A student with no name",
      reporter: user.email ?? "Unknown",
      reason,
      inboxUrl: `${origin}/inbox`,
    });
  });
  return Response.json({ ok: true });
}
