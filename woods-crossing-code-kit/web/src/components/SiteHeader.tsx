import { useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X } from "lucide-react";
import { config, siteFacts } from "../data/generated";
import { ExternalLink } from "./ExternalLink";

const { nav, paths, residents, motion } = siteFacts;
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm";
const testId = (label: string) => `link-nav-${label.toLowerCase().replace(/\s+/g, "-")}`;

const TourLink = ({ className }: { className: string }) => (
  <Link href={paths.scheduleTour ?? paths.contact} className={`inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-colors bg-primary text-primary-foreground px-4 hover:bg-primary/90 ${FOCUS} ${className}`}>
    Schedule a Tour
  </Link>
);

export function SiteHeader() {
  const [location] = useLocation();
  const menu = useRef<HTMLDetailsElement>(null);
  // People who live here came for resident services, so that page offers no apartments or tours (owner decision, 2026-12-27).
  const leasing = location !== paths.residents;
  const links = leasing ? nav : nav.filter(({ href }) => href !== paths.availableUnits);
  const isCurrent = (href: string) => location === href || location.startsWith(`${href}/`);

  useEffect(() => {
    menu.current?.removeAttribute("open");
  }, [location]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95">
      <div className="site-header-row mx-auto flex h-16 items-center justify-between gap-6 px-4 md:px-8">
        <Link href={paths.home} className={`font-serif text-xl font-semibold tracking-tight leading-tight text-primary ${FOCUS}`}>
          {config.property.name}
        </Link>

        <nav aria-label="Main" className="desktop-nav gap-3 text-sm font-medium items-center">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={location === href ? "page" : undefined}
              className={`whitespace-nowrap px-1 py-0.5 transition-colors hover:text-primary ${FOCUS} ${isCurrent(href) ? "text-primary" : "text-muted-foreground"}`}
              data-testid={testId(label)}
            >
              {label}
            </Link>
          ))}
          {residents && (
            <ExternalLink href={residents.portalUrl} data-cta-location="navbar" className={`whitespace-nowrap px-1 py-0.5 text-muted-foreground transition-colors hover:text-primary ${FOCUS}`} data-testid={testId(residents.navLabel)}>
              {residents.navLabel}
            </ExternalLink>
          )}
          {leasing && <TourLink className="ml-3 h-9" />}
        </nav>

        {/* A native disclosure, so the menu also opens before or without JavaScript. */}
        <details ref={menu} className={`mobile-nav group ${motion.menuFromButton ? "menu-from-button" : ""}`}>
          <summary className={`flex p-2 -mr-2 cursor-pointer list-none text-foreground [&::-webkit-details-marker]:hidden ${FOCUS}`} aria-label="Menu" data-testid="button-menu">
            <Menu size={24} aria-hidden="true" className="group-open:hidden" />
            <X size={24} aria-hidden="true" className="hidden group-open:block" />
          </summary>
          <nav
            aria-label="Menu"
            className="mobile-panel absolute inset-x-0 top-full flex flex-col gap-4 overflow-y-auto border-b bg-background p-6 text-lg font-medium"
            onClick={(event) => { if ((event.target as Element).closest("a")) menu.current!.open = false; }}
          >
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={location === href ? "page" : undefined} className={`block px-2 py-1 text-foreground ${FOCUS}`}>{label}</Link>
            ))}
            {residents && <ExternalLink href={residents.portalUrl} data-cta-location="navbar" className={`block px-2 py-1 text-foreground ${FOCUS}`}>{residents.navLabel}</ExternalLink>}
            {leasing && <div className="mt-2 border-t pt-6"><TourLink className="h-11 w-full" /></div>}
          </nav>
        </details>
      </div>
    </header>
  );
}
