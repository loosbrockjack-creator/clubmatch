import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronRight } from "lucide-react";
import { ClubCard } from "@/components/club-card";
import { clubs } from "@/lib/clubs";
import { INTEREST_TILES, homepageArt } from "@/lib/photos";
import { COUNCILS } from "@/lib/taxonomy";
import { RollLink } from "@/components/ui/roll-link";
import { HeroScroll } from "@/components/hero-scroll";

const steps = [
  {
    title: "Answer six questions",
    body: "Major, career interests, what you want from a club, time, any communities you're looking for, and whether Greek life is on the table. About a minute.",
  },
  {
    title: "Get a ranked shortlist",
    body: "Each club comes with a fit score and a plain explanation of why it surfaced for you.",
  },
  {
    title: "Decide with real detail",
    body: "Compare what you would actually do week to week, then take the next step.",
  },
];

/**
 * Hand-picked for range: a build team, a finance group, and a dance club.
 * These are slugs from the live dataset, so they can go stale if the scrape
 * renames a club. FEATURED_FALLBACK keeps the section from silently emptying
 * out the way it did when the placeholder dataset was replaced.
 */
const FEATURED_SLUGS = ["solar-car", "investment-group", "dubh"];

/**
 * One chapter per council style for range: a Panhellenic house, an IFC group
 * shot, and an NPHC chapter. Missing slugs backfill from other chapters.
 */
const FEATURED_CHAPTERS = [
  "delta-gamma",
  "sigma-chi",
  "kappa-alpha-psi-fraternity-inc",
];

