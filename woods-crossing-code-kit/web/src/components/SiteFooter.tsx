import { Fragment, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { copyrightLine, propertyYear } from "../../../lib/footer/index.mjs";
import { config, siteFacts } from "../data/generated";
import { telHref } from "../lib/format";
import { PageLink } from "./PageLink";

const { footer, paths } = siteFacts;
const { nap, property } = config;

const RESOURCES = ([
  ["availableUnits", "Available Apartments"], ["petPolicy", "Pet Policy"], ["residents", "Residents"], ["reviews", "Reviews"], ["knowledge", "Knowledge Center"],
  ["neighborhoodGuides", "Neighborhood Guides"], ["blog", "Journal"], ["faqs", "FAQs"], ["contact", "Contact"], ["sitemap", "Sitemap"],
] as const).flatMap(([key, label]) => (paths[key] ? [{ href: paths[key], label }] : []));

function EqualHousingLogo() {
  return (
    <svg className="footer-eho" viewBox="0 0 271.2 234.94" fill="currentColor" role="img" aria-label="Equal Housing Opportunity">
      <rect x="91.95" y="140.43" width="87.42" height="33.49" />
      <rect x="91.95" y="99.47" width="87.42" height="33.49" />
      <path d="M259.78,92.26L135.6,8.56,11.42,92.26h-.99v33.48h16.39v99.24h217.67v-99.24h16.28v-33.48H259.78ZM60.31,191.5v-91.81l75.29-50.74,75.41,50.82v91.73H60.31Z" />
    </svg>
  );
}

/** The standard Highland footer. Its links come from the pages this property has. */
export function SiteFooter() {
  const [location] = useLocation();
  const resources = location === paths.residents ? RESOURCES.filter(({ href }) => href !== paths.availableUnits) : RESOURCES;
  // The page was built on an earlier day, so the year is read again at the property's clock.
  const [year, setYear] = useState(footer.year);
  useEffect(() => setYear(propertyYear(nap.timezone)), []);
  return (
    <footer className={`site-footer mt-auto ${footer.theme === "light" ? "site-footer-light" : ""}`}>
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="footer-upper">
          <div>
            <Link href={paths.home} className="font-serif text-2xl font-semibold tracking-tight">{property.name}</Link>
            <address className="mt-4 not-italic">
              <p>{nap.streetAddress}</p>
              <p>{nap.locality}, {nap.region} {nap.postalCode}</p>
              <p className="mt-2"><a href={telHref(nap.phone)}>{nap.phoneDisplay ?? nap.phone}</a></p>
              {siteFacts.officeHours && <p className="mt-2">Office hours: {siteFacts.officeHours}</p>}
            </address>
          </div>
          <nav aria-label="More pages">
            <ul className="footer-links">
              {resources.map(({ href, label }) => <li key={href}><PageLink href={href}>{label}</PageLink></li>)}
            </ul>
          </nav>
        </div>

        {footer.ownership && <p className="footer-ownership">{footer.ownership}</p>}

        <div className="footer-bottom">
          <img className="footer-logo" src={`/brand/highland-partners-logo-${footer.theme === "light" ? "dark" : "white"}.svg`} alt="Highland Partners" width="202" height="60" />
          <div className="footer-legal">
            <p>{copyrightLine(year)}</p>
            <p className="footer-legal-links">
              {footer.legalLinks.map(({ href, label }, index) => (
                <Fragment key={href}>
                  {index > 0 && <span aria-hidden="true">{" | "}</span>}
                  {/* A plain link lets the browser go straight to the section. */}
                  {href.includes("#") ? <a href={href}>{label}</a> : <Link href={href}>{label}</Link>}
                </Fragment>
              ))}
            </p>
          </div>
          <EqualHousingLogo />
        </div>
      </div>
    </footer>
  );
}
