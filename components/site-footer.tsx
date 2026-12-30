import Link from "next/link";
import { clubs } from "@/lib/clubs";
import { CONTACT_EMAIL } from "@/lib/site";
import { FooterCanvas } from "./footer-canvas";

const columns = [
  {
    heading: "Find clubs",
    links: [
      { href: "/match", label: "Take the quiz" },
      { href: "/explore", label: "Browse all clubs" },
      { href: "/greek", label: "Greek life" },
      { href: "/saved", label: "Saved clubs" },
    ],
  },
  {
    heading: "Your account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/account", label: "My account" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: `mailto:${CONTACT_EMAIL}`, label: "Contact" },
    ],
  },
  {
    heading: "Iowa State",
    links: [
      { href: "https://www.stuorg.iastate.edu/", label: "Student organizations" },
      { href: "https://sfe.dso.iastate.edu/", label: "Sorority and Fraternity Engagement" },
      { href: "https://www.student.iastate.edu/", label: "Student life" },
      { href: "https://www.iastate.edu/", label: "iastate.edu" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer on-cardinal overflow-hidden bg-cardinal text-white">
      <FooterCanvas />
      <div className="shell pb-12 pt-14 sm:pb-14 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="wordmark text-[30px] leading-none">ClubMatch</p>
            <p className="mt-1.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-white/70">
              Iowa State University
            </p>
            <p className="mt-6 max-w-sm text-[14px] leading-relaxed text-white/85">
              An independent student project, not affiliated with or endorsed
              by Iowa State University. It covers{" "}
              {clubs.length} organizations from Iowa State&apos;s student
              organization directory and its Sorority and Fraternity Engagement
              office. Fit scores and category tags are ours, so check a
              group&apos;s own page before you show up.
            </p>
            <div className="mt-6 max-w-sm border-t border-white/20 pt-5">
              <h2 className="text-[13px] font-bold uppercase tracking-[0.12em] text-gold">
                Feedback?
              </h2>
              <p className="mt-1.5 text-[14px] leading-relaxed text-white/85">
                Something broken, missing, or wrong? Tell us at{" "}
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=ClubMatch%20feedback`}
                  className="link-on-cardinal font-semibold"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </div>
          </div>

          {columns.map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <h2 className="text-[13px] font-bold uppercase tracking-[0.12em] text-gold">
                {column.heading}
              </h2>
              <ul className="mt-3 space-y-0.5 sm:mt-4 sm:space-y-3">
                {column.links.map((link) => {
                  const external = link.href.startsWith("http");
                  return (
                    <li key={link.href}>
                      {link.href.startsWith("mailto:") ? (
                        <a href={link.href} className="link-on-cardinal inline-flex min-h-10 items-center text-[14px] font-medium sm:inline sm:min-h-0">
                          {link.label}
                        </a>
                      ) : external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          className="link-on-cardinal inline-flex min-h-10 items-center text-[14px] font-medium sm:inline sm:min-h-0"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="link-on-cardinal inline-flex min-h-10 items-center text-[14px] font-medium sm:inline sm:min-h-0"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Decorative: the wordmark at full width, cropped by the footer edge. */}
      <div aria-hidden className="footer-bigword-wrap">
        <p className="wordmark footer-bigword">ClubMatch</p>
      </div>
    </footer>
  );
}
