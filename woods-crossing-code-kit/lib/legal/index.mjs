/**
 * Default legal pages (KP-36): Privacy Policy with SMS terms and messaging
 * privacy, Terms of Use, and Accessibility Statement.
 *
 * This is Highland's standard wording. The property, vendor and feature values
 * come from the property config. City, county and Illinois wording appears only
 * where that law applies. The
 * pages are drafts until counsel or the owner approves them: a launch needs
 * `legal.status: "approved"` and no open [CONFIRM] item.
 */
import { googleMapsDisclosure, reviewsShown } from "../google-reviews/index.mjs";
import { officeHoursText } from "../hours/index.mjs";

export const LEGAL_REVIEW_STATUSES = Object.freeze(["draft", "pending-legal-review", "approved"]);
/** Owner decision, December 21, 2026: this company owns and manages every property, and both pages name it. */
export const DEFAULT_ENTITY = "Highland Real Estate Partners LLC";
export const SMS_TERMS_ANCHOR = "sms-terms";
export const MESSAGING_PRIVACY_ANCHOR = "messaging-privacy-policy";

const STATE_NAMES = { AZ: "Arizona", IL: "Illinois", UT: "Utah" };

export function resolveLegal({ config, content }) {
  const legal = config.legal ?? {}, features = legal.features ?? {}, vendors = legal.vendors ?? {}, { nap } = config;
  const name = config.property.name;
  return {
    name,
    operator: legal.operatingEntity ?? DEFAULT_ENTITY,
    controller: legal.privacyControllerEntity ?? DEFAULT_ENTITY,
    privacyContact: legal.privacyContactTeam ?? `${name}'s leasing team`,
    domain: new URL(config.identity.canonicalOrigin).host,
    locality: nap.locality,
    state: legal.stateName ?? STATE_NAMES[String(nap.region).toUpperCase()] ?? null,
    illinois: String(nap.region).toUpperCase() === "IL",
    county: legal.countyName ? legal.countyName.replace(/( County)?$/, " County") : null,
    address: `${nap.streetAddress}, ${nap.locality}, ${nap.region} ${nap.postalCode}`,
    email: content.facts?.leasingEmail ?? config.email.leasingInbox,
    phone: nap.phoneDisplay ?? nap.phone,
    hours: officeHoursText({ config, content }),
    status: legal.status ?? "draft",
    effectiveDate: legal.effectiveDate ?? null,
    confirmed: legal.confirmationsResolved === true,
    evanston: legal.jurisdictionDisclosures?.cookCountyEvanston === true,
    maps: config.maps?.enabled === true,
    reviews: reviewsShown(config.reviews),
    googleAds: features.googleAdsEnabled === true,
    clarity: features.clarityEnabled === true,
    ahrefs: features.ahrefsEnabled === true,
    fontVendor: features.typographyVendor ?? null,
    fontPrimary: features.typographyPrimaryFont ?? null,
    fontAccent: features.typographyAccentFont ?? null,
    leasingVendor: vendors.leasing ?? "AppFolio",
    smsVendor: vendors.sms ?? "SimpleVoIP",
    analyticsVendor: vendors.analytics ?? "Google Tag Manager",
    vendorList: vendors.thirdPartyList ?? null,
  };
}

export function legalErrors({ config, content, launching }) {
  const legal = resolveLegal({ config, content }), errors = [];
  if (!LEGAL_REVIEW_STATUSES.includes(legal.status)) errors.push(`legal.status must be one of ${LEGAL_REVIEW_STATUSES.join(", ")}`);
  if (legal.evanston && legal.locality.toLowerCase() !== "evanston") errors.push("legal.jurisdictionDisclosures.cookCountyEvanston applies only to a property in Evanston");
  if (!launching) return errors;
  if (legal.status !== "approved") errors.push(`legal pages have the status "${legal.status}"; complete the legal review and set legal.status to "approved"`);
  if (!legal.confirmed) errors.push("legal pages have open [CONFIRM] items; confirm each with the owner and set legal.confirmationsResolved to true");
  if (!legal.state) errors.push("legal.stateName is required for the governing-law section");
  if (!legal.county) errors.push("legal.countyName is required for the governing-law section");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(legal.effectiveDate ?? "")) errors.push("legal.effectiveDate is required as YYYY-MM-DD");
  return errors;
}

