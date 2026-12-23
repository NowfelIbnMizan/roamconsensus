"use client";

// Drawn from each stop's data in the browser as well as on the server. Sent as ready-made markup, every stop's details
// were in the page twice more (its card and its photo), and long routes passed 900 KB.

import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { CouponCode } from "@/components/coupon-code";
import { Price } from "@/components/money";
import { LegHint } from "@/components/road-time";
import type { getItinerary } from "@/lib/data";
import { categoryName, sentimentLabel } from "@/lib/format";
import { stopHref } from "./stop-href";

type Stop = NonNullable<Awaited<ReturnType<typeof getItinerary>>>["schedule"][number]["items"][number];

/** Everything about one stop, shown when its row is tapped. */
export function StopCard({
  item,
  leg,
  checked,
}: {
  item: Stop;
  /** When its price was looked up, e.g. "Oct 2026". */
  checked: string | null;
  leg?: { km: number; minutes: number };
}) {
  return (
    <div className="pr-8">
      <p className="eyebrow">{categoryName[item.category]}</p>
      <p className="mt-1 font-display text-xl leading-snug font-semibold">
        {item.name}
      </p>
      <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
        {item.sentiment === "MUST_VISIT" && (
          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
            {sentimentLabel.MUST_VISIT}
          </span>
        )}
        {item.sentiment === "OPTIONAL" && (
          <span className="rounded-full bg-line px-2 py-0.5 text-muted">
            {sentimentLabel.OPTIONAL}
          </span>
        )}
        {item.sentiment === "AVOID" && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
            {sentimentLabel.AVOID}
          </span>
        )}
      </p>
      {item.closedNote && (
        <p className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">
          <span className="mr-1.5 rounded-full bg-red-100 px-2 py-0.5 dark:bg-red-950">
            Closed
          </span>
          {item.closedNote !== "Closed" &&
            item.closedNote !== item.note &&
            item.closedNote}
        </p>
      )}
      {item.note && <p className="mt-3 text-sm">{item.note}</p>}
      <LegHint leg={leg} />
      <div className="mt-4 rounded-2xl bg-background px-4 py-3">
        <p className="text-lg font-semibold tabular-nums">
          <Price item={item} />
          {item.unit && (
            <span className="ml-1.5 text-sm font-normal text-muted">
              for {item.quantity} {item.unit}
              {item.quantity > 1 ? "s" : ""}
            </span>
          )}
        </p>
        {item.priceCents !== null &&
          item.priceNote &&
          // "Free" already says it.
          !(
            item.priceCents === 0 && /^free\b.{0,15}$/i.test(item.priceNote)
          ) && <p className="text-sm text-muted">{item.priceNote}</p>}
        {item.priceSourceUrl && (
          <a
            href={item.priceSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block text-xs text-muted underline decoration-dotted hover:text-accent"
          >
            Typical price from{" "}
            {new URL(item.priceSourceUrl).hostname.replace(/^www\./, "")}
            {checked && ` · checked ${checked}`}
          </a>
        )}
        {(item.couponCode || item.creditedTo) && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {item.couponCode && (
              <CouponCode code={item.couponCode} note={item.couponNote} />
            )}
            {item.couponNote && (
              <span className="text-muted">{item.couponNote}</span>
            )}
            {item.creditedTo && (
              <span className="text-muted">
                via {item.creditedTo}&apos;s link
              </span>
            )}
          </p>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {item.bookUrl ? (
            <a
              href={item.bookUrl}
              rel="sponsored noopener noreferrer"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-full bg-accent px-4 py-2 text-sm font-medium text-background hover:opacity-90"
            >
              {item.bookIsSearch
                ? `Find on ${item.vendor}`
                : item.vendor
                  ? `Book on ${item.vendor}`
                  : "Book"}{" "}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : (
            item.website && (
              <a
                href={item.website}
                rel="noopener noreferrer"
                target="_blank"
                className="inline-flex items-center gap-1 rounded-full border border-line px-4 py-2 text-sm hover:bg-line/50"
              >
                Website <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )
          )}
        {stopHref(item) && (
          <Link
            href={stopHref(item)!}
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            Open place <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

/** The short version, over the stop's photo in the strip at the top. */
export function StopPreview({ item, creator }: { item: Stop; creator: string }) {
  return (
    <div className="max-h-[60vh] overflow-y-auto">
      <p className="eyebrow">
        Day {item.day} · {item.area ? `${item.area} · ` : ""}
        {categoryName[item.category]}
      </p>
      <p className="mt-1 font-display text-lg font-semibold leading-snug">{item.name}</p>
      <p className="text-sm text-muted tabular-nums">
        <Price item={item} />
      </p>
      {item.note && (
        <p className="mt-2 text-sm">
          <span className="font-medium">{creator}:</span> {item.note}
        </p>
      )}
      {item.blurb && <p className="mt-2 text-sm text-muted">{item.blurb}</p>}
      {stopHref(item) && (
        <Link
          href={stopHref(item)!}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          Open place <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
