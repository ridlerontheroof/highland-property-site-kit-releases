#!/usr/bin/env node
// Checks that the PUBLISHED Google Tag Manager container still carries this
// property's GA4 measurement ID.
//
// A container that is republished empty keeps loading without an error, and no
// page view is ever sent. This check makes that failure loud.
//
// Usage: node guards/check-gtm-tracking.mjs
//   VITE_GTM_CONTAINER_ID    analytics.gtmContainerId from the property config
//   VITE_GA4_MEASUREMENT_ID  analytics.ga4MeasurementId from the property config
//
// Exit codes:
//   0  the container is live and carries the expected ID
//   1  definite problem: missing setting, unpublished container, or missing ID
//   2  no answer from Google after several tries, so nothing is known

import { pathToFileURL } from 'node:url';

export const EXIT = Object.freeze({ ok: 0, failed: 1, unknown: 2 });
const ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;
const ATTEMPT_TIMEOUT_MS = 10_000;

/** Google answered, but not about the container: try again rather than judge. */
const isTemporary = (status) => status === 408 || status === 429 || status >= 500;

async function fetchContainer(url, { fetchImpl, wait }) {
  let problem;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    if (attempt > 1) await wait(RETRY_DELAY_MS * (attempt - 1));
    try {
      const response = await fetchImpl(url, { headers: { 'user-agent': 'gtm-tracking-check' }, signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS) });
      if (!isTemporary(response.status)) return { status: response.status, body: await response.text() };
      problem = `HTTP ${response.status}`;
    } catch (error) {
      problem = error.message;
    }
  }
  return { problem };
}

/** The verdict as `{ code, message }`, without touching the process. */
export async function checkGtmTracking({
  containerId,
  measurementId,
  fetchImpl = fetch,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)),
}) {
  if (!containerId) return { code: EXIT.failed, message: 'VITE_GTM_CONTAINER_ID is not set, so there is no container to check.' };
  if (!measurementId) return { code: EXIT.failed, message: 'VITE_GA4_MEASUREMENT_ID is not set, so there is no ID to look for.' };
  const url = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
  const { problem, status, body } = await fetchContainer(url, { fetchImpl, wait });
  if (problem) return { code: EXIT.unknown, message: `Google did not answer after ${ATTEMPTS} tries (${problem}). Nothing is known about the container.` };
  if (status !== 200) return { code: EXIT.failed, message: `Container ${containerId} answered HTTP ${status}. It looks unpublished or deleted, so visitor tracking is off.` };
  const found = [...new Set(body.match(/\bG-[A-Z0-9]{6,}\b/g) ?? [])];
  if (found.length === 0) return { code: EXIT.failed, message: `Container ${containerId} carries no GA4 measurement ID. Restore the GA4 tag in Google Tag Manager and publish the container.` };
  if (!found.includes(measurementId)) return { code: EXIT.failed, message: `Container ${containerId} carries ${found.join(', ')} but not ${measurementId}. The GA4 tag points at another property.` };
  return { code: EXIT.ok, message: `Container ${containerId} is live and carries ${measurementId}.` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { code, message } = await checkGtmTracking({
    containerId: process.env.VITE_GTM_CONTAINER_ID?.trim(),
    measurementId: process.env.VITE_GA4_MEASUREMENT_ID?.trim(),
  });
  const label = { [EXIT.ok]: 'PASS', [EXIT.failed]: 'FAIL', [EXIT.unknown]: 'UNKNOWN' }[code];
  (code === EXIT.ok ? console.log : console.error)(`${label}  ${message}`);
  process.exitCode = code;
}
