#!/usr/bin/env node
/**
 * Property Publish Build Gate: check:no-workshop-fixtures (STD-2026-8)
 *
 * Runs inside each property site's publish build to guarantee no Workshop
 * placeholder file, marker, JSON flag, image metadata tag, or manifest sha256
 * appears in the property site's source or built output.
 *
 * Usage:
 *   node scripts/check-no-workshop-fixtures.mjs --source <dir> --build <dir> [--manifest <path>]
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkNoWorkshopFixtures, MANIFEST_RELATIVE_PATH } from '../lib/workshop-fixtures/index.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = {
    sourceDir: null,
    buildDir: null,
    manifestPath: path.join(REPO_ROOT, MANIFEST_RELATIVE_PATH),
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--source' && argv[i + 1]) {
      opts.sourceDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--build' && argv[i + 1]) {
      opts.buildDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--manifest' && argv[i + 1]) {
      opts.manifestPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.sourceDir && !opts.buildDir) {
  console.error('Usage: node scripts/check-no-workshop-fixtures.mjs --source <dir> --build <dir> [--manifest <path>]');
  process.exit(2);
}

try {
  const result = checkNoWorkshopFixtures(opts);
  console.log(`check:no-workshop-fixtures passed (${result.scannedCount} files scanned, 0 workshop fixture artifacts).`);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
