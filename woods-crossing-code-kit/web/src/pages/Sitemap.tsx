import { Link } from "wouter";
import { PageHeader } from "../components/PageHeader";
import { PageLink } from "../components/PageLink";
import { siteFacts } from "../data/generated";

/** Reads the same route table as sitemap.xml, so the two always list the same pages. */
export default function Sitemap() {
  const { routes } = siteFacts;
  const pages = routes.filter((route) => route.key);
  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Sitemap">Browse every public page on this website.</PageHeader>
      <ul className="space-y-4">
        {pages.map((page) => {
          const children = page.key === "home" ? [] : routes.filter((route) => route.path.startsWith(`${page.path}/`));
          return (
            <li key={page.path}>
              <PageLink href={page.path} className="text-primary underline">{page.label}</PageLink>
              {children.length > 0 && (
                <ul className="mt-3 ml-6 space-y-2">
                  {children.map((child) => <li key={child.path}><Link href={child.path} className="text-primary underline">{child.label}</Link></li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
