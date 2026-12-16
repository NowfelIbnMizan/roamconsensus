import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CreatorChip } from "@/components/creator";
import { Thumb } from "@/components/thumb";
import type { Trip } from "@/lib/data";
import { tierLabel } from "@/lib/format";

/** A multi-city trip: the cities in order, how long, and whose plan it is. */
export function TripCard({ trip, here }: { trip: Trip; here?: string }) {
  return (
    <article className="relative flex gap-4 rounded-2xl border border-line bg-card p-4 hover:border-accent">
      <Thumb url={trip.coverUrl} alt={trip.title} category="EXPERIENCE" sizes="112px" className="size-24 rounded-xl sm:size-28" />
      <div className="min-w-0 flex-1">
        <p className="eyebrow">
          {tierLabel[trip.tier]} · {trip.days} {trip.days === 1 ? "day" : "days"} · {trip.stops} stops
        </p>
        <h3 className="mt-1 font-semibold">
          <Link href={`/itineraries/${trip.slug}`} className="after:absolute after:inset-0">
            {trip.title}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted">
          {trip.cities.map((c, n) => (
            <span key={c.name}>
              {n > 0 && " → "}
              <span className={c.slug === here ? "font-medium text-foreground" : undefined}>{c.name}</span>
            </span>
          ))}
        </p>
        <div className="relative z-10 mt-1.5">
          <CreatorChip creator={trip.creator} />
        </div>
      </div>
      <ArrowRight className="size-5 shrink-0 self-center text-accent" aria-hidden />
    </article>
  );
}
