# Lessons every site must apply

Short notes on real faults. Each has an automatic check in `baseline-guards.json` that runs in `check:prepublish`.

## Tour times stopped after four days (Woods Crossing, 2026-12-25)

**What happened.** The site asked AppFolio for tour times once. AppFolio answers with four days from
`start_date`, lists empty days too and ignores `end_date`. Three of four apartments showed no times while
AppFolio had plenty.

**How to spot it.** The tour page offers no day later than three days from today, or "no times" for an
apartment that has them on its AppFolio listing page. Compare the two before launch.

**Rule.** Read forward, one request after the last day listed, until 14 days are covered or
`future_availabilities_exist` is false. Never assume the window length. A booking reads the chosen date again.

**Check.** `pnpm check:tour-days` (`appfolio.tour-days-forward`).

## Timed refreshes starved on autoscale (Woods Crossing, 2026-12-25)

**What happened.** Prices were refreshed by a timer. Autoscale gives a site full processing power only while
it handles a request, so reads between visits were starved, timed out and sent false alarms. The last good
list was also only in memory, so a restart or sleep lost it.

**How to spot it.** Timeout warnings or alerts during quiet hours, with AppFolio healthy. "Unavailable" soon
after a quiet period.

**Rule (owner decision, 2026-12-25).** A visit is the trigger, not a time period. The last good list is saved in
the database and shown for up to 4 hours while AppFolio does not answer. A failed read is never "nothing
available". No visits means no refresh, no failure and no alert.

**Check.** `pnpm check:visit-refresh` (`appfolio.visit-refresh`).

## A sudden drop is read twice

**What happened.** An empty or short answer from AppFolio looks the same as a building that just filled up. Acting
on one answer can hide every apartment, redirect their pages and tell search engines that they are gone.

**Rule.** When over half of the apartments, and at least five, are gone at once, keep the earlier list until a
second read says the same. Redirects and messages to search engines wait for a second matching read after any change.

**Check.** `pnpm check:visit-refresh` (`appfolio.visit-refresh`).
