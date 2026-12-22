import { Check } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { config, verifiedContent } from "../data/generated";

export default function Amenities() {
  return (
    <div className="py-24 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <PageHeader title="Amenities">What comes with living at {config.property.name}.</PageHeader>
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {verifiedContent.amenities.map((amenity) => (
          <li key={amenity.title} className="p-8 border bg-card rounded-sm">
            <div className="w-12 h-12 bg-secondary/50 rounded-full flex items-center justify-center mb-6 text-primary">
              <Check size={24} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2 className="text-xl font-serif mb-3 text-foreground">{amenity.title}</h2>
            <p className="text-muted-foreground leading-relaxed">{amenity.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
