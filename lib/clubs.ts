import clubIndex from "@/data/clubs-index.json";
import { localDemo } from "@/lib/local-demo";
import type { ClubSummary } from "./types";

/**
 * Every registered Iowa State student organization, scraped from
 * stuorg.iastate.edu. Regenerate with `npm run build:clubs`.
 *
 * This is the light record the browser gets: enough for search, filtering, and
 * match scoring. Full club prose lives in data/clubs.json and is reachable only
 * through lib/clubs-detail.ts, which server components import. Keeping the two
 * apart is what stops roughly a megabyte of text from shipping to the client.
 */
/** Residence hall floor cabinets, named like "Anders House (Barton)". Only residents can join. */
const HALL_HOUSE =
  /\((Barton|Birch|Buchanan|Eaton|Elm|Freeman|Friley|Geoffroy|Helser|Larch|Linden|Lyon|Maple|Martin|Oak|Roberts|Wallace|Welch|Willow|Wilson)\)\s*$/;

/**
 * Every club students can find. Hall houses and unlisted demo clubs stay out,
 * but keep their pages (see allClubs and lib/local-demo.ts).
 */
export const clubs = [
  ...(clubIndex as ClubSummary[]).filter((club) => !HALL_HOUSE.test(club.name)),
  ...(localDemo.listed ? localDemo.clubs : []),
];

/** Every club with a page, including hall houses and unlisted demo clubs. */
export const allClubs = [...(clubIndex as ClubSummary[]), ...localDemo.clubs];

export const clubBySlug = new Map(allClubs.map((club) => [club.slug, club]));

export function getClubSummary(slug: string): ClubSummary | undefined {
  return clubBySlug.get(slug);
}
