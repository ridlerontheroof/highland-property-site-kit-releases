// GHSA-wp8c-jm64-5g84: two low surrogates in a row crashed parse5 before 8.1.1, which jsdom uses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { parseText } from "../seo/page-text.mjs";

const PAIR = "\uDC00\uDC00";

test("the malformed text from the parser advisory is read, not a crash", () => {
  assert.equal(parseText(`<title>Page</title><h1>Home ${PAIR}</h1>`).title, "Page");
  const { document } = new JSDOM(`<main>before ${PAIR} after</main>`).window;
  assert.match(document.querySelector("main").textContent, /^before .+ after$/);
  document.body.innerHTML = `<p title="${PAIR}">${PAIR}</p>`;
  assert.equal(document.querySelectorAll("p").length, 1);
});
