import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import type { ItemCategory, Prisma } from "@/generated/prisma/client";
import { pickOffer, type CouponCandidate } from "@/lib/coupons";
import { bookingSearch } from "@/lib/booking";
import { creatorLinkSelect } from "@/lib/creator-links";
import { vibesOf, type VibeKey } from "@/lib/vibes";
import { cachedPhotoUrls } from "@/lib/photos";
import { placePhotoKey } from "@/lib/place";
import { convertCents, FALLBACK_RATES } from "@/lib/currency";
import { POSTS_BEFORE_BLOG_LINK } from "@/lib/post-kinds";
import { priceScope } from "@/lib/price-scope";
import { CONTENT_TAG, tags } from "@/lib/content-tags";


const couponSelect = {
  vendorId: true,
  code: true,
  type: true,
  description: true,
  creatorId: true,
  validFrom: true,
  validTo: true,
  active: true,
} as const;

async function couponsByVendor(vendorIds: string[]) {
  const coupons = await db.coupon.findMany({
    where: { vendorId: { in: vendorIds }, active: true },
    select: couponSelect,
  });
  const map = new Map<string, CouponCandidate[]>();
  for (const { vendorId, ...c } of coupons)
    map.set(vendorId, [...(map.get(vendorId) ?? []), c]);
  return map;
}

type LinkRow = { url: string; creatorId: string | null };

function offerFor(
  item: { vendorId: string | null; links: LinkRow[] },
  creator: { id: string; name: string },
  coupons: Map<string, CouponCandidate[]>,
) {
  return pickOffer({
    platformUrl: item.links.find((l) => l.creatorId === null)?.url ?? null,
    creatorUrl: item.links.find((l) => l.creatorId === creator.id)?.url ?? null,
    creator,
    coupons: item.vendorId ? (coupons.get(item.vendorId) ?? []) : [],
  });
}

export async function getDestinations() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.destinations);
  return db.destination.findMany({
    // Unlisted ones hold multi-city trips and have no city page.
    where: { listed: true },
    orderBy: { name: "asc" },
    select: {
      slug: true,
      name: true,
      country: true,
      summary: true,
      heroPhotoUrl: true,
      isSample: true,
      _count: { select: { itineraries: true } },
    },
  });
}

export async function getDestinationSlugs() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.cities);
  return db.destination.findMany({ where: { listed: true }, select: { slug: true } });
}

/** City names for the footer. Its own small read: the footer is on every page, and route counts change more often. */
export async function getCityNames() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.cities);
  return db.destination.findMany({ where: { listed: true }, orderBy: { name: "asc" }, select: { slug: true, name: true } });
}

/** True once there are enough posts to link the blog from the footer: a link to an empty page costs a visitor a tap. */
export async function getShowBlogLink() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.blogLink);
  return (await db.post.count({ where: { published: true } })) >= POSTS_BEFORE_BLOG_LINK;
}

type Costed = {
  priceCents: number | null;
  /** The price's own currency; totals are in USD (Money converts for display). */
  currency?: string;
  quantity: number;
  sentiment?: string | null;
  place?: { closed: boolean } | null;
};

/** Text with one entry per line (pros, cons) as a list; blank lines and bullets dropped. */
const lines = (text: string | null) =>
  (text ?? "").split("\n").map((l) => l.replace(/^\s*[-*•+]\s*/, "").trim()).filter(Boolean);

/**
 * Closed places and ones the creator says to skip stay on the route (it's their route) but count toward neither its
 * cost nor its gaps: nobody following the route pays for a stop it tells them to avoid.
 */
const counted = (item: Costed) => !item.place?.closed && item.sentiment !== "AVOID";
const isUnpriced = (item: Costed) => item.priceCents === null && counted(item);
function itemTotal(item: Costed) {
  if (!counted(item) || !item.priceCents) return 0;
  // Fixed rates are close enough for a "~" route total, and keep this function synchronous and cacheable.
  const usd = convertCents(item.priceCents, item.currency ?? "USD", "USD", FALLBACK_RATES).cents;
  return usd * item.quantity;
}

const placeItemSelect = {
  id: true,
  name: true,
  note: true,
  day: true,
  category: true,
  priceCents: true,
  priceNote: true,
  priceSourceUrl: true,
  currency: true,
  unit: true,
  quantity: true,
  sentiment: true,
  vendor: { select: { name: true } },
  links: { select: { url: true, creatorId: true } },
  itinerary: {
    select: {
      slug: true,
      title: true,
      creator: { select: creatorLinkSelect },
      destination: { select: { slug: true, name: true } },
    },
  },
} as const;

