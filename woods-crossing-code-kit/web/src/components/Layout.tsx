import { type ReactNode, useEffect } from "react";
import { useLocation } from "wouter";
import { config } from "../data/generated";
import { trackPageView } from "../lib/analytics";
import { useVisitRefresh } from "../lib/visitRefresh";
import { ScrollManager } from "./ScrollManager";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

const { colors = {}, fonts = {} } = config.brand?.tokens ?? {};
const TOKENS: Array<[string, string | undefined]> = [
  ["--font-sans", fonts.sans], ["--font-serif", fonts.serif],
  ["--background", colors.background], ["--foreground", colors.foreground],
  ["--primary", colors.primary], ["--primary-foreground", colors.primaryForeground],
  ["--secondary", colors.secondary], ["--secondary-foreground", colors.secondaryForeground],
  ["--accent", colors.accent], ["--accent-foreground", colors.accentForeground],
  ["--muted", colors.muted], ["--muted-foreground", colors.mutedForeground],
];
const brandCss = `:root{${TOKENS.filter(([, value]) => value).map(([name, value]) => `${name}:${value};`).join("")}}`;

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  useVisitRefresh();

  // Runs after SeoUpdater, so the event carries the new page's title.
  useEffect(() => {
    trackPageView(location);
  }, [location]);

  return (
    <div className="min-h-[100dvh] flex flex-col selection:bg-primary selection:text-primary-foreground">
      <style dangerouslySetInnerHTML={{ __html: brandCss }} />
      <ScrollManager />
      <SiteHeader />
      <main className="flex-1 w-full relative z-10 flex flex-col">{children}</main>
      <SiteFooter />
    </div>
  );
}