function termsVendors(legal, vendorList) {
  if (legal.vendorList) return vendorList;
  const google = [legal.maps && "maps", legal.reviews && "reviews"].filter(Boolean).join(" and ");
  const parts = [`${legal.leasingVendor} for applications and resident services`, google && `Google Maps for ${google}`, legal.fontVendor && `${legal.fontVendor} for typography`, `${legal.smsVendor} for calls and texts`].filter(Boolean);
  return new Intl.ListFormat("en-US").format(parts);
}

const join = (...parts) => parts.filter(Boolean).join(" ");

function privacySections(legal, vendorList, maps) {
  return [
    { id: "about-this-policy", heading: "About this policy", body: [
      `This Privacy Policy of ${legal.controller} ("Highland") describes how we may collect and use personal information in connection with ${legal.name} (${legal.domain}) and the rights you may have regarding your information. It adapts Highland's privacy policy for this property website, prospective residents, applicants, and residents. Highland's affiliate-program provisions do not apply to this website.`,
    ] },
    { id: "personal-information-controller", heading: "Personal information controller", body: [
      `${legal.controller} is the data controller for personal information provided to or gathered by Highland under this policy for ${legal.name}, ${legal.address}. External service providers may have their own responsibilities and privacy notices, as described below.`,
    ] },
    { id: "information-you-choose-to-provide", heading: "Information you choose to provide", body: [
      `This property-information site does not ask you to create an account. When you send a tour request or contact message, Highland stores what you submit so its leasing team can respond. If you follow a link to request a tour, apply, or use resident services, the information you submit is handled by Highland or the identified service provider for the purpose shown.`,
      `When you send a request through this site, including a request to be told when apartments become available, we collect the information you enter, such as your name, email address and phone number, and use it to respond to you. We keep it in our leasing records for as long as we need it to respond and to meet our legal obligations, and we may add it to ${legal.leasingVendor}, the property management software we use, to manage your inquiry.`,
      `We use browser session storage to remember your initial visit source and campaign information during that session, even as you navigate between pages. We also add visit-source information to links to external services, and to the requests you send through this site's forms, so Highland and the destination can understand how you arrived.`,
      "We screen messages sent through our forms for spam.",
    ] },
    { id: "external-leasing-and-resident-services", heading: "External leasing and resident services", body: [
      `${legal.name} may link to Highland or ${legal.leasingVendor} services. Review the privacy terms presented by an external service before submitting personal information. Those services may collect contact, application, payment, account, maintenance, or device information according to their own notices and the service you request.`,
      legal.maps && "This site can show an embedded Google map. When it loads, Google may collect information about your visit as described in Google's Privacy Policy.",
      legal.reviews && `Google reviews. Our Reviews page shows reviews from Google Maps using Google's Places service. When you open that page, your browser connects directly to Google, which may collect information such as your IP address under Google's Privacy Policy. We don't store these reviews or any information Google collects. Reviews on our Reviews page are written by Google users, not by ${legal.name} or Highland. We show them as Google provides them, without editing or filtering, and they don't necessarily reflect our views.`,
    ] },
    legal.fontVendor && { id: "website-typography", heading: "Website typography", body: [
      join(`Most text on this site uses ${legal.fontPrimary ? `the ${legal.fontPrimary} typeface` : "web fonts"}, which loads from ${legal.fontVendor}. When a page loads, your browser connects to ${legal.fontVendor}'s font servers to deliver the fonts.`, legal.fontVendor === "Adobe Fonts" && "Adobe says it doesn't set cookies to serve fonts, and that it receives your IP address only to deliver the fonts and doesn't store it.", legal.fontAccent && `Our accent typeface, ${legal.fontAccent}, is served from this website.`),
    ] },
    { id: "sharing-and-service-providers", heading: "Sharing and service providers", body: [
      `Ensuring your privacy is important to us. We do not share your personal information with third parties except as described in this policy. Highland may share personal information with service providers employed to perform property, leasing, communications, and website functions (${vendorList}). Those providers have access to personal information only as needed to perform their functions and must process it in accordance with this policy. We may also disclose personal information with your prior consent, to comply with law, protect rights or safety, or complete a transaction you request. Information you submit directly to an external service is also subject to that service's own privacy notice.`,
    ] },
    { id: "analytics-and-browser-activity", heading: "Analytics and browser activity", body: [
      "We automatically collect information about pages viewed, website interactions, form submission outcomes, clicks to call the property, and links to external services. This includes page addresses and titles, prior on-site pages, visit sources, and campaign information. We use this information to understand website use and marketing effectiveness and improve leasing services. Measurement begins when public pages load, without asking for analytics consent on this site.",
      `${legal.analyticsVendor} enables measurement services configured by Highland. Google and those measurement providers may receive browser, device, page and interaction information and may use cookies or similar browser storage under their own privacy notices. ${legal.googleAds ? "Except for the Google Ads measurement described below, the" : "The"} site's own measurement events are designed not to include names, email addresses, phone numbers you enter, messages, or the contents of any form.`,
      legal.googleAds && `Google Ads measurement. We advertise ${legal.name} on Google and use Google's tag to measure which ads lead to tour requests, contact messages, calls and visits to our application page. When you send a form on this site, Google's tag may read the email address, phone number and mailing address you entered, convert them into a coded form (a "hash") in your browser, and send that to Google with the visit. Google uses it to match the visit to a Google account so we can see which ads worked. We use it only to measure our ads, never to choose who sees them. Google does not tell us who you are from this matching, and we don't send Google the message you write. Google's use of this information is described in Google's Privacy Policy (https://policies.google.com/privacy) and at https://policies.google.com/technologies/partner-sites. You can manage the ads Google shows you at https://myadcenter.google.com.`,
      legal.clarity && "We use Microsoft Clarity to see how visitors use this site, through behavioral metrics, heatmaps and session replay, so we can improve it. Clarity uses first- and third-party cookies and similar technologies, and Microsoft collects and uses this information as described in the Microsoft Privacy Statement (https://www.microsoft.com/privacy/privacystatement).",
      legal.ahrefs && "We also use Ahrefs Web Analytics, which measures page views and site interactions without cookies.",
    ] },
    maps?.privacy,
    { id: "childrens-privacy", heading: "Children's privacy", body: [
      "This property website is not directed to children. Visitors under 18 should use its information-submission services only with a parent or guardian's supervision. This website privacy statement does not set housing eligibility or occupancy rules.",
    ] },
    { id: "your-rights-and-privacy-questions", heading: "Your rights and privacy questions", body: [
      `Highland understands that you have rights over your personal information and takes reasonable steps to allow you to access, correct, amend, delete, port, or limit its use where applicable. To exercise these rights, ask a privacy question, or make a complaint about how we process personal information, contact ${legal.privacyContact} at ${legal.phone} or ${legal.email}. Highland's corporate privacy contact is also available in Highland's published privacy policy. We may require acceptable verification of your identity before providing access or acting on a request. For information submitted directly to an external service, you may also need to contact that provider using its privacy notice.`,
    ] },
    { id: SMS_TERMS_ANCHOR, heading: "SMS Terms & Conditions", body: [
      `1. Program description. By opting in to receive SMS messages from ${legal.name} ("we," "us," "our"), you agree to receive text messages related to our services, including but not limited to appointment reminders, service updates, notifications, and customer support communications.`,
      "2. Message frequency. Message frequency may vary depending on your interaction with our services. You may receive recurring messages.",
      "3. Message and data rates. Message and data rates may apply depending on your mobile carrier and plan.",
      `4. Opt-in consent. By providing your mobile number and opting in, you consent to receive SMS messages from ${legal.name}. Consent is not a condition of purchase.`,
      "5. Opt-out instructions. You can opt out at any time by replying STOP to any message. After you opt out, you will no longer receive SMS messages from us.",
      `6. Help instructions and customer support. For assistance, reply HELP to any message or contact us directly at ${legal.email} or ${legal.phone}.`,
      "7. Privacy policy. Your privacy is important to us. Please review our Messaging Privacy Policy below for information on how we collect, use, and protect your data in connection with the Messaging Service.",
    ] },
    { id: MESSAGING_PRIVACY_ANCHOR, heading: "Messaging Privacy Policy", body: [
      `This Messaging Privacy Policy explains how ${legal.name} collects and uses information about you in relation to its text message program (the "Messaging Service"). We use ${legal.smsVendor} to provide the Messaging Service to you. For the purposes of the Messaging Service, ${legal.smsVendor} acts as our service provider and data processor of your information.`,
      "Collection of information. We collect various information on our behalf from and about you, including information you directly provide when you use the Messaging Service. For example, we collect the phone number you provided when signing up for the Messaging Service. When you send messages via the Messaging Service, we will also collect your messaging history and any information included in those messages.",
      "Use of information. We use your information to deliver, analyze, maintain and support the Messaging Service. We may also use your information to enhance the Messaging Service features and customize and personalize your experiences on the Messaging Service.",
      `Sharing of information. We may share, transfer, or disclose your information, if you consent to us doing so, as well as in the following circumstances: Service Providers. We may share your information with third parties to help us provide the Messaging Service to you. Legal Requirement and Protection of ${legal.smsVendor} and Others. We may disclose your information as we believe such disclosure is necessary or appropriate to: (i) comply with applicable law and legal processes; (ii) respond to requests from public and government authorities, including public and government authorities outside your country of residence; (iii) enforce a contract with us; (iv) protect our rights, privacy, safety, or property, and/or that of our affiliates, you or others; and (v) allow us to pursue available remedies or limit the damages that we may sustain.`,
      "Protection of information. We take a variety of physical, technical, administrative, and organizational security measures based on the sensitivity of the information we collect to protect your information against accidental or unlawful destruction or accidental loss, alteration, unauthorized disclosure or access. Unfortunately, no online activity can be guaranteed to be 100% secure. While we strive to protect your information against unauthorized use or disclosure, we cannot ensure or warrant the security of any information you provide. We do not accept liability for unintentional disclosure.",
      "Do not share statement. Mobile information will not be shared, sold, rented, or disclosed to third parties, except as required by law or necessary to provide the requested services.",
      "Retention of information. We retain your information for as long as you participate in the Messaging Service or as needed to comply with applicable legal obligations. We will also retain and use your information as necessary to resolve disputes, protect us and our customers, and enforce our agreements.",
      "Choices and controls. Consent to receive automated text messages is not a condition of any purchase. Message and data rates may apply. Message frequency may vary. Reply STOP to unsubscribe. Reply HELP for help. You can opt-out of receiving further commercial text messages via the Messaging Service by responding to any of our text messages with any of the following replies: STOP, or OPTOUT. For additional opt-out information, please review our SMS Terms & Conditions.",
      `Customer care. If you are experiencing any problems with the Messaging Service, please email ${legal.email}.`,
      "By signing up to receive text messages from us, you also agree to our main Privacy Policy above.",
    ] },
    { id: "policy-updates", heading: "Policy updates", body: [
      `We may update this policy from time to time to reflect changes to our privacy practices or for operational, legal, or regulatory reasons. Updates will be posted on this page.`,
    ] },
  ];
}

