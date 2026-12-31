# Decision Log

Use this file to preserve decisions across long Claude sessions.

## Locked decisions
- Product is a personalized academic/professional club discovery MVP, not merely a complete directory.
- P0 does not require auth. (Superseded 2026-11-07: student accounts are now in scope, see below.)
- Recommendations use explainable weighted scoring, not ML.
- Design is consumer-product oriented, not university-portal oriented.
- Cardinal is an accent, not the dominant background color.
- Core demo flow gets priority over feature count.

## New decisions
Add dated entries below when major architecture, scope, content, or visual decisions change.

### 2026-09-16 - First prototype

**Stack: Next.js 16 App Router, TypeScript, Tailwind v4, no backend.**
Club data is a typed module in `lib/clubs.ts`, so every club page prerenders as
static HTML. Nothing needs a server, which keeps the deploy trivial.

**App code lives at the repository root.**
This conflicts with the usual `active/` workspace layout, but Next.js requires
its own conventions at the root. See the 2026-09-17 entry for where the agent
pack ended up.

**Preferences live in `localStorage`, read through `useSyncExternalStore`.**
No auth, per scope. The store hook distinguishes "still hydrating" from "nothing
saved", which is what lets `/results` show a skeleton instead of flashing its
empty state. Reading storage inside `useEffect` is rejected by the React
compiler lint rules in this Next version.

**Displayed fit scores are capped at 98%.**
The weighted score can reach a literal 100. Showing that implies a precision the
heuristic does not have, which `06_MATCHING_LOGIC.md` warns against.

**Club logos are neutral monograms, not real marks.**
Using each organization's actual logo would mean reproducing marks without
permission. A uniform monogram tile also keeps the grid calm.

**No invented meeting times, locations, officers, or contact links.**
`09_QUALITY_BAR.md` forbids unsupported claims about clubs. Superseded in part
by the scrape below: meeting cadence and activity text now come from the ISU
registry rather than being described in general terms, and the footer credits
that directory. Commitment level and the taxonomy tags are still our inference,
which the footer says plainly.

**Added the involvement stack ("A balanced start") in P0 rather than P1.**
Three complementary picks, one career-leaning, one hands-on, one community. It
is the clearest thing separating this from a directory, which matters for the
creativity line on the rubric.

**Cardinal is reserved for the primary CTA, fit scores, selected states, and the
progress bar.** Everything else is neutral. Gold appears only as the bullet
marker in "What you would gain".

**Club data is scraped from Iowa State's official student organization
directory, not written by hand.** `active/execution/scripts/scrape.py` walks the A-Z list at
`stuorg.iastate.edu/organizations` and pulls each group's `/information` page
(categories, description, tier, membership rules, meetings, activities, special
events), falling back to the org's own landing page for the three records with
no `/information` page. `active/execution/scripts/transform.py` maps that onto the `Club` shape.
Raw responses are kept in `data/stuorg-raw.json` so the transform can be re-run
without re-scraping. Regenerate with `npm run scrape:clubs` then
`npm run build:clubs`.

This replaces the 32 hand-written placeholder clubs with all 726 registered
organizations. Three registry records that exist only to test the ISU database
are filtered out.

**The dataset ships as two files, and that split is load-bearing.**
`data/clubs-index.json` (~384 KB) holds only what a card, a filter, and a match
score need, and is the one the browser gets. `data/clubs.json` (~1.2 MB) holds
the prose and is reachable only through `lib/clubs-detail.ts`, which server
components import. An earlier version exposed both through `lib/clubs.ts`, and
because `/explore` is a client component the whole 1.2 MB landed in a browser
chunk. Importing `lib/clubs-detail.ts` from a client component brings it back.

**Taxonomy is inferred from registry text with deliberately narrow patterns.**
`active/execution/scripts/classify.py` matches multi-word phrases rather than bare words, because
single words collide badly with registry boilerplate: "business" matches "orders
of business", "equity" matches "social equity", "race" matches "regardless of
race". Category-to-area mapping runs against the club's own name and description
only; the wider text (meeting notes, activity blurbs) is used only for softer
signals like "does this group compete" or "does it do service".

**Where the registry says nothing, the field is empty and the UI adapts.**
Registry entries vary from two sentences to several paragraphs. Rather than
invent "What you would do" bullets for thin entries, the transform emits an
empty array and the club page drops the section. Same for "What you would gain",
"Best for", and the college label on non-academic orgs. Six clubs have neither
activity list; roughly 100 have no "Best for" line. This keeps
`09_QUALITY_BAR.md`'s no-unsupported-claims rule intact at 726 clubs.

**Commitment level is inferred, and it is the weakest field in the dataset.**
It comes from the meeting cadence text plus category (Greek life and sports
clubs default to "involved") plus competition and project signals. Clubs whose
meeting text gives no cadence default to "moderate". The club page shows the
registry's own meeting sentence when it has one, so students can check the
inference against the source.

**`majors` and `commitmentText` are derived in `lib/taxonomy.ts`, not stored.**
Both are pure functions of fields already present, and storing them per club
cost ~90 KB in the client index for no added information.

**Explore paginates at 48 cards with a "Show more" button, and gained a Category
filter row.** 726 cards in one grid is slow and unreadable. The Category row
exposes the non-academic half of campus (Greek life, service, sports clubs,
residence communities) that the academic Area filter cannot reach; categories
that duplicate an Area chip are excluded from it.