type PlaceWithItems = Prisma.PlaceGetPayload<{
  include: { items: { select: typeof placeItemSelect } };
}>;

/**
 * Hands back one shared object per creator. The database gives every stop its own copy, and a page sends each copy
 * (bio, links and all) to the browser; the same object is sent once and pointed to after that.
 */
function shareCreators() {
  const seen = new Map<string, unknown>();
  return <T extends { handle: string }>(creator: T): T => {
    if (!seen.has(creator.handle)) seen.set(creator.handle, creator);
    return seen.get(creator.handle) as T;
  };
}

/**
 * A place as the consensus list shows it. Consensus: how many distinct creators recommend it; AVOID items count
 * against it instead of for it.
 */
function placeSummary(place: PlaceWithItems, share = shareCreators()) {
  const byCreator = (avoid: boolean) =>
    new Map(
      place.items
        .filter((i) => (i.sentiment === "AVOID") === avoid)
        .map((i) => [i.itinerary.creator.handle, share(i.itinerary.creator)]),
    );
  const toList = <T>(m: Map<string, T>) => [...m.values()];
  // The cheapest priced recommendation stands in for the place: its price anchors the card
  // and it is what the + button puts in the cart.
  const recommended = place.items.filter((i) => i.sentiment !== "AVOID");
  // Compared in US dollars: 150,000 rupiah is cheaper than 20 dollars, whatever the raw numbers say.
  const usd = (i: (typeof recommended)[number]) =>
    convertCents(i.priceCents!, i.currency, "USD", FALLBACK_RATES).cents;
  const priced = recommended
    .filter((i) => i.priceCents !== null)
    .sort((a, b) => usd(a) - usd(b));
  // A place only creators said to skip can still go in the cart; the traveller decides.
  const pick = priced[0] ?? recommended[0] ?? place.items[0];
  return {
    slug: place.slug,
    name: place.name,
    category: place.category,
    area: place.area,
    blurb: place.blurb,
    tip: place.tip,
    website: place.website,
    photos: place.hidePhoto ? [] : place.photos,
    lat: place.lat,
    lng: place.lng,
    fromPrice: priced[0]
      ? {
          cents: priced[0].priceCents!,
          unit: priced[0].unit,
          currency: priced[0].currency,
        }
      : null,
    cartItem: pick
      ? {
          id: pick.id,
          name: pick.name,
          category: pick.category,
          priceCents: pick.priceCents,
          priceNote: pick.priceNote,
          currency: pick.currency,
          unit: pick.unit,
          quantity: pick.quantity,
          vendor: pick.vendor?.name ?? null,
          bookUrl:
            pick.links.find((l) => l.creatorId === null)?.url ??
            pick.links[0]?.url ??
            null,
          website: place.website,
          lat: place.lat,
          lng: place.lng,
          itinerary: { slug: pick.itinerary.slug, title: pick.itinerary.title },
          destination: pick.itinerary.destination,
        }
      : null,
    closed: place.closed,
    creators: toList(byCreator(false)),
    skippedBy: toList(byCreator(true)),
    /** The routes that recommend it, so "picked by 3 creators" can show where each said so. */
    sources: [
      ...new Map(
        recommended.map((i) => [
          i.itinerary.slug,
          { slug: i.itinerary.slug, title: i.itinerary.title, creator: i.itinerary.creator.name },
        ]),
      ).values(),
    ],
  };
}

/** Middle of a destination's map pins (median, so one far-off day trip doesn't drag it), for the weather. */
function center(places: { lat: number | null; lng: number | null }[]) {
  const pins = places.filter((p) => p.lat !== null && p.lng !== null);
  if (!pins.length) return null;
  const median = (xs: number[]) =>
    xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  return {
    lat: median(pins.map((p) => p.lat!)),
    lng: median(pins.map((p) => p.lng!)),
  };
}

