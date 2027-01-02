# Changelog

## 2.5.0 - release date in release.json

Set `kitVersion` to `kit-v2.5.0`. Read the upgrade note in `release.json` first. This release brings the kit in
line with version 1.9 of the tracking contract (see "Tracking contract" in `README.md`) and adds the owner
decisions of 2026-12-27.

Tracking contract:

- The visit source and campaign tags are stored under the same names on every site: `attr_visit_source` and
  `attr_utm_params`. `analytics.utmStorageKey` is now optional and only carries over a visit that began on an
  earlier kit. `VITE_UTM_STORAGE_KEY` is no longer read.
- Every page has a build tag with the commit and date. The build now needs the project's Git repository.
- The server sends the other spelling of the address (with or without `www`) to the main one and keeps the whole
  query. Old addresses and pages of rented apartments keep it too. Links to another website do not.
- Apply, tour and listing links hold the property's lead source in the HTML. The build fails if one does not.
- All links to other sites carry the visit source and no ad click ID. The resident portal link is unchanged.
- Fixed: apartment pages were reported as `/not-found`. They are now reported without the apartment number.
- Fixed: `referring_page` was empty after a full page load inside the site.
- Fixed: a `utm_source` with no letters or digits gave a source that began with a dash.
- Phone numbers in events are always in international form, such as `+18015550100`.
- Google Tag Manager's fallback for visitors without JavaScript is added when measuring is approved.
- `check:browser` also walks through the tracking contract in a real browser.

Owner decisions of 2026-12-27:

- When over half of the apartments, and at least five, are gone at once, the earlier list stays until a second
  AppFolio read says the same. It is never shown past the 4-hour limit.
- The redirect from a rented apartment's page and the message to search engines wait for a second matching read.
  Visitors still see the change at once. Until the second read, the apartment's page says it cannot be checked.
- The map and the Google reviews load with the page and no longer wait for a scroll.
- The Google reviews page shows only when the recorded rating is 4.0 or higher (owner decision,
  2027-01-01). The build reminds the owner each quarter to check the rating again.
- The Residents page has no Availability and Schedule a Tour links in its header, phone menu and footer.
- Fees and policies carry a checked date, with a reminder 30 days before a year has passed. It never stops a build.
- The build fails when a title, description, social preview or structured data quotes a rent.
- The available apartments and floor plan pages no longer promise open homes when none is listed.
- Fixed: "Available now" followed the clock of the server or browser. It now follows the property's date.
- The privacy policy says that form messages are screened for spam.
- New `facesAndPlates` review for each gallery photo, and `photoReviewRequired` to enforce it.
- Fixed: who approved a fee, the document it came from and the words of a fee bypass were part of the public
  JavaScript, though no page showed them. These records now stay out of everything a visitor receives.
- New `pnpm check:proxy` shows what the published server sees as the visitor's address and host. It stores nothing.

## 2.4.2 - release date in release.json

Set `kitVersion` to `kit-v2.4.2`. Read the upgrade note in `release.json` first.

- Fixed: tour times stopped after AppFolio's first four-day answer. The site now reads forward to 14 days from
  today, with a cap of 6 further requests and 15 seconds in all. A failed later request keeps the times found.
- Changed (owner decision, 2026-12-25): a visit, not a timer, refreshes prices. Each page view sends
  `POST /api/availability/refresh`. One server at a time reads AppFolio.
- The last good list is saved in the new `availability_list` table and survives a restart or sleep. It is still
  shown for at most 4 hours.
- A visitor with no usable list now waits up to 3 seconds (before: 0.7).
- New alerts "Apartment list at risk" (two failures in a row, one hour or less left) and "Apartment list
  recovered", one each per incident. The "availability seed" alert is removed.
- New standards `appfolio.tour-days-forward` and `appfolio.visit-refresh`; see `standards/LESSONS.md`.
- Fixed: GHSA-wp8c-jm64-5g84 (high, `parse5`). `jsdom`, used by build checks and tests, goes from 26.1.0 to
  29.1.1, which uses `parse5` 8.1.1. No advisory is accepted for this release. Building and testing now need
  Node 20.19.0 or later.
