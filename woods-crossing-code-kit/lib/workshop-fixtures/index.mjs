/**
 * STD-2026-8 Workshop Fixture Quarantine
 *
 * Shared, property-neutral quarantine library that prevents Workshop-generated
 * placeholder test files (synthetic reviews, placeholder images, fonts, OG cards,
 * availability snapshots, unit maps, virtual tours, docs, and reports) from ever
 * entering a kit release payload, being copied into a property site by the
 * launcher/copy step, or shipping inside a property site's publish build.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const WORKSHOP_FIXTURE_MARKER = 'WORKSHOP-FIXTURE';
export const WORKSHOP_FIXTURE_JSON_KEY = '__workshopFixture';
export const WORKSHOP_FIXTURE_IMAGE_TAG = 'WORKSHOP-FIXTURE';
export const MANIFEST_RELATIVE_PATH = 'workshop-notes/workshop-fixtures.json';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const QUARANTINE_SELF_PATHS = new Set([
  'lib/workshop-fixtures/index.mjs',
  'lib/workshop-fixtures/index.d.mts',
  'workshop-fixtures/index.mjs',
  'workshop-fixtures/index.d.mts',
  'scripts/check-kit-release.mjs',
  'check-kit-release.mjs',
  'scripts/check-no-workshop-fixtures.mjs',
  'check-no-workshop-fixtures.mjs',
  'property-site-replit-starter/scripts/validate-launcher.mjs',
  'deliverables/highland-property-template-launcher/scripts/validate-launcher.mjs',
  'scripts/validate-launcher.mjs',
]);

function isQuarantineSelfFile(rel) {
  const normalized = normalizeRelPath(rel);
  return QUARANTINE_SELF_PATHS.has(normalized);
}
const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.cache',
  '.local',
  '.npm',
  '.config',
]);

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx',
  '.json', '.md', '.mdx', '.txt', '.html', '.htm',
  '.xml', '.svg', '.css', '.scss', '.yml', '.yaml',
  '.toml', '.sh', '.py', '.csv',
]);

const REVIEWS_DATA_FILE_PATTERN =
  /(?:^|\/)(?:(?:src\/)?(?:data|content|fixtures)\/[^/]*(?:review|testimonial)[^/]*|(?:reviews|testimonials))\.(?:ts|tsx|js|mjs|cjs|json)$/i;

export function normalizeRelPath(relPath) {
  return String(relPath).replaceAll('\\', '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sha256File(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

export function isReviewsDataFile(relPath) {
  const normalized = normalizeRelPath(relPath);
  if (/\.(?:test|spec)\.[a-z]+$/i.test(normalized)) return false;
  return REVIEWS_DATA_FILE_PATTERN.test(normalized);
}

/**
 * Check whether a PNG buffer contains a tEXt / iTXt / zTXt metadata chunk
 * carrying the Workshop fixture marker.
 */
export function hasPngWorkshopFixtureMetadata(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) return false;
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return false;
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) break;
    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const payload = buffer.subarray(dataStart, dataEnd).toString('latin1');
      if (payload.includes(WORKSHOP_FIXTURE_IMAGE_TAG)) return true;
    }
    if (type === 'IEND') break;
    offset = dataEnd + 4;
  }
  return false;
}

/**
 * Check whether an SVG text contains a <metadata> element with the Workshop
 * fixture marker.
 */
export function hasSvgWorkshopFixtureMetadata(text) {
  if (typeof text !== 'string') return false;
  return /<metadata\b[^>]*>[\s\S]*?WORKSHOP-FIXTURE[\s\S]*?<\/metadata>/i.test(text);
}

function objectHasWorkshopFixtureFlag(value) {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some((item) => objectHasWorkshopFixtureFlag(item));
  if (value[WORKSHOP_FIXTURE_JSON_KEY] === true) return true;
  for (const nested of Object.values(value)) {
    if (nested && typeof nested === 'object' && objectHasWorkshopFixtureFlag(nested)) {
      return true;
    }
  }
  return false;
}

