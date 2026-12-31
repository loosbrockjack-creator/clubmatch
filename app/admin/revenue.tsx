"use client";

import { useState } from "react";
import type { AdminRevenue, RevenuePayment, RevenuePlan } from "@/lib/admin-types";
import { BarChart, DataTable, TableToggle } from "./charts";
import { useAdminData } from "./data";
import { date, money, monthLabel } from "./format";
import { Badge, Card, CardHead, Empty, KpiStrip, LoadError, Loading, PageHead } from "./ui";

export function RevenuePage() {
  const { data, error, reload } = useAdminData("revenue");
  return (
    <>
      <PageHead
        title="Revenue"
        sub={
          data?.state === "ready" && data.test
            ? "Test payments from Stripe. None of this is real money."
            : "Read straight from your Stripe account."
        }
        tools={
          <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer" className="adm-btn">
            Open Stripe
          </a>
        }
      />
      {!data ? (
        error ? <LoadError message={error} onRetry={reload} /> : <Loading />
      ) : data.state === "ready" ? (
        <Ready data={data} />
      ) : (
        <Card label="Revenue">
          {data.state === "not_connected" ? (
            <Empty title="Stripe isn't connected">Add STRIPE_SECRET_KEY to the site&apos;s environment variables in Vercel.</Empty>
          ) : (
            <Empty title={`Your Stripe key can't read ${data.missing.join(" or ")} yet`}>
              In Stripe, open Developers, then API keys. Edit the restricted key ClubMatch uses, set {data.missing.join(" and ")} to
              Read, and save. Then refresh this page.
            </Empty>
          )}
        </Card>
      )}
    </>
  );
}

function Ready({ data }: { data: Extract<AdminRevenue, { state: "ready" }> }) {
  const [table, setTable] = useState(false);
  const none = data.payments.length === 0;
  const year = data.months.reduce((sum, month) => sum + month.net, 0);

  return (
    <div className="grid gap-4">
      <KpiStrip
        items={[
          { label: "Collected, all time", value: data.collected, format: money, note: data.refunded > 0 ? `${money(data.refunded)} refunded` : undefined },
          { label: "Paying clubs", value: data.payingClubs },
          { label: "Yearly run rate", value: data.yearlyRunRate, format: money },
          { label: "Past due", value: data.pastDue },
        ]}
      />
      <Card i={1} label="Collected by month">
        <CardHead
          title="Collected by month"
          sub={none ? undefined : `${money(year)} in the last 12 months, after refunds and before Stripe's fees`}
          tools={none ? undefined : <TableToggle on={table} onChange={() => setTable((v) => !v)} />}
        />
        {none ? (
          <Empty title="No payments yet">
            Clubs are free right now. Once you start charging, every payment shows up here on its own.
          </Empty>
        ) : table ? (
          <DataTable head={["Month", "Collected"]} rows={[...data.months].reverse().map((m) => [`${monthLabel(m.month)} ${m.month.slice(0, 4)}`, money(m.net)])} />
        ) : (
          <BarChart
            bars={data.months.map((m) => ({ label: monthLabel(m.month), value: m.net }))}
            name="Collected"
            format={money}
            label={`Collected by month: ${data.months.map((m) => `${monthLabel(m.month)} ${money(m.net)}`).join(", ")}`}
          />
        )}
      </Card>
      {!(none && data.plans.length === 0) && (
        <div className="grid gap-4 @4xl:grid-cols-2">
          <Card i={2} label="Plans">
            <CardHead title="Plans" sub="Soonest renewal first" />
            {data.plans.length === 0 ? (
              <Empty title="No clubs on a plan" />
            ) : (
              <ul>
                {data.plans.map((plan, i) => (
                  <PlanRow key={`${plan.clubSlug}-${i}`} plan={plan} />
                ))}
              </ul>
            )}
          </Card>
          <Card i={3} label="Recent payments">
            <CardHead title="Recent payments" sub={data.payments.length === 50 ? "Latest 50" : undefined} />
            <ul>
              {data.payments.map((payment) => (
                <PaymentRow key={payment.id} payment={payment} />
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}

const ROW = "flex items-center justify-between gap-4 border-t border-line py-3 text-[14px] first:border-t-0";

function PlanRow({ plan }: { plan: RevenuePlan }) {
  const when = plan.periodEnd ? date(plan.periodEnd) : null;
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <p className="truncate font-semibold">{plan.clubName ?? "Not tied to a club"}</p>
        <p className="text-[13px] text-ink-muted">
          {plan.state === "past_due" ? "Payment failed" : when ? `${plan.state === "ending" ? "Ends" : "Renews"} ${when}` : "No date set"}
        </p>
      </div>
      <div className="flex flex-none items-center gap-3">
        {plan.state === "past_due" && <Badge tone="bad">Past due</Badge>}
        {plan.state === "ending" && <Badge tone="warn">Canceling</Badge>}
        <p className="text-right">
          <span className="adm-num block font-semibold">{money(plan.amount)}</span>
          <span className="block text-[13px] text-ink-muted">{plan.every}</span>
        </p>
      </div>
    </li>
  );
}

const PAYMENT: Record<RevenuePayment["status"], { label: string; tone: "good" | "warn" | "bad" | undefined }> = {
  paid: { label: "Paid", tone: "good" },
  partly_refunded: { label: "Partly refunded", tone: "warn" },
  refunded: { label: "Refunded", tone: undefined },
  failed: { label: "Failed", tone: "bad" },
};

function PaymentRow({ payment }: { payment: RevenuePayment }) {
  const { label, tone } = PAYMENT[payment.status];
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <p className="truncate font-semibold">{payment.clubName ?? "Not tied to a club"}</p>
        <p className="text-[13px] text-ink-muted">{date(payment.createdAt)}</p>
      </div>
      <div className="flex flex-none items-center gap-3">
        <Badge tone={tone}>{label}</Badge>
        <span className="adm-num min-w-14 text-right font-semibold">{money(payment.amount)}</span>
      </div>
    </li>
  );
}
