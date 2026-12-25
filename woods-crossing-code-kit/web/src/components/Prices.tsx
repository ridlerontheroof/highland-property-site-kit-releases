import { dayAt, priceFootnote, type StartingPrice as Price, startingPrices } from "../../../lib/prices/index.mjs";
import { Link } from "wouter";
import { config, siteFacts, verifiedContent } from "../data/generated";
import type { FloorPlan } from "../data/siteTypes";
import type { AvailabilityPayload } from "../lib/availability";

export const pricesFor = (plans: FloorPlan[], live: AvailabilityPayload | undefined) =>
  startingPrices({ plans, live, interim: verifiedContent.interimPrices, today: dayAt(config.nap.timezone), timeZone: config.nap.timezone });

/** Either the price or the waiting text, never both. */
export function StartingPrice({ price, fallback }: { price: Price | null | undefined; fallback?: string }) {
  if (price) return <p className="text-muted-foreground" data-testid="starting-price">From ${price.amount.toLocaleString("en-US")}* per month.</p>;
  return fallback ? <p className="text-muted-foreground">{fallback}</p> : null;
}

/** One footnote for every asterisk on the page. */
export function PriceFootnote({ checkedOn }: { checkedOn: string | null | undefined }) {
  if (!checkedOn) return null;
  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground" data-testid="price-footnote">{priceFootnote(checkedOn, config.nap.timezone)}</p>
      <PendingFeeNote />
    </>
  );
}

/** Beside any rent shown while the owner's fee bypass is in force. */
export function PendingFeeNote() {
  const { feesPending, paths } = siteFacts;
  if (!feesPending.length || !paths.fees) return null;
  return (
    <p className="mt-2 text-sm text-muted-foreground" data-testid="fee-pending-note">
      A fee is being confirmed ({feesPending.join(", ")}). See the <Link href={paths.fees} className="text-primary underline">fee list</Link>.
    </p>
  );
}
