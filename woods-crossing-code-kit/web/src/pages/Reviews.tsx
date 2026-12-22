import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "../components/ExternalLink";
import { NotFound } from "../components/NotFound";
import { PageHeader } from "../components/PageHeader";
import { config, siteFacts } from "../data/generated";
import type { Reviews as ReviewSettings } from "../data/siteTypes";
import { loadGoogleReviews } from "../lib/googleReviews";

/** Google's own elements, in the order Google requires. No address, so the card cannot disagree with the site. */
function buildCard(placeId: string) {
  const element = (name: string, attributes: Record<string, string> = {}, children: HTMLElement[] = []) => {
    const node = document.createElement(name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  };
  return element("gmp-place-details", {}, [
    element("gmp-place-details-place-request", { place: placeId }),
    element("gmp-place-content-config", {}, [
      element("gmp-place-rating"), element("gmp-place-type"), element("gmp-place-reviews"),
      element("gmp-place-attribution", { "light-scheme-color": "gray" }),
    ]),
  ]);
}

function GoogleReviewsCard({ placeId }: ReviewSettings) {
  const card = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"waiting" | "loading" | "ready" | "failed">("waiting");

  useEffect(() => {
    const holder = card.current!;
    let active = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setState("loading");
      loadGoogleReviews().then(() => {
        if (!active) return;
        const details = buildCard(placeId);
        details.addEventListener("gmp-load", () => active && setState("ready"));
        details.addEventListener("gmp-error", () => active && setState("failed"));
        holder.replaceChildren(details);
      }).catch(() => active && setState("failed"));
    }, { rootMargin: "200px" });
    observer.observe(holder);
    return () => { active = false; observer.disconnect(); holder.replaceChildren(); };
  }, [placeId]);

  return (
    <section aria-label="Google reviews" aria-busy={state === "loading"} data-reviews-state={state} className="mb-12">
      {state === "loading" && <p role="status" className="text-muted-foreground">Loading reviews from Google...</p>}
      {state === "failed" && <p role="status" className="text-muted-foreground">Reviews from Google cannot be shown here right now. You can read them on Google.</p>}
      <div ref={card} hidden={state === "failed"} className="min-h-px" />
    </section>
  );
}

export default function Reviews() {
  const { reviews } = siteFacts;
  if (!reviews) return <NotFound />;
  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Reviews">What people say about {config.property.name} on Google. Google supplies these reviews live. We do not choose, filter or edit them.</PageHeader>
      <GoogleReviewsCard {...reviews} />
      <p className="flex flex-wrap gap-6">
        <ExternalLink href={reviews.allReviewsUrl} className="text-primary underline">Read all reviews on Google</ExternalLink>
        <ExternalLink href={reviews.writeReviewUrl} className="text-primary underline">Leave a review on Google</ExternalLink>
      </p>
    </div>
  );
}
