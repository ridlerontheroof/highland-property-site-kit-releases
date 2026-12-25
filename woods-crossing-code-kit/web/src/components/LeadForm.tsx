import { type ReactNode, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { config, siteFacts } from "../data/generated";
import { getVisitSource, trackFormError, trackLead } from "../lib/analytics";
import { apiBase } from "../lib/availability";
import { telHref } from "../lib/format";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const { nap, property } = config, { motion, paths } = siteFacts;

// Zod otherwise tests whether it may run generated code, which the site's security policy reports as a violation.
z.config({ jitless: true });
const schema = z.object({
  type: z.enum(["contact", "tour", "apply"]),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().refine((value) => /^\d{10,15}$/.test(value.replace(/\D/g, "")), "Enter a phone number with the area code"),
  message: z.string().optional(),
  xh_note: z.string().optional(),
});
export type LeadValues = z.infer<typeof schema>;
/** The form values with the visit source and how long the visitor took, which the server uses to turn bots away. */
export type LeadPayload = LeadValues & { source?: string; elapsedMs?: number };

export class RequestError extends Error {
  constructor(readonly status: number, readonly body: Record<string, unknown>) { super(`request failed with ${status}`); }
}

export async function postJson(path: string, body: object) {
  const response = await fetch(`${apiBase}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new RequestError(response.status, result);
  return result;
}

export const sendLead = (payload: object) => postJson("/api/leads", payload);

interface Props {
  type: LeadValues["type"];
  submitLabel: string;
  /** Returns the message to show once the request is in. */
  send: (payload: LeadPayload) => Promise<string>;
  initialMessage?: string;
  chooseType?: boolean;
  /** Instant booking: no request-form wording and no message box. */
  booking?: boolean;
  submitDisabled?: boolean;
  /** A message after which the form is not offered again, such as a booking still being checked. */
  finalMessage?: string;
  /** Extra fields above the contact details, such as a tour time. */
  children?: ReactNode;
}

const TEXT_FIELDS = [["firstName", "First Name", "text", "given-name"], ["lastName", "Last Name", "text", "family-name"], ["email", "Email", "email", "email"], ["phone", "Phone", "tel", "tel"]] as const;

export function LeadForm({ type, submitLabel, send, initialMessage = "", chooseType, booking, submitDisabled, finalMessage, children }: Props) {
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const firstInputAt = useRef<number | null>(null);
  const form = useForm<LeadValues>({
    resolver: zodResolver(schema),
    values: { type, firstName: "", lastName: "", email: "", phone: "", message: initialMessage, xh_note: "" },
    resetOptions: { keepDirtyValues: true },
  });
  const { errors } = form.formState;

  const mutation = useMutation({
    mutationFn: (values: LeadValues) => send({
      ...values,
      source: getVisitSource(),
      ...(firstInputAt.current ? { elapsedMs: Date.now() - firstInputAt.current } : {}),
    }),
    onSuccess: (message, values) => {
      setConfirmation(message);
      form.reset();
      firstInputAt.current = null;
      trackLead(values.type);
    },
    onError: (error, values) => trackFormError(values.type, error instanceof RequestError ? "server" : "network"),
  });

  if (confirmation) {
    return (
      <div className="p-12 border bg-primary/5 text-center rounded-sm" role="status">
        <h2 className="text-2xl font-serif text-primary mb-4">Thank You</h2>
        <p className="text-muted-foreground">{confirmation}</p>
        {confirmation !== finalMessage && <Button onClick={() => setConfirmation(null)} variant="outline" className="mt-8">{booking ? "Book Another Tour" : "Send Another Request"}</Button>}
      </div>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit((values) => mutation.mutate(values), () => trackFormError(form.getValues("type"), "validation"))}
      onInput={() => { firstInputAt.current ??= Date.now(); }}
      className="space-y-8"
      noValidate
    >
      {/* People never see this field; bots fill it in. */}
      <div style={{ position: "fixed", left: "-10000px", top: 0, width: "1px", height: "1px", overflow: "hidden" }} aria-hidden="true">
        <input id="xh_note" type="text" tabIndex={-1} autoComplete="off" {...form.register("xh_note")} />
      </div>

      {children}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {TEXT_FIELDS.map(([name, label, inputType, autoComplete]) => (
          <div key={name} className="space-y-3">
            <Label htmlFor={name}>{label}</Label>
            <Input id={name} type={inputType} autoComplete={autoComplete} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} {...form.register(name)} data-testid={`input-${name}`} />
            {errors[name] && <p id={`${name}-error`} className="text-sm text-destructive">{errors[name].message}</p>}
          </div>
        ))}
      </div>

      {chooseType && (
        <div className="space-y-3">
          <Label htmlFor="type">Inquiry Type</Label>
          <select id="type" className="flex h-11 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" data-testid="select-inquiry-type" {...form.register("type")}>
            <option value="contact">General Inquiry</option>
            <option value="tour">Schedule a Tour</option>
            <option value="apply">Application Question</option>
          </select>
        </div>
      )}

      {!booking && (
        <div className="space-y-3">
          <Label htmlFor="message">Message (Optional)</Label>
          <Textarea id="message" rows={5} {...form.register("message")} data-testid="input-message" />
        </div>
      )}

      <p className="text-sm text-muted-foreground" data-testid="text-consent">
        By sending this form, you agree that {property.name} may call, text or email you about your {booking ? "tour" : "request"}. Agreeing is not a condition of renting. Message and data rates may apply. Reply STOP to stop texts. See our{" "}
        <a href={`${paths.privacy}#sms-terms`} className="text-primary underline">SMS terms</a>.
      </p>

      <Button type="submit" size="lg" className={`w-full md:w-auto ${motion.buttonProgress ? "button-progress" : ""}`} disabled={mutation.isPending || submitDisabled} aria-busy={mutation.isPending} data-testid="button-submit-lead">
        {mutation.isPending ? "Sending..." : submitLabel}
      </Button>

      {mutation.isError && (
        <p className="text-sm text-destructive" role="alert">
          Something went wrong and your {booking ? "tour was not booked" : "request was not sent"}. Please try again or call <a href={telHref(nap.phone)} className="underline">{nap.phoneDisplay ?? nap.phone}</a>.
        </p>
      )}
    </form>
  );
}
