# Matching Logic

Deterministic, explainable, and easy to tune. Implemented in `lib/matching.ts`.
Updated 2026-11-09 for Smart Match (see `12_SMART_MATCH_PLAN.md`), and
2026-11-14 for the two-path design below.

## One path
Everyone answers every step and is ranked by this doc. A resume or LinkedIn upload only
pre-fills the answers (`/api/ai/resume`: level, major, careers, wants, interest chips); the
student reviews each step and changes anything that's off. Time, gender, and Greek life are
never pre-filled. Updated 2026-12-30: the short "AI picks clubs from the resume" path
(`/api/ai/picks`, `matchAiPicks`) is no longer used by the quiz. Results saved under it
still render until the student retakes the quiz.

## Eligibility (before any scoring)
- Main results only include `general`, `honor`, and `governance` audience clubs.
- A club must have at least one specific hit: the student's academic area, one of
  their careers, or a topic matched from the "Anything specific?" box (or resume).
- `identity`, `faith`, `international` clubs appear only in "Communities you asked
  about", for students who opted into a matching community. Unranked, no %.
- `residence` clubs never appear in quiz results (Explore only).
- `graduate` clubs appear only for graduate students (quiz answer `level`), or for a
  Veterinary Medicine student (all vet clubs are grad groups). Faith or culture grad clubs
  still need the community opt-in.
- Greek chapters keep their own opt-in section.

## Points
| Component | Max | Rule |
|---|---|---|
| Academic area | 30 | Club tagged with the student's area (x0.7 if a club has 3+ areas) |
| Career | 30 | 1 shared career = 22.5, 2+ = 30 (x0.92 if club has 3 careers) |
| Wants | 15 | Rarity-weighted overlap; full credit = the student's two rarest picks |
| Time | 10 | Exact 10, one step 6, two 2.5, three 0. Flexible = 8 |
| Topic | +45 / +15 | First and second topic hits |
| Resume topic | +20 / +8 | Same, for topics read from a resume (survey fallback only) |
| Community | +15 | General club also tagged with a community the student asked for |
| Gender | +10 | Club built for the student's gender (male or female only) |
| Graduate | +10 | Graduate-only club, graduate student. Still needs an area, career, or topic hit |

Penalties: club limited to one major and not the student's area x0.5; honor society x0.9.

Score % = points / (what a perfect club would score for this student), capped at 98.
Undecided students drop the area component from the denominator.
Minimum to show: 40.

Ties: score, then specificity (fewer area+career tags first), then a hash of
the student's answers and the slug (stable per student, varied across students).

## Explainability
Up to 3 rule-based reasons from the components that scored. When AI is on, the
results page swaps in one AI-written line per club for the first 20, built only
from the student's answers and the club's own text. Never invent a reason that
is not supported by the club data.

## Officers
Lead lists use `scoreForOfficers`: the same score with communities and typed
topics removed, so private opt-ins never reach a club.

## Percentages
A product heuristic, not a measurement. Explore only shows a % on clubs that
would be in the student's matches.
