import { readJson } from "@/lib/club-server";
import { json, requireAdmin } from "@/lib/admin-server";
import { logContact, loadOutreach, MAX_SEND, sendOutreach, updateContact } from "@/lib/admin-outreach";
import type { OutreachChannel } from "@/lib/outreach";

/**
 * Owner outreach, admin only (404 for everyone else, like the rest of /api/admin).
 *   GET  /api/admin/outreach                       every contact
 *   POST {action:"send", ids, subject, body}       email contacts from the app
 *   POST {action:"log", id, channel, subject}      record an Outlook or mailto email
 *   POST {action:"update", id, status?, notes?}    change status or notes
 */

const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request) {
  const ctx = await requireAdmin(request);
  if (ctx instanceof Response) return ctx;
  try {
    return json(await loadOutreach(ctx.admin));
  } catch (err) {
    console.error("Admin outreach failed:", err instanceof Error ? err.message : "unknown");
    return json({ error: "Couldn't load this. Has migration 0016 been run?" }, 500);
  }
}

export async function POST(request: Request) {
  const ctx = await requireAdmin(request);
  if (ctx instanceof Response) return ctx;
  const body = await readJson<Record<string, unknown>>(request);
  if (!body) return json({ error: "Bad request." }, 400);

  if (body.action === "send") {
    const ids = Array.isArray(body.ids) ? body.ids.filter((v): v is string => typeof v === "string" && UUID.test(v)) : [];
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const text = typeof body.body === "string" ? body.body.trim() : "";
    if (ids.length === 0 || !subject || !text) return json({ error: "Pick people and write a subject and message." }, 400);
    if (ids.length > MAX_SEND) return json({ error: `Send at most ${MAX_SEND} at a time.` }, 400);
    if (subject.length > 300 || text.length > 5000) return json({ error: "That message is too long." }, 400);
    const email = ctx.user.email;
    if (!email) return json({ error: "Your account has no email to reply to." }, 400);
    return json({ results: await sendOutreach(ctx.admin, [...new Set(ids)], { subject, body: text }, email) });
  }

  if (body.action === "log") {
    const channel = body.channel;
    if (typeof body.id !== "string" || !UUID.test(body.id) || (channel !== "outlook" && channel !== "mailto")) {
      return json({ error: "Bad request." }, 400);
    }
    const subject = typeof body.subject === "string" ? body.subject : "";
    const ok = await logContact(ctx.admin, body.id, channel as OutreachChannel, subject);
    return ok ? json({ ok: true }) : json({ error: "Couldn't save that." }, 500);
  }

  if (body.action === "update") {
    const ok = typeof body.id === "string" && (await updateContact(ctx.admin, body.id, { status: body.status, notes: body.notes }));
    return ok ? json({ ok: true }) : json({ error: "Couldn't save that." }, 400);
  }

  return json({ error: "Bad request." }, 400);
}