export async function getDestination(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.city(slug));

  const destination = await db.destination.findUnique({
    where: { slug, listed: true },
    include: {
      itineraries: {
        // Days and title break ties: without them the database may swap two routes from one rebuild to the next.
        orderBy: [{ tier: "asc" }, { days: "asc" }, { title: "asc" }],
        include: {
          creator: { select: { ...creatorLinkSelect, platform: true } },
          items: {
            select: {
              category: true,
              priceCents: true,
              priceCheckedAt: true,
              currency: true,
              quantity: true,
              sentiment: true,
              place: { select: { slug: true, website: true, closed: true } },
            },
            orderBy: [{ day: "asc" }, { position: "asc" }],
          },
        },
      },
      months: {
        orderBy: { month: "asc" },
        omit: { id: true, destinationId: true },
      },
      tips: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          topic: true,
          title: true,
          body: true,
          sourceUrl: true,
        },
      },
      places: { include: { items: { select: placeItemSelect } } },
    },
  });
  if (!destination) return null;

  const creatorCount = new Set(destination.itineraries.map((i) => i.creatorId))
    .size;

  const share = shareCreators();
  const consensus = destination.places
    .map((p) => placeSummary(p, share))
    .filter((p) => p.creators.length > 0 || p.skippedBy.length > 0)
    .sort(
      (a, b) =>
        b.creators.length -
          b.skippedBy.length -
          (a.creators.length - a.skippedBy.length) ||
        a.name.localeCompare(b.name),
    );

  // Each route card shows a few of its stops' photos; only photos the site already has, so no stock lookups here.
  const routePlaces = destination.itineraries.map((it) => [
    ...new Map(
      it.items.flatMap((i) =>
        i.place && i.sentiment !== "AVOID" ? [[i.place.slug, i.place]] : [],
      ),
    ).values(),
  ]);
  const photos = await cachedPhotoUrls(
    routePlaces.flat().map((p) => placePhotoKey(slug, p)),
  );

  const routes = destination.itineraries.map((it, n) => {
    const byCategory = new Map<ItemCategory, number>();
    for (const item of it.items)
      byCategory.set(
        item.category,
        (byCategory.get(item.category) ?? 0) + itemTotal(item),
      );
    const totalCents = [...byCategory.values()].reduce((a, b) => a + b, 0);
    return {
      unpricedCount: it.items.filter(isUnpriced).length,
      stops: it.items.filter(counted).length,
      /** What the total covers, shown beside it. */
      scope: priceScope(it.items),
      /** No hotel and no food listed: the total is sights only, so it can't be compared with full routes. */
      sightsOnly: !it.items.some(
        (i) => counted(i) && (i.category === "STAY" || i.category === "FOOD"),
      ),
      /** More than a day but no hotel with a price: the total leaves out the biggest cost. */
      noStay: it.days > 1 && !it.items.some((i) => counted(i) && i.category === "STAY" && !isUnpriced(i)),
      /** Places it recommends (not ones it says to skip), for comparing routes. */
      places: routePlaces[n].map((p) => p.slug),
      /** Up to three of its stops' photos, in trip order. */
      photos: routePlaces[n]
        .flatMap((p) => photos.get(placePhotoKey(slug, p)) ?? [])
        .slice(0, 3),
      slug: it.slug,
      title: it.title,
      summary: it.summary,
      editorTake: it.editorTake,
      tier: it.tier,
      days: it.days,
      creator: it.creator,
      totalCents,
      allocation: [...byCategory]
        .map(([category, cents]) => ({
          category,
          cents,
          pct: totalCents ? (cents / totalCents) * 100 : 0,
        }))
        .sort((a, b) => b.cents - a.cents),
    };
  });

  return {
    slug: destination.slug,
    name: destination.name,
    country: destination.country,
    summary: destination.summary,
    isSample: destination.isSample,
    climateSourceUrl: destination.climateSourceUrl,
    costGuide: destination.costGuide,
    months: destination.months,
    tips: destination.tips,
    creatorCount,
    consensus,
    routes,
    center: center(destination.places),
    /** Latest edit to the destination or any of its itineraries, as an ISO date. */
    updatedAt: new Date(
      Math.max(
        destination.updatedAt.getTime(),
        ...destination.itineraries.map((i) => i.updatedAt.getTime()),
      ),
    ).toISOString(),
  };
}

export async function getPlaceParams() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.index);
  const places = await db.place.findMany({
    where: { items: { some: {} }, destination: { listed: true } },
    select: { slug: true, destination: { select: { slug: true } } },
  });
  return places.map((p) => ({ slug: p.destination.slug, place: p.slug }));
}

