# Package Scripts

The commands a property uses are already in the kit's root `package.json`. Run
them from the kit root with `PROPERTY_CONFIG_PATH` set.

| Command | What it does |
|---|---|
| `pnpm build` | Builds the site and the API. Stops on a missing, stale or unsafe page or file. |
| `pnpm check:prepublish` | Every offline check. It must pass before each publish. |
| `pnpm check:browser` | Opens the build in Chromium: every page starts without errors, the nav bar stays on one line, the phone menu works, Back returns to the same place, the tour page works at phone and desktop width, and no page scrolls sideways or has a button over 72 px on a phone. Needs Playwright. |
| `pnpm --filter @highland/property-web run fetch:availability-snapshot` | Saves the published list of apartments for the API to start from. Needs `SITE_URL`. A saved list older than 4 hours is not used. |
| `pnpm prepublish:online` | The acceptance check on the live site, plus the bot trap, the availability list and the build stamp. Needs `SITE_URL`, and `API_SERVER_URL` when the API has its own address. |

## Files to adapt, not run

These older files show how a site with its own page modules did the job. They
read files that this kit does not have, such as `src/data/seo.ts` and
`src/data/floorPlanPages.ts`, so they stop when run here. The kit's own build
already does the work of the first group.

- `web/scripts/prerender.mjs`, `web/scripts/stamp-og-cards.mjs`,
  `web/scripts/generate-unit-rewrites.mjs`
- `web/scripts/generate-og-cards.mjs`, `web/scripts/generate-unit-map.mjs`
- `web/scripts/check-web-env-docs.mjs`
- `guards/check-floor-plan-pages.mjs`, `guards/check-knowledge-pages.mjs`,
  `guards/check-rented-noindex.mjs`, `guards/check-hydrated-seo.mjs`,
  `guards/check-schema-validator.mjs`, `guards/check-a11y.mjs`