- Known: the build tool `vite` 7.3.8 carries its own copy of the older parser. It reads only the site's own
  `index.html` while building or previewing, is not part of the published site or the API, and audits do not
  report it.

## 2.4.1 - 2026-12-25

Set `kitVersion` to `kit-v2.4.1`. **Any site on 2.4.0 or earlier with online
booking needs this fix.**

- Fixed: a booked tour was not recognised. A real AppFolio booking returns
  `start_at` as property time without an offset (`2026/12/30 16:45`). 2.4.0 read
  it in the server's time zone, so on a UTC server the visitor was told the
  booking was being checked. It is now read in the property's time zone, with or
  without seconds. ISO values with an offset are still read. A value without an
  offset is never read in the server's time zone.
- Success is still shown only when the returned time is the requested one. A
  different, missing or unreadable time, an impossible date, a time the spring
  clock change skips or text with anything extra stays "being checked". In the
  hour the fall change repeats, either reading is accepted.
- 2.3.2 and earlier never compare the returned time; upgrading adds that check.
- The setup checklist now has a step to read the property's AppFolio Showing
  Settings for automatic cancellation of unconfirmed tours.

## 2.4.0 - 2026-12-25

Set `kitVersion` to `kit-v2.4.0`. Read the upgrade note in `release.json` first.

### Company name

- People read "Highland Partners". "Highland Real Estate Partners LLC", with no
  comma, appears only in legal and fine print.
- The footer says "Highland Partners is proud to own and manage this community."
  (`footer.ownershipStatement: false` leaves it out) and "© [year] Highland Real
  Estate Partners LLC. All rights reserved.", with the year on the property's clock.
- Structured data names the owner "Highland Partners", with the full legal name.
- The build fails on a wrong form of the legal name, or the legal name in page text.

### Prices

- A starting price is the lowest base rent of a listed apartment of the plan,
  future move-in dates included, on the floor plan and fee pages.
- `interimPrices` in the content file shows dated prices before the first
  listing. They expire, and the first real listing retires them for good.
- Each price has an asterisk and each page one "*Prices checked on" footnote.
- The build fails if a rent, price or Offer is in structured data.

### Old listings, single apartments and missing fees

- When AppFolio fails, the last good list is shown for up to 4 hours (it was 2
  hours, and a saved list was accepted for 48). After that the site says the list
  cannot be shown. A successful empty answer still clears the list at once. The
  online health check uses the same 4 hours (it used 2).
- Each listed apartment has its own page under the available apartments address,
  and AppFolio is read again when it is opened. A real apartment that is not
  listed redirects for now (302) to the available apartments, or to the floor
  plans when none is open. A number that does not exist is 404. When the list
  cannot be read there is no redirect. These pages are not in the sitemap or the
  AI files.
- A missing required fee still blocks launch. Only Joe Ridler can authorize a
  bypass, with one record for each fee and property in `fees.bypasses`. The site
  then says the fee is being confirmed beside the rent, with a link to the fee
  list, and states no amount. An expired or incomplete record blocks again.

### Preview and test runs

- Only a published, production, non-preview site sends email or alerts or writes
  to AppFolio. `MAIL_STANDIN_SMTP` and `APPFOLIO_STANDIN` accept a stand-in on
  the same computer.

### Leads and mail settings

- `check:prepublish` fails, naming them, when a mail setting is missing.
- `/api/healthz` reports stored leads that reached neither the leasing inbox nor
  AppFolio. The API now starts the retry of unsent lead emails, which no earlier
  release started, and retries for 30 days.
- A lead with no apartment chosen is never sent to AppFolio as a guest card.
- A retried lead email names the apartment and campaign source, now stored.

### Tour booking

- The tour page asks for the apartment, then a live time, then the visitor's
  details, and keeps typed details. A single apartment is preselected.
- One request key for each attempt, a five minute hold on the time, and a daily
  limit for each email address. A guest card is reused only when the email address
  and the phone number both match for the same apartment. Booking is now one call
  to the server; `POST /api/showings/contact` is gone and no card number reaches
  the browser.
