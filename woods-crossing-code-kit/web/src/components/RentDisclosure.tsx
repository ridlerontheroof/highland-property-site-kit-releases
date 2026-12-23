import { Link } from "wouter";
import { siteFacts } from "../data/generated";

/** Shown next to every rent, so a required monthly charge is never left out. */
export function RentDisclosure({ beds }: { beds: number | null }) {
  if (!siteFacts.paths.fees) return null;
  const disclosure = siteFacts.rentDisclosures[String(beds)];
  return (
    <p className="text-sm text-muted-foreground" data-testid="rent-disclosure">
      {disclosure && <>{disclosure} </>}
      <Link href={siteFacts.paths.fees} className="text-primary underline">See all fees</Link>
    </p>
  );
}