/** One place with everything creators said about it, plus the other pinned places of its destination. */
export async function getPlace(destinationSlug: string, placeSlug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.places(destinationSlug));

  const place = await db.place.findFirst({
    where: { slug: placeSlug, destination: { slug: destinationSlug, listed: true } },
    include: {
      items: {
        select: placeItemSelect,
        orderBy: [{ day: "asc" }, { position: "asc" }],
      },
      destination: {
        select: {
          slug: true,
          name: true,
          country: true,
          itineraries: { select: { creatorId: true } },
        },
      },
    },
  });
  if (!place || place.items.length === 0) return null;
  const others = (await getPinnedPlaces(destinationSlug)).filter(
    (p) => p.slug !== placeSlug,
  );

  return {
    ...placeSummary(place),
    destination: {
      slug: place.destination.slug,
      name: place.destination.name,
      country: place.destination.country,
    },
    creatorCount: new Set(place.destination.itineraries.map((i) => i.creatorId))
      .size,
    mentions: place.items.map((i) => ({
      id: i.id,
      name: i.name,
      note: i.note,
      day: i.day,
      sentiment: i.sentiment,
      priceCents: i.priceCents,
      priceNote: i.priceNote,
      currency: i.currency,
      quantity: i.quantity,
      unit: i.unit,
      itinerary: { slug: i.itinerary.slug, title: i.itinerary.title },
      creator: i.itinerary.creator,
    })),
    others,
  };
}

/**
 * Every pinned, recommended place of a destination, for the map and "nearby" list on each place page. Cached per
 * city, so a build reads each city's places once instead of once per place page.
 */
async function getPinnedPlaces(destinationSlug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.places(destinationSlug));

  const places = await db.place.findMany({
    where: {
      destination: { slug: destinationSlug },
      lat: { not: null },
      items: { some: {} },
    },
    // Full rows, so each nearby spot comes with the item its + button adds.
    include: { items: { select: placeItemSelect } },
  });
  const photos = await cachedPhotoUrls(
    places.map((p) => placePhotoKey(destinationSlug, p)),
  );
  const share = shareCreators();
  return places.map((p) => ({
    ...placeSummary(p, share),
    lat: p.lat!,
    lng: p.lng!,
    photoUrl: photos.get(placePhotoKey(destinationSlug, p)) ?? null,
  }));
}

/** Every route and recommended spot, tagged with trip vibes, for the trip quiz. */
export async function getQuizData() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.routes);

  const itineraries = await db.itinerary.findMany({
    // Multi-city trips aren't one city's route; they show on country and city pages instead.
    where: { destination: { listed: true } },
    include: {
      destination: { select: { slug: true, name: true } },
      creator: { select: creatorLinkSelect },
      items: {
        select: {
          name: true,
          note: true,
          category: true,
          priceCents: true,
          priceCheckedAt: true,
          currency: true,
          quantity: true,
          sentiment: true,
          place: {
            select: {
              slug: true,
              name: true,
              area: true,
              blurb: true,
              category: true,
              website: true,
              closed: true,
            },
          },
        },
      },
    },
  });

  // One photo per route card: its first must-see with a photo, else any stop's, else the city cover.
  const photos = await cachedPhotoUrls([
    ...itineraries.map((it) => `destination:${it.destination.slug}`),
    ...itineraries.flatMap((it) =>
      it.items.flatMap((i) =>
        i.place ? [placePhotoKey(it.destination.slug, i.place)] : [],
      ),
    ),
  ]);
  const places = new Map<
    string,
    {
      slug: string;
      destination: string;
      name: string;
      area: string | null;
      category: ItemCategory;
      vibes: VibeKey[];
      creators: Set<string>;
    }
  >();
  const share = shareCreators();
  const routes = itineraries.map((it) => {
    const counts: Record<string, number> = {};
    const kept = it.items.filter((i) => i.sentiment !== "AVOID");
    for (const i of kept) {
      const vibes = vibesOf(
        [i.name, i.place?.name].filter(Boolean).join(" "),
        [i.note, i.place?.blurb].filter(Boolean).join(" "),
        i.category,
      );
      for (const v of vibes) counts[v] = (counts[v] ?? 0) + 1;
      if (i.place) {
        const key = `${it.destination.slug}/${i.place.slug}`;
        const p = places.get(key) ?? {
          slug: i.place.slug,
          destination: it.destination.slug,
          name: i.place.name,
          area: i.place.area,
          category: i.place.category,
          vibes: [],
          creators: new Set<string>(),
        };
        p.vibes = [...new Set([...p.vibes, ...vibes])];
        p.creators.add(it.creatorId);
        places.set(key, p);
      }
    }
    const photoOf = (i: (typeof kept)[number]) =>
      i.place
        ? photos.get(placePhotoKey(it.destination.slug, i.place))
        : undefined;
    const photoUrl =
      kept
        .filter((i) => i.sentiment === "MUST_VISIT")
        .map(photoOf)
        .find(Boolean) ??
      kept.map(photoOf).find(Boolean) ??
      photos.get(`destination:${it.destination.slug}`) ??
      null;
    return {
      slug: it.slug,
      title: it.title,
      photoUrl,
      tier: it.tier,
      days: it.days,
      destination: it.destination,
      creator: share(it.creator),
      totalCents: it.items.reduce((sum, i) => sum + itemTotal(i), 0),
      unpricedCount: kept.filter(isUnpriced).length,
      stops: kept.filter(counted).length,
      scope: priceScope(kept),
      /** Hotels without a price leave the total far too low to compare against a budget. */
      unpricedStays: kept.filter((i) => i.category === "STAY" && isUnpriced(i))
        .length,
      /** No hotel and no food listed: the total is sights only, so it can't be compared with full routes. */
      sightsOnly: !kept.some(
        (i) => counted(i) && (i.category === "STAY" || i.category === "FOOD"),
      ),
      /** More than a day but no hotel with a price: the total leaves out the biggest cost. */
      noStay: it.days > 1 && !kept.some((i) => counted(i) && i.category === "STAY" && !isUnpriced(i)),
      /** Share of the route's stops matching each vibe, 0–1. */
      vibes: Object.fromEntries(
        Object.entries(counts).map(([k, n]) => [
          k,
          n / Math.max(1, kept.length),
        ]),
      ),
    };
  });

  return {
    routes,
    places: [...places.values()].map(({ creators, ...p }) => ({
      ...p,
      creatorCount: creators.size,
    })),
  };
}