**Club pages link out to the group's real ISU page.** Now that every club has a
canonical `stuorgUrl`, "Visit club on stuorg" is a real destination for the
"Visit Club" step of the core path, and the page states that details come from
the ISU directory along with the listed member count.

### 2026-09-17 - Agent pack moved under `active/research/`

**Non-code material now lives in `active/research/`.**
`docs/`, `references/`, `source_materials/`, `START_HERE.md`, and
`FIRST_PROMPT.md` moved there to match the standard workspace layout. Paths in
`CLAUDE.md` were rewritten to match. Because all three folders moved together,
sibling-relative paths inside the docs still resolve.

**Runnable code did not move.**
`app/`, `components/`, `lib/`, `data/`, `public/`, and the config files stay
at the root. Next.js resolves `app/` and the `@/data/...` alias from the
project root, so relocating any of them breaks the build. (`scripts/` moved
the next day, see the 2026-09-18 entry below.)

**New design reference screenshots stored in `references/real/`.**
Four full-page PNG captures, roughly 30 MB total, kept alongside the existing
SVG reference boards rather than in `public/`, since they are direction for the
build and not assets the site serves.

### 2026-09-18 - `scripts/` moved under `active/execution/`

**The Python data pipeline moved to `active/execution/scripts/`.**
`scrape.py`, `transform.py`, and `classify.py` are the only remaining
non-framework folder at root, so they moved to match the workspace
convention. Each script's `DATA` path calculation was updated (two more
`os.path.dirname()` calls, to walk up from the new, deeper location back to
the project root); `classify.py`'s import in `transform.py` is unaffected
since it resolves relative to the script's own folder, which didn't change
relative to its siblings. The two npm scripts (`scrape:clubs`, `build:clubs`)
in `package.json` were updated to the new path. Verified both scripts still
resolve `data/`, `data/stuorg-raw.json`, `data/clubs.json`, and
`data/clubs-index.json` to the same absolute paths as before the move.

### 2026-09-17 - Visual system rebuilt against the Iowa State brand

**The restrained-accent rule in `CLAUDE.md` was overridden by explicit
direction.** The prior rule ("cardinal as a restrained accent, not a giant
paint bucket") was set aside in favor of matching iastate.edu directly: solid
cardinal panels, a cardinal footer, cardinal section headings, and gold rules.
This was a deliberate owner decision, not drift. The Airbnb references still
govern card and grid structure.

**Type is now a serif/sans pair.** Source Serif 4 (`--font-display`) for
headlines and the wordmark, Inter for UI and body, matching Iowa State's own
serif-headline / sans-body split. Added `.display`, `.wordmark`, and
`.gold-rule` component classes so the idiom is applied consistently rather
than re-specified per page.

**Squared geometry replaced rounded.** Buttons and inputs went from 14-16px
radius to 4px, chips from full pills to 3px, to match the university's
rectangular UI. Cards stay at 14px.

**Photography is keyed to category, and only used where it is 1:1.**
16 hand-picked Pexels images in `public/photos` (~2.8 MB total), mapped in
`lib/photos.ts`. Used on the hero, the eight landing-page interest tiles, and
the club detail banner. The Explore and Results grids stay typographic on
purpose: with 28 categories over 726 clubs, a 48-card page would repeat the
same photo two to four times on one screen.

**`photoForClub()` keys off `college` before `categories`.** 33 clubs carry a
dozen-plus categories (Solar Car is tagged everything from Agriculture to
Veterinary Medicine), so first-category matching picked essentially at random.
College is the reliable signal. `Programming` maps to the generic photo
because in Iowa State's taxonomy it covers both software clubs and event
programming (Blood Drive, Dance Marathon).

### 2026-09-17 - Two pre-existing bugs fixed during the redesign

**The landing page's featured clubs had been rendering empty.** The three
hardcoded slugs (`isu-investment-group`, `cyclone-racing`,
`information-assurance-student-group`) were placeholders that did not survive
the 726-club dataset import, and the `.filter(Boolean)` swallowed the miss
silently. Replaced with real slugs (`solar-car`, `investment-group`,
`dance-marathon`) plus a fallback that backfills from the dataset, so the
section can never silently empty again.

**"Similar clubs" ranked by raw tag overlap, which was meaningless.**
"Special Interest" covers 143 clubs, so Solar Car's related list was Pakistan
Student Association and the Saudi Arabia Students Association. Shared tags are
now weighted by rarity (`log(total / count)`) and damped by the other club's
tag breadth. Solar Car now surfaces Cardinal Space Mining Club.

### 2026-09-17 - Card covers added everywhere, photo pools instead of one-per-category

**Every club card now shows a photo, not just the hero/tiles/detail banner.**
The Explore grid, landing page featured section, Saved, "Similar clubs", and
the Results ranked list (`ClubCard` and `MatchRow`) all render a category
photo as the card's cover, Airbnb-style, with the save heart and (where
applicable) the fit score overlaid on the image rather than sitting in the
text block below.

