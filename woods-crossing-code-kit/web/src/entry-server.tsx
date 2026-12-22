import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { buildSeo, renderHeadTags } from "./lib/seo";

export async function render(pathname: string) {
  const html = renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <Router ssrPath={pathname}>
        <App />
      </Router>
    </QueryClientProvider>,
  );
  return { html, head: renderHeadTags(buildSeo(pathname)) };
}
