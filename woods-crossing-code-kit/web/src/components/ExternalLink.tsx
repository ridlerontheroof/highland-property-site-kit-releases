import type { AnchorHTMLAttributes, Ref } from "react";

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** What the link is, for the outbound_click event. */
  linkType?: "apply" | "availability" | "tour" | "social" | "other";
  ref?: Ref<HTMLAnchorElement>;
}

/** Opens in a new tab and says so to screen readers. */
export function ExternalLink({ linkType = "other", children, ...rest }: Props) {
  return (
    <a target="_blank" rel="noopener" data-link-type={linkType} {...rest}>
      {children}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