export type QuizData = Awaited<ReturnType<typeof getQuizData>>;

/** Everything the search box can find. Small enough to send whole and filter in the browser. */
export async function getSearchIndex() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.index);
  const [destinations, places, creators, itineraries] = await Promise.all([
    db.destination.findMany({
      where: { listed: true },
      select: { slug: true, name: true, country: true, summary: true },
    }),
    db.place.findMany({
      where: { items: { some: {} }, destination: { listed: true } },
      select: {
        slug: true,
        name: true,
        area: true,
        category: true,
        blurb: true,
        destination: { select: { slug: true, name: true } },
      },
    }),
    db.creator.findMany({
      where: { itineraries: { some: {} } },
      select: { handle: true, name: true, bio: true },
    }),
    db.itinerary.findMany({
      select: {
        slug: true,
        title: true,
        summary: true,
        days: true,
        creator: { select: { name: true } },
        destination: { select: { name: true } },
      },
    }),
  ]);
  return [
    ...destinations.map((d) => ({
      kind: "Destination" as const,
      href: `/destinations/${d.slug}`,
      title: d.name,
      sub: d.country,
      text: `${d.name} ${d.country} ${d.summary}`,
    })),
    ...itineraries.map((i) => ({
      kind: "Itinerary" as const,
      href: `/itineraries/${i.slug}`,
      title: i.title,
      sub: `${i.days} days by ${i.creator.name} · ${i.destination.name}`,
      text: `${i.title} ${i.summary} ${i.creator.name} ${i.destination.name}`,
    })),
    ...places.map((p) => ({
      kind: "Spot" as const,
      href: `/destinations/${p.destination.slug}/places/${p.slug}`,
      title: p.name,
      sub: [p.area, p.destination.name].filter(Boolean).join(", "),
      text: `${p.name} ${p.area ?? ""} ${p.destination.name} ${p.category} ${p.blurb ?? ""}`,
    })),
    ...creators.map((c) => ({
      kind: "Creator" as const,
      href: `/creators/${c.handle}`,
      title: c.name,
      sub: `@${c.handle}`,
      text: `${c.name} ${c.handle} ${c.bio ?? ""}`,
    })),
  ];
}

export type SearchEntry = Awaited<ReturnType<typeof getSearchIndex>>[number];

export async function getItinerarySlugs() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.index);
  return db.itinerary.findMany({ select: { slug: true } });
}

/** When each route last changed, as ISO dates, for the sitemap. */
export async function getItineraryDates() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.index);
  const rows = await db.itinerary.findMany({ select: { slug: true, updatedAt: true } });
  return rows.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt.toISOString() }));
}

