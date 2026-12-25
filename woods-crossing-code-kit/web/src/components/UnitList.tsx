import { type ReactNode } from "react";
import { Link } from "wouter";
import { resolveApply } from "../../../lib/leasing/index.mjs";
import { apartmentPath } from "../../../lib/live-pages.mjs";
import { config, siteFacts } from "../data/generated";
import { type AvailableUnit, availableText } from "../lib/availability";
import { ExternalLink } from "./ExternalLink";
import { useListMissing } from "./LiveData";
import { Button } from "./ui/button";

const { paths, applyUrl, screeningNotice, motion } = siteFacts;

/** Required in some places before a visitor can apply. */
export function ScreeningNotice() {
  if (!screeningNotice) return null;
  const { heading, body, linkHref, linkLabel } = screeningNotice;
  return (
    <aside className="mb-12 rounded-sm border bg-card p-6" data-testid="screening-notice">
      <h2 className="mb-2 text-lg font-medium">{heading}</h2>
      <p className="text-muted-foreground">{body}</p>
      {linkHref && <p className="mt-3"><ExternalLink href={linkHref} className="text-primary underline">{linkLabel}</ExternalLink></p>}
    </aside>
  );
}

/** The apartment's own application, then the property's, then the waitlist form. */
function ApplyButton({ unit }: { unit?: AvailableUnit }) {
  const target = resolveApply({ unitUrl: unit?.listingUrl, applyUrl, contactPath: paths.contact });
  const testId = unit ? `link-apply-${unit.unit}` : `link-apply-${target.kind}`;
  return (
    <Button asChild className="w-full sm:w-auto shrink-0">
      {target.external
        ? <ExternalLink href={target.href} linkType="apply" data-cta-location="unit_list" data-testid={testId}>{target.label}</ExternalLink>
        : <Link href={unit ? `${target.href}?unit=${encodeURIComponent(unit.unit)}` : target.href} data-testid={testId}>{unit ? "Ask About This Home" : target.label}</Link>}
    </Button>
  );
}

function NoUnits({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <div className="p-8 md:p-12 text-center text-muted-foreground" data-testid={testId}>
      <p>{children}</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <ApplyButton />
        {applyUrl && <Button variant="outline" asChild><Link href={paths.contact} data-testid="link-join-waitlist">Join the Waitlist</Link></Button>}
      </div>
    </div>
  );
}

/** When the list was read. The wording of a date differs a little between browsers and the server. */
export function ListUpdated({ updatedAt }: { updatedAt: string | undefined }) {
  if (!updatedAt) return null;
  return (
    <p className="mt-4 text-sm text-muted-foreground" data-testid="list-updated">
      List updated <time dateTime={updatedAt} suppressHydrationWarning>{new Date(updatedAt).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short", timeZone: config.nap.timezone })}</time>.
    </p>
  );
}

interface Props { units: AvailableUnit[]; isLoading: boolean; error: unknown; emptyText: string; details?: (unit: AvailableUnit) => ReactNode }

export function UnitList({ units, isLoading, error, emptyText, details }: Props) {
  const listMissing = useListMissing();
  if (isLoading && !listMissing) {
    return (
      <div className="p-8 md:p-12 text-center text-muted-foreground" role="status">
        Loading live availability...
        {motion.skeletons && <div aria-hidden="true" className="mt-6 space-y-3"><div className="skeleton h-14" /><div className="skeleton h-14" /><div className="skeleton h-14" /></div>}
      </div>
    );
  }
  if (error || isLoading) return <NoUnits testId="unit-list-error">The live list cannot be loaded right now. This does not mean that no apartments are available. Contact the leasing office for current homes.</NoUnits>;
  if (units.length === 0) return <NoUnits testId="empty-units-state">{emptyText}</NoUnits>;
  return (
    <ul className="divide-y">
      {units.map((unit) => (
        <li key={unit.unit} className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6" data-testid={`unit-row-${unit.unit}`}>
          <div>
            <p className="font-medium text-lg mb-1"><a href={apartmentPath(paths.availableUnits!, unit.unit)} className="hover:underline">Apartment {unit.unit}</a></p>
            {details?.(unit)}
            {unit.availableOn && <p className="text-sm text-muted-foreground"><time dateTime={unit.availableOn} suppressHydrationWarning>{availableText(unit.availableOn)}</time></p>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 w-full sm:w-auto">
            {typeof unit.rent === "number"
              ? <p className="font-serif text-xl tracking-tight whitespace-nowrap" data-testid={`text-unit-rent-${unit.unit}`}>${unit.rent.toLocaleString("en-US")}*</p>
              : <p className="text-muted-foreground">Ask us for the rent</p>}
            <ApplyButton unit={unit} />
          </div>
        </li>
      ))}
    </ul>
  );
}