- Success is shown only when AppFolio returns the same start time. Otherwise the
  visitor is told that it is being checked, with no link to book again, and the
  leasing inbox is told. If the database fails after the AppFolio call, leasing
  is emailed directly and it is logged.
- A preview reads real times and never writes. The published site ignores
  listings with TEST in the title, and holds back a listing until its page has
  been read.
- `scheduleTour.closedDates` and `scheduleTour.minimumNoticeHours` are new.
- `pnpm check:browser` now also checks the tour page at phone and desktop width.
- `pnpm book:test-tour` makes one real test booking and cannot run twice.
- The start time is read from `start_at` or `showing.start_at`. Each new property
  needs one owner-approved real test booking before launch to confirm it.

### Pages, fees and running the site

- A launch needs each fee's `source` and `approvedBy` in the content file.
- Every page carries a share image (`seo.shareImage`, else the first gallery or
  floor plan image). The build fails on a page without a site name, share image or
  structured data, or a control whose `aria-label` does not contain its visible text.
- A launch is refused when a page address states a year, price or offer.
- `/…/index.html` now redirects to the page's one address.
- Production servers start with Node directly: `node web/server/index.mjs`, and
  `node --import tsx src/runtime.ts` in `api-server`.
- `SESSION_SECRET`, `VITE_API_URL`, `VITE_GA4_MEASUREMENT_ID` and
  `VITE_UTM_STORAGE_KEY` are no longer required, by the API at startup or by the
  environment manifest.
- Compressed copies of page, script and style files are now made, as the last
  build step. Text, Markdown and XML files are left uncompressed.
- Fixed: the available apartments page scrolled sideways on a phone.
- Fixed: the built site is ignored by Git, so `pnpm release:prepare` ends on a clean
  checkout.
- `pnpm check:browser` also checks sideways scroll, button height, the price
  footnote, the menu and the scroll curtain, each with a failing case.
- A launch is refused when the share image is an SVG. Set `seo.shareImage` to a
  JPEG or PNG where the first gallery or floor plan image is an SVG.
- The build fails on a leftover placeholder or draft class, style or marker.
- With the scroll curtain on, something focused by keyboard in the first section
  comes above the content that slid over it.

### Limits, snapshot and dependencies

- The API takes at most 300 requests a minute from one address, 60 of them for
  single apartments, and refuses bodies over 16 KB. The web server answers one
  visitor at most 30 apartment pages a minute. Set the secret `WEB_SERVER_KEY` to
  the same value on both servers; without it the API counts every apartment page
  visit as one visitor, the web server. The kit has no API proxy, so there
  is no proxy to stream responses through.
- The availability snapshot script works again:
  `pnpm --filter @highland/property-web run fetch:availability-snapshot`, with
  `SITE_URL` set. It writes one at a time and its messages carry no address or list.
- `tsx` 4.23.16 and `esbuild` 0.28 close one low advisory. One high advisory is
  left: `parse5` through `jsdom`, used by build checks and tests, needs a major
  upgrade.

### Not included

- Signed data packages. The kit has none, so there is nothing to guard yet.

## 2.3.2 - 2026-12-23

Problems found by running the kit's own code on a real AppFolio account, read only.

- Every posted apartment now gets its own apply link, photos and tour booking.
  The kit used to find an apartment's public listing by reading "Apt. 101" in
  the address, but most properties write it another way ("- 8J", "1W",
  "Unit H-1", "#03"). Those apartments had only the property's general apply
  link. The listing is now found by the ID that AppFolio gives the apartment.
- An apartment that is posted but not yet on the public listings page gets its
  link once its own page is seen to be live, and loses it when AppFolio says the
  listing is gone.
- A site no longer lists apartments of another property whose name contains its
  own name ("Oak Apts" and "Big Oak Apts"). `appfolio.propertyName` must be the
  whole name.
- A misspelled property name is reported as an error. It used to say that no
  apartments were available.
- When the Unit Directory report is down, the Unit Vacancy report says which
  apartments are posted, and they keep their last good links and photos.