export async function getItinerary(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.route(slug));

  const it = await db.itinerary.findUnique({
    where: { slug },
    include: {
      destination: { select: { slug: true, name: true, isSample: true, listed: true, country: true } },
      creator: { select: { id: true, ...creatorLinkSelect, platform: true } },
      items: {
        orderBy: [{ day: "asc" }, { position: "asc" }],
        include: {
          vendor: { select: { name: true } },
          place: {
            select: {
              // A multi-city trip's stops belong to the cities they are in.
              destination: { select: { slug: true, name: true, listed: true } },
              slug: true,
              website: true,
              lat: true,
              lng: true,
              tip: true,
              closed: true,
              area: true,
              blurb: true,
            },
          },
          links: { select: { url: true, creatorId: true } },
        },
      },
    },
  });
  if (!it) return null;

  // Resolved when the page is cached (hourly), so a code can outlive its validTo by up to the cache lifetime.
  const coupons = await couponsByVendor([
    ...new Set(it.items.flatMap((i) => (i.vendorId ? [i.vendorId] : []))),
  ]);

  const days = new Map<number, typeof it.items>();
  for (const item of it.items)
    days.set(item.day, [...(days.get(item.day) ?? []), item]);
  const photoKey = (place: { slug: string; website: string | null; destination: { slug: string } }) =>
    placePhotoKey(place.destination.slug, place);
  // A multi-city trip has no cover of its own: it borrows the first city's.
  const coverCity = it.destination.listed
    ? it.destination.slug
    : (it.items.find((i) => i.place?.destination.listed)?.place?.destination.slug ?? it.destination.slug);
  const coverKey = `destination:${coverCity}`;
  const photos = await cachedPhotoUrls([
    coverKey,
    ...it.items.flatMap((i) => (i.place ? [photoKey(i.place)] : [])),
  ]);

  return {
    slug: it.slug,
    title: it.title,
    summary: it.summary,
    editorTake: it.editorTake,
    editorPros: lines(it.editorPros),
    editorCons: lines(it.editorCons),
    tier: it.tier,
    days: it.days,
    sourceUrl: it.sourceUrl,
    updatedAt: it.updatedAt.toISOString(),
    destination: it.destination,
    /** The city's cover photo, if the site already has one. */
    coverUrl: photos.get(coverKey) ?? null,
    creator: it.creator,
    totalCents: it.items.reduce((sum, i) => sum + itemTotal(i), 0),
    unpricedCount: it.items.filter(isUnpriced).length,
    schedule: [...days].map(([day, items]) => ({
      day,
      items: items.map((i) => {
        const offer = offerFor(i, it.creator, coupons);
        // The city the stop is in. For a multi-city trip's stop in a town without a city page, the town's name
        // comes from the place's area and there is no city page to link.
        const placeCity = i.place?.destination ?? it.destination;
        const city = placeCity.listed
          ? { slug: placeCity.slug, name: placeCity.name, listed: true }
          : { slug: placeCity.slug, name: i.place?.area ?? it.destination.name, listed: false };
        const search = offer ? null : bookingSearch(i, city.name);
        return {
          id: i.id,
          day: i.day,
          name: i.name,
          note: i.note,
          category: i.category,
          priceCents: i.priceCents,
          priceNote: i.priceNote,
          priceSourceUrl: i.priceSourceUrl,
          priceCheckedAt: i.priceCheckedAt?.toISOString() ?? null,
          sentiment: i.sentiment,
          quantity: i.quantity,
          unit: i.unit,
          currency: i.currency,
          vendor: search ? search.vendor : (i.vendor?.name ?? null),
          bookUrl: offer?.url ?? search?.url ?? null,
          /** The link is a search on a booking site, not this exact listing. */
          bookIsSearch: Boolean(search),
          couponNote: offer?.description ?? null,
          website: i.place?.website ?? null,
          placeSlug: i.place?.slug ?? null,
          city,
          area: i.place?.area ?? null,
          blurb: i.place?.blurb ?? null,
          /** Set when the place is marked closed in Admin > destination > Places: its tip, or just "Closed". */
          closedNote: i.place?.closed ? (i.place.tip ?? "Closed") : null,
          /** The place's photo when the site already has one; lists show a category tile otherwise. */
          photoUrl: (i.place && photos.get(photoKey(i.place))) ?? null,
          lat: i.place?.lat ?? null,
          lng: i.place?.lng ?? null,
          couponCode: offer?.code ?? null,
          creditedTo: offer?.creditedTo ?? null,
        };
      }),
    })),
  };
}

