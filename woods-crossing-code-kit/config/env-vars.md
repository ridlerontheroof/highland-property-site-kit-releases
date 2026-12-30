# Environment Variables & Secrets

All variables are read from the process environment. On Replit, secrets
(credentials/keys) live in the Replit Secrets vault; non-secret config lives
as plain environment variables in the artifact's settings.

Every value here maps to a field in `property-config.json` — see the schema
at `.agents/skills/property-site-onboarding/schema/property-config.schema.json`.

## API Server (artifacts/api-server)

| Variable | Secret? | Required | Config field | Description |
|---|---|---|---|---|
| `DATABASE_URL` | ✅ | Yes | `secrets.required` | PostgreSQL connection string for accepted leads and persistent alert throttles. Production refuses to start when it is missing. |
| `APPFOLIO_CLIENT_ID` | ✅ | Yes | `secrets.required` | AppFolio Reports API OAuth client ID |
| `APPFOLIO_CLIENT_SECRET` | ✅ | Yes | `secrets.required` | AppFolio Reports API OAuth client secret |
| `APPFOLIO_DATABASE` | No | **Yes** | `appfolio.database` | AppFolio database name (subdomain prefix, e.g. `propertymanagement`). Visible in your AppFolio portal URL. **No default — missing throws on startup.** |
| `PROPERTY_TIMEZONE` | No | **Yes** | `nap.timezone` | IANA timezone for slot times and date formatting, e.g. `America/Denver`. Falls back to `America/Chicago` if unset — always set explicitly to avoid booking-time errors. |
| `APPFOLIO_PROPERTY_NAME` | No | **Yes** | `appfolio.propertyName` | The whole property name exactly as AppFolio writes it, e.g. `Example Property`. Part of a name does not match |
| `APPFOLIO_LEAD_SOURCE_DEFAULT` | No | **Yes** | `appfolio.leadSourceDefault` | Default AppFolio lead-source label, e.g. `Website (ExampleProperty)` |
| `SITE_URL` | No | **Yes** | `identity.canonicalOrigin` | Canonical www production URL, e.g. `https://www.example-property.invalid`. Used by apex check, IndexNow, SEO digest, snapshot fetcher, and post-publish watcher. |
| `ALLOWED_ORIGIN` | No | **Yes** | `identity.canonicalOrigin` | Web app's production HTTPS origin for CORS (same as SITE_URL unless API is on a separate subdomain) |
| `PROPERTY_NAME` | No | **Yes** | `property.name` | Full marketing name shown in email from-name, e.g. `Example Property Apartments` |
| `INDEXNOW_KEY` | No | **Yes** | *(deployment)* | Key string from indexnow.org; must also be hosted at `<SITE_URL>/<key>.txt` |
| `GMAIL_APP_PASSWORD` | ✅ | Yes | `secrets.required` | 16-char Gmail app password for SMTP sending |
| `GMAIL_SMTP_USER` | No | **Yes** | `email.senderAddress` | Sending Gmail account address — **no fallback, must be set** |
| `LEASING_INBOX_EMAIL` | No | Yes | `email.leasingInbox` | Leasing team's notification inbox |
| `SEED_ALERT_EMAIL` | No | Yes | `email.alertInbox` | Operational alerts recipient (can redeploy) |
| `GSC_SITE_URL` | No | No | *(derived)* | Override for the Search Console property string (default: derived as `sc-domain:<apex>` from SITE_URL) |
| `SESSION_SECRET` | ✅ | No | `secrets.required` | Express session secret |
| `WEB_SERVER_KEY` | ✅ | No | *(deployment)* | Same value on the web and API servers, 32 characters or more, so apartment page visits are limited per visitor |
| `VITE_API_URL` | No | No | *(deployment)* | Origin of this API, the same value as in the web artifact |
| `VITE_GA4_MEASUREMENT_ID` | No | No | `analytics.ga4MeasurementId` | GA4 Measurement ID that the tracking check expects |
| `VITE_UTM_STORAGE_KEY` | No | No | `analytics.utmStorageKey` | No longer used since 2.5.0. Remove it from a site that still has it |
| `VITE_GTM_CONTAINER_ID` | No | No | `analytics.gtmContainerId` | GTM container that the tracking check expects. Default: the property config |
| `NODE_ENV` | No | Yes (prod) | — | Set to `production` in deployed environment |
| `LOG_LEVEL` | No | No | — | Pino log level (default: `info`) |
| `PORT` | No | Yes (Replit) | — | Server port (Replit injects this automatically) |
| `CONFIRMATION_EMAIL_PER_RECIPIENT_DAILY_MAX` | No | No | — | Max confirmations per email per day (default: 3) |
| `CONFIRMATION_EMAIL_GLOBAL_DAILY_MAX` | No | No | — | Max total confirmations per day (default: 300) |
| `PUBLIC_PROSPECT_DAILY_MAX` | No | No | — | Most leads and new tour contacts accepted from the website per UTC day (default: 30). Later requests get a 429 and are told to call. |
| `PUBLIC_BOOKING_DAILY_MAX` | No | No | — | Most tour bookings accepted from the website per UTC day (default: 20) |
| `RENTER_BOOKING_DAILY_MAX` | No | No | — | Most tour booking attempts for one email address per UTC day (default: 3) |
| `MAIL_STANDIN_SMTP` | No | No | — | Preview and test runs only: `127.0.0.1:<port>` of a mail catcher. Other addresses are ignored. |
| `APPFOLIO_STANDIN` | No | No | — | Preview and test runs only: `http://127.0.0.1:<port>` of a pretend AppFolio. Other addresses are ignored. |
| `KIT_TEST_RUN` | No | No | — | Set to `1` by the kit's own test scripts, so they are never treated as the live site |
| `TOUR_CLOSED_DATES`, `TOUR_MINIMUM_NOTICE_HOURS` | No | No | `scheduleTour.closedDates`, `scheduleTour.minimumNoticeHours` | Days with no tours, and how far ahead a tour must be booked |
| `TOUR_UNIT_NAMES` | No | No | `appfolio.tourUnitName` | Name of the hidden AppFolio unit used for general tours. Default: the property config, then `Tour` or `General Tour` |
| `GENERAL_TOUR_CONFIRMATION_EMAIL` | No | No | — | Set to `1` to send the site's own email for a general tour. Leave it off when AppFolio sends one. |
| `GOOGLE_MAPS_BROWSER_KEY` | No | With reviews | — | Browser key for the Google reviews page. Limit it to this website's address and to the Maps JavaScript API and Places UI Kit. Without it the page shows links to Google. |
| `WEB_ARTIFACT_SLUG` | No | No | — | Folder name of the web artifact, for the rented-unit check, which only runs on a site with its own page for each apartment (default: `property-web`) |
| `APPLY_LINK_CHECK_DISABLED`, `GA4_DATA_CHECK_DISABLED`, `GTM_CHECK_DISABLED`, `REDIRECT_CHECK_DISABLED`, `RENTED_CHECK_DISABLED`, `SEO_DIGEST_DISABLED` | No | No | — | Set one to `1` to turn that daily check off |
| `CSP_ENFORCE` | No | No | — | Set to `1` to enforce CSP (vs report-only). Start report-only, enforce after `check:csp` passes. |

