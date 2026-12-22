import { type PointerEvent } from "react";
import { siteFacts } from "../data/generated";

const PULL = 0.2;

/** Optional: the main button leans a little toward the mouse. Touch screens and reduced motion are left alone. */
export function magnetic() {
  if (!siteFacts.motion.magneticCta) return {};
  return {
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.transform = `translate(${(event.clientX - left - width / 2) * PULL}px, ${(event.clientY - top - height / 2) * PULL}px)`;
    },
    onPointerLeave(event: PointerEvent<HTMLElement>) {
      event.currentTarget.style.transform = "";
    },
  };
}
