import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { LIVE_DATA_ID } from "../../lib/live-pages.mjs";
import { App } from "./App";
import { LiveData } from "./components/LiveData";
import "./index.css";

const root = document.getElementById("root")!;
const liveData = document.getElementById(LIVE_DATA_ID)?.textContent;
const sent = liveData ? JSON.parse(liveData) : undefined;
const app = (
  <StrictMode>
    <LiveData live={sent?.apartment ? undefined : sent} apartment={sent?.apartment}>
      <App />
    </LiveData>
  </StrictMode>
);

// Built pages arrive with their HTML in place; the dev server sends an empty root.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
