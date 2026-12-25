/** What only a browser can measure (KP-47, KP-53). Each takes a Playwright page, so a check and its failing case run the same code. */
export const sidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

export const tallButtons = (page) => page.evaluate(() => [...document.querySelectorAll('button, [role="button"], a[class*="inline-flex"]')]
  .filter((node) => node.getBoundingClientRect().height > 72).map((node) => node.textContent.trim()));

export async function footnoteCovered(page) {
  const footnote = page.getByTestId("price-footnote");
  await footnote.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  return footnote.evaluate((node) => { const { left, top, width, height } = node.getBoundingClientRect(); return !node.contains(document.elementFromPoint(left + Math.min(width, 200) / 2, top + height / 2)); });
}

/** Empty when the desktop menu is on one line without sideways scroll. */
export async function menuProblems(page) {
  const found = await page.evaluate(() => {
    const links = [...document.querySelectorAll('header nav[aria-label="Main"] > a')];
    const middles = links.map((link) => { const box = link.getBoundingClientRect(); return box.top + box.height / 2; });
    return { rows: Math.max(...middles) - Math.min(...middles), tallest: Math.max(...links.map((link) => link.getBoundingClientRect().height)) };
  });
  return [found.rows >= 2 && "the menu is on more than one line", found.tallest >= 48 && "a menu link wraps", (await sidewaysScroll(page)) !== 0 && "the menu makes the page scroll sideways"].filter(Boolean);
}

export const addMenuItems = (page, labels) => page.evaluate((items) => {
  const link = document.querySelector('header nav[aria-label="Main"] > a');
  for (const label of items) { const added = link.cloneNode(true); added.textContent = label; link.after(added); }
}, labels);

/** Whether the hero's first link is what a visitor sees where it sits, after the page has been scrolled past the hero. */
export const heroLinkOnTop = (page) => page.evaluate(() => {
  const link = document.querySelector('[data-testid="link-view-availability"]'), box = link.getBoundingClientRect();
  return link.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
});

export async function tourOrderProblems(page) {
  const places = await page.evaluate(() => ["#tour-unit", "#tour-date", "#tour-time", '[data-testid="input-firstName"]'].map((selector) => { const { top, left } = document.querySelector(selector).getBoundingClientRect(); return top * 10000 + left; }));
  return places.every((place, index) => !index || place > places[index - 1]) ? [] : ["the steps are not in the order apartment, day, time, details"];
}

/** `open` says which of day, time and the booking button should be usable at this step. */
export async function stepProblems(page, open) {
  const controls = { day: "#tour-date", time: "#tour-time", book: '[data-testid="button-submit-lead"]' };
  const problems = [];
  for (const [name, selector] of Object.entries(controls)) {
    if ((await page.locator(selector).isDisabled()) === open.includes(name)) problems.push(`${name} should be ${open.includes(name) ? "usable" : "disabled"}`);
  }
  return problems;
}

export async function keptProblems(page, details) {
  const problems = [];
  for (const [name, value] of Object.entries(details)) if ((await page.getByTestId(`input-${name}`).inputValue()) !== value) problems.push(`${name} was not kept`);
  return problems;
}

/** A booking that is being checked offers no way to book again and claims nothing. */
export async function checkingProblems(page) {
  return [
    (await page.getByRole("button", { name: /Book Another|Send Another|Book This|Book again/i }).count()) > 0 && "a way to book again is offered",
    (await page.getByText("Your tour is booked").count()) > 0 && "the tour is said to be booked",
  ].filter(Boolean);
}

export const preselectProblems = async (page, expected) => ((await page.inputValue("#tour-unit")) === expected ? [] : [`the apartment should be "${expected || "not chosen"}"`]);

/** The fee page shows the waiting text only while it has no price. */
export function waitingTextProblems(rowText, priced) {
  const waiting = /None listed right now\.|See live rents on the floor plan page\./.test(rowText), shown = /From \$[\d,]+\*/.test(rowText);
  return [waiting === priced && (priced ? "the waiting text shows beside a price" : "there is no price and no waiting text"), shown !== priced && "the price does not match the list"].filter(Boolean);
}
