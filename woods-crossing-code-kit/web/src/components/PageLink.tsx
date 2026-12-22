import type { AnchorHTMLAttributes } from "react";
import { Link } from "wouter";
import { siteFacts } from "../data/generated";

/**
 * Link to any page of the site. The reviews page is opened with a full page
 * load, because the server allows Google's review card on that page only.
 */
export function PageLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return href === siteFacts.paths.reviews ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;
}
