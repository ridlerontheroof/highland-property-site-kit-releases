# Highland Property Site Kit

The original **kit-v2.0.0** publication record is withdrawn. Do not move that
tag. Its auditable replacement is **kit-v2.0.0-r1**, which may be published only
from the clean candidate and evidence identified in `release.json`.

The kit is a property-neutral production starter for a
property website and API. A generated project owns its property configuration,
content, assets, environment settings, and launch decisions; it never floats on
the kit's main branch.

## Start a new property in Replit

The factory repository includes `property-site-replit-starter/`, a code-free custom-template
launcher pinned to this release's exact tag and implementation digest. On first run it requests the
Claude-generated website ZIP and offering memorandum, then hands control to the
`property-site-onboarding` skill for inventory and gated onboarding. The launcher is not an
alternative kit source and carries no property facts, credentials, or pre-linked Account Secrets.

Future upgrades must use a property-specific copy of the skill's
`templates/PROPERTY_UPGRADE_PLAN.md`; never change a generated site's pin automatically.

## Run from a clean checkout

```sh
corepack pnpm install
pnpm validate
pnpm typecheck
pnpm --filter @highland/property-api start
pnpm --filter @highland/property-web dev
```

Run those two commands in separate terminals. Development web requests under
`/api` are proxied to `DEV_API_ORIGIN` (default `http://127.0.0.1:3001`).
IndexNow is disabled when `INDEXNOW_KEY` is absent outside production; production
startup still fails closed until the property's approved key is configured.
Production uses `VITE_API_URL` when the API is on another origin, or relative
requests only when an explicit platform reverse proxy provides `/api`. This kit's
production static server does not proxy `/api`, so separate-artifact deployments
must set `VITE_API_URL`. `pnpm smoke` starts both
processes on isolated ports and verifies the web root, proxied health/config/
content endpoints, and the retained lead route's bot-guard response.
`pnpm smoke:production` builds with an isolated API origin, starts the real
production static server and API, verifies the origin in the built bundle,
asserts static `/api` returns 404 rather than SPA HTML, and probes API endpoints.

## Database and outbound mail

`DATABASE_URL` is a required property secret for prelaunch. The API creates any
missing table from `packages/db/migrations/` when it starts. The runtime uses a real `pg` pool through Drizzle;
an accepted non-bot lead fails explicitly with a 500 if the database is absent
or unavailable. `pnpm test:accepted-lead` uses a pg-compatible in-memory pool to
exercise the real route, persisted row, and asynchronous notification routing.

SMTP uses the dedicated `GMAIL_SMTP_USER` / `GMAIL_APP_PASSWORD`, with
`LEASING_INBOX_EMAIL` and `SEED_ALERT_EMAIL` as approved destinations. Every
watchdog sender builds and sends a MIME message through the common transport.
`pnpm test:alerts` injects a non-network transport and verifies representative
redirect, GTM, rented-unit, showing, bot, and SEO alert recipient/subject pairs.

## Selected-property content and web build

Each property config links `contentManifestPath`. Bootstrap creates a DRAFT,
empty `content-manifest.json`; it is suitable for intake/build validation but
cannot pass prelaunch. Operators must replace it with sourced content, record
provenance and reuse rights, populate home, gallery, floor plans and supported
content systems, then obtain APPROVED review metadata. Placeholder and
unsupported claims are rejected.

`PROPERTY_CONFIG_PATH=/absolute/path/property-config.json pnpm build` generates
the selected-property module, injects selected NAP/brand/analytics/content,
builds client and SSR bundles, prerenders every static and article route, and
writes the 404, robots, sitemap, LLM files, and legacy redirect map. Generated
selected-property files are intentionally excluded from the immutable factory
digest. `check:acceptance` starts the shipped static server and behaviorally
checks the selected route, metadata, structured-data, asset, redirect,
analytics, floor-plan, article, and contact contracts.
Acceptance also starts the real production API runtime with a temporary,
strictly normalized availability fixture and proves `/api/availability`
returns the exact payload consumed by the web contract. The fixture path is
fail-closed and available only when both `KIT_ACCEPTANCE_MODE=1` and
`AVAILABILITY_FIXTURE_PATH` are explicitly set; it bypasses AppFolio, caches,
alerts, IndexNow, and every other live side effect and is never a runtime
fallback.

The API serves `/api/healthz`, `/api/config/public`, and the four content
registries under `/api/content/:system`. These registries are loaded from the
same selected `contentManifestPath` used by web generation; production rejects
missing, mismatched, DRAFT, unreviewed, or rights-unconfirmed content and never
falls back to the generic kit registry. The web surface reads only the public
configuration endpoint. Production API startup requires
`PROPERTY_CONFIG_PATH`; local startup uses the explicitly fictional example
configuration.

