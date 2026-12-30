import { clubs } from "./clubs";
import {
  ACADEMIC_AREA_BY_ID,
  COUNCIL_BY_ID,
  CAREER_BY_ID,
  COMMITMENT_BY_ID,
  COMMITMENT_ORDER,
  COMMITMENT_TEXT,
  COMMUNITY_PHRASE,
  WANT_PHRASE,
  areasFor,
  joinWithAnd,
  wantsFromLegacy,
} from "./taxonomy";
import type {
  ClubSummary,
  CommunityId,
  GreekInterest,
  MatchResult,
  Preferences,
  WantId,
} from "./types";

/*
 * Smart Match scoring. Deterministic and explainable: AI only shapes the
 * inputs (resume upload, "Anything specific?" box) and the wording of reasons.
 *
 * Three rules do most of the work:
 * 1. Relevance gate. A club is only a match if it lines up with something
 *    specific the student picked: their academic area, a career, or a topic
 *    they typed. Being open to all majors or meeting weekly is not a match.
 * 2. Opt-in audiences. Faith, culture, identity, and international clubs only
 *    appear for students who asked for that community, in their own section.
 *    Residence halls never appear in quiz results, and grad-only groups
 *    appear only for graduate students.
 * 3. Rarity. A "what you want" answer that most clubs offer ("friends and
 *    community") counts for less than one few clubs offer ("compete").
 */

const WEIGHTS = {
  academic: 30,
  career: 30,
  wants: 15,
  commitment: 10,
} as const;

/**
 * A typed topic that hits a club's topics is the strongest signal there is.
 * Topics read from a resume count for less: the student didn't say them here,
 * and a resume lists plenty of things nobody wants a club for.
 */
const TOPIC_POINTS = [45, 15] as const;
const RESUME_TOPIC_POINTS = [20, 8] as const;

/** A general club that also serves a community the student opted in to. */
const COMMUNITY_BONUS = 15;

/** A club built for the student's own gender (a women's team for a woman). */
const GENDER_BONUS = 10;

/**
 * A graduate-only club for a graduate student. Small on purpose: the club
 * still has to fit their area, careers, or topics to be shown, so this only
 * lifts the grad groups that already fit above general clubs that fit as well.
 */
const GRADUATE_BONUS = 10;

/** A club in the area a student's careers point to, when it isn't their own. */
const NEAR_AREA_SHARE = 0.4;

/** Which academic area each career usually sits in. */
const CAREER_AREAS: Record<string, string[]> = {
  finance: ["business"],
  accounting: ["business"],
  consulting: ["business"],
  marketing: ["business"],
  "real-estate": ["business"],
  "supply-chain": ["business"],
  entrepreneurship: ["business"],
  software: ["computing"],
  "data-ai": ["computing"],
  cybersecurity: ["computing"],
  "engineering-design": ["engineering"],
  architecture: ["design"],
  "agriculture-food": ["agriculture"],
  healthcare: ["liberal-arts", "human-sciences"],
  "media-comm": ["liberal-arts"],
};

/** Chapters: opting in to Greek life is the main signal. */
const GREEK_BONUS = { exact: 22, either: 16 } as const;
const GREEK_FOCUS_BONUS = 10;

/** How many chapters Results suggests; /greek is where to browse every one. */
export const GREEK_SUGGESTIONS = 4;

/** How many opt-in community clubs Results suggests. */
export const COMMUNITY_SUGGESTIONS = 6;

/** Results show this many, then "Show more" adds this many at a time. */
export const RESULTS_PAGE = 20;

/** Below this a club matched something, but too little to recommend. */
export const MATCH_THRESHOLD = 40;

/** Distance in commitment steps -> share of the commitment weight awarded. */
const COMMITMENT_FALLOFF = [1, 0.6, 0.25, 0];

const RANKED_AUDIENCES = new Set(["general", "honor", "governance"]);
const COMMUNITY_AUDIENCES = new Set(["identity", "faith", "international"]);

