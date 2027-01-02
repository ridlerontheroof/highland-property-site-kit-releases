import { config, siteFacts } from "../data/generated";
import { ExternalLink } from "./ExternalLink";

const { name } = config.property, { streetAddress, locality, region, postalCode } = config.nap;
const QUERY = encodeURIComponent(`${name}, ${streetAddress}, ${locality}, ${region} ${postalCode}`);

/** Loads with the page (owner decision, 2026-12-27). Off unless the property turns maps on. */
export function PropertyMap() {
  if (!siteFacts.showMap) return null;
  return (
    <section className="mb-16">
      <h2 className="text-2xl md:text-3xl font-serif mb-6">Map</h2>
      <div className="aspect-[16/9] w-full overflow-hidden rounded-sm border bg-secondary/20">
        <iframe title={`Map of ${name}`} src={`https://maps.google.com/maps?q=${QUERY}&output=embed`} className="h-full w-full border-0" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      <p className="mt-3"><ExternalLink href={`https://www.google.com/maps/search/?api=1&query=${QUERY}`} className="text-primary underline">Get directions in Google Maps</ExternalLink></p>
    </section>
  );
}
