import { useEffect, useRef, useState } from "react";
import { config, siteFacts } from "../data/generated";
import { ExternalLink } from "./ExternalLink";

const { name } = config.property, { streetAddress, locality, region, postalCode } = config.nap;
const QUERY = encodeURIComponent(`${name}, ${streetAddress}, ${locality}, ${region} ${postalCode}`);

/** The map loads only when a visitor scrolls near it, so Google gets no request before that. */
export function PropertyMap() {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); observer.disconnect(); } }, { rootMargin: "600px" });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  if (!siteFacts.showMap) return null;
  return (
    <section className="mb-16">
      <h2 className="text-2xl md:text-3xl font-serif mb-6">Map</h2>
      <div ref={frame} className="aspect-[16/9] w-full overflow-hidden rounded-sm border bg-secondary/20">
        {near && <iframe title={`Map of ${name}`} src={`https://maps.google.com/maps?q=${QUERY}&output=embed`} className="h-full w-full border-0" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />}
      </div>
      <p className="mt-3"><ExternalLink href={`https://www.google.com/maps/search/?api=1&query=${QUERY}`} className="text-primary underline">Get directions in Google Maps</ExternalLink></p>
    </section>
  );
}
