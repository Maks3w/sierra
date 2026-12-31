import React from "react";

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

export default function Section({title, children}: SectionProps) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {children}
      </div>
    </section>
  );
}
