/**
 * Iowa State semester start dates, used to tell a returning student when a new
 * semester has begun since they last answered the quiz.
 *
 * Source: the Office of the Registrar's academic calendars page
 * (registrar.iastate.edu/calendar/future), first day of classes, fall and
 * spring, through spring 2032. Past that, `startFor` estimates from the
 * registrar's calendar principles (fall starts the Monday two weeks before
 * Labor Day; spring starts around the third Tuesday of January), which lands
 * within about a week. Add the next rows when the registrar publishes them.
 * Summer is not a term here: summer belongs to the spring term, so a student
 * hears about the new semester when fall approaches.
 */

type Season = "spring" | "fall";

const START_DATES: Record<string, string> = {
  "fall-2024": "2024-08-26",
  "spring-2025": "2025-01-21",
  "fall-2025": "2025-08-25",
  "spring-2026": "2026-01-20",
  "fall-2026": "2026-08-24",
  "spring-2027": "2027-01-19",
  "fall-2027": "2027-08-23",
  "spring-2028": "2028-01-18",
  "fall-2028": "2028-08-21",
  "spring-2029": "2029-01-16",
  "fall-2029": "2029-08-20",
  "spring-2030": "2030-01-14",
  "fall-2030": "2030-08-19",
  "spring-2031": "2031-01-13",
  "fall-2031": "2031-08-18",
  "spring-2032": "2032-01-12",
};

/** The prompt opens this many days before classes start, when students plan. */
const OPENS_DAYS_BEFORE = 14;

/** Someone who answered this recently doesn't need to be asked again. */
const QUIET_DAYS_AFTER_QUIZ = 45;

const DAY = 24 * 60 * 60 * 1000;

/** A date in the student's own time zone, at midnight. */
function local(year: number, month: number, day: number): Date {
  return new Date(year, month, day);
}

function parse(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return local(y, m - 1, d);
}

/** First Monday of September, then two weeks back. */
function estimateFall(year: number): Date {
  const sept1 = local(year, 8, 1);
  const laborDay = 1 + ((8 - sept1.getDay()) % 7); // first Monday
  return local(year, 8, laborDay - 14);
}

/** Third Tuesday of January. */
function estimateSpring(year: number): Date {
  const jan1 = local(year, 0, 1);
  const firstTuesday = 1 + ((9 - jan1.getDay()) % 7);
  return local(year, 0, firstTuesday + 14);
}

/** The rule-based estimate, exported so a script can check it against the registrar rows. */
export function estimateStart(season: Season, year: number): Date {
  return season === "fall" ? estimateFall(year) : estimateSpring(year);
}

function startFor(season: Season, year: number): Date {
  const known = START_DATES[`${season}-${year}`];
  return known ? parse(known) : estimateStart(season, year);
}

/** Registrar rows, exported for the same script. */
export const REGISTRAR_STARTS = START_DATES;

export interface Term {
  /** "fall-2026". Stable, so it can be saved and compared. */
  id: string;
  /** When the prompt for this term begins to show. */
  opens: Date;
}

/** Which term a date falls in: the latest one whose window has opened. */
export function termAt(date: Date): Term {
  const year = date.getFullYear();
  const terms: Term[] = [];
  for (let y = year - 1; y <= year + 1; y++) {
    for (const season of ["spring", "fall"] as const) {
      terms.push({
        id: `${season}-${y}`,
        opens: new Date(startFor(season, y).getTime() - OPENS_DAYS_BEFORE * DAY),
      });
    }
  }
  terms.sort((a, b) => a.opens.getTime() - b.opens.getTime());
  let current = terms[0];
  for (const term of terms) {
    if (term.opens.getTime() <= date.getTime()) current = term;
  }
  return current;
}

/**
 * True when a new term has opened since the student answered the quiz, and they
 * didn't answer it just now. `completedAt` is the ISO time saved with their answers.
 */
export function newTermSince(completedAt: string, now: Date = new Date()): boolean {
  const answered = new Date(completedAt);
  if (!completedAt || Number.isNaN(answered.getTime())) return false;
  if (now.getTime() - answered.getTime() < QUIET_DAYS_AFTER_QUIZ * DAY) return false;
  return termAt(answered).id !== termAt(now).id;
}
