import { useEffect, useRef } from "react";
import { useLocation } from "wouter";

type HistoryState = { step?: string } | null;

/** A link opens the next page at the top, or at its #section. Back and forward keep the place the visitor left. */
export function ScrollManager() {
  const [location] = useLocation();
  const shown = useRef(location);
  const places = useRef(new Map<string, number>());

  useEffect(() => {
    // Each visit gets a name in the browser's history the first time it scrolls, so its place can be found again.
    const onScroll = () => {
      const state = window.history.state as HistoryState;
      const step = state?.step ?? String(Math.random());
      if (!state?.step) window.history.replaceState({ ...state, step }, "");
      places.current.set(step, window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (shown.current === location) return;
    shown.current = location;
    // A link makes a new history entry without a name. A named one means the visitor came back to it.
    const step = (window.history.state as HistoryState)?.step;
    if (step) {
      const top = places.current.get(step);
      if (top === undefined) return;
      // The browser restores the place before the longer page is drawn, so it can stop short.
      const frame = window.requestAnimationFrame(() => window.scrollTo({ top, left: 0, behavior: "instant" }));
      return () => window.cancelAnimationFrame(frame);
    }
    const target = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location]);

  return null;
}
