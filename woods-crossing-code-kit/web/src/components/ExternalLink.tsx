import type { AnchorHTMLAttributes, Ref } from "react";
import { withLeadSource } from "../../../lib/leasing/index.mjs";
import { siteFacts } from "../data/generated";

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** What the link is, for the outbound_click event. */
  linkType?: "apply" | "availability" | "tour" | "social" | "other";
  ref?: Ref<HTMLAnchorElement>;
}

/** Opens in a new tab and says so to screen readers. An AppFolio leasing link names this site as its source. */
export function ExternalLink({ href, linkType = "other", children, ...rest }: Props) {
  return (
    <a href={withLeadSource(href, siteFacts.leadSource)} target="_blank" rel="noopener" data-link-type={linkType} {...rest}>
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