For kit-v2 production, G5 is an exact reviewed roster rather than a loose list
derived from `secrets.required`: nine `api-server` rows and four `web` rows
must have their prescribed artifact, production environment, classification,
approval metadata, and terminal state. Account-secret links additionally
require an exact account secret name and verified scope. Production startup
also rejects missing runtime values for this roster.

## Fees, pets and city or state rules

`fees` and `pets` in the content manifest hold the charges that the owner has
confirmed. Both are `null` in the bootstrap draft and must be complete before
prelaunch. The kit has no default amount: enter `0`, or text such as "Not
offered", for a charge the property does not make. `requiredWithRent` adds a
monthly charge to the line shown next to every rent. The fields are described in
`config/property-content.schema.json`; `config/release-content-manifest.json` is
a complete fictional example.

A missing required fee blocks launch. Only Joe Ridler can authorize a bypass.
Add one record for that fee to `fees.bypasses`, with his exact words:

```json
{ "fee": "admin-fee", "property": "<property slug>", "reason": "...", "approvedBy": "Joe Ridler",
  "approvedOn": "YYYY-MM-DD", "words": "...", "expiresOn": "YYYY-MM-DD" }
```

There is no general switch and no environment setting. The site then says the fee
is being confirmed and states no amount. After `expiresOn` the build fails again.

Illinois sites use the standard Illinois pet policy, so leave `pets.policy` out.
Every other state must supply `pets.policy`. The rules in `lib/jurisdiction` are
chosen from `nap.locality` and `nap.region` and scan every built page and file.

## Tracking contract

The kit follows version 1.9 of the agency's tracking contract. One Google Tag Manager container loads every tag.
The site only pushes events to `dataLayer`: `page_view`, `generate_lead`, `outbound_click`, `phone_click` and
`form_error`. No name, address, phone number or message is ever part of an event.

- **Visit source.** Kept in `sessionStorage` as `attr_visit_source`, with the campaign tags in
  `attr_utm_params`, the same names on every site. The first source of a visit wins. It is added to links that
  leave the site and to every lead, whatever the visitor's privacy setting. The names of an earlier kit are read
  once if the config still has `analytics.utmStorageKey`; a new site leaves that setting out.
- **Lead source in the page.** Apply, tour and listing links hold the property's own source in the HTML, so a
  visitor without JavaScript is still counted. The build fails if one does not.
- **Both spellings of the address** (with and without `www`) must point at this app. The server sends the other
  one to the main address with its whole query. A registrar's domain forwarding drops the ad click ID, so never
  use it. `check:acceptance` with `SITE_URL` checks this on the live site.
- **Build tag.** Every page has `<meta name="build" content="<commit> <date>">`. The build stops if the project
  is not a Git repository with at least one commit.
- `pnpm check:browser` walks through the contract in a real browser against stand-ins for Google.

Tell the agency about these points before a site goes live:

1. Events are sent only on the property's main address and only when `analytics.privacyWordingApproved` is true.
2. `page_location` keeps the approved page path, the ad click IDs and the five `utm_` tags, and drops the rest.
   An apartment is reported as `/<apartments page>/apartment`, without its number.
3. The resident portal link has no `source`.
4. Google's country domains (such as `google.ca`) are not in the content security policy.
5. `floor_plan` and `floor_plan_preference`, both optional in the contract, are not sent.

The agency checks the events in Google Tag Manager's preview before it turns off Google's automatic collection.
Do not publish two sites on the same afternoon.

## Settings that turn pages and features on

| Setting | Default | Effect |
|---|---|---|
| `leasing.residentPortalUrl` | none | Required to launch. Adds "Resident Portal" as the last page link in the nav bar and phone menu, the residents page and the footer link. |
| `leasing.applyUrl` | none | Where Apply goes when no apartment is listed. Without it, Apply opens the waitlist form. |
| `leasing.preFeeScreeningNotice` | off | The screening notice shown before every apply link. A property in Cook County, Illinois cannot launch without it. |
| `routing.urlSet` | `standard` | Page addresses. `legacy` keeps the addresses of a site built on an earlier kit. |
| `scheduleTour.enabled` | off | The tour page. It books a listed apartment in AppFolio, or the hidden tour unit named by `appfolio.tourUnitName`, and otherwise emails the leasing inbox. |
| `reviews.enabled` | off | The Google reviews page. Needs the property's `placeId` and `mapsCid`, and a recorded Google rating of 4.0 or higher in `ratingAtOnboarding` (with `ratingCheckedOn`). Below 4.0, or without a rating, the site has no reviews page or link, and the build says why. The site does not read the rating itself: check it every quarter, when the build reminds you, and publish again if it changed. |
| `maps.enabled` | off | A Google map on the page. It loads with the page, so Google receives a request from every visitor to it. |
| `motion.*` | off | `curtain`, `magneticCta`, `menuFromButton`, `skeletons`, `buttonProgress`. All stay still for visitors who ask for less motion. |
| `siteMode` | `live` | `preview` builds a test site that search engines skip and that can never launch. |
| `analytics.idRegistryPath` | none | A private list of Google IDs in use. The launch check refuses an ID that belongs to another property. |

