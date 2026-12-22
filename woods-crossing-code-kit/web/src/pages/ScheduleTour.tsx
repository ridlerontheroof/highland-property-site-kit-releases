import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { type LeadPayload, LeadForm, postJson, RequestError, sendLead } from "../components/LeadForm";
import { PageHeader } from "../components/PageHeader";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { config, siteFacts } from "../data/generated";
import { apiBase } from "../lib/availability";

/** The server books this reserved name against the property's hidden Tour unit. */
const TOUR_UNIT = "TOUR";
const SELECT = "flex h-11 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

interface Slot { time: string; agentId: number }
interface Day { date: string; slots: Slot[] }

/** AppFolio times are "YYYY/MM/DD HH:mm" on the property's clock, so they are shown as written. */
const asUtc = (time: string) => new Date(`${time.replaceAll("/", "-").replace(" ", "T")}${time.includes(" ") ? ":00" : "T00:00:00"}Z`);
const dayLabel = (date: string) => asUtc(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const timeLabel = (time: string) => asUtc(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

export default function ScheduleTour() {
  const [slotTime, setSlotTime] = useState("");
  const [date, setDate] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const { data: days = [], isLoading, refetch } = useQuery<Day[]>({
    queryKey: ["tour-slots"],
    queryFn: async () => {
      const response = await fetch(`${apiBase}/api/showings/slots?unit=${TOUR_UNIT}`);
      if (!response.ok) throw new Error("tour times are not available");
      return ((await response.json()) as { days: Day[] }).days.filter((day) => day.slots.length > 0);
    },
    retry: 1,
  });
  const slots = days.find((day) => day.date === date)?.slots ?? [];
  const slot = slots.find((entry) => entry.time === slotTime);

  /** The leasing inbox takes every request that could not be booked, so none is lost. */
  async function request(payload: LeadPayload, wanted: string) {
    await sendLead({ ...payload, ...(wanted ? { preferredDate: wanted } : {}) });
    return "We received your tour request. The leasing office will contact you to confirm a time.";
  }

  async function book(payload: LeadPayload, chosen: Slot) {
    const { type: _type, message: _message, ...contact } = payload;
    const wanted = `${dayLabel(chosen.time.slice(0, 10))} at ${timeLabel(chosen.time)}`;
    try {
      const { guestCardId, jwt } = await postJson("/api/showings/contact", { ...contact, unit: TOUR_UNIT });
      const { firstName, lastName, email } = payload;
      await postJson("/api/showings/book", { unit: TOUR_UNIT, guestCardId, jwt, slotTime: chosen.time, agentId: chosen.agentId, firstName, lastName, email });
      return `Your tour is booked for ${wanted}.`;
    } catch (error) {
      if (error instanceof RequestError && error.body.error === "slot_taken") {
        setSlotTime("");
        setNotice("Someone just booked that time. Please choose another one.");
        await refetch();
        throw error;
      }
      return request(payload, wanted);
    }
  }

  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Schedule a Tour">See {config.property.name} in person.{siteFacts.officeHours && ` The office is open ${siteFacts.officeHours}.`}</PageHeader>
      <LeadForm
        type="tour"
        submitLabel={slot ? "Book This Tour" : "Request a Tour"}
        send={(payload) => { setNotice(null); return slot ? book(payload, slot) : request(payload, date ? dayLabel(date) : preferredDate); }}
      >
        {notice && <p role="alert" className="text-destructive">{notice}</p>}
        {isLoading && <p role="status" className="text-muted-foreground">Checking open tour times...</p>}
        {days.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <Label htmlFor="tour-date">Day</Label>
              <select id="tour-date" className={SELECT} value={date} onChange={(event) => { setDate(event.target.value); setSlotTime(""); }}>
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
        ) : !isLoading && (
          <div className="space-y-3">
            <Label htmlFor="preferred-date">Preferred day (Optional)</Label>
            <Input id="preferred-date" type="date" value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} />
          </div>
        )}
      </LeadForm>
    </div>
  );
}
