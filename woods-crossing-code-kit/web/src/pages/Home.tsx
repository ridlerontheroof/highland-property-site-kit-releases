import { Link } from "wouter";
import { FaqList } from "../components/FaqList";
import { FloorPlanImage } from "../components/FloorPlanImage";
import { TravelTimes } from "../components/TravelTimes";
import { config, siteFacts, verifiedContent } from "../data/generated";
import { planPath, planSize } from "../lib/format";
import { homeFaqs } from "../lib/homeFaqs";
import { magnetic } from "../lib/magnetic";

const { paths, travel, motion } = siteFacts;
const { home, gallery, floorPlans, amenities } = verifiedContent;
const HERO_BUTTON = "h-14 px-8 inline-flex items-center justify-center rounded-sm text-sm font-medium tracking-wide w-full sm:w-auto";

export default function Home() {
  const heroImage = gallery.find((image) => image.category === "Community" || image.category === "Exterior") ?? gallery[0];
  const secondaryImage = gallery.find((image) => image !== heroImage);
  const onImage = Boolean(heroImage);

  return (
    <div className="flex flex-col w-full">
      <section className={`relative min-h-[90vh] flex items-center justify-center overflow-hidden ${motion.curtain ? "curtain" : ""} ${onImage ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>
        {heroImage && (
          <div className="absolute inset-0 z-0">
            <div className="absolute inset-0 bg-primary/70 z-10 mix-blend-multiply" />
            <img src={heroImage.src} alt={heroImage.alt} width={heroImage.width} height={heroImage.height} loading="eager" fetchPriority="high" className="w-full h-full object-cover object-center" />
          </div>
        )}
        <div className="relative z-10 px-4 md:px-8 py-16 max-w-4xl mx-auto text-center space-y-8">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-serif font-medium tracking-tight leading-none text-balance">{home.heading}</h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto font-medium">{home.description}</p>
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href={paths.availableUnits} {...magnetic()} className={`${HERO_BUTTON} ${motion.magneticCta ? "magnetic" : ""} ${onImage ? "bg-background text-foreground hover:bg-background/90" : "bg-primary text-primary-foreground hover:bg-primary/90"}`} data-testid="link-view-availability">View Availability</Link>
            {paths.gallery && <Link href={paths.gallery} className={`${HERO_BUTTON} border border-current hover:bg-background/10`} data-testid="link-explore-gallery">Explore Gallery</Link>}
          </div>
        </div>
      </section>

      {/* Opaque, so it covers the first section when the scroll curtain is on. */}
      <div className="bg-background">
        {paths.amenities && (
          <section className="py-24 md:py-32 px-4 md:px-8">
            <div className={`mx-auto max-w-5xl grid grid-cols-1 gap-16 items-center ${secondaryImage ? "md:grid-cols-2" : ""}`}>
              <div className="space-y-6">
                <h2 className="text-4xl md:text-5xl font-serif tracking-tight text-balance">Life at {config.property.shortName}</h2>
                <ul className="text-lg text-muted-foreground leading-relaxed space-y-2">{amenities.slice(0, 4).map((amenity) => <li key={amenity.title}>{amenity.title}</li>)}</ul>
                <p className="pt-4"><Link href={paths.amenities} className="text-primary underline font-medium">See all amenities</Link></p>
              </div>
              {secondaryImage && <img src={secondaryImage.src} alt={secondaryImage.alt} width={secondaryImage.width} height={secondaryImage.height} loading="lazy" className="w-full h-auto rounded-sm object-cover" />}
            </div>
          </section>
        )}

        <section className="py-24 md:py-32 px-4 md:px-8 bg-secondary/30 border-y">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
              <h2 className="text-3xl md:text-4xl font-serif tracking-tight">Floor Plans</h2>
              <Link href={paths.floorPlans} className="inline-flex items-center justify-center border border-primary text-primary h-12 px-6 rounded-sm text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-colors shrink-0">View All Plans</Link>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {floorPlans.map((plan) => (
                <li key={plan.id} className="relative">
                  <FloorPlanImage plan={plan} />
                  <h3 className="mt-6 mb-2 text-xl font-serif"><Link href={planPath(plan)} className="after:absolute after:inset-0 hover:text-primary">{plan.name}</Link></h3>
                  <p className="text-muted-foreground">{planSize(plan)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {(travel || homeFaqs.length > 0) && (
          <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
            <TravelTimes heading="Getting around" facts={travel?.facts.slice(0, 5) ?? []} />
            <FaqList heading="Common questions" faqs={homeFaqs} />
            {homeFaqs.length > 0 && <p><Link href={paths.faqs!} className="text-primary underline">See all questions</Link></p>}
          </div>
        )}
      </div>
    </div>
  );
}
