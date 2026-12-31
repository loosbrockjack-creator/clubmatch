import "server-only";
import type Stripe from "stripe";
import { getClubSummary } from "./clubs";
import { getStripe, isEnding, periodEnd } from "./club-stripe";
import { localDay } from "./admin-data";
import { DEMO_SLUG } from "./demo-clubs-data";
import type { AdminRevenue, RevenuePayment, RevenuePlan } from "./admin-types";

/**
 * Money, read straight from Stripe so it can't drift from what Stripe says. The
 * account only holds ClubMatch payments. Each subscription carries the club it's
 * for in `club_slug`, and a payment finds its club through the shared customer.
 */

const MAX_ROWS = 2000;
const clubName = (slug: string | null) => (slug ? (getClubSummary(slug)?.name ?? slug) : null);

const PER_YEAR: Record<string, number> = { day: 365, week: 52, month: 12, year: 1 };

function planPrice(sub: Stripe.Subscription) {
  let amount = 0;
  let yearly = 0;
  for (const item of sub.items.data) {
    const cents = (item.price.unit_amount ?? 0) * (item.quantity ?? 1);
    const every = item.price.recurring;
    amount += cents;
    if (every) yearly += (cents * PER_YEAR[every.interval]) / every.interval_count;
  }
  const every = sub.items.data[0]?.price.recurring;
  const label = !every
    ? ""
    : every.interval_count === 1
      ? `every ${every.interval}`
      : `every ${every.interval_count} ${every.interval}s`;
  return { amount, yearly, every: label };
}

const customerId = (customer: string | { id: string } | null) =>
  typeof customer === "string" ? customer : (customer?.id ?? null);

/** Pure, so it can be checked against made-up Stripe data. */
export function summarize(charges: Stripe.Charge[], subs: Stripe.Subscription[], test: boolean, now = new Date()): AdminRevenue {
  const clubByCustomer = new Map<string, string>();
  for (const sub of subs) {
    const id = customerId(sub.customer);
    if (id && sub.metadata.club_slug) clubByCustomer.set(id, sub.metadata.club_slug);
  }

  const payments: RevenuePayment[] = charges
    // Pending charges aren't money yet.
    .filter((charge) => charge.status !== "pending")
    .map((charge) => {
      const failed = charge.status === "failed";
      const customer = customerId(charge.customer);
      const slug = (customer && clubByCustomer.get(customer)) || charge.metadata?.club_slug || null;
      return {
        id: charge.id,
        clubSlug: slug,
        clubName: clubName(slug),
        status: failed
          ? ("failed" as const)
          : charge.amount_refunded >= charge.amount
            ? ("refunded" as const)
            : charge.amount_refunded > 0
              ? ("partly_refunded" as const)
              : ("paid" as const),
        net: failed ? 0 : charge.amount - charge.amount_refunded,
        amount: charge.amount,
        createdAt: new Date(charge.created * 1000).toISOString(),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const live = subs.filter(
    (sub) => (sub.status === "active" || sub.status === "past_due") && sub.metadata.club_slug !== DEMO_SLUG,
  );
  const plans: RevenuePlan[] = live
    .map((sub) => {
      const slug = sub.metadata.club_slug || null;
      const { amount, every } = planPrice(sub);
      return {
        clubSlug: slug,
        clubName: clubName(slug),
        amount,
        every,
        periodEnd: periodEnd(sub),
        state: sub.status === "past_due" ? ("past_due" as const) : isEnding(sub) ? ("ending" as const) : ("renewing" as const),
      };
    })
    .sort((a, b) => (a.periodEnd ?? "9").localeCompare(b.periodEnd ?? "9"));

  const days: Record<string, number> = {};
  for (const payment of payments) {
    if (payment.net === 0) continue;
    const day = localDay(payment.createdAt);
    days[day] = (days[day] ?? 0) + payment.net;
  }
  const [year, month] = localDay(now).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7);
    const net = Object.entries(days).reduce((sum, [day, cents]) => (day.startsWith(key) ? sum + cents : sum), 0);
    return { month: key, net };
  });

  return {
    state: "ready",
    test,
    collected: payments.reduce((sum, row) => sum + row.net, 0),
    refunded: charges.reduce((sum, charge) => sum + (charge.status === "succeeded" ? charge.amount_refunded : 0), 0),
    payingClubs: new Set(live.map((sub) => sub.metadata.club_slug || sub.id)).size,
    pastDue: plans.filter((plan) => plan.state === "past_due").length,
    yearlyRunRate: Math.round(
      live.reduce((sum, sub) => (sub.status === "active" && !isEnding(sub) ? sum + planPrice(sub).yearly : sum), 0),
    ),
    months,
    days,
    plans,
    payments: payments.slice(0, 50),
  };
}

const isPermissionError = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { type?: string }).type === "StripePermissionError";

export async function loadRevenue(): Promise<AdminRevenue> {
  const stripe = getStripe();
  if (!stripe) return { state: "not_connected" };

  const missing: string[] = [];
  /** Null when the key may not read this. Any other failure is a real error. */
  const read = async <T,>(name: string, list: Promise<T[]>) => {
    try {
      return await list;
    } catch (err) {
      if (!isPermissionError(err)) throw err;
      missing.push(name);
      return null;
    }
  };
  const [charges, subs] = await Promise.all([
    read("Charges", stripe.charges.list({ limit: 100 }).autoPagingToArray({ limit: MAX_ROWS })),
    read("Subscriptions", stripe.subscriptions.list({ limit: 100, status: "all" }).autoPagingToArray({ limit: MAX_ROWS })),
  ]);
  if (!charges || !subs) return { state: "no_permission", missing };
  return summarize(charges, subs, /^[rs]k_test_/.test(process.env.STRIPE_SECRET_KEY ?? ""));
}
