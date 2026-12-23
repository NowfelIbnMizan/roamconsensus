import type { getDestination } from "@/lib/data";
import { categoryName } from "@/lib/format";
import { placeHref } from "@/lib/place";
import { MiniCard } from "./place-mini-card";

type Place = NonNullable<Awaited<ReturnType<typeof getDestination>>>["consensus"][number];

/**
 * The mini profile a place card shows on hover (sheet on phones): city page grid and its Top 5. Not a client component
 * itself, so the Top 5 (drawn on the server) sends only the text it shows.
 */
export function PlaceMiniCard({
  p,
  destination,
  creatorCount,
}: {
  p: Pick<Place, "slug" | "name" | "category" | "area" | "blurb" | "tip" | "fromPrice"> & { creators: { name: string }[] };
  destination: string;
  creatorCount: number;
}) {
  return (
    <MiniCard
      eyebrow={[p.area, categoryName[p.category]].filter(Boolean).join(" · ")}
      name={p.name}
      fromPrice={p.fromPrice}
      blurb={p.blurb}
      tip={p.tip}
      picked={
        p.creators.length === 0
          ? null
          : creatorCount > 1
            ? `${p.creators.length} of ${creatorCount} creators recommend it`
            : `Picked by ${p.creators[0].name}`
      }
      href={placeHref(destination, p.slug)}
    />
  );
}