/** Every creator with their links and itineraries, for the Creators page. */
export async function getCreators() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.creators);
  const creators = await db.creator.findMany({
    where: { itineraries: { some: {} } },
    orderBy: { name: "asc" },
    select: {
      ...creatorLinkSelect,
      platform: true,
      bio: true,
      itineraries: {
        orderBy: [{ destination: { name: "asc" } }, { days: "asc" }],
        select: {
          slug: true,
          title: true,
          tier: true,
          days: true,
          destination: { select: { slug: true, name: true, listed: true } },
        },
      },
    },
  });
  const covers = await cachedPhotoUrls([
    ...new Set(
      creators.flatMap((c) =>
        c.itineraries.map((it) => `destination:${it.destination.slug}`),
      ),
    ),
  ]);
  return creators.map((c) => ({
    ...c,
    itineraries: c.itineraries.map((it) => ({
      ...it,
      /** The city's cover photo, if the site already has one. */
      coverUrl: covers.get(`destination:${it.destination.slug}`) ?? null,
    })),
  }));
}

/** Headline numbers for the home page. Places count only those a creator actually recommends. */
export async function getSiteStats() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.routes);
  const [cities, trips, creators, places, stops, faces] = await Promise.all([
    db.destination.count({ where: { listed: true } }),
    db.itinerary.count(),
    // Only creators with a route on the site; one whose routes were all deleted shouldn't count.
    db.creator.findMany({
      where: { itineraries: { some: {} } },
      orderBy: { name: "asc" },
      select: { handle: true, name: true, avatarUrl: true, hideAvatar: true },
    }),
    db.place.count({
      where: { items: { some: { sentiment: { not: "AVOID" } } } },
    }),
    db.item.count(),
    db.siteSetting.findUnique({ where: { key: "homeCreatorFaces" } }),
  ]);
  // Admin > Creators switch; on unless turned off.
  return { cities, trips, creators, places, stops, showFaces: faces?.value !== false };
}

/** Admin > Creators switch for the "Claim this profile" box on creator pages; on unless turned off. */
export async function getClaimProfileOn() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.claim);
  const row = await db.siteSetting.findUnique({ where: { key: "claimProfile" } });
  return row?.value !== false;
}

export async function getCreatorHandles() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.index);
  return db.creator.findMany({ select: { handle: true } });
}

export async function getCreator(handle: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.creator(handle));
  const creator = await db.creator.findUnique({
    where: { handle },
    select: {
      ...creatorLinkSelect,
      platform: true,
      bio: true,
      itineraries: {
        orderBy: [{ destination: { name: "asc" } }, { days: "asc" }],
        select: {
          slug: true,
          title: true,
          tier: true,
          days: true,
          destination: { select: { slug: true, name: true, listed: true, country: true } },
          items: {
            select: {
              sentiment: true,
              place: { select: { slug: true, website: true, destination: { select: { slug: true } } } },
            },
            orderBy: [{ day: "asc" }, { position: "asc" }],
          },
        },
      },
    },
  });
  if (!creator) return null;

  // Photos the site already has (no stock lookups): each trip's stops, and each city's cover.
  const stopsOf = creator.itineraries.map((it) => [
    ...new Map(
      it.items.flatMap((i) =>
        i.place && i.sentiment !== "AVOID" ? [[i.place.slug, i.place]] : [],
      ),
    ).values(),
  ]);
  const photos = await cachedPhotoUrls([
    ...new Set(
      creator.itineraries.map((it) => `destination:${it.destination.slug}`),
    ),
    ...creator.itineraries.flatMap((it, n) =>
      stopsOf[n].map((p) => placePhotoKey(p.destination.slug, p)),
    ),
  ]);
  return {
    ...creator,
    itineraries: creator.itineraries.map(({ items, ...it }, n) => ({
      ...it,
      stops: items.length,
      places: stopsOf[n].length,
      coverUrl: photos.get(`destination:${it.destination.slug}`) ?? null,
      /** Up to three of its stops' photos, in trip order. */
      photos: stopsOf[n]
        .flatMap((p) => photos.get(placePhotoKey(p.destination.slug, p)) ?? [])
        .slice(0, 3),
    })),
  };
}

export async function getEsimPlans(country: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.esim(country));
  return db.esimPlan.findMany({
    where: { country },
    orderBy: { priceCents: "asc" },
    select: {
      id: true,
      provider: true,
      name: true,
      dataMb: true,
      days: true,
      priceCents: true,
      currency: true,
      network: true,
      speed: true,
      hotspot: true,
      notes: true,
      url: true,
      sourceUrl: true,
      checkedAt: true,
    },
  });
}

export type EsimPlanRow = Awaited<ReturnType<typeof getEsimPlans>>[number];