A section with no published content has no page, no link and no sitemap entry.
Articles accept `publishOn` and `hold`. Travel times need a source and a date.
`facts.accessibleFeatures` and a floor plan's `accessibilityNote` add confirmed
accessibility details.

## Prices, mail and tour booking

- Starting prices come from the live list. To show prices before the first
  listing, add `interimPrices` to the content file:
  `{ "checkedOn": "YYYY-MM-DD", "expiresOn": "YYYY-MM-DD", "plans": { "<floor plan id>": 1500 } }`.
- Apartments are read from AppFolio when someone visits, never on a timer. When AppFolio cannot be read, the
  last good list (kept in the database, so it survives a restart) is shown for up to 4 hours.
- When over half of the apartments, and at least five, are gone at once, the earlier list stays until a second
  read says the same. The 4-hour limit still counts from the last list that was accepted.
- Any other change shows at once. The redirect from a rented apartment's page and the message to search engines
  wait for a second read that says the same.
- No rent goes into titles, descriptions, social previews or structured data, because search engines and chats
  keep showing it after it changes. The build fails if one does. Questions that quote a rent stay on the page and
  out of the structured data. The home page shows no live rent and no count.
- The tour page offers 14 days of times. Lessons behind these rules: `standards/LESSONS.md`.
- A launch needs a share image that is not an SVG: set `seo.shareImage`.
- Email, alerts and AppFolio writes happen only on the published site. After
  publishing, `/api/healthz` should answer `"mail": "live"` and
  `"leadDelivery": { "status": "ok" }`.
- `scheduleTour.closedDates` and `scheduleTour.minimumNoticeHours` limit tour times.
- The owner makes the one real test booking from the property project:
  `pnpm book:test-tour -- --unit <name>` lists open times. Add
  `--time "YYYY/MM/DD HH:mm" --email <address> --phone <number> --confirm` to book.
  It books once; cancel the appointment in AppFolio afterwards.
- **Each new property needs one owner-approved real test booking before launch.**
  The site reads AppFolio's start time from `start_at` or `showing.start_at`, as
  property time or ISO time with an offset, and shows "being checked" when it
  does not match. Only a real booking confirms that the property's AppFolio
  answers this way.
- Before launching online booking, check AppFolio's Showing Settings (setup
  checklist step 17 in `config/env-vars.md`).

## Yearly checks and photo reviews

- Every fee and policy has the date it was last checked. `fees.confirmedOn` covers the whole schedule. A fee item
  or `fees.insurance` can have its own `checkedOn`. The pet policy uses `pets.policyCheckedOn`, and the legal
  pages use `legal.checkedOn` or else `legal.effectiveDate`.
- 30 days before a year has passed, the build shows a reminder and the site emails `SEED_ALERT_EMAIL` once. It
  emails once more when the check is overdue. It is only a reminder and never stops a build or a launch. The
  email goes out on the first visit of the day, and only from a published site with a database.
- Each gallery photo can record who looked for faces and license plates:
  `"facesAndPlates": { "reviewedBy": "...", "reviewedOn": "YYYY-MM-DD", "result": "clear" }` (or `"blurred"`).
  When every photo has one, set `photoReviewRequired` to `true`. A photo without a review then stops a launch.

## Check what the server sees of a visitor

Limits per visitor and the move between the two spellings of the address trust what the hosting proxy reports.
Check it once after the first publish on a new setup, from any computer with the site's `WEB_SERVER_KEY`:

```sh
WEB_SERVER_KEY=... pnpm check:proxy https://www.example.com
```

It fails if the server sees the proxy's address, believes an address the visitor made up, or sees another name
than the visitor used. It prints what the server saw of your own computer. The site stores nothing and answers
only with the key. Note the result, then delete the output.

## Legal pages