export function loadWorkshopFixtureManifest(manifestPath) {
  if (!manifestPath || !fs.existsSync(manifestPath)) {
    throw new Error(`Workshop fixture manifest not found: ${manifestPath}`);
  }
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(raw);
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.fixtures)) {
    throw new Error(`Invalid workshop fixture manifest at ${manifestPath}: missing fixtures array`);
  }
  const byPath = new Map();
  const byHash = new Map();
  for (const entry of manifest.fixtures) {
    if (!entry || typeof entry.path !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256 ?? '')) {
      throw new Error(`Invalid fixture entry in ${manifestPath}: ${JSON.stringify(entry)}`);
    }
    const rel = normalizeRelPath(entry.path);
    byPath.set(rel, entry);
    const list = byHash.get(entry.sha256) ?? [];
    list.push(rel);
    byHash.set(entry.sha256, list);
  }
  return { manifest, byPath, byHash };
}

/**
 * Inspect a single file on disk for any Workshop fixture signal.
 */
export function inspectFileForWorkshopFixture(
  filePath,
  { relativePath = '', manifestIndex = null, blockReviewsData = false } = {},
) {
  const reasons = [];
  const rel = normalizeRelPath(relativePath || path.basename(filePath));
  const ext = path.extname(filePath).toLowerCase();

  if (manifestIndex && manifestIndex.byPath.has(rel)) {
    reasons.push(`listed in workshop-fixtures.json (${rel})`);
  }

  if (blockReviewsData && isReviewsDataFile(rel)) {
    reasons.push(`reviews/testimonials data file is prohibited in kit payloads (${rel})`);
  }

  const buffer = fs.readFileSync(filePath);
  const digest = sha256Buffer(buffer);
  if (manifestIndex && manifestIndex.byHash.has(digest)) {
    const matched = manifestIndex.byHash.get(digest);
    reasons.push(`matches workshop-fixtures.json sha256 (${digest.slice(0, 12)} -> ${matched[0]})`);
  }

  if (ext === '.png' || (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE))) {
    if (hasPngWorkshopFixtureMetadata(buffer)) {
      reasons.push(`contains PNG metadata tag ${WORKSHOP_FIXTURE_IMAGE_TAG}`);
    }
  } else if (ext === '.svg') {
    const text = buffer.toString('utf8');
    if (hasSvgWorkshopFixtureMetadata(text)) {
      reasons.push(`contains SVG <metadata>${WORKSHOP_FIXTURE_IMAGE_TAG}</metadata>`);
    } else if (text.includes(WORKSHOP_FIXTURE_MARKER)) {
      reasons.push(`contains ${WORKSHOP_FIXTURE_MARKER} marker`);
    }
  } else if (ext === '.json') {
    const text = buffer.toString('utf8');
    try {
      const parsed = JSON.parse(text);
      if (objectHasWorkshopFixtureFlag(parsed)) {
        reasons.push(`contains "${WORKSHOP_FIXTURE_JSON_KEY}": true`);
      }
    } catch {
      // Fall through to text check below
    }
    if (text.includes(WORKSHOP_FIXTURE_MARKER)) {
      reasons.push(`contains ${WORKSHOP_FIXTURE_MARKER} marker`);
    }
  } else if (TEXT_EXTENSIONS.has(ext) || !buffer.includes(0)) {
    const text = buffer.toString('utf8');
    if (text.includes(WORKSHOP_FIXTURE_MARKER)) {
      reasons.push(`contains ${WORKSHOP_FIXTURE_MARKER} marker`);
    }
    if (text.includes(`"${WORKSHOP_FIXTURE_JSON_KEY}"`) || text.includes(`${WORKSHOP_FIXTURE_JSON_KEY}: true`)) {
      reasons.push(`contains ${WORKSHOP_FIXTURE_JSON_KEY} fixture flag`);
    }
  }

  return { path: rel, sha256: digest, reasons };
}

function walkFiles(dirPath, { baseDir = dirPath, skipDirs = DEFAULT_SKIP_DIRS, skipRelPrefixes = [] } = {}) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    const rel = normalizeRelPath(path.relative(baseDir, full));
    if (entry.isDirectory()) {
      if (skipDirs.has(entry.name)) continue;
      if (skipRelPrefixes.some((prefix) => rel === prefix || rel.startsWith(`${prefix}/`))) continue;
      results.push(...walkFiles(full, { baseDir, skipDirs, skipRelPrefixes }));
    } else if (entry.isFile()) {
      if (skipRelPrefixes.some((prefix) => rel === prefix || rel.startsWith(`${prefix}/`))) continue;
      results.push({ full, rel });
    }
  }
  return results;
}

