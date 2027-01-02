# Provenance

The tags `kit-v2.0.0-r1` and `kit-v2.0.1` publish an already released kit tree without changing any byte, and
their values below come from the Git objects of the source repository where each release was made. From
`kit-v2.2.0` on, releases are made in this repository.

## kit-v2.0.0-r1

| Item | Value |
|---|---|
| Source tag object | `c9c3a8ded77e93f01ce8c68aa747ea2b9c998bd2` |
| Source peeled commit | `7706c203a0e5365f0d85373e135e27119ced6730` |
| Source tag date | 2026-08-31T21:07:48Z |
| Kit tree hash (`woods-crossing-code-kit/`) | `8e4764d9d9b74a976de648e16e2b1591664198c3` |
| Implementation digest | `27624aee0b6a824b54650c49f0009c984f7e1631213a493eca50c4491e0ed458` (166 release files) |

The `woods-crossing-code-kit/` directory at this tag has the same Git tree hash as the source release, so every
file is byte-identical to it.

Wording in this release's metadata: `release.json` records `tag` `kit-v2.0.0` with publication status
`withdrawn`, and names `kit-v2.0.0-r1` as the replacement with status "pending". `kit-v2.0.0` was withdrawn and
`kit-v2.0.0-r1` is that replacement; the metadata was not edited after release. Its publication record names
the private repository the release was made from.

## kit-v2.0.1

| Item | Value |
|---|---|
| Source tag object | `4d8801ad5647a1ff80fb4ac68a08fc655a53cc64` |
| Source peeled commit | `51e37de78683793c1e8b15fd9c020d6b61252f20` |
| Source tag date | 2026-09-01T19:48:26Z |
| Kit tree hash (`woods-crossing-code-kit/`) | `6fc7db21cb2642b35027a84a3cac8cc57560b265` |
| Implementation digest | `92594acf9bdff4e1f73c4dabecd7ad425406ea9a29295640306e6a06cfedaecc` (168 release files) |

The `woods-crossing-code-kit/` directory at this tag has the same Git tree hash as the source release, so every
file is byte-identical to it.

