// Sanity check for the graduate-level rule. Prints aggregates only.
// Usage: node active/execution/scripts/check-grad-level.mjs
import { createJiti } from "jiti";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const jiti = createJiti(import.meta.url, { alias: { "@": ROOT }, moduleCache: false });
const M = await jiti.import(path.join(ROOT, "lib/matching.ts"));

const base = {
  academicArea: "engineering", academicAreas: ["engineering"], goals: [], experiences: [],
  careers: ["engineering-design"], wants: ["academic", "networking"], commitment: "moderate",
  communities: [], interests: [], topics: [], gender: "prefer-not", greek: "no", completedAt: "x",
};
const run = (label, prefs) => {
  const r = M.matchClubs(prefs);
  const grad = r.filter((x) => x.club.audience === "graduate");
  console.log(`${label}: ${r.length} matches, ${grad.length} graduate clubs, top10 grad: ${r.slice(0, 10).filter((x) => x.club.audience === "graduate").length}`);
  const g = grad[0];
  if (g) console.log(`  e.g. ${g.club.name} ${g.score}% | ${g.reasons.join(" / ")}`);
};
run("undergrad (explicit)", { ...base, level: "undergrad" });
run("undergrad (old prefs, no level)", base);
run("graduate", { ...base, level: "graduate" });
run("graduate, undecided", { ...base, level: "graduate", academicArea: "undecided", academicAreas: [] });
run("graduate, vet", { ...base, level: "graduate", academicArea: "veterinary", academicAreas: ["veterinary"], careers: ["healthcare"] });
run("undergrad, vet (old exception)", { ...base, level: "undergrad", academicArea: "veterinary", academicAreas: ["veterinary"], careers: ["healthcare"] });
