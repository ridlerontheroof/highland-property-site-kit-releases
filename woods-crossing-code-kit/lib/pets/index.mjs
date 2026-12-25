/**
 * Pet policy for /pet-policy, metadata, FAQs, JSON-LD and the AI-readable
 * files. Illinois sites use the standard policy below (STD-2026-6). Sites in
 * other states supply their own approved policy. Pet fees are always property
 * data and are never defaulted.
 */
import { resolvePropertyLocation } from "../jurisdiction/index.mjs";
import { bypassedFees, feeListErrors, formatFeeValue, withPendingFees } from "../fees/index.mjs";

export const ILLINOIS_PET_POLICY = Object.freeze({
  title: "Pet-friendly apartments: all breeds and sizes welcome",
  description: "Cats and dogs of all breeds and sizes are welcome, up to two per apartment. See pet fees, how to register and how assistance animals are handled.",
  headline: "Dogs of every breed and size are welcome",
  intro: "Bring the whole family, big dogs included. We don't set breed or weight limits. You can have up to two cats or dogs per apartment, and we approve pets on their own behavior and records.",
  points: Object.freeze([
    "Dogs of every breed and size are welcome, with no breed limits and no weight limits.",
    "Up to two pets per apartment in total (cats and dogs combined), unless management approves more in writing.",
    "Every pet must be registered and approved in writing before coming onto the property. Approval looks at the individual animal's own record, never its breed or weight.",
    "Pets must have current vaccinations as required by law and a city license where required by your city.",
    "Keep pets leashed in shared common areas except designated off-leash areas, clean up right away, keep noise reasonable, and pay actual damage beyond ordinary wear and tear.",
    "Incidents are investigated and decided on documented facts.",
    "Assistance animals (service animals and approved emotional support animals) are not pets: pet fees, pet rent, pet deposits, the two-pet limit, and breed or weight limits do not apply. They are handled through a separate accommodation process.",
  ]),
  faqs: Object.freeze([
    { question: "Do you limit dogs by breed or weight?", answer: "No. Dogs of all breeds and sizes are welcome. Each pet needs written approval before it moves in, and we look at that animal's own history." },
    { question: "How many pets can I have?", answer: "Up to two per apartment." },
    { question: "What do I need to register a pet?", answer: "A photo, proof of current rabies vaccination and a city license where your city requires one. Register before you bring a pet onto the property." },
    { question: "Are assistance animals treated as pets?", answer: "No. Service animals and emotional support animals approved as an accommodation aren't pets. Pet fees, pet rent and the two-pet limit don't apply." },
    { question: "What are the rules once we move in?", answer: "Keep pets leashed in shared areas, clean up right away and keep noise reasonable. If a pet bites or threatens someone, we look into what happened and work from the facts." },
  ]),
});

export const ASSISTANCE_ANIMAL_NOTE = "Assistance animals (service animals and approved emotional support animals) are not pets, so pet fees, pet rent and pet deposits do not apply to them.";

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const textList = (value) => (Array.isArray(value) ? value.filter(isText).map((entry) => entry.trim()) : []);

function customPolicyErrors(policy) {
  if (!policy || typeof policy !== "object") return ["pets.policy is required outside Illinois; the kit has no default policy for other states"];
  const errors = [];
  if (typeof policy.accepted !== "boolean") errors.push("pets.policy.accepted must be true or false");
  for (const key of ["title", "description", "headline", "intro"]) if (!isText(policy[key])) errors.push(`pets.policy.${key} is required`);
  if (!textList(policy.points).length) errors.push("pets.policy.points needs at least one rule");
  if (!Array.isArray(policy.faqs) || policy.faqs.some((faq) => !isText(faq?.question) || !isText(faq?.answer))) errors.push("pets.policy.faqs must be a list of question/answer pairs");
  return errors;
}

export function petPolicyErrors({ config, content, today }) {
  const { pets } = content;
  const bypasses = bypassedFees(content.fees, { slug: config.property.slug, today });
  if (!pets || typeof pets !== "object") return ["pet facts are missing; the kit has no default pet fees"];
  const illinois = resolvePropertyLocation(config).regionCode === "IL";
  const errors = [];
  if (illinois && pets.policy !== undefined) errors.push("pets.policy must be left out in Illinois, where the standard policy applies");
  if (!illinois) errors.push(...customPolicyErrors(pets.policy));
  if (illinois || pets.policy?.accepted) errors.push(...feeListErrors(pets.fees, "pets", bypasses));
  if (pets.cityLicense !== undefined && (pets.cityLicense.verified !== true || !isText(pets.cityLicense.text))) errors.push("pets.cityLicense may appear only with verified text");
  return errors;
}

export function buildPetPolicy({ config, content, today }) {
  const errors = petPolicyErrors({ config, content, today });
  if (errors.length) throw new Error(`Pet policy is not complete for ${config.property?.name}:\n- ${errors.join("\n- ")}`);
  const { pets } = content;
  const illinois = resolvePropertyLocation(config).regionCode === "IL";
  const policy = illinois ? { accepted: true, ...ILLINOIS_PET_POLICY } : pets.policy;
  const feeLines = policy.accepted
    ? withPendingFees(pets.fees, "pets", bypassedFees(content.fees, { slug: config.property.slug, today })).map((item) => ({ id: item.id, label: item.label.trim(), value: formatFeeValue(item), note: isText(item.note) ? item.note.trim() : null }))
    : [];
  return {
    standard: illinois ? "STD-2026-6" : null,
    accepted: policy.accepted,
    title: policy.title,
    description: policy.description,
    headline: policy.headline,
    intro: policy.intro,
    points: [...policy.points],
    faqs: policy.faqs.map(({ question, answer }) => ({ question, answer })),
    feeLines,
    assistanceAnimalNote: ASSISTANCE_ANIMAL_NOTE,
    cityLicense: pets.cityLicense?.text?.trim() ?? null,
    dogAmenities: textList(pets.dogAmenities),
    offLeashAreas: textList(pets.offLeashAreas),
  };
}
