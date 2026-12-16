// Quality checks for creator content, shared by `npm run check:data` (data/ files) and the admin panel's itinerary
// import. Problems should block it; warnings are worth a look but can stand (a creator who gives no prices).
import { PRICED_ENOUGH } from "@/lib/format";

export type CheckPlace = { slug: string; name: string; category: string; lat?: number; lng?: number; website?: string };
export type CheckItem = {
  day: number;
  name: string;
  category: string;
  price?: number;
  priceNote?: string;
  priceSource?: string;
  sentiment?: string;
  note?: string;
  place?: string;
  city?: string;
};
export type CheckItinerary = {
  slug: string;
  title: string;
  days: number;
  tier: string;
  creator: string;
  items: CheckItem[];
};
export type CheckContent = { slug: string; places: CheckPlace[]; itineraries: CheckItinerary[] };

/** Two stops this close (degrees, about 100 m) with similar names are likely the same place. */
const NEAR = 0.001;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|a)\b/g, "")
    .trim();

/**
 * Checks one destination's places and itineraries. `unusedPlaces: false` skips the "in no itinerary" warning, for
 * an import that brings only the places its itineraries need.
 */
export function checkContent(
  d: CheckContent,
  { unusedPlaces = true, cities = new Map<string, CheckPlace[]>() } = {},
) {
  const problems: string[] = [];
  const warnings: string[] = [];
  const seenItineraries = new Set<string>();
  const where = d.slug;
  const places = new Map(d.places.map((p) => [p.slug, p]));
  const used = new Set<string>();

  const byName = new Map<string, CheckPlace>();
  for (const p of d.places) {
    if (p.lat === undefined || p.lng === undefined)
      // A drive or an unnamed Airbnb has no one spot to pin.
      (p.category === "TRANSIT" || /airbnb/.test(p.slug) ? warnings : problems).push(
        `${where}: place "${p.name}" has no map pin`,
      );
    const twin = byName.get(norm(p.name));
    if (twin) problems.push(`${where}: "${p.name}" is listed twice (${twin.slug}, ${p.slug}); merge them`);
    byName.set(norm(p.name), p);
    if (p.name.includes(" / ")) warnings.push(`${where}: "${p.name}" is several places in one; split it`);
  }
  for (const [i, a] of d.places.entries())
    for (const b of d.places.slice(i + 1))
      if (
        a.lat !== undefined &&
        b.lat !== undefined &&
        Math.abs(a.lat - b.lat) < NEAR &&
        Math.abs(a.lng! - b.lng!) < NEAR &&
        (norm(a.name).includes(norm(b.name)) || norm(b.name).includes(norm(a.name)))
      )
        warnings.push(`${where}: "${a.name}" and "${b.name}" share a spot; same place?`);

  for (const it of d.itineraries) {
    const at = `${where}/${it.slug}`;
    if (seenItineraries.has(it.slug)) problems.push(`${at}: slug used twice`);
    seenItineraries.add(it.slug);

    // "3 days in Bangkok" that runs 4 days, or "3-night" luxury that runs 3.
    const titled = it.title.match(/(\d+)[- ](day|night)/i);
    if (titled && titled[2].toLowerCase() === "day" && Number(titled[1]) !== it.days && !/\bplus\b/i.test(it.title))
      problems.push(`${at}: title says ${titled[1]} days, route has ${it.days}`);

    const days = new Set(it.items.map((i) => i.day));
    for (const i of it.items)
      if (i.day < 1 || i.day > it.days) problems.push(`${at}: "${i.name}" is on day ${i.day} of ${it.days}`);
    const free = Array.from({ length: it.days }, (_, n) => n + 1).filter((n) => !days.has(n));
    if (free.length) warnings.push(`${at}: no stops on day ${free.join(", ")} (shows as a free day)`);

    // One rule for trip style, from the average hotel price per night (Fora's luxury series stays Luxury).
    const nights = it.items.filter((i) => i.category === "STAY" && i.price !== undefined).map((i) => i.price!);
    const night = nights.length ? Math.round(nights.reduce((a, b) => a + b, 0) / nights.length) : null;
    const tier =
      night === null ? null : night < 30 ? "BACKPACKER" : night < 90 ? "BUDGET" : night < 300 ? "MIDRANGE" : "LUXURY";
    const backpacker = it.tier === "BACKPACKER" && tier === "BUDGET"; // dorms are often cheaper than the room priced
    if (tier && tier !== it.tier && it.creator !== "foratravel" && !backpacker)
      warnings.push(`${at}: style is ${it.tier} but $${night}/night hotels suggest ${tier}`);

    const kept = it.items.filter((i) => i.sentiment !== "AVOID");
    const priced = kept.filter((i) => i.price !== undefined).length;
    if (kept.length && priced / kept.length < PRICED_ENOUGH)
      warnings.push(`${at}: ${priced} of ${kept.length} stops priced, so the card shows "Partly priced"`);
    if (kept.length < it.days * 2) warnings.push(`${at}: only ${kept.length} stops for ${it.days} days`);

    for (const i of it.items) {
      // A multi-city trip's stop can be a place in another city's file.
      const place = !i.place
        ? undefined
        : i.city
          ? cities.get(i.city)?.find((p) => p.slug === i.place)
          : places.get(i.place);
      if (i.place && !i.city) used.add(i.place);
      if (i.place && !place)
        problems.push(`${at}: "${i.name}" points at unknown place ${i.city ? `${i.city}/` : ""}${i.place}`);
      if (!i.place && i.category !== "GEAR" && i.category !== "ESIM")
        warnings.push(`${at}: "${i.name}" has no place, so it's off the map`);
      if (i.price !== undefined && i.price > 0 && i.priceNote === undefined && i.priceSource === undefined)
        warnings.push(`${at}: "${i.name}" has a price but no note saying what it covers`);
      if (place && (i.category === "STAY" || i.category === "FOOD") && !place.website)
        warnings.push(`${at}: ${i.category === "STAY" ? "hotel" : "restaurant"} "${i.name}" has no website`);
    }
  }
  if (unusedPlaces)
    for (const p of d.places) if (!used.has(p.slug)) warnings.push(`${where}: place "${p.name}" is in no itinerary`);
  return { problems, warnings, itineraries: seenItineraries.size };
}
