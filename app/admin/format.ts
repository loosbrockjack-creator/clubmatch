const DAY = 86_400_000;
const n = new Intl.NumberFormat("en-US");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const int = (value: number) => n.format(Math.round(value));
/** Cents to dollars. Cents only show when there are some. */
export const money = (cents: number) => (Math.round(cents) % 100 === 0 ? usdWhole : usd).format(Math.round(cents) / 100);
export const pct = (part: number, whole: number) => (whole === 0 ? "0%" : `${Math.round((part / whole) * 100)}%`);
export const plural = (count: number, one: string, many = `${one}s`) => `${int(count)} ${count === 1 ? one : many}`;

export function ago(iso: string | number | null) {
  if (!iso) return "Never";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return "Just now";
  if (ms < 60 * 60_000) return `${Math.round(ms / 60_000)}m ago`;
  if (ms < DAY) return `${Math.round(ms / 3_600_000)}h ago`;
  if (ms < 30 * DAY) return `${Math.round(ms / DAY)}d ago`;
  return date(new Date(iso).toISOString());
}

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** "Dec 30", from a plain YYYY-MM-DD calendar day. */
export const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "Dec", from YYYY-MM. */
export const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
