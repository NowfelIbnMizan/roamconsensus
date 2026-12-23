"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, CircleCheck } from "lucide-react";
import { CreatorChip } from "@/components/creator";

type Creator = Parameters<typeof CreatorChip>[0]["creator"];

/**
 * "3 of 4 creators agree": one tap opens the names. Keeps place lists short; the who is there for anyone who asks.
 * A creator who says skip it shows in the summary too, since that changes the decision.
 */
export function AgreePill({
  creators,
  total,
  skippedBy = [],
  sources = [],
  className = "",
  lazy = false,
}: {
  creators: Creator[];
  total: number;
  skippedBy?: Creator[];
  /** The routes that recommend it; listed when the pill opens, so the count can be checked. */
  sources?: { slug: string; title: string; creator: string }[];
  className?: string;
  /** Draw the names only once opened. For long lists, where a hundred closed pills would hold most of the page. */
  lazy?: boolean;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [opened, setOpened] = useState(!lazy);
  // Opened before the page finished loading: the toggle event is gone by then, so look once.
  useEffect(() => {
    if (details.current?.open) setOpened(true);
  }, []);
  if (!creators.length && !skippedBy.length) return null;
  const all = total > 1 && creators.length === total;
  // Phones drop "Recommended by" so the pill fits one line in the two-column grid; the section heading says it already.
  const label =
    total <= 1 ? (
      `Recommended by ${creators[0]?.name ?? "a creator"}`
    ) : (
      <>
        <span className="hidden sm:inline">Recommended by </span>
        {all ? `all ${total}` : `${creators.length} of ${total}`} creators
      </>
    );
  return (
    <details ref={details} className={`group ${className}`} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary
        className={`inline-flex cursor-pointer list-none items-center gap-1 py-1 text-xs font-medium hover:underline pointer-coarse:py-2 [&::-webkit-details-marker]:hidden ${
          all ? "text-accent" : "text-foreground/75"
        }`}
      >
        {creators.length > 0 && (
          <CircleCheck className="size-3.5" aria-hidden />
        )}
        {creators.length > 0 ? label : null}
        {skippedBy.length > 0 && (
          <span className="text-red-700 dark:text-red-400">
            {creators.length > 0 && "· "}
            {skippedBy.length} {skippedBy.length === 1 ? "says" : "say"} skip
          </span>
        )}
        <ChevronDown
          className="size-3.5 transition group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {opened && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {creators.map((c) => (
              <CreatorChip key={c.handle} creator={c} />
            ))}
            {skippedBy.length > 0 && (
              <span className="flex flex-wrap items-center gap-1.5 text-xs text-red-700 dark:text-red-400">
                {skippedBy.map((c) => (
                  <CreatorChip key={c.handle} creator={c} />
                ))}
                says skip it
              </span>
            )}
          </div>
          {sources.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
              {sources.map((r) => (
                <li key={r.slug}>
                  In{" "}
                  <Link href={`/itineraries/${r.slug}`} className="underline hover:text-accent">
                    {r.title}
                  </Link>{" "}
                  by {r.creator}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </details>
  );
}
