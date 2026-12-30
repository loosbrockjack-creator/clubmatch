import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { PolicyNotice } from "@/components/policy-notice";
import { RefreshPrompt } from "@/components/refresh-prompt";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Iowa State sets headlines in a Caslon-family serif. Source Serif 4 is the
// closest open equivalent, and carries the same institutional weight. The
// Greek subset renders chapter letters (ΑΓΡ) in the same face as the names.
const sourceSerif = Source_Serif_4({
  subsets: ["latin", "greek"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ClubMatch | Find the Iowa State clubs that fit you",
    template: "%s | ClubMatch",
  },
  description:
    "Answer six quick questions and get a ranked shortlist from all of Iowa State's registered student organizations, matched to your major, goals, career interests, and schedule.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body className="min-h-screen flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          Skip to content
        </a>
        <SiteHeader />
        <PolicyNotice />
        <main id="main" className="site-main flex-1 pb-16">
          {children}
        </main>
        <SiteFooter />
        <RefreshPrompt />
      </body>
    </html>
  );
}
