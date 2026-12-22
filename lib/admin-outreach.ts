import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { selectAll } from "./admin-server";
import {
  fillTemplate,
  OUTREACH_STATUSES,
  withOptOut,
  type OutreachChannel,
  type OutreachContact,
  type OutreachStatus,
} from "./outreach";

type Row = {
  id: string;
  club: string;
  college: string | null;
  first_name: string;
  last_name: string;
  role: string | null;
  person_type: string | null;
  key_officer: boolean;
  email: string;
  status: OutreachStatus;
  last_contacted_at: string | null;
  notes: string | null;
};

export async function loadOutreach(admin: SupabaseClient): Promise<OutreachContact[]> {
  const rows = await selectAll<Row>(
    admin,
    "outreach_contacts",
    "id, club, college, first_name, last_name, role, person_type, key_officer, email, status, last_contacted_at, notes",
  );
  return rows
    .map((r) => ({
      id: r.id,
      club: r.club,
      college: r.college,
      firstName: r.first_name,
      lastName: r.last_name,
      role: r.role,
      personType: r.person_type,
      keyOfficer: r.key_officer,
      email: r.email,
      status: r.status,
      lastContactedAt: r.last_contacted_at,
      notes: r.notes,
    }))
    .sort((a, b) => a.club.localeCompare(b.club) || Number(b.keyOfficer) - Number(a.keyOfficer));
}

const UUID = /^[0-9a-f-]{36}$/i;
export const MAX_SEND = 25;
const BLOCKED: OutreachStatus[] = ["opted_out", "not_interested"];

export async function logContact(admin: SupabaseClient, id: string, channel: OutreachChannel, subject: string) {
  const now = new Date().toISOString();
  const { error } = await admin
    .from("outreach_messages")
    .insert({ contact_id: id, channel, subject: subject.slice(0, 300) });
  if (error) return false;
  // Only move "new" forward. Replied, joined and the rest stay as they are.
  await admin
    .from("outreach_contacts")
    .update({ status: "contacted", last_contacted_at: now })
    .eq("id", id)
    .eq("status", "new");
  await admin.from("outreach_contacts").update({ last_contacted_at: now }).eq("id", id);
  return true;
}

export async function updateContact(
  admin: SupabaseClient,
  id: string,
  patch: { status?: unknown; notes?: unknown },
) {
  if (!UUID.test(id)) return false;
  const update: { status?: OutreachStatus; notes?: string | null } = {};
  if (patch.status !== undefined) {
    if (!(OUTREACH_STATUSES as readonly unknown[]).includes(patch.status)) return false;
    update.status = patch.status as OutreachStatus;
  }
  if (patch.notes !== undefined) {
    if (patch.notes !== null && typeof patch.notes !== "string") return false;
    update.notes = patch.notes ? patch.notes.slice(0, 2000) : null;
  }
  if (Object.keys(update).length === 0) return false;
  const { error } = await admin.from("outreach_contacts").update(update).eq("id", id);
  return !error;
}

export type SendResult = { id: string; ok: boolean; reason?: string };

/**
 * Sends one personal email per contact through Resend, from the ClubMatch
 * sender, with replies going to the admin. Skips anyone who opted out.
 */
export async function sendOutreach(
  admin: SupabaseClient,
  ids: string[],
  template: { subject: string; body: string },
  replyTo: string,
): Promise<SendResult[]> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return ids.map((id) => ({ id, ok: false, reason: "Email sending isn't set up (RESEND_API_KEY)." }));

  const { data, error } = await admin
    .from("outreach_contacts")
    .select("id, club, college, first_name, role, email, status")
    .in("id", ids);
  if (error || !data) return ids.map((id) => ({ id, ok: false, reason: "Couldn't load contacts." }));
  const byId = new Map((data as (Row & { first_name: string })[]).map((r) => [r.id, r]));
  const from = process.env.OUTREACH_FROM || process.env.CLAIM_ALERT_FROM || "ClubMatch <noreply@clubmatch.fit>";

  const results: SendResult[] = [];
  for (const id of ids) {
    const row = byId.get(id);
    if (!row) {
      results.push({ id, ok: false, reason: "Not found." });
      continue;
    }
    if (BLOCKED.includes(row.status)) {
      results.push({ id, ok: false, reason: "Marked not interested or opted out." });
      continue;
    }
    const who = { firstName: row.first_name, club: row.club, role: row.role, college: row.college };
    const subject = fillTemplate(template.subject, who);
    const text = withOptOut(fillTemplate(template.body, who));
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({ from, to: [row.email], reply_to: replyTo, subject, text }),
      });
      if (!res.ok) {
        console.warn(`Outreach send failed: Resend answered ${res.status}.`);
        results.push({ id, ok: false, reason: `Email service refused it (${res.status}).` });
        continue;
      }
    } catch {
      results.push({ id, ok: false, reason: "Couldn't reach the email service." });
      continue;
    }
    await logContact(admin, id, "app", subject);
    results.push({ id, ok: true });
  }
  return results;
}