/** Fair housing classes to name. Every version also covers "any other characteristic protected by" the law. */
const FEDERAL_PROTECTED = "race, color, religion, sex, disability, familial status, national origin";
const ILLINOIS_PROTECTED = "race, color, religion, sex, age, sexual orientation, gender identity, marital status, disability, source of income (including housing choice vouchers), familial status, national origin, military or immigration status, status as a survivor of domestic violence";

function termsSections(legal, vendorList, maps) {
  const confirm = (text, marker = "[CONFIRM]") => (legal.confirmed ? text : `${text} ${marker}`);
  const state = legal.state ?? confirm("applicable state", "[CONFIRM state]");
  const county = legal.county ?? confirm("the applicable county", "[CONFIRM county]");
  const rights = legal.evanston
    ? `the City of Evanston Residential Landlord and Tenant Ordinance (Evanston City Code, Title 5, Chapter 3), the Evanston Fair Housing Ordinance, the Cook County Human Rights Ordinance, the Cook County Just Housing Amendment, or ${state} or federal law`
    : "applicable local, state or federal law";
  const mapsPages = [legal.maps && "embedded map", legal.reviews && "Reviews page"].filter(Boolean);
  return [
    { id: "about-these-terms", heading: "About these terms", body: [
      `These Terms of Use govern your use of ${legal.domain} (the "Website"), the website for ${legal.name}, ${legal.address}. The Website is operated by ${legal.operator} ("Highland," "we," "us" or "our"), which owns and manages ${legal.name}. By using the Website, you agree to these Terms and to our Privacy Policy. If you don't agree, please don't use the Website.`,
    ] },
    { id: "your-lease-and-the-law-come-first", heading: "Your lease and the law come first", body: [
      `These Terms cover only your use of this Website. They are not part of any lease, rental application or other rental agreement, and they don't change one. Nothing in these Terms limits or waives any right or remedy you have under ${rights}. If anything in these Terms conflicts with your lease or with those laws, your lease and the law control. The disclaimer, limitation of liability and indemnity sections below do not apply to any claim arising out of a tenancy, a rental application, or a lease at ${legal.name}.`,
    ] },
    { id: "information-on-this-website", heading: "Information on this Website", body: [
      confirm(`We work to keep apartment information, prices, fees, availability, floor plans and photos accurate and current, but they can change without notice. Floor-plan sizes are approximate. Some photos may show a representative apartment rather than the exact one offered, and furnishings shown may not be included. Website listings are not an offer to rent and don't reserve an apartment. Your rent, fees and other terms are set only by a written lease you sign.${legal.illinois ? " Every required, non-optional fee will be listed on the first page of your lease, and we disclose whether utilities are included in rent, as Illinois law requires." : ""}`, "[CONFIRM with lease template]"),
    ] },
    { id: "fair-housing-and-accessibility", heading: "Fair housing and accessibility", body: [
      `${legal.name} is an equal housing opportunity community. We do not discriminate on the basis of ${legal.illinois ? ILLINOIS_PROTECTED : FEDERAL_PROTECTED}${legal.county === "Cook County" && legal.illinois ? ", covered criminal history" : ""}, or any other characteristic protected by ${legal.evanston ? `federal, ${state}, Cook County or ${legal.locality} law` : `federal, ${state} or ${legal.locality} law`}. If you need a reasonable accommodation or modification to apply, tour or live here, or if any part of this Website is hard to use, contact us at ${legal.phone} or ${legal.email}. Our Accessibility page explains how we work to make the Website usable for everyone.`,
    ] },
    { id: "applications-and-screening", heading: "Applications and screening", body: [
      `Applications, payments and resident services are handled through ${legal.leasingVendor}, a service provider we use. Information you submit there is also subject to ${legal.leasingVendor}'s terms and privacy notice.`,
      confirm("Before you pay an application fee, we will give you our written tenant selection criteria."),
      legal.evanston && `${confirm(`We do not ask about or consider criminal history until you have met all other application criteria, and we follow the Cook County Just Housing Amendment and ${legal.locality}'s notice-and-dispute process for any criminal background check.`)} Information about your rights is available from the Cook County Commission on Human Rights.`,
    ] },
    { id: "tours-calls-and-text-messages", heading: "Tours, calls and text messages", body: [
      "If you ask us to contact you, we will use the contact details you give us to respond. Text messaging is optional and is covered by our SMS Terms & Conditions and Messaging Privacy Policy, which are part of our Privacy Policy. You can reply STOP to any text to opt out, or HELP for help.",
    ] },
    { id: "reviews-and-your-right-to-speak", heading: "Reviews and your right to speak", body: [
      legal.reviews && "Our Reviews page shows reviews from Google as Google provides them. We don't edit, filter or rank them, and they don't necessarily reflect our views.",
      `Nothing in these Terms or in any lease limits your right to post an honest review of ${legal.name} or to contact the City, law enforcement, emergency services or any government agency.`,
    ] },
    { id: "protect-yourself-from-rental-scams", heading: "Protect yourself from rental scams", body: [
      `${confirm("We will never ask you to pay a deposit, rent or application fee by gift card, cryptocurrency, wire transfer to an individual, or payment app to a person you haven't met.")} Pay only through our resident portal or directly to our leasing office. If you see ${legal.name} advertised at a price that seems too good to be true, call us at ${legal.phone} before you send money.`,
    ] },
    { id: "acceptable-use", heading: "Acceptable use", body: ["You may use the Website only for lawful purposes. You agree not to:"], bullets: [
      "use the Website in a way that breaks any law, or that discriminates against or harasses anyone;",
      "send us false information, or impersonate anyone else, including Highland or its staff;",
      "send spam or other unsolicited advertising through the Website's forms;",
      "try to get unauthorized access to the Website, its servers or any connected system, or introduce viruses or other harmful code;",
      "overload, disable or interfere with the Website, including through denial-of-service attacks; or",
      "copy the Website's content in bulk to republish or resell it commercially without our written permission.",
    ], afterBullets: ["Search engines and AI assistants may access the Website as allowed by our robots.txt file, and may use the Markdown versions and llms.txt files we publish for that purpose."] },
    { id: "content-and-trademarks", heading: "Content and trademarks", body: [
      `The Website's text, photos, floor plans, logos, design and other content belong to Highland or its licensors and are protected by copyright and trademark law. You may view, print and share pages for your own personal, non-commercial use, such as comparing apartments or sharing a listing with a roommate. Please don't remove copyright or other notices.${legal.reviews ? " Google reviews belong to their authors and to Google." : ""} Fonts, maps and other third-party materials belong to their owners.`,
    ] },
    { id: "third-party-services-and-links", heading: "Third-party services and links", body: [
      `The Website links to and uses services we don't control, including ${termsVendors(legal, vendorList)}. Your use of those services is subject to their own terms and privacy notices.`,
      mapsPages.length > 0 && `Our ${mapsPages.join(" and ")} ${mapsPages.length > 1 ? "use" : "uses"} Google Maps features. By using them, you agree to be bound by the Google Maps/Google Earth Additional Terms of Service (https://maps.google.com/help/terms_maps/) and the Google Privacy Policy (https://policies.google.com/privacy).`,
    ] },
    maps?.terms,
    { id: "disclaimers", heading: "Disclaimers", body: [
      "Except as stated in these Terms and to the extent the law allows, the Website is provided \"as is\" and \"as available.\" We don't promise that it will always be available, error-free or free of viruses.",
    ] },
    { id: "limitation-of-liability", heading: "Limitation of liability", body: [
      "To the extent the law allows, Highland and its affiliates are not liable for indirect, incidental or consequential damages arising from your use of the Website. This section does not limit any liability that cannot be limited under law, and, as stated above, it does not apply to any claim arising out of a tenancy, rental application or lease.",
    ] },
    { id: "indemnity", heading: "Indemnity", body: [
      "If you misuse the Website or break these Terms, and a third party brings a claim against Highland because of it, you agree to cover Highland's reasonable costs of that claim, to the extent the law allows. This section does not apply to any claim arising out of a tenancy, rental application or lease.",
    ] },
    { id: "governing-law", heading: "Governing law", body: [
      `These Terms are governed by ${state} law. Any dispute about the Website will be decided by the state or federal courts for ${county}, ${state}, unless the law gives you the right to bring it elsewhere. Nothing in these Terms waives your right to a jury trial or requires arbitration.`,
    ] },
    { id: "changes-to-these-terms", heading: "Changes to these terms", body: [
      "We may update these Terms from time to time. Changes take effect when we post them here with a new date, and they apply only to use of the Website after that date. If you keep using the Website after a change, you accept the updated Terms.",
    ] },
    { id: "other-terms", heading: "Other terms", body: [
      "If any part of these Terms can't be enforced, the rest stays in effect. If we don't enforce a provision right away, we can still enforce it later. These Terms and our Privacy Policy are the full agreement about your use of the Website; your lease governs your tenancy.",
    ] },
    { id: "contact-us", heading: "Contact us", body: [
      `Questions about these Terms? Contact the leasing team for ${legal.name} at ${legal.phone} or ${legal.email}${legal.hours ? ` (${legal.hours})` : ""}, or write to us at ${legal.address}.`,
    ] },
  ];
}

