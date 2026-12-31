/** Shapes the owner dashboard (/admin) gets from /api/admin/*. Client safe. */

export type Count = { label: string; count: number };

/** One status per student, first match wins in this order. See studentStatus(). */
export const STUDENT_STATUSES = ["unfinished", "new", "active", "quiet"] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export type AdminStudent = {
  id: string;
  name: string | null;
  email: string | null;
  major: string | null;
  classYear: string | null;
  status: StudentStatus;
  onboarded: boolean;
  tookQuiz: boolean;
  visible: boolean;
  interests: number;
  saves: number;
  officerOf: string[];
  createdAt: string;
  lastSeen: string | null;
};

/** One standing per club, first match wins in this order. See clubStanding(). */
export const CLUB_STANDINGS = ["past_due", "canceling", "lapsed", "quiet", "active"] as const;
export type ClubStanding = (typeof CLUB_STANDINGS)[number];

export type AdminClub = {
  slug: string;
  name: string;
  standing: ClubStanding;
  paid: boolean;
  /** A made-up club for showing prospective clients. Never part of a total. */
  demo: boolean;
  payerGone: boolean;
  periodEnd: string | null;
  lastEventAt: string | null;
  profileUpdatedAt: string | null;
  officers: number;
  members: number;
  interests30d: number;
  views30d: number;
  createdAt: string;
};

export type AdminDemand = {
  slug: string;
  name: string;
  interests: number;
  interests30d: number;
  saves: number;
  saves30d: number;
  views30d: number;
  claimViews30d: number;
  pendingClaim: boolean;
  score: number;
};

export type AdminOverview = {
  generatedAt: string;
  /** False until migration 0017 runs. Last seen then falls back to the last sign-in code. */
  lastSeenTracked: boolean;
  students: {
    total: number;
    onboarded: number;
    tookQuiz: number;
    interested: number;
    byStatus: Record<StudentStatus, number>;
    active30d: number;
  };
  /** Iowa State calendar days, oldest first, ending today. The arrays below line up with it. */
  days: string[];
  daily: { signups: number[]; interests: number[]; saves: number[]; clubs: number[] };
  majors: Count[];
  newest: AdminStudent[];
  clubs: { claimed: number; paying: number } & Record<ClubStanding, number>;
  waiting: { claims: number; oldestClaimAt: string | null; reports: number };
};

export type RevenuePayment = {
  id: string;
  /** Null when a payment isn't tied to a club. */
  clubSlug: string | null;
  clubName: string | null;
  status: "paid" | "refunded" | "partly_refunded" | "failed";
  /** After refunds, in cents. Zero when it failed. */
  net: number;
  amount: number;
  createdAt: string;
};

export type RevenuePlan = {
  clubSlug: string | null;
  clubName: string | null;
  amount: number;
  /** "every 6 months" */
  every: string;
  periodEnd: string | null;
  state: "renewing" | "ending" | "past_due";
};

export type AdminRevenue =
  | {
      state: "ready";
      /** True when the key is a Stripe test key, so nothing here is real money. */
      test: boolean;
      /** Cents, after refunds and before Stripe's fees. */
      collected: number;
      refunded: number;
      payingClubs: number;
      pastDue: number;
      /** Cents a year if every plan that's set to renew keeps renewing. */
      yearlyRunRate: number;
      /** Last 12 months, oldest first. `month` is YYYY-MM. */
      months: { month: string; net: number }[];
      /** Net cents per day for days with a payment, YYYY-MM-DD. */
      days: Record<string, number>;
      plans: RevenuePlan[];
      payments: RevenuePayment[];
    }
  | { state: "not_connected" }
  /** The key works but may not read these. Stripe calls each one by this name. */
  | { state: "no_permission"; missing: string[] };

export const ADMIN_SECTIONS = ["overview", "students", "clubs", "demand", "revenue"] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export const EXPORTABLE = ["students", "clubs", "demand"] as const;
export type Exportable = (typeof EXPORTABLE)[number];

/* ---- The owner's half of /inbox ---- */

export type OwnerClaim = {
  id: string;
  clubSlug: string;
  clubName: string;
  email: string;
  role: string;
  note: string | null;
  createdAt: string;
};

export type OwnerReport = {
  id: number;
  reason: string;
  createdAt: string;
  reporter: { id: string; name: string | null; email: string | null };
  target: { id: string; name: string | null; email: string | null };
};

export type OwnerInbox = { owner: boolean; claims: OwnerClaim[]; reports: OwnerReport[] };
