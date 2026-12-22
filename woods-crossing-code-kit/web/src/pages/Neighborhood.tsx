import { Link } from "wouter";
import { PageHeader } from "../components/PageHeader";
import { PropertyMap } from "../components/PropertyMap";
import { TravelTimes } from "../components/TravelTimes";
import { config, siteFacts, verifiedContent } from "../data/generated";

const { paths, travel } = siteFacts;

export default function Neighborhood() {
  const photo = verifiedContent.gallery.find((image) => image.category === "Neighborhood" || image.category === "Community");
  return (
    <div className="py-24 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <PageHeader title="Neighborhood">What is around {config.property.name} in {config.nap.locality}.</PageHeader>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 mb-24 items-center">
        {photo && <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} className="w-full h-auto rounded-sm object-cover" />}
        <div className="space-y-8">
          {verifiedContent.neighborhood.map((item) => (
            <section key={item.title} className="pb-8 border-b last:border-0">
              <h2 className="text-2xl font-serif mb-3 text-foreground">{item.title}</h2>
              <p className="text-muted-foreground leading-relaxed">{item.description}</p>
            </section>
          ))}
        </div>
      </div>
      <TravelTimes heading="Transit connections" facts={travel?.transit ?? []} />
      <TravelTimes heading="Within a 20-minute walk" facts={travel?.nearby ?? []} />
      <PropertyMap />
      {paths.neighborhoodGuides && <p><Link href={paths.neighborhoodGuides} className="text-primary underline text-lg">Read the neighborhood guides</Link></p>}
    </div>
  );
}
