import assert from "node:assert/strict";
import { test } from "node:test";
import { findLeaks, generateRss, heldArticles, localDate, publishedContent, renterLanguageErrors } from "../publishing/index.mjs";
import { PAGE_KEYS, publicUrl, URL_SETS } from "../routes/public-urls.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const facts = (change = () => {}) => {
  const { config, content } = fixture(), selected = { config, content: publishedContent(content, TODAY) };
  change(selected);
  return buildSiteFacts({ ...selected, today: TODAY });
};

test("every old address goes to a live page in one hop, in both address sets", () => {
  for (const urlSet of URL_SETS) {
    const { routes, redirects } = facts(({ config }) => { config.routing = { urlSet }; });
    const live = new Set(routes.map((route) => route.path));
    for (const [from, to] of Object.entries(redirects)) {
      assert.ok(!live.has(from), from);
      assert.ok(live.has(to.replace(/[?#].*/, "")), `${from} to ${to}`);
    }
  }
});

test("new properties get the standard addresses and a live site can keep its own", () => {
  assert.equal(facts().paths.floorPlans, "/floorplans");
  assert.equal(facts().redirects["/floor-plans/fixture-one"], "/floorplans/fixture-one");
  const legacy = facts(({ config }) => { config.routing = { urlSet: "legacy" }; });
  assert.equal(legacy.paths.floorPlans, "/floor-plans");
  assert.equal(legacy.redirects["/floorplans/fixture-one"], "/floor-plans/fixture-one");
});

test("no two pages share an address or an alias", () => {
  for (const urlSet of URL_SETS) {
    const all = PAGE_KEYS.flatMap((key) => { const { path, aliases } = publicUrl(key, urlSet); return [path, ...aliases]; });
    assert.equal(new Set(all).size, all.length);
  }
});

test("a page with nothing on it has no address, nav link or old-address redirect", () => {
  const { paths, nav, redirects } = facts(({ content }) => { Object.assign(content, { gallery: [], blog: [], amenities: [] }); });
  for (const key of ["gallery", "blog", "amenities"]) assert.equal(paths[key], undefined);
  assert.ok(!nav.some(({ label }) => ["Gallery", "Amenities"].includes(label)));
  assert.equal(redirects["/gallery"], undefined);
});

test("the resident portal link and page need the property's own portal address", () => {
  const { residents, paths } = facts();
  assert.equal(residents.navLabel, "Resident Portal");
  assert.equal(residents.portalUrl, fixture().config.leasing.residentPortalUrl);
  assert.equal(paths.residents, "/tenant");
  const without = facts(({ config }) => { delete config.leasing.residentPortalUrl; });
  assert.equal(without.residents, null);
  assert.equal(without.paths.residents, undefined);
});

test("a manifest redirect must go somewhere and must not hide a page", () => {
  const redirect = (from, to) => () => facts(({ content }) => { content.legacyRedirects.push({ from, to }); });
  assert.throws(redirect("/fees", "/contact"), /address of a live page/);
  assert.throws(redirect("/x", "/nowhere"), /not a page on this site/);
  assert.equal(redirect("/x", "/contact#form")().redirects["/x"], "/contact-us#form");
});

test("held and future articles stay out until their day", () => {
  const { content } = fixture();
  const [article] = content.blog;
  content.blog = [{ ...article, slug: "later", title: "Later", publishOn: "2030-01-03" }, { ...article, slug: "today", title: "Today", publishOn: TODAY }, { ...article, slug: "held", title: "Held", hold: true }];
  assert.deepEqual(publishedContent(content, TODAY).blog.map(({ slug }) => slug), ["today"]);
  assert.deepEqual(publishedContent(content, "2030-01-03").blog.map(({ slug }) => slug), ["later", "today"]);
  assert.deepEqual(heldArticles(content, TODAY).map(({ slug }) => slug), ["later", "held"]);
});

test("an article goes live at midnight in the property's own time zone", () => {
  const now = new Date("2030-01-03T05:30:00Z");
  assert.equal(localDate("America/Chicago", now), "2030-01-02");
  assert.equal(localDate("America/New_York", now), "2030-01-03");
});

test("a held article that reaches a finished file is found", () => {
  const held = [{ slug: "secret-news", title: "Secret news" }];
  assert.equal(findLeaks(held, [["/sitemap.xml", "<loc>/blog/secret-news</loc>"], ["/index.html", "Secret news"]]).length, 2);
  assert.deepEqual(findLeaks(held, [["/sitemap.xml", "/blog/secret-news-2"]]), []);
});

test("RSS lists live posts, newest first, and is absent without a blog", () => {
  const { config, content } = fixture(), [article] = content.blog;
  content.blog = [{ ...article, slug: "a", title: "A & B", publishOn: "2029-01-01" }, { ...article, slug: "b", title: "B", publishOn: "2029-02-01" }];
  const rss = generateRss({ config, content, blogPath: "/blog" });
  assert.ok(rss.indexOf("/blog/b<") < rss.indexOf("/blog/a<"));
  assert.match(rss, /A &amp; B/);
  assert.equal(generateRss({ config, content: { ...content, blog: [] }, blogPath: "/blog" }), null);
});

test("words meant for the team do not reach renters", () => {
  const { content } = fixture();
  assert.deepEqual(renterLanguageErrors(content), []);
  content.amenities[0].description = "Great for SEO. Coming soon.";
  assert.equal(renterLanguageErrors(content).length, 2);
});
