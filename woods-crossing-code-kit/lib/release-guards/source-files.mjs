/** The files a release or a property project is made of: no packages, build output or onboarding notes. */
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const SKIPPED_FOLDERS = new Set(["node_modules", "dist", ".git", "onboarding", ".cache", ".vite", ".turbo", "coverage"]);

export async function listSourceFiles(root) {
  const files = [];
  async function collect(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (SKIPPED_FOLDERS.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await collect(path);
      else files.push(relative(root, path).replaceAll("\\", "/"));
    }
  }
  await collect(root);
  return files.sort();
}