/** Nightly stays the creators recommend in a destination, for the budget calculator. */
export async function getStays(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.city(slug));
  const items = await db.item.findMany({
    where: {
      category: "STAY",
      unit: "night",
      priceCents: { gt: 0 },
      itinerary: { destination: { slug } },
    },
    select: {
      name: true,
      priceCents: true,
      currency: true,
      itinerary: {
        select: { tier: true, slug: true, creator: { select: { name: true } } },
      },
    },
  });
  return items.map((i) => ({
    name: i.name,
    priceCents: i.priceCents!,
    currency: i.currency,
    tier: i.itinerary.tier,
    itinerary: i.itinerary.slug,
    creator: i.itinerary.creator.name,
  }));
}

const postSelect = {
  slug: true,
  title: true,
  excerpt: true,
  coverUrl: true,
  publishedAt: true,
  updatedAt: true,
  destination: { select: { slug: true, name: true } },
  kind: true,
  /** A guest writer's byline; null for the owner's own posts. */
  authorName: true,
} as const;

const routeRef = { select: { slug: true, destination: { select: { slug: true } } } } as const;

const postDates = <T extends { publishedAt: Date | null; updatedAt: Date }>(
  p: T,
) => ({
  ...p,
  publishedAt: (p.publishedAt ?? p.updatedAt).toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

/** Published blog posts, newest first. Optionally only those about one city. */
export async function getPosts(destinationSlug?: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, destinationSlug ? tags.cityPosts(destinationSlug) : tags.posts);
  const posts = await db.post.findMany({
    where: {
      published: true,
      ...(destinationSlug ? { destination: { slug: destinationSlug } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    select: postSelect,
  });
  return posts.map(postDates);
}

export async function getPost(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.post(slug));
  const post = await db.post.findUnique({
    where: { slug },
    select: { ...postSelect, body: true, published: true, itinerary: routeRef, otherItinerary: routeRef },
  });
  return post?.published ? postDates(post) : null;
}

/** Published posts that talk about a route: a take on it, or a side by side that includes it. */
export async function getPostsForRoute(itinerarySlug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.routePosts(itinerarySlug));
  const posts = await db.post.findMany({
    where: {
      published: true,
      OR: [{ itinerary: { slug: itinerarySlug } }, { otherItinerary: { slug: itinerarySlug } }],
    },
    orderBy: { publishedAt: "desc" },
    select: postSelect,
  });
  return posts.map(postDates);
}

/**
 * Multi-city trips: routes kept in a country's unlisted destination, each with the cities it passes through in
 * order. Shown on the country page and on each city's page; the finder and quiz stay one city per route.
 */
export async function getTrips() {
  "use cache";
  cacheLife("max");
  cacheTag(CONTENT_TAG, tags.trips);
  const trips = await db.itinerary.findMany({
    where: { destination: { listed: false } },
    orderBy: [{ days: "asc" }, { title: "asc" }],
    select: {
      slug: true,
      title: true,
      summary: true,
      tier: true,
      days: true,
      destination: { select: { country: true } },
      creator: { select: creatorLinkSelect },
      items: {
        orderBy: [{ day: "asc" }, { position: "asc" }],
        select: {
          sentiment: true,
          place: { select: { area: true, destination: { select: { slug: true, name: true, listed: true } } } },
        },
      },
    },
  });
  const withCities = trips.map(({ items, destination, ...t }) => {
    const stops = items.filter((i) => i.sentiment !== "AVOID");
    // City pages by slug; towns without one by the place's area ("Nikko"), so the line reads like the trip.
    const legs = new Map<string, { slug: string | null; name: string }>();
    for (const { place } of stops)
      if (place) {
        const leg = place.destination.listed
          ? { slug: place.destination.slug, name: place.destination.name }
          : { slug: null, name: place.area ?? "" };
        if (leg.name && !legs.has(leg.name)) legs.set(leg.name, leg);
      }
    return { ...t, country: destination.country, stops: stops.length, cities: [...legs.values()] };
  });
  const covers = await cachedPhotoUrls([
    ...new Set(withCities.flatMap((t) => t.cities.filter((c) => c.slug).map((c) => `destination:${c.slug}`))),
  ]);
  return withCities.map((t) => {
    const first = t.cities.find((c) => c.slug);
    return { ...t, coverUrl: (first && covers.get(`destination:${first.slug}`)) ?? null };
  });
}

export type Trip = Awaited<ReturnType<typeof getTrips>>[number];