The kit supplies Highland's standard privacy policy, terms of use and
accessibility statement, filled in from the property config. Both name Highland
Real Estate Partners LLC as owner and manager. Sentences about maps, reviews,
web fonts, Google Ads, Microsoft Clarity and Ahrefs appear only when
`maps`, `reviews` or `legal.features` turn them on, so set these to match what
the site really uses. Evanston and Illinois wording appears only there.

The launch check fails until `legal.status` is `approved`,
`legal.confirmationsResolved` is `true`, and `analytics.privacyWordingApproved`
is `true`. `legal.countyName` and `legal.effectiveDate` are also required.

## AI-readable and crawler files

`pnpm build` writes `llms.txt`, `llms-full.txt`, `AGENTS.md`, a Markdown copy of
each page, `sitemap.xml` and `robots.txt` from the selected content and the built
pages. Never edit or check in these files. To change them, change the content
manifest and build again. The build then runs `check:city-rules` and
`check:ai-readable`, so a site with stale files cannot be published. Facts
typed into a page component fail the same check.

The static server reads live apartments from `VITE_API_URL` for each request to
`llms.txt` and `llms-full.txt`. If that fails, the file says the list is
unavailable and the response carries `X-Inventory-Apartments-Omitted: true`.

The same server draws the available apartments, floor plan and fees pages with
the live list for each visit, so they work without JavaScript. It reads one list
at a time and keeps it for 10 seconds. It needs the server bundle in
`web/dist/server` and the installed packages, and it does not start without them.
`pnpm test:live-pages-runtime` checks these pages with a list, an empty list and
no answer.

## Create and validate property configuration

```sh
pnpm bootstrap:config ./property-config.json
pnpm validate:config ./property-config.json
PROPERTY_CONFIG_PATH=./property-config.json pnpm --filter @highland/property-api start
```

Configuration contains public property facts and **environment-variable names
only**, never secret values. The checked-in schema is
`config/property-config.schema.json`. Keep `kitVersion` pinned until an operator
reviews and applies a documented upgrade.

## Empty-but-live content systems

`content/content-systems.json` wires four registries from day one:

- FAQs
- Knowledge center
- Blog
- Neighborhood guides

Empty arrays are valid. This makes routing and validation testable without
inventing property claims. Add entries only after fact and editorial review.

## Validation and release contract

- `pnpm validate:config` checks version pinning, required sections, identifiers,
  origins, attribution format, and secret-name discipline.
- `pnpm validate:guards` checks all four content registries and the machine-readable
  baseline in `standards/baseline-guards.json`.
- `pnpm validate:neutral` checks runnable and property-bearing release surfaces
  for source-property literals. Publication provenance in `release.json` is
  intentionally outside that boundary and is covered by
  `pnpm test:neutrality-boundary`.
- `pnpm validate` runs all three focused checks.
- `PROPERTY_CONFIG_PATH=/absolute/path/property-config.json pnpm check:prepublish`
  validates the exact property candidate at prelaunch/G5 before all offline
  release guards. The path is mandatory; the fictional fixture is never an
  implicit property-release fallback.
- `pnpm check:kit-release` is the separate pristine-kit self-test using the
  fictional terminal fixture and is what `release:prepare` runs.
- `pnpm prepublish:online` requires `SITE_URL` and runs every live adapter.
- `pnpm check:postpublish` remains separately executable for watcher evidence.

`release.json` and `CHANGELOG.md` identify the semantic release. Publication
records may legitimately name the source repository; they are provenance, not
property defaults or runnable content. The retained
AppFolio, lead/tour, SEO/prerender, analytics, CSP, IndexNow, image, and
post-publish modules are included in source validation; the full retained API
source is typechecked and its routes are mounted by the runtime. External calls
remain gated by property configuration and credentials.

## Release-owner process

The implementation digest hashes sorted relative paths and raw bytes from the
candidate tree while excluding `release.json`, vendor/build output, Git
metadata, and generated property onboarding output. This removes digest
circularity without letting a newly bootstrapped property config invalidate the
pinned kit: calculate and record the digest,
then create one candidate commit containing both implementation and metadata.
From that clean candidate commit,
the release owner runs `pnpm release:prepare`; it runs the full prepublish and
build gates, verifies the digest, and confirms the exact candidate `HEAD`, but
deliberately does **not** mutate Git. Only after it passes does the release owner
run the exact `git tag -a … HEAD` command printed by `release:prepare` in the kit
repository and publish that tag,
then record the commit/tag with verification evidence. If a published record is
later contradicted by reproduction, retain it as withdrawn and publish a new
annotated replacement tag only after a fresh candidate passes; never move or
silently overwrite the old tag. This workspace task never creates a release tag.