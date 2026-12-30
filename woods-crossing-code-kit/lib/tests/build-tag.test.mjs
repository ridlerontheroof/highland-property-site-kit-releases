import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTag, buildTagErrors, currentCommit } from "../build-tag.mjs";

test("the build tag names the commit and the day", () => {
  assert.equal(buildTag({ commit: "a1b2c3d", date: "2030-01-02" }), '<meta name="build" content="a1b2c3d 2030-01-02">');
  for (const wrong of [{ commit: "", date: "2030-01-02" }, { commit: "main", date: "2030-01-02" }, { commit: "a1b2c3d", date: "Jan 2" }]) assert.throws(() => buildTag(wrong), /build tag/);
});

test("a build outside a Git project stops with a clear message", () => {
  assert.throws(() => currentCommit("/"), /needs the Git commit/);
});

test("a page with no build tag, two tags or another build's tag is found", () => {
  const tag = buildTag({ commit: "a1b2c3d", date: "2030-01-02" }), other = tag.replace("a1b2c3d", "ffffff1");
  const page = (head) => ["/x.html", `<html><head>${head}</head></html>`];
  assert.deepEqual(buildTagErrors([page(tag), ["/a.js", ""]]), []);
  assert.equal(buildTagErrors([page("")]).length, 1);
  assert.equal(buildTagErrors([page(tag + tag)]).length, 1);
  assert.equal(buildTagErrors([page(tag), page(other)]).length, 1);
});
