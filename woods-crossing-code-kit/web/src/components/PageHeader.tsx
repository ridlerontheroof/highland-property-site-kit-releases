import type { ReactNode } from "react";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-16 max-w-3xl">
      <h1 className="text-4xl md:text-6xl font-serif tracking-tight mb-6 text-balance">{title}</h1>
      {children && <p className="text-xl text-muted-foreground leading-relaxed">{children}</p>}
    </header>
  );
}
