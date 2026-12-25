import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import { App } from "./App";
import { type ApartmentState, LiveData, type LiveList } from "./components/LiveData";
import { buildSeo, renderHeadTags } from "./lib/seo";

/** The build draws every page without a list. The static server passes the live one (see web/server/live-pages.mjs). */
export async function render(pathname: string, live?: LiveList, apartment?: ApartmentState) {
  const html = renderToString(
    <LiveData live={live} apartment={apartment}>
      <Router ssrPath={pathname}>
        <App />
      </Router>
    </LiveData>,
  );
  return { html, head: renderHeadTags(buildSeo(pathname)) };
}