**Each category is now a pool of 2-5 photos, not one.** A flat one-photo-per-
category mapping meant the Explore grid (28 categories, 726 clubs, 48 cards a
page) showed the same picture repeatedly on one screen. `photoForClub()` now
hashes the club's slug (djb2) to deterministically pick one member of its
category's pool, so a given club always shows the same photo on every page it
appears on, but two different clubs in the same category usually don't.
`community`, the largest fallback bucket (Special Interest, Residence, Greek
life, Religious, ~380 clubs combined), got the most variants (5); smaller
categories got 2-3. 27 new photos added (all Pexels, same sourcing pass as
the original 16), total photo weight ~7.1 MB across 43 files.

### 2026-09-17 - Photo pools scaled up to actually fix repeats

**Pool sizes were too small relative to how many clubs share them.** The
first pass gave every category 2-5 photos regardless of how many clubs
landed in it, so filtering to a single large category (e.g. "Special
Interest," 143 clubs) still repeated a handful of photos constantly. Sized
pools to bucket volume instead: `community` (the largest fallback, ~380
clubs across Special Interest/Residence/Greek life/Religious/Programming)
went from 5 to 10 photos, `agriculture` 3 to 6, `engineering` and `business`
4 to 5, `academics` 3 to 4, `service` 3 to 5, `design` and `leadership` 2 to
3, `sports` 2 to 3. Left `culture`, `music`, `health`, `veterinary` alone,
their existing pools already matched their smaller club counts.

16 more Pexels photos added on top of the prior 43, all free license.
Rejected from this pass: a photo with visible face masks (pandemic-dated), a
tight face-crop meant to represent "culture" broadly (too specific to read as
generic), a uniformed-scout-march photo (too specific to one kind of group),
and a shirtless-runner sports photo (wrong tone for the site). Total photo
weight now ~9.9 MB across 59 files.

Verified by filtering Explore to Special Interest (143 clubs, the largest
single category) and checking the rendered `<img src>` list: 48 cards on
screen, 29 distinct photos, no run of identical photos in the visible grid.

### 2026-09-17 - Photo pools expanded to 121 files, community pool prioritized

**No bulk image API was available.** Checked for Pexels/Unsplash API keys in
the environment and tried an unauthenticated request to `api.pexels.com`
(401 Unauthorized). Without one, images were sourced the same way as every
prior round: individual `WebSearch` queries against pexels.com, then direct
CDN download by photo ID. This does not scale to hundreds of images in one
session with real vetting, so the honest target for this round was "as many
as can be reasonably sourced and checked," not a literal 700.

**Diagnosed the actual bottleneck: the `community` pool, not total image
count.** Filtering Explore to "Residence" (which routes to `community` with
no other signal - no college, no secondary category) showed only 15 unique
photos in 48 cards even after the previous round's general expansion,
because that one pool was capped at 13 regardless of how many photos existed
elsewhere. `community` is also the single largest bucket in the dataset
(Special Interest, Residence, Fraternities, Sororities, Religious &
Spiritual, Programming - several hundred clubs combined), so it was
prioritized over other pools in this round: 13 -> 29.

Other pools grew too: `academics` 4 to 10, `engineering` 5 to 10, `sports` 3
to 11, `leadership` 3 to 7, plus smaller bumps elsewhere. `veterinary` stayed
at 2 - text search kept surfacing only Pexels collection pages, not
individual vet-specific photos, for that niche. Total: 121 photo files,
~21 MB, up from 59 files / ~9.9 MB.

Rejected this round: fashion-editorial/studio-backdrop photos (broke the
candid documentary feel established elsewhere), a photo with a specific
national flag prominent (avoid one country reading as the default), formal
dinner-party/date-night photos (wrong tone, reads as couples not clubs), and
a couple of photos that leaned family rather than peer-group.

Verified: filtering Explore to Residence went from 15/48 unique photos to
25/48; Special Interest 29/48 to 38/48; Sororities checked fresh at 26/34.
npm run build passes (734 pages), eslint clean.

### 2026-10-16 - Greek life added from the SFE office

**Iowa State's Office of Sorority and Fraternity Engagement is the source of
truth for Greek chapters.** `active/execution/scripts/scrape_greek.py`
(`npm run scrape:greek`) reads the fraternity and sorority lists at
`sfe.dso.iastate.edu`, then each chapter page: nickname, chapter-written
description, motto, philanthropy, founding dates, member quote, housing table,
and alcohol status. It also downloads one chapter photo per chapter to
`public/photos/greek/` (1400px, about 275 KB each, 51 photos, 14 MB). Raw
output is kept in `data/sfe-raw.json`.

**Scope is exactly the SFE list: 36 fraternities and 23 sororities.**
`active/execution/scripts/greek.py` runs at the end of `transform.py`. It
matches 54 SFE chapters to existing stuorg records (normalized names plus a
two-entry alias map), creates 5 chapters stuorg did not have (Alpha Phi Alpha,
Kappa Alpha Psi, Lambda Theta Phi, Omega Psi Phi, Phi Delta Theta), and strips
the Fraternities/Sororities tags from 14 records that are not chapters
(councils, music fraternities, and mis-tags like AA Stand Up Comedy Club).
Matched chapters take SFE's cleaner official name; slugs are unchanged so
existing links still work.

**Chapter photos yes, headshots no.** Each SFE page also has a portrait of a
chapter officer inside the member-quote block. Those are never downloaded.
Square and portrait images are skipped (on SFE they are usually graphics with
baked-in text), except Sigma Lambda Beta's group photo, which was checked by
eye and center-cropped to 3:2. Eight chapters have no usable photo and fall
back to the generic community pool, never the "culture" pool.

**Names appear only as text the chapter published.** The member quote keeps
its attribution line (normalized to "Name, Role"). There is no separate
president row: it was always derived from that caption and only repeated it.
No portraits.

**Greek letters stand in for the monogram.** Chapters named entirely in Greek
letters (Alpha Gamma Rho) render as ΑΓΡ in the display serif. This is derived
from the name, not a reproduced crest. Source Serif 4 now loads its Greek
subset so the letters render in the same face.

**The quiz has a sixth, opt-in step.** "Open to Greek life?" with Fraternities,
Sororities, Open to either, Not for me. Preferences saved before this step
default to "no", and Results shows a one-line prompt to answer it. Chapters
never appear in the ranked club list: chapters look alike to the quiz (no
career tags, same goals and time), so mixing them in either crowded out clubs
or left opted-in students with none. Results instead shows a separate
"Chapters to look at" row of three, with a flat opt-in bonus, an affiliation
boost (STEM, Agriculture, Architecture map to academic areas), and ties broken
by a hash of the student's answers rather than alphabetically, so suggestions
spread across all chapters.

**New `/greek` page, nav link, and landing section.** Photo hero, a
four-council explainer (recruitment summaries written from each council's SFE
page), then a filterable grid (type, council, affiliation, housing). Kind and
council sync to the URL. Chapter pages get a chapter-facts sheet, the member
quote, and a council-specific "How to join" panel linking to SFE's interest
form.

**No em or en dashes anywhere in the dataset.** `transform.py` now normalizes
dashes in all scraped text to commas (or hyphens inside number ranges), which
also fixed three pre-existing club records.

**Chapters carry only what SFE supports (review rounds 1 and 2).** A
fresh-context design review flagged that chapters had inherited stuorg keyword
tags that were false (Alpha Chi Omega tagged "finance", Pi Beta Phi
"software"). For chapters, careers are now empty, academic areas come only
from SFE affiliation tags, categories are kind plus "Culture & Identity" when
SFE says so, and the keyword-inferred "What you would do", "What you would
gain", and "Best for" are cleared. SFE publishes no time commitment, so
chapter cards and pages show none and scoring gives chapters neutral
commitment credit. Explore lists chapters after clubs with no fit badge.
`housed` is null when a chapter's SFE page is empty, and housing is then not
shown at all. Instagram links SFE lists are captured. `transform.py` repairs
double-encoded text (em dashes showing as "â€”") and fails the build if any
mangled characters or dashes remain. `/match?step=greek` opens the Greek
question directly for students whose saved answers predate it.

### 2026-11-07 - Student accounts

**Accounts reverse the original no-auth decision, at Jack's explicit request,
for a real launch.** Students get saves synced across devices, "I'm a member"
on clubs, and a profile. Everything still works signed out exactly as before.

**Backend: Supabase** (project `clubmatch`, us-east-2). Auth, Postgres with
row-level security, and Storage for avatars. Schema lives in
`active/config/supabase/migrations/` and is applied by pasting into the
dashboard SQL editor (the MCP connector's write approvals don't surface in
this environment).

**Sign-in is @iastate.edu only, by emailed 6-digit code, no passwords.** A
`before insert` trigger on `auth.users` rejects any other domain, so the rule
holds even against direct API calls.

**No server rendering for account features.** The browser Supabase client
plus RLS does the protecting; club, explore, and landing pages stay fully
static, and there is no `proxy.ts`. Account deletion is a `security definer`
RPC (`delete_my_account`), so no service-role key exists anywhere.

**localStorage stays the working copy.** `lib/preferences.ts` keeps its API;
signed in, `lib/account.ts` registers a remote that mirrors every change to
the account. The first sign-in on a device merges local saves and quiz
answers into the account; after that the account is the source of truth.
Sign-out clears local saves and answers so shared computers start clean.

**Profiles are visible to signed-in students only**, never logged-out
visitors or search engines (`noindex`), with a hide switch in Settings.
Saves and email are always private. Avatar presets stay in the site palette.

**Events and promotions are a future premium feature.** Clubs will "claim"
their page; for now each club page shows a claim teaser that emails the
contact address. `memberships.role` already allows `officer` for later.

**Branding:** borrows the iastate.edu / Admissions feel (cardinal panel over
a photo, big serif title, gold rules, outlined buttons) without ISU marks,
and the footer states ClubMatch is not affiliated with Iowa State.

## 2026-11-09: Smart Match (quiz, tags, scoring, AI)

Plan: `12_SMART_MATCH_PLAN.md`. Before/after numbers: `active/research/smart-match-report.md`.

**Tags are reviewed, not keyword-guessed.** Every non-Greek club was re-tagged
from its own registry text against `active/config/tagging-spec.md` and spot
checked by a second reviewer. Tags live in `data/club-tags.json`, merged by
`transform.py` on every rebuild; hand fixes go in `active/config/tag-overrides.json`
and are applied by `active/execution/scripts/validate_tags.py --write`.
Max 2 academic areas and 3 careers per club. New fields: `wants`, `topics`,
`audience`, `communityTags`. `goalsServed` and `experienceTypes` are now
derived from `wants` so older code and saved profile interests keep working.

**Relevance gate.** A club is only a match if it lines up with something
specific: the student's academic area, a career, or a topic they typed.
"Open to all majors", time, and generic wants never qualify a club alone.
Rare wants count for more than common ones.

**Identity is opt-in, never asked.** The quiz never asks race, religion, or
gender. One optional question asks which communities a student wants to find.
Faith, culture, identity, and international clubs appear only for students who
ask, in their own unranked section. Professional societies with an identity
focus (SWE, NSBE, SHPE) stay in normal results and get a small boost for
students who asked. Residence-hall and grad-only groups never appear in quiz
results.

**Private answers stay private from clubs.** Officer lead lists and invites
score students with `scoreForOfficers`, which drops communities and typed
topics. Community-section impressions are not logged.

**Goals and Experience merged** into one "What do you want from a club?"
question (pick up to 3). "As much as it takes" became "8+ hours a week".

**AI is optional and never ranks.** Claude Haiku 5.5 reads an uploaded resume
or LinkedIn PDF (once, in memory, never stored) to pre-fill answers, maps the
"Anything specific?" box onto club topic keywords, and writes "why it fits"
lines that replace the rule-based ones when they arrive. Ranking stays
deterministic in `lib/matching.ts`. Without `ANTHROPIC_API_KEY` the AI parts
don't render and the routes return 404. Note: `/match` and `/results` are
static, so adding the key in Vercel needs a redeploy to show the AI parts.

**Results:** top 20, then "Show more" in pages of 20. Fit % is kept and
recalibrated against the best a club could score for that student.

## 2026-11-10: Multi-select areas and Veterinary Medicine

The "What are you studying?" step lets a student pick up to 3 areas (double
major, minor); "Still deciding" clears the picks. `Preferences.academicAreas`
holds the list and `academicArea` stays as the first pick, so older answers,
officer checks, and totals keep working (`areasFor` in `lib/taxonomy.ts` reads
both). Any picked area counts as a major match.

All 7 Iowa State colleges with student clubs are now covered: Veterinary
Medicine was missing, so it is a new area. Every College of Veterinary
Medicine club is tagged `veterinary` (set by `validate_tags.py`). Those clubs
are graduate groups, normally hidden from quiz results; a student who picks
Veterinary Medicine gets them (`isRankable`), except vet clubs built around a
faith or culture, which stay opt-in. The Graduate College's own groups are
still left out of quiz results.

## 2026-11-10: Gender question, interest search, "Other" career, Greek options

**Gender question (reverses the earlier "never ask" call, at Jack's request).**
Male, Female, or Prefer not to say. It only decides which gender-focused clubs
show: 22 women-focused clubs (women's teams, Women in X groups) and 8
men-focused ones, tagged `genderFocus` by `validate_tags.py` with fixes in
`tag-overrides.json`. A male student doesn't get women-focused clubs and vice
versa; "Prefer not to say" and answers saved before the question see all of
them. A matching club gets a small boost. Private: officer lead scoring drops
it (`scoreForOfficers`), the AI reasons route rebuilds preferences without it,
and the privacy page says so. Fraternities and sororities stay on the Greek
life question.

**"Anything specific?" is a skills-style search**, not free text plus AI. A
curated list of broad interests (`data/interests.json`) is searched in the
browser; picking one adds a chip, up to 6, and each stands for a set of club
topics. No API call, so it works without a key. Faith, culture, gender,
sexuality, and politics are kept out of the list; communities have their own
opt-in question.

**Careers got an "Other" card** (full width, last). It can't match a club, so
it is left out of the score's denominator; matching leans on major and
interests.

**Greek life lost "Open to either"** in the quiz. Answers saved with it still
work.

**Follow-up (same day).** "Other" on the careers question is a type-in field
when AI is on: Haiku maps what they typed onto the listed careers
(`/api/ai/career`), the match replaces Other and waits for a confirming
Continue, and a miss or failure says so then lets them on. The text isn't
stored. Without a key, Other is just a card. Communities gained a sixth
option, Disability and neurodiversity (3 clubs, now opt-in like the other
identity groups), which also makes the 2-column grid even.

## 2026-11-10: Claims stay manually reviewed, decided from the alert email

A short-lived self-serve claim flow was reverted: anyone could have paid to run
a club they aren't in. The claim alert email now carries signed Approve and
Reject links (`/api/claims/review`, HMAC keyed on `SUPABASE_SECRET_KEY`). GET
only shows a confirm page because mail scanners follow links; the POST updates
the pending row, the existing trigger posts the inbox message, and Resend
emails the student. Deciding by hand in the Supabase dashboard still works but
sends only the inbox message, no email.

## 2026-11-10: No payment step while pricing is undecided

The $49 price is off the site. An approved claim (from the email link, or set
by hand in Supabase, picked up the next time the officer opens the claim page)
turns the club on with no period end and makes the claimant an officer
(`lib/club-activate.ts`). The Billing tab is hidden. Stripe checkout, webhook,
and billing routes stay in the repo unused for when a price is set. The
claim-decision inbox message in the database trigger still mentions $49 until
that function is updated.

## 2026-11-10: Demo mode for the admin panel

For client demos, `lib/demo-club.ts` mixes sample data into the admin panel's
read routes for the clubs in `DEMO_CLUBS` (currently Entrepreneurial Product
Development Club): 14 members, 10 good-fit and 6 interested students, 5 events,
3 campaigns, 90 days of activity, and a profile shown until officers save a
description. Nothing is written to the database, so the public site and other
clubs never see it. Edits to a sample row are refused with a plain message.
Remove the slug from `DEMO_CLUBS` to turn it off.

## 2026-11-10: Sign out parks the session

Signing out no longer revokes the Supabase session. It clears the app's
signed-in state and local data and records a "parked" entry in localStorage;
the sign-in page then offers "Continue as <email>" with no new code. While
parked, the account state reads signed-out and `apiFetch` sends no token.
"Use a different email" and account deletion end the session for real
(`forgetThisDevice`). Trade-off: on a shared computer the next person could
continue as you unless you choose "Use a different email".

## 2026-11-14: Button motion system

Hover stays a plain color fade (200ms) on every `.btn` variant, matching ISU's
own site. Directional fill wipes and a press-shrink were tried and cut: on 90+
buttons they read as repetitive and off-brand. Hover rules sit behind
`@media (hover: hover)` so taps on phones never leave a stuck color. Arrows
in CTAs take `.btn-arrow` / `.btn-arrow-back` and nudge 3px. Click moments
carry the personality: heart pop + ring on save, a checkmark that draws in on
Saved / Interested / Member, press + tick pop on quiz option cards and filter
chips, and a shared `ButtonSpinner` on the Interested button while it waits.
These fire only after a click, never on page load. Pure CSS, no motion
library; the global reduced-motion rule turns it all off.

Exception: only the home page's "Not sure where to start?" Take the quiz CTA
uses `RollLink` (the nav and other home CTAs went back to the plain fade plus
arrow push on 2026-11-14, by request: too much commotion). It uses `RollLink` (`components/ui/roll-link.tsx`): the label slides
out the top while a solid fill slides up from below carrying a second copy of
the label (aria-hidden). Straight fill, no skew, so the whole box fills. 400ms,
longer than our usual 150-250ms, by request. Everything else keeps the plain fade.

## 2026-11-14: Resume path picks clubs with AI; survey tweaks

A friend's resume said basketball captain and the basketball club came back at
40%. Resume topics were worth 20 points against 45 for picked ones, and sport
clubs have no area or career tags, so they could never earn 60 of 85 points.
No weight tuning fixes "captain matters more than a mention", so the resume
and LinkedIn path now lets Claude Sonnet 5.5 pick about 20 clubs from the full
rankable catalog (`/api/ai/picks`, catalog in a 1h cached system prompt, about
$0.03 a student). The student then answers only time, gender, and Greek life;
`matchAiPicks` applies gender (never sent to the AI) and a time penalty.
Students who skip the upload get the deterministic survey, unchanged. The
picks are stored as slugs, fits, and reasons in preferences (`aiPicks`); the
resume itself never is.

Also: "What do you want from a club?" now allows 5 picks (scoring only divides
by the two rarest, so more picks never dilute). Gender gains "Other", which
filters exactly like "Prefer not to say", and the hints now say what's
included rather than what's left out. The footer is hidden in the match quiz:
the desktop footer lift landed half-revealed on every step.

## 2026-11-14: Simpler, noticeable motion

One hover language for buttons: the fill darkens a shade and the arrow pushes
4px with a hair of overshoot (220ms). The roll-up is gone from the nav CTA and
the hero / See all clubs buttons; it stays only on the "Take the quiz" panel
button. The heart pop, club page click moments, and card hovers are unchanged.
New: the nav inbox icon is an inline SVG tray, and on hover a letter drops in
and settles behind the tray's front lip.

## 2026-11-14: Mobile pass

From a three-agent phone audit. The quiz's Back / Continue bar pins to the
bottom of the screen on phones. Explore and Greek filters are one swipeable row
each on phones, with 40px chips. Every text field is 16px on phones so iOS
never zooms on focus. The mobile menu animates open over a dimmed page, which
stays still behind it. Club pages show "Visit club page" with the other actions,
put the logo beside the name, and drop the current-page crumb on phones. The
phone hero is a taller crop of the painting whose sky fades into the cream.
While the footer is on screen the root background turns cardinal, so Safari's
strip under its toolbar matches the footer instead of showing white.

Taglines (transform.py `fit_tagline`) keep the whole first sentence up to 300
characters instead of cutting at 140 with "...". Cards clamp them visually.
Cutting at a clause break was tried and dropped: about one in five landed
mid-list ("dedicated to building an inclusive."). Ellipsis taglines went from
272 to 43. The club page's About now continues after the tagline for every
club, not only chapters. Directory meeting notes drop any sentence naming a
term already past ("Kick-off for Fall 2022...").

## Event photos (2026-11-15)

**Officers can add one optional photo per event.** It uploads to the existing
public `club-photos` bucket under `<slug>/events/`, same 3 MB and
JPG/PNG/WebP rules as club photos, with the file type checked from its bytes.
The events API only accepts a photo URL inside that club's own events folder,
and deletes the old file when a photo is replaced or the event is removed.

**Explore's "This week" cards always lead with an image**: the event photo,
or the club's cover when there isn't one, so the row reads evenly. The club
page shows the event photo as a banner on the event card when there is one.

**Migration `0014_event_photos.sql` adds `club_events.photo`.** Until it is
pasted into the SQL editor, reads fall back to the old columns (Postgres
`42703`), so events keep showing, and only saving an event *with* a photo is
refused with a plain message.

**Officers can preview an event before posting.** A Preview button on the
Events tab opens a native `<dialog>` showing the draft as it will read on the
club page and on Explore's "This week" row, with Post event right there. Both
the live pages and the preview render from `components/event-cards.tsx`, so
the preview can't drift from what students actually see.

## 2026-11-16: Demo mode is local-only

EPDC's sample data is gone, since a real client is taking over the admin
panel. The demo engine (`lib/demo-club.ts`, `lib/demo-events.ts`) stays, but
it holds no club content. Demo clubs, their sample content, and a demo sign-in
account come from `lib/local-demo.ts`, which is empty in the repo. On Jack's
machine, `next.config.ts` aliases that import to the gitignored
`active/execution/local-demo/index.ts` (a fake club made up for demos)
when the file exists and the build isn't on Vercel. So the live
site can never show the demo, even by accident.

## 2026-11-18: Demo club on the live site, unlisted

Product Management Collective (a made-up club, `lib/demo-clubs-data.ts`) is now
on the live site so prospective clients can try the admin panel. It's
unlisted: the club page and admin panel work by direct link, but it stays out
of Explore, search, quiz matches, the sitemap, This week, and search engines
(`clubs` excludes it, `allClubs` and `clubBySlug` include it). Officers are
granted through `officer_allowlist` like any real club. Locally, the gitignored
`active/execution/local-demo/index.ts` lists it everywhere and adds Jack's
dev sign-in. Its cover is registered in `lib/photos.ts`, not
`club-covers.json`, because the cover sync rebuilds that file from real clubs.

## 2026-11-18: Owner dashboard at /admin

Jack's private dashboard: Overview (signup funnel, weekly signups, majors,
class years, things needing attention), Claims (approve or reject in place),
Students, Clubs (status, quiet clubs, paid plans), Demand (unclaimed clubs
ranked by student interest, with a copyable pitch line), Reports (read only).
CSV export on Students, Clubs, Claims, Demand.

Access is the signed-in account's email against the `ADMIN_EMAILS` env var
(`lib/admin-server.ts`), checked on every `/api/admin/*` call. Not a separate
password: a shared password guarding every student's email would be the
weakest lock in the app. Non-admins and signed-out visitors get a 404; with
the env var unset nobody gets in. The email lives only in env, never in the
public repo.

Approving from the dashboard and from the alert email's links run the same
code (`lib/claim-decide.ts`). Claim page visits are counted per club per day
in `claim_page_views` (migration 0015), counts only, written by a rate
limited server route, so the dashboard can show officers who are looking but
haven't asked yet. Outreach contact data stays local and is not in the
dashboard.

## Owner outreach tab in /admin (2026-12-21)

*Removed 2026-12-30, see "Owner dashboard rebuilt". The contacts table and load script stay.*

**Jack can email club exec boards from the owner dashboard.** New Outreach tab: contacts
grouped by club, filter by college, status and key officers, and per person an Outlook
button (compose window prefilled with address, subject, body), a Send button (Resend, one
personal email each, reply-to is Jack), copy, and a status dropdown. "Email all" opens one
Outlook message to a club's whole board.

**Contacts live in Supabase, not the repo.** Migration `0016_outreach.sql` adds
`outreach_contacts` and `outreach_messages`, service role only (no policies, client access
revoked). `active/execution/scripts/load-outreach-contacts.mjs` loads the gitignored
workbook, safe to re-run (keeps status). The repo is public, so no address is committed.

**Guard rails:** only `@iastate.edu` addresses (check constraint), an opt out line is added
to every email, opted out and not interested people are skipped on send, at most 25 sends
per request. Opening Outlook logs the contact as contacted (it can't tell if Jack hit send).
Template is saved in the browser (localStorage), not the DB.

**Needs before it works in production:** paste migration 0016 into the SQL editor, run the
loader with `--production`, and set `RESEND_API_KEY` (already used for sign-in email) for
the in-app Send. Outlook and copy work without it.

## 2026-12-30: Graduate level, semester goal, and AI fill-ins on typed answers

**Level question (first step, required).** "Undergrad or grad student?" saves `level` on
preferences (missing on old answers, read as undergrad). Graduate students get every
graduate-audience club through `isRankable`, plus a +10 `GRADUATE_BONUS` and the reason
"A club for graduate students." The club still needs an area, career, or topic hit (a grad
group open to any major counts as a hit for a grad student). Undergrads are unchanged, and
the Veterinary Medicine exception stays. Faith or culture grad clubs stay opt-in. The
resume path asks level too (pre-filled from the resume), and its AI catalog now includes
grad clubs tagged "[graduate students only]"; the browser drops them for non-grad students.

**Semester goal (AI only, optional).** "What are you looking to accomplish this semester?"
sits after the major. It is an outcome (internship, friends, leadership); "Anything
specific?" stays about what they are into. Starter chips fill the box.

**Typed text becomes visible selections, not hidden scoring.** `/api/ai/intent` turns the
goal, and the new "Other" box under "What do you want from a club?", into wants, careers,
and interest ids. They are pre-checked (same idea as the resume autofill) with a note on
each step saying what was added, and the student can change any of it. Scoring only reads
those selections, so the rules in 06 stay the same. The raw text is never stored or logged.
If the AI is down the boxes are skipped silently.

## 2026-12-30: Resume upload only pre-fills; everyone walks all nine steps

Replaces the short resume path. A resume or pasted LinkedIn profile fills in level, major,
careers, wants, and interest chips (the chips count as typed interests once the student
keeps them), then the student reviews every step. The reader never sets time, gender, or
Greek life. Reason: students should confirm what the AI guessed instead of trusting a
list of clubs they never shaped. `/api/ai/picks` stays in the repo, unused, in case we want
AI-picked clubs back as an extra section.

## 2026-12-30: New-semester "Update selections" card, and footer feedback

**Returning students get one quiet card per Iowa State term.** A small bottom-corner card
("It's a new semester.", one link: Update selections, which goes to `/match` where their
old answers are pre-filled) shows when a new term has opened since they last finished the
quiz. Dismissing it or following the link records the term in localStorage
(`clubmatch:refresh-seen:v1`), so it does not come back until the next term. It never shows
on `/match`, `/login`, `/admin`, `/manage`, or for anyone who answered in the last 45 days.

**Terms come from the registrar.** `lib/academic-calendar.ts` holds first-day-of-classes
dates for fall and spring through spring 2032 (registrar.iastate.edu/calendar/future), and
estimates later years from the registrar's calendar principles (within about a week).
A term's window opens 14 days before classes start. Summer counts as part of spring, so a
student hears about the new semester as fall approaches. Add rows when the registrar posts
more. `active/execution/scripts/check-academic-calendar.mjs` checks the logic.

**Art:** a face-free crop of the homepage watercolor (redbuds and the Campanile),
`public/artwork/prompts/new-semester-redbud.jpg`, 75 KB, instead of the 3 MB originals.

**Footer feedback:** a "Feedback?" block under the footer blurb, a mailto link to
`CONTACT_EMAIL` (lib/site.ts) with the subject "ClubMatch feedback". Change the one
constant to move feedback to another address.


## 2026-12-30: Half-screen layout, and copy without question counts

**The desktop nav starts at 1024px, not 640px.** A half-screen Mac window is about 740px, where
the full bar squeezed until the button wrapped. Below 1024px every page uses the phone header
(logo, inbox, menu). Hero and page titles use the phone scale there too, and alignment matches
the phone: homepage hero left, page headers centered.

**Fixed card rows hold four.** Homepage clubs, homepage chapters (one per council), and similar
clubs show 2x2 at half-screen and four across on desktop, so no row ends with a gap.

**Site copy never says how many questions the quiz has.** The homepage still said six after the
quiz grew. `npm run check:copy` fails on a count, and CLAUDE.md lists the copy to re-read when
the product changes.

## 2026-12-30: Painting fills the stacked hero

Below 1280px the homepage painting covers the whole hero instead of fading into beige under the
text. The source art stops at the treetops and fades to blank on the left, so
`active/execution/scripts/build-tall-hero.py` finishes it from our own covers: the Campanile's
top (geology-club) and spring trees (bates-house-willow). Cream stays only behind the copy. If the hero
painting is replaced, rerun the script (its crop and tower positions are set for this one).

## 2026-12-30: Owner dashboard rebuilt

**Four pages: Overview, Students, Clubs, Revenue.** The layout is adapted from Kestrel (MIT, Code
and Chill) in ClubMatch colors, full screen without the site header, light by default with a dark
toggle. Styles are scoped to `.adm-root` in `app/admin/admin.css`. Type follows the site: the serif
`.display` for page titles, card headings, and key numbers, Inter for the rest. The `motion` package was added
for it. Unclaimed clubs (the old Demand tab) are a view inside Clubs.

**Claims and reports live in the owner's inbox** (`/api/owner-inbox`), read live rather than copied
into messages, and count toward the unread dot. Reports now go through `/api/reports`, which also
emails the owner, at most three emails an hour per reporter. The outreach tab is gone.

**One status per student.** Unfinished (no profile), New (joined in 7 days), Active (seen in 30),
Quiet. "Seen" is the newest session activity from `admin_last_seen()` (migration 0017), accurate to
about an hour, because the last sign-in barely moves when sessions last for months. Without the
migration the dashboard still works and says it is showing sign-ins.

**One standing per club.** Past due, Canceling, Lapsed, Quiet (no event or profile edit in 30 days),
Active. Paid or free is separate. The demo club is labeled and left out of every total.

**Revenue is read from Stripe on each load, not stored.** The key needs Charges and Subscriptions
read access. Collected means after refunds and before Stripe's fees. Clubs are still free.
`STRIPE_PRICE_ID`, when set, makes checkout use one shared price.

**Growth chart:** the third line is a neutral gray on purpose, to avoid adding a color. Lines carry
end labels and a table view, so color is never the only cue.

## 2026-12-31: Residence hall houses are unlisted
Floor cabinets (names ending in a hall, e.g. "Anders House (Barton)") are left out of Explore,
search, matching, counts and the sitemap, because only residents can join. Their pages still work
by direct link. The rule is `HALL_HOUSE` in `lib/clubs.ts`. Hall councils stay listed.
