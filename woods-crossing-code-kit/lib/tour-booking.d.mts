export const BEING_CHECKED: string;
export function bookTour(input: {
  post: (path: string, body: object) => Promise<any>;
  payload: { type: string; message?: string; firstName: string; lastName: string; email: string; phone: string };
  unit: string;
  slot: { time: string; agentId: number };
  requestKey: string;
}): Promise<"booked" | "checking" | "preview" | "slot_taken" | "not_booked">;
