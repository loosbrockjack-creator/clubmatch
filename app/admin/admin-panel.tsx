"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAccount } from "@/lib/account";
import { ClubsPage } from "./clubs";
import { loadAdminData, resetAdminData, useAdminData } from "./data";
import { OverviewPage } from "./overview";
import { RevenuePage } from "./revenue";
import { Shell, type PageId } from "./shell";
import { StudentsPage } from "./students";

const PAGES: Record<PageId, () => React.ReactNode> = {
  overview: OverviewPage,
  students: StudentsPage,
  clubs: ClubsPage,
  revenue: RevenuePage,
};

export function AdminPanel() {
  const account = useAccount();
  const router = useRouter();
  const search = useSearchParams();
  const signedInAs = account.status === "signed-in" ? account.userId : null;

  useEffect(() => {
    if (account.status === "signed-out") router.replace(`/login?next=${encodeURIComponent("/admin")}`);
  }, [account.status, router]);

  // Nothing stays in memory once this account leaves the page.
  useEffect(() => {
    if (!signedInAs) return;
    void loadAdminData("overview");
    return resetAdminData;
  }, [signedInAs]);

  if (!signedInAs) return <Waiting />;
  const asked = search.get("tab") ?? "";
  return <Gate page={asked in PAGES ? (asked as PageId) : "overview"} />;
}

/** The overview call doubles as the access check: 404 means not an admin. */
function Gate({ page }: { page: PageId }) {
  const overview = useAdminData("overview");
  if (!overview.data) {
    if (overview.status === 404) return <NotFound />;
    if (!overview.error) return <Waiting />;
    return (
      <div className="shell py-20">
        <div role="alert" className="card mx-auto max-w-md px-6 py-10 text-center">
          <p className="text-[15px] text-ink-soft">Couldn&apos;t reach the dashboard. Check your connection.</p>
          <button type="button" onClick={overview.reload} className="btn btn-secondary mt-5">
            Try again
          </button>
        </div>
      </div>
    );
  }
  const Page = PAGES[page];
  return (
    <Shell page={page}>
      <Page />
    </Shell>
  );
}

function Waiting() {
  return (
    <div className="shell py-12" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-10 w-56 rounded-[8px]" />
      <div className="skeleton mt-8 h-72 rounded-[14px]" />
    </div>
  );
}

/** Same look as the site's 404, so the page doesn't confirm it exists. */
function NotFound() {
  return (
    <div className="shell py-28">
      <div className="mx-auto max-w-md text-center">
        <p className="eyebrow">404</p>
        <h1 className="display mt-5 text-[34px] text-cardinal">We could not find that page.</h1>
        <div className="mx-auto mt-5 h-1 w-[54px] bg-gold" />
        <p className="mt-5 text-[15.5px] leading-relaxed text-ink-soft">
          The club or page you were looking for may have moved.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/explore" className="btn btn-primary">
            Browse all clubs
          </Link>
          <Link href="/" className="btn btn-secondary">
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
