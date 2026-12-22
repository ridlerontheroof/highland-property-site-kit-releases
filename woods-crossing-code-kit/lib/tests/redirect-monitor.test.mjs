import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRedirects, EXIT } from "../../guards/check-legacy-redirects.mjs";

const base = "https://www.example.invalid", redirects = { "/old": "/new" };
const site = (answers) => async (url) => {
  const [status, location] = answers[url.pathname] ?? [404];
  return new Response(null, { status, headers: location ? { location } : {} });
};
const check = (answers) => checkRedirects({ base, redirects, fetchImpl: site(answers) });

test("a one-step redirect that keeps the query string passes", async () => {
  assert.deepEqual(await check({ "/old": [301, "/new?utm_source=redirect-check"], "/new": [200] }), { code: EXIT.ok, problems: [] });
});

for (const [name, answers, problem] of [
  ["a missing redirect", { "/new": [200] }, /answered 404, not 301/],
  ["the wrong page", { "/old": [301, "/other?utm_source=redirect-check"] }, /goes to \/other/],
  ["a dropped query string", { "/old": [301, "/new"], "/new": [200] }, /drops the query string/],
  ["a second step", { "/old": [301, "/new?utm_source=redirect-check"], "/new": [301, "/newer"] }, /which answered 301/],
]) test(`${name} fails`, async () => {
  const { code, problems } = await check(answers);
  assert.equal(code, EXIT.failed);
  assert.match(problems.join("\n"), problem);
});

test("a site that does not answer is unknown, not broken", async () => {
  const { code } = await checkRedirects({ base, redirects, fetchImpl: async () => { throw new Error("timed out"); } });
  assert.equal(code, EXIT.unknown);
});