## Web Artifact (artifacts/your-web-artifact)

| Variable | Secret? | Required | Config field | Description |
|---|---|---|---|---|
| `VITE_API_URL` | No | No | — | API server origin for browser fetches, e.g. `https://api.example-property.invalid/api` |
| `VITE_UTM_STORAGE_KEY` | No | No | `analytics.utmStorageKey` | No longer used since 2.5.0: every site stores the visit under the same two names. Remove it from a site that still has it |
| `VITE_GTM_CONTAINER_ID` | No | **Yes** | `analytics.gtmContainerId` | The property's own GTM container, e.g. `GTM-XXXXXXX`. Must match the property config. GTM is the only way the site loads Google tags. |
| `VITE_GA4_MEASUREMENT_ID` | No | No | `analytics.ga4MeasurementId` | The property's own GA4 Measurement ID, e.g. `G-XXXXXXXXXX`. Must match the property config. |
| `VITE_SIGHTMAP_ID` | No | No | — | Engrain SightMap property ID (if using) |
| `PORT` | No | Yes | — | Web server port (Replit injects this automatically) |

## Build

| Variable | Required | Description |
|---|---|---|
| `PROPERTY_CONFIG_PATH` | **Yes** | Path to the property config. Also required by the API in production. |
| `CONTENT_PHASE` | No | `build` allows a draft with missing facts. Any other value applies the launch rules. |
| `PREVIEW_AS_OF` | No | A date, for a test site only (`siteMode: "preview"`). Shows articles scheduled up to that date. |
| `DEV_API_ORIGIN` | No | API origin for the development server (default: `http://127.0.0.1:3001`) |