/** Which SFE affiliation tag lines up with each quiz academic area. */
const AFFILIATION_FOR_AREA: Partial<Record<string, string>> = {
  engineering: "STEM",
  computing: "STEM",
  agriculture: "Agriculture",
  design: "Architecture",
};

const FOCUS_PHRASE: Record<string, string> = {
  STEM: "A STEM-focused chapter",
  Agriculture: "An agriculture-focused chapter",
  Architecture: "An architecture-focused chapter",
};

/**
 * Rarity weight per "want", from how many rankable clubs offer it. The most
 * common want is worth 0.35 of the rarest. Computed once from the directory.
 */
const WANT_WEIGHT: Record<WantId, number> = (() => {
  const pool = clubs.filter((c) => RANKED_AUDIENCES.has(c.audience));
  const counts = new Map<WantId, number>();
  for (const club of pool) {
    for (const want of club.wants) counts.set(want, (counts.get(want) ?? 0) + 1);
  }
  const idf = new Map<WantId, number>();
  for (const [want, count] of counts) idf.set(want, Math.log(pool.length / count));
  const values = Array.from(idf.values());
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const out = {} as Record<WantId, number>;
  for (const [want, value] of idf) {
    out[want] = hi === lo ? 1 : 0.35 + (0.65 * (value - lo)) / (hi - lo);
  }
  return out;
})();

function wantWeight(want: WantId): number {
  return WANT_WEIGHT[want] ?? 0.35;
}

/**
 * Rarity per topic. A topic two clubs share ("k-pop") is a strong signal; one
 * fifteen clubs share ("volunteering") is barely one. 1 down to 0.4.
 */
