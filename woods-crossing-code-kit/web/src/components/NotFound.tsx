import { Link } from "wouter";
import { siteFacts } from "../data/generated";

export function NotFound() {
  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full text-center">
      <h1 className="text-4xl font-serif mb-4">Page not found</h1>
      <p className="text-muted-foreground mb-8">The page you are looking for does not exist or has moved.</p>
      <p><Link href={siteFacts.paths.home} className="text-primary underline">Go to the home page</Link></p>
    </div>
  );
}
