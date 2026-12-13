import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";

const numberedSpec = /^specs\/\d{2}-[\w-]+\.md$/;
const specs = readdirSync("specs").map((name) => `specs/${name}`).filter((path) => numberedSpec.test(path));
const files = ["specs.md", ...specs];
const root = process.cwd();
const index = readFileSync("specs.md", "utf8");
const errors = [];

for (const spec of specs) {
  if (!index.includes(`](${spec})`)) errors.push(`${spec} is missing from specs.md.`);
}

for (const file of files) {
  const content = readFileSync(file, "utf8").replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*/gm, "");
  for (const [, target] of content.matchAll(/\]\(([^\s)]+)\)/g)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target)) continue;
    const path = resolve(dirname(file), decodeURIComponent(target.split(/[?#]/)[0]));
    if (!path.startsWith(root + sep) || !existsSync(path)) errors.push(`${file} links to a missing or external local path: ${target}`);
  }
}

if (process.argv.includes("--pr")) {
  const changed = readFileSync(0, "utf8").split("\0");
  const body = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8")).pull_request?.body ?? "";
  const review = body.replace(/<!--[\s\S]*?-->/g, "").match(/^## Spec review[ \t]*\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] ?? "";
  const links = [...review.matchAll(/^Spec:\s*\[[^\]]+\]\((specs\/[^\s)]+)\)/gm)].map(([, path]) => path);
  const exception = review.match(/^No behavior change:[ \t]*(\S[^\r\n]*)/m)?.[1];
  const behaviorFiles = changed.some((path) => /^(?:src\/|public\/|drizzle\/|supabase\/migrations\/)/.test(path));

  for (const path of links) {
    if (!specs.includes(path) || !changed.includes(path)) errors.push(`Spec review must link to a changed, numbered spec: ${path}`);
  }
  if (behaviorFiles && !links.length && !exception) {
    errors.push("Add a changed numbered spec under Spec review, or explain why the documented behavior still holds.");
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Spec checks passed.");
}
