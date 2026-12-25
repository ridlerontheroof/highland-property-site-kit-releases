/**
 * Saves the published site's list of apartments as the API's starting list.
 * One write at a time, and the file is replaced in one step, so a reader never
 * sees half of it. Messages never carry the address, the list or an error text.
 */
import { open, rename, rm, writeFile } from "node:fs/promises";

const failed = (reason) => ({ written: false, reason });

export async function saveSnapshot({ url, outPath, fetchImpl = fetch, timeoutMs = 20_000 }) {
  const lockPath = `${outPath}.lock`, temporary = `${outPath}.tmp`;
  let lock;
  try {
    lock = await open(lockPath, "wx");
  } catch (error) {
    return failed(error?.code === "EEXIST" ? "another write is running (if not, delete the .lock file next to the snapshot)" : "the lock file could not be created");
  }
  try {
    let payload;
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!response.ok) return failed(`the list answered HTTP ${response.status}`);
      payload = await response.json();
    } catch {
      return failed("the list could not be read");
    }
    if (!Array.isArray(payload?.units) || !Number.isFinite(Date.parse(payload.updatedAt))) return failed("the answer is not a list of apartments");
    const { units, updatedAt, interimRetired } = payload;
    await writeFile(temporary, `${JSON.stringify({ units, updatedAt, interimRetired }, null, 2)}\n`);
    await rename(temporary, outPath);
    return { written: true, count: units.length };
  } catch {
    return failed("the snapshot could not be written");
  } finally {
    await rm(temporary, { force: true });
    await lock.close();
    await rm(lockPath, { force: true });
  }
}
