import { JSDOM } from "jsdom";

const HIDDEN = "script, noscript, style, template, head";

/** Text a visitor can read on a built page, with the title, description and h1 separately. */
export function parseText(html) {
  const { document } = new JSDOM(html).window;
  const read = (selector) => document.querySelector(selector)?.textContent.replace(/\s+/g, " ").trim() ?? "";
  const title = read("title"), h1 = read("h1");
  const description = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  document.querySelectorAll(HIDDEN).forEach((element) => element.remove());
  const texts = [], walker = document.createTreeWalker(document.documentElement, 4);
  while (walker.nextNode()) { const text = walker.currentNode.textContent.trim(); if (text) texts.push(text); }
  return { title, description, h1, texts };
}
