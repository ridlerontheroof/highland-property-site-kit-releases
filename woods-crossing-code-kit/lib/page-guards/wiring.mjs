/** Production servers start with Node, so they get stop signals themselves. Compressing comes after every other build step. */
export const startErrors = (name, manifest) => (/^node /.test(manifest.scripts?.start ?? "") ? [] : [`${name} does not start its production server with node`]);

export function compressionOrderErrors(buildSource) {
  const steps = buildSource.split("\n").filter((line) => line.trim() && !line.trim().startsWith("//"));
  return /\brun\(.*precompress\.mjs/.test(steps.at(-1) ?? "") ? [] : ["compressing is not the last build step, so a later step could leave a stale compressed copy"];
}
