import { useEffect, useState } from "react";
import { Link } from "wouter";
import { LeadForm, sendLead } from "../components/LeadForm";
import { PageHeader } from "../components/PageHeader";
import { config, siteFacts } from "../data/generated";
import { telHref } from "../lib/format";

const { nap } = config;

export default function Contact() {
  // Set after the first render, so it matches the page the server sent.
  const [unit, setUnit] = useState<string | null>(null);
  useEffect(() => setUnit(new URLSearchParams(window.location.search).get("unit")?.slice(0, 60) || null), []);

  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Contact Us">Schedule a tour, join the waitlist or ask a question.</PageHeader>
      <div className="mb-12 space-y-2 text-muted-foreground">
        <p>Call <a href={telHref(nap.phone)} className="text-primary underline">{nap.phoneDisplay ?? nap.phone}</a></p>
        {siteFacts.officeHours && <p>Office hours: {siteFacts.officeHours}</p>}
        {siteFacts.paths.residents && <p>Already live here? Go to the <Link href={siteFacts.paths.residents} className="text-primary underline">Residents page</Link> to pay rent or request maintenance.</p>}
      </div>
      <LeadForm
        type={unit ? "apply" : "contact"}
        chooseType
        initialMessage={unit ? `I am interested in apartment ${unit}.` : ""}
        submitLabel="Submit Inquiry"
        send={async (payload) => {
          await sendLead({ ...payload, ...(unit ? { unit } : {}) });
          return "We received your request. The leasing office will contact you soon.";
        }}
      />
    </div>
  );
}
