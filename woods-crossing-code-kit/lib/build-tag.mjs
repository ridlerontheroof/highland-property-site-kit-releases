import { execFileSync } from "node:child_process";

const TAG = /<meta name="build" content="([0-9a-f]{7,40} \d{4}-\d{2}-\d{2})">/g;

/** The commit the project is on. Replit commits before each publish, so this names what goes live. */
export function currentCommit(folder) {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    throw new Error("the build needs the Git commit for its build tag; build inside the project's Git repository, with at least one commit");
  }
}

/** Says which build is live, on every page (tracking contract, section 7). */
export function buildTag({ commit, date }) {
  if (!/^[0-9a-f]{7,40}$/.test(commit) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`the build tag needs a commit and a date, not "${commit} ${date}"`);
  return `<meta name="build" content="${commit} ${date}">`;
}

/** Every HTML file has one build tag, and all of them name the same build. `files` is a list of [name, text]. */
export function buildTagErrors(files) {
  const pages = files.filter(([name]) => name.endsWith(".html")).map(([name, text]) => [name, [...text.matchAll(TAG)].map((match) => match[1])]);
  const errors = pages.filter(([, tags]) => tags.length !== 1).map(([name, tags]) => `${name} has ${tags.length} build tags instead of one`);
  const builds = new Set(pages.flatMap(([, tags]) => tags));
  return builds.size > 1 ? [...errors, `the pages name different builds: ${[...builds].join(", ")}`] : errors;
}