- Apartment names longer than 10 characters work in tour requests and in the
  contact form.
- A rent or size of 0 in AppFolio counts as not filled in, so no page says "$0".
- Listing photos in JPEG and PNG files are no longer left out of the gallery.
- A property in Cook County, Illinois cannot launch without
  `leasing.preFeeScreeningNotice`. The kit showed the notice only when it was on
  and never said that it was missing.
- The AI-readable check also refuses a saved apartment name such as "Unit A-104".

## 2.3.1 - 2026-12-23

- The available apartments, floor plan and fees pages now carry the live
  apartments in the HTML that the server sends. Search engines and AI crawlers
  that do not run JavaScript used to see "Loading live availability..." there.
- Each of these pages shows when the list was last updated, and the response has
  the same `X-Inventory-Updated-At` header as `llms.txt`.
- When the live list cannot be read, the page says so right away and never says
  that nothing is available. The browser keeps trying and shows the list when it
  arrives. The response carries `X-Inventory-Apartments-Omitted: true`.
- These pages are no longer stored by browsers or caches, so a rented apartment
  is gone within seconds of leaving the availability list.
- Fixed the available apartments page, which failed in the browser when AppFolio
  left out an apartment's size. An apartment without a rent now says "Ask us for
  the rent" instead of showing nothing.
- `llms.txt` and the pages now also find the availability API when
  `VITE_API_URL` is only a path, such as `/`.
- The release check refuses workshop test files, with or without their marker,
  and any reviews or testimonials file. The build also checks the project's own
  files for test files, not only the finished site.
- The AI-readable check refuses an apartment number outside the live list, and
  breed or weight limits that are not in the approved pet policy, in every state.
- The live-site check compares the apartments on the page with `llms.txt`.
- `check:no-workshop-fixtures` from 2.3.0 is now part of `check:prepublish`.
- Restored the two generated files that 2.3.0 left out, so the release check and a
  type check pass from a clean checkout again. The property config now pins this
  version; in 2.3.0 it still had to say `kit-v2.2.0`.

## 2.3.0 (2026-12-23)

- **STD-2026-7 (AI-readable files & build-time drift safeguard):** Added reusable single-source `propertyData` bundle generator, build-time regeneration writer, live AppFolio delivery middleware, `check:ai-readable` drift/leak publish gate, and hard-coded fact source lint in `lib/ai-readable/`.
- **STD-2026-8 (Workshop fixture quarantine):** Added four-layer fixture quarantine in `lib/workshop-fixtures/` and `scripts/check-no-workshop-fixtures.mjs` (in-file markers, release payload gate, fail-closed copy gate, and property publish build gate; blocks any reviews/testimonials data file from shipping in the kit).
- **Governance amendment (2026-12-23):** The owner is the sole required reviewer and approver for standards, kit candidates, and kit releases; all automated gates remain mandatory.

## 2.2.0 - 2026-12-22

- Added `/fees`: one confirmed fee schedule feeds the page, the line next to
  every rent, structured data and the AI-readable files. There are no default
  amounts, and a missing charge stops the launch checks.
- Added `/pet-policy`. Illinois sites use the standard Illinois policy with
  their own fees; every other state supplies its own policy.
- Added city and state copy rules chosen by the property's address. The Evanston,
  Illinois rule blocks dog breed restrictions and the Illinois rule blocks breed,
  weight and pet-limit wording that differs from the standard policy.
- Every build now regenerates `llms.txt`, `llms-full.txt`, `AGENTS.md`, a Markdown
  copy of each page, `sitemap.xml` and `robots.txt`. The build fails if one is
  missing, stale, edited by hand or out of step with the content manifest.
- The static server adds live apartments to `llms.txt` and `llms-full.txt` on each
  request and says so when the live list is unavailable. Markdown copies are
  kept out of search results.
- One route table now drives the build, server rendering, sitemap and checks.
- Fixed `llms.txt` and `llms-full.txt`, which contained the characters `\n`
  instead of line breaks.
- Fixed `property-content.schema.json`, which was not valid JSON.
- Fixed the empty amenities page, whose contact link was drawn as an icon.
- Fixed the availability acceptance test and the production smoke test, which
  failed on a clean checkout because they did not set every required variable.