## Scripts (web/scripts/)

| Variable | Required | Config field | Description |
|---|---|---|---|
| `SITE_URL` | **Yes** | `identity.canonicalOrigin` | Canonical www origin — used by fetch-availability-snapshot and watch-postpublish |
| `SNAPSHOT_URL` | No | — | Override availability endpoint (default: `SITE_URL + /api/availability`) |
| `OG_LOGO_FILENAME` | No | `brand.logoAssets` | White wordmark SVG filename in `public/images/` (default: `property-logo-white.svg`) |
| `UNIT_MAP_XLSX` | **Yes** | — | Path to your unit-map spreadsheet (or pass as first CLI arg) |

## Setup checklist

> The API refuses to start in production when a variable marked Required=Yes is
> missing. `pnpm validate:config <config> --phase golive` checks the reviewed
> environment manifest, which must list every required variable.

1. Provision PostgreSQL and link its `DATABASE_URL` secret. The API creates any missing table from `packages/db/migrations/` when it starts
2. Create `APPFOLIO_CLIENT_ID` + `APPFOLIO_CLIENT_SECRET` in AppFolio Admin → Integrations
3. Create a dedicated Gmail account for the property, enable 2FA, generate app password
4. Add all Replit Secrets in the api-server artifact's Secrets panel
5. Set `SITE_URL`, `PROPERTY_NAME`, `APPFOLIO_PROPERTY_NAME`, `APPFOLIO_LEAD_SOURCE_DEFAULT`, `APPFOLIO_DATABASE` as plain env vars on the API server
6. Set `PROPERTY_TIMEZONE` to the property's IANA timezone string (e.g. `America/Denver`)
7. Set `ALLOWED_ORIGIN` to match the web artifact's deployed domain (usually same as `SITE_URL`)
8. Set `GMAIL_SMTP_USER`, `LEASING_INBOX_EMAIL`, and `SEED_ALERT_EMAIL`
9. Generate an IndexNow key, host `<key>.txt`, set `INDEXNOW_KEY`
10. Set the secret `WEB_SERVER_KEY` to the same random value of 32 characters or more on both the web and
    API servers. Without it the API counts all apartment page visits as one visitor.
    Then set `VITE_GTM_CONTAINER_ID` in both artifacts. `VITE_API_URL` and `VITE_GA4_MEASUREMENT_ID` are optional; the build takes the measurement ID from the property config.
11. Fill in `web/server/csp-property.mjs` (run `check:csp` → paste the listed hashes)
12. Test with `NODE_ENV=development` first (CSP is report-only). Preview and test runs never send email,
    alerts or AppFolio writes; to see the mail, point `MAIL_STANDIN_SMTP` at a mail catcher on this computer
13. Set `NODE_ENV=production` and `CSP_ENFORCE=1` once `check:csp` passes cleanly
14. Record each fee's `source` and `approvedBy` in the content file.
15. Before launch, make one owner-approved real test booking (`pnpm book:test-tour`). It confirms that the
    property's AppFolio returns the booked start time in `start_at` or `showing.start_at`, as property time
    (`YYYY/MM/DD HH:mm`) or as ISO time with an offset
16. Run `pnpm audit`. Fix what a minor or patch update fixes, and record what is left before publishing.
    Known on 2026-12-25: `parse5` through `jsdom` (high), fixed only by a major upgrade; it reads the
    site's own built pages during checks, never a visitor's input.
17. For online booking, read (do not change) the property's **Showing Settings** in AppFolio. If
    "Automatically cancel showings 1 hour before the scheduled time if the prospect has not confirmed via
    text" is on, the tour form and the booked screen must tell renters to reply to the text. The owner
    approves the wording for each site. The kit has no setting for this wording yet.
