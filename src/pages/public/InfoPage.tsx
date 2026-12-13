import type { ReactNode } from 'react';

export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-2xl mx-auto px-4 py-12 font-body text-island-dark space-y-4 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:pt-4 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      {children}
    </div>
  );
}