- Fixed the lead form's validation library breaking the site's own security
  policy, which the browser logged on each page with a form.
- The security policy now allows the property API when it runs on another
  origin. Enforcing the policy used to block apartments, tours and leads there.
- The full navigation bar now starts at 1280 pixels wide, to fit the new links.

### Pages and navigation

- "Resident Portal" is the last page link in the nav bar and in the phone menu.
  It works without JavaScript and opens in a new tab. The portal address has no
  default, and a site cannot launch without it.
- Added a residents page, an HTML sitemap page, an optional tour page and an
  optional Google reviews page.
- New sites use one standard set of addresses. The kit's earlier addresses
  redirect in one step and keep the query string.
- A section with no published content no longer has a page or a link.
- Articles can be scheduled or held, and article hubs have an RSS feed.
- Added measured travel times, which need a source and a date.
- Added the standard Highland footer.
- Every site has a browser icon: the file named in `brand.favicon`, or the
  property's initial on its brand color.
- Added Highland's standard privacy policy, terms of use and accessibility
  statement, filled in from the property config. City, county and Illinois
  wording appears only where that law applies. A launch needs the pages marked
  approved.
- Apply goes to the property's application page when no apartment is listed.
- Added confirmed accessibility details for the building and each floor plan.
- Added optional motion and an optional map that loads on request.
- Built pages now start correctly in the browser instead of being drawn again.
  Links open at the top of the page, and Back returns to the same place.
- Added a test-site mode that search engines skip and that cannot launch.

### Availability, tours and forms

- Only apartments posted to the website in AppFolio are advertised.
- When AppFolio cannot be reached, the last list stays up for 2 hours. After
  that the site says that availability is unavailable. It used to show the old
  list with no time limit.
- A damaged AppFolio answer is now an error, not "no apartments".
- The tour unit is looked up by exact name. If two units match, the request goes
  to the leasing inbox.
- The website accepts at most 30 leads and 20 tour bookings a day. Both limits
  can be changed.
- Fixed the lead form, which sent an empty source that the server refused.
- Fixed a name typed into a form that could add an address to an email header.
- Request counters are kept for 180 days, up from 45.
- The availability list is now warmed at startup. The code existed but never ran.

### Tracking

- Tracking contract 1.9: only approved page addresses, click IDs and five
  campaign fields are sent. Google tags load only through the property's own GTM
  container, and only after the privacy wording is approved.
- The daily GTM check now runs, retries a failed download, and separates a
  network failure from missing tracking. It pointed at a file that did not exist.
- The launch check refuses placeholder Google IDs and IDs used by another property.

### Checks and dependencies

- A new property now starts from draft settings. It used to copy the example's
  approvals and IDs.
- `prepublish:online` now works. Six of its nine checks read files that were
  never in the kit. It runs the acceptance check against the live site.
- The daily check of old addresses now runs. It also pointed at a missing file.
- Every build is stamped with `build-id.json`, which the post-publish watcher reads.
- Every built page is checked for visible IDs, dead links, one main heading,
  sister-property keywords and internal wording.
- Added `check:browser`, an optional check in a real browser.
- Updated vite, nodemailer, zod and the packages under them. Two known findings
  remain in development-only tools (parse5 through jsdom, and esbuild).

## 2.0.0 - 2026-08-18

- Withdrew the original publication record after its claimed clean-checkout
  release preparation result could not be reproduced; the historical tag and
  evidence identifiers remain recorded for auditability pending a separately
  tagged replacement.
- Corrected neutrality validation so publication provenance is not treated as
  runnable property content, with a regression test protecting that boundary.
- Cut the first property-neutral, independently runnable production-kit release.
- Added pinned workspace and artifact manifests, config bootstrap, and validation commands.
- Added minimal web and API surfaces backed by validated property configuration.
- Added four empty-but-live content registries and machine-testable baseline guard contracts.
- Retained the extracted integration, SEO, prerender, analytics, and operational machinery for adoption as each property clears its launch gates.