export const ACCESSIBILITY_NOTE = "Features can differ from home to home. Ask the leasing office to confirm what you need before you apply.";

function accessibilitySections(legal, features) {
  return [
    { id: "website", heading: "Website accessibility", body: [
      `${legal.name} and Highland Partners work to provide property information and leasing pathways that are usable by people with a wide range of abilities and assistive technologies. If you encounter a barrier, tell Highland which page or feature you were using and the type of assistance you need. Highland will make reasonable efforts to provide the information or service through an accessible alternative.`,
    ] },
    features?.length && { id: "building", heading: "Building accessibility", body: [
      `The features confirmed at ${legal.name} are:`,
    ], bullets: features, afterBullets: [ACCESSIBILITY_NOTE] },
    { id: "request-support", heading: "Request support", body: [
      "Residents and applicants may request a reasonable accommodation or modification by contacting Highland. Highland reviews requests in accordance with applicable fair-housing laws.",
      `Contact the leasing team for ${legal.name} at ${legal.phone} or ${legal.email}${legal.hours ? ` (${legal.hours})` : ""}.`,
      "When reporting a website issue, include the page address, a brief description of the problem, and the browser or assistive technology you were using when possible. Do not send sensitive personal or medical information through ordinary email.",
      "Contact Highland for current information about accessibility features available in a specific apartment or common area.",
    ] },
  ];
}