/**
 * Release gate: scan a kit release payload (directory or explicit file list)
 * before any tag is cut. Throws loudly listing every tripping file if any file:
 *   - is listed in workshop-fixtures.json
 *   - carries the WORKSHOP-FIXTURE marker, __workshopFixture flag, or PNG/SVG metadata tag
 *   - matches a manifest sha256
 *   - is a reviews/testimonials data file of any kind
 */
export function checkReleasePayload({
  payloadDir = null,
  files = null,
  manifestPath = null,
  skipRelPrefixes = [
    'lib/workshop-fixtures',
    'scripts/check-kit-release.mjs',
    'scripts/check-no-workshop-fixtures.mjs',
    'property-site-replit-starter/scripts/validate-launcher.mjs',
    'deliverables/highland-property-template-launcher/scripts/validate-launcher.mjs',
    'workshop-notes',
  ],
} = {}) {
  const manifestIndex = manifestPath && fs.existsSync(manifestPath)
    ? loadWorkshopFixtureManifest(manifestPath)
    : null;

  const targets = [];
  if (Array.isArray(files)) {
    for (const item of files) {
      if (typeof item === 'string') {
        const full = payloadDir ? path.resolve(payloadDir, item) : path.resolve(item);
        const rel = payloadDir ? normalizeRelPath(path.relative(payloadDir, full)) : normalizeRelPath(item);
        targets.push({ full, rel });
      } else if (item && typeof item === 'object') {
        targets.push({ full: item.fullPath, rel: normalizeRelPath(item.relativePath) });
      }
    }
  } else if (payloadDir) {
    targets.push(...walkFiles(payloadDir, { baseDir: payloadDir, skipRelPrefixes }));
  } else {
    throw new Error('checkReleasePayload requires either payloadDir or files');
  }

  const violations = [];
  for (const { full, rel } of targets) {
    if (isQuarantineSelfFile(rel)) continue;
    if (skipRelPrefixes.some((prefix) => rel === prefix || rel.startsWith(`${prefix}/`))) continue;
    // Skip unit test files when scanning kit source directories
    if (/\.(?:test|spec)\.[a-z]+$/i.test(rel)) continue;
    const result = inspectFileForWorkshopFixture(full, {
      relativePath: rel,
      manifestIndex,
      blockReviewsData: true,
    });
    if (result.reasons.length > 0) {
      violations.push({ path: rel, reasons: result.reasons });
    }
  }

  if (violations.length > 0) {
    const detail = violations
      .map((v) => `  - ${v.path}: ${v.reasons.join('; ')}`)
      .join('\n');
    const error = new Error(
      `Release gate failed: ${violations.length} quarantined workshop fixture or reviews file(s) found in release payload:\n${detail}`,
    );
    error.violations = violations;
    throw error;
  }

  return { ok: true, scannedCount: targets.length };
}

/**
 * Copy gate: validate a list of source files before copying into a property site.
 * Fails loudly instead of skipping quietly if any file is a marked, manifest-listed,
 * hash-matched, or reviews/testimonials data file.
 */
export function assertCopyAllowed({
  sourceRoot,
  files = null,
  manifestPath = null,
} = {}) {
  if (!sourceRoot) throw new Error('assertCopyAllowed requires sourceRoot');
  const manifestIndex = manifestPath && fs.existsSync(manifestPath)
    ? loadWorkshopFixtureManifest(manifestPath)
    : null;

  const targets = Array.isArray(files)
    ? files.map((f) => {
        const full = path.isAbsolute(f) ? f : path.resolve(sourceRoot, f);
        return { full, rel: normalizeRelPath(path.relative(sourceRoot, full)) };
      })
    : walkFiles(sourceRoot, { baseDir: sourceRoot });

  const violations = [];
  for (const { full, rel } of targets) {
    const result = inspectFileForWorkshopFixture(full, {
      relativePath: rel,
      manifestIndex,
      blockReviewsData: true,
    });
    if (result.reasons.length > 0) {
      violations.push({ path: rel, reasons: result.reasons });
    }
  }

  if (violations.length > 0) {
    const detail = violations
      .map((v) => `  - ${v.path}: ${v.reasons.join('; ')}`)
      .join('\n');
    const error = new Error(
      `Property copy gate refused ${violations.length} quarantined file(s) (no files were copied):\n${detail}`,
    );
    error.violations = violations;
    throw error;
  }

  return { ok: true, checkedCount: targets.length };
}

