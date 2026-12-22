/**
 * Fee schedule for /fees, rent disclosures, /pet-policy and the AI-readable
 * files. Every amount is reviewed property data from the content manifest.
 * A missing charge stops the build: the kit never supplies or guesses one. A
 * charge that a property does not make is written down as 0 or as text.
 */

export const REQUIRED_FEE_IDS = Object.freeze({
  monthly: [],
  moveIn: ["security-deposit", "application-fee", "admin-fee"],
  parkingStorage: ["parking", "storage"],
  insurance: ["renters-insurance"],
  pets: ["pet-fee", "pet-rent", "pet-deposit"],
});

const isText = (value) => typeof value === "string" && value.trim().length > 0;

export function formatMoney(amount) {
  return `$${amount.toLocaleString("en-US", Number.isInteger(amount) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const BEDROOM_WORDS = ["studio", "one-bedroom", "two-bedroom", "three-bedroom", "four-bedroom", "five-bedroom"];
export const bedroomLabel = (count) => BEDROOM_WORDS[count] ?? `${count}-bedroom`;

function joinWords(words, conjunction = "and") {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} ${conjunction} ${words.at(-1)}`;
}

/** Return a list of problems with one fee item (empty when valid). */
export function feeItemErrors(item, where) {
  const at = `${where}${item?.id ? ` "${item.id}"` : ""}`;
  const errors = [];
  if (!item || typeof item !== "object") return [`${where} must be an object`];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id || "")) errors.push(`${at} needs a kebab-case id`);
  if (!isText(item.label)) errors.push(`${at} needs a label`);
  const hasAmounts = item.amounts !== undefined, hasText = item.text !== undefined;
  if (hasAmounts === hasText) errors.push(`${at} needs either amounts or text, not both and not neither`);
  if (hasText && !isText(item.text)) errors.push(`${at} text is empty`);
  if (hasAmounts) {
    if (!Array.isArray(item.amounts) || item.amounts.length === 0) errors.push(`${at} amounts are missing`);
    else for (const entry of item.amounts) {
      if (typeof entry?.amount !== "number" || !Number.isFinite(entry.amount) || entry.amount < 0) errors.push(`${at} amount must be a number of dollars, zero or more`);
      if (entry?.per !== undefined && entry?.for !== undefined) errors.push(`${at} amount takes "per" or "for", not both`);
      if (entry?.bedrooms !== undefined && (!Array.isArray(entry.bedrooms) || !entry.bedrooms.length || entry.bedrooms.some((n) => !Number.isInteger(n) || n < 0))) errors.push(`${at} bedrooms must list whole numbers`);
    }
  }
  if (item.requiredWithRent && (!hasAmounts || !isText(item.shortLabel))) errors.push(`${at} is required with rent, so it needs amounts and a shortLabel such as "utility fee"`);
  return errors;
}

export function feeListErrors(items, group) {
  if (!Array.isArray(items)) return [`fees ${group} must be a list`];
  const errors = items.flatMap((item) => feeItemErrors(item, `fees ${group}`));
  const ids = items.map((item) => item?.id);
  if (new Set(ids).size !== ids.length) errors.push(`fees ${group} ids must be unique`);
  for (const id of REQUIRED_FEE_IDS[group]) if (!ids.includes(id)) errors.push(`fees ${group} is missing "${id}"; enter the confirmed amount, 0, or text that says it is not offered`);
  return errors;
}

export function feeScheduleErrors(fees) {
  if (!fees || typeof fees !== "object") return ["the fee schedule is missing; the kit has no default amounts"];
  const errors = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fees.confirmedOn || "") || Number.isNaN(Date.parse(fees.confirmedOn))) errors.push("fees.confirmedOn must be the YYYY-MM-DD date the amounts were confirmed");
  errors.push(...feeListErrors(fees.monthly, "monthly"), ...feeListErrors(fees.moveIn, "moveIn"), ...feeListErrors(fees.parkingStorage, "parkingStorage"), ...feeListErrors(fees.insurance?.items, "insurance"));
  if (Array.isArray(fees.monthly) && fees.monthly.length === 0) errors.push("fees monthly is empty; list each monthly charge, or one item whose text says there are none");
  if (!isText(fees.insurance?.disclosure)) errors.push("fees.insurance.disclosure must hold the approved renter's insurance wording");
  for (const key of ["includedInRent", "residentPaidUtilities"]) {
    if (!Array.isArray(fees[key]) || fees[key].some((entry) => !isText(entry))) errors.push(`fees.${key} must be a list (it may be empty)`);
  }
  if (!isText(fees.pricingRule)) errors.push("fees.pricingRule must say what the advertised rent does and does not include");
  return errors;
}

