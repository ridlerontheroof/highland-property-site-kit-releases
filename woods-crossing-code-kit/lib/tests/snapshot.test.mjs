import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { saveSnapshot } from "../../web/scripts/lib/availability-snapshot.mjs";

const url = "https://secret-host.invalid/api/availability?key=hunter2";
const answer = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 503, json: async () => body });
async function folder(run) {
  const directory = await mkdtemp(path.join(tmpdir(), "snapshot-"));
  const outPath = path.join(directory, "seed.json");
  await writeFile(outPath, "old");
  try { await run(outPath, directory); } finally { await rm(directory, { recursive: true, force: true }); }
}
const list = { units: [{ unit: "101" }], updatedAt: "2030-01-01T00:00:00Z", extra: "dropped" };

test("saves the list in one step and leaves nothing behind", () => folder(async (outPath, directory) => {
  assert.deepEqual(await saveSnapshot({ url, outPath, fetchImpl: answer(list) }), { written: true, count: 1 });
  assert.deepEqual(JSON.parse(await readFile(outPath, "utf8")), { units: list.units, updatedAt: list.updatedAt });
  assert.deepEqual(await readdir(directory), ["seed.json"]);
}));

test("guard: a second write at the same time is refused", () => folder(async (outPath) => {
  let release;
  const first = saveSnapshot({ url, outPath, fetchImpl: () => new Promise((done) => { release = () => done({ ok: true, json: async () => list }); }) });
  while (!release) await new Promise((done) => setTimeout(done, 5));
  const second = await saveSnapshot({ url, outPath, fetchImpl: answer(list) });
  assert.match(second.reason, /another write is running/);
  release();
  assert.equal((await first).written, true);
}));

test("guard: a failure keeps the old file, and its message gives away nothing", () => folder(async (outPath, directory) => {
  for (const fetchImpl of [answer({}, false), answer({ nope: 1 }), async () => { throw new Error(`cannot reach ${url}`); }]) {
    const result = await saveSnapshot({ url, outPath, fetchImpl });
    assert.equal(result.written, false);
    assert.doesNotMatch(result.reason, /secret-host|hunter2|cannot reach/);
  }
  assert.equal(await readFile(outPath, "utf8"), "old");
  assert.deepEqual(await readdir(directory), ["seed.json"]);
}));
