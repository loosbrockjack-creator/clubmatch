// Checks the term logic and that the fallback estimate stays near the registrar's dates.
// Usage: node active/execution/scripts/check-academic-calendar.mjs
import { createJiti } from "jiti";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const jiti = createJiti(import.meta.url, { alias: { "@": ROOT }, moduleCache: false });
const C = await jiti.import(path.join(ROOT, "lib/academic-calendar.ts"));
const d = (s) => new Date(s + "T12:00:00");
const cases = [
  ["answered Mar 2026, now Dec 30 2026 (fall term)", "2026-03-01", "2026-12-30", true],
  ["answered Oct 2026, now Dec 30 2026 (same term)", "2026-10-01", "2026-12-30", false],
  ["answered Oct 2026, now Jan 4 2027 (window not open)", "2026-10-01", "2027-01-04", false],
  ["answered Oct 2026, now Jan 6 2027 (spring window)", "2026-10-01", "2027-01-06", true],
  ["answered Jul 2026, now Aug 12 2026 (answered 3 weeks ago)", "2026-07-22", "2026-08-12", false],
  ["answered May 2026, now Aug 12 2026 (fall window)", "2026-05-01", "2026-08-12", true],
  ["answered May 2026, now Jul 1 2026 (summer is still spring)", "2026-05-01", "2026-07-01", false],
  ["answered 2024, now 2026", "2024-09-10", "2026-09-01", true],
  ["blank", "", "2026-09-01", false],
];
let bad = 0;
for (const [label, done, now, want] of cases) {
  const got = C.newTermSince(done, d(now));
  if (got !== want) { bad++; console.log("FAIL", label, "got", got); }
}
console.log(`${cases.length - bad}/${cases.length} term cases pass`);
console.log("term at Dec 30 2026:", C.termAt(d("2026-12-30")).id, "| Jan 6 2027:", C.termAt(d("2027-01-06")).id, "| Aug 12 2026:", C.termAt(d("2026-08-12")).id);

// The estimate is only used past spring 2032. It should stay within 7 days of the registrar rows.
let off = 0, worst = 0;
for (const [id, iso] of Object.entries(C.REGISTRAR_STARTS)) {
  const [season, year] = id.split("-");
  const diff = Math.abs((C.estimateStart(season, Number(year)) - new Date(iso + "T00:00:00")) / 864e5);
  worst = Math.max(worst, diff);
  if (diff > 7) off++;
}
console.log(`estimate vs registrar: worst gap ${worst} days, ${off} rows over 7 days`);
