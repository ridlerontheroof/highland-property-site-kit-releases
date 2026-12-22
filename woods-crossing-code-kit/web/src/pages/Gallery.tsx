import { PageHeader } from "../components/PageHeader";
import { config, verifiedContent } from "../data/generated";

export default function Gallery() {
  return (
    <div className="py-24 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <PageHeader title="Photo Gallery">Photos of {config.property.name}.</PageHeader>
      <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
        {verifiedContent.gallery.map((image) => (
          <figure key={image.src} className="break-inside-avoid overflow-hidden rounded-sm bg-secondary/20">
            <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" className="w-full h-auto object-cover" />
          </figure>
        ))}
      </div>
    </div>
  );
}
