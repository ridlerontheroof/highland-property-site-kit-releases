import { createContext, type ReactNode, useContext, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AVAILABILITY_KEY, type AvailabilityPayload } from "../lib/availability";

/**
 * What the static server knew when it sent the page: the live list, null when
 * it could not read one, or undefined on a page that has no list in it.
 */
export type LiveList = AvailabilityPayload | null | undefined;

const ListMissing = createContext(false);
/** True when the page arrived without a list because it could not be read. */
export const useListMissing = () => useContext(ListMissing);

export function LiveData({ live, children }: { live: LiveList; children: ReactNode }) {
  const [client] = useState(() => {
    const created = new QueryClient();
    if (live) created.setQueryData(AVAILABILITY_KEY, live);
    return created;
  });
  return (
    <QueryClientProvider client={client}>
      <ListMissing.Provider value={live === null}>{children}</ListMissing.Provider>
    </QueryClientProvider>
  );
}
