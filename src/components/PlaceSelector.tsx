'use client';

import places from "@/config/imagePipelineConfig";
import Link from "next/link";
import {usePathname} from "next/navigation";

const LINKS = [
  {href: '/roads', label: 'Carreteras'},
  ...places.map(({name}) => ({href: `/${name}`, label: name})),
];

export default function PlaceSelector() {
  const pathname = decodeURIComponent(usePathname());

  return (
    <div className="flex flex-wrap justify-center gap-1.5 px-2 py-2 sm:gap-4">
      {LINKS.map(({href, label}) => {
        const isCurrent = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? 'page' : undefined}
            className={`flex min-h-11 items-center rounded-md px-2.5 text-sm text-white! sm:px-5 sm:text-base ${
              isCurrent ? 'bg-blue-700 font-semibold' : 'bg-gray-800 hover:bg-gray-700'
            }`}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