export default function LandingPage() {
  const picked = FEATURED_SLUGS.map((slug) =>
    clubs.find((club) => club.slug === slug),
  ).filter((club) => club !== undefined);

  const featured =
    picked.length === FEATURED_SLUGS.length
      ? picked
      : [
          ...picked,
          ...clubs
            .filter((club) => !picked.some((p) => p.id === club.id))
            .slice(0, FEATURED_SLUGS.length - picked.length),
        ];

  const hero = homepageArt("hero");
  const quiz = homepageArt("community");
  const chapters = clubs.filter((club) => club.greek);
  const pickedChapters = FEATURED_CHAPTERS.map((slug) =>
    chapters.find((club) => club.slug === slug),
  ).filter((club) => club !== undefined);
  const featuredChapters = [
    ...pickedChapters,
    ...chapters
      .filter((club) => club.greek?.photo && !pickedChapters.includes(club))
      .slice(0, FEATURED_CHAPTERS.length - pickedChapters.length),
  ];
  const housedCount = chapters.filter((club) => club.greek?.housed).length;

  return (
    <>
      {/* ---- Hero ------------------------------------------------------ */}
      <section
        id="hero"
        className="hero-paper relative isolate overflow-hidden"
      >
        <HeroScroll />
        {/* Desktop: the painting is nudged right so the group stands clear of
            the headline, and its left edge dissolves into the paper so the
            shift never shows a seam. Its bottom edge bleeds into the page
            (hero-bleed), and a blurred copy fades in as you scroll so the
            paint looks like it is soaking down into the next section. Below
            xl the art sits in its own panel under the text so no face is ever
            behind copy. */}
        <div className="hero-bleed absolute inset-0 -z-10 hidden overflow-hidden xl:block">
          <div
            className="absolute inset-0 translate-x-[15%] 2xl:translate-x-[13%]"
            style={{
              maskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 9%, #000 26%)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 9%, #000 26%)",
            }}
          >
            <Image
              src={hero.src}
              alt={hero.alt}
              fill
              priority
              quality={90}
              sizes="100vw"
              style={{ objectPosition: "100% 58%" }}
              className="object-cover"
            />
            <div className="hero-veil absolute inset-0" aria-hidden>
              <Image
                src={hero.src}
                alt=""
                fill
                quality={90}
                sizes="100vw"
                style={{ objectPosition: "100% 58%" }}
                className="object-cover"
              />
            </div>
          </div>
        </div>

        <div className="shell flex flex-col justify-center pb-2 pt-14 sm:pt-20 xl:min-h-[600px] xl:py-28">
          <div className="max-w-2xl xl:max-w-[41%]">
            <p className="eyebrow">Iowa State University</p>
            <h1 className="display mt-5 text-[42px] text-ink sm:text-[56px] xl:text-[64px]">
              Find the clubs
              <br />
              that fit <span className="text-cardinal">you</span>.
            </h1>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-ink-soft sm:text-[18px] xl:max-w-[25rem]">
              Iowa State has {clubs.length} student organizations. Tell us what
              you are studying and what you want out of one, and we will narrow
              it to the handful worth your time.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/match" className="btn btn-primary w-full sm:w-auto">
                Find my clubs
                <ChevronRight size={17} strokeWidth={2.25} aria-hidden className="btn-arrow" />
              </Link>
              <Link href="/explore" className="btn btn-secondary w-full sm:w-auto">
                Browse all clubs
                <ChevronRight size={17} strokeWidth={2.25} aria-hidden className="btn-arrow" />
              </Link>
            </div>
          </div>
        </div>

        {/* Below xl: a taller crop centred on the group. Its sky and branches
            dissolve into the paper above and its bottom bleeds into the page,
            so text and art read as one scene while every face stays clear of
            the copy. */}
        <div className="hero-bleed relative -mt-2 aspect-[5/4] sm:aspect-[2/1] xl:hidden">
          <div
            className="absolute inset-0"
            style={{
              maskImage: "linear-gradient(to bottom, transparent 0%, #000 42%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, #000 42%)",
            }}
          >
            <Image
              src={hero.src}
              alt={hero.alt}
              fill
              quality={90}
              sizes="100vw"
              style={{ objectPosition: "62% 70%" }}
              className="object-cover"
            />
            <div className="hero-veil absolute inset-0" aria-hidden>
              <Image
                src={hero.src}
                alt=""
                fill
                quality={90}
                sizes="100vw"
                style={{ objectPosition: "62% 70%" }}
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ---- Browse by interest ---------------------------------------- */}
      <section className="shell py-16 sm:py-24">
        <div className="max-w-2xl">
          <h2 className="display gold-rule text-[30px] text-ink sm:text-[38px]">
            Start with what you are into
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
            Eight of the largest areas on campus. Every one opens a filtered
            list you can search and narrow further.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4">
          {INTEREST_TILES.map((tile) => (
            <Link
              key={tile.category}
              href={`/explore?category=${encodeURIComponent(tile.category)}`}
              className="tile group"
            >
              <div className="tile-image relative aspect-[4/3]">
                <Image
                  src={homepageArt(tile.photo).src}
                  alt={homepageArt(tile.photo).alt}
                  fill
                  quality={90}
                  sizes="(min-width: 1024px) 280px, 45vw"
                  style={{ objectPosition: homepageArt(tile.photo).position }}
                  className="object-cover"
                />
              </div>
              {/* The chevron is glued to the last word so a wrapping label
                  carries it along instead of leaving it alone on a new line. */}
              <h3 className="mt-3 text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink">
                {tile.label.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="whitespace-nowrap">
                  {tile.label.split(" ").at(-1)}
                  <ChevronRight
                    size={15}
                    strokeWidth={2.5}
                    aria-hidden
                    className="ml-1 inline-block shrink-0 align-[-2px] text-cardinal transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </h3>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                {clubs.filter((c) => c.categories.includes(tile.category)).length}{" "}
                clubs
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* ---- Greek life ------------------------------------------------ */}
      <section className="border-y border-line bg-muted">
        <div className="shell py-16 sm:py-24">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="display gold-rule text-[30px] text-ink sm:text-[38px]">
                Greek life at Iowa State
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
                {chapters.length} fraternities and sororities across four
                councils. Compare housing, philanthropy, and how each one
                recruits, in the chapters&apos; own words.
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-6 sm:flex sm:gap-10">
              {[
                { value: chapters.length, label: "Chapters" },
                { value: COUNCILS.length, label: "Councils" },
                { value: housedCount, label: "Houses" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                    {stat.label}
                  </dt>
                  <dd className="display mt-1 text-[30px] tabular-nums text-ink sm:text-[34px]">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredChapters.map((club) => (
              <ClubCard key={club.id} club={club} />
            ))}
          </div>

          <Link href="/greek" className="btn btn-secondary mt-10">
            See all {chapters.length} chapters
            <ArrowRight size={16} strokeWidth={2} aria-hidden className="btn-arrow" />
          </Link>
        </div>
      </section>

      {/* ---- Cardinal panel over photo --------------------------------- */}
      {/* Iowa State's signature block: a solid cardinal card offset over an  */}
      {/* image, rather than text laid on top of it.                         */}
      <section className="shell py-16 sm:py-24">
        <div className="relative lg:grid lg:grid-cols-12 lg:items-center">
          <div className="on-cardinal panel-cardinal relative z-10 p-9 sm:p-12 lg:col-span-5 lg:col-start-1 lg:row-start-1">
            <p className="eyebrow">Not sure where to start?</p>
            <h2 className="display mt-4 text-[30px] text-white sm:text-[36px]">
              Most students never find their club.
            </h2>
            <p className="mt-5 text-[15px] leading-relaxed text-white/90">
              Scrolling {clubs.length} names in a directory is how good groups
              get missed. Six questions get you a ranked shortlist with the
              reasoning shown, so you can tell a real fit from a long list.
            </p>
            <RollLink href="/match" variant="on-cardinal" className="mt-8">
              Take the quiz
              <ChevronRight size={17} strokeWidth={2.25} aria-hidden />
            </RollLink>
          </div>

          <div className="relative hidden aspect-[4/3] lg:col-span-8 lg:col-start-5 lg:row-start-1 lg:block lg:aspect-[16/10]">
            <Image
              src={quiz.src}
              alt={quiz.alt}
              fill
              quality={90}
              sizes="(min-width: 1024px) 60vw, 100vw"
              style={{ objectPosition: quiz.position }}
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* ---- How it works ---------------------------------------------- */}
      <section id="how-it-works" className="border-y border-line bg-muted">
        <div className="shell py-16 sm:py-24">
          <h2 className="display gold-rule text-[30px] text-cardinal sm:text-[38px]">
            How it works
          </h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {steps.map((step, index) => (
              <li key={step.title} className="border-t-2 border-cardinal pt-5">
                <span className="display text-[15px] font-semibold tabular-nums text-cardinal">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 text-[18px] font-bold tracking-[-0.01em] text-ink">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-soft">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---- Featured clubs -------------------------------------------- */}
      <section className="shell py-16 sm:py-24">
        <div className="max-w-2xl">
          <h2 className="display gold-rule text-[30px] text-ink sm:text-[38px]">
            A sample of what is inside
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
            Every profile answers one question: would you actually join this?
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((club) => (
            <ClubCard key={club.id} club={club} />
          ))}
        </div>

        <Link href="/explore" className="btn btn-secondary mt-10">
          See all {clubs.length} clubs
          <ArrowRight size={16} strokeWidth={2} aria-hidden className="btn-arrow" />
        </Link>
      </section>
    </>
  );
}
