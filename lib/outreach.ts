/** Outreach helpers shared by the admin page and its API. Client safe. */

export const OUTREACH_STATUSES = ["new", "contacted", "replied", "joined", "not_interested", "opted_out"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const STATUS_LABEL: Record<OutreachStatus, string> = {
  new: "Not contacted",
  contacted: "Contacted",
  replied: "Replied",
  joined: "Joined",
  not_interested: "Not interested",
  opted_out: "Opted out",
};

export type OutreachContact = {
  id: string;
  club: string;
  college: string | null;
  firstName: string;
  lastName: string;
  role: string | null;
  personType: string | null;
  keyOfficer: boolean;
  email: string;
  status: OutreachStatus;
  lastContactedAt: string | null;
  notes: string | null;
};

export type OutreachChannel = "app" | "outlook" | "mailto";

export const OPT_OUT_LINE = "If you would rather not hear from us, reply and say so and I will remove you right away.";

export const DEFAULT_TEMPLATE = {
  subject: "Getting {club} on ClubMatch",
  body: `Hi {first_name},

I'm building ClubMatch, a free site that helps Iowa State students find clubs that fit their major and interests. I saw you're the {role} of {club} and wanted to reach out directly.

Listing {club} takes about five minutes, and students who match with you can see what you do and how to join.

Would you be open to a quick look?

Thanks,
Jack`,
};

export type Template = { subject: string; body: string };

/** Fill {first_name}, {club}, {role} and {college}. Unknown tags are left as written. */
export function fillTemplate(text: string, contact: Pick<OutreachContact, "firstName" | "club" | "role" | "college">) {
  const values: Record<string, string> = {
    first_name: contact.firstName || "there",
    club: contact.club,
    role: (contact.role ?? "").toLowerCase() || "officer",
    college: contact.college ?? "",
  };
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}

/** Message text with the opt-out line always at the end. */
export function withOptOut(body: string) {
  return body.includes(OPT_OUT_LINE) ? body : `${body.trimEnd()}\n\n${OPT_OUT_LINE}`;
}

export type OutlookFlavor = "work" | "personal";

/** A compose window with the recipient, subject and body already filled in. */
export function outlookLink(to: string[], subject: string, body: string, flavor: OutlookFlavor = "work") {
  const base =
    flavor === "personal"
      ? "https://outlook.live.com/mail/0/deeplink/compose"
      : "https://outlook.office.com/mail/deeplink/compose";
  const q = new URLSearchParams({ to: to.join(";"), subject, body });
  return `${base}?${q.toString().replace(/\+/g, "%20")}`;
}

export function mailtoLink(to: string[], subject: string, body: string) {
  return `mailto:${to.join(",")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
