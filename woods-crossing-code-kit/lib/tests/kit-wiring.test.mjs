import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { compressionOrderErrors, startErrors } from "../page-guards/wiring.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const read = (name) => readFileSync(path.join(root, name), "utf8");

/** Names the startup check demands although nothing in the API server reads them. */
function unread(required) {
  const sources = readdirSync(path.join(root, "api-server/src"), { recursive: true })
    .filter((name) => /\.ts$/.test(name) && !/\.test\.ts$|validateEnv\.ts$|selectedEnv\.ts$|^test/.test(name))
    .map((name) => read(`api-server/src/${name}`)).join("\n") + read("packages/db/src/index.ts");
  return required.filter((name) => !new RegExp(`(?:env(?:\\.|\\[["'])|[Ee]nv\\w*\\(["'])${name}\\b`).test(sources));
}

test("only variables the server reads are mandatory", () => {
  const list = read("api-server/src/lib/validateEnv.ts").match(/const REQUIRED_VARS = \[([\s\S]*?)\] as const;/)[1];
  const required = [...list.matchAll(/"([A-Z0-9_]+)"/g)].map((match) => match[1]);
  assert.ok(required.length > 8);
  assert.deepEqual(unread(required), []);
  assert.deepEqual(unread(["SESSION_SECRET"]), ["SESSION_SECRET"], "guard");
});

test("production servers start with Node directly, and compressing is the last build step", () => {
  for (const name of ["web/package.json", "api-server/package.json"]) assert.deepEqual(startErrors(name, JSON.parse(read(name))), []);
  assert.deepEqual(compressionOrderErrors(read("scripts/build-selected-web.mjs")), []);
});

test("guard: a start through a package manager or loader command fails", () => {
  for (const start of ["tsx src/runtime.ts", "pnpm run preview", "vite preview", undefined]) assert.equal(startErrors("x", { scripts: { start } }).length, 1, String(start));
});

test("guard: a step after compressing, or no compressing, fails", () => {
  const source = read("scripts/build-selected-web.mjs");
  assert.equal(compressionOrderErrors(`${source}run(process.execPath, ["later.mjs"]);\n`).length, 1);
  assert.equal(compressionOrderErrors(source.replace(/^run\(.*precompress.*$/m, "")).length, 1);
});
