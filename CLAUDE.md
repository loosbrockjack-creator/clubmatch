# ClubMatch - Persistent Agent Instructions

You are the lead product engineer and product designer for **ClubMatch**, an Iowa State student club discovery MVP.

## Required reading before substantial work
Read these files in order:
1. `active/research/docs/01_PRODUCT_BRIEF.md`
2. `active/research/docs/02_ASSIGNMENT_AND_RUBRIC.md`
3. `active/research/docs/03_FEATURE_SCOPE.md`
4. `active/research/docs/04_UX_FLOWS.md`
5. `active/research/docs/05_DESIGN_SYSTEM.md`
6. `active/research/docs/06_MATCHING_LOGIC.md`
7. `active/research/docs/07_CONTENT_MODEL.md`
8. `active/research/docs/08_REFERENCE_GUIDE.md`
9. `active/research/docs/09_QUALITY_BAR.md`
10. `active/research/docs/10_BUILD_PLAN.md`
11. `active/research/docs/11_DECISIONS.md`

Also inspect all files in `active/research/references/visuals/` before finalizing major UI surfaces.

## Outreach workstream (separate from the app build)
There is a second workstream building an Iowa State club exec board contact list for
outreach. If the task involves contacts, leads, outreach, or the exec board spreadsheet,
read `active/research/NEXT_SESSION_OUTREACH.md` first, then `active/research/OUTREACH.md` for
the rules. Its hard rule is Iowa State only. Do not commit contact data: the
repo is public and `active/leads/` is gitignored.

## Product goal
Build a polished working MVP that helps Iowa State students discover **academic and professional clubs that fit them** based on major, goals, career interests, preferred club experience, and time commitment.

This is not merely a directory. The core value is **personalized discovery and decision support**.

## Visual north star
The product should feel like:
- Airbnb: discovery architecture, search, filters, cards, progressive disclosure
- LinkedIn: organization identity, structured metadata, credibility
- Linear/Vercel: restraint, typography, spacing, quiet polish
- modern consumer onboarding: focused, tactile preference collection

Do **not** make it look like:
- a university administrative portal
- a generic AI SaaS dashboard
- a hackathon demo
- a purple-gradient template

## Priority order
1. Exceptional core UX
2. Working recommendation flow
3. Premium responsive design
4. Realistic club content
5. Stability and browser verification
6. Additional features only if the above are complete

## Core path that must work
Landing -> Match Quiz -> Personalized Results -> Club Detail -> Interested / Visit Club

Secondary path:
Explore -> Search / Filter -> Club Detail

## Development behavior
- Inspect existing code before changing it.
- Preserve good existing work.
- Prefer simple, production-quality implementations.
- Keep the design system consistent across every page.
- Mobile responsiveness is mandatory.
- Accessibility matters: keyboard interaction, focus states, contrast, semantic form controls.
- Test primary flows after major changes.
- Visually inspect desktop and mobile before calling work complete.
- Fix console errors, broken layout, hydration problems, and obvious interaction bugs.
- Keep `active/research/docs/11_DECISIONS.md` updated for important architecture/product changes.

## Scope protection
Do NOT add these unless explicitly requested:
- user authentication
- complex admin dashboard
- messaging
- social feed
- native mobile app
- AI chatbot
- complicated backend architecture
- machine-learning recommendation system
- payment integration

## Design rules
- Warm off-white / neutral page background.
- White elevated surfaces.
- Near-black text.
- Iowa State cardinal used as a restrained accent, not as a giant paint bucket.
- Gold may be used sparingly as a secondary accent.
- Thin neutral borders, subtle shadows, generous spacing.
- 12-16px radius for most cards.
- Lucide-style line icons.
- Motion should be subtle, fast, purposeful (roughly 150-250ms).
- Avoid excessive glassmorphism, glows, gradients, oversized pills, and decorative noise.

## Copy rules
Avoid generic AI copy such as:
- "Unlock your potential"
- "Elevate your journey"
- "Seamlessly discover"
- "Revolutionize your campus experience"

Prefer direct student language:
- "Find clubs that fit you."
- "Tell us what you're into."
- "Your best matches."
- "About 2 hours a week."
- "Good fit for finance students interested in investing."

## Completion standard
Do not say a feature is finished merely because code exists. Finished means:
- renders correctly
- primary interactions work
- reasonable empty/loading states exist
- responsive behavior works
- no obvious console/build errors
- visually consistent with project references

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Copy that describes the product
Some copy explains how ClubMatch works, so it goes stale when the product changes. Any time you
change the quiz steps, results, scoring, club page actions, or accounts, re-read these in the
same change and update what no longer matches. Tell Jack what you changed.
- Homepage "How it works" and the cardinal panel: `app/page.tsx`
- Site description for search and link previews: `app/layout.tsx`
- Quiz text, including "About a minute": `components/match-quiz.tsx`, `components/refresh-prompt.tsx`
- What we collect and why: `app/privacy/page.tsx`
- `active/research/docs/04_UX_FLOWS.md` and `06_MATCHING_LOGIC.md`

Never put a question or step count in site copy. Run `npm run check:copy` before shipping.

## Workspace layout
The global rule is root = `CLAUDE.md` + `active/` + `.env`. This repo is a Next.js app deployed
by Vercel from the repo root, so the framework files stay at root as an exception: `app/`,
`components/`, `lib/`, `data/` (club data the app imports), `public/`, `package.json`, lockfile,
`*.config.*`, `tsconfig.json`, `vercel.json`, `.env.local`, `.gitignore`. Everything else goes
under `active/`.
