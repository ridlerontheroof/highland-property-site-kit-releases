export const WORKSHOP_FIXTURE_MARKER: string;
export const WORKSHOP_FIXTURE_JSON_KEY: string;
export const WORKSHOP_FIXTURE_IMAGE_TAG: string;
export const MANIFEST_RELATIVE_PATH: string;

export interface WorkshopFixtureEntry {
  path: string;
  sha256: string;
  standsInFor: string;
  reason: string;
  inFileMarker: string;
}

export interface WorkshopFixtureManifest {
  schemaVersion: number;
  standardId: string;
  generatedAt: string;
  marker: string;
  jsonField: string;
  imageMetadataTag: string;
  fixtureFolders: string[];
  standaloneFixtures: string[];
  count: number;
  fixtures: WorkshopFixtureEntry[];
}

export function normalizeRelPath(relPath: string): string;
export function sha256Buffer(buffer: Buffer): string;
export function sha256File(filePath: string): string;
export function isReviewsDataFile(relPath: string): boolean;
export function hasPngWorkshopFixtureMetadata(buffer: Buffer): boolean;
export function hasSvgWorkshopFixtureMetadata(text: string): boolean;
export function loadWorkshopFixtureManifest(manifestPath: string): {
  manifest: WorkshopFixtureManifest;
  byPath: Map<string, WorkshopFixtureEntry>;
  byHash: Map<string, string[]>;
};
export function inspectFileForWorkshopFixture(
  filePath: string,
  options?: {
    relativePath?: string;
    manifestIndex?: ReturnType<typeof loadWorkshopFixtureManifest> | null;
    blockReviewsData?: boolean;
  },
): { path: string; sha256: string; reasons: string[] };
export function checkReleasePayload(options?: {
  payloadDir?: string | null;
  files?: Array<string | { fullPath: string; relativePath: string }> | null;
  manifestPath?: string | null;
  skipRelPrefixes?: string[];
}): { ok: true; scannedCount: number };
export function assertCopyAllowed(options: {
  sourceRoot: string;
  files?: string[] | null;
  manifestPath?: string | null;
}): { ok: true; checkedCount: number };
export function copyPropertyFilesSafely(options: {
  sourceRoot: string;
  targetRoot: string;
  files?: string[] | null;
  manifestPath?: string | null;
}): { ok: true; copiedCount: number };
export function checkNoWorkshopFixtures(options?: {
  sourceDir?: string | null;
  buildDir?: string | null;
  manifestPath?: string | null;
  extraFiles?: string[];
  skipRelPrefixes?: string[];
}): { ok: true; scannedCount: number };
export function verifyWorkshopFixtureManifest(options: {
  repoRoot: string;
  manifestPath?: string;
}): { ok: true; fixtureCount: number };
