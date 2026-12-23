import { Photo } from "@/components/photo";
import { TripMap, type MapStop } from "@/components/trip-map";
import type { getDestination } from "@/lib/data";
import { categoryLabel, categoryName } from "@/lib/format";
import { categoryHex, googleMapsPlaceUrl, hasPin } from "@/lib/map";
import { placeHref, placePhotoKey, placeQuery } from "@/lib/place";
import type { ItemCategory } from "@/generated/prisma/enums";
import { ConsensusFilter } from "./consensus-filter";
import { CONSENSUS_PREVIEW } from "./preview";
import { PlaceCard } from "./place-card";

type Destination = NonNullable<Awaited<ReturnType<typeof getDestination>>>;

/** Cards kept per category on the city page, so a filter chip still shows a handful before "See all". */
const PER_CATEGORY = 8;

/**
 * The map and photo grid of every place creators recommend, most agreed-on first, with category chips.
 * `limit` (the city page) renders only the top rows overall plus the top few per category, and links to the full
 * list on /destinations/[slug]/places: Bali has over 100 places, too many cards for one phone page.
 */
export function PlaceList({ destination, limit = false }: { destination: Destination; limit?: boolean }) {
  const { creatorCount, consensus } = destination;
  const counts: Record<string, number> = {};
  for (const p of consensus) counts[p.category] = (counts[p.category] ?? 0) + 1;
  const categories = Object.keys(counts) as ItemCategory[];

  // Pins are numbered by list position, so "7" on the map is the 7th spot in the list.
  const rank = new Map(consensus.map((p, n) => [p.slug, n + 1]));
  const stops: MapStop[] = consensus.filter(hasPin).map((p) => ({
    key: p.slug,
    lat: p.lat,
    lng: p.lng,
    label: String(rank.get(p.slug)),
    color:
      p.skippedBy.length > p.creators.length
        ? "#a8a29e"
        : categoryHex[p.category],
    title: p.name,
    subtitle: [
      p.area,
      categoryName[p.category],
      creatorCount > 1 ? `${p.creators.length}/${creatorCount} creators` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    href: googleMapsPlaceUrl(
      p.name,
      `${p.area ? `${p.area}, ` : ""}${destination.name}`,
    ),
    cat: p.category,
    page: placeHref(destination.slug, p.slug),
    cartId: p.cartItem?.id,
  }));

  // One object for every card, so the page carries it once.
  const city = { slug: destination.slug, name: destination.name };
  const allHref = `/destinations/${destination.slug}/places`;
  const seen: Record<string, number> = {};
  const shown = limit
    ? consensus.filter((p, n) => {
        seen[p.category] = (seen[p.category] ?? 0) + 1;
        return n < CONSENSUS_PREVIEW || seen[p.category] <= PER_CATEGORY;
      })
    : consensus;
  const shownCounts: Record<string, number> = {};
  for (const p of shown) shownCounts[p.category] = (shownCounts[p.category] ?? 0) + 1;

  return (
    <ConsensusFilter
      categories={categories}
      counts={counts}
      shown={limit ? shownCounts : undefined}
      moreHref={limit ? allHref : undefined}
      collapse={limit}
    >
      {stops.length > 0 && (
        <div className="mt-4">
          <TripMap
            stops={stops}
            legend={categories.map((c) => ({
              label: categoryLabel[c],
              color: categoryHex[c],
            }))}
          />
        </div>
      )}
      {/* The full list is long, so phones get one row per place with a small photo; the city page keeps the grid. */}
      <ul
        className={`mt-5 grid gap-x-3 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-4 2xl:grid-cols-5 ${
          limit ? "grid-cols-2 gap-y-6" : "grid-cols-1 gap-y-3"
        }`}
      >
        {shown.map((p) => {
          const { slug, name, category, area, blurb, tip, fromPrice, creators, skippedBy, cartItem } = p;
          return (
            <PlaceCard
              key={slug}
              // Only what the card shows: the whole place row, times a hundred places, would be sent to every phone.
              p={{ slug, name, category, area, blurb, tip, fromPrice, creators, skippedBy, cartItem }}
              pin={hasPin(p) ? rank.get(slug)! : null}
              city={city}
              creatorCount={creatorCount}
              limit={limit}
            >
              <Photo
                photoKey={placePhotoKey(destination.slug, p)}
                query={placeQuery(name, destination.name)}
                category={category}
                website={p.website}
                alt={name}
                sizes="300px"
                credit={false}
                className="aspect-square w-full sm:aspect-[4/3]"
              />
            </PlaceCard>
          );
        })}
      </ul>
    </ConsensusFilter>
  );
}