/**
 * Copy files from sourceRoot into targetRoot only after assertCopyAllowed passes
 * on the entire batch. Never skips quarantined files quietly — fails the entire copy.
 */
export function copyPropertyFilesSafely({
  sourceRoot,
  targetRoot,
  files = null,
  manifestPath = null,
} = {}) {
  if (!sourceRoot || !targetRoot) {
    throw new Error('copyPropertyFilesSafely requires sourceRoot and targetRoot');
  }
  const targets = Array.isArray(files)
    ? files.map((f) => {
        const full = path.isAbsolute(f) ? f : path.resolve(sourceRoot, f);
        return { full, rel: normalizeRelPath(path.relative(sourceRoot, full)) };
      })
    : walkFiles(sourceRoot, { baseDir: sourceRoot });

  assertCopyAllowed({
    sourceRoot,
    files: targets.map((t) => t.rel),
    manifestPath,
  });

  for (const { full, rel } of targets) {
    const dest = path.join(targetRoot, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(full, dest);
  }

  return { ok: true, copiedCount: targets.length };
}

/**
 * Property publish build gate (`check:no-workshop-fixtures`):
 * Scans a property site's source directory and built output directory and fails
 * if either contains the WORKSHOP-FIXTURE marker, the __workshopFixture JSON
 * field, a manifest sha256, or the PNG/SVG fixture metadata tag.
 */
export function checkNoWorkshopFixtures({
  sourceDir = null,
  buildDir = null,
  manifestPath = null,
  extraFiles = [],
  skipRelPrefixes = ['lib/workshop-fixtures', 'workshop-notes'],
} = {}) {
  const manifestIndex = manifestPath && fs.existsSync(manifestPath)
    ? loadWorkshopFixtureManifest(manifestPath)
    : null;

  const targets = [];
  if (sourceDir && fs.existsSync(sourceDir)) {
    for (const item of walkFiles(sourceDir, { baseDir: sourceDir, skipRelPrefixes })) {
      if (/\.(?:test|spec)\.[a-z]+$/i.test(item.rel)) continue;
      targets.push({ full: item.full, rel: `source:${item.rel}`, rawRel: item.rel });
    }
  }
  if (buildDir && fs.existsSync(buildDir)) {
    for (const item of walkFiles(buildDir, { baseDir: buildDir, skipRelPrefixes })) {
      targets.push({ full: item.full, rel: `build:${item.rel}`, rawRel: item.rel });
    }
  }
  for (const filePath of extraFiles) {
    targets.push({ full: filePath, rel: normalizeRelPath(filePath), rawRel: normalizeRelPath(filePath) });
  }

  const violations = [];
  for (const { full, rel, rawRel } of targets) {
    const result = inspectFileForWorkshopFixture(full, {
      relativePath: rawRel,
      manifestIndex,
      blockReviewsData: false,
    });
    if (result.reasons.length > 0) {
      violations.push({ path: rel, reasons: result.reasons });
    }
  }

  if (violations.length > 0) {
    const detail = violations
      .map((v) => `  - ${v.path}: ${v.reasons.join('; ')}`)
      .join('\n');
    const error = new Error(
      `check:no-workshop-fixtures failed: ${violations.length} file(s) contain workshop fixture artifacts:\n${detail}`,
    );
    error.violations = violations;
    throw error;
  }

  return { ok: true, scannedCount: targets.length };
}

/**
 * Workshop manifest verification: proves every file in the manifest exists with
 * a matching sha256 and its declared in-file marker, AND every file inside the
 * declared fixtureFolders or carrying a Workshop fixture marker anywhere in the
 * repo is registered in workshop-notes/workshop-fixtures.json.
 */
export function verifyWorkshopFixtureManifest({
  repoRoot,
  manifestPath = path.join(repoRoot, MANIFEST_RELATIVE_PATH),
} = {}) {
  const { manifest, byPath } = loadWorkshopFixtureManifest(manifestPath);
  const errors = [];

  for (const entry of manifest.fixtures) {
    const rel = normalizeRelPath(entry.path);
    const full = path.join(repoRoot, rel);
    if (!fs.existsSync(full)) {
      errors.push(`registered fixture missing on disk: ${rel}`);
      continue;
    }
    if (!entry.standsInFor || !entry.reason) {
      errors.push(`registered fixture missing standsInFor/reason: ${rel}`);
    }
    const buf = fs.readFileSync(full);
    const actualSha = sha256Buffer(buf);
    if (actualSha !== entry.sha256) {
      errors.push(`sha256 mismatch for ${rel}: manifest=${entry.sha256.slice(0, 12)} actual=${actualSha.slice(0, 12)}`);
    }
    if (entry.inFileMarker === 'WORKSHOP-FIXTURE') {
      if (!buf.toString('utf8').includes(WORKSHOP_FIXTURE_MARKER)) {
        errors.push(`missing ${WORKSHOP_FIXTURE_MARKER} in-file marker in ${rel}`);
      }
    } else if (entry.inFileMarker === '__workshopFixture') {
      const parsed = JSON.parse(buf.toString('utf8'));
      if (!objectHasWorkshopFixtureFlag(parsed)) {
        errors.push(`missing "${WORKSHOP_FIXTURE_JSON_KEY}": true in ${rel}`);
      }
    } else if (entry.inFileMarker === 'png:tEXt:WORKSHOP-FIXTURE') {
      if (!hasPngWorkshopFixtureMetadata(buf)) {
        errors.push(`missing PNG tEXt ${WORKSHOP_FIXTURE_IMAGE_TAG} metadata in ${rel}`);
      }
    } else if (entry.inFileMarker === 'svg:metadata:WORKSHOP-FIXTURE') {
      if (!hasSvgWorkshopFixtureMetadata(buf.toString('utf8'))) {
        errors.push(`missing SVG <metadata>${WORKSHOP_FIXTURE_IMAGE_TAG}</metadata> in ${rel}`);
      }
    }
  }

  // Every file in fixtureFolders must be registered
  for (const folder of manifest.fixtureFolders ?? []) {
    const folderPath = path.join(repoRoot, folder);
    for (const { rel } of walkFiles(folderPath, { baseDir: repoRoot })) {
      if (!byPath.has(rel)) {
        errors.push(`unregistered file inside fixture folder (${folder}): ${rel}`);
      }
    }
  }

  // Any file carrying a fixture marker outside quarantine tooling/tests/notes must be registered
  const toolSkipPrefixes = [
    'lib/workshop-fixtures',
    'scripts/check-kit-release.mjs',
    'scripts/check-no-workshop-fixtures.mjs',
    'property-site-replit-starter/scripts/validate-launcher.mjs',
    'deliverables/highland-property-template-launcher/scripts/validate-launcher.mjs',
    'workshop-notes',
    'artifacts/exhibit-on-superior/dist',
    'artifacts/api-server/dist',
  ];
  for (const { full, rel } of walkFiles(repoRoot, { baseDir: repoRoot, skipRelPrefixes: toolSkipPrefixes })) {
    if (byPath.has(rel)) continue;
    if (/\.(?:test|spec)\.[a-z]+$/i.test(rel)) continue;
    const ext = path.extname(full).toLowerCase();
    if (!TEXT_EXTENSIONS.has(ext) && ext !== '.png') continue;
    const result = inspectFileForWorkshopFixture(full, {
      relativePath: rel,
      manifestIndex: null,
      blockReviewsData: false,
    });
    if (result.reasons.length > 0) {
      errors.push(`unregistered file carrying workshop fixture marker: ${rel} (${result.reasons.join('; ')})`);
    }
  }

  if (errors.length > 0) {
    const err = new Error(
      `Workshop fixture manifest verification failed (${errors.length} issue(s)):\n` +
        errors.map((e) => `  - ${e}`).join('\n'),
    );
    err.errors = errors;
    throw err;
  }

  return { ok: true, fixtureCount: manifest.fixtures.length };
}
