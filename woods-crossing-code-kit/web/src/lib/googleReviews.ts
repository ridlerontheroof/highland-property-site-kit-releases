import { apiBase } from "./availability";

const TIMEOUT_MS = 20_000, RETRY_MS = 1_500;
let loading: Promise<void> | null = null;

function withTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Google Maps took too long")), TIMEOUT_MS);
    work.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

function addScript(key: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__reviewsReady`;
    (window as unknown as { __reviewsReady: () => void }).__reviewsReady = resolve;
    script.onerror = () => { script.remove(); reject(new Error("Google Maps did not load")); };
    document.head.appendChild(script);
  });
}

async function load() {
  // The key is asked for at request time, so turning reviews off needs no new build.
  const response = await fetch(`${apiBase}/api/reviews/config`);
  if (!response.ok) throw new Error("reviews settings are not available");
  const { enabled, mapsKey } = (await response.json()) as { enabled: boolean; mapsKey: string | null };
  if (!enabled || !mapsKey) throw new Error("reviews are turned off");
  await withTimeout(addScript(mapsKey).catch(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, RETRY_MS));
    await addScript(mapsKey);
  }));
  const { google } = window as unknown as { google: { maps: { importLibrary(name: string): Promise<unknown> } } };
  await withTimeout(google.maps.importLibrary("places"));
}

/** Loads Google's Places UI Kit once. A failed load can be tried again. */
export function loadGoogleReviews(): Promise<void> {
  loading ??= load().catch((error) => { loading = null; throw error; });
  return loading;
}