const TOPIC_COUNT: Map<string, number> = (() => {
  const counts = new Map<string, number>();
  for (const club of clubs) {
    for (const topic of club.topics) {
      const key = topic.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
})();

function topicWeight(topic: string): number {
  const count = TOPIC_COUNT.get(topic) ?? 1;
  return Math.max(0.4, Math.min(1, 1 - (count - 2) / 15));
}

/** Topic keywords display with their usual capitals ("K-pop", "MCAT"). */
const TOPIC_CASE: [RegExp, string][] = [
  [/\bk-pop\b/g, "K-pop"],
  [/\bai\b/g, "AI"],
  [/\bml\b/g, "ML"],
  [/\bnasa\b/g, "NASA"],
  [/\bcpa\b/g, "CPA"],
  [/\bmcat\b/g, "MCAT"],
  [/\blgbtq\+?/g, "LGBTQ+"],
  [/\besports\b/g, "esports"],
  [/\bstem\b/g, "STEM"],
  [/\bdei\b/g, "DEI"],
];

export function displayTopic(topic: string): string {
  return TOPIC_CASE.reduce((text, [rx, to]) => text.replace(rx, to), topic);
}

/** The student's merged answer, reading answers saved before it existed. */
export function wantsFor(prefs: Preferences): WantId[] {
  if (prefs.wants && prefs.wants.length > 0) return prefs.wants;
  return wantsFromLegacy(prefs.goals ?? [], prefs.experiences ?? []);
}

/** Graduate and professional students see graduate-only clubs. Everyone else doesn't. */
export function isGraduate(prefs: Preferences): boolean {
  return prefs.level === "graduate";
}

export function communitiesFor(prefs: Preferences): CommunityId[] {
  return prefs.communities ?? [];
}

export function topicsFor(prefs: Preferences): string[] {
  return (prefs.topics ?? []).map((t) => t.toLowerCase());
}

export function resumeTopicsFor(prefs: Preferences): string[] {
  const typed = new Set(topicsFor(prefs));
  return (prefs.resumeTopics ?? []).map((t) => t.toLowerCase()).filter((t) => !typed.has(t));
}

export function greekInterest(prefs: Preferences): GreekInterest {
  return prefs.greek ?? "no";
}

/** Whether a chapter can appear for this student at all. */
export function allowedForPrefs(prefs: Preferences, club: ClubSummary): boolean {
  if (!club.greek) return true;
  const interest = greekInterest(prefs);
  if (interest === "no") return false;
  return interest === "either" || interest === club.greek.kind;
}

/* ---- components ---------------------------------------------------------- */

function hasArea(prefs: Preferences) {
  return areasFor(prefs).length > 0;
}

/**
 * A club built for one gender is left out for a student of the other. "Prefer
 * not to say", and answers saved before the question, see every club.
 */
/* "Other" and "Prefer not to say" both land here: every club, no bonus. */
export function genderConflict(prefs: Preferences, club: ClubSummary): boolean {
  if (!club.genderFocus) return false;
  if (prefs.gender === "male") return club.genderFocus === "women";
  if (prefs.gender === "female") return club.genderFocus === "men";
  return false;
}

function genderMatches(prefs: Preferences, club: ClubSummary): boolean {
  return (
    (prefs.gender === "female" && club.genderFocus === "women") ||
    (prefs.gender === "male" && club.genderFocus === "men")
  );
}

/** The picked areas a club is built for, in the order the student picked them. */
function hitAreas(prefs: Preferences, club: ClubSummary) {
  return areasFor(prefs).filter((a) => club.academicAreas.includes(a));
}

/**
 * Whether a club can be in the main ranked list for this student. Graduate
 * groups are out for undergrads (they can't join), with one exception: the
 * College of Veterinary Medicine's clubs are all graduate groups, so a student
 * who picked Veterinary Medicine gets them. Graduate students get every
 * graduate group. Either way a graduate club built around a faith or culture
 * stays opt-in like any other.
 */
export function isRankable(prefs: Preferences, club: ClubSummary): boolean {
  if (genderConflict(prefs, club)) return false;
  if (RANKED_AUDIENCES.has(club.audience)) return true;
  if (club.audience !== "graduate") return false;
  const open =
    isGraduate(prefs) ||
    (club.academicAreas.includes("veterinary") && areasFor(prefs).includes("veterinary"));
  if (!open) return false;
  return (
    club.communityTags.length === 0 ||
    club.communityTags.some((t) => communitiesFor(prefs).includes(t))
  );
}

function academicPart(prefs: Preferences, club: ClubSummary) {
  // A club tagged with many areas is general, not built for this one.
  const focus = club.academicAreas.length > 2 ? 0.7 : 1;
  const hit = hitAreas(prefs, club).length > 0;
  if (hit) return { points: WEIGHTS.academic * focus, hit: true, near: false };
  // Careers point at an area too: an undecided student who wants accounting,
  // or an engineer who wants finance, should see business clubs, a step down.
  const implied = new Set(prefs.careers.flatMap((c) => CAREER_AREAS[c] ?? []));
  const near = club.academicAreas.some((a) => implied.has(a));
  return { points: near ? WEIGHTS.academic * NEAR_AREA_SHARE * focus : 0, hit: false, near };
}

function careerPart(prefs: Preferences, club: ClubSummary) {
  const hits = prefs.careers.filter((c) => club.careerPaths.includes(c));
  if (hits.length === 0) return { points: 0, hits };
  const base = hits.length >= 2 ? 1 : 0.75;
  const focus = club.careerPaths.length >= 3 ? 0.92 : 1;
  return { points: WEIGHTS.career * base * focus, hits };
}

function wantsPart(wants: WantId[], club: ClubSummary) {
  if (wants.length === 0) return { points: 0, hits: [] as WantId[] };
  const hits = wants.filter((w) => club.wants.includes(w));
  // Full credit for matching the student's two most distinctive answers.
  const target = [...wants]
    .map(wantWeight)
    .sort((a, b) => b - a)
    .slice(0, 2)
    .reduce((sum, w) => sum + w, 0);
  const got = hits.map(wantWeight).reduce((sum, w) => sum + w, 0);
  return { points: WEIGHTS.wants * Math.min(1, got / target), hits };
}

function commitmentPart(prefs: Preferences, club: ClubSummary) {
  const pref = prefs.commitment;
  // SFE publishes no time commitment for chapters, so don't pretend to match it.
  if (!pref || pref === "flexible" || club.greek) {
    return { points: WEIGHTS.commitment * 0.8, exact: false };
  }
  const distance = Math.abs(
    COMMITMENT_ORDER.indexOf(pref) - COMMITMENT_ORDER.indexOf(club.commitmentLevel),
  );
  const falloff = COMMITMENT_FALLOFF[Math.min(distance, COMMITMENT_FALLOFF.length - 1)];
  return { points: WEIGHTS.commitment * falloff, exact: distance === 0 };
}

function topicHits(topics: string[], club: ClubSummary): string[] {
  if (topics.length === 0) return [];
  return club.topics
    .map((t) => t.toLowerCase())
    .filter((t) => topics.includes(t))
    .sort((a, b) => topicWeight(b) - topicWeight(a));
}

function topicPoints(hits: string[], points: readonly number[]) {
  return hits
    .slice(0, points.length)
    .reduce((sum, topic, i) => sum + points[i] * topicWeight(topic), 0);
}

/** What a perfect club would score for this student. */
function denominator(prefs: Preferences) {
  // "Other" can't match a club, so it must not count against the student.
  const realCareers = prefs.careers.filter((c) => c !== "other");
  return (
    (hasArea(prefs) ? WEIGHTS.academic : 0) +
    (realCareers.length > 0 ? WEIGHTS.career : 0) +
    WEIGHTS.wants +
    WEIGHTS.commitment
  );
}

/* ---- reasons -------------------------------------------------------------- */

interface Parts {
  academic: ReturnType<typeof academicPart>;
  career: ReturnType<typeof careerPart>;
  wants: ReturnType<typeof wantsPart>;
  commitment: ReturnType<typeof commitmentPart>;
  topics: string[];
  resumeTopics: string[];
  communities: CommunityId[];
  /** A graduate-only club shown to a graduate student. */
  graduate?: boolean;
}

function buildReasons(prefs: Preferences, club: ClubSummary, parts: Parts): string[] {
  const candidates: { text: string; weight: number }[] = [];

  if (club.greek) {
    const interest = greekInterest(prefs);
    const council = club.greek.council ? COUNCIL_BY_ID[club.greek.council].name : "";
    const kindPlural = club.greek.kind === "fraternity" ? "fraternities" : "sororities";
    if (interest !== "no") {
      candidates.push({
        text: council
          ? `${council} chapter, and you said you're open to ${kindPlural}.`
          : `You said you're open to ${kindPlural}.`,
        weight: 100,
      });
    }
    const focus = chapterFocus(prefs, club);
    if (focus) {
      candidates.push({ text: `${FOCUS_PHRASE[focus]}, which fits your major.`, weight: 90 });
    }
  }

  if (parts.topics.length > 0) {
    candidates.push({
      text: `You're into ${joinWithAnd(parts.topics.slice(0, 2))}, and that's what this club does.`,
      weight: 200,
    });
  } else if (parts.resumeTopics.length > 0) {
    candidates.push({
      text: `Your resume mentions ${joinWithAnd(parts.resumeTopics.slice(0, 2).map(displayTopic))}, and that's what this club does.`,
      weight: 50,
    });
  }

  if (parts.career.hits.length > 0) {
    const labels = parts.career.hits
      .slice(0, 2)
      .map((id) => CAREER_BY_ID[id].label.toLowerCase().replace(/\bai\b/, "AI"));
    candidates.push({
      text: `Matches your interest in ${joinWithAnd(labels)}.`,
      weight: parts.career.points + 1,
    });
  }

  if (parts.academic.hit && hasArea(prefs) && !club.greek) {
    const labels = hitAreas(prefs, club)
      .slice(0, 2)
      .map((a) => ACADEMIC_AREA_BY_ID[a].label.toLowerCase());
    candidates.push({
      text: `Built for ${joinWithAnd(labels)} students.`,
      weight: parts.academic.points,
    });
  }

  if (parts.academic.near && !parts.academic.hit && parts.career.hits.length === 0) {
    const area = club.academicAreas.find((a) =>
      prefs.careers.some((c) => (CAREER_AREAS[c] ?? []).includes(a)),
    );
    if (area) {
      candidates.push({
        text: `A ${ACADEMIC_AREA_BY_ID[area as keyof typeof ACADEMIC_AREA_BY_ID].label.toLowerCase()} club, close to the careers you picked.`,
        weight: parts.academic.points,
      });
    }
  }

  if (parts.graduate) {
    candidates.push({ text: "A club for graduate students.", weight: 70 });
  }

  if (parts.communities.length > 0) {
    candidates.push({
      text: `A place to find ${COMMUNITY_PHRASE[parts.communities[0]]}, which you asked for.`,
      weight: 60,
    });
  }

  if (parts.wants.hits.length > 0) {
    const phrases = [...parts.wants.hits]
      .sort((a, b) => wantWeight(b) - wantWeight(a))
      .slice(0, 2)
      .map((id) => WANT_PHRASE[id]);
    candidates.push({
      text: `Good for ${joinWithAnd(phrases)}.`,
      weight: parts.wants.points,
    });
  }

  if (parts.commitment.exact && prefs.commitment && prefs.commitment !== "flexible") {
    const label = COMMITMENT_BY_ID[prefs.commitment].label.toLowerCase();
    candidates.push({
      text: `Fits the ${label} you have.`,
      weight: parts.commitment.points,
    });
  }

  // Honor societies always say how you get in, so two reasons plus the note.
  const honor = club.audience === "honor";
  const reasons = candidates
    .sort((a, b) => b.weight - a.weight)
    .slice(0, honor ? 2 : 3)
    .map((c) => c.text);

  if (honor) reasons.push("Membership is by invitation or academic standing.");

  if (reasons.length === 0) {
    reasons.push(
      `${club.categories[0] ?? "Student"} organization, ${COMMITMENT_TEXT[club.commitmentLevel].toLowerCase()}.`,
    );
  }

  return reasons;
}

/* ---- scoring -------------------------------------------------------------- */

/** The chapter's SFE focus tag, if it lines up with any area the student picked. */
function chapterFocus(prefs: Preferences, club: ClubSummary): string | undefined {
  return areasFor(prefs)
    .map((a) => AFFILIATION_FOR_AREA[a])
    .find((tag): tag is string => Boolean(tag) && Boolean(club.greek?.affiliations.includes(tag as string)));
}

function scoreChapter(prefs: Preferences, club: ClubSummary): MatchResult {
  const wants = wantsPart(wantsFor(prefs), club);
  const commitment = commitmentPart(prefs, club);
  const interest = greekInterest(prefs);
  const greek = !club.greek
    ? 0
    : interest === club.greek.kind
      ? GREEK_BONUS.exact
      : interest === "either"
        ? GREEK_BONUS.either
        : 0;
  const focusPoints = chapterFocus(prefs, club) ? GREEK_FOCUS_BONUS : 0;
  const total = wants.points + commitment.points + greek + focusPoints;
  const max = WEIGHTS.wants + WEIGHTS.commitment + GREEK_BONUS.exact;
  return {
    club,
    score: Math.min(98, Math.round((total / max) * 100)),
    eligible: allowedForPrefs(prefs, club),
    reasons: buildReasons(prefs, club, {
      academic: { points: 0, hit: false, near: false },
      career: { points: 0, hits: [] },
      wants,
      commitment,
      topics: [],
      resumeTopics: [],
      communities: [],
    }),
  };
}

export function scoreClub(prefs: Preferences, club: ClubSummary): MatchResult {
  if (club.greek) return scoreChapter(prefs, club);

  const academic = academicPart(prefs, club);
  const career = careerPart(prefs, club);
  const wants = wantsPart(wantsFor(prefs), club);
  const commitment = commitmentPart(prefs, club);
  const topics = topicHits(topicsFor(prefs), club);
  const resumeTopics = topicHits(resumeTopicsFor(prefs), club);
  const communities = club.communityTags.filter((t) => communitiesFor(prefs).includes(t));
  const graduate = isGraduate(prefs) && club.audience === "graduate";

  let total =
    academic.points +
    career.points +
    wants.points +
    commitment.points +
    topicPoints(topics, TOPIC_POINTS) +
    topicPoints(resumeTopics, RESUME_TOPIC_POINTS) +
    (communities.length > 0 ? COMMUNITY_BONUS : 0) +
    (genderMatches(prefs, club) ? GENDER_BONUS : 0) +
    (graduate ? GRADUATE_BONUS : 0);

  // A club limited to one major is a poor fit for a student in another.
  if (!club.openToAllMajors && hasArea(prefs) && !academic.hit) total *= 0.5;
  if (club.audience === "honor") total *= 0.9;

  const specific =
    academic.hit ||
    academic.near ||
    career.hits.length > 0 ||
    topics.length > 0 ||
    resumeTopics.length > 0 ||
    // A grad group for any major is relevant to a grad student by itself.
    (graduate && (club.openToAllMajors || club.academicAreas.length === 0));
  const eligible = COMMUNITY_AUDIENCES.has(club.audience)
    ? communities.length > 0
    : isRankable(prefs, club) && specific;

  const max = denominator(prefs);
  const score = max > 0 ? Math.min(98, Math.round((total / max) * 100)) : 0;

  return {
    club,
    score,
    eligible,
    reasons: buildReasons(prefs, club, {
      academic,
      career,
      wants,
      commitment,
      topics: topics.map((t) => interestLabelFor(prefs, t)),
      resumeTopics,
      communities,
      graduate,
    }),
  };
}

/** The interest a student picked that a topic belongs to, else the topic itself. */
function interestLabelFor(prefs: Preferences, topic: string): string {
  const pick = (prefs.interests ?? []).find((i) => i.topics.includes(topic));
  return pick ? pick.label : displayTopic(topic);
}

/**
 * The fit an officer may see in their leads list. Opt-in communities and
 * typed topics are private: a faith or culture club must never learn who asked
 * for that community, so both are dropped before scoring, and a club the
 * student would only see because of them scores 0.
 */
export function scoreForOfficers(prefs: Preferences, club: ClubSummary): number {
  const shared: Preferences = {
    ...prefs,
    communities: [],
    interests: [],
    topics: [],
    resumeTopics: [],
    gender: null,
  };
  if (club.greek) return allowedForPrefs(shared, club) ? scoreClub(shared, club).score : 0;
  const result = scoreClub(shared, club);
  return result.eligible ? result.score : 0;
}

/** djb2, for a stable tie-break that differs from student to student. */
function hash(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = (h * 33) ^ input.charCodeAt(i);
  return h >>> 0;
}

function seedFor(prefs: Preferences) {
  return [
    ...areasFor(prefs),
    ...wantsFor(prefs),
    ...prefs.careers,
    prefs.commitment,
    prefs.greek,
    prefs.level,
    ...topicsFor(prefs),
    ...resumeTopicsFor(prefs),
  ].join("|");
}

/** Fewer tags means a club built for something, which beats a catch-all. */
function specificity(club: ClubSummary) {
  return club.academicAreas.length + club.careerPaths.length;
}

/**
 * Ranked clubs for the main results list. Chapters and opt-in community clubs
 * are suggested separately (matchChapters, matchCommunities).
 */
export function matchClubs(prefs: Preferences, pool: ClubSummary[] = clubs): MatchResult[] {
  const seed = seedFor(prefs);
  const ranked = pool
    .filter((club) => !club.greek && isRankable(prefs, club))
    .map((club) => scoreClub(prefs, club))
    .filter((result) => result.eligible && result.score >= MATCH_THRESHOLD)
    .sort(
      (a, b) =>
        b.score - a.score ||
        specificity(a.club) - specificity(b.club) ||
        hash(seed + a.club.slug) - hash(seed + b.club.slug),
    );
  // Clubs that only sit near a career's area are filler past a handful: an
  // engineer who picked finance needs a few business clubs, not forty.
  let nearOnly = 0;
  return ranked.filter((result) => {
    if (!isNearOnly(prefs, result.club)) return true;
    nearOnly += 1;
    return nearOnly <= MAX_NEAR_ONLY;
  });
}

const MAX_NEAR_ONLY = 5;

/** Fit points a resume pick loses per commitment step it runs over their time. */
const AI_OVER_TIME_PENALTY = [0, 5, 15, 25];

/**
 * The resume path's main list. The AI already judged fit from the whole
 * resume; this only applies what the student told us after: gender (never
 * sent to the AI) and how much time they have.
 */
export function matchAiPicks(prefs: Preferences, pool: ClubSummary[] = clubs): MatchResult[] {
  const bySlug = new Map(pool.map((club) => [club.slug, club]));
  const pref = prefs.commitment;
  const results: MatchResult[] = [];
  for (const pick of prefs.aiPicks ?? []) {
    const club = bySlug.get(pick.slug);
    if (!club || club.greek || !isRankable(prefs, club)) continue;
    let score = pick.fit;
    if (pref && pref !== "flexible") {
      const over =
        COMMITMENT_ORDER.indexOf(club.commitmentLevel) - COMMITMENT_ORDER.indexOf(pref);
      if (over > 0) score -= AI_OVER_TIME_PENALTY[Math.min(over, AI_OVER_TIME_PENALTY.length - 1)];
    }
    results.push({
      club,
      score: Math.max(1, Math.min(98, Math.round(score))),
      reasons: pick.reason ? [pick.reason] : [],
      eligible: true,
    });
  }
  return results.sort((a, b) => b.score - a.score);
}

/**
 * The student's matches by slug: exactly the list the results page ranks
 * (resume picks on the resume path, the rule-based ranking otherwise). Explore
 * badges and club pages read their fit from here so the same club never shows
 * two different percentages.
 */
export function matchesBySlug(prefs: Preferences): Map<string, MatchResult> {
  const list = prefs.aiPicks?.length ? matchAiPicks(prefs) : matchClubs(prefs);
  return new Map(list.map((result) => [result.club.slug, result]));
}

/**
 * A club's fit for one student, consistent with the results page. On the
 * resume path a picked club takes the AI's score with its reason first; a club
 * the resume didn't pick is not a match.
 */
export function fitFor(prefs: Preferences, club: ClubSummary): MatchResult {
  const rule = scoreClub(prefs, club);
  if (club.greek || !prefs.aiPicks?.length) return rule;
  const pick = matchAiPicks(prefs, [club])[0];
  if (!pick) return { ...rule, eligible: false };
  return {
    ...rule,
    score: pick.score,
    eligible: true,
    reasons: [...pick.reasons, ...rule.reasons.filter((r) => !pick.reasons.includes(r))],
  };
}

function isNearOnly(prefs: Preferences, club: ClubSummary) {
  const academic = academicPart(prefs, club);
  return (
    academic.near &&
    !academic.hit &&
    careerPart(prefs, club).hits.length === 0 &&
    topicHits([...topicsFor(prefs), ...resumeTopicsFor(prefs)], club).length === 0
  );
}

/**
 * Faith, culture, identity, and international clubs for a student who asked
 * for that community. Typed topics ("catholic", "korean") rank first. With more
 * than one community picked, suggestions take turns so each one shows up.
 */
export function matchCommunities(
  prefs: Preferences,
  limit = COMMUNITY_SUGGESTIONS,
  pool: ClubSummary[] = clubs,
): { results: MatchResult[]; total: number } {
  const wanted = communitiesFor(prefs);
  if (wanted.length === 0) return { results: [], total: 0 };
  const topics = [...topicsFor(prefs), ...resumeTopicsFor(prefs)];
  const wants = wantsFor(prefs);
  const seed = seedFor(prefs);
  const all = pool
    .filter(
      (club) =>
        COMMUNITY_AUDIENCES.has(club.audience) &&
        club.communityTags.some((t) => wanted.includes(t)),
    )
    .map((club) => ({
      result: scoreClub(prefs, club),
      topicCount: topicHits(topics, club).length,
      wantCount: wants.filter((w) => club.wants.includes(w)).length,
    }))
    .sort(
      (a, b) =>
        b.topicCount - a.topicCount ||
        b.wantCount - a.wantCount ||
        hash(seed + a.result.club.slug) - hash(seed + b.result.club.slug),
    );

  // Clubs that match a typed topic go first; then take turns by community.
  const picked: MatchResult[] = [];
  const used = new Set<string>();
  for (const entry of all) {
    if (picked.length >= limit || entry.topicCount === 0) break;
    picked.push(entry.result);
    used.add(entry.result.club.id);
  }
  const queues = wanted.map((community) =>
    all.filter((e) => e.result.club.communityTags.includes(community)),
  );
  let added = true;
  while (picked.length < limit && added) {
    added = false;
    for (const queue of queues) {
      const next = queue.find((e) => !used.has(e.result.club.id));
      if (next && picked.length < limit) {
        picked.push(next.result);
        used.add(next.result.club.id);
        added = true;
      }
    }
  }
  return { results: picked, total: all.length };
}

/**
 * The best clubs for each interest the student picked, so a niche interest
 * ("K-pop") always gets a visible answer even when career-matched clubs
 * outscore it in the main list. Answers saved before interests were picked
 * from a list fall back to their typed topics.
 */
export function matchTopics(
  prefs: Preferences,
  perTopic = 2,
  pool: ClubSummary[] = clubs,
): { topic: string; results: MatchResult[] }[] {
  const groups =
    prefs.interests && prefs.interests.length > 0
      ? prefs.interests.slice(0, 3).map((i) => ({ label: i.label, topics: new Set(i.topics) }))
      : topicsFor(prefs)
          .slice(0, 3)
          .map((t) => ({ label: displayTopic(t), topics: new Set([t]) }));
  if (groups.length === 0) return [];
  const seed = seedFor(prefs);
  const used = new Set<string>();
  const out: { topic: string; results: MatchResult[] }[] = [];
  for (const group of groups) {
    const results = pool
      .filter(
        (club) =>
          !club.greek &&
          isRankable(prefs, club) &&
          club.topics.some((t) => group.topics.has(t.toLowerCase())),
      )
      .map((club) => scoreClub(prefs, club))
      .filter((r) => r.eligible && !used.has(r.club.id))
      .sort((a, b) => b.score - a.score || hash(seed + a.club.slug) - hash(seed + b.club.slug))
      .slice(0, perTopic);
    results.forEach((r) => used.add(r.club.id));
    if (results.length > 0) out.push({ topic: group.label, results });
  }
  return out;
}

/**
 * A few chapters for a student who opted in to Greek life. Chapters look
 * alike to the quiz, so most tie; hashing the student's answers with the slug
 * spreads suggestions across all of them while staying stable for one student.
 */
export function matchChapters(
  prefs: Preferences,
  limit = GREEK_SUGGESTIONS,
  pool: ClubSummary[] = clubs,
): MatchResult[] {
  if (greekInterest(prefs) === "no") return [];
  const seed = seedFor(prefs);
  return pool
    .filter((club) => club.greek && allowedForPrefs(prefs, club))
    .map((club) => scoreClub(prefs, club))
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(Boolean(b.club.greek?.photo)) - Number(Boolean(a.club.greek?.photo)) ||
        hash(seed + a.club.slug) - hash(seed + b.club.slug),
    )
    .slice(0, limit);
}