/** The three legal pages with their review state. Section `body` is a list of paragraphs. */
export function buildLegalPages({ config, content }) {
  const legal = resolveLegal({ config, content });
  const vendorList = (legal.vendorList ?? [legal.leasingVendor, legal.analyticsVendor, legal.fontVendor, (legal.maps || legal.reviews) && "Google Maps"].filter(Boolean)).join(", ");
  const maps = legal.reviews ? googleMapsDisclosure(legal.name) : null;
  const clean = (sections) => sections.filter(Boolean).map((section) => ({ ...section, body: section.body.filter(Boolean) }));
  const page = (title, description, sections) => ({ title, description, sections: clean(sections) });
  return {
    approved: legal.status === "approved" && legal.confirmed,
    effectiveDate: legal.effectiveDate,
    pages: {
      privacy: page("Privacy Policy", `How ${legal.name} collects, uses and protects personal information, including SMS terms and messaging privacy.`, privacySections(legal, vendorList, maps)),
      terms: page("Terms of Use", `The terms for using the ${legal.name} website, including fair housing, applications, and how to avoid rental scams.`, termsSections(legal, vendorList, maps)),
      accessibility: page("Accessibility Statement", `How ${legal.name} works to make this website and the community accessible, and how to ask for help.`, accessibilitySections(legal, content.facts?.accessibleFeatures)),
    },
  };
}
