// Saves the published list of apartments for the API to start from. Run it just
// before publishing: a list older than four hours is not used. A failure leaves
// the saved file as it was and never stops a build.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveSnapshot } from './lib/availability-snapshot.mjs';

const site = process.env.SITE_URL?.trim().replace(/\/$/, '');
const url = process.env.SNAPSHOT_URL?.trim() || (site && `${site}/api/availability`);
const outPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../api-server/src/data/availabilitySeed.json');

const result = url ? await saveSnapshot({ url, outPath }) : { written: false, reason: 'SITE_URL or SNAPSHOT_URL is not set' };
console[result.written ? 'log' : 'warn'](result.written ? `availability snapshot saved: ${result.count} apartments` : `availability snapshot not saved: ${result.reason}`);
