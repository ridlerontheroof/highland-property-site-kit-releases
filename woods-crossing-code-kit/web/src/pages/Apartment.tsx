import { useEffect } from "react";
import { Link, useParams } from "wouter";
import { apartmentAnswer } from "../../../lib/live-pages.mjs";
import { PageHeader } from "../components/PageHeader";
import { PriceFootnote } from "../components/Prices";
import { RentDisclosure } from "../components/RentDisclosure";
import { ListUpdated, ScreeningNotice, UnitList } from "../components/UnitList";
import { config, siteFacts } from "../data/generated";
import { useApartment } from "../lib/availability";
import { planSize } from "../lib/format";

const { paths } = siteFacts;

/** One listed apartment. The server redirects an unlisted one before this is drawn. */
export default function Apartment() {
  const { unit: name = "" } = useParams<{ unit: string }>();
  const { data, isLoading } = useApartment(decodeURIComponent(name));
  const listed = data?.state === "listed" ? data : null;

  // A link inside the site does not ask the server, so the same move happens here.
  const moved = data?.state === "not-listed" ? apartmentAnswer(data, { unitsPath: paths.availableUnits!, floorPlansPath: paths.floorPlans! }).location : undefined;
  useEffect(() => { if (moved) window.location.replace(moved); }, [moved]);

  return (
    <div className="py-24 px-4 md:px-8 max-w-5xl mx-auto w-full">
      <PageHeader title={`Apartment ${decodeURIComponent(name)}`}>At {config.property.name}.</PageHeader>
      <ScreeningNotice />
      {isLoading && <p role="status" className="text-muted-foreground">Checking this apartment...</p>}
      {(data?.state === "unavailable" || data?.state === "unknown") && (
        <p className="text-muted-foreground" data-testid="apartment-unavailable">
          {data.state === "unknown" ? "There is no apartment with this number." : "We can't show this apartment right now. This does not mean that it is taken."} <Link href={paths.contact!} className="text-primary underline">Contact the leasing office</Link>.
        </p>
      )}
      {listed && (
        <>
          <section className="border rounded-sm bg-card" aria-label="Apartment">
            <UnitList
              units={[listed.unit]}
              isLoading={false}
              error={null}
              emptyText=""
              details={(unit) => (
                <>
                  <p className="text-muted-foreground">{planSize({ beds: unit.bedrooms, baths: unit.bathrooms, sqft: unit.sqft })}</p>
                  <RentDisclosure beds={unit.bedrooms} />
                </>
              )}
            />
          </section>
          <PriceFootnote checkedOn={typeof listed.unit.rent === "number" ? listed.updatedAt : null} />
          <ListUpdated updatedAt={listed.updatedAt} />
        </>
      )}
      <p className="mt-8"><Link href={paths.availableUnits!} className="text-primary underline">See all available apartments</Link></p>
    </div>
  );
}
