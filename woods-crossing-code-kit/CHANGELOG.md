# Changelog

## 2.2.0 - unreleased candidate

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
- The full navigation bar now starts at 1024 pixels wide, to fit the new links.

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
