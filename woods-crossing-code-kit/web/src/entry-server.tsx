import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { config, siteFacts, verifiedContent } from "./data/generated";
import { buildSeo, renderHeadTags } from "./lib/seo";

export const ROUTE_PATHS = siteFacts.routes.map((route) => route.path);

export const SITE_URL = config.identity.canonicalOrigin.replace(/\/$/, "");
export const LEGACY_REDIRECTS = Object.fromEntries(verifiedContent.legacyRedirects.map((entry) => [entry.from, entry.to]));

export async function render(pathname: string){
  const html = renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <Router ssrPath={pathname}>
        <App/>
      </Router>
    </QueryClientProvider>
  );
  return { html, head: renderHeadTags(buildSeo(pathname)) };
}