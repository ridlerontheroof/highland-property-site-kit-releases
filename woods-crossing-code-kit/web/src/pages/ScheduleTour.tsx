import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type LeadPayload, LeadForm, postJson, RequestError, sendLead } from "../components/LeadForm";
import { PageHeader } from "../components/PageHeader";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { config, siteFacts } from "../data/generated";
import { apiBase, useApartment, useAvailability } from "../lib/availability";
import { BEING_CHECKED, bookTour } from "../lib/tourBooking";

/** The server books this reserved name against the property's hidden Tour unit. */
const TOUR_UNIT = "TOUR";
const SELECT = "flex h-11 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

interface Slot { time: string; agentId: number }
interface Day { date: string; slots: Slot[] }

/** AppFolio times are "YYYY/MM/DD HH:mm" on the property's clock, so they are shown as written. */
const asUtc = (time: string) => new Date(`${time.replaceAll("/", "-").replace(" ", "T")}${time.includes(" ") ? ":00" : "T00:00:00"}Z`);
const dayLabel = (date: string) => asUtc(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const timeLabel = (time: string) => asUtc(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

/** Apartment first, then a live time, then the visitor's details (KP-47). */
export default function ScheduleTour() {
  const [unit, setUnit] = useState("");
  const [slotTime, setSlotTime] = useState("");
  const [date, setDate] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const attempt = useRef({ of: "", key: "" });

  const availability = useAvailability();
  const apartments = [
    ...(availability.data?.units ?? []).filter((entry) => entry.listingUrl).map((entry) => ({ value: entry.unit, label: `Apartment ${entry.unit}` })),
    ...(siteFacts.hasTourUnit ? [{ value: TOUR_UNIT, label: "No specific apartment" }] : []),
  ];
  const only = !availability.isLoading && apartments.length === 1 ? apartments[0].value : "";
  useEffect(() => { if (only) setUnit(only); }, [only]);

  // Choosing an apartment reads it again, so a rented one is not booked.
  const opened = useApartment(unit === TOUR_UNIT ? "" : unit);
  const gone = opened.data && (opened.data.state === "not-listed" || opened.data.state === "unknown") ? opened.data.name : "";
  useEffect(() => {
    if (!gone || gone !== unit) return;
    setUnit(""); setDate(""); setSlotTime("");
    setNotice(`Apartment ${gone} is no longer listed. Please choose another one.`);
    void availability.refetch();
  }, [gone, unit]);

  const { data: days = [], isLoading, refetch } = useQuery<Day[]>({
    queryKey: ["tour-slots", unit],
    enabled: Boolean(unit),
    queryFn: async () => {
      const response = await fetch(`${apiBase}/api/showings/slots?unit=${encodeURIComponent(unit)}`);
      if (!response.ok) throw new Error("tour times are not available");
      return ((await response.json()) as { days: Day[] }).days.filter((day) => day.slots.length > 0);
    },
    retry: 1,
  });
  const slots = days.find((day) => day.date === date)?.slots ?? [];
  const slot = slots.find((entry) => entry.time === slotTime);
  /** No apartment to choose, or no open times for the one chosen: the leasing office arranges it. */
  const byRequest = !availability.isLoading && (apartments.length === 0 || (Boolean(unit) && !isLoading && days.length === 0));

  /** The leasing inbox takes every request that could not be booked, so none is lost. */
  async function request(payload: LeadPayload, wanted: string) {
    await sendLead({ ...payload, ...(wanted ? { preferredDate: wanted } : {}) });
    return "We received your tour request. The leasing office will contact you to confirm a time.";
  }

  async function book(payload: LeadPayload, chosen: Slot) {
    const wanted = `${dayLabel(chosen.time.slice(0, 10))} at ${timeLabel(chosen.time)}`;
    const of = JSON.stringify([unit, chosen.time, chosen.agentId, payload.email.trim().toLowerCase(), payload.phone.replace(/\D/g, "")]);
    if (attempt.current.of !== of) attempt.current = { of, key: crypto.randomUUID() };
    const outcome = await bookTour({ post: postJson, payload, unit, slot: chosen, requestKey: attempt.current.key });
    if (outcome === "booked") return `Your tour is booked for ${wanted}.`;
    if (outcome === "preview") return "This is a test site. No tour was booked.";
    if (outcome === "checking") return BEING_CHECKED;
    attempt.current = { of: "", key: "" };
    if (outcome === "slot_taken") {
      setSlotTime("");
      setNotice("Someone just booked that time. Please choose another one.");
      await refetch();
      throw new RequestError(409, { error: "slot_taken" });
    }
    return request(payload, wanted);
  }

  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Schedule a Tour">See {config.property.name} in person.{siteFacts.officeHours && ` The office is open ${siteFacts.officeHours}.`}</PageHeader>
      <LeadForm
        type="tour"
        booking={!byRequest}
        submitDisabled={!byRequest && !slot}
        finalMessage={BEING_CHECKED}
        submitLabel={byRequest ? "Request a Tour" : "Book This Tour"}
        send={(payload) => { setNotice(null); return slot ? book(payload, slot) : request(payload, preferredDate); }}
      >
        {notice && <p role="alert" className="text-destructive">{notice}</p>}
        {availability.isLoading && <p role="status" className="text-muted-foreground">Checking apartments...</p>}
        {apartments.length > 0 && (
          <div className="space-y-3">
            <Label htmlFor="tour-unit">Apartment</Label>
            <select id="tour-unit" className={SELECT} value={unit} onChange={(event) => { setUnit(event.target.value); setDate(""); setSlotTime(""); }}>
              <option value="">Choose an apartment</option>
              {apartments.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
            </select>
          </div>
        )}
        {unit && isLoading && <p role="status" className="text-muted-foreground">Checking open tour times...</p>}
        {byRequest ? (
          <div className="space-y-3">
            <Label htmlFor="preferred-date">Preferred day (Optional)</Label>
            <Input id="preferred-date" type="date" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <Label htmlFor="tour-date">Day</Label>
              <select id="tour-date" className={SELECT} value={date} disabled={!days.length} onChange={(event) => { setDate(event.target.value); setSlotTime(""); }}>
                <option value="">Choose a day</option>
                {days.map((day) => <option key={day.date} value={day.date}>{dayLabel(day.date)}</option>)}
              </select>
            </div>
            <div className="space-y-3">
              <Label htmlFor="tour-time">Time</Label>
              <select id="tour-time" className={SELECT} value={slotTime} disabled={!date} onChange={(event) => setSlotTime(event.target.value)}>
                <option value="">Choose a time</option>
                {slots.map((entry) => <option key={`${entry.time}-${entry.agentId}`} value={entry.time}>{timeLabel(entry.time)}</option>)}
              </select>
            </div>
          </div>
        )}
      </LeadForm>
    </div>
  );
}
