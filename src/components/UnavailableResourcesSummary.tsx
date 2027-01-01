'use client';

import {useUnavailableResources, type UnavailableResourceCategory} from '@/components/UnavailableResources';
import {UNAVAILABLE_RESOURCES_ID} from '@/components/UnavailableItems';

export interface UnavailableResourceSummaryEntry {
  category: UnavailableResourceCategory;
  singularLabel: string;
  pluralLabel: string;
  total: number;
  unavailableCount?: number;
}

interface UnavailableResourcesSummaryProps {
  resources?: UnavailableResourceSummaryEntry[];
}

export default function UnavailableResourcesSummary({resources = []}: UnavailableResourcesSummaryProps) {
  const unavailableResources = useUnavailableResources();
  const unavailableCount = unavailableResources.length + resources
    .reduce((count, {unavailableCount: additionalCount = 0}) => count + additionalCount, 0);
  const summary = resources
    .filter(({total}) => total > 0)
    .map(({category, singularLabel, pluralLabel, total, unavailableCount: staticUnavailableCount = 0}) => {
      const dynamicUnavailableCount = unavailableResources
        .filter((resource) => resource.category === category)
        .length;
      const activeCount = Math.max(0, total - staticUnavailableCount - dynamicUnavailableCount);
      const label = total === 1 ? singularLabel : pluralLabel;
      return `${activeCount} de ${total} ${label}`;
    })
    .join(' · ');
  if (!summary) return null;

  return (
    <span role="status" aria-live="polite" className="rounded-full bg-gray-700 px-2 py-1 text-sm font-medium text-gray-100">
      {unavailableCount > 0 ? (
        <a
          href={`#${UNAVAILABLE_RESOURCES_ID}`}
          className="underline decoration-dotted underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={() => {
            const unavailableSection = document.getElementById(UNAVAILABLE_RESOURCES_ID) as HTMLDetailsElement | null;
            if (unavailableSection) unavailableSection.open = true;
          }}
        >
          {summary}
        </a>
      ) : summary}
    </span>
  );
}