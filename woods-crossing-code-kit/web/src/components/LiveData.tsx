import { createContext, type ReactNode, useContext, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { apartmentKey, type ApartmentState, AVAILABILITY_KEY, type AvailabilityPayload } from "../lib/availability";

export type { ApartmentState };

/**
 * What the static server knew when it sent the page: the live list, null when
 * it could not read one, or undefined on a page that has no list in it.
 */
export type LiveList = AvailabilityPayload | null | undefined;

const ListMissing = createContext(false);
/** True when the page arrived without a list because it could not be read. */
export const useListMissing = () => useContext(ListMissing);

export function LiveData({ live, apartment, children }: { live: LiveList; apartment?: ApartmentState; children: ReactNode }) {
  const [client] = useState(() => {
    const created = new QueryClient();
    if (live) created.setQueryData(AVAILABILITY_KEY, live);
    if (apartment) created.setQueryData(apartmentKey(apartment.name), apartment);
    return created;
  });
  return (
    <QueryClientProvider client={client}>
      <ListMissing.Provider value={live === null}>{children}</ListMissing.Provider>
    </QueryClientProvider>
  );
}