export function formatFeeValue(item) {
  if (item.text !== undefined) return item.text.trim();
  if (item.amounts.every((entry) => entry.amount === 0)) {
    return item.id === "security-deposit" ? "No security deposit ($0)" : "None ($0)";
  }
  const parts = item.amounts.map((entry) => {
    const basis = entry.per ? ` per ${entry.per}` : entry.for ? ` for ${entry.for}` : "";
    const homes = entry.bedrooms ? ` (${joinWords(entry.bedrooms.map(bedroomLabel))})` : "";
    return `${formatMoney(entry.amount)}${basis}${homes}`;
  });
  const terms = item.refundable === false ? ", non-refundable" : item.refundable === true ? ", refundable" : "";
  return `${parts.join("; ")}${terms}`;
}

const toLine = (item) => ({ id: item.id, label: item.label.trim(), value: formatFeeValue(item), note: isText(item.note) ? item.note.trim() : null });

const article = (amount) => (/^(?:8|11(?:,|$)|18(?:,|$))/.test(amount.toLocaleString("en-US")) ? "an" : "a");

/** "Plus a $100 monthly utility fee." for homes with this many bedrooms, or null. */
export function rentDisclosure(fees, bedrooms) {
  const charges = [];
  for (const item of fees.monthly.filter((entry) => entry.requiredWithRent)) {
    const match = item.amounts.find((entry) => entry.bedrooms?.includes(bedrooms)) ?? item.amounts.find((entry) => !entry.bedrooms);
    if (!match) throw new Error(`Required monthly charge "${item.id}" has no amount for ${bedroomLabel(bedrooms)} homes`);
    if (match.amount > 0) charges.push(`${article(match.amount)} ${formatMoney(match.amount)} monthly ${item.shortLabel.trim()}`);
  }
  return charges.length ? `Plus ${joinWords(charges)}.` : null;
}

export function buildFeeSchedule({ content, pets = null }) {
  const { fees } = content;
  const errors = feeScheduleErrors(fees);
  if (errors.length) throw new Error(`Fee schedule is not complete:\n- ${errors.join("\n- ")}`);
  const line = (items, id) => toLine(items.find((item) => item.id === id));
  const monthly = fees.monthly.map(toLine);
  const moveIn = fees.moveIn.map(toLine);
  const parkingStorage = fees.parkingStorage.map(toLine);
  const insurance = fees.insurance.items.map(toLine);
  const sections = [
    { id: "every-month", heading: "Every month", lines: monthly, note: null },
    { id: "move-in", heading: "One time, to apply and move in", lines: moveIn, note: null },
    { id: "parking-storage", heading: "Parking and storage", lines: parkingStorage, note: null },
    ...(pets?.accepted ? [{ id: "pets", heading: "Pets", lines: pets.feeLines, note: pets.assistanceAnimalNote }] : []),
    { id: "insurance", heading: "Renter's insurance", lines: insurance, note: fees.insurance.disclosure.trim() },
  ];
  const say = (lines) => lines.map(({ label, value, note }) => `${label}: ${value}.${note ? ` ${note}` : ""}`).join(" ");
  const faqs = [
    { question: "What do I pay each month besides rent?", answer: say(monthly) },
    { question: "How much is the security deposit?", answer: say([line(fees.moveIn, "security-deposit")]) },
    { question: "What does it cost to apply and move in?", answer: say(moveIn.filter(({ id }) => id !== "security-deposit")) },
    ...(pets?.accepted ? [{ question: "What are the pet fees?", answer: `${say(pets.feeLines)} ${pets.assistanceAnimalNote}` }] : []),
  ];
  return {
    confirmedOn: fees.confirmedOn,
    pricingRule: fees.pricingRule.trim(),
    sections,
    includedInRent: fees.includedInRent.map((entry) => entry.trim()),
    residentPaidUtilities: fees.residentPaidUtilities.map((entry) => entry.trim()),
    faqs,
  };
}