Included standards file: `.agents/skills/property-site-onboarding/standards/changes/STD-2026-2.json` (blob
`7dcc7bfc3277c62c80b63686e98739c12fdce0fe`, identical to the source release's copy), at the same relative path
as in the source. It is included because this release's `release.json` points to it
(`standardsCompatibility.changeManifest`). No other file outside the kit directory is referenced.

Wording in this release's metadata: `release.json` still says `"released": null` and publication status
`candidate`, and the standards file says `"releaseDigest": "PENDING UNTIL RELEASE"`, although the release was
tagged on 2026-09-01. The files were not edited after release.

## Known content

The comments of one guard file (`woods-crossing-code-kit/guards/check-gtm-tracking.mjs`) name analytics
identifiers of the property the kit was first built for. No code reads them. They are kept because these trees
are published byte-identical, and a later release removes them.

## kit-v2.2.0

| Item | Value |
|---|---|
| Tag object | `ebe1949664ce282189c543841be7a35ce832eb11` |
| Peeled commit | `6225352a9b5e8133f044314e8e01bcdef580f28f` |
| Kit tree hash (`woods-crossing-code-kit/`) | `421072e7c69a3d6ba130d0205148665d868cb8ec` |
| Implementation digest | `03aac573133dfc2083b3df2211398442052e4ed4f07271cb52a8ba8b9e8a8c96` (254 release files) |

Built on `kit-v2.0.1`. Version 2.1.0 is skipped because an unpublished candidate used that number.
`pnpm release:prepare` passed from a clean checkout of the peeled commit on 2026-12-22.

Wording in this release's metadata: `release.json` records publication status `candidate` and no release date,
because it was written before the tag was made. This entry is the publication record.

Reviews: when this tag was made, no security and privacy review and no independent outside review of its
standards changes was on record, although the process rules then required both. Neither review has taken place
since. On 2026-12-23 the owner decided that the owner's own review and approval is enough for current and future
kit candidates and releases. The records of STD-2026-7 and STD-2026-8 are in
`.agents/skills/property-site-onboarding/standards/changes/`.

## kit-v2.3.0

| Item | Value |
|---|---|
| Tag object | `3bc7139ed93927316f3542ee960e3db15c43c706` |
| Peeled commit | `7e7d2f6e1f048085751cfa9c309b1a514f18daba` |
| Kit tree hash (`woods-crossing-code-kit/`) | `5fd2b1556a1ccd982a1568191407d01654300fd7` |
| Implementation digest | `8e28559ae1953d40aa69503b236c35f84ff072c1483a5fd6a6493fd9d82be80f` (258 release files) |
| Owner approval | Approved by the owner on 2026-12-23 |

Built on `kit-v2.2.0`. Adds `STD-2026-8` (four-layer Workshop fixture quarantine and `check:no-workshop-fixtures` publish build gate), releases `STD-2026-4`, `STD-2026-5`, `STD-2026-6`, `STD-2026-7`, and `STD-2026-8`, and records the 2026-12-23 single-owner governance amendment. Full `pnpm check:kit-release` passed on 2026-12-23.

Known problems, found from a clean checkout of the tag on 2026-12-23. A project should start from `kit-v2.3.1` instead.

- `pnpm check:kit-release`, `pnpm release:prepare` and a type check before the first build fail, because
  `web/src/data/generated.ts` and `web/src/data/selected-property.json` are missing from the tag. `pnpm build` works.
- The property config must still say `kit-v2.2.0`. The config check refuses `kit-v2.3.0`.
- `check:no-workshop-fixtures` exists but is not part of `check:prepublish`, and it finds unmarked test files only
  with a list that is not in the kit.
- The release notes list STD-2026-7 as new. The AI-readable code is the same as in `kit-v2.2.0`.

## kit-v2.3.1

| Item | Value |
|---|---|
| Tag object | `ba008061f247818fe8d283b8c585fd6ca5d4e866` |
| Peeled commit | `276e92a8f598f2da5be223946f4fe0e56f5b82ae` |
| Kit tree hash (`woods-crossing-code-kit/`) | `d951b5640a1b3fd348644d5142563b11ceb86c67` |
| Implementation digest | `70cf1f0614cd6924eae33765915262548440a8c8cc1e4c88949fbe4d53a3c37b` (266 release files) |
| Owner approval | Approved by the owner on 2026-12-23 |

Built on `kit-v2.3.0`. Version 2.2.1 is skipped: that candidate became this release after 2.3.0 was published.
`pnpm release:prepare` passed from a clean checkout of the peeled commit on 2026-12-23.

Known problem, found on 2026-12-23 by running the kit's code on a real AppFolio account, read only. Most
apartments get only the property's general apply link, and no photos or tour booking of their own, unless their
address in AppFolio is written with "Apt." and a number. A project should start from `kit-v2.3.2` instead.

## kit-v2.3.2

| Item | Value |
|---|---|
| Tag object | `4361bcf3a11f0eb6f1efab72c9b1fd81c1ef02ce` |
| Peeled commit | `48babc689f2ef7f4fbc466768eab470ab2df649d` |
| Kit tree hash (`woods-crossing-code-kit/`) | `c75144841c022a129d773ec53b705acae490e962` |
| Implementation digest | `42125974973f2d2bac391bce7ff3a14baa99ebe3153b5e5f9c1f0edc7a1d065e` (266 release files) |
| Owner approval | Approved by the owner on 2026-12-23 |

`pnpm release:prepare` passed from a clean checkout of the peeled commit on 2026-12-23. The kit's availability
code was also run on one real AppFolio account, read only: all 138 posted apartments at 47 properties were listed
and matched to their own listing. The answers of the public listings pages were stand-ins in that test. A test
booking and Google reviews were not tested.

## kit-v2.4.0

| Item | Value |
|---|---|
| Tag object | `4d733a512929032a1e217245e5c012f7db28473c` |
| Peeled commit | `f1685395a5e2d9e3d2b1ae6cc15dc32034c23263` |
| Kit tree hash (`woods-crossing-code-kit/`) | `25839617a8bec083a8944edee25470e17b2bac05` |
| Implementation digest | `714063f3fc10b0c42c1b9ccd9001c98a791e555eb058c996ea8ec2c039e60dd2` |
| Owner approval | Approved by the owner on 2026-12-25 |
| Accepted advisory | GHSA-wp8c-jm64-5g84 (high): parse5 7.3.0 through jsdom 26.1.0. Build and test tools only. Accepted for this release by the owner on December 25, 2026, to be revisited in the next kit release. |

On December 25, 2026, a real test booking at The Main Evanston was created in AppFolio with the requested start time.
Which response field carried the time is not yet recorded here; it will follow from that project's report. Each new
property still needs its own owner-approved test booking before launch.

## kit-v2.4.1

| Item | Value |
|---|---|
| Tag object | `6f26fd039ec4089d2be8139732ebf0361963f677` |
| Peeled commit | `c7c697f3d0475d2f9d0eea405bf7f0290cf4404f` |
| Kit tree hash (`woods-crossing-code-kit/`) | `07fd6beb21974daeae2a628501fba3f215a9975e` |
| Implementation digest | `166704d74748eee59fd43b2d5db87de625fcbc333c7b772046f20a02d3f05cb6` |
| Owner approval | Approved by the owner on 2026-12-25 |
| Accepted advisory | GHSA-wp8c-jm64-5g84 (high): parse5 7.3.0 through jsdom 26.1.0. Build and test tools only. Accepted for this release by the owner on December 25, 2026, to be revisited in the next kit release. A fix needs a major upgrade of jsdom, not made in this release. |

The real test booking at The Main Evanston on December 25, 2026 answered status 201 with `start_at` as
"2026/12/30 16:45", property time without an offset. kit-v2.4.0 reads that in the server's time zone; this release
reads it in the property's. Any site on 2.4.0 or earlier with online booking needs it.

## kit-v2.4.2

| Item | Value |
|---|---|
| Tag object | `be484a2198f18dde1be64379f078252be2adb0b8` |
| Peeled commit | `21c64531c902b861b77f94e95cff9e50523c0b3b` |
| Kit tree hash (`woods-crossing-code-kit/`) | `f2876fbd7676bf24a7d188d7dd6d777bcf371b58` |
| Implementation digest | `61f8bff82331464457f5b87e177381f213c830f4c5614dae72a943ec84e8f29e` |
| Owner approval | Approved by the owner on 2026-12-25 |

Tour times are read 14 days forward, visits instead of a timer refresh prices, and the last good list is saved in
the new availability_list table. GHSA-wp8c-jm64-5g84 (parse5) is fixed; no advisory is accepted for this release.

## kit-v2.5.0

| Item | Value |
|---|---|
| Tag object | `7c0bfdee0cf447f51a013f9f818281ee13a3e5e7` |
| Peeled commit | `982dfd17557afc858c426a188949398c00f97232` |
| Kit tree hash (`woods-crossing-code-kit/`) | `02ce7a278a76aed082402d0f1a54c765a3f07503` |
| Implementation digest | `fe2519a3e674f345c9e98c5f0a0568ab2476a43aa35adf7c3df1df228849d99a` (355 release files) |
| Owner approval | Approved by the owner on 2027-01-01 |

Follows version 1.9 of the tracking contract and adds the owner decisions of 2026-12-27 and 2027-01-01. A sudden
drop in listed apartments waits for a second read, no rent goes into search text, and Google reviews show only
from a recorded rating of 4.0. Not tried before release: a real Google Tag Manager container and the hosting
provider's own proxy. The first site on this release checks both.
