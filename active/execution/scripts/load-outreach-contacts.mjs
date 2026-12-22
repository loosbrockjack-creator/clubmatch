// Loads the exec contact workbook into outreach_contacts for the /admin Outreach tab.
//
//   node active/execution/scripts/load-outreach-contacts.mjs [file.xlsx] [--dry-run] [--production]
//
// Default file: active/leads/clubmatch_exec_contacts.xlsx (gitignored, never commit it).
// Reads the "Contacts" tab (verified rows only). Re-running is safe: existing
// rows keep their status and notes. Prints counts only, never an address.
//
// Targets clubmatch-dev by default. For production, pass --production and set
// OUTREACH_SUPABASE_URL and OUTREACH_SUPABASE_SECRET_KEY in the shell.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { loadDevEnv } from "./dev-env.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const production = args.includes("--production");
const file = args.find((arg) => !arg.startsWith("--")) ?? "active/leads/clubmatch_exec_contacts.xlsx";

const READ_XLSX = `
import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
ws = wb["Contacts"]
print(json.dumps([[("" if c is None else str(c)) for c in row] for row in ws.iter_rows(values_only=True)]))
`;

const out = execFileSync("python3", ["-c", READ_XLSX, resolve(process.cwd(), file)], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const rows = JSON.parse(out);
const header = rows[0].map((h) => h.trim().toLowerCase());
const col = (name) => header.indexOf(name);
const need = ["first name", "last name", "role", "email", "club", "college", "person type", "key officer"];
const missing = need.filter((name) => col(name) < 0);
if (missing.length) {
  console.error(`Missing columns: ${missing.join(", ")}`);
  process.exit(1);
}

const pairs = new Map();
let badEmails = 0;
let notVerified = 0;
const verifiedCol = col("verified in isu directory");
for (const row of rows.slice(1)) {
  const email = (row[col("email")] ?? "").trim().toLowerCase();
  const club = (row[col("club")] ?? "").trim();
  if (!email && !club) continue;
  if (!/^[a-z0-9._%+-]+@iastate\.edu$/.test(email) || !club) {
    badEmails++;
    continue;
  }
  if (verifiedCol >= 0 && row[verifiedCol].trim().toLowerCase() !== "yes") {
    notVerified++;
    continue;
  }
  pairs.set(`${club}|${email}`, {
    club,
    college: row[col("college")].trim() || null,
    first_name: row[col("first name")].trim(),
    last_name: row[col("last name")].trim(),
    role: row[col("role")].trim() || null,
    person_type: row[col("person type")].trim() || null,
    key_officer: row[col("key officer")].trim().toLowerCase() === "yes",
    email,
  });
}
const all = Array.from(pairs.values());
console.log(`Rows read:             ${rows.length - 1}`);
console.log(`Contacts to load:      ${all.length}`);
console.log(`Clubs:                 ${new Set(all.map((r) => r.club)).size}`);
console.log(`Skipped, bad email:    ${badEmails}`);
console.log(`Skipped, not verified: ${notVerified}`);

if (dryRun) {
  console.log("Dry run: nothing written.");
  process.exit(0);
}

let url;
let key;
if (production) {
  url = process.env.OUTREACH_SUPABASE_URL;
  key = process.env.OUTREACH_SUPABASE_SECRET_KEY;
} else {
  const env = loadDevEnv();
  url = env.NEXT_PUBLIC_SUPABASE_URL;
  key = env.SUPABASE_SECRET_KEY;
}
if (!url || !key) {
  console.error("Missing Supabase settings for this target.");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
for (let i = 0; i < all.length; i += 500) {
  const { error } = await admin
    .from("outreach_contacts")
    .upsert(all.slice(i, i + 500), { onConflict: "club,email", ignoreDuplicates: true });
  if (error) {
    console.error(`Upload failed: ${error.message}`);
    process.exit(1);
  }
}
console.log(`Loaded ${all.length} contacts into ${production ? "PRODUCTION" : "clubmatch-dev"}.`);
