import Link from "next/link";
import { CreatorChip } from "@/components/creator";
import type { getCreators } from "@/lib/data";

type Creators = Awaited<ReturnType<typeof getCreators>>;

/**
 * Other creators who cover the same cities, most shared cities first. People search "<creator> alternatives";
 * this answers it and gives each city a second opinion.
 */
export function SimilarCreators({ handle, creators }: { handle: string; creators: Creators }) {
  const me = creators.find((c) => c.handle === handle);
  if (!me) return null;
  const mine = new Set(me.itineraries.filter((it) => it.destination.listed).map((it) => it.destination.slug));
  const picks = creators
    .filter((c) => c.handle !== handle)
    .map((c) => {
      const shared = [
        ...new Map(
          c.itineraries.filter((it) => mine.has(it.destination.slug)).map((it) => [it.destination.slug, it.destination]),
        ).values(),
      ];
      return { c, shared };
    })
    .filter((x) => x.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length || b.c.itineraries.length - a.c.itineraries.length)
    .slice(0, 6);
  if (!picks.length) return null;

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Similar creators</h2>
      <p className="mt-1 text-sm text-muted">Other creators with routes for the same places, to compare plans.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map(({ c, shared }) => (
          <li key={c.handle} className="rounded-2xl border border-line bg-card p-4">
            <CreatorChip creator={c} />
            <p className="mt-2 text-sm text-muted">
              {c.itineraries.length} {c.itineraries.length === 1 ? "route" : "routes"} · also in{" "}
              {shared.slice(0, 3).map((d, i) => (
                <span key={d.slug}>
                  {i > 0 && ", "}
                  <Link href={`/destinations/${d.slug}`} className="underline decoration-line underline-offset-2">
                    {d.name}
                  </Link>
                </span>
              ))}
              {shared.length > 3 && ` +${shared.length - 3}`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
