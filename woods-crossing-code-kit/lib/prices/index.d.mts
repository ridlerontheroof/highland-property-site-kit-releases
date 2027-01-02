export interface InterimPrices { checkedOn: string; expiresOn: string; plans: Record<string, number> }
export interface StartingPrice { amount: number; interim: boolean }
export function dayAt(timeZone: string, when?: Date | string | number): string;
export function priceFootnote(when: string, timeZone: string): string;
export function startingPrices(input: {
  plans: Array<{ id: string; beds: number; baths: number; sqft: number }>;
  live: { units: Array<{ bedrooms: number | null; bathrooms: number | null; sqft: number | null; rent: number | null }>; updatedAt: string; interimRetired?: boolean } | null | undefined;
  interim: InterimPrices | undefined;
  today: string;
  timeZone: string;
}): { plans: Record<string, StartingPrice | null>; checkedOn: string | null };
export function quotesRent(text: string): boolean;
