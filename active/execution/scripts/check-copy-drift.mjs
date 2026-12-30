// Fails if site copy states how many questions or steps the quiz has. That number
// changes, and the homepage said "six questions" long after it stopped being true.
// Usage: npm run check:copy
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../../../", import.meta.url).pathname;
const NUMBER = "(?:\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const COUNT = new RegExp(`\\b${NUMBER}\\s+(?:(?:quick|short|simple|easy)\\s+)?(?:questions?|steps?)\\b`, "gi");

const files = ["app", "components"].flatMap((dir) =>
  readdirSync(join(root, dir), { recursive: true })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(dir, file)),
);

let hits = 0;
for (const file of files) {
  // Whole file, not line by line: JSX copy wraps mid-phrase.
  const text = readFileSync(join(root, file), "utf8");
  for (const match of text.matchAll(COUNT)) {
    hits++;
    const line = text.slice(0, match.index).split("\n").length;
    console.error(`${file}:${line}  "${match[0].replace(/\s+/g, " ")}"`);
  }
}

if (hits > 0) {
  console.error(`\n${hits} question or step count(s) in site copy. Describe the quiz without a number.`);
  process.exit(1);
}
console.log(`Copy check passed: no question counts in ${files.length} files.`);
